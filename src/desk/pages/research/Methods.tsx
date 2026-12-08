/**
 * The method library (/desk/research/library/methods; strategy plan of 2026-12-08, stage 3 part C): every method the
 * desk runs on a company's own statements and price, on one page. The entries are the card modules' own
 * (method-library.ts), so the page cannot state another rule than a card runs; the levels of the red flags and the
 * results of our tests are read from the profile file, in the cards' own sentences.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft, ArrowUpRight, ExternalLink, Link2, Search } from "lucide-react";
import { DESK_PROFILE_FLAGS, type DeskProfileFlag, type DeskProfileTests } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { FLAG_LABEL, flagRuleText, flagTestDetail, flagTestText, flagTestVerdict, flagsTestNote, tiltTestNote } from "../../company-profile";
import { useDocumentTitle } from "../../context";
import { DevNotes } from "../../DevNotes";
import { fmtDate } from "../../format";
import { METHOD_AAII_NOTE, findMethods, methodLibrary, type MethodGroup } from "../../method-library";
import "./LibraryDocuments.css";

const FLAG_OF = new Map<string, DeskProfileFlag>(DESK_PROFILE_FLAGS.map((flag) => [`flag-${flag}`, flag]));

/** A card's phrase standing on a line of its own. */
const sentence = (text: string) => text.replace(/^./, (first) => first.toLocaleUpperCase());

/** The profile file's part of a group: undefined while it loads, null when the desk holds no file. */
type Tests = DeskProfileTests | null | undefined;

function Entries({ group, tests, target }: { group: MethodGroup; tests: Tests; target: string }) {
  const flags = group.test === "flags" && tests ? tests : null;
  const hasRule = flags !== null || group.entries.some((entry) => entry.rule);
  const hasAbout = group.entries.some((entry) => entry.about);
  const columns = 1 + (hasRule ? 1 : 0) + (hasAbout ? 1 : 0) + (flags ? 1 : 0);
  let section: string | undefined;
  return (
    <div className="desk-method-entries">
      <table className="desk-method-table">
        <thead>
          <tr>
            <th scope="col">{group.columns.name}</th>
            {hasRule && <th scope="col">{group.columns.rule ?? "The source's rule"}</th>}
            {hasAbout && <th scope="col">{group.columns.about ?? "How it is read"}</th>}
            {flags && <th scope="col">Left out of an index, points a year</th>}
          </tr>
        </thead>
        <tbody>
          {group.entries.map((entry) => {
            const heading = entry.section !== section ? entry.section : undefined;
            section = entry.section;
            const flag = FLAG_OF.get(entry.key);
            return (
              <Fragment key={entry.key}>
                {heading && <tr className="desk-method-section"><th colSpan={columns} scope="colgroup">{heading}</th></tr>}
                <tr id={entry.key} data-entry={entry.key} className={target === entry.key ? "is-target" : undefined}>
                  <th scope="row">{entry.to ? <Link to={entry.to}>{entry.name}</Link> : entry.name}</th>
                  {hasRule && <td data-rule>{flags && flag ? flagRuleText(flag, flags) : entry.rule ?? ""}</td>}
                  {hasAbout && <td>{entry.about}</td>}
                  {flags && (
                    <td data-test>
                      {flag && (
                        <>
                          {flagTestText(flags.tests.flags[flag], false)}
                          <small data-verdict>{flagTestVerdict(flags.tests.flags[flag])}</small>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** What our own test of the group found, in the card's sentence, with every figure behind it. */
function OurTest({ group, tests }: { group: MethodGroup; tests: Tests }) {
  if (!group.test) return null;
  return (
    <div className="desk-method-note" data-our-test={group.test}>
      <h3>Our test</h3>
      {tests === undefined && <p className="desk-muted">Reading the tests' results…</p>}
      {tests === null && <p className="desk-muted">The tests' results are not on file.</p>}
      {tests && group.test === "flags" && (
        <>
          <p>{flagsTestNote(tests)} The levels in the table are those of {fmtDate(tests.asOf, "medium")}.</p>
          <details>
            <summary>Every figure of the test</summary>
            {DESK_PROFILE_FLAGS.map((flag) => (
              <p key={flag} data-test-detail={flag}><strong>{FLAG_LABEL[flag]}.</strong> {tests.tests.flags[flag].map(flagTestDetail).join(" ")}</p>
            ))}
            <p data-test-detail="two"><strong>Two or more statement signs.</strong> {tests.tests.two.map(flagTestDetail).join(" ")}</p>
          </details>
        </>
      )}
      {tests && group.test === "tilt" && <p>{tiltTestNote(tests)} The profile describes a business against its sector; it has not been a reason to buy.</p>}
    </div>
  );
}

function Group({ group, tests, target }: { group: MethodGroup; tests: Tests; target: string }) {
  const aaii = [group.record, ...group.entries.map((entry) => entry.about)].some((text) => text.includes("AAII"));
  return (
    <section id={group.key} data-method={group.key} className={`desk-card desk-method-group${target === group.key ? " is-target" : ""}`}>
      <div className="desk-factor-title">
        <h2>{group.title}</h2>
        <a href={`#${group.key}`} aria-label={`Link to ${group.title}`} title="Link to this method"><Link2 size={15} /></a>
      </div>
      <p className="desk-method-source">{sentence(group.source)}</p>
      <p className="desk-method-about">{group.about}</p>
      {group.reading && <p className="desk-method-about" data-reading><strong>Our reading.</strong> {group.reading}</p>}
      <div className="desk-method-body">
        <Entries group={group} tests={tests} target={target} />
        <div className="desk-method-side">
          <div className="desk-method-note" data-record>
            <h3>Record of the rule</h3>
            <p>{group.record}</p>
            {aaii && <p className="desk-muted" data-aaii>{METHOD_AAII_NOTE}</p>}
          </div>
          <OurTest group={group} tests={tests} />
          {group.unread && (
            <div className="desk-method-note" data-unread>
              <h3>Not read from data</h3>
              <p>{sentence(group.unread.replace(/^Not read:\s*/, ""))}</p>
            </div>
          )}
          <div className="desk-method-note" data-shown>
            <h3>On the desk</h3>
            <ul>
              {group.shown.map((place) => (
                <li key={place.label}>{place.to ? <Link to={place.to}>{place.label} <ArrowUpRight size={12} aria-hidden="true" /></Link> : place.label}</li>
              ))}
            </ul>
          </div>
          {group.links.length > 0 && (
            <div className="desk-method-note" data-sources>
              <h3>Sources read</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}><a href={link.href} target="_blank" rel="noreferrer"><ExternalLink size={12} aria-hidden="true" /> {link.label}</a></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Methods() {
  useDocumentTitle("Method library");
  const { hash } = useLocation();
  const [query, setQuery] = useState("");
  const all = methodLibrary();
  const groups = useMemo(() => findMethods(all, query), [all, query]);
  const tests = trpc.desk.profileTests.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const total = useMemo(() => all.reduce((sum, group) => sum + group.entries.length, 0), [all]);
  const found = groups.reduce((sum, group) => sum + group.entries.length, 0);
  const target = hash.slice(1);

  useEffect(() => {
    if (target) document.getElementById(target)?.scrollIntoView({ block: "start" });
  }, [target]);

  return (
    <div className="desk-library-page">
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Library · the methods the desk runs</span>
          <h1>Method library</h1>
          <p className="desk-lede">
            Every published method read on a company's own statements and price: what each line reads, where the rule was read, where our reading
            departs, and what the rule's own record and our tests say. Descriptions and measurements, never orders.
          </p>
        </div>
        <Link to="/desk/research/library" className="desk-button"><ArrowLeft size={14} /> Library</Link>
      </div>

      <label className="desk-factor-search">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Search methods</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a method, a measure, a rule or a source" />
        <span>{found} of {total} entries</span>
      </label>

      <nav className="desk-method-index" aria-label="Methods">
        {groups.map((group) => (
          <a key={group.key} href={`#${group.key}`}>{group.title} <span>{group.entries.length}</span></a>
        ))}
      </nav>

      <div className="desk-factor-list">
        {groups.map((group) => <Group key={group.key} group={group} tests={tests.isLoading ? undefined : tests.data ?? null} target={target} />)}
      </div>
      {!groups.length && <div className="desk-card desk-empty">No method matches “{query}”. Try a measure, a rule or an author.</div>}
      <DevNotes page="methodLibrary" />
    </div>
  );
}
