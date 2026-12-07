import { describe, expect, it } from "vitest";
import { isCachedViewerPage, missingParts, releaseExhibits } from "./edgar-release-exhibits.mts";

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

  it("does not count a cached page of the XBRL viewer as the filing's exhibit", () => {
    const base = "000091752019000002";
    expect(missingParts(new Set([`${base}.ex-R1.htm`, `${base}.htm`]), filing.accessionNo)).toEqual({ exhibits: true, body: false });
    expect(missingParts(new Set([`${base}.ex-R1.htm`, `${base}.ex-release.htm`, `${base}.htm`]), filing.accessionNo)).toEqual({ exhibits: false, body: false });
    // the single legacy exhibit is known by its content only
    expect(missingParts(new Set([`${base}.ex.htm`, `${base}.htm`]), filing.accessionNo, true)).toEqual({ exhibits: true, body: false });
    expect(isCachedViewerPage("<DOCUMENT>\n<TYPE>XML\n<SEQUENCE>22\n<FILENAME>R1.htm\n<DESCRIPTION>IDEA: XBRL DOCUMENT\n<TEXT>\n<html>")).toBe(true);
    expect(isCachedViewerPage("<DOCUMENT>\n<TYPE>EX-99.1\n<SEQUENCE>2\n<FILENAME>release.htm\n<TEXT>\n<html>")).toBe(false);
    // a release that quotes the name far below its head is not one
    expect(isCachedViewerPage(`<DOCUMENT>\n<TYPE>EX-99.1\n<FILENAME>release.htm\n${" ".repeat(500)}<FILENAME>R1.htm`)).toBe(false);
  });

  it("takes the release and not the viewer's page when neither is named EX-99", () => {
    const docs = [{ name: "oke-20260428.htm", size: 26_928 }, { name: "okeq12026earningsrelease.htm", size: 37_256 }, { name: "R1.htm", size: 38_324 }];
    expect(releaseExhibits(docs, { ...filing, primaryDoc: "oke-20260428.htm" }).map((doc) => doc.name)).toEqual(["okeq12026earningsrelease.htm"]);
    const small = [{ name: "oke-20260428.htm", size: 26_928 }, { name: "release.htm", size: 9_000 }, { name: "R1.htm", size: 38_324 }];
    expect(releaseExhibits(small, { ...filing, primaryDoc: "oke-20260428.htm" }).map((doc) => doc.name)).toEqual(["release.htm"]);
  });

  it("adds the larger document beside a short release named EX-99 (L3Harris, 2023-04-27)", () => {
    const docs = [{ name: "hrs-20230427.htm", size: 42_314 }, { name: "exhibit991q1cy23pressrelea.htm", size: 7_131 }, { name: "l3harrisq12023investorle.htm", size: 67_963 },
      { name: "R1.htm", size: 38_103 }];
    expect(releaseExhibits(docs, { ...filing, primaryDoc: "hrs-20230427.htm" }).map((doc) => doc.name)).toEqual(["exhibit991q1cy23pressrelea.htm", "l3harrisq12023investorle.htm"]);
    // a smaller other document adds nothing, and without the primary document the 8-K itself could be "the larger one"
    expect(releaseExhibits([...docs.slice(0, 2), { name: "note.htm", size: 5_000 }], { ...filing, primaryDoc: "hrs-20230427.htm" }).map((doc) => doc.name)).toEqual(["exhibit991q1cy23pressrelea.htm"]);
    expect(releaseExhibits(docs, { ...filing, primaryDoc: null }).map((doc) => doc.name)).toEqual(["exhibit991q1cy23pressrelea.htm"]);
  });
});
