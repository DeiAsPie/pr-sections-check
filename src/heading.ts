// The one normalizer for section names and heading text. It drops the spaces
// around the text and a closing run of hashes. Case stays as written.
// CommonMark: a closing run of # after a space is not part of the text.
export function cleanHeading(raw: string): string {
  return raw
    .trim()
    .replace(/(^|[ \t]+)#+$/, '')
    .trim();
}

// The key that a heading is matched by: cleanHeading in lower case.
export function headingKey(raw: string): string {
  return cleanHeading(raw).toLowerCase();
}

// The one rule for a usable name: after normalization it has text. A name made
// only of hash characters, or nothing, counts as no name. A list with no usable
// name is an error on every path.
export function requireUsableNames(raw: readonly string[]): string[] {
  const names = raw.map(cleanHeading).filter(hasText);
  assertUsableNames(names);
  return names;
}

// Reads names without changing them: at least one name must have text.
export function assertUsableNames(names: readonly string[]): void {
  if (!names.some(hasText)) throw new Error('Input sections names no section.');
}

// A name has text when it holds a character other than a space or a hash.
function hasText(name: string): boolean {
  return /[^\s#]/.test(name);
}
