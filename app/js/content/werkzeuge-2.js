/* Werkzeuge, Level 2: Logarithmen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'werkzeuge';

  const LN2 = Math.LN2;
  const ln = Math.log;
  const lg = Math.log10;

  // Rounded logarithms that the cards hand to the learner.
  const LG2 = 0.301;
  const LG3 = 0.477;
  const LN2R = 0.693;
  const LN3R = 1.099;

  // Integers in TeX get thin spaces as thousands separators (the same in both languages).
  const texInt = (n) => (n >= 10000 ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,') : String(n));

  // Keeps only diagnosed mistakes that clearly differ from the answer (for generated tasks).
  const keep = (mistakes, answer) => mistakes.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.03 * Math.abs(answer) + 1e-9);

  // ---------- Widgets ----------

  const FOLD_MARKS = [
    { mm: 30, label: L('ein dickes Buch (3 cm)', 'a thick book (3 cm)') },
    { mm: 750, label: L('ein Tisch (75 cm)', 'a table (75 cm)') },
    { mm: 1800, label: L('ein Mensch (1,8 m)', 'a person (1.8 m)') },
    { mm: 30000, label: L('ein Haus mit zehn Stockwerken (30 m)', 'a ten-storey building (30 m)') },
    { mm: 330000, label: L('der Eiffelturm (330 m)', 'the Eiffel Tower (330 m)') },
    { mm: 8849000, label: L('der Mount Everest (8849 m)', 'Mount Everest (8,849 m)') },
    { mm: 1e8, label: L('die Grenze zum Weltraum (100 km)', 'the edge of space (100 km)') },
    { mm: 3.844e11, label: L('der Mond (384 400 km)', 'the Moon (384,400 km)') }
  ];

  function lengthText(mm) {
    if (mm < 10) return num(mm, 1) + ' mm';
    if (mm < 1000) return num(mm / 10, 1) + ' cm';
    if (mm < 1e6) return num(mm / 1000, 1) + ' m';
    const km = mm / 1e6;
    return num(km, km < 100 ? 1 : 0) + ' km';
  }

  // Folding a 0.1 mm sheet: every fold doubles the thickness. Calls api.done() after `target` folds.
  function foldWidget(el, api, target) {
    let n = 0;
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const tableBox = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });

    function fold(k) {
      n = Math.max(0, Math.min(45, n + k));
      draw();
      if (target && n >= target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('Falten', 'Fold'), () => fold(1), 'btn-primary'),
      SL.ui.button(L('5× falten', 'Fold 5×'), () => fold(5)),
      SL.ui.button(L('Auffalten', 'Unfold'), () => fold(-1))), readout, tableBox, goal);

    function draw() {
      const mm = 0.1 * Math.pow(2, n);
      readout.innerHTML = L('Faltungen: ', 'Folds: ') + '<strong>' + n + '</strong>; ' + L('Dicke: ', 'Thickness: ') + '<strong>' + lengthText(mm) + '</strong>';
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable([L('Höher als …', 'Taller than …'), ''],
        FOLD_MARKS.map((m) => [m.label, mm > m.mm ? '✓' : '–'])));
      if (target) {
        const left = target - n;
        goal.textContent = left > 0
          ? L('Noch ' + left + (left === 1 ? ' Faltung' : ' Faltungen') + ' bis zum Ziel von ' + target + '.',
            left + (left === 1 ? ' more fold' : ' more folds') + ' to reach the goal of ' + target + '.')
          : L('Ziel erreicht – du darfst gern weiterfalten.', 'Goal reached – feel free to keep folding.');
      }
    }
    draw();
  }

  // The curve log2 x with the powers of 2; a slider shows between which powers a number lies.
  function log2Ladder(el) {
    let x = 20;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s = SL.ui.slider({ label: L('Zahl x', 'Number x'), min: 1, max: 1024, step: 1, value: x, format: (v) => String(v), onInput: (v) => { x = v; draw(); } });
    el.append(s.el, box, SL.ui.legend([
      { cls: 'c-theory', label: 'log₂ x' },
      { cls: 'c-emp', label: L('Zweierpotenzen', 'powers of 2') },
      { cls: 'c-alt', label: L('dein x', 'your x') }
    ]), readout);

    function draw() {
      clear(box);
      const curve = [];
      for (let i = 0; i <= 200; i += 1) curve.push([Math.pow(2, i / 20), i / 20]);
      const powers = [];
      for (let k = 0; k <= 10; k += 1) powers.push([Math.pow(2, k), k]);
      const y = Math.log2(x);
      SL.Chart(box, {
        x: [0, 1080], y: [0, 10.8], height: 200, xLabel: 'x', yLabel: 'log₂ x',
        xTicks: [0, 256, 512, 768, 1024], yTicks: [0, 2, 4, 6, 8, 10], xFormat: (v) => String(v), yFormat: (v) => String(v)
      })
        .line(curve, { cls: 'c-theory' })
        .dots(powers, { cls: 'c-emp', r: 3 })
        .vline(x, { cls: 'c-alt' })
        .dots([[x, y]], { cls: 'c-alt', r: 5 });
      const k = Math.floor(y + 1e-9);
      const lo = Math.pow(2, k);
      readout.innerHTML = lo === x
        ? L(x + ' = 2<sup>' + k + '</sup> ist eine Zweierpotenz: genau ' + k + ' Verdopplungen.', x + ' = 2<sup>' + k + '</sup> is a power of 2: exactly ' + k + ' doublings.')
        : '2<sup>' + k + '</sup> = ' + lo + ' &lt; ' + x + ' &lt; ' + (2 * lo) + ' = 2<sup>' + (k + 1) + '</sup>';
    }
    draw();
  }

  // A slide rule: a fixed log scale (1 … 100) and a sliding one (1 … 10) shifted by log10 a.
  function slideRule(el) {
    let a = 2;
    let b = 3;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const fmt = (v) => num(v, 1);
    const sa = SL.ui.slider({ label: 'a', min: 1, max: 10, step: 0.1, value: a, format: fmt, onInput: (v) => { a = v; draw(); } });
    const sb = SL.ui.slider({ label: 'b', min: 1, max: 10, step: 0.1, value: b, format: fmt, onInput: (v) => { b = v; draw(); } });
    el.append(h('div', { class: 'controls' }, sa.el, sb.el), box, SL.ui.legend([
      { cls: 'c-muted', label: L('feste Skala', 'fixed scale') },
      { cls: 'c-emp', label: L('verschiebbare Skala', 'sliding scale') },
      { cls: 'c-theory', label: L('Strecke log₁₀ a', 'length log₁₀ a') },
      { cls: 'c-alt', label: L('Strecke log₁₀ b', 'length log₁₀ b') }
    ]), readout);
    const LOW = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    const UP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

    function draw() {
      clear(box);
      const la = lg(a);
      const lb = lg(b);
      const c = SL.Chart(box, { x: [-0.05, 2.05], y: [0, 3.2], height: 160, axes: false, margin: { top: 6, right: 12, bottom: 6, left: 12 } });
      c.segments([{ x1: 0, x2: 2, y: 1, cls: 'c-muted' }, { x1: la, x2: la + 1, y: 1.7, cls: 'c-emp' }]);
      c.marks(LOW.map(lg), { cls: 'c-muted', lo: 0.7, hi: 1 });
      c.marks(UP.map((k) => la + lg(k)), { cls: 'c-emp', lo: 1.7, hi: 2 });
      [1, 2, 3, 5, 10, 20, 50, 100].forEach((k) => c.text(lg(k), 0.35, String(k), { anchor: 'middle' }));
      [1, 2, 3, 5, 10].forEach((k) => c.text(la + lg(k), 2.35, String(k), { anchor: 'middle' }));
      c.segments([{ x1: 0, x2: la, y: 2.9, cls: 'c-theory' }, { x1: la, x2: la + lb, y: 2.9, cls: 'c-alt' }]);
      c.vline(la + lb, { cls: 'c-alt' });
      // The product, written next to the line between the two scales.
      const right = la + lb < 1.3;
      c.text(la + lb + (right ? 0.04 : -0.04), 1.35, 'a · b = ' + num(a * b, 2), { anchor: right ? 'start' : 'end' });
      readout.innerHTML = 'log₁₀ ' + fmt(a) + ' + log₁₀ ' + fmt(b) + ' ≈ ' + num(la, 3) + ' + ' + num(lb, 3) + ' = ' + num(la + lb, 3) +
        ' = log₁₀ ' + num(a * b, 2) + L(' &nbsp;→&nbsp; also ', ' &nbsp;→&nbsp; so ') + '<strong>a · b = ' + num(a * b, 2) + '</strong>';
    }
    draw();
  }

  // ln x and e^x as mirror images in the diagonal, drawn with equal units on both axes.
  function lnMirror(el) {
    let x = 2;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s = SL.ui.slider({ label: 'x', min: 0.1, max: 5, step: 0.05, value: x, format: (v) => num(v, 2), onInput: (v) => { x = v; draw(); } });
    el.append(s.el, box, SL.ui.legend([
      { cls: 'c-theory', label: 'ln x' },
      { cls: 'c-emp', label: 'eˣ' },
      { cls: 'c-muted', label: L('Spiegelachse y = x', 'mirror line y = x') }
    ]), readout);

    function draw() {
      clear(box);
      const margin = { top: 12, right: 14, bottom: 26, left: 36 };
      const width = box.clientWidth > 0 ? box.clientWidth : 640;
      const plotW = width - margin.left - margin.right;
      const y0 = -3;
      const y1 = 5;
      const unit = Math.min(plotW / 8.5, 34);
      const x0 = -3;
      const x1 = x0 + plotW / unit;
      const height = Math.round((y1 - y0) * unit + margin.top + margin.bottom);
      const expPts = [];
      const tMax = ln(y1 + 0.5);
      for (let i = 0; i <= 120; i += 1) {
        const t = x0 + ((tMax - x0) * i) / 120;
        expPts.push([t, Math.exp(t)]);
      }
      const lnPts = [];
      const uMin = y0 - 0.5;
      const uMax = ln(x1);
      for (let i = 0; i <= 160; i += 1) {
        const u = uMin + ((uMax - uMin) * i) / 160;
        lnPts.push([Math.exp(u), u]);
      }
      const lx = ln(x);
      SL.Chart(box, { x: [x0, x1], y: [y0, y1], height, margin, yTicks: [-2, 0, 2, 4], xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0) })
        .line([[x0, x0], [x1, x1]], { cls: 'c-muted' })
        .hline(0, { cls: 'c-muted' })
        .vline(0, { cls: 'c-muted' })
        .line(expPts, { cls: 'c-emp' })
        .line(lnPts, { cls: 'c-theory' })
        .line([[x, lx], [lx, x]], { cls: 'c-alt2' })
        .dots([[x, lx]], { cls: 'c-theory', r: 5 })
        .dots([[lx, x]], { cls: 'c-emp', r: 5 });
      const sign = Math.abs(x - 1) < 1e-9 ? L('null', 'zero') : x < 1 ? L('negativ', 'negative') : L('positiv', 'positive');
      readout.innerHTML = 'ln ' + num(x, 2) + ' ≈ <strong>' + num(lx, 2) + '</strong> (' + sign + ')' + L(', denn ', ', because ') +
        'e<sup>' + num(lx, 2) + '</sup> ≈ ' + num(x, 2) + '.';
    }
    draw();
  }

  // The decay curve e^{-λt}: where does it reach the height p?
  function decayExplorer(el) {
    let lam = 1;
    let p = 0.25;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const sl = SL.ui.slider({ label: L('Rate λ', 'Rate λ'), min: 0.2, max: 3, step: 0.1, value: lam, format: (v) => num(v, 1), onInput: (v) => { lam = v; draw(); } });
    const sp = SL.ui.slider({ label: L('Schwelle p', 'Threshold p'), min: 0.05, max: 0.95, step: 0.05, value: p, format: (v) => num(v, 2), onInput: (v) => { p = v; draw(); } });
    el.append(h('div', { class: 'controls' }, sl.el, sp.el), box, readout);

    function draw() {
      clear(box);
      const H = 6;
      const t = -ln(p) / lam;
      const pts = [];
      for (let i = 0; i <= 150; i += 1) {
        const s = (H * i) / 150;
        pts.push([s, Math.exp(-lam * s)]);
      }
      const c = SL.Chart(box, { x: [0, H], y: [0, 1.05], height: 210, xLabel: L('Zeit t', 'time t'), yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => num(v, 2) })
        .line(pts, { cls: 'c-emp' })
        .hline(p, { cls: 'c-theory', label: 'p' });
      if (t <= H) c.vline(t, { cls: 'c-alt', label: 't' }).dots([[t, p]], { cls: 'c-alt', r: 5 });
      readout.innerHTML = 't = −ln(' + num(p, 2) + ') / ' + num(lam, 1) + ' ≈ <strong>' + num(t, 2) + '</strong>' +
        (t > H ? L(' (außerhalb des Bildes)', ' (off the chart)') : '');
    }
    draw();
  }

  // Decay of a starting amount: the half-life marks stay put when the amount changes.
  function halfLifeExplorer(el) {
    let n0 = 100;
    let lam = 0.2;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const s1 = SL.ui.slider({ label: L('Anfangsmenge', 'Starting amount'), min: 20, max: 100, step: 10, value: n0, format: (v) => num(v, 0) + ' mg', onInput: (v) => { n0 = v; draw(); } });
    const s2 = SL.ui.slider({ label: L('Rate λ (pro Stunde)', 'Rate λ (per hour)'), min: 0.1, max: 1, step: 0.05, value: lam, format: (v) => num(v, 2), onInput: (v) => { lam = v; draw(); } });
    el.append(h('div', { class: 'controls' }, s1.el, s2.el), box, readout);

    function draw() {
      clear(box);
      const H = 24;
      const th = LN2 / lam;
      const pts = [];
      for (let i = 0; i <= 160; i += 1) {
        const t = (H * i) / 160;
        pts.push([t, n0 * Math.exp(-lam * t)]);
      }
      const c = SL.Chart(box, { x: [0, H], y: [0, 105], height: 210, xLabel: L('Zeit in Stunden', 'time in hours'), yLabel: 'mg', yTicks: [0, 25, 50, 75, 100], yFormat: (v) => String(v) })
        .line(pts, { cls: 'c-emp' })
        .hline(n0 / 2, { cls: 'c-theory', label: L('Hälfte', 'half') });
      const hits = [];
      for (let k = 1; k <= 3 && k * th <= H; k += 1) {
        c.vline(k * th, { cls: 'c-alt', label: k === 1 ? 't½' : undefined });
        hits.push([k * th, n0 / Math.pow(2, k)]);
      }
      c.dots(hits, { cls: 'c-alt', r: 4.5 });
      readout.innerHTML = 't<sub>½</sub> = ln 2 / λ ≈ <strong>' + num(th, 2) + L(' Stunden', ' hours') + '</strong>; ' +
        L('danach ', 'then ') + num(n0 / 2, 0) + ' mg, ' + L('nach 2 t<sub>½</sub> ', 'after 2 t<sub>½</sub> ') + num(n0 / 4, 1) + ' mg';
    }
    draw();
  }

  // Exponential waiting times for orders with rate `rate`; bins are aligned so that the first four end at ln 2/rate.
  function waitSim(el, api, opts) {
    const rate = opts.rate;
    const median = LN2 / rate;
    const width = median / 4;
    const bins = 28;
    const waits = [];
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) waits.push(api.rng.exponential(rate));
      draw();
      if (waits.length >= opts.target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('100 Wartezeiten', '100 waiting times'), () => run(100), 'btn-primary'),
      SL.ui.button(L('1 Wartezeit', '1 waiting time'), () => run(1))),
    box,
    SL.ui.legend([{ cls: 'c-alt', label: L('kürzer als ln 2/λ', 'shorter than ln 2/λ') }, { cls: 'c-emp', label: L('länger', 'longer') }]),
    stats, goal);

    function draw() {
      clear(box);
      const n = waits.length;
      const hist = SL.stats.histogram(waits, 0, bins * width, bins);
      const heights = Array.from(hist.counts, (k) => (n ? k / n : 0));
      const yMax = Math.max(0.2, ...heights) * 1.1;
      const c = SL.Chart(box, { x: [0, bins * width], y: [0, yMax], height: 190, xLabel: L('Wartezeit in Minuten', 'waiting time in minutes'), yFormat: (v) => pct(v, 0) });
      c.hist(hist.edges.slice(0, 5), heights.slice(0, 4), { cls: 'c-alt' });
      c.hist(hist.edges.slice(4), heights.slice(4), { cls: 'c-emp' });
      c.vline(median, { cls: 'c-theory', label: 'ln 2/λ' });
      const short = waits.filter((w) => w < median).length;
      stats.textContent = n
        ? L(n + ' Wartezeiten; kürzer als ln 2/λ ≈ ' + num(median, 2) + ' min: ' + pct(short / n, 1),
          n + ' waiting times; shorter than ln 2/λ ≈ ' + num(median, 2) + ' min: ' + pct(short / n, 1))
        : L('Noch keine Wartezeit simuliert.', 'No waiting times simulated yet.');
      goal.textContent = n < opts.target
        ? L('Noch ' + (opts.target - n) + ' bis zum Ziel von ' + opts.target + '.', (opts.target - n) + ' more to reach the goal of ' + opts.target + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // ---------- Lesson 1 ----------

  const FOLD20_M = (0.1 * Math.pow(2, 20)) / 1000;
  const FOLD26_KM = (0.1 * Math.pow(2, 26)) / 1e6;
  const FOLD27_KM = (0.1 * Math.pow(2, 27)) / 1e6;

  SL.registerCardLesson({
    id: 'wz2-umkehrung',
    area: AREA,
    level: 2,
    order: 1,
    title: L('Der Logarithmus als Umkehrung', 'The logarithm as an inverse'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Ein Blatt Papier ist etwa 0,1 mm dick. Jedes Mal, wenn du es faltest, verdoppelt sich die Dicke. Angenommen, du könntest beliebig oft falten: Wie viele Faltungen bräuchtest du, bis der Stapel höher ist als der Mount Everest (8849 m)?</p>',
          '<p>A sheet of paper is about 0.1 mm thick. Each time you fold it, the thickness doubles. Suppose you could fold it as often as you like: how many folds would it take until the stack is taller than Mount Everest (8,849 m)?</p>'),
        slider: { label: L('Deine Schätzung (Faltungen)', 'Your estimate (folds)'), min: 1, max: 1000, step: 1, value: 100, format: (v) => String(v) },
        feedback: (v) => L('Deine Schätzung: <strong>' + v + (v === 1 ? ' Faltung' : ' Faltungen') + '</strong>. Merk sie dir – in ein paar Karten rechnest du nach.',
          'Your estimate: <strong>' + v + (v === 1 ? ' fold' : ' folds') + '</strong>. Remember it – a few cards from now you’ll work it out.')
      },
      {
        type: 'choice',
        body: L('<p>Fangen wir klein an: Du startest bei 1 und verdoppelst immer wieder – 1, 2, 4, 8, … Wie viele Verdopplungen brauchst du, bis du bei 32 ankommst?</p>',
          '<p>Let’s start small: you start at 1 and keep doubling – 1, 2, 4, 8, … How many doublings does it take to reach 32?</p>'),
        options: [
          { value: 5, label: '5' },
          { value: 6, label: '6', why: L('Die Liste 1, 2, 4, 8, 16, 32 hat sechs Einträge, aber dazwischen liegen nur fünf Schritte.', 'The list 1, 2, 4, 8, 16, 32 has six entries, but there are only five steps between them.') },
          { value: 16, label: '16', why: L('16 ist die Zahl vor der 32. Gefragt ist, <em>wie oft</em> du verdoppelt hast.', '16 is the number before 32. The question is <em>how many times</em> you doubled.') }
        ],
        answer: 5,
        layout: 'grid',
        explain: L(T`<p>\(1 \to 2 \to 4 \to 8 \to 16 \to 32\): fünf Verdopplungen. Kurz: \(2^5 = 32\).</p>`,
          T`<p>\(1 \to 2 \to 4 \to 8 \to 16 \to 32\): five doublings. In short: \(2^5 = 32\).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt das Papier: Drücke mindestens zehnmal auf „Falten“ und beobachte, wie dick der Stapel wird.</p>',
          '<p>Now the paper: press “Fold” at least ten times and watch how thick the stack gets.</p>'),
        widget: (el, api) => foldWidget(el, api, 10),
        explain: L(T`<p>Nach 10 Faltungen: \(${tex(0.1)}\text{ mm} \cdot 2^{10} = ${tex(0.1 * 1024)}\text{ mm}\) – gut 10 cm. Noch harmlos.</p>`,
          T`<p>After 10 folds: \(${tex(0.1)}\text{ mm} \cdot 2^{10} = ${tex(0.1 * 1024)}\text{ mm}\) – just over 10 cm. Still harmless.</p>`)
      },
      {
        type: 'choice',
        given: L('Jede Faltung verdoppelt die Dicke des Stapels.', 'Each fold doubles the thickness of the stack.'),
        body: L('<p>Nach 10 Faltungen ist der Stapel gut 10 cm dick. Wie dick ist er nach <strong>20</strong> Faltungen?</p>',
          '<p>After 10 folds the stack is just over 10 cm thick. How thick is it after <strong>20</strong> folds?</p>'),
        options: [
          { value: 'cm', label: L('etwa 20 cm', 'about 20 cm'), why: L('Das hieße: jedes Mal derselbe Zuwachs. Jede Faltung verdoppelt aber – zehn weitere Faltungen <em>multiplizieren</em> die Dicke.', 'That would mean the same increase each time. But every fold doubles – ten more folds <em>multiply</em> the thickness.') },
          { value: 'm', label: L('etwa 1 m', 'about 1 m'), why: L('Zu wenig: Zehn Verdopplungen multiplizieren mit viel mehr als 10.', 'Too little: ten doublings multiply by far more than 10.') },
          { value: 'hundred', label: L('etwa 100 m', 'about 100 m') }
        ],
        answer: 'hundred',
        scaffold: {
          body: L('<p>Mit welchem Faktor multiplizieren zehn weitere Faltungen die Dicke?</p>', '<p>By what factor do ten more folds multiply the thickness?</p>'),
          options: [{ value: 2, label: '2' }, { value: 10, label: '10' }, { value: 1024, label: '1024' }],
          answer: 1024,
          explain: L(T`Zehnmal verdoppeln: \(2^{10} = 1024\).`, T`Doubling ten times: \(2^{10} = 1024\).`)
        },
        explain: L(T`<p>\(2^{20} = 2^{10} \cdot 2^{10}\): Die gut 10 cm werden noch einmal mit 1024 multipliziert – das sind rund ${num(FOLD20_M, 0)} m. Merke: zehn Verdopplungen \(\approx\) Faktor 1000.</p>`,
          T`<p>\(2^{20} = 2^{10} \cdot 2^{10}\): the 10 cm or so are multiplied by 1024 once more – that’s about ${num(FOLD20_M, 0)} m. Remember: ten doublings \(\approx\) a factor of 1000.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Mount Everest ist 8849 m hoch – das sind \(88\,490\,000\) Blattdicken. Du brauchst also \(2^n > 88\,490\,000\). Zur Orientierung: \(2^{26} = 67\,108\,864\) und \(2^{27} = 134\,217\,728\). Wie viele Faltungen sind nötig?</p>`,
          T`<p>Mount Everest is 8,849 m high – that is \(88\,490\,000\) sheet thicknesses. So you need \(2^n > 88\,490\,000\). For orientation: \(2^{26} = 67\,108\,864\) and \(2^{27} = 134\,217\,728\). How many folds are needed?</p>`),
        answer: 27,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: L('Faltungen', 'folds'),
        mistakes: [{ value: 26, message: L(T`Nach 26 Faltungen ist der Stapel erst \(${tex(FOLD26_KM, 1)}\) km hoch: \(2^{26}\) ist noch kleiner als \(88\,490\,000\).`, T`After 26 folds the stack is only \(${tex(FOLD26_KM, 1)}\) km high: \(2^{26}\) is still less than \(88\,490\,000\).`) }],
        explain: L(T`<p>Nur 27 Faltungen: \(${tex(0.1)}\text{ mm} \cdot 2^{27} \approx ${tex(FOLD27_KM, 1)}\text{ km}\). Vergleiche mit deiner Schätzung – die meisten tippen auf Hunderte oder Tausende.</p><p>Die Frage „Wie oft muss ich verdoppeln?“ ist so nützlich, dass sie einen eigenen Namen bekommt.</p>`,
          T`<p>Only 27 folds: \(${tex(0.1)}\text{ mm} \cdot 2^{27} \approx ${tex(FOLD27_KM, 1)}\text{ km}\). Compare with your estimate – most people guess hundreds or thousands.</p><p>The question “how many times must I double?” is so useful that it gets its own name.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Anzahl der Verdopplungen, die von 1 zu einer Zahl \(x\) führen, heißt <strong>Logarithmus zur Basis 2</strong>, kurz \(\log_2 x\). Zum Beispiel ist \(\log_2 32 = 5\), weil \(2^5 = 32\).</p><p>Wie groß ist \(\log_2 64\)?</p>`,
          T`<p>The number of doublings that lead from 1 to a number \(x\) is called the <strong>logarithm to base 2</strong>, written \(\log_2 x\). For example, \(\log_2 32 = 5\), because \(2^5 = 32\).</p><p>What is \(\log_2 64\)?</p>`),
        answer: 6,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 32, message: L('64 : 2 = 32 ist eine Halbierung. Der Logarithmus zählt, wie oft man verdoppelt.', '64 ÷ 2 = 32 is a halving. The logarithm counts how many times you double.') },
          { value: 8, message: L(T`\(8 \cdot 8 = 64\) – das ist die Wurzel. Gefragt ist, wie oft der Faktor 2 vorkommt.`, T`\(8 \cdot 8 = 64\) – that is the square root. The question is how many times the factor 2 appears.`) }
        ],
        scaffold: {
          body: L('<p>Welche Zweierpotenz ist 64?</p>', '<p>Which power of 2 is 64?</p>'),
          options: [{ value: 5, label: T`\(2^5\)` }, { value: 6, label: T`\(2^6\)` }, { value: 8, label: T`\(2^8\)` }],
          answer: 6,
          explain: L(T`\(2^6 = 32 \cdot 2 = 64\).`, T`\(2^6 = 32 \cdot 2 = 64\).`)
        },
        explain: L(T`<p>\(\log_2 64 = 6\), denn \(2^6 = 64\) – eine Verdopplung mehr als bei 32.</p>`,
          T`<p>\(\log_2 64 = 6\), because \(2^6 = 64\) – one doubling more than for 32.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Wie groß ist \(\log_2 1\)? Anders gefragt: Wie viele Verdopplungen führen von 1 nach 1?</p>`,
          T`<p>What is \(\log_2 1\)? Put differently: how many doublings lead from 1 to 1?</p>`),
        options: [
          { value: 0, label: '0' },
          { value: 1, label: '1', why: L('Nach einer Verdopplung bist du schon bei 2.', 'After one doubling you are already at 2.') },
          { value: 2, label: '2', why: L(T`2 ist die Basis – aber \(2^1 = 2\), nicht 1.`, T`2 is the base – but \(2^1 = 2\), not 1.`) }
        ],
        answer: 0,
        layout: 'grid',
        explain: L(T`<p>Keine: \(2^0 = 1\), also \(\log_2 1 = 0\). Das gilt für jede Basis – der Logarithmus von 1 ist immer 0.</p>`,
          T`<p>None: \(2^0 = 1\), so \(\log_2 1 = 0\). This holds for every base – the logarithm of 1 is always 0.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Statt zu verdoppeln, kannst du auch verzehnfachen: \(\log_{10} x\) zählt, wie oft man 1 mit 10 multiplizieren muss, um \(x\) zu erhalten. Wie groß ist \(\log_{10} 1\,000\,000\)?</p>`,
          T`<p>Instead of doubling, you can multiply by ten: \(\log_{10} x\) counts how many times you must multiply 1 by 10 to get \(x\). What is \(\log_{10} 1\,000\,000\)?</p>`),
        answer: 6,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Zähle die Nullen.', 'Count the zeros.'),
        mistakes: [{ value: 100000, message: L('Das ist 1 000 000 geteilt durch 10. Gefragt ist, wie oft der Faktor 10 vorkommt.', 'That is 1,000,000 divided by 10. The question is how many times the factor 10 appears.') }],
        explain: L(T`<p>\(10^6 = 1\,000\,000\), also \(\log_{10} 1\,000\,000 = 6\). Bei Zehnerpotenzen zählt \(\log_{10}\) einfach die Nullen.</p>`,
          T`<p>\(10^6 = 1\,000\,000\), so \(\log_{10} 1\,000\,000 = 6\). For powers of ten, \(\log_{10}\) simply counts the zeros.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Und Zahlen, die keine Zweierpotenz sind? Schiebe den Regler in die Nähe von 100. Zwischen welchen ganzen Zahlen liegt \(\log_2 100\)?</p>`,
          T`<p>What about numbers that are not powers of 2? Move the slider to around 100. Between which whole numbers does \(\log_2 100\) lie?</p>`),
        widget: log2Ladder,
        options: [
          { value: '6-7', label: L('6 und 7', '6 and 7') },
          { value: '64-128', label: L('64 und 128', '64 and 128'), why: L(T`Das sind die Zweierpotenzen um 100 herum, \(2^6\) und \(2^7\). Der Logarithmus ist aber der <em>Exponent</em>.`, T`Those are the powers of 2 around 100, \(2^6\) and \(2^7\). But the logarithm is the <em>exponent</em>.`) },
          { value: '50-51', label: L('50 und 51', '50 and 51'), why: L('100 : 2 = 50 ist eine einzige Halbierung, keine Anzahl von Verdopplungen.', '100 ÷ 2 = 50 is a single halving, not a number of doublings.') }
        ],
        answer: '6-7',
        explain: L(T`<p>\(2^6 = 64 < 100 < 128 = 2^7\), also liegt \(\log_2 100\) zwischen 6 und 7 – genauer bei \(${tex(Math.log2(100), 2)}\). Wie man das ausrechnet, lernst du in Lektion 4. Die Kurve zeigt auch: Der Logarithmus wächst sehr langsam.</p>`,
          T`<p>\(2^6 = 64 < 100 < 128 = 2^7\), so \(\log_2 100\) lies between 6 and 7 – more precisely at \(${tex(Math.log2(100), 2)}\). You’ll learn how to calculate that in lesson 4. The curve also shows: the logarithm grows very slowly.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das geht mit jeder positiven Basis außer 1: \(\log_a x\) ist der Exponent, den \(a\) braucht, um \(x\) zu ergeben. Wie groß ist \(\log_3 81\)?</p>`,
          T`<p>This works for any positive base other than 1: \(\log_a x\) is the exponent that \(a\) needs to give \(x\). What is \(\log_3 81\)?</p>`),
        options: [
          { value: 4, label: '4' },
          { value: 27, label: '27', why: L('81 : 3 = 27 ist eine Division. Gefragt ist, wie viele Faktoren 3 nötig sind.', '81 ÷ 3 = 27 is a division. The question is how many factors of 3 are needed.') },
          { value: 3, label: '3', why: L(T`\(3^3 = 27\), nicht 81.`, T`\(3^3 = 27\), not 81.`) }
        ],
        answer: 4,
        layout: 'grid',
        scaffold: {
          body: L('<p>Welche Potenz ergibt 81?</p>', '<p>Which power equals 81?</p>'),
          options: [{ value: 'a', label: T`\(3^3\)` }, { value: 'b', label: T`\(3^4\)` }, { value: 'c', label: T`\(4^3\)` }],
          answer: 'b',
          explain: T`\(3 \cdot 3 \cdot 3 \cdot 3 = 81\).`
        },
        explain: L(T`<p>\(3^4 = 81\), also \(\log_3 81 = 4\). In einer Zeile: \(a^{\log_a x} = x\) – der Logarithmus macht das Potenzieren rückgängig.</p>`,
          T`<p>\(3^4 = 81\), so \(\log_3 81 = 4\). In one line: \(a^{\log_a x} = x\) – the logarithm undoes raising to a power.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Händler verdoppelt seine Position nach jedem Verlustgeschäft, beginnend mit 1 Lot. Nach wie vielen Verlusten in Folge wäre seine Position 1024 Lots groß?</p>',
          '<p>A trader doubles their position after every losing trade, starting with 1 lot. After how many losses in a row would the position be 1,024 lots?</p>'),
        answer: 10,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: L('Verluste', 'losses'),
        mistakes: [{ value: 9, message: L(T`Nach 9 Verlusten sind es erst \(2^9 = 512\) Lots.`, T`After 9 losses it is only \(2^9 = 512\) lots.`) }],
        explain: L(T`<p>\(\log_2 1024 = 10\). Zehn Verluste in Folge sind selten, aber nicht unmöglich – und dann ist die Position 1024-mal so groß wie am Anfang. Darum ist „Verdoppeln nach Verlust“ für das Inventar eines Market Makers gefährlich.</p>`,
          T`<p>\(\log_2 1024 = 10\). Ten losses in a row are rare but not impossible – and then the position is 1,024 times as large as at the start. That’s why “doubling down after a loss” is dangerous for a market maker’s inventory.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist \(\log_4 64\)?</p>`, T`<p>What is \(\log_4 64\)?</p>`),
        answer: 3,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 16, message: L('64 : 4 = 16 ist eine Division. Der Logarithmus zählt die Faktoren 4.', '64 ÷ 4 = 16 is a division. The logarithm counts the factors of 4.') },
          { value: 6, message: L(T`Das ist \(\log_2 64\). Hier ist die Basis aber 4.`, T`That is \(\log_2 64\). But here the base is 4.`) }
        ],
        explain: L(T`<p>\(4 \cdot 4 \cdot 4 = 64\), also \(\log_4 64 = 3\) – halb so viel wie \(\log_2 64 = 6\), weil jeder Faktor 4 zwei Faktoren 2 enthält.</p>`,
          T`<p>\(4 \cdot 4 \cdot 4 = 64\), so \(\log_4 64 = 3\) – half of \(\log_2 64 = 6\), because each factor 4 contains two factors of 2.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'wz2-regeln',
    area: AREA,
    level: 2,
    order: 2,
    title: L('Rechenregeln', 'Rules of logarithms'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Du weißt: \(\log_2 8 = 3\) und \(\log_2 16 = 4\). Was vermutest du – wie groß ist \(\log_2 (8 \cdot 16) = \log_2 128\)?</p>`,
          T`<p>You know: \(\log_2 8 = 3\) and \(\log_2 16 = 4\). What’s your guess – what is \(\log_2 (8 \cdot 16) = \log_2 128\)?</p>`),
        options: [
          { value: 7, label: '7', why: L('Gute Vermutung – die nächste Karte zeigt, warum sie stimmt.', 'Good guess – the next card shows why it works.') },
          { value: 12, label: '12', why: L(T`Viele denken an \(3 \cdot 4\). Prüfe: Ist \(2^{12} = 4096\) gleich 128?`, T`Many people think of \(3 \cdot 4\). Check: is \(2^{12} = 4096\) equal to 128?`) },
          { value: 128, label: '128', why: L('128 ist das Produkt selbst, nicht sein Logarithmus.', '128 is the product itself, not its logarithm.') }
        ],
        explain: L(T`<p>\(128 = 2^7\), also \(\log_2 128 = 7 = 3 + 4\). Beim Multiplizieren der Zahlen <em>addieren</em> sich ihre Logarithmen.</p>`,
          T`<p>\(128 = 2^7\), so \(\log_2 128 = 7 = 3 + 4\). When you multiply numbers, their logarithms <em>add</em>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Warum ist das so? Aus Level 1 kennst du die Potenzregel \(a^x \cdot a^y = a^{x+y}\). Was ist \(2^3 \cdot 2^4\)?</p>`,
          T`<p>Why is that? From level 1 you know the rule \(a^x \cdot a^y = a^{x+y}\). What is \(2^3 \cdot 2^4\)?</p>`),
        options: [
          { value: 'sum', label: T`\(2^7\)` },
          { value: 'prod', label: T`\(2^{12}\)`, why: L(T`Beim Multiplizieren werden Exponenten addiert, nicht multipliziert: \(8 \cdot 16 = 128 = 2^7\), nicht \(2^{12} = 4096\).`, T`When multiplying, exponents are added, not multiplied: \(8 \cdot 16 = 128 = 2^7\), not \(2^{12} = 4096\).`) },
          { value: 'base', label: T`\(4^7\)`, why: L('Die Basis bleibt 2 – nur die Exponenten werden addiert.', 'The base stays 2 – only the exponents are added.') }
        ],
        answer: 'sum',
        layout: 'grid',
        explain: L(T`<p>\(2^3 \cdot 2^4 = 2^7\). Logarithmen sind genau die Exponenten – darum gilt die <strong>Produktregel</strong>:</p>\[\log_a(x \cdot y) = \log_a x + \log_a y.\]`,
          T`<p>\(2^3 \cdot 2^4 = 2^7\). Logarithms are exactly the exponents – that’s why the <strong>product rule</strong> holds:</p>\[\log_a(x \cdot y) = \log_a x + \log_a y.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Nutze die Produktregel. Es ist \(\log_{10} 2 \approx ${tex(LG2, 3)}\) und \(\log_{10} 3 \approx ${tex(LG3, 3)}\). Wie groß ist \(\log_{10} 6\)?</p>`,
          T`<p>Use the product rule. You have \(\log_{10} 2 \approx ${tex(LG2, 3)}\) and \(\log_{10} 3 \approx ${tex(LG3, 3)}\). What is \(\log_{10} 6\)?</p>`),
        answer: lg(6),
        answerText: L(T`0,301 + 0,477 = 0,778`, T`0.301 + 0.477 = 0.778`),
        percentHint: false,
        hint: L(T`\(6 = 2 \cdot 3\).`, T`\(6 = 2 \cdot 3\).`),
        mistakes: [{ value: LG2 * LG3, message: L('Die Logarithmen werden addiert, nicht multipliziert.', 'The logarithms are added, not multiplied.') }],
        explain: L(T`<p>\(\log_{10} 6 = \log_{10} 2 + \log_{10} 3 \approx ${tex(LG2, 3)} + ${tex(LG3, 3)} = ${tex(LG2 + LG3, 3)}\).</p>`,
          T`<p>\(\log_{10} 6 = \log_{10} 2 + \log_{10} 3 \approx ${tex(LG2, 3)} + ${tex(LG3, 3)} = ${tex(LG2 + LG3, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein <strong>Rechenschieber</strong> nutzt die Produktregel: Jede Zahl steht im Abstand \(\log_{10}\) von der 1. Mit a verschiebst du die blaue Skala, b liest du auf ihr ab. Stelle a = 2 und b = 3 ein. Die Strecken \(\log_{10} 2\) und \(\log_{10} 3\) aneinandergelegt ergeben die Strecke …</p>`,
          T`<p>A <strong>slide rule</strong> uses the product rule: each number sits at distance \(\log_{10}\) from the 1. Slider a shifts the blue scale, and b is read off on it. Set a = 2 and b = 3. Placing the lengths \(\log_{10} 2\) and \(\log_{10} 3\) end to end gives the length …</p>`),
        widget: slideRule,
        options: [
          { value: 'five', label: T`\(\log_{10} 5\)`, why: L('Die Strecken addieren sich – aber das entspricht nicht 2 + 3. Schau, wo die grüne Linie die feste Skala trifft.', 'The lengths add up – but that does not correspond to 2 + 3. Look where the green line meets the fixed scale.') },
          { value: 'six', label: T`\(\log_{10} 6\)` },
          { value: 'prod', label: T`\(\log_{10} 2 \cdot \log_{10} 3\)`, why: L('Strecken aneinanderlegen heißt addieren, nicht multiplizieren.', 'Placing lengths end to end means adding, not multiplying.') }
        ],
        answer: 'six',
        explain: L('<p>Strecken addieren heißt Zahlen multiplizieren. So haben Ingenieure bis in die 1970er-Jahre gerechnet – vor dem Taschenrechner war der Rechenschieber ihr wichtigstes Werkzeug.</p>',
          '<p>Adding lengths means multiplying numbers. Engineers calculated like this until the 1970s – before pocket calculators, the slide rule was their most important tool.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt Potenzen: \(8^2 = 8 \cdot 8\). Wie groß ist \(\log_2 (8^2)\)? Zur Erinnerung: \(\log_2 8 = 3\).</p>`,
          T`<p>Now powers: \(8^2 = 8 \cdot 8\). What is \(\log_2 (8^2)\)? As a reminder: \(\log_2 8 = 3\).</p>`),
        options: [
          { value: 6, label: '6' },
          { value: 9, label: '9', why: L(T`Das wäre \((\log_2 8)^2\). Aber \(8^2 = 8 \cdot 8\), und bei einem Produkt addieren sich die Logarithmen: \(3 + 3\).`, T`That would be \((\log_2 8)^2\). But \(8^2 = 8 \cdot 8\), and for a product the logarithms add: \(3 + 3\).`) },
          { value: 64, label: '64', why: L(T`64 ist \(8^2\) selbst, nicht sein Logarithmus.`, T`64 is \(8^2\) itself, not its logarithm.`) }
        ],
        answer: 6,
        layout: 'grid',
        explain: L(T`<p>\(\log_2(8 \cdot 8) = 3 + 3 = 6\), und tatsächlich \(2^6 = 64\). Allgemein wandert ein Exponent als Faktor nach vorn – die <strong>Potenzregel</strong>:</p>\[\log_a(x^k) = k \cdot \log_a x.\]`,
          T`<p>\(\log_2(8 \cdot 8) = 3 + 3 = 6\), and indeed \(2^6 = 64\). In general an exponent moves to the front as a factor – the <strong>power rule</strong>:</p>\[\log_a(x^k) = k \cdot \log_a x.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Mit \(\log_{10} 2 \approx ${tex(LG2, 3)}\): Wie groß ist \(\log_{10}(2^{10}) = \log_{10} 1024\)?</p>`,
          T`<p>With \(\log_{10} 2 \approx ${tex(LG2, 3)}\): what is \(\log_{10}(2^{10}) = \log_{10} 1024\)?</p>`),
        answer: lg(1024),
        answerText: L('10 · 0,301 = 3,01', '10 · 0.301 = 3.01'),
        percentHint: false,
        mistakes: [
          { value: LG2 + 10, message: L('Der Exponent wird zum Faktor: mal 10, nicht plus 10.', 'The exponent becomes a factor: times 10, not plus 10.') },
          { value: LG2 / 10, message: L('Mit 10 multiplizieren, nicht durch 10 teilen.', 'Multiply by 10, don’t divide by 10.') }
        ],
        scaffold: {
          body: L(T`<p>\(2^{10} = 2 \cdot 2 \cdots 2\) mit zehn Faktoren. Wie oft addierst du dann \(\log_{10} 2\)?</p>`, T`<p>\(2^{10} = 2 \cdot 2 \cdots 2\) with ten factors. How many times do you then add \(\log_{10} 2\)?</p>`),
          options: [{ value: 2, label: '2' }, { value: 10, label: '10' }, { value: 1024, label: '1024' }],
          answer: 10,
          explain: L(T`Zehnmal – also \(10 \cdot ${tex(LG2, 3)}\).`, T`Ten times – so \(10 \cdot ${tex(LG2, 3)}\).`)
        },
        explain: L(T`<p>\(10 \cdot ${tex(LG2, 3)} = ${tex(10 * LG2, 2)}\). Das passt: 1024 liegt knapp über \(1000 = 10^3\).</p>`,
          T`<p>\(10 \cdot ${tex(LG2, 3)} = ${tex(10 * LG2, 2)}\). That fits: 1024 is just above \(1000 = 10^3\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Was passiert unter 1? Von 1 nach \(\tfrac12\) kommst du nicht durch Verdoppeln, sondern durch einmal Halbieren – eine Verdopplung „rückwärts“. Wie groß ist \(\log_2 \tfrac12\)?</p>`,
          T`<p>What happens below 1? You get from 1 to \(\tfrac12\) not by doubling but by halving once – a doubling “in reverse”. What is \(\log_2 \tfrac12\)?</p>`),
        answer: -1,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Aus Level 1: \(2^{-1} = \tfrac12\).`, T`From level 1: \(2^{-1} = \tfrac12\).`),
        mistakes: [
          { value: 0.5, message: L(T`Gesucht ist nicht die Zahl selbst, sondern der Exponent: \(2^{?} = \tfrac12\).`, T`You are looking for the exponent, not the number itself: \(2^{?} = \tfrac12\).`) },
          { value: 1, message: L('Achte auf das Vorzeichen: Halbieren ist eine Verdopplung rückwärts.', 'Watch the sign: halving is a doubling in reverse.') }
        ],
        explain: L(T`<p>\(2^{-1} = \tfrac12\), also \(\log_2 \tfrac12 = -1\). Allgemein gilt \(\log_a \tfrac1x = -\log_a x\): Der Kehrwert dreht das Vorzeichen um. Bei einer Basis über 1, etwa 2 oder 10, haben Zahlen zwischen 0 und 1 deshalb negative Logarithmen.</p>`,
          T`<p>\(2^{-1} = \tfrac12\), so \(\log_2 \tfrac12 = -1\). In general \(\log_a \tfrac1x = -\log_a x\): taking the reciprocal flips the sign. So for a base above 1, such as 2 or 10, numbers between 0 and 1 have negative logarithms.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie groß ist \(\log_2 \tfrac18\)?</p>`, T`<p>What is \(\log_2 \tfrac18\)?</p>`),
        answer: -3,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 3, message: L(T`Das ist \(\log_2 8\). Für den Kehrwert dreht sich das Vorzeichen um.`, T`That is \(\log_2 8\). For the reciprocal the sign flips.`) },
          { value: 0.125, message: L(T`\(0{,}125 = \tfrac18\) ist die Zahl selbst. Gesucht ist der Exponent.`, T`\(0.125 = \tfrac18\) is the number itself. You are looking for the exponent.`) }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\log_2 8\)?</p>`, T`<p>What is \(\log_2 8\)?</p>`),
          options: [{ value: 3, label: '3' }, { value: 4, label: '4' }, { value: 8, label: '8' }],
          answer: 3,
          explain: L(T`\(2^3 = 8\). Und \(\tfrac18\) ist der Kehrwert von 8.`, T`\(2^3 = 8\). And \(\tfrac18\) is the reciprocal of 8.`)
        },
        explain: L(T`<p>\(\log_2 \tfrac18 = -\log_2 8 = -3\). Probe: \(2^{-3} = \tfrac{1}{2^3} = \tfrac18\).</p>`,
          T`<p>\(\log_2 \tfrac18 = -\log_2 8 = -3\). Check: \(2^{-3} = \tfrac{1}{2^3} = \tfrac18\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Produkt- und Kehrwertregel zusammen ergeben die <strong>Quotientenregel</strong> \(\log_a \tfrac{x}{y} = \log_a x - \log_a y\). Nutze \(5 = \tfrac{10}{2}\) und \(\log_{10} 2 \approx ${tex(LG2, 3)}\): Wie groß ist \(\log_{10} 5\)?</p>`,
          T`<p>The product and reciprocal rules together give the <strong>quotient rule</strong> \(\log_a \tfrac{x}{y} = \log_a x - \log_a y\). Use \(5 = \tfrac{10}{2}\) and \(\log_{10} 2 \approx ${tex(LG2, 3)}\): what is \(\log_{10} 5\)?</p>`),
        answer: lg(5),
        answerText: L('1 − 0,301 = 0,699', '1 − 0.301 = 0.699'),
        percentHint: false,
        mistakes: [
          { value: 1 / LG2, message: L(T`\(\log \tfrac{x}{y}\) ist nicht \(\tfrac{\log x}{\log y}\) – ein Quotient wird zur Differenz.`, T`\(\log \tfrac{x}{y}\) is not \(\tfrac{\log x}{\log y}\) – a quotient becomes a difference.`) },
          { value: 1 + LG2, message: L('Für einen Quotienten wird subtrahiert, nicht addiert.', 'For a quotient you subtract, not add.') }
        ],
        explain: L(T`<p>\(\log_{10} 5 = \log_{10} 10 - \log_{10} 2 \approx 1 - ${tex(LG2, 3)} = ${tex(1 - LG2, 3)}\).</p>`,
          T`<p>\(\log_{10} 5 = \log_{10} 10 - \log_{10} 2 \approx 1 - ${tex(LG2, 3)} = ${tex(1 - LG2, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welche Gleichung stimmt für alle positiven Zahlen a und b (bei jeder Basis)?</p>', '<p>Which equation holds for all positive numbers a and b (for any base)?</p>'),
        options: [
          { value: 'sum', label: T`\(\log(a + b) = \log a + \log b\)`, why: L(T`Probe mit \(a = b = 10\) und Basis 10: \(\log 20 \approx ${tex(lg(20), 3)}\), aber \(\log 10 + \log 10 = 2\). Für Summen gibt es keine einfache Regel.`, T`Test with \(a = b = 10\) and base 10: \(\log 20 \approx ${tex(lg(20), 3)}\), but \(\log 10 + \log 10 = 2\). There is no simple rule for sums.`) },
          { value: 'times', label: T`\(\log(a \cdot b) = \log a \cdot \log b\)`, why: L(T`Probe mit \(a = b = 10\) und Basis 10: \(\log 100 = 2\), aber \(\log 10 \cdot \log 10 = 1\).`, T`Test with \(a = b = 10\) and base 10: \(\log 100 = 2\), but \(\log 10 \cdot \log 10 = 1\).`) },
          { value: 'prod', label: T`\(\log(a \cdot b) = \log a + \log b\)` }
        ],
        answer: 'prod',
        explain: L('<p>Logarithmen verwandeln Produkte in Summen – für eine Summe <em>im</em> Logarithmus gibt es keine solche Regel. Diese Verwechslung ist der häufigste Fehler mit Logarithmen.</p>',
          '<p>Logarithms turn products into sums – but there is no such rule for a sum <em>inside</em> a logarithm. Mixing these up is the most common mistake with logarithms.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Mit \(\log_{10} 2 \approx ${tex(LG2, 3)}\) und \(\log_{10} 3 \approx ${tex(LG3, 3)}\): Wie groß ist \(\log_{10} 12\)?</p>`,
          T`<p>With \(\log_{10} 2 \approx ${tex(LG2, 3)}\) and \(\log_{10} 3 \approx ${tex(LG3, 3)}\): what is \(\log_{10} 12\)?</p>`),
        answer: lg(12),
        answerText: L('2 · 0,301 + 0,477 = 1,079', '2 · 0.301 + 0.477 = 1.079'),
        percentHint: false,
        mistakes: [
          { value: LG2 + LG3, message: L(T`Das ist \(\log_{10} 6\). In \(12 = 2 \cdot 2 \cdot 3\) steckt die 2 zweimal.`, T`That is \(\log_{10} 6\). In \(12 = 2 \cdot 2 \cdot 3\) the 2 appears twice.`) },
          { value: LG2 * LG2 * LG3, message: L('Die Logarithmen werden addiert, nicht multipliziert.', 'The logarithms are added, not multiplied.') }
        ],
        explain: L(T`<p>\(12 = 2^2 \cdot 3\), also \(\log_{10} 12 = 2 \cdot ${tex(LG2, 3)} + ${tex(LG3, 3)} = ${tex(2 * LG2 + LG3, 3)}\).</p>`,
          T`<p>\(12 = 2^2 \cdot 3\), so \(\log_{10} 12 = 2 \cdot ${tex(LG2, 3)} + ${tex(LG3, 3)} = ${tex(2 * LG2 + LG3, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist \(\log_2 (4^5)\)?</p>`, T`<p>What is \(\log_2 (4^5)\)?</p>`),
        answer: 10,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 32, message: L(T`Das ist \((\log_2 4)^5 = 2^5\). Der Exponent wird zum Faktor, nicht zur Potenz.`, T`That is \((\log_2 4)^5 = 2^5\). The exponent becomes a factor, not a power.`) },
          { value: 7, message: L(T`Das ist \(\log_2 4 + 5\). Der Exponent wird multipliziert, nicht addiert.`, T`That is \(\log_2 4 + 5\). The exponent is multiplied, not added.`) }
        ],
        explain: L(T`<p>\(\log_2(4^5) = 5 \cdot \log_2 4 = 5 \cdot 2 = 10\). Probe: \(4^5 = 1024 = 2^{10}\).</p>`,
          T`<p>\(\log_2(4^5) = 5 \cdot \log_2 4 = 5 \cdot 2 = 10\). Check: \(4^5 = 1024 = 2^{10}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const RET_UP = ln(110 / 100);
  const RET_DOWN = ln(100 / 110);

  SL.registerCardLesson({
    id: 'wz2-ln',
    area: AREA,
    level: 2,
    order: 3,
    title: L('Der natürliche Logarithmus', 'The natural logarithm'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>Die Zahl \(e \approx ${tex(Math.E, 3)}\) kennst du aus Level 1. Für welchen Exponenten \(x\) ist \(e^x = 10\)? Schätze.</p>`,
          T`<p>You know the number \(e \approx ${tex(Math.E, 3)}\) from level 1. For which exponent \(x\) is \(e^x = 10\)? Estimate.</p>`),
        slider: { label: L('Deine Schätzung für x', 'Your estimate for x'), min: 0, max: 5, step: 0.1, value: 1, format: (v) => num(v, 1) },
        feedback: (v) => {
          const y = Math.exp(v);
          const verdict = Math.abs(y - 10) < 0.6 ? L('sehr nah an 10!', 'very close to 10!') : y < 10 ? L('noch zu klein.', 'still too small.') : L('schon zu groß.', 'already too big.');
          return L('Zur Kontrolle: e<sup>' + num(v, 1) + '</sup> ≈ ' + num(y, 2) + ' – ', 'Check: e<sup>' + num(v, 1) + '</sup> ≈ ' + num(y, 2) + ' – ') + verdict +
            L(' Die nächsten Karten finden den genauen Wert.', ' The next cards find the exact value.');
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Es gilt \(e^2 \approx ${tex(Math.exp(2), 2)}\) und \(e^3 \approx ${tex(Math.exp(3), 2)}\). Zwischen welchen ganzen Zahlen liegt das \(x\) mit \(e^x = 10\)?</p>`,
          T`<p>We have \(e^2 \approx ${tex(Math.exp(2), 2)}\) and \(e^3 \approx ${tex(Math.exp(3), 2)}\). Between which whole numbers does the \(x\) with \(e^x = 10\) lie?</p>`),
        options: [
          { value: '2-3', label: L('2 und 3', '2 and 3') },
          { value: '7-20', label: L('7 und 20', '7 and 20'), why: L(T`Das sind die Werte von \(e^x\). Gesucht ist der Exponent \(x\).`, T`Those are the values of \(e^x\). You are looking for the exponent \(x\).`) },
          { value: '3-4', label: L('3 und 4', '3 and 4'), why: L(T`\(e^3 \approx 20\) ist schon größer als 10.`, T`\(e^3 \approx 20\) is already bigger than 10.`) }
        ],
        answer: '2-3',
        explain: L(T`<p>Genauer: \(x \approx ${tex(ln(10), 3)}\), denn \(e^{${tex(ln(10), 3)}} \approx 10\). Diesen Exponenten nennt man den natürlichen Logarithmus von 10.</p>`,
          T`<p>More precisely: \(x \approx ${tex(ln(10), 3)}\), because \(e^{${tex(ln(10), 3)}} \approx 10\). This exponent is called the natural logarithm of 10.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Der Logarithmus zur Basis \(e\) heißt <strong>natürlicher Logarithmus</strong>, kurz \(\ln x = \log_e x\). So ist \(\ln 10 \approx ${tex(ln(10), 3)}\). Wie groß ist \(\ln e\)?</p>`,
          T`<p>The logarithm to base \(e\) is called the <strong>natural logarithm</strong>, written \(\ln x = \log_e x\). So \(\ln 10 \approx ${tex(ln(10), 3)}\). What is \(\ln e\)?</p>`),
        options: [
          { value: 1, label: '1' },
          { value: 0, label: '0', why: L(T`Gesucht ist der Exponent mit \(e^{?} = e\) – und \(e^0 = 1\), nicht \(e\).`, T`You need the exponent with \(e^{?} = e\) – and \(e^0 = 1\), not \(e\).`) },
          { value: 'e', label: T`\(${tex(Math.E, 3)}\)`, why: L(T`Das ist \(e\) selbst. Gesucht ist der Exponent: \(e^{?} = e\).`, T`That is \(e\) itself. You are looking for the exponent: \(e^{?} = e\).`) }
        ],
        answer: 1,
        layout: 'grid',
        explain: L(T`<p>\(e^1 = e\), also \(\ln e = 1\) – so wie \(\log_{10} 10 = 1\) und \(\log_2 2 = 1\).</p>`,
          T`<p>\(e^1 = e\), so \(\ln e = 1\) – just like \(\log_{10} 10 = 1\) and \(\log_2 2 = 1\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie groß ist \(\ln 1\)?</p>`, T`<p>What is \(\ln 1\)?</p>`),
        answer: 0,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Für welchen Exponenten ist \(e^x = 1\)?`, T`For which exponent is \(e^x = 1\)?`),
        mistakes: [
          { value: 1, message: L(T`\(e^1 = e \approx ${tex(Math.E, 3)}\), nicht 1.`, T`\(e^1 = e \approx ${tex(Math.E, 3)}\), not 1.`) },
          { value: Math.E, message: L(T`Das ist \(e\). Gesucht ist der Exponent, für den \(e^x = 1\) ist.`, T`That is \(e\). You need the exponent for which \(e^x = 1\).`) }
        ],
        explain: L(T`<p>\(e^0 = 1\), also \(\ln 1 = 0\) – wie bei jedem Logarithmus.</p>`, T`<p>\(e^0 = 1\), so \(\ln 1 = 0\) – as for every logarithm.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Orange ist \(\ln x\), blau \(e^x\). Die Kurven sind Spiegelbilder an der Diagonalen – denn \(\ln\) macht \(e^x\) rückgängig. Bewege den Regler. Für welche \(x\) ist \(\ln x\) negativ?</p>`,
          T`<p>Orange is \(\ln x\), blue is \(e^x\). The curves are mirror images in the diagonal – because \(\ln\) undoes \(e^x\). Move the slider. For which \(x\) is \(\ln x\) negative?</p>`),
        widget: lnMirror,
        options: [
          { value: 'between', label: T`\(0 < x < 1\)` },
          { value: 'above', label: T`\(x > 1\)`, why: L(T`Für \(x > 1\) ist \(\ln x\) positiv: \(e\) hoch etwas Positives ist größer als 1.`, T`For \(x > 1\), \(\ln x\) is positive: \(e\) to a positive power is bigger than 1.`) },
          { value: 'below', label: T`\(x < 0\)`, why: L(T`\(\ln x\) gibt es nur für positive \(x\) – \(e^y\) ist nie negativ oder null.`, T`\(\ln x\) only exists for positive \(x\) – \(e^y\) is never negative or zero.`) }
        ],
        answer: 'between',
        explain: L(T`<p>Für \(0 < x < 1\) braucht \(e\) einen negativen Exponenten: \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\), also \(\ln ${tex(Math.exp(-1), 3)} \approx -1\). Für \(x \le 0\) ist \(\ln x\) gar nicht definiert.</p>`,
          T`<p>For \(0 < x < 1\), \(e\) needs a negative exponent: \(e^{-1} \approx ${tex(Math.exp(-1), 3)}\), so \(\ln ${tex(Math.exp(-1), 3)} \approx -1\). For \(x \le 0\), \(\ln x\) is not defined at all.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(\ln\) und \(e^x\) heben sich gegenseitig auf: \(\ln(e^y) = y\) und \(e^{\ln x} = x\). Wie groß ist \(\ln(e^{-4})\)?</p>`,
          T`<p>\(\ln\) and \(e^x\) cancel each other: \(\ln(e^y) = y\) and \(e^{\ln x} = x\). What is \(\ln(e^{-4})\)?</p>`),
        answer: -4,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Achte auf das Vorzeichen: Der Exponent ist −4.', 'Watch the sign: the exponent is −4.') },
          { value: Math.exp(-4), message: L(T`Das ist \(e^{-4}\) selbst. Der Logarithmus holt den Exponenten zurück.`, T`That is \(e^{-4}\) itself. The logarithm recovers the exponent.`) }
        ],
        explain: L(T`<p>\(\ln(e^{-4}) = -4\): Der Logarithmus holt den Exponenten zurück.</p>`, T`<p>\(\ln(e^{-4}) = -4\): the logarithm recovers the exponent.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Im Antwortfeld kannst du <code>ln(…)</code> direkt eingeben – die Vorschau zeigt den Wert. Wie groß ist ln 0,5?</p>',
          '<p>You can type <code>ln(…)</code> straight into the answer field – the preview shows the value. What is ln 0.5?</p>'),
        placeholder: L('Zahl oder Ausdruck, z. B. ln(3)', 'number or expression, e.g. ln(3)'),
        answer: ln(0.5),
        answerText: L('ln(0,5) ≈ −0,693', 'ln(0.5) ≈ −0.693'),
        percentHint: false,
        mistakes: [{ value: -ln(0.5), message: L('0,5 liegt unter 1 – der Logarithmus muss negativ sein.', '0.5 is below 1 – the logarithm must be negative.') }],
        scaffold: {
          body: L('<p>0,5 ist kleiner als 1. Was folgt daraus für das Vorzeichen von ln 0,5?</p>', '<p>0.5 is less than 1. What does that mean for the sign of ln 0.5?</p>'),
          options: [{ value: 'neg', label: L('negativ', 'negative') }, { value: 'zero', label: L('null', 'zero') }, { value: 'pos', label: L('positiv', 'positive') }],
          answer: 'neg',
          explain: L('Genau: Zahlen unter 1 haben negative Logarithmen.', 'Exactly: numbers below 1 have negative logarithms.')
        },
        explain: L(T`<p>\(\ln 0{,}5 \approx ${tex(ln(0.5), 3)}\). Das ist genau \(-\ln 2\), denn \(0{,}5 = \tfrac12\): Die Kehrwertregel gilt auch für \(\ln\).</p>`,
          T`<p>\(\ln 0.5 \approx ${tex(ln(0.5), 3)}\). That is exactly \(-\ln 2\), because \(0.5 = \tfrac12\): the reciprocal rule holds for \(\ln\) too.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Alle Regeln aus Lektion 2 gelten auch für \(\ln\). Es ist \(\ln 2 \approx ${tex(LN2R, 3)}\). Berechne \(\ln 8\) mit der Potenzregel.</p>`,
          T`<p>All the rules from lesson 2 hold for \(\ln\) too. You have \(\ln 2 \approx ${tex(LN2R, 3)}\). Use the power rule to work out \(\ln 8\).</p>`),
        answer: ln(8),
        answerText: L('3 · 0,693 = 2,079', '3 · 0.693 = 2.079'),
        percentHint: false,
        mistakes: [
          { value: Math.pow(LN2R, 3), message: L(T`Das ist \((\ln 2)^3\). Der Exponent wird zum Faktor, nicht zur Potenz.`, T`That is \((\ln 2)^3\). The exponent becomes a factor, not a power.`) },
          { value: LN2R + 3, message: L('Der Exponent wird multipliziert, nicht addiert.', 'The exponent is multiplied, not added.') },
          { value: 8 * LN2R, message: L(T`\(8 = 2^3\), nicht \(8 \cdot 2\). Der Faktor ist 3.`, T`\(8 = 2^3\), not \(8 \cdot 2\). The factor is 3.`) }
        ],
        scaffold: {
          body: L(T`<p>\(8 = 2^{?}\)</p>`, T`<p>\(8 = 2^{?}\)</p>`),
          options: [{ value: 3, label: '3' }, { value: 4, label: '4' }, { value: 8, label: '8' }],
          answer: 3,
          explain: L(T`\(8 = 2^3\), also \(\ln 8 = 3 \cdot \ln 2\).`, T`\(8 = 2^3\), so \(\ln 8 = 3 \cdot \ln 2\).`)
        },
        explain: L(T`<p>\(\ln 8 = \ln(2^3) = 3 \ln 2 \approx 3 \cdot ${tex(LN2R, 3)} = ${tex(3 * LN2R, 3)}\).</p>`,
          T`<p>\(\ln 8 = \ln(2^3) = 3 \ln 2 \approx 3 \cdot ${tex(LN2R, 3)} = ${tex(3 * LN2R, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Mittelkurs steigt von 100 auf 110 und fällt dann zurück auf 100. In der Finanzmathematik misst man Renditen gern als <strong>Log-Rendite</strong> \(\ln \tfrac{P_\text{neu}}{P_\text{alt}}\). Die erste ist \(\ln \tfrac{110}{100} \approx ${tex(RET_UP, 4)}\). Wie groß ist die zweite, \(\ln \tfrac{100}{110}\)?</p>`,
          T`<p>The mid-price rises from 100 to 110 and then falls back to 100. In finance, returns are often measured as <strong>log returns</strong> \(\ln \tfrac{P_\text{new}}{P_\text{old}}\). The first one is \(\ln \tfrac{110}{100} \approx ${tex(RET_UP, 4)}\). What is the second, \(\ln \tfrac{100}{110}\)?</p>`),
        answer: RET_DOWN,
        answerText: L('−0,0953', '−0.0953'),
        percentHint: false,
        mistakes: [
          { value: -10 / 110, message: L('Das ist die prozentuale Änderung (−9,09 %). Die Log-Rendite ist der Logarithmus des Verhältnisses.', 'That is the percentage change (−9.09%). The log return is the logarithm of the ratio.') },
          { value: RET_UP, message: L('Achte auf das Vorzeichen: Der Kurs fällt.', 'Watch the sign: the price falls.') }
        ],
        explain: L(T`<p>\(\ln \tfrac{100}{110} = -\ln \tfrac{110}{100} \approx ${tex(RET_DOWN, 4)}\). Die beiden Log-Renditen heben sich genau auf – über die Zeit addieren sich Log-Renditen (Produktregel). Prozente tun das nicht: \(+10\,\%\) und \(-9{,}09\,\%\) ergeben zusammen nicht 0.</p>`,
          T`<p>\(\ln \tfrac{100}{110} = -\ln \tfrac{110}{100} \approx ${tex(RET_DOWN, 4)}\). The two log returns cancel exactly – over time, log returns add up (product rule). Percentages don’t: \(+10\%\) and \(-9.09\%\) do not add up to 0.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Vorsicht bei der Schreibweise: In vielen Lehrbüchern der Uni und in Programmiersprachen (Python <code>math.log</code>, NumPy <code>np.log</code>) bedeutet <code>log x</code> ohne Basis …</p>',
          '<p>Careful with notation: in many university textbooks and in programming languages (Python <code>math.log</code>, NumPy <code>np.log</code>), <code>log x</code> without a base means …</p>'),
        options: [
          { value: 'ln', label: T`\(\ln x\)` },
          { value: 'lg', label: T`\(\log_{10} x\)`, why: L('So ist es auf vielen Taschenrechnern und in der Schule. In Uni-Texten und in Python ist log aber meist der natürliche Logarithmus.', 'That’s how it is on many calculators and at school. In university texts and in Python, though, log usually means the natural logarithm.') },
          { value: 'lb', label: T`\(\log_2 x\)`, why: L(T`\(\log_2\) begegnet dir in der Informatik, wird aber fast immer mit Basis geschrieben.`, T`\(\log_2\) appears in computer science, but it is almost always written with its base.`) }
        ],
        answer: 'ln',
        layout: 'grid',
        explain: L('<p>Im Antwortfeld dieser App gilt dasselbe: <code>ln(…)</code> und <code>log(…)</code> sind der natürliche Logarithmus, <code>lg(…)</code> ist der Zehnerlogarithmus.</p>',
          '<p>The answer field in this app works the same way: <code>ln(…)</code> and <code>log(…)</code> are the natural logarithm, <code>lg(…)</code> is the base-10 logarithm.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist \(\ln \tfrac{1}{e^2}\)?</p>`, T`<p>What is \(\ln \tfrac{1}{e^2}\)?</p>`),
        answer: -2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Der Kehrwert dreht das Vorzeichen um.', 'The reciprocal flips the sign.') },
          { value: Math.exp(-2), message: L(T`Das ist \(\tfrac{1}{e^2}\) selbst, nicht sein Logarithmus.`, T`That is \(\tfrac{1}{e^2}\) itself, not its logarithm.`) }
        ],
        explain: L(T`<p>\(\ln \tfrac{1}{e^2} = -\ln(e^2) = -2\). Oder direkt: \(\tfrac{1}{e^2} = e^{-2}\).</p>`, T`<p>\(\ln \tfrac{1}{e^2} = -\ln(e^2) = -2\). Or directly: \(\tfrac{1}{e^2} = e^{-2}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Es ist \(\ln 2 \approx ${tex(LN2R, 3)}\) und \(\ln 3 \approx ${tex(LN3R, 3)}\). Wie groß ist \(\ln 1{,}5\)?</p>`,
          T`<p>You have \(\ln 2 \approx ${tex(LN2R, 3)}\) and \(\ln 3 \approx ${tex(LN3R, 3)}\). What is \(\ln 1.5\)?</p>`),
        answer: ln(1.5),
        answerText: L('1,099 − 0,693 = 0,406', '1.099 − 0.693 = 0.406'),
        percentHint: false,
        mistakes: [
          { value: LN3R / LN2R, message: L(T`\(\ln \tfrac32\) ist nicht \(\tfrac{\ln 3}{\ln 2}\) – ein Quotient wird zur Differenz.`, T`\(\ln \tfrac32\) is not \(\tfrac{\ln 3}{\ln 2}\) – a quotient becomes a difference.`) },
          { value: LN3R + LN2R, message: L(T`Das ist \(\ln 6\). Für \(\tfrac32\) wird subtrahiert.`, T`That is \(\ln 6\). For \(\tfrac32\) you subtract.`) }
        ],
        explain: L(T`<p>\(\ln 1{,}5 = \ln \tfrac32 = \ln 3 - \ln 2 \approx ${tex(LN3R, 3)} - ${tex(LN2R, 3)} = ${tex(LN3R - LN2R, 3)}\).</p>`,
          T`<p>\(\ln 1.5 = \ln \tfrac32 = \ln 3 - \ln 2 \approx ${tex(LN3R, 3)} - ${tex(LN2R, 3)} = ${tex(LN3R - LN2R, 3)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  SL.registerCardLesson({
    id: 'wz2-gleichungen',
    area: AREA,
    level: 2,
    order: 4,
    title: L('Gleichungen mit e lösen', 'Solving equations with e'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Orders treffen mit der Rate \(\lambda = 1\) pro Minute ein. Aus Level 1 weißt du: Die Wahrscheinlichkeit, dass in \(t\) Minuten <em>keine</em> Order kommt, ist \(e^{-t}\). Nach wie vielen Minuten ist sie unter 1 % gefallen?</p>`,
          T`<p>Orders arrive at rate \(\lambda = 1\) per minute. From level 1 you know: the probability that <em>no</em> order arrives within \(t\) minutes is \(e^{-t}\). After how many minutes has it dropped below 1%?</p>`),
        options: [
          { value: 1, label: L('nach etwa 1 Minute', 'after about 1 minute'), why: L(T`Nach einer Minute ist \(e^{-1} \approx 37\,\%\) – da wartet man oft noch.`, T`After one minute it is \(e^{-1} \approx 37\%\) – you are often still waiting.`) },
          { value: 5, label: L('nach etwa 5 Minuten', 'after about 5 minutes'), why: L('Gutes Gespür – gleich rechnest du es genau aus.', 'Good instinct – you’ll work it out exactly in a moment.') },
          { value: 100, label: L('nach etwa 100 Minuten', 'after about 100 minutes'), why: L(T`Viel zu lang: \(e^{-t}\) fällt sehr schnell.`, T`Far too long: \(e^{-t}\) falls very quickly.`) }
        ],
        explain: L(T`<p>In dieser Lektion lernst du, solche Gleichungen zu lösen: \(e^{-t} = ${tex(0.01)}\) gilt bei \(t \approx ${tex(-ln(0.01), 1)}\) Minuten.</p>`,
          T`<p>In this lesson you’ll learn to solve such equations: \(e^{-t} = ${tex(0.01)}\) holds at \(t \approx ${tex(-ln(0.01), 1)}\) minutes.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Um \(e^x = 5\) nach \(x\) aufzulösen, musst du das „hoch \(x\)“ rückgängig machen. Was tust du auf beiden Seiten?</p>`,
          T`<p>To solve \(e^x = 5\) for \(x\), you have to undo the “to the power \(x\)”. What do you do to both sides?</p>`),
        options: [
          { value: 'ln', label: L(T`\(\ln\) anwenden`, T`apply \(\ln\)`) },
          { value: 'div', label: L('durch e teilen', 'divide by e'), why: L(T`\(e^x : e = e^{x-1}\) – der Exponent bleibt oben stehen.`, T`\(e^x \div e = e^{x-1}\) – the exponent stays up there.`) },
          { value: 'sqrt', label: L('die Wurzel ziehen', 'take the square root'), why: L('Die Wurzel macht ein Quadrat rückgängig, keinen unbekannten Exponenten.', 'A square root undoes a square, not an unknown exponent.') }
        ],
        answer: 'ln',
        explain: L(T`<p>\(\ln(e^x) = x\). Also: \(e^x = 5 \;\Rightarrow\; x = \ln 5\).</p>`, T`<p>\(\ln(e^x) = x\). So: \(e^x = 5 \;\Rightarrow\; x = \ln 5\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Löse \(e^x = 5\). Du kannst einfach <code>ln(5)</code> eintippen.</p>`, T`<p>Solve \(e^x = 5\). You can simply type <code>ln(5)</code>.</p>`),
        answer: ln(5),
        answerText: L('ln(5) ≈ 1,609', 'ln(5) ≈ 1.609'),
        percentHint: false,
        mistakes: [
          { value: 5 / Math.E, message: L('Durch e teilen macht das Potenzieren nicht rückgängig – nimm den Logarithmus.', 'Dividing by e does not undo the power – take the logarithm.') },
          { value: lg(5), message: L(T`Das ist \(\log_{10} 5\). Die Basis ist hier \(e\), also \(\ln\).`, T`That is \(\log_{10} 5\). Here the base is \(e\), so use \(\ln\).`) }
        ],
        explain: L(T`<p>\(x = \ln 5 \approx ${tex(ln(5), 3)}\). Probe: \(e^{${tex(ln(5), 3)}} \approx 5\).</p>`, T`<p>\(x = \ln 5 \approx ${tex(ln(5), 3)}\). Check: \(e^{${tex(ln(5), 3)}} \approx 5\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt mit Minus im Exponenten: Löse \(e^{-t} = ${tex(0.2)}\).</p>`, T`<p>Now with a minus in the exponent: solve \(e^{-t} = ${tex(0.2)}\).</p>`),
        answer: -ln(0.2),
        answerText: L('−ln(0,2) ≈ 1,609', '−ln(0.2) ≈ 1.609'),
        percentHint: false,
        mistakes: [{ value: ln(0.2), message: L(T`Fast: Das ist \(-t\). Aus \(-t = \ln 0{,}2\) folgt \(t = -\ln 0{,}2\).`, T`Almost: that is \(-t\). From \(-t = \ln 0.2\) it follows that \(t = -\ln 0.2\).`) }],
        scaffold: {
          body: L(T`<p>Nach dem Logarithmieren steht da \(-t = \ln 0{,}2 \approx ${tex(ln(0.2), 3)}\). Was ist \(t\)?</p>`, T`<p>After taking logarithms you have \(-t = \ln 0.2 \approx ${tex(ln(0.2), 3)}\). What is \(t\)?</p>`),
          options: [{ value: 'pos', label: T`\(${tex(-ln(0.2), 3)}\)` }, { value: 'neg', label: T`\(${tex(ln(0.2), 3)}\)` }, { value: 'p', label: T`\(${tex(0.2)}\)` }],
          answer: 'pos',
          explain: L('Beide Seiten mal −1.', 'Multiply both sides by −1.')
        },
        explain: L(T`<p>\(-t = \ln 0{,}2\), also \(t = -\ln 0{,}2 \approx ${tex(-ln(0.2), 3)}\). Weil \(0{,}2 < 1\) ist, ist \(\ln 0{,}2\) negativ – das Minus macht \(t\) positiv.</p>`,
          T`<p>\(-t = \ln 0.2\), so \(t = -\ln 0.2 \approx ${tex(-ln(0.2), 3)}\). Because \(0.2 < 1\), \(\ln 0.2\) is negative – the minus makes \(t\) positive.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Mit einer Rate davor: Löse \(e^{-2t} = ${tex(0.2)}\).</p>`, T`<p>With a rate in front: solve \(e^{-2t} = ${tex(0.2)}\).</p>`),
        answer: -ln(0.2) / 2,
        answerText: L('−ln(0,2)/2 ≈ 0,805', '−ln(0.2)/2 ≈ 0.805'),
        percentHint: false,
        mistakes: [
          { value: -ln(0.2) * 2, message: L(T`Du hast mit 2 multipliziert. Aus \(-2t = \ln 0{,}2\) folgt: durch \(-2\) teilen.`, T`You multiplied by 2. From \(-2t = \ln 0.2\): divide by \(-2\).`) },
          { value: ln(0.2) / 2, message: L('Achte auf das Vorzeichen: durch −2 teilen, nicht durch 2.', 'Watch the sign: divide by −2, not by 2.') }
        ],
        scaffold: {
          body: L(T`<p>Nach dem Logarithmieren: \(-2t = \ln 0{,}2\). Was ist der nächste Schritt?</p>`, T`<p>After taking logarithms: \(-2t = \ln 0.2\). What is the next step?</p>`),
          options: [
            { value: 'div', label: L(T`durch \(-2\) teilen`, T`divide by \(-2\)`) },
            { value: 'mul', label: L(T`mit \(-2\) multiplizieren`, T`multiply by \(-2\)`) },
            { value: 'add', label: L('2 addieren', 'add 2') }
          ],
          answer: 'div',
          explain: L(T`So steht \(t\) allein: \(t = \tfrac{\ln 0{,}2}{-2}\).`, T`That leaves \(t\) on its own: \(t = \tfrac{\ln 0.2}{-2}\).`)
        },
        explain: L(T`<p>\(-2t = \ln 0{,}2 \;\Rightarrow\; t = \tfrac{-\ln 0{,}2}{2} \approx \tfrac{${tex(-ln(0.2), 3)}}{2} \approx ${tex(-ln(0.2) / 2, 3)}\).</p>`,
          T`<p>\(-2t = \ln 0.2 \;\Rightarrow\; t = \tfrac{-\ln 0.2}{2} \approx \tfrac{${tex(-ln(0.2), 3)}}{2} \approx ${tex(-ln(0.2) / 2, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Allgemein gilt:</p>\[e^{-\lambda t} = p \;\Rightarrow\; t = \frac{-\ln p}{\lambda}.\]<p>Im Bild ist \(t\) die Stelle, an der die Kurve die Höhe \(p\) erreicht. Was passiert mit \(t\), wenn sich \(\lambda\) verdoppelt?</p>`,
          T`<p>In general:</p>\[e^{-\lambda t} = p \;\Rightarrow\; t = \frac{-\ln p}{\lambda}.\]<p>In the picture, \(t\) is where the curve reaches height \(p\). What happens to \(t\) when \(\lambda\) doubles?</p>`),
        widget: decayExplorer,
        options: [
          { value: 'half', label: L(T`\(t\) halbiert sich`, T`\(t\) halves`) },
          { value: 'double', label: L(T`\(t\) verdoppelt sich`, T`\(t\) doubles`), why: L(T`Größeres \(\lambda\) heißt schnelleres Abklingen – die Kurve erreicht \(p\) früher.`, T`A larger \(\lambda\) means faster decay – the curve reaches \(p\) sooner.`) },
          { value: 'same', label: L(T`\(t\) bleibt gleich`, T`\(t\) stays the same`), why: L(T`Schau auf die Formel: \(\lambda\) steht im Nenner.`, T`Look at the formula: \(\lambda\) is in the denominator.`) }
        ],
        answer: 'half',
        explain: L(T`<p>\(t\) ist umgekehrt proportional zu \(\lambda\): Bei doppelter Rate fällt die Kurve doppelt so schnell und erreicht die Höhe \(p\) in der halben Zeit.</p>`,
          T`<p>\(t\) is inversely proportional to \(\lambda\): at double the rate the curve falls twice as fast and reaches height \(p\) in half the time.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Orders treffen mit \(\lambda = 3\) pro Minute ein. Nach wie vielen Minuten ist die Wahrscheinlichkeit, dass noch <em>keine</em> Order kam, auf 5 % gefallen?</p>`,
          T`<p>Orders arrive at \(\lambda = 3\) per minute. After how many minutes has the probability that <em>no</em> order has arrived yet dropped to 5%?</p>`),
        answer: -ln(0.05) / 3,
        answerText: L('−ln(0,05)/3 ≈ 0,999', '−ln(0.05)/3 ≈ 0.999'),
        percentHint: false,
        unit: L('Minuten', 'minutes'),
        mistakes: [
          { value: ln(0.05) / 3, message: L('Eine Zeit ist positiv: Es ist t = −ln p / λ.', 'A time is positive: it is t = −ln p / λ.') },
          { value: -ln(0.05) * 3, message: L('Durch λ teilen, nicht mit λ multiplizieren.', 'Divide by λ, don’t multiply by it.') },
          { value: 0.05 / 3, message: L(T`Zuerst \(\ln\) anwenden: \(e^{-3t} = 0{,}05\).`, T`Apply \(\ln\) first: \(e^{-3t} = 0.05\).`) }
        ],
        explain: L(T`<p>\(t = \tfrac{-\ln 0{,}05}{3} \approx \tfrac{${tex(-ln(0.05), 3)}}{3} \approx ${tex(-ln(0.05) / 3, 3)}\) Minuten – rund eine Minute. Eine ganze Minute ohne Order wäre bei dieser Rate also schon recht ungewöhnlich.</p>`,
          T`<p>\(t = \tfrac{-\ln 0.05}{3} \approx \tfrac{${tex(-ln(0.05), 3)}}{3} \approx ${tex(-ln(0.05) / 3, 3)}\) minutes – about one minute. So a whole minute without an order would be quite unusual at this rate.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Auch andere Basen löst du mit \(\ln\). Für \(2^x = 100\) nimm \(\ln\) auf beiden Seiten; die Potenzregel liefert \(x \cdot \ln 2 = \ln 100\). Wie groß ist \(x\)?</p>`,
          T`<p>You can solve other bases with \(\ln\) too. For \(2^x = 100\), take \(\ln\) of both sides; the power rule gives \(x \cdot \ln 2 = \ln 100\). What is \(x\)?</p>`),
        answer: ln(100) / LN2,
        answerText: L('ln(100)/ln(2) ≈ 6,644', 'ln(100)/ln(2) ≈ 6.644'),
        percentHint: false,
        mistakes: [
          { value: 50, message: L('100 : 2 = 50 macht das Potenzieren nicht rückgängig.', '100 ÷ 2 = 50 does not undo the power.') },
          { value: ln(50), message: L(T`\(\tfrac{\ln 100}{\ln 2}\) ist nicht dasselbe wie \(\ln \tfrac{100}{2}\).`, T`\(\tfrac{\ln 100}{\ln 2}\) is not the same as \(\ln \tfrac{100}{2}\).`) },
          { value: ln(100) * LN2, message: L(T`Durch \(\ln 2\) teilen, nicht damit multiplizieren.`, T`Divide by \(\ln 2\), don’t multiply by it.`) }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\ln(2^x)\)?</p>`, T`<p>What is \(\ln(2^x)\)?</p>`),
          options: [{ value: 'factor', label: T`\(x \cdot \ln 2\)` }, { value: 'power', label: T`\((\ln 2)^x\)` }, { value: 'inside', label: T`\(\ln(2x)\)` }],
          answer: 'factor',
          explain: L('Potenzregel: Der Exponent wird zum Faktor.', 'Power rule: the exponent becomes a factor.')
        },
        explain: L(T`<p>\(x = \tfrac{\ln 100}{\ln 2} \approx \tfrac{${tex(ln(100), 3)}}{${tex(LN2, 3)}} \approx ${tex(ln(100) / LN2, 2)}\) – passt zu „zwischen 6 und 7“ aus Lektion 1.</p>`,
          T`<p>\(x = \tfrac{\ln 100}{\ln 2} \approx \tfrac{${tex(ln(100), 3)}}{${tex(LN2, 3)}} \approx ${tex(ln(100) / LN2, 2)}\) – which fits “between 6 and 7” from lesson 1.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Damit hast du eine Formel für jede Basis:</p>\[\log_a x = \frac{\ln x}{\ln a}.\]<p>Berechne \(\log_3 50\).</p>`,
          T`<p>This gives you a formula for any base:</p>\[\log_a x = \frac{\ln x}{\ln a}.\]<p>Work out \(\log_3 50\).</p>`),
        answer: ln(50) / ln(3),
        answerText: L('ln(50)/ln(3) ≈ 3,561', 'ln(50)/ln(3) ≈ 3.561'),
        percentHint: false,
        hint: L('Tippe ln(50)/ln(3).', 'Type ln(50)/ln(3).'),
        mistakes: [
          { value: ln(50 / 3), message: L(T`\(\tfrac{\ln 50}{\ln 3}\) ist nicht \(\ln \tfrac{50}{3}\).`, T`\(\tfrac{\ln 50}{\ln 3}\) is not \(\ln \tfrac{50}{3}\).`) },
          { value: 50 / 3, message: L('50 : 3 macht das Potenzieren nicht rückgängig.', '50 ÷ 3 does not undo the power.') }
        ],
        explain: L(T`<p>\(\log_3 50 = \tfrac{\ln 50}{\ln 3} \approx \tfrac{${tex(ln(50), 3)}}{${tex(ln(3), 3)}} \approx ${tex(ln(50) / ln(3), 2)}\). Plausibel: \(3^3 = 27 < 50 < 81 = 3^4\).</p>`,
          T`<p>\(\log_3 50 = \tfrac{\ln 50}{\ln 3} \approx \tfrac{${tex(ln(50), 3)}}{${tex(ln(3), 3)}} \approx ${tex(ln(50) / ln(3), 2)}\). Plausible: \(3^3 = 27 < 50 < 81 = 3^4\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Steht vor der e-Funktion ein Faktor, teilst du ihn zuerst weg. Löse \(10 \cdot e^{${tex(0.5)}\,t} = 80\).</p>`,
          T`<p>If there is a factor in front of the exponential, divide it away first. Solve \(10 \cdot e^{${tex(0.5)}\,t} = 80\).</p>`),
        answer: ln(8) / 0.5,
        answerText: L('ln(8)/0,5 ≈ 4,159', 'ln(8)/0.5 ≈ 4.159'),
        percentHint: false,
        mistakes: [
          { value: ln(80) / 0.5, message: L(T`Erst durch 10 teilen: \(e^{0{,}5t} = 8\).`, T`Divide by 10 first: \(e^{0.5t} = 8\).`) },
          { value: ln(8) * 0.5, message: L(T`Durch \(0{,}5\) teilen, nicht mit \(0{,}5\) multiplizieren.`, T`Divide by \(0.5\), don’t multiply by it.`) }
        ],
        scaffold: {
          body: L('<p>Was steht nach dem Teilen durch 10 da?</p>', '<p>What do you have after dividing by 10?</p>'),
          options: [
            { value: 'ok', label: T`\(e^{${tex(0.5)}\,t} = 8\)` },
            { value: 'exp', label: T`\(e^{${tex(0.05)}\,t} = 80\)` },
            { value: 'sub', label: T`\(e^{${tex(0.5)}\,t} = 70\)` }
          ],
          answer: 'ok',
          explain: L('Teilen betrifft nur den Faktor davor, nicht den Exponenten.', 'Dividing only affects the factor in front, not the exponent.')
        },
        explain: L(T`<p>\(e^{0{,}5t} = 8 \;\Rightarrow\; 0{,}5t = \ln 8 \;\Rightarrow\; t = \tfrac{\ln 8}{0{,}5} \approx ${tex(ln(8) / 0.5, 2)}\).</p>`,
          T`<p>\(e^{0.5t} = 8 \;\Rightarrow\; 0.5t = \ln 8 \;\Rightarrow\; t = \tfrac{\ln 8}{0.5} \approx ${tex(ln(8) / 0.5, 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Löse \(4 \cdot e^{-${tex(0.5)}\,t} = 1\).</p>`, T`<p>Solve \(4 \cdot e^{-${tex(0.5)}\,t} = 1\).</p>`),
        answer: -ln(0.25) / 0.5,
        answerText: L('−ln(0,25)/0,5 ≈ 2,773', '−ln(0.25)/0.5 ≈ 2.773'),
        percentHint: false,
        mistakes: [
          { value: ln(0.25) / 0.5, message: L(T`Achte auf das Vorzeichen: \(t = \tfrac{-\ln 0{,}25}{0{,}5}\) ist positiv.`, T`Watch the sign: \(t = \tfrac{-\ln 0.25}{0.5}\) is positive.`) },
          { value: -ln(0.25) * 0.5, message: L(T`Durch \(0{,}5\) teilen, nicht mit \(0{,}5\) multiplizieren.`, T`Divide by \(0.5\), don’t multiply by it.`) }
        ],
        explain: L(T`<p>\(e^{-0{,}5t} = \tfrac14 \;\Rightarrow\; t = \tfrac{-\ln 0{,}25}{0{,}5} = \tfrac{\ln 4}{0{,}5} \approx ${tex(-ln(0.25) / 0.5, 2)}\).</p>`,
          T`<p>\(e^{-0.5t} = \tfrac14 \;\Rightarrow\; t = \tfrac{-\ln 0.25}{0.5} = \tfrac{\ln 4}{0.5} \approx ${tex(-ln(0.25) / 0.5, 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Löse \(3^x = 20\).</p>`, T`<p>Solve \(3^x = 20\).</p>`),
        answer: ln(20) / ln(3),
        answerText: L('ln(20)/ln(3) ≈ 2,727', 'ln(20)/ln(3) ≈ 2.727'),
        percentHint: false,
        mistakes: [
          { value: 20 / 3, message: L('20 : 3 macht das Potenzieren nicht rückgängig – nimm den Logarithmus.', '20 ÷ 3 does not undo the power – take the logarithm.') },
          { value: ln(20 / 3), message: L(T`\(\tfrac{\ln 20}{\ln 3}\) ist nicht \(\ln \tfrac{20}{3}\).`, T`\(\tfrac{\ln 20}{\ln 3}\) is not \(\ln \tfrac{20}{3}\).`) }
        ],
        explain: L(T`<p>\(x = \tfrac{\ln 20}{\ln 3} \approx \tfrac{${tex(ln(20), 3)}}{${tex(ln(3), 3)}} \approx ${tex(ln(20) / ln(3), 2)}\). Plausibel: \(3^2 = 9 < 20 < 27 = 3^3\).</p>`,
          T`<p>\(x = \tfrac{\ln 20}{\ln 3} \approx \tfrac{${tex(ln(20), 3)}}{${tex(ln(3), 3)}} \approx ${tex(ln(20) / ln(3), 2)}\). Plausible: \(3^2 = 9 < 20 < 27 = 3^3\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  const WAIT_RATE = 2;

  SL.registerCardLesson({
    id: 'wz2-halbwertszeit',
    area: AREA,
    level: 2,
    order: 5,
    title: L('Halbwertszeiten', 'Half-lives'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Dein Körper baut Koffein so ab, dass nach etwa 5 Stunden nur noch die Hälfte übrig ist. Du trinkst um 16 Uhr einen Kaffee mit 100 mg Koffein. Wie viel ist um 2 Uhr nachts, also 10 Stunden später, noch übrig?</p>',
          '<p>Your body breaks down caffeine so that after about 5 hours only half is left. You drink a coffee with 100 mg of caffeine at 4 pm. How much is left at 2 am, 10 hours later?</p>'),
        options: [
          { value: 'none', label: L('nichts mehr', 'nothing'), why: L('Viele denken: zweimal die Hälfte = alles. Aber die zweite Halbierung halbiert nur noch den Rest.', 'Many people think: half twice = everything. But the second halving only halves what is left.') },
          { value: 'quarter', label: '25 mg', why: L('Genau so funktioniert es.', 'That’s exactly how it works.') },
          { value: 'half', label: '50 mg', why: L('Das ist der Stand nach 5 Stunden – danach geht der Abbau weiter.', 'That’s the amount after 5 hours – the breakdown carries on after that.') }
        ],
        explain: L('<p>Nach 5 Stunden: 50 mg. In den nächsten 5 Stunden halbiert sich der Rest noch einmal: 25 mg. Es bleibt immer ein Rest – er wird nur immer kleiner.</p>',
          '<p>After 5 hours: 50 mg. Over the next 5 hours the rest halves again: 25 mg. There is always something left – it just keeps getting smaller.</p>')
      },
      {
        type: 'number',
        given: L('Um 16 Uhr ein Kaffee mit 100 mg Koffein; etwa alle 5 Stunden halbiert sich das Koffein, das noch im Blut ist.',
          'A coffee with 100 mg of caffeine at 4 pm; about every 5 hours, the caffeine still in the blood halves.'),
        body: L('<p>Wie viel Koffein ist nach 15 Stunden, also um 7 Uhr morgens, noch übrig?</p>', '<p>How much caffeine is left after 15 hours, at 7 am?</p>'),
        answer: 100 / 8,
        percentHint: false,
        unit: 'mg',
        hint: L('15 Stunden sind drei Halbierungen.', '15 hours are three halvings.'),
        mistakes: [
          { value: 25, message: L('Das ist der Stand nach 10 Stunden. Nach 15 Stunden kommt eine dritte Halbierung dazu.', 'That is the amount after 10 hours. After 15 hours there is a third halving.') },
          { value: 100 / 3, message: L(T`Drei Halbierungen teilen durch \(2 \cdot 2 \cdot 2 = 8\), nicht durch 3.`, T`Three halvings divide by \(2 \cdot 2 \cdot 2 = 8\), not by 3.`) }
        ],
        explain: L(T`<p>Drei Halbierungen: \(100 \cdot \tfrac12 \cdot \tfrac12 \cdot \tfrac12 = \tfrac{100}{8} = ${tex(100 / 8)}\) mg.</p>`,
          T`<p>Three halvings: \(100 \cdot \tfrac12 \cdot \tfrac12 \cdot \tfrac12 = \tfrac{100}{8} = ${tex(100 / 8)}\) mg.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Zeit, nach der nur noch die Hälfte übrig ist, heißt <strong>Halbwertszeit</strong> \(t_{1/2}\). Für den Zerfall \(e^{-\lambda t}\) löst du \(e^{-\lambda t} = \tfrac12\) mit der Formel \(t = \tfrac{-\ln p}{\lambda}\) aus Lektion 4. Was kommt heraus?</p>`,
          T`<p>The time after which only half is left is called the <strong>half-life</strong> \(t_{1/2}\). For the decay \(e^{-\lambda t}\) you solve \(e^{-\lambda t} = \tfrac12\) with the formula \(t = \tfrac{-\ln p}{\lambda}\) from lesson 4. What comes out?</p>`),
        options: [
          { value: 'ln2', label: T`\(\dfrac{\ln 2}{\lambda}\)` },
          { value: 'half', label: T`\(\dfrac{1}{2\lambda}\)`, why: L(T`Das \(\ln\) verschwindet nicht: \(-\ln \tfrac12 = \ln 2 \approx ${tex(LN2, 3)}\), nicht \(\tfrac12\).`, T`The \(\ln\) does not disappear: \(-\ln \tfrac12 = \ln 2 \approx ${tex(LN2, 3)}\), not \(\tfrac12\).`) },
          { value: 'inv', label: T`\(\dfrac{\lambda}{\ln 2}\)`, why: L(T`\(\lambda\) steht im Nenner: Schnellerer Zerfall heißt kürzere Halbwertszeit.`, T`\(\lambda\) belongs in the denominator: faster decay means a shorter half-life.`) }
        ],
        answer: 'ln2',
        layout: 'grid',
        explain: L(T`<p>\(-\ln \tfrac12 = \ln 2\) (Kehrwertregel), also</p>\[t_{1/2} = \frac{\ln 2}{\lambda} \approx \frac{${tex(LN2, 3)}}{\lambda}.\]`,
          T`<p>\(-\ln \tfrac12 = \ln 2\) (reciprocal rule), so</p>\[t_{1/2} = \frac{\ln 2}{\lambda} \approx \frac{${tex(LN2, 3)}}{\lambda}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Stoff zerfällt mit \(\lambda = ${tex(0.1)}\) pro Tag. Wie groß ist seine Halbwertszeit?</p>`, T`<p>A substance decays with \(\lambda = ${tex(0.1)}\) per day. What is its half-life?</p>`),
        answer: LN2 / 0.1,
        answerText: L('ln(2)/0,1 ≈ 6,93 Tage', 'ln(2)/0.1 ≈ 6.93 days'),
        percentHint: false,
        unit: L('Tage', 'days'),
        mistakes: [
          { value: 1 / 0.1, message: L(T`\(\tfrac{1}{\lambda} = 10\) ist nicht die Halbwertszeit – es fehlt der Faktor \(\ln 2 \approx 0{,}693\).`, T`\(\tfrac{1}{\lambda} = 10\) is not the half-life – the factor \(\ln 2 \approx 0.693\) is missing.`) },
          { value: 0.5 / 0.1, message: L(T`\(-\ln \tfrac12\) ist \(\ln 2 \approx 0{,}693\), nicht \(\tfrac12\).`, T`\(-\ln \tfrac12\) is \(\ln 2 \approx 0.693\), not \(\tfrac12\).`) },
          { value: LN2 * 0.1, message: L('Durch λ teilen, nicht mit λ multiplizieren.', 'Divide by λ, don’t multiply by it.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(\ln 2\) ungefähr?</p>`, T`<p>Roughly how big is \(\ln 2\)?</p>`),
          options: [{ value: 'a', label: T`\(${tex(0.5)}\)` }, { value: 'b', label: T`\(${tex(LN2, 3)}\)` }, { value: 'c', label: '2' }],
          answer: 'b',
          explain: L(T`\(\ln 2 \approx ${tex(LN2, 3)}\), also \(t_{1/2} \approx \tfrac{${tex(LN2, 3)}}{${tex(0.1)}}\).`, T`\(\ln 2 \approx ${tex(LN2, 3)}\), so \(t_{1/2} \approx \tfrac{${tex(LN2, 3)}}{${tex(0.1)}}\).`)
        },
        explain: L(T`<p>\(t_{1/2} = \tfrac{\ln 2}{${tex(0.1)}} \approx ${tex(LN2 / 0.1, 2)}\) Tage.</p>`, T`<p>\(t_{1/2} = \tfrac{\ln 2}{${tex(0.1)}} \approx ${tex(LN2 / 0.1, 2)}\) days.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Hängt die Halbwertszeit von der Anfangsmenge ab? Verändere die Anfangsmenge im Bild und beobachte die grünen Linien.</p>',
          '<p>Does the half-life depend on the starting amount? Change the starting amount in the picture and watch the green lines.</p>'),
        widget: halfLifeExplorer,
        options: [
          { value: 'no', label: L('Nein', 'No') },
          { value: 'longer', label: L('Ja – mehr Stoff braucht länger', 'Yes – more substance takes longer'), why: L('Von mehr Stoff zerfällt auch mehr pro Stunde: Halbiert wird immer, was gerade da ist.', 'More substance also means more decays per hour: what halves is always whatever is there right now.') },
          { value: 'shorter', label: L('Ja – mehr Stoff halbiert sich schneller', 'Yes – more substance halves faster'), why: L(T`In \(t_{1/2} = \tfrac{\ln 2}{\lambda}\) kommt die Anfangsmenge gar nicht vor.`, T`The starting amount does not even appear in \(t_{1/2} = \tfrac{\ln 2}{\lambda}\).`) }
        ],
        answer: 'no',
        explain: L(T`<p>\(t_{1/2} = \tfrac{\ln 2}{\lambda}\) hängt nur von \(\lambda\) ab. Ob 100 mg oder 20 mg: Nach jeder Halbwertszeit ist die Hälfte des Restes weg.</p>`,
          T`<p>\(t_{1/2} = \tfrac{\ln 2}{\lambda}\) depends only on \(\lambda\). Whether 100 mg or 20 mg: after each half-life, half of what remains is gone.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Rückwärts: Ein Medikament hat eine Halbwertszeit von 8 Stunden. Wie groß ist \(\lambda\) pro Stunde?</p>`,
          T`<p>Backwards: a drug has a half-life of 8 hours. What is \(\lambda\) per hour?</p>`),
        answer: LN2 / 8,
        answerText: L('ln(2)/8 ≈ 0,0866', 'ln(2)/8 ≈ 0.0866'),
        percentHint: false,
        unit: L('pro Stunde', 'per hour'),
        mistakes: [
          { value: 1 / 8, message: L(T`Es fehlt der Faktor \(\ln 2\): \(\lambda = \tfrac{\ln 2}{t_{1/2}}\).`, T`The factor \(\ln 2\) is missing: \(\lambda = \tfrac{\ln 2}{t_{1/2}}\).`) },
          { value: 8 / LN2, message: L('Umgekehrt: ln 2 steht oben, die Halbwertszeit unten.', 'The other way round: ln 2 goes on top, the half-life below.') },
          { value: 8 * LN2, message: L('Durch die Halbwertszeit teilen, nicht mit ihr multiplizieren.', 'Divide by the half-life, don’t multiply by it.') }
        ],
        scaffold: {
          body: L(T`<p>Stelle \(t_{1/2} = \tfrac{\ln 2}{\lambda}\) nach \(\lambda\) um. Was kommt heraus?</p>`, T`<p>Rearrange \(t_{1/2} = \tfrac{\ln 2}{\lambda}\) for \(\lambda\). What do you get?</p>`),
          options: [{ value: 'ok', label: T`\(\lambda = \tfrac{\ln 2}{t_{1/2}}\)` }, { value: 'inv', label: T`\(\lambda = \tfrac{t_{1/2}}{\ln 2}\)` }, { value: 'mul', label: T`\(\lambda = t_{1/2} \cdot \ln 2\)` }],
          answer: 'ok',
          explain: L(T`Mit \(\lambda\) multiplizieren und durch \(t_{1/2}\) teilen.`, T`Multiply by \(\lambda\) and divide by \(t_{1/2}\).`)
        },
        explain: L(T`<p>\(\lambda = \tfrac{\ln 2}{t_{1/2}} = \tfrac{${tex(LN2, 3)}}{8} \approx ${tex(LN2 / 8, 4)}\) pro Stunde.</p>`, T`<p>\(\lambda = \tfrac{\ln 2}{t_{1/2}} = \tfrac{${tex(LN2, 3)}}{8} \approx ${tex(LN2 / 8, 4)}\) per hour.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dasselbe gilt fürs Wachstum: Ein Kapital wächst wie \(e^{${tex(0.05)}\,t}\) (\(t\) in Jahren). Nach wie vielen Jahren hat es sich verdoppelt? Löse \(e^{${tex(0.05)}\,t} = 2\).</p>`,
          T`<p>The same works for growth: some capital grows like \(e^{${tex(0.05)}\,t}\) (\(t\) in years). After how many years has it doubled? Solve \(e^{${tex(0.05)}\,t} = 2\).</p>`),
        answer: LN2 / 0.05,
        answerText: L('ln(2)/0,05 ≈ 13,9', 'ln(2)/0.05 ≈ 13.9'),
        percentHint: false,
        unit: L('Jahre', 'years'),
        mistakes: [
          { value: 1 / 0.05, message: L(T`\(\tfrac{1}{0{,}05} = 20\) – es fehlt der Faktor \(\ln 2\).`, T`\(\tfrac{1}{0.05} = 20\) – the factor \(\ln 2\) is missing.`) },
          { value: LN2 * 0.05, message: L('Durch 0,05 teilen, nicht damit multiplizieren.', 'Divide by 0.05, don’t multiply by it.') }
        ],
        explain: L(T`<p>\(t = \tfrac{\ln 2}{${tex(0.05)}} \approx ${tex(LN2 / 0.05, 1)}\) Jahre. Das ist die <strong>Verdopplungszeit</strong> – das Gegenstück zur Halbwertszeit.</p>`,
          T`<p>\(t = \tfrac{\ln 2}{${tex(0.05)}} \approx ${tex(LN2 / 0.05, 1)}\) years. This is the <strong>doubling time</strong> – the counterpart of the half-life.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Weil \(\ln 2 \approx 0{,}69\), gibt es eine Faustregel, die <strong>70er-Regel</strong>: Verdopplungszeit \(\approx \tfrac{70}{\text{Wachstum in \%}}\). Etwa wie viele Jahre braucht ein Kapital, das jährlich um 7 % wächst, um sich zu verdoppeln?</p>`,
          T`<p>Because \(\ln 2 \approx 0.69\), there is a handy shortcut, the <strong>rule of 70</strong>: doubling time \(\approx \tfrac{70}{\text{growth rate in \%}}\). Roughly how many years does capital growing by 7% a year take to double?</p>`),
        options: [
          { value: 5, label: '5', why: L('70 : 7 = 10, nicht 5.', '70 ÷ 7 = 10, not 5.') },
          { value: 10, label: '10' },
          { value: 14, label: '14', why: L('Das wäre die Faustregel bei 5 % Wachstum.', 'That would be the shortcut for 5% growth.') },
          { value: 49, label: '49', why: L('Teilen, nicht multiplizieren: 70 : 7.', 'Divide, don’t multiply: 70 ÷ 7.') }
        ],
        answer: 10,
        layout: 'grid',
        explain: L(T`<p>\(70 : 7 = 10\) Jahre. Exakt mit jährlichem Zins: \(1{,}07^x = 2 \Rightarrow x = \tfrac{\ln 2}{\ln 1{,}07} \approx ${tex(LN2 / ln(1.07), 2)}\). Die Faustregel liegt sehr nah dran.</p>`,
          T`<p>\(70 \div 7 = 10\) years. Exactly, with yearly interest: \(1.07^x = 2 \Rightarrow x = \tfrac{\ln 2}{\ln 1.07} \approx ${tex(LN2 / ln(1.07), 2)}\). The shortcut is very close.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Zurück zum Orderbuch: Orders kommen mit \(\lambda = ${WAIT_RATE}\) pro Minute. Die Wahrscheinlichkeit, nach \(t\) Minuten noch zu warten, ist \(e^{-${WAIT_RATE}t}\) – ein Zerfall mit Halbwertszeit \(\tfrac{\ln 2}{${WAIT_RATE}} \approx ${tex(LN2 / WAIT_RATE, 2)}\) Minuten. Simuliere mindestens 500 Wartezeiten.</p>`,
          T`<p>Back to the order book: orders arrive at \(\lambda = ${WAIT_RATE}\) per minute. The probability of still waiting after \(t\) minutes is \(e^{-${WAIT_RATE}t}\) – a decay with half-life \(\tfrac{\ln 2}{${WAIT_RATE}} \approx ${tex(LN2 / WAIT_RATE, 2)}\) minutes. Simulate at least 500 waiting times.</p>`),
        widget: (el, api) => waitSim(el, api, { rate: WAIT_RATE, target: 500 }),
        explain: L(T`<p>Die orange Linie markiert \(\tfrac{\ln 2}{\lambda} \approx ${tex(LN2 / WAIT_RATE, 2)}\) Minuten. Achte auf den Anteil der grünen Balken links davon.</p>`,
          T`<p>The orange line marks \(\tfrac{\ln 2}{\lambda} \approx ${tex(LN2 / WAIT_RATE, 2)}\) minutes. Look at the share of green bars to its left.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simuliert wurden mindestens 500 Wartezeiten auf die nächste Order; Orders kommen mit \(\lambda = ${WAIT_RATE}\) pro Minute, die Wahrscheinlichkeit, nach \(t\) Minuten noch zu warten, ist \(e^{-${WAIT_RATE}t}\).`,
          T`At least 500 waiting times for the next order were simulated; orders arrive at \(\lambda = ${WAIT_RATE}\) per minute, and the probability of still waiting after \(t\) minutes is \(e^{-${WAIT_RATE}t}\).`),
        body: L(T`<p>Welcher Anteil der simulierten Wartezeiten war kürzer als \(\tfrac{\ln 2}{\lambda} \approx ${tex(LN2 / WAIT_RATE, 2)}\) Minuten?</p>`,
          T`<p>What share of the simulated waiting times was shorter than \(\tfrac{\ln 2}{\lambda} \approx ${tex(LN2 / WAIT_RATE, 2)}\) minutes?</p>`),
        options: [
          { value: 'thirtyfive', label: L('etwa 35 %', 'about 35%'), why: L(T`\(${tex(LN2 / WAIT_RATE, 2)}\) ist die Zeit in Minuten, nicht der Anteil. Schau auf die Statistik unter dem Bild.`, T`\(${tex(LN2 / WAIT_RATE, 2)}\) is the time in minutes, not the share. Look at the statistics below the chart.`) },
          { value: 'half', label: L('etwa 50 %', 'about 50%') },
          { value: 'most', label: L('fast alle', 'almost all'), why: L('Rechts der Linie liegen viele längere Wartezeiten – schau noch einmal auf die Statistik.', 'There are many longer waits to the right of the line – look at the statistics again.') }
        ],
        answer: 'half',
        explain: L(T`<p>Etwa die Hälfte, denn \(P(\text{noch warten nach } t_{1/2}) = e^{-\lambda t_{1/2}} = \tfrac12\). Die Zeit, die alle Wartezeiten in zwei gleich große Hälften teilt, heißt <strong>Median</strong>. Für Orders mit Rate \(\lambda\) ist er \(\tfrac{\ln 2}{\lambda}\): Die Hälfte kommt früher, die Hälfte später.</p>`,
          T`<p>About half, because \(P(\text{still waiting after } t_{1/2}) = e^{-\lambda t_{1/2}} = \tfrac12\). The time that splits all waiting times into two equal halves is called the <strong>median</strong>. For orders with rate \(\lambda\) it is \(\tfrac{\ln 2}{\lambda}\): half of them come sooner, half later.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Auf einem anderen Markt kommen Orders mit \(\lambda = 4\) pro Minute. Wie lang ist die mediane Wartezeit auf die nächste Order <strong>in Sekunden</strong>?</p>`,
          T`<p>In a different market, orders arrive at \(\lambda = 4\) per minute. What is the median waiting time for the next order <strong>in seconds</strong>?</p>`),
        answer: (60 * LN2) / 4,
        answerText: L('60 · ln(2)/4 ≈ 10,4 s', '60 · ln(2)/4 ≈ 10.4 s'),
        percentHint: false,
        unit: L('Sekunden', 'seconds'),
        mistakes: [
          { value: LN2 / 4, message: L('Das ist die Zeit in Minuten. Gefragt sind Sekunden.', 'That is the time in minutes. The question asks for seconds.') },
          { value: 60 / 4, message: L(T`\(\tfrac{60}{4} = 15\) s – es fehlt der Faktor \(\ln 2\).`, T`\(\tfrac{60}{4} = 15\) s – the factor \(\ln 2\) is missing.`) }
        ],
        explain: L(T`<p>\(t_{1/2} = \tfrac{\ln 2}{4} \approx ${tex(LN2 / 4, 3)}\) Minuten \(\approx ${tex(LN2 / 4, 3)} \cdot 60 \approx ${tex((60 * LN2) / 4, 1)}\) Sekunden.</p>`,
          T`<p>\(t_{1/2} = \tfrac{\ln 2}{4} \approx ${tex(LN2 / 4, 3)}\) minutes \(\approx ${tex(LN2 / 4, 3)} \cdot 60 \approx ${tex((60 * LN2) / 4, 1)}\) seconds.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Die Menge eines Stoffes fällt in 12 Stunden von 80 g auf 10 g. Wie groß ist seine Halbwertszeit?</p>',
          '<p>The amount of a substance falls from 80 g to 10 g in 12 hours. What is its half-life?</p>'),
        answer: 4,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: L('Stunden', 'hours'),
        mistakes: [
          { value: 12 / 8, message: L(T`\(80 : 10 = 8\) ist der Faktor – das sind aber nur \(\log_2 8 = 3\) Halbierungen.`, T`\(80 \div 10 = 8\) is the factor – but that is only \(\log_2 8 = 3\) halvings.`) },
          { value: 6, message: L('Von 80 auf 10 g sind es drei Halbierungen, nicht zwei.', 'From 80 g to 10 g takes three halvings, not two.') }
        ],
        explain: L(T`<p>\(80 \to 40 \to 20 \to 10\): drei Halbierungen, denn \(\log_2 8 = 3\). Also \(t_{1/2} = \tfrac{12}{3} = 4\) Stunden.</p>`,
          T`<p>\(80 \to 40 \to 20 \to 10\): three halvings, because \(\log_2 8 = 3\). So \(t_{1/2} = \tfrac{12}{3} = 4\) hours.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  function logOfPower(rng) {
    const base = rng.pick([2, 3, 4, 5, 10]);
    const k = rng.int(2, { 2: 10, 3: 5, 4: 5, 5: 4, 10: 6 }[base]);
    const x = Math.pow(base, k);
    const X = texInt(x);
    return {
      prompt: L(T`<p>Wie groß ist \(\log_{${base}} ${X}\)?</p>`, T`<p>What is \(\log_{${base}} ${X}\)?</p>`),
      answer: k,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Wie oft musst du 1 mit ${base} multiplizieren, um \(${X}\) zu erhalten?`, T`How many times must you multiply 1 by ${base} to get \(${X}\)?`)],
      solution: L(T`\(${base}^{${k}} = ${X}\), also \(\log_{${base}} ${X} = ${k}\).`, T`\(${base}^{${k}} = ${X}\), so \(\log_{${base}} ${X} = ${k}\).`),
      mistakes: keep([{ value: x / base, message: L('Das ist eine Division durch die Basis. Der Logarithmus zählt, wie oft die Basis als Faktor vorkommt.', 'That is a division by the base. The logarithm counts how many times the base appears as a factor.') }], k)
    };
  }

  function lnBasics(rng) {
    const kind = rng.pick(['pow', 'inv', 'one', 'e', 'expln']);
    const k = rng.int(2, 7);
    let q;
    let answer;
    let solution;
    let mistake;
    if (kind === 'pow') {
      const y = rng.bernoulli(0.5) ? -k : k;
      q = T`\ln\left(e^{${y}}\right)`;
      answer = y;
      solution = L(T`\(\ln\) holt den Exponenten zurück: \(\ln(e^{${y}}) = ${y}\).`, T`\(\ln\) recovers the exponent: \(\ln(e^{${y}}) = ${y}\).`);
      mistake = { value: Math.exp(y), message: L('Das ist die Potenz selbst. Gesucht ist ihr Logarithmus.', 'That is the power itself. You are looking for its logarithm.') };
    } else if (kind === 'inv') {
      q = T`\ln \tfrac{1}{e^{${k}}}`;
      answer = -k;
      solution = T`\(\ln \tfrac{1}{e^{${k}}} = -\ln(e^{${k}}) = -${k}\).`;
      mistake = { value: k, message: L('Achte auf das Vorzeichen: Der Kehrwert dreht das Vorzeichen des Logarithmus um.', 'Watch the sign: taking the reciprocal flips the sign of the logarithm.') };
    } else if (kind === 'one') {
      q = T`\ln 1`;
      answer = 0;
      solution = L(T`\(e^0 = 1\), also \(\ln 1 = 0\).`, T`\(e^0 = 1\), so \(\ln 1 = 0\).`);
      mistake = { value: 1, message: L(T`\(e^1 = e\), nicht 1. Für 1 braucht man den Exponenten 0.`, T`\(e^1 = e\), not 1. To get 1 you need the exponent 0.`) };
    } else if (kind === 'e') {
      q = T`\ln e`;
      answer = 1;
      solution = L(T`\(e^1 = e\), also \(\ln e = 1\).`, T`\(e^1 = e\), so \(\ln e = 1\).`);
      mistake = { value: Math.E, message: L(T`Das ist \(e\) selbst. Gesucht ist der Exponent, der \(e\) ergibt.`, T`That is \(e\) itself. You are looking for the exponent that gives \(e\).`) };
    } else {
      const c = rng.pick([3, 5, 7, 12, 20]);
      q = T`e^{\ln ${c}}`;
      answer = c;
      solution = L(T`\(e\) hoch und \(\ln\) heben sich auf: \(e^{\ln ${c}} = ${c}\).`, T`Raising \(e\) to a power and \(\ln\) cancel: \(e^{\ln ${c}} = ${c}\).`);
      mistake = { value: ln(c), message: L(T`Das ist \(\ln ${c}\). Die Potenz von \(e\) macht den Logarithmus wieder rückgängig.`, T`That is \(\ln ${c}\). Raising \(e\) to that power undoes the logarithm again.`) };
    }
    return {
      prompt: L(T`<p>Wie groß ist \(${q}\)?</p>`, T`<p>What is \(${q}\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`\(\ln x = y\) heißt \(e^y = x\).`, T`\(\ln x = y\) means \(e^y = x\).`)],
      solution,
      mistakes: keep([mistake], answer)
    };
  }

  function solveExp(rng) {
    const c = rng.pick([2, 4, 5, 6, 8, 10, 20, 50, 0.5, 0.2, 0.1]);
    const answer = ln(c);
    const mistakes = [
      { value: c / Math.E, message: L('Durch e teilen macht das Potenzieren nicht rückgängig – nimm den Logarithmus.', 'Dividing by e does not undo the power – take the logarithm.') },
      { value: lg(c), message: L(T`Das ist \(\log_{10}\). Die Basis ist hier \(e\), also \(\ln\).`, T`That is \(\log_{10}\). Here the base is \(e\), so use \(\ln\).`) }
    ];
    if (c < 1) mistakes.push({ value: -answer, message: L('Die Zahl liegt unter 1 – ihr Logarithmus ist negativ.', 'The number is below 1 – its logarithm is negative.') });
    return {
      prompt: L(T`<p>Löse \(e^x = ${tex(c)}\).</p>`, T`<p>Solve \(e^x = ${tex(c)}\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Wende \(\ln\) auf beide Seiten an.`, T`Apply \(\ln\) to both sides.`)],
      solution: T`\(x = \ln ${tex(c)} \approx ${tex(answer, 4)}\).` + (c < 1
        ? L(' Negativ, weil die Zahl unter 1 liegt.', ' Negative, because the number is below 1.')
        : ''),
      mistakes: keep(mistakes, answer)
    };
  }

  function halvings(rng) {
    const start = rng.pick([40, 80, 120, 160, 200, 240, 320]);
    const half = rng.pick([2, 3, 4, 5, 6, 8]);
    const n = rng.int(2, 4);
    const t = n * half;
    const answer = start / Math.pow(2, n);
    return {
      prompt: L('<p>Ein Medikament hat eine Halbwertszeit von ' + half + ' Stunden. Am Anfang sind ' + start + ' mg im Blut. Wie viel ist nach ' + t + ' Stunden noch übrig?</p>',
        '<p>A drug has a half-life of ' + half + ' hours. At the start there are ' + start + ' mg in the blood. How much is left after ' + t + ' hours?</p>'),
      answer,
      percentHint: false,
      unit: 'mg',
      hints: [L('Wie viele Halbwertszeiten sind ' + t + ' Stunden?', 'How many half-lives are ' + t + ' hours?')],
      solution: L(T`\(${t} : ${half} = ${n}\) Halbwertszeiten: \(${start} \cdot \left(\tfrac12\right)^{${n}} = ${tex(answer, 2)}\) mg.`,
        T`\(${t} \div ${half} = ${n}\) half-lives: \(${start} \cdot \left(\tfrac12\right)^{${n}} = ${tex(answer, 2)}\) mg.`),
      mistakes: keep([
        { value: Math.max(0, start - (n * start) / 2), message: L('Jede Halbierung halbiert den Rest, nicht die Anfangsmenge.', 'Each halving halves what is left, not the starting amount.') },
        { value: start / (2 * n), message: L(T`Nach \(n\) Halbwertszeiten teilt man durch \(2^n\), nicht durch \(2n\).`, T`After \(n\) half-lives you divide by \(2^n\), not by \(2n\).`) }
      ], answer)
    };
  }

  function lnSign(rng) {
    const x = rng.pick([0.05, 0.3, 0.5, 0.9, 1, 1.2, 2, 7, 100]);
    const answer = x < 1 ? 'neg' : x > 1 ? 'pos' : 'zero';
    return {
      type: 'choice',
      prompt: L(T`<p>Ist \(\ln ${tex(x)}\) positiv, negativ oder null?</p>`, T`<p>Is \(\ln ${tex(x)}\) positive, negative or zero?</p>`),
      options: [
        { value: 'pos', label: L('positiv', 'positive'), why: L(T`Positiv ist \(\ln x\) nur für \(x > 1\).`, T`\(\ln x\) is positive only for \(x > 1\).`) },
        { value: 'neg', label: L('negativ', 'negative'), why: L(T`Negativ ist \(\ln x\) nur für \(0 < x < 1\).`, T`\(\ln x\) is negative only for \(0 < x < 1\).`) },
        { value: 'zero', label: L('null', 'zero'), why: L(T`Null ist \(\ln x\) nur für \(x = 1\).`, T`\(\ln x\) is zero only for \(x = 1\).`) }
      ],
      answer,
      hints: [L(T`Vergleiche die Zahl mit 1: \(e^0 = 1\).`, T`Compare the number with 1: \(e^0 = 1\).`)],
      solution: (x === 1 ? T`\(\ln 1 = 0\). ` : T`\(\ln ${tex(x)} \approx ${tex(ln(x), 3)}\). `) + L(T`Für \(x < 1\) negativ, für \(x = 1\) null, für \(x > 1\) positiv.`, T`Negative for \(x < 1\), zero for \(x = 1\), positive for \(x > 1\).`)
    };
  }

  // [x, power of 2, power of 3, power of 10, factorisation, kind of typical mistake]
  const LG_CASES = [
    [6, 1, 1, 0, T`2 \cdot 3`, 'mult'],
    [12, 2, 1, 0, T`2^2 \cdot 3`, 'mult'],
    [18, 1, 2, 0, T`2 \cdot 3^2`, 'mult'],
    [24, 3, 1, 0, T`2^3 \cdot 3`, 'mult'],
    [36, 2, 2, 0, T`2^2 \cdot 3^2`, 'mult'],
    [16, 4, 0, 0, T`2^4`, 'pow'],
    [27, 0, 3, 0, T`3^3`, 'pow'],
    [60, 1, 1, 1, T`2 \cdot 3 \cdot 10`, 'mult'],
    [200, 1, 0, 2, T`2 \cdot 10^2`, 'mult'],
    [1.5, -1, 1, 0, T`\tfrac{3}{2}`, 'div'],
    [4.5, -1, 2, 0, T`\tfrac{3^2}{2}`, 'div'],
    [5, -1, 0, 1, T`\tfrac{10}{2}`, 'add'],
    [0.5, -1, 0, 0, T`\tfrac{1}{2}`, 'sign']
  ];

  function lgRules(rng) {
    const [x, a, b, c, factor, kind] = rng.pick(LG_CASES);
    const answer = lg(x);
    const approx = a * LG2 + b * LG3 + c;
    const parts = [[a, T`\log_{10} 2`, LG2], [b, T`\log_{10} 3`, LG3], [c, T`\log_{10} 10`, 1]].filter((p) => p[0] !== 0).sort((p, q) => q[0] - p[0]);
    let sym = '';
    let vals = '';
    parts.forEach(([k, s, v], i) => {
      const sign = i === 0 ? (k < 0 ? '-' : '') : (k < 0 ? ' - ' : ' + ');
      const mag = Math.abs(k);
      sym += sign + (mag === 1 ? '' : mag + ' ') + s;
      vals += sign + (mag === 1 ? '' : mag + ' \\cdot ') + tex(v, 3);
    });
    const pos = parts.filter((p) => p[0] > 0);
    const neg = parts.filter((p) => p[0] < 0);
    const sumOf = (list) => list.reduce((s, p) => s + Math.abs(p[0]) * p[2], 0);
    const mistake = {
      mult: { value: Math.pow(LG2, Math.max(a, 0)) * Math.pow(LG3, Math.max(b, 0)) * (c ? c : 1), message: L('Die Logarithmen der Faktoren werden addiert, nicht multipliziert.', 'The logarithms of the factors are added, not multiplied.') },
      pow: { value: a ? Math.pow(LG2, a) : Math.pow(LG3, b), message: L('Der Exponent wird zum Faktor, nicht zur Potenz.', 'The exponent becomes a factor, not a power.') },
      div: { value: sumOf(pos) / sumOf(neg), message: L(T`\(\log \tfrac{x}{y}\) ist nicht \(\tfrac{\log x}{\log y}\) – ein Quotient wird zur Differenz.`, T`\(\log \tfrac{x}{y}\) is not \(\tfrac{\log x}{\log y}\) – a quotient becomes a difference.`) },
      add: { value: sumOf(pos) + sumOf(neg), message: L('Bei einem Quotienten wird subtrahiert, nicht addiert.', 'For a quotient you subtract, not add.') },
      sign: { value: -answer, message: L('Achte auf das Vorzeichen: Zahlen unter 1 haben negative Logarithmen.', 'Watch the sign: numbers below 1 have negative logarithms.') }
    }[kind];
    return {
      prompt: L(T`<p>Es ist \(\log_{10} 2 \approx ${tex(LG2, 3)}\) und \(\log_{10} 3 \approx ${tex(LG3, 3)}\). Berechne damit \(\log_{10} ${tex(x)}\).</p>`,
        T`<p>You know \(\log_{10} 2 \approx ${tex(LG2, 3)}\) and \(\log_{10} 3 \approx ${tex(LG3, 3)}\). Use them to work out \(\log_{10} ${tex(x)}\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Zerlege: \(${tex(x)} = ${factor}\).`, T`Break it down: \(${tex(x)} = ${factor}\).`),
        L('Produkte werden zu Summen, Quotienten zu Differenzen, Exponenten zu Faktoren.', 'Products become sums, quotients become differences, exponents become factors.')],
      solution: L(T`\(${tex(x)} = ${factor}\), also \(\log_{10} ${tex(x)} = ${sym} \approx ${vals} = ${tex(approx, 3)}\).`,
        T`\(${tex(x)} = ${factor}\), so \(\log_{10} ${tex(x)} = ${sym} \approx ${vals} = ${tex(approx, 3)}\).`),
      mistakes: keep([mistake], answer)
    };
  }

  function solveDecay(rng) {
    const lam = rng.pick([0.2, 0.4, 0.5, 1.5, 2, 3, 4]);
    const p = rng.pick([0.05, 0.1, 0.2, 0.25, 0.4, 0.5, 0.8]);
    const answer = -ln(p) / lam;
    return {
      prompt: L(T`<p>Löse \(e^{-${tex(lam)}\,t} = ${tex(p)}\) nach \(t\) auf.</p>`, T`<p>Solve \(e^{-${tex(lam)}\,t} = ${tex(p)}\) for \(t\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Wende \(\ln\) auf beide Seiten an.`, T`Apply \(\ln\) to both sides.`),
        L(T`Aus \(-${tex(lam)}\,t = \ln ${tex(p)}\) folgt: durch \(-${tex(lam)}\) teilen.`, T`From \(-${tex(lam)}\,t = \ln ${tex(p)}\): divide by \(-${tex(lam)}\).`)],
      solution: T`\(t = \dfrac{-\ln ${tex(p)}}{${tex(lam)}} \approx \dfrac{${tex(-ln(p), 3)}}{${tex(lam)}} \approx ${tex(answer, 3)}\).`,
      mistakes: keep([
        { value: -answer, message: L(T`Achte auf das Vorzeichen: \(t = \tfrac{-\ln p}{\lambda}\) ist positiv.`, T`Watch the sign: \(t = \tfrac{-\ln p}{\lambda}\) is positive.`) },
        { value: -ln(p) * lam, message: L(T`Durch \(\lambda\) teilen, nicht mit \(\lambda\) multiplizieren.`, T`Divide by \(\lambda\), don’t multiply by it.`) }
      ], answer)
    };
  }

  function solvePower(rng) {
    const [a, c] = rng.pick([[2, 100], [2, 1000], [2, 50], [3, 100], [3, 20], [5, 1000], [10, 500], [1.5, 10], [1.1, 2], [1.05, 3], [4, 100]]);
    const answer = ln(c) / ln(a);
    return {
      prompt: L(T`<p>Löse \({${tex(a)}}^x = ${c}\).</p>`, T`<p>Solve \({${tex(a)}}^x = ${c}\).</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Nimm \(\ln\) auf beiden Seiten: \(x \cdot \ln ${tex(a)} = \ln ${c}\).`, T`Take \(\ln\) of both sides: \(x \cdot \ln ${tex(a)} = \ln ${c}\).`)],
      solution: T`\(x = \dfrac{\ln ${c}}{\ln ${tex(a)}} \approx \dfrac{${tex(ln(c), 3)}}{${tex(ln(a), 4)}} \approx ${tex(answer, 3)}\).`,
      mistakes: keep([
        { value: c / a, message: L('Teilen macht das Potenzieren nicht rückgängig – nimm den Logarithmus.', 'Dividing does not undo the power – take the logarithm.') },
        { value: ln(c / a), message: L(T`\(\tfrac{\ln c}{\ln a}\) ist nicht dasselbe wie \(\ln \tfrac{c}{a}\).`, T`\(\tfrac{\ln c}{\ln a}\) is not the same as \(\ln \tfrac{c}{a}\).`) }
      ], answer)
    };
  }

  function halfLifeConvert(rng) {
    if (rng.bernoulli(0.5)) {
      const m = rng.pick([10, 15, 20, 30, 45, 90]);
      const hours = m / 60;
      const answer = LN2 / hours;
      return {
        prompt: L(T`<p>Ein Stoff hat eine Halbwertszeit von ${m} Minuten. Wie groß ist seine Zerfallsrate \(\lambda\) <strong>pro Stunde</strong>?</p>`,
          T`<p>A substance has a half-life of ${m} minutes. What is its decay rate \(\lambda\) <strong>per hour</strong>?</p>`),
        answer,
        percentHint: false,
        unit: L('pro Stunde', 'per hour'),
        hints: [L(T`Rechne zuerst in Stunden um: ${m} min \(= ${tex(hours, 4)}\) h.`, T`First convert to hours: ${m} min \(= ${tex(hours, 4)}\) h.`),
          T`\(\lambda = \tfrac{\ln 2}{t_{1/2}}\).`],
        solution: L(T`\(t_{1/2} = ${tex(hours, 4)}\) h, also \(\lambda = \tfrac{\ln 2}{${tex(hours, 4)}} \approx ${tex(answer, 3)}\) pro Stunde.`,
          T`\(t_{1/2} = ${tex(hours, 4)}\) h, so \(\lambda = \tfrac{\ln 2}{${tex(hours, 4)}} \approx ${tex(answer, 3)}\) per hour.`),
        mistakes: keep([
          { value: LN2 / m, message: L('Das ist λ pro Minute. Gefragt ist pro Stunde.', 'That is λ per minute. The question asks per hour.') },
          { value: 1 / hours, message: L(T`Es fehlt der Faktor \(\ln 2\).`, T`The factor \(\ln 2\) is missing.`) }
        ], answer)
      };
    }
    const lam = rng.pick([0.5, 1, 2, 3, 4, 6]);
    const answer = (60 * LN2) / lam;
    return {
      prompt: L(T`<p>Ein Stoff zerfällt mit \(\lambda = ${tex(lam)}\) pro Stunde. Wie groß ist seine Halbwertszeit <strong>in Minuten</strong>?</p>`,
        T`<p>A substance decays with \(\lambda = ${tex(lam)}\) per hour. What is its half-life <strong>in minutes</strong>?</p>`),
      answer,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [T`\(t_{1/2} = \tfrac{\ln 2}{\lambda}\).`, L('Das Ergebnis ist in Stunden – rechne es in Minuten um.', 'The result is in hours – convert it to minutes.')],
      solution: L(T`\(t_{1/2} = \tfrac{\ln 2}{${tex(lam)}} \approx ${tex(LN2 / lam, 4)}\) h \(\approx ${tex(answer, 3)}\) min.`,
        T`\(t_{1/2} = \tfrac{\ln 2}{${tex(lam)}} \approx ${tex(LN2 / lam, 4)}\) h \(\approx ${tex(answer, 3)}\) min.`),
      mistakes: keep([
        { value: LN2 / lam, message: L('Das ist die Halbwertszeit in Stunden. Gefragt sind Minuten.', 'That is the half-life in hours. The question asks for minutes.') },
        { value: 60 / lam, message: L(T`Es fehlt der Faktor \(\ln 2\).`, T`The factor \(\ln 2\) is missing.`) }
      ], answer)
    };
  }

  function medianWait(rng) {
    const lam = rng.pick([0.5, 1, 1.5, 2, 3, 5, 6, 10, 12]);
    const answer = (60 * LN2) / lam;
    return {
      prompt: L(T`<p>Deine Limit-Order wird ausgeführt, sobald eine passende Marktorder kommt. Die kommen mit Rate \(\lambda = ${tex(lam)}\) pro Minute; die Wahrscheinlichkeit, nach \(t\) Minuten noch zu warten, ist \(e^{-\lambda t}\). Nach wie vielen <strong>Sekunden</strong> ist die Order mit 50 % Wahrscheinlichkeit gefüllt?</p>`,
        T`<p>Your limit order is filled as soon as a matching market order arrives. These arrive at rate \(\lambda = ${tex(lam)}\) per minute; the probability of still waiting after \(t\) minutes is \(e^{-\lambda t}\). After how many <strong>seconds</strong> is the order filled with probability 50%?</p>`),
      answer,
      percentHint: false,
      unit: L('Sekunden', 'seconds'),
      hints: [L(T`Löse \(e^{-\lambda t} = \tfrac12\): \(t = \tfrac{\ln 2}{\lambda}\) Minuten.`, T`Solve \(e^{-\lambda t} = \tfrac12\): \(t = \tfrac{\ln 2}{\lambda}\) minutes.`),
        L('Rechne zum Schluss Minuten in Sekunden um.', 'Finally convert minutes into seconds.')],
      solution: L(T`\(t_{1/2} = \tfrac{\ln 2}{${tex(lam)}} \approx ${tex(LN2 / lam, 4)}\) min \(\approx ${tex(answer, 3)}\) s. Das ist der Median der Wartezeit: Die Hälfte der Fills kommt früher.`,
        T`\(t_{1/2} = \tfrac{\ln 2}{${tex(lam)}} \approx ${tex(LN2 / lam, 4)}\) min \(\approx ${tex(answer, 3)}\) s. This is the median waiting time: half of the fills come sooner.`),
      mistakes: keep([
        { value: LN2 / lam, message: L('Das ist die Zeit in Minuten. Gefragt sind Sekunden.', 'That is the time in minutes. The question asks for seconds.') },
        { value: 60 / lam, message: L(T`Es fehlt der Faktor \(\ln 2\).`, T`The factor \(\ln 2\) is missing.`) },
        { value: 30 / lam, message: L(T`Die Halbwertszeit ist \(\tfrac{\ln 2}{\lambda} \approx \tfrac{0{,}693}{\lambda}\), nicht \(\tfrac{1}{2\lambda}\).`, T`The half-life is \(\tfrac{\ln 2}{\lambda} \approx \tfrac{0.693}{\lambda}\), not \(\tfrac{1}{2\lambda}\).`) }
      ], answer)
    };
  }

  function fillTime(rng) {
    let lam, q, answer;
    do { // drawn again when the time happens to match the target share (ln 5 / 2 ≈ 0.80 for 80%)
      lam = rng.pick([0.5, 1, 2, 3, 4]);
      q = rng.pick([0.75, 0.8, 0.9, 0.95, 0.99]);
      answer = -ln(1 - q) / lam;
    } while (SL.ui.isCorrect(q, { answer }));
    const miss = 1 - q;
    const rateTex = lam === 1 ? '' : tex(lam) + '\\,';
    return {
      prompt: L(T`<p>Marktorders, die deine Quote füllen, kommen mit Rate \(\lambda = ${tex(lam)}\) pro Minute. Die Wahrscheinlichkeit für mindestens einen Fill in \(t\) Minuten ist \(1 - e^{-\lambda t}\). Wie viele Minuten muss die Quote stehen, damit diese Wahrscheinlichkeit ${pct(q, 0)} erreicht?</p>`,
        T`<p>Market orders that fill your quote arrive at rate \(\lambda = ${tex(lam)}\) per minute. The probability of at least one fill within \(t\) minutes is \(1 - e^{-\lambda t}\). How many minutes must the quote rest for this probability to reach ${pct(q, 0)}?</p>`),
      answer,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [L(T`Aus \(1 - e^{-\lambda t} = ${tex(q)}\) folgt \(e^{-\lambda t} = ${tex(miss)}\).`, T`From \(1 - e^{-\lambda t} = ${tex(q)}\) it follows that \(e^{-\lambda t} = ${tex(miss)}\).`),
        L(T`Dann \(\ln\) auf beiden Seiten.`, T`Then take \(\ln\) of both sides.`)],
      solution: L(T`\(e^{-${rateTex}t} = ${tex(miss)} \;\Rightarrow\; t = \dfrac{-\ln ${tex(miss)}}{${tex(lam)}} \approx ${tex(answer, 3)}\) Minuten.`,
        T`\(e^{-${rateTex}t} = ${tex(miss)} \;\Rightarrow\; t = \dfrac{-\ln ${tex(miss)}}{${tex(lam)}} \approx ${tex(answer, 3)}\) minutes.`),
      mistakes: keep([
        { value: -ln(q) / lam, message: L(T`Du hast \(e^{-\lambda t} = ${tex(q)}\) gesetzt. Auf \(${tex(miss)}\) fallen muss aber die Wahrscheinlichkeit für <em>keinen</em> Fill.`, T`You set \(e^{-\lambda t} = ${tex(q)}\). But it is the probability of <em>no</em> fill that must drop to \(${tex(miss)}\).`) },
        { value: -ln(miss) * lam, message: L(T`Durch \(\lambda\) teilen, nicht mit \(\lambda\) multiplizieren.`, T`Divide by \(\lambda\), don’t multiply by it.`) }
      ], answer)
    };
  }

  function halfLifeFromData(rng) {
    if (rng.bernoulli(0.5)) {
      const k = rng.int(2, 4);
      const half = rng.pick([2, 3, 4, 5, 6]);
      const start = rng.pick([40, 80, 160, 320]);
      const factor = Math.pow(2, k);
      const end = start / factor;
      const total = k * half;
      const chain = Array.from({ length: k + 1 }, (_, i) => tex(start / Math.pow(2, i))).join(T` \to `);
      return {
        prompt: L('<p>Die Menge eines Stoffes fällt in ' + total + ' Stunden von ' + start + ' g auf ' + num(end, 1) + ' g. Wie groß ist seine Halbwertszeit?</p>',
          '<p>The amount of a substance falls from ' + start + ' g to ' + num(end, 1) + ' g in ' + total + ' hours. What is its half-life?</p>'),
        answer: half,
        tol: { abs: 0.01 },
        percentHint: false,
        unit: L('Stunden', 'hours'),
        hints: [L('Wie oft musst du halbieren, um von ' + start + ' g auf ' + num(end, 1) + ' g zu kommen?', 'How many times must you halve to get from ' + start + ' g to ' + num(end, 1) + ' g?')],
        solution: L(T`\(${chain}\): ${k} Halbierungen in ${total} Stunden, also \(t_{1/2} = \tfrac{${total}}{${k}} = ${half}\) Stunden.`,
          T`\(${chain}\): ${k} halvings in ${total} hours, so \(t_{1/2} = \tfrac{${total}}{${k}} = ${half}\) hours.`),
        mistakes: keep([
          { value: total / factor, message: L(T`\(${factor}\) ist der Faktor – das sind aber nur \(\log_2 ${factor} = ${k}\) Halbierungen.`, T`\(${factor}\) is the factor – but that is only \(\log_2 ${factor} = ${k}\) halvings.`) },
          { value: total / 2, message: L('Zähle die Halbierungen noch einmal.', 'Count the halvings again.') }
        ], half)
      };
    }
    const end = rng.pick([20, 30, 40, 60, 70]);
    const total = rng.pick([2, 3, 5, 10]);
    const frac = end / 100;
    const lam = -ln(frac) / total;
    const answer = LN2 / lam;
    return {
      prompt: L(T`<p>Die Menge eines Stoffes fällt in ${total} Stunden von 100 mg auf ${end} mg, und zwar wie \(e^{-\lambda t}\). Wie groß ist seine Halbwertszeit?</p>`,
        T`<p>The amount of a substance falls from 100 mg to ${end} mg in ${total} hours, following \(e^{-\lambda t}\). What is its half-life?</p>`),
      answer,
      percentHint: false,
      unit: L('Stunden', 'hours'),
      hints: [L(T`Bestimme zuerst \(\lambda\) aus \(e^{-\lambda \cdot ${total}} = ${tex(frac)}\).`, T`First find \(\lambda\) from \(e^{-\lambda \cdot ${total}} = ${tex(frac)}\).`),
        T`\(t_{1/2} = \tfrac{\ln 2}{\lambda}\).`],
      solution: L(T`\(\lambda = \tfrac{-\ln ${tex(frac)}}{${total}} \approx ${tex(lam, 4)}\) pro Stunde, also \(t_{1/2} = \tfrac{\ln 2}{\lambda} \approx ${tex(answer, 3)}\) Stunden.`,
        T`\(\lambda = \tfrac{-\ln ${tex(frac)}}{${total}} \approx ${tex(lam, 4)}\) per hour, so \(t_{1/2} = \tfrac{\ln 2}{\lambda} \approx ${tex(answer, 3)}\) hours.`),
      mistakes: keep([
        { value: lam, message: L(T`Das ist \(\lambda\). Die Halbwertszeit ist \(\tfrac{\ln 2}{\lambda}\).`, T`That is \(\lambda\). The half-life is \(\tfrac{\ln 2}{\lambda}\).`) },
        { value: 1 / lam, message: L(T`Es fehlt der Faktor \(\ln 2\).`, T`The factor \(\ln 2\) is missing.`) }
      ], answer)
    };
  }

  function growthTime(rng) {
    const r = rng.pick([2, 3, 4, 5, 8, 10]);
    const k = rng.pick([3, 5, 10]);
    const g = 1 + r / 100;
    const answer = ln(k) / ln(g);
    const verbDe = { 3: 'verdreifacht', 5: 'verfünffacht', 10: 'verzehnfacht' }[k];
    const verbEn = { 3: 'tripled', 5: 'grown fivefold', 10: 'grown tenfold' }[k];
    return {
      prompt: L('<p>Das Handelsvolumen einer neuen Handelsplattform wächst jeden Tag um ' + r + ' %, also mit dem Faktor ' + num(g, 2) + ' pro Tag. Nach wie vielen Tagen hat es sich ' + verbDe + '?</p>',
        '<p>The trading volume on a new trading venue grows by ' + r + '% every day, that is by a factor of ' + num(g, 2) + ' per day. After how many days has it ' + verbEn + '?</p>'),
      answer,
      percentHint: false,
      unit: L('Tage', 'days'),
      hints: [L(T`Löse \({${tex(g)}}^x = ${k}\).`, T`Solve \({${tex(g)}}^x = ${k}\).`), L(T`Nimm \(\ln\) auf beiden Seiten und nutze die Potenzregel.`, T`Take \(\ln\) of both sides and use the power rule.`)],
      solution: L(T`\({${tex(g)}}^x = ${k} \;\Rightarrow\; x = \dfrac{\ln ${k}}{\ln ${tex(g)}} \approx \dfrac{${tex(ln(k), 3)}}{${tex(ln(g), 4)}} \approx ${tex(answer, 3)}\) Tage.`,
        T`\({${tex(g)}}^x = ${k} \;\Rightarrow\; x = \dfrac{\ln ${k}}{\ln ${tex(g)}} \approx \dfrac{${tex(ln(k), 3)}}{${tex(ln(g), 4)}} \approx ${tex(answer, 3)}\) days.`),
      mistakes: keep([
        { value: ((k - 1) * 100) / r, message: L('Das wäre Wachstum um jeden Tag denselben Betrag. Hier wächst das Volumen mit einem festen Faktor.', 'That would be growth by the same amount every day. Here the volume grows by a fixed factor.') },
        { value: k / g, message: L('Teilen macht das Potenzieren nicht rückgängig – nimm den Logarithmus.', 'Dividing does not undo the power – take the logarithm.') }
      ], answer)
    };
  }

  SL.registerPractice(AREA, 2, [
    { difficulty: 1, gen: logOfPower },
    { difficulty: 1, gen: lnBasics },
    { difficulty: 1, gen: solveExp },
    { difficulty: 1, gen: halvings },
    { difficulty: 1, gen: lnSign },
    { difficulty: 2, gen: lgRules },
    { difficulty: 2, gen: solveDecay },
    { difficulty: 2, gen: solvePower },
    { difficulty: 2, gen: halfLifeConvert },
    { difficulty: 3, gen: medianWait },
    { difficulty: 3, gen: fillTime },
    { difficulty: 3, gen: halfLifeFromData },
    { difficulty: 3, gen: growthTime }
  ]);

  // ---------- Market-making link ----------

  // Direct: after how many minutes is the quote hit in a given share of cases?
  function mmHitBy(rng) {
    let lam, q, answer;
    do { // drawn again when the time happens to match the given share (ln 5 / 2 ≈ 0.80 for 80%)
      lam = rng.pick([2, 3, 4, 5, 6]);
      q = rng.pick([0.8, 0.9, 0.95, 0.99]);
      answer = -ln(1 - q) / lam;
    } while (SL.ui.isCorrect(q, { answer }));
    const miss = 1 - q;
    return {
      prompt: L(T`<p>Im Modell treffen Orders deine Quote mit \(\lambda = ${lam}\) pro Minute. Nach wie vielen Minuten ist die Quote in ${pct(q, 0)} der Fälle getroffen worden – noch wartend also nur in ${pct(miss, 0)}?</p>`,
        T`<p>In the model, orders hit your quote at \(\lambda = ${lam}\) per minute. After how many minutes has the quote been hit in ${pct(q, 0)} of cases – so that it is still waiting in only ${pct(miss, 0)}?</p>`),
      answer,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Noch wartend nach \(t\) Minuten: \(e^{-\lambda t}\). Löse \(e^{-${lam}t} = ${tex(miss)}\).`, T`Still waiting after \(t\) minutes: \(e^{-\lambda t}\). Solve \(e^{-${lam}t} = ${tex(miss)}\).`),
        T`\(t = \dfrac{-\ln p}{\lambda}\)`
      ],
      solution: L(T`\(t = \dfrac{-\ln ${tex(miss)}}{${lam}} \approx \dfrac{${tex(-ln(miss), 3)}}{${lam}} \approx ${tex(answer, 3)}\) Minuten, also etwa ${num(answer * 60, 0)} Sekunden.`,
        T`\(t = \dfrac{-\ln ${tex(miss)}}{${lam}} \approx \dfrac{${tex(-ln(miss), 3)}}{${lam}} \approx ${tex(answer, 3)}\) minutes, about ${num(answer * 60, 0)} seconds.`),
      mistakes: keep([
        { value: -ln(q) / lam, message: L(T`Du hast \(e^{-\lambda t} = ${tex(q)}\) gesetzt. Auf ${pct(miss, 0)} fallen muss die Wahrscheinlichkeit, dass die Quote <em>noch wartet</em>.`, T`You set \(e^{-\lambda t} = ${tex(q)}\). It is the probability that the quote is <em>still waiting</em> that must drop to ${pct(miss, 0)}.`) },
        { value: -ln(miss) * lam, message: L(T`Durch \(\lambda\) teilen, nicht mit \(\lambda\) multiplizieren.`, T`Divide by \(\lambda\), don’t multiply by it.`) },
        { value: -lg(miss) / lam, message: L(T`Die Umkehrung von \(e^x\) ist \(\ln\), nicht der Zehnerlogarithmus.`, T`The inverse of \(e^x\) is \(\ln\), not the base-10 logarithm.`) }
      ], answer)
    };
  }

  // The median waiting time ln 2 / λ, in seconds.
  function mmMedianWait(rng) {
    const lam = rng.pick([2, 3, 4, 5, 6, 8, 10, 12]);
    const minutes = LN2 / lam;
    const answer = minutes * 60;
    return {
      prompt: L(T`<p>Im Modell treffen Orders deine Quote mit \(\lambda = ${lam}\) pro Minute. Die Hälfte aller Wartezeiten ist kürzer als der Median, die Hälfte länger. Wie viele <strong>Sekunden</strong> beträgt der Median der Wartezeit?</p>`,
        T`<p>In the model, orders hit your quote at \(\lambda = ${lam}\) per minute. Half of all waiting times are shorter than the median, half are longer. How many <strong>seconds</strong> is the median waiting time?</p>`),
      answer,
      unit: L('Sekunden', 'seconds'),
      percentHint: false,
      hints: [
        L(T`Löse \(e^{-\lambda t} = \tfrac12\): Das ist die Halbwertszeit \(\tfrac{\ln 2}{\lambda}\).`, T`Solve \(e^{-\lambda t} = \tfrac12\): that is the half-life \(\tfrac{\ln 2}{\lambda}\).`),
        L('Das Ergebnis ist in Minuten – rechne in Sekunden um.', 'The result is in minutes – convert it to seconds.')
      ],
      solution: L(T`\(\tfrac{\ln 2}{${lam}} \approx ${tex(minutes, 4)}\) Minuten \(\approx ${tex(minutes, 4)} \cdot 60 \approx ${tex(answer, 1)}\) Sekunden. Die Hälfte der Fills kommt schneller.`,
        T`\(\tfrac{\ln 2}{${lam}} \approx ${tex(minutes, 4)}\) minutes \(\approx ${tex(minutes, 4)} \cdot 60 \approx ${tex(answer, 1)}\) seconds. Half of the fills come sooner.`),
      mistakes: keep([
        { value: minutes, message: L('Das ist die Zeit in Minuten. Gefragt sind Sekunden.', 'That is the time in minutes. The question asks for seconds.') },
        { value: 60 / lam, message: L(T`Für den Median muss \(e^{-\lambda t} = \tfrac12\) gelten – dafür brauchst du \(\ln 2\).`, T`For the median, \(e^{-\lambda t} = \tfrac12\) must hold – that needs \(\ln 2\).`) },
        { value: LN2 * lam * 60, message: L(T`Durch \(\lambda\) teilen, nicht mit \(\lambda\) multiplizieren.`, T`Divide by \(\lambda\), don’t multiply by it.`) }
      ], answer)
    };
  }

  // Decision: the widest quote distance that still gives the fill probability you want.
  function mmMaxDistance(rng) {
    const a = rng.pick([0.6, 0.8, 0.9]);
    const k = rng.pick([0.4, 0.5, 1]);
    const p = rng.pick([0.2, 0.3, 0.4, 0.5].filter((x) => x <= a / 1.5 + 1e-9));
    const answer = ln(a / p) / k;
    const kTex = k === 1 ? '' : tex(k);
    return {
      prompt: L(T`<p>Im vereinfachten Modell wird eine Quote im Abstand \(\delta\) Cent vom Mittelkurs in der nächsten Minute mit Wahrscheinlichkeit \(P(\delta) = ${tex(a)}\,e^{-${kTex}\delta}\) gefüllt. Du willst eine Fill-Wahrscheinlichkeit von mindestens ${pct(p, 0)}. Wie weit darfst du höchstens vom Mittelkurs weg quotieren?</p>`,
        T`<p>In a simplified model, a quote at distance \(\delta\) cents from the mid-price is filled within the next minute with probability \(P(\delta) = ${tex(a)}\,e^{-${kTex}\delta}\). You want a fill probability of at least ${pct(p, 0)}. How far from the mid-price may you quote at most?</p>`),
      answer,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [
        L(T`Teile zuerst durch \(${tex(a)}\): \(e^{-${kTex}\delta} = \tfrac{${tex(p)}}{${tex(a)}}\).`, T`First divide by \(${tex(a)}\): \(e^{-${kTex}\delta} = \tfrac{${tex(p)}}{${tex(a)}}\).`),
        L(T`Dann \(\ln\) auf beiden Seiten: \(-${kTex}\delta = \ln \tfrac{${tex(p)}}{${tex(a)}}\).`, T`Then take \(\ln\) of both sides: \(-${kTex}\delta = \ln \tfrac{${tex(p)}}{${tex(a)}}\).`)
      ],
      solution: L(T`\(e^{-${kTex}\delta} = \tfrac{${tex(p)}}{${tex(a)}} \;\Rightarrow\; \delta = \dfrac{\ln(${tex(a)}/${tex(p)})}{${tex(k)}} \approx ${tex(answer, 2)}\) Cent. Weiter weg fällt die Fill-Wahrscheinlichkeit unter ${pct(p, 0)}.`,
        T`\(e^{-${kTex}\delta} = \tfrac{${tex(p)}}{${tex(a)}} \;\Rightarrow\; \delta = \dfrac{\ln(${tex(a)}/${tex(p)})}{${tex(k)}} \approx ${tex(answer, 2)}\) cents. Any further away, the fill probability drops below ${pct(p, 0)}.`),
      mistakes: keep([
        { value: -ln(p) / k, message: L(T`Der Faktor \(${tex(a)}\) vor der Exponentialfunktion fehlt: Teile zuerst durch ihn.`, T`The factor \(${tex(a)}\) in front of the exponential is missing: divide by it first.`) },
        { value: ln(a / p) * k, message: L(T`Durch \(${tex(k)}\) teilen, nicht damit multiplizieren.`, T`Divide by \(${tex(k)}\), don’t multiply by it.`) },
        { value: -answer, message: L(T`Ein Abstand ist positiv: \(\ln \tfrac{${tex(p)}}{${tex(a)}}\) ist negativ, das Minus vor \(${kTex}\delta\) hebt es auf.`, T`A distance is positive: \(\ln \tfrac{${tex(p)}}{${tex(a)}}\) is negative, and the minus in front of \(${kTex}\delta\) cancels it.`) }
      ], answer)
    };
  }

  SL.registerBridge(AREA, 2, {
    title: L('Wie lange ist zu lange?', 'How long is too long?'),
    summary: L('Der Logarithmus dreht die Frage um: nicht „wie wahrscheinlich nach t Sekunden?“, sondern „nach welcher Zeit so wahrscheinlich?“ – für Wartezeiten, Halbwertszeiten und Quote-Abstände.',
      'The logarithm turns the question around: not “how likely after t seconds?” but “after how long this likely?” – for waiting times, half-lives and quote distances.'),
    situation: L(T`<p>Im Modell treffen Orders deine Quote mit \(\lambda = 3\) pro Minute. Du willst eine Faustregel: Nach welcher Zeit ist die Quote in 95 % der Fälle getroffen worden? Wartet sie deutlich länger, ist das ein Hinweis, dass dein Preis oder dein Modell nicht mehr passt.</p>`,
      T`<p>In the model, orders hit your quote at \(\lambda = 3\) per minute. You want a rule of thumb: after how long has the quote been hit in 95% of cases? If it waits much longer, that hints that your price or your model no longer fits.</p>`),
    contributes: L(T`<p>Aus Werkzeuge 1 kennst du die Wahrscheinlichkeit \(e^{-\lambda t}\), dass die Quote noch wartet. Der Logarithmus macht die Exponentialfunktion rückgängig: Aus \(e^{-\lambda t} = p\) folgt \[\begin{aligned} t &= \frac{-\ln p}{\lambda} = \frac{-\ln 0{,}05}{3} \\ &\approx \frac{${tex(-ln(0.05), 3)}}{3} \approx ${tex(-ln(0.05) / 3, 1)} \text{ Minute}. \end{aligned}\] Mit \(p = \tfrac12\) liefert dieselbe Formel die Halbwertszeit \(\ln 2/\lambda\): Die Hälfte aller Wartezeiten ist kürzer.</p>`,
      T`<p>From Toolkit 1 you know the probability \(e^{-\lambda t}\) that the quote is still waiting. The logarithm undoes the exponential: from \(e^{-\lambda t} = p\) you get \[\begin{aligned} t &= \frac{-\ln p}{\lambda} = \frac{-\ln 0.05}{3} \\ &\approx \frac{${tex(-ln(0.05), 3)}}{3} \approx ${tex(-ln(0.05) / 3, 1)} \text{ minute}. \end{aligned}\] With \(p = \tfrac12\) the same formula gives the half-life \(\ln 2/\lambda\): half of all waits are shorter.</p>`),
    later: L(T`<p>In Prozesse 2 ist \(\ln 2/\lambda\) der Median der Wartezeit. In Prozesse 8 beantwortet dieselbe Umkehrung zwei Fragen: wie weit vom Mittelkurs du für eine gewünschte Fill-Rate quotieren darfst – löse \(A e^{-\kappa\delta} = c\) nach \(\delta\) – und nach welcher Zeit sich eine Kurslücke, die zu ihrem Ziel zurückgezogen wird, im Mittel halbiert: \(t_{1/2} = \ln 2/\theta\).</p>`,
      T`<p>In Processes 2, \(\ln 2/\lambda\) is the median waiting time. In Processes 8 the same inversion answers two questions: how far from the mid-price you may quote for a desired fill rate – solve \(A e^{-\kappa\delta} = c\) for \(\delta\) – and after how long a price gap that is pulled back to its target halves on average: \(t_{1/2} = \ln 2/\theta\).</p>`),
    tasks: [mmHitBy, mmMedianWait, mmMaxDistance]
  });
})(window.SL = window.SL || {});
