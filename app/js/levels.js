/* Area page with the level path, adaptive level practice and the level test. */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout } = SL.ui;
  const L = SL.L;

  const TEST_PLAN = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
  const TEST_PASS = 8;

  const levelHref = (level) => '#/bereich/' + level.area + '/' + level.n;

  function breadcrumb(items) {
    return h('nav', { class: 'breadcrumb', 'aria-label': L('Brotkrumen', 'Breadcrumb') },
      items.map((it, i) => [
        i ? h('span', { class: 'crumb-sep', 'aria-hidden': 'true' }, '›') : null,
        it.href ? h('a', { href: it.href }, it.label) : h('span', { 'aria-current': 'page' }, it.label)
      ]));
  }

  function progressBar(done, total) {
    return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done) },
      h('div', { class: 'progress-fill', style: 'width:' + (total ? 100 * done / total : 0) + '%' }));
  }

  // ---------- Area page ----------

  function renderArea(el, area, focusN) {
    const prog = SL.areaProgress(area);
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: area.title }]));
    el.appendChild(h('header', { class: 'page-head area-head' },
      h('div', { class: 'area-mark area-' + area.id, 'aria-hidden': 'true' }, area.mark),
      h('div', null,
        h('p', { class: 'eyebrow' }, L('Bereich · 8 Level', 'Area · 8 levels')),
        h('h1', null, area.title),
        h('p', { class: 'lead' }, area.blurb),
        prog.total ? progressBar(prog.done, prog.total) : null,
        h('p', { class: 'muted small' }, prog.total
          ? L(prog.done + ' von ' + prog.total + ' verfügbaren Lektionen erledigt · ' + prog.levelsBuilt + ' von 8 Leveln verfügbar',
            prog.done + ' of ' + prog.total + ' available lessons done · ' + prog.levelsBuilt + ' of 8 levels available')
          : L('Dieser Bereich ist in Vorbereitung. Unten siehst du den geplanten Aufbau.', 'This area is in preparation. The planned outline is shown below.')))));
    el.appendChild(h('div', { class: 'level-list' }, area.levels.map(renderLevel)));
    if (focusN) {
      const target = document.getElementById('level-' + area.id + '-' + focusN);
      if (target) setTimeout(() => target.scrollIntoView({ block: 'start' }), 0);
    }
  }

  function renderLevel(level) {
    const built = SL.levelBuilt(level);
    const unlocked = SL.levelUnlocked(level);
    const complete = SL.levelComplete(level);
    const ls = SL.store.state.levels[level.id] || {};
    let status;
    if (!built) status = h('span', { class: 'chip' }, L('In Vorbereitung', 'In preparation'));
    else if (complete) status = h('span', { class: 'chip chip-ok' }, ls.testPassed ? L('Bestanden', 'Passed') : L('Abgeschlossen', 'Completed'));
    else if (unlocked) status = h('span', { class: 'chip chip-live' }, L('Offen', 'Open'));
    else status = h('span', { class: 'chip' }, L('Gesperrt', 'Locked'));

    const cls = 'level' + (!built ? ' is-planned' : complete ? ' is-complete' : unlocked ? ' is-open' : ' is-locked');
    const head = h('div', { class: 'level-head' },
      h('div', { class: 'level-badge' }, String(level.n)),
      h('div', { class: 'level-heading' },
        h('p', { class: 'eyebrow' }, 'Level ' + level.n + L(' · Woche ', ' · Week ') + level.week),
        h('h2', null, level.title)),
      status);

    const hint = requiresHint(level);
    if (!built) {
      return h('section', { class: cls, id: 'level-' + level.id },
        head,
        hint,
        h('ul', { class: 'planned' }, level.planned.map((t) => h('li', { html: t }))));
    }

    const items = SL.levelItems(level);
    const review = level.lessons.length ? SL.player.reviewQueue(level).length : 0;
    const hasPractice = SL.practiceGenerators(level).length > 0;
    let number = 0;
    const nodes = items.map((it, i) => {
      if (!it.optional) number += 1;
      let meta = '≈ ' + it.minutes + ' min' + (it.cards ? ' · ' + it.cards + L(' Karten', ' cards') : '');
      if (it.kind === 'legacy') {
        meta = (it.optional
          ? L('Vertiefung (optional) · klassisches Format in 5 Phasen · ', 'Deep dive (optional) · classic format in 5 phases · ')
          : L('Klassisches Format (5 Phasen) · ', 'Classic format (5 phases) · ')) + meta;
      }
      const open = SL.itemUnlocked(level, i);
      return pathNode({
        href: it.href,
        state: it.complete ? 'is-done' : !open ? 'is-locked' : it.optional ? 'is-extra' : 'is-open',
        icon: it.complete ? '✓' : it.optional ? '+' : String(number),
        title: it.title,
        meta
      });
    });
    if (level.bridge) {
      const tasks = (level.bridge.tasks || []).length;
      const solved = Object.keys(ls.bridgeSolved || {}).length;
      const done = ls.bridgeRead && solved >= tasks;
      nodes.push(pathNode({
        href: '#/wozu/' + level.id,
        state: done ? 'is-done' : 'is-extra',
        icon: done ? '✓' : '⇄',
        title: L('Wozu? ', 'What for? ') + level.bridge.title,
        meta: L('Bezug zum Market Making', 'Link to market making') +
          (tasks ? ' · ' + solved + '/' + tasks + L(' Aufgaben gelöst', ' tasks solved') : L(' · ≈ 2 min Lesen', ' · ≈ 2 min read'))
      }));
    }
    if (review) {
      nodes.push(pathNode({ href: '#/wiederholen/' + level.id + '/1', state: 'is-extra', icon: '↻', title: L('Fehler wiederholen', 'Review mistakes'), meta: review + L(review === 1 ? ' Karte mit Hilfe oder falsch beim ersten Versuch' : ' Karten mit Hilfe oder falsch beim ersten Versuch', review === 1 ? ' card needed help or was wrong at first' : ' cards needed help or were wrong at first') }));
    }
    if (hasPractice) {
      nodes.push(pathNode({
        href: '#/uebung/' + level.id,
        state: 'is-extra',
        icon: '∞',
        title: L('Level-Übung', 'Level practice'),
        meta: L('Freies Training in drei Stufen', 'Free practice in three stages') + (ls.practiceSolved ? ' · ' + ls.practiceSolved + L(' gelöst', ' solved') : '')
      }));
      nodes.push(pathNode({
        href: '#/test/' + level.id,
        state: ls.testPassed ? 'is-done' : 'is-extra',
        icon: '★',
        title: unlocked ? L('Level-Test', 'Level test') : L('Einstufungstest', 'Placement test'),
        meta: ls.testPassed ? L('Bestanden (', 'Passed (') + ls.testBest + '/' + TEST_PLAN.length + ')' : TEST_PLAN.length + L(' Aufgaben · ab ', ' tasks · pass with ') + TEST_PASS + L(' richtig bestanden', ' correct') + (unlocked ? '' : L(' · überspringt das Level', ' · skips the level'))
      }));
    }
    return h('section', { class: cls, id: 'level-' + level.id }, head, hint, h('ol', { class: 'path' }, nodes));
  }

  // "Recommended first: …" for levels that build on other areas.
  function requiresHint(level) {
    if (!level.requires.length) return null;
    return h('p', { class: 'requires-hint' },
      h('span', { class: 'muted small' }, L('Empfohlen vorher: ', 'Recommended first: ')),
      level.requires.map((id) => {
        const req = SL.levelById(id);
        const area = SL.areaById(req.area);
        const done = SL.levelComplete(req);
        return h('a', { class: 'level-chip' + (done ? ' is-done' : ''), href: levelHref(req) },
          (done ? '✓ ' : '') + area.short + ' ' + req.n + ' · ' + req.title);
      }));
  }

  function pathNode(n) {
    return h('li', { class: 'path-node ' + n.state },
      h('a', { class: 'path-link', href: n.href },
        h('span', { class: 'path-dot', 'aria-hidden': 'true' }, n.state === 'is-locked' ? '🔒' : n.icon),
        h('span', { class: 'path-text' },
          h('span', { class: 'path-title', html: n.title }),
          h('span', { class: 'path-meta' }, n.meta))));
  }

  // Location of a practice or test task, as the tutor reads it.
  function tutorWhere(level, part) {
    const area = SL.areaById(level.area);
    return [area.title, 'Level ' + level.n + ' · ' + level.title].map(SL.tutor.plain).join(' › ') + ' › ' + part;
  }

  function levelCrumbs(level, last) {
    const area = SL.areaById(level.area);
    return breadcrumb([
      { label: L('Start', 'Home'), href: '#/' },
      { label: area.title, href: '#/bereich/' + area.id },
      { label: 'Level ' + level.n, href: levelHref(level) },
      { label: last }
    ]);
  }

  // ---------- Practice ----------

  function renderPractice(el, level) {
    const ls = SL.store.level(level.id);
    const gens = SL.practiceGenerators(level);
    el.appendChild(levelCrumbs(level, L('Übung', 'Practice')));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + L(' · Übung', ' · Practice')),
      h('h1', null, level.title),
      h('p', { class: 'lead' }, L('Freies Training ohne festes Ende, mit Aufgaben in drei Stufen. Zwei richtige Antworten in Folge heben die Stufe, zwei falsche senken sie; es zählt jeweils der erste Versuch. Sitzt Stufe 3, sagen wir dir Bescheid – abgeschlossen wird das Level mit dem Level-Test.',
        'Free practice without a fixed end, with tasks in three stages. Two right answers in a row move you up a stage, two wrong ones move you down; only the first attempt counts. Once stage 3 is solid, we let you know – the level test completes the level.'))));
    if (!gens.length) {
      el.appendChild(callout('info', L('Für dieses Level gibt es noch keine Übungsaufgaben.', 'There are no practice tasks for this level yet.')));
      return;
    }

    const rng = SL.random.createRng();
    let stage = ls.practiceStage || 1;
    let up = 0;
    let down = 0;
    let session = 0;
    const status = h('div', { class: 'practice-status' });
    const slot = h('div', { class: 'calc-slot' });
    const goal = h('div', { 'aria-live': 'polite' });

    // Enough practice: shown once the hardest stage sits, pointing to what comes next.
    function drawGoal() {
      if (goal.firstChild) return;
      const next = !ls.testPassed ? null : SL.studyOrder().filter(SL.levelBuilt).find((l, i, all) => i > 0 && all[i - 1] === level);
      const nextArea = next && SL.areaById(next.area);
      goal.appendChild(callout('ok', ls.testPassed
        ? L('<strong>Stufe 3 sitzt</strong>, und den Level-Test hast du schon bestanden. Mehr Übung braucht dieses Level nicht.',
          '<strong>Stage 3 is solid</strong>, and you have already passed the level test. This level needs no more practice.')
        : L('<strong>Stufe 3 sitzt:</strong> drei Aufgaben der schwersten Stufe in Folge richtig. Du bist bereit für den Level-Test. Weiterüben kannst du natürlich trotzdem.',
          '<strong>Stage 3 is solid:</strong> three tasks of the hardest stage right in a row. You are ready for the level test. You can of course keep practising.')));
      goal.appendChild(h('div', { class: 'actions' }, !ls.testPassed
        ? h('a', { class: 'btn btn-primary', href: '#/test/' + level.id }, L('Zum Level-Test', 'To the level test'))
        : next
          ? h('a', { class: 'btn btn-primary', href: levelHref(next) }, L('Weiter mit ', 'On to ') + nextArea.short + ' ' + next.n + ': ' + next.title)
          : h('a', { class: 'btn btn-primary', href: '#/' }, L('Zur Startseite', 'To the home page'))));
      nextBtn.classList.remove('btn-primary');
    }

    function drawStatus(note) {
      clear(status);
      status.append(
        h('div', { class: 'stages' }, [1, 2, 3].map((d) => h('span', { class: 'stage' + (d === stage ? ' is-current' : '') + (d < stage ? ' is-passed' : '') }, L('Stufe ', 'Stage ') + d))),
        h('span', { class: 'muted small' }, L('In dieser Sitzung ', 'This session: ') + session + L(' gelöst; insgesamt ', ' solved; total ') + ls.practiceSolved));
      if (note) status.appendChild(h('span', { class: 'stage-note' }, note));
    }

    function next() {
      const pool = gens.filter((g) => g.difficulty === stage);
      const gen = rng.pick(pool.length ? pool : gens).gen;
      const task = gen(SL.random.createRng());
      let judged = false;
      let helped = false;
      // A task solved with the tutor's help counts as solved but breaks both runs: the stage stays as it is.
      const judge = (correct) => {
        if (judged) return;
        judged = true;
        let note = '';
        if (correct && helped) {
          session += 1;
          ls.practiceSolved += 1;
          up = 0;
          down = 0;
        } else if (correct) {
          session += 1;
          ls.practiceSolved += 1;
          up += 1;
          down = 0;
          if (up >= 2 && stage < 3) {
            stage += 1;
            up = 0;
            note = L('Stufe ' + stage + ' erreicht!', 'Stage ' + stage + ' reached!');
          }
          if (stage === 3 && up >= 3) drawGoal();
        } else {
          down += 1;
          up = 0;
          if (down >= 2 && stage > 1) {
            stage -= 1;
            down = 0;
            note = L('Eine Stufe leichter – Festigen lohnt sich.', 'One stage easier – consolidating pays off.');
          }
        }
        ls.practiceStage = stage;
        SL.store.save();
        SL.store.logActivity();
        drawStatus(note);
      };
      clear(slot);
      slot.appendChild(SL.ui.taskCard(task, {
        onReveal: () => judge(false),
        onHelp: () => { helped = true; },
        onCheck: (correct, firstTry) => { if (firstTry) judge(correct); },
        tutor: { label: L('Übungsaufgabe · Level ', 'Practice task · Level ') + level.n, meta: () => ({ mode: 'practice', where: tutorWhere(level, 'level practice, stage ' + stage) }) }
      }));
      typeset(slot);
    }

    const nextBtn = SL.ui.button(L('Nächste Aufgabe', 'Next task'), next, 'btn-primary');
    el.append(status, slot, goal, h('div', { class: 'actions' },
      nextBtn,
      h('a', { class: 'btn btn-ghost', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path'))));
    drawStatus();
    next();
  }

  // ---------- Test ----------

  function renderTest(el, level) {
    const ls = SL.store.level(level.id);
    const gens = SL.practiceGenerators(level);
    const unlocked = SL.levelUnlocked(level);
    const name = unlocked ? L('Level-Test', 'Level test') : L('Einstufungstest', 'Placement test');
    el.appendChild(levelCrumbs(level, name));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + ' · ' + name),
      h('h1', null, level.title),
      h('p', { class: 'lead' }, unlocked
        ? L(TEST_PLAN.length + ' Aufgaben aus dem ganzen Level, von leicht nach schwer. Es zählt der erste Versuch; ab ' + TEST_PASS + ' richtigen ist das Level bestanden.',
          TEST_PLAN.length + ' tasks from the whole level, from easy to hard. Only the first attempt counts; with ' + TEST_PASS + ' correct you pass the level.')
        : L('Du kannst dieses Level überspringen, wenn du den Stoff schon beherrschst: ' + TEST_PLAN.length + ' Aufgaben, ab ' + TEST_PASS + ' richtigen gilt es als abgeschlossen und das nächste Level wird frei.',
          'You can skip this level if you already know the material: ' + TEST_PLAN.length + ' tasks; with ' + TEST_PASS + ' correct it counts as completed and the next level opens.'))));
    if (!gens.length) {
      el.appendChild(callout('info', L('Für dieses Level gibt es noch keine Testaufgaben.', 'There are no test tasks for this level yet.')));
      return;
    }

    const rng = SL.random.createRng();
    const tasks = TEST_PLAN.map((d) => {
      const pool = gens.filter((g) => g.difficulty === d);
      return rng.pick(pool.length ? pool : gens).gen(SL.random.createRng());
    });
    const results = new Array(tasks.length).fill(null);
    const summary = h('div', { 'aria-live': 'polite' });

    function drawSummary() {
      clear(summary);
      const answered = results.filter((r) => r !== null).length;
      if (answered < tasks.length) {
        summary.appendChild(h('p', { class: 'muted' }, answered + L(' von ', ' of ') + tasks.length + L(' Aufgaben beantwortet.', ' tasks answered.')));
        return;
      }
      SL.tutor.refresh();
      const score = results.filter(Boolean).length;
      const passed = score >= TEST_PASS;
      ls.testBest = Math.max(ls.testBest || 0, score);
      if (passed) ls.testPassed = true;
      SL.store.save();
      SL.store.logActivity();
      const area = SL.areaById(level.area);
      const nextLevel = area.levels[level.n];
      summary.appendChild(callout(passed ? 'ok' : 'info', passed
        ? L('<strong>Bestanden: ' + score + ' von ' + tasks.length + '.</strong> Level ' + level.n + ' gilt als abgeschlossen.',
          '<strong>Passed: ' + score + ' of ' + tasks.length + '.</strong> Level ' + level.n + ' counts as completed.')
        : L('<strong>' + score + ' von ' + tasks.length + '</strong> – noch nicht bestanden (nötig: ' + TEST_PASS + '). Übe in der Level-Übung oder wiederhole die Lektionen, dann versuch es noch einmal.',
          '<strong>' + score + ' of ' + tasks.length + '</strong> – not passed yet (needed: ' + TEST_PASS + '). Practise in the level practice or repeat the lessons, then try again.')));
      summary.appendChild(h('div', { class: 'actions' },
        passed && nextLevel ? h('a', { class: 'btn btn-primary', href: levelHref(nextLevel) }, L('Weiter zu Level ', 'On to level ') + nextLevel.n) : null,
        passed ? null : h('a', { class: 'btn btn-primary', href: '#/uebung/' + level.id }, L('Zur Level-Übung', 'To level practice')),
        SL.ui.button(L('Neuen Test starten', 'Start a new test'), () => SL.app.route(), 'btn-ghost'),
        h('a', { class: 'btn btn-ghost', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path'))));
    }

    el.appendChild(h('section', { class: 'check-tasks' }, tasks.map((task, i) => h('div', { class: 'check-item' },
      h('p', { class: 'eyebrow' }, L('Aufgabe ', 'Task ') + (i + 1) + L(' · Stufe ', ' · Stage ') + TEST_PLAN[i]),
      SL.ui.taskCard(task, {
        onReveal: () => {
          if (results[i] === null) {
            results[i] = false;
            drawSummary();
          }
        },
        onCheck: (correct, firstTry) => {
          if (firstTry && results[i] === null) {
            results[i] = correct;
            drawSummary();
          }
        },
        // The tutor stays off until every task is answered.
        tutor: { label: name + ' · ' + L('Aufgabe ', 'Task ') + (i + 1), meta: () => ({ mode: 'test', where: tutorWhere(level, 'level test, task ' + (i + 1)), testFinished: results.every((r) => r !== null) }) }
      })))));
    el.appendChild(summary);
    drawSummary();
  }

  // ---------- Market making: why each level matters ----------

  function renderBridge(el, level) {
    const b = level.bridge;
    const ls = SL.store.level(level.id);
    ls.bridgeRead = true;
    SL.store.save();
    const hasPractice = SL.practiceGenerators(level).length > 0;
    const part = (title, html) => h('section', { class: 'bridge-part' }, h('h2', null, title), h('div', { class: 'prose', html }));
    const article = h('article', { class: 'card card-info bridge' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + ' · ' + level.title),
      h('h1', { class: 'card-title' }, L('Wozu? ', 'What for? ') + b.title),
      h('p', { class: 'lead', html: b.summary }),
      part(L('Die Situation', 'The situation'), b.situation),
      part(L('Was dieses Level beiträgt', 'What this level adds'), b.contributes),
      part(L('Wo es wiederkommt', 'Where it comes back'), b.later));
    el.appendChild(levelCrumbs(level, L('Wozu?', 'What for?')));
    el.appendChild(article);
    if (b.tasks && b.tasks.length) el.appendChild(bridgeTasks(level, ls));
    el.appendChild(h('div', { class: 'actions' },
      hasPractice ? h('a', { class: 'btn btn-primary', href: '#/uebung/' + level.id }, L('Level-Übung', 'Level practice')) : null,
      hasPractice && !ls.testPassed ? h('a', { class: 'btn', href: '#/test/' + level.id }, L('Level-Test', 'Level test')) : null,
      h('a', { class: 'btn btn-ghost', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path')),
      h('a', { class: 'btn btn-ghost', href: '#/wozu' }, L('Alle Bezüge im Überblick', 'All links at a glance'))));
    typeset(article);

    // The reading text is the tutor's focus until the learner works on a task; nothing on it needs protecting.
    const page = {
      id: 'bridge:' + level.id,
      alive: () => article.isConnected,
      label: L('Wozu? ', 'What for? ') + b.title,
      snapshot: () => Object.assign(SL.tutor.phaseContext({
        where: tutorWhere(level, 'What for? – link to market making'),
        phase: 'What for? ' + b.title,
        lead: b.summary,
        shown: [b.situation, b.contributes, b.later].join('\n')
      }), { mode: 'bridge', unlocked: true })
    };
    article.addEventListener('pointerdown', () => SL.tutor.setFocus(page));
    // After the tasks have offered themselves, so the page keeps the focus at first.
    setTimeout(() => { if (article.isConnected) SL.tutor.setFocus(page); }, 0);
  }

  // Market-making tasks under the link; each one can be redrawn with new numbers.
  function bridgeTasks(level, ls) {
    const gens = level.bridge.tasks;
    ls.bridgeSolved = ls.bridgeSolved || {};
    const box = h('section', { class: 'bridge-tasks' },
      h('h2', null, L('Probier es aus', 'Try it')),
      h('p', { class: 'muted' }, L('Aufgaben aus dem Alltag eines Market Makers, gelöst mit den Werkzeugen dieses Levels. „Neue Zahlen“ würfelt eine neue Variante.',
        'Tasks from a market maker’s day, solved with this level’s tools. “New numbers” draws a fresh variant.')));
    gens.forEach((gen, i) => {
      const slot = h('div', { class: 'bridge-task' });
      const draw = () => {
        clear(slot);
        slot.append(
          h('p', { class: 'eyebrow' }, L('Aufgabe ', 'Task ') + (i + 1) + L(' von ', ' of ') + gens.length + (ls.bridgeSolved[i] ? ' · ✓' : '')),
          SL.ui.taskCard(gen(SL.random.createRng()), {
            onCheck: (correct) => {
              if (!correct || ls.bridgeSolved[i]) return;
              ls.bridgeSolved[i] = true;
              SL.store.save();
              SL.store.logActivity();
            },
            tutor: {
              label: L('Wozu? · Aufgabe ', 'What for? · Task ') + (i + 1),
              meta: () => ({ mode: 'mm', where: tutorWhere(level, 'What for? – market-making task ' + (i + 1)), scenario: level.bridge.situation })
            }
          }),
          SL.ui.button(L('Neue Zahlen', 'New numbers'), draw, 'btn-ghost btn-small'));
        typeset(slot);
      };
      draw();
      box.appendChild(slot);
    });
    return box;
  }

  // All bridges in the order of the eight-week plan: the common thread up to Avellaneda–Stoikov.
  function renderBridges(el) {
    el.appendChild(breadcrumb([{ label: L('Start', 'Home'), href: '#/' }, { label: L('Wozu das alles?', 'What is it all for?') }]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Der rote Faden', 'The common thread')),
      h('h1', null, L('Wozu du das lernst', 'What you are learning this for')),
      h('p', { class: 'lead' }, L('Ein Market Maker stellt laufend einen Kauf- und einen Verkaufskurs und verdient am Abstand dazwischen – solange er nicht zu viel Risiko aufbaut. Jedes Level liefert dafür ein Werkzeug. Hier stehen sie in der Reihenfolge des Acht-Wochen-Plans, bis zum Modell von Avellaneda und Stoikov.',
        'A market maker continuously quotes a price to buy and a price to sell and earns the gap between them – as long as the risk does not pile up. Every level supplies a tool for that. Here they are in the order of the eight-week plan, up to the model of Avellaneda and Stoikov.'))));
    const list = h('ol', { class: 'bridge-list' }, SL.studyOrder().filter((l) => l.bridge).map((level) => {
      const read = (SL.store.state.levels[level.id] || {}).bridgeRead;
      return h('li', { class: 'bridge-item' + (read ? ' is-read' : '') },
        h('a', { href: '#/wozu/' + level.id },
          h('span', { class: 'bridge-meta' }, L('Woche ', 'Week ') + level.week + ' · ' + SL.areaById(level.area).short + ' ' + level.n + ' · ' + level.title + (read ? ' · ✓' : '')),
          h('span', { class: 'bridge-title' }, level.bridge.title),
          h('span', { class: 'bridge-summary', html: level.bridge.summary })));
    }));
    el.appendChild(list);
    typeset(list);
  }

  SL.levels = { renderArea, renderPractice, renderTest, renderBridge, renderBridges, TEST_PLAN, TEST_PASS };
})(window.SL = window.SL || {});
