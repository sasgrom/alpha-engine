import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { appendReferenceScreenLog, readReferenceScreenLog, REFERENCE_SCREEN_LOG, REFERENCE_SCREEN_RULE, sessionLoggable, type ReferenceScreenLogLine } from "./reference-screen-log";

const directories: string[] = [];
const temp = () => { const directory = mkdtempSync(path.join(tmpdir(), "reference-screen-log-")); directories.push(directory); return directory; };
afterEach(() => { while (directories.length) rmSync(directories.pop()!, { recursive: true, force: true }); });

const line = (session: string, over: Partial<ReferenceScreenLogLine> = {}): ReferenceScreenLogLine => ({
  rule: REFERENCE_SCREEN_RULE, session, builtAt: `${session}T23:40:00.000Z`, statementsBuiltAt: `${session}T14:10:00.000Z`,
  closes: { 320193: 280.5, 1045810: 181.2 }, marketValues: { 320193: 4.1e12, 1045810: 4.4e12 },
  screens: { magic: [320193], acquirers: [], piotroski: [], graham: [], lynch: [], buffett: [320193], avoid: [1045810] },
  eligible: { magic: 697, acquirers: 655, piotroski: 79, graham: 748, lynch: 555, buffett: 520, avoid: 887 },
  ...over,
});

describe("the reference screens' log", () => {
  it("lives with the research data on D:", () => {
    expect(REFERENCE_SCREEN_LOG).toBe("D:/research/alpha-engine/screens/reference-r1.jsonl");
  });

  it("logs a session on the evening of its close only", () => {
    // Tuesday's close is 21:00 UTC; the evening build runs an hour or two later
    expect(sessionLoggable("2026-12-08", Date.parse("2026-12-08T22:45:00Z"))).toBe(true);
    expect(sessionLoggable("2026-12-08", Date.parse("2026-12-09T09:00:00Z"))).toBe(true);
    // the next morning's build has read the night's filings
    expect(sessionLoggable("2026-12-08", Date.parse("2026-12-09T13:30:00Z"))).toBe(false);
    // a Friday close met on Saturday
    expect(sessionLoggable("2026-12-04", Date.parse("2026-12-05T18:00:00Z"))).toBe(false);
    expect(sessionLoggable("not a date", Date.parse("2026-12-08T22:45:00Z"))).toBe(false);
  });

  it("starts empty, makes its folder under a root that is there, and adds one line a session", () => {
    const file = path.join(temp(), "screens", "reference-r1.jsonl");
    expect(readReferenceScreenLog(file)).toEqual([]);
    expect(appendReferenceScreenLog(line("2026-12-08"), file)).toBe("appended");
    expect(appendReferenceScreenLog(line("2026-12-09", { closes: { 320193: 282 } }), file)).toBe("appended");
    const lines = readReferenceScreenLog(file);
    expect(lines.map((entry) => entry.session)).toEqual(["2026-12-08", "2026-12-09"]);
    expect(lines[0]).toEqual(line("2026-12-08"));
    expect(readFileSync(file, "utf8").split("\n")).toHaveLength(3);          // two lines, each ended by a line feed
  });

  it("keeps the first line of a session: a second build of the same close changes nothing", () => {
    const file = path.join(temp(), "screens", "log.jsonl");
    appendReferenceScreenLog(line("2026-12-08"), file);
    const before = readFileSync(file, "utf8");
    const later = line("2026-12-08", { builtAt: "2026-12-09T05:00:00.000Z", screens: { ...line("x").screens, magic: [1045810] } });
    expect(appendReferenceScreenLog(later, file)).toBe("kept");
    expect(readFileSync(file, "utf8")).toBe(before);
    expect(readReferenceScreenLog(file)[0].screens.magic).toEqual([320193]);
  });

  it("refuses a session older than the last one, a line without closes and a line that is not the rule's", () => {
    const file = path.join(temp(), "screens", "log.jsonl");
    appendReferenceScreenLog(line("2026-12-08"), file);
    const before = readFileSync(file, "utf8");
    expect(() => appendReferenceScreenLog(line("2026-12-07"), file)).toThrow(/2026-12-07 is older than the last logged session 2026-12-08/);
    expect(() => appendReferenceScreenLog(line("2026-12-09", { closes: {} }), file)).toThrow(/has no closes/);
    expect(() => appendReferenceScreenLog(line("2026-12-09", { rule: "r0" as never }), file)).toThrow(/not a line of rule r1/);
    expect(() => appendReferenceScreenLog(line("12/09/2026"), file)).toThrow(/not a line of rule r1/);
    const short = { ...line("2026-12-09").screens } as Record<string, number[]>;
    delete short.avoid;
    expect(() => appendReferenceScreenLog(line("2026-12-09", { screens: short as never }), file)).toThrow(/lacks the screen avoid/);
    expect(readFileSync(file, "utf8")).toBe(before);
  });

  it("does not read a log whose root is away as an empty log", () => {
    const file = path.join(temp(), "drive-that-dropped", "screens", "reference-r1.jsonl");
    expect(() => readReferenceScreenLog(file)).toThrow(/is not reachable; the log was not read/);
  });

  it("writes nothing and makes no folder when the root is away", () => {
    const root = path.join(temp(), "drive-away");
    const file = path.join(root, "screens", "log.jsonl");
    expect(() => appendReferenceScreenLog(line("2026-12-08"), file)).toThrow(/is not reachable; nothing was written/);
    expect(existsSync(root)).toBe(false);
  });

  it("stops at a broken line or a line out of order, never skipping it", () => {
    const folder = temp();
    const broken = path.join(folder, "broken.jsonl");
    writeFileSync(broken, `${JSON.stringify(line("2026-12-08"))}\n{"rule":"r1","session":"2026-12-09","closes"\n`, "utf8");
    expect(() => readReferenceScreenLog(broken)).toThrow(/broken\.jsonl/);
    const unordered = path.join(folder, "unordered.jsonl");
    writeFileSync(unordered, `${JSON.stringify(line("2026-12-09"))}\n${JSON.stringify(line("2026-12-08"))}\n`, "utf8");
    expect(() => readReferenceScreenLog(unordered)).toThrow(/line 2 \(2026-12-08\) does not follow 2026-12-09/);
    const twice = path.join(folder, "twice.jsonl");
    writeFileSync(twice, `${JSON.stringify(line("2026-12-08"))}\n${JSON.stringify(line("2026-12-08"))}\n`, "utf8");
    expect(() => readReferenceScreenLog(twice)).toThrow(/does not follow/);
    // an append never repairs or extends a log it cannot read
    expect(() => appendReferenceScreenLog(line("2026-12-10"), broken)).toThrow(/broken\.jsonl/);
  });
});
