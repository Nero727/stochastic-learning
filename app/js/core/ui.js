/* DOM helpers, number formatting, math typesetting and reusable widgets. */
(function (SL) {
  'use strict';

  const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'open', 'selected']);

  function append(parent, children) {
    for (const child of children) {
      if (child === null || child === undefined || child === false) continue;
      if (Array.isArray(child)) append(parent, child);
      else if (child instanceof Node) parent.appendChild(child);
      else parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const key of Object.keys(attrs)) {
        const v = attrs[key];
        if (v === null || v === undefined || v === false) continue;
        if (key === 'class') el.className = v;
        else if (key === 'html') el.innerHTML = v;
        else if (key === 'text') el.textContent = v;
        else if (key.startsWith('on') && typeof v === 'function') el.addEventListener(key.slice(2).toLowerCase(), v);
        else if (PROPS.has(key)) el[key] = v;
        else el.setAttribute(key, v === true ? '' : v);
      }
    }
    append(el, children);
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  // ---------- Number formatting (German or English conventions) ----------

  const locale = () => (SL.lang === 'en' ? 'en-US' : 'de-DE');

  function num(x, digits) {
    if (!Number.isFinite(x)) return '–';
    const d = digits === undefined ? 3 : digits;
    return x.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: 0 });
  }

  function fixed(x, digits) {
    if (!Number.isFinite(x)) return '–';
    return x.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits });
  }

  function pct(x, digits) {
    if (!Number.isFinite(x)) return '–';
    return num(x * 100, digits === undefined ? 1 : digits) + (SL.lang === 'en' ? '%' : ' %');
  }

  // Number for use inside TeX: no thousands separator; a German decimal comma is protected from TeX spacing.
  function tex(x, digits) {
    if (!Number.isFinite(x)) return '\\text{–}';
    const d = digits === undefined ? 4 : digits;
    const s = x.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: 0, useGrouping: false });
    return SL.lang === 'en' ? s : s.replace(',', '{,}');
  }

  SL.fmt = { num, fixed, pct, tex };

  // ---------- Math typesetting (KaTeX, loaded lazily; raw TeX stays readable offline) ----------

  const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/';

  function typeset(el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    window.renderMathInElement(el, {
      delimiters: [
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false
    });
  }

  function loadKatex(onReady) {
    const css = h('link', { rel: 'stylesheet', href: KATEX + 'katex.min.css' });
    document.head.appendChild(css);
    const core = h('script', { src: KATEX + 'katex.min.js' });
    core.onload = function () {
      const auto = h('script', { src: KATEX + 'contrib/auto-render.min.js' });
      auto.onload = onReady;
      document.head.appendChild(auto);
    };
    document.head.appendChild(core);
  }

  // ---------- Controls ----------

  function slider(opts) {
    const format = opts.format || ((v) => num(v, 2));
    const output = h('output', { class: 'control-value' }, format(opts.value));
    const input = h('input', {
      type: 'range',
      min: opts.min,
      max: opts.max,
      step: opts.step,
      value: opts.value,
      'aria-label': opts.label,
      onInput: () => {
        const v = parseFloat(input.value);
        output.textContent = format(v);
        if (opts.onInput) opts.onInput(v);
      },
      onChange: () => {
        if (opts.onChange) opts.onChange(parseFloat(input.value));
      }
    });
    const el = h('label', { class: 'control' },
      h('span', { class: 'control-head' }, h('span', { class: 'control-label', html: opts.label }), output),
      input);
    return {
      el,
      get value() { return parseFloat(input.value); },
      set(v) {
        input.value = v;
        output.textContent = format(parseFloat(input.value));
      }
    };
  }

  function segmented(opts) {
    let current = opts.value;
    const buttons = opts.options.map((o) => h('button', {
      type: 'button',
      class: 'seg-btn' + (o.value === current ? ' is-active' : ''),
      'aria-pressed': String(o.value === current),
      onClick: () => {
        current = o.value;
        buttons.forEach((b, i) => {
          const active = opts.options[i].value === current;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });
        if (opts.onChange) opts.onChange(current);
      }
    }, o.label));
    const el = h('div', { class: 'control' },
      opts.label ? h('span', { class: 'control-head' }, h('span', { class: 'control-label', html: opts.label })) : null,
      h('div', { class: 'segmented', role: 'group' }, buttons));
    return { el, get value() { return current; } };
  }

  function button(label, onClick, cls) {
    return h('button', { type: 'button', class: 'btn ' + (cls || ''), onClick }, label);
  }

  function callout(kind, html) {
    return h('div', { class: 'callout callout-' + kind, html });
  }

  function legend(items) {
    return h('div', { class: 'legend' }, items.map((it) =>
      h('span', { class: 'legend-item' }, h('span', { class: 'swatch ' + it.cls }), it.label)));
  }

  // rows: [label, value, reference?]; values may be strings or nodes.
  function statTable(headers, rows) {
    return h('table', { class: 'stat-table' },
      h('thead', null, h('tr', null, headers.map((t) => h('th', { html: t })))),
      h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) =>
        h(i === 0 ? 'th' : 'td', typeof c === 'string' ? { html: c } : null, typeof c === 'string' ? null : c))))));
  }

  function copyButton(text, label) {
    const btn = h('button', { type: 'button', class: 'btn btn-small btn-ghost' }, label || SL.L('Kopieren', 'Copy'));
    btn.addEventListener('click', () => {
      const done = () => {
        btn.textContent = SL.L('Kopiert ✓', 'Copied ✓');
        setTimeout(() => { btn.textContent = label || SL.L('Kopieren', 'Copy'); }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    });
    return btn;
  }

  function fallbackCopy(text, done) {
    const area = h('textarea', { class: 'visually-hidden' });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* the text stays selectable on the page */ }
    area.remove();
  }

  // ---------- Exercise cards ----------

  // Accepts answers rounded to three significant digits, but not typical slips that land a few percent off.
  const DEFAULT_TOL = { rel: 0.01, abs: 0.0001 };

  function isClose(given, expected, tol) {
    const t = Object.assign({}, DEFAULT_TOL, tol);
    return Math.abs(given - expected) <= Math.max(t.abs, t.rel * Math.abs(expected));
  }

  let taskSeq = 0;

  /*
   * task: { prompt, type: 'number' | 'choice', answer, tol, unit, options, hints, solution,
   *         mistakes: [{ value, message }], percentHint }
   * opts: { onCheck(correct, firstTry), onReveal(), onHelp(), state: { input, solved },
   *         tutor: { label, meta() → { mode, where, scenario, testFinished } } }
   */
  function taskCard(task, opts) {
    const o = opts || {};
    const saved = o.state || {};
    let solved = !!saved.solved;
    let attempts = 0;
    let hintsShown = 0;
    // What the tutor knows about this task (see tutor.js).
    const tutorLog = { attempts: [], hintsShown: 0, revealed: false };

    const feedback = h('div', { class: 'task-feedback', 'aria-live': 'polite' });
    const hintBox = h('div', { class: 'task-hints' });
    const solutionBox = h('div', { class: 'task-solution', hidden: true },
      h('div', { class: 'task-solution-title' }, SL.L('Lösungsweg', 'Worked solution')),
      h('div', { html: task.solution || '' }));

    let readValue;
    let readRaw; // the current input as text, for the tutor
    let inputRow;
    let disableInput;

    if (task.type === 'choice') {
      const name = 'c' + Math.random().toString(36).slice(2);
      const radios = task.options.map((opt) => {
        const radio = h('input', { type: 'radio', name, value: String(opt.value) });
        if (saved.input === String(opt.value)) radio.checked = true;
        return { opt, radio, label: h('label', { class: 'choice' }, radio, h('span', { html: opt.label })) };
      });
      inputRow = h('div', null,
        h('div', { class: 'choice-list' }, radios.map((r) => r.label)),
        h('div', { class: 'answer-row choice-check' }, h('button', { type: 'button', class: 'btn btn-primary', onClick: () => check() }, SL.L('Prüfen', 'Check'))));
      readValue = () => {
        const sel = radios.find((r) => r.radio.checked);
        return sel ? { ok: true, raw: sel.radio.value, value: sel.opt.value } : { ok: false, error: SL.L('Bitte eine Antwort wählen.', 'Please choose an answer.') };
      };
      readRaw = () => {
        const sel = radios.find((r) => r.radio.checked);
        return sel && SL.tutor ? SL.tutor.plain(sel.opt.label) : '';
      };
      disableInput = () => {
        radios.forEach((r) => { r.radio.disabled = true; });
        inputRow.querySelector('.choice-check').hidden = true;
      };
    } else {
      const preview = h('span', { class: 'task-preview' });
      const input = h('input', {
        type: 'text',
        class: 'answer-input',
        inputmode: 'decimal',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: task.placeholder || SL.L('z. B. 0,05 · 5 % · 1-exp(-3)', 'e.g. 0.05 · 5% · 1-exp(-3)'),
        'aria-label': SL.L('Antwort', 'Answer'),
        onInput: () => {
          const r = SL.expr.evaluate(input.value);
          const plain = /^\s*-?[\d.,]+\s*$/.test(input.value);
          preview.textContent = r.ok && !plain ? '= ' + num(r.value, 6) : '';
        },
        onKeydown: (e) => { if (e.key === 'Enter') check(); }
      });
      if (saved.input) input.value = saved.input;
      inputRow = h('div', { class: 'answer-row' }, input,
        task.unit ? h('span', { class: 'answer-unit', html: task.unit }) : null,
        h('button', { type: 'button', class: 'btn btn-primary', onClick: () => check() }, SL.L('Prüfen', 'Check')),
        preview);
      readValue = () => {
        const r = SL.expr.evaluate(input.value);
        return r.ok ? { ok: true, raw: input.value, value: r.value } : r;
      };
      readRaw = () => input.value.trim();
      disableInput = () => { input.disabled = true; };
    }

    const hintBtn = task.hints && task.hints.length
      ? h('button', { type: 'button', class: 'btn btn-small btn-ghost', onClick: showHint }, SL.L('Hinweis', 'Hint'))
      : null;
    const solutionBtn = h('button', {
      type: 'button',
      class: 'btn btn-small btn-ghost',
      onClick: () => {
        const opening = solutionBox.hidden;
        solutionBox.hidden = !opening;
        if (opening) {
          typeset(solutionBox);
          if (!solved) tutorLog.revealed = true;
          if (!solved && o.onReveal) o.onReveal();
          if (SL.tutor) SL.tutor.refresh();
        }
      }
    }, SL.L('Lösung zeigen', 'Show solution'));

    function showHint() {
      if (hintsShown >= task.hints.length) return;
      const hint = h('div', { class: 'hint', html: '<strong>' + SL.L('Hinweis ', 'Hint ') + (hintsShown + 1) + ':</strong> ' + task.hints[hintsShown] });
      hintBox.appendChild(hint);
      typeset(hint);
      hintsShown += 1;
      tutorLog.hintsShown = hintsShown;
      if (hintsShown >= task.hints.length) hintBtn.disabled = true;
      else hintBtn.textContent = SL.L('Weiterer Hinweis', 'Another hint');
      if (SL.tutor) SL.tutor.refresh();
    }

    function setFeedback(kind, html) {
      feedback.className = 'task-feedback is-' + kind;
      feedback.innerHTML = html;
      typeset(feedback);
    }

    function markSolved(message) {
      solved = true;
      card.classList.add('is-solved');
      disableInput();
      setFeedback('ok', message);
      solutionBtn.textContent = SL.L('Lösungsweg ansehen', 'View worked solution');
    }

    function check() {
      if (solved) return;
      const r = readValue();
      if (!r.ok) {
        setFeedback('warn', r.error);
        if (SL.tutor && readRaw()) {
          tutorLog.attempts.push({ answer: readRaw(), result: 'invalid input', feedback: SL.tutor.plain(r.error) });
          SL.tutor.refresh();
        }
        return;
      }
      attempts += 1;
      const correct = task.type === 'choice'
        ? r.value === task.answer
        : isClose(r.value, task.answer, task.tol);
      const message = correct
        ? (attempts === 1 ? SL.L('Richtig – beim ersten Versuch.', 'Correct – at the first attempt.') : SL.L('Richtig.', 'Correct.'))
        : diagnose(r.value);
      if (correct) markSolved(message);
      else setFeedback('bad', message);
      if (SL.tutor) {
        const chosen = task.type === 'choice' ? task.options.find((x) => x.value === r.value) : null;
        tutorLog.attempts.push({ answer: chosen ? SL.tutor.plain(chosen.label) : r.raw, result: correct ? 'correct' : 'wrong', feedback: SL.tutor.plain(message) });
      }
      if (o.onCheck) o.onCheck(correct, attempts === 1, r.raw);
      if (SL.tutor) SL.tutor.refresh();
    }

    function diagnose(value) {
      if (task.type === 'choice') {
        const opt = task.options.find((x) => x.value === value);
        return (opt && opt.why) || SL.L('Noch nicht richtig. Versuche es noch einmal.', 'Not quite. Try again.');
      }
      for (const m of task.mistakes || []) {
        if (isClose(value, m.value, task.tol)) return SL.L('Noch nicht richtig. ', 'Not quite. ') + m.message;
      }
      if (task.percentHint !== false && Math.abs(task.answer) <= 1 && isClose(value / 100, task.answer, task.tol)) {
        return SL.L('Fast: Gib Wahrscheinlichkeiten als Dezimalzahl (z. B. 0,43) oder mit Prozentzeichen (43 %) ein.', 'Almost: enter probabilities as a decimal (e.g. 0.43) or with a percent sign (43%).');
      }
      const more = attempts >= 2 && hintBtn && hintsShown < task.hints.length ? SL.L(' Ein Hinweis könnte helfen.', ' A hint might help.') : '';
      return SL.L('Noch nicht richtig (Versuch ', 'Not quite (attempt ') + attempts + ').' + more;
    }

    // The tutor follows the task the learner works on; a new task takes over once the previous one is gone.
    const tutorTarget = SL.tutor ? {
      id: 'task:' + (taskSeq += 1),
      label: (o.tutor && o.tutor.label) || SL.L('Aufgabe', 'Task'),
      alive: () => card.isConnected,
      onHelp: o.onHelp,
      snapshot: () => SL.tutor.taskContext(task, Object.assign({ solved, draft: solved ? '' : readRaw() }, tutorLog), o.tutor && o.tutor.meta ? o.tutor.meta() : {})
    } : null;
    const askBtn = tutorTarget ? h('button', {
      type: 'button',
      class: 'btn btn-small btn-ghost task-ask',
      onClick: () => {
        SL.tutor.setFocus(tutorTarget);
        if (SL.tutorPanel) SL.tutorPanel.open();
      }
    }, SL.L('Tutor fragen', 'Ask the tutor')) : null;

    const card = h('div', { class: 'task' },
      h('div', { class: 'task-prompt', html: task.prompt }),
      inputRow,
      feedback,
      h('div', { class: 'task-actions' }, hintBtn, solutionBtn, askBtn),
      hintBox,
      solutionBox);

    if (solved) markSolved(SL.L('Bereits gelöst.', 'Already solved.'));
    if (tutorTarget) {
      const follow = () => { if (SL.tutor.getFocus() !== tutorTarget) SL.tutor.setFocus(tutorTarget); };
      card.addEventListener('focusin', follow);
      card.addEventListener('pointerdown', follow);
      // Offered once the page is built, so on a page with several tasks the first one keeps the focus.
      setTimeout(() => { if (card.isConnected) SL.tutor.offerFocus(tutorTarget); }, 0);
    }
    return card;
  }

  SL.ui = {
    h,
    clear,
    typeset,
    loadKatex,
    slider,
    segmented,
    button,
    callout,
    legend,
    statTable,
    copyButton,
    isClose,
    taskCard
  };
})(window.SL = window.SL || {});
