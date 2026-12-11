export interface CheckOptions {
  readonly sections?: readonly string[];
  readonly ordered?: boolean;
  readonly requireContent?: boolean;
}

export interface CheckResult {
  readonly ok: boolean;
  readonly problems: string[];
}

export const DEFAULT_SECTIONS: readonly string[] = [
  'Merge order',
  'Summary',
  'Evidence',
  'Merge Danger',
];

interface Heading {
  readonly key: string;
  readonly line: number;
}

interface Line {
  // The text a reader sees: HTML comments removed, fenced code kept as written.
  readonly text: string;
  // True for a fence line or a line inside a fence. Headings there do not count.
  readonly fenced: boolean;
  // True when the line starts inside an HTML comment, or its first text opens
  // one. In CommonMark an HTML block runs to the end of its line, so no
  // heading starts on such a line.
  readonly inHtml: boolean;
}

interface CommentState {
  inComment: boolean;
}

// Returns the part of a line that is outside HTML comments. State carries
// across lines, so a comment may run over several lines.
function visibleText(text: string, state: CommentState): string {
  let visible = '';
  let rest = text;
  while (rest !== '') {
    if (state.inComment) {
      const end = rest.indexOf('-->');
      if (end === -1) return visible;
      state.inComment = false;
      rest = rest.slice(end + 3);
    } else {
      const start = rest.indexOf('<!--');
      if (start === -1) return visible + rest;
      visible += rest.slice(0, start);
      state.inComment = true;
      rest = rest.slice(start + 4);
    }
  }
  return visible;
}

// CommonMark: a closing run of # after a space is not part of the text.
function headingKey(raw: string): string {
  return raw
    .replace(/(^|[ \t]+)#+$/, '')
    .trim()
    .toLowerCase();
}

// The one pass over the body. HTML comments are removed here, and only here,
// so heading detection and section content see the same text. An unclosed
// comment hides every line after it.
function readLines(body: string): Line[] {
  const comment: CommentState = { inComment: false };
  let fence: string | null = null;
  return body.split(/\r?\n/).map((text): Line => {
    if (fence !== null) {
      const close = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(text);
      if (
        close?.[1] !== undefined &&
        close[1][0] === fence[0] &&
        close[1].length >= fence.length
      )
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

function scanHeadings(lines: readonly Line[]): Heading[] {
  const headings: Heading[] = [];
  lines.forEach((line, index) => {
    if (line.fenced || line.inHtml) return;
    const h = /^ {0,3}##[ \t]+(.*?)[ \t]*$/.exec(line.text);
    if (h?.[1] !== undefined)
      headings.push({ key: headingKey(h[1]), line: index });
  });
  return headings;
}

export function checkSections(
  body: unknown,
  options: CheckOptions = {},
): CheckResult {
  const sections = (options.sections ?? DEFAULT_SECTIONS)
    .map((s) => s.trim())
    .filter((s) => s !== '');
  const ordered = options.ordered ?? true;
  const requireContent = options.requireContent ?? true;
  const lines = readLines(typeof body === 'string' ? body : '');
  const headings = scanHeadings(lines);
  const problems: string[] = [];
  const placed: { name: string; line: number }[] = [];
  for (const name of sections) {
    const index = headings.findIndex((h) => h.key === name.toLowerCase());
    const heading = headings[index];
    if (heading === undefined) {
      problems.push(`Missing section: ## ${name}`);
      continue;
    }
    const next = headings[index + 1];
    const end = next === undefined ? lines.length : next.line;
    const content = lines
      .slice(heading.line + 1, end)
      .map((line) => line.text)
      .join('\n')
      .trim();
    if (requireContent && content === '')
      problems.push(`Empty section: ## ${name}`);
    placed.push({ name, line: heading.line });
  }
  if (ordered) {
    for (let i = 1; i < placed.length; i++) {
      const prev = placed[i - 1];
      const cur = placed[i];
      if (prev !== undefined && cur !== undefined && cur.line < prev.line) {
        problems.push(
          'Section out of order: ## ' +
            cur.name +
            ' must come after ## ' +
            prev.name,
        );
      }
    }
  }
  return { ok: problems.length === 0, problems };
}
