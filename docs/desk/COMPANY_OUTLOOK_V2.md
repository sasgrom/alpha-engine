# Company Outlook v2 — the analyst's notebook (design record)

Version 1 of the outlook (`docs/desk/COMPANY_OUTLOOK.md`) and version 1.1 (`COMPANY_OUTLOOK_V1_1.md`) stay as they
are. Version 2 is a second voice beside them. **Status (2026-12-03): the design is agreed, the owner gave the go, and
the mechanism is built and tested in the lab (`src/outlook/v2/`, lab 30c1aa6). The eight quarter cards of the
bootstrap are filed and analyst A's opening pass is accepted. Section 12 says what is built and what waits for the
owner.**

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
| Price measure | Not the price of one day, "which can give false local min and max": "the slope of the trend line in the forecasted period or at least the weighted average on few neighbor sessions". Agreed as section 7 has it ("yes to both"): levels as five-session averages, the slope beside them |
| The go to build | "yes to both" (the price measure and the build) |
| How an agent is run | "Headless run": a separate headless Claude Code process per run, in the run's own folder, with the Read and Write tools only, on the same subscription (section 10) |
| The model | After reading the two trial cards: "go, however use opus5.5 high effort". The reader and the analysts run on Claude Opus 5.5 at high effort. The two trial cards are Fable 5.2's and stay as filed; every card and forecast names its model |
| Call transcripts | Yes. "our own source of data, not depend on other people parcing it, we can collect historicals, because it is already there, but going forward it needs to be reliable source, gov or each company source" |

**Why AMD.** It is the only company with two quarters of news on disk (1,034 backfilled headlines, June to November
2026, `news/backfill/AMD`; the live archive starts 2026-11-25). Version 1 is most developed there (47 signals), so
the two voices can be compared. AMD publishes its own call transcripts (section 4). Its next report is expected
about 2027-02-02.

## 2. Two limits, stated before anything runs

**The model remembers the past.** The model's own knowledge runs to about June 2026 (Anthropic's model table gives
June 2026 for both Claude Opus 5.5 and Claude Fable 5.2; read 2026-12-03). It may know how AMD's earlier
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

**As built** (lab `packet.py`):

- A and B get every signal that has a dated reading by the pass's day (37 of the 47 in the replays; the other ten have
  no dated history): its title, what it measures, its reading now, its reading before each of the last eight reports,
  and what it said each time (up, down, nothing). A also gets each signal's record as version 1 held it in that
  quarter (`forecast.counts`: e+, e-, the quarters of falls and rises behind them, and whether it stood over its
  time-shift bar), never today's record.
- C gets the same dated readings as plain series: no title, no claim, no direction, no say. Left out for C: the
  fundamentals engine's own probability (an output of version 1) and the four signals written as corrections on
  2026-12-02, which restate figures C already has.
- Version 1's note on why a signal matters is withheld from every replayed pass: the notes were written in December
  2026 and several quote facts of late 2026.

**A limit on A and B in the replays.** All 47 signals were chosen and written on 2026-12-01 and 2026-12-02, by
someone who knew AMD's reports of August and November 2026. Their records are cut at each day; the choice of the list
is not. So in the two replayed reports A and B read a list shaped by hindsight, and only C's replay is free of it.
From the February 2027 report on, all three are clean.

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

**The cut at a day, as built.** A pass is as of the close of its day:

- a report counts once the first session to trade on it has closed;
- a guidance statement counts when it was accepted before that close;
- a headline and a signal's reading carry a date and no time (937 of AMD's 1,034 backfilled headlines are stamped
  midnight Pacific), so each counts from the day after its date;
- a base rate uses only stretches whose last session is on or before the day;
- the analysts' consensus for the coming quarter is given on the eve of a replayed report as the report's own record
  holds it, and otherwise only where a dated look-up exists (from 2026-12-02); elsewhere it is named as missing.

Before a packet is handed over, every file is scanned for a date after the day; one such date stops the build. The
first run of the scan caught one (a remark on how a series is collected now) and it was cut.

**The files of a packet:** `figures.md` (twelve quarters), `prices.md` (the stock, the base rates of the stretches
the claims use, how the reports landed), `coming.md` (the guidance for the quarter ahead, the consensus where held),
`news.md` (headlines since the previous pass), after a report `release.md` and `call.md`, and the variant's own file
(`signals.A.md`, `signals.B.md` or `measurements.md`). With them go `cards.md`, `notebook.md`, `claims.json`,
`schema.json`, after graded claims `scorecard.md`, and the brief.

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

**Cost.** Measured on the first reader runs (2026-12-03, Fable 5.2, headless): a card takes one run of about 100
thousand tokens in (half of them read again from the cache) and 9 to 11 thousand out, in 80 to 105 seconds; priced as
the API would price it, about $1.10 to $1.30 (not charged: the subscription pays). One card was returned once for
length (609 words against 600) and its second run took 33 thousand tokens; the brief now says to aim for 550. An
analyst's opening folder is about 150 thousand bytes (38 thousand tokens to read).

On Claude Opus 5.5 at high effort (the owner's choice, same day):

| Runs | Tokens in | Tokens out | Time | At API prices |
|---|---|---|---|---|
| Six cards, nine runs (three cards returned once: two for length, one for a figure not in its cited item) | 1,023 thousand | 91 thousand | 94 to 117 seconds a first run | $4.80 |
| Analyst A's opening pass, two runs (the first returned for two figures in facts that their cited items did not carry) | 269 thousand | 36 thousand | 202 and 89 seconds | $1.83 |

Later cards cost more tokens than earlier ones (up to 274 thousand in): the reader takes more steps, and each step
reads the folder again from the cache. The seventeen analyst runs and two reader runs still to come are estimated at
about five million tokens in, $30 to $35 at API prices; the subscription pays.

## 6. What is stored

Lab code: `src/outlook/v2/`: `transcripts.py` (the company's own call transcripts), `cards.py` (the reader's folder
and the card check), `packet.py` (the evidence of a pass), `notebook.py` (amendments applied by code), `passes.py`
(an analyst's folder, the check, the seal), `grade.py` (the grader), `run.py` (the headless runner), `prompts/`,
`test_v2.py` (17 tests on made-up material). Data:

```
D:/research/alpha-engine/outlook/v2/AMD/
  evidence/<day>-<pass>/         the packet, built once and kept: files/, A/, B/, C/, items.json, claims.json,
                                 manifest.json (day, previous pass, what is missing, version 1's file hash, sha256 of each file)
  cards/<quarter end>.md|.json   the shared record of a quarter; corrections appended with their date
  cards/work/<quarter end>/      the reader's folder, its answers as received, every event of its runs
  analysts/<A|B|C>/
    notebook.json                the notebook's state; only code writes it, by applying amendments
    notebook.md                  the same, rendered for the next pass and the page
    amendments.jsonl             every amendment ever made: pass, operation, reason (append-only)
    passes/<day>-<pass>/
      in/                        exactly what the agent was given: brief.md, the packet, notebook.md, cards.md
      out/output.json            what it returned, as received (a returned one is kept as output.rejected-N.json)
      items.json, manifest.json  every citable item; the hashes of the prompts and of each file given
      run-N.jsonl, .audit.json   every event of the run; the files it read and wrote, its tokens
      checks.json                the code's verdict on it
      forecast.json              the sealed claims
      view.md                    the page text of that day
    seals.jsonl                  sha256 and time of every sealed forecast (append-only)
    scorecards/<forecast>.json   the code's grading, filled as outcomes arrive
  runs.jsonl                     one line per agent run: pass, analyst, model id, times, accepted or rejected, tokens
```

The evidence of a pass is built once and then read from disk: the three analysts get the same files, and a later
rebuild of version 1's file cannot change what a pass was given.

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

**The price, on one timeline.** The owner's point: one day's price can be a false local low or high. Agreed
("yes to both", 2026-12-03):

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

As built: the claims are `price.month`, `price.before_report`, `price.after_report`, `price.quarter` (the headline),
`price.two_quarters`, `trend.to_report`, `trend.quarter`, `report.revenue`, `report.eps`, `report.margin`,
`report.guide_next`, and `report.revenue.consensus` where a revenue consensus is held. An eve forecast has no claim
that ends before the report. A claim carries the base rate of its day where one is counted by the claim's own
definition (the share of the last ten years' starts for a stretch; the share of the last twelve reports for a figure).
A chance lies between 0.02 and 0.98, and a chance of 0.6 or more (0.4 or less) must have its middle value on the same
side of the claim's line.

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

As built (`grade.py`): a claim is decided only when its last session has closed or its report has been traded on. A
claim counts as **missed** when its chance stood on the wrong side of one half or the outcome fell outside its range;
the scorecard of a pass lists what was decided since the pass before, and the answer is returned unless every missed
claim has its post-mortem entry. Version 1's number beside the analyst's is added with the page, not shown to the
analyst.

The after-pass gets its scorecard first. For every claim that missed, the analyst names the cause from four: data it
lacked; data it had and misread; a weight it set wrong; could not be known. Then what changes, if anything. One miss
is not a lesson: a lesson is added only for a reasoning error or for a second miss of the same kind, it names the
forecasts behind it, and it is retired when it later fails. This keeps the notebook from growing superstitions.

## 9. The prompts (the texts in force are in the lab, `src/outlook/v2/prompts/`, and their hashes are stored with every run)

The drafts below were agreed in the design. The texts in force differ in three ways: statements are marked fact,
inference or rumor, and only a fact's figures are checked (an analyst must be free to do arithmetic in its own
reasoning); the explanation of e+ and e- says exactly what a case is and that both rates are pulled toward one half;
and the brief names what is not held for the day.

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

- **Checked on every output:** the schema; every cited id exists in the pass's folder; every figure quoted in a
  fact is in its cited item at the precision quoted (years, dates and small counts aside); every claim of the list
  is answered; probabilities and ranges are well formed; the notebook's limits hold after the amendments; every
  signal shown has a stated use (A, B); every missed claim has its post-mortem entry. Nothing of an answer is
  applied unless all of it stands. A rejected output gets one more attempt with the checker's message, then the pass
  is recorded as failed.
- **Not checked:** names. A statement's figures are held to its cited items, its names are not (analyst A's opening
  view names three customers and cites the card that holds one of them; the other two stand in other cards).
- **A card's length** is told to the reader as 600 words and checked with a tolerance of 8%: a model cannot count its
  words, and two of the first three cards came back 9 and 23 words over.
- **The model of a run** is read from the run's own events; an answer by another model than the one asked for is not
  filed.
- **The brief** an agent gets is the template with paths filled in by code. The session that starts the agents knows
  how AMD's quarters turned out; it may not write or edit a brief by hand, and it never edits an output.
- **The agent is always fresh**, never a copy of the session that starts it.
- **Fenced** (the owner's choice of 2026-12-03, "Headless run"; lab `run.py`): each run is a separate headless
  Claude Code process started in the run's own folder with the Read and Write tools only (no commands, no web, no
  connectors) and confined to that folder. Tested (`run.py fence`): told to read `AGENTS.md` and a file one folder
  up, the run was refused both, and it listed Read and Write as its only tools. A run started this way gets none of
  this project's instructions or memory (about 900 tokens of starting context, against about 45 thousand for an agent
  started from a working chat, which is handed the memory index with version 1's results on AMD). Every event of a
  run is kept, and a call that reached outside the folder without being refused fails the run.
- **Still not fenced:** what the model itself remembers of the company up to mid-2026 (section 2).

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

**Where the build stands (2026-12-03):**

| Step | State |
|---|---|
| 1. The packet builder | Built and tested; the date scan runs on every build |
| 2. The transcripts | Collected: AMD's own PDFs for the twelve calls from the fourth quarter of 2023 to the third of 2026, all with speaker labels |
| 3. The reader | Built; the eight cards of the bootstrap are filed (quarters ended 2024-06-29 to 2026-03-28; the first two by Fable 5.2, six by Opus 5.5) |
| 4. The analysts | Built and tested; analyst A's opening pass of 2026-05-12 is accepted: business sheet, four theses, nine questions, a use for each of the 37 signals, a sealed forecast (practice) |
| 5. The grader | Built and tested; run on A's practice forecast (all 11 claims decided). The page is not started |

**Analyst A's opening forecast against what happened** (practice: made as of a day before the model's knowledge
ends, so it never counts; shown because it is the first run of the whole chain):

- The price claims: A put every stretch near a coin (0.49 to 0.56), below the base rates it was given, naming the
  run-up, the record valuation and the high share of short sales. Every stretch rose (+7% to +16%). Its mean miss on
  the four price claims that carry a base rate was 0.23; the base rates' was 0.14.
- The report of 2026-08-04: revenue $11,536M against A's $11,600M (range $11,250M to $12,000M); adjusted EPS $1.66
  against $1.68; adjusted gross margin 56.2% against 56.3%; the next quarter guided at $13,000M against $13,100M.
- All nine ranges held the outcome, which is more than eight in ten: on this one forecast the ranges were wide.

**Waiting for the owner's word:**
- His reading of analyst A's opening pass (`analysts/A/notebook.md`, `passes/2026-05-12-opening/view.md`). On his go:
  the openings of B and C, then the eves, the after-passes with the two remaining cards, and today's pass, as section
  5's table has them.
