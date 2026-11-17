# Authoring guide for card lessons

This guide is binding for every level of the app. Read it together with
[SYLLABUS.md](SYLLABUS.md) (what each level teaches) and the reference level
`app/js/content/wahrscheinlichkeit-1.js`, whose structure, tone and quality
new levels should match.

## Audience and goal

A student preparing alone for a university lecture on stochastic processes,
later applying it to market-making research. The app teaches like
Brilliant.org: small steps, an interaction on every screen, intuition before
formulas. The learner should never feel a steep step.

## Didactic rules (non-negotiable)

1. **One idea, one interaction per card.** Keep card bodies short (about 70
   words at most). Split anything longer.
2. **Concrete before abstract.** Start from an example, a picture or an
   experiment. Name a concept only after the learner has done the thing.
   Introduce at most one new symbol per card and use it right away.
3. **Gentle start.** The first two cards of every lesson must be answerable
   from intuition. Each lesson opens with a hook: a `predict` or `estimate`
   card, or a curious question.
4. **Lesson arc.** Hook → build-up in small steps → at least one visual or
   interactive widget → two `noHelp` cards at the end that transfer the idea
   to new numbers or a new context. No passive summary card at the end.
5. **Feedback teaches.** Every wrong option has a `why`. Typical numeric
   errors go into `mistakes` with a targeted message. Give at least two cards
   per lesson a `scaffold` (a smaller intermediate question shown after the
   first wrong answer) where a common misconception exists.
6. **Simulations are followed by a question** about what was observed.
7. **Market-making bridges** (orders, fills, inventory, spreads, the order
   book) where they fit naturally, one or two per lesson at most.
8. **Prerequisites.** Use only what earlier lessons of the same level and the
   levels listed under "Assumes" in the syllabus taught. If you need a small
   tool that has not been taught, teach it on a card first.
9. **Difficulty rises gradually** inside a lesson and across the level.

## Size

- Lessons per level: as listed in the syllabus (5 or 6).
- Cards per lesson: 9–12 (the tests allow 8–14). At least half are graded
  (`choice`, `number`, `select`). About 8–12 minutes per lesson.

## File, ids and registration

- One file per level: `app/js/content/<area>-<n>.js`, for example
  `werkzeuge-1.js`, `wahrscheinlichkeit-2.js`, `prozesse-4.js`, `maerkte-3.js`.
- Lesson ids: `<prefix><n>-<slug>`, prefix `wz` (Werkzeuge), `w`
  (Wahrscheinlichkeit), `sp` (Stochastische Prozesse), `m` (Statistik und
  Märkte); slugs as in the syllabus, for example `wz1-funktionen`,
  `w2-formel`, `sp4-matrix`, `m1-schaetzer`. The tests check the prefix.
- After adding or removing a file, run `node scripts/sync_content_scripts.js`
  from the project root: it writes the file's `<script>` tag into
  `app/index.html`. The tests pick the file up by themselves.
- Structure of the file (see the reference level):

```js
/* <Area>, Level <n>: <title>. <k> card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'werkzeuge';

  SL.registerCardLesson({ id: 'wz1-funktionen', area: AREA, level: 1, order: 1,
    title: L('Funktionen als Maschinen', 'Functions as machines'), minutes: 10, cards: [ /* … */ ] });
  // … further lessons …

  SL.registerPractice(AREA, 1, [ { difficulty: 1, gen: someTask }, /* … at least three per difficulty … */ ]);
})(window.SL = window.SL || {});
```

A level of the area Statistik und Märkte adds two things at the end of its
file: the market-making link (`SL.registerBridge`, below) and its three
interview problems (`SL.registerInterview(AREA, n, [ … ])`, see
[Interview problems](#interview-problems)).

Edit only your own content file. If you need a change to a shared file
(widgets, engine, styles), describe it in your final report instead.

## Card reference

TeX goes inside `\( … \)` (inline) and `\[ … \]` (display). Write TeX strings
with `T\`…\`` (`String.raw`) so backslashes survive.

| Type | Fields | Notes |
|---|---|---|
| `info` | `title?`, `body`, `widget?` | Use sparingly; never as a passive summary. |
| `predict` | `body`, `options [{ value, label, why? }]`, `explain` | Ungraded; every answer is accepted, then `why` and `explain` show. |
| `choice` | `body`, `options [{ value, label, why? }]`, `answer`, `explain`, `layout: 'grid'?` | Wrong options get disabled; give each a `why`. `grid` for short labels. |
| `number` | `body`, `answer`, `tol?`, `unit?`, `answerText?`, `mistakes [{ value, message }]?`, `percentHint?`, `explain` | Accepts numbers, fractions (`6/36`), `%`, expressions (`1-exp(-2)`, `ln(2)/3`). Default tolerance 1 % relative or 0.0001 absolute; unless `tol.rel` is set, a whole-number answer never accepts a neighbouring whole number and an answer strictly between 0 and 1 never accepts 0 or 1. An input closer to a listed mistake than to the answer counts as that mistake, so keep near-miss mistakes in the list. For integers use `tol: { abs: 0.01, rel: 0 }` and `percentHint: false`; set `percentHint: false` for any answer that is not a probability. |
| `select` | `body`, `answer(r, c) → bool`, `cellLabel: 'pair' \| 'sum' \| 'none'`, `explain` | Only the 6×6 dice grid. |
| `estimate` | `body`, `slider { label, min, max, step, value, format }`, `feedback(v) → html` | Ungraded slider estimate. |
| `sim` | `body`, `widget(el, api)`, `explain` | Continue unlocks when the widget calls `api.done()`. |

Every question card may add `title`, `hint`, `scaffold { body, options, answer, explain }`
or `noHelp: true` (no hint, no scaffold, solution only after two attempts).
Any card may have a `widget(el, api)` that draws above the interaction.

**Every card must be answerable on its own.** Cards are shown one at a time, and
"Review mistakes" shows a card without the cards before it. If a question needs
values or a setup from an earlier card (the 100 mg espresso, the bid and ask
from the card before, the rule of a game), restate them in `given`: a short line
of HTML (TeX allowed) shown above the body under the label "Gegeben"/"Given".
Cards that already stand on their own get no `given`. Rules (agreed with the
reviewer, see `docs/astra/ASTRA_REVIEW_GEGEBEN_1102.md`):

1. Name the step this card asks for (apply a rule, set up an expression, combine
   results, interpret an observation) and check only what is on this card,
   including options and widget.
2. Add the missing scenario data: quantities, units, conditions, clear references.
3. Add an earlier card's result when it is an input to the step asked now (the
   hourly factor 0.87 before the eight-hour calculation, the pair sum 101 before
   the total). Do not repeat the whole derivation.
4. Never show this card's answer, not even as an unevaluated expression the
   checker would accept (no `0,1 · 2^10` when the card asks for the thickness),
   nor the interpretation or conclusion the card asks for.
5. If the card asks about an observation, show the observed values. Fixed values
   go into `given` as text. For random simulation results set `replay: true`:
   the card then offers the closest earlier `sim` card again behind a collapsed
   "Simulation von vorhin noch einmal ansehen", so it can be run anew.
6. One or two short sentences. Leave out what the body already says.

Example: `given: L('Um 20 Uhr 100 mg Koffein im Blut; pro Stunde werden 13 % des Rests abgebaut, also Faktor 0,87 pro Stunde.', '100 mg of caffeine in the blood at 8 pm; each hour 13% of the remainder is broken down, so a factor of 0.87 per hour.')`.

## Widgets

`widget(el, api)` receives the container and `api = { rng, done() }`. Build with:

- `SL.ui`: `h(tag, attrs, …children)`, `slider({ label, min, max, step, value, format, onInput })`,
  `segmented({ label, options, value, onChange })`, `button(label, onClick, cls)`, `callout(kind, html)`,
  `legend([{ cls, label }])`, `statTable(headers, rows)`.
- `SL.Chart(container, { x: [a, b], y: [c, d], height, xLabel, yLabel, integerX, xTicks, yTicks, xFormat, yFormat, grid, yAxis })`
  with `.bars(items, { cls, width })`, `.hist(edges, heights, { cls })`, `.line(points, { cls })`,
  `.step(points, { cls, until })`, `.dots(points, { cls, r })`, `.marks(xs, { cls, lo, hi })`,
  `.segments(items)`, `.vline(x, { cls, label })`, `.hline(y, { cls, label })`, `.text(x, y, str, { anchor })`.
  Colour classes: `c-emp` (blue), `c-theory` (orange), `c-alt` (green), `c-alt2` (purple), `c-muted`, `c-ok`, `c-bad`.
- `SL.timeline(container, rows, horizon, opts)`, and from `SL.widgets`: `coins`, `coinLetter`, `dice`,
  `coinFlipper`, `seriesHistogram`, `diceGrid`, `venn`, `twoWayTable`, `repeatTrials`, `sumBars`, `probabilityScale`.
- `SL.random` (`createRng`, `poissonArrivals`, `inhomogeneousArrivals`, `hawkesArrivals`,
  `gammaRenewalArrivals`; rng methods `uniform`, `between`, `int`, `pick`, `bernoulli`, `exponential`,
  `normal`, `gamma`, `poisson`, `shuffle`) and `SL.stats` (moments, pmf/cdf functions, histogram, …).

Conventions for interactive widgets:

- The main action button uses `SL.ui.button(label, onClick, 'btn-primary')`. In
  a `sim` card, at most 10 clicks of the first `.btn-primary` in the widget must
  reach `api.done()` (the automated browser check relies on this).
- Redraw by clearing a box and drawing again; `SL.Chart` measures the
  container width, so draw into an element that is already attached.
- No external libraries, no network access, no `localStorage` in content.
- Widgets must work at 320 px width.
- Level-specific widgets live inside your content file. Keep them small and reuse `SL.Chart`.

## Practice tasks

Register at least three generators per difficulty (1, 2, 3) with
`SL.registerPractice(AREA, n, [{ difficulty, gen }])`. A generator is
`rng => task` with random parameters:

```js
{ prompt, answer, tol?, unit?, hints: [ … ], solution, mistakes?: [{ value, message }], percentHint? }
// or a choice task: { type: 'choice', prompt, options: [{ value, label, why? }], answer, hints, solution }
```

- Difficulty 1: one concept, direct application.
- Difficulty 2: two steps, a unit conversion, or a complement.
- Difficulty 3: combine ideas, work backwards, or a market-making context.

The level test draws three, four and three tasks of difficulty 1, 2 and 3.

## Market-making link (one per level)

Every level ends with a short text that answers "what is this for?" for a
market maker. It is read, not solved, and appears after the level's last
lesson, on the level path and in the overview `#/wozu`. Register it at the
end of the level file:

```js
SL.registerBridge(AREA, n, {
  title: L('Wie weit vom Mittelkurs quotieren?', 'How far from the mid-price to quote?'), // plain text, no TeX or HTML, ≤ 50 characters
  summary: L('…', '…'),      // one sentence, ≤ 30 words: why this level matters for market making
  situation: L('<p>…</p>', '<p>…</p>'),   // 2–4 sentences: one concrete moment in a market maker's day, with numbers
  contributes: L('<p>…</p>', '<p>…</p>'), // 2–4 sentences: how this level's idea answers it, with one small calculation
  later: L('<p>…</p>', '<p>…</p>'),       // 1–3 sentences: where it comes back (e.g. "Prozesse 8" / "Processes 8") and in the final model
  tasks: [rng => task, rng => task, rng => task]  // 2–3 market-making tasks, same format as practice tasks
});
```

The `tasks` are generators exactly like practice tasks (random parameters,
`prompt`, `answer`, `tol`, `hints`, `solution`, `mistakes`, or a choice task).
Each one puts a market maker in a concrete situation and solves it with this
level's tool – the situation from the text, with new numbers. Order them from
a direct application to a small decision ("Which quote distance would you
choose?", "Should you widen the spread?"). At most one choice task. The page
offers "New numbers", so every generator must give a sensible task for any
seed.

Rules: about 120–180 words in total per language; reuse the level's own
examples and notation and introduce nothing the level has not taught; name
model assumptions honestly ("vereinfacht", "im Modell"); no claims about real
markets that are not standard textbook knowledge. The links together form one
story, from the toolkit to the Avellaneda–Stoikov model: an outlook in
Prozesse 8, derived in Märkte 8, where the thread ends
([MARKET_MAKING.md](MARKET_MAKING.md) fixes the story level by level).

## Interview problems

Open, multi-step problems in the style of a trading interview: posed as an
interviewer would pose them, self-contained, solvable on paper with what the
level and its "Assumes" levels taught, and with a clean answer. They are
static (no random parameters). Each level gets three or four, rising in
difficulty. The problems of Werkzeuge, Wahrscheinlichkeit and Prozesse live in
`app/js/interview/<area>.js` (one file per area, a `registerInterview` call
per level); a level of Statistik und Märkte registers its three at the end of
its own level file.

```js
SL.registerInterview('wahrscheinlichkeit', 4, [{
  id: 'w4-i1',                 // <lesson prefix><level>-i<k>, unique in the course
  title: L('…', '…'),          // plain text (no TeX, no HTML), at most 60 characters
  difficulty: 2,               // 1 warm-up, 2 standard, 3 hard; never falling within a level
  tags: ['recursion'],         // one to three of: counting, conditional, bayes, expectation, linearity,
                               // recursion, symmetry, variance, distribution, markov, martingale,
                               // brownian, estimation, market-making, calculus, statistics, options
  prompt: L('<p>…</p>', '<p>…</p>'),   // as an interviewer would pose it
  answer: 14, tol: { abs: 0.01, rel: 0 }, percentHint: false,   // checked like a practice task
  // or a choice problem: type: 'choice', options: [{ value, label, why }], answer
  unit: L('…', '…'),           // optional
  answerText: L('…', '…'),     // optional, e.g. '14 Würfe' / '14 flips'
  mistakes: [{ value: 8, message: L('…', '…') }],   // typical wrong answers (numeric problems only)
  hints: [L('…', '…'), L('…', '…'), L('…', '…')],  // two or three, from a nudge to the key idea; never the answer
  steps: [L('…', '…'), /* … */],                    // two to five key steps of a good solution, one sentence each
  solution: L('<p>…</p>', '<p>…</p>'),              // the worked solution
  followUps: [{ q: L('…', '…'), a: L('…', '…') }]  // one to three follow-up questions with model answers
}]);
```

- A problem is checked exactly like a practice task (`SL.ui.isCorrect` for a
  number, the option's `value` for a choice), so everything the card
  reference says about `tol`, `mistakes` and `percentHint` of a `number` card
  holds here too. A wrong option of a choice problem needs a `why`.
- `steps` are the interviewer's checklist: what a good solution must contain,
  in order. `followUps` are a variation, a generalisation, an edge case or a
  "what changes if …", each with a model answer.
- Good problems reward a method (recursion over states, linearity with
  indicators, symmetry, conditioning on the first step, small cases first).
  Use market-making settings where they fit ("what is it worth, and what
  would you bid?").
- Do not copy problems verbatim from books or websites; classic problem types
  with your own wording and numbers are fine.
- Verify every answer a second, independent way (exact enumeration or a
  simulation) in a scratch script kept outside the repository.

Check them with

```powershell
node --test --test-name-pattern="interview" app/tests/
```

(`"interview problems of wahrscheinlichkeit-4"` for one level). The tests in
`app/tests/interview.test.js` check every registered problem in German and
English: the id pattern and its uniqueness, title, difficulty and tags, a
finite numeric answer that is accepted exactly and rounded to three
significant digits, that no listed mistake is accepted, that a choice answer
is among the options, the numbers of hints, steps and follow-ups, three or
four problems per level in rising difficulty, that German and English differ
only in their texts, and that no German is left in the English texts.

## Language

- Every visible string is a pair `L('Deutsch', 'English')`, including option
  labels, `why`, hints, mistakes, `answerText`, slider labels and formats,
  chart labels, legends and button labels. German uses "du"; English uses
  "you" and British spelling (modelling, behaviour, centre, practise as a verb).
- Answer boxes show maths keys (xʸ, x², a/b, √, eˣ, ln, π, brackets, ·, −)
  only when the worked solution, hints or explanation use them. Set
  `keys: ['pow', 'frac', …]` on a number card or task to choose them yourself,
  or `keys: false` for none.
- The middle dot `·` (and `\cdot`) means multiplication only. Separate list
  items and the parts of a widget readout with a semicolon (`1 → 4; 2 → 5`,
  `0,40; 0,35; 0,25`, `h = 0,1; Steigung 2,05`), never with `·`.
- Numbers: use `tex(x)` inside TeX and `num(x)`/`pct(x)` in text for computed
  values; they follow the language. Hand-written German decimals in TeX are
  `0{,}5`, English `0.5`. English percentages: `5%`; German: `5 %`.
- Coins: store sequences as K/Z; display letters with `W.coinLetter(c)` (H/T in English).
- References to other levels use the area's short name in the language of
  the text: "Werkzeuge 4", "Wahrscheinlichkeit 6", "Prozesse 8", "Märkte 5" in
  German; "Toolkit 4", "Probability 6", "Processes 8", "Markets 5" in English.
  An umlaut in an English text fails the tests.
- Use the glossary below for recurring terms and keep them consistent.

| German | English | German | English |
|---|---|---|---|
| Ergebnisraum | sample space | Ankunft, Ankünfte | arrival(s) |
| Ergebnis / Ereignis | outcome / event | Zwischenankunftszeit | inter-arrival time |
| Gegenereignis | complement | Wartezeit | waiting time |
| Schnitt / Vereinigung | intersection / union | Zählprozess | counting process |
| disjunkt | disjoint | Zuwächse (unabhängig, stationär) | increments (independent, stationary) |
| bedingte Wahrscheinlichkeit | conditional probability | Gedächtnislosigkeit | memorylessness |
| Zufallsvariable | random variable | Überlagerung / Ausdünnung | superposition / thinning |
| Erwartungswert | expected value, expectation | Markov-Kette | Markov chain |
| Varianz / Standardabweichung | variance / standard deviation | Übergangsmatrix | transition matrix |
| Verteilungsfunktion | distribution function (CDF) | stationäre Verteilung | stationary distribution |
| Dichte | density | Irrfahrt | random walk |
| Gesetz der großen Zahlen | law of large numbers | Martingal | martingale |
| zentraler Grenzwertsatz | central limit theorem | Stoppzeit | stopping time |
| Konfidenzintervall | confidence interval | Brownsche Bewegung | Brownian motion |
| Würfel | die (plural dice) | quadratische Variation | quadratic variation |
| Augensumme | sum of the dice | Drift / Diffusion | drift / diffusion |
| Kopf / Zahl | heads / tails | Ableitung / Integral | derivative / integral |
| Marktorder / Limit-Order | market order / limit order | Stammfunktion | antiderivative |
| Orderbuch / Mittelkurs | order book / mid-price | Binomialkoeffizient | binomial coefficient |
| Fill / Quote / Inventar | fill / quote / inventory | Ziehen mit/ohne Zurücklegen | drawing with/without replacement |

Terms of the area Statistik und Märkte:

| German | English | German | English |
|---|---|---|---|
| Schätzer | estimator | Rendite / Log-Rendite | return / log return |
| Standardfehler | standard error | Autokorrelation | autocorrelation |
| Verzerrung | bias | realisierte Volatilität | realised volatility |
| erwartungstreu | unbiased | Itô-Integral / Itô-Formel | Itô integral / Itô's formula |
| Likelihood | likelihood | geometrische Brownsche Bewegung | geometric Brownian motion |
| Nullhypothese | null hypothesis | Call / Put | call / put |
| p-Wert | p-value | Ausübungspreis / Laufzeit | strike / expiry |
| Signifikanzniveau | significance level | Put-Call-Parität | put–call parity |
| Fehler 1. Art / 2. Art | type I / type II error | risikoneutral | risk-neutral |
| Teststärke | power | Reservationspreis | reservation price |
| Regression / Steigung / Achsenabschnitt | regression / slope / intercept | Risikoaversion | risk aversion |
| Residuum | residual | | |

## Mathematical correctness

- Compute every answer and every number shown in an explanation from the same
  code expression, rather than typing results by hand.
- Check every explanation against its answer. Check that `mistakes` values
  really differ from the answer.
- Keep probabilities and parameters in ranges where answers are well
  conditioned (no answers that round to 0 at three significant digits).

## Features

Whatever is not a level – mixed review, the interview pages, the
market-making game, the trainers – is a feature: one or more files in
`app/js/features/`, its styles in `app/css/<name>.css`, its tests in
`app/tests/<name>.test.js`. A feature only adds its own files and hooks into
the app through the extension points below; it does not edit a shared file.

**Discovery.** Every `.js` file in `app/js/features/` and `app/js/interview/`
and every `.css` file in `app/css/` gets its tag in `app/index.html` from
`node scripts/sync_content_scripts.js` (run it after adding or removing a
file; `--check` only reports). Load order: styles after `styles.css`; levels,
then interview files, before `player.js`; features after `levels.js` and
`tutor-panel.js` and before `app.js`; inside a folder alphabetically. The test
loader (`app/tests/helpers.js`) reads the same folders.

**A feature file must load without a DOM.** The tests run every file in a
bare Node context: there is no `document`, no `location`, no `navigator`, no
`setTimeout`, and `window` is just the global object. While the file loads it
may only define and register things. Touch `document`, timers and other
browser objects inside functions the browser calls later (`render`, event
handlers). Keep calculations in pure functions next to them, so they can be
tested.

**No dependence on other feature files.** Features load in alphabetical order
and may be missing. Look things up on `SL` at the time a function runs, never
while the file loads, and read another feature's stored data with
`SL.store.extra(key)` rather than calling its code.

| Extension point | What it does |
|---|---|
| `SL.registerRoute(kind, { render(el, id, sub, rest), title?, nav?, player? })` | A page at `#/<kind>/<id>/<sub>`. `render` may return `false` (unknown address: the home page is shown) or a function that is called once when the page is left (stop timers, remove listeners on `document`). `nav` marks a link of the top navigation: `'training'` (default), `'home'`, or `'kurs'` or an area id (both mark "Kurs"). |
| `SL.registerTool({ id, order, title, blurb, href, mark?, status?() })` | A card in the "Training" section of the home page (title and status only) and on `#/training` (with the blurb); the section and the "Training" link appear with the first tool. The status of the tool `mix` also feeds the "Today" card of the home page. |
| `SL.registerLevelExtra(level => node)` | Extra nodes on the level path, folded with level practice and the level test under "Vertiefen (freiwillig)": `null`, one node or a list of `{ href, icon, title, meta, state?, order? }`, `state` being `'extra'`, `'open'`, `'done'` or `'locked'`. The group's summary lists the titles, so keep them short. |
| `SL.store.extra(key, makeDefault)` | The feature's persistent object, part of the stored progress (export, import, reset). Without `makeDefault` it only looks. Call `SL.store.save()` after changing it. Features never touch `localStorage`. |
| `SL.tutor.activityContext({ where, title, description, state, unlocked, reference, assessment?, reason? })` | What the tutor sees of a page that is neither a card nor a task; `reference` reaches it only once `unlocked`. |
| task meta `assessment: true` (and `assessed: true`) | In `SL.ui.taskCard(task, { tutor: { label, meta } })`: the tutor stays off until the task is solved or its solution opened, then discusses openly. `assessed: true` (the counted attempt is in) lets it guide before that, still without the answer key. |
| `SL.tutor.registerMode(id, text)` | Names a feature's kind of task or page in the tutor's request. |
| `SL.registerInterview(areaId, n, problems)`, `SL.interviewProblems(level)`, `SL.locateInterview(id)` | The interview problem bank (above). |

The comments in `app/js/core/registry.js`, `app/js/core/store.js` and
`app/js/tutor.js` give every field. For the rest a feature uses what the
levels use: `SL.ui` (`h`, `button`, `callout`, `breadcrumb`, `progressBar`,
`taskCard`, `typeset`, …), `SL.Chart`, `SL.random`, `SL.stats`, `SL.fmt`,
`SL.app.route()` to redraw the current page and `SL.store.logActivity()` for
the daily streak.

**A stored record needs a merge rule.** Served by the helper, the progress
lives in a file, and two copies of it (two computers, an old tab, the copy
opened as a file) are merged by `merge()` in `app/js/core/store.js`. How the
record of a feature is merged is set in the table `EXTRAS` in that file, one
entry per key of `SL.store.extra`, built from the rules defined just above
it: `either` (true on either side stays true), `higher` (best scores),
`added` (counters: the common base plus what each side added), `newer` (the
side that saved last), `filled`, `firstTry`, `laterDay`, `largerBy(key)`,
`log(cap)` (a list of finished rounds), `fields({ … }, rest)` (field by
field) and `each(rule)` (every entry of a map). A key without an entry is
merged as a whole: when both copies changed it, the side that saved last
wins and what the other copy recorded – rounds played, counts, solved
problems – is lost. So a feature that stores a record with
`SL.store.extra(...)`, or adds a field to one, adds its rule to `EXTRAS` in
the same change (working under `docs/upgrade/PLAN.md`, ask for it under
"Requests"), for example the rule of the mixed review:

```js
review: fields({ levels: each(largerBy('last')), sessions: added, finished: largerBy('day'), session: newer }),
```

and covers it in the test `merge: the records of every feature (extras)` in
`app/tests/progress.test.js`.

**The tutor's button.** There is exactly one visible way to the tutor for the
thing the learner works on, and it never covers the page. A page in the
player's layout builds its bar with `SL.player.bottomBar(back, main)`; the
button then sits in that bar, beside the main button. A focus target that
brings its own button on the page names it as `entry` (task cards from
`SL.ui.taskCard` do this themselves; the interview page passes its "Open the
interviewer"); the floating button then stays hidden. Otherwise the button
floats in the corner and the page keeps room free for it at the bottom.

Rules for a feature's page: every text a pair `SL.L('Deutsch', 'English')`;
colours only from the tokens in `app/styles.css`, so both themes work; usable
at 320 px width; class names start with the feature's name (`.market-…`), so
two features never style each other; the rule "no answer key for the tutor
before solved or revealed" holds for whatever a feature shows.

## Checks before you finish

```powershell
node --test --test-name-pattern="<your level id or lesson prefix>" app/tests/
```

For example `--test-name-pattern="werkzeuge-1|wz1-"`. The tests check that the
file loads in German and English, every card is well-formed (answers among
the options, select events non-empty, rounded answers accepted, typical
mistakes not accepted), each lesson has 8–14 cards with a `noHelp` card and
mostly graded cards, the level has at least five lessons and three practice
generators per difficulty, and that the English texts contain no German
(umlauts, common German words, `{,}`, K/Z coin letters, missing translations).
Run the full suite once at the end as well: `node --test app/tests/` (failures
in other levels may come from other authors working in parallel). It takes
two to three minutes. A test that says `app/index.html` is out of date means
a file was added or removed without `node scripts/sync_content_scripts.js`.

New test files start from `app/tests/helpers.js`:

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, checkTask, assertEnglish, taskTexts } = require('./helpers.js');

const SL = loadApp('de');   // the whole app in a fresh context, without a browser
const EN = loadApp('en');
```

`loadApp(lang, { stored, skip })` takes stored progress to start from and a
filter for files to leave out. `checkTask(SL, task, where)` is the check every
practice task gets, `assertEnglish(strings, where)` the check for German left
in English texts. Values created inside the app belong to another JavaScript
realm: compare lists with `assert.deepEqual(Array.from(list), […])`.

### Checking a page in the browser

`scripts/browser.js` drives headless Microsoft Edge. From the command line it
is a smoke check of one route (exit code 1 if the page logged an error or the
route is unknown):

```powershell
node scripts/browser.js bereich/maerkte --lang en --width 360 --shot $env:TEMP\area.png
```

Write the route without its leading `#/` (Git Bash would turn `#/…` into a
file path). In a script it gives the page into your hands:

```js
const { openBrowser } = require('./scripts/browser.js');   // from the project root; else an absolute path
const b = await openBrowser({ lang: 'en', width: 1280, height: 900 });   // also: theme, progress, baseUrl
try {
  await b.goto('#/uebung/wahrscheinlichkeit-1');
  await b.type('.answer-input', '1/2');
  await b.click('.btn', { text: 'Check' });
  console.log(await b.text('.task-feedback'));
  await b.setViewport(360, 780);
  await b.goto('#/uebung/wahrscheinlichkeit-1');            // draw again at the new width
  await b.screenshot(require('node:path').join(require('node:os').tmpdir(), 'practice-360.png'), { fullPage: true });
  if (b.errors().length) throw new Error(JSON.stringify(b.errors()));
} finally {
  await b.close();
}
```

Methods: `goto(route, { reload? })`, `reload()`, `wait(ms)`,
`waitFor(selector | fn, { timeout? })`, `evaluate(fn | string, …args)`,
`click(selector, { text? })`, `type(selector, text, { clear?, enter? })`,
`press(key)`, `text(selector)`, `texts(selector)`, `count(selector)`,
`exists(selector)`, `screenshot(file, { fullPage? })`,
`setViewport(width, height)`, `errors()`, `clearErrors()`, `console()`,
`close()`. Things to know:

- Language and progress are read when the page loads. Pass them to
  `openBrowser` (`lang`, `theme`, `progress: { cards, levels, extras, … }`);
  they are written to `localStorage` before the first load. `goto` afterwards
  only changes the address, as a click on a link does.
- `errors()` returns console errors, uncaught exceptions and failed loads of
  the app's own files. A check is clean when it is empty.
- Opened from `file://` the tutor has no helper and says so in its panel;
  that is not an error. For a real exchange start the helper and pass
  `baseUrl: 'http://localhost:8787/app/'`.
- Each run starts its own Edge with its own profile folder under the temp
  folder and removes both in `close()`, so runs in parallel do not disturb
  each other. Always close in a `finally`.
- Keep screenshots and scratch scripts outside the repository.
