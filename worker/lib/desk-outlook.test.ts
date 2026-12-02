import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "../../src/desk/outlook-fixture";
import { outlookDefects } from "./desk-outlook";

const copy = () => structuredClone(COMPANY_OUTLOOK);

describe("checks of a company outlook file", () => {
  it("passes a sound file", () => {
    expect(outlookDefects(COMPANY_OUTLOOK)).toEqual([]);
  });

  it("refuses an observation dated after the report it speaks to", () => {
    const file = copy();
    file.theses[0].history[1].at = "2026-10-30";      // the quarter to 2026-09-26 was reported on 2026-10-29
    expect(outlookDefects(file)).toEqual(["thesis W1: an observation of 2026-10-30 for the quarter reported 2026-10-29"]);
  });

  it("refuses a to-do without its words, a repeated thesis, an unknown stage, a short strip and another schema", () => {
    const file = copy();
    file.theses[1].todo = null;
    file.theses[2].id = "W1";
    (file.theses[3] as { stage: string }).stage = "elsewhere";
    file.strips.families[0].values.pop();
    file.schemaVersion = 2;
    // the renamed thesis (B2) also leaves the call with a vote of a thesis that is no longer in the file
    expect(outlookDefects(file)).toEqual(["schema 2", "thesis W6: to do without saying what", "thesis W1 twice", "thesis M9: stage elsewhere", "a strip is not as long as the weeks",
      "call B: a vote of B2, which is not a thesis of the file"]);
  });

  it("refuses a call with an impossible probability, scenarios that do not cover every case, or a vote against its own thesis", () => {
    const file = copy();
    file.call!.calls[1].p = 1.2;
    file.call!.calls[1].families[0].theses[0].vote = -0.3;       // W1 reads "for" and would lower the odds
    file.call!.calls[1].families[1].theses[0].id = "Z9";
    file.call!.calls[2].record.moved = { n: 3, right: 4 };
    file.call!.scenarios[0].odds = 0.6;
    file.call!.past[0].end = "2020-01-01";
    expect(outlookDefects(file)).toEqual([
      "call B: a probability outside 0 to 1", "call B: W1 votes against its own reading", "call B: a vote of Z9, which is not a thesis of the file",
      "call C: more right calls than calls", "the scenarios' odds do not add to one", "a past call for 2020-01-01, which is not a report of the file",
    ]);
  });

  it("passes a file built before the call existed", () => {
    const file = copy();
    delete file.call;
    expect(outlookDefects(file)).toEqual([]);
  });
});
