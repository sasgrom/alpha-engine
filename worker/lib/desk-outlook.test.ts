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
    expect(outlookDefects(file)).toEqual(["schema 2", "thesis W6: to do without saying what", "thesis W1 twice", "thesis M9: stage elsewhere", "a strip is not as long as the weeks"]);
  });
});
