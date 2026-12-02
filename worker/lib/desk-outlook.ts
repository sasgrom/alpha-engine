/**
 * Checks of a company outlook file before the desk serves it (scripts/build-desk-outlook.mts). Pure.
 */
import { COMPANY_OUTLOOK_SCHEMA_VERSION, OUTLOOK_STAGES, type CompanyOutlook, type OutlookForecastRecord, type OutlookForecastScore, type OutlookTopicView } from "../../contracts/company-outlook";

const share = (value: number | null | undefined) => value === null || value === undefined || (Number.isFinite(value) && value >= 0 && value <= 1);
/** A probability the engine can give: never 0 or 1 (every count is smoothed). */
const chance = (value: number | null | undefined) => value === null || value === undefined || (Number.isFinite(value) && value > 0 && value < 1);

function scoreDefects(name: string, score: OutlookForecastScore): string[] {
  const out: string[] = [];
  if ((score.pointed ?? 0) > score.n || (score.right ?? 0) > (score.pointed ?? 0)) out.push(`${name}: more right forecasts than forecasts`);
  if (score.lean && (score.lean.right > score.lean.n || score.lean.n > score.n)) out.push(`${name}: more right leans than leans`);
  if (score.miss !== undefined && !(score.miss >= 0 && score.miss <= 1)) out.push(`${name}: a miss outside 0 to 1`);
  return out;
}

function recordDefects(name: string, record: OutlookForecastRecord): string[] {
  return [...scoreDefects(`${name}, opening`, record.opening), ...scoreDefects(`${name}, weekly`, record.weekly), ...(share(record.control.asGood) ? [] : [`${name}: a control share outside 0 to 1`])];
}

/** The reasons a file is not fit to serve; empty when it is. */
export function outlookDefects(file: CompanyOutlook): string[] {
  const defects: string[] = [];
  if (file.schemaVersion !== COMPANY_OUTLOOK_SCHEMA_VERSION) defects.push(`schema ${String(file.schemaVersion)}`);
  if (!Number.isInteger(file.cik) || file.cik <= 0 || !file.ticker) defects.push("no company identity");
  if (!file.reports?.length) defects.push("no reports");
  if (!file.theses?.length) defects.push("no theses");
  const ids = new Set<string>();
  for (const thesis of file.theses ?? []) {
    if (ids.has(thesis.id)) defects.push(`thesis ${thesis.id} twice`);
    ids.add(thesis.id);
    if (!(OUTLOOK_STAGES as readonly string[]).includes(thesis.stage)) defects.push(`thesis ${thesis.id}: stage ${thesis.stage}`);
    if (thesis.status === "todo" && !thesis.todo) defects.push(`thesis ${thesis.id}: to do without saying what`);
    // point in time: nothing in a quarter's history may be dated after that quarter's report
    for (const entry of thesis.history) {
      const report = file.reports.find((row) => row.end === entry.end);
      if (report && entry.at > report.pub.slice(0, 10)) defects.push(`thesis ${thesis.id}: an observation of ${entry.at} for the quarter reported ${report.pub.slice(0, 10)}`);
    }
  }
  // the forecast: probabilities are probabilities, the columns are one length and in time order, a voter is a thesis
  // of the file, and no forecast is dated inside the training stretch
  const forecast = file.forecast;
  if (forecast) {
    const series = forecast.series;
    const length = series.dates.length;
    const columns: unknown[][] = [series.quarter, series.p, series.p2, series.iv, series.scale, series.close, ...(series.bands ? [series.bands] : []), ...Object.values(series.push), ...Object.values(series.voting)];
    if (columns.some((column) => column.length !== length)) defects.push("forecast: a column of the series is not as long as its dates");
    if (series.dates.some((date, index) => index > 0 && date <= series.dates[index - 1])) defects.push("forecast: the series is not in time order");
    if (series.p.some((value) => !chance(value)) || series.p2.some((value) => !chance(value))) defects.push("forecast: a probability outside 0 to 1 in the series");
    if (length && series.dates[0] < forecast.split.testFrom) defects.push("forecast: a forecast dated inside the training stretch");
    if (forecast.split.train + forecast.split.test !== forecast.split.quarters) defects.push("forecast: training and test quarters do not add up");
    // a bell's five levels run from its lowest to its highest
    const ordered = (levels: number[] | null | undefined) => !levels || (levels.length === 5 && levels.every((level, index) => Number.isFinite(level) && (index === 0 || level >= levels[index - 1])));
    if (series.bands?.some((levels) => !ordered(levels)) || !ordered(forecast.now?.bands) || forecast.quarters.some((quarter) => !ordered(quarter.opening?.bands))) defects.push("forecast: a bell's levels are not five in rising order");
    // the bell drawn is one of the bells tried, and the only one marked so; a two-sided bell comes with its levels
    const drawn = forecast.record.bells.filter((row) => row.chosen);
    if (drawn.length !== 1 || drawn[0].bell !== forecast.bell.kind) defects.push("forecast: the bell drawn is not the one bell marked as chosen");
    if ((forecast.bell.kind !== "options") !== (series.bands !== null)) defects.push("forecast: the bell drawn and the series' levels do not agree");
    if (forecast.record.bells.some((row) => ![row.inner, row.outer, row.plainInner, row.plainOuter].every(share))) defects.push("forecast: a bell's share outside 0 to 1");
    for (const voter of forecast.voters) {
      if (!ids.has(voter.id)) defects.push(`forecast: voter ${voter.id} is not a thesis of the file`);
      if (!chance(voter.ePlus) || !chance(voter.eMinus)) defects.push(`forecast: voter ${voter.id} has an error rate outside 0 to 1`);
      if (voter.k < 1) defects.push(`forecast: voter ${voter.id} has a k below one`);
      if (voter.vote === 0 && voter.push !== 0) defects.push(`forecast: voter ${voter.id} pushes without a vote`);
      // a candidate does not vote in the number yet, and neither does a voter under the bar
      if (voter.candidate && voter.push !== 0) defects.push(`forecast: candidate ${voter.id} pushes the number before its quarter`);
      if (forecast.settings.gate && voter.passes === false && voter.push !== 0) defects.push(`forecast: voter ${voter.id} pushes the number from under the bar`);
      if (!share(voter.asStrong)) defects.push(`forecast: voter ${voter.id} has a share of time shifts outside 0 to 1`);
      if (voter.tested.right > voter.tested.votes) defects.push(`forecast: voter ${voter.id} was right more often than it voted`);
    }
    for (const quarter of forecast.quarters) {
      if (!(quarter.open <= quarter.last && quarter.last < quarter.target)) defects.push(`forecast: the quarter to ${quarter.end} does not run from its opening to its target`);
      if (quarter.opening && !chance(quarter.opening.p)) defects.push(`forecast: the opening forecast of the quarter to ${quarter.end} is outside 0 to 1`);
      // point in time: a quarter that has closed carries its outcome; the open one carries none
      if (quarter.test !== (quarter.rose !== null)) defects.push(`forecast: the quarter to ${quarter.end} is ${quarter.test ? "a test quarter without an outcome" : "open and has an outcome"}`);
    }
    const now = forecast.now;
    if (now) {
      if (!chance(now.p) || !chance(now.p2) || !chance(now.pWithBar)) defects.push("forecast: today's probability is outside 0 to 1");
      if (now.readings !== undefined && now.voters > now.readings) defects.push("forecast: more signals vote today than have a reading");
      if (now.target <= now.priceDay) defects.push("forecast: today's target is not ahead of the last close");
      if (now.inner && now.outer && now.middle !== null && !(now.outer[0] < now.inner[0] && now.inner[0] < now.middle && now.middle < now.inner[1] && now.inner[1] < now.outer[1])) defects.push("forecast: today's bands are out of order");
    }
    defects.push(...recordDefects("forecast", forecast.record), ...recordDefects("forecast, second reach", forecast.record.reach2));
    if (forecast.record.withoutFundamentals) defects.push(...recordDefects("forecast without the fundamentals engine", forecast.record.withoutFundamentals));
    const bands = forecast.record.bands;
    if (![bands.inner, bands.outer, bands.plainInner, bands.plainOuter].every(share)) defects.push("forecast: a band's share outside 0 to 1");
    for (const row of forecast.counts) for (const id of Object.keys(row.voters)) if (!ids.has(id)) defects.push(`forecast: counts for ${id}, which is not a thesis of the file`);
    if (forecast.record.withCandidates) defects.push(...recordDefects("forecast with the candidates", forecast.record.withCandidates));
    if (forecast.record.withBar) defects.push(...recordDefects("forecast with the bar as a gate", forecast.record.withBar));
    for (const row of forecast.counts) for (const id of row.overBar ?? []) if (!forecast.voters.some((voter) => voter.id === id)) defects.push(`forecast: ${id} is over the bar in the quarter to ${row.end} and is not a voter`);
    for (const row of forecast.record.candidates ?? []) {
      if (!forecast.voters.some((voter) => voter.id === row.id)) defects.push(`forecast: candidate ${row.id} is not a voter`);
      defects.push(...scoreDefects(`forecast, candidate ${row.id}`, row.weekly));
    }
  }
  // the report forecast: shares are shares, the bell's levels rise and its bands lie inside one another, the bands
  // held no more reports than had a bell, a vote carries its record, and a bell leans only by a vote that was made
  for (const figure of file.reportForecast?.figures ?? []) {
    const name = `report forecast, ${figure.key}`;
    const now = figure.now;
    if (figure.key !== "revenue" && figure.key !== "eps") defects.push(`${name}: not a figure of the report`);
    if (!share(now.p) || !share(now.share)) defects.push(`${name}: a share outside 0 to 1`);
    if (now.levels && (now.levels.length !== 5 || now.levels.some((level, index) => index > 0 && level < now.levels![index - 1]))) defects.push(`${name}: the bell's levels do not rise`);
    if (now.inner && now.outer && now.middle !== null && !(now.outer[0] <= now.inner[0] && now.inner[0] <= now.middle && now.middle <= now.inner[1] && now.inner[1] <= now.outer[1])) defects.push(`${name}: the bell's bands are out of order`);
    if (figure.bands.inner > figure.bands.outer || figure.bands.outer > figure.bands.reports) defects.push(`${name}: the bands held more reports than had a bell`);
    if (figure.vote) defects.push(...recordDefects(name, figure.vote.record));
    else if (!figure.noVote) defects.push(`${name}: no vote, and no reason given`);
    if (now.leans && !figure.vote) defects.push(`${name}: the bell leans by a vote that was not made`);
    if (figure.past.some((row, index) => index > 0 && row.end <= figure.past[index - 1].end)) defects.push(`${name}: the past reports are out of order`);
  }
  // the topics' views: a view belongs to a family of the file, its dates run forward, its odds are odds, and a heat
  // table has a cell for every column and colour scales above zero
  const families = new Set((file.families ?? []).map((row) => row.family));
  const forward = (points: [string, number][]) => points.every(([date, value], index) => /^\d{4}-\d{2}-\d{2}/.test(date) && Number.isFinite(value) && (index === 0 || date > points[index - 1][0]));
  const viewDefects = (name: string, view: OutlookTopicView): string[] => {
    const found: string[] = [];
    if (view.kind === "line" && view.series.some((row) => !forward(row.points))) found.push(`${name}: a line's dates do not run forward`);
    if (view.kind === "bars" && !forward(view.points)) found.push(`${name}: the bars' dates do not run forward`);
    if (view.kind === "odds" && view.rows.some((row) => !share(row.p))) found.push(`${name}: odds outside 0 to 1`);
    if ((view.kind === "heat" || view.kind === "table") && view.rows.some((row) => row.cells.length !== view.columns.length)) found.push(`${name}: a row is not as long as the columns`);
    if (view.kind === "heat" && [view.limit, ...view.rows.map((row) => row.limit ?? view.limit)].some((limit) => !(Number.isFinite(limit) && limit > 0))) found.push(`${name}: a colour scale is not above zero`);
    if (view.kind === "list" && view.items.some((item) => !item.at || !item.text)) found.push(`${name}: an item without its day or its text`);
    return found;
  };
  for (const [family, topic] of Object.entries(file.topics ?? {})) {
    if (!families.has(family)) defects.push(`topic ${family}: not a family of the file`);
    for (const view of topic.views) defects.push(...viewDefects(`topic ${family}, ${view.title}`, view));
  }
  // the expected fundamentals: every run carries its record, today's number is a share, the views are sound
  const expected = file.expected;
  if (expected) {
    for (const run of expected.runs ?? []) defects.push(...recordDefects(`expected fundamentals, run ${run.key}`, run));
    if (expected.now && !share(expected.now.p)) defects.push("expected fundamentals: today's number is outside 0 to 1");
    if ((expected.runs?.length ?? 0) > 0 && !expected.rule) defects.push("expected fundamentals: runs without their rule");
    for (const view of expected.views ?? []) defects.push(...viewDefects(`expected fundamentals, ${view.title}`, view));
  }
  return defects;
}
