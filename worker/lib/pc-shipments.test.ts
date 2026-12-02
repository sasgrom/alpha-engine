import { describe, expect, it } from "vitest";
import { quarterPeriodEnd, shipmentDefects, type ShipmentRow } from "./pc-shipments";

// invented rows: the checker is tested on shapes, not on real shipment figures
const row = (over: Partial<ShipmentRow> = {}): ShipmentRow => ({
  quarter: "2021Q2",
  periodEnd: "2021-06-30",
  firm: "IDC",
  unitsMillions: 70.5,
  yoyGrowth: 0.05,
  releasedOn: "2021-07-12",
  url: "https://example.test/release",
  via: "firm",
  quote: "Shipments reached 70.5 million units in the second quarter.",
  page: "idc-2021q2.txt",
  fetchedAt: "2026-12-01T20:00:00Z",
  ...over,
});

describe("quarter labels", () => {
  it("gives the last day of each quarter and nothing for another label", () => {
    expect(["2021Q1", "2021Q2", "2021Q3", "2021Q4"].map(quarterPeriodEnd)).toEqual(["2021-03-31", "2021-06-30", "2021-09-30", "2021-12-31"]);
    expect(["2021Q5", "2021-Q2", "21Q2", "2Q21", ""].map(quarterPeriodEnd)).toEqual([null, null, null, null, null]);
  });
});

describe("checks of the PC shipment series", () => {
  it("passes a sound list, with both firms on one quarter and an unknown release day or growth", () => {
    const rows = [row(), row({ firm: "Gartner", page: "gartner-2021q2.txt" }), row({ quarter: "2021Q3", periodEnd: "2021-09-30", releasedOn: null, yoyGrowth: null })];
    expect(shipmentDefects(rows)).toEqual([]);
  });

  it("refuses an empty list", () => {
    expect(shipmentDefects([])).toEqual(["no rows"]);
  });

  it("refuses a missing quote", () => {
    expect(shipmentDefects([row({ quote: "" })])).toEqual(["IDC 2021Q2: no quote"]);
    expect(shipmentDefects([row({ quote: "   " })])).toEqual(["IDC 2021Q2: no quote"]);
    expect(shipmentDefects([row({ quote: undefined as unknown as string })])).toEqual(["IDC 2021Q2: no quote"]);
  });

  it("refuses units outside 30–130 million and keeps the two ends", () => {
    expect(shipmentDefects([row({ unitsMillions: 30 })])).toEqual([]);
    expect(shipmentDefects([row({ unitsMillions: 130 })])).toEqual([]);
    expect(shipmentDefects([row({ unitsMillions: 29.9 })])).toEqual(["IDC 2021Q2: 29.9 million units is outside 30–130"]);
    expect(shipmentDefects([row({ unitsMillions: 130.1 })])).toEqual(["IDC 2021Q2: 130.1 million units is outside 30–130"]);
    // a table in thousands copied without the division
    expect(shipmentDefects([row({ unitsMillions: 70500 })])).toEqual(["IDC 2021Q2: 70500 million units is outside 30–130"]);
    expect(shipmentDefects([row({ unitsMillions: Number.NaN })])).toEqual(["IDC 2021Q2: NaN million units is outside 30–130"]);
  });

  it("refuses a quarter label that does not match its period end", () => {
    expect(shipmentDefects([row({ periodEnd: "2021-09-30" })])).toEqual(["IDC 2021Q2: period end 2021-09-30, the quarter ends 2021-06-30"]);
    expect(shipmentDefects([row({ quarter: "2020Q2" })])).toEqual(["IDC 2020Q2: period end 2021-06-30, the quarter ends 2020-06-30"]);
    expect(shipmentDefects([row({ quarter: "2Q21" })])).toEqual(["IDC 2Q21: not a quarter label"]);
  });

  it("refuses the same firm and quarter twice", () => {
    expect(shipmentDefects([row(), row({ unitsMillions: 71 })])).toEqual(["IDC 2021Q2 twice"]);
  });

  it("refuses a release dated before the quarter's end, its last day included", () => {
    expect(shipmentDefects([row({ releasedOn: "2021-04-12" })])).toEqual(["IDC 2021Q2: released 2021-04-12, before the quarter ended on 2021-06-30"]);
    expect(shipmentDefects([row({ releasedOn: "2021-06-30" })])).toEqual(["IDC 2021Q2: released 2021-06-30, before the quarter ended on 2021-06-30"]);
    expect(shipmentDefects([row({ releasedOn: "2021-07-01" })])).toEqual([]);
    expect(shipmentDefects([row({ releasedOn: "2021-02-30" })])).toEqual(["IDC 2021Q2: release day 2021-02-30 is not a date"]);
    expect(shipmentDefects([row({ releasedOn: "July 12, 2021" })])).toEqual(["IDC 2021Q2: release day July 12, 2021 is not a date"]);
  });

  it("refuses growth written as a percentage", () => {
    expect(shipmentDefects([row({ yoyGrowth: 5 })])).toEqual(["IDC 2021Q2: growth 5 is not a fraction"]);
    expect(shipmentDefects([row({ yoyGrowth: -0.285 })])).toEqual([]);
  });

  it("refuses an unknown firm or channel, a row without its page and a list that is not oldest first", () => {
    expect(shipmentDefects([row({ firm: "Canalys" as ShipmentRow["firm"] })])).toEqual(["Canalys 2021Q2: unknown firm"]);
    expect(shipmentDefects([row({ via: "memory" as ShipmentRow["via"] })])).toEqual(["IDC 2021Q2: via memory"]);
    expect(shipmentDefects([row({ page: "" })])).toEqual(["IDC 2021Q2: no url, page or fetch time"]);
    expect(shipmentDefects([row({ quarter: "2021Q3", periodEnd: "2021-09-30", releasedOn: "2021-10-11" }), row()])).toEqual(["IDC 2021Q2: out of order, the oldest quarter comes first"]);
  });

  it("names every defect of a row, in the order of the checks", () => {
    const bad = row({ quote: "", unitsMillions: 7, releasedOn: "2021-06-01", yoyGrowth: 12 });
    expect(shipmentDefects([bad])).toEqual([
      "IDC 2021Q2: no quote",
      "IDC 2021Q2: 7 million units is outside 30–130",
      "IDC 2021Q2: growth 12 is not a fraction",
      "IDC 2021Q2: released 2021-06-01, before the quarter ended on 2021-06-30",
    ]);
  });
});
