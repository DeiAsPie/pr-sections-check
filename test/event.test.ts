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

test('rejects an empty or blank event file with an empty-file message', () => {
  for (const text of ['', '  \n']) {
    expect(() => parseEvent(text)).toThrow('Event file is empty.');
  }
});

test('rejects malformed JSON with a message that names the problem', () => {
  expect(() => parseEvent('{')).toThrow('Event file is not valid JSON.');
});

test('rejects a pull_request value that is not an object', () => {
  expect(() => parseEvent('{"pull_request":"text"}')).toThrow(
    'Event field pull_request is not an object.',
  );
});

test('rejects a pull request body that is neither a string nor null', () => {
  expect(() => parseEvent('{"pull_request":{"body":42}}')).toThrow(
    'Event field pull_request.body is not a string.',
  );
});

test('reads a pull request whose body is null or absent', () => {
  expect(parseEvent('{"pull_request":{"body":null}}')).toEqual({
    pull_request: { body: null },
  });
  expect(parseEvent('{"pull_request":{}}')).toEqual({
    pull_request: {},
  });
});
