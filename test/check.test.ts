import { expect, test } from 'bun:test';
import { checkSections } from '../src/check.ts';

const FULL = ['Merge order', 'Summary', 'Evidence', 'Merge Danger'];
const OPTS = { sections: FULL, ordered: true, requireContent: true };
const FENCE = '\x60\x60\x60';
const TILDE = '~~~';
const LONG_FENCE = `${FENCE}\x60`;

test('passes when every required heading is present', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('reports each missing heading', () => {
  const body = [
    '## Summary',
    'Adds a check.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: [
      'Missing section: ## Merge order',
      'Missing section: ## Evidence',
    ],
  });
});

test('matches headings without case', () => {
  const body = [
    '## merge ORDER',
    'Stack note.',
    '##   Summary  ',
    'Adds a check.',
    '## EVIDENCE',
    'Tests pass.',
    '## merge danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('ignores headings inside code fences', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${FENCE}text`,
    '## Summary',
    FENCE,
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('fails on an empty section when require-content is on', () => {
  const body = [
    '## Merge order',
    '<!-- fill in later -->',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Empty section: ## Merge order'],
  });
});

test('fails when sections are out of order and ordered is on', () => {
  const body = [
    '## Summary',
    'Adds a check.',
    '## Merge order',
    'Stack note.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: [
      'Section out of order: ## Summary must come after ## Merge order',
    ],
  });
});

test('treats a null or empty body as all headings missing', () => {
  const expected = {
    ok: false,
    problems: FULL.map((s) => `Missing section: ## ${s}`),
  };
  expect(checkSections(null, OPTS)).toEqual(expected);
  expect(checkSections('', OPTS)).toEqual(expected);
});

test('honours a custom sections list', () => {
  const body = ['## Context', 'Why.', '## Notes', 'More.'].join('\n');
  expect(
    checkSections(body, { ...OPTS, sections: ['Context', 'Notes'] }),
  ).toEqual({
    ok: true,
    problems: [],
  });
  expect(
    checkSections(body, { ...OPTS, sections: ['Context', 'Risks'] }),
  ).toEqual({
    ok: false,
    problems: ['Missing section: ## Risks'],
  });
});

test('treats a non-string body as an empty body', () => {
  const expected = {
    ok: false,
    problems: FULL.map((s) => `Missing section: ## ${s}`),
  };
  expect(checkSections(42, OPTS)).toEqual(expected);
  expect(checkSections({ body: '## Summary' }, OPTS)).toEqual(expected);
});

test('reads CRLF line endings as line breaks', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\r\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('ignores headings inside tilde fences', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${TILDE}text`,
    '## Summary',
    TILDE,
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('treats headings after an unclosed fence as inside it', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${FENCE}text`,
    '## Summary',
    'Adds a check.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: [
      'Missing section: ## Summary',
      'Missing section: ## Evidence',
      'Missing section: ## Merge Danger',
    ],
  });
});

test('matches a heading that ends with a closing run of hashes', () => {
  const body = [
    '## Merge order ##',
    'Stack note.',
    '##   Summary  ##  ',
    'Adds a check.',
    '## Evidence #',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('keeps a hash that is part of heading text', () => {
  const body = ['## C#', 'Uses C#.'].join('\n');
  expect(checkSections(body, { ...OPTS, sections: ['C#'] })).toEqual({
    ok: true,
    problems: [],
  });
});

test('ignores a heading inside a one-line HTML comment', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '<!-- ## Summary -->',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('ignores a heading inside a multi-line HTML comment', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '<!--',
    '## Summary',
    'Adds a check.',
    '-->',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('treats an unclosed HTML comment as hiding the rest of the body', () => {
  const body = [
    '## Merge order',
    '<!--',
    '## Summary',
    'x',
    '## Evidence',
    'x',
    '## Merge Danger',
    'x',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: [
      'Empty section: ## Merge order',
      'Missing section: ## Summary',
      'Missing section: ## Evidence',
      'Missing section: ## Merge Danger',
    ],
  });
});

test('ignores a heading after a comment that closes on the same line', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '<!-- note --> ## Summary',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('ignores a heading on a line that closes a multi-line comment', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '<!--',
    'note',
    '--> ## Summary',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('counts a heading that ends with an inline comment', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '## Summary <!-- note -->',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('counts a heading after a comment that closed on an earlier line', () => {
  const body = [
    '<!-- note -->',
    '## Merge order',
    'Stack note.',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('passes out-of-order sections when ordered is off', () => {
  const body = [
    '## Summary',
    'Adds a check.',
    '## Merge order',
    'Stack note.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, { ...OPTS, ordered: false })).toEqual({
    ok: true,
    problems: [],
  });
});

test('fails an empty section when require-content is on', () => {
  const body = [
    '## Merge order',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Empty section: ## Merge order'],
  });
});

test('passes an empty section when require-content is off', () => {
  const body = [
    '## Merge order',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, { ...OPTS, requireContent: false })).toEqual({
    ok: true,
    problems: [],
  });
});

test('passes a section that holds only an HTML comment when require-content is off', () => {
  const body = [
    '## Merge order',
    '<!-- fill in later -->',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, { ...OPTS, requireContent: false })).toEqual({
    ok: true,
    problems: [],
  });
});

test('does not count a level 3 heading as a level 2 section', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '### Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('accepts an ATX closing run shorter or longer than the opening run', () => {
  const body = [
    '## Merge order #',
    'Stack note.',
    '## Summary ######',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger ##',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('ignores a heading indented by four spaces', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '    ## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('counts a heading indented by three spaces', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '   ## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('keeps a fence open when the closing run is shorter than the opening run', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${LONG_FENCE}text`,
    FENCE,
    '## Summary',
    LONG_FENCE,
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('keeps a fence open when the closing fence uses the other character', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${FENCE}text`,
    TILDE,
    '## Summary',
    FENCE,
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary'],
  });
});

test('closes a fence on a longer run of the same character', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    `${FENCE}text`,
    LONG_FENCE,
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(checkSections(body, OPTS)).toEqual({ ok: true, problems: [] });
});

test('a heading with closing hashes matches its required name', () => {
  const body = ['## Summary ##', 'Adds a check.'].join('\n');
  expect(checkSections(body, { ...OPTS, sections: ['Summary'] })).toEqual({
    ok: true,
    problems: [],
  });
});

test('a name with closing hashes matches the same heading as the plain name', () => {
  const plain = ['## Summary', 'Adds a check.'].join('\n');
  const closed = ['## Summary #', 'Adds a check.'].join('\n');
  expect(checkSections(plain, { ...OPTS, sections: ['Summary #'] })).toEqual({
    ok: true,
    problems: [],
  });
  expect(checkSections(closed, { ...OPTS, sections: ['Summary #'] })).toEqual({
    ok: true,
    problems: [],
  });
});

test('names match without regard to case and surrounding spaces', () => {
  const body = [
    '## Merge order',
    'Stack note.',
    '## Summary',
    'Adds a check.',
    '## Evidence',
    'Tests pass.',
    '## Merge Danger',
    'Two-way door.',
  ].join('\n');
  expect(
    checkSections(body, {
      ...OPTS,
      sections: ['  merge ORDER ', 'summary  ', ' EVIDENCE', 'merge danger '],
    }),
  ).toEqual({ ok: true, problems: [] });
});

test('the Missing section message shows the clean name', () => {
  expect(
    checkSections('', {
      ...OPTS,
      sections: ['  Risks ##  ', 'merge Order #', 'Notes'],
    }),
  ).toEqual({
    ok: false,
    problems: [
      'Missing section: ## Risks',
      'Missing section: ## merge Order',
      'Missing section: ## Notes',
    ],
  });
});

test('the check fails with an error when the section list is empty', () => {
  expect(() =>
    checkSections('## Summary\nAdds a check.', { ...OPTS, sections: [] }),
  ).toThrow('Input sections names no section.');
});

test('the check fails with an error when every name is hash characters', () => {
  expect(() =>
    checkSections('## Summary\nAdds a check.', {
      ...OPTS,
      sections: ['#', '  ###  ', '# #'],
    }),
  ).toThrow('Input sections names no section.');
});
