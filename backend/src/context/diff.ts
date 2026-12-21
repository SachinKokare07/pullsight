// GitHub gives us a "patch" per file. The AI needs the line number of each added line,
// so we label every line with its number in the NEW version of the file.
// We also remember the text of each added line, for fingerprints later.
export function annotatePatch(patch: string): { text: string; addedText: Map<number, string> } {
  const out: string[] = [];
  const addedText = new Map<number, string>();
  let newLine = 0;

  for (const raw of patch.split('\n')) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLine = Number(hunk[1]);
      out.push(raw);
    } else if (raw.startsWith('+')) {
      out.push(`L${newLine} +${raw.slice(1)}`);
      addedText.set(newLine, raw.slice(1));
      newLine++;
    } else if (raw.startsWith('-')) {
      out.push(`     -${raw.slice(1)}`);
    } else if (raw.startsWith(' ')) {
      out.push(`L${newLine}  ${raw.slice(1)}`);
      newLine++;
    } else {
      out.push(raw);
    }
  }
  return { text: out.join('\n'), addedText };
}