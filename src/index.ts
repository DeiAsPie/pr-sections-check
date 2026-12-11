import { readFileSync } from 'node:fs';
import { checkSections } from './check.ts';
import { type Env, parseInputs } from './inputs.ts';

interface PullRequestEvent {
  readonly pull_request?: { readonly body?: unknown };
}

function escapeData(text: string): string {
  return text.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function run(env: Env): number {
  const inputs = parseInputs(env);
  const eventPath = env.GITHUB_EVENT_PATH;
  if (!eventPath) {
    throw new Error('GITHUB_EVENT_PATH is not set.');
  }
  const event = JSON.parse(readFileSync(eventPath, 'utf8')) as PullRequestEvent;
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
}

try {
  process.exitCode = run(process.env);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  console.log(`::error title=PR body::${escapeData(message)}`);
  process.exitCode = 1;
}
