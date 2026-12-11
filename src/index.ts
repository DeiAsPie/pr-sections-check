import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkSections } from './check.ts';
import { parseEvent } from './event.ts';
import { type Env, parseInputs } from './inputs.ts';

function escapeData(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

// Runs the check and returns the exit code. Every failure prints an error
// annotation here, so the caller only sets the exit code.
export function run(env: Env): number {
  try {
    const inputs = parseInputs(env);
    const eventPath = env.GITHUB_EVENT_PATH;
    if (!eventPath) {
      throw new Error('GITHUB_EVENT_PATH is not set.');
    }
    const event = parseEvent(readFileSync(eventPath, 'utf8'));
    if (!event.pull_request) {
      console.log(
        '::notice title=PR body::Not a pull_request event. Skipping the check.',
      );
      return 0;
    }

    const result = checkSections(event.pull_request.body, inputs);
    if (result.ok) {
      console.log('::notice title=PR body::All required sections are present.');
      return 0;
    }
    for (const problem of result.problems) {
      console.log(`::error title=PR body::${escapeData(problem)}`);
    }
    return 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(`::error title=PR body::${escapeData(message)}`);
    return 1;
  }
}

// True when this file is the program the runtime started, not an import
// from a test. The bundled dist/index.js is its own entry when Node runs it.
function isEntryPoint(): boolean {
  const entry = process.argv[1];
  if (entry === undefined || !existsSync(entry)) return false;
  return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
}

if (isEntryPoint()) {
  process.exitCode = run(process.env);
}
