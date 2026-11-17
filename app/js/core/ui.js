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

  // Negative numbers get a typographic minus sign (−0,39 rather than -0,39).
  const minus = (s) => s.replace(/^-/, '−');

  function num(x, digits) {
    if (!Number.isFinite(x)) return '–';
    const d = digits === undefined ? 3 : digits;
    return minus(x.toLocaleString(locale(), { maximumFractionDigits: d, minimumFractionDigits: 0 }));
  }

  function fixed(x, digits) {
    if (!Number.isFinite(x)) return '–';
    return minus(x.toLocaleString(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }));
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

  // items: [{ label, href? }, …]; the last one is the current page and gets no link.
  function breadcrumb(items) {
    return h('nav', { class: 'breadcrumb', 'aria-label': SL.L('Brotkrumen', 'Breadcrumb') },
      items.map((it, i) => [
        i ? h('span', { class: 'crumb-sep', 'aria-hidden': 'true' }, '›') : null,
        it.href ? h('a', { href: it.href }, it.label) : h('span', { 'aria-current': 'page' }, it.label)
      ]));
  }

  function progressBar(done, total) {
    return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done) },
      h('div', { class: 'progress-fill', style: 'width:' + (total ? 100 * done / total : 0) + '%' }));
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

  // Unless the task sets its own relative tolerance, a whole-number answer never accepts a
  // neighbouring whole number (119 for 5! = 120), and an answer strictly between 0 and 1
  // never accepts 0 or 1 (0,997 is "almost all", not "all").
  function isClose(given, expected, tol) {
    const t = Object.assign({}, DEFAULT_TOL, tol);
    let margin = Math.max(t.abs, t.rel * Math.abs(expected));
    if (!(tol && tol.rel !== undefined)) {
      if (Number.isInteger(expected)) margin = Math.min(margin, 0.5);
      else if (expected > 0 && expected < 1) margin = Math.min(margin, expected / 2, (1 - expected) / 2);
    }
    return Math.abs(given - expected) <= margin;
  }

  // Correct means close to the answer and not closer to a diagnosed wrong result:
  // a wrong method can land within rounding distance of the answer (0,81 for 0,815).
  // A mistake that agrees with the answer to three significant digits cannot be told apart and is ignored.
  const sameRounded = (a, b) => Number(a.toPrecision(3)) === Number(b.toPrecision(3));
  function isCorrect(given, item) {
    if (!isClose(given, item.answer, item.tol)) return false;
    const gap = Math.abs(given - item.answer);
    return !(item.mistakes || []).some((m) => !sameRounded(m.value, item.answer) && Math.abs(given - m.value) < gap);
  }

  // ---------- Answer box helpers: maths keys and the formula preview ----------

  // [label, inserted before the caret, inserted after it, German name, English name]
  const MATH_KEYS = {
    pow: ['xʸ', '^', '', 'hoch', 'to the power of'],
    square: ['x²', '^2', '', 'zum Quadrat', 'squared'],
    frac: ['a/b', '/', '', 'Bruchstrich', 'fraction bar'],
    sqrt: ['√', '√(', ')', 'Wurzel', 'square root'],
    exp: ['eˣ', 'e^(', ')', 'e hoch', 'e to the power of'],
    ln: ['ln', 'ln(', ')', 'natürlicher Logarithmus', 'natural logarithm'],
    pi: ['π', 'π', '', 'Pi', 'pi'],
    times: ['·', '·', '', 'mal', 'times'],
    open: ['(', '(', '', 'Klammer auf', 'opening bracket'],
    close: [')', ')', '', 'Klammer zu', 'closing bracket'],
    minus: ['−', '−', '', 'minus', 'minus']
  };

  // The keys a task needs, read off its texts (worked solution, hints, explanation); `keys` on the task overrides.
  function keysFor(item, texts) {
    if (Array.isArray(item.keys)) return item.keys;
    if (item.keys === false) return [];
    const t = texts.filter(Boolean).join(' ');
    const keys = [];
    if (/(^|[^e])\^|[²³]/.test(t)) keys.push('pow', 'square');
    if (/\\[dt]?frac\b|\d\s*\/\s*\d/.test(t)) keys.push('frac');
    if (/\\sqrt|√/.test(t)) keys.push('sqrt');
    if (/e\^|\\exp\b|\bexp\s*\(/.test(t)) keys.push('exp');
    if (/\\ln\b|\\log\b|\bln\s*\(/.test(t)) keys.push('ln');
    if (/\\pi\b|π/.test(t)) keys.push('pi');
    if (keys.length) keys.push('times', 'open', 'close');
    if (keys.length || item.answer < 0) keys.push('minus');
    return keys;
  }

  function insertInto(input, before, after) {
    if (input.disabled) return;
    const start = input.selectionStart == null ? input.value.length : input.selectionStart;
    const end = input.selectionEnd == null ? start : input.selectionEnd;
    const selected = input.value.slice(start, end);
    input.value = input.value.slice(0, start) + before + selected + after + input.value.slice(end);
    const caret = start + before.length + selected.length;
    input.focus();
    input.setSelectionRange(caret, caret);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // A row of buttons under an answer box; phones' number pads have no ^, brackets or minus.
  function mathKeys(input, keys) {
    if (!keys.length) return null;
    return h('div', { class: 'math-keys', role: 'group', 'aria-label': SL.L('Rechenzeichen einfügen', 'Insert maths symbols') },
      keys.map((k) => {
        const [label, before, after, de, en] = MATH_KEYS[k];
        return h('button', {
          type: 'button',
          class: 'math-key',
          title: SL.L(de, en),
          'aria-label': SL.L(de, en),
          onMousedown: (e) => e.preventDefault(),
          onClick: () => insertInto(input, before, after)
        }, label);
      }));
  }

  // The typed answer as a formula with its value ("5*3^5" → 5 · 3⁵ = 1215); nothing for a plain number.
  function answerPreview(preview, source) {
    const r = SL.expr.evaluate(source);
    if (!r.ok || /^\s*-?[\d.,\s]+%?\s*$/.test(source)) {
      preview.textContent = '';
      return;
    }
    const formula = SL.expr.toTex(source);
    if (formula) {
      preview.innerHTML = '\\(' + formula + ' = ' + tex(r.value, 6) + '\\)';
      typeset(preview);
    } else {
      preview.textContent = '= ' + num(r.value, 6);
    }
  }

  // The diagnosed mistake an input matches, the nearest one if several do.
  function closestMistake(given, item) {
    let best = null;
    for (const m of item.mistakes || []) {
      if (Math.abs(m.value - item.answer) <= 1e-9 || !isClose(given, m.value, item.tol)) continue;
      if (!best || Math.abs(given - m.value) < Math.abs(given - best.value)) best = m;
    }
    return best;
  }

  let taskSeq = 0;

  /*
   * task: { prompt, type: 'number' | 'choice', answer, tol, unit, options, hints, solution,
   *         mistakes: [{ value, message }], percentHint }
   * opts: { onCheck(correct, firstTry), onReveal(), onHelp(), state: { input, solved },
   *         tutor: { label, meta() → { mode, where, scenario, testFinished, assessment, assessed } } }
   * The returned element carries its tutor target as `tutorTarget`.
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
        placeholder: task.placeholder || SL.L('z. B. 0,05; 5 %; 1-exp(-3)', 'e.g. 0.05; 5%; 1-exp(-3)'),
        'aria-label': SL.L('Antwort', 'Answer'),
        onInput: () => answerPreview(preview, input.value),
        onKeydown: (e) => { if (e.key === 'Enter') check(); }
      });
      if (saved.input) input.value = saved.input;
      inputRow = h('div', null,
        h('div', { class: 'answer-row' }, input,
          task.unit ? h('span', { class: 'answer-unit', html: task.unit }) : null,
          h('button', { type: 'button', class: 'btn btn-primary', onClick: () => check() }, SL.L('Prüfen', 'Check')),
          preview),
        mathKeys(input, keysFor(task, [task.prompt, task.solution].concat(task.hints || []))));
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
        : isCorrect(r.value, task);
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
      const mistake = closestMistake(value, task);
      if (mistake) return SL.L('Noch nicht richtig. ', 'Not quite. ') + mistake.message;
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
    // The task brings its own way to the tutor, so the panel needs no floating button for it (see tutor-panel.js).
    if (tutorTarget) tutorTarget.entry = askBtn;

    const card = h('div', { class: 'task' },
      h('div', { class: 'task-prompt', html: task.prompt }),
      inputRow,
      feedback,
      h('div', { class: 'task-actions' }, hintBtn, solutionBtn, askBtn),
      hintBox,
      solutionBox);

    if (solved) markSolved(SL.L('Bereits gelöst.', 'Already solved.'));
    if (tutorTarget) {
      // A page that shows its tasks one at a time hands the focus back to a task it shows again.
      card.tutorTarget = tutorTarget;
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
    breadcrumb,
    progressBar,
    legend,
    statTable,
    copyButton,
    isClose,
    isCorrect,
    closestMistake,
    keysFor,
    mathKeys,
    answerPreview,
    taskCard
  };
})(window.SL = window.SL || {});
