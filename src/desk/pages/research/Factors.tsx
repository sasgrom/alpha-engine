import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft, ExternalLink, Link2, Search } from "lucide-react";
import { FACTOR_META } from "../../../../api/services/factor-meta";
import { FACTOR_FAMILIES, POINT_IN_TIME_ERA, type FactorEvidenceEntry } from "../../../../worker/lib/factor-evidence";
import { useDesk, useDocumentTitle } from "../../context";
import { SIGNAL_FAMILIES } from "../../evidence";
import { FACTOR_EVIDENCE } from "../../factor-evidence";
import { fmtDate } from "../../format";
import { DevNotes } from "../../DevNotes";
import "./LibraryDocuments.css";

const ERA_NAME: Record<string, string> = {
  "2010-2014*": "2010–2014",
  "2015-2019Q3*": "2015 to September 2019",
  "2019Q4-2022": "October 2019 to 2022",
  "2023-2026": "2023 to 2026",
};
/** The local (Pacific) day a lab file was written: its time stamp is UTC, and an evening run carries the next day's date. */
const wikiDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date(iso));
const signed = (value: number, digits: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(digits)}`;
const familyTitle = new Map(SIGNAL_FAMILIES.map((family) => [family.id, family.title]));

/** The research record's measurement of a definition, and the families of the record that speak of it (owner and NDA reviewers). */
function Measured({ factorKey, evidence }: { factorKey: string; evidence: FactorEvidenceEntry | undefined }) {
  const families = (FACTOR_FAMILIES[factorKey] ?? []).filter((id) => familyTitle.has(id));
  const main = evidence?.eras.find((era) => era.label === POINT_IN_TIME_ERA);
  const others = evidence?.eras.filter((era) => era.label !== POINT_IN_TIME_ERA) ?? [];
  const inside = evidence?.insideSectors?.find((era) => era.label === POINT_IN_TIME_ERA);
  return (
    <div className="desk-factor-measured" data-measured={factorKey}>
      <h3>Measured</h3>
      {evidence && main ? (
        <>
          <p>
            Rank correlation with the next month's return across the S&amp;P 500 members as they were, {main.months} month ends from {fmtDate(FACTOR_EVIDENCE.firstMonth, "medium")} to {fmtDate(FACTOR_EVIDENCE.lastMonth, "medium")}:{" "}
            <strong>{signed(main.ic, 3)}</strong> (t {signed(main.t, 2)}).
            {evidence.names ? ` About ${evidence.names} members a month have a value.` : ""}
          </p>
          {inside && (
            <p data-inside-sectors>
              Inside sectors, each member ranked among its own sector's members on the measure and on the return: <strong>{signed(inside.ic, 3)}</strong> (t {signed(inside.t, 2)}).
            </p>
          )}
          <p className="desk-muted">
            {others.filter((era) => era.pointInTime).map((era) => `${ERA_NAME[era.label] ?? era.label} ${signed(era.ic, 3)} (t ${signed(era.t, 2)})`).join(" · ")}
            {others.some((era) => !era.pointInTime) ? ` · today's members only: ${others.filter((era) => !era.pointInTime).map((era) => `${ERA_NAME[era.label] ?? era.label} ${signed(era.ic, 3)} (t ${signed(era.t, 2)})`).join(", ")}` : ""}
          </p>
          <p className="desk-muted">
            Measured as {evidence.measure}.
            {evidence.expected ? ` The literature expects a ${evidence.expected > 0 ? "positive" : "negative"} relation; the sign was written down before the measurement ran.` : ""}
          </p>
        </>
      ) : (
        <p className="desk-muted">Not measured on its own.</p>
      )}
      {families.length > 0 && (
        <p className="desk-muted">
          Research record: {families.map((id, index) => <span key={id}>{index ? " · " : ""}<Link to={`/desk/research#${id}`}>{familyTitle.get(id)}</Link></span>)}
        </p>
      )}
    </div>
  );
}

export default function Factors() {
  useDocumentTitle("Factor wiki");
  const { isPresentation } = useDesk();
  const { hash } = useLocation();
  const [query, setQuery] = useState("");
  const entries = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return FACTOR_META;
    return FACTOR_META.filter((factor) => [factor.key, factor.name, factor.shortHint, factor.wiki, factor.formula, factor.howWeCompute, factor.reference].join(" ").toLocaleLowerCase().includes(needle));
  }, [query]);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);

  return (
    <div className="desk-library-page">
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Library · definitions and calculations</span>
          <h1>Factor wiki</h1>
          <p className="desk-lede">
            The logic, exact formula, data lineage and academic source behind every factor. These are reference readings, never orders. The methods the
            company cards and the reference screens run are in the <Link to="/desk/research/library/methods" className="desk-link">Method library</Link>.
          </p>
          {isPresentation && (
            <p className="desk-muted" style={{ fontSize: 12.5, maxWidth: 900 }} data-measured-note>
              Measured beside each definition: the research record's factor {FACTOR_EVIDENCE.wiki ? `tests (${fmtDate(FACTOR_EVIDENCE.sourceModified.slice(0, 10), "medium")} and ${fmtDate(wikiDay(FACTOR_EVIDENCE.wiki.sourceModified), "medium")})` : `test (${fmtDate(FACTOR_EVIDENCE.sourceModified.slice(0, 10), "medium")})`} ranked the members by {FACTOR_EVIDENCE.measures} public measures each month.{" "}
              {FACTOR_EVIDENCE.passing} reached a t of 2 in size from October 2019, where chance alone gives about {FACTOR_EVIDENCE.chance}.
              {FACTOR_EVIDENCE.wiki ? ` Ranked inside sectors, ${FACTOR_EVIDENCE.wiki.insideSectors.passing || "none"} of the ${FACTOR_EVIDENCE.wiki.insideSectors.measures} did.` : ""}
            </p>
          )}
        </div>
        <Link to="/desk/research/library" className="desk-button"><ArrowLeft size={14} /> Library</Link>
      </div>

      <label className="desk-factor-search">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Search factors</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search factors, formulas or sources" />
        <span>{entries.length} of {FACTOR_META.length}</span>
      </label>

      <div className="desk-factor-list">
        {entries.map((factor) => (
          <section key={factor.key} id={factor.key} className="desk-card desk-factor-entry">
            <div className="desk-factor-title">
              <h2>{factor.name}</h2>
              <a href={`#${factor.key}`} aria-label={`Link to ${factor.name}`} title="Link to this entry"><Link2 size={15} /></a>
            </div>
            <p className="desk-factor-reading">A description of the reading. No signal is claimed: see <Link to="/desk/research">Signals</Link> for what has been measured.</p>
            <p className="desk-factor-description">{factor.shortHint}</p>
            <p>{factor.wiki}</p>
            <div className="desk-factor-details">
              <div><h3>Formula we run</h3><code>{factor.formula}</code></div>
              <div><h3>How we compute it</h3><p>{factor.howWeCompute}</p></div>
              <div><h3>Reference read</h3><p>{factor.reference}</p></div>
            </div>
            {isPresentation && <Measured factorKey={factor.key} evidence={FACTOR_EVIDENCE.factors[factor.key]} />}
            <div className="desk-factor-sources">
              <a href={factor.anchor.link} target="_blank" rel="noreferrer"><ExternalLink size={13} /> {factor.anchor.citation}</a>
              <a href={factor.wikiLink} target="_blank" rel="noreferrer"><ExternalLink size={13} /> Further reading (Wikipedia)</a>
            </div>
          </section>
        ))}
      </div>
      {!entries.length && <div className="desk-card desk-empty">No factor matches “{query}”. Try a name, formula or source.</div>}
      <DevNotes page="factorWiki" />
    </div>
  );
}
