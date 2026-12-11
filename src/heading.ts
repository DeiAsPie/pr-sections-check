// The one normalizer for section names and heading text. It drops the spaces
// around the text and a closing run of hashes. Case stays as written.
// CommonMark: a closing run of # after a space is not part of the text.
export function cleanHeading(raw: string): string {
  return raw
    .trim()
    .replace(/(^|[ \t]+)#+$/, '')
    .trim();
}

// The key that a name and a heading are matched by: cleanHeading in lower case.
export function headingKey(raw: string): string {
  return cleanHeading(raw).toLowerCase();
}
