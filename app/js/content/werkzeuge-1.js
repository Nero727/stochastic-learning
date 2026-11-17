/* Werkzeuge, Level 1: Funktionen und Exponentialfunktion. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'werkzeuge';
  const exp = Math.exp;

  // ---------- Helpers ----------

  // Money in the conventions of each language: "2,25 €" and "€2.25".
  const eur = (x, d) => L(num(x, d === undefined ? 2 : d) + ' €', '€' + num(x, d === undefined ? 2 : d));

  // Integer for TeX with thin spaces between groups of three digits (the same in both languages).
  const big = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');

  // Number for TeX with thin spaces between digit groups once the integer part is long.
  function texNum(x, d) {
    const s = tex(x, d);
    const m = /^(-?)(\d+)(.*)$/.exec(s);
    return m && m[2].length >= 5 ? m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, '\\,') + m[3] : s;
  }

  // "=" if x is shown exactly with d decimals, otherwise "≈" (as TeX).
  const eq = (x, d) => (Math.abs(x - Number(x.toFixed(d))) < 1e-9 ? '=' : '\\approx');

  // Large axis values in a short form.
  const compact = (v) => (v >= 1e6 ? num(v / 1e6, 1) + L(' Mio.', 'M') : v >= 1e4 ? num(v / 1e3, 0) + L(' Tsd.', 'k') : num(v, 0));

  // Points of f on [a, b]. Values far outside the visible y-range are capped; the chart clips them anyway.
  function sample(f, a, b, n, yRange) {
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      let y = f(x);
      if (yRange) {
        const span = yRange[1] - yRange[0];
        y = Math.max(yRange[0] - span, Math.min(yRange[1] + span, y));
      }
      pts.push([x, y]);
    }
    return pts;
  }

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // Horizontal value table as HTML: rows of [label, cell, cell, …]; a cell may be { text, hl } to highlight it.
  function tableHtml(rows) {
    const pad = 'padding:5px 8px;';
    return '<div class="table-scroll"><table class="two-way"><tbody>' + rows.map((r) => '<tr><th style="' + pad + '">' + r[0] + '</th>' +
      r.slice(1).map((c) => {
        const marked = c !== null && typeof c === 'object';
        const text = marked ? c.text : c;
        return '<td style="' + pad + '"' + (marked && c.hl ? ' class="is-hl"' : '') + '>' + (typeof text === 'number' ? num(text, 4) : text) + '</td>';
      }).join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  const tableWidget = (rows) => (el) => el.appendChild(h('div', { html: tableHtml(rows) }));

  // ---------- Widgets ----------

  const CHIP = 'display:inline-grid;place-items:center;min-width:40px;padding:6px 8px;border-radius:10px;border:2px solid var(--border);background:var(--surface);font-weight:700;font-size:1.1rem;font-variant-numeric:tabular-nums;';
  const MACHINE = 'display:inline-grid;place-items:center;min-width:48px;padding:8px 10px;border-radius:12px;border:2px solid var(--accent);background:var(--accent-soft);color:var(--text);font-weight:800;font-size:1.1rem;';
  const ARROW = 'color:var(--muted);font-size:1.2rem;';

  // One pass through a function machine: input → [machine] → output.
  function machineRow(input, label, output) {
    return h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0;' },
      h('span', { style: CHIP }, input),
      h('span', { style: ARROW, 'aria-hidden': 'true' }, '→'),
      h('span', { style: MACHINE }, label),
      h('span', { style: ARROW, 'aria-hidden': 'true' }, '→'),
      h('span', { style: CHIP + 'border-color:var(--c-theory-color);' }, output));
  }

  /*
   * A function machine with a slider for the input and a table of noted pairs.
   * o: { rule(x), label, min, max, value, target }. Calls api.done() once `target` different pairs are noted.
   * A repeated click on "note" moves on to the next input that is not in the table yet, like a conveyor belt.
   */
  function machineSim(el, api, o) {
    const noted = new Map();
    let x = o.value;
    const view = h('div', { 'aria-live': 'polite' });
    const tableBox = h('div');
    const goal = h('p', { class: 'sim-goal' });
    const s = SL.ui.slider({
      label: L('Eingabe x', 'Input x'), min: o.min, max: o.max, step: 1, value: x, format: (v) => num(v, 0),
      onInput: (v) => { x = v; draw(); }
    });
    el.append(view, h('div', { class: 'controls' }, s.el),
      h('div', { class: 'sim-buttons' }, SL.ui.button(L('Paar notieren', 'Note the pair'), note, 'btn-primary')), tableBox, goal);

    function note() {
      if (noted.has(x)) {
        let next = x;
        for (let i = 0; i <= o.max - o.min; i += 1) {
          next = next + 1 > o.max ? o.min : next + 1;
          if (!noted.has(next)) break;
        }
        x = next;
        s.set(x);
      }
      noted.set(x, o.rule(x));
      draw();
      if (noted.size >= o.target) api.done();
    }

    function draw() {
      clear(view);
      view.appendChild(machineRow(num(x, 0), o.label, num(o.rule(x), 0)));
      const xs = Array.from(noted.keys()).sort((a, b) => a - b);
      tableBox.innerHTML = xs.length ? tableHtml([[L('Eingabe', 'Input'), ...xs], [L('Ausgabe', 'Output'), ...xs.map((k) => noted.get(k))]]) : '';
      const left = o.target - noted.size;
      goal.textContent = left > 0
        ? L('Noch ' + left + (left === 1 ? ' Paar' : ' Paare') + ' notieren.', 'Note ' + left + ' more ' + (left === 1 ? 'pair.' : 'pairs.'))
        : L('Genug notiert – schau dir die Tabelle an.', 'That’s enough – take a look at the table.');
    }
    draw();
  }

  /*
   * Graph of a function with a point that a slider moves along it, plus guide lines to both axes.
   * o: { f, x: [a, b], y: [c, d], step, value, sliderLabel, format, readout(x, y) -> html, xLabel, yLabel, xTicks, yTicks }
   */
  function graphPoint(el, o) {
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: o.sliderLabel, min: o.x[0], max: o.x[1], step: o.step, value: o.value, format: o.format, onInput: draw });
    el.append(box, readout, h('div', { class: 'controls' }, s.el));

    function draw(x) {
      clear(box);
      const y = o.f(x);
      const shown = Math.min(o.y[1], Math.max(o.y[0], y));
      const c = SL.Chart(box, { x: o.x, y: o.y, height: 210, xLabel: o.xLabel, yLabel: o.yLabel, xTicks: o.xTicks, yTicks: o.yTicks });
      c.line(sample(o.f, o.x[0], o.x[1], 120, o.y), { cls: 'c-emp' });
      c.marks([x], { cls: 'c-muted', lo: o.y[0], hi: shown });
      c.segments([{ x1: o.x[0], x2: x, y: shown, cls: 'c-muted' }]);
      c.dots([[x, y]], { cls: 'c-theory', r: 5.5 });
      readout.innerHTML = o.readout(x, y);
    }
    draw(o.value);
  }

  // A market maker's inventory, noted every hour.
  const INVENTORY = [0, 2, 5, 3, -2, -1, 1];

  function inventoryChart(el) {
    const pts = INVENTORY.map((v, t) => [t, v]);
    const c = SL.Chart(chartBox(el), {
      x: [-0.4, 6.4], y: [-3, 6], height: 240,
      xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6],
      xFormat: (v) => num(v, 0), yFormat: (v) => num(v, 0),
      xLabel: L('Zeit t in Stunden', 'Time t in hours'), yLabel: 'I(t)'
    });
    c.hline(0, { cls: 'c-muted' });
    c.line(pts, { cls: 'c-muted' });
    c.dots(pts, { cls: 'c-emp', r: 5 });
  }

  // Linear (+100 per day) against exponential (doubling) growth; the slider sets how many days are shown.
  function linVsExp(el) {
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Tag', 'Day'), min: 1, max: 14, step: 1, value: 5, format: (v) => num(v, 0), onInput: draw });
    el.append(h('div', { class: 'controls' }, s.el), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('A: jeden Tag 100 € mehr', 'A: €100 more every day') }, { cls: 'c-theory', label: L('B: jeden Tag doppelt so viel', 'B: double every day') }]),
      readout);

    function draw(n) {
      clear(box);
      const days = Array.from({ length: n }, (_, i) => i + 1);
      const top = Math.max(100 * n, Math.pow(2, n)) * 1.12;
      const c = SL.Chart(box, { x: [0.4, n + 0.6], y: [0, top], height: 210, integerX: true, xLabel: L('Tag', 'Day'), yFormat: compact });
      c.bars(days.map((d) => ({ x: d - 0.2, y: 100 * d })), { cls: 'c-emp', width: 0.36 });
      c.bars(days.map((d) => ({ x: d + 0.2, y: Math.pow(2, d) })), { cls: 'c-theory', width: 0.36 });
      readout.innerHTML = L('Tag ', 'Day ') + n + ': A = ' + eur(100 * n, 0) + '; B = 2<sup>' + n + '</sup> = ' + eur(Math.pow(2, n), 0);
    }
    draw(5);
  }

  // Dots a^0, a^1, …, a^6 with a slider for the factor a.
  function powerDots(el) {
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Faktor a', 'Factor a'), min: 0.5, max: 3, step: 0.1, value: 2, format: (v) => num(v, 1), onInput: draw });
    el.append(h('div', { class: 'controls' }, s.el), box, readout);

    function draw(a) {
      clear(box);
      const xs = [0, 1, 2, 3, 4, 5, 6];
      const c = SL.Chart(box, { x: [-0.4, 6.4], y: [0, 10], height: 200, integerX: true, xLabel: L('Schritte x', 'Steps x'), yTicks: [0, 2, 4, 6, 8, 10] });
      c.hline(1, { cls: 'c-muted' });
      c.dots(xs.map((x) => [x, Math.pow(a, x)]), { cls: 'c-emp', r: 5 });
      readout.innerHTML = 'a = ' + num(a, 1) + ': ' + xs.map((x) => num(Math.pow(a, x), 2)).join('; ');
    }
    draw(2);
  }

  /*
   * A sequence f(n) for growing n, shown as rows of bars. The slider (and an optional button) reveal more rows.
   * o: { steps: [[n, label]], f(n), scale, digits, start, sliderLabel, caption, button, doneAt }
   * Only with `doneAt` does the widget call api.done() (sim cards); elsewhere done() would show the explanation early.
   */
  function limitRows(el, api, o) {
    let idx = o.start || 0;
    const last = o.steps.length - 1;
    // One grid for all rows, so labels, bars and values line up in columns.
    const rows = h('div', { style: 'display:grid;grid-template-columns:auto minmax(40px,1fr) auto;gap:6px 10px;align-items:center;margin:8px 0;' });
    const s = SL.ui.slider({
      label: o.sliderLabel, min: 0, max: last, step: 1, value: idx,
      format: (i) => 'n = ' + num(o.steps[i][0], 0),
      onInput: (v) => { idx = v; draw(); }
    });
    const parts = [h('div', { class: 'controls' }, s.el)];
    if (o.button) {
      parts.push(h('div', { class: 'sim-buttons' }, SL.ui.button(o.button, () => {
        if (idx < last) {
          idx += 1;
          s.set(idx);
        }
        draw();
      }, 'btn-primary')));
    }
    if (o.caption) parts.push(h('p', { class: 'muted small' }, o.caption));
    el.append(...parts, rows);

    function draw() {
      clear(rows);
      for (let i = 0; i <= idx; i += 1) {
        const [n, label] = o.steps[i];
        const v = o.f(n);
        rows.append(
          h('div', null,
            h('div', { style: 'font-weight:600;font-variant-numeric:tabular-nums;' }, 'n = ' + num(n, 0)),
            h('div', { class: 'muted small' }, label)),
          h('div', { style: 'height:12px;border-radius:6px;background:var(--surface-2);overflow:hidden;' },
            h('div', { style: 'height:100%;border-radius:6px;background:var(--c-emp-color);width:' + (100 * Math.min(1, v / o.scale)).toFixed(1) + '%;' })),
          h('div', { style: 'text-align:right;font-weight:700;font-variant-numeric:tabular-nums;' }, num(v, o.digits)));
      }
      if (o.doneAt !== undefined && o.steps[idx][0] >= o.doneAt) api.done();
    }
    draw();
  }

  // e^(−λt) with a slider for λ; the curve for λ = 1 stays as a reference.
  function lambdaExplorer(el) {
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Rate λ', 'Rate λ'), min: 0.2, max: 3, step: 0.1, value: 1, format: (v) => num(v, 1), onInput: draw });
    el.append(h('div', { class: 'controls' }, s.el), box,
      SL.ui.legend([{ cls: 'c-emp', label: 'e^(−λt)' }, { cls: 'c-muted', label: L('λ = 1 zum Vergleich', 'λ = 1 for comparison') }]), readout);

    function draw(lam) {
      clear(box);
      const c = SL.Chart(box, { x: [0, 5], y: [0, 1], height: 200, xLabel: L('Zeit t', 'Time t'), yTicks: [0, 0.25, 0.5, 0.75, 1] });
      c.line(sample((t) => exp(-t), 0, 5, 100), { cls: 'c-muted' });
      c.line(sample((t) => exp(-lam * t), 0, 5, 100), { cls: 'c-emp' });
      c.dots([[1, exp(-lam)]], { cls: 'c-emp', r: 4.5 });
      readout.innerHTML = L('λ = ' + num(lam, 1) + ': bei t = 1 ist noch e<sup>−' + num(lam, 1) + '</sup> ≈ ' + num(exp(-lam), 3) + ' übrig.',
        'λ = ' + num(lam, 1) + ': at t = 1, e<sup>−' + num(lam, 1) + '</sup> ≈ ' + num(exp(-lam), 3) + ' is left.');
    }
    draw(1);
  }

  // Three decay curves labelled A, B, C for reading off λ.
  const CURVES = [
    { name: 'A', lam: 1, cls: 'c-emp' },
    { name: 'B', lam: 2, cls: 'c-theory' },
    { name: 'C', lam: 0.5, cls: 'c-alt' }
  ];

  function threeCurves(el) {
    const c = SL.Chart(chartBox(el), { x: [0, 4], y: [0, 1], height: 210, xLabel: L('Zeit t', 'Time t'), yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    c.vline(1, { cls: 'c-muted', label: 't = 1' });
    CURVES.forEach((cv) => {
      c.line(sample((t) => exp(-cv.lam * t), 0, 4, 100), { cls: cv.cls });
      c.text(1.08, exp(-cv.lam) + 0.05, cv.name);
    });
    el.appendChild(SL.ui.legend(CURVES.map((cv) => ({ cls: cv.cls, label: L('Kurve ', 'Curve ') + cv.name }))));
  }

  // A quote waits for its first order, 200 times over. Share still waiting against e^(−λt).
  function quoteSim(el, api) {
    const N = 200;
    const LAM = 0.5;
    const HORIZON = 8;
    const TARGET = 4;
    let waits = [];
    let now = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('+1 Sekunde', '+1 second'), advance, 'btn-primary'),
        SL.ui.button(L('Neue 200 Versuche', 'New 200 tries'), () => { fresh(); draw(); })),
      box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Anteil, der noch wartet', 'Share still waiting') }, { cls: 'c-theory', label: 'e^(−0,5 t)'.replace('0,5', num(0.5, 1)) }]),
      stats, goal);

    function fresh() {
      waits = Array.from({ length: N }, () => api.rng.exponential(LAM)).sort((a, b) => a - b);
      now = 0;
    }

    function advance() {
      if (now < HORIZON) now += 1;
      draw();
      if (now >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const c = SL.Chart(box, {
        x: [0, HORIZON], y: [0, 1], height: 210, yTicks: [0, 0.25, 0.5, 0.75, 1], yFormat: (v) => pct(v, 0),
        xLabel: L('Wartezeit t in Sekunden', 'Waiting time t in seconds')
      });
      c.line(sample((t) => exp(-LAM * t), 0, HORIZON, 100), { cls: 'c-theory' });
      const waiting = waits.filter((w) => w > now).length;
      if (now > 0) {
        const pts = [[0, 1]];
        let k = 0;
        for (const w of waits) {
          if (w > now) break;
          k += 1;
          pts.push([w, (N - k) / N]);
        }
        c.step(pts, { cls: 'c-emp', until: now });
        c.vline(now, { cls: 'c-muted' });
        stats.textContent = L('t = ' + now + ' s: ' + waiting + ' von ' + N + ' Quotes warten noch (' + pct(waiting / N, 1) + '). Modell: ' + pct(exp(-LAM * now), 1) + '.',
          't = ' + now + ' s: ' + waiting + ' of ' + N + ' quotes still waiting (' + pct(waiting / N, 1) + '). Model: ' + pct(exp(-LAM * now), 1) + '.');
      } else {
        stats.textContent = L('t = 0: Alle ' + N + ' Quotes warten.', 't = 0: all ' + N + ' quotes are waiting.');
      }
      goal.textContent = now < TARGET
        ? L('Lass die Zeit mindestens bis t = ' + TARGET + ' laufen.', 'Let time run to at least t = ' + TARGET + '.')
        : (now >= HORIZON ? L('Ende des Ausschnitts.', 'End of the window.') : '');
    }
    fresh();
    draw();
  }

  // x² against 2ˣ for x = 0 … 8 in a narrow vertical table, the larger value highlighted.
  function raceTable(el) {
    const pad = 'padding:4px 14px;';
    const td = (a, b) => h('td', { style: pad, class: a > b ? 'is-hl' : '' }, num(a, 0));
    el.appendChild(h('div', { class: 'table-scroll' }, h('table', { class: 'two-way' },
      h('thead', null, h('tr', null, [T`\(x\)`, T`\(x^2\)`, T`\(2^x\)`].map((t) => h('th', { style: pad, html: t })))),
      h('tbody', null, [0, 1, 2, 3, 4, 5, 6, 7, 8].map((x) => h('tr', null,
        h('th', { style: pad }, String(x)),
        td(x * x, Math.pow(2, x)),
        td(Math.pow(2, x), x * x)))))));
    el.appendChild(h('p', { class: 'muted small' }, L('Markiert: der größere der beiden Werte.', 'Highlighted: the larger of the two values.')));
  }

  // 1.5ˣ against x³ with a slider that zooms out.
  function zoomRace(el) {
    const f = (x) => x * x * x;
    const g = (x) => Math.pow(1.5, x);
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Ausschnitt bis x =', 'Range up to x ='), min: 5, max: 40, step: 5, value: 10, format: (v) => num(v, 0), onInput: draw });
    el.append(h('div', { class: 'controls' }, s.el), box,
      SL.ui.legend([{ cls: 'c-emp', label: 'x³' }, { cls: 'c-theory', label: num(1.5, 1) + 'ˣ' }]), readout);

    function draw(m) {
      clear(box);
      const top = Math.max(f(m), g(m)) * 1.08;
      const c = SL.Chart(box, { x: [0, m], y: [0, top], height: 210, xLabel: 'x', yFormat: compact });
      c.line(sample(f, 0, m, 160), { cls: 'c-emp' });
      c.line(sample(g, 0, m, 160), { cls: 'c-theory' });
      readout.textContent = L('Bei x = ', 'At x = ') + num(m, 0) + ': x³ = ' + num(f(m), 0) + '; ' + num(1.5, 1) + 'ˣ ≈ ' + num(g(m), 0);
    }
    draw(10);
  }

  // ---------- Lesson 1: Functions as machines ----------

  const machine = (x) => 2 * x + 1;

  SL.registerCardLesson({
    id: 'wz1-funktionen',
    area: AREA,
    level: 1,
    order: 1,
    title: L('Funktionen als Maschinen', 'Functions as machines'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Willkommen! Wir beginnen mit einem kleinen Rätsel. Eine Maschine verwandelt Zahlen: Aus 1 macht sie 3, aus 2 macht sie 5, aus 3 macht sie 7.</p><p>Was macht sie aus <strong>10</strong>?</p>',
          '<p>Welcome! Let’s start with a little puzzle. A machine transforms numbers: it turns 1 into 3, 2 into 5 and 3 into 7.</p><p>What does it turn <strong>10</strong> into?</p>'),
        widget: (el) => [1, 2, 3].forEach((x) => el.appendChild(machineRow(String(x), '?', String(machine(x))))),
        options: [
          { value: 12, label: '12', why: L('Du hast 2 dazugezählt? Das passt zu 1 → 3, aber nicht zu 2 → 5.', 'Did you add 2? That fits 1 → 3, but not 2 → 5.') },
          { value: 21, label: '21', why: L('Ein guter Tipp – auf den nächsten Karten prüfst du ihn.', 'A good guess – you’ll test it on the next cards.') },
          { value: 30, label: '30', why: L('Mal 3? Das passt zu 1 → 3, aber nicht zu 2 → 5.', 'Times 3? That fits 1 → 3, but not 2 → 5.') },
          { value: 'unknown', label: L('Kann man nicht wissen', 'Impossible to tell'), why: L('Ehrlich! Aus drei Beispielen lässt sich die Regel aber gut erraten – und dann prüfen.', 'Fair point! But three examples are enough to make a good guess at the rule – and then test it.') }
        ],
        layout: 'grid',
        explain: L('Finden wir es heraus: Auf der nächsten Karte darfst du selbst Zahlen in die Maschine stecken.', 'Let’s find out: on the next card you can feed the machine numbers yourself.')
      },
      {
        type: 'sim',
        body: L(T`<p>Hier ist die Maschine. Wähle mit dem Schieberegler eine Eingabe \(x\) und beobachte, was herauskommt. Notiere mindestens drei Paare in der Tabelle.</p>`,
          T`<p>Here is the machine. Choose an input \(x\) with the slider and watch what comes out. Note at least three pairs in the table.</p>`),
        widget: (el, api) => machineSim(el, api, { rule: machine, label: '?', min: 0, max: 10, value: 4, target: 3 }),
        explain: L('<p>Gut gesammelt! Vergleiche in der Tabelle jede Ausgabe mit ihrer Eingabe – auf der nächsten Karte geht es um die Regel.</p>',
          '<p>Nicely collected! Compare each output in the table with its input – the next card is about the rule.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Welche Regel steckt in der Maschine?</p>', '<p>Which rule is inside the machine?</p>'),
        widget: tableWidget([[L('Eingabe', 'Input'), 0, 1, 2, 3, 4, 5], [L('Ausgabe', 'Output'), ...[0, 1, 2, 3, 4, 5].map(machine)]]),
        options: [
          { value: 'plus2', label: L('Eingabe plus 2', 'Input plus 2'), why: L('Bei 1 passt das (1 + 2 = 3), bei 2 nicht: 2 + 2 = 4, nicht 5.', 'That works for 1 (1 + 2 = 3) but not for 2: 2 + 2 = 4, not 5.') },
          { value: 'times3', label: L('Eingabe mal 3', 'Input times 3'), why: L('Bei 1 passt das, bei 2 nicht: 2 · 3 = 6, nicht 5.', 'That works for 1 but not for 2: 2 · 3 = 6, not 5.') },
          { value: 'double', label: L('Eingabe verdoppeln, dann 1 dazu', 'Double the input, then add 1') }
        ],
        answer: 'double',
        explain: L(T`<p>Die Regel passt zu jedem Paar: \(2 \cdot 0 + 1 = 1\), \(2 \cdot 3 + 1 = 7\), \(2 \cdot 5 + 1 = 11\). Eine Regel muss für <em>alle</em> Eingaben stimmen, nicht nur für eine.</p>`,
          T`<p>The rule fits every pair: \(2 \cdot 0 + 1 = 1\), \(2 \cdot 3 + 1 = 7\), \(2 \cdot 5 + 1 = 11\). A rule has to work for <em>all</em> inputs, not just one.</p>`)
      },
      {
        type: 'number',
        given: L('Die Maschine verdoppelt die Eingabe und zählt dann 1 dazu.', 'The machine doubles the input and then adds 1.'),
        body: L('<p>Zurück zum Rätsel vom Anfang: Was macht die Maschine aus <strong>10</strong>?</p>', '<p>Back to the puzzle from the start: what does the machine turn <strong>10</strong> into?</p>'),
        answer: machine(10),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 12, message: L('Die Maschine zählt nicht 2 dazu – sie verdoppelt und zählt dann 1 dazu.', 'The machine doesn’t add 2 – it doubles and then adds 1.') },
          { value: 20, message: L('Fast: Nach dem Verdoppeln kommt noch 1 dazu.', 'Almost: after doubling, it still adds 1.') },
          { value: 30, message: L('Mal 3 passt nur zum ersten Paar.', 'Times 3 only fits the first pair.') }
        ],
        scaffold: {
          body: L('<p>Erster Schritt: Was ist 10 verdoppelt?</p>', '<p>First step: what is 10 doubled?</p>'),
          options: [
            { value: 12, label: '12', why: L('Verdoppeln heißt mal 2, nicht plus 2.', 'Doubling means times 2, not plus 2.') },
            { value: 20, label: '20' },
            { value: 100, label: '100', why: L('Das wäre 10 · 10. Verdoppeln heißt 10 · 2.', 'That would be 10 · 10. Doubling means 10 · 2.') }
          ],
          answer: 20,
          explain: L('10 · 2 = 20. Jetzt fehlt nur noch der zweite Schritt der Regel.', '10 · 2 = 20. Now only the second step of the rule is missing.')
        },
        explain: L(T`<p>\(2 \cdot 10 + 1 = 21\). Lag dein Tipp vom Anfang richtig?</p>`, T`<p>\(2 \cdot 10 + 1 = 21\). Was your guess from the start right?</p>`)
      },
      {
        type: 'number',
        title: L('Funktionen', 'Functions'),
        body: L(T`<p>So eine Maschine heißt <strong>Funktion</strong>: Sie ordnet jeder Eingabe genau eine Ausgabe zu. Wir geben ihr einen Namen, meist \(f\), und schreiben die Ausgabe zur Eingabe \(x\) als \(f(x)\), gelesen „f von x“:</p>\[f(x) = 2x + 1.\]<p>(\(2x\) heißt \(2 \cdot x\).) Wie groß ist \(f(3)\)?</p>`,
          T`<p>A machine like this is called a <strong>function</strong>: it assigns exactly one output to each input. We give it a name, usually \(f\), and write the output for the input \(x\) as \(f(x)\), read “f of x”:</p>\[f(x) = 2x + 1.\]<p>(\(2x\) means \(2 \cdot x\).) What is \(f(3)\)?</p>`),
        answer: machine(3),
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Setze 3 für \(x\) ein.`, T`Substitute 3 for \(x\).`),
        mistakes: [{ value: 6, message: L('Das ist erst 2 · 3. Danach kommt noch 1 dazu.', 'That is only 2 · 3. Then add 1.') }],
        explain: L(T`<p>\(f(3) = 2 \cdot 3 + 1 = 7\). Die Klammer heißt „Eingabe 3“ – nicht „f mal 3“.</p>`,
          T`<p>\(f(3) = 2 \cdot 3 + 1 = 7\). The brackets mean “input 3” – not “f times 3”.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Funktion braucht keine Formel – eine Tabelle genügt, wenn sie zu jeder Eingabe die Ausgabe nennt. Hier ist eine Funktion \(g\). Wie groß ist \(g(4)\)?</p>`,
          T`<p>A function doesn’t need a formula – a table will do, as long as it gives the output for every input. Here is a function \(g\). What is \(g(4)\)?</p>`),
        widget: tableWidget([[T`\(x\)`, 0, 1, 2, 3, 4, 5], [T`\(g(x)\)`, 1, 2, 4, 8, 16, 32]]),
        answer: 16,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 8, message: L('Das steht unter x = 3. Die Tabelle beginnt bei x = 0 – suche die Spalte mit x = 4.', 'That is the value under x = 3. The table starts at x = 0 – look for the column with x = 4.') }],
        explain: L(T`<p>Unter \(x = 4\) steht 16, also \(g(4) = 16\). Fällt dir ein Muster auf? Jeder Wert ist das Doppelte des vorigen – darum geht es in der nächsten Lektion.</p>`,
          T`<p>Under \(x = 4\) you find 16, so \(g(4) = 16\). Do you spot a pattern? Each value is double the previous one – that’s what the next lesson is about.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jedes Paar aus Eingabe und Ausgabe ist ein Punkt: \(x\) nach rechts, \(f(x)\) nach oben. Alle Punkte zusammen bilden den <strong>Graphen</strong> von \(f(x) = 2x + 1\). Schiebe den Punkt am Graphen entlang.</p><p>Bei welcher Eingabe \(x\) ist \(f(x) = 9\)?</p>`,
          T`<p>Each pair of input and output is a point: \(x\) to the right, \(f(x)\) upwards. Together, all the points form the <strong>graph</strong> of \(f(x) = 2x + 1\). Slide the point along the graph.</p><p>For which input \(x\) is \(f(x) = 9\)?</p>`),
        widget: (el) => graphPoint(el, {
          f: machine, x: [0, 6], y: [0, 13], step: 0.5, value: 1, xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [0, 3, 6, 9, 12],
          sliderLabel: L('Eingabe x', 'Input x'), format: (v) => num(v, 1), xLabel: 'x', yLabel: 'f(x)',
          readout: (x, y) => 'f(' + num(x, 1) + ') = ' + num(y, 1)
        }),
        answer: 4,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: machine(9), message: L('Das ist f(9) – du hast 9 eingesetzt. Gesucht ist die Eingabe, die 9 ergibt.', 'That is f(9) – you put 9 in. We want the input that gives 9.') }],
        scaffold: {
          body: L('<p>Rückwärts gedacht: Welche Zahl muss die Maschine vor dem „+ 1“ haben, damit am Ende 9 herauskommt?</p>',
            '<p>Think backwards: which number must the machine have before the “+ 1” so that 9 comes out at the end?</p>'),
          options: [
            { value: 8, label: '8' },
            { value: 10, label: '10', why: L('10 + 1 = 11, nicht 9.', '10 + 1 = 11, not 9.') },
            { value: 4.5, label: L('4,5', '4.5'), why: L('Das ist 9 halbiert. Zuerst die 1 abziehen, dann halbieren.', 'That is 9 halved. First take away the 1, then halve.') }
          ],
          answer: 8,
          explain: L('8 + 1 = 9. Und 8 ist das Doppelte welcher Zahl?', '8 + 1 = 9. And 8 is double which number?')
        },
        explain: L(T`<p>\(f(4) = 2 \cdot 4 + 1 = 9\). Am Graphen liest du rückwärts: auf der Höhe 9 waagerecht hinüber zum Graphen, dann senkrecht hinunter zur \(x\)-Achse.</p>`,
          T`<p>\(f(4) = 2 \cdot 4 + 1 = 9\). On the graph you read backwards: across from height 9 to the graph, then straight down to the \(x\)-axis.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Graphen zeigen oft, wie sich etwas mit der Zeit ändert. Ein Market Maker kauft und verkauft laufend Aktien; wie viele er gerade hält, heißt sein <strong>Inventar</strong>. Der Graph zeigt das Inventar \(I(t)\) nach \(t\) Stunden.</p><p>Wie groß ist \(I(3)\)?</p>`,
          T`<p>Graphs often show how something changes over time. A market maker keeps buying and selling shares; the number of shares held right now is the <strong>inventory</strong>. The graph shows the inventory \(I(t)\) after \(t\) hours.</p><p>What is \(I(3)\)?</p>`),
        widget: inventoryChart,
        answer: INVENTORY[3],
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Suche \(t = 3\) auf der waagerechten Achse und lies die Höhe des Punktes darüber ab.`, T`Find \(t = 3\) on the horizontal axis and read off the height of the dot above it.`),
        mistakes: [{ value: INVENTORY[2], message: L('Das ist der dritte Punkt – er gehört zu t = 2, denn die Zeit beginnt bei t = 0.', 'That is the third dot – it belongs to t = 2, because time starts at t = 0.') }],
        explain: L(T`<p>\(I(3) = ${INVENTORY[3]}\): Nach 3 Stunden hält er ${INVENTORY[3]} Aktien. Hier heißt die Funktion \(I\) und die Eingabe \(t\) – die Namen sind frei wählbar. Ein negativer Wert wie \(I(4) = ${INVENTORY[4]}\) heißt: Er hat ${-INVENTORY[4]} Aktien mehr verkauft als gekauft.</p>`,
          T`<p>\(I(3) = ${INVENTORY[3]}\): after 3 hours the market maker holds ${INVENTORY[3]} shares. Here the function is called \(I\) and the input \(t\) – you may pick any names. A negative value such as \(I(4) = ${INVENTORY[4]}\) means that ${-INVENTORY[4]} more shares have been sold than bought.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Eine Funktion ordnet jeder Eingabe <em>genau eine</em> Ausgabe zu. Welche dieser Zuordnungen kann deshalb <strong>keine</strong> Funktion sein?</p>',
          '<p>A function assigns <em>exactly one</em> output to each input. Which of these assignments therefore <strong>cannot</strong> be a function?</p>'),
        options: [
          { value: 'a', label: '1 → 4;  2 → 5;  3 → 6', why: L('Hier hat jede Eingabe genau eine Ausgabe – eine Funktion.', 'Here each input has exactly one output – a function.') },
          { value: 'b', label: '1 → 7;  2 → 7;  3 → 7', why: L('Erlaubt: Verschiedene Eingaben dürfen dieselbe Ausgabe haben. Diese Maschine gibt eben immer 7 aus.', 'Allowed: different inputs may share an output. This machine simply always gives 7.') },
          { value: 'c', label: '1 → 2;  1 → 3;  2 → 4' }
        ],
        answer: 'c',
        explain: L('<p>Bei der dritten liefert die Eingabe 1 einmal 2 und einmal 3. Eine Maschine, die bei derselben Eingabe mal dies, mal das ausgibt, ist keine Funktion. Für Zufall braucht man ein anderes Werkzeug: Wahrscheinlichkeiten.</p>',
          '<p>In the third one, the input 1 gives 2 once and 3 once. A machine that gives different results for the same input is not a function. Randomness needs a different tool: probabilities.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine andere Maschine: \(f(x) = 3x - 2\). Wie groß ist \(f(4)\)?</p>`, T`<p>A different machine: \(f(x) = 3x - 2\). What is \(f(4)\)?</p>`),
        answer: 3 * 4 - 2,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 12, message: L('Das ist erst 3 · 4 – die 2 muss noch abgezogen werden.', 'That is only 3 · 4 – you still have to subtract 2.') },
          { value: 14, message: L('Die Formel sagt minus 2, nicht plus 2.', 'The formula says minus 2, not plus 2.') }
        ],
        explain: T`<p>\(f(4) = 3 \cdot 4 - 2 = 10\).</p>`
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Dieselbe Funktion \(f(x) = 3x - 2\): Welche Eingabe \(x\) liefert die Ausgabe \(13\)?</p>`, T`<p>The same function \(f(x) = 3x - 2\): which input \(x\) gives the output \(13\)?</p>`),
        answer: 5,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 3 * 13 - 2, message: L('Das ist f(13). Gesucht ist das x mit f(x) = 13.', 'That is f(13). We want the x with f(x) = 13.') },
          { value: 11 / 3, message: L('Rückwärts musst du die 2 wieder <em>addieren</em>: (13 + 2) : 3.', 'Going backwards you have to <em>add</em> the 2 back: (13 + 2) ÷ 3.') }
        ],
        explain: L(T`<p>\(3x - 2 = 13\) heißt \(3x = 15\), also \(x = 5\). Probe: \(f(5) = 15 - 2 = 13\).</p>`, T`<p>\(3x - 2 = 13\) means \(3x = 15\), so \(x = 5\). Check: \(f(5) = 15 - 2 = 13\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2: Growth by a fixed factor ----------

  const MOON_KM = Math.round((0.1 * Math.pow(2, 42)) / 1e6 / 1000) * 1000;
  const EVEREST_FOLDS = (() => {
    let n = 0;
    while (0.1 * Math.pow(2, n) <= 8849000) n += 1;
    return n;
  })();
  const PAPER = (n) => 0.1 * Math.pow(2, n);
  // First day on which 2^n euros beat 100·n euros.
  const CROSS_DAY = (() => {
    let n = 1;
    while (Math.pow(2, n) <= 100 * n) n += 1;
    return n;
  })();

  SL.registerCardLesson({
    id: 'wz1-wachstum',
    area: AREA,
    level: 1,
    order: 2,
    title: L('Wachstum mit festem Faktor', 'Growth by a fixed factor'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Blatt Papier ist etwa 0,1 mm dick. Stell dir vor, du könntest es 42-mal hintereinander in der Mitte falten. Wie dick wäre der gefaltete Stapel?</p>',
          '<p>A sheet of paper is about 0.1 mm thick. Imagine you could fold it in half 42 times in a row. How thick would the folded stack be?</p>'),
        options: [
          { value: 'cm', label: L('Ein paar Zentimeter', 'A few centimetres'), why: L('So schätzen die meisten. 42 Blätter <em>übereinander</em> wären wirklich nur 4,2 mm – aber beim Falten verdoppelt sich die Zahl der Lagen jedes Mal.', 'That’s what most people guess. 42 sheets <em>stacked</em> would indeed be only 4.2 mm – but each fold doubles the number of layers.') },
          { value: 'house', label: L('So hoch wie ein Haus', 'As tall as a house'), why: L('Viel zu wenig – du wirst staunen.', 'Far too little – prepare to be amazed.') },
          { value: 'everest', label: L('So hoch wie der Mount Everest', 'As high as Mount Everest'), why: L('Den Everest überragt der Stapel schon nach ' + EVEREST_FOLDS + ' Faltungen – und dann geht es weiter.', 'The stack passes Everest after just ' + EVEREST_FOLDS + ' folds – and it keeps going.') },
          { value: 'moon', label: L('Bis über den Mond hinaus', 'Beyond the Moon'), why: L('Unglaublich, aber wahr – wir rechnen es nach.', 'Incredible but true – we’ll check it.') }
        ],
        explain: L('<p>Tatsächlich bis über den Mond: 0,1 mm, 42-mal verdoppelt, sind rund ' + num(MOON_KM, 0) + ' km – der Mond ist etwa ' + num(384000, 0) + ' km entfernt. (Echtes Papier lässt sich allerdings kaum öfter als 7-mal falten.)</p><p>Wie kann das sein? Schauen wir uns die ersten Faltungen an.</p>',
          '<p>Beyond the Moon indeed: 0.1 mm, doubled 42 times, is about ' + num(MOON_KM, 0) + ' km – the Moon is about ' + num(384000, 0) + ' km away. (Real paper, though, can hardly be folded more than 7 times.)</p><p>How can that be? Let’s look at the first few folds.</p>')
      },
      {
        type: 'number',
        body: L('<p>Eine Faltung verdoppelt die Dicke: Aus 0,1 mm werden 0,2 mm. Wie dick ist das Papier nach <strong>3</strong> Faltungen?</p>',
          '<p>One fold doubles the thickness: 0.1 mm becomes 0.2 mm. How thick is the paper after <strong>3</strong> folds?</p>'),
        answer: PAPER(3),
        unit: 'mm',
        percentHint: false,
        hint: L('Verdopple Schritt für Schritt: 0,1 → 0,2 → …', 'Double step by step: 0.1 → 0.2 → …'),
        mistakes: [
          { value: 0.4, message: L('Jede Faltung verdoppelt die Dicke – sie legt nicht jedes Mal nur 0,1 mm dazu.', 'Each fold doubles the thickness – it doesn’t just add 0.1 mm each time.') },
          { value: 0.6, message: L('0,2 · 3 rechnet dreimal die erste Faltung. Verdopple Schritt für Schritt.', '0.2 · 3 counts the first fold three times. Double step by step.') }
        ],
        explain: L(T`<p>\(0{,}1 \to 0{,}2 \to 0{,}4 \to 0{,}8\) mm. Jede Faltung verdoppelt die Dicke.</p>`, T`<p>\(0.1 \to 0.2 \to 0.4 \to 0.8\) mm. Each fold doubles the thickness.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Nach 10 Faltungen ist die Dicke \(0{,}1 \cdot 2 \cdot 2 \cdots 2\) mm – mit zehn Zweien. Wie schreibt man das kürzer?</p>`,
          T`<p>After 10 folds the thickness is \(0.1 \cdot 2 \cdot 2 \cdots 2\) mm – with ten twos. How do you write that more briefly?</p>`),
        widget: tableWidget([[L('Faltungen', 'Folds'), 0, 1, 2, 3], ['mm', ...[0, 1, 2, 3].map(PAPER)]]),
        options: [
          { value: 'pow', label: L(T`\(0{,}1 \cdot 2^{10}\)`, T`\(0.1 \cdot 2^{10}\)`) },
          { value: 'times', label: L(T`\(0{,}1 \cdot 2 \cdot 10\)`, T`\(0.1 \cdot 2 \cdot 10\)`), why: L('Das wäre 0,1 · 20 – als hätte man zehnmal 2 <em>addiert</em>. Wir <em>multiplizieren</em> aber zehnmal mit 2.', 'That would be 0.1 · 20 – as if you had <em>added</em> 2 ten times. But we <em>multiply</em> by 2 ten times.') },
          { value: 'square', label: L(T`\(0{,}1 \cdot 10^{2}\)`, T`\(0.1 \cdot 10^{2}\)`), why: L(T`\(10^2 = 10 \cdot 10\). Hier wird aber die 2 zehnmal mit sich selbst multipliziert.`, T`\(10^2 = 10 \cdot 10\). Here, though, 2 is multiplied by itself ten times.`) }
        ],
        answer: 'pow',
        explain: L(T`<p>\(2^{10}\), gelesen „2 hoch 10“, ist das Produkt von zehn Zweien. Die hochgestellte Zahl, die <strong>Hochzahl</strong> oder der Exponent, zählt die Faktoren.</p>`,
          T`<p>\(2^{10}\), read “2 to the power of 10”, is the product of ten twos. The raised number, the <strong>exponent</strong>, counts the factors.</p>`)
      },
      {
        type: 'number',
        given: L('Das Papier ist anfangs 0,1 mm dick; jede Faltung verdoppelt seine Dicke.', 'The paper starts out 0.1 mm thick; each fold doubles its thickness.'),
        body: L('<p>Wie dick ist das Papier also nach 10 Faltungen?</p>', '<p>So how thick is the paper after 10 folds?</p>'),
        answer: PAPER(10),
        unit: 'mm',
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Das ist 0,1 · 2 · 10. Verdoppeln heißt: zehnmal hintereinander mal 2.', 'That is 0.1 · 2 · 10. Doubling means: times 2, ten times in a row.') },
          { value: 10, message: L('Das ist 0,1 · 10². Gesucht ist 0,1 · 2¹⁰.', 'That is 0.1 · 10². We want 0.1 · 2¹⁰.') },
          { value: 1024, message: L('Das ist 2¹⁰ – jetzt noch mit den 0,1 mm des Blatts multiplizieren.', 'That is 2¹⁰ – now multiply by the 0.1 mm of the sheet.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viel ist \(2^{10}\)? Tipp: \(2^5 = 32\).</p>`, T`<p>What is \(2^{10}\)? Tip: \(2^5 = 32\).</p>`),
          options: [
            { value: 20, label: '20', why: L('Das ist 2 · 10.', 'That is 2 · 10.') },
            { value: 100, label: '100', why: L('Das ist 10².', 'That is 10².') },
            { value: 1024, label: '1024' }
          ],
          answer: 1024,
          explain: T`\(2^{10} = 32 \cdot 32 = 1024\).`
        },
        explain: L(T`<p>\(0{,}1 \cdot 2^{10} = 0{,}1 \cdot 1024 = ${tex(PAPER(10), 1)}\) mm – schon über 10 cm. Nach 20 Faltungen wären es rund ${num(PAPER(20) / 1000, 0)} m.</p>`,
          T`<p>\(0.1 \cdot 2^{10} = 0.1 \cdot 1024 = ${tex(PAPER(10), 1)}\) mm – already more than 10 cm. After 20 folds it would be about ${num(PAPER(20) / 1000, 0)} m.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zwei Angebote. A: Nach \(n\) Tagen bekommst du \(100 \cdot n\) Euro – jeden Tag 100 € mehr. B: Nach \(n\) Tagen bekommst du \(2^n\) Euro – jeden Tag doppelt so viel.</p><p>Ab welchem Tag bringt B mehr als A? Probiere es mit dem Schieberegler aus.</p>`,
          T`<p>Two offers. A: after \(n\) days you get \(100 \cdot n\) euros – €100 more every day. B: after \(n\) days you get \(2^n\) euros – double every day.</p><p>From which day on does B pay more than A? Try it with the slider.</p>`),
        widget: linVsExp,
        answer: CROSS_DAY,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: CROSS_DAY - 1, message: L('An Tag ' + (CROSS_DAY - 1) + ' hat B ' + eur(Math.pow(2, CROSS_DAY - 1), 0) + ', A aber ' + eur(100 * (CROSS_DAY - 1), 0) + ' – A liegt noch vorn.', 'On day ' + (CROSS_DAY - 1) + ' B has ' + eur(Math.pow(2, CROSS_DAY - 1), 0) + ', but A has ' + eur(100 * (CROSS_DAY - 1), 0) + ' – A is still ahead.') },
          { value: 7, message: L('An Tag 7 hat B 128 € – mehr als 100 €, aber A hat da schon 700 €.', 'On day 7 B has €128 – more than €100, but by then A already has €700.') }
        ],
        explain: L(T`<p>An Tag 9: \(2^9 = 512 &lt; 900\). An Tag 10: \(2^{10} = 1024 &gt; 1000\). Danach zieht B davon: An Tag 14 steht es \(${big(Math.pow(2, 14))}\) zu \(1400\) Euro.</p>`,
          T`<p>On day 9: \(2^9 = 512 &lt; 900\). On day 10: \(2^{10} = 1024 &gt; 1000\). After that B pulls away: on day 14 it is \(${big(Math.pow(2, 14))}\) against \(1400\) euros.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Angebot A: nach \(n\) Tagen \(100 \cdot n\) Euro; Angebot B: nach \(n\) Tagen \(2^n\) Euro.`,
          T`Offer A: \(100 \cdot n\) euros after \(n\) days; offer B: \(2^n\) euros after \(n\) days.`),
        body: L('<p>Was unterscheidet die beiden Angebote grundsätzlich?</p>', '<p>What is the basic difference between the two offers?</p>'),
        options: [
          { value: 'right', label: L('A zählt jeden Tag denselben Betrag dazu, B multipliziert jeden Tag mit demselben Faktor.', 'A adds the same amount every day, B multiplies by the same factor every day.') },
          { value: 'bigger', label: L('B ist immer größer als A.', 'B is always larger than A.'), why: L('Am Anfang nicht: An Tag 1 hat A 100 €, B nur 2 €.', 'Not at the start: on day 1 A has €100, B only €2.') },
          { value: 'slow', label: L('A wächst auf Dauer schneller, weil es so stark beginnt.', 'A grows faster in the long run because it starts so strongly.'), why: L('Der Schieberegler zeigt das Gegenteil: B überholt und zieht davon.', 'The slider shows the opposite: B overtakes and pulls away.') }
        ],
        answer: 'right',
        explain: L('<p>Gleicher <em>Zuwachs</em> pro Schritt heißt <strong>linear</strong>, gleicher <em>Faktor</em> pro Schritt heißt <strong>exponentiell</strong>. Mit einem Faktor größer als 1 gewinnt exponentielles Wachstum auf Dauer – egal, wie klein es beginnt.</p>',
          '<p>The same <em>increase</em> per step is called <strong>linear</strong>, the same <em>factor</em> per step <strong>exponential</strong>. With a factor above 1, exponential growth wins in the long run – however small it starts.</p>')
      },
      {
        type: 'number',
        body: L('<p>Es geht auch abwärts. Eine Menge halbiert sich in jedem Schritt: 800 → 400 → 200 → … Wie viel ist nach <strong>5</strong> Halbierungen übrig?</p>',
          '<p>It works downwards too. A quantity halves at every step: 800 → 400 → 200 → … How much is left after <strong>5</strong> halvings?</p>'),
        answer: 800 / Math.pow(2, 5),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 160, message: L('800 : 5 teilt einmal durch 5. Halbieren heißt: fünfmal hintereinander durch 2.', '800 ÷ 5 divides by 5 once. Halving means dividing by 2 five times in a row.') },
          { value: 50, message: L('Das sind erst vier Halbierungen.', 'That is only four halvings.') }
        ],
        scaffold: {
          body: L('<p>Durch welche Zahl teilst du insgesamt, wenn du fünfmal halbierst?</p>', '<p>What number do you divide by in total when you halve five times?</p>'),
          options: [
            { value: 5, label: '5', why: L('Das wäre einmal durch 5 – nicht fünfmal durch 2.', 'That would be dividing by 5 once – not by 2 five times.') },
            { value: 10, label: '10', why: L('2 + 2 + 2 + 2 + 2 = 10 – aber die Zweien werden multipliziert.', '2 + 2 + 2 + 2 + 2 = 10 – but the twos multiply.') },
            { value: 32, label: '32' }
          ],
          answer: 32,
          explain: T`\(2^5 = 2 \cdot 2 \cdot 2 \cdot 2 \cdot 2 = 32\).`
        },
        explain: L(T`<p>\(800 \cdot \left(\tfrac12\right)^5 = \tfrac{800}{32} = 25\). Halbieren ist Wachstum mit dem Faktor \(\tfrac12\).</p>`,
          T`<p>\(800 \cdot \left(\tfrac12\right)^5 = \tfrac{800}{32} = 25\). Halving is growth by the factor \(\tfrac12\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Allgemein: Wächst eine Größe in jedem Schritt mit dem Faktor \(a\), dann ist sie nach \(x\) Schritten</p>\[\text{Start} \cdot a^x.\]<p>Der Faktor muss nicht 2 sein. Eine Größe startet bei 100 und wächst jede Stunde mit dem Faktor 1,5. Wie groß ist sie nach 2 Stunden?</p>`,
          T`<p>In general: if a quantity grows by the factor \(a\) at every step, then after \(x\) steps it is</p>\[\text{start} \cdot a^x.\]<p>The factor doesn’t have to be 2. A quantity starts at 100 and grows by the factor 1.5 every hour. How large is it after 2 hours?</p>`),
        answer: 100 * 1.5 * 1.5,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`\(100 \cdot 1{,}5 \cdot 1{,}5\)`, T`\(100 \cdot 1.5 \cdot 1.5\)`),
        mistakes: [
          { value: 200, message: L('Das ist 100 + 50 + 50. In der zweiten Stunde kommt aber die Hälfte von 150 dazu, nicht von 100.', 'That is 100 + 50 + 50. In the second hour, though, half of 150 is added, not half of 100.') },
          { value: 300, message: L('100 · 1,5 · 2 multipliziert einmal mit 2. Es wird aber zweimal mit 1,5 multipliziert.', '100 · 1.5 · 2 multiplies by 2 once. But it should be multiplied by 1.5 twice.') }
        ],
        explain: L(T`<p>\(100 \cdot 1{,}5^2 = 100 \cdot 2{,}25 = 225\). Der Faktor 1,5 heißt: +50 % pro Stunde – jeweils vom aktuellen Wert.</p>`,
          T`<p>\(100 \cdot 1.5^2 = 100 \cdot 2.25 = 225\). The factor 1.5 means +50% per hour – each time of the current value.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Der Graph zeigt \(a^x\) für \(x = 0, 1, \dots, 6\): Start 1, Faktor \(a\) pro Schritt. Verändere \(a\). Für welche Faktoren <strong>fallen</strong> die Punkte?</p>`,
          T`<p>The graph shows \(a^x\) for \(x = 0, 1, \dots, 6\): start 1, factor \(a\) per step. Change \(a\). For which factors do the dots <strong>fall</strong>?</p>`),
        widget: powerDots,
        options: [
          { value: 'gt1', label: L(T`für \(a\) größer als 1`, T`for \(a\) greater than 1`), why: L('Dann wächst die Größe: Jeder Schritt multipliziert mit mehr als 1.', 'Then the quantity grows: every step multiplies by more than 1.') },
          { value: 'eq1', label: L(T`für \(a = 1\)`, T`for \(a = 1\)`), why: L('Mal 1 ändert nichts: Alle Punkte bleiben auf der Höhe 1.', 'Times 1 changes nothing: all dots stay at height 1.') },
          { value: 'lt1', label: L(T`für \(a\) zwischen 0 und 1`, T`for \(a\) between 0 and 1`) }
        ],
        answer: 'lt1',
        explain: L(T`<p>Ein Faktor unter 1 lässt die Größe schrumpfen – wie beim Halbieren mit \(a = \tfrac12\). Alle Punktreihen beginnen bei \(a^0 = 1\): null Schritte, nichts verändert.</p>`,
          T`<p>A factor below 1 makes the quantity shrink – as with halving, where \(a = \tfrac12\). Every row of dots starts at \(a^0 = 1\): zero steps, nothing changed.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine Zahl beginnt bei 1 und verdoppelt sich in jedem Schritt. Nach wie vielen Schritten ist sie zum ersten Mal größer als 1000?</p>',
          '<p>A number starts at 1 and doubles at every step. After how many steps is it larger than 1000 for the first time?</p>'),
        answer: 10,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 500, message: L('1000 : 2 halbiert nur einmal. Zähle die Verdopplungen: 1, 2, 4, 8, …', '1000 ÷ 2 only halves once. Count the doublings: 1, 2, 4, 8, …') },
          { value: 9, message: L('Nach 9 Schritten sind es 2⁹ = 512 – noch keine 1000.', 'After 9 steps it is 2⁹ = 512 – not yet 1000.') }
        ],
        scaffold: {
          body: L('<p>Zähl mit: 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, … Was kommt als Nächstes?</p>', '<p>Count along: 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, … What comes next?</p>'),
          options: [
            { value: 768, label: '768', why: L('Das ist 512 + 256. Verdoppeln heißt 512 + 512.', 'That is 512 + 256. Doubling means 512 + 512.') },
            { value: 1000, label: '1000', why: L('Verdopple: 512 · 2.', 'Double it: 512 · 2.') },
            { value: 1024, label: '1024' }
          ],
          answer: 1024,
          explain: L('512 · 2 = 1024 – das ist der zehnte Schritt.', '512 · 2 = 1024 – that is the tenth step.')
        },
        explain: L(T`<p>\(2^9 = 512\) reicht noch nicht, \(2^{10} = 1024\) schon. Eine praktische Merkhilfe: <strong>10 Verdopplungen sind etwa ein Faktor 1000.</strong></p>`,
          T`<p>\(2^9 = 512\) is not enough yet, \(2^{10} = 1024\) is. A handy rule of thumb: <strong>10 doublings are roughly a factor of 1000.</strong></p>`)
      },
      {
        type: 'number',
        noHelp: true,
        given: L('Jede Faltung in der Mitte verdoppelt die Dicke des Papiers.', 'Each fold in half doubles the thickness of the paper.'),
        body: L('<p>Zurück zum Papier (0,1 mm dick): Nach wie vielen Faltungen wäre es zum ersten Mal dicker als 1 m, also 1000 mm?</p>',
          '<p>Back to the paper (0.1 mm thick): after how many folds would it first be thicker than 1 m, that is 1000 mm?</p>'),
        answer: 14,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 13, message: L(T`\(0{,}1 \cdot 2^{13} = ${tex(PAPER(13), 1)}\) mm – knapp unter 1 m.`, T`\(0.1 \cdot 2^{13} = ${tex(PAPER(13), 1)}\) mm – just under 1 m.`) },
          { value: 10, message: L('Nach 10 Faltungen sind es erst 102,4 mm.', 'After 10 folds it is only 102.4 mm.') }
        ],
        explain: L(T`<p>\(0{,}1 \cdot 2^{13} = ${tex(PAPER(13), 1)}\) mm reicht noch nicht, \(0{,}1 \cdot 2^{14} = ${tex(PAPER(14), 1)}\) mm schon: 14 Faltungen.</p>`,
          T`<p>\(0.1 \cdot 2^{13} = ${tex(PAPER(13), 1)}\) mm is not enough yet, \(0.1 \cdot 2^{14} = ${tex(PAPER(14), 1)}\) mm is: 14 folds.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einem Händler-Chat verdreifacht sich jede Stunde die Zahl der Leute, die ein Gerücht kennen. Um 9 Uhr kennen es 2. Wie viele sind es um 12 Uhr?</p>',
          '<p>In a traders’ chat, the number of people who know a rumour triples every hour. At 9:00, 2 people know it. How many know it at 12:00?</p>'),
        answer: 2 * Math.pow(3, 3),
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 18, message: L('Von 9 bis 12 Uhr sind es drei Stunden, also dreimal mal 3.', 'From 9:00 to 12:00 is three hours, so three times by 3.') },
          { value: 216, message: L(T`\(6^3\) multipliziert auch den Start dreimal. Nur der Faktor bekommt die Hochzahl: \(2 \cdot 3^3\).`, T`\(6^3\) also multiplies the start three times. Only the factor gets the exponent: \(2 \cdot 3^3\).`) }
        ],
        explain: T`<p>\(2 \cdot 3^3 = 2 \cdot 27 = 54\).</p>`
      }
    ]
  });

  // ---------- Lesson 3: The number e ----------

  const compound = (n) => exp(n * Math.log1p(1 / n));
  const COMPOUND_STEPS = [
    [1, L('jährlich', 'yearly')],
    [2, L('halbjährlich', 'half-yearly')],
    [4, L('vierteljährlich', 'quarterly')],
    [12, L('monatlich', 'monthly')],
    [52, L('wöchentlich', 'weekly')],
    [365, L('täglich', 'daily')],
    [8760, L('stündlich', 'hourly')],
    [525600, L('jede Minute', 'every minute')],
    [31536000, L('jede Sekunde', 'every second')]
  ];
  const MONTHLY = compound(12);

  SL.registerCardLesson({
    id: 'wz1-e',
    area: AREA,
    level: 1,
    order: 3,
    title: L('Die Zahl e', 'The number e'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Eine (sehr großzügige) Bank zahlt 100 % Zinsen pro Jahr: Aus 1 € werden nach einem Jahr 2 €.</p><p>Eine andere Bank zahlt die Zinsen in vielen kleinen Portionen übers Jahr verteilt aus, und jede Portion bringt sofort selbst wieder Zinsen. Wie viel kann man so aus 1 € <strong>höchstens</strong> machen?</p>',
          '<p>A (very generous) bank pays 100% interest per year: €1 becomes €2 after one year.</p><p>Another bank pays the interest in many small portions spread over the year, and each portion immediately earns interest itself. What is the <strong>most</strong> you can turn €1 into this way?</p>'),
        slider: {
          label: L('Deine Schätzung', 'Your estimate'), min: 2, max: 10, step: 0.25, value: 4,
          format: (v) => (v >= 10 ? L('10 € oder mehr', '€10 or more') : eur(v, 2))
        },
        feedback(v) {
          const shown = v >= 10 ? L('10 € oder mehr', '€10 or more') : eur(v, 2);
          return L('Deine Schätzung: <strong>' + shown + '</strong>. Merk sie dir – in ein paar Karten kennst du die Antwort.', 'Your estimate: <strong>' + shown + '</strong>. Remember it – a few cards from now you’ll know the answer.') +
            (v >= 10 ? L(' Wächst es wirklich ohne Grenze? Wir prüfen es.', ' Does it really grow without limit? We’ll check.') : '');
        }
      },
      {
        type: 'number',
        body: L('<p>Fangen wir mit zwei Portionen an: zweimal im Jahr je 50 %. Nach einem halben Jahr wird aus 1 € also 1,50 €. Im zweiten Halbjahr gibt es 50 % auf die 1,50 €. Wie viel hast du am Jahresende?</p>',
          '<p>Let’s start with two portions: 50% twice a year. After half a year, €1 becomes €1.50. In the second half of the year you get 50% on the €1.50. How much do you have at the end of the year?</p>'),
        answer: compound(2),
        unit: '€',
        percentHint: false,
        hint: L('50 % von 1,50 € sind 0,75 €.', '50% of €1.50 is €0.75.'),
        mistakes: [
          { value: 2, message: L('Im zweiten Halbjahr gibt es 50 % von 1,50 €, nicht von 1 € – die Zinsen bringen selbst Zinsen.', 'In the second half of the year you get 50% of €1.50, not of €1 – the interest earns interest itself.') },
          { value: 3, message: L('Mal 2 wäre eine Verdopplung pro Halbjahr. Es gibt aber nur 50 %: Faktor 1,5.', 'Times 2 would double it every half-year. But it is only 50%: factor 1.5.') }
        ],
        explain: L(T`<p>\(1{,}50 + 0{,}75 = 2{,}25\) €, kurz: \(1{,}5 \cdot 1{,}5 = 1{,}5^2 = 2{,}25\). Das ist <strong>Zinseszins</strong>: Zinsen bringen selbst wieder Zinsen.</p>`,
          T`<p>\(1.50 + 0.75 = 2.25\), so €2.25 – in short, \(1.5 \cdot 1.5 = 1.5^2 = 2.25\). This is <strong>compound interest</strong>: interest earns interest itself.</p>`)
      },
      {
        type: 'number',
        given: L('Startguthaben 1 €.', 'Starting balance €1.'),
        body: L('<p>Jetzt vier Portionen: jedes Vierteljahr 25 %. Pro Vierteljahr wird das Guthaben also mit 1,25 multipliziert. Wie viel ist es am Jahresende?</p>',
          '<p>Now four portions: 25% every quarter. So each quarter the balance is multiplied by 1.25. How much is it at the end of the year?</p>'),
        answer: compound(4),
        answerText: L('1,25⁴ ≈ 2,44 €', '1.25⁴ ≈ €2.44'),
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Ohne Zinseszins wären es 2 €. Multipliziere viermal mit 1,25.', 'Without compounding it would be €2. Multiply by 1.25 four times.') },
          { value: 5, message: L('1,25 · 4 multipliziert nur einmal. Es wird viermal hintereinander mit 1,25 multipliziert.', '1.25 · 4 multiplies only once. You multiply by 1.25 four times in a row.') }
        ],
        scaffold: {
          body: L('<p>Wie kommst du von einem Vierteljahr zum nächsten?</p>', '<p>How do you get from one quarter to the next?</p>'),
          options: [
            { value: 'times', label: L('mal 1,25', 'times 1.25') },
            { value: 'plus', label: L('plus 0,25 €', 'plus €0.25'), why: L('Die Zinsen sind 25 % des <em>aktuellen</em> Guthabens – und das wächst.', 'The interest is 25% of the <em>current</em> balance – and that grows.') },
            { value: 'four', label: L('mal 4', 'times 4'), why: L('Pro Vierteljahr kommen nur 25 % dazu, also der Faktor 1,25.', 'Each quarter adds only 25%, so the factor is 1.25.') }
          ],
          answer: 'times',
          explain: L('Mal 1,25 – und das viermal.', 'Times 1.25 – four times over.')
        },
        explain: L(T`<p>\(1{,}25^4 \approx ${tex(compound(4), 2)}\) €. Mehr Portionen bringen mehr – aber der Zuwachs schrumpft: 2 → 2,25 → 2,44.</p>`,
          T`<p>\(1.25^4 \approx ${tex(compound(4), 2)}\), so about €${num(compound(4), 2)}. More portions bring more – but the gain shrinks: 2 → 2.25 → 2.44.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Startguthaben 1 €; die Bank zahlt 100 % Zinsen pro Jahr, verteilt auf \(n\) Portionen, und jede Portion bringt sofort selbst wieder Zinsen.`,
          T`Starting balance €1; the bank pays 100% interest per year, split into \(n\) portions, and each portion immediately earns interest itself.`),
        body: L(T`<p>Mit \(n\) Portionen gibt es pro Portion den Zinssatz \(\tfrac1n\) – bei \(n = 4\) also \(\tfrac14 = 25\,\%\). Welcher Ausdruck gibt den Betrag am Jahresende?</p>`,
          T`<p>With \(n\) portions, each portion pays the interest rate \(\tfrac1n\) – for \(n = 4\) that is \(\tfrac14 = 25\%\). Which expression gives the amount at the end of the year?</p>`),
        options: [
          { value: 'pow', label: T`\(\left(1 + \tfrac1n\right)^n\)` },
          { value: 'times', label: T`\(\left(1 + \tfrac1n\right) \cdot n\)`, why: L(T`Prüfe mit \(n = 2\): \(1{,}5 \cdot 2 = 3\), nicht 2,25. Es wird \(n\)-mal <em>multipliziert</em>.`, T`Check with \(n = 2\): \(1.5 \cdot 2 = 3\), not 2.25. You <em>multiply</em> \(n\) times.`) },
          { value: 'simple', label: T`\(1 + n \cdot \tfrac1n\)`, why: L('Das sind Zinsen ohne Zinseszins – immer genau 2 €.', 'That is interest without compounding – always exactly €2.') }
        ],
        answer: 'pow',
        explain: L(T`<p>Bei \(n\) Portionen wird \(n\)-mal mit \(1 + \tfrac1n\) multipliziert: \(n = 2\) ergibt \(1{,}5^2 = 2{,}25\), \(n = 4\) ergibt \(1{,}25^4 \approx 2{,}44\).</p>`,
          T`<p>With \(n\) portions you multiply by \(1 + \tfrac1n\) \(n\) times: \(n = 2\) gives \(1.5^2 = 2.25\), \(n = 4\) gives \(1.25^4 \approx 2.44\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Teile das Jahr immer feiner auf – monatlich, täglich, stündlich, jede Minute – und beobachte den Betrag \(\left(1 + \tfrac1n\right)^n\). Geh mindestens bis zur täglichen Verzinsung.</p>`,
          T`<p>Split the year ever more finely – monthly, daily, hourly, every minute – and watch the amount \(\left(1 + \tfrac1n\right)^n\). Go at least as far as daily compounding.</p>`),
        widget: (el, api) => limitRows(el, api, {
          steps: COMPOUND_STEPS, f: compound, scale: 3, digits: 5, start: 0, doneAt: 365,
          sliderLabel: L('Portionen pro Jahr', 'Portions per year'),
          button: L('Feiner aufteilen', 'Split more finely'),
          caption: L('Betrag am Jahresende in Euro; die Balken reichen bis 3 €.', 'Amount at the end of the year in euros; the bars go up to €3.')
        }),
        explain: L('Mit jeder Verfeinerung wächst der Betrag – aber um immer weniger.', 'With every refinement the amount grows – but by less and less.')
      },
      {
        type: 'choice',
        given: L(T`Bei 100 % Zinsen pro Jahr, verteilt auf \(n\) Portionen mit Zinseszins, werden aus 1 € am Jahresende \(\left(1 + \tfrac1n\right)^n\) Euro: jährlich ${eur(compound(1))}; halbjährlich ${eur(compound(2))}; vierteljährlich ≈ ${eur(compound(4))}; täglich ≈ ${eur(compound(365))}.`,
          T`At 100% interest per year, split into \(n\) portions with compounding, €1 becomes \(\left(1 + \tfrac1n\right)^n\) euros by the end of the year: yearly ${eur(compound(1))}; half-yearly ${eur(compound(2))}; quarterly ≈ ${eur(compound(4))}; daily ≈ ${eur(compound(365))}.`),
        body: L('<p>Was passiert, wenn du das Jahr immer weiter aufteilst?</p>', '<p>What happens as you keep splitting the year further?</p>'),
        options: [
          { value: 'limit', label: L('Der Betrag nähert sich einer Grenze knapp über 2,7 €.', 'The amount approaches a limit just above €2.70.') },
          { value: 'infinite', label: L('Er wächst ohne Grenze – mit genug Portionen wird man reich.', 'It grows without limit – with enough portions you get rich.'), why: L('Die Zuwächse werden so winzig, dass selbst Zinsen in jeder Sekunde nicht über 2,72 € hinauskommen.', 'The gains become so tiny that even interest every second doesn’t get past €2.72.') },
          { value: 'three', label: L('Er erreicht genau 3 €.', 'It reaches exactly €3.'), why: L('Schau auf die Werte: Auch bei jeder Sekunde bleibt er unter 2,72 €.', 'Look at the values: even every second it stays below €2.72.') }
        ],
        answer: 'limit',
        explain: L(T`<p>Die Grenze ist eine berühmte Zahl: \(e \approx 2{,}718\). Vergleiche mit deiner Schätzung vom Anfang.</p>`,
          T`<p>The limit is a famous number: \(e \approx 2.718\). Compare it with your estimate from the start.</p>`)
      },
      {
        type: 'info',
        title: L('Die Zahl e', 'The number e'),
        body: L(T`\[e = 2{,}718\,281\,8\ldots\]<p>Sie heißt <strong>Eulersche Zahl</strong>. Wie \(\pi\) hat sie unendlich viele Nachkommastellen ohne Muster. Sie ist der Wachstumsfaktor pro Zeiteinheit, wenn etwas mit 100 % pro Zeiteinheit <em>stetig</em> wächst – in jedem Augenblick ein kleines bisschen, wie bei unserer Bank.</p><p>Im Antwortfeld kannst du einfach <code>e</code> tippen, zum Beispiel <code>e^2</code> oder <code>exp(2)</code>.</p>`,
          T`\[e = 2.718\,281\,8\ldots\]<p>It is called <strong>Euler’s number</strong>. Like \(\pi\), it has infinitely many decimals without a pattern. It is the growth factor per unit of time when something grows <em>continuously</em> at 100% per unit of time – a tiny bit at every instant, as with our bank.</p><p>In the answer box you can simply type <code>e</code>, for example <code>e^2</code> or <code>exp(2)</code>.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zwei Jahre stetige Verzinsung zu 100 %: Jedes Jahr wird mit \(e\) multipliziert, insgesamt also mit \(e \cdot e = e^2\). Was wird aus 1 €?</p>`,
          T`<p>Two years of continuous compounding at 100%: each year multiplies by \(e\), so overall by \(e \cdot e = e^2\). What does €1 become?</p>`),
        answer: exp(2),
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 2 * Math.E, message: L(T`\(2e\) heißt \(2 \cdot e\). Gesucht ist \(e \cdot e\).`, T`\(2e\) means \(2 \cdot e\). We want \(e \cdot e\).`) },
          { value: 4, message: L(T`Das wäre jährliche Verzinsung: \(2^2\). Stetig wird pro Jahr mit \(e\) multipliziert.`, T`That would be yearly compounding: \(2^2\). Continuously, each year multiplies by \(e\).`) }
        ],
        scaffold: {
          body: L(T`<p>Was bedeutet \(e^2\)?</p>`, T`<p>What does \(e^2\) mean?</p>`),
          options: [
            { value: 'ee', label: T`\(e \cdot e\)` },
            { value: 'twoe', label: T`\(2 \cdot e\)`, why: L('Die Hochzahl zählt Faktoren, sie ist selbst kein Faktor.', 'The exponent counts factors; it isn’t a factor itself.') },
            { value: 'plus', label: T`\(e + 2\)`, why: L('Potenzen sind wiederholtes Multiplizieren, nicht Addieren.', 'Powers are repeated multiplication, not addition.') }
          ],
          answer: 'ee',
          explain: L(T`Genau: \(e^2 = e \cdot e\).`, T`Exactly: \(e^2 = e \cdot e\).`)
        },
        explain: L(T`<p>\(e^2 \approx 2{,}718 \cdot 2{,}718 \approx ${tex(exp(2), 2)}\) €.</p>`, T`<p>\(e^2 \approx 2.718 \cdot 2.718 \approx ${tex(exp(2), 2)}\), so about €${num(exp(2), 2)}.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(e^x\) gibt es für jede Zahl \(x\) – auch für Brüche und negative Zahlen. Der Graph von \(f(x) = e^x\) füllt die Lücken zwischen den ganzen Zahlen. Schiebe \(x\) auf 0: Wie groß ist \(e^0\)?</p>`,
          T`<p>\(e^x\) exists for every number \(x\) – fractions and negative numbers included. The graph of \(f(x) = e^x\) fills the gaps between the whole numbers. Slide \(x\) to 0: what is \(e^0\)?</p>`),
        widget: (el) => graphPoint(el, {
          f: exp, x: [-2, 2], y: [0, 7.5], step: 0.1, value: 1,
          sliderLabel: 'x', format: (v) => num(v, 1), xLabel: 'x', yLabel: 'eˣ',
          readout: (x, y) => 'e<sup>' + num(x, 1) + '</sup> ≈ ' + num(y, 3)
        }),
        answer: 1,
        percentHint: false,
        mistakes: [
          { value: 0, message: L(T`Null Faktoren ergeben nicht 0, sondern 1 – genau wie \(2^0 = 1\).`, T`Zero factors don’t give 0 but 1 – just like \(2^0 = 1\).`) },
          { value: Math.E, message: L(T`Das ist \(e^1\).`, T`That is \(e^1\).`) }
        ],
        explain: L(T`<p>\(e^0 = 1\) – wie jede Zahl hoch 0. Der Graph schneidet die senkrechte Achse bei 1. Nach links wird \(e^x\) immer kleiner, bleibt aber positiv.</p>`,
          T`<p>\(e^0 = 1\) – like any number to the power of 0. The graph crosses the vertical axis at 1. To the left, \(e^x\) keeps getting smaller but stays positive.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine negative Hochzahl bedeutet Kehrwert: \(e^{-1} = \tfrac1e\). Wie groß ist \(e^{-1}\) ungefähr?</p>`,
          T`<p>A negative exponent means taking the reciprocal: \(e^{-1} = \tfrac1e\). Roughly how large is \(e^{-1}\)?</p>`),
        answer: 1 / Math.E,
        answerText: L('1/e ≈ 0,368', '1/e ≈ 0.368'),
        percentHint: false,
        mistakes: [
          { value: -Math.E, message: L('Eine negative Hochzahl macht die Zahl nicht negativ, sondern bildet den Kehrwert: 1 geteilt durch e.', 'A negative exponent doesn’t make the number negative – it takes the reciprocal: 1 divided by e.') },
          { value: -1 / Math.E, message: L('Kehrwert ja, aber ohne Minuszeichen: e hoch −1 ist positiv.', 'Reciprocal yes, but without the minus sign: e to the power of −1 is positive.') }
        ],
        scaffold: {
          body: L(T`<p>Zum Aufwärmen: Wie viel ist \(2^{-1}\)?</p>`, T`<p>As a warm-up: what is \(2^{-1}\)?</p>`),
          options: [
            { value: 'half', label: T`\(\tfrac12\)` },
            { value: 'minus2', label: T`\(-2\)`, why: L('Das Minus in der Hochzahl heißt „Kehrwert“, nicht „negativ“.', 'The minus in the exponent means “reciprocal”, not “negative”.') },
            { value: 'minushalf', label: T`\(-\tfrac12\)`, why: L('Der Kehrwert von 2 ist ½ – ohne Minuszeichen.', 'The reciprocal of 2 is ½ – without a minus sign.') }
          ],
          answer: 'half',
          explain: L(T`\(2^{-1} = \tfrac12\). Genauso ist \(e^{-1} = \tfrac1e\).`, T`\(2^{-1} = \tfrac12\). In the same way \(e^{-1} = \tfrac1e\).`)
        },
        explain: L(T`<p>\(e^{-1} = \tfrac{1}{2{,}718} \approx ${tex(1 / Math.E, 3)}\). Diese Zahl begegnet dir in der nächsten Lektion ständig.</p>`,
          T`<p>\(e^{-1} = \tfrac{1}{2.718} \approx ${tex(1 / Math.E, 3)}\). You’ll meet this number all the time in the next lesson.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Wieder 100 % Zinsen pro Jahr, jetzt <strong>monatlich</strong> verzinst (n = 12). Was wird aus 1 €?</p>',
          '<p>Again 100% interest per year, now compounded <strong>monthly</strong> (n = 12). What does €1 become?</p>'),
        answer: MONTHLY,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Das wäre ohne Zinseszins.', 'That would be without compounding.') },
          { value: Math.E, message: L('e ist die Grenze für unendlich feine Portionen. Monatlich ist es etwas weniger.', 'e is the limit for infinitely fine portions. Monthly gives a little less.') }
        ],
        explain: L(T`<p>\(\left(1 + \tfrac{1}{12}\right)^{12} \approx ${tex(MONTHLY, 3)}\) € – schon nah an \(e \approx 2{,}718\).</p>`,
          T`<p>\(\left(1 + \tfrac{1}{12}\right)^{12} \approx ${tex(MONTHLY, 3)}\), so about €${num(MONTHLY, 2)} – already close to \(e \approx 2.718\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Drei Jahre stetige Verzinsung zu 100 %: Aus 1 € werden \(e^3\) Euro. Wie viel ist das?</p>`,
          T`<p>Three years of continuous compounding at 100%: €1 becomes \(e^3\) euros. How much is that?</p>`),
        answer: exp(3),
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 3 * Math.E, message: L(T`\(3e\) ist \(3 \cdot e\). Gesucht ist \(e \cdot e \cdot e\).`, T`\(3e\) is \(3 \cdot e\). We want \(e \cdot e \cdot e\).`) },
          { value: 8, message: L(T`Das wäre jährliche Verzinsung: \(2^3\).`, T`That would be yearly compounding: \(2^3\).`) }
        ],
        explain: L(T`<p>\(e^3 = e \cdot e \cdot e \approx ${tex(exp(3), 2)}\) €. Jährlich verzinst wären es nur \(2^3 = 8\) €.</p>`,
          T`<p>\(e^3 = e \cdot e \cdot e \approx ${tex(exp(3), 2)}\), so about €${num(exp(3), 2)}. With yearly compounding it would be only \(2^3 = 8\) euros.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: Exponential decay ----------

  const caffeine = (t) => 100 * Math.pow(0.87, t);
  const CAF8 = caffeine(8);
  const TEA = 40 * Math.pow(0.87, 3);
  const decayPieces = (n) => exp(n * Math.log1p(-1 / n));
  const DECAY_STEPS = [1, 2, 4, 10, 100, 1000, 10000].map((n) => [n, L('je ' + num(100 / n, 2) + ' % weg', num(100 / n, 2) + '% gone each')]);

  SL.registerCardLesson({
    id: 'wz1-zerfall',
    area: AREA,
    level: 1,
    order: 4,
    title: L('Exponentieller Zerfall', 'Exponential decay'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Dein Körper baut pro Stunde etwa 13 % des Koffeins ab, das gerade im Blut ist. Um 20 Uhr trinkst du einen Espresso mit 100 mg Koffein.</p><p>Wie viel ist um 4 Uhr morgens – 8 Stunden später – noch übrig?</p>',
          '<p>Each hour your body breaks down about 13% of the caffeine currently in your blood. At 8 pm you drink an espresso with 100 mg of caffeine.</p><p>How much is left at 4 am – 8 hours later?</p>'),
        options: [
          { value: 'none', label: L('Nichts: 8 · 13 % = 104 %', 'Nothing: 8 · 13% = 104%'), why: L('Diese Rechnung zieht jede Stunde 13 mg ab. Die 13 % gelten aber vom <em>aktuellen</em> Rest – und der wird kleiner.', 'That calculation removes 13 mg every hour. But the 13% apply to what is <em>currently</em> left – and that shrinks.') },
          { value: 'third', label: L('Etwa ein Drittel', 'About a third'), why: L('Gutes Gespür – gleich rechnen wir es nach.', 'Good instinct – we’ll work it out in a moment.') },
          { value: 'most', label: L('Fast alles, etwa 87 mg', 'Almost all of it, about 87 mg'), why: L('87 mg sind nach <em>einer</em> Stunde übrig. Danach geht der Abbau weiter.', '87 mg are left after <em>one</em> hour. The breakdown carries on after that.') }
        ],
        explain: L('Wir rechnen es Stunde für Stunde aus.', 'Let’s work it out hour by hour.')
      },
      {
        type: 'choice',
        body: L('<p>Nach einer Stunde sind 13 % abgebaut, also bleiben 87 % übrig. Mit welchem Faktor wird der Rest in <strong>jeder</strong> Stunde multipliziert?</p>',
          '<p>After one hour 13% has been broken down, so 87% remains. By which factor is the remainder multiplied in <strong>every</strong> hour?</p>'),
        options: [
          { value: 0.87, label: L('0,87', '0.87') },
          { value: 0.13, label: L('0,13', '0.13'), why: L('0,13 ist der Anteil, der verschwindet. Übrig bleiben 87 %.', '0.13 is the share that disappears. What remains is 87%.') },
          { value: 'minus', label: L('minus 13 mg', 'minus 13 mg'), why: L('Nur in der ersten Stunde sind 13 % genau 13 mg. Danach sind 13 % vom kleineren Rest weniger.', 'Only in the first hour is 13% exactly 13 mg. After that, 13% of the smaller remainder is less.') }
        ],
        answer: 0.87,
        layout: 'grid',
        explain: L('<p>Abbau um 13 % pro Stunde heißt: Faktor 0,87 pro Stunde. Ein Faktor unter 1 – wie beim Halbieren, nur langsamer.</p>',
          '<p>A breakdown of 13% per hour means a factor of 0.87 per hour. A factor below 1 – like halving, only slower.</p>')
      },
      {
        type: 'number',
        given: L('Um 20 Uhr 100 mg Koffein im Blut; pro Stunde werden 13 % des Rests abgebaut, also Faktor 0,87 pro Stunde.',
          '100 mg of caffeine in the blood at 8 pm; each hour 13% of the remainder is broken down, so a factor of 0.87 per hour.'),
        body: L('<p>Wie viel Koffein ist nach 8 Stunden noch übrig?</p>', '<p>How much caffeine is left after 8 hours?</p>'),
        answer: CAF8,
        unit: 'mg',
        percentHint: false,
        hint: L('Jede Stunde: mal 0,87. Potenzen kannst du direkt eintippen, etwa 0,87^2.', 'Every hour: times 0.87. You can type powers directly, such as 0.87^2.'),
        mistakes: [
          { value: 100 - 8 * 13, message: L('100 − 8 · 13 zieht jede Stunde 13 mg ab. Abgebaut werden aber 13 % vom aktuellen Rest.', '100 − 8 · 13 removes 13 mg every hour. But what’s broken down is 13% of the current remainder.') },
          { value: 0, message: L('Ganz verschwindet das Koffein nie: Jede Stunde bleiben 87 % des Rests.', 'The caffeine never disappears completely: every hour 87% of the remainder stays.') },
          { value: 100 * 0.87 * 8, message: L('100 · 0,87 · 8 multipliziert einmal mit 8. Es wird aber achtmal mit 0,87 multipliziert.', '100 · 0.87 · 8 multiplies by 8 once. But you multiply by 0.87 eight times.') }
        ],
        scaffold: {
          body: L(T`<p>Nach 2 Stunden: \(100 \cdot 0{,}87 \cdot 0{,}87\). Wie schreibst du das für 8 Stunden?</p>`, T`<p>After 2 hours: \(100 \cdot 0.87 \cdot 0.87\). How do you write that for 8 hours?</p>`),
          options: [
            { value: 'pow', label: L(T`\(100 \cdot 0{,}87^8\)`, T`\(100 \cdot 0.87^8\)`) },
            { value: 'times', label: L(T`\(100 \cdot 0{,}87 \cdot 8\)`, T`\(100 \cdot 0.87 \cdot 8\)`), why: L('Das multipliziert nur einmal mit 0,87 und dann mit 8.', 'That multiplies by 0.87 just once and then by 8.') },
            { value: 'minus', label: T`\(100 - 8 \cdot 13\)`, why: L('Das zieht jede Stunde gleich viel ab – linear statt exponentiell.', 'That subtracts the same amount every hour – linear instead of exponential.') }
          ],
          answer: 'pow',
          explain: L('Achtmal mal 0,87.', 'Times 0.87, eight times.')
        },
        explain: L(T`<p>\(100 \cdot 0{,}87^8 \approx ${tex(CAF8, 1)}\) mg – rund ein Drittel. Der Abbau wird langsamer, weil 13 % von immer weniger immer weniger sind.</p>`,
          T`<p>\(100 \cdot 0.87^8 \approx ${tex(CAF8, 1)}\) mg – about a third. The breakdown slows down because 13% of less and less is less and less.</p>`)
      },
      {
        type: 'choice',
        given: L('Um 20 Uhr 100 mg Koffein im Blut; pro Stunde werden 13 % des Rests abgebaut, also Faktor 0,87 pro Stunde.',
          '100 mg of caffeine in the blood at 8 pm; each hour 13% of the remainder is broken down, so a factor of 0.87 per hour.'),
        body: L('<p>Der Graph zeigt das Koffein über anderthalb Tage. Wird es in diesem Modell irgendwann <strong>genau 0</strong>?</p>',
          '<p>The graph shows the caffeine over a day and a half. Does it ever reach <strong>exactly 0</strong> in this model?</p>'),
        widget: (el) => graphPoint(el, {
          f: caffeine, x: [0, 36], y: [0, 100], step: 1, value: 8,
          sliderLabel: L('Stunden t', 'Hours t'), format: (v) => num(v, 0),
          xLabel: L('Stunden nach dem Espresso', 'Hours after the espresso'), yLabel: 'mg',
          readout: (t, y) => L('nach ' + num(t, 0) + ' h: noch ≈ ' + num(y, 1) + ' mg', 'after ' + num(t, 0) + ' h: ≈ ' + num(y, 1) + ' mg left')
        }),
        options: [
          { value: 'never', label: L('Nein – es wird immer weniger, erreicht 0 aber nie.', 'No – it keeps shrinking but never reaches 0.') },
          { value: 'eight', label: L('Ja, nach etwa 8 Stunden.', 'Yes, after about 8 hours.'), why: L('Nach 8 Stunden sind noch rund ' + num(CAF8, 0) + ' mg da.', 'After 8 hours about ' + num(CAF8, 0) + ' mg is still there.') },
          { value: 'linear', label: L('Ja, nach 100 : 13 ≈ 7,7 Stunden.', 'Yes, after 100 ÷ 13 ≈ 7.7 hours.'), why: L('So wäre es, wenn jede Stunde gleich viel – 13 mg – verschwände. Hier verschwinden 13 % vom Rest.', 'That would be the case if the same amount – 13 mg – vanished every hour. Here 13% of the remainder vanishes.') }
        ],
        answer: 'never',
        explain: L('<p>Jede Stunde bleiben 87 % des Rests – und 87 % von etwas Positivem sind wieder positiv. Die Kurve nähert sich 0, ohne sie zu erreichen. So sieht <strong>exponentieller Zerfall</strong> aus.</p>',
          '<p>Every hour 87% of the remainder stays – and 87% of something positive is positive again. The curve approaches 0 without reaching it. This is what <strong>exponential decay</strong> looks like.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Bei stetigem Zerfall verschwindet in jedem Augenblick ein winziger Teil. Teile eine Zeiteinheit in \(n\) Stücke; in jedem Stück verschwindet \(\tfrac1n\) vom Rest. Übrig bleibt \(\left(1 - \tfrac1n\right)^n\). Vergrößere \(n\): Welchem Wert nähert sich der Rest?</p>`,
          T`<p>In continuous decay a tiny part disappears at every instant. Split one unit of time into \(n\) pieces; in each piece \(\tfrac1n\) of the remainder disappears. What remains is \(\left(1 - \tfrac1n\right)^n\). Increase \(n\): which value does the remainder approach?</p>`),
        widget: (el, api) => limitRows(el, api, {
          steps: DECAY_STEPS, f: decayPieces, scale: 1, digits: 5, start: 2,
          sliderLabel: L('Stücke', 'Pieces')
        }),
        options: [
          { value: 'inv', label: L(T`\(\tfrac1e \approx 0{,}368\)`, T`\(\tfrac1e \approx 0.368\)`) },
          { value: 'zero', label: L('0 – am Ende ist alles weg', '0 – in the end everything is gone'), why: L('Jedes Stück nimmt nur einen Teil des <em>Rests</em> – nie alles.', 'Each piece takes only part of the <em>remainder</em> – never all of it.') },
          { value: 'half', label: '½', why: L('Schau auf die Werte für großes n: Sie liegen deutlich unter 0,5.', 'Look at the values for large n: they are clearly below 0.5.') }
        ],
        answer: 'inv',
        explain: L(T`<p>So wie \(\left(1 + \tfrac1n\right)^n\) gegen \(e\) geht, geht \(\left(1 - \tfrac1n\right)^n\) gegen \(\tfrac1e = e^{-1}\). Stetiger Zerfall in diesem Tempo heißt also: Pro Zeiteinheit wird mit \(e^{-1}\) multipliziert, nach \(t\) Zeiteinheiten mit \(e^{-t}\).</p>`,
          T`<p>Just as \(\left(1 + \tfrac1n\right)^n\) approaches \(e\), \(\left(1 - \tfrac1n\right)^n\) approaches \(\tfrac1e = e^{-1}\). So continuous decay at this pace means: each unit of time multiplies by \(e^{-1}\), and \(t\) units of time by \(e^{-t}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Nicht alles zerfällt gleich schnell. Die <strong>Rate</strong> \(\lambda\) (der griechische Buchstabe Lambda) regelt das Tempo:</p>\[f(t) = e^{-\lambda t}.\]<p>Verändere \(\lambda\). Was passiert mit der Kurve, wenn \(\lambda\) größer wird?</p>`,
          T`<p>Not everything decays equally fast. The <strong>rate</strong> \(\lambda\) (the Greek letter lambda) sets the pace:</p>\[f(t) = e^{-\lambda t}.\]<p>Change \(\lambda\). What happens to the curve as \(\lambda\) gets larger?</p>`),
        widget: lambdaExplorer,
        options: [
          { value: 'faster', label: L('Sie fällt schneller.', 'It falls faster.') },
          { value: 'slower', label: L('Sie fällt langsamer.', 'It falls more slowly.'), why: L('Probiere λ = 3: Die Kurve stürzt fast sofort ab.', 'Try λ = 3: the curve plunges almost at once.') },
          { value: 'up', label: L('Sie beginnt weiter oben.', 'It starts higher up.'), why: L(T`Alle Kurven beginnen bei 1, denn \(e^{-\lambda \cdot 0} = e^0 = 1\).`, T`All curves start at 1, because \(e^{-\lambda \cdot 0} = e^0 = 1\).`) }
        ],
        answer: 'faster',
        explain: L(T`<p>Größeres \(\lambda\) heißt schnellerer Zerfall. Bei \(\lambda = 1\) ist nach einer Zeiteinheit noch \(e^{-1} \approx ${tex(exp(-1), 2)}\) übrig, bei \(\lambda = 2\) nur noch \(e^{-2} \approx ${tex(exp(-2), 2)}\).</p>`,
          T`<p>A larger \(\lambda\) means faster decay. With \(\lambda = 1\), after one unit of time \(e^{-1} \approx ${tex(exp(-1), 2)}\) is left; with \(\lambda = 2\) only \(e^{-2} \approx ${tex(exp(-2), 2)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt rechnen: Mit \(\lambda = 0{,}5\) und \(t = 2\) – wie groß ist \(e^{-\lambda t}\)?</p>`, T`<p>Now calculate: with \(\lambda = 0.5\) and \(t = 2\), what is \(e^{-\lambda t}\)?</p>`),
        answer: exp(-0.5 * 2),
        mistakes: [
          { value: exp(-2.5), message: L('λ und t werden multipliziert, nicht addiert.', 'λ and t are multiplied, not added.') },
          { value: exp(-0.25), message: L('λ und t werden multipliziert, nicht geteilt.', 'λ and t are multiplied, not divided.') },
          { value: -1, message: L(T`\(-\lambda t = -1\) ist nur die Hochzahl. Gesucht ist \(e^{-1}\).`, T`\(-\lambda t = -1\) is only the exponent. We want \(e^{-1}\).`) }
        ],
        scaffold: {
          body: L(T`<p>Berechne zuerst die Hochzahl \(-\lambda t\).</p>`, T`<p>First calculate the exponent \(-\lambda t\).</p>`),
          options: [
            { value: -1, label: T`\(-1\)` },
            { value: -2.5, label: L(T`\(-2{,}5\)`, T`\(-2.5\)`), why: L('Das ist −(λ + t). In der Hochzahl steht ein Produkt.', 'That is −(λ + t). The exponent contains a product.') },
            { value: -0.25, label: L(T`\(-0{,}25\)`, T`\(-0.25\)`), why: L('Das ist −λ : t. In der Hochzahl steht ein Produkt.', 'That is −λ ÷ t. The exponent contains a product.') }
          ],
          answer: -1,
          explain: L(T`\(-0{,}5 \cdot 2 = -1\).`, T`\(-0.5 \cdot 2 = -1\).`)
        },
        explain: L(T`<p>\(e^{-0{,}5 \cdot 2} = e^{-1} \approx ${tex(exp(-1), 3)}\). Es kommt nur auf das Produkt \(\lambda t\) an: Halbe Rate und doppelte Zeit ergeben denselben Rest.</p>`,
          T`<p>\(e^{-0.5 \cdot 2} = e^{-1} \approx ${tex(exp(-1), 3)}\). Only the product \(\lambda t\) matters: half the rate and twice the time leave the same remainder.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die drei Kurven zeigen \(e^{-\lambda t}\) für \(\lambda = 0{,}5\), \(1\) und \(2\). Welche gehört zu \(\lambda = 2\)?</p>`,
          T`<p>The three curves show \(e^{-\lambda t}\) for \(\lambda = 0.5\), \(1\) and \(2\). Which one belongs to \(\lambda = 2\)?</p>`),
        widget: threeCurves,
        options: [
          { value: 'A', label: L('Kurve A (blau)', 'Curve A (blue)'), why: L(T`A steht bei \(t = 1\) auf etwa \(${tex(exp(-1), 2)} = e^{-1}\) – das ist \(\lambda = 1\).`, T`At \(t = 1\), A is at about \(${tex(exp(-1), 2)} = e^{-1}\) – that is \(\lambda = 1\).`) },
          { value: 'B', label: L('Kurve B (orange)', 'Curve B (orange)') },
          { value: 'C', label: L('Kurve C (grün)', 'Curve C (green)'), why: L('C fällt am langsamsten – das ist das kleinste λ.', 'C falls most slowly – that is the smallest λ.') }
        ],
        answer: 'B',
        layout: 'grid',
        explain: L(T`<p>Je größer \(\lambda\), desto steiler. Prüfen kannst du es bei \(t = 1\): Dort steht die Kurve auf \(e^{-\lambda}\), für \(\lambda = 2\) also auf \(e^{-2} \approx ${tex(exp(-2), 2)}\).</p>`,
          T`<p>The larger \(\lambda\), the steeper. You can check at \(t = 1\): there the curve is at \(e^{-\lambda}\), so for \(\lambda = 2\) at \(e^{-2} \approx ${tex(exp(-2), 2)}\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Nun zum Orderbuch: Du stellst eine Quote und wartest auf die erste Order. Orders kommen zufällig, im Mittel \(\lambda = 0{,}5\) pro Sekunde. Das Experiment läuft 200-mal.</p><p>Blau: der Anteil der Versuche, in denen nach \(t\) Sekunden noch <em>keine</em> Order kam. Orange: \(e^{-0{,}5\,t}\). Lass die Zeit laufen.</p>`,
          T`<p>Now to the order book: you place a quote and wait for the first order. Orders arrive at random, on average \(\lambda = 0.5\) per second. The experiment runs 200 times.</p><p>Blue: the share of tries in which <em>no</em> order had arrived after \(t\) seconds. Orange: \(e^{-0.5\,t}\). Let time run.</p>`),
        widget: quoteSim,
        explain: L('Die blaue Treppe folgt der orangen Kurve – bis auf kleine Zufallsschwankungen. Der Anteil, der noch wartet, zerfällt exponentiell.', 'The blue staircase follows the orange curve – apart from small random wobbles. The share still waiting decays exponentially.')
      },
      {
        type: 'number',
        body: L(T`<p>Im Modell gilt: Die Wahrscheinlichkeit, dass \(t\) Sekunden lang <strong>keine</strong> Order kommt, ist \(e^{-\lambda t}\) – auf lange Sicht also der Anteil der Versuche, in denen die Quote so lange wartet. (Warum, zeigen die Poisson-Level.)</p><p>Mit \(\lambda = 0{,}5\) pro Sekunde: Wie wahrscheinlich sind 4 Sekunden ohne Order?</p>`,
          T`<p>In this model the probability that <strong>no</strong> order arrives for \(t\) seconds is \(e^{-\lambda t}\) – in the long run, the share of tries in which the quote waits that long. (The Poisson levels show why.)</p><p>With \(\lambda = 0.5\) per second: how likely are 4 seconds without an order?</p>`),
        answer: exp(-0.5 * 4),
        hint: L(T`Berechne zuerst \(\lambda t = 0{,}5 \cdot 4\).`, T`First calculate \(\lambda t = 0.5 \cdot 4\).`),
        mistakes: [
          { value: exp(-4.5), message: L('λ und t werden multipliziert, nicht addiert.', 'λ and t are multiplied, not added.') },
          { value: 1 - exp(-2), message: L('Das ist die Wahrscheinlichkeit, dass mindestens eine Order kommt.', 'That is the probability that at least one order arrives.') },
          { value: 2, message: L(T`\(\lambda t = 2\) ist nur die Hochzahl. Gesucht ist \(e^{-2}\).`, T`\(\lambda t = 2\) is only the exponent. We want \(e^{-2}\).`) }
        ],
        explain: L(T`<p>\(\lambda t = 0{,}5 \cdot 4 = 2\), also \(e^{-2} \approx ${tex(exp(-2), 3)}\): In etwa ${pct(exp(-2), 1)} der Fälle wartet die Quote länger als 4 Sekunden – vergleiche mit der Simulation bei \(t = 4\).</p>`,
          T`<p>\(\lambda t = 0.5 \cdot 4 = 2\), so \(e^{-2} \approx ${tex(exp(-2), 3)}\): in about ${pct(exp(-2), 1)} of cases the quote waits longer than 4 seconds – compare with the simulation at \(t = 4\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine ruhigere Aktie: \(\lambda = 0{,}2\) Orders pro Sekunde. Wie wahrscheinlich ist es, dass 5 Sekunden lang keine Order kommt?</p>`,
          T`<p>A quieter stock: \(\lambda = 0.2\) orders per second. How likely is it that no order arrives for 5 seconds?</p>`),
        answer: exp(-0.2 * 5),
        mistakes: [
          { value: exp(-5.2), message: L('λ und t werden multipliziert, nicht addiert.', 'λ and t are multiplied, not added.') },
          { value: 1 - exp(-1), message: L('Das ist die Wahrscheinlichkeit, dass mindestens eine Order kommt.', 'That is the probability that at least one order arrives.') },
          { value: 1, message: L(T`\(\lambda t = 1\) ist nur die Hochzahl. Gesucht ist \(e^{-1}\).`, T`\(\lambda t = 1\) is only the exponent. We want \(e^{-1}\).`) }
        ],
        explain: L(T`<p>\(\lambda t = 0{,}2 \cdot 5 = 1\), also \(e^{-1} \approx ${tex(exp(-1), 3)}\).</p>`, T`<p>\(\lambda t = 0.2 \cdot 5 = 1\), so \(e^{-1} \approx ${tex(exp(-1), 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Tasse Tee enthält 40 mg Koffein, der Abbau beträgt wieder 13 % pro Stunde. Wie viel Koffein ist nach 3 Stunden übrig?</p>',
          '<p>A cup of tea contains 40 mg of caffeine, and again 13% is broken down per hour. How much caffeine is left after 3 hours?</p>'),
        answer: TEA,
        unit: 'mg',
        percentHint: false,
        mistakes: [
          { value: 40 - 3 * 0.13 * 40, message: L('Das zieht jede Stunde 13 % der ursprünglichen 40 mg ab. Abgebaut werden aber 13 % vom aktuellen Rest.', 'That removes 13% of the original 40 mg every hour. But what’s broken down is 13% of the current remainder.') },
          { value: 40 * Math.pow(0.13, 3), message: L('0,13 ist der Anteil, der verschwindet. Der Faktor für den Rest ist 0,87.', '0.13 is the share that disappears. The factor for the remainder is 0.87.') }
        ],
        explain: L(T`<p>\(40 \cdot 0{,}87^3 \approx ${tex(TEA, 1)}\) mg.</p>`, T`<p>\(40 \cdot 0.87^3 \approx ${tex(TEA, 1)}\) mg.</p>`)
      }
    ]
  });

  // ---------- Lesson 5: Comparing exponentials ----------

  SL.registerCardLesson({
    id: 'wz1-vergleich',
    area: AREA,
    level: 1,
    order: 5,
    title: L('Exponentialfunktionen vergleichen', 'Comparing exponentials'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Wettrennen: \(x^2\) gegen \(2^x\). Bei \(x = 3\) führt \(x^2\) mit 9 zu 8. Wer liegt bei \(x = 20\) vorn?</p>`,
          T`<p>A race: \(x^2\) against \(2^x\). At \(x = 3\), \(x^2\) leads 9 to 8. Who is ahead at \(x = 20\)?</p>`),
        options: [
          { value: 'square', label: L(T`\(x^2\) – es hat ja schon einen Vorsprung`, T`\(x^2\) – it already has a lead`), why: L('Ein Vorsprung ist da. Ob er hält?', 'It does have a lead. Will it last?') },
          { value: 'exp', label: L(T`\(2^x\) – und zwar haushoch`, T`\(2^x\) – by a mile`), why: L('Mutiger Tipp! Am Ende der Lektion weißt du es genau.', 'A bold guess! By the end of the lesson you’ll know for sure.') },
          { value: 'tie', label: L('Ungefähr gleichauf', 'Roughly level'), why: L('Wir rechnen es am Ende der Lektion nach.', 'We’ll work it out at the end of the lesson.') }
        ],
        explain: L('<p>Um solche Rennen zu verstehen, helfen zwei Rechenregeln für Potenzen. Los geht’s.</p>', '<p>Two rules for powers help to understand races like this. Let’s go.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Zähle die Faktoren:</p>\[2^3 \cdot 2^4 = (2 \cdot 2 \cdot 2) \cdot (2 \cdot 2 \cdot 2 \cdot 2)\]<p>Welche Potenz ist das?</p>`,
          T`<p>Count the factors:</p>\[2^3 \cdot 2^4 = (2 \cdot 2 \cdot 2) \cdot (2 \cdot 2 \cdot 2 \cdot 2)\]<p>Which power is that?</p>`),
        options: [
          { value: 7, label: T`\(2^7\)` },
          { value: 12, label: T`\(2^{12}\)`, why: L('3 · 4 = 12 – aber die Faktoren werden gezählt, nicht multipliziert: 3 + 4.', '3 · 4 = 12 – but the factors are counted, not multiplied: 3 + 4.') },
          { value: 47, label: T`\(4^7\)`, why: L('Die Basis bleibt 2 – es sind sieben Zweien.', 'The base stays 2 – there are seven twos.') }
        ],
        answer: 7,
        layout: 'grid',
        explain: L(T`<p>Sieben Zweien: \(2^3 \cdot 2^4 = 2^{3+4} = 2^7 = 128\).</p>`, T`<p>Seven twos: \(2^3 \cdot 2^4 = 2^{3+4} = 2^7 = 128\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Das klappt mit jeder Basis \(a\): Beim Multiplizieren werden die Hochzahlen <strong>addiert</strong>,</p>\[a^x \cdot a^y = a^{x+y}.\]<p>Auch mit \(e\): \(e^2 \cdot e^3 = e^{\,?}\) – welche Hochzahl gehört an die Stelle des Fragezeichens?</p>`,
          T`<p>This works with any base \(a\): when you multiply, the exponents are <strong>added</strong>,</p>\[a^x \cdot a^y = a^{x+y}.\]<p>With \(e\) too: \(e^2 \cdot e^3 = e^{\,?}\) – which exponent belongs where the question mark is?</p>`),
        answer: 5,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Zähle die e-Faktoren: zwei und drei.', 'Count the factors of e: two and three.'),
        mistakes: [{ value: 6, message: L('2 · 3 = 6: Die Hochzahlen werden addiert, nicht multipliziert.', '2 · 3 = 6: the exponents are added, not multiplied.') }],
        explain: L(T`<p>\(e^2 \cdot e^3 = e^{2+3} = e^5\): zwei e-Faktoren und drei e-Faktoren sind fünf.</p>`, T`<p>\(e^2 \cdot e^3 = e^{2+3} = e^5\): two factors of e and three factors of e make five.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Regel gilt auch für negative Hochzahlen und Dezimalzahlen. Ein Rest zerfällt erst mit dem Faktor \(e^{-0{,}4}\), dann noch einmal mit \(e^{-0{,}6}\). Wie groß ist \(e^{-0{,}4} \cdot e^{-0{,}6}\)?</p>`,
          T`<p>The rule also works for negative and decimal exponents. A remainder decays first by the factor \(e^{-0.4}\), then again by \(e^{-0.6}\). What is \(e^{-0.4} \cdot e^{-0.6}\)?</p>`),
        answer: exp(-0.4 - 0.6),
        percentHint: false,
        hint: L(T`Addiere zuerst die Hochzahlen: \(-0{,}4 + (-0{,}6)\).`, T`First add the exponents: \(-0.4 + (-0.6)\).`),
        mistakes: [
          { value: exp(0.24), message: L('Die Hochzahlen werden addiert, nicht multipliziert: −0,4 + (−0,6).', 'The exponents are added, not multiplied: −0.4 + (−0.6).') },
          { value: exp(-0.2), message: L('Addiere die Hochzahlen: −0,4 + (−0,6) = −1.', 'Add the exponents: −0.4 + (−0.6) = −1.') }
        ],
        explain: L(T`<p>\(e^{-0{,}4} \cdot e^{-0{,}6} = e^{-0{,}4 - 0{,}6} = e^{-1} \approx ${tex(exp(-1), 3)}\). Zerfall in zwei Etappen ist dasselbe wie Zerfall über die ganze Zeit – genau das macht \(e^{-\lambda t}\) so praktisch.</p>`,
          T`<p>\(e^{-0.4} \cdot e^{-0.6} = e^{-0.4 - 0.6} = e^{-1} \approx ${tex(exp(-1), 3)}\). Decay in two stages is the same as decay over the whole time – exactly what makes \(e^{-\lambda t}\) so handy.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt eine Potenz von einer Potenz: \((2^3)^2 = 2^3 \cdot 2^3\). Welche Potenz von 2 ist das?</p>`,
          T`<p>Now a power of a power: \((2^3)^2 = 2^3 \cdot 2^3\). Which power of 2 is that?</p>`),
        options: [
          { value: 6, label: T`\(2^6\)` },
          { value: 5, label: T`\(2^5\)`, why: L(T`3 + 2 = 5 – aber hier wird \(2^3\) zweimal genommen: 3 + 3.`, T`3 + 2 = 5 – but here \(2^3\) is taken twice: 3 + 3.`) },
          { value: 9, label: T`\(2^9\)`, why: L(T`\(3^2 = 9\) – aber es sind zweimal drei Zweien, also 3 + 3.`, T`\(3^2 = 9\) – but it is two lots of three twos, so 3 + 3.`) }
        ],
        answer: 6,
        layout: 'grid',
        explain: L(T`<p>\((2^3)^2 = 2^{3+3} = 2^{3 \cdot 2} = 2^6 = 64\). Allgemein gilt:</p>\[(a^x)^y = a^{x \cdot y}.\]`,
          T`<p>\((2^3)^2 = 2^{3+3} = 2^{3 \cdot 2} = 2^6 = 64\). In general:</p>\[(a^x)^y = a^{x \cdot y}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Wende die Regel \((a^x)^y = a^{x \cdot y}\) an: Wie groß ist \(\left(e^{0{,}5}\right)^4\)?</p>`, T`<p>Apply the rule \((a^x)^y = a^{x \cdot y}\): what is \(\left(e^{0.5}\right)^4\)?</p>`),
        answer: exp(0.5 * 4),
        percentHint: false,
        mistakes: [
          { value: exp(4.5), message: L('Hier werden die Hochzahlen multipliziert: 0,5 · 4 = 2.', 'Here the exponents are multiplied: 0.5 · 4 = 2.') },
          { value: exp(Math.pow(0.5, 4)), message: L(T`Nicht die Hochzahl hoch 4: \(0{,}5 \cdot 4\), nicht \(0{,}5^4\).`, T`Not the exponent to the power of 4: \(0.5 \cdot 4\), not \(0.5^4\).`) }
        ],
        scaffold: {
          body: L(T`<p>\(\left(e^{0{,}5}\right)^4 = e^{0{,}5} \cdot e^{0{,}5} \cdot e^{0{,}5} \cdot e^{0{,}5}\). Welche Hochzahl ergibt sich?</p>`,
            T`<p>\(\left(e^{0.5}\right)^4 = e^{0.5} \cdot e^{0.5} \cdot e^{0.5} \cdot e^{0.5}\). Which exponent do you get?</p>`),
          options: [
            { value: 2, label: '2' },
            { value: 4.5, label: L('4,5', '4.5'), why: L('Addiere die vier Hochzahlen: 0,5 + 0,5 + 0,5 + 0,5.', 'Add the four exponents: 0.5 + 0.5 + 0.5 + 0.5.') },
            { value: 0.0625, label: L('0,0625', '0.0625'), why: L('Das ist 0,5⁴. Die Hochzahlen werden aber addiert: viermal 0,5.', 'That is 0.5⁴. But the exponents add up: four times 0.5.') }
          ],
          answer: 2,
          explain: L('0,5 + 0,5 + 0,5 + 0,5 = 2 = 0,5 · 4.', '0.5 + 0.5 + 0.5 + 0.5 = 2 = 0.5 · 4.')
        },
        explain: L(T`<p>\(\left(e^{0{,}5}\right)^4 = e^{0{,}5 \cdot 4} = e^2 \approx ${tex(exp(2), 2)}\).</p>`, T`<p>\(\left(e^{0.5}\right)^4 = e^{0.5 \cdot 4} = e^2 \approx ${tex(exp(2), 2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Bei einer <strong>Potenzfunktion</strong> wie \(x^3\) steht die Variable unten, die Hochzahl ist fest. Bei einer <strong>Exponentialfunktion</strong> wie \(3^x\) ist die Basis fest, und die Variable steht oben. Welche dieser Funktionen ist eine Exponentialfunktion?</p>`,
          T`<p>In a <strong>power function</strong> such as \(x^3\) the variable is at the bottom and the exponent is fixed. In an <strong>exponential function</strong> such as \(3^x\) the base is fixed and the variable sits in the exponent. Which of these functions is an exponential function?</p>`),
        options: [
          { value: 'power', label: T`\(x^5\)`, why: L('Variable in der Basis, feste Hochzahl: eine Potenzfunktion.', 'Variable in the base, fixed exponent: a power function.') },
          { value: 'exp', label: T`\(5^x\)` },
          { value: 'linear', label: T`\(5x\)`, why: L('Das ist eine lineare Funktion: 5 mal x, ohne Hochzahl.', 'That is a linear function: 5 times x, no exponent.') }
        ],
        answer: 'exp',
        layout: 'grid',
        explain: L(T`<p>Bei \(5^x\) steckt \(x\) in der Hochzahl: Jeder Schritt in \(x\) multipliziert mit 5. Bei \(x^5\) wird dagegen immer genau fünfmal multipliziert – nur die Basis wächst.</p>`,
          T`<p>In \(5^x\), \(x\) sits in the exponent: each step in \(x\) multiplies by 5. In \(x^5\), by contrast, you always multiply exactly five times – only the base grows.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zum Rennen \(x^2\) gegen \(2^x\). Die Tabelle zeigt beide für \(x = 0\) bis \(8\). Ab welchem \(x\) liegt \(2^x\) <strong>für immer</strong> vorn?</p>`,
          T`<p>Back to the race \(x^2\) against \(2^x\). The table shows both for \(x = 0\) to \(8\). From which \(x\) on is \(2^x\) ahead <strong>for good</strong>?</p>`),
        widget: raceTable,
        answer: 5,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Bei x = 4 sind beide gleich: 16. Vorn heißt größer.', 'At x = 4 both are equal: 16. Ahead means larger.') },
          { value: 0, message: L('Bei x = 0 und 1 liegt 2ˣ zwar vorn, aber bei x = 3 überholt x² noch einmal (9 > 8).', 'At x = 0 and 1, 2ˣ is ahead, but at x = 3, x² overtakes again (9 > 8).') },
          { value: 1, message: L('Bei x = 1 liegt 2ˣ zwar vorn, aber bei x = 3 überholt x² noch einmal (9 > 8).', 'At x = 1, 2ˣ is ahead, but at x = 3, x² overtakes again (9 > 8).') }
        ],
        scaffold: {
          body: L(T`<p>Wer liegt bei \(x = 3\) vorn?</p>`, T`<p>Who is ahead at \(x = 3\)?</p>`),
          options: [
            { value: 'square', label: T`\(x^2\)` },
            { value: 'exp', label: T`\(2^x\)`, why: L(T`\(2^3 = 8\), aber \(3^2 = 9\).`, T`\(2^3 = 8\), but \(3^2 = 9\).`) },
            { value: 'tie', label: L('gleichauf', 'level'), why: L('9 und 8 sind verschieden.', '9 and 8 are different.') }
          ],
          answer: 'square',
          explain: L('Bei x = 3 führt noch x². Ab wann führt 2ˣ dann dauerhaft?', 'At x = 3, x² is still ahead. From when on does 2ˣ lead for good?')
        },
        explain: L(T`<p>Ab \(x = 5\): \(2^5 = 32 > 25\), und danach wächst der Vorsprung immer weiter, denn \(2^x\) verdoppelt sich pro Schritt, \(x^2\) nicht. Bei \(x = 20\) aus der ersten Karte steht es \(${big(Math.pow(2, 20))}\) zu \(400\).</p>`,
          T`<p>From \(x = 5\): \(2^5 = 32 > 25\), and after that the lead keeps growing, because \(2^x\) doubles with every step and \(x^2\) doesn’t. At \(x = 20\) from the first card it is \(${big(Math.pow(2, 20))}\) to \(400\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein härteres Rennen: \(1{,}5^x\) wächst pro Schritt nur um den Faktor 1,5, die Potenz \(x^3\) startet stark. Zoome mit dem Schieberegler hinaus. Was passiert auf lange Sicht?</p>`,
          T`<p>A tougher race: \(1.5^x\) grows by only a factor of 1.5 per step, while the power \(x^3\) starts strongly. Zoom out with the slider. What happens in the long run?</p>`),
        widget: zoomRace,
        options: [
          { value: 'exp', label: L(T`\(1{,}5^x\) überholt und zieht davon.`, T`\(1.5^x\) overtakes and pulls away.`) },
          { value: 'power', label: L(T`\(x^3\) bleibt vorn – es startet viel stärker.`, T`\(x^3\) stays ahead – it starts much more strongly.`), why: L('Zoome weiter hinaus: Bei x = 30 hat 1,5ˣ schon über ' + num(190000, 0) + ', x³ erst ' + num(27000, 0) + '.', 'Zoom out further: at x = 30, 1.5ˣ is already above ' + num(190000, 0) + ', x³ only ' + num(27000, 0) + '.') },
          { value: 'same', label: L('Beide wachsen auf Dauer gleich schnell.', 'Both grow equally fast in the long run.'), why: L('Bei x = 40 trennt sie schon ein Faktor von über ' + Math.floor(Math.pow(1.5, 40) / 64000) + '.', 'At x = 40 they are already more than a factor of ' + Math.floor(Math.pow(1.5, 40) / 64000) + ' apart.') }
        ],
        answer: 'exp',
        explain: L(T`<p>Ab etwa \(x = 24\) liegt \(1{,}5^x\) vorn – für immer. Das gilt allgemein: Jede Exponentialfunktion \(a^x\) mit \(a > 1\) überholt irgendwann jede Potenz \(x^k\), egal wie groß \(k\) ist.</p>`,
          T`<p>From about \(x = 24\) on, \(1.5^x\) is ahead – for good. This holds in general: every exponential \(a^x\) with \(a > 1\) eventually overtakes every power \(x^k\), however large \(k\) is.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist \(e^{0{,}7} \cdot e^{0{,}3}\)?</p>`, T`<p>What is \(e^{0.7} \cdot e^{0.3}\)?</p>`),
        answer: exp(0.7 + 0.3),
        percentHint: false,
        mistakes: [{ value: exp(0.21), message: L('Die Hochzahlen werden addiert, nicht multipliziert.', 'The exponents are added, not multiplied.') }],
        explain: L(T`<p>\(e^{0{,}7 + 0{,}3} = e^1 = e \approx 2{,}718\).</p>`, T`<p>\(e^{0.7 + 0.3} = e^1 = e \approx 2.718\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Deine Quote wartet im Orderbuch. Die Wahrscheinlichkeit, 10 Sekunden lang keine Order zu bekommen, ist \(e^{-10\lambda} = 0{,}6\). Wie groß ist die Wahrscheinlichkeit für 30 Sekunden ohne Order, also \(e^{-30\lambda}\)?</p>`,
          T`<p>Your quote is waiting in the order book. The probability of getting no order for 10 seconds is \(e^{-10\lambda} = 0.6\). What is the probability of 30 seconds without an order, that is \(e^{-30\lambda}\)?</p>`),
        answer: Math.pow(0.6, 3),
        mistakes: [
          { value: 1.8, message: L('Eine Wahrscheinlichkeit ist nie größer als 1. Dreifache Zeit heißt: hoch 3.', 'A probability is never greater than 1. Triple the time means: to the power of 3.') },
          { value: 0.2, message: L(T`Dreifache Zeit heißt nicht ein Drittel: \(e^{-30\lambda} = \left(e^{-10\lambda}\right)^3\).`, T`Triple the time doesn’t mean a third: \(e^{-30\lambda} = \left(e^{-10\lambda}\right)^3\).`) }
        ],
        explain: L(T`<p>\(e^{-30\lambda} = \left(e^{-10\lambda}\right)^3 = 0{,}6^3 = 0{,}216\). Dreimal so lange warten heißt: dreimal hintereinander „10 Sekunden ohne Order“.</p>`,
          T`<p>\(e^{-30\lambda} = \left(e^{-10\lambda}\right)^3 = 0.6^3 = 0.216\). Waiting three times as long means “10 seconds without an order” three times in a row.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Keeps a diagnosed mistake only if it is clearly different from the answer.
  function addMistake(list, value, answer, message) {
    if (Number.isFinite(value) && Math.abs(value - answer) > 0.02 * Math.abs(answer) + 1e-9) list.push({ value, message });
    return list;
  }

  const linearTex = (a, b) => a + 'x ' + (b > 0 ? '+ ' + b : '- ' + -b);

  function linearValue(rng) {
    const a = rng.int(2, 6);
    const b = rng.pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 7, 9]);
    const x = rng.int(1, 9);
    const name = rng.pick(['f', 'g', 'h']);
    const answer = a * x + b;
    return {
      prompt: L(T`<p>Gegeben ist \(${name}(x) = ${linearTex(a, b)}\). Wie groß ist \(${name}(${x})\)?</p>`, T`<p>Let \(${name}(x) = ${linearTex(a, b)}\). What is \(${name}(${x})\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Setze \(${x}\) für \(x\) ein.`, T`Substitute \(${x}\) for \(x\).`)],
      solution: T`\(${name}(${x}) = ${a} \cdot ${x} ${b > 0 ? '+' : '-'} ${Math.abs(b)} = ${answer}\).`,
      mistakes: addMistake([], a * x, answer, L('Das ist nur ' + a + ' · ' + x + '. Der zweite Teil der Formel fehlt noch.', 'That is only ' + a + ' · ' + x + '. The second part of the formula is still missing.'))
    };
  }

  function stepGrowth(rng) {
    const kind = rng.pick(['double', 'triple', 'halve']);
    let start;
    let n;
    let factor;
    if (kind === 'double') {
      start = rng.pick([1, 3, 5, 10, 25]);
      n = rng.int(3, 8);
      factor = 2;
    } else if (kind === 'triple') {
      start = rng.pick([1, 2, 4, 5]);
      n = rng.int(2, 5);
      factor = 3;
    } else {
      n = rng.int(2, 5);
      start = rng.pick([1, 3, 5, 25]) * Math.pow(2, n);
      factor = 0.5;
    }
    const answer = start * Math.pow(factor, n);
    const verb = { double: L('verdoppelt sich', 'doubles'), triple: L('verdreifacht sich', 'triples'), halve: L('halbiert sich', 'halves') }[kind];
    const factorTex = kind === 'halve' ? T`\left(\tfrac12\right)` : String(factor);
    const mistakes = kind === 'halve'
      ? addMistake([], start / (2 * n), answer, L('Du hast einmal durch ' + 2 * n + ' geteilt. Halbieren heißt: ' + n + '-mal hintereinander durch 2.', 'You divided by ' + 2 * n + ' once. Halving means dividing by 2, ' + n + ' times in a row.'))
      : addMistake([], start * factor * n, answer, L('Du hast mit ' + factor + ' · ' + n + ' multipliziert. Es wird aber ' + n + '-mal hintereinander mit ' + factor + ' multipliziert.', 'You multiplied by ' + factor + ' · ' + n + '. But you multiply by ' + factor + ', ' + n + ' times in a row.'));
    return {
      prompt: L('<p>Eine Größe beginnt bei ' + num(start, 0) + ' und ' + verb + ' in jedem Schritt. Wie groß ist sie nach ' + n + ' Schritten?</p>',
        '<p>A quantity starts at ' + num(start, 0) + ' and ' + verb + ' at every step. How large is it after ' + n + ' steps?</p>'),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [kind === 'halve' ? L('Jeder Schritt teilt durch 2.', 'Every step divides by 2.') : L('Jeder Schritt multipliziert mit ' + factor + '.', 'Every step multiplies by ' + factor + '.')],
      solution: T`\(${start} \cdot ${factorTex}^{${n}} = ${tex(answer)}\).`,
      mistakes
    };
  }

  function expValue(rng) {
    const x = rng.pick([-2, -1.5, -1, -0.5, 0.5, 1.5, 2, 2.5, 3]);
    const answer = exp(x);
    const mistakes = [];
    if (x < 0) addMistake(mistakes, -exp(-x), answer, L('Eine negative Hochzahl heißt Kehrwert – das Ergebnis bleibt positiv.', 'A negative exponent means reciprocal – the result stays positive.'));
    addMistake(mistakes, Math.E * x, answer, L(T`Das ist \(e \cdot ${tex(x)}\). Die Hochzahl ist kein Faktor.`, T`That is \(e \cdot ${tex(x)}\). The exponent is not a factor.`));
    return {
      prompt: L(T`<p>Wie groß ist \(e^{${tex(x)}}\) ungefähr?</p>`, T`<p>Roughly how large is \(e^{${tex(x)}}\)?</p>`),
      answer,
      percentHint: false,
      hints: [x < 0 ? L(T`\(e^{${tex(x)}} = \tfrac{1}{e^{${tex(-x)}}}\), und \(e \approx 2{,}718\).`, T`\(e^{${tex(x)}} = \tfrac{1}{e^{${tex(-x)}}}\), and \(e \approx 2.718\).`) : L(T`\(e \approx 2{,}718\). Im Antwortfeld kannst du auch <code>exp(…)</code> tippen.`, T`\(e \approx 2.718\). In the answer box you can also type <code>exp(…)</code>.`)],
      solution: x < 0
        ? T`\(e^{${tex(x)}} = \tfrac{1}{e^{${tex(-x)}}} \approx \tfrac{1}{${tex(exp(-x), 3)}} \approx ${tex(answer, 4)}\).`
        : T`\(e^{${tex(x)}} \approx ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function decayValue(rng) {
    let lam;
    let t;
    do {
      lam = rng.pick([0.1, 0.2, 0.25, 0.4, 0.5, 1, 1.5, 2]);
      t = rng.int(1, 6);
    } while (lam * t < 0.2 || lam * t > 3);
    const lt = lam * t;
    const answer = exp(-lt);
    const mistakes = addMistake([], exp(-(lam + t)), answer, L('λ und t werden multipliziert, nicht addiert.', 'λ and t are multiplied, not added.'));
    addMistake(mistakes, 1 - answer, answer, L('Das ist der Anteil, der schon zerfallen ist.', 'That is the share that has already decayed.'));
    return {
      prompt: L(T`<p>Von einer Menge ist nach der Zeit \(t\) noch der Anteil \(e^{-\lambda t}\) übrig, mit \(\lambda = ${tex(lam)}\). Welcher Anteil ist nach \(t = ${t}\) noch übrig?</p>`,
        T`<p>After time \(t\), the share \(e^{-\lambda t}\) of a quantity is left, with \(\lambda = ${tex(lam)}\). What share is left after \(t = ${t}\)?</p>`),
      answer,
      hints: [L(T`Berechne zuerst \(\lambda t\).`, T`First calculate \(\lambda t\).`)],
      solution: L(T`\(\lambda t = ${tex(lam)} \cdot ${t} = ${tex(lt)}\), also \(e^{-${tex(lt)}} \approx ${tex(answer, 4)}\).`, T`\(\lambda t = ${tex(lam)} \cdot ${t} = ${tex(lt)}\), so \(e^{-${tex(lt)}} \approx ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  function exponentRule(rng) {
    const kind = rng.pick(['product', 'power']);
    const base = rng.pick(['e', '2', '10']);
    let a;
    let b;
    let answer;
    do {
      if (kind === 'product') {
        a = rng.pick([-1, 0.5, 1.5, 2, 3, 4, 5]);
        b = rng.pick([-3, 0.5, 1, 2, 3, 6]);
        answer = a + b;
      } else {
        a = rng.pick([-1, 0.5, 1.5, 2, 3, 4]);
        b = rng.pick([-2, 2, 3, 4]);
        answer = a * b;
      }
    } while (answer === 0 || a * b === a + b);
    const left = kind === 'product' ? T`${base}^{${tex(a)}} \cdot ${base}^{${tex(b)}}` : T`\left(${base}^{${tex(a)}}\right)^{${tex(b)}}`;
    const bShown = b < 0 ? '(' + tex(b) + ')' : tex(b);
    return {
      prompt: L(T`<p>Schreibe als eine einzige Potenz: \(${left} = ${base}^{\,?}\). Welche Hochzahl gehört an die Stelle des Fragezeichens?</p>`,
        T`<p>Write as a single power: \(${left} = ${base}^{\,?}\). Which exponent belongs where the question mark is?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [kind === 'product'
        ? L(T`\(a^x \cdot a^y = a^{x+y}\)`, T`\(a^x \cdot a^y = a^{x+y}\)`)
        : L(T`\((a^x)^y = a^{x \cdot y}\)`, T`\((a^x)^y = a^{x \cdot y}\)`)],
      solution: kind === 'product'
        ? T`\(${left} = ${base}^{${tex(a)} + ${bShown}} = ${base}^{${tex(answer)}}\).`
        : T`\(${left} = ${base}^{${tex(a)} \cdot ${bShown}} = ${base}^{${tex(answer)}}\).`,
      mistakes: kind === 'product'
        ? addMistake([], a * b, answer, L('Beim Multiplizieren von Potenzen werden die Hochzahlen addiert.', 'When you multiply powers, the exponents are added.'))
        : addMistake([], a + b, answer, L('Bei einer Potenz von einer Potenz werden die Hochzahlen multipliziert.', 'For a power of a power, the exponents are multiplied.'))
    };
  }

  function percentChange(rng) {
    const grow = rng.bernoulli(0.5);
    const p = rng.pick([20, 25, 50]);
    const n = grow ? rng.int(2, 4) : rng.int(2, 3);
    const start = rng.pick([100, 200, 400, 1000]);
    const q = grow ? 1 + p / 100 : 1 - p / 100;
    const answer = start * Math.pow(q, n);
    const mistakes = addMistake([], start * (grow ? 1 + (n * p) / 100 : 1 - (n * p) / 100), answer,
      L('Das rechnet die ' + p + ' % jedes Mal vom Startwert. Sie gelten aber vom jeweils aktuellen Wert.', 'That takes the ' + p + '% of the starting value each time. But they apply to the current value.'));
    if (!grow) addMistake(mistakes, start * Math.pow(p / 100, n), answer, L('Der Faktor für den Rest ist 1 − ' + num(p / 100, 2) + ', nicht ' + num(p / 100, 2) + '.', 'The factor for the remainder is 1 − ' + num(p / 100, 2) + ', not ' + num(p / 100, 2) + '.'));
    return {
      prompt: grow
        ? L('<p>Das Handelsvolumen einer jungen Plattform beträgt in diesem Monat ' + num(start, 0) + ' Mio. € und wächst jeden Monat um ' + p + ' %. Wie groß ist es in ' + n + ' Monaten?</p>',
          '<p>The trading volume of a young platform is €' + num(start, 0) + ' million this month and grows by ' + p + '% every month. How large is it ' + n + ' months from now?</p>')
        : L('<p>Im Blut sind ' + num(start, 0) + ' mg eines Wirkstoffs; jede Stunde werden ' + p + ' % davon abgebaut. Wie viel ist nach ' + n + ' Stunden übrig?</p>',
          '<p>There are ' + num(start, 0) + ' mg of a drug in the blood; every hour ' + p + '% of it is broken down. How much is left after ' + n + ' hours?</p>'),
      answer,
      unit: grow ? L('Mio. €', '€ million') : 'mg',
      percentHint: false,
      hints: [L('Rechne den Prozentsatz zuerst in einen Faktor pro Schritt um.', 'First turn the percentage into a factor per step.')],
      solution: L(T`Faktor pro Schritt: \(${tex(q)}\). \(${start} \cdot ${tex(q)}^{${n}} ${eq(answer, 2)} ${texNum(answer, 2)}\).`, T`Factor per step: \(${tex(q)}\). \(${start} \cdot ${tex(q)}^{${n}} ${eq(answer, 2)} ${texNum(answer, 2)}\).`),
      mistakes
    };
  }

  function compoundTask(rng) {
    const n = rng.pick([2, 3, 4, 6, 12]);
    const K = rng.pick([1, 10, 100, 1000]);
    const answer = K * compound(n);
    const how = {
      2: L('halbjährlich', 'half-yearly'),
      3: L('alle vier Monate', 'every four months'),
      4: L('vierteljährlich', 'quarterly'),
      6: L('alle zwei Monate', 'every two months'),
      12: L('monatlich', 'monthly')
    }[n];
    const mistakes = addMistake([], 2 * K, answer, L('Das wäre ohne Zinseszins.', 'That would be without compounding.'));
    addMistake(mistakes, K * Math.E, answer, L('e ist die Grenze für unendlich feine Portionen; mit ' + n + ' Portionen ist es weniger.', 'e is the limit for infinitely fine portions; with ' + n + ' portions it is less.'));
    return {
      prompt: L('<p>' + eur(K, 0) + ' werden ein Jahr lang zu 100 % Zinsen angelegt, verzinst ' + how + ' – also ' + n + '-mal mit je 1/' + n + ' Zinsen. Wie viel Geld ist es am Jahresende?</p>',
        '<p>' + eur(K, 0) + ' is invested for one year at 100% interest, compounded ' + how + ' – that is ' + n + ' times at 1/' + n + ' each. How much money is there at the end of the year?</p>'),
      answer,
      unit: '€',
      percentHint: false,
      hints: [L(T`Pro Portion wird mit \(1 + \tfrac{1}{${n}}\) multipliziert – und das ${n}-mal.`, T`Each portion multiplies by \(1 + \tfrac{1}{${n}}\) – and that ${n} times.`)],
      solution: T`\(${K} \cdot \left(1 + \tfrac{1}{${n}}\right)^{${n}} \approx ${tex(answer, 2)}\).`,
      mistakes
    };
  }

  function unitDecay(rng) {
    let lam;
    let sec;
    do {
      lam = rng.pick([1, 2, 3, 4, 6, 12]);
      sec = rng.pick([5, 10, 15, 20, 30, 45]);
    } while ((lam * sec) / 60 < 0.25 || (lam * sec) / 60 > 2.5);
    const minutes = sec / 60;
    const lt = lam * minutes;
    const answer = exp(-lt);
    const mistakes = addMistake([], exp(-lam * sec), answer, L('λ gilt pro Minute, t ist in Sekunden angegeben: Rechne t zuerst in Minuten um.', 'λ is per minute but t is given in seconds: convert t to minutes first.'));
    addMistake(mistakes, 1 - answer, answer, L('Das ist die Wahrscheinlichkeit, dass mindestens eine Order kommt.', 'That is the probability that at least one order arrives.'));
    return {
      prompt: L(T`<p>An einer Börse kommen Orders im Mittel mit der Rate \(\lambda = ${lam}\) pro Minute. Die Wahrscheinlichkeit, dass \(t\) Minuten lang keine Order kommt, ist \(e^{-\lambda t}\). Wie groß ist sie für ${sec} Sekunden?</p>`,
        T`<p>At an exchange, orders arrive on average at the rate \(\lambda = ${lam}\) per minute. The probability that no order arrives for \(t\) minutes is \(e^{-\lambda t}\). What is it for ${sec} seconds?</p>`),
      answer,
      hints: [L(T`${sec} Sekunden sind \(\tfrac{${sec}}{60}\) Minuten.`, T`${sec} seconds are \(\tfrac{${sec}}{60}\) minutes.`)],
      solution: L(T`\(t = \tfrac{${sec}}{60} ${eq(minutes, 4)} ${tex(minutes, 4)}\) Minuten, \(\lambda t ${eq(lt, 4)} ${tex(lt, 4)}\), also \(e^{-${tex(lt, 4)}} \approx ${tex(answer, 4)}\).`,
        T`\(t = \tfrac{${sec}}{60} ${eq(minutes, 4)} ${tex(minutes, 4)}\) minutes, \(\lambda t ${eq(lt, 4)} ${tex(lt, 4)}\), so \(e^{-${tex(lt, 4)}} \approx ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  function inverseLinear(rng) {
    const a = rng.int(2, 6);
    const b = rng.pick([-7, -5, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8]);
    const x = rng.int(1, 10);
    const y = a * x + b;
    const mistakes = addMistake([], a * y + b, x, L(T`Das ist \(f(${y})\). Gesucht ist das \(x\) mit \(f(x) = ${y}\).`, T`That is \(f(${y})\). We want the \(x\) with \(f(x) = ${y}\).`));
    addMistake(mistakes, (y + b) / a, x, L('Rückwärts musst du die Rechnung umkehren: erst ' + (b > 0 ? b + ' abziehen' : -b + ' addieren') + ', dann durch ' + a + ' teilen.',
      'Going backwards you reverse the steps: first ' + (b > 0 ? 'subtract ' + b : 'add ' + -b) + ', then divide by ' + a + '.'));
    return {
      prompt: L(T`<p>Für \(f(x) = ${linearTex(a, b)}\) gilt \(f(x) = ${y}\). Wie groß ist \(x\)?</p>`, T`<p>For \(f(x) = ${linearTex(a, b)}\) we have \(f(x) = ${y}\). What is \(x\)?</p>`),
      answer: x,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Rechne rückwärts: Mache die Schritte der Formel in umgekehrter Reihenfolge rückgängig.', 'Work backwards: undo the steps of the formula in reverse order.')],
      solution: T`\(${linearTex(a, b)} = ${y} \;\Rightarrow\; ${a}x = ${y - b} \;\Rightarrow\; x = ${x}\).`,
      mistakes
    };
  }

  function whichFaster(rng) {
    const races = [
      { win: T`\(2^x\)`, other: T`\(100x\)`, kind: 'linear' },
      { win: T`\(${tex(1.5)}^x\)`, other: T`\(x^3\)`, kind: 'power' },
      { win: T`\(${tex(1.1)}^x\)`, other: T`\(x^{10}\)`, kind: 'power' },
      { win: T`\(${tex(1.01)}^x\)`, other: T`\(1000x\)`, kind: 'linear' },
      { win: T`\(3^x\)`, other: T`\(2^x\)`, kind: 'base' },
      { win: T`\(e^x\)`, other: T`\(2^x\)`, kind: 'base' }
    ];
    const r = rng.pick(races);
    const whyOther = r.kind === 'base'
      ? L('Bei zwei Exponentialfunktionen gewinnt die größere Basis.', 'Between two exponentials, the larger base wins.')
      : L('Am Anfang kann sie vorn liegen, aber eine Exponentialfunktion mit Basis über 1 überholt auf Dauer jede Potenz und jede lineare Funktion.', 'It may lead at first, but an exponential with a base above 1 eventually overtakes every power and every linear function.');
    const winOpt = { value: 'win', label: r.win };
    const otherOpt = { value: 'other', label: r.other, why: whyOther };
    return {
      type: 'choice',
      prompt: L(T`<p>Welche der beiden Funktionen ist für sehr große \(x\) größer?</p>`, T`<p>Which of the two functions is larger for very large \(x\)?</p>`),
      options: (rng.bernoulli(0.5) ? [winOpt, otherOpt] : [otherOpt, winOpt]).concat([
        { value: 'same', label: L('Beide wachsen auf Dauer gleich schnell.', 'Both grow equally fast in the long run.'), why: L('Die beiden wachsen grundverschieden schnell – eine zieht davon.', 'The two grow at fundamentally different speeds – one pulls away.') }
      ]),
      answer: 'win',
      hints: [r.kind === 'base' ? L('Vergleiche die Basen.', 'Compare the bases.') : L('Wo steht das x – in der Basis oder in der Hochzahl?', 'Where is the x – in the base or in the exponent?')],
      solution: r.kind === 'base'
        ? L(T`${r.win} hat die größere Basis und wächst deshalb schneller.`, T`${r.win} has the larger base and therefore grows faster.`)
        : L(T`${r.win} ist eine Exponentialfunktion mit Basis über 1; sie überholt ${r.other} irgendwann und zieht davon.`, T`${r.win} is an exponential with a base above 1; it eventually overtakes ${r.other} and pulls away.`)
    };
  }

  function doublingsUntil(rng) {
    const kind = rng.pick(['paper', 'rumour', 'money']);
    let start;
    let factor;
    let target;
    let prompt;
    if (kind === 'paper') {
      const [t, label] = rng.pick([[1000, '1 m'], [10000, '10 m'], [100000, '100 m'], [1000000, '1 km']]);
      start = 0.1;
      factor = 2;
      target = t;
      prompt = L('<p>Ein Blatt Papier ist 0,1 mm dick, und jede Faltung verdoppelt die Dicke. Nach wie vielen Faltungen ist der Stapel zum ersten Mal dicker als ' + label + ' (' + num(t, 0) + ' mm)?</p>',
        '<p>A sheet of paper is 0.1 mm thick, and each fold doubles the thickness. After how many folds is the stack thicker than ' + label + ' (' + num(t, 0) + ' mm) for the first time?</p>');
    } else if (kind === 'rumour') {
      start = rng.pick([2, 3, 5]);
      factor = 3;
      target = rng.pick([1000, 10000, 100000]);
      prompt = L('<p>Um 9 Uhr kennen ' + start + ' Händler ein Gerücht, und jede Stunde verdreifacht sich ihre Zahl. Nach wie vielen Stunden kennen es zum ersten Mal mehr als ' + num(target, 0) + ' Händler?</p>',
        '<p>At 9:00, ' + start + ' traders know a rumour, and their number triples every hour. After how many hours do more than ' + num(target, 0) + ' traders know it for the first time?</p>');
    } else {
      start = rng.pick([1, 5, 10]);
      factor = 2;
      target = rng.pick([1000, 10000, 1000000]);
      prompt = L('<p>Ein Betrag von ' + eur(start, 0) + ' verdoppelt sich jedes Jahr. Nach wie vielen Jahren sind es zum ersten Mal mehr als ' + eur(target, 0) + '?</p>',
        '<p>An amount of ' + eur(start, 0) + ' doubles every year. After how many years is it more than ' + eur(target, 0) + ' for the first time?</p>');
    }
    let n = 0;
    while (start * Math.pow(factor, n) <= target) n += 1;
    const value = (k) => texNum(start * Math.pow(factor, k), 1);
    const steps = { paper: L('Faltungen', 'folds'), rumour: L('Stunden', 'hours'), money: L('Jahre', 'years') }[kind];
    return {
      prompt,
      answer: n,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [factor === 2
        ? L('Probiere Potenzen aus. Merkhilfe: 10 Verdopplungen sind etwa ein Faktor 1000.', 'Try out powers. Rule of thumb: 10 doublings are roughly a factor of 1000.')
        : L('Probiere Potenzen von 3 aus: 3, 9, 27, 81, …', 'Try out powers of 3: 3, 9, 27, 81, …')],
      solution: L(T`\(${tex(start)} \cdot ${factor}^{${n - 1}} = ${value(n - 1)}\) reicht noch nicht, \(${tex(start)} \cdot ${factor}^{${n}} = ${value(n)}\) schon: ${n} ${steps}.`,
        T`\(${tex(start)} \cdot ${factor}^{${n - 1}} = ${value(n - 1)}\) is not enough yet, \(${tex(start)} \cdot ${factor}^{${n}} = ${value(n)}\) is: ${n} ${steps}.`),
      mistakes: addMistake([], n - 1, n, L('Nach ' + (n - 1) + ' Schritten ist die Grenze noch nicht überschritten – einer fehlt.', 'After ' + (n - 1) + ' steps the limit has not been passed yet – one more is needed.'))
    };
  }

  function linVsExpRace(rng) {
    let A0;
    let d;
    let B0;
    let q;
    let n;
    do {
      A0 = rng.pick([50, 100, 200, 500]);
      d = rng.pick([10, 20, 50, 100]);
      B0 = rng.pick([1, 2, 5]);
      q = rng.pick([2, 3]);
      n = 0;
      while (B0 * Math.pow(q, n) <= A0 + d * n) n += 1;
    } while (n < 3 || n > 14);
    const A = (k) => A0 + d * k;
    const B = (k) => B0 * Math.pow(q, k);
    const tie = A(n - 1) === B(n - 1);
    return {
      prompt: L('<p>Konto A startet mit ' + eur(A0, 0) + ' und bekommt jeden Monat ' + eur(d, 0) + ' dazu. Konto B startet mit ' + eur(B0, 0) + ' und ' + (q === 2 ? 'verdoppelt' : 'verdreifacht') + ' sich jeden Monat. Nach wie vielen Monaten hat B zum ersten Mal mehr als A?</p>',
        '<p>Account A starts with ' + eur(A0, 0) + ' and receives ' + eur(d, 0) + ' every month. Account B starts with ' + eur(B0, 0) + ' and ' + (q === 2 ? 'doubles' : 'triples') + ' every month. After how many months does B have more than A for the first time?</p>'),
      answer: n,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Vergleiche Monat für Monat: A wächst um ' + eur(d, 0) + ', B wird mit ' + q + ' multipliziert.', 'Compare month by month: A grows by ' + eur(d, 0) + ', B is multiplied by ' + q + '.')],
      solution: L('Nach ' + (n - 1) + ' Monaten: A = ' + eur(A(n - 1), 0) + ', B = ' + eur(B(n - 1), 0) + (tie ? ' – beide sind gleichauf' : ' – A liegt vorn') + '. Nach ' + n + ' Monaten: A = ' + eur(A(n), 0) + ', B = ' + eur(B(n), 0) + ' – B liegt vorn.',
        'After ' + (n - 1) + ' months: A = ' + eur(A(n - 1), 0) + ', B = ' + eur(B(n - 1), 0) + (tie ? ' – the two are level' : ' – A is ahead') + '. After ' + n + ' months: A = ' + eur(A(n), 0) + ', B = ' + eur(B(n), 0) + ' – B is ahead.'),
      mistakes: addMistake([], n - 1, n, L('Nach ' + (n - 1) + ' Monaten liegt A noch vorn (oder gleichauf).', 'After ' + (n - 1) + ' months A is still ahead (or level).'))
    };
  }

  function noOrderScaling(rng) {
    const p = rng.pick([0.5, 0.6, 0.7, 0.8, 0.9]);
    const s = rng.pick([5, 10, 20]);
    const k = rng.pick([2, 3, 4]);
    const answer = Math.pow(p, k);
    const mistakes = addMistake([], k * p, answer, L('Längere Wartezeit macht „keine Order“ unwahrscheinlicher, nicht wahrscheinlicher: Die Wahrscheinlichkeit wird potenziert, nicht vervielfacht.', 'Waiting longer makes “no order” less likely, not more: the probability is raised to a power, not multiplied.'));
    addMistake(mistakes, p / k, answer, L(T`${k}-fache Zeit heißt nicht „durch ${k}“: \(e^{-${k * s}\lambda} = \left(e^{-${s}\lambda}\right)^{${k}}\).`, T`${k} times the time doesn’t mean “divided by ${k}”: \(e^{-${k * s}\lambda} = \left(e^{-${s}\lambda}\right)^{${k}}\).`));
    return {
      prompt: L(T`<p>Deine Quote liegt im Orderbuch. Die Wahrscheinlichkeit, dass ${s} Sekunden lang keine Order kommt, ist \(e^{-${s}\lambda} = ${tex(p)}\). Wie groß ist die Wahrscheinlichkeit, dass ${k * s} Sekunden lang keine Order kommt?</p>`,
        T`<p>Your quote rests in the order book. The probability that no order arrives for ${s} seconds is \(e^{-${s}\lambda} = ${tex(p)}\). What is the probability that no order arrives for ${k * s} seconds?</p>`),
      answer,
      hints: [T`\(e^{-${k * s}\lambda} = \left(e^{-${s}\lambda}\right)^{${k}}\)`],
      solution: T`\(e^{-${k * s}\lambda} = \left(e^{-${s}\lambda}\right)^{${k}} = ${tex(p)}^{${k}} ${eq(answer, 4)} ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function tableExtrapolate(rng) {
    const [S, q] = rng.pick([[200, 0.8], [1000, 0.9], [64, 1.5], [100, 1.2], [500, 0.6], [80, 0.5], [10, 2], [100, 1.1]]);
    const n = rng.int(4, 6);
    const answer = S * Math.pow(q, n);
    const linear = S + n * (S * q - S);
    return {
      prompt: L('<p>Eine Größe ändert sich in jedem Zeitschritt um denselben Faktor:</p>', '<p>A quantity changes by the same factor at every time step:</p>') +
        tableHtml([[T`\(t\)`, 0, 1, 2], [L('Wert', 'Value'), S, S * q, S * q * q]]) +
        L(T`<p>Welchen Wert hat sie bei \(t = ${n}\)?</p>`, T`<p>What is its value at \(t = ${n}\)?</p>`),
      answer,
      percentHint: false,
      hints: [L('Bestimme zuerst den Faktor: Teile einen Wert durch den vorigen.', 'First find the factor: divide a value by the previous one.')],
      solution: L(T`Faktor: \(${tex(S * q)} : ${S} = ${tex(q)}\). Also \(${S} \cdot ${tex(q)}^{${n}} ${eq(answer, 3)} ${tex(answer, 3)}\).`,
        T`Factor: \(${tex(S * q)} \div ${S} = ${tex(q)}\). So \(${S} \cdot ${tex(q)}^{${n}} ${eq(answer, 3)} ${tex(answer, 3)}\).`),
      mistakes: addMistake([], linear, answer, L('Das setzt die Tabelle linear fort – mit gleichem Zuwachs. Hier bleibt aber der <em>Faktor</em> gleich.', 'That continues the table linearly – with the same increase. Here, though, the <em>factor</em> stays the same.'))
    };
  }

  SL.registerPractice(AREA, 1, [
    { difficulty: 1, gen: linearValue },
    { difficulty: 1, gen: stepGrowth },
    { difficulty: 1, gen: expValue },
    { difficulty: 1, gen: decayValue },
    { difficulty: 1, gen: exponentRule },
    { difficulty: 2, gen: percentChange },
    { difficulty: 2, gen: compoundTask },
    { difficulty: 2, gen: unitDecay },
    { difficulty: 2, gen: inverseLinear },
    { difficulty: 2, gen: whichFaster },
    { difficulty: 3, gen: doublingsUntil },
    { difficulty: 3, gen: linVsExpRace },
    { difficulty: 3, gen: noOrderScaling },
    { difficulty: 3, gen: tableExtrapolate }
  ]);

  // ---------- Market-making link ----------

  // Keeps only diagnosed mistakes that differ clearly from the answer and from each other.
  function mmMistakes(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value) || Math.abs(m.value - answer) <= 0.02 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  // Direct: the chance that a quote is still waiting after t seconds.
  function mmStillWaiting(rng) {
    const lam = rng.pick([0.2, 0.25, 0.4, 0.5, 0.8]);
    const t = rng.pick([2, 3, 4, 5]);
    const x = lam * t;
    const answer = exp(-x);
    return {
      prompt: L(T`<p>Deine Quote liegt im Orderbuch. Im Modell kommen Orders zufällig, im Mittel \(\lambda = ${tex(lam)}\) pro Sekunde. Wie wahrscheinlich wartet die Quote nach ${t} Sekunden noch auf ihre erste Order?</p>`,
        T`<p>Your quote rests in the order book. In the model, orders arrive at random, on average \(\lambda = ${tex(lam)}\) per second. How likely is the quote still waiting for its first order after ${t} seconds?</p>`),
      answer,
      hints: [
        L(T`Die Wahrscheinlichkeit, \(t\) Sekunden lang keine Order zu bekommen, ist \(e^{-\lambda t}\).`, T`The probability of getting no order for \(t\) seconds is \(e^{-\lambda t}\).`),
        T`\(\lambda t = ${tex(lam)} \cdot ${t} = ${tex(x)}\)`
      ],
      solution: L(T`\(e^{-${tex(lam)} \cdot ${t}} = e^{-${tex(x)}} \approx ${tex(answer, 3)}\): In rund ${pct(answer, 1)} der Fälle wartet die Quote länger als ${t} Sekunden.`,
        T`\(e^{-${tex(lam)} \cdot ${t}} = e^{-${tex(x)}} \approx ${tex(answer, 3)}\): in about ${pct(answer, 1)} of cases the quote waits longer than ${t} seconds.`),
      mistakes: mmMistakes(answer, [
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass schon eine Order kam. Gefragt ist „noch keine Order“.', 'That is the probability that an order has already arrived. The question asks for “no order yet”.') },
        { value: exp(-lam), message: L(T`Das gilt nur für eine Sekunde. Im Exponenten steht \(\lambda t\).`, T`That holds for one second only. The exponent is \(\lambda t\).`) }
      ])
    };
  }

  // Two stages: a quiet phase, then a busy one. Decay factors multiply, exponents add.
  function mmTwoPhases(rng) {
    let l1, t1, l2, t2, answer;
    do { // drawn again when the answer happens to match a given rate (e^(-0.7) ≈ 0.5)
      l1 = rng.pick([0.1, 0.2, 0.25]);
      t1 = rng.pick([2, 4, 5]);
      l2 = rng.pick([0.5, 0.8, 1]);
      t2 = rng.pick([1, 2, 3]);
      answer = exp(-(l1 * t1 + l2 * t2));
    } while ([l1, l2].some((l) => SL.ui.isCorrect(l, { answer })));
    const x1 = l1 * t1;
    const x2 = l2 * t2;
    const x = x1 + x2;
    return {
      prompt: L(T`<p>Im Modell ist es zuerst ruhig: ${t1} Sekunden lang kommen Orders mit \(\lambda = ${tex(l1)}\) pro Sekunde. Dann wird es lebhaft: ${t2} ${t2 === 1 ? 'Sekunde' : 'Sekunden'} lang mit \(\lambda = ${tex(l2)}\) pro Sekunde. Wie wahrscheinlich hat deine Quote nach diesen ${t1 + t2} Sekunden noch keine Order bekommen?</p>`,
        T`<p>In the model it is quiet at first: for ${t1} seconds orders arrive at \(\lambda = ${tex(l1)}\) per second. Then it gets busy: for ${t2} ${t2 === 1 ? 'second' : 'seconds'} at \(\lambda = ${tex(l2)}\) per second. How likely is it that your quote has had no order after these ${t1 + t2} seconds?</p>`),
      answer,
      hints: [
        L(T`Erst zerfällt die Wahrscheinlichkeit um den Faktor \(e^{-${tex(l1)} \cdot ${t1}}\), dann um \(e^{-${tex(l2)} \cdot ${t2}}\).`, T`First the probability decays by the factor \(e^{-${tex(l1)} \cdot ${t1}}\), then by \(e^{-${tex(l2)} \cdot ${t2}}\).`),
        L(T`\(e^{a} \cdot e^{b} = e^{a + b}\)`, T`\(e^{a} \cdot e^{b} = e^{a + b}\)`)
      ],
      solution: L(T`\(e^{-${tex(x1)}} \cdot e^{-${tex(x2)}} = e^{-${tex(x)}} \approx ${tex(answer, 3)}\). Zerfall in zwei Etappen: Die Exponenten addieren sich.`,
        T`\(e^{-${tex(x1)}} \cdot e^{-${tex(x2)}} = e^{-${tex(x)}} \approx ${tex(answer, 3)}\). Decay in two stages: the exponents add up.`),
      mistakes: mmMistakes(answer, [
        { value: exp(-(l1 + l2) * (t1 + t2)), message: L('Jede Rate gilt nur in ihrer eigenen Phase: Rechne \\(\\lambda t\\) für jede Phase getrennt und addiere.', 'Each rate holds only in its own phase: work out \\(\\lambda t\\) for each phase separately and add.') },
        { value: exp(-x2), message: L('Die ruhige Phase zählt auch: Auch in ihr kann eine Order kommen.', 'The quiet phase counts too: an order can arrive in it as well.') },
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass schon eine Order kam.', 'That is the probability that an order has already arrived.') }
      ])
    };
  }

  // Decision: the shortest timeout after which you cancel in fewer than a given share of cases.
  function mmTimeout(rng) {
    const lam = rng.pick([0.2, 0.25, 0.5, 1]);
    const c = rng.pick([{ thr: 0.2, k: 2 }, { thr: 0.1, k: 3 }, { thr: 0.03, k: 4 }]);
    const secs = (k) => num(k / lam, 2);
    const options = [1, 2, 3, 4].map((k) => {
      const p = exp(-k);
      let why;
      if (k < c.k) {
        why = L(T`Nach ${secs(k)} Sekunden wartet die Quote noch mit \(e^{-${k}} \approx ${tex(p, 3)}\) – mehr als ${pct(c.thr, 0)}.`,
          T`After ${secs(k)} seconds the quote is still waiting with probability \(e^{-${k}} \approx ${tex(p, 3)}\) – more than ${pct(c.thr, 0)}.`);
      } else if (k > c.k) {
        why = L(T`Das reicht auch, aber du wartest länger als nötig: Schon nach ${secs(c.k)} Sekunden liegt die Wahrscheinlichkeit unter ${pct(c.thr, 0)}.`,
          T`That works too, but you wait longer than necessary: after ${secs(c.k)} seconds the probability is already below ${pct(c.thr, 0)}.`);
      } else {
        why = L(T`\(e^{-${k}} \approx ${tex(p, 3)}\) liegt unter ${pct(c.thr, 0)}, eine kürzere Zeit reicht nicht.`,
          T`\(e^{-${k}} \approx ${tex(p, 3)}\) is below ${pct(c.thr, 0)}, and no shorter time is enough.`);
      }
      return { value: 'k' + k, label: L(secs(k) + ' Sekunden', secs(k) + ' seconds'), why };
    });
    const values = [1, 2, 3, 4].map((k) => T`e^{-${k}} \approx ${tex(exp(-k), 3)}`).join(L(T`;\ `, T`,\ `));
    return {
      type: 'choice',
      prompt: L(T`<p>Im Modell kommen Orders an deine Quote mit \(\lambda = ${tex(lam)}\) pro Sekunde. Bekommt sie nach \(T\) Sekunden noch keine Order, ziehst du sie zurück und prüfst deinen Preis. Das soll in weniger als ${pct(c.thr, 0)} der Fälle passieren – aber du willst nicht länger warten als nötig. Welches \(T\) wählst du?</p>`,
        T`<p>In the model, orders reach your quote at \(\lambda = ${tex(lam)}\) per second. If it has had no order after \(T\) seconds, you cancel it and check your price. That should happen in fewer than ${pct(c.thr, 0)} of cases – but you don’t want to wait longer than necessary. Which \(T\) do you choose?</p>`),
      options,
      answer: 'k' + c.k,
      hints: [
        L(T`Die Quote wartet nach \(T\) Sekunden noch mit Wahrscheinlichkeit \(e^{-\lambda T}\).`, T`After \(T\) seconds the quote is still waiting with probability \(e^{-\lambda T}\).`),
        L(T`Bei diesen Zeiten ist \(\lambda T = 1, 2, 3, 4\).`, T`For these times, \(\lambda T = 1, 2, 3, 4\).`)
      ],
      solution: L(T`Die vier Zeiten geben \(${values}\). Die kürzeste unter ${pct(c.thr, 0)} ist \(T = ${secs(c.k)}\) Sekunden.`,
        T`The four times give \(${values}\). The shortest one below ${pct(c.thr, 0)} is \(T = ${secs(c.k)}\) seconds.`)
    };
  }

  SL.registerBridge(AREA, 1, {
    title: L('Wie lange wartet deine Quote?', 'How long does your quote wait?'),
    summary: L('Exponentieller Zerfall sagt dir, wie wahrscheinlich deine Quote noch auf ihren ersten Fill wartet – die Form hinter jedem Fill-Modell dieses Kurses.',
      'Exponential decay tells you how likely your quote is still waiting for its first fill – the shape behind every fill model in this course.'),
    situation: L(T`<p>Als Market Maker stellst du laufend einen Kaufkurs (Bid) und einen Verkaufskurs (Ask) und verdienst an jedem Fill ein wenig. Deine neue Quote liegt im Orderbuch. Im Modell dieses Levels kommen Orders zufällig, im Mittel \(\lambda = 0{,}5\) pro Sekunde. Wie wahrscheinlich wartet die Quote nach 4 Sekunden noch?</p>`,
      T`<p>As a market maker you keep quoting a price to buy (bid) and a price to sell (ask) and earn a little on every fill. Your new quote rests in the order book. In this level’s model, orders arrive at random, on average \(\lambda = 0.5\) per second. How likely is the quote still waiting after 4 seconds?</p>`),
    contributes: L(T`<p>Der Anteil der Quotes, die noch warten, zerfällt exponentiell – wie das Koffein im Blut: \[e^{-\lambda t} = e^{-0{,}5 \cdot 4} = e^{-2} \approx ${tex(exp(-2), 3)}.\] In rund ${pct(exp(-2), 1)} der Fälle wartet die Quote länger als 4 Sekunden. Es zählt nur das Produkt \(\lambda t\): Bei einer lebhafteren Aktie fällt die Kurve schneller.</p>`,
      T`<p>The share of quotes still waiting decays exponentially – like caffeine in your blood: \[e^{-\lambda t} = e^{-0.5 \cdot 4} = e^{-2} \approx ${tex(exp(-2), 3)}.\] So in about ${pct(exp(-2), 1)} of cases the quote waits longer than 4 seconds. Only the product \(\lambda t\) matters: for a busier share the curve falls faster.</p>`),
    later: L(T`<p>Dieselbe Kurve kommt in Prozesse 1–2 als Wartezeit auf die nächste Order wieder. In Prozesse 8 erscheint sie ein zweites Mal: Je weiter du vom Mittelkurs quotierst, desto seltener die Fills – im Avellaneda–Stoikov-Modell fällt die Fill-Rate wie \(A e^{-\kappa\delta}\) mit dem Abstand \(\delta\).</p>`,
      T`<p>The same curve returns in Processes 1–2 as the waiting time for the next order. In Processes 8 it appears a second time: the further from the mid-price you quote, the rarer your fills – in the Avellaneda–Stoikov model the fill rate falls like \(A e^{-\kappa\delta}\) with the distance \(\delta\).</p>`),
    tasks: [mmStillWaiting, mmTwoPhases, mmTimeout]
  });
})(window.SL = window.SL || {});
