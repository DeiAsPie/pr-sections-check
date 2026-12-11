# pr-sections-check

A GitHub Action. It fails a pull request when its body lacks required level 2 headings.

The action has no runtime dependencies. It makes no network call and needs no token or secret. The source is TypeScript. Bun builds it into `dist/index.js`. The action runs that file on Node 24.

The license is AGPL-3.0-only. See the `license` field in `package.json`.

## What it checks

- Each required section needs a heading `## <name>` at level 2.
- Matching ignores case and spaces around the name.
- Headings inside fenced code blocks are ignored. Backtick fences and tilde fences both count.
- A fence that is not closed runs to the end of the body. Headings after it are ignored.
- Lines can end in LF or CRLF.
- A section body runs to the next level 2 heading, or to the end of the body.
- With `require-content` on, a section fails when it holds only whitespace or HTML comments.
- With `ordered` on, the sections must appear in the order of the `sections` input.
- A PR body that is null or absent counts as empty. Every section is then missing. Any other non-string body fails the run.

The default sections are: Merge order, Summary, Evidence, Merge Danger.

## Usage

```yaml
name: PR body check

on:
  pull_request:
    types: [opened, edited, synchronize]

jobs:
  check-pr-body:
    runs-on: ubuntu-latest
    steps:
      - uses: OWNER/pr-sections-check@v1
```

Replace OWNER with the owner of the repository that hosts this action.
The action reads the event file only. It needs no token permission.

## Inputs

| Name            | Required | Default                                                     | Meaning                                                                                                                            |
| --------------- | -------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| sections        | no       | Merge order, Summary, Evidence, Merge Danger (one per line) | Level 2 headings the body must contain. One name per line. A leading `## ` is optional. An empty value gives the default sections. |
| ordered         | no       | `true`                                                      | Require the sections in the listed order. Use `true` or `false`. `yes`, `no`, `1` and `0` also work. Other values fail the run.    |
| require-content | no       | `true`                                                      | Fail a section with no text. Use `true` or `false`. `yes`, `no`, `1` and `0` also work. Other values fail the run.                 |

## Result

- Every problem prints as an error annotation with the title `PR body`.
- The action exits with code 1 when a problem exists. It exits with code 0 otherwise.
- An event with no `pull_request` field prints a notice and exits with code 0. A `pull_request` value that is not an object, null included, fails the run.

## Limits

- Only level 2 headings count. Underlined (setext) headings are not read.
- Only fenced code blocks are skipped. Indented code blocks are not skipped.
- A heading inside an HTML comment does not count.
- For each name, the first matching heading is used.
- Only the PR body is checked. Commit messages and the diff are not read.

## Development

Install the dev dependencies with Bun:

```sh
bun install --frozen-lockfile
```

Run the checks:

```sh
bun run lint
bun run typecheck
bun test
```

## Rebuild dist

The action runs `dist/index.js`, not the source. After you change `src/`, run the build and commit the result with your change:

```sh
bun run build
```

CI runs `git diff --exit-code dist`. It fails when the committed `dist/index.js` does not match a fresh build.
