export const MACRO_RESEARCH_START = "2000-01-01";
export type MacroGroup = "rates" | "oil" | "usd" | "credit" | "volatility" | "inflation" | "labor" | "growth" | "sector" | "bonds";
export interface MacroSeriesDefinition {
  seriesId: string;
  group: MacroGroup;
  channel: string;
  notes?: string;
}

export const MACRO_GROUP_ORDER: MacroGroup[] = ["rates", "oil", "usd", "credit", "volatility", "inflation", "labor", "growth"];
export const MACRO_SERIES: MacroSeriesDefinition[] = [
  { seriesId: "DGS2", group: "rates", channel: "treasury_2y" },
  { seriesId: "DGS10", group: "rates", channel: "treasury_10y" },
  { seriesId: "DGS30", group: "rates", channel: "treasury_30y" },
  { seriesId: "T10Y2Y", group: "rates", channel: "yield_curve_10y_2y" },
  { seriesId: "SOFR", group: "rates", channel: "secured_overnight_financing" },
  { seriesId: "DFF", group: "rates", channel: "effective_federal_funds" },
  { seriesId: "FEDFUNDS", group: "rates", channel: "effective_federal_funds_monthly", notes: "Monthly effective federal funds rate; distinct from DFF daily observations." },
  { seriesId: "MORTGAGE30US", group: "rates", channel: "mortgage_30y" },
  { seriesId: "DTB3", group: "rates", channel: "treasury_bill_3m", notes: "3-month Treasury bill, secondary market, discount basis; the cash rate of the research portfolio tests." },
  { seriesId: "DCOILWTICO", group: "oil", channel: "wti_spot" },
  { seriesId: "DCOILBRENTEU", group: "oil", channel: "brent_spot" },
  { seriesId: "DTWEXBGS", group: "usd", channel: "fed_broad_dollar" },
  { seriesId: "BAMLC0A0CM", group: "credit", channel: "investment_grade_oas", notes: "FRED notes that starting in April 2026 this series includes only three years of observations; use the source for longer history." },
  { seriesId: "BAMLH0A0HYM2", group: "credit", channel: "high_yield_oas", notes: "FRED notes that starting in April 2026 this series includes only three years of observations; use the source for longer history." },
  { seriesId: "VIXCLS", group: "volatility", channel: "vix_close" },
  { seriesId: "CPIAUCSL", group: "inflation", channel: "cpi_headline" },
  { seriesId: "CPILFESL", group: "inflation", channel: "cpi_core" },
  { seriesId: "PCEPI", group: "inflation", channel: "pce_headline" },
  { seriesId: "PCEPILFE", group: "inflation", channel: "pce_core" },
  { seriesId: "PAYEMS", group: "labor", channel: "nonfarm_payrolls" },
  { seriesId: "UNRATE", group: "labor", channel: "unemployment_rate" },
  { seriesId: "GDPC1", group: "growth", channel: "real_gdp" },
  { seriesId: "GDP", group: "growth", channel: "nominal_gdp" },
];

/**
 * The drivers of the Company Outlook's sector templates (lab src/outlook/sectors/templates.json; owner, 2026-12-02).
 * Their own group: "all" does not include them, so the daily macro refresh, the macro reports, the health check and
 * the production lane keep the 23 series above. They are fetched by --group sector into manifest-fred-sector.json.
 */
export const SECTOR_SERIES: MacroSeriesDefinition[] = [
  { seriesId: "DHHNGSP", group: "sector", channel: "henry_hub_natural_gas" },
  { seriesId: "DGASNYH", group: "sector", channel: "ny_harbor_gasoline" },
  { seriesId: "DHOILNYH", group: "sector", channel: "ny_harbor_heating_oil" },
  { seriesId: "DJFUELUSGULF", group: "sector", channel: "gulf_coast_jet_fuel" },
  { seriesId: "PCOPPUSDM", group: "sector", channel: "copper_price" },
  { seriesId: "PMAIZMTUSDM", group: "sector", channel: "corn_price" },
  { seriesId: "WPU101", group: "sector", channel: "ppi_iron_steel" },
  { seriesId: "WPU0913", group: "sector", channel: "ppi_paperboard" },
  { seriesId: "INDPRO", group: "sector", channel: "industrial_production" },
  { seriesId: "TCU", group: "sector", channel: "capacity_utilization" },
  { seriesId: "NEWORDER", group: "sector", channel: "core_capital_goods_orders" },
  { seriesId: "IPG3344S", group: "sector", channel: "ip_semiconductors" },
  { seriesId: "IPG2211S", group: "sector", channel: "ip_electric_power" },
  { seriesId: "FDEFX", group: "sector", channel: "federal_defense_spending" },
  { seriesId: "FRGSHPUSM649NCIS", group: "sector", channel: "cass_freight_shipments" },
  { seriesId: "AIRRPMTSID11", group: "sector", channel: "air_revenue_passenger_miles" },
  { seriesId: "TEMPHELPS", group: "sector", channel: "temporary_help_employment" },
  { seriesId: "HOUST", group: "sector", channel: "housing_starts" },
  { seriesId: "HSN1F", group: "sector", channel: "new_home_sales" },
  { seriesId: "TTLCONS", group: "sector", channel: "construction_spending" },
  { seriesId: "TLNRESCONS", group: "sector", channel: "nonresidential_construction" },
  { seriesId: "TOTALSA", group: "sector", channel: "vehicle_sales" },
  { seriesId: "RSAFS", group: "sector", channel: "retail_sales" },
  { seriesId: "RSFSDP", group: "sector", channel: "restaurant_sales" },
  { seriesId: "RSGCS", group: "sector", channel: "grocery_store_sales" },
  { seriesId: "ECOMPCTSA", group: "sector", channel: "ecommerce_share" },
  { seriesId: "UMCSENT", group: "sector", channel: "consumer_sentiment" },
  { seriesId: "CUSR0000SAF11", group: "sector", channel: "cpi_food_at_home" },
  { seriesId: "CPIMEDSL", group: "sector", channel: "cpi_medical_care" },
  { seriesId: "CUSR0000SEHA", group: "sector", channel: "cpi_rent" },
  { seriesId: "PCU5241265241261", group: "sector", channel: "ppi_private_auto_insurance", notes: "Producer prices of private passenger auto insurance (premiums); not seasonally adjusted, read on a year earlier. FRED has no consumer price index for motor vehicle insurance." },
  { seriesId: "CUSR0000SETD", group: "sector", channel: "cpi_vehicle_repair" },
  { seriesId: "TOTALSL", group: "sector", channel: "consumer_credit" },
  { seriesId: "DRCCLACBS", group: "sector", channel: "card_delinquency_rate" },
  { seriesId: "TOTLL", group: "sector", channel: "bank_loans_leases" },
];

/**
 * The bonds view's and the government finances panel's series (owner, 2026-12-09: the bond plan's steps 1 and 3): the
 * rest of the Treasury curve, inflation-indexed yields and the market's inflation expectations, the curve's
 * 10-year less 3-month slope, Moody's seasoned corporate yields (from 1983 and 1986, the long record of corporate
 * spreads), ICE BofA effective yields by rating (FRED keeps them from 2023-12-11 only), and the federal deficit, debt
 * and interest. Their own group and manifest, like the sector group: "all" keeps its 23 series. The 2-, 10- and
 * 30-year yields, the 10-year less 2-year slope, the 30-year mortgage rate and the two ICE spreads are in "all".
 */
export const BOND_SERIES: MacroSeriesDefinition[] = [
  { seriesId: "DGS1MO", group: "bonds", channel: "treasury_1m" },
  { seriesId: "DGS3MO", group: "bonds", channel: "treasury_3m" },
  { seriesId: "DGS6MO", group: "bonds", channel: "treasury_6m" },
  { seriesId: "DGS1", group: "bonds", channel: "treasury_1y" },
  { seriesId: "DGS3", group: "bonds", channel: "treasury_3y" },
  { seriesId: "DGS5", group: "bonds", channel: "treasury_5y" },
  { seriesId: "DGS7", group: "bonds", channel: "treasury_7y" },
  { seriesId: "DGS20", group: "bonds", channel: "treasury_20y" },
  { seriesId: "DFII5", group: "bonds", channel: "tips_5y" },
  { seriesId: "DFII10", group: "bonds", channel: "tips_10y" },
  { seriesId: "DFII30", group: "bonds", channel: "tips_30y" },
  { seriesId: "T5YIE", group: "bonds", channel: "breakeven_5y" },
  { seriesId: "T10YIE", group: "bonds", channel: "breakeven_10y" },
  { seriesId: "T5YIFR", group: "bonds", channel: "inflation_5y5y_forward" },
  { seriesId: "T10Y3M", group: "bonds", channel: "yield_curve_10y_3m" },
  { seriesId: "DAAA", group: "bonds", channel: "moodys_aaa_yield" },
  { seriesId: "DBAA", group: "bonds", channel: "moodys_baa_yield" },
  { seriesId: "BAMLC0A0CMEY", group: "bonds", channel: "ice_investment_grade_yield" },
  { seriesId: "BAMLH0A0HYM2EY", group: "bonds", channel: "ice_high_yield_yield" },
  { seriesId: "BAMLC0A1CAAAEY", group: "bonds", channel: "ice_aaa_yield" },
  { seriesId: "BAMLC0A2CAAEY", group: "bonds", channel: "ice_aa_yield" },
  { seriesId: "BAMLC0A3CAEY", group: "bonds", channel: "ice_a_yield" },
  { seriesId: "BAMLC0A4CBBBEY", group: "bonds", channel: "ice_bbb_yield" },
  { seriesId: "BAMLH0A1HYBBEY", group: "bonds", channel: "ice_bb_yield" },
  { seriesId: "BAMLH0A2HYBEY", group: "bonds", channel: "ice_b_yield" },
  { seriesId: "BAMLH0A3HYCEY", group: "bonds", channel: "ice_ccc_yield" },
  { seriesId: "FYFSD", group: "bonds", channel: "federal_surplus_deficit_fiscal_year", notes: "Annual, fiscal years ending September 30; millions of dollars, a deficit negative." },
  { seriesId: "FYFSGDA188S", group: "bonds", channel: "federal_surplus_deficit_to_gdp_fiscal_year" },
  { seriesId: "MTSDS133FMS", group: "bonds", channel: "federal_surplus_deficit_monthly", notes: "Monthly Treasury Statement; millions of dollars, a deficit negative." },
  { seriesId: "GFDEGDQ188S", group: "bonds", channel: "federal_debt_to_gdp" },
  { seriesId: "FYGFGDQ188S", group: "bonds", channel: "federal_debt_held_by_public_to_gdp" },
  { seriesId: "A091RC1Q027SBEA", group: "bonds", channel: "federal_interest_payments" },
  { seriesId: "FYOINT", group: "bonds", channel: "federal_outlays_interest_fiscal_year" },
];

/** The manifest a fetch writes: the sector and bond groups keep their own, so they never touch the macro health check. */
export function fredManifestName(selected: MacroSeriesDefinition[]): string {
  for (const group of ["sector", "bonds"] as const) {
    const count = selected.filter((series) => series.group === group).length;
    if (count && count !== selected.length) throw new Error(`Fetch the ${group} series apart from the other series (--group ${group})`);
    if (count) return `manifest-fred-${group}.json`;
  }
  return "manifest-fred.json";
}

export function realtimeResearchStart(firstVintage: string): string {
  return firstVintage > MACRO_RESEARCH_START ? firstVintage : MACRO_RESEARCH_START;
}

export function selectMacroSeries(group: string | null, seriesId: string | null): MacroSeriesDefinition[] {
  if (seriesId) {
    const normalized = seriesId.toUpperCase();
    const selected = [...MACRO_SERIES, ...SECTOR_SERIES, ...BOND_SERIES].filter((series) => series.seriesId === normalized);
    if (!selected.length) throw new Error(`Unknown FRED series ${normalized}; add it to macro-sources.ts deliberately.`);
    return selected;
  }
  if (group) {
    const normalized = group.toLowerCase();
    if (normalized === "all") return [...MACRO_SERIES];
    if (normalized === "sector") return [...SECTOR_SERIES];
    if (normalized === "bonds") return [...BOND_SERIES];
    const selected = MACRO_SERIES.filter((series) => series.group === normalized);
    if (!selected.length) throw new Error(`Unknown macro group ${group}; use ${MACRO_GROUP_ORDER.join(", ")}, all, sector or bonds.`);
    return selected;
  }
  return MACRO_SERIES.filter((series) => series.group === "rates");
}
