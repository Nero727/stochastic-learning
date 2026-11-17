/* Mixed review: sessions of ten tasks from every level the learner has completed, scheduled by spaced repetition. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, button } = SL.ui;
  const L = SL.L;

  const KEY = 'review';
  const INTERVALS = [1, 2, 4, 8, 16, 32];
  const SESSION_SIZE = 10;

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  // ---------- Days ----------

  // Days are the keys SL.store.dayKey() writes ('2026-11-11'). Nothing below reads the clock: the page
  // passes today's day, so every rule can be tested for any day.

  const pad = (n) => String(n).padStart(2, '0');

  function dayOf(number) {
    const d = new Date(number * 86400000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  // Whole days since 1970-01-01; NaN for anything that is not a calendar day.
  function dayNumber(key) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof key === 'string' ? key : '');
    if (!m) return NaN;
    const number = Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
    return dayOf(number) === key ? number : NaN;
  }

  const isDay = (key) => Number.isFinite(dayNumber(key));
  const addDays = (key, n) => dayOf(dayNumber(key) + n);
  const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);

  // ---------- Scheduling ----------

  // A level's record: the day of its last review, the day the next one is due, the interval in days
  // and the counts of right and wrong first attempts. A level without a record was never reviewed.
  const freshRecord = () => ({ last: null, due: null, interval: 1, right: 0, wrong: 0 });

  // A stored record made safe to use: an unknown interval, a broken date or count starts over.
  function cleanRecord(raw) {
    const r = freshRecord();
    if (!isRecord(raw)) return r;
    const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
    r.right = count(raw.right);
    r.wrong = count(raw.wrong);
    if (isDay(raw.last)) {
      r.last = raw.last;
      r.interval = INTERVALS.includes(raw.interval) ? raw.interval : 1;
      r.due = isDay(raw.due) ? raw.due : addDays(raw.last, r.interval);
    }
    return r;
  }

  // A right first attempt doubles the interval (up to 32 days), a wrong one resets it to one day.
  function nextInterval(interval, correct) {
    if (!correct) return INTERVALS[0];
    const i = Math.max(0, INTERVALS.indexOf(interval));
    return INTERVALS[Math.min(i + 1, INTERVALS.length - 1)];
  }

  // A level that was never reviewed is due at once.
  function isDue(record, day) {
    return !record || !isDay(record.due) || dayNumber(day) >= dayNumber(record.due);
  }

  /*
   * The record after a first attempt on `day`. A wrong attempt always resets the interval, and the level
   * comes back the next day. A right one doubles the interval only if the level was due: a level that
   * comes up early (it fills a session, or it has several tasks in one session) earns nothing for that,
   * so an interval of n days always means that n/2 days were bridged without a mistake.
   */
  function applyAttempt(record, correct, day) {
    const r = cleanRecord(record);
    const due = isDue(r, day);
    if (correct) {
      r.right += 1;
      if (due) {
        r.interval = nextInterval(r.interval, true);
        r.due = addDays(day, r.interval);
      }
    } else {
      r.wrong += 1;
      r.interval = nextInterval(r.interval, false);
      r.due = addDays(day, r.interval);
    }
    r.last = day;
    return r;
  }

  // Later intervals draw harder generators. A level with several tasks in one session (few levels
  // worked on) walks along its row, so that a session is not ten times the same stage.
  const MIX = { 1: [1, 1, 2], 2: [2, 1, 2], 4: [2, 2, 3], 8: [3, 2, 3], 16: [3, 3, 3], 32: [3, 3, 3] };

  function difficultyFor(interval, k) {
    const row = MIX[interval] || MIX[1];
    return row[(k || 0) % row.length];
  }

  /*
   * Which levels a session draws from, and how hard.
   * candidates: [{ id, record }] in the order of the weekly plan; record is null for a level never reviewed.
   * Due levels come first (the most overdue first, then those never reviewed), the rest of the session is
   * filled from the levels reviewed longest ago. With fewer levels than tasks the list is gone through again.
   * Returns [{ id, due, interval, difficulty }], `size` entries unless there is no candidate.
   */
  function planSession(candidates, day, size) {
    const n = size === undefined ? SESSION_SIZE : size;
    const rows = candidates.map((c, index) => {
      const record = c.record ? cleanRecord(c.record) : null;
      return { id: c.id, index, record, due: isDue(record, day) };
    });
    const dueDay = (r) => (r.record && r.record.due ? dayNumber(r.record.due) : Infinity);
    const lastDay = (r) => (r.record && r.record.last ? dayNumber(r.record.last) : -Infinity);
    const due = rows.filter((r) => r.due).sort((a, b) => dueDay(a) - dueDay(b) || a.index - b.index);
    const rest = rows.filter((r) => !r.due).sort((a, b) => lastDay(a) - lastDay(b) || a.index - b.index);
    const order = due.concat(rest);
    const slots = [];
    for (let i = 0; order.length && i < n; i += 1) {
      const row = order[i % order.length];
      const interval = row.record ? row.record.interval : 1;
      slots.push({ id: row.id, due: row.due, interval, difficulty: difficultyFor(interval, Math.floor(i / order.length)) });
    }
    return slots;
  }

  /*
   * The order of a session: the planned tasks round by round, the levels in a random order that every round
   * repeats, so that the session mixes the areas. A level of a shorter last round never closes the rounds
   * before it, so no level comes twice in a row unless it is the only one. slots: planSession's list.
   */
  function interleave(slots, rng) {
    const count = {};
    slots.forEach((s) => { count[s.id] = (count[s.id] || 0) + 1; });
    const ids = Object.keys(count);
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng.uniform() * (i + 1));
      const t = ids[i];
      ids[i] = ids[j];
      ids[j] = t;
    }
    const most = Math.max(0, ...ids.map((id) => count[id]));
    const last = ids.length - 1;
    const shorter = ids.findIndex((id) => count[id] < most);
    if (last >= 0 && count[ids[last]] === most && shorter >= 0) {
      const t = ids[last];
      ids[last] = ids[shorter];
      ids[shorter] = t;
    }
    const round = {};
    return slots.map((s) => ({ s, r: (round[s.id] = (round[s.id] || 0) + 1) }))
      .sort((a, b) => a.r - b.r || ids.indexOf(a.s.id) - ids.indexOf(b.s.id))
      .map((x) => x.s);
  }

  /*
   * The index of the generator to draw: one of the wanted difficulty that this session has not used for
   * the level yet (used: indices drawn so far). A level without generators of that difficulty draws from
   * all of them, as the level test does. Returns -1 if there are no generators at all.
   */
  function pickGenerator(gens, difficulty, rng, used) {
    const all = gens.map((g, i) => i);
    const wanted = all.filter((i) => gens[i].difficulty === difficulty);
    const pool = wanted.length ? wanted : all;
    const unused = pool.filter((i) => !(used || []).includes(i));
    const from = unused.length ? unused : pool;
    return from.length ? rng.pick(from) : -1;
  }

  // ---------- Stored data ----------

  // SL.store.extra('review'):
  //   levels:   { 'wahrscheinlichkeit-4': { last, due, interval, right, wrong }, … }
  //   sessions: how many sessions were finished; finished: { day, right, total } of the last one
  //   session:  the session in progress, { day, slots: [{ level, gen, seed, due, interval, result }] } – gen is
  //             the index of the generator and seed its random seed, so a reload shows the same task again.

  const stored = () => SL.store.extra(KEY);

  // For writing: creates the object on first use and repairs a damaged one.
  function data() {
    const d = SL.store.extra(KEY, () => ({ levels: {}, sessions: 0, finished: null, session: null }));
    if (!isRecord(d.levels)) d.levels = {};
    return d;
  }

  // The record of a level as a copy that is safe to use, or null if the level was never reviewed.
  function recordOf(levelId) {
    const s = stored();
    return s && isRecord(s.levels) && own(s.levels, levelId) && isRecord(s.levels[levelId]) ? cleanRecord(s.levels[levelId]) : null;
  }

  /*
   * Whether a level takes part in mixed review: every required lesson completed, or the level test passed –
   * the rule of SL.levelComplete. A level's practice tasks cover all its lessons, so one completed lesson is not
   * enough: review would ask, unaided, for what a later lesson only teaches. Reads the progress without
   * creating records. (The name stays from the time one lesson was enough; the mastery map uses it too.)
   * A level that was reviewed before and does not take part now keeps its schedule: it waits, and comes
   * back with its stored interval once the level is complete.
   */
  function workedOn(level) {
    if (!SL.levelBuilt(level)) return false;
    const st = SL.store.state;
    if (isRecord(st.levels) && st.levels[level.id] && st.levels[level.id].testPassed) return true;
    // As on the level path: once a level has card lessons, its five-phase lessons are optional deep dives.
    if (level.lessons.length) return level.lessons.every((id) => SL.cardLessonComplete(id));
    const legacy = level.legacy.filter((id) => !!SL.lessons[id]);
    return legacy.length > 0 && legacy.every((id) => isRecord(st.lessons) && !!st.lessons[id] && SL.lessonProgress(id).complete);
  }

  // The levels mixed review draws from, in the order of the weekly plan. A level of the new area joins as soon as it has content.
  function workedLevels() {
    return SL.studyOrder().filter((level) => SL.levelBuilt(level) && SL.practiceGenerators(level).length > 0 && workedOn(level));
  }

  const dueLevels = (day) => workedLevels().filter((level) => isDue(recordOf(level.id), day));

  // Levels with a stored schedule that do not take part at the moment (a lesson is still open): they wait.
  function waitingLevels() {
    const s = stored();
    if (!s || !isRecord(s.levels)) return [];
    return SL.studyOrder().filter((level) => own(s.levels, level.id) && isRecord(s.levels[level.id]) && SL.levelBuilt(level) &&
      SL.practiceGenerators(level).length > 0 && !workedOn(level));
  }

  const candidates = () => workedLevels().map((level) => ({ id: level.id, record: recordOf(level.id) }));

  // ---------- Sessions ----------

  // A new session for `day`: the plan in a mixed order, with a generator and a seed for every task. Nothing is stored yet.
  function buildSession(day, rng) {
    const r = rng || SL.random.createRng();
    const used = {};
    const slots = interleave(planSession(candidates(), day, SESSION_SIZE), r).map((p) => {
      const gens = SL.practiceGenerators(SL.levelById(p.id));
      used[p.id] = used[p.id] || [];
      const gen = pickGenerator(gens, p.difficulty, r, used[p.id]);
      used[p.id].push(gen);
      return { level: p.id, gen, seed: Math.floor(r.uniform() * 4294967296) >>> 0, due: p.due, interval: p.interval, result: null };
    });
    return { day, slots };
  }

  const generatorOf = (slot) => SL.practiceGenerators(SL.levelById(slot.level))[slot.gen];
  const taskOf = (slot) => generatorOf(slot).gen(SL.random.createRng(slot.seed));

  // The stored session of `day` if it can be continued: every task still exists and at least one is unanswered.
  function openSession(day) {
    const s = stored();
    const session = s && s.session;
    if (!isRecord(session) || session.day !== day || !Array.isArray(session.slots)) return null;
    if (!session.slots.length || session.slots.length > SESSION_SIZE) return null;
    const sound = session.slots.every((slot) => {
      if (!isRecord(slot) || typeof slot.level !== 'string') return false;
      const level = SL.levelById(slot.level);
      const gens = level ? SL.practiceGenerators(level) : [];
      return Number.isInteger(slot.gen) && slot.gen >= 0 && slot.gen < gens.length && Number.isFinite(slot.seed) &&
        (slot.result === null || slot.result === true || slot.result === false);
    });
    return sound && session.slots.some((slot) => slot.result === null && !deferred(slot)) ? session : null;
  }

  /*
   * An open task of a level that does not take part in review now (workedOn): a session saved before the rule
   * changed, or before a level's progress was replaced, may hold one. It is neither shown nor graded – it is
   * left out of the session, and the level's schedule stays as it is.
   */
  function deferred(slot) {
    if (!isRecord(slot) || slot.result !== null) return false;
    const level = SL.levelById(slot.level);
    return !level || !workedOn(level);
  }

  /*
   * The open session made ready to continue: its deferred tasks taken out (and the session stored so), the
   * answered ones kept. Call it with what openSession returned, which still has a task to continue with.
   */
  function resumeSession(session, day) {
    const keepSlots = session.slots.filter((slot) => !deferred(slot));
    if (keepSlots.length !== session.slots.length) {
      session.slots = keepSlots;
      keep(session, day);
    }
    return session;
  }

  // The last finished session if it was on `day` and its numbers are sound, else null (s: the stored object).
  function finishedOn(s, day) {
    const f = isRecord(s) ? s.finished : null;
    const count = (x) => Number.isInteger(x) && x >= 0;
    return isRecord(f) && f.day === day && count(f.right) && count(f.total) && f.total > 0 && f.right <= f.total ? f : null;
  }

  // Builds a session and stores it as the one in progress; null if there is no level to draw from.
  function startSession(day, rng) {
    const session = buildSession(day, rng);
    if (!session.slots.length) return null;
    data().session = session;
    SL.store.save();
    return session;
  }

  // Stores the session as the one in progress – or, once every task has its first attempt, as finished:
  // counted, remembered as the last one, and logged for the daily streak.
  function keep(session, day) {
    const d = data();
    const finished = session.slots.length > 0 && session.slots.every((s) => s.result !== null);
    if (finished) {
      d.sessions = (Number.isFinite(d.sessions) && d.sessions > 0 ? Math.floor(d.sessions) : 0) + 1;
      d.finished = { day, right: session.slots.filter((s) => s.result).length, total: session.slots.length };
    }
    d.session = finished || !session.slots.length ? null : session;
    SL.store.save();
    if (finished) SL.store.logActivity();
    return finished;
  }

  /*
   * Enters the first attempt on task `index`: the level's record moves on and the session keeps the result.
   * Returns { before, after, due, finished } (the interval before and after, the next due day, whether this
   * was the session's last open task), or null if the task was judged before – a second call never counts twice.
   */
  function recordResult(session, index, correct, day) {
    const slot = session && session.slots[index];
    // A task of a level that waits is never graded: its schedule must not move for material not yet taught.
    if (!slot || slot.result !== null || deferred(slot)) return null;
    const before = recordOf(slot.level);
    const after = applyAttempt(before, !!correct, day);
    data().levels[slot.level] = after;
    slot.result = !!correct;
    return { before: before ? before.interval : 1, after: after.interval, due: after.due, finished: keep(session, day) };
  }

  // A task that cannot be drawn is taken out of the session, so one broken generator never blocks it.
  function dropSlot(session, index, day) {
    session.slots.splice(index, 1);
    keep(session, day);
  }

  /*
   * The session level by level, in the order the levels first came up:
   * [{ id, results, right, total, weak, wasDue, before, after, due }] – the first attempts, the interval
   * before the session and the level's record as it stands now. Weak: at least one wrong first attempt.
   */
  function summarise(session) {
    const rows = [];
    session.slots.forEach((slot) => {
      let row = rows.find((r) => r.id === slot.level);
      if (!row) {
        row = { id: slot.level, results: [], wasDue: !!slot.due, before: INTERVALS.includes(slot.interval) ? slot.interval : 1 };
        rows.push(row);
      }
      if (slot.result !== null) row.results.push(slot.result);
    });
    rows.forEach((row) => {
      const record = recordOf(row.id) || freshRecord();
      row.right = row.results.filter(Boolean).length;
      row.total = row.results.length;
      row.weak = row.right < row.total;
      row.after = record.interval;
      row.due = record.due;
    });
    return rows;
  }

  // ---------- Texts ----------

  const TITLE = L('Gemischte Wiederholung', 'Mixed review');
  const LEAD = L('Zehn Aufgaben quer durch alle Level, die du abgeschlossen hast – damit alter Stoff wiederkommt, bevor du ihn vergisst. Fällige Level kommen zuerst; den Rest der Sitzung füllen die Level, deren Wiederholung am längsten her ist.',
    'Ten tasks across every level you have completed – so that old material comes back before you forget it. Levels that are due come first; the rest of the session is filled from the levels you reviewed longest ago.');
  // When a level joins: said wherever the page explains it.
  const JOINS = L('Ein Level kommt dazu, sobald du alle seine Lektionen abgeschlossen oder seinen Level-Test bestanden hast – vorher fragte die Wiederholung nach Stoff, der erst noch kommt.',
    'A level joins once you have completed all its lessons or passed its level test – before that, review would ask about material still to come.');

  const levelName = (level) => SL.areaById(level.area).short + ' ' + level.n;
  const levelHref = (level) => '#/bereich/' + level.area + '/' + level.n;

  const days = (n) => L(n === 1 ? '1 Tag' : n + ' Tage', n === 1 ? '1 day' : n + ' days');
  // German dative, as after "bei" and "auf": "bei 4 Tagen".
  const daysDative = (n) => L(n === 1 ? '1 Tag' : n + ' Tagen', n === 1 ? '1 day' : n + ' days');
  const ago = (n) => (n <= 0 ? L('heute', 'today') : n === 1 ? L('gestern', 'yesterday') : L('vor ' + n + ' Tagen', n + ' days ago'));

  // "heute fällig", "fällig in 3 Tagen", "seit 2 Tagen fällig": when a record is due, seen from `day`.
  function dueText(due, day) {
    const n = isDay(due) ? daysBetween(day, due) : 0;
    if (n < 0) return n === -1 ? L('seit gestern fällig', 'overdue since yesterday') : L('seit ' + -n + ' Tagen fällig', 'overdue by ' + -n + ' days');
    if (n === 0) return L('heute fällig', 'due today');
    return n === 1 ? L('morgen fällig', 'due tomorrow') : L('fällig in ' + n + ' Tagen', 'due in ' + n + ' days');
  }

  // What a level's interval did in a session (row of summarise).
  function changeText(row) {
    if (row.weak) return row.before > 1 ? L('Intervall zurück auf 1 Tag', 'interval back to 1 day') : L('Intervall bleibt bei 1 Tag', 'interval stays at 1 day');
    if (row.after > row.before) return L('Intervall ' + row.before + ' → ' + days(row.after), 'interval ' + row.before + ' → ' + days(row.after));
    const why = row.before === INTERVALS[INTERVALS.length - 1] ? L(' (Höchstwert)', ' (the maximum)') : row.wasDue ? '' : L(' (war noch nicht fällig)', ' (was not due yet)');
    return L('Intervall bleibt bei ', 'interval stays at ') + daysDative(row.after) + why;
  }

  // The line under a task once its first attempt is in. change: what recordResult returned.
  function outcomeText(name, change, correct, revealed, day) {
    const n = daysBetween(day, change.due);
    const again = n <= 1 ? L('morgen wieder fällig', 'due again tomorrow') : L('in ' + n + ' Tagen wieder fällig', 'due again in ' + n + ' days');
    if (!correct) {
      return (revealed
        ? L('<strong>Lösung geöffnet – das zählt wie ein falscher erster Versuch.</strong> ', '<strong>Solution opened – that counts like a wrong first attempt.</strong> ')
        : L('<strong>Der erste Versuch war falsch.</strong> ', '<strong>The first attempt was wrong.</strong> ')) +
        name + L(' ist ' + again + ' (Intervall 1 Tag). Rechne die Aufgabe ruhig zu Ende: Hinweise, Lösungsweg und Tutor stehen dir jetzt offen.',
          ' is ' + again + ' (interval 1 day). Do work the task through: hints, the worked solution and the tutor are open to you now.');
    }
    const lead = L('<strong>Richtig beim ersten Versuch.</strong> ', '<strong>Right at the first attempt.</strong> ');
    if (change.after > change.before) {
      return lead + name + L(' ist ' + again + ' (Intervall ' + change.before + ' → ' + days(change.after) + ').', ' is ' + again + ' (interval ' + change.before + ' → ' + days(change.after) + ').');
    }
    return lead + L('Das Intervall bleibt bei ' + daysDative(change.after) + ': ' + name + ' ist ' + again + '.', 'The interval stays at ' + daysDative(change.after) + ': ' + name + ' is ' + again + '.');
  }

  function statusText(day) {
    const n = dueLevels(day).length;
    return n ? L(n + ' Level fällig', n + (n === 1 ? ' level due' : ' levels due')) : null;
  }

  // ---------- Page ----------

  const stat = (value, label) => h('div', { class: 'review-stat' }, h('strong', null, String(value)), h('span', null, label));

  const tag = (due) => h('span', { class: 'review-tag' + (due ? ' is-due' : '') }, due ? L('fällig', 'due') : L('Auffrischung', 'refresher'));

  // The way on to the course: "Weiter: <next lesson> (Werkzeuge 3)", or null once nothing is left to learn.
  // Lesson titles may contain TeX; show() typesets the page.
  function onwardLink(cls) {
    const next = SL.nextUp();
    if (!next) return null;
    const where = next.level ? ' (' + levelName(next.level) + ')' : '';
    return h('a', { class: 'btn ' + cls, href: next.href, html: L('Weiter: ', 'Continue: ') + next.title + where });
  }

  function render(el, id) {
    if (id !== undefined) return false;
    const today = () => SL.store.dayKey();
    const page = h('div', { class: 'review-page' });
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }, { label: TITLE }]));
    el.appendChild(page);

    function show(nodes) {
      clear(page);
      nodes.forEach((node) => { if (node) page.appendChild(node); });
      typeset(page);
      window.scrollTo(0, 0);
    }

    // Start and summary have no task the tutor could follow; between tasks the next one takes the focus over.
    function showPlain(nodes) {
      show(nodes);
      SL.tutor.setFocus(null);
    }

    function begin() {
      const session = startSession(today());
      if (session) drawTask(session, 0);
      else drawStart();
    }

    // ----- Start: what is due, what the session will hold, the schedule of every level -----

    function drawStart() {
      const day = today();
      const levels = workedLevels();
      const waiting = waitingLevels();
      // Levels reviewed before whose lessons are not all complete now: their schedule is kept until they are.
      const waitNote = waiting.length ? h('p', { class: 'muted small' }, L('Wartet, bis alle Lektionen abgeschlossen sind: ', 'Waiting until all lessons are complete: ') +
        waiting.map((level) => levelName(level)).join(', ') + L('. Ihr Zeitplan bleibt gespeichert.', '. Their schedule stays saved.')) : null;
      const head = h('header', { class: 'page-head' },
        h('p', { class: 'eyebrow' }, 'Training'),
        h('h1', null, TITLE),
        h('p', { class: 'lead' }, LEAD));
      if (!levels.length) {
        const next = SL.nextUp();
        showPlain([head,
          callout('info', L('<strong>Hier gibt es noch nichts zu wiederholen.</strong> ', '<strong>There is nothing to review yet.</strong> ') + JOINS),
          waitNote,
          h('div', { class: 'actions' },
            next
              ? h('a', { class: 'btn btn-primary', href: next.href, html: L('Zur Lektion: ', 'To the lesson: ') + next.title })
              : h('a', { class: 'btn btn-primary', href: '#/' }, L('Zur Startseite', 'To the home page')),
            h('a', { class: 'btn btn-ghost', href: '#/training' }, L('Zum Training', 'To training')))]);
        return;
      }

      const s = stored() || {};
      const dueNow = levels.filter((level) => isDue(recordOf(level.id), day));
      const open = openSession(day);
      const done = finishedOn(s, day);
      const sessions = Number.isFinite(s.sessions) && s.sessions > 0 ? Math.floor(s.sessions) : 0;

      const stats = h('div', { class: 'review-stats' },
        stat(dueNow.length, L('Level heute fällig', dueNow.length === 1 ? 'level due today' : 'levels due today')),
        stat(levels.length, L('Level in der Wiederholung', levels.length === 1 ? 'level in review' : 'levels in review')),
        stat(sessions, L(sessions === 1 ? 'Sitzung abgeschlossen' : 'Sitzungen abgeschlossen', sessions === 1 ? 'session finished' : 'sessions finished')));

      let status = null;
      if (open) {
        const answered = open.slots.filter((slot) => slot.result !== null).length;
        const left = open.slots.filter(deferred).length;
        const total = open.slots.length - left;
        status = callout('info', L('<strong>Du hast heute eine Sitzung angefangen:</strong> ' + answered + ' von ' + total + ' Aufgaben sind beantwortet. Dein Stand ist gespeichert.',
          '<strong>You started a session today:</strong> ' + answered + ' of ' + total + ' tasks are answered. Your progress is saved.') +
          (left ? ' ' + L(left === 1 ? 'Eine Aufgabe eines Levels, das noch wartet, fällt weg.' : left + ' Aufgaben von Leveln, die noch warten, fallen weg.', left === 1 ? 'One task of a level that is still waiting is left out.' : left + ' tasks of levels that are still waiting are left out.') : ''));
      } else if (done && !dueNow.length) {
        status = callout('ok', L('<strong>Heute schon geschafft:</strong> ' + done.right + ' von ' + done.total + ' Aufgaben beim ersten Versuch richtig. Fällig ist nichts mehr.',
          '<strong>Done for today:</strong> ' + done.right + ' of ' + done.total + ' tasks right at the first attempt. Nothing else is due.'));
      } else if (done) {
        // More levels were due than one session holds.
        const n = dueNow.length;
        status = callout('info', L('<strong>Letzte Sitzung heute:</strong> ' + done.right + ' von ' + done.total + ' Aufgaben beim ersten Versuch richtig. Noch ' + n + (n === 1 ? ' Level ist fällig; eine weitere Sitzung beginnt damit.' : ' Level sind fällig; eine weitere Sitzung beginnt mit ihnen.'),
          '<strong>Last session today:</strong> ' + done.right + ' of ' + done.total + ' tasks right at the first attempt. ' + n + (n === 1 ? ' more level is due; another session starts with it.' : ' more levels are due; another session starts with them.')));
      } else if (!dueNow.length) {
        status = callout('info', L('<strong>Heute ist nichts fällig.</strong> Du kannst trotzdem üben: Die Sitzung nimmt dann die Level, deren Wiederholung am längsten her ist. Richtige Antworten ändern den Zeitplan nicht, ein Fehler holt das Level auf morgen vor.',
          '<strong>Nothing is due today.</strong> You can practise anyway: the session then takes the levels you reviewed longest ago. Right answers leave the schedule as it is; a mistake brings the level forward to tomorrow.'));
      }

      // Once today's review is done, the way on is the course itself; another session stays possible.
      const onward = !open && done && !dueNow.length ? onwardLink('btn-primary') : null;
      const actions = h('div', { class: 'actions' },
        open ? button(L('Sitzung fortsetzen', 'Continue the session'), () => {
          const session = resumeSession(open, today());
          drawTask(session, session.slots.findIndex((slot) => slot.result === null));
        }, 'btn-primary') : null,
        onward,
        button(open ? L('Neue Sitzung beginnen', 'Begin a new session') : done ? L('Noch eine Sitzung', 'Another session') : L('Sitzung starten', 'Start the session'), begin, open || onward ? 'btn-ghost' : 'btn-primary'),
        h('a', { class: 'btn btn-ghost', href: '#/stand' }, L('Zum Lernstand', 'To the mastery map')));

      // What a new session would hold, level by level.
      const groups = [];
      planSession(candidates(), day, SESSION_SIZE).forEach((slot) => {
        const group = groups.find((g) => g.id === slot.id);
        if (group) group.count += 1;
        else groups.push({ id: slot.id, due: slot.due, count: 1 });
      });
      const plan = h('section', { class: 'review-section' },
        h('h2', null, open ? L('Eine neue Sitzung enthielte', 'A new session would hold') : L('In dieser Sitzung', 'In this session')),
        h('ul', { class: 'review-plan' }, groups.map((g) => {
          const level = SL.levelById(g.id);
          return h('li', { class: 'review-plan-item' },
            h('span', { class: 'review-plan-name' }, levelName(level)),
            h('span', { class: 'review-plan-title' }, level.title),
            tag(g.due),
            h('span', { class: 'review-plan-count' }, g.count + L(g.count === 1 ? ' Aufgabe' : ' Aufgaben', g.count === 1 ? ' task' : ' tasks')));
        })));

      const rules = h('section', { class: 'review-section' },
        h('h2', null, L('So wird gezählt', 'How it is scored')),
        h('ul', { class: 'review-rules' },
          h('li', null, h('strong', null, L('Welche Level: ', 'Which levels: ')), JOINS),
          h('li', null, h('strong', null, L('Nur der erste Versuch zählt. ', 'Only the first attempt counts. ')), L('Hinweise und der Tutor kommen erst danach dazu – es geht darum, was du ohne Hilfe abrufen kannst.', 'Hints and the tutor join in afterwards – the point is what you can recall without help.')),
          h('li', null, h('strong', null, L('Richtig bei einem fälligen Level: ', 'Right on a level that is due: ')), L('Das Intervall bis zur nächsten Wiederholung verdoppelt sich (1, 2, 4, 8, 16, 32 Tage).', 'the interval until the next review doubles (1, 2, 4, 8, 16, 32 days).')),
          h('li', null, h('strong', null, L('Falsch: ', 'Wrong: ')), L('Das Level kommt morgen wieder, und das Intervall beginnt neu bei 1 Tag – auch wenn es noch nicht fällig war.', 'the level comes back tomorrow and the interval starts again at 1 day – even if it was not due yet.')),
          h('li', null, h('strong', null, L('Längeres Intervall, schwerere Aufgaben: ', 'Longer interval, harder tasks: ')), L('von Stufe 1 bis Stufe 3 der Level-Übung.', 'from stage 1 to stage 3 of the level practice.'))));

      const schedule = h('details', { class: 'review-schedule' },
        h('summary', null, L('Zeitplan aller Level (' + levels.length + ')', 'Schedule of every level (' + levels.length + ')')),
        h('ul', { class: 'review-rows' }, levels.map((level) => {
          const record = recordOf(level.id);
          const meta = record && record.last
            ? L('Intervall ', 'Interval ') + days(record.interval) + ' · ' + L('zuletzt ', 'last reviewed ') + ago(daysBetween(record.last, day)) + ' · ' + dueText(record.due, day) +
              ' · ' + record.right + L(' richtig, ', ' right, ') + record.wrong + L(' falsch', ' wrong')
            : L('Noch nie wiederholt · heute fällig', 'Never reviewed · due today');
          return h('li', { class: 'review-row' },
            h('span', { class: 'review-row-head' },
              h('a', { class: 'review-row-title', href: levelHref(level) }, levelName(level) + ' · ' + level.title),
              isDue(record, day) ? tag(true) : null),
            h('span', { class: 'review-row-meta' }, meta));
        })),
        waitNote);

      showPlain([head, stats, status, actions, plan, rules, schedule]);
    }

    // ----- One task of the session -----

    function drawTask(session, index) {
      if (index < 0 || index >= session.slots.length) {
        if (session.slots.length) drawSummary(session);
        else drawStart();
        return;
      }
      const slot = session.slots[index];
      // A task whose level waits now (its lessons are not all complete) is left out, never shown or graded.
      if (deferred(slot)) {
        dropSlot(session, index, today());
        drawTask(session, index);
        return;
      }
      const level = SL.levelById(slot.level);
      let task;
      try {
        task = taskOf(slot);
      } catch (err) {
        console.error(err);
        dropSlot(session, index, today());
        drawTask(session, index);
        return;
      }
      const total = session.slots.length;
      const last = index === total - 1;
      const area = SL.areaById(level.area);
      const where = 'Mixed review › task ' + (index + 1) + ' of ' + total + ' › ' + [area.title, 'Level ' + level.n + ' · ' + level.title].map(SL.tutor.plain).join(' › ');

      const progress = h('div', { class: 'review-progress' });
      function drawProgress() {
        const right = session.slots.filter((s) => s.result === true).length;
        const wrong = session.slots.filter((s) => s.result === false).length;
        clear(progress);
        progress.append(
          h('div', { class: 'review-pips', role: 'img', 'aria-label': L(right + ' richtig, ' + wrong + ' falsch', right + ' right, ' + wrong + ' wrong') },
            session.slots.map((s, i) => h('span', { class: 'review-pip' + (s.result === true ? ' is-right' : s.result === false ? ' is-wrong' : '') + (i === index ? ' is-current' : '') }))),
          h('span', { class: 'review-count' }, L('Aufgabe ', 'Task ') + (index + 1) + L(' von ', ' of ') + total));
      }

      const outcome = h('div', { class: 'review-outcome', 'aria-live': 'polite' });
      const note = h('span', { class: 'muted small' }, L('Antworte oder öffne die Lösung – dann geht es weiter.', 'Answer or open the solution – then you can move on.'));
      const nextBtn = button(last ? L('Zur Auswertung', 'To the summary') : L('Nächste Aufgabe', 'Next task'),
        () => (last ? drawSummary(session) : drawTask(session, index + 1)), 'btn-primary');
      nextBtn.disabled = true;
      const actions = h('div', { class: 'actions review-actions' }, nextBtn, note);
      let hintBtn = null;

      // Once the task is solved – at the first attempt or a later one – its answer box is closed, so the way on
      // takes the focus and the next Enter continues: only after this key press is over, or the Enter that
      // checked the answer would skip the outcome. A wrong answer leaves the focus in the box for another try.
      function focusNext() {
        setTimeout(() => { if (nextBtn.isConnected && !nextBtn.disabled) nextBtn.focus({ preventScroll: true }); }, 0);
      }

      function judge(correct, revealed) {
        const change = recordResult(session, index, correct, today());
        if (!change) return;
        clear(outcome);
        outcome.appendChild(callout(correct ? 'ok' : 'warn', outcomeText(levelName(level), change, correct, revealed, today())));
        nextBtn.disabled = false;
        note.hidden = true;
        if (hintBtn) hintBtn.hidden = false;
        drawProgress();
        // What the attempt did comes into view.
        actions.scrollIntoView({ block: 'nearest' });
      }

      const card = SL.ui.taskCard(task, {
        // A hint opened before the first attempt would make it an aided one.
        onCheck: (correct, firstTry) => {
          if (firstTry) judge(correct && !card.querySelector('.task-hints .hint'), false);
          if (correct) focusNext();
        },
        onReveal: () => judge(false, true),
        tutor: { label: TITLE + ' · ' + L('Aufgabe ', 'Task ') + (index + 1), meta: () => ({ mode: 'mix', where, assessment: true, assessed: slot.result !== null }) }
      });
      // Recalling unaided is the point: the task's hints wait until the first attempt is in.
      if (task.hints && task.hints.length) {
        hintBtn = card.querySelector('.task-actions > .btn');
        if (hintBtn) hintBtn.hidden = true;
      }

      drawProgress();
      show([
        h('header', { class: 'page-head review-head' },
          h('p', { class: 'eyebrow' }, 'Training'),
          h('h1', null, TITLE),
          progress),
        h('p', { class: 'eyebrow review-task-head' },
          h('a', { href: levelHref(level) }, levelName(level) + ' · ' + level.title),
          h('span', { class: 'review-tag' }, L('Stufe ', 'Stage ') + generatorOf(slot).difficulty),
          // As the level stands now: after an earlier task of this session it may no longer be due.
          tag(isDue(recordOf(slot.level), today()))),
        card,
        outcome,
        actions]);
    }

    // ----- Summary: the session level by level, with links for the weak ones -----

    function drawSummary(session) {
      const day = today();
      const rows = summarise(session);
      const total = session.slots.length;
      const right = session.slots.filter((s) => s.result === true).length;
      const weak = rows.filter((row) => row.weak);
      const streak = SL.store.streak();
      const onward = onwardLink('btn-primary');
      const list = h('ul', { class: 'review-results' }, rows.map((row) => {
        const level = SL.levelById(row.id);
        return h('li', { class: 'review-result' + (row.weak ? ' is-weak' : '') },
          h('div', { class: 'review-result-head' },
            h('a', { class: 'review-result-title', href: levelHref(level) }, levelName(level) + ' · ' + level.title),
            h('span', { class: 'review-marks', role: 'img', 'aria-label': row.right + L(' von ', ' of ') + row.total + L(' richtig', ' right') },
              row.results.map((ok) => h('span', { class: 'review-mark ' + (ok ? 'is-right' : 'is-wrong'), 'aria-hidden': 'true' }, ok ? '✓' : '✗')))),
          h('p', { class: 'review-result-meta' }, row.right + L(' von ', ' of ') + row.total + L(' beim ersten Versuch richtig', ' right at the first attempt') + ' · ' + changeText(row) + ' · ' + dueText(row.due, day)),
          row.weak ? h('div', { class: 'actions review-result-actions' },
            h('a', { class: 'btn btn-small', href: levelHref(level) }, L('Lektionen ansehen', 'See the lessons')),
            h('a', { class: 'btn btn-small', href: '#/uebung/' + level.id }, L('Level-Übung', 'Level practice'))) : null);
      }));
      showPlain([
        h('header', { class: 'page-head' },
          h('p', { class: 'eyebrow' }, TITLE),
          h('h1', null, L('Sitzung abgeschlossen', 'Session finished')),
          h('p', { class: 'lead' }, weak.length
            ? L('Bei ' + (weak.length === 1 ? 'einem Level' : weak.length + ' Leveln') + ' saß der erste Versuch nicht. ' + (weak.length === 1 ? 'Es kommt' : 'Sie kommen') + ' morgen wieder; bis dahin helfen die Lektionen oder die Level-Übung.',
              'On ' + (weak.length === 1 ? 'one level' : weak.length + ' levels') + ' the first attempt did not hold. ' + (weak.length === 1 ? 'It comes' : 'They come') + ' back tomorrow; until then the lessons or the level practice will help.')
            : rows.some((row) => row.wasDue)
              ? L('Jeder erste Versuch saß. Die fälligen Level kommen erst später wieder – wann, steht unten.', 'Every first attempt held. The levels that were due come back later – the list below says when.')
              : L('Jeder erste Versuch saß. Fällig war keins dieser Level, daher bleibt der Zeitplan, wie er ist.', 'Every first attempt held. None of these levels was due, so the schedule stays as it is.'))),
        h('div', { class: 'review-stats' },
          stat(right + '/' + total, L('beim ersten Versuch richtig', 'right at the first attempt')),
          stat(rows.length, L('Level wiederholt', rows.length === 1 ? 'level reviewed' : 'levels reviewed')),
          stat(streak, L(streak === 1 ? 'Tag in Folge' : 'Tage in Folge', streak === 1 ? 'day in a row' : 'days in a row'))),
        h('section', { class: 'review-section' }, h('h2', null, L('Level für Level', 'Level by level')), list),
        h('div', { class: 'actions' },
          onward,
          h('a', { class: 'btn ' + (onward ? 'btn-ghost' : 'btn-primary'), href: '#/stand' }, L('Zum Lernstand', 'To the mastery map')),
          button(L('Noch eine Sitzung', 'Another session'), begin, 'btn-ghost'),
          onward ? null : h('a', { class: 'btn btn-ghost', href: '#/' }, L('Zur Startseite', 'To the home page')))]);
    }

    drawStart();
  }

  // ---------- Registration ----------

  SL.tutor.registerMode('mix', 'mixed review: a task from an earlier level, brought back for spaced repetition; only the first attempt counted');

  SL.registerRoute('mix', { title: () => TITLE, render });

  SL.registerTool({
    id: 'mix',
    order: 10,
    href: '#/mix',
    mark: '↻',
    title: TITLE,
    blurb: L('Zehn Aufgaben quer durch alle Level, die du abgeschlossen hast – was fällig ist, zuerst.', 'Ten tasks across every level you have completed – what is due comes first.'),
    status: () => statusText(SL.store.dayKey())
  });

  SL.review = {
    INTERVALS,
    SESSION_SIZE,
    dayNumber,
    addDays,
    daysBetween,
    freshRecord,
    cleanRecord,
    nextInterval,
    isDue,
    applyAttempt,
    difficultyFor,
    planSession,
    interleave,
    pickGenerator,
    recordOf,
    workedOn,
    workedLevels,
    waitingLevels,
    dueLevels,
    buildSession,
    taskOf,
    openSession,
    deferred,
    resumeSession,
    finishedOn,
    startSession,
    recordResult,
    summarise,
    changeText,
    outcomeText,
    dueText,
    statusText
  };
})(window.SL = window.SL || {});
