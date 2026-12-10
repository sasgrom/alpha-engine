/**
 * The company page's red flags and quality profile (desk.companyProfile; owner, 2026-12-08: the published strategies
 * beside Buffett's rules). Two cards from one file: the warning signs the research found still standing in large
 * companies, and the five readings of the combined quality score, each beside what the lab's own test of it found.
 * A description of the company; the readings and the tests are the lab's (rule qf1, set-ups a1 and q1).
 */
import { AlertTriangle } from "lucide-react";
import { DESK_MSCORE_PARTS, DESK_PROFILE_FLAGS, DESK_QUALITY_PARTS, type DeskCompanyProfile } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { Sparkline } from "../../charts/Sparkline";
import { Card, Shimmer } from "../../components";
import {
  FLAG_ABOUT, FLAG_LABEL, MSCORE_PART_LABEL, QUALITY_ABOUT, QUALITY_LABEL, flagMissingText, flagRuleText, flagState, flagTestDetail, flagTestText,
  flagTestVerdict, flagValueText, flagsTestNote, historyTitle, inSentence, ordinal, qualityValueText, raisedCount, rankText, tiltTestNote, type FlagState,
} from "../../company-profile";
import { fmtDate, fmtNum, fmtPct } from "../../format";

const STATE_WORD: Record<FlagState, string> = { raised: "raised", clear: "clear", none: "not read" };

function RedFlags({ profile }: { profile: DeskCompanyProfile }) {
  const row = profile.row;
  const count = raisedCount(row, DESK_PROFILE_FLAGS);
  const tests = profile.tests;
  const history = row.history.length > 1 ? row.history : [];
  const since = history.length ? new Date(`${history[0].day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : "";
  return (
    <Card
      className="desk-span-6 desk-profile"
      title="Red flags"
      subtitle={`Published warning signs, read from the statements to ${fmtDate(row.quarterEnd, "medium")} and the prices to ${fmtDate(profile.asOf, "medium")}`}
      action={<span className="desk-quality-score" data-profile-count><strong>{count.raised} of {count.read}</strong> raised</span>}
    >
      <div className="desk-table-wrap">
        <table className="desk-table desk-profile-table">
          <thead>
            <tr>
              <th>Sign, and when it is raised</th>
              <th className="num">Reading</th>
              <th>State</th>
              {history.length > 0 && <th title="One mark a quarterly test day: red where the sign was raised, grey where clear, a dot where it could not be read">Since {since}</th>}
              <th title="The index account without the members the sign flags, against the index: our data, the owner's $10M portfolio rule. Hover a verdict for its figures">Tested</th>
            </tr>
          </thead>
          <tbody>
            {DESK_PROFILE_FLAGS.map((flag) => {
              const reading = row.flags[flag];
              const state = flagState(row, flag);
              return (
                <tr key={flag} data-flag={flag}>
                  <th scope="row" title={FLAG_ABOUT[flag]}>
                    {FLAG_LABEL[flag]}
                    <span className="desk-profile-under" data-rule>{flagRuleText(flag, profile)}</span>
                  </th>
                  <td className="num">
                    {flagValueText(flag, reading.value)}
                    {reading.place !== null && <span className="desk-profile-under desk-profile-place" title="The share of the companies read with a lower value">above {fmtPct(reading.place, 0, false)} of companies</span>}
                  </td>
                  <td className={`pf-${state}`} title={state === "none" ? flagMissingText(row, flag) : undefined}>
                    {state === "raised" && <AlertTriangle size={13} aria-hidden="true" />}{STATE_WORD[state]}
                  </td>
                  {history.length > 0 && (
                    <td className="desk-profile-history-cell">
                      <span className="desk-profile-marks" data-profile-history>
                        {history.map((item) => {
                          const mark: FlagState = !item.read.includes(flag) ? "none" : item.flags.includes(flag) ? "raised" : "clear";
                          return <i key={item.day} className={`h-${mark}`} title={historyTitle(item.day, mark)} />;
                        })}
                      </span>
                    </td>
                  )}
                  <td className="desk-profile-test" title={`Left out of an index, points a year: ${flagTestText(tests.flags[flag], false)}. ${tests.flags[flag].map(flagTestDetail).join(" ")}`}>
                    <span data-verdict>{flagTestVerdict(tests.flags[flag])}</span>
                    <span className="desk-profile-under" data-test-figures>{flagTestText(tests.flags[flag], false)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {row.mParts && (
        <p className="desk-profile-parts" data-mscore-parts>
          <span className="desk-muted">The score's indices (1 = unchanged from a year before): </span>
          {DESK_MSCORE_PARTS.map((part, index) => {
            const value = row.mParts?.[part];
            return (
              <span key={part}>
                {index > 0 && " · "}{MSCORE_PART_LABEL[part]} <strong>{value === null || value === undefined ? "—" : part === "tata" ? fmtPct(value, 1) : fmtNum(value, 2)}</strong>
              </span>
            );
          })}
        </p>
      )}
      <p className="desk-muted desk-quality-note" data-profile-note>
        These are the signs the published studies still find in large companies, where the worst tenth does the damage.
        {history.length > 0 && ` Each mark is one of the tests' quarterly days, ${fmtDate(history[0].day, "medium")} to ${fmtDate(history.at(-1)!.day, "medium")}: red where the sign was raised, grey where clear, a dot where it could not be read.`}
        {" "}{flagsTestNote(profile)} Hover a verdict for the full result. A description of the company, not a forecast.
      </p>
    </Card>
  );
}

function QualityProfile({ profile }: { profile: DeskCompanyProfile }) {
  const row = profile.row;
  const quality = row.quality;
  const scores = row.history.filter((item) => item.score !== null);
  const note = (
    <p className="desk-muted desk-quality-note" data-profile-note>
      The score is the mean of the five ranks, set before any test. {tiltTestNote(profile)} The profile describes the business against its sector; it has
      not been a reason to buy.
    </p>
  );
  if (!quality) {
    return (
      <Card className="desk-span-6 desk-profile" title="Quality profile" subtitle="Five published readings of the business, each ranked inside its sector">
        <p className="desk-quality-caveat" data-profile-unscored>
          {row.financial
            ? "Not formed for companies of the Financials and Real Estate sectors: the studies these readings come from leave financial companies out."
            : row.qualityMissing.length
              ? `No score: ${row.qualityMissing.map((part) => inSentence(QUALITY_LABEL[part])).join(" and ")} cannot be read from the filed lines or the prices.`
              : "No score: the sector has fewer than five companies with all five readings."}
        </p>
        {note}
      </Card>
    );
  }
  return (
    <Card
      className="desk-span-6 desk-profile"
      title="Quality profile"
      subtitle={`Five published readings, each ranked among the ${quality.of} companies of ${row.sector ?? "the sector"} with all five (100 = best)`}
      action={<span className="desk-quality-score" data-profile-score>Score <strong>{rankText(quality.score)}</strong> · {ordinal(quality.place)} of {quality.of}</span>}
    >
      <div className="desk-table-wrap">
        <table className="desk-table desk-profile-table">
          <thead>
            <tr>
              <th>Reading</th>
              <th className="num">Value</th>
              <th>Rank in the sector</th>
            </tr>
          </thead>
          <tbody>
            {DESK_QUALITY_PARTS.map((part) => {
              const found = quality.parts[part];
              return (
                <tr key={part} data-part={part}>
                  <th scope="row" title={QUALITY_ABOUT[part]}>{QUALITY_LABEL[part]}</th>
                  <td className="num">{qualityValueText(part, found.value)}</td>
                  <td>
                    <span className="desk-profile-rank" title={`Better than or level with ${fmtPct(found.rank, 0, false)} of the sector's scored companies`}>
                      <span className="desk-profile-bar"><i style={{ width: `${Math.round(found.rank * 100)}%` }} /></span>
                      <span className="desk-num">{rankText(found.rank)}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {scores.length > 1 && (
        <div className="desk-profile-trend" data-profile-trend>
          <Sparkline values={scores.map((item) => item.score!)} width={220} height={36} label={`Quality score on the tests' quarterly days, ${fmtDate(scores[0].day, "medium")} to ${fmtDate(scores.at(-1)!.day, "medium")}`} />
          <span className="desk-muted">
            Score {rankText(scores[0].score!)} on {fmtDate(scores[0].day, "medium")}, {rankText(scores.at(-1)!.score!)} now · lowest {rankText(Math.min(...scores.map((item) => item.score!)))},
            highest {rankText(Math.max(...scores.map((item) => item.score!)))}
          </span>
        </div>
      )}
      {note}
    </Card>
  );
}

export function CompanyProfileCards({ cik }: { cik: number }) {
  const query = trpc.desk.companyProfile.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  if (query.isLoading) return <Card className="desk-span-12" title="Red flags and quality profile"><Shimmer height={180} /></Card>;
  const profile = query.data;
  if (!profile) return null;
  return (
    <>
      <RedFlags profile={profile} />
      <QualityProfile profile={profile} />
    </>
  );
}
