// src/index.ts
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

// src/heading.ts
function cleanHeading(raw) {
  let hashStart = raw.length;
  while (hashStart > 0 && raw[hashStart - 1] === "#")
    hashStart--;
  if (hashStart === raw.length)
    return raw.trim();
  let cut = hashStart;
  while (cut > 0 && isSpaceOrTab(raw[cut - 1]))
    cut--;
  if (cut === 0)
    return "";
  if (cut === hashStart)
    return raw.trim();
  return raw.slice(0, cut).trim();
}
function isSpaceOrTab(char) {
  return char === " " || char === "\t";
}
function headingKey(raw) {
  return cleanHeading(raw).toLowerCase();
}
function requireUsableNames(raw) {
  const names = raw.map(cleanHeading).filter(hasText);
  assertUsableNames(names);
  return names;
}
function trimNames(raw) {
  return raw.map((name) => name.trim()).filter(hasText);
}
function assertUsableNames(names) {
  if (!names.some(hasText))
    throw new Error("Input sections names no section.");
}
function hasText(name) {
  return /[^\s#]/.test(name);
}

// src/check.ts
function visibleText(text, state) {
  let visible = "";
  let rest = text;
  while (rest !== "") {
    if (state.inComment) {
      const end = rest.indexOf("-->");
      if (end === -1)
        return visible;
      state.inComment = false;
      rest = rest.slice(end + 3);
    } else {
      const start = rest.indexOf("<!--");
      if (start === -1)
        return visible + rest;
      visible += rest.slice(0, start);
      state.inComment = true;
      rest = rest.slice(start + 4);
    }
  }
  return visible;
}
function readLines(body) {
  const comment = { inComment: false };
  let fence = null;
  return body.split(/\r?\n/).map((text) => {
    if (fence !== null) {
      const close = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(text);
      if (close?.[1] !== undefined && close[1][0] === fence[0] && close[1].length >= fence.length)
        fence = null;
      return { text, fenced: true, inHtml: false };
    }
    if (!comment.inComment) {
      const open = /^ {0,3}(\x60{3,}|~{3,})/.exec(text);
      if (open?.[1] !== undefined) {
        fence = open[1];
        return { text, fenced: true, inHtml: false };
      }
    }
    const inHtml = comment.inComment || /^ {0,3}<!--/.test(text);
    return { text: visibleText(text, comment), fenced: false, inHtml };
  });
}
function scanHeadings(lines) {
  const headings = [];
  lines.forEach((line, index) => {
    if (line.fenced || line.inHtml)
      return;
    const h = /^ {0,3}##[ \t]+(.*?)[ \t]*$/.exec(line.text);
    if (h?.[1] !== undefined)
      headings.push({ key: headingKey(h[1]), line: index });
  });
  return headings;
}
function checkSections(body, settings) {
  const names = trimNames(settings.sections);
  assertUsableNames(names);
  const { ordered, requireContent } = settings;
  const lines = readLines(typeof body === "string" ? body : "");
  const headings = scanHeadings(lines);
  const problems = [];
  const placed = [];
  for (const name of names) {
    const key = name.toLowerCase();
    const index = headings.findIndex((h) => h.key === key);
    const heading = headings[index];
    if (heading === undefined) {
      problems.push(`Missing section: ## ${name}`);
      continue;
    }
    const next = headings[index + 1];
    const end = next === undefined ? lines.length : next.line;
    const content = lines.slice(heading.line + 1, end).map((line) => line.text).join(`
`).trim();
    if (requireContent && content === "")
      problems.push(`Empty section: ## ${name}`);
    placed.push({ name, line: heading.line });
  }
  if (ordered) {
    for (let i = 1;i < placed.length; i++) {
      const prev = placed[i - 1];
      const cur = placed[i];
      if (prev !== undefined && cur !== undefined && cur.line < prev.line) {
        problems.push("Section out of order: ## " + cur.name + " must come after ## " + prev.name);
      }
    }
  }
  return { ok: problems.length === 0, problems };
}

// src/event.ts
var EMPTY = "Event file is empty.";
var NOT_OBJECT = "Event file does not hold a JSON object.";
function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function readBody(value) {
  if (value === undefined || value === null || typeof value === "string")
    return value;
  throw new Error("Event field pull_request.body is not a string.");
}
function parseEvent(text) {
  if (text.trim() === "")
    throw new Error(EMPTY);
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Event file is not valid JSON.");
  }
  if (!isRecord(parsed))
    throw new Error(NOT_OBJECT);
  const pr = parsed.pull_request;
  if (pr === undefined)
    return {};
  if (!isRecord(pr))
    throw new Error("Event field pull_request is not an object.");
  return { pull_request: { body: readBody(pr.body) } };
}

// src/inputs.ts
var DEFAULT_SECTIONS = [
  "Merge order",
  "Summary",
  "Evidence",
  "Merge Danger"
];
var DEFAULT_ORDERED = true;
var DEFAULT_REQUIRE_CONTENT = true;
var ON = new Set(["true", "yes", "1"]);
var OFF = new Set(["false", "no", "0"]);
function readInput(env, name) {
  const value = env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`];
  return value === undefined || value.trim() === "" ? undefined : value;
}
function readFlag(env, name, fallback) {
  const raw = readInput(env, name);
  if (raw === undefined)
    return fallback;
  const value = raw.trim().toLowerCase();
  if (ON.has(value))
    return true;
  if (OFF.has(value))
    return false;
  throw new Error(`Input ${name} must be true, yes, 1, false, no or 0.`);
}
function parseInputs(env) {
  const raw = readInput(env, "sections");
  const sections = raw === undefined ? DEFAULT_SECTIONS : requireUsableNames(raw.split(`
`).map((line) => line.trim().replace(/^##(\s+|$)/, "")));
  return {
    sections,
    ordered: readFlag(env, "ordered", DEFAULT_ORDERED),
    requireContent: readFlag(env, "require-content", DEFAULT_REQUIRE_CONTENT)
  };
}

// src/index.ts
function escapeData(text) {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function run(env) {
  try {
    const inputs = parseInputs(env);
    const eventPath = env.GITHUB_EVENT_PATH;
    if (!eventPath) {
      throw new Error("GITHUB_EVENT_PATH is not set.");
    }
    const event = parseEvent(readFileSync(eventPath, "utf8"));
    if (!event.pull_request) {
      console.log("::notice title=PR body::Not a pull_request event. Skipping the check.");
      return 0;
    }
    const result = checkSections(event.pull_request.body, inputs);
    if (result.ok) {
      console.log("::notice title=PR body::All required sections are present.");
      return 0;
    }
    for (const problem of result.problems) {
      console.log(`::error title=PR body::${escapeData(problem)}`);
    }
    return 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`::error title=PR body::${escapeData(message)}`);
    return 1;
  }
}
function isEntryPoint() {
  const entry = process.argv[1];
  if (entry === undefined || !existsSync(entry))
    return false;
  return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
}
if (isEntryPoint()) {
  process.exitCode = run(process.env);
}
export {
  run
};
