/* Werkzeuge, Level 6: Kombinatorik. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'werkzeuge';
  const CDOT = ' \\cdot ';

  // ---------- Exact counting helpers (every count in this level stays far below 2^53) ----------

  function fact(n) {
    let r = 1;
    for (let i = 2; i <= n; i += 1) r *= i;
    return r;
  }

  // n · (n − 1) · … with k factors: ordered selections without replacement.
  function falling(n, k) {
    let r = 1;
    for (let i = 0; i < k; i += 1) r *= n - i;
    return r;
  }

  // Binomial coefficient; each intermediate value is itself a binomial coefficient, hence an integer.
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    const m = Math.min(k, n - k);
    let r = 1;
    for (let i = 1; i <= m; i += 1) r = (r * (n - m + i)) / i;
    return Math.round(r);
  }

  // "n · (n − 1) · …" with k factors, as TeX.
  const fallingTex = (n, k) => Array.from({ length: k }, (_, i) => n - i).join(CDOT);

  // Large integers in TeX with thin spaces (13\,983\,816), the same in both languages.
  const texInt = (n) => (n < 10000 ? String(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,'));

  // Counts must be exact: no neighbouring whole number passes. Large counts can be typed with
  // thousands separators (3.628.800, 13 983 816) or as an expression.
  const intTol = () => ({ abs: 0.01, rel: 0 });

  // The answer parser reads "5.040" or "5,040" as 5.04; recognise that slip for large counts.
  function sepMistake(n) {
    if (n < 1000) return [];
    const r = SL.expr.evaluate(num(n, 0));
    return r.ok && Math.abs(r.value - n) > 0.5
      ? [{ value: r.value, message: L('Gib die Zahl ohne Tausendertrennzeichen ein: ' + n + '.', 'Type the number without thousands separators: ' + n + '.') }]
      : [];
  }

  // Generated tasks: drop diagnosed mistakes that coincide with the answer for some parameters.
  const useful = (mistakes, answer) => mistakes.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 1e-9);

  // Coin sequences are stored as K/Z; the displayed letters follow the language (H/T in English).
  const coinHtml = (seq) => '<span class="coins coins-inline">' +
    seq.split('').map((c) => '<span class="coin coin-' + (c === 'K' ? 'k' : 'z') + '">' + W.coinLetter(c) + '</span>').join('') + '</span>';
  const coinSpan = (seq) => h('span', { class: 'coins coins-inline' },
    seq.split('').map((c) => h('span', { class: 'coin coin-' + (c === 'K' ? 'k' : 'z') }, W.coinLetter(c))));

  // All k-element subsets of items, in lexicographic order.
  function subsets(items, k) {
    const out = [];
    (function rec(start, acc) {
      if (acc.length === k) {
        out.push(acc.slice());
        return;
      }
      for (let i = start; i < items.length; i += 1) {
        acc.push(items[i]);
        rec(i + 1, acc);
        acc.pop();
      }
    })(0, []);
    return out;
  }

  // All orderings of items, in lexicographic order of the input.
  function orderings(items) {
    if (items.length <= 1) return [items.slice()];
    const out = [];
    items.forEach((x, i) => {
      orderings(items.slice(0, i).concat(items.slice(i + 1))).forEach((p) => out.push([x].concat(p)));
    });
    return out;
  }

  // All K/Z sequences of length n.
  function sequences(n) {
    const out = [];
    for (let m = 0; m < Math.pow(2, n); m += 1) {
      let s = '';
      for (let i = n - 1; i >= 0; i -= 1) s += Math.floor(m / Math.pow(2, i)) % 2 ? 'Z' : 'K';
      out.push(s);
    }
    return out;
  }

  // ---------- Widgets ----------

  const BRANCH = ['c-emp', 'c-theory', 'c-alt'];

  // Tree diagram: every branch of stage d splits into stages[d].n twigs; the leaves carry the joined names.
  function drawTree(box, stages) {
    clear(box);
    const depth = stages.length;
    const leaves = stages.reduce((p, s) => p * s.n, 1);
    const chart = SL.Chart(box, {
      x: [-0.12, depth + 0.8],
      y: [0.3, leaves + 0.7],
      height: Math.max(110, 17 * leaves + 16),
      axes: false,
      margin: { top: 8, right: 8, bottom: 8, left: 8 },
      title: L('Baumdiagramm', 'Tree diagram')
    });
    const yOf = (start, size) => leaves - start - (size - 1) / 2;
    (function grow(d, start, size, label) {
      const y = yOf(start, size);
      if (d < depth) {
        const step = size / stages[d].n;
        for (let i = 0; i < stages[d].n; i += 1) {
          chart.line([[d, y], [d + 1, yOf(start + i * step, step)]], { cls: BRANCH[d % 3] });
          grow(d + 1, start + i * step, step, label + stages[d].name(i));
        }
      } else {
        chart.text(d + 0.1, y, label);
      }
      chart.dots([[d, y]], { cls: d ? BRANCH[(d - 1) % 3] : 'c-muted', r: d ? 3 : 4.5 });
    })(0, 0, leaves, '');
  }

  // T-shirts × trousers with two sliders.
  function outfitTree(el) {
    let shirts = 3;
    let trousers = 2;
    const box = h('div', { class: 'chart-wrap' });
    const draw = () => drawTree(box, [{ n: shirts, name: (i) => 'ABCD'[i] }, { n: trousers, name: (i) => String(i + 1) }]);
    el.append(h('div', { class: 'controls' },
      SL.ui.slider({ label: L('T-Shirts', 'T-shirts'), min: 1, max: 4, step: 1, value: shirts, format: String, onInput: (v) => { shirts = v; draw(); } }).el,
      SL.ui.slider({ label: L('Hosen', 'Trousers'), min: 1, max: 4, step: 1, value: trousers, format: String, onInput: (v) => { trousers = v; draw(); } }).el),
    box,
    h('p', { class: 'muted small' }, L('Stufe 1: T-Shirts A, B, C, D; Stufe 2: Hosen 1, 2, 3, 4', 'Stage 1: T-shirts A, B, C, D; stage 2: trousers 1, 2, 3, 4')));
    draw();
  }

  const COIN_STAGE = { n: 2, name: (i) => W.coinLetter(i ? 'Z' : 'K') };

  function coinTree(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    drawTree(box, [COIN_STAGE, COIN_STAGE, COIN_STAGE]);
  }

  // Build a finishing order by tapping runners; each place shows how many runners were still available.
  function raceBuilder(el) {
    const names = ['A', 'B', 'C', 'D'];
    let order = [];
    const slots = h('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 10px' });
    const note = h('p', { class: 'sim-stats' });
    const picks = names.map((name) => SL.ui.button(L('Läufer ', 'Runner ') + name, () => {
      if (order.includes(name)) return;
      order.push(name);
      draw();
    }));
    const reset = SL.ui.button(L('Neu beginnen', 'Start again'), () => {
      order = [];
      draw();
    }, 'btn-ghost');
    el.append(slots, h('div', { class: 'sim-buttons' }, picks, reset), note);

    function draw() {
      clear(slots);
      names.forEach((_, p) => {
        const active = p === order.length;
        slots.appendChild(h('div', { style: 'min-width:58px;padding:6px 8px;border-radius:10px;text-align:center;background:var(--surface);border:2px solid ' + (active ? 'var(--accent)' : 'var(--border)') },
          h('div', { class: 'small muted' }, L('Platz ', 'Place ') + (p + 1)),
          h('div', { style: 'font-size:1.3rem;font-weight:800;min-height:1.7rem' }, order[p] || ''),
          h('div', { class: 'small muted' }, L((names.length - p) + ' zur Wahl', (names.length - p) + ' to pick from'))));
      });
      picks.forEach((b, i) => { b.disabled = order.includes(names[i]); });
      note.textContent = order.length === names.length
        ? L('Zieleinlauf ' + order.join('') + '. Unterwegs hattest du 4, dann 3, dann 2, dann 1 Möglichkeit.', 'Finishing order ' + order.join('') + '. Along the way you had 4, then 3, then 2, then 1 option.')
        : L('Tippe den Läufer an, der als Nächstes ins Ziel kommt.', 'Tap the runner who finishes next.');
    }
    draw();
  }

  // n! against 2^n on a scale where each grid line means "times 100".
  const POW10 = { 0: '1', 2: '100', 4: '10⁴', 6: '10⁶', 8: '10⁸' };

  function growthChart(el) {
    const box = h('div', { class: 'chart-wrap' });
    const info = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: 'n', min: 1, max: 12, step: 1, value: 3, format: String, onInput: (v) => draw(v) });
    el.append(s.el, box, SL.ui.legend([{ cls: 'c-emp', label: '2ⁿ' }, { cls: 'c-theory', label: 'n!' }]), info);

    function draw(n) {
      clear(box);
      const pow = [];
      const fac = [];
      for (let k = 1; k <= n; k += 1) {
        pow.push({ x: k - 0.2, y: Math.log10(Math.pow(2, k)) });
        fac.push({ x: k + 0.2, y: Math.log10(fact(k)) });
      }
      SL.Chart(box, { x: [0.4, 12.6], y: [0, 9], height: 200, xLabel: 'n', xTicks: [2, 4, 6, 8, 10, 12], yTicks: [0, 2, 4, 6, 8], yFormat: (t) => POW10[t] })
        .bars(pow, { cls: 'c-emp', width: 0.38 })
        .bars(fac, { cls: 'c-theory', width: 0.38 });
      info.textContent = 'n = ' + n + ':  2ⁿ = ' + num(Math.pow(2, n), 0) + '; n! = ' + num(fact(n), 0);
    }
    draw(3);
  }

  // The 60 ordered selections of 3 from A–E, flat or grouped into the 10 teams.
  function teamView(el) {
    const teams = subsets(['A', 'B', 'C', 'D', 'E'], 3);
    const box = h('div', { style: 'margin:10px 0' });
    const chip = (p) => h('span', { class: 'chip', style: 'font-family:var(--mono);letter-spacing:0.04em' }, p.join(''));
    const seg = SL.ui.segmented({
      options: [{ value: 'all', label: L('Alle 60 Auswahlen', 'All 60 selections') }, { value: 'teams', label: L('Nach Teams sortiert', 'Sorted by team') }],
      value: 'all',
      onChange: (v) => draw(v)
    });
    el.append(seg.el, box);

    function draw(view) {
      clear(box);
      if (view === 'teams') {
        teams.forEach((team) => box.appendChild(h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:4px;padding:5px 0;border-bottom:1px solid var(--border)' },
          h('span', { class: 'small muted', style: 'min-width:5.5em' }, 'Team ' + team.join('')),
          orderings(team).map(chip))));
        return;
      }
      const all = [];
      teams.forEach((team) => orderings(team).forEach((p) => all.push(p)));
      all.sort((a, b) => (a.join('') < b.join('') ? -1 : 1));
      box.appendChild(h('div', { style: 'display:flex;flex-wrap:wrap;gap:4px' }, all.map(chip)));
    }
    draw('all');
  }

  // Two draws with replacement from balls 1, 2, 3; tallies the unordered results.
  const URN_KEYS = ['11', '22', '33', '12', '13', '23'];
  const setLabel = (key) => '{' + key[0] + ', ' + key[1] + '}';

  function urnSim(el, api) {
    const target = 300;
    const counts = { 11: 0, 22: 0, 33: 0, 12: 0, 13: 0, 23: 0 };
    let runs = 0;
    let last = null;
    const lastBox = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const a = api.rng.int(1, 3);
        const b = api.rng.int(1, 3);
        const key = String(Math.min(a, b)) + String(Math.max(a, b));
        counts[key] += 1;
        runs += 1;
        last = { a, b, key };
      }
      draw();
      if (runs >= target) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Ziehung', '1 draw'), () => run(1)),
      SL.ui.button(L('100 Ziehungen', '100 draws'), () => run(100), 'btn-primary'),
      SL.ui.button(L('1000 Ziehungen', '1000 draws'), () => run(1000))),
    lastBox, box,
    SL.ui.legend([{ cls: 'c-emp', label: L('zweimal dieselbe Kugel', 'the same ball twice') }, { cls: 'c-theory', label: L('zwei verschiedene Kugeln', 'two different balls') }]),
    stats);

    function draw() {
      clear(box);
      const items = URN_KEYS.map((key, i) => ({ x: i, y: runs ? counts[key] / runs : 0 }));
      const top = Math.max(0.3, ...items.map((it) => it.y * 1.15));
      SL.Chart(box, { x: [-0.6, 5.6], y: [0, top], height: 180, xTicks: [0, 1, 2, 3, 4, 5], xFormat: (i) => setLabel(URN_KEYS[i]), yFormat: (v) => pct(v, 0) })
        .bars(items.slice(0, 3), { cls: 'c-emp', width: 0.7 })
        .bars(items.slice(3), { cls: 'c-theory', width: 0.7 });
      lastBox.textContent = last
        ? L('Letzte Ziehung: erst ' + last.a + ', dann ' + last.b + ' → ' + setLabel(last.key), 'Last draw: first ' + last.a + ', then ' + last.b + ' → ' + setLabel(last.key))
        : L('Noch keine Ziehung.', 'No draws yet.');
      stats.textContent = runs + L(' Ziehungen', ' draws') + (runs < target
        ? L('; noch ' + (target - runs) + ' bis zum Ziel von ' + target, '; ' + (target - runs) + ' more to reach the goal of ' + target)
        : L('; Ziel erreicht', '; goal reached'));
    }
    draw();
  }

  // The four counting cases for k draws from n balls, with sliders.
  function fourCases(el) {
    let n = 5;
    let k = 2;
    const cell = (formula) => {
      const value = h('div', { style: 'font-size:1.15rem;font-weight:800' });
      return { td: h('td', { style: 'text-align:center' }, h('div', { class: 'small muted', html: formula }), value), value };
    };
    const oW = cell(T`\(n^k\)`);
    const uW = cell(T`\(\binom{n+k-1}{k}\)`);
    const oO = cell(T`\(\frac{n!}{(n-k)!}\)`);
    const uO = cell(T`\(\binom{n}{k}\)`);
    const table = h('table', { class: 'two-way' },
      h('thead', null, h('tr', null, h('th', null, ''), h('th', null, L('Reihenfolge zählt', 'order matters')), h('th', null, L('Reihenfolge egal', 'order ignored')))),
      h('tbody', null,
        h('tr', null, h('th', { html: L('mit<br>Zurücklegen', 'with<br>replacement') }), oW.td, uW.td),
        h('tr', null, h('th', { html: L('ohne<br>Zurücklegen', 'without<br>replacement') }), oO.td, uO.td)));
    const update = () => {
      oW.value.textContent = num(Math.pow(n, k), 0);
      uW.value.textContent = num(choose(n + k - 1, k), 0);
      oO.value.textContent = num(falling(n, k), 0);
      uO.value.textContent = num(choose(n, k), 0);
    };
    el.append(h('div', { class: 'controls' },
      SL.ui.slider({ label: L('Kugeln n', 'Balls n'), min: 2, max: 10, step: 1, value: n, format: String, onInput: (v) => { n = v; update(); } }).el,
      SL.ui.slider({ label: L('Züge k', 'Draws k'), min: 1, max: 4, step: 1, value: k, format: String, onInput: (v) => { k = v; update(); } }).el),
    h('div', { class: 'table-scroll' }, table));
    update();
  }

  // All coin sequences of n tosses, one row per number of heads.
  function headsSorter(el) {
    const box = h('div', { style: 'margin-top:6px' });
    const seg = SL.ui.segmented({
      label: L('Anzahl Würfe', 'Number of tosses'),
      options: [1, 2, 3, 4, 5].map((v) => ({ value: v, label: String(v) })),
      value: 3,
      onChange: (v) => draw(v)
    });
    el.append(seg.el, box);

    function draw(n) {
      clear(box);
      const all = sequences(n);
      for (let k = 0; k <= n; k += 1) {
        const row = all.filter((s) => s.split('').filter((c) => c === 'K').length === k);
        box.appendChild(h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;gap:6px 2px;padding:6px 0;border-bottom:1px solid var(--border)' },
          h('span', { class: 'chip', style: 'min-width:6.5em;text-align:center;margin-right:6px' }, L(k + '-mal Kopf', k + (k === 1 ? ' head' : ' heads'))),
          row.map(coinSpan)));
      }
    }
    draw(3);
  }

  // Pascal's triangle; tapping an inner number highlights the two numbers above it.
  const CELL = 'min-width:30px;height:30px;padding:0 3px;border-radius:8px;border:2px solid var(--border);background:var(--surface);color:var(--text);font:inherit;font-size:0.88rem;font-variant-numeric:tabular-nums;cursor:pointer';

  function pascalTriangle(el, opts) {
    const o = Object.assign({ rows: 5, hide: null }, opts);
    const hidden = (n, k) => !!o.hide && o.hide[0] === n && o.hide[1] === k;
    const shown = (n, k) => (hidden(n, k) ? '?' : String(choose(n, k)));
    const cells = {};
    const out = h('p', { class: 'sim-stats', 'aria-live': 'polite' }, L('Tippe eine Zahl an.', 'Tap a number.'));
    const tri = h('div', { style: 'display:grid;gap:5px;justify-items:center;margin:8px 0;overflow-x:auto' });
    for (let n = 0; n <= o.rows; n += 1) {
      const row = h('div', { style: 'display:flex;gap:4px;align-items:center' },
        h('span', { class: 'small muted', style: 'width:2.6em;text-align:right;margin-right:4px;flex:none' }, 'n=' + n));
      for (let k = 0; k <= n; k += 1) {
        const b = h('button', { type: 'button', style: CELL, 'aria-label': L('Zeile ' + n + ', Stelle ' + k, 'Row ' + n + ', position ' + k) }, shown(n, k));
        b.addEventListener('click', () => select(n, k));
        cells[n + '-' + k] = b;
        row.appendChild(b);
      }
      tri.appendChild(row);
    }
    el.append(tri, out);

    function paint(n, k, border, fill) {
      const b = cells[n + '-' + k];
      if (!b) return;
      b.style.borderColor = border;
      b.style.background = fill;
    }

    function select(n, k) {
      Object.keys(cells).forEach((key) => {
        cells[key].style.borderColor = 'var(--border)';
        cells[key].style.background = 'var(--surface)';
      });
      paint(n, k, 'var(--accent)', 'var(--accent-soft)');
      if (k === 0 || k === n) {
        out.textContent = L('Am Rand steht immer 1: Es gibt genau eine Folge ganz ohne Kopf und genau eine nur aus Kopf.', 'The edges always hold 1: there is exactly one sequence with no heads and exactly one with only heads.');
        return;
      }
      const tint = 'color-mix(in srgb, var(--c-theory-color) 22%, var(--surface))';
      paint(n - 1, k - 1, 'var(--c-theory-color)', tint);
      paint(n - 1, k, 'var(--c-theory-color)', tint);
      out.textContent = shown(n - 1, k - 1) + ' + ' + shown(n - 1, k) + ' = ' + shown(n, k);
    }
  }

  // Share of sequences with exactly k heads among all 2^n, with a slider for n.
  function binomialBars(el) {
    const box = h('div', { class: 'chart-wrap' });
    const info = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Anzahl Würfe n', 'Number of tosses n'), min: 1, max: 20, step: 1, value: 4, format: String, onInput: (v) => draw(v) });
    el.append(s.el, box, info);

    function draw(n) {
      clear(box);
      const total = Math.pow(2, n);
      const items = [];
      for (let k = 0; k <= n; k += 1) items.push({ x: k, y: choose(n, k) / total });
      SL.Chart(box, { x: [-0.7, n + 0.7], y: [0, 0.55], height: 190, integerX: true, yTicks: [0, 0.1, 0.2, 0.3, 0.4, 0.5], yFormat: (v) => pct(v, 0), xLabel: L('Anzahl Kopf k', 'Number of heads k') })
        .bars(items, { cls: 'c-emp', width: 0.7 });
      info.textContent = L(num(total, 0) + ' gleich wahrscheinliche Folgen', num(total, 0) + ' equally likely sequences');
    }
    draw(4);
  }

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'wz6-multiplikation',
    area: AREA,
    level: 6,
    order: 1,
    title: L('Das Multiplikationsprinzip', 'The multiplication principle'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Fahrradschloss hat drei Rädchen mit den Ziffern 0 bis 9. Ein Dieb probiert jede Einstellung durch, eine pro Sekunde. Wie lange braucht er höchstens?</p>',
          '<p>A bike lock has three wheels, each with the digits 0 to 9. A thief tries every setting, one per second. How long does it take him at most?</p>'),
        options: [
          { value: 'short', label: L('Unter einer Minute', 'Under a minute'), why: L('Viele denken an 10 + 10 + 10 = 30 Versuche. Ob das stimmt, klärt diese Lektion.', 'Many people think of 10 + 10 + 10 = 30 attempts. This lesson settles whether that holds.') },
          { value: 'mid', label: L('Etwa eine Viertelstunde', 'About a quarter of an hour'), why: L('Ein guter Riecher – am Ende der Lektion kannst du es genau begründen.', 'Good instinct – by the end of the lesson you’ll be able to justify it exactly.') },
          { value: 'long', label: L('Mehrere Stunden', 'Several hours'), why: L('Es sind mehr Einstellungen, als man denkt – aber vielleicht nicht ganz so viele. Wir rechnen es nach.', 'There are more settings than you might think – but perhaps not quite that many. We’ll work it out.') }
        ],
        explain: L('<p>Dafür brauchst du eine einzige, sehr mächtige Idee: das <strong>Multiplikationsprinzip</strong>. Wir bauen es an einem Kleiderschrank auf.</p>',
          '<p>For this you need one single, very powerful idea: the <strong>multiplication principle</strong>. We’ll build it up with a wardrobe.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Du hast 3 T-Shirts (A, B, C) und 2 Hosen (1, 2). Ein Outfit ist ein T-Shirt plus eine Hose. Wie viele verschiedene Outfits kannst du anziehen?</p>',
          '<p>You have 3 T-shirts (A, B, C) and 2 pairs of trousers (1, 2). An outfit is one T-shirt plus one pair of trousers. How many different outfits can you put together?</p>'),
        options: [
          { value: 5, label: '5', why: L('3 + 2 zählt die Kleidungsstücke, nicht die Outfits. Jedes T-Shirt passt zu jeder Hose.', '3 + 2 counts the items of clothing, not the outfits. Every T-shirt goes with every pair of trousers.') },
          { value: 6, label: '6' },
          { value: 9, label: '9', why: L('9 = 3 · 3 – es gibt aber nur 2 Hosen.', '9 = 3 · 3 – but there are only 2 pairs of trousers.') }
        ],
        answer: 6,
        layout: 'grid',
        explain: L(T`<p>A1, A2, B1, B2, C1, C2. Zu jedem der 3 T-Shirts gibt es 2 Hosen, also \(3 \cdot 2 = 6\) Outfits.</p>`,
          T`<p>A1, A2, B1, B2, C1, C2. For each of the 3 T-shirts there are 2 pairs of trousers, so \(3 \cdot 2 = 6\) outfits.</p>`)
      },
      {
        type: 'number',
        title: L('Baumdiagramme', 'Tree diagrams'),
        body: L('<p>Ein <strong>Baumdiagramm</strong> zeigt alle Möglichkeiten: Vom Startpunkt verzweigt es sich zuerst nach dem T-Shirt, dann nach der Hose. Jedes Ende steht für ein Outfit.</p><p>Stell 3 T-Shirts und 4 Hosen ein. Wie viele Outfits gibt es?</p>',
          '<p>A <strong>tree diagram</strong> shows all possibilities: from the starting point it branches first by T-shirt, then by trousers. Each end stands for one outfit.</p><p>Set 3 T-shirts and 4 pairs of trousers. How many outfits are there?</p>'),
        widget: outfitTree,
        answer: 12,
        tol: intTol(12),
        percentHint: false,
        hint: L('Zähle die Enden ganz rechts.', 'Count the ends on the far right.'),
        mistakes: [{ value: 7, message: L('3 + 4 zählt die Äste der ersten und der zweiten Stufe. Gefragt sind die Enden: Jeder der 3 Äste trägt 4 Zweige.', '3 + 4 counts the branches of the first and second stage. The question asks for the ends: each of the 3 branches carries 4 twigs.') }],
        explain: L(T`<p>\(3 \cdot 4 = 12\) Enden. Jeder T-Shirt-Ast trägt gleich viele Hosen-Zweige – deshalb wird multipliziert.</p>`,
          T`<p>\(3 \cdot 4 = 12\) ends. Every T-shirt branch carries the same number of trouser twigs – that is why we multiply.</p>`)
      },
      {
        type: 'choice',
        title: L('Das Multiplikationsprinzip', 'The multiplication principle'),
        body: L(T`<p>Allgemein: Eine erste Entscheidung hat \(a\) Möglichkeiten. Danach hat eine zweite Entscheidung jeweils \(b\) Möglichkeiten – egal, wie die erste ausfiel. Wie viele Kombinationen gibt es?</p>`,
          T`<p>In general: a first decision has \(a\) options. After it, a second decision has \(b\) options each time – whatever the first one was. How many combinations are there?</p>`),
        options: [
          { value: 'sum', label: T`\(a + b\)`, why: L('Addieren passt, wenn du nur <em>eine</em> Sache wählst. Hier triffst du beide Entscheidungen.', 'Adding fits when you choose only <em>one</em> thing. Here you make both decisions.') },
          { value: 'prod', label: T`\(a \cdot b\)` },
          { value: 'pow', label: T`\(a^b\)`, why: L(T`Bei 3 T-Shirts und 2 Hosen wäre das \(3^2 = 9\) – es sind aber 6 Outfits.`, T`With 3 T-shirts and 2 pairs of trousers that would be \(3^2 = 9\) – but there are 6 outfits.`) }
        ],
        answer: 'prod',
        layout: 'grid',
        explain: L(T`<p><strong>Multiplikationsprinzip:</strong> Bei Entscheidungen nacheinander multiplizieren sich die Anzahlen: \(a \cdot b\), bei drei Stufen \(a \cdot b \cdot c\) und so weiter.</p><p>Wichtig ist nur, dass die <em>Anzahl</em> der Möglichkeiten einer Stufe nicht von den früheren Entscheidungen abhängt.</p>`,
          T`<p><strong>Multiplication principle:</strong> for decisions made one after another, the numbers multiply: \(a \cdot b\), with three stages \(a \cdot b \cdot c\), and so on.</p><p>All that matters is that the <em>number</em> of options at a stage does not depend on the earlier decisions.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Jetzt kommen 2 Paar Schuhe dazu. Ein Outfit besteht aus T-Shirt, Hose und Schuhen – bei 3 T-Shirts, 4 Hosen und 2 Paar Schuhen. Wie viele Outfits gibt es?</p>',
          '<p>Now 2 pairs of shoes are added. An outfit consists of a T-shirt, trousers and shoes – with 3 T-shirts, 4 pairs of trousers and 2 pairs of shoes. How many outfits are there?</p>'),
        answer: 24,
        tol: intTol(24),
        percentHint: false,
        mistakes: [
          { value: 9, message: L('3 + 4 + 2 zählt die Kleidungsstücke. Die Entscheidungen kombinieren sich – multipliziere.', '3 + 4 + 2 counts the items of clothing. The decisions combine – multiply.') },
          { value: 14, message: L('12 + 2 hängt die Schuhe nur an. Jedes der 12 Outfits bekommt aber 2 Schuh-Varianten.', '12 + 2 just tacks the shoes on. But each of the 12 outfits gets 2 shoe options.') }
        ],
        scaffold: {
          body: L('<p>Ohne Schuhe waren es 12 Outfits. In wie viele Varianten teilt sich jedes davon durch die Schuhe?</p>', '<p>Without shoes there were 12 outfits. Into how many variants does each of them split because of the shoes?</p>'),
          options: [
            { value: 1, label: '1', why: L('Jedes Outfit kann mit Schuhpaar 1 oder mit Schuhpaar 2 getragen werden.', 'Each outfit can be worn with pair of shoes 1 or with pair 2.') },
            { value: 2, label: '2' },
            { value: 4, label: '4', why: L('Es gibt nur 2 Paar Schuhe – also 2 Varianten pro Outfit.', 'There are only 2 pairs of shoes – so 2 variants per outfit.') }
          ],
          answer: 2,
          explain: L('Zwei: mit Schuhpaar 1 oder mit Schuhpaar 2.', 'Two: with pair of shoes 1 or with pair 2.')
        },
        explain: L(T`<p>\(3 \cdot 4 \cdot 2 = 24\). Im Baum käme eine dritte Stufe dazu: Jedes der 12 Enden verzweigt sich noch einmal in 2.</p>`,
          T`<p>\(3 \cdot 4 \cdot 2 = 24\). The tree would get a third stage: each of the 12 ends branches into 2 once more.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Zurück zum Fahrradschloss: drei Rädchen, jedes mit den Ziffern 0 bis 9. Wie viele Einstellungen gibt es?</p>',
          '<p>Back to the bike lock: three wheels, each with the digits 0 to 9. How many settings are there?</p>'),
        answer: 1000,
        tol: intTol(1000),
        percentHint: false,
        mistakes: [
          { value: 30, message: L('10 + 10 + 10 zählt die Ziffern auf den Rädchen. Die Rädchen kombinieren sich aber – multipliziere.', '10 + 10 + 10 counts the digits on the wheels. But the wheels combine – multiply.') },
          { value: 729, message: L('Hast du die 0 vergessen? Von 0 bis 9 sind es 10 Ziffern.', 'Did you forget the 0? From 0 to 9 there are 10 digits.') },
          { value: 720, message: L('10 · 9 · 8 würde verbieten, dass eine Ziffer doppelt vorkommt. Beim Schloss ist 3-3-3 aber erlaubt.', '10 · 9 · 8 would forbid a digit appearing twice. But on a lock 3-3-3 is allowed.') }
        ].concat(sepMistake(1000)),
        scaffold: {
          body: L('<p>Wie viele Ziffern stehen auf einem Rädchen?</p>', '<p>How many digits are there on one wheel?</p>'),
          options: [
            { value: 9, label: '9', why: L('Die 0 zählt mit: 0, 1, 2, …, 9.', 'The 0 counts too: 0, 1, 2, …, 9.') },
            { value: 10, label: '10' },
            { value: 3, label: '3', why: L('Drei ist die Anzahl der Rädchen. Gefragt sind die Ziffern auf einem Rädchen.', 'Three is the number of wheels. The question is about the digits on one wheel.') }
          ],
          answer: 10,
          explain: L('Zehn: 0, 1, 2, …, 9.', 'Ten: 0, 1, 2, …, 9.')
        },
        explain: L(T`<p>\(10 \cdot 10 \cdot 10 = 1000\) Einstellungen. Bei einer pro Sekunde sind das 1000 Sekunden, also knapp 17 Minuten – vergleiche mit deinem Tipp vom Anfang.</p>`,
          T`<p>\(10 \cdot 10 \cdot 10 = 1000\) settings. At one per second that is 1000 seconds, just under 17 minutes – compare with your guess from the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Produkt aus gleichen Faktoren schreibt man kurz als Potenz: \(10 \cdot 10 \cdot 10 \cdot 10 = 10^4\). Wie viele vierstellige PINs (Ziffern 0–9, Wiederholungen erlaubt) gibt es?</p>`,
          T`<p>A product of equal factors is written briefly as a power: \(10 \cdot 10 \cdot 10 \cdot 10 = 10^4\). How many four-digit PINs (digits 0–9, repeats allowed) are there?</p>`),
        answer: 10000,
        tol: intTol(10000),
        percentHint: false,
        mistakes: [
          { value: 40, message: L('10 · 4 multipliziert mit der Anzahl der Stellen. Jede Stelle bringt aber einen eigenen Faktor 10.', '10 · 4 multiplies by the number of positions. But each position brings its own factor of 10.') },
          { value: 9999, message: L('Fast: Von 0000 bis 9999 sind es 10000 PINs – die 0000 zählt mit.', 'Close: from 0000 to 9999 there are 10000 PINs – 0000 counts too.') },
          { value: Math.pow(4, 10), message: L(T`Basis und Exponent sind vertauscht: 10 Möglichkeiten pro Stelle, 4 Stellen, also \(10^4\).`, T`Base and exponent are swapped: 10 options per position, 4 positions, so \(10^4\).`) }
        ].concat(sepMistake(10000)),
        explain: L(T`<p>\(10^4 = 10\,000\). Mit jeder weiteren Stelle verzehnfacht sich die Anzahl.</p>`,
          T`<p>\(10^4 = 10\,000\). Each extra digit multiplies the number by ten.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dasselbe Prinzip steckt hinter Münzwürfen: Jeder Wurf zeigt Kopf (K) oder Zahl (Z). Der Baum zeigt drei Würfe mit \(2 \cdot 2 \cdot 2 = 2^3 = 8\) Folgen. Wie viele Folgen gibt es bei <strong>fünf</strong> Würfen?</p>`,
          T`<p>The same principle is behind coin tosses: each toss shows heads (H) or tails (T). The tree shows three tosses with \(2 \cdot 2 \cdot 2 = 2^3 = 8\) sequences. How many sequences are there with <strong>five</strong> tosses?</p>`),
        widget: coinTree,
        answer: 32,
        tol: intTol(32),
        percentHint: false,
        mistakes: [
          { value: 10, message: L('2 · 5 zählt jeden Wurf einmal. Mit jedem Wurf <em>verdoppelt</em> sich aber die Anzahl der Folgen.', '2 · 5 counts each toss once. But with every toss the number of sequences <em>doubles</em>.') },
          { value: 25, message: L(T`\(5^2\) vertauscht Basis und Exponent: 2 Möglichkeiten pro Wurf, 5 Würfe, also \(2^5\).`, T`\(5^2\) swaps base and exponent: 2 options per toss, 5 tosses, so \(2^5\).`) },
          { value: 16, message: L(T`Das sind vier Würfe, \(2^4\). Ein fünfter Wurf verdoppelt noch einmal.`, T`That is four tosses, \(2^4\). A fifth toss doubles once more.`) }
        ],
        explain: L(T`<p>\(2^5 = 32\). Jeder Wurf ist eine Stufe im Baum mit 2 Zweigen.</p>`, T`<p>\(2^5 = 32\). Each toss is a stage in the tree with 2 twigs.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker stellt eine Limit-Order. Er wählt die Seite (Kauf oder Verkauf), eine von 5 Preisstufen und eine von 3 Größen. Wie viele verschiedene Orders sind möglich?</p>',
          '<p>A market maker places a limit order. He chooses the side (buy or sell), one of 5 price levels and one of 3 sizes. How many different orders are possible?</p>'),
        answer: 30,
        tol: intTol(30),
        percentHint: false,
        mistakes: [
          { value: 10, message: L('Seite, Preis und Größe werden alle gewählt – multipliziere statt zu addieren.', 'Side, price and size are all chosen – multiply instead of adding.') },
          { value: 15, message: L('Die Seite fehlt: Jede Kombination aus Preis und Größe gibt es als Kauf und als Verkauf.', 'The side is missing: every combination of price and size exists as a buy and as a sell.') }
        ],
        explain: L(T`<p>\(2 \cdot 5 \cdot 3 = 30\). Aus so einem „Menü“ wählt ein Quote-Algorithmus in jedem Moment – mit mehr Stufen und Größen wächst es schnell.</p>`,
          T`<p>\(2 \cdot 5 \cdot 3 = 30\). A quoting algorithm chooses from such a “menu” at every moment – with more levels and sizes it grows quickly.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Vorsicht, eine Falle: Du hast 3 T-Shirts und 2 Pullover und ziehst <strong>genau ein</strong> Oberteil an. Wie viele Möglichkeiten gibt es?</p>',
          '<p>Careful, a trap: you have 3 T-shirts and 2 jumpers and put on <strong>exactly one</strong> top. How many options are there?</p>'),
        options: [
          { value: 5, label: '5' },
          { value: 6, label: '6', why: L('Multiplizieren passt, wenn du ein T-Shirt <em>und</em> einen Pullover wählst. Hier wählst du nur ein einziges Oberteil.', 'Multiplying fits when you choose a T-shirt <em>and</em> a jumper. Here you choose just one single top.') },
          { value: 9, label: '9', why: L('Du wählst ein einziges Oberteil aus 3 + 2 Stück – mehr Möglichkeiten gibt es nicht.', 'You choose one single top from 3 + 2 items – there are no more options than that.') }
        ],
        answer: 5,
        layout: 'grid',
        explain: L('<p>3 + 2 = 5. Faustregel: „erst …, dann …“ (Entscheidungen nacheinander) → multiplizieren; „entweder … oder …“ (eine Wahl aus getrennten Gruppen) → addieren.</p>',
          '<p>3 + 2 = 5. Rule of thumb: “first …, then …” (decisions in a row) → multiply; “either … or …” (one choice from separate groups) → add.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Passwort besteht aus 2 Kleinbuchstaben (a–z, 26 Stück), gefolgt von 2 Ziffern (0–9). Wiederholungen sind erlaubt. Wie viele Passwörter gibt es?</p>',
          '<p>A password consists of 2 lower-case letters (a–z, 26 of them) followed by 2 digits (0–9). Repeats are allowed. How many passwords are there?</p>'),
        answer: 67600,
        tol: intTol(67600),
        percentHint: false,
        mistakes: [
          { value: 72, message: L('26 + 26 + 10 + 10 addiert die Zeichen. Jede Stelle ist eine eigene Entscheidung – multipliziere.', '26 + 26 + 10 + 10 adds the characters. Each position is a separate decision – multiply.') },
          { value: 1040, message: L('Jede Stelle bringt ihren eigenen Faktor: 26 · 26 · 10 · 10.', 'Each position brings its own factor: 26 · 26 · 10 · 10.') }
        ].concat(sepMistake(67600)),
        explain: L(T`<p>\(26 \cdot 26 \cdot 10 \cdot 10 = 26^2 \cdot 10^2 = 67\,600\).</p>`, T`<p>\(26 \cdot 26 \cdot 10 \cdot 10 = 26^2 \cdot 10^2 = 67\,600\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Würfel wird einmal geworfen, danach eine Münze zweimal. Wie viele verschiedene Ergebnisse (Augenzahl, erster Münzwurf, zweiter Münzwurf) gibt es?</p>',
          '<p>A die is rolled once, then a coin is tossed twice. How many different outcomes (number on the die, first toss, second toss) are there?</p>'),
        answer: 24,
        tol: intTol(24),
        percentHint: false,
        mistakes: [
          { value: 10, message: L('6 + 2 + 2 addiert. Würfel und Münzwürfe kombinieren sich – multipliziere.', '6 + 2 + 2 adds. The die and the tosses combine – multiply.') },
          { value: 12, message: L('Die Münze wird zweimal geworfen – das sind zwei Stufen mit je 2 Möglichkeiten.', 'The coin is tossed twice – that is two stages with 2 options each.') }
        ],
        explain: L(T`<p>\(6 \cdot 2 \cdot 2 = 24\).</p>`, T`<p>\(6 \cdot 2 \cdot 2 = 24\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'wz6-permutationen',
    area: AREA,
    level: 6,
    order: 2,
    title: L('Permutationen', 'Permutations'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du hast 10 verschiedene Bücher und stellst sie nebeneinander ins Regal. Wie viele verschiedene Reihenfolgen gibt es?</p>',
          '<p>You have 10 different books and put them side by side on a shelf. How many different orders are there?</p>'),
        options: [
          { value: 'hundred', label: L('Etwa 100', 'About 100'), why: L('Eine typische erste Schätzung. Die wahre Zahl überrascht – wir kommen darauf zurück.', 'A typical first guess. The true number is surprising – we’ll come back to it.') },
          { value: 'tenthousand', label: L('Etwa 10.000', 'About 10,000'), why: L('Schon eine Menge – mal sehen, ob es reicht.', 'Already quite a lot – let’s see whether it is enough.') },
          { value: 'million', label: L('Mehr als eine Million', 'More than a million'), why: L('Mutig – wir prüfen es nach.', 'Bold – we’ll check it.') }
        ],
        explain: L('<p>Fangen wir klein an: mit drei Läufern in einem Rennen.</p>', '<p>Let’s start small: with three runners in a race.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Drei Läufer – A, B und C – laufen ein Rennen; niemand kommt gleichzeitig an. Wie viele mögliche Zieleinläufe (Reihenfolgen von Platz 1 bis 3) gibt es?</p>',
          '<p>Three runners – A, B and C – run a race; nobody finishes at the same time. How many possible finishing orders (from 1st to 3rd place) are there?</p>'),
        options: [
          { value: 3, label: '3', why: L('Drei ist die Anzahl der möglichen Sieger. Zu jedem Sieger gibt es noch mehrere Möglichkeiten für Platz 2.', 'Three is the number of possible winners. For each winner there are still several options for 2nd place.') },
          { value: 6, label: '6' },
          { value: 27, label: '27', why: L('3 · 3 · 3 würde erlauben, dass A zugleich Erster und Zweiter wird. Wer schon im Ziel ist, fällt für die weiteren Plätze weg.', '3 · 3 · 3 would allow A to be both first and second. Whoever has finished drops out for the remaining places.') }
        ],
        answer: 6,
        layout: 'grid',
        explain: L('<p>ABC, ACB, BAC, BCA, CAB, CBA: sechs Reihenfolgen. Für Platz 1 gibt es 3 Möglichkeiten, für Platz 2 nur noch 2, für Platz 3 nur noch 1.</p>',
          '<p>ABC, ACB, BAC, BCA, CAB, CBA: six orders. There are 3 options for 1st place, only 2 left for 2nd, and just 1 for 3rd.</p>')
      },
      {
        type: 'number',
        body: L('<p>Jetzt vier Läufer. Baue selbst ein paar Zieleinläufe: Tippe die Läufer in der Reihenfolge an, in der sie ankommen. Unter jedem Platz steht, wie viele Läufer dafür noch zur Wahl stehen.</p><p>Wie viele Zieleinläufe gibt es mit vier Läufern?</p>',
          '<p>Now four runners. Build a few finishing orders yourself: tap the runners in the order in which they finish. Below each place you see how many runners are still available for it.</p><p>How many finishing orders are there with four runners?</p>'),
        widget: raceBuilder,
        answer: 24,
        tol: intTol(24),
        percentHint: false,
        mistakes: [
          { value: 16, message: L('4 · 4 lässt für Platz 2 wieder alle vier zu. Der Sieger ist aber schon im Ziel.', '4 · 4 allows all four again for 2nd place. But the winner has already finished.') },
          { value: 10, message: L('4 + 3 + 2 + 1 addiert die Möglichkeiten. Die Plätze werden nacheinander vergeben – multipliziere.', '4 + 3 + 2 + 1 adds the options. The places are filled one after another – multiply.') },
          { value: 256, message: L(T`\(4^4\) würde erlauben, dass derselbe Läufer mehrere Plätze belegt.`, T`\(4^4\) would allow the same runner to take several places.`) }
        ],
        scaffold: {
          body: L('<p>Platz 1 ist vergeben. Wie viele Läufer kommen für Platz 2 noch in Frage?</p>', '<p>1st place is taken. How many runners are still candidates for 2nd place?</p>'),
          options: [
            { value: 2, label: '2', why: L('Nur der Sieger fällt weg – die anderen drei sind noch im Rennen.', 'Only the winner drops out – the other three are still racing.') },
            { value: 3, label: '3' },
            { value: 4, label: '4', why: L('Der Sieger ist schon im Ziel und kann nicht auch Zweiter werden.', 'The winner has already finished and cannot also come second.') }
          ],
          answer: 3,
          explain: L('Drei – alle außer dem Sieger. Danach zwei, dann einer.', 'Three – everyone except the winner. Then two, then one.')
        },
        explain: L(T`<p>\(4 \cdot 3 \cdot 2 \cdot 1 = 24\).</p>`, T`<p>\(4 \cdot 3 \cdot 2 \cdot 1 = 24\).</p>`)
      },
      {
        type: 'choice',
        given: L('Vier Läufer laufen ein Rennen, niemand kommt gleichzeitig an; gezählt werden die möglichen Zieleinläufe (Reihenfolgen von Platz 1 bis 4).',
          'Four runners run a race and nobody finishes at the same time; we count the possible finishing orders (from 1st to 4th place).'),
        body: L('<p>Nach Platz 1 bleiben immer 3 Läufer übrig – aber <em>welche</em> drei, hängt davon ab, wer gewonnen hat. Darf man trotzdem einfach mit 3 multiplizieren?</p>',
          '<p>After 1st place there are always 3 runners left – but <em>which</em> three depends on who won. May you still simply multiply by 3?</p>'),
        options: [
          { value: 'yes', label: L('Ja – es zählt nur die Anzahl der Möglichkeiten, nicht welche es sind', 'Yes – only the number of options matters, not which ones they are') },
          { value: 'each', label: L('Nein – man muss jeden Sieger einzeln durchgehen', 'No – you have to go through each winner separately'), why: L('Das darfst du natürlich auch – du bekämst viermal dieselbe Zahl 6. Genau diese Arbeit spart dir das Multiplizieren.', 'You may, of course – you would get the same number, 6, four times. Multiplying saves you exactly that work.') },
          { value: 'add', label: L('Nein – man muss addieren', 'No – you have to add'), why: L('Addiert wird nur bei „entweder … oder …“. Hier werden alle Plätze nacheinander vergeben.', 'You add only for “either … or …”. Here all places are filled one after another.') }
        ],
        answer: 'yes',
        explain: L('<p>Im Baum hat jeder Sieger-Ast gleich viele Zweige (3), auch wenn sie anders beschriftet sind. Mehr braucht das Multiplikationsprinzip nicht.</p>',
          '<p>In the tree every winner branch has the same number of twigs (3), even if they carry different labels. The multiplication principle needs nothing more.</p>')
      },
      {
        type: 'number',
        title: L('Fakultät', 'Factorial'),
        body: L(T`<p>Das Produkt \(4 \cdot 3 \cdot 2 \cdot 1\) kommt so oft vor, dass es einen Namen hat: \(4!\), gelesen „4 Fakultät“. Allgemein ist \(n! = n \cdot (n-1) \cdots 2 \cdot 1\).</p><p>Wie groß ist \(5!\)?</p>`,
          T`<p>The product \(4 \cdot 3 \cdot 2 \cdot 1\) comes up so often that it has a name: \(4!\), read “4 factorial”. In general \(n! = n \cdot (n-1) \cdots 2 \cdot 1\).</p><p>What is \(5!\)?</p>`),
        answer: 120,
        tol: intTol(120),
        percentHint: false,
        mistakes: [
          { value: 15, message: L('Das ist 5 + 4 + 3 + 2 + 1. Die Fakultät multipliziert.', 'That is 5 + 4 + 3 + 2 + 1. A factorial multiplies.') },
          { value: 20, message: L('Es fehlen Faktoren: 5! läuft bis hinunter zur 1.', 'Factors are missing: 5! runs all the way down to 1.') }
        ],
        explain: L(T`<p>\(5! = 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1 = 120\): So viele Reihenfolgen gibt es für 5 Läufer. Eine solche Anordnung aller Objekte heißt <strong>Permutation</strong>.</p>`,
          T`<p>\(5! = 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1 = 120\): that is the number of orders for 5 runners. Such an arrangement of all objects is called a <strong>permutation</strong>.</p>`)
      },
      {
        type: 'number',
        given: L(T`Für 5 Läufer gibt es \(5! = ${fact(5)}\) Reihenfolgen.`, T`For 5 runners there are \(5! = ${fact(5)}\) orders.`),
        body: L(T`<p>Ein sechster Läufer kommt dazu. Er kann an jeder der 6 Stellen einer Reihenfolge stehen, die übrigen 5 ordnen sich wie zuvor. Also ist \(6! = 6 \cdot 5!\). Wie groß ist \(6!\)?</p>`,
          T`<p>A sixth runner joins. This runner can take any of the 6 positions in an order, and the other 5 arrange themselves as before. So \(6! = 6 \cdot 5!\). What is \(6!\)?</p>`),
        answer: 720,
        tol: intTol(720),
        percentHint: false,
        mistakes: [
          { value: 126, message: L('Der neue Läufer vervielfacht die Reihenfolgen: Zu jeder der 120 gibt es 6 Stellen für ihn – also 6 · 120.', 'The new runner multiplies the orders: for each of the 120 there are 6 places for the newcomer – so 6 · 120.') },
          { value: 21, message: L('Das ist 1 + 2 + … + 6. Die Fakultät multipliziert.', 'That is 1 + 2 + … + 6. A factorial multiplies.') }
        ],
        explain: L(T`<p>\(6! = 6 \cdot 120 = 720\). Jeder neue Läufer multipliziert die Anzahl mit seiner Nummer – darum wächst \(n!\) so schnell.</p>`,
          T`<p>\(6! = 6 \cdot 120 = 720\). Each new runner multiplies the number by their own number – that is why \(n!\) grows so fast.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Wie schnell wächst \(n!\)? Das Diagramm vergleicht \(n!\) mit \(2^n\), dem Wachstum durch Verdoppeln. Achtung: Von einer Gitterlinie zur nächsten wächst der Wert mal 100. Schieb den Regler.</p><p>Ab welchem \(n\) ist \(n!\) größer als \(2^n\) – und bleibt es?</p>`,
          T`<p>How fast does \(n!\) grow? The chart compares \(n!\) with \(2^n\), growth by doubling. Careful: from one grid line to the next the value grows by a factor of 100. Move the slider.</p><p>From which \(n\) on is \(n!\) larger than \(2^n\) – and stays larger?</p>`),
        widget: growthChart,
        options: [
          { value: 2, label: '2', why: L(T`\(2! = 2\) ist noch kleiner als \(2^2 = 4\).`, T`\(2! = 2\) is still smaller than \(2^2 = 4\).`) },
          { value: 4, label: '4' },
          { value: 8, label: '8', why: L(T`\(8! = 40\,320\) ist zwar viel größer als \(2^8 = 256\) – aber das gilt schon früher.`, T`\(8! = 40\,320\) is indeed much larger than \(2^8 = 256\) – but that is true earlier already.`) }
        ],
        answer: 4,
        layout: 'grid',
        explain: L(T`<p>\(3! = 6 &lt; 8 = 2^3\), aber \(4! = 24 &gt; 16 = 2^4\). Danach zieht \(n!\) davon: Beim Verdoppeln kommt jedes Mal der Faktor 2 dazu, bei der Fakultät der Faktor \(n\) – und der wird immer größer.</p>`,
          T`<p>\(3! = 6 &lt; 8 = 2^3\), but \(4! = 24 &gt; 16 = 2^4\). After that \(n!\) pulls away: doubling adds a factor of 2 each time, the factorial adds a factor of \(n\) – and that keeps getting bigger.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zum Regal mit 10 verschiedenen Büchern. Wie viele Reihenfolgen gibt es, also wie groß ist \(10!\)?</p>`,
          T`<p>Back to the shelf with 10 different books. How many orders are there – in other words, what is \(10!\)?</p>`),
        answer: fact(10),
        tol: intTol(fact(10)),
        percentHint: false,
        hint: L(T`\(10! = 10 \cdot 9 \cdot 8!\) und \(8! = 40\,320\).`, T`\(10! = 10 \cdot 9 \cdot 8!\) and \(8! = 40\,320\).`),
        mistakes: [
          { value: 55, message: L('Das ist 1 + 2 + … + 10. Die Plätze im Regal werden nacheinander besetzt – multipliziere.', 'That is 1 + 2 + … + 10. The places on the shelf are filled one after another – multiply.') },
          { value: 100, message: L('10 · 10 zählt nur zwei Stellen. Es gibt 10 Plätze im Regal.', '10 · 10 only counts two positions. There are 10 places on the shelf.') },
          { value: Math.pow(10, 10), message: L(T`\(10^{10}\) würde erlauben, dass dasselbe Buch mehrfach im Regal steht.`, T`\(10^{10}\) would allow the same book to stand on the shelf several times.`) }
        ].concat(sepMistake(fact(10))),
        explain: L(T`<p>\(10! = ${texInt(fact(10))}\) – mehr als dreieinhalb Millionen. Vergleiche mit deinem Tipp vom Anfang. Bei einer neuen Reihenfolge pro Sekunde bräuchtest du rund sechs Wochen.</p>`,
          T`<p>\(10! = ${texInt(fact(10))}\) – more than three and a half million. Compare with your guess from the start. At one new order per second you would need about six weeks.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Bei einem Rennen mit 8 Läufern werden nur Gold, Silber und Bronze vergeben. Wie viele Möglichkeiten gibt es für das Podest?</p>',
          '<p>In a race with 8 runners only gold, silver and bronze are awarded. How many possibilities are there for the podium?</p>'),
        answer: 336,
        tol: intTol(336),
        percentHint: false,
        mistakes: [
          { value: fact(8), message: L('8! ordnet alle 8 Läufer. Hier zählen nur die ersten drei Plätze – danach hörst du auf zu multiplizieren.', '8! orders all 8 runners. Only the first three places count here – stop multiplying after that.') },
          { value: 512, message: L(T`\(8^3\) würde erlauben, dass ein Läufer zwei Medaillen bekommt.`, T`\(8^3\) would allow one runner to win two medals.`) },
          { value: 6, message: L('3! zählt nur die Reihenfolgen von drei festen Läufern. Wer aufs Podest kommt, ist aber offen.', '3! only counts the orders of three fixed runners. But who makes the podium is open.') },
          { value: 21, message: L('8 + 7 + 6 addiert. Die Medaillen werden nacheinander vergeben – multipliziere.', '8 + 7 + 6 adds. The medals are awarded one after another – multiply.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Möglichkeiten gibt es für Gold – und wie viele danach für Silber?</p>', '<p>How many options are there for gold – and how many after that for silver?</p>'),
          options: [
            { value: 'a', label: L('8 und 7', '8 and 7') },
            { value: 'b', label: L('8 und 8', '8 and 8'), why: L('Der Goldgewinner kann nicht auch Silber holen.', 'The gold winner cannot also take silver.') },
            { value: 'c', label: L('3 und 2', '3 and 2'), why: L('Für Gold kommen alle 8 Läufer in Frage, nicht nur 3.', 'All 8 runners are candidates for gold, not just 3.') }
          ],
          answer: 'a',
          explain: L('Danach bleiben 6 für Bronze.', 'Then 6 are left for bronze.')
        },
        explain: L(T`<p>\(8 \cdot 7 \cdot 6 = 336\): drei Faktoren, einer pro Medaille.</p>`, T`<p>\(8 \cdot 7 \cdot 6 = 336\): three factors, one per medal.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(8 \cdot 7 \cdot 6\) ist der Anfang von \(8!\), nur ohne den Rest \(5 \cdot 4 \cdot 3 \cdot 2 \cdot 1 = 5!\). Wie kann man \(8 \cdot 7 \cdot 6\) also mit Fakultäten schreiben?</p>`,
          T`<p>\(8 \cdot 7 \cdot 6\) is the start of \(8!\), just without the rest \(5 \cdot 4 \cdot 3 \cdot 2 \cdot 1 = 5!\). So how can you write \(8 \cdot 7 \cdot 6\) with factorials?</p>`),
        options: [
          { value: 'a', label: T`\(\frac{8!}{5!}\)` },
          { value: 'b', label: T`\(\frac{8!}{3!}\)`, why: L(T`\(\frac{8!}{3!} = 8 \cdot 7 \cdot 6 \cdot 5 \cdot 4\) – da wurde zu wenig weggekürzt.`, T`\(\frac{8!}{3!} = 8 \cdot 7 \cdot 6 \cdot 5 \cdot 4\) – too little was cancelled.`) },
          { value: 'c', label: T`\(8! - 5!\)`, why: L('Subtrahieren entfernt keine Faktoren. Um Faktoren loszuwerden, teilt man.', 'Subtracting doesn’t remove factors. To get rid of factors, you divide.') }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>\(\frac{8!}{5!} = \frac{8 \cdot 7 \cdot 6 \cdot 5!}{5!} = 8 \cdot 7 \cdot 6\). Allgemein: \(k\) Plätze mit \(n\) Kandidaten besetzen geht auf \(\frac{n!}{(n-k)!}\) Arten. Diese Form brauchst du in der nächsten Lektion.</p>`,
          T`<p>\(\frac{8!}{5!} = \frac{8 \cdot 7 \cdot 6 \cdot 5!}{5!} = 8 \cdot 7 \cdot 6\). In general: filling \(k\) places from \(n\) candidates can be done in \(\frac{n!}{(n-k)!}\) ways. You’ll need this form in the next lesson.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Sieben Limit-Orders zum selben Preis treffen fast gleichzeitig ein. Die Börse reiht sie nach Zeitstempel in eine Warteschlange. Wie viele Reihenfolgen der Warteschlange sind möglich?</p>',
          '<p>Seven limit orders at the same price arrive almost simultaneously. The exchange lines them up in a queue by timestamp. How many different queue orderings are possible?</p>'),
        answer: fact(7),
        tol: intTol(fact(7)),
        percentHint: false,
        mistakes: [
          { value: 28, message: L('Das ist 1 + 2 + … + 7. Die Plätze in der Schlange werden nacheinander vergeben – multipliziere.', 'That is 1 + 2 + … + 7. The places in the queue are filled one after another – multiply.') },
          { value: 49, message: L('7 · 7 zählt nur zwei Plätze – und lässt dieselbe Order zweimal zu.', '7 · 7 only counts two places – and allows the same order twice.') },
          { value: Math.pow(7, 7), message: L(T`\(7^7\) würde erlauben, dass dieselbe Order mehrfach in der Schlange steht.`, T`\(7^7\) would allow the same order to stand in the queue several times.`) }
        ].concat(sepMistake(fact(7))),
        explain: L(T`<p>\(7! = 5040\). Wer vorne in der Warteschlange steht, wird zuerst gefüllt – für einen Market Maker ist die Position in der Schlange bares Geld wert.</p>`,
          T`<p>\(7! = 5040\). Whoever is at the front of the queue gets filled first – for a market maker, queue position is worth real money.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einem Team von 12 Händlern werden eine Teamleitung und eine Stellvertretung bestimmt (zwei verschiedene Personen). Wie viele Möglichkeiten gibt es?</p>',
          '<p>In a team of 12 traders, a team lead and a deputy are chosen (two different people). How many possibilities are there?</p>'),
        answer: 132,
        tol: intTol(132),
        percentHint: false,
        mistakes: [
          { value: 144, message: L('Dieselbe Person kann nicht beides sein – für die Stellvertretung bleiben 11.', 'The same person cannot be both – 11 remain for the deputy.') },
          { value: 66, message: L('Die beiden Rollen sind verschieden: Anna als Leitung und Ben als Stellvertretung ist etwas anderes als umgekehrt.', 'The two roles are different: Anna as lead with Ben as deputy differs from the other way round.') },
          { value: 23, message: L('12 + 11 addiert. Beide Rollen werden besetzt – multipliziere.', '12 + 11 adds. Both roles are filled – multiply.') }
        ],
        explain: L(T`<p>\(12 \cdot 11 = 132 = \frac{12!}{10!}\).</p>`, T`<p>\(12 \cdot 11 = 132 = \frac{12!}{10!}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const LOTTO = choose(49, 6);
  const LOTTO_ORDERED = falling(49, 6);

  SL.registerCardLesson({
    id: 'wz6-kombinationen',
    area: AREA,
    level: 6,
    order: 3,
    title: L('Kombinationen und Binomialkoeffizient', 'Combinations and the binomial coefficient'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Beim Lotto „6 aus 49“ kreuzt du 6 der Zahlen 1 bis 49 an. Die Reihenfolge beim Ankreuzen spielt keine Rolle. Wie viele verschiedene Tipps gibt es?</p>',
          '<p>In a “6 from 49” lottery you tick 6 of the numbers 1 to 49. The order in which you tick them doesn’t matter. How many different tickets are there?</p>'),
        options: [
          { value: 'small', label: L('Etwa 300', 'About 300'), why: L('49 · 6 ≈ 300 ist eine naheliegende erste Idee. Ob sie trägt, zeigt diese Lektion.', '49 · 6 ≈ 300 is a natural first idea. This lesson shows whether it holds.') },
          { value: 'mid', label: L('Etwa 14.000', 'About 14,000'), why: L('Schon eine Menge – mal sehen, ob es reicht.', 'Already quite a lot – let’s see whether it is enough.') },
          { value: 'big', label: L('Etwa 14 Millionen', 'About 14 million'), why: L('Mal sehen, ob du recht hast.', 'Let’s see whether you’re right.') },
          { value: 'huge', label: L('Etwa 10 Milliarden', 'About 10 billion'), why: L('Das wäre ungefähr richtig, wenn die Reihenfolge zählen würde. Tut sie das hier?', 'That would be roughly right if the order mattered. Does it here?') }
        ],
        explain: L('<p>Am Ende dieser Lektion rechnest du es genau aus. Der Schlüssel: Bei einem Tipp zählt nur, <em>welche</em> Zahlen du wählst – nicht, in welcher Reihenfolge.</p>',
          '<p>By the end of this lesson you’ll work it out exactly. The key: for a ticket only <em>which</em> numbers you choose matters – not in which order.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Von 4 Freunden – Anna, Ben, Cem und Dana – dürfen 2 mit ins Kino. Wie viele verschiedene Paare sind möglich?</p>',
          '<p>Of 4 friends – Anna, Ben, Cem and Dana – 2 may come to the cinema. How many different pairs are possible?</p>'),
        options: [
          { value: 4, label: '4', why: L('Es gibt mehr Paare als Personen: Anna allein kann schon mit drei anderen gehen.', 'There are more pairs than people: Anna alone can already go with three others.') },
          { value: 6, label: '6' },
          { value: 12, label: '12', why: L('12 zählt „Anna und Ben“ und „Ben und Anna“ getrennt. Es ist aber dasselbe Paar.', '12 counts “Anna and Ben” and “Ben and Anna” separately. But it is the same pair.') },
          { value: 16, label: '16', why: L('4 · 4 würde sogar „Anna mit Anna“ zulassen.', '4 · 4 would even allow “Anna with Anna”.') }
        ],
        answer: 6,
        layout: 'grid',
        scaffold: {
          body: L('<p>Mit wie vielen Freunden kann Anna gehen? Und mit wie vielen Ben – ohne Anna noch einmal zu zählen?</p>', '<p>How many friends can Anna go with? And how many can Ben go with – without counting Anna again?</p>'),
          options: [
            { value: 'a', label: L('Anna: 3, Ben: 2', 'Anna: 3, Ben: 2') },
            { value: 'b', label: L('Anna: 3, Ben: 3', 'Anna: 3, Ben: 3'), why: L('Ben mit Anna ist schon gezählt.', 'Ben with Anna has already been counted.') },
            { value: 'c', label: L('Anna: 4, Ben: 3', 'Anna: 4, Ben: 3'), why: L('Anna kann nicht mit sich selbst gehen.', 'Anna cannot go with herself.') }
          ],
          answer: 'a',
          explain: L('Dazu kommt noch Cem mit Dana: 3 + 2 + 1 = 6.', 'Plus Cem with Dana: 3 + 2 + 1 = 6.')
        },
        explain: L('<p>Anna–Ben, Anna–Cem, Anna–Dana, Ben–Cem, Ben–Dana, Cem–Dana: sechs Paare.</p>', '<p>Anna–Ben, Anna–Cem, Anna–Dana, Ben–Cem, Ben–Dana, Cem–Dana: six pairs.</p>')
      },
      {
        type: 'number',
        body: L('<p>Jetzt fährt einer der 4 Freunde Auto, ein anderer sitzt daneben. Wie viele Möglichkeiten gibt es für (Fahrer, Beifahrer)?</p>',
          '<p>Now one of the 4 friends drives and another sits next to the driver. How many possibilities are there for (driver, passenger)?</p>'),
        answer: 12,
        tol: intTol(12),
        percentHint: false,
        hint: L('Das ist ein Podest mit zwei Plätzen – wie in der letzten Lektion.', 'This is a podium with two places – as in the last lesson.'),
        mistakes: [
          { value: 6, message: L('Jetzt zählt die Reihenfolge: Anna fährt und Ben sitzt daneben ist etwas anderes als umgekehrt.', 'Now the order matters: Anna driving with Ben beside her is different from the other way round.') },
          { value: 16, message: L('4 · 4 würde erlauben, dass dieselbe Person fährt und daneben sitzt.', '4 · 4 would allow the same person to drive and sit beside the driver.') }
        ],
        explain: L(T`<p>\(4 \cdot 3 = 12\). Jedes der 6 Paare taucht hier genau zweimal auf – einmal pro Rollenverteilung: \(12 = 6 \cdot 2\).</p>`,
          T`<p>\(4 \cdot 3 = 12\). Each of the 6 pairs appears here exactly twice – once per way of assigning the roles: \(12 = 6 \cdot 2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus 5 Personen (A bis E) wird ein Team aus 3 gebildet. Mit Reihenfolge gibt es \(5 \cdot 4 \cdot 3 = 60\) Auswahlen. Schalte unten auf „Nach Teams sortiert“: Jede Zeile ist ein Team mit all seinen Reihenfolgen.</p><p>Wie viele Teams gibt es?</p>`,
          T`<p>From 5 people (A to E) a team of 3 is formed. With order there are \(5 \cdot 4 \cdot 3 = 60\) selections. Switch below to “Sorted by team”: each row is one team with all its orders.</p><p>How many teams are there?</p>`),
        widget: teamView,
        answer: 10,
        tol: intTol(10),
        percentHint: false,
        mistakes: [
          { value: 60, message: L('60 zählt jede Reihenfolge einzeln. Ein Team ist aber eine ganze Zeile.', '60 counts every order separately. But a team is a whole row.') },
          { value: 20, message: L('Jedes Team hat nicht 3, sondern 3! = 6 Reihenfolgen – zähle die Kästchen einer Zeile.', 'Each team has not 3 but 3! = 6 orders – count the boxes in one row.') }
        ],
        explain: L(T`<p>Jedes Team erscheint \(3! = 6\)-mal, also gibt es \(\frac{60}{6} = 10\) Teams.</p>`, T`<p>Each team appears \(3! = 6\) times, so there are \(\frac{60}{6} = 10\) teams.</p>`)
      },
      {
        type: 'choice',
        title: L('Der Binomialkoeffizient', 'The binomial coefficient'),
        body: L(T`<p>Die Anzahl der Möglichkeiten, \(k\) aus \(n\) auszuwählen (ohne Reihenfolge), schreibt man \(\binom{n}{k}\), gelesen „\(n\) über \(k\)“. Welche Rechnung ergibt \(\binom{5}{3}\)?</p>`,
          T`<p>The number of ways to choose \(k\) out of \(n\) (without order) is written \(\binom{n}{k}\), read “\(n\) choose \(k\)”. Which calculation gives \(\binom{5}{3}\)?</p>`),
        options: [
          { value: 'a', label: T`\(\frac{5 \cdot 4 \cdot 3}{3!}\)` },
          { value: 'b', label: T`\(5 \cdot 4 \cdot 3\)`, why: L('Das sind die Auswahlen mit Reihenfolge – jedes Team steckt darin 3!-mal.', 'Those are the selections with order – each team is contained 3! times.') },
          { value: 'c', label: T`\(\frac{5 \cdot 4 \cdot 3}{3}\)`, why: L('Ein Team aus 3 hat nicht 3, sondern 3! = 6 Reihenfolgen.', 'A team of 3 has not 3 but 3! = 6 orders.') }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>Erst mit Reihenfolge zählen, dann durch die Anzahl der Reihenfolgen teilen: \[\binom{5}{3} = \frac{5 \cdot 4 \cdot 3}{3!} = \frac{60}{6} = 10.\] Diese Zahl heißt <strong>Binomialkoeffizient</strong>; eine Auswahl ohne Reihenfolge heißt <strong>Kombination</strong>.</p>`,
          T`<p>First count with order, then divide by the number of orders: \[\binom{5}{3} = \frac{5 \cdot 4 \cdot 3}{3!} = \frac{60}{6} = 10.\] This number is called a <strong>binomial coefficient</strong>; a selection without order is called a <strong>combination</strong>.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Auf einer Party mit 6 Personen gibt jede jeder anderen genau einmal die Hand. Wie viele Händedrücke gibt es?</p>',
          '<p>At a party with 6 people, everyone shakes hands with everyone else exactly once. How many handshakes are there?</p>'),
        answer: 15,
        tol: intTol(15),
        percentHint: false,
        mistakes: [
          { value: 30, message: L('6 · 5 zählt jeden Händedruck doppelt – einmal von jeder Seite aus.', '6 · 5 counts each handshake twice – once from each side.') },
          { value: 36, message: L('6 · 6 zählt auch Händedrücke mit sich selbst – und jeden echten doppelt.', '6 · 6 also counts people shaking their own hand – and every real handshake twice.') }
        ],
        scaffold: {
          body: L('<p>Ein Händedruck ist ein Paar von Personen. Spielt die Reihenfolge im Paar eine Rolle?</p>', '<p>A handshake is a pair of people. Does the order within the pair matter?</p>'),
          options: [
            { value: 'no', label: L('Nein', 'No') },
            { value: 'yes', label: L('Ja', 'Yes'), why: L('Wenn Anna Ben die Hand gibt, gibt auch Ben Anna die Hand – das ist ein einziger Händedruck.', 'When Anna shakes Ben’s hand, Ben also shakes Anna’s – that is one single handshake.') }
          ],
          answer: 'no',
          explain: L(T`Also \(\binom{6}{2}\): erst mit Reihenfolge zählen, dann durch \(2!\) teilen.`, T`So \(\binom{6}{2}\): count with order first, then divide by \(2!\).`)
        },
        explain: L(T`<p>\(\binom{6}{2} = \frac{6 \cdot 5}{2!} = 15\).</p>`, T`<p>\(\binom{6}{2} = \frac{6 \cdot 5}{2!} = 15\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Aus 5 Personen ein Team aus 3 zu wählen heißt zugleich, die 2 festzulegen, die <em>nicht</em> ins Team kommen. Was folgt daraus?</p>',
          '<p>Choosing a team of 3 out of 5 people also means fixing the 2 who do <em>not</em> join the team. What follows from this?</p>'),
        options: [
          { value: 'sym', label: T`\(\binom{5}{3} = \binom{5}{2}\)` },
          { value: 'double', label: T`\(\binom{5}{3} = 2 \cdot \binom{5}{2}\)`, why: L('Jedes Team gehört zu genau einem Paar von Zurückbleibenden – und umgekehrt. Die Anzahlen sind gleich.', 'Each team belongs to exactly one pair of people left out – and vice versa. The counts are equal.') },
          { value: 'none', label: L('Nichts – das sind verschiedene Fragen', 'Nothing – these are different questions'), why: L('Es sind zwei Blickwinkel auf dieselbe Auswahl: Wer drin ist, legt fest, wer draußen bleibt.', 'They are two views of the same selection: who is in determines who stays out.') }
        ],
        answer: 'sym',
        explain: L(T`<p>\(\binom{5}{3} = \binom{5}{2} = 10\). Allgemein gilt \(\binom{n}{k} = \binom{n}{n-k}\). Praktisch: \(\binom{20}{18}\) rechnet man als \(\binom{20}{2} = \frac{20 \cdot 19}{2} = ${choose(20, 2)}\).</p>`,
          T`<p>\(\binom{5}{3} = \binom{5}{2} = 10\). In general \(\binom{n}{k} = \binom{n}{n-k}\). Handy: you compute \(\binom{20}{18}\) as \(\binom{20}{2} = \frac{20 \cdot 19}{2} = ${choose(20, 2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Im Zähler von \(\binom{5}{3} = \frac{5 \cdot 4 \cdot 3}{3!}\) steht \(5 \cdot 4 \cdot 3 = \frac{5!}{2!}\) (aus der letzten Lektion). Welche Formel ergibt sich?</p>`,
          T`<p>The numerator of \(\binom{5}{3} = \frac{5 \cdot 4 \cdot 3}{3!}\) is \(5 \cdot 4 \cdot 3 = \frac{5!}{2!}\) (from the last lesson). Which formula follows?</p>`),
        options: [
          { value: 'a', label: T`\(\binom{5}{3} = \frac{5!}{3! \cdot 2!}\)` },
          { value: 'b', label: T`\(\binom{5}{3} = \frac{5!}{3!}\)`, why: L(T`\(\frac{5!}{3!} = 20\), nicht 10 – der Teiler \(2!\) aus dem Zähler fehlt.`, T`\(\frac{5!}{3!} = 20\), not 10 – the \(2!\) from the numerator is missing.`) },
          { value: 'c', label: T`\(\binom{5}{3} = \frac{5!}{3! + 2!}\)`, why: L(T`Das ergibt \(\frac{120}{8} = 15\). Die beiden Fakultäten werden multipliziert, nicht addiert.`, T`That gives \(\frac{120}{8} = 15\). The two factorials are multiplied, not added.`) }
        ],
        answer: 'a',
        explain: L(T`<p>\[\binom{n}{k} = \frac{n!}{k!\,(n-k)!}.\] Die Form ist kompakt; zum Rechnen ist der gekürzte Bruch wie \(\frac{5 \cdot 4 \cdot 3}{3!}\) meist bequemer. Damit sie auch für \(k = n\) passt, vereinbart man \(0! = 1\).</p>`,
          T`<p>\[\binom{n}{k} = \frac{n!}{k!\,(n-k)!}.\] The form is compact; for calculating, the cancelled fraction such as \(\frac{5 \cdot 4 \cdot 3}{3!}\) is usually easier. So that it also works for \(k = n\), one agrees that \(0! = 1\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zum Lotto: \(\binom{49}{6} = \frac{49 \cdot 48 \cdot 47 \cdot 46 \cdot 45 \cdot 44}{6!}\). Wie viele Tipps gibt es? Du kannst den Bruch direkt eingeben, etwa als 49*48*47*46*45*44/720.</p>`,
          T`<p>Back to the lottery: \(\binom{49}{6} = \frac{49 \cdot 48 \cdot 47 \cdot 46 \cdot 45 \cdot 44}{6!}\). How many tickets are there? You can type the fraction directly, e.g. as 49*48*47*46*45*44/720.</p>`),
        answer: LOTTO,
        tol: intTol(LOTTO),
        percentHint: false,
        mistakes: [
          { value: LOTTO_ORDERED, message: L('Das sind die Ziehungen mit Reihenfolge. Jeder Tipp steckt darin 6! = 720-mal.', 'Those are the draws with order. Each ticket appears 6! = 720 times among them.') },
          { value: LOTTO_ORDERED / 6, message: L('Teile durch 6! = 720, nicht durch 6 – ein Tipp aus 6 Zahlen hat 720 Reihenfolgen.', 'Divide by 6! = 720, not by 6 – a ticket of 6 numbers has 720 orders.') }
        ].concat(sepMistake(LOTTO)),
        scaffold: {
          body: L('<p>Durch welche Zahl teilst du die Ziehungen mit Reihenfolge?</p>', '<p>By which number do you divide the draws with order?</p>'),
          options: [
            { value: 6, label: '6', why: L('Ein Tipp aus 6 Zahlen hat nicht 6, sondern 6! Reihenfolgen.', 'A ticket of 6 numbers has not 6 but 6! orders.') },
            { value: 36, label: '36', why: L('6 · 6 ist nicht 6!. Es ist 6 · 5 · 4 · 3 · 2 · 1.', '6 · 6 is not 6!. It is 6 · 5 · 4 · 3 · 2 · 1.') },
            { value: 720, label: '720' }
          ],
          answer: 720,
          explain: L(T`\(6! = 720\).`, T`\(6! = 720\).`)
        },
        explain: L(T`<p>\(\binom{49}{6} = ${texInt(LOTTO)}\) – knapp 14 Millionen. Wird jeder Tipp gleich wahrscheinlich gezogen, gewinnt deiner also nur mit einer Chance von 1 zu fast 14 Millionen.</p>`,
          T`<p>\(\binom{49}{6} = ${texInt(LOTTO)}\) – almost 14 million. If every ticket is equally likely to be drawn, yours wins with a chance of just 1 in almost 14 million.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Von 10 Limit-Orders im Orderbuch werden in der nächsten Minute genau 4 ausgeführt. Wie viele Möglichkeiten gibt es dafür, <em>welche</em> 4 das sind?</p>',
          '<p>Of 10 limit orders in the order book, exactly 4 get filled in the next minute. How many possibilities are there for <em>which</em> 4 they are?</p>'),
        answer: choose(10, 4),
        tol: intTol(choose(10, 4)),
        percentHint: false,
        mistakes: [
          { value: falling(10, 4), message: L('Das zählt auch die Reihenfolge der Fills. Gefragt ist nur, welche Orders gefüllt werden.', 'That also counts the order of the fills. The question only asks which orders get filled.') },
          { value: 40, message: L('10 · 4 hat keine Bedeutung als Anzahl. Zähle mit Reihenfolge und teile durch 4!.', '10 · 4 has no meaning as a count. Count with order and divide by 4!.') },
          { value: 10000, message: L(T`\(10^4\) würde erlauben, dass dieselbe Order mehrfach gefüllt wird – und zählt die Reihenfolge mit.`, T`\(10^4\) would allow the same order to be filled several times – and counts the order too.`) }
        ],
        explain: L(T`<p>\(\binom{10}{4} = \frac{10 \cdot 9 \cdot 8 \cdot 7}{4!} = \frac{5040}{24} = 210\).</p>`, T`<p>\(\binom{10}{4} = \frac{10 \cdot 9 \cdot 8 \cdot 7}{4!} = \frac{5040}{24} = 210\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Pizzeria bietet 8 Beläge an. Du wählst 3 verschiedene davon. Wie viele verschiedene Pizzen kannst du bestellen?</p>',
          '<p>A pizzeria offers 8 toppings. You choose 3 different ones. How many different pizzas can you order?</p>'),
        answer: choose(8, 3),
        tol: intTol(choose(8, 3)),
        percentHint: false,
        mistakes: [
          { value: 336, message: L('336 zählt die Reihenfolge der Beläge mit. Auf der Pizza ist sie egal – teile durch 3!.', '336 counts the order of the toppings. On the pizza it doesn’t matter – divide by 3!.') },
          { value: 24, message: L('8 · 3 hat keine Bedeutung als Anzahl. Zähle mit Reihenfolge und teile durch 3!.', '8 · 3 has no meaning as a count. Count with order and divide by 3!.') },
          { value: 512, message: L(T`\(8^3\) erlaubt denselben Belag mehrfach und zählt die Reihenfolge mit.`, T`\(8^3\) allows the same topping several times and counts the order too.`) }
        ],
        explain: L(T`<p>\(\binom{8}{3} = \frac{8 \cdot 7 \cdot 6}{3!} = \frac{336}{6} = 56\).</p>`, T`<p>\(\binom{8}{3} = \frac{8 \cdot 7 \cdot 6}{3!} = \frac{336}{6} = 56\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  const CASE_LABELS = {
    oW: L('mit Zurücklegen, mit Reihenfolge', 'with replacement, ordered'),
    oO: L('ohne Zurücklegen, mit Reihenfolge', 'without replacement, ordered'),
    uO: L('ohne Zurücklegen, ohne Reihenfolge', 'without replacement, unordered'),
    uW: L('mit Zurücklegen, ohne Reihenfolge', 'with replacement, unordered')
  };

  SL.registerCardLesson({
    id: 'wz6-ziehen',
    area: AREA,
    level: 6,
    order: 4,
    title: L('Ziehen mit und ohne Zurücklegen', 'Drawing with and without replacement'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>In einer Urne liegen 5 Kugeln mit den Nummern 1 bis 5. Du ziehst zweimal und notierst die Nummern der Reihe nach. Variante A: Du legst die erste Kugel vor dem zweiten Zug zurück. Variante B: Du legst sie nicht zurück. Bei welcher Variante gibt es mehr mögliche Ergebnisse?</p>',
          '<p>An urn holds 5 balls numbered 1 to 5. You draw twice and note the numbers in order. Version A: you put the first ball back before the second draw. Version B: you don’t. Which version has more possible outcomes?</p>'),
        options: [
          { value: 'A', label: L('A, mit Zurücklegen', 'A, with replacement'), why: L('Guter Instinkt – prüfen wir es nach.', 'Good instinct – let’s check it.') },
          { value: 'B', label: L('B, ohne Zurücklegen', 'B, without replacement'), why: L('Interessant – überlege gleich, welche Ergebnisse in B wegfallen.', 'Interesting – think shortly about which outcomes disappear in B.') },
          { value: 'same', label: L('Gleich viele', 'The same number'), why: L('Gleich prüfen wir, ob wirklich keine Ergebnisse wegfallen.', 'We’ll check shortly whether really no outcomes disappear.') }
        ],
        explain: L('<p>Zählen wir beide Varianten aus.</p>', '<p>Let’s count both versions.</p>')
      },
      {
        type: 'number',
        body: L('<p>Variante A, <strong>mit Zurücklegen</strong>: Beim zweiten Zug liegen wieder alle 5 Kugeln in der Urne. Wie viele Ergebnisse (erste Nummer, zweite Nummer) gibt es?</p>',
          '<p>Version A, <strong>with replacement</strong>: at the second draw all 5 balls are back in the urn. How many outcomes (first number, second number) are there?</p>'),
        answer: 25,
        tol: intTol(25),
        percentHint: false,
        mistakes: [
          { value: 10, message: L('5 + 5 addiert. Die beiden Züge kombinieren sich – multipliziere.', '5 + 5 adds. The two draws combine – multiply.') },
          { value: 20, message: L('Beim Zurücklegen ist die erste Kugel wieder dabei – auch (3, 3) ist möglich.', 'With replacement the first ball is back in – (3, 3) is possible too.') }
        ],
        explain: L(T`<p>\(5 \cdot 5 = 25\). Mit Zurücklegen und mit Reihenfolge gibt es bei \(k\) Zügen aus \(n\) Kugeln \(n^k\) Ergebnisse – wie beim Zahlenschloss.</p>`,
          T`<p>\(5 \cdot 5 = 25\). With replacement and with order, \(k\) draws from \(n\) balls give \(n^k\) outcomes – just like the combination lock.</p>`)
      },
      {
        type: 'number',
        given: L('In einer Urne liegen 5 Kugeln mit den Nummern 1 bis 5; du ziehst zweimal und notierst die Nummern der Reihe nach.',
          'An urn holds 5 balls numbered 1 to 5; you draw twice and note the numbers in order.'),
        body: L('<p>Variante B, <strong>ohne Zurücklegen</strong>: Die erste Kugel bleibt draußen. Wie viele Ergebnisse (erste Nummer, zweite Nummer) gibt es jetzt?</p>',
          '<p>Version B, <strong>without replacement</strong>: the first ball stays out. How many outcomes (first number, second number) are there now?</p>'),
        answer: 20,
        tol: intTol(20),
        percentHint: false,
        mistakes: [
          { value: 25, message: L('Ohne Zurücklegen fallen die Ergebnisse (1, 1), (2, 2), … weg.', 'Without replacement the outcomes (1, 1), (2, 2), … disappear.') },
          { value: 10, message: L('Die Reihenfolge wird notiert: (1, 2) und (2, 1) sind verschiedene Ergebnisse.', 'The order is recorded: (1, 2) and (2, 1) are different outcomes.') },
          { value: 9, message: L('5 + 4 addiert. Die Züge kombinieren sich – multipliziere.', '5 + 4 adds. The draws combine – multiply.') }
        ],
        explain: L(T`<p>\(5 \cdot 4 = 20\) – genau die 25 Ergebnisse aus Variante A ohne die 5 doppelten. Variante A hat also mehr Ergebnisse.</p>`,
          T`<p>\(5 \cdot 4 = 20\) – exactly the 25 outcomes of version A without the 5 repeats. So version A has more outcomes.</p>`)
      },
      {
        type: 'number',
        given: L(T`In einer Urne liegen 5 Kugeln mit den Nummern 1 bis 5; zieht man zweimal ohne Zurücklegen und notiert die Nummern der Reihe nach (Variante B), gibt es \(5 \cdot 4 = ${falling(5, 2)}\) Ergebnisse.`,
          T`An urn holds 5 balls numbered 1 to 5; drawing twice without replacement and noting the numbers in order (version B) gives \(5 \cdot 4 = ${falling(5, 2)}\) outcomes.`),
        body: L('<p>Variante C: Du greifst <strong>zwei Kugeln gleichzeitig</strong>. Es gibt keine erste und zweite Kugel, nur ein ungeordnetes Paar, geschrieben mit geschweiften Klammern wie {1, 2}. Wie viele mögliche Paare gibt es?</p>',
          '<p>Version C: you grab <strong>two balls at once</strong>. There is no first and second ball, just an unordered pair, written with curly brackets like {1, 2}. How many possible pairs are there?</p>'),
        answer: 10,
        tol: intTol(10),
        percentHint: false,
        mistakes: [
          { value: 20, message: L('20 unterscheidet (1, 2) von (2, 1). Beim gleichzeitigen Greifen gibt es aber keine Reihenfolge.', '20 distinguishes (1, 2) from (2, 1). But grabbing at once has no order.') },
          { value: 25, message: L('25 zählt mit Reihenfolge und mit Zurücklegen. Hier gilt beides nicht.', '25 counts with order and with replacement. Neither applies here.') },
          { value: 15, message: L('15 zählt auch Paare wie {3, 3} mit. Dieselbe Kugel kann man aber nicht zweimal greifen.', '15 also counts pairs like {3, 3}. But you can’t grab the same ball twice.') }
        ],
        scaffold: {
          body: L('<p>Wie oft steckt das Paar {1, 2} in den 20 Ergebnissen aus Variante B?</p>', '<p>How often is the pair {1, 2} contained in the 20 outcomes of version B?</p>'),
          options: [
            { value: 1, label: '1', why: L('Es steckt als (1, 2) und als (2, 1) darin.', 'It appears as (1, 2) and as (2, 1).') },
            { value: 2, label: '2' },
            { value: 5, label: '5', why: L('Nur die zwei Reihenfolgen (1, 2) und (2, 1) gehören dazu.', 'Only the two orders (1, 2) and (2, 1) belong to it.') }
          ],
          answer: 2,
          explain: L('Zweimal – jedes Paar hat 2! = 2 Reihenfolgen.', 'Twice – every pair has 2! = 2 orders.')
        },
        explain: L(T`<p>\(\binom{5}{2} = \frac{20}{2} = 10\). Gleichzeitig greifen ist dasselbe wie ohne Zurücklegen ziehen und die Reihenfolge vergessen.</p>`,
          T`<p>\(\binom{5}{2} = \frac{20}{2} = 10\). Grabbing at once is the same as drawing without replacement and forgetting the order.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Fall fehlt noch: <strong>mit Zurücklegen, ohne Reihenfolge</strong>. Damit die Liste kurz bleibt: nur die Kugeln 1, 2, 3 und zwei Züge. Du legst zurück, notierst aber nur, welche Nummern vorkamen. Wie viele Ergebnisse gibt es?</p>',
          '<p>One case is still missing: <strong>with replacement, unordered</strong>. To keep the list short: only balls 1, 2, 3 and two draws. You put the ball back, but only note which numbers came up. How many outcomes are there?</p>'),
        options: [
          { value: 3, label: '3', why: L('{1, 2}, {1, 3}, {2, 3} – dabei fehlen die Ergebnisse, bei denen dieselbe Kugel zweimal kommt.', '{1, 2}, {1, 3}, {2, 3} – this misses the outcomes where the same ball comes twice.') },
          { value: 6, label: '6' },
          { value: 9, label: '9', why: L('9 = 3 · 3 zählt mit Reihenfolge: (1, 2) und (2, 1) getrennt.', '9 = 3 · 3 counts with order: (1, 2) and (2, 1) separately.') }
        ],
        answer: 6,
        layout: 'grid',
        scaffold: {
          body: L('<p>Mit Zurücklegen kann dieselbe Kugel zweimal kommen. Wie viele Ergebnisse wie {1, 1} gibt es, also mit einer Nummer doppelt?</p>', '<p>With replacement the same ball can come twice. How many outcomes like {1, 1} are there, i.e. with one number twice?</p>'),
          options: [
            { value: 1, label: '1', why: L('{1, 1}, {2, 2} und {3, 3} – eines für jede Kugel.', '{1, 1}, {2, 2} and {3, 3} – one for each ball.') },
            { value: 3, label: '3' },
            { value: 6, label: '6', why: L('Für jede der 3 Kugeln gibt es genau ein solches Ergebnis.', 'There is exactly one such outcome for each of the 3 balls.') }
          ],
          answer: 3,
          explain: L('Drei. Dazu kommen die drei Paare aus zwei verschiedenen Nummern.', 'Three. Add the three pairs of two different numbers.')
        },
        explain: L(T`<p>{1, 1}, {2, 2}, {3, 3}, {1, 2}, {1, 3}, {2, 3}: sechs Ergebnisse. Für diesen Fall gibt es die Formel \(\binom{n+k-1}{k}\), hier \(\binom{4}{2} = 6\). Herleiten musst du sie nicht – aber Vorsicht, siehe nächste Karte.</p>`,
          T`<p>{1, 1}, {2, 2}, {3, 3}, {1, 2}, {1, 3}, {2, 3}: six outcomes. For this case there is the formula \(\binom{n+k-1}{k}\), here \(\binom{4}{2} = 6\). You don’t need to derive it – but careful, see the next card.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Sind diese 6 Ergebnisse gleich wahrscheinlich? Probier es aus: Ziehe mindestens 300-mal zwei Kugeln aus 1, 2, 3 mit Zurücklegen. Das Diagramm zeigt, wie oft jedes ungeordnete Ergebnis vorkam.</p>',
          '<p>Are these 6 outcomes equally likely? Try it: draw two balls from 1, 2, 3 with replacement at least 300 times. The chart shows how often each unordered outcome came up.</p>'),
        widget: urnSim,
        explain: L('Schau dir an, welche Balken höher sind.', 'Look at which bars are taller.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Mindestens 300-mal wurden zwei Kugeln aus 1, 2, 3 mit Zurücklegen gezogen; notiert und im Diagramm gezählt wurde nur das ungeordnete Ergebnis: {1, 1}, {2, 2}, {3, 3}, {1, 2}, {1, 3} oder {2, 3}.',
          'Two balls were drawn from 1, 2, 3 with replacement at least 300 times; only the unordered outcome was noted and counted in the chart: {1, 1}, {2, 2}, {3, 3}, {1, 2}, {1, 3} or {2, 3}.'),
        body: L('<p>Was hast du beobachtet?</p>', '<p>What did you observe?</p>'),
        options: [
          { value: 'mixed', label: L('Ergebnisse wie {1, 2} kommen etwa doppelt so oft wie Ergebnisse wie {1, 1}', 'Outcomes like {1, 2} come up about twice as often as outcomes like {1, 1}') },
          { value: 'same', label: L('Alle 6 Ergebnisse kommen etwa gleich oft', 'All 6 outcomes come up about equally often'), why: L('Schau noch einmal hin: Die orangen Balken sind etwa doppelt so hoch wie die blauen.', 'Look again: the orange bars are about twice as tall as the blue ones.') },
          { value: 'doubles', label: L('Ergebnisse wie {1, 1} kommen häufiger', 'Outcomes like {1, 1} come up more often'), why: L('Umgekehrt: Ein Ergebnis wie {1, 1} entsteht nur auf eine Art.', 'The other way round: an outcome like {1, 1} arises in only one way.') }
        ],
        answer: 'mixed',
        explain: L('<p>{1, 2} entsteht auf zwei Arten – erst 1, dann 2 oder erst 2, dann 1 –, {1, 1} nur auf eine. Von den 9 gleich wahrscheinlichen geordneten Ergebnissen gehören 2 zu {1, 2}, aber nur 1 zu {1, 1}.</p><p><strong>Merke:</strong> Ungeordnete Ergebnisse mit Zurücklegen sind nicht gleich wahrscheinlich. Für Wahrscheinlichkeiten zählt man deshalb mit Reihenfolge.</p>',
          '<p>{1, 2} arises in two ways – first 1, then 2, or first 2, then 1 – while {1, 1} arises in only one. Of the 9 equally likely ordered outcomes, 2 belong to {1, 2} but only 1 to {1, 1}.</p><p><strong>Remember:</strong> unordered outcomes with replacement are not equally likely. For probabilities you therefore count with order.</p>')
      },
      {
        type: 'choice',
        title: L('Die vier Fälle', 'The four cases'),
        body: L(T`<p>Die Tabelle zeigt alle vier Fälle für \(k\) Züge aus \(n\) Kugeln. Stell \(n = 6\) und \(k = 2\) ein: zwei Würfel, deren Augen du nur ohne Reihenfolge notierst, etwa „eine 2 und eine 5“. Wie viele solche Ergebnisse gibt es?</p>`,
          T`<p>The table shows all four cases for \(k\) draws from \(n\) balls. Set \(n = 6\) and \(k = 2\): two dice whose numbers you note without order, such as “a 2 and a 5”. How many such outcomes are there?</p>`),
        widget: fourCases,
        options: [
          { value: 36, label: '36', why: L('36 zählt mit Reihenfolge: (2, 5) und (5, 2) getrennt.', '36 counts with order: (2, 5) and (5, 2) separately.') },
          { value: 21, label: '21' },
          { value: 15, label: '15', why: L('15 lässt keinen Pasch zu – zwei Würfel können aber dieselbe Zahl zeigen. Das ist „mit Zurücklegen“.', '15 allows no doubles – but two dice can show the same number. That is “with replacement”.') },
          { value: 30, label: '30', why: L('30 = 6 · 5 zählt mit Reihenfolge und ohne Pasch.', '30 = 6 · 5 counts with order and without doubles.') }
        ],
        answer: 21,
        layout: 'grid',
        explain: L(T`<p>Ohne Reihenfolge, mit Zurücklegen: \(\binom{7}{2} = 21\). Aber Achtung: Diese 21 Ergebnisse sind nicht gleich wahrscheinlich – „eine 2 und eine 5“ kommt doppelt so oft wie „zwei Dreien“. Für Wahrscheinlichkeiten nimmt man die 36 geordneten Paare.</p>`,
          T`<p>Unordered, with replacement: \(\binom{7}{2} = 21\). But careful: these 21 outcomes are not equally likely – “a 2 and a 5” comes up twice as often as “two 3s”. For probabilities you use the 36 ordered pairs.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Spieler bekommt 5 von 32 Spielkarten auf die Hand. Welcher Fall ist das?</p>',
          '<p>A player is dealt 5 of 32 playing cards. Which case is this?</p>'),
        options: [
          { value: 'oW', label: CASE_LABELS.oW, why: L('Eine ausgeteilte Karte kommt nicht zurück in den Stapel – dieselbe Karte zweimal gibt es nicht. Und auf der Hand zählt keine Reihenfolge.', 'A dealt card doesn’t go back into the deck – you can’t get the same card twice. And a hand has no order.') },
          { value: 'oO', label: CASE_LABELS.oO, why: L('Ohne Zurücklegen stimmt. Aber auf der Hand zählt nur, welche Karten du hast, nicht in welcher Reihenfolge sie kamen.', 'Without replacement is right. But for a hand only which cards you hold matters, not the order they came in.') },
          { value: 'uO', label: CASE_LABELS.uO },
          { value: 'uW', label: CASE_LABELS.uW, why: L('Ohne Reihenfolge stimmt – aber eine Karte kann nicht zweimal auf der Hand landen.', 'Unordered is right – but a card can’t land in your hand twice.') }
        ],
        answer: 'uO',
        explain: L(T`<p>\(\binom{32}{5} = ${texInt(choose(32, 5))}\) mögliche Hände – derselbe Fall wie beim Lotto.</p>`,
          T`<p>\(\binom{32}{5} = ${texInt(choose(32, 5))}\) possible hands – the same case as the lottery.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine Eisdiele hat 5 Sorten. Du nimmst 3 Kugeln in einen Becher; eine Sorte darf mehrfach vorkommen, und die Reihenfolge im Becher ist egal. Wie viele verschiedene Becher gibt es?</p>',
          '<p>An ice-cream parlour has 5 flavours. You take 3 scoops in a cup; a flavour may appear more than once, and the order in the cup doesn’t matter. How many different cups are there?</p>'),
        answer: choose(7, 3),
        tol: intTol(choose(7, 3)),
        percentHint: false,
        hint: L(T`Für diesen Fall gilt \(\binom{n+k-1}{k}\).`, T`For this case the formula is \(\binom{n+k-1}{k}\).`),
        mistakes: [
          { value: 125, message: L('125 zählt mit Reihenfolge: Schoko–Vanille–Erdbeere und Erdbeere–Vanille–Schoko getrennt.', '125 counts with order: chocolate–vanilla–strawberry and strawberry–vanilla–chocolate separately.') },
          { value: 10, message: L('10 erlaubt keine Sorte doppelt. Hier darf eine Sorte mehrfach vorkommen.', '10 allows no flavour twice. Here a flavour may appear several times.') },
          { value: 60, message: L('5 · 4 · 3 zählt mit Reihenfolge und ohne Wiederholung – beides passt hier nicht.', '5 · 4 · 3 counts with order and without repeats – neither fits here.') }
        ],
        scaffold: {
          body: L('<p>Welcher der vier Fälle ist das?</p>', '<p>Which of the four cases is this?</p>'),
          options: [
            { value: 'oW', label: CASE_LABELS.oW, why: L('Mit Zurücklegen stimmt – aber im Becher ist die Reihenfolge egal.', 'With replacement is right – but in the cup the order doesn’t matter.') },
            { value: 'uO', label: CASE_LABELS.uO, why: L('Ohne Reihenfolge stimmt – aber Sorten dürfen sich wiederholen.', 'Unordered is right – but flavours may repeat.') },
            { value: 'uW', label: CASE_LABELS.uW }
          ],
          answer: 'uW',
          explain: L(T`Also \(\binom{5+3-1}{3}\).`, T`So \(\binom{5+3-1}{3}\).`)
        },
        explain: L(T`<p>Mit Zurücklegen (Sorten wiederholbar), ohne Reihenfolge: \(\binom{5+3-1}{3} = \binom{7}{3} = 35\).</p>`,
          T`<p>With replacement (flavours can repeat), unordered: \(\binom{5+3-1}{3} = \binom{7}{3} = 35\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Code besteht aus 3 <strong>verschiedenen</strong> Buchstaben aus A bis F, und die Reihenfolge zählt (ABC ist ein anderer Code als CBA). Wie viele Codes gibt es?</p>',
          '<p>A code consists of 3 <strong>different</strong> letters from A to F, and the order matters (ABC is a different code from CBA). How many codes are there?</p>'),
        answer: falling(6, 3),
        tol: intTol(falling(6, 3)),
        percentHint: false,
        mistakes: [
          { value: 216, message: L(T`\(6^3\) erlaubt denselben Buchstaben mehrfach. Die Buchstaben müssen aber verschieden sein.`, T`\(6^3\) allows the same letter several times. But the letters must be different.`) },
          { value: 20, message: L('20 zählt ohne Reihenfolge. Hier sind ABC und CBA verschiedene Codes.', '20 counts without order. Here ABC and CBA are different codes.') }
        ],
        explain: L(T`<p>Ohne Zurücklegen, mit Reihenfolge: \(6 \cdot 5 \cdot 4 = 120\).</p>`, T`<p>Without replacement, ordered: \(6 \cdot 5 \cdot 4 = 120\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Market Maker verteilt 3 gleich große Kauf-Orders auf 4 Preisstufen; mehrere Orders dürfen auf derselben Stufe liegen. Es zählt nur, wie viele Orders auf jeder Stufe liegen. Wie viele Aufteilungen gibt es?</p>',
          '<p>A market maker spreads 3 equal-sized buy orders over 4 price levels; several orders may sit on the same level. Only how many orders sit on each level matters. How many allocations are there?</p>'),
        answer: choose(6, 3),
        tol: intTol(choose(6, 3)),
        percentHint: false,
        mistakes: [
          { value: 64, message: L(T`\(4^3\) unterscheidet die Orders voneinander. Sie sind aber gleich – es zählt nur die Anzahl pro Stufe.`, T`\(4^3\) tells the orders apart. But they are identical – only the number per level counts.`) },
          { value: 4, message: L('4 erlaubt nur eine Order pro Stufe. Hier dürfen sich Orders auf einer Stufe stapeln.', '4 allows only one order per level. Here orders may stack on one level.') },
          { value: 24, message: L('4 · 3 · 2 zählt mit Reihenfolge und ohne Stapeln – beides passt hier nicht.', '4 · 3 · 2 counts with order and without stacking – neither fits here.') }
        ],
        explain: L(T`<p>Jede Order „zieht“ eine Preisstufe – mit Zurücklegen und ohne Reihenfolge: \(\binom{4+3-1}{3} = \binom{6}{3} = 20\).</p>`,
          T`<p>Each order “draws” a price level – with replacement and unordered: \(\binom{4+3-1}{3} = \binom{6}{3} = 20\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  SL.registerCardLesson({
    id: 'wz6-pascal',
    area: AREA,
    level: 6,
    order: 5,
    title: L('Das Pascalsche Dreieck', "Pascal's triangle"),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Du wirfst eine Münze viermal. Wie viele der \(2^4 = 16\) möglichen Folgen enthalten <strong>genau zweimal Kopf</strong>?</p>`,
          T`<p>You toss a coin four times. How many of the \(2^4 = 16\) possible sequences contain <strong>exactly two heads</strong>?</p>`),
        options: [
          { value: 2, label: '2', why: L('Zwei davon sind ', 'Two of them are ') + coinHtml('KKZZ') + L(' und ', ' and ') + coinHtml('ZZKK') + L(' – gibt es noch mehr?', ' – are there more?') },
          { value: 4, label: '4', why: L('Vier ist die Anzahl der Würfe. Ob das auch die Antwort ist, zählen wir gleich nach.', 'Four is the number of tosses. We’ll count in a moment whether it is also the answer.') },
          { value: 6, label: '6', why: L('Mal sehen, ob du recht hast.', 'Let’s see whether you’re right.') },
          { value: 8, label: '8', why: L('Das wäre die Hälfte aller Folgen. Wir zählen gleich nach.', 'That would be half of all sequences. We’ll count in a moment.') }
        ],
        layout: 'grid',
        explain: L('<p>Zählen wir es aus – erst mit drei Würfen.</p>', '<p>Let’s count it – first with three tosses.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Drei Würfe. Wie viele der 8 Folgen enthalten <strong>genau einmal Kopf</strong>?</p>', '<p>Three tosses. How many of the 8 sequences contain <strong>exactly one head</strong>?</p>'),
        options: [
          { value: 1, label: '1', why: L('Kopf kann beim ersten, zweiten oder dritten Wurf kommen.', 'Heads can come on the first, second or third toss.') },
          { value: 3, label: '3' },
          { value: 4, label: '4', why: L('Kopf steht an Stelle 1, 2 oder 3 – mehr Stellen gibt es nicht.', 'Heads is at position 1, 2 or 3 – there are no more positions.') },
          { value: 8, label: '8', why: L('8 sind alle Folgen. Nur ein Teil davon hat genau einmal Kopf.', '8 is all the sequences. Only some of them have exactly one head.') }
        ],
        answer: 3,
        layout: 'grid',
        explain: '<p>' + ['KZZ', 'ZKZ', 'ZZK'].map(coinHtml).join(' ') + '</p>' +
          L('<p>Kopf steht an genau einer der 3 Stellen – und es gibt 3 Möglichkeiten, diese Stelle zu wählen.</p>', '<p>Heads sits at exactly one of the 3 positions – and there are 3 ways to choose that position.</p>')
      },
      {
        type: 'number',
        body: L('<p>Unten stehen alle Folgen, sortiert nach der Anzahl Kopf. Stell 4 Würfe ein. Wie viele Folgen haben genau zweimal Kopf?</p>',
          '<p>Below are all sequences, sorted by the number of heads. Set 4 tosses. How many sequences have exactly two heads?</p>'),
        widget: headsSorter,
        answer: 6,
        tol: intTol(6),
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Zähle die Zeile „2-mal Kopf“ bei 4 Würfen noch einmal.', 'Count the row “2 heads” for 4 tosses again.') },
          { value: 8, message: L('8 ist die Hälfte aller Folgen. Die Zeile „2-mal Kopf“ enthält weniger.', '8 is half of all sequences. The row “2 heads” contains fewer.') }
        ],
        explain: L('<p>Sechs – vergleiche mit deinem Tipp vom Anfang. Für 0, 1, 2, 3, 4-mal Kopf sind es 1, 4, 6, 4, 1 Folgen, zusammen 16.</p>',
          '<p>Six – compare with your guess from the start. For 0, 1, 2, 3, 4 heads there are 1, 4, 6, 4, 1 sequences, 16 in total.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Eine Folge aus 4 Würfen mit genau 2-mal Kopf liegt fest, sobald du weißt, an welchen 2 der 4 Stellen Kopf steht. Welche Zahl zählt diese Folgen also?</p>`,
          T`<p>A sequence of 4 tosses with exactly 2 heads is fixed as soon as you know at which 2 of the 4 positions heads appears. So which number counts these sequences?</p>`),
        options: [
          { value: 'binom', label: T`\(\binom{4}{2}\)` },
          { value: 'falling', label: T`\(4 \cdot 3\)`, why: L('4 · 3 = 12 wählt die Stellen mit Reihenfolge („erster Kopf an Stelle 1, zweiter an Stelle 3“). Die beiden Köpfe sind aber nicht unterscheidbar.', '4 · 3 = 12 chooses the positions with order (“first head at position 1, second at position 3”). But the two heads cannot be told apart.') },
          { value: 'pow', label: T`\(2^4\)`, why: L(T`\(2^4 = 16\) sind alle Folgen, nicht nur die mit 2-mal Kopf.`, T`\(2^4 = 16\) is all the sequences, not just those with 2 heads.`) }
        ],
        answer: 'binom',
        layout: 'grid',
        explain: L(T`<p>\(\binom{4}{2} = 6\). Allgemein gibt es bei \(n\) Würfen \(\binom{n}{k}\) Folgen mit genau \(k\)-mal Kopf. Die Zahlen 1, 4, 6, 4, 1 sind also \(\binom{4}{0}, \binom{4}{1}, \dots, \binom{4}{4}\).</p>`,
          T`<p>\(\binom{4}{2} = 6\). In general, with \(n\) tosses there are \(\binom{n}{k}\) sequences with exactly \(k\) heads. So the numbers 1, 4, 6, 4, 1 are \(\binom{4}{0}, \binom{4}{1}, \dots, \binom{4}{4}\).</p>`)
      },
      {
        type: 'number',
        title: L('Das Pascalsche Dreieck', "Pascal's triangle"),
        body: L(T`<p>Schreibt man diese Anzahlen Zeile für Zeile untereinander (Zeile \(n\) gehört zu \(n\) Würfen), entsteht das <strong>Pascalsche Dreieck</strong>. Tippe eine Zahl an: Sie ist die Summe der beiden Zahlen schräg darüber.</p><p>Welche Zahl gehört an die Stelle mit dem Fragezeichen?</p>`,
          T`<p>Writing these counts row by row (row \(n\) belongs to \(n\) tosses) gives <strong>Pascal’s triangle</strong>. Tap a number: it is the sum of the two numbers diagonally above it.</p><p>Which number belongs where the question mark is?</p>`),
        widget: (el) => pascalTriangle(el, { rows: 5, hide: [5, 3] }),
        answer: 10,
        tol: intTol(10),
        percentHint: false,
        mistakes: [{ value: 24, message: L('Die beiden Zahlen darüber werden addiert, nicht multipliziert.', 'The two numbers above are added, not multiplied.') }],
        explain: L(T`<p>\(6 + 4 = 10\). Zeile 5 lautet 1, 5, 10, 10, 5, 1 – symmetrisch, wie \(\binom{n}{k} = \binom{n}{n-k}\) es verspricht.</p>`,
          T`<p>\(6 + 4 = 10\). Row 5 reads 1, 5, 10, 10, 5, 1 – symmetric, just as \(\binom{n}{k} = \binom{n}{n-k}\) promises.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Warum stimmt die Summenregel? Nimm die Folgen aus 5 Würfen mit genau 2-mal Kopf. Jede endet mit Kopf oder mit Zahl. Wie oft Kopf steckt in den ersten 4 Würfen, wenn die Folge mit Kopf endet?</p>',
          '<p>Why does the sum rule hold? Take the sequences of 5 tosses with exactly 2 heads. Each ends with heads or with tails. How many heads are in the first 4 tosses if the sequence ends with heads?</p>'),
        options: [
          { value: 0, label: '0', why: L('Insgesamt sind es 2-mal Kopf, einer davon am Ende. Einer bleibt für die ersten 4 Würfe.', 'There are 2 heads in total, one of them at the end. One is left for the first 4 tosses.') },
          { value: 1, label: '1' },
          { value: 2, label: '2', why: L('Dann hätte die ganze Folge 3-mal Kopf – einer steckt ja im letzten Wurf.', 'Then the whole sequence would have 3 heads – one is in the last toss, after all.') }
        ],
        answer: 1,
        layout: 'grid',
        explain: L(T`<p>Endet die Folge mit Kopf, steckt 1 Kopf in den ersten 4 Würfen: \(\binom{4}{1} = 4\) Folgen. Endet sie mit Zahl, sind es 2: \(\binom{4}{2} = 6\) Folgen. Zusammen \[\binom{5}{2} = \binom{4}{1} + \binom{4}{2} = 4 + 6 = 10.\] Genau das ist die Summenregel im Dreieck.</p>`,
          T`<p>If the sequence ends with heads, the first 4 tosses contain 1 head: \(\binom{4}{1} = 4\) sequences. If it ends with tails, they contain 2: \(\binom{4}{2} = 6\) sequences. Together \[\binom{5}{2} = \binom{4}{1} + \binom{4}{2} = 4 + 6 = 10.\] That is exactly the sum rule of the triangle.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zeile 4 ergibt zusammen \(1 + 4 + 6 + 4 + 1 = 16 = 2^4\) – jede der 16 Folgen hat ja irgendeine Anzahl Kopf. Wie groß ist die Summe der Zeile 6?</p>`,
          T`<p>Row 4 adds up to \(1 + 4 + 6 + 4 + 1 = 16 = 2^4\) – after all, each of the 16 sequences has some number of heads. What is the sum of row 6?</p>`),
        answer: 64,
        tol: intTol(64),
        percentHint: false,
        mistakes: [
          { value: 12, message: L('Die Summe verdoppelt sich von Zeile zu Zeile: 1, 2, 4, 8, 16, …', 'The sum doubles from row to row: 1, 2, 4, 8, 16, …') },
          { value: 36, message: L(T`Die Summe der Zeile \(n\) ist \(2^n\), nicht \(n^2\).`, T`The sum of row \(n\) is \(2^n\), not \(n^2\).`) },
          { value: 32, message: L('32 ist die Summe der Zeile 5. Zeile 6 verdoppelt noch einmal.', '32 is the sum of row 5. Row 6 doubles once more.') }
        ],
        explain: L(T`<p>\(2^6 = 64\): Zeile 6 zählt alle 64 Folgen aus 6 Würfen, sortiert nach der Anzahl Kopf.</p>`,
          T`<p>\(2^6 = 64\): row 6 counts all 64 sequences of 6 tosses, sorted by the number of heads.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Hier sind die Zeilen 0 bis 5. Berechne daraus die Mitte von Zeile 6: Wie viele Folgen aus 6 Würfen haben genau 3-mal Kopf, wie groß ist also \(\binom{6}{3}\)?</p>`,
          T`<p>Here are rows 0 to 5. Use them to work out the middle of row 6: how many sequences of 6 tosses have exactly 3 heads – in other words, what is \(\binom{6}{3}\)?</p>`),
        widget: (el) => pascalTriangle(el, { rows: 5 }),
        answer: choose(6, 3),
        tol: intTol(choose(6, 3)),
        percentHint: false,
        mistakes: [
          { value: 100, message: L('Addiere die beiden Zahlen darüber, statt sie zu multiplizieren.', 'Add the two numbers above instead of multiplying them.') },
          { value: 10, message: L('10 steht in Zeile 5. Die Zahl in Zeile 6 ist die Summe der beiden Zahlen darüber.', '10 is in row 5. The number in row 6 is the sum of the two numbers above it.') },
          { value: 15, message: L(T`15 = 5 + 10 ist \(\binom{6}{2}\). Die Mitte liegt unter den beiden Zehnen.`, T`15 = 5 + 10 is \(\binom{6}{2}\). The middle sits below the two 10s.`) }
        ],
        scaffold: {
          body: L('<p>Welche beiden Zahlen von Zeile 5 stehen schräg über der Mitte von Zeile 6?</p>', '<p>Which two numbers of row 5 sit diagonally above the middle of row 6?</p>'),
          options: [
            { value: 'a', label: L('10 und 10', '10 and 10') },
            { value: 'b', label: L('5 und 10', '5 and 10'), why: L(T`5 und 10 stehen über \(\binom{6}{2}\), eine Stelle weiter links.`, T`5 and 10 sit above \(\binom{6}{2}\), one place further left.`) },
            { value: 'c', label: L('1 und 5', '1 and 5'), why: L(T`Das sind Zahlen nahe am Rand – sie stehen über \(\binom{6}{1}\).`, T`Those are numbers near the edge – they sit above \(\binom{6}{1}\).`) }
          ],
          answer: 'a',
          explain: L('Die Mitte von Zeile 6 liegt genau unter den beiden Zehnen.', 'The middle of row 6 lies right below the two 10s.')
        },
        explain: L(T`<p>\(\binom{6}{3} = 10 + 10 = 20\). Zeile 6 lautet 1, 6, 15, 20, 15, 6, 1 – zusammen 64.</p>`,
          T`<p>\(\binom{6}{3} = 10 + 10 = 20\). Row 6 reads 1, 6, 15, 20, 15, 6, 1 – 64 in total.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Bei einer fairen Münze sind alle 16 Folgen aus 4 Würfen gleich wahrscheinlich. Die Wahrscheinlichkeit eines Ereignisses ist dann einfach der Anteil der passenden Folgen. Wie wahrscheinlich ist genau 2-mal Kopf?</p>',
          '<p>With a fair coin all 16 sequences of 4 tosses are equally likely. The probability of an event is then simply the share of matching sequences. How likely are exactly 2 heads?</p>'),
        answer: 6 / 16,
        answerText: L('6/16 = 0,375', '6/16 = 0.375'),
        mistakes: [
          { value: 1 / 16, message: L('Das ist die Wahrscheinlichkeit einer einzelnen Folge. Es gibt aber 6 passende.', 'That is the probability of one single sequence. But 6 sequences match.') },
          { value: 0.5, message: L('2 von 4 Würfen ist ein Anteil der Würfe, keine Wahrscheinlichkeit. Zähle Folgen.', '2 of 4 tosses is a share of the tosses, not a probability. Count sequences.') },
          { value: 0.2, message: L('Die 5 möglichen Anzahlen (0 bis 4) sind nicht gleich wahrscheinlich – zähle Folgen, nicht Anzahlen.', 'The 5 possible counts (0 to 4) are not equally likely – count sequences, not counts.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 16 Folgen passen?</p>', '<p>How many of the 16 sequences match?</p>'),
          options: [
            { value: 2, label: '2', why: L('Schau auf Zeile 4 des Dreiecks: 1, 4, 6, 4, 1.', 'Look at row 4 of the triangle: 1, 4, 6, 4, 1.') },
            { value: 4, label: '4', why: L('Schau auf Zeile 4 des Dreiecks: 1, 4, 6, 4, 1.', 'Look at row 4 of the triangle: 1, 4, 6, 4, 1.') },
            { value: 6, label: '6' }
          ],
          answer: 6,
          explain: L(T`Sechs, also \(\binom{4}{2}\) von 16.`, T`Six, i.e. \(\binom{4}{2}\) out of 16.`)
        },
        explain: L(T`<p>\(\frac{6}{16} = \frac{\binom{4}{2}}{2^4} = 0{,}375\). Allgemein ist die Wahrscheinlichkeit für genau \(k\)-mal Kopf bei \(n\) fairen Würfen \(\frac{\binom{n}{k}}{2^n}\) – ein Vorgeschmack auf die Binomialverteilung.</p>`,
          T`<p>\(\frac{6}{16} = \frac{\binom{4}{2}}{2^4} = 0.375\). In general, the probability of exactly \(k\) heads in \(n\) fair tosses is \(\frac{\binom{n}{k}}{2^n}\) – a foretaste of the binomial distribution.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das Diagramm zeigt \(\frac{\binom{n}{k}}{2^n}\) für alle \(k\): die Wahrscheinlichkeit für genau \(k\)-mal Kopf. Stell \(n = 10\) ein. Wie wahrscheinlich ist genau 5-mal Kopf, also „genau die Hälfte“?</p>`,
          T`<p>The chart shows \(\frac{\binom{n}{k}}{2^n}\) for every \(k\): the probability of exactly \(k\) heads. Set \(n = 10\). How likely are exactly 5 heads, i.e. “exactly half”?</p>`),
        widget: binomialBars,
        options: [
          { value: 'over', label: L('Über 50 %', 'Over 50%'), why: L('Der höchste Balken reicht bei n = 10 nur bis etwa 25 %.', 'At n = 10 the tallest bar only reaches about 25%.') },
          { value: 'quarter', label: L('Etwa 25 %', 'About 25%') },
          { value: 'tiny', label: L('Unter 5 %', 'Under 5%'), why: L('Der Balken bei k = 5 ist der höchste – lies an der Achse ab: etwa 25 %.', 'The bar at k = 5 is the tallest – read it off the axis: about 25%.') }
        ],
        answer: 'quarter',
        explain: L(T`<p>\(\frac{\binom{10}{5}}{2^{10}} = \frac{${choose(10, 5)}}{1024} \approx ${tex(100 * choose(10, 5) / 1024, 1)}\,\%\). „Genau die Hälfte“ ist zwar das wahrscheinlichste Ergebnis, aber trotzdem selten. Schieb \(n\) höher: Die Balken verteilen sich breiter, die Spitze wird niedriger.</p>`,
          T`<p>\(\frac{\binom{10}{5}}{2^{10}} = \frac{${choose(10, 5)}}{1024} \approx ${tex(100 * choose(10, 5) / 1024, 1)}\%\). “Exactly half” is the most likely result, yet still rare. Push \(n\) higher: the bars spread out and the peak gets lower.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Market Maker beobachtet die nächsten 6 Marktorders; jede ist ein Kauf oder ein Verkauf. Wie viele Kauf-Verkauf-Folgen enthalten genau 4 Käufe?</p>',
          '<p>A market maker watches the next 6 market orders; each one is a buy or a sell. How many buy-sell sequences contain exactly 4 buys?</p>'),
        answer: choose(6, 4),
        tol: intTol(choose(6, 4)),
        percentHint: false,
        mistakes: [
          { value: 64, message: L(T`\(2^6 = 64\) sind alle Folgen. Gefragt sind nur die mit genau 4 Käufen.`, T`\(2^6 = 64\) is all the sequences. The question asks only for those with exactly 4 buys.`) },
          { value: falling(6, 4), message: L('Die Käufe sind untereinander nicht unterscheidbar – es zählt nur, an welchen Stellen sie stehen.', 'The buys cannot be told apart – all that matters is at which positions they stand.') },
          { value: 4, message: L('Wähle die 4 Stellen der Käufe unter 6 Stellen aus.', 'Choose the 4 positions of the buys among 6 positions.') }
        ],
        explain: L(T`<p>Die 4 Stellen der Käufe auswählen: \(\binom{6}{4} = \binom{6}{2} = 15\) – wie in Zeile 6 des Dreiecks: 1, 6, 15, 20, 15, 6, 1.</p>`,
          T`<p>Choose the 4 positions of the buys: \(\binom{6}{4} = \binom{6}{2} = 15\) – as in row 6 of the triangle: 1, 6, 15, 20, 15, 6, 1.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine faire Münze wird 5-mal geworfen. Wie wahrscheinlich ist genau 3-mal Kopf?</p>', '<p>A fair coin is tossed 5 times. How likely are exactly 3 heads?</p>'),
        answer: choose(5, 3) / 32,
        answerText: L('10/32 = 0,3125', '10/32 = 0.3125'),
        mistakes: [
          { value: 0.6, message: L('3 von 5 ist ein Anteil der Würfe, keine Wahrscheinlichkeit. Zähle die passenden Folgen.', '3 out of 5 is a share of the tosses, not a probability. Count the matching sequences.') },
          { value: 1 / 32, message: L(T`Das ist eine einzelne Folge. Es gibt \(\binom{5}{3}\) passende.`, T`That is one single sequence. There are \(\binom{5}{3}\) matching ones.`) },
          { value: 1 / 6, message: L('Die 6 möglichen Anzahlen (0 bis 5) sind nicht gleich wahrscheinlich.', 'The 6 possible counts (0 to 5) are not equally likely.') }
        ],
        explain: L(T`<p>\(\frac{\binom{5}{3}}{2^5} = \frac{10}{32} = 0{,}3125\).</p>`, T`<p>\(\frac{\binom{5}{3}}{2^5} = \frac{10}{32} = 0.3125\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const intTask = (answer) => ({ answer, tol: intTol(answer), percentHint: false });

  function menuTask(rng) {
    const kind = rng.pick(['menu', 'outfit', 'order']);
    let a;
    let b;
    let c;
    let prompt;
    if (kind === 'order') {
      a = 2;
      b = rng.int(3, 8);
      c = rng.int(2, 5);
      prompt = L('<p>Eine Limit-Order hat eine Seite (Kauf oder Verkauf), eine von ' + b + ' Preisstufen und eine von ' + c + ' Größen. Wie viele verschiedene Orders sind möglich?</p>',
        '<p>A limit order has a side (buy or sell), one of ' + b + ' price levels and one of ' + c + ' sizes. How many different orders are possible?</p>');
    } else if (kind === 'menu') {
      a = rng.int(2, 5);
      b = rng.int(3, 6);
      c = rng.int(2, 4);
      prompt = L('<p>Ein Menü besteht aus einer von ' + a + ' Vorspeisen, einem von ' + b + ' Hauptgerichten und einem von ' + c + ' Desserts. Wie viele verschiedene Menüs gibt es?</p>',
        '<p>A set menu consists of one of ' + a + ' starters, one of ' + b + ' main courses and one of ' + c + ' desserts. How many different menus are there?</p>');
    } else {
      a = rng.int(3, 7);
      b = rng.int(2, 5);
      c = rng.int(2, 4);
      prompt = L('<p>Du hast ' + a + ' T-Shirts, ' + b + ' Hosen und ' + c + ' Paar Schuhe. Wie viele Outfits aus je einem T-Shirt, einer Hose und einem Paar Schuhe gibt es?</p>',
        '<p>You have ' + a + ' T-shirts, ' + b + ' pairs of trousers and ' + c + ' pairs of shoes. How many outfits of one T-shirt, one pair of trousers and one pair of shoes are there?</p>');
    }
    const t = intTask(a * b * c);
    return Object.assign(t, {
      prompt,
      hints: [L('Entscheidungen nacheinander: Die Anzahlen werden multipliziert.', 'Decisions one after another: the numbers are multiplied.')],
      solution: T`\(${a} \cdot ${b} \cdot ${c} = ${t.answer}\).`,
      mistakes: useful([{ value: a + b + c, message: L('Addieren zählt nur die Bausteine. Jede Wahl kombiniert sich mit jeder anderen – multipliziere.', 'Adding only counts the building blocks. Every choice combines with every other – multiply.') }], t.answer, t.tol)
    });
  }

  function queueTask(rng) {
    const n = rng.int(4, 8);
    const prompt = rng.pick([
      L('<p>' + n + ' Personen stellen sich in einer Schlange an. In wie vielen Reihenfolgen können sie stehen?</p>', '<p>' + n + ' people line up in a queue. In how many orders can they stand?</p>'),
      L('<p>' + n + ' verschiedene Bücher werden nebeneinander ins Regal gestellt. Wie viele Reihenfolgen gibt es?</p>', '<p>' + n + ' different books are put side by side on a shelf. How many orders are there?</p>'),
      L('<p>' + n + ' Limit-Orders zum selben Preis werden in eine Warteschlange gereiht. Wie viele Reihenfolgen der Warteschlange sind möglich?</p>', '<p>' + n + ' limit orders at the same price are lined up in a queue. How many different queue orderings are possible?</p>')
    ]);
    const t = intTask(fact(n));
    return Object.assign(t, {
      prompt,
      hints: [L(T`Für den ersten Platz gibt es \(${n}\) Möglichkeiten, für den zweiten noch \(${n - 1}\), …`, T`There are \(${n}\) options for the first place, \(${n - 1}\) left for the second, …`)],
      solution: T`\(${n}! = ${fallingTex(n, n)} = ${texInt(t.answer)}\).`,
      mistakes: useful([
        { value: (n * (n + 1)) / 2, message: L('Das ist eine Summe. Bei Reihenfolgen wird multipliziert.', 'That is a sum. For orders you multiply.') },
        { value: n * n, message: L('Nach jedem vergebenen Platz bleibt eine Wahl weniger: n · (n − 1) · …', 'After each place is filled there is one choice fewer: n · (n − 1) · …') }
      ].concat(sepMistake(t.answer)), t.answer, t.tol)
    });
  }

  function pairsTask(rng) {
    const n = rng.int(4, 12);
    const prompt = rng.pick([
      L('<p>' + n + ' Personen begrüßen sich; jede gibt jeder anderen genau einmal die Hand. Wie viele Händedrücke gibt es?</p>', '<p>' + n + ' people greet each other; each shakes hands with every other exactly once. How many handshakes are there?</p>'),
      L('<p>Eine Pizzeria bietet ' + n + ' Beläge an; du wählst 2 verschiedene. Wie viele Kombinationen gibt es?</p>', '<p>A pizzeria offers ' + n + ' toppings; you choose 2 different ones. How many combinations are there?</p>'),
      L('<p>Ein Händler sucht aus ' + n + ' Aktien ein Paar für einen Paarhandel aus. Wie viele Paare gibt es?</p>', '<p>A trader picks a pair out of ' + n + ' stocks for a pairs trade. How many pairs are there?</p>')
    ]);
    const t = intTask(choose(n, 2));
    return Object.assign(t, {
      prompt,
      hints: [L('Ein Paar hat keine Reihenfolge: Zähle mit Reihenfolge und teile durch 2.', 'A pair has no order: count with order and divide by 2.')],
      solution: T`\(\binom{${n}}{2} = \frac{${n} \cdot ${n - 1}}{2} = ${t.answer}\).`,
      mistakes: useful([
        { value: n * (n - 1), message: L('So ist jedes Paar doppelt gezählt (A mit B und B mit A) – teile durch 2.', 'That counts every pair twice (A with B and B with A) – divide by 2.') },
        { value: n * n, message: L('n · n zählt auch Paare aus zwei gleichen – und jedes echte Paar doppelt.', 'n · n also counts pairs of the same item – and every real pair twice.') }
      ], t.answer, t.tol)
    });
  }

  function codeTask(rng) {
    const kind = rng.pick(['pin', 'letters', 'coins', 'dice']);
    let base;
    let k;
    let prompt;
    if (kind === 'pin') {
      base = 10;
      k = rng.int(3, 5);
      prompt = L('<p>Wie viele PINs mit ' + k + ' Ziffern (0–9, Wiederholungen erlaubt) gibt es?</p>', '<p>How many PINs with ' + k + ' digits (0–9, repeats allowed) are there?</p>');
    } else if (kind === 'letters') {
      base = 26;
      k = rng.int(2, 3);
      prompt = L('<p>Wie viele Kürzel aus ' + k + ' Großbuchstaben (A–Z, Wiederholungen erlaubt) gibt es?</p>', '<p>How many codes made of ' + k + ' capital letters (A–Z, repeats allowed) are there?</p>');
    } else if (kind === 'coins') {
      base = 2;
      k = rng.int(4, 9);
      prompt = L('<p>Eine Münze wird ' + k + '-mal geworfen. Wie viele verschiedene Kopf-Zahl-Folgen gibt es?</p>', '<p>A coin is tossed ' + k + ' times. How many different heads-tails sequences are there?</p>');
    } else {
      base = 6;
      k = rng.int(2, 4);
      prompt = L('<p>' + k + ' unterscheidbare Würfel werden geworfen. Wie viele verschiedene Ergebnisse gibt es?</p>', '<p>' + k + ' distinguishable dice are rolled. How many different outcomes are there?</p>');
    }
    const t = intTask(Math.pow(base, k));
    return Object.assign(t, {
      prompt,
      hints: [L('Jede Stelle ist eine eigene Entscheidung mit gleich vielen Möglichkeiten.', 'Each position is a separate decision with the same number of options.')],
      solution: T`\(${base}^{${k}} = ${texInt(t.answer)}\).`,
      mistakes: useful([
        { value: base * k, message: L('Jede Stelle bringt einen eigenen Faktor ' + base + ' – das ist eine Potenz, kein Produkt mit ' + k + '.', 'Each position brings its own factor of ' + base + ' – that is a power, not a product with ' + k + '.') },
        { value: Math.pow(k, base), message: L('Basis und Exponent sind vertauscht: ' + base + ' Möglichkeiten pro Stelle, ' + k + ' Stellen.', 'Base and exponent are swapped: ' + base + ' options per position, ' + k + ' positions.') }
      ].concat(sepMistake(t.answer)), t.answer, t.tol)
    });
  }

  function podiumTask(rng) {
    const n = rng.int(6, 12);
    const k = rng.pick([2, 3]);
    const prompt = k === 3
      ? L('<p>Bei einem Rennen mit ' + n + ' Läufern werden Gold, Silber und Bronze vergeben. Wie viele Möglichkeiten gibt es für das Podest?</p>', '<p>In a race with ' + n + ' runners, gold, silver and bronze are awarded. How many possibilities are there for the podium?</p>')
      : L('<p>Aus ' + n + ' Personen werden eine Leitung und eine Stellvertretung gewählt (zwei verschiedene Personen). Wie viele Möglichkeiten gibt es?</p>', '<p>From ' + n + ' people a lead and a deputy are chosen (two different people). How many possibilities are there?</p>');
    const t = intTask(falling(n, k));
    return Object.assign(t, {
      prompt,
      hints: [L('Die Plätze werden nacheinander besetzt; wer einen Platz hat, fällt für die nächsten weg.', 'The places are filled one after another; whoever has a place drops out for the next ones.')],
      solution: T`\(${fallingTex(n, k)} = ${t.answer}\).`,
      mistakes: useful([
        { value: Math.pow(n, k), message: L('Dieselbe Person kann nicht zwei Plätze belegen – nach jedem Platz bleibt einer weniger.', 'The same person cannot take two places – after each place there is one fewer.') },
        { value: choose(n, k), message: L('Die Plätze sind verschieden – die Reihenfolge zählt hier.', 'The places are different – the order matters here.') },
        { value: fact(n), message: L('Nur ' + k + ' Plätze werden vergeben, nicht alle ' + n + '.', 'Only ' + k + ' places are awarded, not all ' + n + '.') }
      ].concat(sepMistake(t.answer)), t.answer, t.tol)
    });
  }

  function committeeTask(rng) {
    const n = rng.int(6, 15);
    const k = rng.int(2, 4);
    const prompt = rng.pick([
      L('<p>Aus ' + n + ' Mitgliedern eines Vereins wird ein Ausschuss aus ' + k + ' Personen gebildet (ohne Ämter). Wie viele Ausschüsse sind möglich?</p>', '<p>From ' + n + ' members of a club, a committee of ' + k + ' people is formed (no roles). How many committees are possible?</p>'),
      L('<p>Von ' + n + ' Limit-Orders im Buch werden genau ' + k + ' ausgeführt. Wie viele Möglichkeiten gibt es dafür, welche ' + k + ' das sind?</p>', '<p>Of ' + n + ' limit orders in the book, exactly ' + k + ' get filled. How many possibilities are there for which ' + k + ' they are?</p>'),
      L('<p>Ein Market Maker wählt aus ' + n + ' Aktien ' + k + ' aus, die er heute quotet. Wie viele Auswahlen gibt es?</p>', '<p>A market maker chooses ' + k + ' of ' + n + ' stocks to quote today. How many selections are there?</p>')
    ]);
    const t = intTask(choose(n, k));
    return Object.assign(t, {
      prompt,
      hints: [L(T`Ohne Reihenfolge: \(\binom{n}{k} = \frac{n \cdot (n-1) \cdots}{k!}\) mit \(k\) Faktoren im Zähler.`, T`Unordered: \(\binom{n}{k} = \frac{n \cdot (n-1) \cdots}{k!}\) with \(k\) factors in the numerator.`)],
      solution: T`\(\binom{${n}}{${k}} = \frac{${fallingTex(n, k)}}{${k}!} = \frac{${falling(n, k)}}{${fact(k)}} = ${t.answer}\).`,
      mistakes: useful([
        { value: falling(n, k), message: L('Das zählt mit Reihenfolge. Teile noch durch ' + k + '! = ' + fact(k) + '.', 'That counts with order. You still need to divide by ' + k + '! = ' + fact(k) + '.') },
        { value: n * k, message: L('n · k hat keine Bedeutung als Anzahl. Zähle mit Reihenfolge und teile durch k!.', 'n · k has no meaning as a count. Count with order and divide by k!.') }
      ].concat(sepMistake(t.answer)), t.answer, t.tol)
    });
  }

  function atLeastOneTask(rng) {
    const k = rng.int(3, 5);
    const d = rng.int(0, 9);
    const all = Math.pow(10, k);
    const none = Math.pow(9, k);
    const t = intTask(all - none);
    return Object.assign(t, {
      prompt: L('<p>Wie viele PINs mit ' + k + ' Ziffern (0–9, Wiederholungen erlaubt) enthalten die Ziffer ' + d + ' <strong>mindestens einmal</strong>?</p>',
        '<p>How many PINs with ' + k + ' digits (0–9, repeats allowed) contain the digit ' + d + ' <strong>at least once</strong>?</p>'),
      hints: [
        L('Zähle zuerst die PINs, die die ' + d + ' gar nicht enthalten.', 'First count the PINs that do not contain ' + d + ' at all.'),
        L(T`Ohne die ${d} hat jede Stelle 9 Möglichkeiten: \(9^{${k}}\). Ziehe das von allen \(10^{${k}}\) PINs ab.`, T`Without ${d} each position has 9 options: \(9^{${k}}\). Subtract that from all \(10^{${k}}\) PINs.`)
      ],
      solution: L(T`Alle PINs: \(10^{${k}} = ${texInt(all)}\). Ohne die ${d}: \(9^{${k}} = ${texInt(none)}\). Also \(${texInt(all)} - ${texInt(none)} = ${texInt(t.answer)}\).`,
        T`All PINs: \(10^{${k}} = ${texInt(all)}\). Without ${d}: \(9^{${k}} = ${texInt(none)}\). So \(${texInt(all)} - ${texInt(none)} = ${texInt(t.answer)}\).`),
      mistakes: useful([
        { value: none, message: L('Das sind die PINs <em>ohne</em> die ' + d + ' – gefragt ist das Gegenteil.', 'Those are the PINs <em>without</em> ' + d + ' – the question asks for the opposite.') },
        { value: k * Math.pow(10, k - 1), message: L('Stelle für Stelle zu zählen erfasst PINs mit mehreren ' + d + 'en mehrfach. Zähle lieber über das Gegenteil.', 'Counting position by position counts PINs with several ' + d + 's more than once. Count via the opposite instead.') },
        { value: all, message: L('Das sind alle PINs. Die ohne die ' + d + ' müssen noch weg.', 'That is all PINs. The ones without ' + d + ' still have to go.') }
      ].concat(sepMistake(t.answer)), t.answer, t.tol)
    });
  }

  const CASES = [
    { value: 'oW', rep: true, ord: true, formula: T`\(n^k\)` },
    { value: 'oO', rep: false, ord: true, formula: T`\(\frac{n!}{(n-k)!}\)` },
    { value: 'uO', rep: false, ord: false, formula: T`\(\binom{n}{k}\)` },
    { value: 'uW', rep: true, ord: false, formula: T`\(\binom{n+k-1}{k}\)` }
  ];

  const SCENARIOS = [
    { text: L('ein vierstelliger PIN', 'a four-digit PIN'), rep: true, ord: true },
    { text: L('Gold, Silber und Bronze unter 10 Läufern', 'gold, silver and bronze among 10 runners'), rep: false, ord: true },
    { text: L('ein Lottotipp „6 aus 49“', 'a “6 from 49” lottery ticket'), rep: false, ord: false },
    { text: L('eine Hand aus 5 von 32 Spielkarten', 'a hand of 5 out of 32 playing cards'), rep: false, ord: false },
    { text: L('3 Kugeln Eis aus 5 Sorten in einem Becher, Sorten dürfen sich wiederholen', '3 scoops of ice cream from 5 flavours in a cup, flavours may repeat'), rep: true, ord: false },
    { text: L('drei Würfe eines Würfels, notiert als erster, zweiter, dritter Wurf', 'three rolls of a die, recorded as first, second and third roll'), rep: true, ord: true },
    { text: L('4 Gäste nehmen auf 6 nummerierten Stühlen Platz', '4 guests take seats on 6 numbered chairs'), rep: false, ord: true },
    { text: L('3 gleiche Orders auf 4 Preisstufen, nur die Anzahl pro Stufe zählt', '3 identical orders on 4 price levels, only the number per level counts'), rep: true, ord: false },
    { text: L('welche 4 von 10 Orders gefüllt werden', 'which 4 of 10 orders get filled'), rep: false, ord: false }
  ];

  function whichCaseTask(rng) {
    const s = rng.pick(SCENARIOS);
    const right = CASES.find((c) => c.rep === s.rep && c.ord === s.ord);
    const why = (c) => {
      const parts = [];
      if (c.rep !== s.rep) {
        parts.push(s.rep
          ? L('Hier kann sich etwas wiederholen – das heißt „mit Zurücklegen“.', 'Something can repeat here – that means “with replacement”.')
          : L('Hier kann nichts doppelt vorkommen – das heißt „ohne Zurücklegen“.', 'Nothing can occur twice here – that means “without replacement”.'));
      }
      if (c.ord !== s.ord) {
        parts.push(s.ord
          ? L('Die Reihenfolge (oder Position) macht hier einen Unterschied.', 'The order (or position) makes a difference here.')
          : L('Hier zählt nur, was gewählt wird, nicht in welcher Reihenfolge.', 'Only what is chosen counts here, not the order.'));
      }
      return parts.join(' ');
    };
    const yes = L('ja', 'yes');
    const no = L('nein', 'no');
    return {
      type: 'choice',
      prompt: L('<p>Welcher Zählfall passt zu: <strong>' + s.text + '</strong>?</p>', '<p>Which counting case fits: <strong>' + s.text + '</strong>?</p>'),
      options: CASES.map((c) => (c === right ? { value: c.value, label: CASE_LABELS[c.value] } : { value: c.value, label: CASE_LABELS[c.value], why: why(c) })),
      answer: right.value,
      hints: [L('Frag dich zweimal: Kann sich etwas wiederholen? Spielt die Reihenfolge eine Rolle?', 'Ask yourself two questions: can something repeat? Does the order matter?')],
      solution: L('Wiederholung möglich: ' + (s.rep ? yes : no) + '; Reihenfolge wichtig: ' + (s.ord ? yes : no) + '. Also ' + CASE_LABELS[right.value] + ', Formel ' + right.formula + '.',
        'Repetition possible: ' + (s.rep ? yes : no) + '; order matters: ' + (s.ord ? yes : no) + '. So ' + CASE_LABELS[right.value] + ', formula ' + right.formula + '.')
    };
  }

  function pascalTask(rng) {
    const n = rng.int(5, 9);
    const k = rng.int(2, n - 1);
    const row = Array.from({ length: n + 1 }, (_, j) => choose(n, j)).join(', ');
    const a = choose(n, k - 1);
    const b = choose(n, k);
    const t = intTask(a + b);
    return Object.assign(t, {
      prompt: L(T`<p>Zeile ${n} des Pascalschen Dreiecks lautet: ${row}. Wie groß ist \(\binom{${n + 1}}{${k}}\)?</p>`,
        T`<p>Row ${n} of Pascal’s triangle reads: ${row}. What is \(\binom{${n + 1}}{${k}}\)?</p>`),
      hints: [
        L(T`Jede Zahl ist die Summe der beiden darüber: \(\binom{${n + 1}}{${k}} = \binom{${n}}{${k - 1}} + \binom{${n}}{${k}}\).`, T`Each number is the sum of the two above it: \(\binom{${n + 1}}{${k}} = \binom{${n}}{${k - 1}} + \binom{${n}}{${k}}\).`),
        L(T`In jeder Zeile hat die 1 am Rand die Nummer \(k = 0\).`, T`In every row the 1 at the edge has number \(k = 0\).`)
      ],
      solution: T`\(\binom{${n + 1}}{${k}} = \binom{${n}}{${k - 1}} + \binom{${n}}{${k}} = ${a} + ${b} = ${t.answer}\).`,
      mistakes: useful([
        { value: a * b, message: L('Die beiden Zahlen darüber werden addiert, nicht multipliziert.', 'The two numbers above are added, not multiplied.') },
        { value: b, message: L('Das ist nur eine der beiden Zahlen darüber – addiere ihre Nachbarin.', 'That is only one of the two numbers above – add its neighbour.') },
        { value: choose(n + 1, k + 1), message: L('Verzählt? In jeder Zeile hat die 1 am Rand die Nummer k = 0.', 'Miscounted? In every row the 1 at the edge has number k = 0.') },
        { value: choose(n + 1, k - 1), message: L('Verzählt? In jeder Zeile hat die 1 am Rand die Nummer k = 0.', 'Miscounted? In every row the 1 at the edge has number k = 0.') }
      ], t.answer, t.tol)
    });
  }

  function headsProbTask(rng) {
    const n = rng.int(4, 8);
    const k = rng.int(1, n - 1);
    const total = Math.pow(2, n);
    const fav = choose(n, k);
    const answer = fav / total;
    const prompt = rng.bernoulli(0.5)
      ? L('<p>Die nächsten ' + n + ' Marktorders sind jeweils ein Kauf oder ein Verkauf; alle ' + total + ' Kauf-Verkauf-Folgen seien gleich wahrscheinlich. Wie wahrscheinlich sind <strong>genau ' + k + ' Käufe</strong>?</p>',
        '<p>Each of the next ' + n + ' market orders is a buy or a sell; assume all ' + total + ' buy-sell sequences are equally likely. How likely ' + (k === 1 ? 'is' : 'are') + ' <strong>exactly ' + k + (k === 1 ? ' buy' : ' buys') + '</strong>?</p>')
      : L('<p>Eine faire Münze wird ' + n + '-mal geworfen. Wie wahrscheinlich ist <strong>genau ' + k + '-mal Kopf</strong>?</p>',
        '<p>A fair coin is tossed ' + n + ' times. How likely ' + (k === 1 ? 'is' : 'are') + ' <strong>exactly ' + k + (k === 1 ? ' head' : ' heads') + '</strong>?</p>');
    return {
      prompt,
      answer,
      hints: [
        L(T`Alle \(2^{${n}} = ${total}\) Folgen sind gleich wahrscheinlich.`, T`All \(2^{${n}} = ${total}\) sequences are equally likely.`),
        L(T`Passende Folgen: Wähle aus, welche ${k} der ${n} Stellen passen – dafür gibt es \(\binom{${n}}{${k}}\) Möglichkeiten.`, T`Matching sequences: pick which ${k} of the ${n} positions match – there are \(\binom{${n}}{${k}}\) ways to do that.`)
      ],
      solution: T`\(\frac{\binom{${n}}{${k}}}{2^{${n}}} = \frac{${fav}}{${total}} \approx ${tex(answer, 4)}\).`,
      mistakes: useful([
        { value: 1 / total, message: L('Das ist eine einzelne Folge. Es gibt ' + fav + ' passende.', 'That is one single sequence. There are ' + fav + ' matching ones.') },
        { value: k / n, message: L(k + ' von ' + n + ' ist ein Anteil, keine Wahrscheinlichkeit. Zähle die passenden Folgen.', k + ' out of ' + n + ' is a share, not a probability. Count the matching sequences.') },
        { value: 1 / (n + 1), message: L('Die ' + (n + 1) + ' möglichen Anzahlen sind nicht gleich wahrscheinlich – zähle Folgen.', 'The ' + (n + 1) + ' possible counts are not equally likely – count sequences.') }
      ], answer)
    };
  }

  function backwardsTask(rng) {
    const n = rng.int(5, 16);
    const pairs = choose(n, 2);
    const prompt = rng.bernoulli(0.5)
      ? L('<p>Ein Algorithmus prüft jedes Paar von Aktien aus einer Liste genau einmal – insgesamt ' + pairs + ' Paare. Wie viele Aktien stehen auf der Liste?</p>',
        '<p>An algorithm checks every pair of stocks from a list exactly once – ' + pairs + ' pairs in total. How many stocks are on the list?</p>')
      : L('<p>Bei einem Treffen gab jede Person jeder anderen genau einmal die Hand – insgesamt ' + pairs + ' Händedrücke. Wie viele Personen waren da?</p>',
        '<p>At a meeting everyone shook hands with everyone else exactly once – ' + pairs + ' handshakes in total. How many people were there?</p>');
    const t = intTask(n);
    const noHalf = Math.round((1 + Math.sqrt(1 + 4 * pairs)) / 2);
    return Object.assign(t, {
      prompt,
      hints: [
        L(T`Mit \(n\) Objekten gibt es \(\binom{n}{2} = \frac{n(n-1)}{2}\) Paare.`, T`With \(n\) objects there are \(\binom{n}{2} = \frac{n(n-1)}{2}\) pairs.`),
        L(T`Gesucht ist \(n\) mit \(n(n-1) = ${2 * pairs}\). Probiere Zahlen in der Nähe von \(\sqrt{${2 * pairs}}\).`, T`You need \(n\) with \(n(n-1) = ${2 * pairs}\). Try numbers close to \(\sqrt{${2 * pairs}}\).`)
      ],
      solution: L(T`\(\binom{${n}}{2} = \frac{${n} \cdot ${n - 1}}{2} = ${pairs}\), also \(n = ${n}\).`, T`\(\binom{${n}}{2} = \frac{${n} \cdot ${n - 1}}{2} = ${pairs}\), so \(n = ${n}\).`),
      mistakes: useful([
        { value: noHalf, message: L(T`Halbieren vergessen? Jedes Paar besteht aus zwei, also \(\frac{n(n-1)}{2} = ${pairs}\).`, T`Forgot to halve? Each pair consists of two, so \(\frac{n(n-1)}{2} = ${pairs}\).`) }
      ], t.answer, t.tol)
    });
  }

  function mixedTeamTask(rng) {
    const a = rng.int(4, 9);
    const b = rng.int(3, 6);
    const i = rng.int(2, 3);
    const j = rng.int(1, 2);
    const ca = choose(a, i);
    const cb = choose(b, j);
    const t = intTask(ca * cb);
    return Object.assign(t, {
      prompt: L('<p>Ein Trading-Desk stellt ein Team aus <strong>' + i + ' Händlern und ' + j + ' Quant' + (j > 1 ? 's' : '') + '</strong> zusammen. Zur Wahl stehen ' + a + ' Händler und ' + b + ' Quants. Wie viele verschiedene Teams sind möglich?</p>',
        '<p>A trading desk puts together a team of <strong>' + i + ' traders and ' + j + ' quant' + (j > 1 ? 's' : '') + '</strong>. There are ' + a + ' traders and ' + b + ' quants to choose from. How many different teams are possible?</p>'),
      hints: [L('Wähle Händler und Quants getrennt aus und kombiniere die beiden Wahlen.', 'Choose the traders and the quants separately, then combine the two choices.')],
      solution: T`\(\binom{${a}}{${i}} \cdot \binom{${b}}{${j}} = ${ca} \cdot ${cb} = ${t.answer}\).`,
      mistakes: useful([
        { value: choose(a + b, i + j), message: L('So könnte das Team auch nur aus Händlern bestehen. Wähle aus den beiden Gruppen getrennt.', 'That would allow a team of traders only. Choose from the two groups separately.') },
        { value: ca + cb, message: L('Beide Wahlen werden getroffen – multipliziere statt zu addieren.', 'Both choices are made – multiply instead of adding.') }
      ], t.answer, t.tol)
    });
  }

  function myOrderTask(rng) {
    const n = rng.int(6, 12);
    const k = rng.int(2, Math.min(5, n - 2));
    const all = choose(n, k);
    const mine = choose(n - 1, k - 1);
    const answer = mine / all;
    return {
      prompt: L('<p>' + n + ' gleichartige Limit-Orders liegen auf demselben Preis, eine davon ist deine. Genau ' + k + ' davon werden gefüllt, und jede Auswahl von ' + k + ' Orders ist gleich wahrscheinlich. Wie wahrscheinlich ist es, dass deine Order gefüllt wird?</p>',
        '<p>' + n + ' similar limit orders sit at the same price; one of them is yours. Exactly ' + k + ' of them get filled, and every selection of ' + k + ' orders is equally likely. How likely is it that your order gets filled?</p>'),
      answer,
      hints: [
        L(T`Alle Auswahlen: \(\binom{${n}}{${k}}\).`, T`All selections: \(\binom{${n}}{${k}}\).`),
        L(T`Auswahlen mit deiner Order: Die übrigen gefüllten Orders (${k - 1} Stück) kommen aus den anderen ${n - 1}, also \(\binom{${n - 1}}{${k - 1}}\).`, T`Selections containing your order: the other filled orders (${k - 1} of them) come from the remaining ${n - 1}, i.e. \(\binom{${n - 1}}{${k - 1}}\).`)
      ],
      solution: L(T`\(\frac{\binom{${n - 1}}{${k - 1}}}{\binom{${n}}{${k}}} = \frac{${mine}}{${all}} \approx ${tex(answer, 4)}\) – genau \(\frac{${k}}{${n}}\), der Anteil der gefüllten Orders.`,
        T`\(\frac{\binom{${n - 1}}{${k - 1}}}{\binom{${n}}{${k}}} = \frac{${mine}}{${all}} \approx ${tex(answer, 4)}\) – exactly \(\frac{${k}}{${n}}\), the share of orders that get filled.`),
      mistakes: useful([
        { value: 1 / n, message: L('1/' + n + ' wäre richtig, wenn nur eine Order gefüllt würde. Es werden aber ' + k + ' gefüllt.', '1/' + n + ' would be right if only one order were filled. But ' + k + ' get filled.') },
        { value: 1 / all, message: L('Das ist die Wahrscheinlichkeit einer bestimmten Auswahl. Deine Order steckt in vielen Auswahlen.', 'That is the probability of one particular selection. Your order is contained in many selections.') }
      ], answer)
    };
  }

  function stackTask(rng) {
    const m = rng.int(2, 4);
    const lv = rng.int(3, 6);
    const t = intTask(choose(lv + m - 1, m));
    return Object.assign(t, {
      prompt: L('<p>Ein Market Maker verteilt ' + m + ' gleich große Orders auf ' + lv + ' Preisstufen. Mehrere Orders dürfen auf derselben Stufe liegen, und es zählt nur die Anzahl pro Stufe. Wie viele Aufteilungen gibt es?</p>',
        '<p>A market maker spreads ' + m + ' equal-sized orders over ' + lv + ' price levels. Several orders may sit on the same level, and only the number per level counts. How many allocations are there?</p>'),
      hints: [
        L('Jede Order „zieht“ eine Stufe: mit Zurücklegen (Stufen wiederholbar), ohne Reihenfolge (Orders gleich).', 'Each order “draws” a level: with replacement (levels can repeat), unordered (the orders are identical).'),
        L(T`\(\binom{n+k-1}{k}\) mit \(n = ${lv}\) Stufen und \(k = ${m}\) Orders.`, T`\(\binom{n+k-1}{k}\) with \(n = ${lv}\) levels and \(k = ${m}\) orders.`)
      ],
      solution: T`\(\binom{${lv} + ${m} - 1}{${m}} = \binom{${lv + m - 1}}{${m}} = ${t.answer}\).`,
      mistakes: useful([
        { value: Math.pow(lv, m), message: L('Das unterscheidet die Orders voneinander. Sie sind aber gleich – nur die Anzahl pro Stufe zählt.', 'That tells the orders apart. But they are identical – only the number per level counts.') },
        { value: m <= lv ? choose(lv, m) : NaN, message: L('Das erlaubt nur eine Order pro Stufe. Hier dürfen sich Orders stapeln.', 'That allows only one order per level. Here orders may stack.') }
      ], t.answer, t.tol)
    });
  }

  SL.registerPractice(AREA, 6, [
    { difficulty: 1, gen: menuTask },
    { difficulty: 1, gen: queueTask },
    { difficulty: 1, gen: pairsTask },
    { difficulty: 1, gen: codeTask },
    { difficulty: 2, gen: podiumTask },
    { difficulty: 2, gen: committeeTask },
    { difficulty: 2, gen: atLeastOneTask },
    { difficulty: 2, gen: whichCaseTask },
    { difficulty: 2, gen: pascalTask },
    { difficulty: 3, gen: headsProbTask },
    { difficulty: 3, gen: backwardsTask },
    { difficulty: 3, gen: mixedTeamTask },
    { difficulty: 3, gen: myOrderTask },
    { difficulty: 3, gen: stackTask }
  ]);

  // ---------- Market-making link ----------

  // Direct: which k of n quotes were filled – a combination without order.
  function mmWhichFilled(rng) {
    const n = rng.pick([8, 10, 12, 15]);
    const k = rng.pick([2, 3, 4]);
    const answer = choose(n, k);
    return Object.assign(intTask(answer), {
      prompt: L(T`<p>Von deinen ${n} Quotes im Buch wurden in der letzten Minute genau ${k} gefüllt. Wie viele Möglichkeiten gibt es dafür, <em>welche</em> ${k} es waren?</p>`,
        T`<p>Of your ${n} quotes in the book, exactly ${k} were filled in the last minute. How many possibilities are there for <em>which</em> ${k} they were?</p>`),
      hints: [L('Nur zählt, welche Quotes gefüllt wurden, nicht in welcher Reihenfolge.', 'Only which quotes were filled counts, not in which order.'),
        L(T`\(\binom{${n}}{${k}} = \frac{${fallingTex(n, k)}}{${k}!}\)`, T`\(\binom{${n}}{${k}} = \frac{${fallingTex(n, k)}}{${k}!}\)`)],
      solution: T`\(\binom{${n}}{${k}} = \frac{${fallingTex(n, k)}}{${k}!} = \frac{${texInt(falling(n, k))}}{${fact(k)}} = ${texInt(answer)}\).`,
      mistakes: useful([
        { value: falling(n, k), message: L(T`Das zählt auch die Reihenfolge der Fills. Teile noch durch \(${k}! = ${fact(k)}\).`, T`That also counts the order of the fills. Divide by \(${k}! = ${fact(k)}\) as well.`) },
        { value: n * k, message: L('Multiplizieren reicht hier nicht: Gesucht ist eine Auswahl ohne Reihenfolge, der Binomialkoeffizient.', 'Multiplying is not enough here: you need a selection without order, the binomial coefficient.') }
      ].concat(sepMistake(answer)), answer)
    });
  }

  // How likely are exactly k buys among the next n market orders, if buys and sells are like a fair coin?
  function mmBuyCount(rng) {
    const n = rng.pick([4, 5, 6, 8, 10]);
    const k = rng.int(1, n - 1);
    const count = choose(n, k);
    const total = Math.pow(2, n);
    const answer = count / total;
    const net = k - (n - k);
    const where = net === 0
      ? L('stehst du am Ende wieder flach da', 'you end up flat again')
      : L(`bist du am Ende ${Math.abs(net)} ${Math.abs(net) === 1 ? 'Lot' : 'Lots'} ${net > 0 ? 'short' : 'long'}`, `you end up ${Math.abs(net)} ${Math.abs(net) === 1 ? 'lot' : 'lots'} ${net > 0 ? 'short' : 'long'}`);
    return {
      prompt: L(T`<p>Du beobachtest die nächsten ${n} Marktorders. Im vereinfachten Modell ist jede wie bei einer fairen Münze ein Kauf oder ein Verkauf und handelt ein Lot mit dir. Wie wahrscheinlich ${k === 1 ? 'ist genau eine davon ein Kauf' : 'sind genau ' + k + ' davon Käufe'}? (Dann ${where}.)</p>`,
        T`<p>You watch the next ${n} market orders. In a simplified model, each one is a buy or a sell like a fair coin toss and trades one lot with you. How likely is it that exactly ${k === 1 ? 'one of them is a buy' : k + ' of them are buys'}? (Then ${where}.)</p>`),
      answer,
      hints: [
        L(T`Alle \(2^{${n}} = ${total}\) Kauf-Verkauf-Folgen sind gleich wahrscheinlich.`, T`All \(2^{${n}} = ${total}\) buy-sell sequences are equally likely.`),
        L(T`Folgen mit genau ${k === 1 ? 'einem Kauf: Wähle den Platz des Kaufs' : k + ' Käufen: Wähle die Plätze der Käufe'}, \(\binom{${n}}{${k}}\).`, T`Sequences with exactly ${k === 1 ? 'one buy: choose the position of the buy' : k + ' buys: choose the positions of the buys'}, \(\binom{${n}}{${k}}\).`)
      ],
      solution: T`\(\frac{\binom{${n}}{${k}}}{2^{${n}}} = \frac{${count}}{${total}} \approx ${tex(answer, 3)}\).`,
      mistakes: useful([
        { value: count, message: L(T`Das ist die Zahl der passenden Folgen. Teile noch durch alle \(2^{${n}} = ${total}\) Folgen.`, T`That is the number of matching sequences. Divide by all \(2^{${n}} = ${total}\) sequences as well.`) },
        { value: 1 / total, message: L(T`Das ist die Wahrscheinlichkeit <em>einer</em> bestimmten Folge. Es gibt \(\binom{${n}}{${k}}\) passende.`, T`That is the probability of <em>one</em> particular sequence. There are \(\binom{${n}}{${k}}\) matching ones.`) }
      ], answer)
    };
  }

  // Decision: the smallest inventory limit that is broken with less than a given probability.
  function mmInventoryLimit(rng) {
    const c = rng.pick([{ n: 6, thr: 0.25 }, { n: 6, thr: 0.1 }, { n: 8, thr: 0.25 }, { n: 8, thr: 0.1 }, { n: 8, thr: 0.05 }, { n: 10, thr: 0.05 }]);
    const n = c.n;
    const total = Math.pow(2, n);
    const breachCount = (lim) => Array.from({ length: n + 1 }, (_, b) => b).filter((b) => Math.abs(n - 2 * b) > lim).reduce((s, b) => s + choose(n, b), 0);
    const limits = [2, 4, 6];
    const best = limits.find((lim) => breachCount(lim) / total < c.thr);
    const thr = pct(c.thr, 0);
    const line = (lim) => (breachCount(lim) === 0 ? T`\(0\)` : T`\(\tfrac{${breachCount(lim)}}{${total}} \approx ${tex(breachCount(lim) / total, 3)}\)`);
    return {
      type: 'choice',
      prompt: L(T`<p>Du startest flach und beobachtest die nächsten ${n} Marktorders. Im vereinfachten Modell ist jede wie bei einer fairen Münze ein Kauf oder ein Verkauf und handelt ein Lot mit dir: Ein Kauf trifft deinen Ask (du verkaufst), ein Verkauf deinen Bid (du kaufst). Nach diesen ${n} Orders sollst du nur mit weniger als ${thr} Wahrscheinlichkeit mehr Lots long oder short sein, als dein Inventarlimit erlaubt. Welches ist das kleinste Limit, das reicht?</p>`,
        T`<p>You start flat and watch the next ${n} market orders. In a simplified model, each one is a buy or a sell like a fair coin toss and trades one lot with you: a buy hits your ask (you sell), a sell hits your bid (you buy). The chance that after these ${n} orders you are more lots long or short than your inventory limit allows should be below ${thr}. Which is the smallest limit that is enough?</p>`),
      options: limits.map((lim) => ({
        value: 'L' + lim,
        label: L(T`\(\pm ${lim}\) Lots`, T`\(\pm ${lim}\) lots`),
        why: lim < best
          ? L(T`Überschritten in ${line(lim)} der Fälle – zu oft.`, T`Exceeded in ${line(lim)} of cases – too often.`)
          : lim > best
            ? L(T`Das reicht, ist aber nicht das kleinste: \(\pm ${best}\) reicht schon.`, T`That is enough, but not the smallest: \(\pm ${best}\) is already enough.`)
            : L(T`Überschritten nur in ${line(lim)} der Fälle.`, T`Exceeded in only ${line(lim)} of cases.`)
      })),
      answer: 'L' + best,
      hints: [
        L(T`Mit \(b\) Käufen und \(${n} - b\) Verkäufen ist dein Inventar \((${n} - b) - b = ${n} - 2b\).`, T`With \(b\) buys and \(${n} - b\) sells your inventory is \((${n} - b) - b = ${n} - 2b\).`),
        L(T`Zähle die Folgen mit \(|${n} - 2b| > L\) über Binomialkoeffizienten und teile durch \(2^{${n}} = ${total}\).`, T`Count the sequences with \(|${n} - 2b| > L\) using binomial coefficients and divide by \(2^{${n}} = ${total}\).`)
      ],
      solution: L(T`Überschritten wird \(\pm 2\) in ${line(2)}, \(\pm 4\) in ${line(4)} und \(\pm 6\) in ${line(6)} der Fälle. Das kleinste Limit unter ${thr} ist \(\pm ${best}\) Lots.`,
        T`\(\pm 2\) is exceeded in ${line(2)}, \(\pm 4\) in ${line(4)} and \(\pm 6\) in ${line(6)} of cases. The smallest limit below ${thr} is \(\pm ${best}\) lots.`)
    };
  }

  SL.registerBridge(AREA, 6, {
    title: L('Wie einseitig wird dein Orderflow?', 'How one-sided will your order flow be?'),
    summary: L('Abzählen, wie viele Folgen von Käufen und Verkäufen es gibt, sagt dir, wie wahrscheinlich ein Ungleichgewicht im Orderflow ist – und damit ein Inventaraufbau.',
      'Counting sequences of buys and sells tells you how likely an imbalance in your order flow is – and with it a build-up of inventory.'),
    situation: L(T`<p>Du startest flach und beobachtest die nächsten 6 Marktorders; jede ist ein Kauf oder ein Verkauf. Ein Kauf trifft deinen Ask, du verkaufst; ein Verkauf trifft deinen Bid, du kaufst. Sind 4 der 6 Orders Käufe und handelt jede ein Lot mit dir, bist du am Ende 2 Lots short. Wie wahrscheinlich ist das?</p>`,
      T`<p>You start flat and watch the next 6 market orders; each one is a buy or a sell. A buy hits your ask, so you sell; a sell hits your bid, so you buy. If 4 of the 6 are buys and each trades one lot with you, you end up 2 lots short. How likely is that?</p>`),
    contributes: L(T`<p>Es zählt nur, an welchen Stellen die 4 Käufe stehen: \(\binom{6}{4} = 15\) der \(2^6 = 64\) Kauf-Verkauf-Folgen haben genau 4 Käufe. Sind Kauf und Verkauf im vereinfachten Modell gleich wahrscheinlich wie bei einer fairen Münze, dann gilt \[P(\text{4 Käufe}) = \frac{\binom{6}{4}}{2^6} = \frac{15}{64} \approx ${tex(15 / 64, 3)}.\] Aus Abzählen wird Wahrscheinlichkeit.</p>`,
      T`<p>Only the positions of the 4 buys matter: \(\binom{6}{4} = 15\) of the \(2^6 = 64\) buy-sell sequences have exactly 4 buys. If, in a simplified model, buys and sells are equally likely like a fair coin, then \[P(\text{4 buys}) = \frac{\binom{6}{4}}{2^6} = \frac{15}{64} \approx ${tex(15 / 64, 3)}.\] Counting turns into probability.</p>`),
    later: L(T`<p>Wahrscheinlichkeit 5 macht aus \(\binom{n}{k}\) die Binomialverteilung, etwa für die Zahl deiner gefüllten Quotes. In Prozesse 6 springt dein Inventar mit jedem Fill um \(\pm 1\) – eine Irrfahrt, deren Wege Binomialkoeffizienten zählen. Das führt zum Inventarrisiko in Prozesse 8.</p>`,
      T`<p>Probability 5 turns \(\binom{n}{k}\) into the binomial distribution, for example for the number of your quotes that get filled. In Processes 6 your inventory moves by \(\pm 1\) with every fill – a random walk whose paths are counted by binomial coefficients. This leads to the inventory risk in Processes 8.</p>`),
    tasks: [mmWhichFilled, mmBuyCount, mmInventoryLimit]
  });
})(window.SL = window.SL || {});
