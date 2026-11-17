/* Interview problems: the overview, the list of a level and the problem page with its reasoning box, answer
   check, hints, solution, self-check of the key steps and follow-up questions. The interviewer is the
   tutor in a second role (tutor.js, tutor-panel.js); this page gives it the problem and records its hints. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, progressBar } = SL.ui;
  const L = SL.L;
  const KEY = 'interview';
  const MAX_NOTES = 4000;
  const NAME = L('Interview-Aufgaben', 'Interview problems');

  const DIFFICULTY = { 1: L('Aufwärmen', 'Warm-up'), 2: 'Standard', 3: L('Schwer', 'Hard') };
  const TAGS = {
    counting: L('Zählen', 'Counting'),
    conditional: L('Bedingen', 'Conditioning'),
    bayes: 'Bayes',
    expectation: L('Erwartungswert', 'Expectation'),
    linearity: L('Linearität', 'Linearity'),
    recursion: L('Rekursion', 'Recursion'),
    symmetry: L('Symmetrie', 'Symmetry'),
    variance: L('Varianz', 'Variance'),
    distribution: L('Verteilungen', 'Distributions'),
    markov: L('Markov-Ketten', 'Markov chains'),
    martingale: L('Martingale', 'Martingales'),
    brownian: L('Brownsche Bewegung', 'Brownian motion'),
    estimation: L('Schätzen', 'Estimation'),
    'market-making': L('Market Making', 'Market making'),
    calculus: L('Analysis', 'Calculus'),
    statistics: L('Statistik', 'Statistics'),
    options: L('Optionen', 'Options')
  };
  const STATUS = {
    clean: L('Ohne Hilfe gelöst', 'Solved unaided'),
    helped: L('Mit Hilfe gelöst', 'Solved with help'),
    viewed: L('Lösung angesehen', 'Solution viewed'),
    tried: L('Begonnen', 'Started'),
    open: L('Offen', 'Open')
  };
  // The four habits Jane Street's interview guide asks of candidates.
  const HABITS = [
    [L('Methodisch vorgehen.', 'Approach it methodically.'), L('Zerlege die Aufgabe und beginne mit kleinen Fällen.', 'Break the problem down and start with small cases.')],
    [L('Klar erklären.', 'Communicate clearly.'), L('Sag, was du tust und warum – auch wenn du unsicher bist.', 'Say what you are doing and why – also when you are unsure.')],
    [L('Fehler korrigieren.', 'Correct your mistakes.'), L('Prüfe Zwischenergebnisse und nimm Korrekturen gelassen.', 'Check intermediate results and take corrections in your stride.')],
    [L('Nach dem Warum fragen.', 'Ask why.'), L('Die einfache, anschauliche Begründung schlägt den exotischen Satz.', 'The simple, intuitive argument beats the esoteric theorem.')]
  ];

  // ---------- Progress: one record per problem ----------

  // The record is read by the mastery map, so its shape is fixed (docs/upgrade/PLAN.md, "Names"):
  //   solved     the right answer was submitted
  //   firstTry   true or false once a first answer was submitted
  //   hints      hints opened on the page before the problem was solved or its solution opened
  //   tutorHelp  the interviewer gave a hint before that
  //   viewed     the solution was opened before solving
  //   steps      ticked key steps, by index
  //   date       day of the last change
  // Added for the page: attempts (answers submitted), input (the last one), reasoning (the learner's
  // notes) and followUps (model answers opened, by index).
  function freshRecord() {
    return { solved: false, firstTry: null, hints: 0, tutorHelp: false, viewed: false, steps: {}, date: null, attempts: 0, input: '', reasoning: '', followUps: {} };
  }

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const count = (x) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

  // Ticks by index: { 0: true, 2: true }.
  function ticks(raw) {
    const out = {};
    if (isRecord(raw)) Object.keys(raw).forEach((k) => { if (/^\d+$/.test(k) && raw[k]) out[k] = true; });
    return out;
  }

  // A record with every field present and of the right kind, whatever a stored or imported file holds.
  function tidy(raw) {
    const r = freshRecord();
    if (!isRecord(raw)) return r;
    r.solved = raw.solved === true;
    r.firstTry = raw.firstTry === true ? true : raw.firstTry === false ? false : null;
    r.hints = count(raw.hints);
    r.tutorHelp = raw.tutorHelp === true;
    r.viewed = raw.viewed === true;
    r.steps = ticks(raw.steps);
    r.date = typeof raw.date === 'string' ? raw.date : null;
    r.attempts = count(raw.attempts);
    r.input = typeof raw.input === 'string' ? raw.input : '';
    r.reasoning = typeof raw.reasoning === 'string' ? raw.reasoning : '';
    r.followUps = ticks(raw.followUps);
    return r;
  }

  // Looks without creating anything: a copy of the stored record, or a fresh one.
  function recordOf(id) {
    const data = SL.store.extra(KEY);
    const problems = data && isRecord(data.problems) ? data.problems : null;
    return tidy(problems && Object.prototype.hasOwnProperty.call(problems, id) ? problems[id] : null);
  }

  // Changes the stored record of a problem and saves. Fields this page does not know are kept.
  function change(id, fn) {
    const data = SL.store.extra(KEY, () => ({ problems: {} }));
    if (!isRecord(data.problems)) data.problems = {};
    const stored = Object.prototype.hasOwnProperty.call(data.problems, id) && isRecord(data.problems[id]) ? data.problems[id] : {};
    const r = Object.assign(stored, tidy(stored));
    data.problems[id] = r;
    fn(r);
    r.date = SL.store.dayKey();
    SL.store.save();
    return tidy(r);
  }

  // clean: solved without any help – the mastery map's "solved without help".
  function statusOf(r) {
    if (r.solved) return !r.viewed && r.hints === 0 && !r.tutorHelp ? 'clean' : 'helped';
    if (r.viewed) return 'viewed';
    return r.attempts > 0 || r.firstTry !== null || r.hints > 0 || r.tutorHelp || r.reasoning.trim() ? 'tried' : 'open';
  }

  const isSolved = (status) => status === 'clean' || status === 'helped';

  function levelSummary(level) {
    const out = { total: 0, solved: 0, clean: 0 };
    SL.interviewProblems(level).forEach((p) => {
      const status = statusOf(recordOf(p.id));
      out.total += 1;
      if (isSolved(status)) out.solved += 1;
      if (status === 'clean') out.clean += 1;
    });
    return out;
  }

  function summary() {
    const out = { total: 0, solved: 0, clean: 0 };
    SL.areas.forEach((area) => area.levels.forEach((level) => {
      const s = levelSummary(level);
      out.total += s.total;
      out.solved += s.solved;
      out.clean += s.clean;
    }));
    return out;
  }

  // Every problem in the order of the weekly plan: [{ problem, level, index, status }].
  function all() {
    const out = [];
    SL.studyOrder().forEach((level) => SL.interviewProblems(level).forEach((problem, index) => {
      out.push({ problem, level, index, status: statusOf(recordOf(problem.id)) });
    }));
    return out;
  }

  // What to work on next: a problem already begun; else the first open one of a level that is completed,
  // then of any level; last a problem whose solution was only viewed. Null when everything is solved.
  function nextProblem() {
    const list = all();
    const open = list.filter((it) => it.status === 'open');
    return list.find((it) => it.status === 'tried') || open.find((it) => SL.levelComplete(it.level)) || open[0] ||
      list.find((it) => it.status === 'viewed') || null;
  }

  // ---------- Checking an answer, and what the learner does on the page ----------

  // The check and the feedback of a practice task (SL.ui.taskCard). attempt: 1 for the first answer.
  function judge(problem, value, attempt, hintsLeft) {
    const choice = problem.type === 'choice';
    const correct = choice ? value === problem.answer : SL.ui.isCorrect(value, problem);
    if (correct) return { correct, message: attempt === 1 ? L('Richtig – beim ersten Versuch.', 'Correct – at the first attempt.') : L('Richtig.', 'Correct.') };
    if (choice) {
      const opt = problem.options.find((x) => x.value === value);
      return { correct, message: (opt && opt.why) || L('Noch nicht richtig. Versuche es noch einmal.', 'Not quite. Try again.') };
    }
    const mistake = SL.ui.closestMistake(value, problem);
    if (mistake) return { correct, message: L('Noch nicht richtig. ', 'Not quite. ') + mistake.message };
    if (problem.percentHint !== false && Math.abs(problem.answer) <= 1 && SL.ui.isClose(value / 100, problem.answer, problem.tol)) {
      return { correct, message: L('Fast: Gib Wahrscheinlichkeiten als Dezimalzahl (z. B. 0,43) oder mit Prozentzeichen (43 %) ein.', 'Almost: enter probabilities as a decimal (e.g. 0.43) or with a percent sign (43%).') };
    }
    return { correct, message: L('Noch nicht richtig (Versuch ', 'Not quite (attempt ') + attempt + ').' + (attempt >= 2 && hintsLeft ? L(' Ein Hinweis könnte helfen.', ' A hint might help.') : '') };
  }

  // An answer from the answer box. Returns { correct, message, record }.
  function submit(problem, value, raw, hintsLeft) {
    const before = recordOf(problem.id);
    const verdict = judge(problem, value, before.attempts + 1, hintsLeft);
    verdict.record = change(problem.id, (r) => {
      r.attempts += 1;
      if (r.firstTry === null) r.firstTry = verdict.correct;
      if (verdict.correct) r.solved = true;
      r.input = String(raw === undefined || raw === null ? '' : raw).slice(0, 200);
    });
    // Working on a problem counts for the daily streak: once when it is begun, once when it is solved.
    if (verdict.correct || before.attempts === 0) SL.store.logActivity();
    return verdict;
  }

  const locked = (r) => !r.solved && !r.viewed;

  // shown: how many hints the page now shows. Hints count as help until the problem is solved or its solution open.
  function openHint(problem, shown) {
    return change(problem.id, (r) => { if (locked(r)) r.hints = Math.max(r.hints, count(shown)); });
  }

  function reveal(problem) {
    const before = recordOf(problem.id);
    const after = change(problem.id, (r) => { if (!r.solved) r.viewed = true; });
    if (locked(before) && before.attempts === 0) SL.store.logActivity();
    return after;
  }

  // A hint from the interviewer before the problem is solved: solved with help.
  function noteHelp(problem) {
    return change(problem.id, (r) => { if (locked(r)) r.tutorHelp = true; });
  }

  function tickStep(problem, index, on) {
    return change(problem.id, (r) => {
      if (on) r.steps[index] = true;
      else delete r.steps[index];
    });
  }

  function openFollowUp(problem, index) {
    return change(problem.id, (r) => { r.followUps[index] = true; });
  }

  function saveReasoning(problem, text) {
    return change(problem.id, (r) => { r.reasoning = String(text || '').slice(0, MAX_NOTES); });
  }

  // Forgets everything about one problem; the other problems stay as they are.
  function reset(problem) {
    const data = SL.store.extra(KEY);
    if (!data || !isRecord(data.problems) || !Object.prototype.hasOwnProperty.call(data.problems, problem.id)) return;
    delete data.problems[problem.id];
    SL.store.save();
  }

  // ---------- Addresses ----------

  // #/interview · #/interview/<level id> · #/interview/<level id>/<k> · #/interview/<problem id>
  function locate(id, sub, rest) {
    if (id === undefined) return { page: 'overview' };
    if ((rest || []).length > 2) return null;
    const direct = sub === undefined ? SL.locateInterview(id) : null;
    if (direct) return { page: 'problem', level: direct.level, index: direct.index };
    const level = SL.levelById(id);
    if (!level) return null;
    if (sub === undefined) return { page: 'level', level };
    const k = /^[1-9]\d*$/.test(sub) ? Number(sub) : 0;
    return k && k <= SL.interviewProblems(level).length ? { page: 'problem', level, index: k - 1 } : null;
  }

  const problemHref = (level, index) => '#/interview/' + level.id + '/' + (index + 1);
  const levelPath = (level) => '#/bereich/' + level.area + '/' + level.n;

  // ---------- Shared pieces of the pages ----------

  function statusChip(status) {
    return h('span', { class: 'chip interview-chip is-' + status + (status === 'clean' ? ' chip-ok' : status === 'tried' ? ' chip-live' : '') }, STATUS[status]);
  }

  const tagNames = (p) => (p.tags || []).map((t) => TAGS[t] || t);

  const solvedText = (s) => s.solved + '/' + s.total + L(' gelöst', ' solved');

  // One row per problem: its number or a tick, the title, difficulty and topics, and how far the learner got.
  function problemList(level) {
    return h('ol', { class: 'interview-list' }, SL.interviewProblems(level).map((p, i) => {
      const status = statusOf(recordOf(p.id));
      return h('li', { class: 'interview-item is-' + status },
        h('a', { class: 'interview-link', href: problemHref(level, i) },
          h('span', { class: 'interview-dot', 'aria-hidden': 'true' }, isSolved(status) ? '✓' : String(i + 1)),
          h('span', { class: 'interview-text' },
            h('span', { class: 'interview-name' }, p.title),
            h('span', { class: 'interview-meta' }, [DIFFICULTY[p.difficulty]].concat(tagNames(p)).join(' · '))),
          status === 'open' ? null : statusChip(status)));
    }));
  }

  function levelBlock(level) {
    const s = levelSummary(level);
    return h('section', { class: 'interview-level' },
      h('div', { class: 'interview-level-head' },
        h('h3', null, 'Level ' + level.n + ' · ' + level.title),
        h('span', { class: 'chip' + (s.solved === s.total ? ' chip-ok' : '') }, solvedText(s))),
      SL.levelComplete(level) ? null : h('p', { class: 'muted small interview-level-note' },
        L('Baut auf diesem Level auf, das du noch nicht abgeschlossen hast. ', 'Builds on this level, which you have not completed yet. '),
        h('a', { href: levelPath(level) }, L('Zum Level-Pfad', 'To the level path'))),
      problemList(level));
  }

  // ---------- Overview: every level with its problems ----------

  let shownArea = 'all'; // the filter of the overview, kept while the app is open

  function renderOverview(el) {
    const s = summary();
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }, { label: NAME }]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Training · wie im Trading-Interview', 'Training · as in a trading interview')),
      h('h1', null, NAME),
      h('p', { class: 'lead' }, L('Offene Aufgaben in mehreren Schritten, wie sie Market-Making-Firmen im Interview stellen. Es zählt dein Weg: Erkläre, wie du vorgehst, prüfe kleine Fälle und begründe dein Ergebnis – allein mit Hinweisen und Lösung oder im Gespräch mit dem Interviewer.',
        'Open, multi-step problems of the kind market-making firms ask in interviews. What counts is your reasoning: explain your approach, check small cases and justify your result – on your own with hints and the solution, or in conversation with the interviewer.')),
      s.total ? h('div', { class: 'interview-progress' }, progressBar(s.solved, s.total)) : null,
      s.total ? h('p', { class: 'muted small' }, L(
        s.solved + ' von ' + s.total + ' Aufgaben gelöst' + (s.solved ? ', davon ' + s.clean + ' ohne Hilfe' : ''),
        s.solved + ' of ' + s.total + ' problems solved' + (s.solved ? ', ' + s.clean + ' of them unaided' : ''))) : null));
    if (!s.total) {
      el.appendChild(callout('info', L('Die Interview-Aufgaben sind in Vorbereitung.', 'The interview problems are in preparation.')));
      return;
    }

    const next = nextProblem();
    if (next) {
      el.appendChild(h('div', { class: 'interview-next' },
        h('div', { class: 'interview-next-text' },
          h('p', { class: 'eyebrow' }, next.status === 'tried' ? L('Weitermachen', 'Continue') : L('Als Nächstes', 'Up next')),
          h('p', { class: 'interview-next-title' }, next.problem.title),
          h('p', { class: 'muted small' }, SL.areaById(next.level.area).short + ' ' + next.level.n + ' · ' + next.level.title + ' · ' + DIFFICULTY[next.problem.difficulty])),
        h('a', { class: 'btn btn-primary', href: problemHref(next.level, next.index) }, L('Aufgabe öffnen', 'Open the problem'))));
    } else {
      el.appendChild(callout('ok', L('Alle Interview-Aufgaben sind gelöst. Mit dem Interviewer kannst du jede noch einmal im Gespräch durchgehen.',
        'Every interview problem is solved. With the interviewer you can go through any of them again as a conversation.')));
    }

    el.appendChild(h('section', { class: 'interview-habits' },
      h('p', { class: 'interview-label' }, L('Worauf Interviewer achten', 'What interviewers look for')),
      h('ul', null, HABITS.map(([title, text]) => h('li', null, h('strong', null, title), ' ' + text))),
      h('p', { class: 'muted small' }, L('Nach dem Interview-Leitfaden von Jane Street: Ein Interview ist eher ein Gespräch als ein Quiz, und die richtige Zahl allein genügt nicht.',
        'After Jane Street’s interview guide: an interview is more like a conversation than a quiz, and the right number alone is not enough.'))));

    const areas = SL.areas.filter((a) => a.levels.some((l) => SL.interviewProblems(l).length));
    if (!areas.some((a) => a.id === shownArea)) shownArea = 'all';
    const list = h('div', { class: 'interview-areas' });
    const draw = () => {
      clear(list);
      areas.filter((a) => shownArea === 'all' || a.id === shownArea).forEach((area) => {
        list.appendChild(h('section', { class: 'interview-area' },
          h('h2', null, area.title),
          area.levels.filter((l) => SL.interviewProblems(l).length).map(levelBlock)));
      });
      typeset(list);
    };
    if (areas.length > 1) {
      el.appendChild(h('div', { class: 'interview-filter' }, SL.ui.segmented({
        value: shownArea,
        options: [{ value: 'all', label: L('Alle', 'All') }].concat(areas.map((a) => ({ value: a.id, label: a.short }))),
        onChange: (value) => {
          shownArea = value;
          draw();
        }
      }).el));
    }
    el.appendChild(list);
    draw();
  }

  // ---------- The problems of one level (where the node on the level path leads) ----------

  function renderLevel(el, level) {
    const area = SL.areaById(level.area);
    el.appendChild(breadcrumb([
      { label: L('Kurs', 'Course'), href: '#/kurs' },
      { label: area.title, href: '#/bereich/' + area.id },
      { label: 'Level ' + level.n, href: levelPath(level) },
      { label: NAME }
    ]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + ' · ' + NAME),
      h('h1', null, level.title),
      h('p', { class: 'lead' }, L('Optional: offene Aufgaben zu diesem Level, von leicht nach schwer, wie sie im Trading-Interview vorkommen. Erkläre deinen Weg – schriftlich für dich oder im Gespräch mit dem Interviewer. Für den Abschluss des Levels brauchst du sie nicht.',
        'Optional: open problems for this level, from easy to hard, of the kind asked in trading interviews. Explain your reasoning – in writing for yourself or in conversation with the interviewer. You do not need them to complete the level.'))));
    if (SL.interviewProblems(level).length) {
      el.appendChild(h('div', { class: 'interview-areas' }, levelBlock(level)));
    } else {
      el.appendChild(callout('info', L('Für dieses Level gibt es noch keine Interview-Aufgaben.', 'There are no interview problems for this level yet.')));
    }
    el.appendChild(h('div', { class: 'actions' },
      h('a', { class: 'btn btn-ghost', href: levelPath(level) }, L('Zum Level-Pfad', 'To the level path')),
      h('a', { class: 'btn btn-ghost', href: '#/interview' }, L('Alle Interview-Aufgaben', 'All interview problems'))));
  }

  // ---------- One problem ----------

  // The panel keeps each conversation with the interviewer while the app is open. A reset or an import of the
  // whole progress replaces the stored state without a reload; the conversations about the old record go with it,
  // so the interviewer never carries on from a problem the record no longer calls solved.
  const talks = new Set();
  let talksState = null;
  function talkAbout(id) {
    if (talksState !== SL.store.state) {
      if (SL.tutorPanel) talks.forEach((old) => SL.tutorPanel.forget(old));
      talks.clear();
      talksState = SL.store.state;
    }
    talks.add(id);
  }

  // The answer as the solution block states it; a rounded value is marked as such.
  function answerLine(p) {
    if (p.type === 'choice') {
      const right = p.options.find((o) => o.value === p.answer);
      return right ? right.label : '';
    }
    if (p.answerText) return p.answerText;
    const rounded = Number(p.answer.toPrecision(6));
    return (rounded === p.answer ? '' : '≈ ') + SL.fmt.num(rounded, 10) + (p.unit ? ' ' + p.unit : '');
  }

  function renderProblem(el, level, index) {
    const problems = SL.interviewProblems(level);
    const p = problems[index];
    const area = SL.areaById(level.area);
    const choice = p.type === 'choice';
    const hints = p.hints || [];
    const steps = p.steps || [];
    const followUps = p.followUps || [];
    // Reset and import replace the whole stored state; a note saved late must not land in the new one.
    const state = SL.store.state;
    let rec = recordOf(p.id);
    let hintsShown = Math.min(rec.hints, hints.length);
    const earlier = rec.attempts;
    const log = []; // the answers of this visit, as the interviewer reads them

    el.appendChild(breadcrumb([
      { label: L('Kurs', 'Course'), href: '#/kurs' },
      { label: area.title, href: '#/bereich/' + area.id },
      { label: 'Level ' + level.n, href: levelPath(level) },
      { label: NAME, href: '#/interview/' + level.id },
      { label: L('Aufgabe ', 'Problem ') + (index + 1) }
    ]));

    const statusSlot = h('span', { class: 'interview-status', 'aria-live': 'polite' });
    const page = h('div', { class: 'interview-page' },
      h('header', { class: 'page-head' },
        h('p', { class: 'eyebrow' }, L('Interview-Aufgabe ', 'Interview problem ') + (index + 1) + L(' von ', ' of ') + problems.length + ' · ' + area.short + ' ' + level.n),
        h('h1', null, p.title),
        h('div', { class: 'interview-tags' },
          h('span', { class: 'chip interview-difficulty is-' + p.difficulty }, DIFFICULTY[p.difficulty]),
          tagNames(p).map((t) => h('span', { class: 'chip' }, t)),
          statusSlot)));
    el.appendChild(page);

    // ----- The learner's reasoning -----

    let noteTimer = null;
    const notes = h('textarea', {
      class: 'notes interview-notes',
      id: 'interview-notes',
      rows: '5',
      maxlength: String(MAX_NOTES),
      placeholder: L('Ansatz, Zwischenschritte, Plausibilitätscheck …', 'Approach, intermediate steps, sanity check …')
    });
    notes.value = rec.reasoning;
    function saveNotes() {
      noteTimer = null;
      if (SL.store.state !== state || notes.value === rec.reasoning) return;
      rec = saveReasoning(p, notes.value);
      drawStatus();
    }
    function flushNotes() {
      if (noteTimer === null) return;
      clearTimeout(noteTimer);
      saveNotes();
    }
    notes.addEventListener('input', () => {
      clearTimeout(noteTimer);
      noteTimer = setTimeout(saveNotes, 400);
    });
    notes.addEventListener('change', flushNotes);

    // ----- The answer box: checked like a practice task -----

    const feedback = h('div', { class: 'task-feedback', 'aria-live': 'polite' });
    const checkBtn = h('button', { type: 'button', class: 'btn btn-primary', onClick: () => check() }, L('Prüfen', 'Check'));
    let readValue;
    let readRaw;
    let inputRow;
    let disableInput;
    if (choice) {
      const radios = p.options.map((opt) => {
        const radio = h('input', { type: 'radio', name: 'interview-answer', value: String(opt.value), checked: rec.input === String(opt.value) });
        return { opt, radio, label: h('label', { class: 'choice' }, radio, h('span', { html: opt.label })) };
      });
      inputRow = h('div', null,
        h('div', { class: 'choice-list' }, radios.map((r) => r.label)),
        h('div', { class: 'answer-row choice-check' }, checkBtn));
      const chosen = () => radios.find((r) => r.radio.checked);
      readValue = () => (chosen() ? { ok: true, raw: chosen().radio.value, value: chosen().opt.value } : { ok: false, error: L('Bitte eine Antwort wählen.', 'Please choose an answer.') });
      readRaw = () => (chosen() ? SL.tutor.plain(chosen().opt.label) : '');
      disableInput = () => radios.forEach((r) => { r.radio.disabled = true; });
    } else {
      const preview = h('span', { class: 'task-preview' });
      const input = h('input', {
        type: 'text',
        class: 'answer-input',
        inputmode: 'decimal',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: p.placeholder || L('z. B. 14; 5/36; 0,25', 'e.g. 14; 5/36; 0.25'),
        'aria-label': L('Antwort', 'Answer'),
        onInput: () => SL.ui.answerPreview(preview, input.value),
        onKeydown: (e) => { if (e.key === 'Enter') check(); }
      });
      input.value = rec.input;
      inputRow = h('div', null,
        h('div', { class: 'answer-row' }, input,
          p.unit ? h('span', { class: 'answer-unit', html: p.unit }) : null,
          checkBtn,
          preview),
        SL.ui.mathKeys(input, SL.ui.keysFor(p, [p.prompt, p.solution].concat(hints))));
      readValue = () => {
        const r = SL.expr.evaluate(input.value);
        return r.ok ? { ok: true, raw: input.value, value: r.value } : r;
      };
      readRaw = () => input.value.trim();
      disableInput = () => { input.disabled = true; };
    }

    function setFeedback(kind, html) {
      feedback.className = 'task-feedback is-' + kind;
      feedback.innerHTML = html;
      typeset(feedback);
    }

    const hintBox = h('div', { class: 'task-hints' });
    const hintBtn = hints.length ? h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: () => showHint(true) }, L('Hinweis', 'Hint')) : null;
    const solutionBtn = h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: () => {
      flushNotes();
      rec = reveal(p);
      showDebrief();
      afterChange();
    } }, L('Lösung zeigen', 'Show solution'));
    const helpNote = h('span', { class: 'muted small interview-help-note' }, L('Hinweise und die Lösung zählen als Hilfe.', 'Hints and the solution count as help.'));

    function showHint(byLearner) {
      if (hintsShown >= hints.length && byLearner) return;
      if (byLearner) hintsShown += 1;
      clear(hintBox);
      hints.slice(0, hintsShown).forEach((text, i) => {
        hintBox.appendChild(h('div', { class: 'hint', html: '<strong>' + L('Hinweis ', 'Hint ') + (i + 1) + ':</strong> ' + text }));
      });
      typeset(hintBox);
      if (hintBtn) {
        hintBtn.disabled = hintsShown >= hints.length;
        if (hintsShown > 0 && hintsShown < hints.length) hintBtn.textContent = L('Weiterer Hinweis', 'Another hint');
      }
      if (byLearner) {
        rec = openHint(p, hintsShown);
        afterChange();
      }
    }

    function check() {
      if (rec.solved) return;
      const r = readValue();
      if (!r.ok) {
        setFeedback('warn', r.error);
        if (readRaw()) log.push({ answer: readRaw(), result: 'invalid input', feedback: SL.tutor.plain(r.error) });
        SL.tutor.refresh();
        return;
      }
      flushNotes();
      const verdict = submit(p, r.value, r.raw, hintsShown < hints.length);
      rec = verdict.record;
      const picked = choice ? p.options.find((x) => x.value === r.value) : null;
      log.push({ answer: picked ? SL.tutor.plain(picked.label) : String(r.raw).trim(), result: verdict.correct ? 'correct' : 'wrong', feedback: SL.tutor.plain(verdict.message) });
      if (verdict.correct) markSolved(verdict.message);
      else setFeedback('bad', verdict.message);
      afterChange();
    }

    function markSolved(message) {
      card.classList.add('is-solved');
      disableInput();
      checkBtn.hidden = true;
      setFeedback('ok', message);
      showDebrief();
    }

    // ----- After solving or opening the solution: solution, self-check, follow-ups -----

    const debrief = h('div', { class: 'interview-debrief', hidden: true });

    function showDebrief() {
      solutionBtn.hidden = true;
      helpNote.hidden = true;
      // The worked solution says more than any hint; the hints already opened stay in view.
      if (hintBtn) hintBtn.hidden = true;
      nextBtn.classList.add('btn-primary');
      if (!debrief.hidden) return;
      debrief.hidden = false;

      const answer = answerLine(p);
      debrief.appendChild(h('section', { class: 'interview-part' },
        h('h2', null, L('Lösungsweg', 'Worked solution')),
        h('div', { class: 'task-solution interview-solution' },
          answer ? h('p', { class: 'interview-answer', html: '<strong>' + L('Antwort: ', 'Answer: ') + '</strong>' + answer }) : null,
          h('div', { html: p.solution || '' }))));

      if (steps.length) {
        const tally = h('p', { class: 'muted small', 'aria-live': 'polite' });
        const drawTally = () => {
          const n = steps.filter((_, i) => rec.steps[i]).length;
          tally.textContent = n + L(' von ', ' of ') + steps.length + L(' Schritten abgehakt', ' steps ticked');
        };
        debrief.appendChild(h('section', { class: 'interview-part' },
          h('h2', null, L('Selbstcheck: die Schlüsselschritte', 'Self-check: the key steps')),
          h('p', { class: 'muted small' }, L('Darauf achtet ein Interviewer. Hake ab, was in deiner eigenen Lösung vorkam – ehrlich, nur für dich.',
            'This is what an interviewer looks for. Tick what your own solution contained – honestly, just for you.')),
          h('ul', { class: 'interview-steps' }, steps.map((text, i) => {
            const box = h('input', { type: 'checkbox', checked: !!rec.steps[i] });
            const row = h('li', { class: 'interview-step' + (rec.steps[i] ? ' is-on' : '') },
              h('span', { class: 'interview-step-text', html: text }),
              h('label', { class: 'interview-had' }, box, h('span', null, L('Hatte ich', 'I had this'))));
            box.addEventListener('change', () => {
              rec = tickStep(p, i, box.checked);
              row.classList.toggle('is-on', box.checked);
              drawTally();
              afterChange();
            });
            return row;
          })),
          tally));
        drawTally();
      }

      if (followUps.length) {
        debrief.appendChild(h('section', { class: 'interview-part' },
          h('h2', null, L('Nachfragen', 'Follow-up questions')),
          h('p', { class: 'muted small' }, L('So geht ein Interview nach der richtigen Antwort weiter. Beantworte jede Nachfrage erst selbst – laut oder schriftlich –, dann vergleiche.',
            'This is how an interview goes on after the right answer. Answer each question yourself first – aloud or in writing – then compare.')),
          h('ol', { class: 'interview-followups' }, followUps.map((f, i) => {
            const model = h('div', { class: 'interview-model', hidden: !rec.followUps[i], html: '<strong>' + L('Musterantwort: ', 'Model answer: ') + '</strong>' + f.a });
            const btn = h('button', { type: 'button', class: 'btn btn-small btn-ghost', hidden: !!rec.followUps[i], onClick: () => {
              rec = openFollowUp(p, i);
              model.hidden = false;
              btn.hidden = true;
              afterChange();
            } }, L('Musterantwort zeigen', 'Show model answer'));
            return h('li', { class: 'interview-followup' }, h('div', { class: 'interview-question', html: f.q }), btn, model);
          }))));
      }
      typeset(debrief);
    }

    // ----- Status, the interviewer, navigation -----

    const resetBtn = h('button', { type: 'button', class: 'btn btn-small btn-ghost interview-reset', onClick: () => {
      if (!window.confirm(L('Deinen Stand zu dieser Aufgabe löschen – Antwort, Hinweise, Überlegung und Häkchen? Auch das Gespräch mit dem Interviewer beginnt dann neu.',
        'Delete your record for this problem – answer, hints, reasoning and ticks? The conversation with the interviewer starts afresh as well.'))) return;
      clearTimeout(noteTimer);
      noteTimer = null;
      reset(p);
      if (SL.tutorPanel) SL.tutorPanel.forget(target.id);
      SL.app.route();
    } }, L('Aufgabe zurücksetzen', 'Reset this problem'));

    function drawStatus() {
      const status = statusOf(rec);
      clear(statusSlot);
      if (status !== 'open') statusSlot.appendChild(statusChip(status));
      resetBtn.hidden = !rec.date;
    }

    // The record changed: the page shows it, and an open panel follows.
    function afterChange() {
      drawStatus();
      SL.tutor.refresh();
    }

    const where = [area.title, 'Level ' + level.n + ' · ' + level.title].map(SL.tutor.plain).join(' › ') +
      ' › interview problem ' + (index + 1) + ' of ' + problems.length;
    const target = {
      id: 'interview:' + p.id,
      role: 'interviewer',
      label: L('Interview · ', 'Interview · ') + p.title,
      alive: () => page.isConnected,
      onHelp: () => {
        rec = noteHelp(p);
        drawStatus();
      },
      snapshot: () => SL.tutor.interviewContext(p, {
        attempts: log,
        earlierAttempts: earlier,
        hintsShown,
        solved: rec.solved,
        revealed: rec.viewed,
        draft: rec.solved ? '' : readRaw(),
        reasoning: notes.value,
        steps: Object.keys(rec.steps).map(Number),
        followUps: Object.keys(rec.followUps).map(Number),
        helped: rec.tutorHelp
      }, { where })
    };

    const invite = h('div', { class: 'interview-invite' },
      h('div', { class: 'interview-invite-text' },
        h('strong', null, L('Als Gespräch üben', 'Practise it as a conversation')),
        h('span', null, L('Der Interviewer stellt dir die Aufgabe, fragt nach deinem Vorgehen und hakt nach – wie im echten Interview.',
          'The interviewer poses the problem, asks about your approach and probes – as in a real interview.'))),
      h('button', { type: 'button', class: 'btn', onClick: () => {
        SL.tutor.setFocus(target);
        if (SL.tutorPanel) SL.tutorPanel.open();
      } }, L('Interviewer öffnen', 'Open the interviewer')));
    // The page's own way to the interviewer, so the panel shows no floating button beside it.
    target.entry = invite.querySelector('.btn');

    const card = h('section', { class: 'task interview-card' },
      h('div', { class: 'task-prompt prose', html: p.prompt }),
      invite,
      h('label', { class: 'interview-label', for: 'interview-notes' }, L('Deine Überlegung', 'Your reasoning')),
      h('p', { class: 'muted small interview-note-help' }, L('Freiwillig, aber im Interview zählt der Weg: Notiere in Stichworten, wie du vorgehst. Der Interviewer liest hier mit.',
        'Optional, but in an interview the reasoning counts: jot down how you proceed. The interviewer reads along here.')),
      notes,
      h('p', { class: 'interview-label' }, L('Deine Antwort', 'Your answer')),
      inputRow,
      feedback,
      h('div', { class: 'task-actions' }, hintBtn, solutionBtn, helpNote),
      hintBox);
    page.appendChild(card);
    page.appendChild(debrief);

    // Forward: the next problem of the level; after its last one the next lesson of the course, since the
    // problems are an optional stop on the way. It becomes the main button once the problem is solved or revealed.
    const last = index + 1 >= problems.length;
    const lesson = last && typeof SL.nextUp === 'function' ? SL.nextUp() : null;
    const nextBtn = !last
      ? h('a', { class: 'btn', href: problemHref(level, index + 1) }, L('Nächste Aufgabe →', 'Next problem →'))
      : lesson
        ? h('a', { class: 'btn', href: lesson.href }, L('Weiter: ', 'Next: ') + lesson.title)
        : h('a', { class: 'btn', href: '#/interview' }, L('Alle Interview-Aufgaben', 'All interview problems'));
    page.appendChild(h('div', { class: 'actions interview-nav' },
      nextBtn,
      index > 0 ? h('a', { class: 'btn btn-ghost', href: problemHref(level, index - 1) }, L('← Vorherige Aufgabe', '← Previous problem')) : null,
      h('a', { class: 'btn btn-ghost', href: levelPath(level) }, L('Zum Level-Pfad', 'To the level path')),
      !last || lesson ? h('a', { class: 'btn btn-ghost', href: '#/interview' }, L('Alle Interview-Aufgaben', 'All interview problems')) : null,
      resetBtn));

    // What an earlier visit left: opened hints, a solved problem, an opened solution.
    if (hintsShown) showHint(false);
    if (rec.solved) markSolved(L('Bereits gelöst.', 'Already solved.'));
    else if (rec.viewed) showDebrief();
    drawStatus();
    talkAbout(target.id);
    SL.tutor.setFocus(target);

    // On leaving the page a note still waiting to be saved is written.
    return flushNotes;
  }

  // ---------- Registration ----------

  SL.registerRoute('interview', {
    title: (id, sub) => {
      const at = locate(id, sub);
      if (at && at.page === 'problem') return SL.interviewProblems(at.level)[at.index].title + ' · ' + NAME;
      return at && at.page === 'level' ? NAME + ' · Level ' + at.level.n : NAME;
    },
    nav: (id, sub) => {
      const at = locate(id, sub);
      return at && at.level ? at.level.area : 'training';
    },
    render(el, id, sub, rest) {
      const at = locate(id, sub, rest);
      if (!at) return false;
      if (at.page === 'overview') return renderOverview(el);
      if (at.page === 'level') return renderLevel(el, at.level);
      return renderProblem(el, at.level, at.index);
    }
  });

  SL.registerTool({
    id: 'interview',
    order: 20,
    href: '#/interview',
    mark: '?',
    title: NAME,
    blurb: L('Offene Aufgaben wie im Trading-Interview: Vorgehen erklären, rechnen, Nachfragen beantworten – allein oder mit dem Interviewer.',
      'Open problems as in a trading interview: explain your approach, calculate, answer follow-ups – on your own or with the interviewer.'),
    status: () => {
      const s = summary();
      return s.total ? s.solved + L(' von ', ' of ') + s.total + L(' gelöst', ' solved') : null;
    }
  });

  // On the level path: how many problems the level has and how many are solved.
  SL.registerLevelExtra((level) => {
    const s = levelSummary(level);
    if (!s.total) return null;
    const helped = s.solved - s.clean;
    return {
      href: '#/interview/' + level.id,
      icon: s.solved === s.total ? '✓' : '?',
      title: NAME,
      meta: L('Optional · wie im Trading-Interview · ', 'Optional · as in a trading interview · ') + solvedText(s) +
        (helped ? L(', davon ' + helped + ' mit Hilfe', ', ' + helped + ' with help') : ''),
      state: s.solved === s.total ? 'done' : 'extra'
    };
  });

  SL.interview = {
    DIFFICULTY,
    TAGS,
    STATUS,
    HABITS,
    freshRecord,
    recordOf,
    statusOf,
    levelSummary,
    summary,
    all,
    nextProblem,
    judge,
    submit,
    openHint,
    reveal,
    noteHelp,
    tickStep,
    openFollowUp,
    saveReasoning,
    reset,
    locate,
    answerLine
  };
})(window.SL = window.SL || {});
