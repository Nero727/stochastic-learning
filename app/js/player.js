/* Card lessons: one idea and one interaction per card, plus review sessions for missed cards. */
(function (SL) {
  'use strict';

  const { h, clear, typeset } = SL.ui;
  const { num } = SL.fmt;
  const L = SL.L;

  // Graded cards; 'predict' and 'estimate' accept every answer and then resolve.
  const GRADED = ['choice', 'number', 'select'];
  const ANSWERED = GRADED.concat(['predict', 'estimate']);
  const PRAISE = L(['Richtig!', 'Genau!', 'Stimmt!', 'Sehr gut!'], ['Correct!', 'Exactly!', 'Right!', 'Well done!']);
  const REVIEW_SIZE = 12;
  let keyHandler = null;
  let tutorSeq = 0;
  const reviewSessions = {};

  const cardHref = (id, i) => '#/l/' + id + '/' + (i + 1);
  const levelHref = (level) => '#/bereich/' + level.area + '/' + level.n;

  // ---------- Card types: each returns { canCheck(), describe(), check(), reveal() } ----------

  function choiceType(card, box) {
    const ungraded = card.type === 'predict';
    let selected = null;
    const buttons = card.options.map((opt) => {
      const b = h('button', { type: 'button', class: 'option', 'aria-pressed': 'false', html: opt.label });
      b.addEventListener('click', () => {
        if (b.disabled) return;
        selected = opt.value;
        buttons.forEach((x, i) => {
          const on = card.options[i].value === selected;
          x.classList.toggle('is-selected', on);
          x.setAttribute('aria-pressed', String(on));
        });
        box.onChange();
      });
      return b;
    });
    box.interaction.appendChild(h('div', { class: 'options' + (card.layout === 'grid' ? ' options-grid' : '') }, buttons));
    return {
      canCheck: () => selected !== null,
      describe() {
        const opt = card.options.find((o) => o.value === selected);
        return opt ? SL.tutor.plain(opt.label) : '';
      },
      check() {
        const i = card.options.findIndex((o) => o.value === selected);
        if (ungraded) {
          buttons.forEach((b) => { b.disabled = true; });
          return { correct: true, ungraded: true, message: card.options[i].why || '' };
        }
        if (selected === card.answer) {
          buttons.forEach((b) => { b.disabled = true; });
          buttons[i].classList.add('is-correct');
          return { correct: true, message: card.options[i].why || '' };
        }
        // A wrong option stays visible but cannot be picked again.
        buttons[i].classList.remove('is-selected');
        buttons[i].classList.add('is-wrong');
        buttons[i].disabled = true;
        selected = null;
        return { correct: false, message: card.options[i].why || L('Nicht ganz – versuche es noch einmal.', 'Not quite – try again.') };
      },
      reveal() {
        const right = card.options.find((o) => o.value === card.answer);
        buttons.forEach((b, i) => {
          b.disabled = true;
          if (card.options[i].value === card.answer) b.classList.add('is-correct');
        });
        return L('Richtig ist: ', 'The answer is: ') + right.label;
      }
    };
  }

  function numberType(card, box) {
    const preview = h('span', { class: 'task-preview' });
    const input = h('input', {
      type: 'text',
      class: 'answer-input answer-large',
      inputmode: 'decimal',
      autocomplete: 'off',
      spellcheck: 'false',
      placeholder: card.placeholder || L('Zahl oder Bruch, z. B. 6/36', 'Number or fraction, e.g. 6/36'),
      'aria-label': L('Antwort', 'Answer')
    });
    input.addEventListener('input', () => {
      SL.ui.answerPreview(preview, input.value);
      box.onChange();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        box.submit();
      }
    });
    const keys = SL.ui.mathKeys(input, SL.ui.keysFor(card, [card.given, card.body, card.explain, card.hint, card.answerText, card.scaffold && card.scaffold.explain]));
    box.interaction.appendChild(h('div', { class: 'answer-row' }, input,
      card.unit ? h('span', { class: 'answer-unit', html: card.unit }) : null, preview));
    if (keys) box.interaction.appendChild(keys);
    return {
      canCheck: () => input.value.trim().length > 0,
      describe: () => input.value.trim(),
      check() {
        const r = SL.expr.evaluate(input.value);
        if (!r.ok) return { invalid: true, message: r.error };
        if (SL.ui.isCorrect(r.value, card)) {
          input.disabled = true;
          if (keys) keys.hidden = true;
          return { correct: true, message: '' };
        }
        const mistake = SL.ui.closestMistake(r.value, card);
        if (mistake) return { correct: false, message: mistake.message };
        if (card.percentHint !== false && Math.abs(card.answer) <= 1 && SL.ui.isClose(r.value / 100, card.answer, card.tol)) {
          return { correct: false, message: L('Fast: Gib Wahrscheinlichkeiten als Bruch (1/4), als Dezimalzahl (0,25) oder mit Prozentzeichen (25 %) ein.', 'Almost: enter probabilities as a fraction (1/4), a decimal (0.25) or with a percent sign (25%).') };
        }
        return { correct: false, message: L('Nicht ganz – versuche es noch einmal.', 'Not quite – try again.') };
      },
      reveal() {
        input.disabled = true;
        if (keys) keys.hidden = true;
        return L('Richtig ist: ', 'The answer is: ') + (card.answerText || num(card.answer, 4));
      }
    };
  }

  function selectType(card, box) {
    const counter = h('p', { class: 'muted small select-count' }, L('Tippe Felder an, um sie zu markieren.', 'Tap cells to mark them.'));
    const grid = SL.widgets.diceGrid(box.interaction, {
      mode: 'select',
      label: card.cellLabel || 'none',
      onChange: (set) => {
        counter.textContent = set.size + L(set.size === 1 ? ' Feld markiert' : ' Felder markiert', set.size === 1 ? ' cell marked' : ' cells marked');
        box.onChange();
      }
    });
    box.interaction.appendChild(counter);
    return {
      canCheck: () => grid.selected().size > 0,
      describe: () => SL.tutor.cellList(grid.selected()),
      check() {
        let missing = 0;
        let extra = 0;
        for (let r = 1; r <= 6; r += 1) {
          for (let c = 1; c <= 6; c += 1) {
            const should = card.answer(r, c);
            const has = grid.selected().has(r + '-' + c);
            if (should && !has) missing += 1;
            if (!should && has) extra += 1;
          }
        }
        if (!missing && !extra) {
          grid.reveal(card.answer);
          return { correct: true, message: '' };
        }
        const parts = [];
        if (missing) parts.push(missing === 1 ? L('1 Feld fehlt', '1 cell is missing') : missing + L(' Felder fehlen', ' cells are missing'));
        if (extra) parts.push(extra === 1 ? L('1 markiertes Feld gehört nicht dazu', '1 marked cell does not belong') : extra + L(' markierte Felder gehören nicht dazu', ' marked cells do not belong'));
        return { correct: false, message: L('Noch nicht ganz: ', 'Not quite yet: ') + parts.join(', ') + '.' };
      },
      reveal() {
        grid.reveal(card.answer);
        return L('Grün: richtig markiert · Gelb: hätte dazugehört · Rot: gehört nicht dazu.', 'Green: marked correctly · Yellow: should have been marked · Red: does not belong.');
      }
    };
  }

  function estimateType(card, box) {
    let value = card.slider.value;
    const s = SL.ui.slider(Object.assign({}, card.slider, { onInput: (v) => { value = v; } }));
    box.interaction.appendChild(h('div', { class: 'estimate' }, s.el));
    return {
      canCheck: () => true,
      describe: () => (card.slider.format ? card.slider.format(value) : String(value)),
      check() {
        s.el.querySelector('input').disabled = true;
        return { correct: true, ungraded: true, message: card.feedback(value) };
      },
      reveal: () => ''
    };
  }

  const TYPES = { choice: choiceType, predict: choiceType, number: numberType, select: selectType, estimate: estimateType };

  // ---------- One card ----------

  /*
   * ctx: { lesson, level, i, top, backHref, eyebrow, onAdvance(), isLast, review }
   * In a review the lesson's first-try record stays untouched; a clean answer clears the card from the queue.
   */
  function renderCard(el, ctx) {
    const { lesson, i } = ctx;
    const card = lesson.cards[i];
    const st = SL.store.cardLesson(lesson.id);
    const answered = ANSWERED.includes(card.type);
    const graded = GRADED.includes(card.type);
    const wasDone = !ctx.review && !!st.done[i];
    let phase = 'answer';
    let simDone = false;
    let attempts = 0;
    let usedHelp = false;

    const widgetBox = h('div', { class: 'card-widget' });
    const interaction = h('div', { class: 'card-interaction' });
    const feedback = h('div', { class: 'card-feedback', 'aria-live': 'polite' });
    const tools = h('div', { class: 'card-tools' });
    const scaffoldBox = h('div', { class: 'scaffold-slot' });
    // A question about an earlier simulation offers that simulation again (Review mistakes shows the card alone).
    const replayOf = card.replay ? lesson.cards.slice(0, i).reverse().find((c) => c.type === 'sim') : null;
    const replayBox = replayOf ? h('details', { class: 'card-replay' }, h('summary', null, L('Simulation von vorhin noch einmal ansehen', 'See the earlier simulation again'))) : null;
    const tags = [];
    if (card.noHelp) tags.push(h('span', { class: 'card-tag' }, L('Ohne Hilfe', 'No help')));
    if (card.type === 'predict' || card.type === 'estimate') tags.push(h('span', { class: 'card-tag card-tag-soft' }, L('Schätzen – jede Antwort zählt', 'Estimate – every answer counts')));
    const article = h('article', { class: 'card card-' + card.type },
      h('p', { class: 'eyebrow' }, ctx.eyebrow, tags),
      card.title ? h('h1', { class: 'card-title' }, card.title) : null,
      // Values from earlier cards that this question needs, so nothing has to be kept in mind.
      card.given ? h('div', { class: 'card-given' }, h('span', { class: 'card-given-label' }, L('Gegeben', 'Given')), h('div', { html: card.given })) : null,
      h('div', { class: 'prose card-body', html: card.body }),
      widgetBox,
      replayBox,
      interaction,
      feedback,
      tools,
      scaffoldBox);

    const primary = h('button', { type: 'button', class: 'btn btn-primary btn-large player-main' });
    const back = ctx.backHref ? h('a', { class: 'btn btn-ghost', href: ctx.backHref }, L('← Zurück', '← Back')) : null;
    el.appendChild(h('div', { class: 'player' }, ctx.top, article));
    el.appendChild(bottomBar(back, primary));

    const box = { interaction, onChange: update, submit: () => primary.click() };
    const api = {
      rng: SL.random.createRng(),
      done() {
        if (simDone) return;
        simDone = true;
        if (card.explain) showFeedback('info', '', card.explain);
        update();
        SL.tutor.refresh();
      }
    };
    if (card.widget) card.widget(widgetBox, api);
    // Built on first opening; finishing it again must not reveal anything on this card.
    if (replayBox) {
      replayBox.addEventListener('toggle', () => {
        if (!replayBox.open || replayBox.childElementCount > 1) return;
        const sim = h('div', { class: 'card-widget' });
        replayBox.append(h('div', { class: 'prose', html: replayOf.body }), sim);
        replayOf.widget(sim, { rng: SL.random.createRng(), done() {} });
        typeset(replayBox);
      });
    }
    const ctl = answered ? TYPES[card.type](card, box) : null;
    // What the tutor knows about this card (see tutor.js), filled in as the learner works.
    const tutorLog = { attempts: [], hintShown: false, scaffoldShown: false, scaffoldPicks: [], revealed: false };

    function noteHelp() {
      usedHelp = true;
      if (!ctx.review) st.help[i] = true;
      SL.store.save();
    }

    if (card.hint && !card.noHelp) {
      const hintLink = h('button', { type: 'button', class: 'link-btn' }, L('Tipp anzeigen', 'Show hint'));
      hintLink.addEventListener('click', () => {
        noteHelp();
        tutorLog.hintShown = true;
        const hint = h('div', { class: 'hint', html: card.hint });
        tools.appendChild(hint);
        typeset(hint);
        hintLink.remove();
        SL.tutor.refresh();
      });
      tools.appendChild(hintLink);
    }

    let revealLink = null;
    function offerReveal() {
      if (revealLink || !graded) return;
      if (card.noHelp && attempts < 2) return;
      revealLink = h('button', { type: 'button', class: 'link-btn' }, L('Lösung anzeigen', 'Show solution'));
      revealLink.addEventListener('click', () => {
        noteHelp();
        tutorLog.revealed = true;
        const msg = ctl.reveal();
        if (!ctx.review && st.first[i] === undefined) st.first[i] = false;
        phase = 'done';
        clear(tools);
        clear(scaffoldBox);
        showFeedback('reveal', msg, card.explain);
        markDone();
        update();
        SL.tutor.refresh();
      });
      tools.appendChild(revealLink);
    }

    // A smaller guiding question after the first wrong answer.
    function offerScaffold() {
      const sc = card.scaffold;
      if (!sc || card.noHelp || scaffoldBox.firstChild) return;
      const out = h('div', { class: 'scaffold-feedback', 'aria-live': 'polite' });
      const buttons = sc.options.map((opt) => {
        const b = h('button', { type: 'button', class: 'option option-small', html: opt.label });
        b.addEventListener('click', () => {
          noteHelp();
          clear(out);
          const right = opt.value === sc.answer;
          const message = right
            ? (sc.explain || L('Genau.', 'Exactly.')) + L(' Versuche jetzt die eigentliche Frage noch einmal.', ' Now try the actual question again.')
            : opt.why || L('Nicht ganz.', 'Not quite.');
          if (right) {
            buttons.forEach((x) => { x.disabled = true; });
            b.classList.add('is-correct');
          } else {
            b.classList.add('is-wrong');
            b.disabled = true;
          }
          out.appendChild(h('div', { class: 'fb-msg', html: message }));
          typeset(out);
          tutorLog.scaffoldPicks.push({ answer: SL.tutor.plain(opt.label), correct: right, feedback: SL.tutor.plain(message) });
          SL.tutor.refresh();
        });
        return b;
      });
      scaffoldBox.appendChild(h('div', { class: 'scaffold' },
        h('div', { class: 'scaffold-title' }, L('Kleiner Zwischenschritt', 'Smaller step')),
        h('div', { class: 'prose', html: sc.body }),
        h('div', { class: 'options options-grid' }, buttons),
        out));
      typeset(scaffoldBox);
      tutorLog.scaffoldShown = true;
    }

    function showFeedback(kind, message, explain) {
      clear(feedback);
      feedback.className = 'card-feedback is-' + kind;
      const titles = { ok: PRAISE[Math.floor(Math.random() * PRAISE.length)], bad: L('Nicht ganz', 'Not quite'), reveal: L('Auflösung', 'Solution'), warn: L('Hinweis', 'Note'), info: '' };
      if (titles[kind]) feedback.appendChild(h('div', { class: 'fb-title' }, titles[kind]));
      if (message) feedback.appendChild(h('div', { class: 'fb-msg', html: message }));
      if (explain) feedback.appendChild(h('div', { class: 'fb-explain', html: explain }));
      typeset(feedback);
      feedback.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    function markDone() {
      if (ctx.review) return;
      if (!st.done[i]) {
        st.done[i] = true;
        SL.store.logActivity();
      }
      SL.store.save();
      const seg = ctx.top.querySelectorAll('.seg')[i];
      if (seg) seg.classList.add('is-done');
    }

    function update() {
      let label = ctx.isLast ? (ctx.review ? L('Wiederholung beenden', 'Finish review') : L('Lektion abschließen', 'Finish lesson')) : L('Weiter', 'Continue');
      let disabled = false;
      if (phase === 'answer') {
        if (card.type === 'sim') {
          disabled = !(simDone || wasDone);
        } else if (answered && (ctl.canCheck() || !wasDone)) {
          label = card.type === 'predict' || card.type === 'estimate' ? L('Festlegen', 'Lock in') : L('Prüfen', 'Check');
          disabled = !ctl.canCheck();
        }
      }
      primary.textContent = label;
      primary.disabled = disabled;
    }

    primary.addEventListener('click', () => {
      if (primary.disabled) return;
      if (phase === 'done' || !answered || !ctl.canCheck()) {
        markDone();
        ctx.onAdvance();
        return;
      }
      const given = ctl.describe();
      const r = ctl.check();
      const result = r.invalid ? 'invalid input' : r.ungraded ? 'locked in' : r.correct ? 'correct' : 'wrong';
      tutorLog.attempts.push({ answer: given, result, feedback: SL.tutor.plain(r.message) });
      if (r.invalid) {
        showFeedback('warn', r.message);
        SL.tutor.refresh();
        return;
      }
      attempts += 1;
      if (!ctx.review && graded && st.first[i] === undefined) st.first[i] = !!r.correct;
      if (r.correct) {
        phase = 'done';
        clear(tools);
        clear(scaffoldBox);
        showFeedback(r.ungraded ? 'info' : 'ok', r.message, card.explain);
        markDone();
        if (ctx.review && graded && attempts === 1 && !usedHelp) {
          st.reviewed[i] = true;
          SL.store.logActivity();
        }
      } else {
        showFeedback('bad', r.message);
        offerScaffold();
        offerReveal();
      }
      SL.store.save();
      update();
      SL.tutor.refresh();
    });

    bindEnter(primary);
    update();

    const area = SL.areaById(ctx.level.area);
    const where = [area ? area.title : '', 'Level ' + ctx.level.n + ' · ' + ctx.level.title, lesson.title].map(SL.tutor.plain).join(' › ') +
      (ctx.review ? ' › review' : ' › card ' + (i + 1) + ' of ' + lesson.cards.length);
    SL.tutor.setFocus({
      id: 'card:' + lesson.id + ':' + i + ':' + (tutorSeq += 1),
      label: (ctx.review ? L('Wiederholung', 'Review') : L('Karte ', 'Card ') + (i + 1) + '/' + lesson.cards.length) + ' · ' + SL.tutor.plain(lesson.title),
      alive: () => article.isConnected,
      onHelp: noteHelp,
      snapshot: () => SL.tutor.cardContext(card, Object.assign({}, tutorLog, {
        solved: phase === 'done' && !tutorLog.revealed,
        committed: phase === 'done',
        wasDone,
        simDone,
        draft: answered && phase === 'answer' && ctl.canCheck() ? ctl.describe() : ''
      }), { mode: ctx.review ? 'review' : 'lesson', where })
    });
  }

  function detachKeys() {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }

  // Enter outside a field presses the page's main button: on a card, and in level practice and test.
  function bindEnter(button) {
    detachKeys();
    keyHandler = (e) => {
      if (e.key !== 'Enter' || e.defaultPrevented) return;
      const tag = (e.target && e.target.tagName) || '';
      if (['INPUT', 'TEXTAREA', 'BUTTON', 'A', 'SELECT', 'SUMMARY'].includes(tag)) return;
      if (e.target && e.target.closest && e.target.closest('.tutor-panel')) return;
      // The full-screen tutor panel on a phone hides the card; Enter must not answer it unseen.
      if (SL.tutorPanel && SL.tutorPanel.isModal()) return;
      if (!button.isConnected || button.closest('[hidden]')) return;
      button.click();
    };
    document.addEventListener('keydown', keyHandler);
  }

  // The fixed bar at the bottom of the player: the way back on the left, the tutor's button (tutor-panel.js
  // moves it into .tutor-dock, so it never covers the card) and the main button.
  function bottomBar(back, primary) {
    return h('div', { class: 'player-bottom' },
      h('div', { class: 'player-bottom-inner' },
        h('span', { class: 'player-back' }, back),
        h('span', { class: 'tutor-dock' }),
        primary));
  }

  function progressTop(closeHref, total, current, doneAt) {
    return h('div', { class: 'player-top' },
      h('a', { class: 'player-close', href: closeHref, 'aria-label': L('Verlassen', 'Leave'), title: L('Zum Level-Pfad', 'To the level path') }, '✕'),
      h('div', { class: 'player-progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(current + 1) },
        Array.from({ length: total }, (_, j) => h('span', { class: 'seg' + (doneAt(j) ? ' is-done' : '') + (j === current ? ' is-current' : '') }))),
      h('span', { class: 'player-count' }, current >= 0 ? (current + 1) + '/' + total : ''));
  }

  // ---------- Lessons ----------

  function renderCardLesson(el, lessonId, cardParam) {
    const loc = SL.locateCardLesson(lessonId);
    const lesson = loc.lesson;
    const st = SL.store.cardLesson(lessonId);
    SL.store.state.last = { kind: 'cards', id: lessonId };
    SL.store.save();
    detachKeys();

    const n = lesson.cards.length;
    if (cardParam === 'fertig') return renderEnd(el, loc);
    let i = parseInt(cardParam, 10) - 1;
    if (!Number.isFinite(i) || i < 0) {
      if (st.completed) return renderEnd(el, loc);
      i = lesson.cards.findIndex((_, j) => !st.done[j]);
      if (i < 0) i = 0;
    }
    if (i >= n) return renderEnd(el, loc);
    const touched = st.started || Object.keys(st.done).length > 0;
    if (!SL.itemUnlocked(loc.level, loc.index) && !touched) return renderLocked(el, loc);

    renderCard(el, {
      lesson,
      level: loc.level,
      i,
      top: progressTop(levelHref(loc.level), n, i, (j) => st.done[j]),
      backHref: i > 0 ? cardHref(lessonId, i - 1) : null,
      eyebrow: 'Level ' + loc.level.n + ' · ' + lesson.title,
      isLast: i === n - 1,
      onAdvance() {
        if (i + 1 < n) {
          location.hash = cardHref(lessonId, i + 1);
          return;
        }
        // Only a lesson whose cards are all done counts as complete; otherwise go to the first gap.
        const open = lesson.cards.findIndex((_, j) => !st.done[j]);
        if (open >= 0) {
          location.hash = cardHref(lessonId, open);
          return;
        }
        st.completed = true;
        SL.store.save();
        location.hash = '#/l/' + lessonId + '/fertig';
      }
    });
  }

  function renderLocked(el, loc) {
    const items = SL.levelItems(loc.level);
    const prev = loc.index > 0 ? items[loc.index - 1] : null;
    const levelOpen = SL.levelUnlocked(loc.level);
    const st = SL.store.cardLesson(loc.lesson.id);
    el.appendChild(h('div', { class: 'player' },
      progressTop(levelHref(loc.level), loc.lesson.cards.length, -1, () => false),
      h('article', { class: 'card card-info' },
        h('p', { class: 'eyebrow' }, 'Level ' + loc.level.n + ' · ' + loc.lesson.title),
        h('h1', { class: 'card-title' }, L('Diese Lektion ist noch gesperrt', 'This lesson is still locked')),
        h('div', { class: 'prose' }, h('p', null, levelOpen && prev
          ? L('Sie baut auf „' + prev.title + '“ auf. Am meisten lernst du, wenn du die Lektionen der Reihe nach machst.', 'It builds on “' + prev.title + '”. You learn most by doing the lessons in order.')
          : L('Level ' + loc.level.n + ' baut auf dem vorherigen Level auf. Wenn du den Stoff schon kannst, schalte es mit dem Einstufungstest frei.', 'Level ' + loc.level.n + ' builds on the previous level. If you already know the material, unlock it with the placement test.'))),
        h('div', { class: 'actions' },
          levelOpen && prev
            ? h('a', { class: 'btn btn-primary', href: prev.href }, L('Zu „' + prev.title + '“', 'To “' + prev.title + '”'))
            : h('a', { class: 'btn btn-primary', href: '#/test/' + loc.level.id }, L('Einstufungstest', 'Placement test')),
          SL.ui.button(L('Trotzdem starten', 'Start anyway'), () => {
            st.started = true;
            SL.store.save();
            SL.app.route();
          }, 'btn-ghost')))));
  }

  // Independent = right at the first attempt without hint, scaffold or solution.
  function lessonStats(lesson) {
    const st = SL.store.cardLesson(lesson.id);
    const graded = lesson.cards.map((c, j) => j).filter((j) => GRADED.includes(lesson.cards[j].type));
    const independent = graded.filter((j) => st.first[j] === true && !st.help[j]).length;
    return { graded: graded.length, independent, withHelp: graded.filter((j) => st.done[j]).length - independent };
  }

  function renderEnd(el, loc) {
    const lesson = loc.lesson;
    const st = SL.store.cardLesson(lesson.id);
    if (!st.completed && lesson.cards.every((_, j) => st.done[j])) {
      st.completed = true;
      SL.store.save();
    }
    const stats = lessonStats(lesson);
    const items = SL.levelItems(loc.level);
    const nextItem = items.slice(loc.index + 1).find((it) => !it.optional);
    const streak = SL.store.streak();
    // After the level's last lesson, the market-making link comes first; the next lesson of the course
    // stays one click away beside it, and practice and test are offered as optional.
    const bridge = !nextItem && loc.level.bridge;

    let primary;
    if (nextItem) primary = h('a', { class: 'btn btn-primary btn-large', href: nextItem.href }, L('Weiter: ', 'Continue: ') + nextItem.title);
    else if (bridge) primary = h('a', { class: 'btn btn-primary btn-large', href: '#/wozu/' + loc.level.id }, L('Wozu? Der Bezug zum Market Making', 'What for? The link to market making'));
    else primary = SL.levels.onwardButton(loc.level, 'btn-primary btn-large');
    const teaser = bridge ? h('div', { class: 'bridge-teaser' },
      h('p', { class: 'eyebrow' }, L('Level ' + loc.level.n + ' geschafft – und wozu?', 'Level ' + loc.level.n + ' done – and what for?')),
      h('p', { class: 'bridge-title' }, bridge.title),
      h('p', { html: bridge.summary })) : null;
    if (teaser) typeset(teaser);

    el.appendChild(h('div', { class: 'player player-end' },
      h('div', { class: 'end-badge', 'aria-hidden': 'true' }, '✓'),
      h('p', { class: 'eyebrow' }, 'Level ' + loc.level.n + L(' · Lektion ', ' · Lesson ') + (loc.index + 1)),
      h('h1', null, st.completed ? L('Lektion geschafft!', 'Lesson complete!') : lesson.title),
      h('p', { class: 'lead' }, lesson.title),
      h('div', { class: 'end-stats' },
        h('div', { class: 'end-stat' }, h('strong', null, stats.independent + '/' + stats.graded), h('span', null, L('selbstständig beim ersten Versuch', 'on your own at the first attempt'))),
        h('div', { class: 'end-stat' }, h('strong', null, String(stats.withHelp)), h('span', null, L('mit Hilfe oder im zweiten Anlauf', 'with help or at a later attempt'))),
        h('div', { class: 'end-stat' }, h('strong', null, String(streak)), h('span', null, streak === 1 ? L('Tag in Folge', 'day in a row') : L('Tage in Folge', 'days in a row')))),
      stats.withHelp ? h('p', { class: 'muted small' }, L('Karten mit Hilfe landen in „Fehler wiederholen“ auf dem Level-Pfad – am besten morgen noch einmal ansehen.', 'Cards that needed help go to “Review mistakes” on the level path – best look at them again tomorrow.')) : null,
      teaser,
      h('div', { class: 'actions end-actions' },
        primary,
        bridge ? SL.levels.onwardButton(loc.level, 'btn-large') : null),
      nextItem ? null : SL.levels.optionalExtras(loc.level),
      h('div', { class: 'actions end-actions' },
        h('a', { class: 'btn btn-ghost', href: levelHref(loc.level) }, L('Zum Level-Pfad', 'To the level path')),
        h('a', { class: 'btn btn-ghost', href: cardHref(lesson.id, 0) }, L('Lektion wiederholen', 'Repeat lesson')))));
  }

  // ---------- Review of missed cards ----------

  // Graded cards of a level answered wrongly at first or only with help, not yet reviewed cleanly.
  function reviewQueue(level) {
    const out = [];
    level.lessons.forEach((id) => {
      const lesson = SL.cardLessons[id];
      const st = SL.store.cardLesson(id);
      lesson.cards.forEach((card, i) => {
        if (!GRADED.includes(card.type) || !st.done[i] || st.reviewed[i]) return;
        if (st.first[i] === false || st.help[i]) out.push({ lessonId: id, i });
      });
    });
    return out;
  }

  function renderReviewEnd(el, level, hadItems) {
    const left = reviewQueue(level).length;
    delete reviewSessions[level.id];
    el.appendChild(h('div', { class: 'player player-end' },
      h('div', { class: 'end-badge', 'aria-hidden': 'true' }, left ? '↻' : '✓'),
      h('p', { class: 'eyebrow' }, 'Level ' + level.n + L(' · Fehler wiederholen', ' · Review mistakes')),
      h('h1', null, hadItems ? L('Wiederholung beendet', 'Review finished') : L('Nichts zu wiederholen', 'Nothing to review')),
      h('p', { class: 'lead' }, left
        ? L('Noch ' + left + (left === 1 ? ' Karte wartet' : ' Karten warten') + ' auf eine saubere Lösung ohne Hilfe. Am besten mit etwas Abstand wiederholen – das hilft beim Behalten.',
          left + (left === 1 ? ' card is' : ' cards are') + ' still waiting for a clean solution without help. Review them again after a break – spacing helps you remember.')
        : L('Alle Karten dieses Levels sind sauber gelöst.', 'All cards of this level are solved cleanly.')),
      h('div', { class: 'actions end-actions' },
        h('a', { class: 'btn btn-primary', href: levelHref(level) }, L('Zum Level-Pfad', 'To the level path')),
        left && hadItems ? h('a', { class: 'btn btn-ghost', href: '#/wiederholen/' + level.id + '/1' }, L('Noch eine Runde', 'One more round')) : null)));
  }

  function renderReview(el, level, param) {
    detachKeys();
    if (param === 'fertig') return renderReviewEnd(el, level, true);
    let k = parseInt(param, 10) - 1;
    if (!Number.isFinite(k) || k < 0) k = 0;
    let session = reviewSessions[level.id];
    if (!session && k > 0) {
      // After a reload the session list is gone; start over instead of skipping cards.
      location.replace('#/wiederholen/' + level.id + '/1');
      return undefined;
    }
    if (!session || k === 0) {
      session = { items: reviewQueue(level).slice(0, REVIEW_SIZE) };
      reviewSessions[level.id] = session;
    }
    if (!session.items.length) return renderReviewEnd(el, level, false);
    if (k >= session.items.length) return renderReviewEnd(el, level, true);
    const close = levelHref(level);
    const item = session.items[k];
    const lesson = SL.cardLessons[item.lessonId];
    const total = session.items.length;
    renderCard(el, {
      lesson,
      level,
      i: item.i,
      review: true,
      top: progressTop(close, total, k, (j) => j < k),
      backHref: null,
      eyebrow: L('Wiederholung · ', 'Review · ') + lesson.title,
      isLast: k === total - 1,
      onAdvance() {
        location.hash = '#/wiederholen/' + level.id + '/' + (k + 2 <= total ? k + 2 : 'fertig');
      }
    });
  }

  SL.player = { renderCardLesson, renderReview, reviewQueue, lessonStats, detachKeys, bindEnter, bottomBar, progressTop, GRADED };
})(window.SL = window.SL || {});
