import { describe, expect, it } from "vitest";
import { normalizeListSymbol, readConstituentsTable } from "./wikipedia-constituents";

// the shape of Wikipedia's rendered list: attributes, links and entities inside cells
const PAGE = `<html><body><table class="wikitable"><tr><td>not this one</td></tr></table>
<table class="wikitable sortable sticky-header" id="constituents"><tbody>
<tr><th>Symbol</th><th>Security</th><th>GICS Sector</th><th>GICS Sub-Industry</th><th>Headquarters Location</th><th>SEC filings</th></tr>
<tr id="mwJA">
<td style="border-color:inherit;" id="mwJQ"><a rel="mw:ExtLink nofollow" href="https://www.nyse.com/quote/XNYS:AA" data-mw='{"parts":[]}'>AA</a></td>
<td id="mwJw"><a rel="mw:WikiLink" href="https://en.wikipedia.org/wiki/Alcoa" title="Alcoa">Alcoa</a></td>
<td id="mwKQ">Materials</td>
<td id="mwKg">Aluminum</td>
<td><a href="https://en.wikipedia.org/wiki/Pittsburgh">Pittsburgh</a>, Pennsylvania</td>
<td><a href="https://www.sec.gov/cgi-bin/browse-edgar?CIK=AA&amp;action=getcompany">reports</a></td></tr>
<tr><td>BRK.B</td><td>Smith &amp; Wesson&#39;s &#x41;rm</td><td>Materials</td><td>Paper &amp; Plastic Packaging Products &amp; Materials</td><td>x</td><td>y</td></tr>
</tbody></table><table id="changes"><tr><th>Date</th></tr></table></body></html>`;

describe("Wikipedia constituents table", () => {
  it("reads symbol, name, GICS sector and sub-industry as plain text", () => {
    expect(readConstituentsTable(PAGE)).toEqual([
      { symbol: "AA", security: "Alcoa", gicsSector: "Materials", gicsSubIndustry: "Aluminum" },
      { symbol: "BRK.B", security: "Smith & Wesson's Arm", gicsSector: "Materials", gicsSubIndustry: "Paper & Plastic Packaging Products & Materials" },
    ]);
  });

  it("fails on a page without the table, a missing column or an unknown sector", () => {
    expect(() => readConstituentsTable("<table id=\"changes\"></table>")).toThrow(/no constituents table/);
    expect(() => readConstituentsTable(PAGE.replace("<th>GICS Sector</th>", "<th>Sector</th>"))).toThrow(/no "GICS Sector" column/);
    expect(() => readConstituentsTable(PAGE.replace("<td id=\"mwKQ\">Materials</td>", "<td>Basic Materials</td>"))).toThrow(/unknown GICS sector/);
  });

  it("writes class shares the way the desk and Yahoo do", () => {
    expect(normalizeListSymbol(" brk.b ")).toBe("BRK-B");
  });
});
