export interface PullRequestEvent {
  readonly pull_request?: { readonly body?: unknown };
}

// Parses the event file. Any value that is not a JSON object is an error.
export function parseEvent(text: string): PullRequestEvent {
  const event: unknown = JSON.parse(text);
  if (typeof event !== 'object' || event === null || Array.isArray(event)) {
    throw new Error('Event file does not hold a JSON object.');
  }
  return event as PullRequestEvent;
}
