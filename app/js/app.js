/* Router, home page and the views of the original five-phase lessons. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, button, callout, breadcrumb, progressBar } = SL.ui;
  const L = SL.L;

  function view() {
    return document.getElementById('app');
  }

  function parseHash() {
    return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  }

  function lessonHref(lessonId, phaseId) {
    return '#/lektion/' + lessonId + (phaseId ? '/' + phaseId : '');
  }

  function pdfLink(key, note) {
    return h('li', null,
      h('a', { href: SL.pdfHref(key), target: '_blank', rel: 'noopener' }, SL.pdfs[key].title),
      note ? h('span', { class: 'muted' }, ' – ' + note) : null);
  }

  // ---------- Home ----------

  const levelLine = (level) => SL.areaById(level.area).title + ' · Level ' + level.n + ': ' + level.title;

  // The home page: "Today" first, the one place that says what to do now; then the areas and the training
  // tools; everything longer (the plan, the checkpoint, the background) folded away below.
  function renderHome(el) {
    const plan = SL.todayPlan();
    el.appendChild(plan.started ? todayCard(plan) : startCard(plan));

    el.appendChild(h('section', { class: 'section' },
      h('div', { class: 'section-head' },
        h('h2', null, L('Deine Bereiche', 'Your areas')),
        h('a', { href: '#/kurs' }, L('Kursübersicht', 'Course overview'))),
      h('div', { class: 'area-rows' }, SL.areas.map(areaRow))));

    // Training tools come from the features (SL.registerTool); without any, the section is left out.
    if (SL.tools().length) {
      el.appendChild(h('section', { class: 'section' },
        h('div', { class: 'section-head' },
          h('h2', null, 'Training'),
          h('a', { href: '#/training' }, L('Alle Werkzeuge', 'All tools'))),
        h('div', { class: 'tool-grid is-compact' }, SL.tools().map((tool) => toolCard(tool, true)))));
    }

    el.appendChild(h('section', { class: 'section' },
      h('h2', null, L('Plan und Hintergrund', 'Plan and background')),
      h('div', { class: 'folds' }, weekFold(plan.next), howFold(), whyFold(), renderCheckpoint(), standardFold())));
  }

  const streakText = (n) => L(n + (n === 1 ? ' Tag' : ' Tage') + ' in Folge', n + (n === 1 ? ' day' : ' days') + ' in a row');

  // A row of the "Today" card that leads to one thing to do.
  function todayRow(mark, title, meta, href) {
    return h('a', { class: 'today-row', href },
      h('span', { class: 'tool-mark', 'aria-hidden': 'true' }, mark),
      h('span', { class: 'today-row-text' },
        h('span', { class: 'today-row-title' }, title),
        h('span', { class: 'today-row-meta' }, meta)),
      h('span', { class: 'today-go', 'aria-hidden': 'true' }, '›'));
  }

  function todayCard(plan) {
    const next = plan.next;
    const date = new Date().toLocaleDateString(SL.lang === 'en' ? 'en-GB' : 'de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    const main = next
      ? h('div', { class: 'today-main' },
        h('div', { class: 'today-text' },
          h('p', { class: 'eyebrow' }, plan.resume ? L('Weitermachen', 'Carry on') : L('Nächste Lektion', 'Next lesson')),
          h('p', { class: 'today-title' }, next.title),
          h('p', { class: 'muted small' }, levelLine(next.level))),
        h('a', { class: 'btn btn-primary btn-large', href: next.href }, plan.resume ? L('Fortsetzen', 'Resume') : L('Starten', 'Start')))
      : h('div', { class: 'today-main' },
        h('div', { class: 'today-text' },
          h('p', { class: 'eyebrow' }, L('Alles Verfügbare erledigt', 'Everything available is done')),
          h('p', { class: 'today-title' }, L('Bis neue Level kommen: Training, Level-Übungen und Fehler wiederholen.', 'Until new levels arrive: training, level practice and reviewing mistakes.'))));
    const rows = [];
    if (plan.review) rows.push(todayRow(plan.review.mark || '↻', plan.review.title, plan.review.text, plan.review.href));
    if (plan.interview) {
      const at = plan.interview.level;
      rows.push(todayRow('?', L('Interview-Aufgabe', 'Interview problem') + ': ' + plan.interview.problem.title,
        SL.areaById(at.area).short + ' ' + at.n + ' · ' + at.title + L(' · Level abgeschlossen', ' · level completed'), plan.interview.href));
    }
    return h('section', { class: 'today' },
      h('div', { class: 'today-head' },
        h('div', null,
          h('h1', { class: 'today-heading' }, L('Heute', 'Today')),
          h('p', { class: 'muted small today-date' }, date)),
        h('span', { class: 'chip today-streak' + (plan.streak ? ' is-on' : '') },
          plan.streak ? [h('span', { 'aria-hidden': 'true' }, '🔥 '), streakText(plan.streak)] : L('Noch keine Serie', 'No streak yet'))),
      main,
      rows.length ? h('div', { class: 'today-rows' }, rows) : null);
  }

  // For a learner without any progress: where to begin, and what a lesson is like.
  function startCard(plan) {
    const next = plan.next;
    const lesson = next && SL.cardLessons[next.href.replace(/^#\/l\//, '')];
    return h('section', { class: 'today is-start' },
      h('p', { class: 'eyebrow' }, L('Hier beginnen', 'Start here')),
      h('h1', null, L('Stochastik lernen – in kleinen Schritten', 'Learning probability – in small steps')),
      h('p', { class: 'lead' }, L('Vier Bereiche mit je acht Leveln. Jede Lektion besteht aus kurzen Karten mit einer Idee und einer Aufgabe: erst ausprobieren und schätzen, dann verstehen, dann selbst rechnen.', 'Four areas with eight levels each. Every lesson is a series of short cards with one idea and one task: try and estimate first, then understand, then calculate yourself.')),
      next ? h('div', { class: 'today-main' },
        h('div', { class: 'today-text' },
          h('p', { class: 'eyebrow' }, L('Deine erste Lektion', 'Your first lesson')),
          h('p', { class: 'today-title' }, next.title),
          h('p', { class: 'muted small' }, levelLine(next.level) + (lesson ? ' · ≈ ' + lesson.minutes + ' min' : ''))),
        h('a', { class: 'btn btn-primary btn-large', href: next.href }, L('Loslegen', 'Get started'))) : null,
      h('p', { class: 'muted small today-note' }, L('Danach sagt dir diese Karte jeden Tag, was als Nächstes dran ist.', 'After that, this card tells you every day what comes next.')));
  }

  // An area on the home page: one row with its progress.
  function areaRow(area) {
    const prog = SL.areaProgress(area);
    return h('a', { class: 'area-row', href: '#/bereich/' + area.id },
      h('span', { class: 'area-mark area-' + area.id, 'aria-hidden': 'true' }, area.mark),
      h('div', { class: 'area-row-text' },
        h('span', { class: 'area-row-title' }, area.title),
        prog.total ? progressBar(prog.done, prog.total) : null,
        h('span', { class: 'area-row-meta' }, prog.total
          ? L(prog.done + ' von ' + prog.total + ' Lektionen', prog.done + ' of ' + prog.total + ' lessons')
          : L('In Vorbereitung', 'In preparation'))),
      h('span', { class: 'today-go', 'aria-hidden': 'true' }, '›'));
  }

  // A folded part of the home page; the summary says what is inside.
  function fold(title, meta, ...content) {
    return h('details', { class: 'fold' },
      h('summary', null, h('span', { class: 'fold-title' }, title), meta ? h('span', { class: 'fold-meta' }, meta) : null),
      h('div', { class: 'fold-body' }, content));
  }

  function weekFold(next) {
    return fold(L('Dein Wochenplan', 'Your weekly plan'),
      L('12 Wochen', '12 weeks') + (next ? L(' · gerade Woche ', ' · now in week ') + next.level.week : ''),
      h('p', { class: 'muted' }, L('Rund 5–7 konzentrierte Stunden pro Woche, davon ein guter Teil für Rechnen von Hand und Lesen. Wenn ein „Bereit, wenn“ schwerfällt: die Woche wiederholen statt weiterzuhetzen.', 'About 5–7 focused hours per week, a good part of it for working by hand and reading. If a “Ready when” is hard, repeat the week rather than rushing on.')),
      h('div', { class: 'week-list' }, SL.weeks.filter((w) => !w.extension).map(weekRow)),
      h('h3', { class: 'week-extension' }, L('Erweiterung: Wochen 9–12', 'Extension: weeks 9–12')),
      h('p', { class: 'muted' }, L('Nach den acht Wochen geht es mit dem Bereich „Statistik und Märkte“ weiter: von Daten und Tests über Itô-Kalkül und Optionen bis zum hergeleiteten Market-Making-Modell.',
        'After the eight weeks the area “Statistics and Markets” carries on: from data and tests through Itô calculus and options to the derived market-making model.')),
      h('div', { class: 'week-list' }, SL.weeks.filter((w) => w.extension).map(weekRow)));
  }

  function howFold() {
    return fold(L('So funktionieren die Lektionen', 'How the lessons work'), L('Karten, Hilfe, Übung und Test', 'Cards, help, practice and test'),
      h('ul', { class: 'feature-list' },
        h('li', null, h('strong', null, L('Eine Karte, eine Idee. ', 'One card, one idea. ')), L('Jede Karte stellt eine kleine Frage – schätzen, markieren, ausprobieren oder rechnen. Nach jeder Antwort erklärt sie, warum.', 'Every card asks a small question – estimate, mark, try out or calculate. After each answer it explains why.')),
        h('li', null, h('strong', null, L('Hilfe in Stufen. ', 'Help in stages. ')), L('Nach einem Fehler gibt es gezieltes Feedback, oft einen kleineren Zwischenschritt, und erst dann die Lösung.', 'After a mistake you get targeted feedback, often a smaller intermediate step, and only then the solution.')),
        h('li', null, h('strong', null, L('Selbstständig zum Schluss. ', 'On your own at the end. ')), L('Jede Lektion endet mit Aufgaben ohne Hilfe. Was nur mit Hilfe klappte, kommt später in „Fehler wiederholen“ zurück.', 'Every lesson ends with tasks without help. Anything that only worked with help comes back later in “Review mistakes”.')),
        h('li', null, h('strong', null, L('Level-Übung und Level-Test. ', 'Level practice and level test. ')), L('Die Übung passt die Schwierigkeit an; der Test schließt ein Level ab – oder überspringt es, wenn du den Stoff schon kannst.', 'Practice adapts the difficulty; the test completes a level – or skips it if you already know the material.'))));
  }

  function whyFold() {
    return fold(L('Wozu das alles?', 'What is it all for?'), L('Der rote Faden zum Market Making', 'The common thread to market making'),
      h('p', null, L('Am Ende jedes Levels steht ein kurzer Bezug zum Market Making: eine Situation aus dem Alltag eines Market Makers und was das Level dazu beiträgt. Zusammen ergeben sie einen roten Faden bis zum Modell von Avellaneda und Stoikov.',
        'Every level ends with a short link to market making: a situation from a market maker’s day and what the level adds to it. Together they form a common thread up to the model of Avellaneda and Stoikov.')),
      h('a', { class: 'btn', href: '#/wozu' }, L('Den roten Faden ansehen', 'See the common thread')));
  }

  function standardFold() {
    return fold(L('Arbeitsstandard für jedes Modell', 'Working standard for every model'), L('Vier Fragen', 'Four questions'),
      h('ol', { class: 'standard' }, SL.workingStandard.map((w) => h('li', null, w.q))),
      h('p', { class: 'muted' }, L('Diese Gewohnheit ist die direkte Brücke von der Vorlesungsmathematik zu belastbarer Market-Making-Forschung.', 'This habit is the direct bridge from classroom mathematics to defensible market-making research.')));
  }

  // ---------- Course: the four areas at a glance ----------

  function renderCourse(el) {
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: L('Kurs', 'Course') }]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Kurs', 'Course')),
      h('h1', null, L('Vier Bereiche, ein Weg', 'Four areas, one path')),
      h('p', { class: 'lead' }, L('Je acht Level, verzahnt nach dem Wochenplan. Abgeschlossen ist ein Level, wenn seine Lektionen erledigt sind; Übung, Test und Interview-Aufgaben sind freiwillig.',
        'Eight levels each, interleaved by the weekly plan. A level is complete once its lessons are done; practice, the test and interview problems are optional.'))));
    el.appendChild(h('div', { class: 'course-list' }, SL.areas.map(courseArea)));
    el.appendChild(h('div', { class: 'actions' }, h('a', { class: 'btn', href: '#/wozu' }, L('Der rote Faden: wozu das alles?', 'The common thread: what it is all for'))));
  }

  function courseArea(area) {
    const prog = SL.areaProgress(area);
    const next = SL.nextInArea(area);
    const complete = area.levels.filter((l) => SL.levelComplete(l)).length;
    return h('article', { class: 'course-area' },
      h('a', { class: 'course-area-head', href: '#/bereich/' + area.id },
        h('span', { class: 'area-mark area-' + area.id, 'aria-hidden': 'true' }, area.mark),
        h('span', { class: 'course-area-text' },
          h('span', { class: 'course-area-title' }, area.title),
          h('span', { class: 'muted small' }, area.blurb))),
      prog.total ? progressBar(prog.done, prog.total) : null,
      h('p', { class: 'small course-area-meta' }, prog.total
        ? L(prog.done + ' von ' + prog.total + ' Lektionen · ' + complete + ' von ' + area.levels.length + ' Leveln abgeschlossen',
          prog.done + ' of ' + prog.total + ' lessons · ' + complete + ' of ' + area.levels.length + ' levels complete')
        : L('In Vorbereitung – der geplante Aufbau ist schon zu sehen.', 'In preparation – the planned outline can already be seen.')),
      h('ol', { class: 'course-levels' }, area.levels.map((l) => {
        const state = !SL.levelBuilt(l) ? 'is-planned' : SL.levelComplete(l) ? 'is-done' : SL.levelUnlocked(l) ? 'is-open' : 'is-locked';
        const label = 'Level ' + l.n + ': ' + l.title;
        return h('li', null, h('a', { class: 'course-level ' + state, href: '#/bereich/' + area.id + '/' + l.n, title: label, 'aria-label': label }, String(l.n)));
      })),
      next ? h('p', { class: 'small course-next' }, h('span', { class: 'muted' }, L('Als Nächstes: ', 'Next: ')), h('a', { href: next.href }, next.title)) : null);
  }

  // ---------- Training: the tools that features register ----------

  const TRAINING_LEAD = L('Üben über die Lektionen hinaus: Werkzeuge, die alten Stoff wachhalten und ihn unter Zeitdruck und im Gespräch abrufbar machen.',
    'Practice beyond the lessons: tools that keep old material alive and make it available under time pressure and in conversation.');

  // compact: the home page shows title and status only; the blurb is on #/training.
  function toolCard(tool, compact) {
    const status = SL.toolStatus(tool);
    return h('a', { class: 'tool-card', href: tool.href, title: compact ? tool.blurb : null },
      h('span', { class: 'tool-mark', 'aria-hidden': 'true' }, tool.mark || tool.title.charAt(0)),
      h('span', { class: 'tool-text' },
        h('span', { class: 'tool-title' }, tool.title),
        compact ? null : h('span', { class: 'tool-blurb' }, tool.blurb),
        status ? h('span', { class: 'chip chip-live tool-status' }, status) : null));
  }

  function toolGrid() {
    return h('div', { class: 'tool-grid' }, SL.tools().map((tool) => toolCard(tool)));
  }

  function renderTraining(el) {
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: 'Training' }]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Über die Lektionen hinaus', 'Beyond the lessons')),
      h('h1', null, 'Training'),
      h('p', { class: 'lead' }, TRAINING_LEAD)));
    el.appendChild(SL.tools().length
      ? toolGrid()
      : callout('info', L('Die Trainingswerkzeuge sind in Vorbereitung.', 'The training tools are in preparation.')));
  }

  function weekRow(w) {
    const levels = [];
    SL.areas.forEach((a) => a.levels.forEach((l) => { if (l.week === w.week) levels.push(l); }));
    return h('article', { class: 'week-row' },
      h('div', { class: 'week-num' }, L('Woche ', 'Week ') + w.week),
      h('div', { class: 'week-body' },
        h('h3', null, w.title),
        h('div', { class: 'level-chips' }, levels.map((l) => {
          const state = !SL.levelBuilt(l) ? '' : SL.levelComplete(l) ? ' is-done' : ' is-live';
          return h('a', { class: 'level-chip' + state, href: '#/bereich/' + l.area + '/' + l.n }, SL.areaById(l.area).short + ' ' + l.n + ' · ' + l.title);
        })),
        h('p', { class: 'ready small', html: L('<strong>Bereit, wenn:</strong> ', '<strong>Ready when:</strong> ') + w.ready }),
        w.sources.length || w.links.length ? h('details', { class: 'sources' },
          h('summary', null, L('Lesestoff', 'Reading')),
          h('ul', null,
            w.sources.map((k) => pdfLink(k)),
            w.links.map((k) => h('li', null, h('a', { href: SL.links[k].href, target: '_blank', rel: 'noopener' }, SL.links[k].title + ' ↗'))))) : null));
  }

  function renderCheckpoint() {
    const state = SL.store.state;
    const count = () => SL.checkpoint.filter((c) => state.checklist[c.id]).length;
    const box = fold(L('Mindest-Checkpoint vor der Vorlesung', 'Minimum checkpoint before the lecture'), ' ',
      h('p', { class: 'muted' }, L('Hake nur ab, was du ohne Unterlagen kannst. Was noch schwerfällt, ist eine Diagnose, kein Scheitern.', 'Only tick what you can do without notes. What is still hard is a diagnosis, not a failure.')),
      h('ul', { class: 'checklist' }, SL.checkpoint.map((c) => h('li', null,
        h('label', null,
          h('input', {
            type: 'checkbox',
            checked: !!state.checklist[c.id],
            onChange: (e) => {
              state.checklist[c.id] = e.target.checked;
              SL.store.save();
              update();
            }
          }),
          h('span', null, c.text))))));
    // The summary counts what is ticked.
    const meta = box.querySelector('.fold-meta');
    const update = () => { meta.textContent = count() + L(' von ', ' of ') + SL.checkpoint.length + L(' sicher', ' confident'); };
    update();
    return box;
  }

  // ---------- Lesson ----------

  function describePrediction(lesson, value) {
    const p = lesson.predict;
    if (p.describe) return p.describe(value);
    const opt = (p.options || []).find((o) => o.value === value);
    return opt ? opt.label : String(value);
  }

  function renderLesson(el, lesson, phaseId) {
    const st = SL.store.lesson(lesson.id);
    const mod = SL.modules[lesson.module];
    const idx = mod.lessons.indexOf(lesson.id);
    const phaseIdx = SL.phases.findIndex((p) => p.id === phaseId);
    const phase = SL.phases[phaseIdx];
    const level = SL.locateLegacyLesson(lesson.id).level;
    const area = SL.areaById(level.area);
    const levelHref = '#/bereich/' + area.id + '/' + level.n;
    SL.store.state.last = { kind: 'legacy', id: lesson.id };
    SL.store.save();

    el.appendChild(breadcrumb([
      { label: L('Kurs', 'Course'), href: '#/kurs' },
      { label: area.title, href: '#/bereich/' + area.id },
      { label: 'Level ' + level.n, href: levelHref },
      { label: lesson.title }
    ]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + L(' · klassisches Format in fünf Phasen', ' · classic format in five phases')),
      h('h1', null, lesson.title),
      h('p', { class: 'lead', html: lesson.summary })));

    const stepper = h('nav', { class: 'stepper', 'aria-label': L('Phasen der Lektion', 'Lesson phases') });
    function drawStepper() {
      clear(stepper);
      SL.phases.forEach((p, i) => {
        const done = SL.phaseDone(lesson, st, p.id);
        stepper.appendChild(h('a', {
          href: lessonHref(lesson.id, p.id),
          class: 'step' + (p.id === phaseId ? ' is-current' : '') + (done ? ' is-done' : ''),
          'aria-current': p.id === phaseId ? 'step' : null
        },
        h('span', { class: 'step-num' }, done ? '✓' : String(i + 1)),
        h('span', { class: 'step-label' }, p.label)));
      });
    }
    drawStepper();
    el.appendChild(stepper);

    const ctx = {
      lesson,
      state: st,
      save() {
        SL.store.save();
        drawStepper();
        SL.tutor.refresh();
      },
      markRun() {
        st.experimentRuns += 1;
        SL.store.save();
        drawStepper();
        SL.tutor.refresh();
      }
    };

    const body = h('div', { class: 'phase-body' });
    const main = h('div', { class: 'phase' },
      h('div', { class: 'phase-head' },
        h('h2', null, h('span', { class: 'phase-index' }, String(phaseIdx + 1)), phase.label),
        h('p', { class: 'muted', html: phase.lead })),
      body);
    el.appendChild(h('div', { class: 'lesson-layout' }, main, renderAside(lesson)));

    // The page itself is a soft focus for the tutor; a task on it takes over once the learner works on it.
    ctx.where = [area.title, 'Level ' + level.n + ' · ' + level.title, lesson.title, phase.label].map(SL.tutor.plain).join(' › ');
    SL.tutor.setFocus({
      id: 'phase:' + lesson.id + ':' + phaseId,
      soft: true,
      alive: () => main.isConnected,
      label: SL.tutor.plain(lesson.title) + ' · ' + phase.label,
      snapshot: () => SL.tutor.phaseContext(phaseInfo(lesson, st, phaseId, { where: ctx.where, phase: phase.label, lead: phase.lead }))
    });

    RENDERERS[phaseId](body, lesson, ctx);

    const prev = SL.phases[phaseIdx - 1];
    const next = SL.phases[phaseIdx + 1];
    const nextLessonId = mod.lessons[idx + 1];
    let forward;
    if (next) forward = h('a', { class: 'btn btn-primary', href: lessonHref(lesson.id, next.id) }, L('Weiter: ', 'Next: ') + next.label + ' →');
    else if (nextLessonId) forward = h('a', { class: 'btn btn-primary', href: lessonHref(nextLessonId) }, L('Nächste Lektion →', 'Next lesson →'));
    else forward = h('a', { class: 'btn btn-primary', href: '#/test/' + level.id }, L('Zum Level-Test →', 'To the level test →'));
    main.appendChild(h('div', { class: 'phase-nav' },
      prev ? h('a', { class: 'btn btn-ghost', href: lessonHref(lesson.id, prev.id) }, '← ' + prev.label) : h('a', { class: 'btn btn-ghost', href: levelHref }, L('← Level-Pfad', '← Level path')),
      forward));
  }

  // What the tutor sees of a five-phase page: only what the page shows, the explanation once it is revealed.
  function phaseInfo(lesson, st, phaseId, base) {
    const p = lesson.predict;
    const info = Object.assign({ summary: lesson.summary, objectives: lesson.objectives }, base);
    if (st.prediction !== null) {
      info.prediction = describePrediction(lesson, st.prediction) +
        (st.experimentRuns > 0 ? ' (locked: the experiment has been run)' : ' (can still be changed until the experiment)');
    }
    if (phaseId === 'predict') {
      info.question = p.prompt;
      if (p.kind === 'slider') info.slider = SL.tutor.plain(p.slider.label) + ', from ' + p.slider.min + ' to ' + p.slider.max;
      else info.options = p.options.map((o) => o.label);
    } else if (phaseId === 'experiment') {
      info.question = lesson.experiment.intro;
      info.activity = 'An interactive experiment, run ' + st.experimentRuns + ' times so far; its results are not available to you.';
    } else if (phaseId === 'explain') {
      info.question = lesson.explain.selfPrompt;
      if (st.prediction !== null && st.experimentRuns > 0) info.shown = p.feedback(st.prediction);
      info.note = st.selfExplanation;
      if (st.explainRevealed) info.explanation = lesson.explain.html;
    }
    return info;
  }

  function renderAside(lesson) {
    return h('aside', { class: 'lesson-aside' },
      h('section', null,
        h('h3', null, L('Lernziele', 'Learning goals')),
        h('ul', null, lesson.objectives.map((o) => h('li', { html: o })))),
      h('section', null,
        h('h3', null, L('Lesen', 'Reading')),
        h('ul', { class: 'source-list' }, lesson.reading.map((r) => pdfLink(r.pdf, r.note)))),
      h('section', null,
        h('h3', null, L('Neu beginnen', 'Start over')),
        h('p', { class: 'muted small' }, L('Setzt Vorhersage, Notizen und Fortschritt dieser Lektion zurück.', 'Resets the prediction, notes and progress of this lesson.')),
        button(L('Lektion zurücksetzen', 'Reset lesson'), () => {
          if (window.confirm(L('Fortschritt dieser Lektion wirklich zurücksetzen?', 'Really reset the progress of this lesson?'))) {
            SL.store.resetLesson(lesson.id);
            location.hash = lessonHref(lesson.id, 'predict');
            route();
          }
        }, 'btn-small btn-ghost')));
  }

  // ----- Phase 1: predict -----

  function renderPredict(body, lesson, ctx) {
    const p = lesson.predict;
    const st = ctx.state;
    const locked = st.prediction !== null && st.experimentRuns > 0;
    let pending = st.prediction;

    body.appendChild(h('div', { class: 'prose prompt', html: p.prompt }));
    if (p.render) {
      const visual = h('div', { class: 'predict-visual' });
      body.appendChild(visual);
      p.render(visual, ctx);
    }

    let disableInputs;
    if (p.kind === 'slider') {
      if (pending === null) pending = p.slider.value;
      const s = SL.ui.slider(Object.assign({}, p.slider, {
        value: pending,
        onInput: (v) => { pending = v; }
      }));
      body.appendChild(h('div', { class: 'predict-input' }, s.el));
      disableInputs = () => { s.el.querySelector('input').disabled = true; };
    } else {
      const name = 'predict-' + lesson.id;
      const radios = p.options.map((o) => h('input', {
        type: 'radio',
        name,
        checked: o.value === pending,
        onChange: () => { pending = o.value; }
      }));
      body.appendChild(h('div', { class: 'choice-list predict-input' },
        p.options.map((o, i) => h('label', { class: 'choice' }, radios[i], h('span', { html: o.label })))));
      disableInputs = () => radios.forEach((r) => { r.disabled = true; });
    }

    const status = h('div', { class: 'predict-status', 'aria-live': 'polite' });
    const commit = button(L('Vorhersage festlegen', 'Lock in prediction'), () => {
      if (pending === null) {
        status.innerHTML = '';
        status.appendChild(callout('warn', L('Wähle zuerst eine Antwort.', 'Choose an answer first.')));
        return;
      }
      st.prediction = pending;
      ctx.save();
      showStatus();
    }, 'btn-primary');

    function showStatus() {
      clear(status);
      if (st.prediction === null) return;
      const text = L('Deine Vorhersage: ', 'Your prediction: ') + '<strong>' + describePrediction(lesson, st.prediction) + '</strong>.';
      status.appendChild(callout(locked ? 'info' : 'ok', locked
        ? text + L(' Sie ist festgeschrieben, weil du das Experiment schon gestartet hast.', ' It is locked because you have already started the experiment.')
        : text + L(' Du kannst sie bis zum ersten Experiment noch ändern.', ' You can still change it until the first experiment.')));
      status.appendChild(h('a', { class: 'btn btn-primary', href: lessonHref(lesson.id, 'experiment') }, L('Zum Experiment →', 'To the experiment →')));
      typeset(status);
    }

    if (locked) {
      disableInputs();
    } else {
      body.appendChild(h('div', { class: 'actions' }, commit));
    }
    body.appendChild(status);
    showStatus();
  }

  // ----- Phase 2: experiment -----

  function renderExperiment(body, lesson, ctx) {
    const st = ctx.state;
    if (st.prediction === null) {
      body.appendChild(callout('info', L('Lege zuerst eine Vorhersage fest. Erst wer sich festlegt, merkt, was ihn überrascht.', 'Lock in a prediction first. Only by committing do you notice what surprises you.')));
      body.appendChild(h('a', { class: 'btn btn-primary', href: lessonHref(lesson.id, 'predict') }, L('← Zur Vorhersage', '← To the prediction')));
      return;
    }
    body.appendChild(h('div', { class: 'prediction-banner', html: L('Deine Vorhersage: ', 'Your prediction: ') + '<strong>' + describePrediction(lesson, st.prediction) + '</strong>' }));
    if (lesson.experiment.intro) body.appendChild(h('div', { class: 'prose', html: lesson.experiment.intro }));
    const stage = h('div', { class: 'experiment' });
    body.appendChild(stage);
    lesson.experiment.render(stage, ctx);
  }

  // ----- Phase 3: explain -----

  function renderExplain(body, lesson, ctx) {
    const st = ctx.state;
    const ex = lesson.explain;

    if (st.prediction !== null && st.experimentRuns > 0) {
      body.appendChild(h('section', { class: 'review' },
        h('h3', null, L('Vorhersage und Ergebnis', 'Prediction and result')),
        h('div', { class: 'prose', html: lesson.predict.feedback(st.prediction) })));
    } else {
      body.appendChild(callout('info', L('Tipp: Mache zuerst Vorhersage und Experiment – der Vergleich ist der eigentliche Lernmoment.', 'Tip: do the prediction and the experiment first – the comparison is where the learning happens.')));
    }

    let timer = null;
    const area = h('textarea', {
      class: 'notes',
      rows: '5',
      placeholder: L('In eigenen Worten, ohne nachzuschlagen …', 'In your own words, without looking anything up …'),
      onInput: () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          st.selfExplanation = area.value;
          SL.store.save();
        }, 300);
      }
    });
    area.value = st.selfExplanation || '';

    const content = h('div', { class: 'prose explanation', hidden: !st.explainRevealed });
    function fill() {
      content.innerHTML = ex.html;
      content.querySelectorAll('[data-widget]').forEach((node) => ex.widgets[node.dataset.widget](node, ctx));
      typeset(content);
    }
    const reveal = button(L('Erklärung aufdecken', 'Reveal the explanation'), () => {
      st.selfExplanation = area.value;
      st.explainRevealed = true;
      ctx.save();
      reveal.remove();
      content.hidden = false;
      fill();
    }, 'btn-primary');

    body.appendChild(h('section', { class: 'self-explain' },
      h('h3', null, L('Deine Erklärung', 'Your explanation')),
      h('div', { class: 'prose', html: ex.selfPrompt }),
      area,
      st.explainRevealed ? null : h('div', { class: 'actions' }, reveal,
        h('span', { class: 'muted small' }, L('Deine Notiz bleibt gespeichert – vergleiche sie danach mit der Erklärung.', 'Your note is saved – compare it with the explanation afterwards.')))));
    body.appendChild(content);
    if (st.explainRevealed) fill();
  }

  // ----- Phase 4: calculate -----

  function renderCalculate(body, lesson, ctx) {
    const st = ctx.state;
    const required = lesson.calculate.required || 3;
    const gens = lesson.calculate.generators;
    const counter = h('div', { class: 'calc-counter' });
    const slot = h('div', { class: 'calc-slot' });

    function drawCounter() {
      clear(counter);
      const shown = Math.min(st.calcSolved, required);
      counter.appendChild(h('div', { class: 'pips' }, Array.from({ length: required }, (_, i) =>
        h('span', { class: 'pip' + (i < shown ? ' is-on' : '') }))));
      counter.appendChild(h('span', null, st.calcSolved >= required
        ? L('Ziel erreicht: ', 'Goal reached: ') + st.calcSolved + L(' Aufgaben gelöst. Weiter üben lohnt sich trotzdem.', ' tasks solved. More practice is still worth it.')
        : st.calcSolved + L(' von ', ' of ') + required + L(' Aufgaben gelöst', ' tasks solved')));
    }

    function nextTask() {
      const gen = gens[st.calcTried % gens.length];
      const task = gen(SL.random.createRng());
      let revealed = false;
      let counted = false;
      clear(slot);
      slot.appendChild(SL.ui.taskCard(task, {
        onReveal: () => { revealed = true; },
        onCheck: (correct) => {
          if (correct && !revealed && !counted) {
            counted = true;
            st.calcSolved += 1;
            ctx.save();
            drawCounter();
          }
        },
        tutor: { label: SL.tutor.plain(lesson.title) + L(' · Rechenaufgabe', ' · Calculation task'), meta: () => ({ mode: 'calculate', where: ctx.where }) }
      }));
      typeset(slot);
    }

    body.appendChild(counter);
    body.appendChild(slot);
    body.appendChild(h('div', { class: 'actions' },
      button(L('Neue Aufgabe', 'New task'), () => {
        st.calcTried += 1;
        SL.store.save();
        nextTask();
      }),
      h('span', { class: 'muted small' }, L('Aufgaben, bei denen du vorher die Lösung angesehen hast, zählen nicht.', 'Tasks whose solution you viewed first do not count.'))));
    drawCounter();
    nextTask();
  }

  // ----- Phase 5: apply -----

  function renderApply(body, lesson, ctx) {
    const st = ctx.state;
    const ap = lesson.apply;
    if (!st.apply || st.apply.seed === undefined) {
      st.apply = { seed: SL.random.newSeed(), solved: {}, inputs: {}, done: false };
      SL.store.save();
    }
    const built = ap.build(SL.random.createRng(st.apply.seed));

    body.appendChild(h('div', { class: 'prose scenario', html: built.intro }));
    if (built.render) {
      const visual = h('div', { class: 'apply-visual' });
      body.appendChild(visual);
      built.render(visual);
    }

    const doneBox = h('div', { 'aria-live': 'polite' });
    const revealed = {};
    function drawDone() {
      clear(doneBox);
      const all = built.tasks.every((_, i) => st.apply.solved[i]);
      if (all) doneBox.appendChild(callout('ok', L('Alle Teilaufgaben gelöst. Beantworte jetzt noch die vier Fragen des Arbeitsstandards – sie sind der Teil, der in der Forschung zählt.', 'All parts solved. Now answer the four questions of the working standard – they are the part that counts in research.')));
    }

    const letters = 'abcdefgh';
    body.appendChild(h('div', { class: 'apply-tasks' }, built.tasks.map((task, i) => h('div', { class: 'apply-task' },
      h('span', { class: 'task-letter' }, '(' + letters[i] + ')'),
      SL.ui.taskCard(task, {
        state: { input: st.apply.inputs[i], solved: st.apply.solved[i] },
        tutor: { label: SL.tutor.plain(lesson.title) + L(' · Teilaufgabe (', ' · Part (') + letters[i] + ')', meta: () => ({ mode: 'apply', where: ctx.where + ' › part (' + letters[i] + ')', scenario: built.intro }) },
        onReveal: () => { revealed[i] = true; },
        onCheck: (correct, firstTry, raw) => {
          st.apply.inputs[i] = raw;
          if (correct && !revealed[i]) st.apply.solved[i] = true;
          if (built.tasks.every((_, j) => st.apply.solved[j])) st.apply.done = true;
          ctx.save();
          drawDone();
        }
      })))));
    body.appendChild(doneBox);
    drawDone();

    body.appendChild(h('div', { class: 'actions' },
      button(L('Neue Variante mit anderen Zahlen', 'New variant with different numbers'), () => {
        st.apply = { seed: SL.random.newSeed(), solved: {}, inputs: {}, done: st.apply.done };
        SL.store.save();
        route();
      }, 'btn-ghost'),
      h('span', { class: 'muted small' }, L('Teilaufgaben, deren Lösung du vor dem Lösen angesehen hast, zählen nicht – hole dir dann eine neue Variante.', 'Parts whose solution you viewed before solving do not count – then get a new variant.'))));

    if (ap.lab) body.appendChild(renderLab(ap.lab));
    body.appendChild(renderReflection(lesson, ctx));
  }

  function renderLab(lab) {
    return h('details', { class: 'lab' },
      h('summary', null, 'Python-Lab: ' + lab.title),
      h('div', { class: 'prose', html: lab.text }),
      h('div', { class: 'code-head' }, h('span', { class: 'muted small' }, L('Benötigt NumPy (und optional Matplotlib).', 'Requires NumPy (and optionally Matplotlib).')), SL.ui.copyButton(lab.code, L('Code kopieren', 'Copy code'))),
      h('pre', { class: 'code' }, h('code', null, lab.code)));
  }

  function renderReflection(lesson, ctx) {
    const st = ctx.state;
    const samples = lesson.apply.reflection;
    const sampleBoxes = [];
    const section = h('section', { class: 'reflection' },
      h('h3', null, L('Modellkritik: der Arbeitsstandard', 'Model critique: the working standard')),
      h('p', { class: 'muted' }, L('Beantworte die vier Fragen für das Modell in dieser Aufgabe. Stichworte reichen.', 'Answer the four questions for the model in this task. Keywords are enough.')));
    for (const q of SL.workingStandard) {
      const area = h('textarea', {
        class: 'notes',
        rows: '2',
        onInput: () => {
          st.reflection[q.id] = area.value;
          SL.store.save();
        }
      });
      area.value = st.reflection[q.id] || '';
      const sample = h('div', { class: 'sample', hidden: !st.reflectionRevealed, html: L('<strong>Musterantwort:</strong> ', '<strong>Sample answer:</strong> ') + samples[q.id] });
      sampleBoxes.push(sample);
      section.appendChild(h('label', { class: 'reflect-item' }, h('span', { class: 'reflect-q' }, q.q), area, sample));
    }
    if (!st.reflectionRevealed) {
      const btn = button(L('Musterantworten zeigen', 'Show sample answers'), () => {
        st.reflectionRevealed = true;
        SL.store.save();
        sampleBoxes.forEach((s) => { s.hidden = false; });
        typeset(section);
        btn.remove();
      }, 'btn-ghost');
      section.appendChild(h('div', { class: 'actions' }, btn));
    }
    return section;
  }

  const RENDERERS = {
    predict: renderPredict,
    experiment: renderExperiment,
    explain: renderExplain,
    calculate: renderCalculate,
    apply: renderApply
  };

  // ---------- Shell: routing, theme, progress file ----------

  // What a feature's page asked to be called when it is left (see SL.registerRoute).
  let leavePage = null;

  // A value of a registered route that may be given directly or as a function of the address.
  function resolve(value, id, sub) {
    if (typeof value !== 'function') return value;
    try {
      return value(id, sub);
    } catch (err) {
      console.error(err);
      return undefined;
    }
  }

  // Draws the page of a feature. False means the address does not exist, and the home page is shown.
  function renderFeature(el, feature, id, sub, rest) {
    let result;
    try {
      result = feature.render(el, id, sub, rest);
    } catch (err) {
      // One broken feature must not leave an empty page; the error still shows up in the console.
      console.error(err);
      clear(el);
      el.appendChild(callout('bad', L('Diese Seite konnte nicht aufgebaut werden. ', 'This page could not be built. ') + '<a href="#/">' + L('Zur Startseite', 'To the home page') + '</a>'));
      return true;
    }
    if (result === false) return false;
    if (typeof result === 'function') leavePage = result;
    return true;
  }

  function route() {
    const parts = parseHash();
    const [kind, id, sub] = parts;
    SL.player.detachKeys();
    if (leavePage) {
      const leave = leavePage;
      leavePage = null;
      try { leave(); } catch (err) { console.error(err); }
    }
    const el = clear(view());
    // After clearing, so a tutor request about the previous page counts as gone and is cancelled.
    SL.tutor.setFocus(null);
    let title = 'Stochastic Learning';
    // The marked link of the top navigation: 'home', 'kurs' (areas, lessons, practice, tests) or 'training'.
    let navKey = null;
    let focused = false;
    const level = (kind === 'uebung' || kind === 'test' || kind === 'wiederholen') ? SL.levelById(id) : null;
    const feature = SL.routeFor(kind);
    // Card lessons, review of mistakes, level practice and level test share the player's layout.
    document.body.classList.toggle('is-player', (kind === 'l' && !!SL.cardLessons[id]) || !!level ||
      (!!feature && !!resolve(feature.player, id, sub)));

    if (kind === 'bereich' && SL.areaById(id)) {
      SL.levels.renderArea(el, SL.areaById(id), sub ? parseInt(sub, 10) : 0);
      title = SL.areaById(id).title + ' · ' + title;
      navKey = 'kurs';
      focused = !!sub;
    } else if (kind === 'kurs' && !id) {
      renderCourse(el);
      title = L('Kurs · ', 'Course · ') + title;
      navKey = 'kurs';
    } else if (kind === 'l' && SL.cardLessons[id]) {
      SL.player.renderCardLesson(el, id, sub);
      title = SL.cardLessons[id].title + ' · ' + title;
      navKey = 'kurs';
    } else if (kind === 'wiederholen' && level) {
      SL.player.renderReview(el, level, sub);
      title = L('Fehler wiederholen · ', 'Review mistakes · ') + title;
      navKey = 'kurs';
    } else if (kind === 'uebung' && level) {
      SL.levels.renderPractice(el, level);
      title = L('Übung Level ', 'Practice level ') + level.n + ' · ' + title;
      navKey = 'kurs';
    } else if (kind === 'test' && level) {
      SL.levels.renderTest(el, level);
      title = L('Level-Test ', 'Level test ') + level.n + ' · ' + title;
      navKey = 'kurs';
    } else if (kind === 'wozu' && id && SL.levelById(id) && SL.levelById(id).bridge) {
      SL.levels.renderBridge(el, SL.levelById(id));
      title = L('Wozu? · ', 'What for? · ') + title;
      navKey = 'kurs';
    } else if (kind === 'wozu' && !id) {
      SL.levels.renderBridges(el);
      title = L('Wozu das alles? · ', 'What is it all for? · ') + title;
      navKey = 'kurs';
    } else if (kind === 'lektion' && SL.lessons[id]) {
      const phase = SL.phases.some((p) => p.id === sub) ? sub : SL.firstOpenPhase(id);
      renderLesson(el, SL.lessons[id], phase);
      title = SL.lessons[id].title + ' · ' + title;
      navKey = 'kurs';
    } else if (kind === 'modul' || kind === 'check') {
      // Addresses of the first app version.
      location.replace('#/bereich/prozesse');
      return;
    } else if (kind === 'training') {
      renderTraining(el);
      title = 'Training · ' + title;
      navKey = 'training';
    } else if (feature && renderFeature(el, feature, id, sub, parts.slice(1))) {
      const own = resolve(feature.title, id, sub);
      if (own) title = own + ' · ' + title;
      const nav = resolve(feature.nav, id, sub) || 'training';
      navKey = SL.areaById(nav) ? 'kurs' : nav;
    } else {
      if (feature) {
        // The feature does not know this address; whatever it has drawn or set so far is undone.
        document.body.classList.remove('is-player');
        clear(el);
        SL.tutor.setFocus(null);
      }
      renderHome(el);
    }
    document.title = title;
    markNav(navKey || 'home');
    typeset(el);
    if (!focused) window.scrollTo(0, 0);
  }

  // Marks the link of the current section. On a phone the links sit behind the menu button, which names it.
  function markNav(key) {
    let active = null;
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const on = a.dataset.nav === key;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      if (on) active = a;
    });
    const current = document.querySelector('.nav-current');
    if (current) current.textContent = active ? active.textContent : '';
    setMenu(false);
  }

  // The menu of a phone opens below the top bar; a choice, a click elsewhere or Escape closes it.
  function setMenu(open) {
    const bar = document.querySelector('.topbar');
    const toggle = document.getElementById('nav-toggle');
    if (!bar || !toggle) return;
    bar.classList.toggle('is-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }

  function initMenu() {
    const toggle = document.getElementById('nav-toggle');
    const menuOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    toggle.addEventListener('click', () => setMenu(!menuOpen()));
    document.getElementById('topnav').addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('click', (e) => { if (menuOpen() && !e.target.closest('.topbar')) setMenu(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !menuOpen()) return;
      setMenu(false);
      toggle.focus();
    });
  }

  function applyTheme() {
    const theme = SL.store.state.theme;
    if (theme) document.documentElement.setAttribute('data-theme', theme);
    else document.documentElement.removeAttribute('data-theme');
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') ||
      (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    SL.store.state.theme = current === 'dark' ? 'light' : 'dark';
    SL.store.save();
    applyTheme();
  }

  function exportProgress() {
    const blob = new Blob([SL.store.exportText()], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: L('stochastic-learning-fortschritt.json', 'stochastic-learning-progress.json') });
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 0);
  }

  function importProgress(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        SL.store.importText(String(reader.result));
        applyTheme();
        route();
      } catch (err) {
        window.alert(L('Import fehlgeschlagen: ', 'Import failed: ') + err.message);
      }
    };
    reader.readAsText(file);
  }

  // Static texts of index.html carry their English version in data-en.
  function applyLanguage() {
    document.documentElement.lang = SL.lang;
    if (SL.lang === 'en') {
      document.querySelectorAll('[data-en]').forEach((node) => { node.textContent = node.dataset.en; });
      document.querySelectorAll('[data-en-label]').forEach((node) => {
        node.setAttribute('aria-label', node.dataset.enLabel);
        node.title = node.dataset.enLabel;
      });
    }
    const langBtn = document.getElementById('lang-toggle');
    langBtn.textContent = SL.lang === 'en' ? 'DE' : 'EN';
    langBtn.title = L('Switch to English', 'Auf Deutsch umschalten');
    langBtn.setAttribute('aria-label', langBtn.title);
    langBtn.addEventListener('click', () => SL.setLang(SL.lang === 'en' ? 'de' : 'en'));
    // The "Training" link appears with the first registered tool.
    document.querySelectorAll('[data-nav="training"]').forEach((a) => { a.hidden = !SL.tools().length; });
  }

  function init() {
    applyLanguage();
    applyTheme();
    initMenu();
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
    document.getElementById('export-progress').addEventListener('click', exportProgress);
    const fileInput = document.getElementById('import-file');
    document.getElementById('import-progress').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) importProgress(fileInput.files[0]);
      fileInput.value = '';
    });
    document.getElementById('reset-progress').addEventListener('click', () => {
      // Served by the helper, the reset reaches the progress file too; the helper keeps the old version as a backup.
      const inFile = !!SL.sync && SL.sync.mode === 'file';
      const ask = inFile
        ? L('Gesamten Lernfortschritt löschen, hier und in der Fortschrittsdatei? Der jetzige Stand bleibt als Sicherung erhalten.',
          'Delete all learning progress, here and in the progress file? The current version is kept as a backup.')
        : L('Gesamten Lernfortschritt in diesem Browser löschen?', 'Delete all learning progress in this browser?');
      if (window.confirm(ask)) {
        SL.store.resetAll();
        applyTheme();
        route();
      }
    });
    window.addEventListener('hashchange', route);
    // Takes progress carried over in the address out of it before the first page is drawn, then reads the
    // progress file (features/sync.js); the page is drawn again if the file adds something.
    if (SL.sync) SL.sync.start({ redraw: () => { applyTheme(); route(); } });
    route();
    SL.ui.loadKatex(() => typeset(view()));
  }

  SL.app = { route };
  document.addEventListener('DOMContentLoaded', init);
})(window.SL = window.SL || {});
