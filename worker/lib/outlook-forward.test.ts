import { describe, expect, it } from "vitest";
import { OUTLOOK_FORWARD } from "../../src/desk/outlook-forward-fixture";
import { forwardScoreDefects } from "./outlook-forward";

const copy = () => structuredClone(OUTLOOK_FORWARD);

describe("the forward score's checks", () => {
  it("passes a score whose counts add up", () => {
    expect(forwardScoreDefects(OUTLOOK_FORWARD)).toEqual([]);
    // the record of its first days: nothing landed, no account
    const early = copy();
    early.counts = { lines: 2335, otherRule: 0, repeats: 937, noPrices: 0, noBase: 0, behind: 150, beforeRule: 9, eligible: 1239, resolved: 0, open: 1239, targetsResolved: 0, companiesOpen: 414 };
    early.units = { first: { targets: 0, lines: 0, control: null }, weekly: { targets: 0, lines: 0, control: null }, eve: { targets: 0, lines: 0, control: null } };
    early.account = null;
    expect(forwardScoreDefects(early)).toEqual([]);
  });

  it("refuses another schema outright", () => {
    expect(forwardScoreDefects({ ...copy(), schemaVersion: 2 })).toEqual(["schema 2, not the expected 1"]);
  });

  it("names a line counted twice or lost, and a unit that does not count each report once", () => {
    const lost = copy();
    lost.counts.behind += 1;
    expect(forwardScoreDefects(lost)).toEqual(["the lines do not add up"]);
    const open = copy();
    open.counts.open -= 1;
    expect(forwardScoreDefects(open)).toEqual(["the eligible lines are not the resolved and the open ones"]);
    const units = copy();
    units.units.first.lines = 11;
    units.units.first.targets = 11;
    units.units.weekly.targets = 11;
    expect(forwardScoreDefects(units)).toEqual(["the first forecasts are not one a landed report", "the weekly unit does not count each landed report once"]);
  });

  it("names a share out of range, bands the wrong way round and an account out of order", () => {
    const shares = copy();
    shares.units.weekly.miss = 1.2;
    shares.units.eve.bands = { targets: 11, inInner: 0.8, inOuter: 0.7 };
    shares.units.first.lean = { targets: 2, right: 3 };
    expect(forwardScoreDefects(shares)).toEqual(["first: more leans right than leans", "weekly: miss is not a share", "eve: the half band held more than the wide band"]);
    const account = copy();
    account.account!.series[3].date = "2026-12-08";
    account.account!.series[5].followed = 0;
    expect(forwardScoreDefects(account)).toEqual(["the account's days are out of order", "the account has a value at or below zero"]);
    const readings = copy();
    readings.readings.reverse();
    readings.standing = "";
    expect(forwardScoreDefects(readings)).toEqual(["the reading dates are out of order", "no standing"]);
  });

  it("checks the first week's set as it checks the whole record", () => {
    const set = copy();
    set.firstWeek = { set: "the companies with a line built in the record's first week (2026-12-02 to 2026-12-07)", companies: 2, ciks: [1, 2],
      record: set.record, counts: structuredClone(set.counts), units: structuredClone(set.units), second: set.second, apart: set.apart, level: set.level, account: set.account, standing: set.standing };
    expect(forwardScoreDefects(set)).toEqual([]);
    set.firstWeek.counts.open -= 1;
    set.firstWeek.ciks = [1];
    set.firstWeek.standing = "";
    expect(forwardScoreDefects(set)).toEqual(["the first week's set: the eligible lines are not the resolved and the open ones", "the first week's set: no standing",
      "the first week's set: its companies are not listed"]);
  });
});
