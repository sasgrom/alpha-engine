import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuidanceCell, guidanceReadFor } from "./guidance-at-report";

// Campbell's reported before the open on 9 December 2026 and repeated its year's figures; Broadcom reported after the
// close the same day. The guidance file of 10 December read to 9 December.
const cell = (read: [number, string, 0 | 1] | null, reported = "2026-12-09", compact = true) =>
  renderToStaticMarkup(<GuidanceCell compact={compact} rows={[]} ticker="CPB" readTo="2026-12-09" reported={reported} read={read} />);

describe("what a report did to its guidance, when it changed nothing", () => {
  it("says a release that was read and repeated its figures changed nothing", () => {
    expect(cell([16732, "2026-12-09", 1])).toContain("guidance: no change");
    expect(cell([16732, "2026-12-09", 1], "2026-12-09", false)).toContain(">no change<");
  });

  it("says nothing of a release that was read and gave no figures the desk reads", () => {
    expect(cell([16732, "2026-12-09", 0])).toBe("");
    expect(cell([16732, "2026-12-09", 0], "2026-12-09", false)).toContain("—");
  });

  it("says not read yet when the newest release read is older than the report", () => {
    expect(cell([16732, "2026-09-03", 1])).toContain("guidance not read yet");
    expect(cell(null)).toContain("guidance not read yet");
  });

  it("finds the company's release in the file's list", () => {
    expect(guidanceReadFor([[16732, "2026-12-09", 1], [1730168, "2026-12-10", 1]], 1730168)).toEqual([1730168, "2026-12-10", 1]);
    expect(guidanceReadFor(undefined, 16732)).toBeNull();
  });
});
