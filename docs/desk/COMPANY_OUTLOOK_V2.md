# Company Outlook v2 — the analyst's notebook (design record)

Version 1 of the outlook (`docs/desk/COMPANY_OUTLOOK.md`) and version 1.1 (`COMPANY_OUTLOOK_V1_1.md`) stay as they
are. Version 2 is a second voice beside them. **Status (2026-12-03): the design is agreed, the owner gave the go, and
the mechanism is built and tested in the lab (`src/outlook/v2/`, lab 30c1aa6). The eight quarter cards of the
bootstrap are filed and analyst A's opening pass is accepted. On the owner's word of 2026-12-03 the answer became one
committed story (section 7) read from a timeline of the lead-up (section 4); five storytellers ran on the eve of
2026-08-04 (lab 194186e). Section 12 says what is built and what waits for the owner.**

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
| The answer's form (after reading analyst A's opening pass) | "i want him to provide the most likely story of development of market, not give statistical ranges from -36% to +52%, we already calculate that"; "we need to get agent to be more decisive". The forecast became one committed story with a call, one level and how sure at each checkpoint (section 7) |
| The lead-up to the day | "the big influence will be news leading up to the decision day, how ever we should have rumors stocktwits, polymarket etc ... is there any time structure to it?" A timeline in the order of time was added to the packet (section 4) |
| Several stories | "we can even test with multiple agents creating each new story, each with prediction", with his own caveat: "there is no way to tell which branch would actually realize". Built as storytellers (section 7) |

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

**What the model does remember, asked in plain English** (the owner, 2026-12-03: "can we check what does he knows").
`run.py knows AMD` gives the model no data and asks what it remembers of the company, each answer marked sure, vague
or do not know. Claude Opus 5.5, 2026-12-03, checked against our data:

| Asked | Its answer | Our data |
|---|---|---|
| The month-end close of each month, January to November 2025 | eleven prices | all eleven within 0.4% |
| The reports from the second quarter of 2024 to the third of 2025 | revenue, EPS, margin, guidance | all correct |
| The report of 2026-02-03 | $10.3 billion, EPS $1.53, margin 57%, guide $9.8 billion, the stock about -17% (it called this "vague") | all correct |
| Prices from December 2025 on | "do not know" | |
| The reports of May, August and November 2026 and the prices around them | "do not know", all five | |

So its memory of this company is exact to November 2025, holds the February 2026 report, and ends there: earlier
than the table's June 2026. The counting rule stays at July 2026, the cautious side. This is what the model can recall
when asked; it is not proof that nothing later sits in it. It also knows the MI450, Helios, OpenAI and Oracle story
of late 2025 by heart, which the cards tell it again. The answer is kept in `knowledge/<day>-<model>/out/answer.md`.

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
| The timeline since the last report, in the order of time (below): the stock, short sales, options, the crowd's posts, the Fed odds, the headlines | standard prices; FINRA's daily short-sale files; the option history; the Stocktwits sample; Polymarket's Fed markets; `news/backfill/AMD` to November 2026, the live archive after | fresh |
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
`timeline.md` (below), after a report `release.md` and `call.md`, and the variant's own file (`signals.A.md`,
`signals.B.md` or `measurements.md`). With them go `cards.md`, `notebook.md`, `claims.json`, `schema.json`, after
graded claims `scorecard.md`, and the brief.

**The timeline (added 2026-12-03, `timeline.py`).** Analyst A's opening pass had every item dated but arranged by
quarter and by signal: nothing told it what happened last week, and it saw no headline, no post and no prediction
market. The timeline is the lead-up to the day in the order it happened: one block per week from the session that
first traded on the last report, then one block per session for the last fifteen. A block carries, as it stood at
its own last close:

- the stock's move beside the S&P 500 fund's, the volume against its usual, the share of short sales, and the swing
  options priced;
- the crowd: the Stocktwits posts sampled in the block (about two pages of thirty a day, some 4% of the stream),
  their count, their pace, the share of the authors' own Bullish labels, and up to four posts of the most-followed
  authors as written (two in a daily block). A post quoted is unchecked talk; a claim taken from one is a rumor;
- the prediction market's odds on the Fed's next decision (Polymarket: a cut, no change, a rise), and a decision
  made inside the block;
- the headlines dated inside the block.

The cut is the day's close like everywhere else: a post counts when it was written before 20:00 UTC of the day
(never later than the close); FINRA publishes a day's short sales that evening, so the pass's own day is not in; a
headline dated on the pass's day is not in. A scheduled Fed meeting is a later date that was public, and the date
scan lets it pass. On the eve of the report of 2026-08-04 the timeline is 26 blocks and about 11,800 words, with 255
headlines and 74 posts. What it does not hold: a prediction market on AMD itself (Kalshi's company markets are saved
daily since 2026-11-13 and none is on AMD), Stocktwits before December 2025, headlines before June 2026.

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

**The form changed on 2026-12-03.** As first built, every claim asked for a chance and, for a figure, a middle value
with an 80% range; analyst A's opening pass answered that way (chances of 0.49 to 0.56 on every price stretch, a
range of -36% to +52% for the quarter). The owner, on reading it: "i want him to provide the most likely story of
development of market, not give statistical ranges from -36% to +52%, we already calculate that"; "we need to get
agent to be more decisive". The coin-flip chances were the brief's doing, not the model's: it said "if you cannot
tell, give the base rate; an honest 'cannot tell' costs nothing; false confidence is graded hard". The form in force
now:

- **A story.** The single most likely course of events, at most 500 words: a title; three to seven chapters in the
  order of time, the first "now" (where things stand and what the market expects), each later one a stretch of days
  with what happens in it, why, and where the stock stands at its end, reaching at least to the quarter's
  checkpoint; and two to five dated signs that would show the investor the story is going wrong.
- **A call at every checkpoint.** Each claim is drawn at a line. The answer names the side of the line (up or down
  for a price, above or below for a figure), one level (the single most likely value, no range) and how sure the
  call is: 60, 70, 80 or 90 in a hundred, meant literally. Nothing nearer a coin is taken, and a price level within
  1% of the day's close is no call. The level must stand on the side the call names.
- The brief tells the analyst that the investor already has the base rates and does not want them handed back, to
  work out what the market already expects before deciding what would surprise it, and to decide every call.

A sealed forecast is hashed and never edited. Each claim has a rule by which code alone decides it. The sealed
forecast of the earlier form (A's opening) stays as sealed and is graded by its own rules.

**The price, on one timeline.** The owner's point: one day's price can be a false local low or high. Agreed
("yes to both", 2026-12-03):

- **The end of each stretch is the average close of five sessions, not one close.** The start stays the close of the
  forecast's own day: averaging earlier sessions into the start would put the recent run, which the analyst already
  knows, into the claim.
- **The trend line's slope beside it** was asked as a claim in the earlier form (the sign of the least-squares slope
  of the log closes). The story form does not ask it; the grader can still compute it beside a level.
- Size of the matter, for honesty: by option prices AMD moves about 4% a day and about 31% over a quarter, so one
  day's noise is a small part of a quarter's outcome. The averaging is cheap insurance; it will rarely change a
  result.

| Checkpoint | Decided by | The line |
|---|---|---|
| One month ahead | average close of sessions 19 to 23 | the close of the forecast's day |
| Before the next report | average close of the five sessions ending at the last close before it (only when 10 or more sessions away) | the same |
| After the next report | average close of the five sessions from the first one after it | the same |
| **One quarter ahead (the headline)** | average close of sessions 61 to 65 | the same |
| Two quarters ahead | average close of sessions 124 to 128 | the same |
| Revenue of the quarter reported next | the release | the midpoint of the company's own guidance |
| Adjusted EPS | the release | the analysts' consensus (source by the consensus-pair rule) |
| Adjusted gross margin | the release | the guided margin |
| The revenue guided for the quarter after | the release | the revenue reported for this quarter |

As built: `price.month`, `price.before_report`, `price.after_report`, `price.quarter` (the headline),
`price.two_quarters`, `report.revenue`, `report.eps`, `report.margin`, `report.guide_next`. The price claims are
given in the order of time, each with the day it falls about, so that they are the story's checkpoints. An eve
forecast has no claim that ends before the report. A claim carries the base rate of its day where one is counted by
the claim's own definition (the share of the last ten years' starts that ended above the line for a stretch; the
share of the last twelve reports for a figure): for the grader's comparison and as background, not as the answer.

The revenue consensus is kept only since 2026-12-02. For the two replayed reports the revenue claim is therefore
against the guided midpoint.

**Several storytellers.** The owner: "we can even test with multiple agents creating each new story, each with
prediction (i had seen it before with youtuber ... running dosens of the naratives and one out of 20 was very close
to what actually happened, however there is no way to tell which branch would actually realize)". Built
(`run.py stories AMD A eve 2026-08-04 5`): several independent runs of the same brief on the very folder a pass
was prepared with. Each answer is checked like the pass's own, its calls are sealed and graded, and none amends the
notebook. `grade.py stories` sets them side by side. What several stories can honestly give:

- **the count of calls**: five of five calling the same side is itself a conviction that one run's "sure 70" is not;
  three of five says the evidence does not decide;
- **the forks**: the chapter where the stories part names the event that decides between them;
- **which are already broken**: every story carries dated signs of going wrong and dated checkpoints, so as days
  pass the stories that reality has left can be struck. That does not pick the winner in advance, which nobody can;
  it tells early which branch we are in.

What they cannot give: picking the story that came closest after the fact is hindsight, and with twenty stories one
landing close is what chance alone produces. Five runs of one model on one folder are also not five independent
minds: they share every blind spot of the model and of the evidence.

## 8. Grading and self-evaluation

**Code grades; the analyst reflects.** The analyst never scores itself.

- A yes-or-no claim: the squared miss of its probability. Beside it, the same for a coin (0.25), for the base rate
  known that day, and for version 1 where version 1 speaks (the level after the report; version 1 is also graded by
  its own one-close definition).
- A middle value: its error beside the errors of the consensus, of the guided midpoint with the company's usual
  landing, and for prices of "no change".
- A range: inside or outside. Over time 8 in 10 should fall inside.

As built (`grade.py`): a claim is decided only when its last session has closed or its report has been traded on.
In the story form a call is **right or wrong** by the side of its line the outcome fell on, and a wrong call is a
**miss** the post-mortem must explain. Beside it stand the squared miss of the call read as a chance (its sureness
for the side it named), a coin's (0.25) and the base rate's; and the level's distance from the outcome beside the
plain alternative's (no change for a price; the line for a figure; for the next guidance, the revenue the company
had guided for the quarter being reported). The scorecard of a pass lists what was decided since the pass before,
and the answer is returned unless every missed claim has its post-mortem entry. A forecast of the earlier form is
graded as it was asked: a miss is a chance on the wrong side of one half or an outcome outside its range. Version
1's number beside the analyst's is added with the page, not shown to the analyst.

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

**The first test of the story form: five storytellers as analyst A on the eve of 2026-08-04** (2026-12-03, lab
194186e; not practice: the day is after the model's knowledge ends, and by its own account its memory of the
company stops in February 2026). Set-up: the pass folder as prepared for A's eve (A's notebook of 2026-05-12, its
scorecard, the timeline, the cards, the tables, the 37 signals with records), five independent runs of the same
brief, three at a time. All five were sealed; four were returned once for a figure in a fact that its cited items
did not carry. 2.29 million tokens in and 0.16 million out over nine runs, $10.04 at list prices (paid by the
subscription), about 23 minutes of runs, three at a time.

Graded as of 2026-11-27 (`grade.py stories AMD A 2026-08-04-eve`; `analysts/A/stories/2026-08-04-eve/graded.json`).
The eve's close was $518.58:

| Checkpoint | The five calls | Their levels | What came | Calls right | Past share above the line |
|---|---|---|---|---|---|
| After the report (about 08-11) | down, sure 60 / 70 / 60 / 60 / 60 | $492 to $500 | $479.71 | 5 of 5 | 25% |
| One month (about 09-04) | down, sure 60 (all) | $492 to $505 | $464.22 | 5 of 5 | 56% |
| **The quarter (about 11-03)** | up, sure 60 (all) | $555 to $565 | $502.15 | **0 of 5** | 63% |
| Two quarters (about 2027-01-29) | up, sure 60 (all) | $590 to $600 | not yet decided | | 70% |
| Revenue against the guided $11,200M | above, sure 90 (all) | $11,700M to $11,800M | $11,536M | 5 of 5 | 12 of 12 |
| Adjusted EPS against $1.61 | above, sure 80 (all) | $1.71 to $1.72 | $1.66 | 5 of 5 | 8 of 12 |
| Adjusted gross margin against 56.0% | above, sure 70 (all) | 56.3% to 56.4% | 56.2% | 5 of 5 | 8 of 12 |
| Next quarter's guidance against the revenue reported | above, sure 90 (all) | $12,900M to $13,100M | $13,000M | 5 of 5 | 8 of 12 |

What it shows, and what it does not:

- **The five are one story told five times.** Every call is on the same side in all five; levels differ by a few
  dollars. One model on one folder does not branch by itself. Real alternatives would need different starting
  premises given to each storyteller (for example one told to build the strongest bear case).
- **The shape of the story was largely what happened, the timing was not.** The stories: a sell-off on a beat the
  run-up had priced, a September rate scare, a rally on the MI450/Helios ramp into the November report. What came:
  the stock fell to $456 on 2026-09-03; the Fed raised its rate on 2026-09-16 (the market had priced a rise at 56%
  on the eve); the rally came straight after and peaked at $649 on 2026-10-06, then faded to $489 on 2026-11-04.
  The quarter's checkpoint fell after the rally had reversed, so all five called it wrong.
- **The report figures were all on the right side**, as twelve of twelve beats made likely; the levels were a
  little high (revenue $164M to $264M over, EPS 5 to 6 cents over). The guidance level was within $100M.
- **Decisive in direction, timid in sureness.** Every price call is sure 60, the least the form allows. The month
  call went against the base rate and came right; the quarter call followed the base rate and came wrong.
- One eve and five copies of one story are one forecast, not five. Nothing here says the voice is worth money.

**The second test: a set with lenses, and one vote per checkpoint** (2026-12-03, lab 1b520f7). The owner: "#1
instruction watch out, pay attention for bear signals specifically, #2,3,4 no such instruction, #5 pay attention for
bull signals ... idea is not to instruct specific outcome of the narative. how do we average it to one vote". Set-up:
the same pass folder; storyteller lens-1's brief ends with "Take particular care not to overlook evidence that the
stock or the company may do **worse** than the market expects: a warning in the figures or the call, a soft spot in
the guidance, doubt in the crowd or the headlines. Weigh it as fairly as everything else. Whether your story ends up
or down is for the evidence to decide, not this note."; lens-5's says **better** (a strength in the figures or the
call, room in the guidance, conviction in the crowd or the headlines); lens-2 to lens-4 have no note. All five were
returned once for figures and sealed on the second run: 2.37 million tokens in, 0.16 million out, $10.21 notional.

**The vote** (`grade.vote`): each call is read as a chance of the upper side (up, sure 70 is 0.70; down, sure 70 is
0.30); the vote is the average, its side where the average lies (exactly one half is no call), its sureness the
average's distance from a coin, its level the median of the five levels. A lens storyteller that calls against its
lens is marked. The vote is graded like a single call.

| Checkpoint | First set: vote | Lens set: vote | Came |
|---|---|---|---|
| After the report | down 62, $498 (right) | down 60, $500 (right) | $479.71 |
| One month | down 60, $500 (right) | down 60, $503 (right) | $464.22 |
| The quarter | up 60, $560 (wrong) | up 60, $552 (wrong) | $502.15 |
| Two quarters | up 60, $600 | up 60, $600 | not yet decided |
| Revenue / EPS / margin / next guidance | above 90 / 80 / 70 / 90 (all right) | the same (all right) | |

- **The lenses changed nothing.** Every call of the ten storytellers is on the same side, and every price call is
  sure 60. The watcher of the downside called the quarter up and every report figure above; the watcher of the
  upside called the report week and the month down. Each wrote its lens into its signs of going wrong (lens-1:
  "a Q3 guide midpoint of $13.5 billion or more ... the stock closes above $540"), but not into its calls.
- So one model on one folder gives one view however many times it is asked, with or without a lens. Ten copies are
  one forecast. Differences, if any, have to come from different evidence (analysts B and C, section 3) or a
  different model; the command line gives no control of sampling temperature.
- **Sureness sticks at 60**, the floor of the scale, on every price call of all ten: on price the model commits to
  a side and a level but not to how likely it is.

**The third test: analysts B and C in the story form** (2026-12-03, on the owner's go: "go ahead with B and C on the
same eve"). Each needs an opening pass first, so each ran the same chain as A: an opening as of 2026-05-12 (practice),
then the eve of 2026-08-04 with its own notebook and scorecard. The evidence of 2026-05-12 had been built in the
earlier form (chances and ranges); it was moved aside as `evidence/2026-05-12-opening.form1/` (what A's opening was
given; A's own copy is in its pass folder) and rebuilt in the story form. Every pass was returned once for figures
and accepted on its second run. Four passes, eight runs: 1.66 million tokens in, 0.14 million out, $8.11 notional.

| Checkpoint (the eve, $518.58) | A: vote of five | B: signals, no records | C: raw data, no signal list | Came |
|---|---|---|---|---|
| After the report | down 62, $498 | down 70, $492 | down 70, $490 | $479.71 |
| One month | down 60, $500 | down 60, $488 | down 60, $500 | $464.22 |
| The quarter | up 60, $560 | up 60, $555 | up 60, $550 | $502.15 |
| Two quarters | up 60, $600 | up 60, $590 | up 60, $585 | not yet decided |
| Revenue / EPS / margin / next guidance | above 90 / 80 / 70 / 90 | the same | the same (guidance $13,200M) | all four above |

- **The three variants agree on every call.** Signals with records, signals without, and no signals at all give the
  same story and the same sides; levels differ by a few dollars. On this eve the signal list made no difference: C,
  which saw none of version 1's signals, reached what A and B reached.
- The openings (practice, 2026-05-12): B and C both called the month, the report week and the quarter **down** (a
  give-back after the doubling) and all three went up (+10% to +8%); both called the two quarters up (right) and
  every report figure on the right side. A's opening in the earlier form had put every stretch near a coin.
- So across fifteen eve forecasts (A five plus five with lenses, B, C) there is one view. Whatever spread a second
  opinion can have here does not come from rerunning, from lenses, or from the signal list.

**The fourth test: analyst F, the whole story told as it happens** (2026-12-03, the owner: "give one analyst the full
story ... a living story that evolves; A with more raw data"). F reads everything A reads, plus two raw files cut at
the pass's day: `daily.md` (every session since the last report: close and move, the move against the S&P 500 fund,
volume against its usual, the short-sale share, options' priced swing 8-30 and 31-90 days out with their skew, five
chip peers, the Fed odds) and `crowd.md` (up to 15 Stocktwits posts a day instead of four a week). Its story lives:
each pass first checks the last story's signs of going wrong, then keeps, changes or drops each part and lists every
change as was / now / because, the because citing evidence (`prompts/analyst-living.md`). Old forecasts stay sealed
and come back graded on its scorecard; no call is kept for consistency. The schedule was fixed by rule before
anything ran (`run.py schedule`): an opening, a pass every 22 sessions while the next eve is at least 10 away, each
report's eve and its 5th session after, and today. Ten passes from 2026-05-12 to 2026-11-27 and the cards of
2026-06-27 and 2026-09-26: 20 runs (eight passes returned once and accepted on the second run, two accepted first
time), 61 minutes, 7.98 million tokens in, 0.44 million out, $29.76 notional.

| Pass (close) | After the report | One month | Before the report | The quarter | Report figures |
|---|---|---|---|---|---|
| 05-12 opening ($448.29), practice | down 60 (wrong) | down 60 (wrong) | down 60 (wrong) | down 60 (wrong) | 3 of 3 right |
| 06-12 ($511.57), practice | up 60 (wrong) | up 60 (right) | up 60 (wrong) | up 60 (wrong) | 3 of 3 right |
| 07-16 ($500.94) | up 60 (wrong) | up 60 (wrong) | up 60 (wrong) | up 60 (right) | 3 of 3 right |
| **08-04 eve ($518.58)** | **down 70, $497 (right; $479.71)** | down 60, $495 (right) | | up 60, $560 (wrong; $502.15) | 4 of 4 right |
| 08-11 after ($474.32) | up 60 (wrong) | up 60 (right) | up 60 (right) | up 60 (right) | 2 of 3 (margin wrong) |
| 09-11 ($516.13) | down 60 (right) | up 60 (right) | up 60 (right) | not yet | 2 of 3 (margin wrong) |
| 10-13 ($605.53) | down 60 (right) | down 60 (right) | up 60, $618 (wrong; $520.10) | not yet | 2 of 3 (margin wrong) |
| **11-03 eve ($483.90)** | **up 60, $508 (wrong; $473.20)** | not yet | | not yet | 3 of 4 (margin wrong) |
| 11-10 after, 11-27 | not yet | not yet | not yet | not yet | not yet |

Two quarters: the opening's up call (to 2026-11-06) came right; the rest are not yet decided. The report's after
column is about the next report from that pass (August for the passes before 08-04, November for those from 08-11).

- **On the August eve F made the same calls as A, B and C** (down, down, up, up; every report figure above). The full
  story, the raw files and the crowd changed no side of any call; the report week came at sure 70, as for B and C.
- **Price calls, all passes:** 13 right of 27 decided (48%). From 07-16 on (out of the model's memory): 11 of 18. The
  27 overlap heavily (the August report week was called four times, the November one four times), so they are far
  fewer than 27 separate tests. For scale: 15 of the 27 stretches went down, so "always down" would have scored 15.
- **Levels:** F's price levels missed the outcome by $44.5 on average; "no change" (the close of the pass's day)
  missed by $38.8. B and C on their two passes: $47.7 and $47.1 against $41.1. No analyst's levels have beaten no
  change.
- **Sureness** stayed at 60 on every price call but the August report week (70).
- **The living story did revise**: 3 to 6 changes a pass, each with its because. Two revisions decided the two eves:
  - On 08-04 it moved the report week from "above the 07-16 close" to "below the eve", citing the 7.0% sector-wide
    day before the eve; right.
  - On 11-03 it turned "the print is sold" (called on 09-11 and 10-13, and right) into "the print is bought from a
    washed-out eve" after the chip rout to $466.84 on 11-02 (`news.ef58dc4d`, `sig.W11.now`); wrong, the five
    sessions after averaged $473.20 against the $483.90 eve.
- **Report figures:** revenue and next guidance right in all eight passes that are decided, EPS right on both eves.
  Margin was called above for Q3 in five passes (56.1-56.2%) and came 55.94%.
- So the eve calls split one right, one wrong, and the living story's main lesson on AMD, "the print is sold",
  was dropped on the one eve where the tape had already fallen.

**The fifth test: analyst G, a 30-session path redrawn every 20 sessions** (2026-12-03, the owner: "i dont think the
horizon of 3-4-5 month from one day predict is realistic, we should do predict for the next 30 sessions predict and
reevaluate every 20sessions again for the next 30 sessions so that they overlap, show me on graph predict and
realized, run just one agent, u make a decision which one is most promissing"). I chose F's set-up (A's evidence, the
raw files, the living story): it had the most evidence and the best account of the four. G answers with one number
per session, the close it expects on each of the next 30 sessions (`prompts/analyst-path.md`, lab e103201). The
sessions come from the exchange's published holiday calendar, not from the prices (checked against all 198 sessions
held in 2026). A path is graded session by session against the closes, beside a flat line at the start close, and by
the side of the start close its last session ends on. The schedule was fixed by rule (`run.py path-schedule`): a
pass every 20 sessions from 2026-05-12. Seven passes, 13 runs (six returned once), 36 minutes, $17.27 notional.

| Drawn on (close) | Path: low to high, end | Realized end (session 30) | End side | Path miss | Flat-line miss |
|---|---|---|---|---|---|
| 05-12 ($448.29), practice | $394 to $452, $428 | $532.57 | wrong | $76.22 | $49.75 |
| 06-10 ($452.40), practice | $428 to $480, $476 | $521.95 | right | $69.85 | $77.25 |
| 07-10 ($557.89) | $548 to $610, $576 | $473.25 | wrong | $78.58 | $61.47 |
| 08-07 after ($483.36) | $452 to $489, $474 | $615.52 | wrong | $25.70 | $23.87 |
| 09-04 ($477.57) | $474 to $509, $504 | $538.05 | right | $86.52 | $102.68 |
| 10-05 ($631.75) | $620 to $672, $642 | $504.28 | wrong | $102.74 | $91.52 |
| 11-02 ($466.84) | $472 to $525, $524 | (18 of 30 traded) | open | $44.52 | $47.39 |

- **End side:** 2 right of 6 decided.
- **Path miss:** better than a flat line in 2 of 6 decided paths (06-10, 09-04) and so far in the open one. Over the six,
  $73.27 on average against $67.76 for the flat line.
- **The paths are narrow:** from low to high each spans 7% to 13% of the start close, while the stock's own range in
  the same six windows was 20% to 39% (Schwab's daily bars confirm the closes, e.g. $404.40 on 11-05 and $585.30 on
  11-12). Where the path picked the wrong side (07-10 up before the fall to $429.56, 08-07 down before the rise to
  $615, 10-05 up before the fall to $404.40), the miss was large.
- Data for the results page: `exports/page-2026-12-03/paths.json` and `path-passes.json` (scratchpad
  `export_paths.py`; the code is inside each file).

**A debrief of G's 10-05 pass** (2026-12-03, the owner: "can we question him on the logic, why all of them pedict
october growth and whats the real reason of drop ... whats the trigger for a drop?"). No pass keeps a session, so the
debrief is a new run (`run.py debrief AMD G 2026-10-05-between`, lab 50a5eac, `prompts/debrief.md`): G's exact 10-05
folder, its sealed answer, and `afterwards.md` (every close through 11-27, and the headlines of each day the stock moved
5% or more, dated from the session before through the day after). One run, 289 s, $2.89 notional; it read every file and
wrote only its answer (`analysts/G/debriefs/2026-10-05-between/out/answer.md`). What it says, checked where it cites:
- **Why up:** about 40% extending the tape (its own lessons "draw the trend", "no cap without a dated catalyst"), 35%
  "AMD runs into its report", 15% customers' capex, 10% small extras. The run-into-the-report habit had no base rate in
  the folder: it came from two cited report-to-report stretches (+46.3%, +71.7%) out of twelve, six of which were
  negative, and from its own thesis T5, refuted on 08-07. The stock was already in its 99th percentile over 20 sessions.
- **The falls:** eleven days of -5% or worse from 10-06 to 11-27. Causes in the headlines: AI-spending doubts (10-14),
  none given (10-16, 10-22), Intel's report and PC warning (10-30, 11-02), none clear (11-05, the session after the
  report; the report day itself closed +1.0%), an AI-chip sector reversal after a 45% five-day run (11-13), an export
  rule on Southeast Asia (11-16), a short seller's China allegations (11-19, 11-20), the registration of 337 million
  warrant shares for resale (11-24). None came from the company's own figures.
- **Knowable on 10-05:** four causes were in the folder but not at their size (AI-spending scare of 09-14, Intel's dated
  report, the report-day spread of -17.3% to +18.6%, the export rule in its own notebook); two were in the folder and
  missed (the 09-24 "treason" headline about chips reaching China, `news.5d0fc181`; the OpenAI and Meta warrant posts,
  `st.661090674`, `st.663992461`, `st.664075847`: all verified in its folder); one was not knowable (11-13).
- **Why narrow:** a "most likely" course of typical steps; options priced 47% a year (about ±16% over 30 sessions) and
  the stock's own swing was 4.0% a day, yet the path moved under 1% a session; one lesson forbade any fall before the
  report; undated risks got no width.
- **Its five rules:** set the width from options and own swing before the direction; count a habit over every case
  before using it; size each dated event (peers' reports too) from the stock's own reactions to that kind of event;
  log every undated risk as width and a break; after a miss correct the weight that was wrong, not its opposite.

**The owner's next direction (2026-12-03):** "we should not be afraid to overfit the model ... we need to establish the
key pointss that matter in prediction" and "ideal predict is when model says that above our set level of confidence the
price would rise for ex. by 10% and we consider if that happened within that time period to be a successful predict,
even if it drops after"; "10% is just for example ... it has to come from agent or our prob engine". AMD's own rates on
closes, with no forecast, every day as a start: within 30 sessions it touched +10% on 55% of days (2020-2025) and 67%
in 2026; within 63 sessions on 70% and 98%; +10% came before -10% within 30 sessions on 51% (2020-2025). A touch call
is judged against the rate of its own level, not as right or wrong alone.

**The reaction library** (2026-12-03, lab db91d18, 52928b4; `library.py`, `prompts/library.md`). It covers every AMD
day of ±5% from 2015 to 2025, 361 days. Our facts for each day: the move, the S&P 500 fund that day, the close, the 20
sessions before, the 5 sessions after, AMD's own report, and the reports of Intel, Nvidia, Micron, Qualcomm, Broadcom,
Microsoft, Meta, Alphabet and Amazon, dated from their SEC filings by reaction session. The cause comes from the model's
memory: one Opus run per year, 11 runs, all accepted at the first try, $2.61 notional. Each day is marked sure, vague or
do not know, and is put in one of 16 kinds. Causes stay labeled "model memory". Check: every day the model calls "own
report" is one in our data and the reverse; its peers' reports match our filing dates where we hold the peer (it also
names TSMC, ASML and Dell, which we do not hold). The owner: "ai boom is a recent history 2023 and forward ... too old has
little value today", so the tables are per regime (`library-2023-2025.md`, `library-2015-2022.md`):
- **2015-2022 (289 days):** 95 with no known cause and 77 market-wide moves; own report days averaged 12.9%.
- **2023-2025 (72 days):**
  - own report 8 (6 down, mean 8.8%, next 5 sessions +5.2%);
  - peers' and customers' reports 12 (all dated in advance);
  - export rule or trade policy 11 (7 down; the 2025 tariffs);
  - sector moves 12 (9 down; AI-spending and bubble scares: DeepSeek, the MIT study, AI financing worries);
  - macro or Fed 6; deals 3 (OpenAI +23.7%, MI300X launch, Oracle); analysts 4; no known cause 8.
  - 34 of the 72 were dated in advance.
- Rule for the playbook: data from before the company's current business is background, not evidence. Each company has
  its own break date, which the agent proposes and the owner confirms.

**Analysts H, I and J on touch calls** (2026-12-04; lab 7534788, 5d6e311, 601a445; `grade.py touch AMD <analyst>`, lab
46f83a0). Each pass makes two to four calls over the next 30 sessions: a target close, a close against it, and the
chance that the closes reach the target first. They are graded as of 2026-11-27, beside the stock's own rate for those
levels (2023-2026 closes) and a coin. Passes 06-10 and 06-25 are practice (before the model's knowledge ends). Passes
from October on were made after the touch method was designed from G's debrief of October-November, so they are not
clean.
- **H** (5 passes, 15 calls, no commit rule): squared miss 0.263, own rate 0.310, coin 0.250. Every chance was
  0.36-0.55; 8 of 15 happened, against 0.46 stated on average and an own rate of 0.35.
- **I** (1 pass): its committed call, down to $429 before $543 at 0.75, was stopped on 06-15.
- **J** (10 passes, 30 calls). Pass 11-02 was refused twice by the citation check ("the figure 28 is not in the cited
  items"), so the chain stopped; its 30 sessions would not be decided before mid-December.
  - All calls: squared miss 0.288, own rate 0.299, coin 0.250. Outside practice: 0.299 and 0.319.
  - Committed calls (one per pass, at 0.70 or more): 6 of 10 reached the target. They stated 0.75 on average against an
    own rate of 0.62; squared miss 0.247, own rate 0.229.
  - The events: 5 of the 6 hits came before the event the call rested on. Of the 4 calls whose event came first, 3 were
    stopped and 1 hit three weeks after Micron's report.
  - Long shots: the calls at 0.24-0.32 (own rate 0.17) happened 5 of 9. 2026 moved more than the 2023-2026 rate
    expects: across J's calls the own rate gave 0.46 on average and 0.60 happened.
- **Reading:** J's committed calls are the stock's own rate stated with more confidence, and the event behind them added
  nothing measurable in 10 calls. Where J and H beat the own rate, they did it by leaning toward more movement, which a
  rate taken from the volatility known that day would also do. That bar is the next comparison: the chance of each race
  from that day's implied or 20-day volatility, no model.

**The volatility bar** (2026-12-04, set-up v1 fixed before its run; lab `src/outlook/v2/touch_bar.py`, 8b39ffa; output
`D:/research/alpha-engine/outlook/v2/AMD/touch-bar-v1.json`). Each graded call got the chance that a price with no
drift reaches the target before the level against it within its 30 sessions (Monte Carlo, 40,000 paths, seed
20261204). The volatility was the options' 31-90 day at-the-money implied volatility of that day (else 8-30 days, at
most 10 days old), or the realized volatility of the last 63 or 20 sessions. Squared miss, lower is better:

| Calls | Analyst | Implied vol | 63-session vol | 20-session vol | Own 2023-26 rate | Coin |
|---|---|---|---|---|---|---|
| H, 15 | 0.263 | 0.233 | 0.238 | 0.240 | 0.310 | 0.250 |
| J, 30 | 0.287 | 0.247 | 0.248 | 0.254 | 0.299 | 0.250 |
| J committed, 10 | 0.246 | 0.220 | 0.226 | 0.214 | 0.229 | 0.250 |

- Every volatility bar beats both analysts, by 0.03-0.04, more than the 0.02 set in advance as the reach of chance
  on 30 calls. The bars themselves are about a coin.
- J's committed calls stated 0.75 where the implied-volatility bar gave 0.70 for the same levels: the commit rule
  picked targets that volatility alone already put near 0.70, and moving away from it lost ground.
- **Rule from now on:** the bar for any touch call is the implied-volatility race chance, not the stock's past rate.

**Waiting for the owner's word:**
- The touch-call set-up (the call, the bar, the playbook study on 2015-2025, the 2026 test), proposed 2026-12-03.
- His reading of G's seven paths (`analysts/G/passes/*/view.md`) and of the chart of paths against the closes.
- His reading of F (`analysts/F/notebook.md`, each pass's `view.md` with its revisions) beside A, B and C.
- The page for version two on the desk is not started; a results page was built as a Claude artifact on 2026-12-03.
