import { usableNames } from './heading.ts';

// Finished settings. The check applies no default of its own.
export interface CheckSettings {
  readonly sections: readonly string[];
  readonly ordered: boolean;
  readonly requireContent: boolean;
}

export type Env = Readonly<Record<string, string | undefined>>;

// The only copy of each default and each flag rule outside action.yml.
// test/action.test.ts checks that action.yml repeats these values.
export const DEFAULT_SECTIONS: readonly string[] = [
  'Merge order',
  'Summary',
  'Evidence',
  'Merge Danger',
];
export const DEFAULT_ORDERED = true;
export const DEFAULT_REQUIRE_CONTENT = true;

const ON = new Set(['true', 'yes', '1']);
const OFF = new Set(['false', 'no', '0']);

function readInput(env: Env, name: string): string | undefined {
  const value = env[`INPUT_${name.replace(/ /g, '_').toUpperCase()}`];
  return value === undefined || value.trim() === '' ? undefined : value;
}

function readFlag(env: Env, name: string, fallback: boolean): boolean {
  const raw = readInput(env, name);
  if (raw === undefined) return fallback;
  const value = raw.trim().toLowerCase();
  if (ON.has(value)) return true;
  if (OFF.has(value)) return false;
  throw new Error(`Input ${name} must be true, yes, 1, false, no or 0.`);
}

export function parseInputs(env: Env): CheckSettings {
  const raw = readInput(env, 'sections');
  const sections =
    raw === undefined
      ? DEFAULT_SECTIONS
      : usableNames(
          raw.split('\n').map((line) => line.trim().replace(/^##(\s+|$)/, '')),
        );
  return {
    sections,
    ordered: readFlag(env, 'ordered', DEFAULT_ORDERED),
    requireContent: readFlag(env, 'require-content', DEFAULT_REQUIRE_CONTENT),
  };
}
