/**
 * The two views of a company page: the overview and the outlook. The outlook is the owner's, and exists only for the
 * companies that have an outlook file, so the switch shows only for those.
 */
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { useDesk } from "../../context";

export function CompanyViews({ cik, ticker, view }: { cik: number; ticker: string; view: "overview" | "outlook" }) {
  const { isAdmin } = useDesk();
  const built = trpc.desk.outlookCompanies.useQuery(undefined, { enabled: isAdmin, staleTime: 10 * 60_000 });
  if (!isAdmin || (view === "overview" && !built.data?.includes(cik))) return null;
  const base = `/desk/company/${encodeURIComponent(ticker)}`;
  return (
    <nav className="desk-seg desk-views" aria-label="Company views">
      <Link to={base} aria-current={view === "overview" ? "page" : undefined}>Overview</Link>
      <Link to={`${base}/outlook`} aria-current={view === "outlook" ? "page" : undefined}>Outlook</Link>
    </nav>
  );
}
