# Company Outlook v2 — the analyst's notebook (design record)

Version 1 of the outlook (`docs/desk/COMPANY_OUTLOOK.md`) and version 1.1 (`COMPANY_OUTLOOK_V1_1.md`) stay as they
are. Version 2 is a second voice beside them. **Status: design agreed point by point with the owner on 2026-12-03;
nothing is built. Section 12 lists what still waits for his word.**

## 1. What v2 is

**The owner, 2026-12-03:** "lets do v2 of the outlook page on one company only - your pick. idea is to do the
frontier model analysis based on the data we have with historical perspective (... maybe 8 or 12 recent quarters of
financials and last two quarter news and rumors ...) our job to create sush a skillfully prompt and the mechanism of
storage of available information and a storage for the output, so each quarter agent can build upon the previous
narative with posssibility to auto correct, self evaluate, reading with every new quarter only fresh data and use
previously digested information." And: "it is independent voice based on our data, a second opinion"; "his voice is
the alternative to bayes rules of thinking".

So: a frontier model keeps an analyst's notebook on one company. Code hands it dated evidence; it digests each
quarter once, keeps numbered theses, seals forecasts, is graded by code, and corrects itself in writing. Version 1
merges signals by the Bayes rule; version 2 merges the same evidence by judgement.

**Decided by the owner (2026-12-03):**

| Point | Decision |
|---|---|
| Company | Claude's pick: AMD |
| Who runs it | "this agent, not api": a Claude Code agent, no API spend. Hard-coded to AMD now; later on demand from a user, not the whole universe; "simple right now" |
| Signals | The analyst sees each signal as calculated before the probability engine. All of them: a curated subset "is even more biased" |
| Weights | "we can try different ways. we can give all with weights, and all no weights - the prompt needs to explain what e- and e+ mean" |
| A third variant with no signal list | "variant c yes" |
| Forecast claims | Revenue, EPS, gross margin, next-quarter guidance, and the price: "yes to all" |
| Horizon | "the horizon for the forecast is the next quarter"; the day after the report is not the horizon, and our reading that the price moves only then "can be wrong interpretation of the tests we ran"; "adjust (or add wider timeline)" |
| Price measure | Not the price of one day, "which can give false local min and max": "the slope of the trend line in the forecasted period or at least the weighted average on few neighbor sessions" (section 7 proposes how; waits for his word) |
| Call transcripts | Yes. "our own source of data, not depend on other people parcing it, we can collect historicals, because it is already there, but going forward it needs to be reliable source, gov or each company source" |

**Why AMD.** It is the only company with two quarters of news on disk (1,034 backfilled headlines, June to November
2026, `news/backfill/AMD`; the live archive starts 2026-11-25). Version 1 is most developed there (47 signals), so
the two voices can be compared. AMD publishes its own call transcripts (section 4). Its next report is expected
about 2027-02-02.

## 2. Two limits, stated before anything runs

**The model remembers the past.** The model's own knowledge runs to about June 2026. It may know how AMD's earlier
quarters and prices turned out, so a forecast "made" for those dates proves nothing. Rule: a forecast counts for the
record only if it is made as of 2026-07-01 or later; earlier ones are marked practice and never counted. For AMD the
record can hold the reports of 2026-08-04 and 2026-11-03 (replayed from what was known then) and the report of
February 2027 (live). The model id is stored with every run; a later model with later knowledge may not replay
dates it remembers.

**Three reports are an anecdote.** With three reports and about a dozen claims each, the scorecard shows what
happened; it cannot separate skill from luck. The pilot tests the mechanism and the quality of the reasoning. A
verdict on whether the voice is worth money needs many companies, and that is not this step.

## 3. Three analysts

Each variant is a separate analyst with its own notebook, so one cannot colour another. None sees another's work.

| What it is given | A | B | C |
|---|---|---|---|
| Twelve quarters of figures, guidance and where it landed, estimates, releases, call transcripts, news, prices, base rates | yes | yes | yes |
| The data tables behind our signals (customers' capital spending, sector series, insiders, holders, short interest, options, fund flows, the crowd) | yes | yes | yes |
| Our signals, all 47: what each measures, why it was thought to matter, its readings quarter by quarter | yes | yes | no |
| Each signal's record at this company: e+, e-, the quarters counted, its time-shift control | yes | no | no |
| How version 1 combines them (each signal's push), the merged probability, the price bell | no | no | no |

A answers "what does judgement add when it has everything the rule has". B answers "does knowing the records help or
only anchor". C answers the owner's worry about the list itself: an analyst who never saw which signals we chose.

The page (section 11) shows, signal by signal, version 1's weight next to how analysts A and B say they use it. That
table is assembled by code after the forecasts are sealed; the analysts never see version 1's side.

## 4. The evidence, and where it comes from

Everything an analyst reads is prepared by code as a **packet**: one folder per pass, cut at the pass's day. Nothing
dated after that day is in it. Every item carries an id and the day it became known. A view that cannot be cut by
date is left out of a replayed packet and listed as missing, never included as of today.

| Part of the packet | Source | Fresh or standing |
|---|---|---|
| Figures, twelve reported quarters as first reported (statements, segments, margins, share count) | standard fundamentals v3.3; the release reading | standing table |
| Guidance of each quarter and where the figure landed | guidance standard; version 1's report list | standing table |
| Estimates: EPS consensus and surprise per past report; the coming quarter's consensus as known that day | Yahoo nightly since 2026-12-02; Alpha Vantage history, under the consensus-pair rule | standing table |
| The release and the call transcript of a just-reported quarter, as text | SEC 8-K exhibit; the company's own transcript | fresh, read once |
| News since the previous pass: headline, outlet, time, the "unconfirmed" mark; article text where held | `news/backfill/AMD` to November 2026, the live archive after | fresh |
| Prices to the day; how often the stock rose over a month, a quarter, two quarters in the past | standard prices | standing |
| Data tables behind the signals | version 1's topic views and their series | fresh rows since the previous pass |
| Signals (A, B) and their records (A) | version 1's theses with dated readings; the counts in force that quarter (`forecast.counts`) | standing, cut at the day |
| The scorecard of earlier forecasts whose outcomes arrived | section 8 | fresh |
| Corrections: figures of earlier quarters that differ from the previous packet's | comparison with the previous packet | fresh |

**Only fresh data each quarter.** A pass reads the notebook, the quarter cards, the standing tables and what is new
since the previous pass. Raw releases, transcripts and headlines of earlier quarters are not read again: the card is
what remains of them. The reading stays about the same size however many years pass.

**Transcripts.** AMD's investor site (ir.amd.com) lists its own transcript PDF for every call from the first quarter
of 2021 and the audio of the last four. The third-quarter 2026 PDF was fetched on 2026-12-03: 15 pages, 8,367 words,
the text extracts with speaker labels and runs to the operator's close
(`D:/research/alpha-engine/transcripts/company/AMD/raw/`). That is the source, for the window and going forward. Third
parties (stockanalysis.com, whose transcripts are Quartr's; a Hugging Face set to May 2025; Alpha Vantage) are for
older history only and are not needed for AMD's window.

**What is thin.** News before June 2026 is not held, so the cards of older quarters carry no news. A backfilled
headline has the outlet's publication time, not our first-seen time; it counts as known from the next session. The
revenue consensus is held only since 2026-12-02 (section 7).

## 5. The cycle

Two kinds of agent run, each in a fresh agent that starts with no memory of this project.

**The reader** writes a **quarter card**: one page on one reported quarter (what was reported against what was
guided and expected, what management said and was asked, what changed in the business, the price reaction, the news
themes of the quarter). It states facts with ids and no opinion. A card is written once and shared by the three
analysts; a later correction is appended with its date, never written over.

**An analyst** (A, B or C) makes a **pass**:

| Pass | When | Reads fresh | Writes |
|---|---|---|---|
| Opening | once, after the cards exist | the cards, the standing tables | the first notebook |
| Eve | the last close before a report | news, prices, readings since the previous pass | amendments, the view, a sealed forecast |
| After | five sessions after the report | the release and transcript themselves, the reaction, its scorecard | the post-mortem, amendments, the view, a sealed forecast for the next quarter |
| Between | on demand | news, prices, readings | amendments, the view, a sealed forecast |

**The first build for AMD:**

| Step | As of | Runs |
|---|---|---|
| Cards for the eight quarters reported from mid-2024 to May 2026 | each quarter's own date | reader, 8 |
| Opening (its forecast is practice: before 2026-07-01) | 2026-05-12 | A, B, C |
| Eve of the 2026-08-04 report | 2026-08-04 | A, B, C |
| After it; card for the second quarter of 2026 | 2026-08-11 | reader; A, B, C |
| Eve of the 2026-11-03 report | 2026-11-03 | A, B, C |
| After it; card for the third quarter of 2026 | 2026-11-10 | reader; A, B, C |
| Today | the build day | A, B, C |

That is 10 reader runs and 18 analyst runs. Afterwards: the eve and the days after the February 2027 report, and
any pass a user asks for. Nothing is scheduled; a pass runs when the owner or a session starts it.

**Cost.** Not measured yet. A pass reads an estimated 60 to 80 thousand tokens and writes under 10 thousand. The
first reader run and the first analyst run are measured on the subscription's usage meter and shown to the owner
before the rest run.

## 6. What is stored

Lab code: `src/outlook/v2/` (packet builder, checker and applier, grader, prompts, schemas, tests). Data:

```
D:/research/alpha-engine/outlook/v2/AMD/
  evidence/<day>-<pass>/         the packet: its files and manifest.json (day, previous pass, every source's cut, sha256 of each file)
  cards/<quarter end>.md|.json   the shared record of a quarter; corrections appended with their date
  analysts/<A|B|C>/
    notebook.json                the notebook's state; only code writes it, by applying amendments
    notebook.md                  the same, rendered for the next pass and the page
    amendments.jsonl             every amendment ever made: pass, operation, reason (append-only)
    passes/<day>-<pass>/
      in/                        exactly what the agent was given: brief.md, the packet, notebook.md, the cards
      out/output.json            what it returned, as received
      checks.json                the code's verdict on it
      forecast.json              the sealed claims
      view.md                    the page text of that day
    seals.jsonl                  sha256 and time of every sealed forecast (append-only)
    scorecards/<forecast>.json   the code's grading, filled as outcomes arrive
  runs.jsonl                     one line per agent run: pass, analyst, model id, times, accepted or rejected, tokens if known
```

**The notebook** has six parts, each with a size limit so that it must be kept, not grown:

| Part | Holds | Limit |
|---|---|---|
| Business sheet | segments, what drives each, customers, competitors, what the stock answers to | 400 words; changed rarely, with a reason |
| Theses | numbered; the claim, the evidence, **what would refute it and where that would show**, confidence, status (open, strengthened, weakened, confirmed, refuted, dropped), every change dated | 12 open |
| Open questions | what to look for in the next report or news | 10 |
| Rumor list | each unconfirmed report: date, source, claim; later marked confirmed, denied or expired (after two reports) | 20 open |
| Signal use (A, B) | per signal: lean on, discount or ignore, with a one-line reason | all signals |
| Lessons | rules the analyst gave itself from graded forecasts, each with the forecasts behind it; retired when it fails | 12 |

The analyst never rewrites the notebook. It returns **amendments** (open a thesis, revise one, close one, add or
answer a question, add or resolve a rumor, set a signal's use, add or retire a lesson, change the business sheet),
each with its reason. Code applies them and keeps every one. Self-correction therefore leaves a trail: the page can
show what the analyst believed in August, what changed its mind and when.

## 7. The forecast

Every pass seals a forecast: a fixed list of claims, each with a probability, and for a figure a middle value and an
80% range. A sealed forecast is hashed and never edited. Each claim has a rule by which code alone decides it.

**The price, on one timeline.** The owner's point: one day's price can be a false local low or high. Proposal:

- **The end of each stretch is the average close of five sessions, not one close.** The start stays the close of the
  forecast's own day: averaging earlier sessions into the start would put the recent run, which the analyst already
  knows, into the claim.
- **The trend line's slope is recorded beside it, as a second measure, not instead.** Two reasons. Over a quarter of
  63 sessions the slope gives a move on the last day about 6% of the weight of a move in the middle, and the same at
  the start, so it cannot see a report-day jump at either edge: it measures the trend between. And its sign can differ
  from what a holder earned (a fall on the first day and a slow climb after is an upward slope and a loss). Read
  together, the two say where a call was right: in the trend between reports, or in the jump.
- Size of the matter, for honesty: by option prices AMD moves about 4% a day and about 31% over a quarter, so one
  day's noise is a small part of a quarter's outcome. The averaging is cheap insurance; it will rarely change a
  result.

| Claim | Decided by |
|---|---|
| One month ahead | average close of sessions 19 to 23 against the start |
| Before the next report | average close of the five sessions ending at the last close before it (only when 10 or more sessions away) |
| After the next report | average close of the five sessions from the first one after it |
| **One quarter ahead (the headline)** | average close of sessions 61 to 65 against the start |
| Two quarters ahead | average close of sessions 124 to 128 against the start |
| The trend to the next report | sign of the least-squares slope of the log closes from the next session to the last close before the report (20 or more sessions) |
| The trend over the quarter | the same over sessions 1 to 63 |

For each: the chance it is above the start (for a trend: that it is upward), and for the levels a middle value and
an 80% range of the change.

**The report** (in the eve forecast; an early view in the others, graded apart):

| Figure | Middle and range | Yes-or-no claim |
|---|---|---|
| Revenue | yes | above the midpoint of the company's own guidance; above the consensus where one is held |
| Adjusted EPS | yes | above the consensus (source by the consensus-pair rule) |
| Adjusted gross margin | yes | above the guided margin |
| The revenue guided for the quarter after | yes | above the consensus for that quarter where one is held; otherwise above this quarter's reported revenue |

The revenue consensus is kept only since 2026-12-02. For the two replayed reports the revenue claims are therefore
against the guided midpoint; from February 2027 also against the consensus.

## 8. Grading and self-evaluation

**Code grades; the analyst reflects.** The analyst never scores itself.

- A yes-or-no claim: the squared miss of its probability. Beside it, the same for a coin (0.25), for the base rate
  known that day, and for version 1 where version 1 speaks (the level after the report; version 1 is also graded by
  its own one-close definition).
- A middle value: its error beside the errors of the consensus, of the guided midpoint with the company's usual
  landing, and for prices of "no change".
- A range: inside or outside. Over time 8 in 10 should fall inside.

The after-pass gets its scorecard first. For every claim that missed, the analyst names the cause from four: data it
lacked; data it had and misread; a weight it set wrong; could not be known. Then what changes, if anything. One miss
is not a lesson: a lesson is added only for a reasoning error or for a second miss of the same kind, it names the
forecasts behind it, and it is retired when it later fails. This keeps the notebook from growing superstitions.

## 9. The prompts (drafts; the final texts live in the lab and are pinned by hash)

**The analyst's rules** (the same text in every pass; `{...}` filled by code):

> You keep an analyst's notebook on one company, {name} ({ticker}), for an investor who already has a statistical
> forecast of this stock and wants an independent second opinion. Your worth is the judgement a statistical rule
> cannot supply: seeing that several facts are really one fact, noticing that the situation has changed, weighing an
> event with no history, reading what management says and what it avoids. An opinion that repeats the consensus or
> hedges everything is worth nothing to him. Every forecast you seal is graded by code against what happened.
>
> Today is {day}. Your previous pass was on {previous day}. The folder `in/` holds everything you may use. Read all
> of it before you write.
> - `notebook.md`: your notebook as you left it. You wrote it and may now disagree with it; do so through an
>   amendment that gives the reason.
> - `cards/`: one page per past quarter. Treat them as the record.
> - `packet/`: the standing tables and what is new since your previous pass. Every item has an id.
> - `scorecard.md` (after a report): how your sealed forecasts came out. Read it first.
>
> Evidence.
> 1. Use only this folder. You may know other things about this company, including how later events turned out.
>    None of that may enter your reasoning: the investor must be able to trace every conclusion to stored evidence,
>    and a forecast helped by hindsight would deceive him. If you want a fact that is not here, put it on the wish
>    list.
> 2. Every statement of fact cites the id of the item it rests on, and a figure you quote must be in that item.
>    Code checks this and rejects the pass otherwise.
> 3. Keep three kinds of statement apart: a fact (cited), an inference (your reasoning from cited facts), a rumor
>    (an unconfirmed report: cite it, name its source, and put it on the rumor list so it can later be marked
>    confirmed, denied or expired).
> 4. Most headlines are repeats or noise. Record what changes a thesis, a question or a forecast, and pass over the
>    rest without comment.
>
> Thinking.
> - Begin from the base rates in the packet (how often this stock rose over such a stretch, how often the company
>   beat its guidance) and say why you move away from them.
> - A thesis says what would refute it and where that would show: a figure, a statement, a date. A claim nothing
>   could refute is commentary; leave it out.
> - Count one fact once. Several items often report the same thing.
> - Look for what contradicts your open theses before what supports them.
> - After a report, for each claim that missed, name the cause: data you lacked, data you had and misread, a weight
>   you set wrong, or something that could not be known. Then say what changes. One miss is not a lesson. Add a
>   lesson only for a reasoning error or for a second miss of the same kind, and retire a lesson that has failed.
> - A probability is meant literally: of the things you call 70%, seven in ten should happen. If you cannot tell,
>   give the base rate. An honest "cannot tell" costs nothing; false confidence is graded hard.
>
> Write `out/output.json` (schema in `in/schema.json`):
> 1. `amendments`: the changes to your notebook, each with its reason. Do not rewrite the notebook.
> 2. `view`: at most 300 words for the investor: where the company stands, what matters before the next report, what
>    would change your mind. Plain words, ids cited.
> 3. `forecast`: every claim in `in/claims.json`, with your probability, a middle value and 80% range where asked,
>    and one or two sentences of reasons with ids. It is sealed as written.
> 4. `wishList`: data you looked for and did not find, most useful first.
> 5. `postMortem` (after a report only).

**Added for analysts A and B:**

> `packet/signals.json` holds the {n} signals the statistical forecast is built from. For each: what it measures,
> why it was thought to matter, its readings quarter by quarter and its reading now. You are not shown how the
> statistical rule combines them, and you should not try to reproduce it: combine them by judgement. For every
> signal set how you use it now (lean on, discount, ignore) with a one-line reason; you may change this later.

**Added for analyst A only:**

> Each signal also carries its past record at this company. e+ is its false-up rate: of the past cases in which the
> price then fell, the share in which this signal had said "up". e- is its false-down rate: of the cases in which
> the price then rose, the share in which it had said "down". If e+ plus e- is well below 1, the signal has pointed
> the right way more often than not; near 1 it has been a coin; above 1 it has pointed the wrong way. The number of
> quarters behind each figure is given, and the share of time shifts of the signal that did as well: a record from
> few quarters, or one its own time shifts often match, is weak evidence. These are records, not instructions. You
> may weigh a signal against its record and must say why.

**The reader's rules** are shorter: write the card of one quarter from its release, transcript, figures, reaction
and headlines; facts with ids only; what was reported against what was guided and expected; what management
stressed, what analysts pressed on and how it was answered; what changed from the quarter before; no opinion and no
forecast.

## 10. Checks by code, and what code cannot fence

- **Checked on every output:** the schema; every cited id exists in the pass's folder; every quoted figure is in
  its cited item; every claim of the list is answered; probabilities and ranges are well formed; the notebook's
  limits hold after the amendments. A rejected output gets one more attempt with the checker's message, then the
  pass is recorded as failed.
- **The brief** an agent gets is the template with paths filled in by code. The session that starts the agents knows
  how AMD's quarters turned out; it may not write or edit a brief by hand, and it never edits an output.
- **The agent is always fresh**, never a copy of the session that starts it.
- **Not fenced:** the agent is told to read only `in/`; nothing technical stops it from opening another file on the
  machine. The figure check catches some of what that would bring in, not all. A real fence (a headless run limited
  to one folder) comes with the on-demand runner and needs the owner's approval then.

## 11. The page

A switch on the company's Outlook: "Version one | Second opinion". The second opinion uses the screen's width: the
three analysts side by side.

- Per analyst: the headline call (the quarter ahead: the chance of a rise and the range), the view, the open theses
  with their last change, what changed since the previous pass.
- Our signals, one row each: version 1's weight, and how A and B use it with their reasons.
- The forecasts and their scorecards: every claim, what happened, the miss beside the coin, the base rate and
  version 1. No word of verdict while the claims are few.
- The rumor list with outcomes, the lessons, the cards on a timeline, and the wish list (what the analysts wanted
  and we do not hold: a list of what to collect next).

## 12. Build order, and what waits for the owner

1. The packet builder, with a test that no item is dated after the pass's day.
2. The collector of AMD's own transcripts, checked against the site's own list.
3. The reader's prompt and two trial cards for the owner to read.
4. The analyst's prompt; analyst A's opening pass, measured on the usage meter, for the owner to read; then the rest.
5. The grader, then the page.

**Waiting for the owner's word:**
- The price measure of section 7 (five-session averages for the levels, the slope beside them).
- The go to build.
