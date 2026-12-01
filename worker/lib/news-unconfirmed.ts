/**
 * Rumor flag for news items (owner, 2026-12-01: rumors are one of the factor families of the company outlook).
 * A rule on the item's own wording, not a model reading: the reader's prompt is fixed by its bake-off
 * (news-extract.ts), and a rule also covers every item already stored.
 *
 * An item is "unconfirmed" when the outlet itself marks the news as not announced or confirmed by the company or an
 * official source: unnamed sources, another outlet's report, "reportedly", "said to", talks or a deal being weighed.
 * Opinion, forecasts and analysts' views are not rumors; they are commentary.
 *
 * First reading of 126 flagged headlines (2026-12-01) set the limits below: the strong hedges ("reportedly", unnamed
 * sources, "said to") are right in the title and in the text; the other kinds are right in the title only (in the
 * text they are mostly background of a commentary piece); "leak" was mostly data breaches and is kept for leaked
 * documents only; "consider buying" was stock advice. The counts of both readings are in handoff section 346.
 *
 * What the rule cannot see: a report whose headline states the news as fact and names no source. A reading of 120
 * unflagged deal and business headlines found two to six of those, so the rule catches roughly half of all
 * unconfirmed reports. Catching the rest needs the article or a model reading.
 */

interface Rule { kind: string; pattern: RegExp; titleOnly: boolean }

const OUTLETS = "Bloomberg(?: News)?|Reuters|WSJ|(?:the )?Wall Street Journal|FT|(?:the )?Financial Times|The Information|CNBC|Nikkei(?: Asia)?|DigiTimes|Axios|Semafor|(?:the )?New York Times|NYT|Barron's|Politico|TechCrunch|The Verge|Business Insider|Handelsblatt|Yonhap|Caixin|(?:the )?South China Morning Post|SCMP|Dealreporter|Betaville|Mergermarket|StreetInsider";
const DEAL = "sale|sales process|bid|offer|deal|takeover|merger|acquisition|ipo|listing|spin-?off|buyout|stake sale|divestiture|breakup|break-up|tie-?up|combination";
const LEAKED = "memo|document|documents|roadmap|specs?|benchmarks?|images?|photos?|slides?|email|emails|results";

const RULES: Rule[] = [
  { kind: "reportedly", titleOnly: false, pattern: /\breportedly\b/i },
  { kind: "unnamed sources", titleOnly: false, pattern: /\b(?:sources?|people|persons?|officials?|executives?|insiders?) (?:familiar with|close to|with (?:direct )?knowledge of|briefed on)\b/i },
  { kind: "unnamed sources", titleOnly: false, pattern: /\b(?:sources?|people|insiders) (?:say|says|said|tell|tells|told|claim|claims)\b/i },
  { kind: "unnamed sources", titleOnly: false, pattern: /\b(?:according to|citing|cited) (?:(?:unnamed|anonymous|unidentified|multiple|two|three|several|industry|supply[- ]chain|market) )?(?:sources|people)\b/i },
  { kind: "said to", titleOnly: false, pattern: /\b(?:(?:is|are|was|were) (?:also )?said to|said to (?:be|become|have|near|weigh|consider|seek|plan|explore|mull|hold|offer|cut|engage|receive|reject|eye|prepare|pick|name|tap))\b/i },
  { kind: "rumor", titleOnly: true, pattern: /\brumou?r(?:s|ed)?\b/i },
  { kind: "another outlet's report", titleOnly: true, pattern: new RegExp(`\\b(?:${OUTLETS}) (?:reports?|reported|says|said)\\b`) },
  { kind: "another outlet's report", titleOnly: true, pattern: new RegExp(`\\b(?:according to|citing|per) (?:an? |the )?(?:${OUTLETS})\\b`) },
  { kind: "another outlet's report", titleOnly: true, pattern: /[:–—-]\s*reports?$|^reports?:|^market chatter:|\bon report\b|\bon reports? (?:that|of|it)\b|\b(?:media|press|news) reports? (?:say|says|said|claim|claims)\b/i },
  { kind: "talks", titleOnly: true, pattern: /\b(?:in|holding|held|holds|early|early-stage|advanced|exploratory|preliminary|reported) (?:\w+ )?talks\b/i },
  { kind: "weighing a deal", titleOnly: true, pattern: new RegExp(`(?<!\\b(?:investors|analysts|traders|shareholders|markets) )\\b(?:weighs|weighing|mulls|mulling|considers|considering|explores|exploring|eyes|eyeing) (?:an? |the |its |possible |potential )*(?:\\w+ )?(?:${DEAL})\\b`, "i") },
  { kind: "weighing a deal", titleOnly: true, pattern: /\b(?:weighs|weighing|mulls|mulling|considers|considering) (?:selling|buying|acquiring) (?!(?:the )?(?:stock|shares|puts|calls)\b)/i },
  { kind: "speculation", titleOnly: true, pattern: /\b(?:takeover|buyout|deal|merger|bid|m&a) (?:speculation|chatter|buzz)\b|\bunconfirmed\b/i },
  { kind: "leak", titleOnly: true, pattern: new RegExp(`\\bleaked (?:${LEAKED})\\b|\\b(?:${LEAKED}) leak(?:s|ed)?\\b`, "i") },
];

/** Words in the title that mean the item itself carries the confirmation, the denial or the end of the rumor. */
const SETTLED = /\b(?:confirms?|confirmed|den(?:y|ies|ied)|officially announces?|ends? (?:years|months) of)\b/i;

/** A wire's title as its outlet wrote it: aggregator titles end with " - Publisher", which is not part of the news. */
export const withoutPublisher = (title: string) => title.replace(/\s[-–—]\s[^-–—]{2,60}$/, (tail) => (/[-–—]\s*report$/i.test(tail) ? tail : ""));

export interface UnconfirmedMark { kind: string; phrase: string; where: "title" | "text" }

/** The first mark of an unconfirmed report in the item's title (and, for the strong hedges, its text), or null. */
export function unconfirmedMark(title: string, text = ""): UnconfirmedMark | null {
  const head = withoutPublisher(title);
  if (SETTLED.test(head)) return null;
  for (const rule of RULES) {
    const inTitle = rule.pattern.exec(head);
    if (inTitle) return { kind: rule.kind, phrase: inTitle[0].trim().toLowerCase(), where: "title" };
  }
  for (const rule of RULES) {
    if (rule.titleOnly) continue;
    const inText = rule.pattern.exec(text);
    if (inText) return { kind: rule.kind, phrase: inText[0].trim().toLowerCase(), where: "text" };
  }
  return null;
}
