# Upgrade plan, November 2026: interview track, market game, mixed review, calibration, fourth area

This file is the shared brief for every agent working on the upgrade. Read the
sections that concern your package, plus "Ground rules" and "Extension points".

## Why

The owner studies with this app for a university lecture on stochastic
processes and now also for a quant position, with market making as the main
interest. A review against Jane Street's own interview guide
(`https://www.janestreet.com/static/pdfs/trading-interview.pdf`) found that the
course teaches the right foundations but lacks: open multi-step problems,
explaining one's reasoning, market-making games, calibrated estimates, review
of old material, statistics, and stochastic calculus with option pricing.

**Nothing is removed. Everything in this plan is added.** The 24 existing
levels, their lessons, tests and the lesson tutor stay as they are.

## Ground rules (every agent)

1. Work only in the upgrade checkout `C:\Stochastic_Learning_work` (branch
   `study-upgrade`). The owner studies with the copy in `C:\Stochastic_Learning`
   (branch `main`): never read test results from it, run servers in it or edit
   anything there. Other agents work in the upgrade checkout at the same time.
   Do **not** commit, push, stash, reset, switch branches, or revert or delete
   files you do not own.
2. Edit only the files your package owns (see "File ownership"). If you need a
   change in any other file, do not make it: describe it under "Requests" in
   your final report.
3. Style: plain browser scripts on one `window.SL` namespace, no build step,
   no dependencies, no ES modules, no network access, must run from `file://`.
   Every visible text is a pair `SL.L('Deutsch', 'English')` (German "du",
   British English). Must work at 320 px width, in light and dark theme (use
   the colour tokens in `app/styles.css`). Match the comment density and
   naming of the surrounding code.
4. Files under `app/js/features/`, `app/js/interview/` and `app/js/content/`
   must load in a Node `vm` context without a DOM: touch `document`, timers
   and other browser objects only inside functions that run in the browser.
   They must not depend on the load order of other feature files (look things
   up on `SL` when called). After adding, renaming or removing a file in
   these folders or in `app/css/`, run `node scripts/sync_content_scripts.js`.
5. Node is at `C:\Program Files\nodejs\node.exe` and may not be on `PATH`
   (PowerShell: `& "C:\Program Files\nodejs\node.exe" …`; Git Bash:
   `"/c/Program Files/nodejs/node.exe" …`). Tests: `node --test app/tests/`
   for everything (two to three minutes), `node --test app/tests/<your>.test.js`
   for your own file, `--test-name-pattern="…"` to filter. Everything you own
   must pass. A failure that names a file you do not own may come from an
   agent working in parallel: report it, do not fix it. The one exception:
   if a test says `app/index.html` is out of date, run the sync script.
6. Mathematics must be right. Compute every answer and every number shown in
   a solution from the same code expression. Verify each authored answer a
   second, independent way (exact enumeration or a Monte Carlo simulation) in
   a scratch script kept **outside** the repository (OS temp folder).
7. `docs/AUTHORING.md` is binding for card lessons, practice tasks,
   market-making links, interview problems and features.
8. Final report, at most 250 words: files written, how you verified (commands
   and results), open issues, and "Requests" for shared files.

## Extension points (built by the foundation package – final)

Everything in this section exists and is tested (`app/tests/core.test.js`,
`app/tests/interview.test.js`, and a run in the browser). The signatures are
final. The code comments in `app/js/core/registry.js`, `app/js/core/store.js`,
`app/js/tutor.js` and `app/js/course.js` say the same in more words;
`docs/AUTHORING.md` has the binding rules for levels, interview problems and
features.

In the examples `L` is `SL.L` and `h` is `SL.ui.h`.

### How a package plugs in

- **Folders are discovered.** Every `.js` file in `app/js/content/`,
  `app/js/interview/` and `app/js/features/` and every `.css` file in
  `app/css/` gets its tag in `app/index.html` from
  `node scripts/sync_content_scripts.js` (idempotent; `--check` only reports
  and exits with 1 if the page is out of date). Run it after adding, renaming
  or removing a file. Anyone may run it at any time; nobody edits
  `app/index.html` by hand. Other files in these folders (`.gitkeep`, notes)
  are ignored.
- **Load order:** `css/*` after `styles.css`; `content/*`, then `interview/*`,
  before `player.js`; `features/*` after `levels.js` and `tutor-panel.js` and
  before `app.js`; alphabetical inside a folder (so `market-view.js` loads
  *before* `market.js`). The test loader uses the same order and leaves out
  `tutor-panel.js` and `app.js`, which need a page.
- **Files load without a DOM.** In the tests there is no `document`, no
  `location`, no `navigator` and no `setTimeout`/`setInterval`; `window` is
  the bare global object. While a file loads it may only define and register.
  Browser objects are touched inside functions the browser calls later
  (`render`, event handlers). `SL.app` and `SL.tutorPanel` exist only in the
  browser.
- **Registration order never matters.** Everything registered is looked up
  when a page is drawn. In return, look things up on `SL` when your function
  runs, not while your file loads, and treat another feature as possibly
  absent.
- A wrong registration (unknown level, a name that is taken, a missing field)
  throws while the file loads, so it shows up at once as a failed
  `feature file … loads` test and as a console error in the browser.

### 1. Pages – `SL.registerRoute(kind, def)`

```js
SL.registerRoute(kind, { render(el, id, sub, rest), title?, nav?, player? })
SL.routeFor(kind)        // the registered def, or null
SL.app.route()           // browser only: draws the current address again, from scratch
```

- The page lives at `#/<kind>/<id>/<sub>/…`. `kind`: lower-case letters,
  digits and hyphens; each kind once; not one of the app's own (`bereich`,
  `kurs`, `l`, `wiederholen`, `uebung`, `test`, `wozu`, `lektion`, `modul`,
  `check`, `training`; `kurs` is the course overview the polish package
  added).
- `render(el, id, sub, rest)`: `el` is the emptied `<main>`. `id` and `sub`
  are the next two parts of the address, decoded, or `undefined`; `rest` is
  the list of all parts after the kind. Before `render` the router clears the
  tutor's focus; after it, it typesets TeX inside `el` and scrolls to the top
  (for content you add later call `SL.ui.typeset(node)` yourself).
- Return value of `render`: `false` means "this address does not exist" and
  the home page is shown instead. A function is called once when the page is
  left – also before the page is drawn again – to stop timers and remove
  listeners on `document` or `window`. Anything else is ignored. If `render`
  throws, the page shows a message and the error goes to the console.
- `title`: text for the browser tab, or `(id, sub) → text`.
- `nav`: which link of the top navigation is marked: `'training'` (default),
  `'home'`, `'kurs'` or an area id such as `'wahrscheinlichkeit'`; or
  `(id, sub) →` one of these. Since the polish package the navigation has
  three links, *Start* · *Kurs* · *Training* (on a phone behind a menu
  button); `'kurs'` and every area id mark *Kurs*. A page below *Kurs* that
  has a breadcrumb (area page, five-phase lesson, *Wozu?*, the interview
  problems of a level) starts it with *Kurs* (`#/kurs`), a training page
  with *Start* › *Training*; card lessons, practice and tests use the
  player's layout without one.
- `player`: `true` or `(id, sub) → bool` for the card player's layout (no
  footer, room for a fixed bar at the bottom).

```js
SL.registerRoute('sprint', {
  title: () => L('Zahlensprint', 'Number sprint'),
  render(el, id) {                                   // #/sprint or #/sprint/<id>
    el.appendChild(h('h1', null, L('Zahlensprint', 'Number sprint')));
    const timer = setInterval(() => tick(el), 1000);
    return () => clearInterval(timer);               // called when the page is left
  }
});
```

### 2. Training tools – `SL.registerTool(def)`

```js
SL.registerTool({ id, order, title, blurb, href, mark?, status?() })
SL.tools()               // all tools, sorted by order, then id
SL.toolStatus(tool)      // the status text or '', never throws
```

- A card in the "Training" section of the home page and on the hub page
  `#/training`. The section and the "Training" link in the top navigation
  appear with the first registered tool. Since the polish package the home
  page shows only title and status (the blurb is on `#/training`), and the
  status of the tool `mix` also feeds the home page's "Heute" / "Today" card.
- `id`: lower-case letters, digits, hyphens; unique. `order`: a number, cards
  are sorted ascending (the assigned values are in the table "Names" below).
  `title` and `blurb` (one sentence): plain text, no HTML or TeX. `href`: the
  tool's page, which must be a registered route (a test checks it). `mark`:
  one to three characters for the coloured tile (default: the first letter of
  the title).
- `status()`: optional, called every time the card is drawn; returns a short
  text ("3 Level fällig") or `null` for none. It runs on the home page of a
  learner who has never opened the tool, so it must work without stored data.

```js
SL.registerTool({
  id: 'mix', order: 10, href: '#/mix', mark: '↻',
  title: L('Gemischte Wiederholung', 'Mixed review'),
  blurb: L('Zehn Aufgaben quer durch alle Level, an denen du gearbeitet hast.', 'Ten tasks across every level you have worked on.'),
  status: () => { const n = dueLevels().length; return n ? n + L(' Level fällig', ' levels due') : null; }
});
```

### 3. Nodes on the level path – `SL.registerLevelExtra(fn)`

```js
SL.registerLevelExtra(fn)      // fn(level) → null | node | [node, …]
SL.levelExtras(level)          // what the area page draws: the nodes of all features, sorted
// node: { href, icon, title, meta, state?, order? }
```

- The area page asks `fn` for every level that has content, each time it is
  drawn. The tests ask it for every level, planned ones included, so it must
  cope with a level without lessons or problems. Return `null` when the level
  gets no node.
- `icon`: one character for the dot. `title`: text, TeX allowed. `meta`: the
  small line below. `state`: `'extra'` (default, dashed dot), `'open'`
  (filled dot in the accent colour), `'done'` (green dot) or `'locked'` (a
  lock instead of the icon). `order`: position among the extra nodes,
  ascending, default 100.
- The nodes follow "Level-Test" at the end of the path. A function that
  throws is logged to the console and left out.
- Since the polish package the optional part of a level is folded: level
  practice, the level test and every level extra (the interview problems,
  for example) sit inside the group "Vertiefen (freiwillig)" / "Go deeper
  (optional)" after the lessons, *Wozu?* and *Fehler wiederholen*
  (`pathPlan()` and `deeperGroup()` in `app/js/levels.js`). The group's
  summary lists the titles of its nodes, so keep `title` short. A locked
  level keeps its placement test outside the group, right after its lessons.

```js
SL.registerLevelExtra((level) => {
  const total = SL.interviewProblems(level).length;
  if (!total) return null;
  const solved = solvedCount(level);
  return { href: '#/interview/' + level.id, icon: '?', title: L('Interview-Aufgaben', 'Interview problems'),
    meta: solved + '/' + total + L(' gelöst', ' solved'), state: solved === total ? 'done' : 'extra' };
});
```

### 4. Persistent data – `SL.store.extra(key, makeDefault)`

```js
SL.store.extra(key, makeDefault)   // the feature's stored object; created from makeDefault() on first use
SL.store.extra(key)                // only looks: the stored object, or null – creates nothing
SL.store.save()                    // after every change
SL.store.logActivity()             // counts today for the daily streak
SL.store.dayKey(date?)             // 'YYYY-MM-DD' in local time, today by default
```

- One plain object per key, stored with the progress under `extras[key]` and
  so part of export, import and reset. It must survive `JSON.stringify`:
  numbers, strings, booleans, `null`, lists and plain objects. `key`:
  lower-case letters, digits, hyphens.
- Top-level fields missing from a stored object are filled in from
  `makeDefault()`, so a field added later reaches learners who already have
  data. The object keeps its identity between calls.
- Reset and import replace the whole state. Fetch the object inside your
  functions each time; never keep it in a variable while the file loads.
- Features never touch `localStorage`. Progress stored before the upgrade has
  no `extras` and loads as before.
- Since the polish package the progress can live in a file kept by the
  helper (`app/js/features/sync.js`, page `#/fortschritt`), and two copies of
  it are merged (`SL.store.merge` in `app/js/core/store.js`). Every key needs
  a merge rule in the table `EXTRAS` there; without one the record is merged
  as a whole and the side that saved last wins, so what the other copy
  recorded is lost. `docs/AUTHORING.md`, "Features", has the rules.

```js
const data = () => SL.store.extra('market', () => ({ best: {}, rounds: 0 }));
data().rounds += 1;
SL.store.save();
const interview = SL.store.extra('interview');   // another feature's record or null; no dependence on its code
```

### 5. Tutor – activity pages, assessed tasks, modes

```js
SL.tutor.activityContext({ where, title, description, state, unlocked, reference, assessment?, reason?, mode? })
SL.tutor.registerMode(id, text)
SL.tutor.setFocus(target)  SL.tutor.offerFocus(target)  SL.tutor.refresh()  SL.tutor.getFocus()
// target: { id, label, snapshot() → context, alive?() → bool, onHelp?(), soft?, role?, entry? }
// entry (polish): the target's own button on the page that opens the panel; the floating button then stays hidden
// task meta, in SL.ui.taskCard(task, { tutor: { label, meta: () => ({ mode, where, scenario?, assessment?, assessed? }) } })
```

**A page that is neither a card nor a task** gives the tutor its context with
`activityContext`:

- `where`: the place, e.g. `'Training › Market-making game'`. `title`: the
  page or round. `description`: what the page is and what the learner does.
  `state`: a list of short lines saying what the page shows right now – only
  what the learner can see. HTML is stripped, TeX stays. Write them in
  English (the model reads them, the learner does not); quoted content may be
  in the page's language.
- `unlocked`: `false` while something is still to be worked out – the tutor
  then guides without stating results the page has not shown; `true` once
  the page has shown them, or when there is nothing to protect.
- `reference`: what the tutor needs for an open discussion (fair values, the
  best choice, a debrief). **It is dropped unless `unlocked` is true**, so
  the rule "no answer key before solved or revealed" holds by construction.
- `assessment: true`: the tutor is off (the panel shows `reason`, or a
  default text) until `unlocked`.
- A tutor reply while the page is locked counts as help: the panel then
  calls the focus target's `onHelp`, if it has one.

```js
SL.tutor.setFocus({
  id: 'market:' + round.id, label: L('Market-Making-Spiel', 'Market-making game'), alive: () => page.isConnected,
  snapshot: () => SL.tutor.activityContext({
    where: 'Training › Market-making game › Making markets', title: 'Sum of two dice',
    description: 'The contract settles at the sum of two dice. The player sets a bid and an ask at most 2 apart.',
    state: ['Bid 6, ask 8', round.settled ? 'Settled at 9' : 'Not settled yet'],
    unlocked: round.settled, reference: 'Fair value 7. Expected profit of this quote: 0.42 per round.' })
});
```

Call `SL.tutor.refresh()` when the state changes (a quote, a settlement), so
an open panel follows. The router clears the focus on every page change.

**An assessed task** is a task card whose `meta` carries `assessment: true`:
the tutor stays off until the task is solved or its solution opened, and then
discusses openly with the reference answer. A page that counts only the first
attempt may add `assessed: true` once that attempt is in: the tutor then
guides as on a practice task, and the answer key still waits for "solved" or
"solution opened". Without the flag nothing changes.

```js
SL.ui.taskCard(task, {
  onCheck: (correct, firstTry) => { if (firstTry) record(correct); },
  onReveal: () => record(false),
  tutor: { label: L('Gemischte Wiederholung', 'Mixed review'),
    meta: () => ({ mode: 'mix', where: 'Mixed review › task 3 of 10', assessment: true, assessed: answered }) }
});
```

**Modes.** `mode` names the kind of task or page in the tutor's request. The
built-in ones are `lesson`, `review`, `practice`, `test`, `calculate`,
`apply`, `phase`, `bridge`, `mm` and `activity`. A feature adds its own once,
while its file loads; an unknown mode falls back to a general text.

```js
SL.tutor.registerMode('mix', 'mixed review: a task from an earlier level, brought back for spaced repetition');
```

The contexts have a `kind`: `'card'`, `'task'`, `'phase'` or `'activity'`.
`SL.tutor.policy(ctx)` → `{ available, unlocked, reason? }`,
`SL.tutor.countsAsHelp(ctx)`, `SL.tutor.describe(ctx)` and
`SL.tutor.buildRequest(ctx, history, message)` work for all of them. Package B
adds the interviewer on top of this in `tutor.js` without changing what cards,
tasks and activities get.

### 6. Interview problems – `SL.registerInterview(areaId, n, problems)`

```js
SL.registerInterview(areaId, n, problems)   // appends to level n (1…8) of the area; throws for an unknown level
SL.interviewProblems(level)                 // level object or level id → a copy of the list, [] if none
SL.locateInterview(problemId)               // { problem, level, index } or null
```

- Schema: "Interview problem schema" below. Area ids and id prefixes:
  `werkzeuge` → `wz`, `wahrscheinlichkeit` → `w`, `prozesse` → `sp`,
  `maerkte` → `m` (also available as `SL.areaById(id).prefix`).
- `app/js/interview/*.js` load after all level files; a level file of the new
  area calls `registerInterview` at its own end. Either way the problems are
  there when a page is drawn.
- A problem has the fields of a practice task, so it can be checked the same
  way and even handed to `SL.ui.taskCard`.

```js
SL.registerInterview('wahrscheinlichkeit', 4, [{ id: 'w4-i1', /* … schema … */ }]);
const problems = SL.interviewProblems('wahrscheinlichkeit-4');
const right = p.type === 'choice' ? value === p.answer : SL.ui.isCorrect(value, p);
const mistake = p.type === 'choice' ? null : SL.ui.closestMistake(value, p);   // { value, message } or null
```

Check with `node --test --test-name-pattern="interview" app/tests/`. The test
passes with no problems registered; what it enforces is listed under the
schema.

### 7. Tests – `app/tests/helpers.js`

```js
const { loadApp, checkTask, assertEnglish, taskTexts, texts, near, CONTENT, INTERVIEW, FEATURES, STORE_KEY } = require('./helpers.js');
loadApp(lang, { stored?, skip? })   // → SL: the whole app in a fresh context, without a browser
```

- One test file per package, `app/tests/<name>.test.js`; the runner picks up
  every `*.test.js` there.
- `loadApp('de' | 'en', options)`: `stored` are further fields of the stored
  progress to start from (`{ cards, levels, extras, … }`); `skip` is
  `file → bool` for level, interview and feature files to leave out
  (`'features/interview.js'`). Every call gives an independent app. A file
  that fails to load is recorded in `SL.loadFailures[file]`; what the app
  saves can be read with `SL.testStorage.getItem(STORE_KEY)`.
- `checkTask(SL, task, where)`: the check every practice task gets (texts
  without NaN, the exact and the rounded answer accepted, mistakes rejected).
  `assertEnglish(strings, where)`: no German left in English texts.
  `taskTexts(task)` and `texts(value, [])` collect the strings to check.
- Objects made inside the app belong to another JavaScript realm: compare
  lists with `assert.deepEqual(Array.from(list), […])` and objects through
  `JSON.parse(JSON.stringify(x))`.
- The core tests already check for every package: each feature and interview
  file loads in both languages; every tool leads to a registered page and its
  texts are English in the English app; level extras are well-formed; and
  `app/index.html` is in sync with the folders.

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp, assertEnglish } = require('./helpers.js');
const SL = loadApp('de', { stored: { extras: { review: { levels: {} } } } });
test('review: a right first attempt doubles the interval', () => { assert.equal(SL.review.nextInterval(2, true), 4); });
```

Commands (Node may not be on `PATH`; in PowerShell prefix the quoted path
with `&`):

```powershell
& "C:\Program Files\nodejs\node.exe" --test app/tests/review.test.js                    # one file, seconds
& "C:\Program Files\nodejs\node.exe" --test --test-name-pattern="maerkte-3|m3-" app/tests/
& "C:\Program Files\nodejs\node.exe" --test app/tests/                                  # everything, two to three minutes
```

### 8. Browser checks – `scripts/browser.js`

```js
const { openBrowser } = require('C:/Stochastic_Learning_work/scripts/browser.js');   // the checkout you work in
const b = await openBrowser({ lang?, theme?, progress?, width?, height?, baseUrl?, timeout? });
await b.goto(route, { reload?, math? })     await b.reload()
await b.wait(ms)                            await b.waitFor(selector | fn, { timeout?, args? })
await b.evaluate(fn | string, ...args)      // runs in the page; returns the (JSON) value
await b.click(selector, { text? })          await b.type(selector, text, { clear?, enter? })     await b.press(key)
await b.text(selector)  await b.texts(selector)  await b.count(selector)  await b.exists(selector)
await b.screenshot(file, { fullPage? })     await b.setViewport(width, height)
b.errors()  b.clearErrors()  b.console()    await b.close()
```

- `openBrowser`: `lang` `'de'` (default) or `'en'`; `theme` `'light'` or
  `'dark'`; `progress` further fields of the stored progress
  (`{ cards, levels, extras, … }`). They are written to `localStorage` (key
  `stochastic-learning.v1`) before the first load, because the app reads
  language and progress only when it loads. Default viewport 1280 × 900.
  `baseUrl` defaults to `app/index.html` of this checkout as a `file://`
  address; pass `'http://localhost:8787/app/'` for the app served by the
  tutor helper.
- `goto('#/markt')`, `goto('markt')` and `goto('/markt')` are the same; `''`
  is the home page. The first call loads the page and waits for the app and
  for KaTeX; later calls only change the address, as a click on a link does,
  so what the page holds in memory stays. `{ reload: true }` loads anew.
- `click` sends a real mouse click to the middle of the first match (or of
  the first match whose text contains `text`); `type` focuses the field,
  clears it and types, so `input` events fire; `press('Enter')`,
  `'Escape'`, `'Tab'`, `'Backspace'`, arrow keys or one character.
- After `setViewport` call `goto` again: charts measure their width when they
  are drawn.
- `errors()` → `[{ kind: 'console' | 'exception' | 'network' | 'log', text, url, line }]`:
  console errors, uncaught exceptions and failed loads of the app's own files
  since the start or the last `clearErrors()`. A check is clean when it is
  empty. (`errors({ external: true })` adds resources from other hosts that
  did not load, such as KaTeX without a connection.)
- Each run starts its own Edge on a free port with its own profile folder
  under the temp folder; `close()` stops exactly those processes and removes
  the folder. Runs in parallel do not disturb each other. Always `close()`
  in a `finally`; if the script dies, the exit hook closes the browser.
- From `file://` the tutor has no helper and says so in its panel; that is
  not an error.
- Keep screenshots and check scripts outside the repository (OS temp folder).

```js
const b = await openBrowser({ lang: 'en', progress: { extras: { market: { best: {}, rounds: 3 } } } });
try {
  await b.goto('#/markt');
  await b.click('.btn', { text: 'Start' });
  await b.screenshot(require('node:path').join(require('node:os').tmpdir(), 'markt.png'), { fullPage: true });
  if (b.errors().length) throw new Error(JSON.stringify(b.errors()));
} finally { await b.close(); }
```

Smoke check of one route from the command line (exit code 1 if the page
logged an error or the route is unknown; `--help` lists the options):

```powershell
& "C:\Program Files\nodejs\node.exe" scripts/browser.js markt --lang en --width 360 --height 780 --shot $env:TEMP\markt-360.png --full
```

Write the route there **without its leading `#/`**: Git Bash turns `"#/markt"`
into a file path.

### Names (so that packages do not collide)

| Package | Route kinds | Tool id (order) | Store key | Tutor mode (if used) | Class prefix |
|---|---|---|---|---|---|
| A mixed review, mastery map | `mix`, `stand` | `mix` (10), `stand` (60) | `review` | `mix` | `.review-`, `.mastery-` |
| B interview | `interview` | `interview` (20) | `interview` | `interview` | `.interview-` |
| C market game | `markt` | `markt` (30) | `market` | `market` | `.market-` |
| D calibration, sprint | `kalibrierung`, `sprint` | `kalibrierung` (40), `sprint` (50) | `calibration`, `sprint` | `calibration`, `sprint` | `.calib-`, `.sprint-` |
| Polish: progress file | `fortschritt` (nav `'home'`) | – | `sync` (`hideFileNote`) | – | `.sync-` |

The polish package also made `kurs` an app route (the course overview, not
for features) and a nav value. Nav values: `'home'`, `'kurs'`, `'training'`
or an area id.

Each package registers its own tutor modes. A feature's style sheet styles only classes with its own prefix and uses the
colour tokens of `app/styles.css` (`--surface`, `--border`, `--accent`,
`--ok`, …), which switch with the theme. Existing classes may be reused in
the markup (`btn`, `btn-primary`, `callout`, `chip`, `page-head`, `eyebrow`,
`lead`, `muted`, `small`, `actions`, `task`, `progress`, `stat-table`).

**The interview record** is read by the mastery map without the interview
code, so its shape is fixed here. Package B writes it, and may add fields:

```js
SL.store.extra('interview', () => ({ problems: {} }))
// problems['w4-i2'] = {
//   solved: false,      // the right answer was submitted
//   firstTry: null,     // true or false once a first answer was submitted
//   hints: 0,           // hints opened on the page before solving
//   tutorHelp: false,   // a reply of the tutor or interviewer counted as help before solving
//   viewed: false,      // the solution was opened before solving
//   steps: {},          // ticked key steps, by index
//   date: null          // SL.store.dayKey() of the last change
// }
// solved without help:  r.solved && !r.viewed && r.hints === 0 && !r.tutorHelp
```

### What is already there

- Course: `SL.areas` (each `{ id, prefix, title, short, mark, blurb, levels }`),
  `SL.areaById(id)`, `SL.levelById('prozesse-4')`, `SL.levelOf(areaId, n)`,
  `SL.studyOrder()` (all 32 levels by week). A level is
  `{ id, n, area, title, week, lessons, practice, interview, bridge?, requires }`.
  `SL.levelBuilt(level)` (has content; the levels of the new area are planned
  until their file exists), `SL.levelComplete(level)`,
  `SL.levelUnlocked(level)`, `SL.levelItems(level)`,
  `SL.practiceGenerators(level)` → `[{ difficulty: 1 | 2 | 3, gen: rng => task }]`,
  `SL.cardLessons[id]`, `SL.cardLessonComplete(id)`.
- Progress: `SL.store.cardLesson(lessonId)` →
  `{ done, first, help, reviewed, completed, started }`; `SL.store.level(levelId)`
  → `{ testPassed, testBest, practiceSolved, practiceStage, bridgeRead?, bridgeSolved? }`
  (both create the record; read `SL.store.state.cards` / `.levels` to look
  without creating); `SL.store.state.activity` (day → count),
  `SL.store.streak()`.
- Interface: `SL.ui.h(tag, attrs, …children)`, `button`, `callout`,
  `breadcrumb([{ label, href? }])`, `progressBar(done, total)`, `slider`,
  `segmented`, `statTable`, `typeset(node)`, `taskCard(task, opts)` with
  `opts = { onCheck(correct, firstTry, raw), onReveal(), onHelp(), state, tutor }`,
  `isCorrect(value, task)`, `closestMistake(value, task)`; `SL.Chart`,
  `SL.fmt` (`num`, `pct`, `tex`, `fixed`), `SL.expr.evaluate(text)` for typed
  answers, `SL.random.createRng(seed?)`, `SL.stats`.

### Practical notes

- Files in the working tree have Windows line endings. `sed -i` in Git Bash
  rewrites them; edit with an editor or a script that keeps them.
- Git Bash rewrites arguments that look like paths (`"#/markt"`,
  `/c/…`-style options). Use PowerShell for the commands above, or the forms
  shown.
- English texts name the areas "Toolkit", "Probability", "Processes" and
  "Markets". An umlaut in an English text fails the tests, so "Märkte 5" is
  "Markets 5" there.
- The home page, the area pages and `#/training` call `status()` and the
  level-extra functions for a learner without any data: return quickly and
  never throw.

## File ownership

| Package | Owns |
|---|---|
| F foundation | all shared files: `app/index.html`, `app/styles.css`, `app/js/app.js`, `app/js/levels.js`, `app/js/course.js`, `app/js/curriculum.js`, `app/js/core/*` (with the new `core/registry.js`), `app/js/player.js`, `app/js/tutor.js`, `app/js/tutor-panel.js`, `app/tests/core.test.js`, `app/tests/helpers.js`, `app/tests/interview.test.js`, `scripts/*`, `docs/*`, `README.md`, `app/README.md`. F is finished: these are frozen, except as listed below. `app/index.html` is changed only by running `node scripts/sync_content_scripts.js`. |
| A mixed review | `app/js/features/review.js`, `app/js/features/mastery.js`, `app/css/review.css`, `app/tests/review.test.js` |
| B interview | `app/js/features/interview.js`, `app/css/interview.css`, `app/tests/interview-ui.test.js`, and from F's list: `app/js/tutor.js`, `app/js/tutor-panel.js` (additive changes only; every existing test must keep passing) |
| C market game | `app/js/features/market.js`, `app/js/features/market-view.js`, `app/css/market.css`, `app/tests/market.test.js` |
| D calibration and sprint | `app/js/features/calibration.js`, `app/js/features/sprint.js`, `app/css/training.css`, `app/tests/training.test.js` |
| I interview bank | `app/js/interview/werkzeuge.js`, `app/js/interview/wahrscheinlichkeit.js`, `app/js/interview/prozesse.js` (one agent per file) |
| E new levels | `app/js/content/maerkte-<n>.js`, one agent per level n = 1…8 |

## Package F: foundation

**Status: built.** What it delivered is described under "Extension points";
the brief below is kept for reference.

Build the extension points above so that every later package only adds its
own files. In detail:

1. **Routes, tools, level extras, store extras** as listed. `fresh()` in
   `store.js` gains `extras: {}`; old stored progress without it must load.
   The home page gets a "Training" section and `#/training` a hub page, both
   drawn from the tool registry (empty registry: the section is not shown).
2. **Tutor generics**: `activityContext`, the `assessment` flag, matching
   entries in the prompt's mode texts. The answer-withholding rules and all
   existing tutor tests stay intact.
3. **Interview registry**: `SL.registerInterview`, `SL.interviewProblems`,
   loading of `app/js/interview/*.js` after the content files, and
   `app/tests/interview.test.js` with structural checks for every registered
   problem (schema below; unique ids; both languages present and no German in
   English, reusing the existing checks; numeric answers finite; choice answers
   among the options; listed mistakes not accepted as correct). The test must
   pass with zero problems registered.
4. **Fourth area** `maerkte` ("Statistik und Märkte" / "Statistics and
   Markets", short "Märkte" / "Markets", mark `σ`, lesson prefix `m`, files
   `maerkte-<n>.js`) with the eight levels of the syllabus below as planned
   levels, weeks 9–12 (two levels per week), `REQUIRES` entries from the
   "Assumes" lines, weeks 9–12 in `SL.weeks` in the style of weeks 1–8, a
   fourth link in the top navigation, and every place that assumes three areas
   or eight weeks updated (code, texts, tests). The existing eight-week plan
   remains; weeks 9–12 are an extension.
5. **Docs**: add the Area 4 syllabus to `docs/SYLLABUS.md` in the existing
   format; add the eight new rows to the table in `docs/MARKET_MAKING.md`
   (thread below) and say that the thread now ends in Märkte 8; extend
   `docs/AUTHORING.md` with the prefix `m`, the interview problem schema, a
   glossary for the new terms (list below) and a short "Features" section
   describing the extension points. Replace "Extension points" in this file
   with the final signatures.
6. **Sync script and test loader** as listed; `scripts/browser.js` as listed
   (Edge is at `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
   Edge detaches from the process that launched it, so close it by finding the
   `msedge.exe` processes whose command line contains your unique profile
   folder; Node 26 has a global `WebSocket` for the DevTools protocol; the app
   can be opened as `file:///C:/Stochastic_Learning/app/index.html#/...`).
7. All existing tests must still pass, and the app must still open and work
   in the browser (check the home page, one card lesson, one level practice
   page, the new area page and `#/training` with `scripts/browser.js`; no
   console errors).

New glossary terms (German / English): Schätzer / estimator; Standardfehler /
standard error; Verzerrung / bias; erwartungstreu / unbiased; Likelihood /
likelihood; Nullhypothese / null hypothesis; p-Wert / p-value;
Signifikanzniveau / significance level; Fehler 1. Art, 2. Art / type I, type
II error; Teststärke / power; Regression, Steigung, Achsenabschnitt /
regression, slope, intercept; Residuum / residual; Rendite, Log-Rendite /
return, log return; Autokorrelation / autocorrelation; realisierte Volatilität
/ realised volatility; Itô-Integral, Itô-Formel / Itô integral, Itô's formula;
geometrische Brownsche Bewegung / geometric Brownian motion; Call, Put,
Ausübungspreis, Laufzeit / call, put, strike, expiry; Put-Call-Parität /
put–call parity; risikoneutral / risk-neutral; Reservationspreis / reservation
price; Risikoaversion / risk aversion.

## Interview problem schema

Open problems in the style of a trading interview: multi-step, self-contained,
solvable on paper with what the level and its "Assumes" levels taught. They are
static (no random parameters).

```js
SL.registerInterview('wahrscheinlichkeit', 4, [{
  id: 'w4-i1',                 // <lesson prefix><level>-i<k>, unique
  title: L('…', '…'),          // plain text, at most 60 characters
  difficulty: 2,               // 1 warm-up, 2 standard, 3 hard
  tags: ['recursion'],         // one to three of: counting, conditional, bayes, expectation, linearity,
                               // recursion, symmetry, variance, distribution, markov, martingale,
                               // brownian, estimation, market-making, calculus, statistics, options
  prompt: L('<p>…</p>', '<p>…</p>'),   // as an interviewer would pose it
  answer: 14, tol: { abs: 0.01, rel: 0 }, percentHint: false,   // checked like a practice task
  // or: type: 'choice', options: [{ value, label, why }], answer
  unit: L('…', '…'),           // optional
  answerText: L('…', '…'),     // optional, e.g. '14 Würfe' / '14 flips'
  mistakes: [{ value: 8, message: L('…', '…') }],   // typical wrong answers
  hints: [L('…', '…'), L('…', '…'), L('…', '…')],  // two or three, from a nudge to the key idea; never the answer
  steps: [L('…', '…'), …],     // two to five key steps of a good solution, one sentence each (interviewer's checklist)
  solution: L('<p>…</p>', '<p>…</p>'),               // the worked solution
  followUps: [{ q: L('…', '…'), a: L('…', '…') }]   // one to three follow-up questions with model answers:
                               // a variation, a generalisation, an edge case or "what changes if …"
}]);
```

Good problems reward a method (recursion over states, linearity with
indicators, symmetry, conditioning on the first step, small cases first) and
have a clean answer. Each level gets three or four, rising in difficulty;
market-making settings where they fit. Do not copy problems verbatim from
books or websites; classic problem types with your own wording and numbers are
fine.

`app/tests/interview.test.js` enforces, in German and in English, for every
registered problem: the id reads `<prefix><level>-i<k>` (prefixes `wz`, `w`,
`sp`, `m`) and is unique in the course; the title is plain text of at most 60
characters; `difficulty` is 1, 2 or 3; one to three tags from the list, none
twice; a numeric `answer` is finite, is accepted exactly and rounded to three
significant digits, and no listed mistake is accepted (a mistake that agrees
with the answer to three significant digits is an error); a choice problem
has `type: 'choice'`, its answer among at least two options, a `why` on every
wrong option and no `mistakes`; two or three hints, two to five steps, a
solution, one to three follow-ups with `q` and `a`; no text contains
"undefined" or "NaN"; a level with problems has three or four, in
non-decreasing difficulty; German and English differ only in their texts; and
the English texts contain no German (no umlauts: write "Markets 3", not
"Märkte 3"). Run it with `node --test --test-name-pattern="interview" app/tests/`.

## Package A: mixed review and mastery map

**Mixed review** (`#/mix`, "Gemischte Wiederholung" / "Mixed review"): a
session of ten tasks drawn from the practice generators of every level the
learner has worked on, across all areas, so that old material comes back.

- Per level, keep a simple spaced-repetition record in `SL.store.extra`: the
  day it was last reviewed, the current interval in days (1, 2, 4, 8, 16, 32)
  and counts of right and wrong first attempts. A right first attempt doubles
  the interval, a wrong one resets it to 1. Levels that are due come first,
  the rest of the session is filled from the levels reviewed longest ago.
  Later intervals draw harder generators.
- Only the first attempt counts. The tutor is off until a task is answered
  (`assessment: true`, and `assessed: true` once the first attempt is in; see
  "Extension points", 5), since recalling unaided is the point.
- The session ends with a summary per level and links to the lessons or the
  level practice of the weak ones. A finished session counts for the daily
  streak. The tool card shows how many levels are due today.

**Mastery map** (`#/stand`, "Lernstand" / "Mastery map"): every level of every
area with a level from 0 to 5 and a bar: 0 not started; 1 started; 2 all
lessons done; 3 level test passed; 4 retained in mixed review at an interval
of at least 4 days; 5 retained at 16 days or more and at least two interview
problems of the level solved without help (read the interview progress from
its store extra if it exists – `SL.store.extra('interview')`, its shape is
fixed under "Names" in "Extension points"; do not depend on the interview
code). A level is
earned from recorded behaviour, never ticked by hand, and falls back when a
review fails. The page links each level to the most useful next step.

Test the scheduling, the selection of levels and generators, and the mastery
levels as pure functions.

## Package B: interview problems page and the interviewer

**Pages**: an overview `#/interview` of all levels with their problems, and a
problem page `#/interview/<levelId>/<k>`. A node on each level path (level
extra) shows how many problems the level has and how many are solved.

**Problem page**: the prompt; a text box "Deine Überlegung" / "Your reasoning"
(encouraged, not required); the answer box with the same checking as practice
tasks; hints one at a time; "Lösung zeigen" / "Show solution". Once solved or
revealed: the worked solution, the key steps as a self-check list ("Hatte ich"
/ "I had this"), and the follow-up questions, each with its model answer
behind a button. Record per problem in `SL.store.extra`: solved, first
attempt, hints used, solution viewed, steps ticked, date (key `interview`;
the mastery map reads this record, so its shape is fixed under "Names" in
"Extension points"). The page works without the tutor helper.

**The interviewer** (tutor in a second role, through the existing panel and
helper). On a problem page the panel offers "Interview starten" / "Start the
interview"; the interviewer then opens the conversation itself.

- It behaves like a trading interviewer at a market-making firm: friendly,
  collaborative, one question at a time. It asks the candidate to talk
  through the approach, probes vague statements, asks "why" and "are you
  sure" at times even when the candidate is right, and gives a hint only when
  asked, smallest first. It never states the final answer and never confirms
  a final answer that has not been submitted in the answer box.
- After the problem is solved it asks the follow-ups one at a time, then
  closes with a short debrief: what was strong, what to improve (structure,
  checking small cases and edge cases, stating assumptions, sanity checks).
- Unlike the lesson tutor, the interviewer receives the key steps, the
  solution and the follow-ups from the start, marked as its private notes,
  because it has to judge reasoning. The app still checks the number. This
  exception applies to interview problems only: for cards and tasks the
  existing rule (no answer key before solved or revealed) and its tests stay.
- A hint from the interviewer before solving marks the problem as solved with
  help.

Test the context and prompt building as pure functions (notes present for
interview problems, lesson and task rules unchanged, role prompt selected by
kind), and check the page in the browser with `scripts/browser.js`. Check one
real exchange through the helper (`node helper/tutor-helper.js`, see
`app/README.md`).

## Package C: market-making game

`#/markt` ("Market-Making-Spiel" / "Market-making game"). Jane Street's guide
describes the exercise: you are asked to make a market on an uncertain
quantity, someone trades against you, the contract settles.

Three modes, each short enough for a phone:

1. **Märkte stellen / Making markets.** A contract settles at a random
   quantity (one die, d20, sum of two or three dice, maximum of three dice,
   number of heads in ten tosses, a die you may reroll once, the number of
   Poisson arrivals in a window, and similar; at least ten). The player sets a
   bid and an ask, at most a given width apart. Several simulated traders
   arrive: noise traders, and with some probability an informed trader who
   knows the outcome or a signal about it. Then the contract settles. Feedback
   is about the decision, not the luck: the fair value, the exact expected
   profit of this quote against this crowd, the best quote of that width, and
   what being hit or lifted by the informed trader told you.
2. **Nachziehen / Updating.** The quantity is revealed in parts (three dice
   one at a time, cards from a small deck). The player requotes after each
   reveal and after each trade against them. Teaches conditional expectation
   and updating on fills (adverse selection).
3. **Inventar / Inventory.** Thirty steps of quoting around a random-walk
   mid-price with fill intensity \(A e^{-\kappa\delta}\): the player chooses
   the distance of bid and ask each step (two sliders or spread and skew).
   Inventory limits apply. At the end: profit, inventory path, and a
   comparison with a symmetric strategy and with the Avellaneda–Stoikov
   reservation-price strategy over many simulated runs.

A short introduction teaches the vocabulary (bid, offer or ask, "3 at 4, 10
up", hit, lift, fill) with two or three questions. Keep best results per mode
in `SL.store.extra`. Register a tutor focus with `activityContext`: locked
while the player is quoting, unlocked for a debrief after settlement.

All probabilities, expected values and expected profits are computed exactly
(enumeration) in `market.js` and tested; simulations use the seeded generator
in `SL.random`. `market-view.js` holds the page.

## Package D: calibration trainer and number sprint

**Calibration** (`#/kalibrierung`, "Kalibrierung" / "Calibration"). Ten
questions per round. For each, the player gives a lower and an upper bound
that should contain the truth with 90 % (selectable: 50, 80, 90 %).

- Question kinds: (a) quantities that can be computed (products, powers,
  factorials, binomial coefficients, "seconds in a year", \(1{.}01^{365}\));
  (b) probabilities from the course, computed exactly with `SL.stats`;
  (c) random outcomes simulated on the spot (heads in 100 tosses, Poisson
  arrivals in a minute, the position of a random walk after 400 steps), where
  a 90 % interval should hit nine times in ten; (d) at most 25 stable facts of
  physics or geography with undisputed values (no populations, prices or
  anything that changes), each with its value in a comment-free data table.
- After each question: the truth and whether it was inside. After the round
  and over all rounds: hit rate against the target with an honest statement
  of what ten questions can and cannot show, the typical width of the
  intervals, and whether the player is over- or under-confident. History in
  `SL.store.extra`.

**Number sprint** (`#/sprint`, "Zahlensprint" / "Number sprint"). Timed rounds
of 60 or 120 seconds: fractions, decimals and percentages; products;
percentages of amounts; squares and powers of two; quick expected values of
simple bets; quick probabilities with dice and coins. Exact answers or, for
estimation tasks, within a stated tolerance. An on-screen number pad for
phones, keyboard on a desktop. Score, accuracy and personal bests per
category, difficulty that adapts to the player.

Both register tool cards. Test the question generators (truth values correct,
answers accepted, sensible for every seed) and the scoring as pure functions.

## Package I: interview bank for the 24 existing levels

One agent per area writes `app/js/interview/<area>.js`: three or four problems
for each of the area's eight levels (schema above), using only what the level
and its "Assumes" levels in `docs/SYLLABUS.md` taught. Read the level's
content file first so that notation and examples fit. Aim at the kinds of
question the Jane Street guide shows: dice and coin games, conditional
expected values, "make a market on …" turned into "what is it worth, and what
would you bid", recursion ("how many tosses until …"), and from Prozesse 4
onwards hitting times, gambler's ruin and random walks. Verify every answer
independently (rule 6).

## Package E: the eight levels of the new area

One agent per level writes `app/js/content/maerkte-<n>.js`: the level's card
lessons, practice generators, market-making link and three interview problems
(`SL.registerInterview('maerkte', n, …)` at the end of the same file), exactly
as `docs/AUTHORING.md` prescribes and at the quality of the existing levels
(read `app/js/content/wahrscheinlichkeit-1.js` as the reference and one
existing level close to your topic). The syllabus below is binding for lesson
ids, titles and scope. The level appears in the app as soon as its file
exists and `node scripts/sync_content_scripts.js` has run; until then it is
shown as planned. In English texts the areas are "Toolkit", "Probability",
"Processes" and "Markets" ("Markets 5", never "Märkte 5").

### Area 4 syllabus: Statistik und Märkte / Statistics and Markets (prefix `m`)

#### Level 1 – Schätzen / Estimation (week 9)
Assumes: Wahrscheinlichkeit 5–8, Werkzeuge 4, Prozesse 3. Introduces: estimator and parameter, sampling distribution, standard error, bias, mean squared error, method of moments, likelihood, maximum likelihood.

1. `m1-schaetzer` Schätzer und ihre Streuung / Estimators and their spread – a number computed from data is itself random; its distribution by simulation; standard error \(s/\sqrt n\); a fill rate estimated from 20 versus 2000 quotes.
2. `m1-bias` Verzerrung und Varianz / Bias and variance – unbiased and biased estimators (dividing by n or n − 1 for the variance), mean squared error = bias² + variance, a biased estimator can win.
3. `m1-momente` Die Momentenmethode / The method of moments – match sample moments: \(\hat\lambda = \bar x\) for Poisson counts, \(\hat\lambda = 1/\bar x\) for exponential waiting times, uniform on \([0, b]\): \(\hat b = 2\bar x\) and why the largest observation helps.
4. `m1-likelihood` Die Likelihood / The likelihood – how well a parameter value explains the data; 7 heads in 10 tosses: likelihood curve widget; the log-likelihood turns products into sums.
5. `m1-mle` Maximum-Likelihood / Maximum likelihood – set the derivative to zero: Bernoulli \(\hat p = k/n\), Poisson \(\hat\lambda = N/T\) (pick up Prozesse 3), exponential, normal mean; outlook: \(\kappa\) of \(A e^{-\kappa\delta}\) from fill counts at two distances.

#### Level 2 – Hypothesentests / Hypothesis tests (week 9)
Assumes: Märkte 1, Wahrscheinlichkeit 8. Introduces: null hypothesis, test statistic, p-value, significance level, type I and type II errors, power, z-test, multiple testing.

1. `m2-zufall` Zufall oder Effekt? / Chance or effect? – 60 heads in 100 tosses: simulate the fair coin and see how often that happens; the logic of a test.
2. `m2-pwert` Der p-Wert / The p-value – the probability, if the null hypothesis holds, of a result at least this extreme; what it is not (not the probability that the null is true); one- and two-sided.
3. `m2-fehler` Zwei Arten von Fehlern / Two kinds of error – type I and type II, significance level \(\alpha\), power, how sample size buys power.
4. `m2-ztest` Ist der Mittelwert wirklich positiv? / Is the mean really positive? – z-statistic \(\bar x/(s/\sqrt n)\) for the mean profit per trade, the t-distribution for small n as a remark, the link to confidence intervals (Wahrscheinlichkeit 8).
5. `m2-viele-tests` Viele Tests, viele Zufallstreffer / Many tests, many lucky hits – 20 strategies at 5 %: one "winner" expected by chance; Bonferroni; p-hacking and overfitted backtests.

#### Level 3 – Regression / Regression (week 10)
Assumes: Wahrscheinlichkeit 7, Märkte 1–2, Werkzeuge 4. Introduces: least squares, slope and intercept, residuals, \(R^2\), standard error of the slope, pitfalls.

1. `m3-gerade` Eine Gerade durch Punkte / A line through points – move a line until the squared residuals are small (widget); least squares.
2. `m3-steigung` Die Steigung berechnen / Computing the slope – \(\hat\beta = \operatorname{Cov}(x, y)/\operatorname{Var}(x)\), \(\hat\alpha = \bar y - \hat\beta\bar x\), slope and correlation \(\hat\beta = \rho\, s_y/s_x\); price change against order-flow imbalance.
3. `m3-guete` Wie gut passt die Gerade? / How good is the fit? – residuals, \(R^2 = \rho^2\), explained and unexplained variance; why a small \(R^2\) can still be worth money in trading.
4. `m3-unsicherheit` Wie sicher ist die Steigung? / How certain is the slope? – standard error, t-statistic, confidence interval; more data and more spread in x help.
5. `m3-fallen` Fallen der Regression / Pitfalls of regression – outliers, regression to the mean, spurious correlation and confounders, overfitting with many predictors, look-ahead.

#### Level 4 – Zeitreihen und Backtests / Time series and backtests (week 10)
Assumes: Märkte 1–3, Prozesse 6–7. Introduces: returns and log returns, autocorrelation, realised volatility and \(\sqrt t\) scaling, Sharpe ratio, drawdown, in-sample and out-of-sample.

1. `m4-renditen` Renditen und Log-Renditen / Returns and log returns – simple and log returns, why log returns add up over time.
2. `m4-autokorrelation` Autokorrelation / Autocorrelation – the correlation of a series with its own past; trade prices bounce between bid and ask: negative autocorrelation, and Roll's estimate of the spread \(2\sqrt{-\operatorname{Cov}}\).
3. `m4-volatilitaet` Realisierte Volatilität / Realised volatility – from squared returns (pick up quadratic variation, Prozesse 7), \(\sqrt t\) scaling and annualising; sampling too finely measures the bounce.
4. `m4-sharpe` Sharpe-Ratio und Drawdown / Sharpe ratio and drawdown – mean over standard deviation, annualising with \(\sqrt{252}\), t-statistic ≈ Sharpe × \(\sqrt{\text{years}}\), maximum drawdown.
5. `m4-backtest` Ehrliche Backtests / Honest backtests – in-sample and out-of-sample, look-ahead bias, costs and fills, how many strategies were tried (Märkte 2).

#### Level 5 – Itô-Kalkül / Itô calculus (week 11)
Assumes: Prozesse 7–8, Werkzeuge 4–5. Introduces: \((dW)^2 = dt\), the Itô integral, Itô's formula for \(f(W_t)\) and for \(f(t, X_t)\).

1. `m5-dw2` Die Regel (dW)² = dt / The rule (dW)² = dt – squared Brownian increments add up to t (pick up quadratic variation); the table \(dt\,dt = 0\), \(dt\,dW = 0\), \(dW\,dW = dt\).
2. `m5-integral` Das Itô-Integral / The Itô integral – trading gains \(\sum H_k (W_{k+1} - W_k)\) with the position chosen before the move; mean zero (a martingale), variance \(\int E[H^2]\,dt\).
3. `m5-formel` Die Itô-Formel / Itô's formula – \(df(W) = f'(W)\,dW + \tfrac12 f''(W)\,dt\); \(W_t^2 - t\) as the first example; the extra term compared with ordinary calculus.
4. `m5-prozesse` Itô für Prozesse / Itô for processes – \(f(t, X_t)\) with \(dX = \mu\,dt + \sigma\,dW\): the term \(\tfrac12\sigma^2 f_{xx}\); reading drift and diffusion off the result.
5. `m5-anwenden` Itô anwenden / Applying Itô – \(e^{W_t}\) and its drift; when \(f(t, W_t)\) is a martingale (drift zero); the mean of the Ornstein–Uhlenbeck process.

#### Level 6 – Geometrische Brownsche Bewegung / Geometric Brownian motion (week 11)
Assumes: Märkte 5, Wahrscheinlichkeit 6. Introduces: geometric Brownian motion, its solution, the lognormal distribution, mean and median, exact simulation, estimating \(\sigma\) and \(\mu\).

1. `m6-prozent` Prozentuale Schwankungen / Percentage moves – \(dS = \mu S\,dt + \sigma S\,dW\) compared with additive noise; prices stay positive.
2. `m6-loesung` Die Lösung / The solution – Itô on \(\ln S\): \(S_t = S_0 \exp((\mu - \tfrac12\sigma^2)t + \sigma W_t)\).
3. `m6-lognormal` Mittelwert und Median / Mean and median – \(E[S_t] = S_0 e^{\mu t}\) but the median is \(S_0 e^{(\mu - \sigma^2/2)t}\); probabilities through the normal distribution of \(\ln S_t\).
4. `m6-simulieren` GBM simulieren / Simulating GBM – the exact step against Euler–Maruyama (pick up Prozesse 8); widget with paths.
5. `m6-schaetzen` σ ist leicht, μ ist schwer / σ is easy, μ is hard – volatility from log returns improves with finer sampling, the drift only with a longer history: standard error \(\sigma/\sqrt T\).

#### Level 7 – Optionen und Black–Scholes / Options and Black–Scholes (week 12)
Assumes: Märkte 5–6, Wahrscheinlichkeit 6. Introduces: calls and puts, payoff diagrams, no-arbitrage, put–call parity, replication, risk-neutral probability, the Black–Scholes formula, the Greeks.

1. `m7-auszahlung` Calls, Puts und Auszahlungen / Calls, puts and payoffs – payoff at expiry, profit including the premium, payoff diagram widget.
2. `m7-paritaet` Kein Arbitrage und Put-Call-Parität / No arbitrage and put–call parity – \(C - P = S - K e^{-rT}\) from two portfolios with the same payoff.
3. `m7-replikation` Nachbauen statt Raten / Replicating instead of guessing – a one-step binomial model: hedge ratio, price by replication, the risk-neutral probability; the real probability does not enter.
4. `m7-formel` Die Black–Scholes-Formel lesen / Reading the Black–Scholes formula – \(C = S N(d_1) - K e^{-rT} N(d_2)\): the inputs, \(N(d_2)\) as the risk-neutral probability of finishing in the money, what moves the price; implied volatility as the market's quote.
5. `m7-greeks` Delta, Gamma, Vega, Theta / Delta, gamma, vega, theta – sensitivities, delta hedging, the trade-off between gamma and theta; an options market maker's day: earn the spread, hedge delta, carry gamma and vega.

#### Level 8 – Optimales Market Making / Optimal market making (week 12)
Assumes: Prozesse 8, Märkte 1 and 5, Werkzeuge 4. Introduces: exponential utility and risk aversion, certainty equivalent, the reservation price derived, the optimal spread, simulation of quoting strategies, limits of the model.

1. `m8-nutzen` Risikoaversion / Risk aversion – the certainty equivalent of a risky position, approximately mean − \(\tfrac{\gamma}{2}\) variance; why holding inventory costs something.
2. `m8-reservation` Der Reservationspreis, hergeleitet / The reservation price, derived – indifference between holding \(q\) and \(q \pm 1\) shares until T: \(r = s - q\gamma\sigma^2(T - t)\) (pick up Prozesse 8).
3. `m8-spread` Der optimale Spread / The optimal spread – edge times fill intensity \(A e^{-\kappa\delta}\) with risk aversion: \(\delta^a + \delta^b = \gamma\sigma^2(T - t) + \tfrac{2}{\gamma}\ln(1 + \gamma/\kappa)\); the roles of \(\gamma\), \(\sigma\), \(\kappa\); the limit \(\gamma \to 0\) gives \(2/\kappa\) (pick up Werkzeuge 4).
4. `m8-simulation` Strategie gegen Strategie / Strategy against strategy – simulate symmetric quotes against inventory-aware quotes: similar mean profit, far smaller swings in profit and inventory (widget).
5. `m8-praxis` Vom Modell zur Praxis / From model to practice – what has to be estimated (\(\sigma\), \(A\), \(\kappa\): Märkte 1, 3, 4); what the model leaves out (informed flow: Wahrscheinlichkeit 3; clustering: Prozesse 3; ticks, fees, queue position); how research extends it.

### Market-making thread for weeks 9–12

| Week | Level | Situation | Tool from the level | Comes back in |
|---|---|---|---|---|
| 9 | Märkte 1 – estimation | 14 fills in 200 quotes at two ticks: how sure is that fill rate? | estimators and standard errors; maximum likelihood for \(\lambda\) and \(\kappa\) | Märkte 3, 8 |
| 9 | Märkte 2 – hypothesis tests | A new quoting rule earned +0.05 ticks per trade over 400 trades: luck? | test statistic, p-value, power; many tried rules mean many lucky hits | Märkte 4 |
| 10 | Märkte 3 – regression | How far does the price move after a buy-heavy minute? | slope of price change on order-flow imbalance, its uncertainty, pitfalls | Märkte 4, 8 |
| 10 | Märkte 4 – time series, backtests | A backtest shows a Sharpe ratio of 2 over three months | bid–ask bounce and Roll's spread estimate, realised volatility, Sharpe ratio as a t-statistic, honest backtests | Märkte 6, 8 |
| 11 | Märkte 5 – Itô calculus | Your profit is position times price change, moment by moment | the Itô integral as trading gains, Itô's formula | Märkte 6–8 |
| 11 | Märkte 6 – geometric Brownian motion | Quoting a €5 share and a €500 share: the same risk in per cent? | percentage moves, the lognormal distribution, estimating \(\sigma\) | Märkte 7–8 |
| 12 | Märkte 7 – options, Black–Scholes | A client asks for a price on a call option | replication, the Black–Scholes formula, delta hedging, gamma against theta | Märkte 8 |
| 12 | Märkte 8 – optimal market making | How wide, and how far skewed against your inventory? | reservation price and optimal spread derived, strategies simulated, the model's limits – the end of the thread | – |

## Open ideas (not scheduled)

The improvement suggestions at the end of Astra's audit of 17 November
(`docs/astra/ASTRA_REVIEW_MAERKTE_1-4_1117.md`, `…_MAERKTE_5-8_1117.md`,
`…_TRAINING_1117.md`); size S/M/L as Astra estimated it. Nothing here is
planned yet.

- **S** Märkte 1–4: put the essential model conditions directly on graded cards and generated tasks.
- **M** Märkte 1–4: a lesson segment contrasting linear prediction, conditional expectation, mean-response intervals and prediction intervals.
- **M** Märkte 1–4: a dependent-return example showing when Sharpe annualisation and the \(1/\sqrt{\text{years}}\) uncertainty approximation fail.
- **M** Märkte 1–4: a small chronological backtest exercise covering overlapping labels, repeated holdout use and survivorship bias.
- **S** Märkte 5–8: a worked P&L decomposition (delta, gamma, theta, vega) before the final Greeks transfer question – done in the polish package (new graded card in `m7-greeks`).
- **M** Märkte 5–8: a time-step comparison in the market-making simulator, showing how profit and inventory statistics change under refinement.
- **M** Märkte 5–8: a final interview capstone – estimate \(\sigma\) and \(\kappa\), choose quotes for a given inventory, defend the choice under parameter uncertainty and adverse selection.
- **M** Training: an integrated market-making round with quote size and a bankroll or risk limit (adverse selection and inventory risk together).
- **S** Training: ask for a short rationale before settlement (fair value, why this spread, what a fill would imply) and come back to it in the debrief.
- **M** Training: unseen numerical variants of interview problems as evidence for the mastery map, since remembered answers show less transfer than fresh problems.
