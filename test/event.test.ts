import { expect, test } from 'bun:test';
import { parseEvent } from '../src/event.ts';

test('reads an event file that holds a JSON object', () => {
  expect(parseEvent('{"pull_request":{"body":"## Summary"}}')).toEqual({
    pull_request: { body: '## Summary' },
  });
});

test('rejects an event file that holds JSON null with a clear message', () => {
  expect(() => parseEvent('null')).toThrow(
    'Event file does not hold a JSON object.',
  );
});

test('rejects an event file that holds a JSON value other than an object', () => {
  for (const text of ['42', '"text"', 'true', '[]']) {
    expect(() => parseEvent(text)).toThrow(
      'Event file does not hold a JSON object.',
    );
  }
});
