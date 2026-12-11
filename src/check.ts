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

function scanHeadings(body: string): { lines: string[]; headings: Heading[] } {
  const lines = body.split(/\r?\n/);
  const headings: Heading[] = [];
  let fence: string | null = null;
  lines.forEach((text, line) => {
    if (fence !== null) {
      const close = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(text);
      if (
        close?.[1] !== undefined &&
        close[1][0] === fence[0] &&
        close[1].length >= fence.length
      )
        fence = null;
      return;
    }
    const open = /^ {0,3}(\x60{3,}|~{3,})/.exec(text);
    if (open?.[1] !== undefined) {
      fence = open[1];
      return;
    }
    const h = /^ {0,3}##[ \t]+(.*?)[ \t]*$/.exec(text);
    if (h?.[1] !== undefined)
      headings.push({ key: h[1].trim().toLowerCase(), line });
  });
  return { lines, headings };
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
  const { lines, headings } = scanHeadings(
    typeof body === 'string' ? body : '',
  );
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
      .join('\n')
      .replace(/<!--[\s\S]*?-->/g, '')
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
