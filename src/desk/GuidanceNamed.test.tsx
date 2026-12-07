// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { DeskGuidanceChange } from "@contracts/desk-company";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { beforeNote, isDoubtful, isLarge } from "./pages/research/Guidance";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeAll(() => { DESK_DATA.guidanceNamed = true; });
afterAll(() => { DESK_DATA.guidanceNamed = false; });
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const rows = () => [...desk!.host.querySelectorAll("[data-guidance-changes] tbody tr")];
const cells = () => rows().map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim()));

describe("the Guidance page: the earlier figures of a change", () => {
  it("counts a large change the release accounts for itself, and marks only the ones it does not", async () => {
    desk = await mountDesk("admin", "/desk/research/guidance", "Changes of guidance");
    await waitUntil(() => rows().length > 0);
    const text = desk.host.textContent ?? "";
    // the 85% raise named in the release and the split-restated raise count; the unexplained doubling does not
    expect(text).toContain("Raised, last 90 days2");
    expect(text).toContain("Cut, last 90 days1");
    expect(text).toContain("1 larger than 25% (5 points of a margin, a rate or growth) whose earlier figures the release does not name are marked and not counted");
    expect(cells().map((row) => [row[1], row[2], row[4], row[5], row[6], row[7]])).toEqual([
      ["AAPL", "EPS, adjusted", "Raised", "$1.60 to $1.70 n", "$3.00 to $3.10", "+85%"],
      ["NVDA", "EPS, adjusted", "Cut", "$0.82 to $0.88 o", "$0.60 to $0.65", "−26%"],
      ["MSFT", "EPS, adjusted", "Raised", "$1.22 to $1.24 s", "$1.25 to $1.26", "+2.0%"],
      ["MSFT", "EPS, GAAP", "Raisedcheck", "$1.00 to $1.10", "$2.00 to $2.20", "+100%"],
    ]);
    // each earlier figure says on hover where it is from
    const titles = rows().map((row) => row.querySelectorAll("td")[5].getAttribute("title"));
    expect(titles).toEqual([
      "The release names these earlier figures itself.",
      "The release's own earlier figures. The release listed before it gave $2.10 to $2.30: a release between the two was not read, or the measure was defined otherwise.",
      "On the shares after the split: $4.88 to $4.96 as stated, before the 4-for-1 split.",
      null,
    ]);
    expect(text).toContain("the release names it itself, so the change is the company's own account");
  });
});

describe("the large-change rule", () => {
  const change = (over: Partial<DeskGuidanceChange>): DeskGuidanceChange => ({
    cik: 1, ticker: "T", metric: "eps", basis: "gaap", kind: "FY", periodEnd: "2026-12-31", fy: 2026, fq: null, issued: "2026-11-01", what: "raised",
    before: { low: 1, high: 1.1, mid: 1.05 }, now: { low: 2, high: 2.2, mid: 2.1 }, change: 1, quote: null, accession: null, ...over,
  });

  it("doubts a large change only where the release does not name the earlier figures", () => {
    expect([isLarge(change({})), isDoubtful(change({}))]).toEqual([true, true]);
    expect([isLarge(change({ named: "same" })), isDoubtful(change({ named: "same" }))]).toEqual([true, false]);
    expect(isDoubtful(change({ named: "other", held: null }))).toBe(false);
    expect(isDoubtful(change({ change: 0.1 }))).toBe(false);
    // a margin moves in points
    expect(isDoubtful(change({ metric: "gross_margin", change: 0.06 }))).toBe(true);
  });

  it("says what the earlier figures are, a reverse split included", () => {
    expect(beforeNote(change({}))).toBeNull();
    expect(beforeNote(change({ what: "first", before: null }))).toBeNull();
    expect(beforeNote(change({ named: "other", held: null }))).toBe("The release's own earlier figures. No earlier release with figures for the period was read.");
    expect(beforeNote(change({ before: { low: 4, high: 4.15, mid: 4.075 }, splitRatio: 0.2 }))).toBe("On the shares after the split: $0.80 to $0.83 as stated, before the 1-for-5 reverse split.");
    expect(beforeNote(change({ before: { low: 4.2, high: 4.5, mid: 4.35 }, splitRatio: 1 / 3 }))).toBe("On the shares after the split: $1.40 to $1.50 as stated, before the 1-for-3 reverse split.");
  });
});
