/*
 * Learning progress, kept in this browser's localStorage and exportable as JSON. Served by the local helper, the
 * app also keeps it in a file (features/sync.js); merge() below combines two copies of it, replace() takes the
 * result over.
 */
(function (SL) {
  'use strict';

  const KEY = 'stochastic-learning.v1';

  /*
   * epoch: the reset or import this progress goes back to (null: none since the first start); resetAt: when that
   * happened; savedAt: the last save. All three in ms or null; they decide how two copies are merged (see merge()).
   */
  function fresh() {
    return { version: 1, lessons: {}, cards: {}, levels: {}, activity: {}, last: null, checklist: {}, checks: {}, theme: null, lang: null, extras: {},
      epoch: null, resetAt: 0, savedAt: 0 };
  }

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const time = (x) => (Number.isFinite(x) && x > 0 ? x : 0);

  // Stored progress from an earlier version of the app lacks newer parts; they start empty.
  // The lineage the helper writes into the progress file belongs to the file, not to the progress.
  function adopt(parsed) {
    const s = Object.assign(fresh(), parsed);
    if (!isRecord(s.extras)) s.extras = {};
    if (typeof s.epoch !== 'string') s.epoch = null;
    s.resetAt = time(s.resetAt);
    s.savedAt = time(s.savedAt);
    delete s.lineage;
    return s;
  }

  // A new epoch: progress from before it is never merged back in.
  const newEpoch = () => ({ epoch: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10), resetAt: Date.now() });

  function freshCardLesson() {
    // first: right at the first attempt; help: hint, scaffold or solution used; reviewed: later solved cleanly.
    return { done: {}, first: {}, help: {}, reviewed: {}, completed: false, started: false };
  }

  function freshLevel() {
    return { testPassed: false, testBest: 0, practiceSolved: 0, practiceStage: 1 };
  }

  function dayKey(date) {
    const d = date || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function freshLesson() {
    return {
      prediction: null,
      experimentRuns: 0,
      selfExplanation: '',
      explainRevealed: false,
      calcSolved: 0,
      calcTried: 0,
      apply: null,
      reflection: {},
      reflectionRevealed: false
    };
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1) return adopt(parsed);
      }
    } catch (e) {
      // Storage can be unavailable (private mode, blocked site data); progress then lasts for this visit.
    }
    return fresh();
  }

  let state = read();
  const listeners = [];

  /*
   * Served by the helper: the progress file as this browser last saw it, { rev, state } (SL.sync), the common base
   * for the next merge. It is written together with the progress, so the two stored here always belong together
   * – also when two tabs take turns. Opened as a file, there is none.
   */
  const BASE_KEY = KEY + '.file';
  let baseText = null;
  try {
    baseText = localStorage.getItem(BASE_KEY);
  } catch (e) {
    // See read().
  }

  function write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      if (baseText) localStorage.setItem(BASE_KEY, baseText);
    } catch (e) {
      // See read(): nothing to do when storage is unavailable.
    }
  }

  // The stored base, or null when there is none or it is damaged. A fresh copy each time.
  function fileBase() {
    try {
      const base = baseText ? JSON.parse(baseText) : null;
      return isRecord(base) && typeof base.rev === 'string' && isRecord(base.state) ? { rev: base.rev, state: adopt(base.state) } : null;
    } catch (e) {
      return null;
    }
  }

  function setFileBase(rev, saved) {
    baseText = JSON.stringify({ rev, state: saved });
    write();
  }

  // After every change. Marks the time and tells the listeners (the progress file follows a moment later).
  function save() {
    state.savedAt = Date.now();
    write();
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error(err);
      }
    });
  }

  // fn(state) is called after every save.
  function onSave(fn) {
    listeners.push(fn);
  }

  // Returns the stored record, adding missing fields in place. Views keep these objects while the
  // learner works, so the record must stay the same object across calls.
  function record(bucket, id, make) {
    if (!bucket[id]) bucket[id] = make();
    const defaults = make();
    for (const key of Object.keys(defaults)) {
      if (!(key in bucket[id])) bucket[id][key] = defaults[key];
    }
    return bucket[id];
  }

  function lesson(id) {
    return record(state.lessons, id, freshLesson);
  }

  // resetAt marks the reset, so a merge with an older copy of the lesson does not bring the old answers back.
  function resetLesson(id) {
    state.lessons[id] = Object.assign(freshLesson(), { resetAt: Date.now() });
    save();
    return state.lessons[id];
  }

  function cardLesson(id) {
    return record(state.cards, id, freshCardLesson);
  }

  function level(id) {
    return record(state.levels, id, freshLevel);
  }

  /*
   * A feature's own persistent object (review schedule, game results, …), stored with the progress under
   * its key and so part of export, import and reset. Fields missing from a stored object are filled in
   * from makeDefault(). Without makeDefault it only looks: the stored object, or null if there is none.
   * Reset and import replace the whole state, so fetch the object again whenever a page is drawn.
   */
  function extra(key, makeDefault) {
    if (typeof key !== 'string' || !/^[a-z][a-z0-9-]*$/.test(key)) throw new Error('store.extra: "' + key + '" is not a valid key');
    const has = Object.prototype.hasOwnProperty.call(state.extras, key) && isRecord(state.extras[key]);
    if (typeof makeDefault !== 'function') return has ? state.extras[key] : null;
    if (!has) state.extras[key] = makeDefault();
    return record(state.extras, key, makeDefault);
  }

  // One entry per day with learning activity; drives the streak.
  function logActivity() {
    const key = dayKey();
    state.activity[key] = (state.activity[key] || 0) + 1;
    save();
  }

  // Consecutive days with activity, ending today (or yesterday, so the streak survives until midnight).
  function streak() {
    const day = new Date();
    if (!state.activity[dayKey(day)]) day.setDate(day.getDate() - 1);
    let count = 0;
    while (state.activity[dayKey(day)]) {
      count += 1;
      day.setDate(day.getDate() - 1);
    }
    return count;
  }

  function exportText() {
    return JSON.stringify(state, null, 2);
  }

  // An import replaces the progress, here and – served by the helper – in the file: it starts a new epoch.
  function importText(text) {
    const parsed = JSON.parse(text);
    if (!parsed || parsed.version !== 1 || typeof parsed.lessons !== 'object') {
      throw new Error(SL.L('Keine gültige Fortschrittsdatei.', 'Not a valid progress file.'));
    }
    state = Object.assign(adopt(parsed), newEpoch());
    save();
  }

  // A backup taken back: replaces the progress like an import, but theme and language stay as they are here.
  function restore(saved) {
    if (!isRecord(saved) || saved.version !== 1 || !isRecord(saved.lessons)) throw new Error(SL.L('Keine gültige Sicherung.', 'Not a valid backup.'));
    state = Object.assign(adopt(JSON.parse(JSON.stringify(saved))), { theme: state.theme, lang: state.lang }, newEpoch());
    save();
  }

  // Clears learning progress but keeps the chosen theme and language.
  function resetAll() {
    const keep = { theme: state.theme, lang: state.lang };
    state = Object.assign(fresh(), keep, newEpoch());
    save();
  }

  // ---------- Two copies of the progress ----------

  /*
   * merge(base, local, remote, options) → the progress that keeps what both copies hold. Pure: changes nothing.
   *
   * Two copies meet when this browser's progress and the progress file differ: another computer, the copy
   * opened as a file, a tab left open since. base is the version both started from (the file as this tab last
   * saw it, passed only when the file descends from it) or null when there is none.
   *
   * - Different epochs with a common past (base): a reset, an import or a restore happened on one side since
   *   the two last met. The copy with the later one wins as a whole, so progress from before it never comes back.
   * - A field only one side changed since base takes that side's value – so an old tab never undoes what
   *   another did, deletions and single resets included. Without base every difference counts as a change.
   * - A field both sides changed: done cards and lessons, passed tests, solved and read things are kept if
   *   either side has them; best scores take the higher; counters add up what each side added (without base:
   *   the higher); activity days and the logs of the features are joined; a first attempt that was wrong on
   *   either side stays wrong. Everything else takes the side that saved last.
   * - Theme and language belong to this browser and stay as they are here.
   *
   * Copies without a common past are joined: the first meeting with a file from another computer, another
   * folder, or options.carry – remote is the progress of another copy carried over (the copy opened as a file).
   * A reset of one copy never clears the other then, but progress remote saved before local was last reset is
   * left out, so a reset is not undone by joining an old copy again. The result keeps the epoch of the file
   * (remote), or with carry the one of this copy.
   */
  function merge(base, local, remote, options) {
    const o = options || {};
    const l = adopt(JSON.parse(JSON.stringify(local)));
    const r = adopt(JSON.parse(JSON.stringify(remote)));
    const mine = { theme: l.theme, lang: l.lang };
    const join = !!o.carry || (!isRecord(base) && l.epoch !== r.epoch);
    if (join) {
      if (l.resetAt && r.savedAt < l.resetAt) return l;
      // A copy from elsewhere cannot claim to be newer than now.
      r.savedAt = Math.min(r.savedAt, Date.now());
      const keep = o.carry ? { epoch: l.epoch, resetAt: l.resetAt } : { epoch: r.epoch, resetAt: r.resetAt };
      Object.assign(l, keep);
      Object.assign(r, keep);
    } else if (l.epoch !== r.epoch) {
      const localWins = l.resetAt > r.resetAt || (l.resetAt === r.resetAt && String(l.epoch) > String(r.epoch));
      return Object.assign(localWins ? l : r, mine);
    }
    // The same progress on both sides – a save that reached the file although its answer never reached this page:
    // nothing is added up twice.
    const core = (s) => Object.assign({}, s, { theme: null, lang: null, savedAt: 0 });
    if (same(core(l), core(r))) return Object.assign(l, { savedAt: Math.max(l.savedAt, r.savedAt) });
    // A base from another epoch is no common past of the two.
    let b = !join && isRecord(base) ? adopt(JSON.parse(JSON.stringify(base))) : null;
    if (b && b.epoch !== l.epoch) b = null;
    const ctx = { threeWay: !!b, localNewer: l.savedAt >= r.savedAt };
    const out = mergeValue(PROGRESS, b || undefined, l, r, ctx);
    return Object.assign(adopt(out), mine, { epoch: l.epoch, resetAt: l.resetAt });
  }

  // Equal as JSON, whatever the order of the keys.
  function same(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) || Array.isArray(b)) {
      return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
    }
    if (!isRecord(a) || !isRecord(b)) return false;
    const ka = Object.keys(a).filter((k) => a[k] !== undefined);
    const kb = Object.keys(b).filter((k) => b[k] !== undefined);
    return ka.length === kb.length && ka.every((k) => own(b, k) && same(a[k], b[k]));
  }

  const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

  /*
   * One value: unchanged, changed on one side, or a conflict for its rule. A value only one side has is kept.
   * Without base an equal value on both sides is one and the same; with base both sides may have changed it alike
   * (one review session on each computer), so the rule decides – a counter then adds up both.
   */
  function mergeValue(rule, b, l, r, ctx) {
    if (!ctx.threeWay && same(l, r)) return copy(l);
    if (ctx.threeWay && same(b, l)) return copy(r);
    if (ctx.threeWay && same(b, r)) return copy(l);
    if (l === undefined) return copy(r);
    if (r === undefined) return copy(l);
    return rule(b, l, r, ctx);
  }

  // ---------- Rules for a value both sides changed: (base, local, remote, ctx) → merged value ----------

  const newer = (b, l, r, ctx) => copy(ctx.localNewer ? l : r);
  const either = (b, l, r) => l === true || r === true;
  const higher = (b, l, r, ctx) => (Number.isFinite(l) && Number.isFinite(r) ? Math.max(l, r) : Number.isFinite(l) ? l : Number.isFinite(r) ? r : newer(b, l, r, ctx));
  // A counter: base plus what each side added; without base the higher count (the copies may share their past).
  function added(b, l, r, ctx) {
    if (!Number.isFinite(l) || !Number.isFinite(r) || !ctx.threeWay) return higher(b, l, r, ctx);
    const from = Number.isFinite(b) ? b : 0;
    return Math.max(0, l + r - from);
  }
  // A value beats an empty one (null, '').
  const filled = (b, l, r, ctx) => (l === null || l === '' ? copy(r) : r === null || r === '' ? copy(l) : newer(b, l, r, ctx));
  // A first attempt: wrong on either side stays wrong, so the task comes back for review.
  const firstTry = (b, l, r, ctx) => (l === null ? r : r === null ? l : l === false || r === false ? false : l === true || r === true ? true : newer(b, l, r, ctx));
  // The later day ('YYYY-MM-DD').
  const laterDay = (b, l, r, ctx) => (typeof l === 'string' && typeof r === 'string' ? (l > r ? l : r) : filled(b, l, r, ctx));
  // A whole record: the one with the larger value of key (a later day, more points), else the newer one.
  const largerBy = (key) => (b, l, r, ctx) => {
    const a = isRecord(l) ? l[key] : undefined;
    const z = isRecord(r) ? r[key] : undefined;
    if (a === null || a === undefined || z === null || z === undefined || typeof a !== typeof z || a === z) return newer(b, l, r, ctx);
    return copy(a > z ? l : r);
  };

  // A record field by field: spec names the rule of each field, rest the rule of every other field.
  function fields(spec, rest) {
    return (b, l, r, ctx) => {
      if (!isRecord(l) || !isRecord(r)) return isRecord(l) ? copy(l) : isRecord(r) ? copy(r) : newer(b, l, r, ctx);
      const base = isRecord(b) ? b : null;
      const out = {};
      Object.keys(l).concat(Object.keys(r).filter((k) => !own(l, k))).forEach((key) => {
        if (key === '__proto__') return;
        const rule = spec && own(spec, key) ? spec[key] : rest || newer;
        const value = mergeValue(rule, base && own(base, key) ? base[key] : undefined, own(l, key) ? l[key] : undefined, own(r, key) ? r[key] : undefined, ctx);
        if (value !== undefined) out[key] = value;
      });
      return out;
    };
  }
  const each = (rule) => fields(null, rule);

  /*
   * An append-only list of finished things (rounds), each entry a whole: entries are told apart by their content.
   * With base: the entries both sides kept, plus what each added (an entry one side dropped – folded into totals –
   * stays dropped). Without base: every entry either side has. In the order of their day; cap keeps the newest.
   */
  const log = (cap) => (b, l, r, ctx) => {
    if (!Array.isArray(l) || !Array.isArray(r)) return newer(b, l, r, ctx);
    const tally = (list) => {
      const m = new Map();
      list.forEach((x) => m.set(JSON.stringify(x), (m.get(JSON.stringify(x)) || 0) + 1));
      return m;
    };
    const nl = tally(l);
    const nr = tally(r);
    const nb = ctx.threeWay && Array.isArray(b) ? tally(b) : null;
    const want = new Map();
    new Set(Array.from(nl.keys()).concat(Array.from(nr.keys()))).forEach((k) => {
      const cl = nl.get(k) || 0;
      const cr = nr.get(k) || 0;
      if (!nb) want.set(k, Math.max(cl, cr));
      else {
        const cb = nb.get(k) || 0;
        want.set(k, Math.min(cb, cl, cr) + Math.max(0, cl - cb) + Math.max(0, cr - cb));
      }
    });
    const out = [];
    l.concat(r).forEach((x) => {
      const k = JSON.stringify(x);
      if ((want.get(k) || 0) > 0) {
        out.push(copy(x));
        want.set(k, want.get(k) - 1);
      }
    });
    const dayOf = (x) => (isRecord(x) && typeof x.day === 'string' ? x.day : '');
    const sorted = out.map((x, i) => ({ x, i })).sort((p, q) => (dayOf(p.x) < dayOf(q.x) ? -1 : dayOf(p.x) > dayOf(q.x) ? 1 : p.i - q.i)).map((p) => p.x);
    return cap ? sorted.slice(-cap) : sorted;
  };

  const CARD = fields({ done: each(either), first: each(firstTry), help: each(either), reviewed: each(either), completed: either, started: either });

  const LEVEL = fields({ testPassed: either, testBest: higher, practiceSolved: added, practiceStage: newer, bridgeRead: either, bridgeSolved: each(either) });

  // The tasks of a five-phase lesson's application come from its seed; with another seed they are other tasks.
  const APPLY = fields({ solved: each(either), inputs: each(newer), done: either });
  function apply(b, l, r, ctx) {
    if (!isRecord(l) || !isRecord(r)) return filled(b, l, r, ctx);
    if (l.seed === r.seed) return APPLY(b, l, r, ctx);
    return Object.assign(newer(b, l, r, ctx), { done: l.done === true || r.done === true });
  }
  const LESSON_FIELDS = fields({ prediction: filled, experimentRuns: added, selfExplanation: filled, explainRevealed: either, calcSolved: added,
    calcTried: added, apply, reflection: each(filled), reflectionRevealed: either, resetAt: higher });
  // A lesson reset by hand (resetLesson) wins over a copy of the lesson that has not seen the reset.
  function lesson5(b, l, r, ctx) {
    const lt = isRecord(l) ? time(l.resetAt) : 0;
    const rt = isRecord(r) ? time(r.resetAt) : 0;
    return lt !== rt ? copy(lt > rt ? l : r) : LESSON_FIELDS(b, l, r, ctx);
  }

  /*
   * The stored objects of the features (SL.store.extra). A feature without rules here is merged as a whole: the
   * side that saved last. Shapes: review.js, interview.js, market.js, calibration.js and sprint.js.
   */
  const EXTRAS = {
    review: fields({ levels: each(largerBy('last')), sessions: added, finished: largerBy('day'), session: newer }),
    interview: fields({
      problems: each(fields({ solved: either, firstTry, hints: higher, tutorHelp: either, viewed: either, steps: each(either), date: laterDay,
        attempts: added, input: newer, reasoning: filled, followUps: each(either) }))
    }),
    market: fields({
      intro: fields({ solved: each(either) }),
      quote: fields({ rounds: added, best: added, close: added, streak: newer, bestStreak: higher }),
      update: fields({ rounds: added, bestShare: higher, lastShare: newer }),
      inventory: fields({ runs: added, best: higher, last: newer })
    }),
    // Rounds leave the list only by being folded into older, oldest first: the side that folded more holds the other's counts.
    calibration: fields({ level: newer, round: newer, rounds: log(0), older: each(largerBy('n')), facts: each(added) }),
    sprint: fields({ stages: each(newer), stats: each(fields({ answered: added, correct: added, ms: added })), best: each(largerBy('points')),
      rounds: added, recent: log(50), choice: newer }),
    sync: fields({ hideFileNote: either })
  };

  const PROGRESS = fields({
    version: newer,
    lessons: each(lesson5),
    cards: each(CARD),
    levels: each(LEVEL),
    activity: each(added),
    // The place in the course: a browser that has not been anywhere yet does not clear it.
    last: filled,
    checklist: each(newer),
    checks: each(newer),
    extras: fields(EXTRAS, newer),
    savedAt: higher
  });

  /*
   * Takes over a merged progress (SL.sync). In the same epoch the stored objects are updated in place, so views
   * that hold a record stay connected to it; another epoch replaces the state. Stored in this browser, without
   * counting as a save. Returns true when the state was replaced as a whole (the page should be drawn again).
   */
  function replace(next) {
    const merged = adopt(JSON.parse(JSON.stringify(next)));
    const whole = merged.epoch !== state.epoch;
    if (whole) state = merged;
    else update(state, merged);
    write();
    return whole;
  }

  function update(target, source) {
    Object.keys(target).forEach((key) => { if (!own(source, key)) delete target[key]; });
    Object.keys(source).forEach((key) => {
      if (key === '__proto__') return;
      if (isRecord(target[key]) && isRecord(source[key])) update(target[key], source[key]);
      else if (!same(target[key], source[key])) target[key] = source[key];
    });
  }

  SL.store = {
    get state() { return state; },
    save,
    onSave,
    lesson,
    resetLesson,
    cardLesson,
    level,
    extra,
    dayKey,
    logActivity,
    streak,
    exportText,
    importText,
    restore,
    resetAll,
    merge,
    same,
    replace,
    fileBase,
    setFileBase
  };
})(window.SL = window.SL || {});
