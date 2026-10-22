/* Learning progress, kept in this browser's localStorage and exportable as JSON. */
(function (SL) {
  'use strict';

  const KEY = 'stochastic-learning.v1';

  function fresh() {
    return { version: 1, lessons: {}, cards: {}, levels: {}, activity: {}, last: null, checklist: {}, checks: {}, theme: null, lang: null };
  }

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
        if (parsed && parsed.version === 1) return Object.assign(fresh(), parsed);
      }
    } catch (e) {
      // Storage can be unavailable (private mode, blocked site data); progress then lasts for this visit.
    }
    return fresh();
  }

  let state = read();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      // See read(): nothing to do when storage is unavailable.
    }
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

  function resetLesson(id) {
    state.lessons[id] = freshLesson();
    save();
    return state.lessons[id];
  }

  function cardLesson(id) {
    return record(state.cards, id, freshCardLesson);
  }

  function level(id) {
    return record(state.levels, id, freshLevel);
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

  function importText(text) {
    const parsed = JSON.parse(text);
    if (!parsed || parsed.version !== 1 || typeof parsed.lessons !== 'object') {
      throw new Error(SL.L('Keine gültige Fortschrittsdatei.', 'Not a valid progress file.'));
    }
    state = Object.assign(fresh(), parsed);
    save();
  }

  // Clears learning progress but keeps the chosen theme and language.
  function resetAll() {
    const keep = { theme: state.theme, lang: state.lang };
    state = Object.assign(fresh(), keep);
    save();
  }

  SL.store = {
    get state() { return state; },
    save,
    lesson,
    resetLesson,
    cardLesson,
    level,
    logActivity,
    streak,
    exportText,
    importText,
    resetAll
  };
})(window.SL = window.SL || {});
