import { describe, expect, it } from "vitest";
import { missingParts, releaseExhibits } from "./edgar-release-exhibits.mts";

const filing = { cik: 917520, accessionNo: "0000917520-19-000002", primaryDoc: "a8kfiledjan082019.htm" };
const listing = [
  { name: "0000917520-19-000002-index-headers.html", size: 0 },
  { name: "0000917520-19-000002-index.html", size: 0 },
  { name: "0000917520-19-000002.txt", size: 0 },
  { name: "a8kfiledjan082019.htm", size: 35_587 },
  { name: "pressreleasefiledjan82019.htm", size: 15_169 },
];

describe("caching named release filings", () => {
  it("takes a small release that is neither named EX-99 nor large when the primary document is known (Integra, 2019-01-08)", () => {
    expect(releaseExhibits(listing, filing).map((doc) => doc.name)).toEqual(["pressreleasefiledjan82019.htm"]);
    // without the primary document the 8-K itself could pass for the release: only the shared rule applies
    expect(releaseExhibits(listing, { ...filing, primaryDoc: null }).map((doc) => doc.name)).toEqual(["a8kfiledjan082019.htm"]);
  });

  it("keeps the shared rule's EX-99s and never takes the complete submission file", () => {
    const docs = [...listing, { name: "dex991.htm", size: 40_000 }, { name: "0000917520-19-000002.txt", size: 90_000 }];
    expect(releaseExhibits(docs, filing).map((doc) => doc.name)).toEqual(["dex991.htm"]);
    const noExhibit = [{ name: "a8kfiledjan082019.htm", size: 35_587 }, { name: "0000917520-19-000002.txt", size: 90_000 }];
    expect(releaseExhibits(noExhibit, filing)).toEqual([]);
  });

  it("asks only for what the cache lacks", () => {
    const base = "000091752019000002";
    expect(missingParts(new Set(), filing.accessionNo)).toEqual({ exhibits: true, body: true });
    expect(missingParts(new Set([`${base}.htm`]), filing.accessionNo)).toEqual({ exhibits: true, body: false });
    expect(missingParts(new Set([`${base}.ex-pressreleasefiledjan82019.htm`, `${base}.htm`]), filing.accessionNo)).toEqual({ exhibits: false, body: false });
    expect(missingParts(new Set([`${base}.ex.htm`]), filing.accessionNo)).toEqual({ exhibits: false, body: true });
  });
});
