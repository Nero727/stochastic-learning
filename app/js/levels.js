/* Area page with the level path, adaptive level practice and the level test (both in the player's layout). */
(function (SL) {
  'use strict';

  const { h, clear, typeset, callout, breadcrumb, progressBar } = SL.ui;
  const L = SL.L;

  const TEST_PLAN = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3];
  const TEST_PASS = 8;
  // Practice has no end; this many right answers in a row on stage 3 are its finish line.
  const GOAL_RUN = 3;

  const levelHref = (level) => '#/bereich/' + level.area + '/' + level.n;
  // Levels whose group "Go deeper" the learner has opened, so it stays open on the way back from practice.
  const openGroups = new Set();

  // ---------- Area page ----------

  function renderArea(el, area, focusN) {
    const prog = SL.areaProgress(area);
    el.appendChild(breadcrumb([{ label: L('Kurs', 'Course'), href: '#/kurs' }, { label: area.title }]));
    el.appendChild(h('header', { class: 'page-head area-head' },
      h('div', { class: 'area-mark area-' + area.id, 'aria-hidden': 'true' }, area.mark),
      h('div', null,
        h('p', { class: 'eyebrow' }, L('Bereich · ' + area.levels.length + ' Level', 'Area · ' + area.levels.length + ' levels')),
        h('h1', null, area.title),
        h('p', { class: 'lead' }, area.blurb),
        prog.total ? progressBar(prog.done, prog.total) : null,
        h('p', { class: 'muted small' }, prog.total
          ? L(prog.done + ' von ' + prog.total + ' verfügbaren Lektionen erledigt · ' + prog.levelsBuilt + ' von ' + area.levels.length + ' Leveln verfügbar',
            prog.done + ' of ' + prog.total + ' available lessons done · ' + prog.levelsBuilt + ' of ' + area.levels.length + ' levels available')
          : L('Dieser Bereich ist in Vorbereitung. Unten siehst du den geplanten Aufbau.', 'This area is in preparation. The planned outline is shown below.')))));
    el.appendChild(h('div', { class: 'level-list' }, area.levels.map(renderLevel)));
    if (focusN) {
      const target = document.getElementById('level-' + area.id + '-' + focusN);
      if (target) setTimeout(() => target.scrollIntoView({ block: 'start' }), 0);
    }
  }

  /*
   * The nodes of a level's path: { main, deeper }, each a list of { href, state, icon, title, meta }.
   * main: the lessons, for a locked level the placement test that skips it, the market-making link, and
   * "Review mistakes" while cards are waiting. deeper: what is optional – level practice, the level test and
   * the nodes of the features (SL.registerLevelExtra) – shown folded under "Go deeper (optional)".
   */
  function pathPlan(level) {
    const unlocked = SL.levelUnlocked(level);
    const ls = SL.store.state.levels[level.id] || {};
    const main = [];
    const deeper = [];
    let number = 0;
    SL.levelItems(level).forEach((it, i) => {
      if (!it.optional) number += 1;
      let meta = '≈ ' + it.minutes + ' min' + (it.cards ? ' · ' + it.cards + L(' Karten', ' cards') : '');
      if (it.kind === 'legacy') {
        meta = (it.optional
          ? L('Vertiefung (optional) · klassisches Format in 5 Phasen · ', 'Deep dive (optional) · classic format in 5 phases · ')
          : L('Klassisches Format (5 Phasen) · ', 'Classic format (5 phases) · ')) + meta;
      }
      const open = SL.itemUnlocked(level, i);
      main.push({
        href: it.href,
        state: it.complete ? 'is-done' : !open ? 'is-locked' : it.optional ? 'is-extra' : 'is-open',
        icon: it.complete ? '✓' : it.optional ? '+' : String(number),
        title: it.title,
        meta
      });
    });
    const hasPractice = SL.practiceGenerators(level).length > 0;
    const test = hasPractice ? {
      href: '#/test/' + level.id,
      state: ls.testPassed ? 'is-done' : 'is-extra',
      icon: '★',
      title: unlocked ? L('Level-Test', 'Level test') : L('Einstufungstest', 'Placement test'),
      meta: ls.testPassed ? L('Bestanden (', 'Passed (') + ls.testBest + '/' + TEST_PLAN.length + ')'
        : L('Freiwillig · ', 'Optional · ') + (unlocked ? L('zeigt, ob das Level sitzt', 'shows whether the level is solid') : L('überspringt das Level', 'skips the level')) +
          ' · ' + TEST_PLAN.length + L(' Aufgaben, ab ', ' tasks, pass with ') + TEST_PASS + L(' richtig bestanden', ' correct')
    } : null;
    // A locked level is skipped with the placement test, so it stays in sight right after the lessons.
    if (test && !unlocked) main.push(test);
    if (level.bridge) {
      const tasks = (level.bridge.tasks || []).length;
      const solved = Object.keys(ls.bridgeSolved || {}).length;
      const done = ls.bridgeRead && solved >= tasks;
      main.push({
        href: '#/wozu/' + level.id,
        state: done ? 'is-done' : 'is-extra',
        icon: done ? '✓' : '⇄',
        title: L('Wozu? ', 'What for? ') + level.bridge.title,
        meta: L('Bezug zum Market Making', 'Link to market making') +
          (tasks ? ' · ' + solved + '/' + tasks + L(' Aufgaben gelöst', ' tasks solved') : L(' · ≈ 2 min Lesen', ' · ≈ 2 min read'))
      });
    }
    const review = level.lessons.length ? SL.player.reviewQueue(level).length : 0;
    if (review) {
      main.push({ href: '#/wiederholen/' + level.id + '/1', state: 'is-extra', icon: '↻', title: L('Fehler wiederholen', 'Review mistakes'), meta: review + L(review === 1 ? ' Karte mit Hilfe oder falsch beim ersten Versuch' : ' Karten mit Hilfe oder falsch beim ersten Versuch', review === 1 ? ' card needed help or was wrong at first' : ' cards needed help or were wrong at first') });
    }
    if (hasPractice) {
      deeper.push({
        href: '#/uebung/' + level.id,
        state: 'is-extra',
        icon: '∞',
        title: L('Level-Übung', 'Level practice'),
        meta: L('Freiwillig · macht dich sicher, in drei Stufen', 'Optional · builds fluency, in three stages') + (ls.practiceSolved ? ' · ' + ls.practiceSolved + L(' gelöst', ' solved') : '')
      });
    }
    if (test && unlocked) deeper.push(test);
    // What features add to a level (SL.registerLevelExtra), e.g. its interview problems.
    SL.levelExtras(level).forEach((extra) => deeper.push(extra));
    return { main, deeper };
  }

  // "Go deeper (optional)": the optional nodes of a level, folded; the summary says what is inside.
  function deeperGroup(level, nodes) {
    const done = nodes.filter((n) => n.state === 'is-done').length;
    const dot = h('span', { class: 'path-dot', 'aria-hidden': 'true' }, openGroups.has(level.id) ? '−' : '+');
    const details = h('details', { class: 'path-more', open: openGroups.has(level.id) },
      h('summary', { class: 'path-link' },
        dot,
        h('span', { class: 'path-text' },
          h('span', { class: 'path-title' }, L('Vertiefen (freiwillig)', 'Go deeper (optional)')),
          h('span', { class: 'path-meta', html: nodes.map((n) => n.title).join(' · ') + (done ? ' · ' + done + L(' erledigt', ' done') : '') }))),
      h('p', { class: 'path-more-lead' }, L('Nicht nötig, um das Level abzuschließen – für mehr Sicherheit und für Interviews.',
        'Not needed to complete the level – for more confidence and for interviews.')),
      h('ol', { class: 'path path-deeper' }, nodes.map(pathNode)));
    details.addEventListener('toggle', () => {
      if (details.open) openGroups.add(level.id);
      else openGroups.delete(level.id);
      dot.textContent = details.open ? '−' : '+';
    });
    return h('li', { class: 'path-node path-group' }, details);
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

    const plan = pathPlan(level);
    return h('section', { class: cls, id: 'level-' + level.id }, head, hint,
      h('ol', { class: 'path' }, plan.main.map(pathNode), plan.deeper.length ? deeperGroup(level, plan.deeper) : null));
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
      { label: L('Kurs', 'Course'), href: '#/kurs' },
      { label: area.title, href: '#/bereich/' + area.id },
      { label: 'Level ' + level.n, href: levelHref(level) },
      { label: last }
    ]);
  }

  // The one way onward from a level's pages: "Continue: <lesson>", naming the lesson's level unless it
  // is this one. Once the course has nothing left to learn, it leads to the home page.
  function onwardButton(level, cls) {
    const next = SL.nextAfter(level);
    if (!next) return h('a', { class: 'btn ' + cls, href: '#/' }, L('Zur Startseite', 'To the home page'));
    const area = next.level.area === level.area ? '' : SL.areaById(next.level.area).short + ', ';
    const where = next.level === level ? '' : ' (' + area + 'Level ' + next.level.n + ')';
    return h('a', { class: 'btn ' + cls, href: next.href }, L('Weiter: ', 'Continue: ') + next.title + where);
  }

  // Practice and test, offered beside the way onward: optional, each with a line saying what it is for.
  function optionalExtras(level) {
    if (!SL.practiceGenerators(level).length) return null;
    const row = (href, label, text) => h('div', { class: 'optional-row' },
      h('a', { class: 'btn', href }, label),
      h('span', { class: 'muted small' }, text));
    return h('div', { class: 'optional' },
      h('p', { class: 'eyebrow' }, L('Freiwillig', 'Optional')),
      row('#/uebung/' + level.id, L('Level-Übung', 'Level practice'),
        L('Macht dich sicher: freies Training mit immer neuen Zahlen.', 'Builds fluency: free practice with new numbers every time.')),
      (SL.store.state.levels[level.id] || {}).testPassed ? null : row('#/test/' + level.id, L('Level-Test', 'Level test'),
        L('Zeigt, ob das Level sitzt: ' + TEST_PLAN.length + ' Aufgaben, ab ' + TEST_PASS + ' richtigen bestanden.',
          'Shows whether the level is solid: ' + TEST_PLAN.length + ' tasks, pass with ' + TEST_PASS + ' correct.')));
  }

  // ---------- Practice and test: one task at a time, in the layout of the lessons ----------

  const closeLink = (level) => h('a', { class: 'player-close', href: levelHref(level), 'aria-label': L('Verlassen', 'Leave'), title: L('Zum Level-Pfad', 'To the level path') }, '✕');

  // A generated task as the card of the player; the task's own frame gives way to the card's.
  function taskArticle(eyebrow, tag, task) {
    return h('article', { class: 'card card-task' },
      h('p', { class: 'eyebrow' }, eyebrow, h('span', { class: 'card-tag card-tag-soft' }, tag)),
      task);
  }

  // A level without generated tasks.
  function noTasks(el, level, eyebrow, text) {
    el.appendChild(h('div', { class: 'player' },
      h('div', { class: 'player-top' }, closeLink(level)),
      h('article', { class: 'card card-info' },
        h('p', { class: 'eyebrow' }, eyebrow),
        h('h1', { class: 'card-title' }, level.title),
        callout('info', text))));
  }

  // ---------- Practice ----------

  function renderPractice(el, level) {
    const ls = SL.store.level(level.id);
    const gens = SL.practiceGenerators(level);
    const eyebrow = 'Level ' + level.n + ' · ' + level.title;
    if (!gens.length) {
      noTasks(el, level, eyebrow, L('Für dieses Level gibt es noch keine Übungsaufgaben.', 'There are no practice tasks for this level yet.'));
      return;
    }

    const rng = SL.random.createRng();
    let stage = ls.practiceStage || 1;
    let up = 0;
    let down = 0;
    let session = 0;
    let reached = false;
    const stages = h('div', { class: 'stages', 'aria-label': L('Stufe der Übung', 'Practice stage') });
    const slot = h('div');
    const status = h('div', { class: 'practice-status', 'aria-live': 'polite' });
    const goal = h('div', { 'aria-live': 'polite' });

    // Enough practice: shown once the hardest stage sits. While the level test is still open, it is the
    // step suggested here; otherwise the button onward takes the lead.
    function drawGoal() {
      if (reached) return;
      reached = true;
      goal.appendChild(callout('ok', ls.testPassed
        ? L('<strong>Stufe 3 sitzt</strong>, und den Level-Test hast du schon bestanden. Mehr Übung braucht dieses Level nicht.',
          '<strong>Stage 3 is solid</strong>, and you have already passed the level test. This level needs no more practice.')
        : L('<strong>Stufe 3 sitzt:</strong> drei Aufgaben der schwersten Stufe in Folge richtig. Du bist bereit für den Level-Test. Weiterüben kannst du natürlich trotzdem.',
          '<strong>Stage 3 is solid:</strong> three tasks of the hardest stage right in a row. You are ready for the level test. You can of course keep practising.')));
      if (!ls.testPassed) {
        goal.appendChild(h('div', { class: 'actions end-actions' },
          h('a', { class: 'btn btn-primary', href: '#/test/' + level.id }, L('Zum Level-Test', 'To the level test'))));
      }
      nextBtn.classList.remove('btn-primary');
      onward.classList.remove('btn-ghost');
      onward.classList.toggle('btn-primary', !!ls.testPassed);
    }

    function drawStatus(note) {
      clear(stages);
      [1, 2, 3].forEach((d) => stages.appendChild(h('span', { class: 'stage' + (d === stage ? ' is-current' : '') + (d < stage ? ' is-passed' : '') }, L('Stufe ', 'Stage ') + d)));
      clear(status);
      // The finish line of a page without an end: the run of right answers on the hardest stage.
      const run = reached ? GOAL_RUN : stage === 3 ? up : 0;
      if (note) status.appendChild(h('p', { class: 'stage-note' }, note));
      status.appendChild(h('p', { class: 'practice-goal' + (reached ? ' is-reached' : '') },
        h('span', null, reached
          ? L('Ziel erreicht: ' + GOAL_RUN + ' in Folge auf Stufe 3', 'Goal reached: ' + GOAL_RUN + ' in a row at stage 3')
          : L('Ziel: ' + GOAL_RUN + ' richtige in Folge auf Stufe 3', 'Goal: ' + GOAL_RUN + ' right in a row at stage 3')),
        h('span', { class: 'goal-run' },
          Array.from({ length: GOAL_RUN }, (_, j) => h('span', { class: 'goal-pip' + (j < run ? ' is-on' : ''), 'aria-hidden': 'true' })),
          reached ? null : run + '/' + GOAL_RUN)));
      status.appendChild(h('p', { class: 'muted small' }, L('In dieser Sitzung ', 'This session: ') + session + L(' gelöst; insgesamt ', ' solved; total ') + ls.practiceSolved));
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
          if (stage === 3 && up >= GOAL_RUN) drawGoal();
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
      slot.appendChild(taskArticle(eyebrow, L('Übung · Stufe ', 'Practice · stage ') + stage, SL.ui.taskCard(task, {
        onReveal: () => judge(false),
        onHelp: () => { helped = true; },
        onCheck: (correct, firstTry) => { if (firstTry) judge(correct); },
        tutor: { label: L('Übungsaufgabe · Level ', 'Practice task · Level ') + level.n, meta: () => ({ mode: 'practice', where: tutorWhere(level, 'level practice, stage ' + stage) }) }
      })));
      typeset(slot);
      if (slot.isConnected) window.scrollTo(0, 0);
    }

    const nextBtn = h('button', { type: 'button', class: 'btn btn-primary btn-large player-main', onClick: next }, L('Nächste Aufgabe', 'Next task'));
    // Always there, so the learner can leave forwards at any time; it stands out once the goal is reached.
    const onward = onwardButton(level, 'btn-ghost');
    el.append(
      h('div', { class: 'player' },
        h('div', { class: 'player-top' }, closeLink(level), stages),
        slot,
        status,
        goal,
        h('p', { class: 'muted small practice-rules' }, L('Freiwillig und ohne Ende, jedes Mal mit neuen Zahlen. Zwei richtige Antworten in Folge heben die Stufe, zwei falsche senken sie; es zählt jeweils der erste Versuch.',
          'Optional and without an end, with new numbers every time. Two right answers in a row move you up a stage, two wrong ones move you down; only the first attempt counts.')),
        h('div', { class: 'actions end-actions' }, onward)),
      SL.player.bottomBar(null, nextBtn));
    SL.player.bindEnter(nextBtn);
    drawStatus();
    next();
  }

  // ---------- Test ----------

  function renderTest(el, level) {
    const ls = SL.store.level(level.id);
    const gens = SL.practiceGenerators(level);
    const unlocked = SL.levelUnlocked(level);
    const name = unlocked ? L('Level-Test', 'Level test') : L('Einstufungstest', 'Placement test');
    const eyebrow = 'Level ' + level.n + ' · ' + name;
    if (!gens.length) {
      noTasks(el, level, eyebrow, L('Für dieses Level gibt es noch keine Testaufgaben.', 'There are no test tasks for this level yet.'));
      return;
    }

    const rng = SL.random.createRng();
    const tasks = TEST_PLAN.map((d) => {
      const pool = gens.filter((g) => g.difficulty === d);
      return rng.pick(pool.length ? pool : gens).gen(SL.random.createRng());
    });
    const n = tasks.length;
    const results = new Array(n).fill(null);
    // Each task's card is built when it is first shown and kept, so going back shows it as it was left.
    const cards = [];
    // The task on screen: -1 is the start, n the result.
    let k = -1;
    let recorded = false;
    const finished = () => results.every((r) => r !== null);

    const page = h('div', { class: 'player' });
    const back = h('button', { type: 'button', class: 'btn btn-ghost', onClick: () => show(k - 1) }, L('← Zurück', '← Back'));
    const main = h('button', { type: 'button', class: 'btn btn-primary btn-large player-main', onClick: forward });
    const bar = SL.player.bottomBar(back, main);
    el.append(page, bar);
    SL.player.bindEnter(main);

    // The next task still without an answer after task i, going round; -1 when there is none.
    function nextOpen(i) {
      for (let s = 1; s < n; s += 1) {
        const j = (i + s + n) % n;
        if (results[j] === null) return j;
      }
      return -1;
    }

    function forward() {
      if (k < 0) show(0);
      else if (finished()) showResult();
      else if (nextOpen(k) >= 0) show(nextOpen(k));
    }

    function update() {
      back.hidden = k <= 0;
      main.textContent = k < 0 ? L('Test starten', 'Start the test') : finished() ? L('Zum Ergebnis', 'See the result') : L('Nächste Aufgabe', 'Next task');
      main.disabled = k >= 0 && !finished() && nextOpen(k) < 0;
    }

    // Only the first attempt counts. Once every task has one, the result is stored, as soon as the last is in.
    function answer(i, correct) {
      if (results[i] !== null) return;
      results[i] = correct;
      const seg = page.querySelectorAll('.seg')[i];
      if (seg) seg.classList.add('is-done');
      if (finished() && !recorded) {
        recorded = true;
        const score = results.filter(Boolean).length;
        ls.testBest = Math.max(ls.testBest || 0, score);
        if (score >= TEST_PASS) ls.testPassed = true;
        SL.store.save();
        SL.store.logActivity();
        // The tutor stays off until every task is answered; now it may help.
        SL.tutor.refresh();
      }
      update();
    }

    function cardFor(i) {
      if (cards[i]) return cards[i];
      const task = SL.ui.taskCard(tasks[i], {
        onReveal: () => answer(i, false),
        onCheck: (correct, firstTry) => { if (firstTry) answer(i, correct); },
        tutor: { label: name + ' · ' + L('Aufgabe ', 'Task ') + (i + 1), meta: () => ({ mode: 'test', where: tutorWhere(level, 'level test, task ' + (i + 1)), testFinished: finished() }) }
      });
      cards[i] = { task, article: taskArticle(name + ' · ' + L('Aufgabe ', 'Task ') + (i + 1), L('Stufe ', 'Stage ') + TEST_PLAN[i], task), fresh: true };
      return cards[i];
    }

    function startCard() {
      return h('article', { class: 'card card-info' },
        h('p', { class: 'eyebrow' }, eyebrow, h('span', { class: 'card-tag card-tag-soft' }, L('Freiwillig', 'Optional'))),
        h('h1', { class: 'card-title' }, level.title),
        h('div', { class: 'prose card-body' },
          h('p', null, unlocked
            ? L(n + ' Aufgaben aus dem ganzen Level, von leicht nach schwer. Es zählt der erste Versuch; ab ' + TEST_PASS + ' richtigen ist das Level bestanden.',
              n + ' tasks from the whole level, from easy to hard. Only the first attempt counts; with ' + TEST_PASS + ' correct you pass the level.')
            : L('Du kannst dieses Level überspringen, wenn du den Stoff schon beherrschst: ' + n + ' Aufgaben, ab ' + TEST_PASS + ' richtigen gilt es als abgeschlossen und das nächste Level wird frei.',
              'You can skip this level if you already know the material: ' + n + ' tasks; with ' + TEST_PASS + ' correct it counts as completed and the next level opens.')),
          h('p', { class: 'muted' }, L('Eine Aufgabe nach der anderen; eine übersprungene kommt am Ende wieder. Der Tutor hilft erst, wenn alle beantwortet sind.',
            'One task at a time; one you skip comes back at the end. The tutor helps only once every task is answered.'))),
        ls.testPassed ? callout('ok', L('Bestanden hast du ihn schon, mit ' + ls.testBest + ' von ' + n + '.', 'You have passed it already, with ' + ls.testBest + ' of ' + n + '.')) : null);
    }

    function show(i) {
      k = i;
      clear(page);
      page.classList.remove('player-end');
      bar.hidden = false;
      page.appendChild(SL.player.progressTop(levelHref(level), n, k, (j) => results[j] !== null));
      if (k < 0) {
        page.appendChild(startCard());
      } else {
        const card = cardFor(k);
        page.appendChild(card.article);
        if (card.fresh) typeset(card.article);
        card.fresh = false;
        // A task shown again takes the tutor's focus back.
        SL.tutor.setFocus(card.task.tutorTarget || null);
      }
      update();
      window.scrollTo(0, 0);
    }

    // The result, as at the end of a lesson: score, the tasks to look at again, and the ways onward.
    function showResult() {
      k = n;
      clear(page);
      page.classList.add('player-end');
      bar.hidden = true;
      SL.tutor.setFocus(null);
      const score = results.filter(Boolean).length;
      const passed = score >= TEST_PASS;
      page.append(
        h('div', { class: 'end-badge' + (passed ? '' : ' is-retry'), 'aria-hidden': 'true' }, passed ? '✓' : '↻'),
        h('p', { class: 'eyebrow' }, eyebrow),
        h('h1', null, passed ? L('Bestanden!', 'Passed!') : L('Noch nicht bestanden', 'Not passed yet')),
        h('p', { class: 'lead', html: passed
          ? L('<strong>' + score + ' von ' + n + '</strong> richtig. Level ' + level.n + ' gilt als abgeschlossen.',
            '<strong>' + score + ' of ' + n + '</strong> correct. Level ' + level.n + ' counts as completed.')
          : L('<strong>' + score + ' von ' + n + '</strong> richtig – nötig sind ' + TEST_PASS + '. Übe in der Level-Übung oder wiederhole die Lektionen, dann versuch es noch einmal.',
            '<strong>' + score + ' of ' + n + '</strong> correct – ' + TEST_PASS + ' are needed. Practise in the level practice or repeat the lessons, then try again.') }),
        h('div', { class: 'test-review' },
          h('p', { class: 'muted small' }, L('Aufgaben noch einmal ansehen, jetzt auch mit dem Tutor:', 'Look at the tasks again, now with the tutor too:')),
          h('div', { class: 'test-marks' }, results.map((r, i) => h('button', {
            type: 'button',
            class: 'test-mark ' + (r ? 'is-right' : 'is-wrong'),
            'aria-label': L('Aufgabe ', 'Task ') + (i + 1) + ': ' + (r ? L('richtig', 'right') : L('falsch', 'wrong')),
            onClick: () => show(i)
          }, h('span', null, String(i + 1)), h('span', { 'aria-hidden': 'true' }, r ? '✓' : '✗'))))),
        // Passed, the way onward leads; otherwise practice does, and the way onward stays beside it.
        h('div', { class: 'actions end-actions' },
          passed ? onwardButton(level, 'btn-primary btn-large') : h('a', { class: 'btn btn-primary btn-large', href: '#/uebung/' + level.id }, L('Zur Level-Übung', 'To level practice')),
          passed ? null : onwardButton(level, 'btn-large')),
        h('div', { class: 'actions end-actions' },
          SL.ui.button(L('Neuen Test starten', 'Start a new test'), () => SL.app.route(), 'btn-ghost'),
          h('a', { class: 'btn btn-ghost', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path'))));
      typeset(page);
      window.scrollTo(0, 0);
    }

    show(-1);
  }

  // ---------- Market making: why each level matters ----------

  function renderBridge(el, level) {
    const b = level.bridge;
    const ls = SL.store.level(level.id);
    ls.bridgeRead = true;
    SL.store.save();
    const part = (title, html) => h('section', { class: 'bridge-part' }, h('h2', null, title), h('div', { class: 'prose', html }));
    // The text's own way to the tutor, as each task below has one; so no floating button stands beside them.
    const ask = h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: () => {
      SL.tutor.setFocus(page);
      if (SL.tutorPanel) SL.tutorPanel.open();
    } }, L('Tutor fragen', 'Ask the tutor'));
    const article = h('article', { class: 'card card-info bridge' },
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + ' · ' + level.title),
      h('h1', { class: 'card-title' }, L('Wozu? ', 'What for? ') + b.title),
      h('p', { class: 'lead', html: b.summary }),
      part(L('Die Situation', 'The situation'), b.situation),
      part(L('Was dieses Level beiträgt', 'What this level adds'), b.contributes),
      part(L('Wo es wiederkommt', 'Where it comes back'), b.later),
      h('p', { class: 'bridge-ask' }, h('span', { class: 'muted small' }, L('Fragen zum Text? ', 'Questions about the text? ')), ask));
    el.appendChild(levelCrumbs(level, L('Wozu?', 'What for?')));
    el.appendChild(article);
    if (b.tasks && b.tasks.length) el.appendChild(bridgeTasks(level, ls));
    el.appendChild(h('div', { class: 'bridge-next' },
      h('div', { class: 'actions' },
        onwardButton(level, 'btn-primary'),
        h('a', { class: 'btn btn-ghost', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path')),
        h('a', { class: 'btn btn-ghost', href: '#/wozu' }, L('Alle Bezüge im Überblick', 'All links at a glance'))),
      optionalExtras(level)));
    typeset(article);

    // The reading text is the tutor's focus until the learner works on a task; nothing on it needs protecting.
    const page = {
      id: 'bridge:' + level.id,
      alive: () => article.isConnected,
      entry: ask,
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

  // All bridges in the order of the weekly plan: the common thread up to Avellaneda–Stoikov.
  function renderBridges(el) {
    el.appendChild(breadcrumb([{ label: L('Kurs', 'Course'), href: '#/kurs' }, { label: L('Wozu das alles?', 'What is it all for?') }]));
    el.appendChild(h('header', { class: 'page-head' },
      h('p', { class: 'eyebrow' }, L('Der rote Faden', 'The common thread')),
      h('h1', null, L('Wozu du das lernst', 'What you are learning this for')),
      h('p', { class: 'lead' }, L('Ein Market Maker stellt laufend einen Kauf- und einen Verkaufskurs und verdient am Abstand dazwischen – solange er nicht zu viel Risiko aufbaut. Jedes Level liefert dafür ein Werkzeug. Hier stehen sie in der Reihenfolge des Wochenplans, bis zum Modell von Avellaneda und Stoikov.',
        'A market maker continuously quotes a price to buy and a price to sell and earns the gap between them – as long as the risk does not pile up. Every level supplies a tool for that. Here they are in the order of the weekly plan, up to the model of Avellaneda and Stoikov.'))));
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

  SL.levels = { renderArea, renderPractice, renderTest, renderBridge, renderBridges, onwardButton, optionalExtras, pathPlan, TEST_PLAN, TEST_PASS };
})(window.SL = window.SL || {});
