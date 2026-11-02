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
  `werkzeuge-1.js`, `wahrscheinlichkeit-2.js`, `prozesse-4.js`.
- Lesson ids: `<prefix><n>-<slug>`, prefix `wz` (Werkzeuge), `w`
  (Wahrscheinlichkeit), `sp` (Stochastische Prozesse); slugs as in the
  syllabus, for example `wz1-funktionen`, `w2-formel`, `sp4-matrix`.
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
story, from the toolkit to the Avellaneda–Stoikov model in Prozesse 8.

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

## Mathematical correctness

- Compute every answer and every number shown in an explanation from the same
  code expression, rather than typing results by hand.
- Check every explanation against its answer. Check that `mistakes` values
  really differ from the answer.
- Keep probabilities and parameters in ranges where answers are well
  conditioned (no answers that round to 0 at three significant digits).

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
in other levels may come from other authors working in parallel).
