# Stochastic Learning app

An interactive, bilingual (German/English) learning app for the
[preparation curriculum](../00_Math_Fundamentals/README.md), built after
Brilliant's course model: small steps, an interaction on every screen,
intuition before formulas.

## Structure of the course

Four areas with eight levels each. The first three are complete: 123 lessons
with 1,446 cards (1,198 of them graded) and 310 generators for practice and
test tasks. The fourth, Statistik und Märkte, extends the plan by weeks 9–12;
each of its levels is shown as planned until its file exists. A level has
five or six lessons; a lesson is a sequence of about a dozen short **cards**.

| Area | Levels | Lessons · cards |
|---|---|---|
| Mathematische Werkzeuge | Functions and the exponential → logarithms → sums and series → derivatives → integrals → combinatorics → vectors and matrices → matrices in action | 40 · 476 |
| Wahrscheinlichkeit | Chance and events → conditioning → Bayes → random variables → variance and discrete distributions → continuous distributions → several random variables → limit theorems and the bootstrap | 43 · 500 |
| Stochastische Prozesse | Poisson: counting → waiting times → merging, estimating, testing → Markov chains: transitions → long-run behaviour → random walks and martingales → Brownian motion → SDEs and simulation | 40 · 470 |
| Statistik und Märkte | Estimation → hypothesis tests → regression → time series and backtests → Itô calculus → geometric Brownian motion → options and Black–Scholes → optimal market making | planned |

Every level maps to a week of the eight-week plan or of its extension (weeks
9–12), and the home page suggests
the next lesson in that order: the toolkit of week 1 comes first. Levels that
build on another area show *Empfohlen vorher* (*Recommended first*) with
links. The five original Poisson lessons (five-phase format) remain in
Prozesse 1–3 as optional deep dives.

**Inside a lesson** each card carries one idea and one interaction: a
prediction (every answer counts), a multiple-choice question, a number or
fraction, cells to mark in a 6×6 dice grid, an estimate on a slider, or a
simulation that must be tried before continuing. After an answer the card
explains why. A wrong answer gets option-specific feedback, often a smaller
intermediate question, and the solution on request. Each lesson ends with
cards marked *Ohne Hilfe* (no hints; the solution only after two attempts).

**Around the lessons**

- Level path with unlocking: lessons and levels open in order;
  *Trotzdem starten* overrides a lock.
- *Fehler wiederholen*: graded cards that were wrong at the first attempt or
  needed help come back until they are solved cleanly.
- *Level-Übung*: generated tasks in three stages; two right in a row move up,
  two wrong move down. It is optional and has no end; three right in a row on
  stage 3 are its finish line.
- *Level-Test*: ten tasks (3/4/3 by stage), passed with eight. It is optional
  too: a level is complete once its lessons are done. For a locked level it
  works as a placement test that skips the level.
- A way onward on every screen that ends something (lesson end, *Wozu?*,
  practice, test result): *Weiter: …* leads to the next lesson in the order of
  the weekly plan, also into the next level or area; practice and test are
  offered beside it as optional.
- Progress distinguishes "independently at the first attempt" from "with help
  or at a second attempt"; a daily streak counts consecutive learning days.
- *Wozu?* (*What for?*): every level ends with a short link to market making –
  a situation from a market maker's day, what the level adds, and where it
  comes back. It opens after the level's last lesson, sits on the level path
  and is collected at `#/wozu` as one common thread up to Avellaneda–Stoikov
  (story line in [docs/MARKET_MAKING.md](../docs/MARKET_MAKING.md)).

## Running it

Open `app/index.html` in a browser, for example by double-clicking it. No
installation or build step is needed.

Alternatively, serve the **project root** so that the PDF links
(`../00_Math_Fundamentals/…`) resolve:

```powershell
python -m http.server 8000
# then open http://localhost:8000/app/
```

Formulas are typeset with KaTeX from the jsDelivr CDN. Without an internet
connection everything else works and formulas appear as TeX source.

Progress is stored in the browser's `localStorage`. Use *Fortschritt
exportieren / importieren* (*Export / import progress*) in the footer to back
it up or move it.

## AI tutor

The *Tutor fragen* (*Ask the tutor*) button opens a chat about the question
you are on. The tutor sees the question, your attempts, the feedback and hints
the app has shown, and whether you solved it. It guides you towards the
solution instead of giving it away. The correct answer and the authored
explanation reach it only after you have solved the question or opened its
solution; from then on it explains openly.

- It is off during the level test and placement test until every task is
  answered, and on unsolved *Ohne Hilfe* cards until the second wrong attempt.
- A tutor reply before the question is solved counts like a hint: the card
  goes to *Fehler wiederholen*, and in level practice the task counts as
  solved but does not raise the stage.
- On a *Wozu?* page the tutor discusses the text openly; once you work on one
  of its market-making tasks, that task is in focus and the usual rules apply.

The tutor needs the local helper, which answers through the Claude Code or
Codex command-line tool, so replies come out of your Claude or ChatGPT plan
(no API key, no separate bill). Start it by double-clicking `start-tutor.cmd`
in the project folder, or run `node helper/tutor-helper.js --open`. It serves
the app at <http://localhost:8787/app/>; the tutor only works there, not from
`file://`. Keep the window open while you study.

- Requirements: Node.js, and Claude Code or Codex installed and logged in.
  The helper finds them on the `PATH` or inside the VS Code extensions;
  `TUTOR_CLAUDE` / `TUTOR_CODEX` point it at another copy, `TUTOR_PORT`
  changes the port.
- Engine and model are shown at the top of the tutor panel; **Choose AI**
  (German: **KI wählen**) hides or shows them (default: Claude Code
  with Opus; Codex with GPT-6-Astra). Larger models use more of the plan.
- If Claude runs out of usage, choose **Codex** under **Answers via**
  (German: **Antwortet über**). After a failed Claude request, **Retry with
  Codex** switches and resends the question in one click. The conversation
  stays intact and the choice is remembered for future questions and visits.
- The tools run without any tools of their own, in an empty folder, without
  saved sessions. API keys in the environment are removed so the plan, not
  pay-per-use billing, is charged.
- The helper only accepts tutor requests from the app it serves
  (Host, Origin and JSON checks) and only listens on `127.0.0.1`.
- Conversations live in the page and are gone after a reload; nothing is
  stored besides the engine and model choice.

## Languages

The app is bilingual. The **EN/DE** button in the top bar switches between
German and English; on the first visit the browser language decides. The
choice is stored with the progress, and switching reloads the page at the
same address. Lesson ids and progress do not depend on the language.

Every visible text is written as a pair, `SL.L('Deutsch', 'English')`
(`js/core/i18n.js`). Content is evaluated once per page load, which is why
switching reloads. Numbers follow the language (`0,5` / `0.5`) through
`SL.fmt`. Coin sequences are stored as K/Z and shown as H/T in English
(`SL.widgets.coinLetter`). Static texts in `index.html` carry their English
version in `data-en` attributes.

## Files

```text
app/
  index.html                     page shell; loads all scripts in order
  styles.css                     design tokens (light and dark), layout, components
  js/core/random.js              seeded RNG; Poisson, inhomogeneous, Hawkes and gamma-renewal simulators
  js/core/stats.js               moments, distributions, rate intervals
  js/core/expr.js                safe evaluator for typed answers ("6/36", "5 %", "1-exp(-1,5)")
  js/core/ui.js                  DOM helpers, German number formatting, controls, exercise cards
  js/core/charts.js              small SVG chart helper and arrival timelines
  js/core/store.js               progress in localStorage, streak, JSON export and import
  js/core/i18n.js                language choice (German/English) and the L('…', '…') helper
  js/core/registry.js            extension points for features: pages (routes), training tools, extra nodes on the level path
  js/tutor.js                    tutor logic: question focus, what the tutor may see, policy, prompt, reply formatting
  js/tutor-panel.js              tutor chat panel; talks to the local helper
  js/curriculum.js               weeks, PDFs, working standard, the five-phase lesson registry
  js/course.js                   areas, levels, planned lessons, card-lesson registry, unlock rules
  js/widgets.js                  coin flipper, dice grid, Venn diagram, tables, repeated trials
  js/player.js                   card player, lesson end screen, review of missed cards
  js/levels.js                   area page with level path, level practice, level test, market-making links
  js/app.js                      router, home page, training hub, views of the five-phase lessons
  js/content/<area>-<n>.js       one file per level (werkzeuge-, wahrscheinlichkeit-, prozesse-, maerkte-1…8):
                                 card lessons, their widgets, the practice tasks and the market-making link
  js/interview/<area>.js         interview problems for the levels of an area
  js/features/*.js               pages and tools beside the levels; each registers itself (see below)
  css/*.css                      styles of the features
  js/lessons/poisson-*.js        the five original Poisson lessons (five-phase format, optional deep dives)
  tests/helpers.js               loads the app for tests without a browser; shared checks
  tests/core.test.js             Node tests for maths, content, course logic, the extension points and the tutor
  tests/interview.test.js        structural checks for every interview problem
../scripts/sync_content_scripts.js   writes the tags for content, interview, feature and style files into index.html
../scripts/browser.js            drives headless Microsoft Edge for checks of a page in a real browser
../helper/tutor-helper.js        local tutor helper: serves the project, forwards questions to Claude Code or Codex
../start-tutor.cmd               starts the helper and opens the app
```

Pages and tools beside the levels are **features**. A feature adds files to
`js/features/` (and `css/`) and hooks into the app through a few extension
points: `SL.registerRoute` for a page, `SL.registerTool` for a card in the
*Training* section of the home page and on `#/training`,
`SL.registerLevelExtra` for a node on the level path, `SL.store.extra` for
its stored data and `SL.tutor.activityContext` for what the tutor sees of its
page. [docs/AUTHORING.md](../docs/AUTHORING.md#features) describes them.

The scripts are plain browser scripts sharing one `window.SL` namespace, so
the app also runs from `file://`, where ES modules would be blocked.

## Writing a card lesson

```js
const L = SL.L;
SL.registerCardLesson({
  id: 'w2-bedingt', area: 'wahrscheinlichkeit', level: 2, order: 1,
  title: L('Den Ergebnisraum einschränken', 'Narrowing the sample space'), minutes: 10,
  cards: [ /* … */ ]
});
```

Write every visible text in both languages with `L(…, …)`; the English test
fails on missing translations and on German left in English texts. Card
fields (TeX inside `\( \)` and `\[ \]`):

| Type | Fields |
|---|---|
| `info` | `title?`, `body`, `widget?(el, api)` |
| `predict` | `body`, `options: [{ value, label, why? }]`, `explain` – every answer is accepted |
| `choice` | `body`, `options: [{ value, label, why? }]`, `answer`, `explain`, `layout: 'grid'?` |
| `number` | `body`, `answer`, `tol?`, `unit?`, `answerText?`, `mistakes: [{ value, message }]?`, `explain` |
| `select` | `body`, `answer(r, c) → bool` on the 6×6 dice grid, `cellLabel: 'pair' \| 'sum' \| 'none'`, `explain` |
| `estimate` | `body`, `slider: { label, min, max, step, value, format }`, `feedback(value) → html` |
| `sim` | `body`, `widget(el, api)` that calls `api.done()` once tried, `explain` |

Any question card may add `hint`, `scaffold: { body, options, answer, explain }`
(shown after the first wrong answer) or `noHelp: true`. Practice and test
tasks for a level are registered with
`SL.registerPractice(area, level, [{ difficulty: 1 | 2 | 3, gen: rng => task }])`
and its market-making link with
`SL.registerBridge(area, level, { title, summary, situation, contributes, later })`,
where a task is `{ prompt, answer, tol?, hints, solution, mistakes? }` or a
choice task with `type: 'choice'` and `options`. Numeric answers within 1 %
(or 0.0001 absolute) count as correct. Unless the task sets its own `rel`, a
whole-number answer never accepts a neighbouring whole number, and an answer
strictly between 0 and 1 never accepts 0 or 1. An input closer to a diagnosed
mistake than to the answer counts as that mistake (`SL.ui.isCorrect`). Typed answers
may use thousands separators (`13 983 816`, `3.628.800`, `1.234,5`).

To add a level: write `js/content/<area>-<n>.js` following
[docs/AUTHORING.md](../docs/AUTHORING.md) and [docs/SYLLABUS.md](../docs/SYLLABUS.md),
then run `node scripts/sync_content_scripts.js` from the project root to add
its `<script>` tag to `index.html` (the same script lists the interview,
feature and style files). The tests pick up new files automatically.

## Tests

```powershell
node --test app/tests/
```

The suite loads the app twice, in German and in English. It checks the
answer parser, distributions, confidence intervals and simulators. It also checks every exercise generator and apply scenario across
hundreds of seeds, every card of every card lesson (answers among the
options, select events non-empty, rounded answers accepted, typical mistakes
not accepted), the three-stage practice pool, the unlock rules, the review
queue, the streak, and that stored progress records keep their identity. It
checks the extension points for features, every registered interview problem,
and that `index.html` lists every file of the discovered folders. The
tutor tests check that no card or generated task shows its answer, unshown
feedback, hints or solution to the tutor before it is solved, the policy,
the request text, reply escaping, and the helper's request and path checks. For
English it scans every lesson text, generated task and scenario for umlauts,
common German words, German decimal commas in TeX and missing translations.
