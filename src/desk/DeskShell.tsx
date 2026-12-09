/**
 * The desk view's frame: top navigation, search (Ctrl+K or "/"), the account menu with theme and the switch back
 * to the classic view, the admin's view-as banner, page-view telemetry like the classic layout, and the footer.
 * It loads only what every page needs — the account, the market snapshot and the unread-message count — and
 * never the slow dashboard counters.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AlertTriangle, Eye, LogOut, MessageSquare, Search, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useReviewer } from "@/hooks/useReviewer";
import { trpc, VIEW_AS_KEY } from "@/providers/trpc";
import { CHART_PALETTE } from "./charts/color";
import { FACTOR_META } from "../../api/services/factor-meta";
import { CommandPalette, definitionEntries, evidenceEntries, libraryEntries, manualEntries, type PaletteEntry } from "./CommandPalette";
import { SIGNAL_FAMILIES } from "./evidence";
import { allCompanies } from "./data";
import { DeskContext, type DeskContextValue } from "./context";
import { libraryDestinations, type PaletteDestination } from "./destinations";
import { fmtClock, fmtDate, initials } from "./format";
import { useDeskTheme, type ThemeChoice } from "./preferences";
import "./desk.css";

const NAV = [
  { label: "Today", path: "/desk" },
  { label: "Markets", path: "/desk/markets" },
  { label: "Bonds", path: "/desk/bonds" },
  { label: "News", path: "/desk/news" },
  { label: "Screener", path: "/desk/screener" },
];

function BrandGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 12.5 6 8.2l3 2.3 5-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform ?? "");

export default function DeskShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  // a visitor without a session is sent to sign in, and comes back to the page they asked for
  const { user, isLoading, logout } = useAuth({ redirectOnUnauthenticated: true, redirectPath: `/login?next=${encodeURIComponent(`${location.pathname}${location.search}`)}` });
  const navigate = useNavigate();
  const theme = useDeskTheme();
  const reviewer = useReviewer();
  const utils = trpc.useUtils();
  const isAdmin = user?.role === "admin";
  const isReviewer = Boolean(reviewer.status.data?.isReviewer);
  const isPresentation = isAdmin || Boolean(reviewer.status.data?.isReviewer && reviewer.status.data.ndaAccepted);
  const audienceReady = isAdmin || (!!user && !reviewer.status.isLoading);
  const flowsOpen = !isReviewer || Boolean(reviewer.status.data?.ndaAccepted);
  const snapshot = trpc.desk.snapshot.useQuery(undefined, { enabled: !!user, staleTime: 5 * 60_000, refetchOnWindowFocus: false, retry: 1 });
  const unread = trpc.messages.unreadCount.useQuery(undefined, { enabled: !!user && !isReviewer, refetchInterval: 30_000, refetchIntervalInBackground: false });
  // the owner sees at once when collection stopped or failed (scheduler, jobs, the evening market run, production pushes)
  const health = trpc.desk.opsHealth.useQuery(undefined, { enabled: isAdmin, refetchInterval: 60_000, retry: false });
  const alerts = isAdmin ? health.data?.alerts ?? [] : [];
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // the page behind the desk wears the desk's plane, so overscroll never flashes the classic background
  useEffect(() => {
    const body = document.body;
    const previous = { background: body.style.background, backgroundImage: body.style.backgroundImage };
    body.style.background = theme.resolved === "dark" ? "#0d0d0d" : "#f9f9f7";
    body.style.backgroundImage = "none";
    document.documentElement.style.colorScheme = theme.resolved;
    return () => {
      body.style.background = previous.background;
      body.style.backgroundImage = previous.backgroundImage;
      document.documentElement.style.colorScheme = "";
    };
  }, [theme.resolved]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
      if ((event.key === "k" || event.key === "K") && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setSearchOpen((open) => !open);
      } else if (event.key === "/" && !typing) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // the admin's read-only view-as lens, as in the classic layout
  const [viewAs, setViewAs] = useState<number | null>(() => {
    try {
      const value = localStorage.getItem(VIEW_AS_KEY);
      return value ? Number(value) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    const onChange = () => {
      try {
        const value = localStorage.getItem(VIEW_AS_KEY);
        setViewAs(value ? Number(value) : null);
      } catch {
        setViewAs(null);
      }
    };
    window.addEventListener("alpha-viewas-changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("alpha-viewas-changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);
  const viewAsActive = isAdmin && viewAs !== null && viewAs !== user?.id;
  const users = trpc.admin.usersList.useQuery(undefined, { enabled: viewAsActive, retry: false });
  const viewAsName = users.data?.find((row) => row.id === viewAs)?.username ?? (viewAs ? `user ${viewAs}` : "");
  const exitViewAs = () => {
    try {
      localStorage.removeItem(VIEW_AS_KEY);
    } catch {
      // nothing stored
    }
    window.dispatchEvent(new Event("alpha-viewas-changed"));
    void utils.invalidate();
    navigate("/desk/admin");
  };

  // page-view telemetry: one event per path per minute, never for reviewers (same rule as the classic layout)
  const track = trpc.activity.track.useMutation();
  const tracked = useRef(new Map<string, number>());
  useEffect(() => {
    if (!user || reviewer.status.isLoading || isReviewer) return;
    const now = Date.now();
    if (now - (tracked.current.get(location.pathname) ?? 0) < 60_000) return;
    tracked.current.set(location.pathname, now);
    track.mutate({ path: location.pathname });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, user?.id, reviewer.status.isLoading, isReviewer]);

  const destinations = useMemo<PaletteDestination[]>(
    () => [
      { label: "Today", path: "/desk", group: "Desk", keywords: "home overview brief" },
      { label: "Markets", path: "/desk/markets", group: "Desk", keywords: "map heatmap sectors treemap" },
      { label: "Bonds", path: "/desk/bonds", group: "Desk", keywords: "treasury yields curve slope inversion tips real yield breakeven inflation mortgage credit spreads corporate ratings deficit debt interest defense calculator duration" },
      { label: "News", path: "/desk/news", group: "Desk", keywords: "headlines press releases wires stories 8-k feeds sentiment" },
      { label: "Screener", path: "/desk/screener", group: "Desk", keywords: "table filter sort companies" },
      { label: "Watchlist", path: "/desk/watchlist", group: "Desk", keywords: "follow companies list" },
      { label: "Portfolio", path: "/desk/portfolio", group: "Desk", keywords: "holdings weights sectors active share red flags stress rules list" },
      ...(isPresentation
        ? [
            { label: "Signals", path: "/desk/research", group: "Desk" as const, keywords: "research evidence alpha ledger" },
            { label: "Earnings", path: "/desk/research/earnings", group: "Desk" as const, keywords: "reports reactions drift calendar" },
            { label: "Guidance", path: "/desk/research/guidance", group: "Desk" as const, keywords: "expectations outlook raised cut forecast revisions record" },
            { label: "Volatility", path: "/desk/research/volatility", group: "Desk" as const, keywords: "options implied realized expected move sizing risk" },
            { label: "Macro", path: "/desk/research/macro", group: "Desk" as const, keywords: "rates credit oil dollar exposure scenario" },
            { label: "Ownership", path: "/desk/research/ownership", group: "Desk" as const, keywords: "insiders 13f institutions short interest" },
            { label: "Library", path: "/desk/research/library", group: "Desk" as const, keywords: "methods handbook glossary reference tools" },
          ]
        : []),
      ...(flowsOpen ? [{ label: "Fund flows", path: "/desk/flows", group: "Desk" as const, keywords: "13f institutions funds money rotation sectors bought sold hall library of capital" }] : []),
      ...(isAdmin ? [{ label: "Engine", path: "/desk/engine", group: "Desk" as const, keywords: "prediction engine model regression bayes probability factors step by step flow" }] : []),
      ...(isAdmin ? [{ label: "Operations", path: "/desk/operations", group: "Desk" as const, keywords: "health scheduler jobs checks" }] : []),
      ...(isAdmin ? [{ label: "Owner tools", path: "/desk/admin", group: "Desk" as const, keywords: "admin people reviewers manuals logs monitors" }] : []),
      ...libraryDestinations(isAdmin, isPresentation),
    ],
    [isAdmin, isPresentation, flowsOpen],
  );
  // the palette also finds the factor wiki's definitions (everyone) and the research record's results (the research audience)
  const definitions = useMemo(() => definitionEntries(FACTOR_META), []);
  const evidence = useMemo(() => (isPresentation ? evidenceEntries(SIGNAL_FAMILIES) : []), [isPresentation]);
  // the method library's cards and lines, loaded with the card modules once the palette opens (the factor definitions are the wiki's own entries)
  const [library, setLibrary] = useState<PaletteEntry[]>([]);
  useEffect(() => {
    if (!searchOpen || library.length) return;
    let live = true;
    void import("./method-library").then((module) => {
      if (live) setLibrary(libraryEntries(module.methodLibrary().filter((group) => group.key !== "factor-definitions")));
    });
    return () => { live = false; };
  }, [searchOpen, library.length]);
  // and, for the owner, the English manual's sections (asked for once the palette opens)
  const manual = trpc.admin.manualContent.useQuery({ id: "engine-manual-en" }, { enabled: isAdmin && searchOpen, staleTime: 30 * 60_000, retry: false });
  const methods = useMemo(() => (isAdmin && manual.data ? manualEntries(manual.data.content, "engine-manual-en") : []), [isAdmin, manual.data]);

  const context = useMemo<DeskContextValue>(
    () => ({ palette: CHART_PALETTE[theme.resolved], theme, isAdmin, isPresentation, audienceReady, flowsOpen, userName: user?.name ?? user?.username ?? "", openSearch: () => setSearchOpen(true) }),
    [theme, isAdmin, isPresentation, audienceReady, flowsOpen, user?.name, user?.username],
  );

  if (isLoading || !user) {
    return (
      <div className="desk-root" data-theme={theme.resolved}>
        <div className="desk-loading">Loading your desk…</div>
      </div>
    );
  }

  const navItems = [
    ...NAV,
    ...(isPresentation ? [{ label: "Research", path: "/desk/research" }] : []),
    ...(flowsOpen ? [{ label: "Flows", path: "/desk/flows" }] : []),
    { label: "Watchlist", path: "/desk/watchlist" },
    { label: "Portfolio", path: "/desk/portfolio" },
    ...(isAdmin ? [{ label: "Engine", path: "/desk/engine" }] : []),
    ...(isAdmin ? [{ label: "Operations", path: "/desk/operations" }] : []),
  ];
  const current = (path: string) => (path === "/desk" ? location.pathname === "/desk" || location.pathname === "/desk/" : location.pathname.startsWith(path));
  const unreadCount = unread.data?.count ?? 0;
  const roleLabel = isAdmin ? "Owner" : isReviewer ? "Reviewer" : "Member";
  const chooseTheme = (choice: ThemeChoice) => theme.choose(choice);

  return (
    <DeskContext.Provider value={context}>
      <div className="desk-root" data-theme={theme.resolved}>
        <header className="desk-header">
          <div className="desk-header-inner">
            <Link to="/desk" className="desk-brand" aria-label="Alpha Engine home">
              <span className="desk-brand-mark"><BrandGlyph /></span>
              Alpha Engine
            </Link>
            <nav className="desk-nav" aria-label="Main">
              {navItems.map((item) => (
                <Link key={item.path} to={item.path} aria-current={current(item.path) ? "page" : undefined}>
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="desk-header-actions">
              <button type="button" className="desk-search-trigger" onClick={() => setSearchOpen(true)} aria-label="Search companies and pages">
                <Search size={15} aria-hidden="true" />
                <span>Search companies, pages…</span>
                <kbd className="desk-kbd">{isMac ? "⌘K" : "Ctrl K"}</kbd>
              </button>
              <div ref={menuRef} style={{ position: "relative" }}>
                <button type="button" className="desk-avatar" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Account menu" onClick={() => setMenuOpen((open) => !open)}>
                  {initials(user.name ?? user.username)}
                  {unreadCount > 0 && <span aria-hidden="true" style={{ position: "absolute", top: -2, right: -2, width: 9, height: 9, borderRadius: 9, background: "var(--d-accent)", boxShadow: "0 0 0 2px var(--d-page)" }} />}
                </button>
                {menuOpen && (
                  <div className="desk-menu" role="menu">
                    <div className="desk-menu-head">
                      <strong>{user.name ?? user.username}</strong>
                      <small>{roleLabel}</small>
                    </div>
                    <div className="desk-menu-label">Theme</div>
                    <div className="desk-theme-options">
                      {(["system", "light", "dark"] as ThemeChoice[]).map((choice) => (
                        <button key={choice} type="button" aria-pressed={theme.choice === choice} onClick={() => chooseTheme(choice)}>
                          {choice === "system" ? "System" : choice === "light" ? "Light" : "Dark"}
                        </button>
                      ))}
                    </div>
                    {!isReviewer && (
                      <Link to="/desk/messages" role="menuitem">
                        <MessageSquare size={15} aria-hidden="true" /> Messages
                        {unreadCount > 0 && <span className="desk-badge accent" style={{ marginLeft: "auto" }}>{unreadCount} new</span>}
                      </Link>
                    )}
                    <Link to="/desk/security" role="menuitem">
                      <ShieldCheck size={15} aria-hidden="true" /> Security
                    </Link>
                    <button type="button" role="menuitem" onClick={logout}>
                      <LogOut size={15} aria-hidden="true" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>
        {alerts.length > 0 && (
          <div className={`desk-banner${alerts.some((alert) => alert.level === "error") ? " ops-error" : ""}`} role="alert">
            <div>
              <AlertTriangle size={15} aria-hidden="true" />
              <span className="desk-banner-lines">
                {alerts.map((alert) => <span key={alert.code}>{alert.text}</span>)}
              </span>
              <Link to="/desk/operations">Operations</Link>
            </div>
          </div>
        )}
        {viewAsActive && (
          <div className="desk-banner" role="status">
            <div>
              <Eye size={15} aria-hidden="true" />
              <span>Viewing as {viewAsName} · read-only, writes are blocked</span>
              <button type="button" onClick={exitViewAs}>Exit</button>
            </div>
          </div>
        )}
        <main className="desk-main">{children}</main>
        <footer className="desk-footer">
          <span>Alpha Engine</span>
          <span>Research data, not investment advice.</span>
          {snapshot.data && (
            <span>
              Market data through {fmtDate(snapshot.data.session)}
              {snapshot.data.live ? ` · live prices as of ${fmtClock(snapshot.data.live.asOf)}` : ` · updated ${fmtClock(snapshot.data.generatedAt)}`}
            </span>
          )}
          <span className="spacer" />
          <span>Press {isMac ? "⌘K" : "Ctrl K"} to search</span>
        </footer>
        {searchOpen && (
          <CommandPalette
            companies={allCompanies(snapshot.data)}
            destinations={destinations}
            definitions={definitions}
            evidence={evidence}
            library={library}
            methods={methods}
            onClose={() => setSearchOpen(false)}
            onTheme={chooseTheme}
            onSignOut={logout}
          />
        )}
      </div>
    </DeskContext.Provider>
  );
}
