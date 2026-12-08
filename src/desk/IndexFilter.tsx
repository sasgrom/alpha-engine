/**
 * The index filter every company list offers (owner, 2026-12-05 and 2026-12-08: the S&P 500 and the Russell 1000 are
 * filters over every company we hold, never the boundary of a view). The choice is desk-wide (useIndexFilter).
 */
import { useMemo } from "react";
import type { DeskIndexFilter, DeskSnapshot } from "@contracts/desk-snapshot";
import { Segmented } from "./components";
import { deskCompanies, INDEX_FILTERS } from "./data";

export function IndexFilter({ snapshot, value, onChange }: { snapshot: DeskSnapshot; value: DeskIndexFilter; onChange: (next: DeskIndexFilter) => void }) {
  const options = useMemo(
    () => INDEX_FILTERS.map((option) => ({ value: option.value, label: `${option.label} · ${deskCompanies(snapshot, option.value).length.toLocaleString("en-US")}` })),
    [snapshot],
  );
  return <Segmented<DeskIndexFilter> label="Index" options={options} value={value} onChange={onChange} />;
}
