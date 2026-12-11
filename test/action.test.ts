import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_ORDERED,
  DEFAULT_REQUIRE_CONTENT,
  DEFAULT_SECTIONS,
} from '../src/inputs.ts';

const metadata: unknown = Bun.YAML.parse(
  readFileSync(new URL('../action.yml', import.meta.url), 'utf8'),
);

function metadataDefault(name: string): string {
  const inputs = (metadata as { inputs: Record<string, { default?: unknown }> })
    .inputs;
  const value = inputs[name]?.default;
  if (typeof value !== 'string') throw new Error(`no default for ${name}`);
  return value;
}

test('Action metadata defaults equal the module defaults', () => {
  const sections = metadataDefault('sections')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
  expect(sections).toEqual([...DEFAULT_SECTIONS]);
  expect(metadataDefault('ordered')).toBe(String(DEFAULT_ORDERED));
  expect(metadataDefault('require-content')).toBe(
    String(DEFAULT_REQUIRE_CONTENT),
  );
});
