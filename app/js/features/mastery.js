/* Mastery map: every level of every area with a mastery from 0 to 5, earned from recorded behaviour. */
(function (SL) {
  'use strict';

  const { h, callout, breadcrumb } = SL.ui;
  const L = SL.L;

  const TOP = 5;
  const RETAINED = 4;          // days of interval in mixed review for mastery 4
  const MASTERED = 16;         // … and for mastery 5,
  const INTERVIEW_NEEDED = 2;  // together with this many interview problems of the level solved without help

  const isRecord = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  // ---------- Mastery ----------

  /*
   * The mastery of a level, from what is recorded about it:
   *   0 not started · 1 started · 2 all lessons done · 3 level test passed ·
   *   4 test passed and retained in mixed review at an interval of at least 4 days ·
   *   5 retained at 16 days or more, and at least two interview problems of the level solved without help.
   * facts: { started, lessonsDone, testPassed, interval, interviewClean }; interval is 0 before the first review.
   * Nothing can be ticked by hand, and a failed review (the interval is back at 1) takes 4 and 5 back to 3.
   */
  function level(facts) {
    const f = facts || {};
    const interval = Number.isFinite(f.interval) ? f.interval : 0;
    const clean = Number.isFinite(f.interviewClean) ? f.interviewClean : 0;
    if (f.testPassed && interval >= MASTERED && clean >= INTERVIEW_NEEDED) return 5;
    if (f.testPassed && interval >= RETAINED) return 4;
    if (f.testPassed) return 3;
    if (f.lessonsDone) return 2;
    return f.started ? 1 : 0;
  }

  // An interview problem counts when its record says: solved, with no hint, no help from the tutor or the
  // interviewer, and the solution not opened before. The record is written by the interview pages and read
  // here without their code; its shape and this rule are fixed in docs/upgrade/PLAN.md ("Names").
  const solvedClean = (r) => isRecord(r) && !!r.solved && !r.viewed && r.hints === 0 && !r.tutorHelp;

  /*
   * What is recorded about a level, seen from `day`. Reads the progress without creating records.
   * { built, unlocked, hasPractice, started, lessons, lessonsCompleted, lessonsDone, nextLesson: { href, title } | null,
   *   testPassed, testBest, inReview, reviewed, interval, due, dueIn, interviewTotal, interviewClean, interviewPage }
   * dueIn: days until the next review in mixed review, negative when it is overdue; null before the first one.
   */
  function facts(lvl, day) {
    const st = SL.store.state;
    const ls = (isRecord(st.levels) && st.levels[lvl.id]) || {};
    const cards = isRecord(st.cards) ? st.cards : {};
    const legacy = isRecord(st.lessons) ? st.lessons : {};
    const built = SL.levelBuilt(lvl);
    // As on the level path: once a level has card lessons, its five-phase lessons are optional.
    const required = lvl.lessons.length
      ? lvl.lessons.map((id) => ({ href: '#/l/' + id, title: SL.cardLessons[id].title, done: SL.cardLessonComplete(id) }))
      : lvl.legacy.filter((id) => SL.lessons[id]).map((id) => ({ href: '#/lektion/' + id, title: SL.lessons[id].title, done: !!legacy[id] && SL.lessonProgress(id).complete }));
    const lessonsDone = built && required.length > 0 && required.every((it) => it.done);
    const open = required.find((it) => !it.done);
    const testPassed = built && !!ls.testPassed;
    const touched = lvl.lessons.some((id) => isRecord(cards[id]) && (cards[id].completed || Object.keys(cards[id].done || {}).length > 0)) ||
      lvl.legacy.some((id) => isRecord(legacy[id]) && legacy[id].prediction !== null && legacy[id].prediction !== undefined) ||
      ls.practiceSolved > 0 || ls.testBest > 0;

    // The schedule of mixed review, if that feature is there.
    const R = SL.review;
    const hasPractice = built && SL.practiceGenerators(lvl).length > 0;
    const inReview = !!R && hasPractice && R.workedOn(lvl);
    const record = R ? R.recordOf(lvl.id) : null;
    const reviewed = !!(record && record.last);

    const problems = SL.interviewProblems(lvl);
    const interview = SL.store.extra('interview');
    const solved = interview && isRecord(interview.problems) ? interview.problems : {};

    return {
      built,
      unlocked: built && SL.levelUnlocked(lvl),
      hasPractice,
      started: built && (touched || lessonsDone || testPassed || reviewed),
      lessons: required.length,
      lessonsCompleted: required.filter((it) => it.done).length,
      lessonsDone,
      nextLesson: open ? { href: open.href, title: open.title } : null,
      testPassed,
      testBest: Number.isFinite(ls.testBest) && ls.testBest > 0 ? ls.testBest : 0,
      inReview,
      reviewed,
      interval: reviewed ? record.interval : 0,
      due: inReview && R.isDue(record, day),
      dueIn: reviewed && record.due ? R.daysBetween(day, record.due) : null,
      interviewTotal: problems.length,
      interviewClean: problems.filter((p) => own(solved, p.id) && solvedClean(solved[p.id])).length,
      interviewPage: !!SL.routeFor('interview')
    };
  }

  /*
   * The most useful next step for a level (f: its facts with f.mastery):
   *   'planned'   the level has no content yet
   *   'locked'    not started, and the level before it is not complete
   *   'lesson'    the next open lesson (f.nextLesson); f.started tells "continue" from "start"
   *   'test'      all lessons are done: the level test
   *   'review'    due in mixed review
   *   'interview' nothing is due, and interview problems are still missing on the way to mastery 5
   *   'wait'      retained; due again in f.dueIn days
   *   'none'      nothing to link to
   */
  function nextStep(f) {
    if (!f.built) return 'planned';
    if (f.mastery < 3) {
      if (!f.started && !f.unlocked) return 'locked';
      if (f.nextLesson) return 'lesson';
      return f.hasPractice ? 'test' : 'none';
    }
    if (f.due) return 'review';
    if (f.interviewPage && f.interviewTotal >= INTERVIEW_NEEDED && f.interviewClean < INTERVIEW_NEEDED) return 'interview';
    return f.inReview ? 'wait' : 'none';
  }

  // Facts, mastery and next step of a level in one object.
  function describe(lvl, day) {
    const f = facts(lvl, day);
    f.mastery = level(f);
    f.step = nextStep(f);
    return f;
  }

  // The course in numbers, over the levels that have content: { built, started, passed, retained, due, average }.
  function summary(day) {
    const all = SL.areas.reduce((list, area) => list.concat(area.levels), []).map((lvl) => describe(lvl, day)).filter((f) => f.built);
    return {
      built: all.length,
      started: all.filter((f) => f.mastery >= 1).length,
      passed: all.filter((f) => f.mastery >= 3).length,
      retained: all.filter((f) => f.mastery >= 4).length,
      due: all.filter((f) => f.due).length,
      average: all.length ? all.reduce((sum, f) => sum + f.mastery, 0) / all.length : 0
    };
  }

  // ---------- Texts ----------

  const TITLE = L('Lernstand', 'Mastery map');

  const NAMES = [
    L('Nicht begonnen', 'Not started'),
    L('Begonnen', 'Started'),
    L('Lektionen abgeschlossen', 'Lessons done'),
    L('Level-Test bestanden', 'Level test passed'),
    L('In der Wiederholung gehalten', 'Retained in review'),
    L('Gemeistert', 'Mastered')
  ];

  const rules = () => [
    L('Noch nichts in diesem Level bearbeitet.', 'Nothing in this level worked on yet.'),
    L('Mindestens eine Karte oder eine Übungs- oder Testaufgabe des Levels bearbeitet.', 'At least one card, practice task or test task of the level worked on.'),
    L('Jede Lektion des Levels abgeschlossen.', 'Every lesson of the level completed.'),
    L('Den Level-Test bestanden (' + SL.levels.TEST_PASS + ' von ' + SL.levels.TEST_PLAN.length + ' beim ersten Versuch).', 'The level test passed (' + SL.levels.TEST_PASS + ' of ' + SL.levels.TEST_PLAN.length + ' at the first attempt).'),
    L('Level-Test bestanden und in der gemischten Wiederholung ein Intervall von mindestens ' + RETAINED + ' Tagen erreicht.', 'Level test passed, and an interval of at least ' + RETAINED + ' days reached in mixed review.'),
    L('Ein Intervall von mindestens ' + MASTERED + ' Tagen erreicht und mindestens zwei Interview-Aufgaben des Levels ohne Hilfe gelöst.', 'An interval of at least ' + MASTERED + ' days reached, and at least two of the level’s interview problems solved without help.')
  ];

  const days = (n) => L(n === 1 ? '1 Tag' : n + ' Tage', n === 1 ? '1 day' : n + ' days');
  // n: days until due, negative when overdue.
  function dueAgain(n) {
    if (n < 0) return n === -1 ? L('seit gestern fällig', 'overdue since yesterday') : L('seit ' + -n + ' Tagen fällig', 'overdue by ' + -n + ' days');
    if (n === 0) return L('heute fällig', 'due today');
    return n === 1 ? L('morgen fällig', 'due tomorrow') : L('fällig in ' + n + ' Tagen', 'due in ' + n + ' days');
  }

  // What is on record for a level, as the short parts of one line.
  function evidence(f) {
    if (!f.built) return [L('In Vorbereitung', 'In preparation')];
    const out = [];
    if (f.started && f.lessons) out.push(f.lessonsCompleted + '/' + f.lessons + L(' Lektionen', ' lessons'));
    const total = SL.levels.TEST_PLAN.length;
    if (f.testPassed) out.push(L('Test bestanden', 'test passed') + (f.testBest ? ' (' + f.testBest + '/' + total + ')' : ''));
    else if (f.testBest) out.push(L('Test bisher ', 'test so far ') + f.testBest + '/' + total);
    if (f.inReview) {
      out.push(f.reviewed
        ? L('Intervall ', 'interval ') + days(f.interval) + ', ' + dueAgain(f.dueIn)
        : L('noch nie wiederholt', 'never reviewed'));
    }
    if (f.interviewTotal && (f.mastery >= 3 || f.interviewClean)) {
      out.push(L('Interview-Aufgaben ohne Hilfe: ', 'interview problems unaided: ') + f.interviewClean + '/' + f.interviewTotal);
    }
    return out;
  }

  function statusText(day) {
    const s = summary(day);
    if (!s.started) return null;
    return L('Ø ' + SL.fmt.fixed(s.average, 1) + ' von ' + TOP, 'Average ' + SL.fmt.fixed(s.average, 1) + ' of ' + TOP);
  }

  // ---------- Page ----------

  const levelHref = (lvl) => '#/bereich/' + lvl.area + '/' + lvl.n;

  const stat = (value, label) => h('div', { class: 'mastery-stat' }, h('strong', null, String(value)), h('span', null, label));

  // Five segments, one per mastery level reached.
  function bar(mastery) {
    return h('span', { class: 'mastery-bar', role: 'img', 'aria-label': L('Lernstand ' + mastery + ' von ' + TOP, 'Mastery ' + mastery + ' of ' + TOP) },
      Array.from({ length: TOP }, (_, k) => h('span', { class: 'mastery-seg' + (k < mastery ? ' is-on' : '') })));
  }

  const rowId = (lvl) => 'mastery-' + lvl.id;

  /*
   * The whole course at a glance: one row per area, one cell per level, the mastery as a number in the cell
   * and as the depth of one colour (an ordinal ramp in review.css). A cell brings the level's row into view.
   */
  function overview(areas) {
    function jump(lvl) {
      const row = document.getElementById(rowId(lvl));
      if (!row) return;
      row.scrollIntoView({ block: 'center' });
      const title = row.querySelector('.mastery-title');
      if (title) title.focus({ preventScroll: true });
      row.classList.remove('is-flash');
      void row.offsetWidth;   // restarts the highlight when the same cell is chosen again
      row.classList.add('is-flash');
    }
    const head = h('div', { class: 'mastery-grid-row mastery-grid-head', 'aria-hidden': 'true' },
      h('span', { class: 'mastery-grid-area' }, 'Level'),
      Array.from({ length: 8 }, (_, k) => h('span', { class: 'mastery-grid-n' }, String(k + 1))));
    const rows = areas.map(({ area, rows: levels }) => h('div', { class: 'mastery-grid-row' },
      h('a', { class: 'mastery-grid-area', href: '#/bereich/' + area.id, title: area.title },
        h('span', { class: 'area-mark area-' + area.id + ' mastery-grid-mark', 'aria-hidden': 'true' }, area.mark),
        h('span', { class: 'mastery-grid-name' }, area.short)),
      levels.map(({ lvl, f }) => {
        const label = area.short + ' ' + lvl.n + ' · ' + lvl.title + ' – ' + (f.built ? f.mastery + '/' + TOP + ' · ' + NAMES[f.mastery] : L('In Vorbereitung', 'In preparation'));
        return h('button', {
          type: 'button',
          class: 'mastery-cell ' + (f.built ? 'is-m' + f.mastery : 'is-planned'),
          title: label,
          'aria-label': label,
          onClick: () => jump(lvl)
        }, f.built ? String(f.mastery) : '·');
      })));
    const scale = h('div', { class: 'mastery-scale' },
      h('span', { class: 'mastery-scale-cells', 'aria-hidden': 'true' },
        Array.from({ length: TOP + 1 }, (_, k) => h('span', { class: 'mastery-cell is-m' + k }, String(k)))),
      h('span', { class: 'muted small' }, L('Lernstand von 0 (nicht begonnen) bis 5 (gemeistert) · „·“ in Vorbereitung · ein Feld führt zu seinem Level unten',
        'Mastery from 0 (not started) to 5 (mastered) · “·” in preparation · a cell leads to its level below')));
    return h('section', { class: 'mastery-overview', 'aria-label': L('Überblick', 'Overview') },
      h('div', { class: 'mastery-grid' }, head, rows), scale);
  }

  // The link for a level's next step; lesson titles may contain TeX.
  function stepLink(lvl, f) {
    const link = (href, label, open) => h('a', { class: 'mastery-step' + (open ? ' is-open' : ''), href, html: label });
    switch (f.step) {
      case 'locked':
        // Quiet: most of the course is locked at first. The level path offers the placement test.
        return h('a', { class: 'mastery-step is-locked', href: levelHref(lvl) }, L('Gesperrt · Level-Pfad', 'Locked · level path'));
      case 'lesson':
        return link(f.nextLesson.href, (f.started ? L('Weiter: ', 'Continue: ') : L('Starten: ', 'Start: ')) + f.nextLesson.title, true);
      case 'test':
        return link('#/test/' + lvl.id, L('Level-Test ablegen', 'Take the level test'), true);
      case 'review':
        return link('#/mix', L('Heute fällig · gemischte Wiederholung', 'Due today · mixed review'), true);
      case 'interview':
        return link('#/interview/' + lvl.id, L('Interview-Aufgaben lösen', 'Solve interview problems') + ' (' + f.interviewClean + '/' + INTERVIEW_NEEDED + ')', true);
      case 'wait':
        // Nothing is needed until the next review (the line under the title says when); practice is optional.
        return link('#/uebung/' + lvl.id, L('Bis dahin: Level-Übung', 'Until then: level practice'));
      default:
        return null;
    }
  }

  function levelRow(lvl, f) {
    return h('li', { class: 'mastery-row' + (f.built ? '' : ' is-planned'), id: rowId(lvl) },
      h('span', { class: 'mastery-num', 'aria-hidden': 'true' }, String(lvl.n)),
      h('div', { class: 'mastery-main' },
        h('a', { class: 'mastery-title', href: levelHref(lvl), 'aria-label': 'Level ' + lvl.n + ' · ' + lvl.title }, lvl.title),
        f.built ? h('div', { class: 'mastery-meter' }, bar(f.mastery), h('span', { class: 'mastery-label' }, f.mastery + '/' + TOP + ' · ' + NAMES[f.mastery])) : null,
        h('p', { class: 'mastery-evidence' }, evidence(f).join(' · '))),
      h('div', { class: 'mastery-next' }, stepLink(lvl, f)));
  }

  function render(el, id) {
    if (id !== undefined) return false;
    const day = SL.store.dayKey();
    const areas = SL.areas.map((area) => ({ area, rows: area.levels.map((lvl) => ({ lvl, f: describe(lvl, day) })) }));
    const s = summary(day);
    const page = h('div', { class: 'mastery-page' });

    page.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Training'),
      h('h1', null, TITLE),
      h('p', { class: 'lead' }, L('Jedes Level aller Bereiche mit einem Lernstand von 0 bis 5. Er wird aus dem berechnet, was du in der App getan hast – Lektionen, Level-Test, gemischte Wiederholung, Interview-Aufgaben – und lässt sich nicht von Hand setzen.',
        'Every level of every area with a mastery from 0 to 5. It is worked out from what you have done in the app – lessons, level test, mixed review, interview problems – and cannot be set by hand.'))));

    page.appendChild(h('div', { class: 'mastery-stats' },
      stat(s.started + '/' + s.built, L('Level begonnen', 'levels started')),
      stat(s.passed, L('mit bestandenem Level-Test', 'with the level test passed')),
      stat(s.retained, L('in der Wiederholung gehalten', 'retained in review')),
      stat(SL.fmt.fixed(s.average, 1), L('Lernstand im Schnitt (von ' + TOP + ')', 'average mastery (of ' + TOP + ')'))));

    if (!s.started) {
      const next = SL.nextUp();
      page.appendChild(callout('info', L('<strong>Noch steht alles auf 0.</strong> Der Lernstand wächst von selbst mit, sobald du Lektionen bearbeitest.', '<strong>Everything is still at 0.</strong> Mastery grows by itself as soon as you work through lessons.')));
      if (next) page.appendChild(h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: next.href, html: L('Zur Lektion: ', 'To the lesson: ') + next.title })));
    } else if (s.due) {
      page.appendChild(callout('info', L('<strong>' + s.due + ' Level ' + (s.due === 1 ? 'ist' : 'sind') + ' heute in der gemischten Wiederholung fällig.</strong> Eine Sitzung dauert etwa zehn Aufgaben.',
        '<strong>' + s.due + (s.due === 1 ? ' level is' : ' levels are') + ' due in mixed review today.</strong> A session takes about ten tasks.')));
      page.appendChild(h('div', { class: 'actions' }, h('a', { class: 'btn btn-primary', href: '#/mix' }, L('Zur gemischten Wiederholung', 'To mixed review'))));
    }

    page.appendChild(overview(areas));

    page.appendChild(h('details', { class: 'mastery-legend' },
      h('summary', null, L('So entsteht der Lernstand', 'How mastery is earned')),
      h('ol', { start: '0' }, rules().map((text, k) => h('li', null, h('strong', null, NAMES[k] + '. '), text))),
      h('p', { class: 'muted small' }, L('Eine höhere Stufe setzt die Nachweise der tieferen voraus; nur ein bestandener Level-Test ersetzt die Lektionen. Ein Fehler in der gemischten Wiederholung setzt das Intervall auf 1 Tag zurück – ein Level fällt dann von 4 oder 5 auf 3, bis das Intervall wieder erreicht ist.',
        'A higher mastery needs the evidence of the lower ones; only a passed level test stands in for the lessons. A mistake in mixed review resets the interval to 1 day – a level then falls from 4 or 5 back to 3 until the interval is reached again.'))));

    areas.forEach(({ area, rows }) => {
      const builtRows = rows.filter((r) => r.f.built);
      const mean = builtRows.length ? builtRows.reduce((sum, r) => sum + r.f.mastery, 0) / builtRows.length : 0;
      page.appendChild(h('section', { class: 'mastery-area' },
        h('div', { class: 'mastery-area-head' },
          h('div', { class: 'area-mark area-' + area.id + ' mastery-mark', 'aria-hidden': 'true' }, area.mark),
          h('div', null,
            h('h2', null, h('a', { href: '#/bereich/' + area.id }, area.title)),
            h('p', { class: 'muted small' }, builtRows.length
              ? L('Lernstand im Schnitt ' + SL.fmt.fixed(mean, 1) + ' von ' + TOP + ' · ' + builtRows.length + ' von ' + rows.length + ' Leveln verfügbar', 'Average mastery ' + SL.fmt.fixed(mean, 1) + ' of ' + TOP + ' · ' + builtRows.length + ' of ' + rows.length + ' levels available')
              : L('Dieser Bereich ist in Vorbereitung.', 'This area is in preparation.')))),
        h('ul', { class: 'mastery-list' }, rows.map((r) => levelRow(r.lvl, r.f)))));
    });

    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training', href: '#/training' }, { label: TITLE }]));
    el.appendChild(page);
  }

  // ---------- Registration ----------

  SL.registerRoute('stand', { title: () => TITLE, render });

  SL.registerTool({
    id: 'stand',
    order: 60,
    href: '#/stand',
    mark: '0–5',
    title: TITLE,
    blurb: L('Jedes Level mit einem Lernstand von 0 bis 5 – verdient durch Lektionen, Tests und Wiederholung, nie von Hand gesetzt.', 'Every level with a mastery from 0 to 5 – earned through lessons, tests and review, never set by hand.'),
    status: () => statusText(SL.store.dayKey())
  });

  SL.mastery = { RETAINED, MASTERED, INTERVIEW_NEEDED, level, facts, nextStep, describe, summary, evidence, statusText };
})(window.SL = window.SL || {});
