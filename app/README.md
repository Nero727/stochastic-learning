# Stochastic Learning app

An interactive, bilingual (German/English) learning app for the
[preparation curriculum](../00_Math_Fundamentals/README.md), built after
Brilliant's course model: small steps, an interaction on every screen,
intuition before formulas.

## Structure of the course

Three areas with eight levels each. A level has five to six lessons; a lesson
is a sequence of 10–13 short **cards**.

| Area | Levels | Status |
|---|---|---|
| Mathematische Werkzeuge | Exponential function, logarithms, sums, derivatives, integrals, combinatorics, vectors and matrices | planned |
| Wahrscheinlichkeit | Events → conditioning → Bayes → random variables → variance → continuous distributions → several variables → limit theorems | **Level 1 complete** (5 lessons, 57 cards); levels 2–8 planned |
| Stochastische Prozesse | Poisson ×3 → Markov chains ×2 → random walks and martingales → Brownian motion → SDEs | Levels 1–3: the five original Poisson lessons (five-phase format); levels 4–8 planned |

Every level maps to a week of the eight-week plan; the home page shows the
mapping. Planned levels list their lessons on the area page.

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
  two wrong move down.
- *Level-Test*: ten tasks (3/4/3 by stage), passed with eight. For a locked
  level it works as a placement test that skips the level.
- Progress distinguishes "independently at the first attempt" from "with help
  or at a second attempt"; a daily streak counts consecutive learning days.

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
- Engine and model are chosen with ⚙ in the tutor panel (default: Claude Code
  with Opus; Codex with GPT-6-Astra). Larger models use more of the plan.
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
  js/tutor.js                    tutor logic: question focus, what the tutor may see, policy, prompt, reply formatting
  js/tutor-panel.js              tutor chat panel; talks to the local helper
  js/curriculum.js               weeks, PDFs, working standard, the five-phase lesson registry
  js/course.js                   areas, levels, planned lessons, card-lesson registry, unlock rules
  js/widgets.js                  coin flipper, dice grid, Venn diagram, tables, repeated trials
  js/player.js                   card player, lesson end screen, review of missed cards
  js/levels.js                   area page with level path, level practice, level test
  js/app.js                      router, home page, views of the five-phase lessons
  js/content/wahrscheinlichkeit-1.js   Wahrscheinlichkeit level 1: lessons and practice tasks
  js/lessons/poisson-*.js        the five original Poisson lessons (five-phase format)
  tests/core.test.js             Node tests for maths, content, course logic and the tutor
../helper/tutor-helper.js        local tutor helper: serves the project, forwards questions to Claude Code or Codex
../start-tutor.cmd               starts the helper and opens the app
```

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
`SL.registerPractice(area, level, [{ difficulty: 1 | 2 | 3, gen: rng => task }])`,
where a task is `{ prompt, answer, tol?, hints, solution, mistakes? }` or a
choice task with `type: 'choice'` and `options`. Numeric answers within 1 %
(or 0.0001 absolute) count as correct.

To add content: put a file into `js/content/`, add its `<script>` tag to
`index.html` before `js/player.js`, and list it in `SCRIPTS` in
`tests/core.test.js`.

## Tests

```powershell
node --test app/tests/
```

The suite loads the app twice, in German and in English. It checks the
answer parser, distributions, confidence intervals and simulators. It also checks every exercise generator and apply scenario across
hundreds of seeds, every card of every card lesson (answers among the
options, select events non-empty, rounded answers accepted, typical mistakes
not accepted), the three-stage practice pool, the unlock rules, the review
queue, the streak, and that stored progress records keep their identity. The
tutor tests check that no card or generated task shows its answer, unshown
feedback, hints or solution to the tutor before it is solved, the policy,
the request text, reply escaping, and the helper's request and path checks. For
English it scans every lesson text, generated task and scenario for umlauts,
common German words, German decimal commas in TeX and missing translations.
