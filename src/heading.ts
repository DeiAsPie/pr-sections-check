// The one normalizer for section names and heading text. It drops a closing
// run of hashes and the spaces around the text. Case stays as written.
// CommonMark: a closing run of # after a space is not part of the text, and
// only spaces and tabs may follow it. So the run is removed before the trim.
// A no-break space after the run is not a closing sequence, so the run stays.
// It scans from the end of the text, one pass, so its time grows linearly.
function cleanHeading(raw: string): string {
  let hashStart = raw.length;
  while (hashStart > 0 && raw[hashStart - 1] === '#') hashStart--;
  if (hashStart === raw.length) return raw.trim();
  let cut = hashStart;
  while (cut > 0 && isSpaceOrTab(raw[cut - 1])) cut--;
  if (cut === 0) return '';
  if (cut === hashStart) return raw.trim();
  return raw.slice(0, cut).trim();
}

function isSpaceOrTab(char: string | undefined): boolean {
  return char === ' ' || char === '\t';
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

// Names given straight to the check: each is trimmed, and a name with no text is
// dropped. Closing hashes stay as written; only the settings module removes them.
export function trimNames(raw: readonly string[]): string[] {
  return raw.map((name) => name.trim()).filter(hasText);
}

// Reads names without changing them: at least one name must have text.
export function assertUsableNames(names: readonly string[]): void {
  if (!names.some(hasText)) throw new Error('Input sections names no section.');
}

// A name has text when it holds a character other than a space or a hash.
function hasText(name: string): boolean {
  return /[^\s#]/.test(name);
}
