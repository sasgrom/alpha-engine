/**
 * K46: proves that the handoff archive and the current handoff together still hold every section of the handoff as it
 * was before the split, byte for byte (line endings compared as LF, since Git may check files out with CRLF).
 *
 *   npx tsx scripts/check-handoff-archive.mts <commit before the split>
 *
 * - docs/archive/KIMI_CODE_HANDOFF-1-300.md, from its "## 1. " heading on, must equal the original from "## 1. " up to
 *   "## 301. ", followed only by the closing line ARCHIVE_FOOTER (the verbatim part ends with the blank line that
 *   separated section 300 from 301; the footer keeps the file from ending on a blank line).
 * - docs/KIMI_CODE_HANDOFF.md, from its "## 301. " heading on, must begin with the original from "## 301. " to its end;
 *   sections written after the split follow it.
 * Exit code 1 when either check fails.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ARCHIVE_FOOTER ="End of sections 1–300. Section 301 onward: `docs/KIMI_CODE_HANDOFF.md`.\n";
const commit = process.argv[2];
if (!commit) throw new Error("usage: npx tsx scripts/check-handoff-archive.mts <commit before the split>");
const lf = (text: string) => text.replace(/\r\n/g, "\n");
const original = lf(execFileSync("git", ["show", `${commit}:docs/KIMI_CODE_HANDOFF.md`], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }));
const archive = lf(readFileSync("docs/archive/KIMI_CODE_HANDOFF-1-300.md", "utf8"));
const handoff = lf(readFileSync("docs/KIMI_CODE_HANDOFF.md", "utf8"));

const sectionStart = (text: string, heading: string) => {
  const at = text.indexOf(`\n${heading}`);
  if (at < 0) throw new Error(`no "${heading}" heading`);
  return at + 1;
};
const first = sectionStart(original, "## 1. "), split = sectionStart(original, "## 301. ");
const archived = original.slice(first, split), kept = original.slice(split);
const archiveBody = archive.slice(sectionStart(archive, "## 1. "));
const handoffTail = handoff.slice(sectionStart(handoff, "## 301. "));
const result = {
  commit,
  originalBytes: Buffer.byteLength(original),
  sections1to300Bytes: Buffer.byteLength(archived),
  sections301onBytes: Buffer.byteLength(kept),
  archiveEqualsSections1to300: archiveBody === archived + ARCHIVE_FOOTER,
  handoffKeepsSections301on: handoffTail.startsWith(kept),
  bytesWrittenAfterSplit: Buffer.byteLength(handoffTail) - Buffer.byteLength(kept),
};
console.log(JSON.stringify(result, null, 1));
if (!result.archiveEqualsSections1to300 || !result.handoffKeepsSections301on) process.exit(1);
