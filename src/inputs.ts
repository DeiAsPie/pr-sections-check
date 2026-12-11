import { DEFAULT_SECTIONS } from './check.ts';

export interface Inputs {
  readonly sections: readonly string[];
  readonly ordered: boolean;
  readonly requireContent: boolean;
}

export type Env = Readonly<Record<string, string | undefined>>;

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

export function parseInputs(env: Env): Inputs {
  const raw = readInput(env, 'sections');
  const sections =
    raw === undefined
      ? DEFAULT_SECTIONS
      : raw
          .split('\n')
          .map((line) => line.trim().replace(/^##\s+/, ''))
          .filter((line) => line !== '');
  return {
    sections,
    ordered: readFlag(env, 'ordered', true),
    requireContent: readFlag(env, 'require-content', true),
  };
}
