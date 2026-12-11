export interface PullRequest {
  readonly body?: string | null | undefined;
}

export interface PullRequestEvent {
  readonly pull_request?: PullRequest | undefined;
}

const EMPTY = 'Event file is empty.';
const NOT_OBJECT = 'Event file does not hold a JSON object.';

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBody(value: unknown): string | null | undefined {
  if (value === undefined || value === null || typeof value === 'string')
    return value;
  throw new Error('Event field pull_request.body is not a string.');
}

// Parses the event file and checks the shape the action reads. Empty text,
// malformed JSON, a non-object root and a wrong-typed field each throw a
// clear message.
export function parseEvent(text: string): PullRequestEvent {
  if (text.trim() === '') throw new Error(EMPTY);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Event file is not valid JSON.');
  }
  if (!isRecord(parsed)) throw new Error(NOT_OBJECT);
  const pr = parsed.pull_request;
  if (pr === undefined) return {};
  if (!isRecord(pr))
    throw new Error('Event field pull_request is not an object.');
  return { pull_request: { body: readBody(pr.body) } };
}
