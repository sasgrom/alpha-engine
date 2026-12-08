/**
 * Ctrl+K / "/" command palette: jump to any company, any desk page or research tool, a definition of the factor wiki,
 * a method or a line of the method library, a measured result of the research record (the owner and NDA reviewers), or
 * run a view action. Companies are ranked
 * by searchCompanies(); with an empty query it offers recently opened companies.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { Command } from "cmdk";
import { ArrowRight, BookOpen, Building2, Compass, FileText, FlaskConical, LayoutGrid, Monitor, Moon, Search, Sun } from "lucide-react";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { Delta } from "./components";
import { searchCompanies } from "./data";
import { fmtPrice } from "./format";
import type { PaletteDestination } from "./destinations";
import type { SignalFamily } from "./evidence";
import { markdownSections } from "./Markdown";
import { recentTickers, rememberTicker, type ThemeChoice } from "./preferences";

/** A searchable entry of the reference: its title, the text searched, where it opens, and what it belongs to (shown at the right). */
export interface PaletteEntry { id: string; title: string; text: string; path: string; meta?: string }

/**
 * The entries a query finds, at most `limit`: a title holding the words first, then the text; every word of the query
 * must appear. Nothing for a query under two letters (one letter is in every definition).
 */
export function findEntries(entries: PaletteEntry[], query: string, limit: number): PaletteEntry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length || words.join("").length < 2) return [];
  const has = (text: string) => words.every((word) => text.includes(word));
  const inTitle = entries.filter((entry) => has(entry.title.toLowerCase()));
  const inText = entries.filter((entry) => !inTitle.includes(entry) && has(`${entry.title} ${entry.text}`.toLowerCase()));
  return [...inTitle, ...inText].slice(0, limit);
}

/** The factor wiki's definitions as palette entries. */
export function definitionEntries(factors: Array<{ key: string; name: string; shortHint: string; wiki: string; formula: string }>): PaletteEntry[] {
  return factors.map((factor) => ({ id: factor.key, title: factor.name, text: `${factor.key} ${factor.shortHint} ${factor.wiki} ${factor.formula}`, path: `/desk/research/library/factors#${factor.key}` }));
}

/** The method library's groups and their lines as palette entries, each opening the library at its card or its line. */
export function libraryEntries(groups: Array<{ key: string; title: string; source: string; about: string; entries: Array<{ key: string; name: string; rule?: string; about: string }> }>): PaletteEntry[] {
  const path = (id: string) => `/desk/research/library/methods#${id}`;
  return groups.flatMap((group) => [
    { id: group.key, title: group.title, text: `${group.source} ${group.about}`, path: path(group.key), meta: "Method library" },
    ...group.entries.map((entry) => ({ id: entry.key, title: entry.name, text: `${group.title} ${entry.rule ?? ""} ${entry.about}`, path: path(entry.key), meta: group.title })),
  ]);
}

/** The research record's families as palette entries, each opening its card on the Signals page. */
export function evidenceEntries(families: SignalFamily[]): PaletteEntry[] {
  return families.map((family) => ({ id: family.id, title: family.title, text: `${family.question} ${family.finding} ${family.testedOn}`, path: `/desk/research#${family.id}` }));
}

/** A manual's sections (second and third level) as palette entries, each opening the manual at its heading (the owner's). */
export function manualEntries(content: string, manual: string): PaletteEntry[] {
  return markdownSections(content).filter((section) => section.level === 2 || section.level === 3)
    .map((section) => ({ id: `${manual}:${section.id}`, title: section.title, text: section.text, path: `/desk/admin?tab=manuals&manual=${manual}#${section.id}` }));
}

export function CommandPalette({
  companies,
  destinations,
  definitions = [],
  evidence = [],
  library = [],
  methods = [],
  onClose,
  onTheme,
  onSignOut,
}: {
  companies: DeskCompany[];
  destinations: PaletteDestination[];
  /** The factor wiki's entries, and the research record's (empty for an audience without the research pages). */
  definitions?: PaletteEntry[];
  evidence?: PaletteEntry[];
  /** The method library's groups and lines. */
  library?: PaletteEntry[];
  /** The manual's sections (the owner's). */
  methods?: PaletteEntry[];
  onClose: () => void;
  onTheme: (choice: ThemeChoice) => void;
  onSignOut: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const companyMatches = useMemo(() => {
    if (q) return searchCompanies(companies, query, 8);
    const byTicker = new Map(companies.map((company) => [company.ticker, company]));
    return recentTickers().map((ticker) => byTicker.get(ticker)).filter((company): company is DeskCompany => !!company);
  }, [companies, query, q]);
  const pageMatches = destinations.filter((destination) => !q || `${destination.label} ${destination.keywords ?? ""}`.toLowerCase().includes(q)).slice(0, q ? 8 : 6);
  const actions: { label: string; icon: ReactNode; run: () => void; keywords: string }[] = [
    { label: "Light theme", icon: <Sun size={16} />, keywords: "theme light day", run: () => onTheme("light") },
    { label: "Dark theme", icon: <Moon size={16} />, keywords: "theme dark night", run: () => onTheme("dark") },
    { label: "Theme follows the system", icon: <Monitor size={16} />, keywords: "theme system auto", run: () => onTheme("system") },
    { label: "Sign out", icon: <ArrowRight size={16} />, keywords: "sign out logout exit", run: onSignOut },
  ];
  const actionMatches = q ? actions.filter((action) => `${action.label} ${action.keywords}`.toLowerCase().includes(q)) : [];
  const definitionMatches = useMemo(() => findEntries(definitions, query, 5), [definitions, query]);
  const evidenceMatches = useMemo(() => findEntries(evidence, query, 5), [evidence, query]);
  const libraryMatches = useMemo(() => findEntries(library, query, 5), [library, query]);
  const methodMatches = useMemo(() => findEntries(methods, query, 5), [methods, query]);

  const go = (run: () => void) => {
    onClose();
    run();
  };

  return (
    <div className="desk-palette-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <Command
        className="desk-palette"
        label="Search companies, pages and actions"
        shouldFilter={false}
        loop
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
        }}
      >
        <div style={{ display: "flex", alignItems: "center", paddingLeft: 16, borderBottom: "1px solid var(--d-border)" }}>
          <Search size={17} color="var(--d-muted)" aria-hidden="true" />
          <Command.Input autoFocus value={query} onValueChange={setQuery} placeholder={evidence.length ? "Search a company, a page, a definition or a result…" : "Search a company, a ticker, a page or a definition…"} style={{ borderBottom: "none" }} />
        </div>
        <Command.List>
          <Command.Empty>Nothing matches “{query}”.</Command.Empty>
          {companyMatches.length > 0 && (
            <Command.Group heading={q ? "Companies" : "Recently opened"}>
              {companyMatches.map((company) => (
                <Command.Item
                  key={company.cik}
                  value={`company:${company.ticker}`}
                  onSelect={() => go(() => {
                    rememberTicker(company.ticker);
                    navigate(`/desk/company/${encodeURIComponent(company.ticker)}`);
                  })}
                >
                  <Building2 size={16} color="var(--d-muted)" aria-hidden="true" />
                  <span className="desk-ticker" style={{ minWidth: 54 }}>{company.ticker}</span>
                  <span className="name">{company.name}</span>
                  <span className="meta">
                    {fmtPrice(company.close)} <Delta value={company.returns.d1} />
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {pageMatches.length > 0 && (
            <Command.Group heading="Go to">
              {pageMatches.map((destination) => (
                <Command.Item key={destination.path} value={`page:${destination.path}`} onSelect={() => go(() => navigate(destination.path))}>
                  {destination.group === "Desk" ? <LayoutGrid size={16} color="var(--d-muted)" aria-hidden="true" /> : <Compass size={16} color="var(--d-muted)" aria-hidden="true" />}
                  <span>{destination.label}</span>
                  <span className="meta">{destination.group}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {evidenceMatches.length > 0 && (
            <Command.Group heading="Measured">
              {evidenceMatches.map((entry) => (
                <Command.Item key={entry.id} value={`evidence:${entry.id}`} onSelect={() => go(() => navigate(entry.path))}>
                  <FlaskConical size={16} color="var(--d-muted)" aria-hidden="true" />
                  <span>{entry.title}</span>
                  <span className="meta">Signals</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {definitionMatches.length > 0 && (
            <Command.Group heading="Definitions">
              {definitionMatches.map((entry) => (
                <Command.Item key={entry.id} value={`definition:${entry.id}`} onSelect={() => go(() => navigate(entry.path))}>
                  <BookOpen size={16} color="var(--d-muted)" aria-hidden="true" />
                  <span>{entry.title}</span>
                  <span className="meta">Factor wiki</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {libraryMatches.length > 0 && (
            <Command.Group heading="Methods">
              {libraryMatches.map((entry) => (
                <Command.Item key={entry.id} value={`method:${entry.id}`} onSelect={() => go(() => navigate(entry.path))}>
                  <BookOpen size={16} color="var(--d-muted)" aria-hidden="true" />
                  <span>{entry.title}</span>
                  <span className="meta">{entry.meta}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {methodMatches.length > 0 && (
            <Command.Group heading="Manual">
              {methodMatches.map((entry) => (
                <Command.Item key={entry.id} value={`manual:${entry.id}`} onSelect={() => go(() => navigate(entry.path))}>
                  <FileText size={16} color="var(--d-muted)" aria-hidden="true" />
                  <span>{entry.title}</span>
                  <span className="meta">Engine manual</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
          {actionMatches.length > 0 && (
            <Command.Group heading="Actions">
              {actionMatches.map((action) => (
                <Command.Item key={action.label} value={`action:${action.label}`} onSelect={() => go(action.run)}>
                  <span style={{ color: "var(--d-muted)", display: "inline-flex" }} aria-hidden="true">{action.icon}</span>
                  <span>{action.label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
        <div className="desk-palette-foot">
          <span>↑↓ to move</span>
          <span>Enter to open</span>
          <span>Esc to close</span>
        </div>
      </Command>
    </div>
  );
}
