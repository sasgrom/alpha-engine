import { describe, expect, it } from "vitest";
import { unconfirmedMark, withoutPublisher } from "./news-unconfirmed";

const kind = (title: string, text = "") => unconfirmedMark(title, text)?.kind ?? null;

describe("rumor mark on a news item", () => {
  it("marks unnamed sources, another outlet's report and the hedges of an unannounced deal", () => {
    expect(unconfirmedMark("Acme in advanced talks to buy Globex, source says - Reuters")).toEqual({ kind: "unnamed sources", phrase: "source says", where: "title" });
    expect(kind("Acme weighs sale of its Japan business worth several billion dollars - Bloomberg")).toBe("weighing a deal");
    expect(kind("Acme is said to near $8 billion deal for Globex")).toBe("said to");
    expect(kind("Globex Said to Be for Sale")).toBe("said to");
    expect(kind("Acme nears $17 billion deal to buy Globex, WSJ reports - CNBC")).toBe("another outlet's report");
    expect(kind("Acme gains on report activist investor is pushing for a sale")).toBe("another outlet's report");
    expect(kind("Acme plans to release new devices ahead of holidays: report")).toBe("another outlet's report");
    expect(kind("Market Chatter: Acme to Raise $4.3 Billion Through Loan")).toBe("another outlet's report");
    expect(kind("Acme reportedly to cut 10,000 jobs")).toBe("reportedly");
    expect(kind("Acme in talks for 400-megawatt data center project")).toBe("talks");
    expect(kind("Rumors of an Acme-Globex merger boost shares")).toBe("rumor");
    expect(kind("Acme edges higher amid renewed takeover speculation")).toBe("speculation");
    expect(kind("Leaked roadmap shows Acme's next chip")).toBe("leak");
  });

  it("reads the text for the strong hedges only", () => {
    expect(unconfirmedMark("Acme Sells $1 Billion of Bonds", "The sale was led by Globex, according to a person with knowledge of the matter.")).toEqual({ kind: "unnamed sources", phrase: "person with knowledge of", where: "text" });
    expect(kind("Why Acme stock moved today", "Shares rose. Earlier, Bloomberg reported weak demand, and rumors of a bid faded.")).toBeNull();
  });

  it("leaves announcements, advice, breaches and settled rumors unmarked", () => {
    expect(kind("Acme to Acquire Globex in an All-Stock Transaction")).toBeNull();
    expect(kind("Reasons Why Investors Should Consider Buying Acme Stock")).toBeNull();
    expect(kind("Acme Rises as Investors Weigh Globex Deal Financing")).toBeNull();
    expect(kind("Acme Customer Data Leaked by Hackers")).toBeNull();
    expect(kind("Acme Faces Data Leak After Banking Outage")).toBeNull();
    expect(kind("Acme Releases 2025 Corporate Responsibility Report")).toBeNull();
    expect(kind("Acme confirms it is in talks to buy Globex")).toBeNull();
    expect(kind("Acme denies report it is weighing a sale")).toBeNull();
    expect(kind("Acme CEO said to investors that demand is strong")).toBeNull();
  });

  it("ignores the outlet an aggregator appends to the title", () => {
    expect(withoutPublisher("Timberwolves Notes: McDaniels, Ball - Hoops Rumors")).toBe("Timberwolves Notes: McDaniels, Ball");
    expect(kind("Timberwolves Notes: McDaniels, Ball - Hoops Rumors")).toBeNull();
    expect(withoutPublisher("Acme in talks with officials - report")).toBe("Acme in talks with officials - report");
  });
});
