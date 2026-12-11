import { expect, test } from 'bun:test';
import { DEFAULT_SECTIONS } from '../src/check.ts';
import { parseInputs } from '../src/inputs.ts';

test('reads false, False, 0 and no as a flag turned off', () => {
  for (const value of ['false', 'False', '0', 'no']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(false);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      false,
    );
  }
});

test('empty sections input gives the default sections', () => {
  expect(parseInputs({}).sections).toEqual(DEFAULT_SECTIONS);
  expect(parseInputs({ INPUT_SECTIONS: '  \n  ' }).sections).toEqual(
    DEFAULT_SECTIONS,
  );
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

test('rejects a sections input that holds only ## lines', () => {
  expect(() => parseInputs({ INPUT_SECTIONS: '##\n  ##' })).toThrow(
    'Input sections names no section.',
  );
});

test('reads one section per line and drops a leading ##', () => {
  expect(
    parseInputs({ INPUT_SECTIONS: '## Context\n Notes \n\n## Risks' }).sections,
  ).toEqual(['Context', 'Notes', 'Risks']);
});

test('true, yes, 1 and an unset flag turn a flag on', () => {
  for (const value of ['true', 'yes', '1']) {
    expect(parseInputs({ INPUT_ORDERED: value }).ordered).toBe(true);
    expect(parseInputs({ 'INPUT_REQUIRE-CONTENT': value }).requireContent).toBe(
      true,
    );
  }
  expect(parseInputs({}).ordered).toBe(true);
  expect(parseInputs({}).requireContent).toBe(true);
});

test('rejects a flag value that is neither on nor off', () => {
  expect(() => parseInputs({ INPUT_ORDERED: 'maybe' })).toThrow(
    'Input ordered must be true, yes, 1, false, no or 0.',
  );
});
