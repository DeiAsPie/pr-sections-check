// src/index.ts
import { readFileSync } from "node:fs";

// src/check.ts
var DEFAULT_SECTIONS = [
  "Merge order",
  "Summary",
  "Evidence",
  "Merge Danger"
];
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
function headingKey(raw) {
  return raw.replace(/(^|[ \t]+)#+$/, "").trim().toLowerCase();
}
function scanHeadings(body) {
  const lines = body.split(/\r?\n/);
  const headings = [];
  const comment = { inComment: false };
  let fence = null;
  lines.forEach((text, line) => {
    if (fence !== null) {
      const close = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(text);
      if (close?.[1] !== undefined && close[1][0] === fence[0] && close[1].length >= fence.length)
        fence = null;
      return;
    }
    if (!comment.inComment) {
      const open = /^ {0,3}(\x60{3,}|~{3,})/.exec(text);
      if (open?.[1] !== undefined) {
        fence = open[1];
        return;
      }
    }
    const h = /^ {0,3}##[ \t]+(.*?)[ \t]*$/.exec(visibleText(text, comment));
    if (h?.[1] !== undefined)
      headings.push({ key: headingKey(h[1]), line });
  });
  return { lines, headings };
}
function checkSections(body, options = {}) {
  const sections = (options.sections ?? DEFAULT_SECTIONS).map((s) => s.trim()).filter((s) => s !== "");
  const ordered = options.ordered ?? true;
  const requireContent = options.requireContent ?? true;
  const { lines, headings } = scanHeadings(typeof body === "string" ? body : "");
  const problems = [];
  const placed = [];
  for (const name of sections) {
    const index = headings.findIndex((h) => h.key === name.toLowerCase());
    const heading = headings[index];
    if (heading === undefined) {
      problems.push(`Missing section: ## ${name}`);
      continue;
    }
    const next = headings[index + 1];
    const end = next === undefined ? lines.length : next.line;
    const content = lines.slice(heading.line + 1, end).join(`
`).replace(/<!--[\s\S]*?-->/g, "").trim();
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
function parseEvent(text) {
  const event = JSON.parse(text);
  if (typeof event !== "object" || event === null || Array.isArray(event)) {
    throw new Error("Event file does not hold a JSON object.");
  }
  return event;
}

// src/inputs.ts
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
  const sections = raw === undefined ? DEFAULT_SECTIONS : raw.split(`
`).map((line) => line.trim().replace(/^##\s+/, "")).filter((line) => line !== "");
  return {
    sections,
    ordered: readFlag(env, "ordered", true),
    requireContent: readFlag(env, "require-content", true)
  };
}

// src/index.ts
function escapeData(text) {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function run(env) {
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
}
try {
  process.exitCode = run(process.env);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.log(`::error title=PR body::${escapeData(message)}`);
  process.exitCode = 1;
}
