import { expect, test } from 'bun:test';
import { parseInputs } from '../src/inputs.ts';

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
  expect(() => parseInputs({ INPUT_SECTIONS: '##\n  ##' })).toThrow(
    'Input sections names no section.',
  );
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

test('a name with closing hashes is read without them', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: 'Summary #\n## Evidence ##' }).sections,
  ).toEqual(['Summary', 'Evidence']);
});

test('a list of only hash characters names no section', () => {
  expect(() => parseInputs({ INPUT_SECTIONS: '#\n  ###  \n##' })).toThrow(
    'Input sections names no section.',
  );
});

test('a list of only blank, ## or hash lines counts as no name', () => {
  for (const sections of ['\n##\n  \n', '##\n## \n  ##  ', '#\n  ###  \n# #']) {
    expect(() => parseInputs({ INPUT_SECTIONS: sections })).toThrow(
      'Input sections names no section.',
    );
  }
});

test('one name passes and zero names fail', () => {
  expect(parseInputs({ INPUT_SECTIONS: 'Context' }).sections).toEqual([
    'Context',
  ]);
  expect(() => parseInputs({ INPUT_SECTIONS: '##' })).toThrow(
    'Input sections names no section.',
  );
});
