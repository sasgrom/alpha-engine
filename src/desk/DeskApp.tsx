/** The desk view's routes (mounted at /desk/*). Each page loads on first visit. */
import { lazy, Suspense } from "react";
import { Link, Navigate, Route, Routes } from "react-router";
import DeskShell from "./DeskShell";
import { Notice, Shimmer } from "./components";

const Today = lazy(() => import("./pages/Today"));
const Security = lazy(() => import("./pages/Security"));
const Markets = lazy(() => import("./pages/Markets"));
const Bonds = lazy(() => import("./pages/Bonds"));
const Screener = lazy(() => import("./pages/Screener"));
const News = lazy(() => import("./pages/News"));
const CompanyPage = lazy(() => import("./pages/Company"));
const CompanyOutlook = lazy(() => import("./pages/company/Outlook"));
const InsiderPerson = lazy(() => import("./pages/InsiderPerson"));
const Signals = lazy(() => import("./pages/research/Signals"));
const Earnings = lazy(() => import("./pages/research/Earnings"));
const Guidance = lazy(() => import("./pages/research/Guidance"));
const ReleaseReading = lazy(() => import("./pages/research/Candidates"));
const ForwardRecord = lazy(() => import("./pages/research/ForwardRecord"));
const Volatility = lazy(() => import("./pages/research/Volatility"));
const Macro = lazy(() => import("./pages/research/Macro"));
const Ownership = lazy(() => import("./pages/research/Ownership"));
const Library = lazy(() => import("./pages/research/Library"));
const VolatilityHandbook = lazy(() => import("./pages/research/VolatilityHandbook"));
const Factors = lazy(() => import("./pages/research/Factors"));
const Methods = lazy(() => import("./pages/research/Methods"));
const Flows = lazy(() => import("./flows/FlowsPage"));
const Engine = lazy(() => import("./engine/EnginePage"));
const Watchlist = lazy(() => import("./pages/Watchlist"));
const Portfolio = lazy(() => import("./pages/Portfolio"));
const Operations = lazy(() => import("./pages/Operations"));
const Messages = lazy(() => import("./pages/Messages"));
const Admin = lazy(() => import("./pages/Admin"));

function DeskNotFound() {
  return (
    <Notice title="This page does not exist">
      <Link className="desk-link" to="/desk">Back to Today</Link>
    </Notice>
  );
}

export default function DeskApp() {
  return (
    <DeskShell>
      <Suspense fallback={<Shimmer height={420} />}>
        <Routes>
          <Route index element={<Today />} />
          <Route path="markets" element={<Markets />} />
          <Route path="bonds" element={<Bonds />} />
          <Route path="screener" element={<Screener />} />
          <Route path="news" element={<News />} />
          <Route path="company/:ticker" element={<CompanyPage />} />
          <Route path="company/:ticker/outlook" element={<CompanyOutlook />} />
          <Route path="insider/:cik" element={<InsiderPerson />} />
          <Route path="research" element={<Signals />} />
          <Route path="research/earnings" element={<Earnings />} />
          <Route path="research/guidance" element={<Guidance />} />
          <Route path="research/release-reading" element={<ReleaseReading />} />
          <Route path="research/forward-record" element={<ForwardRecord />} />
          <Route path="research/candidates" element={<Navigate to="/desk/research/release-reading" replace />} />
          <Route path="research/volatility" element={<Volatility />} />
          <Route path="research/macro" element={<Macro />} />
          <Route path="research/ownership" element={<Ownership />} />
          <Route path="research/library" element={<Library />} />
          <Route path="research/library/volatility-handbook" element={<VolatilityHandbook />} />
          <Route path="research/library/factors" element={<Factors />} />
          <Route path="research/library/methods" element={<Methods />} />
          <Route path="flows" element={<Flows />} />
          <Route path="engine" element={<Engine />} />
          <Route path="watchlist" element={<Watchlist />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="operations" element={<Operations />} />
          <Route path="messages" element={<Messages />} />
          <Route path="security" element={<Security />} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<DeskNotFound />} />
        </Routes>
      </Suspense>
    </DeskShell>
  );
}
