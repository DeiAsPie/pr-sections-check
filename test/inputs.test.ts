import { expect, test } from 'bun:test';
import { checkSections } from '../src/check.ts';
import { type Env, parseInputs } from '../src/inputs.ts';

// The env-to-result seam: an environment record and a PR body in, a check result out.
function checkEnv(env: Env, body: string) {
  return checkSections(body, parseInputs(env));
}

test('reads false, False, 0 and no as a flag turned off', () => {
  for (const value of ['false', 'False', '0', 'no']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(false);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      false,
    );
  }
});

test('an unset or blank sections input gives the four default sections', () => {
  const defaults = ['Merge order', 'Summary', 'Evidence', 'Merge Danger'];
  expect(parseInputs({}).sections).toEqual(defaults);
  expect(parseInputs({ INPUT_SECTIONS: '' }).sections).toEqual(defaults);
  expect(parseInputs({ INPUT_SECTIONS: '  \n  ' }).sections).toEqual(defaults);
});

test('drops a line that is only ## like an empty line', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: '##\n## Context\n  ##  \n' }).sections,
  ).toEqual(['Context']);
});

test('keeps a line ##Summary without a space as the literal name', () => {
  expect(parseInputs({ INPUT_SECTIONS: '##Summary' }).sections).toEqual([
    '##Summary',
  ]);
});

test('a section list with no usable name fails with a clear error', () => {
  for (const sections of ['\n##\n  \n', '##\n## \n  ##  ', '#\n  ###  \n# #']) {
    expect(() => parseInputs({ INPUT_SECTIONS: sections })).toThrow(
      'Input sections names no section.',
    );
  }
});

test('reads one section per line and drops a leading ##', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: '## Context\n Notes \n\n## Risks' }).sections,
  ).toEqual(['Context', 'Notes', 'Risks']);
});

test('true, yes and 1 turn a flag on', () => {
  for (const value of ['true', 'yes', '1']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(true);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      true,
    );
  }
});

test('ordered defaults to true', () => {
  expect(parseInputs({}).ordered).toBe(true);
});

test('require-content defaults to true', () => {
  expect(parseInputs({}).requireContent).toBe(true);
});

test('flag values work in any case with surrounding spaces', () => {
  for (const value of ['TRUE', ' Yes ', '1 ', ' True']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(true);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      true,
    );
  }
  for (const value of [' FALSE', 'No ', ' 0 ', 'fAlSe']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(false);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      false,
    );
  }
});

test('a blank flag input uses the default', () => {
  for (const value of ['', '   ']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(true);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      true,
    );
  }
});

test('an unknown flag value fails with an error that names the input', () => {
  expect(() => parseInputs({ INPUT_ORDERED: 'maybe' })).toThrow(
    'Input ordered must be true, yes, 1, false, no or 0.',
  );
  expect(() => parseInputs({ 'INPUT_REQUIRE-CONTENT': 'maybe' })).toThrow(
    'Input require-content must be true, yes, 1, false, no or 0.',
  );
});

test('a leading ## on a name line is removed', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: '## Context\n##   Notes' }).sections,
  ).toEqual(['Context', 'Notes']);
});

test('blank lines in the section list are ignored', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: '\n\nContext\n   \nNotes\n\n' }).sections,
  ).toEqual(['Context', 'Notes']);
});

test('a section list of one name passes', () => {
  expect(parseInputs({ INPUT_SECTIONS: 'Context' }).sections).toEqual([
    'Context',
  ]);
});

test('a name with two closing hash runs fails on a heading with one run', () => {
  const env = { INPUT_SECTIONS: 'Summary # #' };
  expect(checkEnv(env, '## Summary\nAdds a check.')).toEqual({
    ok: false,
    problems: ['Missing section: ## Summary #'],
  });
  expect(checkEnv(env, '## Summary # #\nAdds a check.')).toEqual({
    ok: true,
    problems: [],
  });
});

test('a name with closing hashes matches the same heading as the plain name', () => {
  const plain = ['## Summary', 'Adds a check.'].join('\n');
  const closed = ['## Summary #', 'Adds a check.'].join('\n');
  expect(checkEnv({ INPUT_SECTIONS: 'Summary #' }, plain)).toEqual({
    ok: true,
    problems: [],
  });
  expect(checkEnv({ INPUT_SECTIONS: 'Summary #' }, closed)).toEqual({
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
    checkEnv(
      { INPUT_SECTIONS: '  merge ORDER \nsummary  \n EVIDENCE\nmerge danger ' },
      body,
    ),
  ).toEqual({ ok: true, problems: [] });
});

test('the Missing section message shows the clean name', () => {
  expect(
    checkEnv({ INPUT_SECTIONS: '  Risks ##  \nmerge Order #\nNotes' }, ''),
  ).toEqual({
    ok: false,
    problems: [
      'Missing section: ## Risks',
      'Missing section: ## merge Order',
      'Missing section: ## Notes',
    ],
  });
});

test('reads a section name with a long run of tabs in under 250 ms', () => {
  const name = `a${'\t'.repeat(50000)}b`;
  const started = performance.now();
  const { sections } = parseInputs({ INPUT_SECTIONS: name });
  const elapsed = performance.now() - started;
  expect(sections).toEqual([name]);
  expect(elapsed).toBeLessThan(250);
});

test('a section name drops a closing run of hashes only after a space or tab', () => {
  const cases: [string, string[]][] = [
    ['Summary #', ['Summary']],
    ['Summary  ##', ['Summary']],
    ['C#', ['C#']],
    ['Summary #\t', ['Summary']],
  ];
  for (const [input, expected] of cases) {
    expect(parseInputs({ INPUT_SECTIONS: input }).sections).toEqual(expected);
  }
});
