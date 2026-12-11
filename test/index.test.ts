import { afterEach, expect, mock, spyOn, test } from 'bun:test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../src/index.ts';

const FULL_BODY = [
  '## Merge order',
  'Stack note.',
  '## Summary',
  'Adds a check.',
  '## Evidence',
  'Tests pass.',
  '## Merge Danger',
  'Two-way door.',
].join('\n');

const dirs: string[] = [];

afterEach(() => {
  mock.restore();
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

function eventFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'pr-sections-'));
  dirs.push(dir);
  const path = join(dir, 'event.json');
  writeFileSync(path, content);
  return path;
}

function captureLog(): () => string[] {
  const log = spyOn(console, 'log').mockImplementation(() => {});
  return () => log.mock.calls.map((args) => args.map(String).join(' '));
}

test('passes a pull request whose body has every section', () => {
  const output = captureLog();
  const path = eventFile(JSON.stringify({ pull_request: { body: FULL_BODY } }));
  expect(run({ GITHUB_EVENT_PATH: path })).toBe(0);
  expect(output()).toEqual([
    '::notice title=PR body::All required sections are present.',
  ]);
});

test('fails a pull request whose body lacks sections, one error line each', () => {
  const output = captureLog();
  const body = '## Summary\nAdds a check.\n## Merge Danger\nTwo-way door.';
  const path = eventFile(JSON.stringify({ pull_request: { body } }));
  expect(run({ GITHUB_EVENT_PATH: path })).toBe(1);
  expect(output()).toEqual([
    '::error title=PR body::Missing section: ## Merge order',
    '::error title=PR body::Missing section: ## Evidence',
  ]);
});

test('skips an event that holds no pull_request object', () => {
  const output = captureLog();
  const path = eventFile(JSON.stringify({ action: 'push' }));
  expect(run({ GITHUB_EVENT_PATH: path })).toBe(0);
  expect(output()).toEqual([
    '::notice title=PR body::Not a pull_request event. Skipping the check.',
  ]);
});

test('fails with an error line when GITHUB_EVENT_PATH is unset', () => {
  const output = captureLog();
  expect(run({})).toBe(1);
  expect(output()).toEqual([
    '::error title=PR body::GITHUB_EVENT_PATH is not set.',
  ]);
});

test('fails with an error line when the event file cannot be read', () => {
  const output = captureLog();
  const path = join(tmpdir(), 'pr-sections-missing-dir', 'event.json');
  expect(run({ GITHUB_EVENT_PATH: path })).toBe(1);
  const lines = output();
  expect(lines.length).toBe(1);
  expect(lines[0]).toStartWith('::error title=PR body::');
  expect(lines[0]).toContain('ENOENT');
});
