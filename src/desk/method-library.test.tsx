import { describe, expect, it } from "vitest";
import { DESK_PROFILE_FLAGS, DESK_QUALITY_PARTS, DESK_REFERENCE_SCREENS } from "@contracts/desk-company";
import { FACTOR_META } from "../../api/services/factor-meta";
import { libraryEntries } from "./CommandPalette";
import { FLAG_ABOUT, FLAG_LABEL, QUALITY_LABEL } from "./company-profile";
import { economicsView } from "./economics";
import { economicsStatements } from "./economics-fixture";
import type { MagicMeasures } from "./magic-formula";
import { findMethods, methodLibrary, type MethodGroup } from "./method-library";
import { qualityView } from "./quality";
import { REFERENCE_SCREENS } from "./reference-screens";
import { ruleSetsView } from "./rule-sets";
import { sectorSetView } from "./sector-sets";
import { bankFigures } from "./sector-sets-fixture";

const all = methodLibrary();
const group = (key: string): MethodGroup => all.find((entry) => entry.key === key)!;
const names = (key: string) => group(key).entries.map((entry) => entry.name);
const found = (query: string) => findMethods(all, query).map((entry) => `${entry.key}:${entry.entries.length}`);

describe("the method library's groups", () => {
  it("holds every card and screen in the page's order, each with its source, its record and where it shows", () => {
    expect(all.map((entry) => `${entry.key}:${entry.entries.length}`)).toEqual([
      "red-flags:5", "quality-profile:5", "business-economics:21", "price-assumes:5", "buffett:8", "graham:7", "lynch:6", "greenblatt:3", "piotroski:9",
      "fundsmith:5", "dorsey:8", "fisher:4", "sector-bank:21", "reference-screens:7", "portfolio-rules:9", `factor-definitions:${FACTOR_META.length}`,
    ]);
    for (const entry of all) {
      expect([entry.key, entry.title.length > 0, entry.source.length > 0, entry.about.length > 0, entry.record.length > 0, entry.shown.length > 0, entry.columns.name.length > 0])
        .toEqual([entry.key, true, true, true, true, true, true]);
      // a link opens a page of its own, and no group repeats one
      expect(entry.links.every((link) => /^https?:\/\/\S+$/.test(link.href) && link.label.length > 0)).toBe(true);
      expect(new Set(entry.links.map((link) => link.href)).size).toBe(entry.links.length);
      // every entry says something beyond its name
      expect(entry.entries.filter((line) => !line.about && !line.rule).map((line) => line.key)).toEqual([]);
    }
    // an entry's key is its anchor on the page: none repeats, and none is a group's
    const keys = [...all.map((entry) => entry.key), ...all.flatMap((entry) => entry.entries.map((line) => line.key))];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("lists the lines a company's cards show: the same labels, rules and readings as the modules give for a company with figures", () => {
    const statements = economicsStatements();
    // the red flags and the quality readings, by the cards' own labels
    expect(names("red-flags")).toEqual(DESK_PROFILE_FLAGS.map((flag) => FLAG_LABEL[flag]));
    expect(group("red-flags").entries.map((entry) => entry.about)).toEqual(DESK_PROFILE_FLAGS.map((flag) => FLAG_ABOUT[flag]));
    expect(names("quality-profile")).toEqual(DESK_QUALITY_PARTS.map((part) => QUALITY_LABEL[part]));
    // business economics: every row of the card, under the card's own headings
    const economics = economicsView(statements);
    expect(group("business-economics").entries.map((entry) => [entry.section, entry.name, entry.about]))
      .toEqual(economics.groups.flatMap((part) => part.rows.map((row) => [part.title, row.label, row.about])));
    // Buffett's rules
    expect(group("buffett").entries.map((entry) => [entry.name, entry.rule])).toEqual(qualityView(statements).rules.map((rule) => [rule.label, rule.rule]));
    // the seven rule sets, line by line, for a company with a price and the magic formula's two measures
    const magic: MagicMeasures = { ebit: 300, ebitFiled: true, enterpriseValue: 4300, capital: 900, earningsYield: 300 / 4300, returnOnCapital: 1 / 3, why: null, excluded: false };
    const market = { sector: "Information Technology", marketValue: 4000, close: 40, eps: 2.32, pe: 40 / 2.32, dividendsLastYear: 0.8, magic };
    const sets = ruleSetsView(statements, market)!.sets;
    expect(sets.map((set) => set.key)).toEqual(["graham", "lynch", "greenblatt", "piotroski", "fundsmith", "dorsey", "fisher"]);
    for (const set of sets) {
      const shown = group(set.key);
      expect([set.key, shown.source, shown.about, shown.record, shown.unread]).toEqual([set.key, set.source, set.about, set.record, set.unread?.replaceAll("on this page", "on the company page")]);
      expect(shown.entries.map((entry) => [entry.name, entry.rule, entry.about])).toEqual(set.lines.map((line) => [line.label, line.rule, line.about]));
    }
  });

  it("lists a sector set by its card's own lines, with the regulators' guides", () => {
    const bank = sectorSetView(bankFigures());
    const shown = group("sector-bank");
    expect([shown.title, shown.source, shown.reading, shown.record, shown.unread]).toEqual([bank.set.title, bank.set.source, bank.set.reading, bank.set.record, bank.set.unread]);
    expect(shown.about).toBe(`${bank.set.about} ${bank.set.who}`);
    expect(shown.entries.map((entry) => [entry.section, entry.name, entry.about])).toEqual(bank.groups.flatMap((part) => part.rows.map((row) => [part.title, row.label, row.about])));
    expect(shown.links.map((link) => new URL(link.href).hostname)).toEqual(["www.federalreserve.gov", "cdr.ffiec.gov", "www.fdic.gov", "www.federalreserve.gov", "www.ecfr.gov", "pages.stern.nyu.edu"]);
    expect(shown.shown).toEqual([{ label: "The company page of a bank" }]);
    // who the business economics leave out, and who they read all the same
    expect(group("business-economics").about).toContain("banks, insurers, brokers, lenders, investment firms and real estate trusts");
    expect(group("business-economics").reading).toContain("sells a service for a fee");
  });

  it("gives each reference screen its rule, our reading and the record of the rule, and opens it on the Screener", () => {
    const screens = group("reference-screens").entries;
    expect(screens.map((entry) => entry.to)).toEqual(DESK_REFERENCE_SCREENS.map((key) => `/desk/screener?ref=${key}`));
    for (const [index, key] of DESK_REFERENCE_SCREENS.entries()) {
      const info = REFERENCE_SCREENS[key];
      expect(screens[index].name).toBe(info.name);
      expect(screens[index].rule).toContain(info.rule);
      if (info.reading) expect(screens[index].rule).toContain(info.reading);
      if (info.published) expect(screens[index].about).toBe(info.published);
    }
    // a card's sentence that points at its own page points at the company page here
    expect(group("lynch").unread).toContain("the Insiders card on the company page");
    expect(all.flatMap((entry) => [entry.about, entry.reading ?? "", entry.record, entry.unread ?? "", ...entry.entries.flatMap((line) => [line.rule ?? "", line.about])]).filter((text) => /this (page|card)/i.test(text))).toEqual([]);
    // the avoid list has no published record: its record is our own test
    expect(screens.at(-1)!.about).toContain("Our test a1");
    // Buffett's card states the record of the screen made of its rules
    expect(group("buffett").record).toBe(REFERENCE_SCREENS.buffett.published);
  });

  it("ends with the factor wiki's entries, each opening its definition", () => {
    expect(group("factor-definitions").entries.map((entry) => [entry.name, entry.to]))
      .toEqual(FACTOR_META.map((factor) => [factor.name, `/desk/research/library/factors#${factor.key}`]));
  });
});

describe("searching the method library", () => {
  it("keeps a group whole by its title or source, else the lines that hold every word", () => {
    expect(found("")).toHaveLength(all.length);
    expect(found("piotroski")).toEqual(["piotroski:9", "reference-screens:1", "factor-definitions:1"]);
    expect(found("Greenblatt")).toEqual(["greenblatt:3", "reference-screens:1"]);
    expect(found("gross margin")).toEqual(["buffett:1", "piotroski:1", "fundsmith:1", "reference-screens:1"]);
    // the group's title counts with a line's words
    expect(found("fundsmith gross")).toEqual(["fundsmith:1"]);
    expect(found("acquirer")).toEqual(["reference-screens:1"]);
    expect(found("nothing-matches-this")).toEqual([]);
  });

  it("reads a group's sentences only for the query as written", () => {
    // Buffett's record speaks of the owner's account and of earnings, in two places: the words alone would find it
    expect(found("owner earnings")).toEqual(["business-economics:1", "reference-screens:1"]);
    expect(found("worst tenth")).toContain("red-flags:5");
  });
});

describe("the method library in the one search", () => {
  it("lists every group and line, each opening the library at its anchor and naming its group", () => {
    const entries = libraryEntries(all.filter((entry) => entry.key !== "factor-definitions"));
    expect(entries).toHaveLength(all.length - 1 + all.reduce((sum, entry) => sum + (entry.key === "factor-definitions" ? 0 : entry.entries.length), 0));
    expect(entries.find((entry) => entry.id === "piotroski")).toMatchObject({ title: "Piotroski's F-score", path: "/desk/research/library/methods#piotroski", meta: "Method library" });
    // the same name stands in three sets: the group tells them apart
    expect(entries.filter((entry) => entry.title === "Gross margin").map((entry) => [entry.path, entry.meta])).toEqual([
      ["/desk/research/library/methods#buffett-gross", "Buffett's rules"],
      ["/desk/research/library/methods#piotroski-margin", "Piotroski's F-score"],
      ["/desk/research/library/methods#fundsmith-gross", "Fundsmith's measures"],
    ]);
  });
});
