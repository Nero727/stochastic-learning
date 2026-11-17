/* Stochastische Prozesse, Level 7: Brownsche Bewegung. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'prozesse';
  const NS = 'http://www.w3.org/2000/svg';

  // Counts are exact: no relative tolerance.
  const INT = { abs: 0.01, rel: 0 };

  // ---------- Numbers ----------

  // Complementary error function (Numerical Recipes, relative error below 1.2e-7).
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  // Standard normal distribution function.
  const Phi = (z) => 0.5 * erfc(-z / Math.SQRT2);
  // The four-digit value of Φ(z) that learners are given; answers are computed from it.
  const PHI = (z) => Math.round(Phi(z) * 1e4) / 1e4;
  // Three significant digits, as numbers are shown in explanations.
  const p3 = (x) => Number(x.toPrecision(3));
  const t3 = (x) => tex(p3(x), 8);
  const n3 = (x) => num(p3(x), 8);
  const normalPdf = (x, v) => Math.exp(-x * x / (2 * v)) / Math.sqrt(2 * Math.PI * v);

  const P025 = PHI(0.25);
  const P05 = PHI(0.5);
  const P1 = PHI(1);
  const P15 = PHI(1.5);
  const P2 = PHI(2);
  // Median of the hitting time of level 1: 2(1 − Φ(1/√t)) = 1/2.
  const Q75 = S.normalQuantile(0.75);
  const MED1 = 1 / (Q75 * Q75);

  // A power for TeX; decimal bases get brackets, e.g. (0{,}5)^{2}.
  const pw = (x, k) => (Number.isInteger(x) ? tex(x) : '(' + tex(x) + ')') + '^{' + k + '}';
  // TeX label for an option or scaffold button.
  const texLabel = (x, d) => '\\(' + tex(x, d) + '\\)';

  // A typical slip is only worth a message if it clearly differs from the answer and from earlier slips.
  function addMistake(list, value, answer, message) {
    const far = (v) => Math.abs(value - v) > 0.02 * Math.abs(v) + 1e-9;
    if (Number.isFinite(value) && far(answer) && list.every((m) => far(m.value))) list.push({ value, message });
    return list;
  }

  // ---------- Chart helpers ----------

  function svgNode(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }

  // The clipped group of an SL.Chart that holds bars and curves.
  const plotLayer = (chart) => chart.svg.querySelector('g[clip-path]');

  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  function curve(f, a, b, n) {
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((b - a) * i) / n;
      pts.push([x, f(x)]);
    }
    return pts;
  }

  // A polyline with its own width and opacity, so that many paths stay readable.
  function thinLine(chart, pts, cls, width, opacity, dash) {
    if (!pts.length) return;
    let d = '';
    for (let i = 0; i < pts.length; i += 1) d += (i ? 'L' : 'M') + chart.px(pts[i][0]).toFixed(1) + ' ' + chart.py(pts[i][1]).toFixed(1);
    let style = 'stroke-width:' + width;
    if (opacity) style += ';stroke-opacity:' + opacity;
    if (dash) style += ';stroke-dasharray:' + dash;
    plotLayer(chart).appendChild(svgNode('path', { class: 'line ' + cls, d, style }));
  }

  // A light box behind the curves, between x0 … x1 and y0 … y1 (data units).
  function shadeBox(chart, x0, x1, y0, y1, cls) {
    const layer = plotLayer(chart);
    layer.insertBefore(svgNode('rect', {
      class: 'bar ' + cls,
      x: chart.px(x0).toFixed(1),
      y: chart.py(y1).toFixed(1),
      width: Math.max(0, chart.px(x1) - chart.px(x0)).toFixed(1),
      height: Math.max(0, chart.py(y0) - chart.py(y1)).toFixed(1),
      style: 'fill-opacity:0.14;stroke:var(--c);stroke-width:1.2'
    }), layer.firstChild);
  }

  function simButtons(...buttons) {
    return h('div', { class: 'sim-buttons' }, buttons);
  }

  // ---------- Lesson 1 widgets ----------

  const WALK_NS = [4, 16, 64, 256, 1024];
  const WALK_PATHS = 5;

  // Five random walks on [0, 1]; Δt is quartered by the main button, the step size is ±1, ±√Δt or ±Δt.
  function scaledWalk(el, api) {
    let level = 0;
    let mode = 'sqrt';
    let coins = null;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });

    function newCoins() {
      coins = new Int8Array(WALK_NS[level] * WALK_PATHS);
      for (let i = 0; i < coins.length; i += 1) coins[i] = api.rng.uniform() < 0.5 ? 1 : -1;
    }

    const finer = SL.ui.button(L('Feiner: Δt ÷ 4', 'Finer: Δt ÷ 4'), () => {
      level = level + 1 < WALK_NS.length ? level + 1 : 0;
      newCoins();
      draw();
      if (level >= 3) api.done();
    }, 'btn-primary');
    const fresh = SL.ui.button(L('Neue Pfade', 'New paths'), () => { newCoins(); draw(); });
    const seg = SL.ui.segmented({
      label: L('Schrittgröße', 'Step size'),
      options: [{ value: 'one', label: '±1' }, { value: 'sqrt', label: '±√Δt' }, { value: 'dt', label: '±Δt' }],
      value: mode,
      onChange: (v) => { mode = v; draw(); }
    });
    el.append(simButtons(finer, fresh), seg.el, box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: L('5 Irrfahrten', '5 random walks') },
        { cls: 'c-theory is-line', label: L('±√t: eine Standardabweichung', '±√t: one standard deviation') }
      ]),
      stats);

    function draw() {
      const n = WALK_NS[level];
      const dt = 1 / n;
      const step = mode === 'one' ? 1 : mode === 'sqrt' ? Math.sqrt(dt) : dt;
      clear(box);
      const chart = SL.Chart(box, {
        x: [0, 1], y: [-3, 3], height: 210, xLabel: L('Zeit t', 'time t'),
        xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-3, -2, -1, 0, 1, 2, 3]
      });
      chart.line(curve(Math.sqrt, 0, 1, 80), { cls: 'c-theory' });
      chart.line(curve((t) => -Math.sqrt(t), 0, 1, 80), { cls: 'c-theory' });
      for (let p = 0; p < WALK_PATHS; p += 1) {
        const pts = [[0, 0]];
        let w = 0;
        for (let i = 0; i < n; i += 1) {
          w += step * coins[p * n + i];
          pts.push([(i + 1) * dt, w]);
        }
        thinLine(chart, pts, 'c-emp', 1.4, 0.8);
      }
      finer.textContent = level + 1 < WALK_NS.length ? L('Feiner: Δt ÷ 4', 'Finer: Δt ÷ 4') : L('Von vorn: Δt = 1/4', 'Start again: Δt = 1/4');
      stats.textContent = 'Δt = 1/' + n + '; ' + n + L(' Schritte bis t = 1; Schritt ±', ' steps up to t = 1; step ±') + num(step, 4) +
        L('; Standardabweichung bei t = 1: ', '; standard deviation at t = 1: ') + num(Math.sqrt(n) * step, 3);
    }
    newCoins();
    draw();
  }

  const ZOOM_STEPS = 1024;
  const ZOOM_MAX = 6;

  // A Brownian path; each zoom shows the middle quarter of the time window, refined by Brownian midpoints.
  function zoomPath(el, api) {
    let view = null;
    let next = null;
    let zooms = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });

    function freshView() {
      const w = new Float64Array(ZOOM_STEPS + 1);
      const sd = Math.sqrt(1 / ZOOM_STEPS);
      for (let i = 1; i <= ZOOM_STEPS; i += 1) w[i] = w[i - 1] + sd * api.rng.normal();
      return withRange({ a: 0, len: 1, w });
    }

    // The middle quarter, refined twice: between two known points the midpoint is N(average, gap/4).
    function zoomed(cur) {
      let w = cur.w.slice((3 * ZOOM_STEPS) / 8, (5 * ZOOM_STEPS) / 8 + 1);
      let gap = cur.len / ZOOM_STEPS;
      for (let r = 0; r < 2; r += 1) {
        const out = new Float64Array(2 * (w.length - 1) + 1);
        const sd = Math.sqrt(gap) / 2;
        for (let i = 0; i < w.length - 1; i += 1) {
          out[2 * i] = w[i];
          out[2 * i + 1] = (w[i] + w[i + 1]) / 2 + sd * api.rng.normal();
        }
        out[out.length - 1] = w[w.length - 1];
        w = out;
        gap /= 2;
      }
      return withRange({ a: cur.a + (3 * cur.len) / 8, len: cur.len / 4, w });
    }

    // The picture height is 2 · 1.6 · √(window length), unless the path needs more room.
    function withRange(v) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < v.w.length; i += 1) {
        lo = Math.min(lo, v.w[i]);
        hi = Math.max(hi, v.w[i]);
      }
      const half = Math.max(1.6 * Math.sqrt(v.len), 0.55 * (hi - lo));
      v.y = [(lo + hi) / 2 - half, (lo + hi) / 2 + half];
      return v;
    }

    function restart() {
      view = freshView();
      next = zoomed(view);
      zooms = 0;
      draw();
    }

    const zoomBtn = SL.ui.button(L('Hineinzoomen (Zeit ÷ 4)', 'Zoom in (time ÷ 4)'), () => {
      if (zooms >= ZOOM_MAX) {
        restart();
        return;
      }
      view = next;
      next = zoomed(view);
      zooms += 1;
      draw();
      if (zooms >= 3) api.done();
    }, 'btn-primary');
    const freshBtn = SL.ui.button(L('Neuer Pfad', 'New path'), restart);
    el.append(simButtons(zoomBtn, freshBtn), box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: L('Pfad', 'path') },
        { cls: 'c-theory', label: L('Ausschnitt des nächsten Zooms', 'window of the next zoom') }
      ]),
      stats);

    function draw() {
      clear(box);
      const pts = [];
      const dt = view.len / ZOOM_STEPS;
      for (let i = 0; i < view.w.length; i += 1) pts.push([view.a + i * dt, view.w[i]]);
      const chart = SL.Chart(box, { x: [view.a, view.a + view.len], y: view.y, height: 210, xLabel: L('Zeit t', 'time t') });
      if (zooms < ZOOM_MAX) shadeBox(chart, next.a, next.a + next.len, next.y[0], next.y[1], 'c-theory');
      thinLine(chart, pts, 'c-emp', 1.3);
      zoomBtn.textContent = zooms < ZOOM_MAX ? L('Hineinzoomen (Zeit ÷ 4)', 'Zoom in (time ÷ 4)') : L('Von vorn', 'Start again');
      const len = zooms ? '1/' + Math.pow(4, zooms) : '1';
      stats.textContent = L('Zoom ' + zooms + '; Zeitfenster der Länge ' + len + '; Bildhöhe ' + num(view.y[1] - view.y[0], 4),
        'zoom ' + zooms + '; time window of length ' + len + '; picture height ' + num(view.y[1] - view.y[0], 4));
    }
    restart();
  }

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'sp7-grenzwert',
    area: AREA,
    level: 7,
    order: 1,
    title: L('Von der Irrfahrt zur Brownschen Bewegung', 'From random walk to Brownian motion'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Kurschart über einen Handelstag sieht zackig aus. Du zoomst hinein: erst auf eine Stunde, dann auf eine Minute. Was erwartest du?</p>',
          '<p>A price chart over one trading day looks jagged. You zoom in: first to one hour, then to one minute. What do you expect?</p>'),
        options: [
          { value: 'smooth', label: L('Die Kurve wird glatt, fast eine gerade Linie', 'The curve becomes smooth, almost a straight line'), why: L('So verhalten sich glatte Funktionen (Werkzeuge 4): Nah genug herangezoomt sehen sie aus wie ihre Tangente. Ob Preise das auch tun, prüfen wir.', 'That is how smooth functions behave (Toolkit 4): zoomed in far enough, they look like their tangent. Whether prices do too, we’ll check.') },
          { value: 'jagged', label: L('Sie bleibt genauso zackig', 'It stays just as jagged'), why: L('Ein mutiger Tipp – gleich baust du ein Modell, in dem genau das passiert.', 'A bold guess – you’re about to build a model in which exactly that happens.') },
          { value: 'flat', label: L('Sie wird flach – in einer Minute passiert kaum etwas', 'It turns flat – hardly anything happens in a minute'), why: L('Die Bewegungen werden kleiner, ja. Aber auch im Verhältnis zum kleineren Ausschnitt? Das klären wir.', 'The moves get smaller, yes. But also relative to the smaller window? Let’s find out.') }
        ],
        explain: L('<p>Wir bauen ein Modell für solche Pfade aus der Irrfahrt von Level 6 – und kommen am Ende auf diese Frage zurück.</p>',
          '<p>We’ll build a model for such paths from the random walk of Level 6 – and come back to this question at the end.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Erinnerung an Level 6: Die einfache Irrfahrt macht in jedem Schritt \(+1\) oder \(-1\), je mit Wahrscheinlichkeit \(\tfrac12\). Nach \(n\) Schritten hat sie den Erwartungswert 0 und die Varianz \(n\). Wie groß ist ihre Standardabweichung nach 100 Schritten?</p>`,
          T`<p>A reminder from Level 6: the simple random walk makes a step of \(+1\) or \(-1\), each with probability \(\tfrac12\). After \(n\) steps it has expected value 0 and variance \(n\). What is its standard deviation after 100 steps?</p>`),
        options: [
          { value: 100, label: '100', why: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: 10, label: '10' },
          { value: 50, label: '50', why: L('Die Streuung wächst nicht linear mit n, sondern wie √n.', 'The spread does not grow linearly with n but like √n.') }
        ],
        answer: 10,
        layout: 'grid',
        explain: L(T`<p>\(\sqrt{100} = 10\). Die typische Entfernung vom Start wächst wie \(\sqrt n\) – viel langsamer als die Zahl der Schritte.</p>`,
          T`<p>\(\sqrt{100} = 10\). The typical distance from the start grows like \(\sqrt n\) – much more slowly than the number of steps.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt werden die Schritte schneller: Statt eines Schritts pro Zeiteinheit kommt alle \(\Delta t = 0{,}01\) Zeiteinheiten einer. Wie viele Schritte sind es bis zur Zeit \(t = 1\)?</p>`,
          T`<p>Now the steps come faster: instead of one step per time unit, there is one every \(\Delta t = 0.01\) time units. How many steps are there up to time \(t = 1\)?</p>`),
        answer: 100,
        tol: INT,
        percentHint: false,
        hint: L('Wie oft passt 0,01 in 1?', 'How many times does 0.01 fit into 1?'),
        mistakes: [{ value: 0.01, message: L('Das ist die Dauer eines Schritts. Gefragt ist, wie oft sie in 1 passt.', 'That is the duration of one step. The question is how many times it fits into 1.') }],
        explain: L(T`<p>\(1/0{,}01 = 100\) Schritte. Allgemein sind es bis zur Zeit \(t\) genau \(t/\Delta t\) Schritte.</p>`,
          T`<p>\(1/0.01 = 100\) steps. In general there are \(t/\Delta t\) steps up to time \(t\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Hier laufen 5 Irrfahrten bis zur Zeit 1. „Feiner“ viertelt \(\Delta t\): viermal so viele Schritte. Probiere bei mehreren \(\Delta t\) alle drei Schrittgrößen aus: \(\pm 1\), \(\pm\sqrt{\Delta t}\) und \(\pm\Delta t\). Verfeinere mindestens bis \(\Delta t = 1/256\).</p>`,
          T`<p>Here 5 random walks run up to time 1. “Finer” quarters \(\Delta t\): four times as many steps. At several values of \(\Delta t\), try all three step sizes: \(\pm 1\), \(\pm\sqrt{\Delta t}\) and \(\pm\Delta t\). Refine at least down to \(\Delta t = 1/256\).</p>`),
        widget: scaledWalk,
        explain: L('<p>Mit ±1 schießen die Pfade aus dem Bild, mit ±Δt werden sie flach. Mit ±√Δt werden sie zackiger, bleiben aber im selben Band.</p>',
          '<p>With ±1 the paths shoot out of the picture, with ±Δt they go flat. With ±√Δt they get more jagged but stay in the same band.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Irrfahrten bis zur Zeit \(t = 1\), Start bei 0: alle \(\Delta t\) Zeiteinheiten ein unabhängiger Schritt nach oben oder unten, je mit Wahrscheinlichkeit \(\tfrac12\), also \(1/\Delta t\) Schritte; „Verfeinern“ heißt, \(\Delta t\) immer kleiner zu machen.`,
          T`Random walks up to time \(t = 1\), starting at 0: every \(\Delta t\) time units one independent step up or down, each with probability \(\tfrac12\), so \(1/\Delta t\) steps; “refining” means making \(\Delta t\) smaller and smaller.`),
        body: L('<p>Welche Schrittgröße liefert ein Bild, das beim Verfeinern weder explodiert noch flach wird?</p>',
          '<p>Which step size gives a picture that neither explodes nor goes flat as you refine?</p>'),
        options: [
          { value: 'one', label: T`\(\pm 1\)`, why: L('Mit ±1 wächst die Standardabweichung bei t = 1 wie √n – die Pfade verlassen das Bild.', 'With ±1 the standard deviation at t = 1 grows like √n – the paths leave the picture.') },
          { value: 'sqrt', label: T`\(\pm\sqrt{\Delta t}\)` },
          { value: 'dt', label: T`\(\pm\Delta t\)`, why: L('Mit ±Δt schrumpft die Standardabweichung bei t = 1 wie 1/√n – die Pfade werden flach.', 'With ±Δt the standard deviation at t = 1 shrinks like 1/√n – the paths go flat.') }
        ],
        answer: 'sqrt',
        layout: 'grid',
        explain: L(T`<p>Nur \(\pm\sqrt{\Delta t}\). Als Nächstes rechnest du nach, warum.</p>`, T`<p>Only \(\pm\sqrt{\Delta t}\). Next you’ll work out why.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Bei \(\Delta t = 0{,}01\) gibt es bis \(t = 1\) genau 100 Schritte, jeder \(\pm h\). Die Schritte sind unabhängig, ihre Varianzen addieren sich. Welches \(h\) macht die Varianz bei \(t = 1\) genau 1?</p>`,
          T`<p>With \(\Delta t = 0.01\) there are exactly 100 steps up to \(t = 1\), each \(\pm h\). The steps are independent, so their variances add up. Which \(h\) makes the variance at \(t = 1\) exactly 1?</p>`),
        options: [
          { value: 0.01, label: L(T`\(h = 0{,}01\)`, T`\(h = 0.01\)`), why: L(T`Dann ist die Varianz \(100 \cdot 0{,}01^2 = 0{,}01\) – viel zu klein.`, T`Then the variance is \(100 \cdot 0.01^2 = 0.01\) – far too small.`) },
          { value: 0.1, label: L(T`\(h = 0{,}1\)`, T`\(h = 0.1\)`) },
          { value: 1, label: T`\(h = 1\)`, why: L(T`Dann ist die Varianz \(100 \cdot 1^2 = 100\).`, T`Then the variance is \(100 \cdot 1^2 = 100\).`) }
        ],
        answer: 0.1,
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Ein einzelner Schritt ist \(+h\) oder \(-h\), je mit Wahrscheinlichkeit \(\tfrac12\). Welche Varianz hat er?</p>`,
            T`<p>A single step is \(+h\) or \(-h\), each with probability \(\tfrac12\). What is its variance?</p>`),
          options: [{ value: 'h', label: T`\(h\)` }, { value: 'h2', label: T`\(h^2\)` }, { value: '2h', label: T`\(2h\)` }],
          answer: 'h2',
          explain: L(T`Mittelwert 0, Quadrat immer \(h^2\): Varianz \(h^2\). 100 Schritte ergeben zusammen \(100\,h^2\).`, T`Mean 0, square always \(h^2\): variance \(h^2\). 100 steps give \(100\,h^2\) together.`)
        },
        explain: L(T`<p>\(100\,h^2 = 1\) ergibt \(h^2 = 0{,}01 = \Delta t\), also \(h = 0{,}1 = \sqrt{\Delta t}\).</p>`,
          T`<p>\(100\,h^2 = 1\) gives \(h^2 = 0.01 = \Delta t\), so \(h = 0.1 = \sqrt{\Delta t}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Allgemein ergeben \(t/\Delta t\) Schritte mit Varianz \(h^2\) zusammen \((t/\Delta t) \cdot h^2\). Mit \(h = \sqrt{\Delta t}\) kommt genau \(t\) heraus – für jedes \(\Delta t\). Wie groß ist ein Schritt bei \(\Delta t = 0{,}0025\)?</p>`,
          T`<p>In general, \(t/\Delta t\) steps with variance \(h^2\) give \((t/\Delta t) \cdot h^2\) together. With \(h = \sqrt{\Delta t}\) the result is exactly \(t\) – for every \(\Delta t\). How large is a step at \(\Delta t = 0.0025\)?</p>`),
        answer: 0.05,
        percentHint: false,
        mistakes: [
          { value: 0.0025, message: L('Das ist Δt selbst. Die Schrittgröße ist die Wurzel daraus.', 'That is Δt itself. The step size is its square root.') },
          { value: 0.5, message: L('0,5 ist die Wurzel aus 0,25. Zähle die Nachkommastellen von 0,0025 noch einmal.', '0.5 is the square root of 0.25. Count the decimal places of 0.0025 again.') }
        ],
        scaffold: {
          body: L(T`<p>Schreibe \(0{,}0025 = \tfrac{25}{10\,000}\). Was ist \(\sqrt{10\,000}\)?</p>`, T`<p>Write \(0.0025 = \tfrac{25}{10\,000}\). What is \(\sqrt{10\,000}\)?</p>`),
          options: [{ value: 100, label: '100' }, { value: 1000, label: '1000' }, { value: 5000, label: '5000' }],
          answer: 100,
          explain: L(T`Also \(\sqrt{0{,}0025} = \tfrac{\sqrt{25}}{100} = \tfrac{5}{100}\).`, T`So \(\sqrt{0.0025} = \tfrac{\sqrt{25}}{100} = \tfrac{5}{100}\).`)
        },
        explain: L(T`<p>\(\sqrt{0{,}0025} = 0{,}05\). Ein viermal kleineres \(\Delta t\) als 0,01 heißt also halb so große Schritte.</p>`,
          T`<p>\(\sqrt{0.0025} = 0.05\). So a \(\Delta t\) four times smaller than 0.01 means steps half as large.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Irrfahrt mit Start bei 0: alle \(\Delta t\) Zeiteinheiten ein unabhängiger Schritt, je mit Wahrscheinlichkeit \(\tfrac12\) nach oben oder unten.`,
          T`Random walk starting at 0: every \(\Delta t\) time units one independent step, up or down with probability \(\tfrac12\) each.`),
        body: L(T`<p>Mit Schritten \(\pm\sqrt{\Delta t}\): Welche Varianz hat die Position zur Zeit \(t = 4\) – egal, wie klein \(\Delta t\) ist?</p>`,
          T`<p>With steps of \(\pm\sqrt{\Delta t}\): what is the variance of the position at time \(t = 4\) – however small \(\Delta t\) is?</p>`),
        options: [
          { value: 4, label: '4' },
          { value: 2, label: '2', why: L('Das ist die Standardabweichung √4.', 'That is the standard deviation √4.') },
          { value: 16, label: '16', why: L('Die Varianz wächst linear mit der Zeit, nicht quadratisch.', 'The variance grows linearly with time, not quadratically.') }
        ],
        answer: 4,
        layout: 'grid',
        explain: L(T`<p>\((4/\Delta t) \cdot \Delta t = 4\). Für \(\Delta t \to 0\) wird die Irrfahrt zur <strong>Brownschen Bewegung</strong> \(W_t\): Sie startet bei \(W_0 = 0\), ihr Pfad ist stetig, und nach dem zentralen Grenzwertsatz ist \(W_t \sim N(0, t)\) – normalverteilt mit Varianz \(t\) und Standardabweichung \(\sqrt t\).</p>`,
          T`<p>\((4/\Delta t) \cdot \Delta t = 4\). As \(\Delta t \to 0\) the random walk becomes <strong>Brownian motion</strong> \(W_t\): it starts at \(W_0 = 0\), its path is continuous, and by the central limit theorem \(W_t \sim N(0, t)\) – normal with variance \(t\) and standard deviation \(\sqrt t\).</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Zurück zur Frage vom Anfang. Hier ist ein Pfad der Brownschen Bewegung. Jeder Zoom zeigt den orangen Kasten: ein Viertel des Zeitfensters. Zoome mindestens dreimal hinein und achte auf die Achsen.</p>',
          '<p>Back to the question from the start. Here is a path of Brownian motion. Each zoom shows the orange box: a quarter of the time window. Zoom in at least three times and watch the axes.</p>'),
        widget: zoomPath,
        explain: L('<p>Nach jedem Zoom sieht der Pfad gleich zackig aus. Eine glatte Kurve würde beim Hineinzoomen zur Geraden – ein Brownscher Pfad nie. Er hat an keiner Stelle eine Steigung.</p>',
          '<p>After every zoom the path looks just as jagged. A smooth curve would turn into a straight line as you zoom in – a Brownian path never does. It has no slope anywhere.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Gezoomt wird in einen Pfad der Brownschen Bewegung \(W_t\); der Kasten ist der Ausschnitt, den der nächste Zoom bildfüllend zeigt.`,
          T`The zoom goes into a path of Brownian motion \(W_t\); the box is the window that the next zoom shows filling the whole picture.`),
        body: L('<p>Bei jedem Zoom schrumpft das Zeitfenster auf ein Viertel. Auf welchen Anteil schrumpft die Höhe des Kastens, damit der Pfad danach gleich aussieht?</p>',
          '<p>With every zoom the time window shrinks to a quarter. To what fraction does the height of the box shrink so that the path looks the same afterwards?</p>'),
        options: [
          { value: 'half', label: L('Auf die Hälfte', 'To a half') },
          { value: 'quarter', label: L('Auf ein Viertel', 'To a quarter'), why: L('Dann würden die Ausschläge nach jedem Zoom doppelt so hoch wirken. Über eine Zeitspanne L schwankt W um etwa √L, nicht um L.', 'Then the swings would look twice as tall after every zoom. Over a time span L, W varies by about √L, not by L.') },
          { value: 'sixteenth', label: L('Auf ein Sechzehntel', 'To a sixteenth'), why: L('Das wäre der Zeitfaktor zum Quadrat – die Höhe folgt aber der Wurzel.', 'That would be the time factor squared – but the height follows the square root.') }
        ],
        answer: 'half',
        scaffold: {
          body: L(T`<p>Über ein Zeitfenster der Länge \(L\) schwankt \(W\) typischerweise um \(\sqrt L\). Was ist \(\sqrt{L/4}\)?</p>`,
            T`<p>Over a time window of length \(L\), \(W\) typically varies by \(\sqrt L\). What is \(\sqrt{L/4}\)?</p>`),
          options: [{ value: 'a', label: T`\(\tfrac12\sqrt L\)` }, { value: 'b', label: T`\(\tfrac14\sqrt L\)` }, { value: 'c', label: T`\(\tfrac1{16}\sqrt L\)` }],
          answer: 'a',
          explain: L(T`\(\sqrt{L/4} = \sqrt L/\sqrt 4 = \tfrac12\sqrt L\).`, T`\(\sqrt{L/4} = \sqrt L/\sqrt 4 = \tfrac12\sqrt L\).`)
        },
        explain: L(T`<p>Zeit \(\times\tfrac14\), Höhe \(\times\tfrac12 = \sqrt{\tfrac14}\). Weil das Bild danach gleich aussieht, nennt man die Brownsche Bewegung <strong>selbstähnlich</strong>.</p>`,
          T`<p>Time \(\times\tfrac14\), height \(\times\tfrac12 = \sqrt{\tfrac14}\). Because the picture looks the same afterwards, Brownian motion is called <strong>self-similar</strong>.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Modell für den Mittelkurs soll sich in Schritten \(\pm h\) bewegen, einer alle \(\Delta t = 0{,}01\) Sekunden. Nach einer Sekunde soll die Standardabweichung 2 Cent sein. Wie groß muss \(h\) sein?</p>`,
          T`<p>A model of the mid-price should move in steps of \(\pm h\), one every \(\Delta t = 0.01\) seconds. After one second the standard deviation should be 2 cents. How large must \(h\) be?</p>`),
        answer: 0.2,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 0.1, message: L('Mit h = √Δt = 0,1 wäre die Standardabweichung nach einer Sekunde 1 Cent, nicht 2.', 'With h = √Δt = 0.1 the standard deviation after one second would be 1 cent, not 2.') },
          { value: 0.02, message: L('h wächst mit √Δt, nicht mit Δt.', 'h grows with √Δt, not with Δt.') },
          { value: 0.04, message: L('Das ist h², die Varianz eines Schritts. Zieh die Wurzel.', 'That is h², the variance of one step. Take the square root.') }
        ],
        explain: L(T`<p>100 Schritte pro Sekunde mit Varianz \(h^2\): \(100\,h^2 = 2^2 = 4\), also \(h^2 = 0{,}04\) und \(h = 0{,}2\) Cent. Allgemein ist \(h = \sigma\sqrt{\Delta t}\).</p>`,
          T`<p>100 steps per second with variance \(h^2\): \(100\,h^2 = 2^2 = 4\), so \(h^2 = 0.04\) and \(h = 0.2\) cents. In general \(h = \sigma\sqrt{\Delta t}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist die Standardabweichung von \(W_{0{,}25}\), der Brownschen Bewegung zur Zeit \(t = 0{,}25\)?</p>`,
          T`<p>What is the standard deviation of \(W_{0.25}\), Brownian motion at time \(t = 0.25\)?</p>`),
        answer: 0.5,
        percentHint: false,
        mistakes: [
          { value: 0.25, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: 0.0625, message: L('Das ist 0,25². Die Varianz ist t selbst.', 'That is 0.25². The variance is t itself.') }
        ],
        explain: L(T`<p>\(W_{0{,}25} \sim N(0;\ 0{,}25)\), Standardabweichung \(\sqrt{0{,}25} = 0{,}5\). Für \(t \lt 1\) ist die Standardabweichung größer als die Varianz.</p>`,
          T`<p>\(W_{0.25} \sim N(0, 0.25)\), standard deviation \(\sqrt{0.25} = 0.5\). For \(t \lt 1\) the standard deviation is larger than the variance.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 widget ----------

  const HIST_DT = 0.04;
  const HIST_STEPS = 100;
  const HIST_SHOWN = 20;
  const HIST_MAX = 10000;

  // Many paths on [0, 4]; the histogram of W_t at t = 1, 2 or 4 against the density of N(0, t).
  function endpointHistogram(el, api) {
    const vals = { 1: [], 2: [], 4: [] };
    const shown = [];
    let t = 1;
    const pathBox = h('div', { class: 'chart-wrap' });
    const histBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });

    function run(m) {
      const sd = Math.sqrt(HIST_DT);
      for (let k = 0; k < m && vals[4].length < HIST_MAX; k += 1) {
        let w = 0;
        const pts = shown.length < HIST_SHOWN ? [[0, 0]] : null;
        for (let i = 1; i <= HIST_STEPS; i += 1) {
          w += sd * api.rng.normal();
          if (pts) pts.push([i * HIST_DT, w]);
          if (i === 25) vals[1].push(w);
          if (i === 50) vals[2].push(w);
        }
        vals[4].push(w);
        if (pts) shown.push(pts);
      }
      draw();
      if (vals[4].length >= 1000) api.done();
    }

    const runBtn = SL.ui.button(L('500 Pfade simulieren', 'Simulate 500 paths'), () => run(500), 'btn-primary');
    const seg = SL.ui.segmented({
      label: L('Zeitpunkt', 'Time'),
      options: [1, 2, 4].map((v) => ({ value: v, label: 't = ' + v })),
      value: t,
      onChange: (v) => { t = v; draw(); }
    });
    el.append(simButtons(runBtn), seg.el, pathBox, histBox,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Werte zur Zeit t', 'values at time t') },
        { cls: 'c-theory is-line', label: L('Dichte von N(0, t)', 'density of N(0, t)') }
      ]),
      stats);

    function draw() {
      clear(pathBox);
      const top = SL.Chart(pathBox, { x: [0, 4], y: [-6, 6], height: 150, xTicks: [0, 1, 2, 3, 4], yTicks: [-6, -3, 0, 3, 6], xLabel: L('Zeit', 'time') });
      shown.forEach((pts) => thinLine(top, pts, 'c-emp', 1, 0.55));
      top.vline(t, { cls: 'c-theory', label: 't = ' + t });
      const xs = vals[t];
      const hist = S.histogram(xs, -6, 6, 24);
      const dens = hist.counts.map((c) => (xs.length ? c / (xs.length * hist.width) : 0));
      clear(histBox);
      SL.Chart(histBox, { x: [-6, 6], y: [0, 0.5], height: 170, xTicks: [-6, -4, -2, 0, 2, 4, 6], yTicks: [0, 0.1, 0.2, 0.3, 0.4, 0.5], xLabel: L('Wert zur Zeit t = ', 'value at time t = ') + t })
        .hist(hist.edges, dens, { cls: 'c-emp' })
        .line(curve((x) => normalPdf(x, t), -6, 6, 240), { cls: 'c-theory' });
      stats.textContent = xs.length > 1
        ? L(xs.length + ' Pfade; Standardabweichung der Werte bei t = ' + t + ': ' + num(S.sd(xs), 3) + ' (Theorie √' + t + ' = ' + num(Math.sqrt(t), 3) + ')',
          xs.length + ' paths; standard deviation of the values at t = ' + t + ': ' + num(S.sd(xs), 3) + ' (theory √' + t + ' = ' + num(Math.sqrt(t), 3) + ')')
        : L('Noch keine Pfade.', 'No paths yet.');
    }
    draw();
  }

  // ---------- Lesson 2 ----------

  const UP2 = 1 - P1;
  const BOTH2 = 2 * (1 - P1);
  const QUOTE_P = 1 - P15;

  SL.registerCardLesson({
    id: 'sp7-zuwaechse',
    area: AREA,
    level: 7,
    order: 2,
    title: L('Zuwächse und Skalierung', 'Increments and scaling'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Ein Mittelkurs bewegt sich wie eine Brownsche Bewegung: Abstand zum Start in Cent, Zeit in Minuten. Schätze: In welchem Anteil aller 4-Minuten-Fenster bewegt er sich um <strong>mehr als 2 Cent</strong>, nach oben oder unten?</p>',
          '<p>A mid-price moves like Brownian motion: distance from the start in cents, time in minutes. Estimate: in what share of all 4-minute windows does it move by <strong>more than 2 cents</strong>, up or down?</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. In dieser Lektion lernst du, es auszurechnen.',
            'Your estimate: <strong>' + v + '%</strong>. In this lesson you’ll learn to work it out.');
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Aus Lektion 1: \(W_t\) ist normalverteilt mit Erwartungswert 0 und Varianz \(t\). Welche Verteilung hat die Kursänderung nach 4 Minuten, \(W_4\)?</p>`,
          T`<p>From lesson 1: \(W_t\) is normal with expected value 0 and variance \(t\). Which distribution does the price change after 4 minutes, \(W_4\), have?</p>`),
        options: [
          { value: 'v4', label: T`\(N(0, 4)\)` },
          { value: 'v2', label: T`\(N(0, 2)\)`, why: L('Die 2 ist die Standardabweichung. In N(μ, σ²) steht die Varianz.', '2 is the standard deviation. N(μ, σ²) takes the variance.') },
          { value: 'v16', label: T`\(N(0, 16)\)`, why: L('Die Varianz wächst linear mit der Zeit: 4, nicht 4².', 'The variance grows linearly with time: 4, not 4².') }
        ],
        answer: 'v4',
        layout: 'grid',
        explain: L(T`<p>\(W_4 \sim N(0, 4)\), mit Standardabweichung \(\sqrt 4 = 2\) Cent.</p>`, T`<p>\(W_4 \sim N(0, 4)\), with standard deviation \(\sqrt 4 = 2\) cents.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Simuliere mindestens 1000 Pfade. Oben siehst du einige davon, unten das Histogramm aller Werte zur gewählten Zeit \(t\) – zusammen mit der Dichte von \(N(0, t)\). Vergleiche \(t = 1\) und \(t = 4\).</p>`,
          T`<p>Simulate at least 1000 paths. At the top you see some of them, below the histogram of all values at the chosen time \(t\) – together with the density of \(N(0, t)\). Compare \(t = 1\) and \(t = 4\).</p>`),
        widget: endpointHistogram,
        explain: L('<p>Das Histogramm passt zur Glocke N(0, t). Von t = 1 zu t = 4 wird es breiter und flacher.</p>',
          '<p>The histogram fits the bell N(0, t). From t = 1 to t = 4 it gets wider and flatter.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Histogramm der Werte \(W_t\) vieler simulierter Pfade der Brownschen Bewegung (Start bei 0) zur Zeit \(t\), zusammen mit der Dichte von \(N(0, t)\).`,
          T`Histogram of the values \(W_t\) of many simulated paths of Brownian motion (starting at 0) at time \(t\), together with the density of \(N(0, t)\).`),
        body: L('<p>Wie verändert sich die Breite des Histogramms von t = 1 zu t = 4?</p>', '<p>How does the width of the histogram change from t = 1 to t = 4?</p>'),
        options: [
          { value: 'double', label: L('Es wird etwa doppelt so breit', 'It gets about twice as wide') },
          { value: 'four', label: L('Es wird etwa viermal so breit', 'It gets about four times as wide'), why: L('Die Varianz vervierfacht sich – die Breite folgt aber der Standardabweichung √t.', 'The variance quadruples – but the width follows the standard deviation √t.') },
          { value: 'same', label: L('Es bleibt gleich breit, wird nur flacher', 'It stays equally wide, it just gets flatter'), why: L('Schau auf die Achse: Bei t = 4 reichen die Balken viel weiter nach außen.', 'Look at the axis: at t = 4 the bars reach much further out.') }
        ],
        answer: 'double',
        explain: L(T`<p>Die Standardabweichung wächst von \(\sqrt1 = 1\) auf \(\sqrt4 = 2\). Die Breite wächst wie \(\sqrt t\).</p>`,
          T`<p>The standard deviation grows from \(\sqrt1 = 1\) to \(\sqrt4 = 2\). The width grows like \(\sqrt t\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich steigt der Kurs in 4 Minuten um mehr als 2 Cent, also \(P(W_4 \gt 2)\)? Nutze \(\Phi(1) \approx ${tex(P1)}\).</p>`,
          T`<p>How likely is the price to rise by more than 2 cents in 4 minutes, that is \(P(W_4 \gt 2)\)? Use \(\Phi(1) \approx ${tex(P1)}\).</p>`),
        answer: UP2,
        answerText: '1 − ' + num(P1, 4) + ' ≈ ' + n3(UP2),
        mistakes: [
          { value: P1, message: L('Das ist P(W₄ ≤ 2), die Fläche links von 2.', 'That is P(W₄ ≤ 2), the area to the left of 2.') },
          { value: BOTH2, message: L('Das sind beide Ränder. Gefragt ist nur „nach oben“.', 'That is both tails. Only “up” is wanted.') }
        ],
        scaffold: {
          body: L(T`<p>Standardisiere: Welcher z-Wert gehört zu 2 Cent bei \(W_4 \sim N(0, 4)\)?</p>`, T`<p>Standardise: which z-value belongs to 2 cents for \(W_4 \sim N(0, 4)\)?</p>`),
          options: [
            { value: 1, label: '1' },
            { value: 0.5, label: texLabel(0.5), why: L('Du hast durch die Varianz 4 geteilt. Teile durch die Standardabweichung 2.', 'You divided by the variance 4. Divide by the standard deviation 2.') },
            { value: 2, label: '2', why: L('Teile noch durch die Standardabweichung 2.', 'You still need to divide by the standard deviation 2.') }
          ],
          answer: 1,
          explain: L(T`\(z = 2/\sqrt 4 = 1\), also \(P(W_4 \gt 2) = P(Z \gt 1)\).`, T`\(z = 2/\sqrt 4 = 1\), so \(P(W_4 \gt 2) = P(Z \gt 1)\).`)
        },
        explain: L(T`<p>\(z = \tfrac{2}{\sqrt 4} = 1\), also \(P(W_4 \gt 2) = 1 - \Phi(1) \approx ${t3(UP2)}\).</p>`,
          T`<p>\(z = \tfrac{2}{\sqrt 4} = 1\), so \(P(W_4 \gt 2) = 1 - \Phi(1) \approx ${t3(UP2)}\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Der Mittelkurs bewegt sich wie eine Brownsche Bewegung \(W_t\): Abstand zum Start in Cent, Zeit in Minuten; \(\Phi(1) \approx ${tex(P1)}\).`,
          T`The mid-price moves like Brownian motion \(W_t\): distance from the start in cents, time in minutes; \(\Phi(1) \approx ${tex(P1)}\).`),
        body: L('<p>Zurück zu deiner Schätzung: Wie wahrscheinlich bewegt sich der Kurs in 4 Minuten um mehr als 2 Cent, <strong>nach oben oder nach unten</strong>?</p>',
          '<p>Back to your estimate: how likely does the price move by more than 2 cents in 4 minutes, <strong>up or down</strong>?</p>'),
        answer: BOTH2,
        answerText: '2 · (1 − ' + num(P1, 4) + ') ≈ ' + n3(BOTH2),
        hint: L('Die Glocke ist symmetrisch: Unter −2 liegt genauso viel wie über 2.', 'The bell is symmetric: as much lies below −2 as above 2.'),
        mistakes: [
          { value: UP2, message: L('Das ist nur die Bewegung nach oben. Nach unten kommt wegen der Symmetrie gleich viel dazu.', 'That is only the move up. By symmetry, the move down adds the same again.') },
          { value: 2 * P1 - 1, message: L('Das ist der Anteil innerhalb von ±2 Cent.', 'That is the share within ±2 cents.') }
        ],
        explain: L(T`<p>\(2\,(1 - \Phi(1)) \approx ${t3(BOTH2)}\) – fast jedes dritte 4-Minuten-Fenster. Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(2\,(1 - \Phi(1)) \approx ${t3(BOTH2)}\) – almost one 4-minute window in three. Compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt ein Fenster, das nicht bei 0 beginnt: die Kursänderung zwischen Minute 1 und Minute 4, \(W_4 - W_1\). Welche Verteilung hat sie?</p>`,
          T`<p>Now a window that does not start at 0: the price change between minute 1 and minute 4, \(W_4 - W_1\). Which distribution does it have?</p>`),
        options: [
          { value: 'v3', label: T`\(N(0, 3)\)` },
          { value: 'v4', label: T`\(N(0, 4)\)`, why: L('Das ist die Verteilung von W₄ selbst. Die erste Minute steckt im Zuwachs nicht drin.', 'That is the distribution of W₄ itself. The first minute is not part of the increment.') },
          { value: 'v5', label: T`\(N(0, 5)\)`, why: L('Hier wird nichts addiert: W₄ − W₁ umfasst nur die Schritte zwischen Minute 1 und 4.', 'Nothing is added here: W₄ − W₁ only contains the steps between minute 1 and 4.') }
        ],
        answer: 'v3',
        layout: 'grid',
        scaffold: {
          body: L('<p>Ab Minute 1 läuft die Irrfahrt einfach weiter, mit frischen Schritten. Wie viele Minuten läuft sie bis Minute 4?</p>',
            '<p>From minute 1 on, the random walk simply carries on with fresh steps. For how many minutes does it run until minute 4?</p>'),
          options: [{ value: 3, label: '3' }, { value: 4, label: '4' }, { value: 5, label: '5' }],
          answer: 3,
          explain: L('Drei Minuten frischer Zufall.', 'Three minutes of fresh randomness.')
        },
        explain: L(T`<p>Allgemein gilt für \(s \lt t\): \[W_t - W_s \sim N(0,\ t - s).\] Nur die Länge des Fensters zählt, nicht seine Lage – wie bei den Zuwächsen des Poisson-Prozesses in Level 1.</p>`,
          T`<p>In general, for \(s \lt t\): \[W_t - W_s \sim N(0,\ t - s).\] Only the length of the window counts, not where it lies – as with the increments of the Poisson process in Level 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Nach einer Minute steht der Kurs bei \(W_1 = 2\) Cent. Welche Verteilung hat \(W_3\), wenn du das weißt?</p>`,
          T`<p>After one minute the price stands at \(W_1 = 2\) cents. Which distribution does \(W_3\) have, given that you know this?</p>`),
        options: [
          { value: 'a', label: T`\(N(2, 2)\)` },
          { value: 'b', label: T`\(N(0, 3)\)`, why: L('Das wäre die Verteilung ohne das Wissen über W₁. Der Pfad startet jetzt bei 2.', 'That would be the distribution without what you know about W₁. The path now starts at 2.') },
          { value: 'c', label: T`\(N(2, 3)\)`, why: L('Die erste Minute ist vorbei – bis Minute 3 bleiben nur 2 Minuten Zufall.', 'The first minute is over – only 2 minutes of randomness remain until minute 3.') }
        ],
        answer: 'a',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Zerlege \(W_3 = W_1 + (W_3 - W_1)\). Der Zuwachs \(W_3 - W_1\) ist <strong>unabhängig</strong> von allem bis Minute 1. Welche Verteilung hat er?</p>`,
            T`<p>Split \(W_3 = W_1 + (W_3 - W_1)\). The increment \(W_3 - W_1\) is <strong>independent</strong> of everything up to minute 1. Which distribution does it have?</p>`),
          options: [{ value: 'a', label: T`\(N(0, 2)\)` }, { value: 'b', label: T`\(N(0, 3)\)` }, { value: 'c', label: T`\(N(2, 2)\)` }],
          answer: 'a',
          explain: L(T`\(N(0, 3 - 1) = N(0, 2)\).`, T`\(N(0, 3 - 1) = N(0, 2)\).`)
        },
        explain: L(T`<p>\(W_3 = 2 + (W_3 - W_1)\) mit \(W_3 - W_1 \sim N(0, 2)\), also \(N(2, 2)\). Zuwächse über getrennte Zeitfenster sind <strong>unabhängig</strong>: Der Kurs „erinnert“ sich nicht, wie er zu 2 kam, und strebt auch nicht zur 0 zurück.</p>`,
          T`<p>\(W_3 = 2 + (W_3 - W_1)\) with \(W_3 - W_1 \sim N(0, 2)\), so \(N(2, 2)\). Increments over separate time windows are <strong>independent</strong>: the price does not “remember” how it got to 2, nor does it drift back to 0.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wieder \(W_1 = 2\). Wie wahrscheinlich liegt der Kurs nach 5 Minuten unter dem Start, also \(P(W_5 \lt 0)\)? Nutze \(\Phi(1) \approx ${tex(P1)}\).</p>`,
          T`<p>Again \(W_1 = 2\). How likely is the price below the start after 5 minutes, that is \(P(W_5 \lt 0)\)? Use \(\Phi(1) \approx ${tex(P1)}\).</p>`),
        answer: UP2,
        answerText: '1 − ' + num(P1, 4) + ' ≈ ' + n3(UP2),
        hint: L(T`\(W_5 \lt 0\) heißt: Der Zuwachs \(W_5 - W_1 \sim N(0, 4)\) ist kleiner als \(-2\).`, T`\(W_5 \lt 0\) means: the increment \(W_5 - W_1 \sim N(0, 4)\) is below \(-2\).`),
        mistakes: [
          { value: 0.5, message: L('Das gälte ohne Information. Der Kurs startet die restlichen 4 Minuten bei 2.', 'That would hold without information. The price starts the remaining 4 minutes at 2.') },
          { value: P1, message: L('Das ist die Wahrscheinlichkeit, über 0 zu liegen.', 'That is the probability of being above 0.') },
          { value: 1 - Phi(2 / Math.sqrt(5)), message: L('Bis Minute 5 bleiben nur 4 Minuten Zufall, nicht 5.', 'Only 4 minutes of randomness remain until minute 5, not 5.') }
        ],
        explain: L(T`<p>\(W_5 \lt 0\) heißt \(W_5 - W_1 \lt -2\). Mit Standardabweichung \(\sqrt 4 = 2\) ist \(z = -1\): \(P = 1 - \Phi(1) \approx ${t3(UP2)}\).</p>`,
          T`<p>\(W_5 \lt 0\) means \(W_5 - W_1 \lt -2\). With standard deviation \(\sqrt 4 = 2\), \(z = -1\): \(P = 1 - \Phi(1) \approx ${t3(UP2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Vergleiche \(W_{4t}\) mit \(W_t\). Welche Zufallsvariable hat dieselbe Verteilung wie \(W_{4t}\)?</p>`,
          T`<p>Compare \(W_{4t}\) with \(W_t\). Which random variable has the same distribution as \(W_{4t}\)?</p>`),
        options: [
          { value: 'two', label: T`\(2\,W_t\)` },
          { value: 'four', label: T`\(4\,W_t\)`, why: L(T`\(4\,W_t\) hat die Varianz \(16\,t\), \(W_{4t}\) aber \(4t\).`, T`\(4\,W_t\) has variance \(16\,t\), but \(W_{4t}\) has \(4t\).`) },
          { value: 'shift', label: T`\(W_t + 3\)`, why: L('Eine Verschiebung ändert nur die Mitte, nicht die Streuung.', 'A shift only moves the centre, not the spread.') }
        ],
        answer: 'two',
        layout: 'grid',
        explain: L(T`<p>Beide sind \(N(0, 4t)\). Allgemein hat \(W_{ct}\) dieselbe Verteilung wie \(\sqrt c\, W_t\): Zeit mal \(c\), Höhe mal \(\sqrt c\) – der Zoom aus Lektion 1, rückwärts gelesen.</p>`,
          T`<p>Both are \(N(0, 4t)\). In general \(W_{ct}\) has the same distribution as \(\sqrt c\, W_t\): time times \(c\), height times \(\sqrt c\) – the zoom from lesson 1, read backwards.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Mittelkurs bewegt sich als \(2\,W_t\) (Cent, Minuten): Über eine Minute hat die Kursänderung die Standardabweichung 2 Cent. Wie groß ist die Standardabweichung der Kursänderung über 16 Minuten?</p>`,
          T`<p>A mid-price moves as \(2\,W_t\) (cents, minutes): over one minute the price change has standard deviation 2 cents. What is the standard deviation of the price change over 16 minutes?</p>`),
        answer: 8,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 32, message: L('Die Streuung wächst mit √t, nicht mit t.', 'The spread grows with √t, not with t.') },
          { value: 64, message: L('Das ist die Varianz 2² · 16.', 'That is the variance 2² · 16.') },
          { value: 4, message: L('√16 = 4 ist die Standardabweichung von W₁₆. Der Faktor 2 kommt noch dazu.', '√16 = 4 is the standard deviation of W₁₆. The factor 2 still applies.') }
        ],
        explain: L(T`<p>\(2\sqrt{16} = 8\) Cent. Diese <strong>Wurzel-Zeit-Regel</strong> nutzen Händler ständig: Die Schwankung über \(t\) Minuten ist \(\sigma\sqrt t\).</p>`,
          T`<p>\(2\sqrt{16} = 8\) cents. Traders use this <strong>square-root-of-time rule</strong> all the time: the variation over \(t\) minutes is \(\sigma\sqrt t\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Deine Verkaufs-Quote liegt 4,5 Cent über dem Mittelkurs. Der Mittelkurs bewegt sich als \(1{,}5\,W_t\) (Cent, Minuten). Wie wahrscheinlich liegt er nach 4 Minuten <strong>über</strong> deiner Quote? Nutze \(\Phi(1{,}5) \approx ${tex(P15)}\).</p>`,
          T`<p>Your ask quote is 4.5 cents above the mid-price. The mid-price moves as \(1.5\,W_t\) (cents, minutes). How likely is it to be <strong>above</strong> your quote after 4 minutes? Use \(\Phi(1.5) \approx ${tex(P15)}\).</p>`),
        answer: QUOTE_P,
        answerText: '1 − ' + num(P15, 4) + ' ≈ ' + n3(QUOTE_P),
        mistakes: [
          { value: P15, message: L('Das ist die Wahrscheinlichkeit, unter der Quote zu liegen.', 'That is the probability of being below the quote.') },
          { value: 2 * QUOTE_P, message: L('Gefragt ist nur „darüber“, nicht beide Richtungen.', 'Only “above” is wanted, not both directions.') },
          { value: 1 - Phi(0.75), message: L('Die Standardabweichung ist 1,5 · √4 = 3, nicht 1,5 · 4 = 6.', 'The standard deviation is 1.5 · √4 = 3, not 1.5 · 4 = 6.') }
        ],
        explain: L(T`<p>Standardabweichung \(1{,}5 \cdot \sqrt4 = 3\) Cent, \(z = 4{,}5/3 = 1{,}5\): \(1 - \Phi(1{,}5) \approx ${t3(QUOTE_P)}\).</p>`,
          T`<p>Standard deviation \(1.5 \cdot \sqrt4 = 3\) cents, \(z = 4.5/3 = 1.5\): \(1 - \Phi(1.5) \approx ${t3(QUOTE_P)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 widget ----------

  const QV_FINE = 4096;
  const QV_NS = [4, 16, 64, 256, 1024, 4096];

  // One path on [0, 1]; on finer and finer grids, the sums of squared and of absolute increments.
  function variationTable(el, api) {
    let w = null;
    let level = 0;
    let seen = [];
    const box = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });

    function freshPath() {
      w = new Float64Array(QV_FINE + 1);
      const sd = Math.sqrt(1 / QV_FINE);
      for (let i = 1; i <= QV_FINE; i += 1) w[i] = w[i - 1] + sd * api.rng.normal();
      level = 0;
      seen = [0];
    }

    function sums(n) {
      const k = QV_FINE / n;
      let sq = 0;
      let ab = 0;
      for (let i = 1; i <= n; i += 1) {
        const d = w[i * k] - w[(i - 1) * k];
        sq += d * d;
        ab += Math.abs(d);
      }
      return { sq, ab };
    }

    const finer = SL.ui.button(L('Feineres Gitter: n × 4', 'Finer grid: n × 4'), () => {
      if (level + 1 < QV_NS.length) {
        level += 1;
        if (!seen.includes(level)) seen.push(level);
      } else {
        level = 0;
      }
      draw();
      if (level >= 4) api.done();
    }, 'btn-primary');
    const fresh = SL.ui.button(L('Neuer Pfad', 'New path'), () => { freshPath(); draw(); });
    el.append(simButtons(finer, fresh), box,
      SL.ui.legend([
        { cls: 'c-muted is-line', label: L('Pfad', 'path') },
        { cls: 'c-emp is-line', label: L('auf dem Gitter mit n Stücken', 'on the grid with n pieces') }
      ]),
      tableBox);

    function draw() {
      const n = QV_NS[level];
      let lo = 0;
      let hi = 0;
      for (let i = 0; i <= QV_FINE; i += 1) {
        lo = Math.min(lo, w[i]);
        hi = Math.max(hi, w[i]);
      }
      const pad = 0.1 * (hi - lo) + 0.05;
      clear(box);
      const chart = SL.Chart(box, { x: [0, 1], y: [lo - pad, hi + pad], height: 180, xTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: L('Zeit t', 'time t') });
      const fine = [];
      for (let i = 0; i <= QV_FINE; i += 2) fine.push([i / QV_FINE, w[i]]);
      thinLine(chart, fine, 'c-muted', 1);
      const coarse = [];
      const k = QV_FINE / n;
      for (let i = 0; i <= n; i += 1) coarse.push([i / n, w[i * k]]);
      thinLine(chart, coarse, 'c-emp', n >= 1024 ? 1.2 : 1.8);
      if (n <= 16) chart.dots(coarse, { cls: 'c-emp', r: 3 });
      finer.textContent = level + 1 < QV_NS.length ? L('Feineres Gitter: n × 4', 'Finer grid: n × 4') : L('Von vorn: n = 4', 'Start again: n = 4');
      clear(tableBox);
      const rows = seen.slice().sort((a, b) => a - b).map((lv) => {
        const s = sums(QV_NS[lv]);
        return [String(QV_NS[lv]) + (lv === level ? ' ◂' : ''), num(s.sq, 3), num(s.ab, 2)];
      });
      tableBox.appendChild(SL.ui.statTable(['n', 'Σ (ΔW)²', 'Σ |ΔW|'], rows));
    }
    freshPath();
    draw();
  }

  // ---------- Lesson 3 ----------

  const ABS_FACTOR = 0.8;

  SL.registerCardLesson({
    id: 'sp7-quadvar',
    area: AREA,
    level: 7,
    order: 3,
    title: L('Quadratische Variation', 'Quadratic variation'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du misst einen Brownschen Pfad auf [0, 1] auf immer feineren Gittern und addierst die Beträge aller Bewegungen – den Weg, den ein Stift auf und ab zurücklegt. Was passiert mit dieser Summe, wenn das Gitter feiner wird?</p>',
          '<p>You measure a Brownian path on [0, 1] on finer and finer grids and add up the sizes of all moves – the distance a pen travels up and down. What happens to this sum as the grid gets finer?</p>'),
        options: [
          { value: 'settle', label: L('Sie pendelt sich bei einem festen Wert ein', 'It settles at a fixed value'), why: L('So wäre es bei einer glatten Kurve. Denk an die Zacken aus Lektion 1.', 'That is what a smooth curve would do. Think of the jaggedness from lesson 1.') },
          { value: 'grow', label: L('Sie wächst ohne Grenze', 'It grows without bound'), why: L('Ein mutiger Tipp – gleich misst du nach.', 'A bold guess – you’ll measure it shortly.') },
          { value: 'zero', label: L('Sie geht gegen 0', 'It goes to 0'), why: L('Die einzelnen Bewegungen werden kleiner – aber es werden auch viel mehr.', 'The single moves get smaller – but there are also many more of them.') }
        ],
        explain: L('<p>Zuerst zum Vergleich eine glatte Kurve.</p>', '<p>First, for comparison, a smooth curve.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Kurs steigt in einer Stunde gleichmäßig von 100 auf 103. Du addierst die Beträge der 60 Minutenbewegungen. Was kommt heraus?</p>',
          '<p>A price rises steadily from 100 to 103 in one hour. You add up the sizes of the 60 one-minute moves. What do you get?</p>'),
        options: [
          { value: 3, label: '3' },
          { value: 60, label: '60', why: L('Jede Minutenbewegung ist nur 3/60 = 0,05.', 'Each one-minute move is only 3/60 = 0.05.') },
          { value: 180, label: '180', why: L('Die 3 verteilen sich auf die 60 Minuten – sie werden nicht mit 60 multipliziert.', 'The 3 is spread over the 60 minutes – it is not multiplied by 60.') }
        ],
        answer: 3,
        layout: 'grid',
        explain: L(T`<p>\(60 \cdot 0{,}05 = 3\) – und mit 3600 Sekundenbewegungen genauso: \(3600 \cdot \tfrac{3}{3600} = 3\). Bei diesem gleichmäßigen Anstieg hängt der Weg nicht vom Gitter ab. Bei jeder glatten Kurve pendelt er sich beim Verfeinern bei einem festen Wert ein.</p>`,
          T`<p>\(60 \cdot 0.05 = 3\) – and the same with 3600 one-second moves: \(3600 \cdot \tfrac{3}{3600} = 3\). For this steady rise the distance does not depend on the grid. For any smooth curve it settles at a fixed value as the grid gets finer.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt quadrierst du die 60 Minutenbewegungen von je \(0{,}05\) und addierst die Quadrate. Was kommt heraus?</p>`,
          T`<p>Now you square the 60 one-minute moves of \(0.05\) each and add up the squares. What do you get?</p>`),
        answer: 0.15,
        percentHint: false,
        mistakes: [
          { value: 9, message: L('Erst quadrieren, dann addieren – nicht umgekehrt.', 'Square first, then add – not the other way round.') },
          { value: 0.0025, message: L('Das ist ein einzelnes Quadrat. Es sind 60 davon.', 'That is a single square. There are 60 of them.') },
          { value: 3, message: L('Das ist die Summe der Beträge, nicht der Quadrate.', 'That is the sum of the sizes, not of the squares.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(0{,}05^2\)?</p>`, T`<p>What is \(0.05^2\)?</p>`),
          options: [{ value: 'a', label: texLabel(0.0025) }, { value: 'b', label: texLabel(0.025) }, { value: 'c', label: texLabel(0.1) }],
          answer: 'a',
          explain: L(T`\(0{,}05 \cdot 0{,}05 = 0{,}0025\).`, T`\(0.05 \cdot 0.05 = 0.0025\).`)
        },
        explain: L(T`<p>\(60 \cdot 0{,}05^2 = 60 \cdot 0{,}0025 = 0{,}15\).</p>`, T`<p>\(60 \cdot 0.05^2 = 60 \cdot 0.0025 = 0.15\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Ein Kurs steigt in einer Stunde gleichmäßig von 100 auf 103; mit 60 Minutenbewegungen von je \(${tex(0.05)}\) ist die Quadratsumme \(${tex(0.15)}\).`,
          T`A price rises steadily from 100 to 103 in one hour; with 60 one-minute moves of \(${tex(0.05)}\) each, the sum of squares is \(${tex(0.15)}\).`),
        body: L(T`<p>Mit 3600 Sekundenbewegungen ist die Quadratsumme \(3600 \cdot \left(\tfrac{3}{3600}\right)^2 = \tfrac{9}{3600} = 0{,}0025\). Was passiert also, wenn das Gitter immer feiner wird?</p>`,
          T`<p>With 3600 one-second moves the sum of squares is \(3600 \cdot \left(\tfrac{3}{3600}\right)^2 = \tfrac{9}{3600} = 0.0025\). So what happens as the grid gets finer and finer?</p>`),
        options: [
          { value: 'zero', label: L('Die Quadratsumme geht gegen 0', 'The sum of squares goes to 0') },
          { value: 'stay', label: L('Sie bleibt bei 0,15', 'It stays at 0.15'), why: L('0,0025 ist schon viel kleiner als 0,15.', '0.0025 is already much smaller than 0.15.') },
          { value: 'grow', label: L('Sie wächst', 'It grows'), why: L('Mit n Stücken ist sie 9/n – sie schrumpft.', 'With n pieces it is 9/n – it shrinks.') }
        ],
        answer: 'zero',
        explain: L(T`<p>Mit \(n\) Stücken ist sie \(n \cdot (3/n)^2 = 9/n \to 0\). Bei glatten Kurven gilt also: Betragssumme fest, Quadratsumme gegen 0. Bei Brownschen Pfaden ist beides anders.</p>`,
          T`<p>With \(n\) pieces it is \(n \cdot (3/n)^2 = 9/n \to 0\). So for smooth curves: sum of sizes fixed, sum of squares to 0. For Brownian paths both are different.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Nun ein Brownscher Pfad auf \([0, 1]\), zerlegt in \(n = 100\) Stücke der Länge \(\Delta t = 0{,}01\). Jeder Zuwachs ist \(\Delta W \sim N(0, \Delta t)\). Welchen Erwartungswert hat die Summe der 100 Quadrate \((\Delta W)^2\)?</p>`,
          T`<p>Now a Brownian path on \([0, 1]\), cut into \(n = 100\) pieces of length \(\Delta t = 0.01\). Each increment is \(\Delta W \sim N(0, \Delta t)\). What is the expected value of the sum of the 100 squares \((\Delta W)^2\)?</p>`),
        answer: 1,
        percentHint: false,
        mistakes: [
          { value: 0.01, message: L('Das ist der Erwartungswert eines einzelnen Quadrats. Es sind 100 davon.', 'That is the expected value of a single square. There are 100 of them.') },
          { value: 10, message: L('Du hast die Standardabweichungen √Δt = 0,1 addiert. Gesucht sind die Quadrate.', 'You added the standard deviations √Δt = 0.1. The squares are wanted.') },
          { value: 0, message: L('Der Erwartungswert von ΔW ist 0 – der von (ΔW)² aber nicht.', 'The expected value of ΔW is 0 – but that of (ΔW)² is not.') }
        ],
        scaffold: {
          body: L(T`<p>Für eine Zufallsvariable mit Erwartungswert 0 ist \(E[X^2] = \operatorname{Var}(X)\). Was ist also \(E[(\Delta W)^2]\)?</p>`,
            T`<p>For a random variable with expected value 0, \(E[X^2] = \operatorname{Var}(X)\). So what is \(E[(\Delta W)^2]\)?</p>`),
          options: [
            { value: 'dt', label: L(T`\(\Delta t = 0{,}01\)`, T`\(\Delta t = 0.01\)`) },
            { value: 'sqrt', label: L(T`\(\sqrt{\Delta t} = 0{,}1\)`, T`\(\sqrt{\Delta t} = 0.1\)`) },
            { value: 'zero', label: '0' }
          ],
          answer: 'dt',
          explain: L(T`\(E[(\Delta W)^2] = \operatorname{Var}(\Delta W) = \Delta t\).`, T`\(E[(\Delta W)^2] = \operatorname{Var}(\Delta W) = \Delta t\).`)
        },
        explain: L(T`<p>\(100 \cdot 0{,}01 = 1\). Für jedes Gitter gilt \(n \cdot \Delta t = 1\). Die Quadratsumme geht hier also nicht gegen 0 wie bei der glatten Kurve.</p>`,
          T`<p>\(100 \cdot 0.01 = 1\). For every grid, \(n \cdot \Delta t = 1\). So here the sum of squares does not go to 0 as it did for the smooth curve.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Ein Pfad auf \([0, 1]\). Verfeinere das Gitter Schritt für Schritt mindestens bis \(n = 1024\). Die Tabelle notiert für jedes Gitter die Summe der Quadrate und die Summe der Beträge der Zuwächse.</p>`,
          T`<p>A path on \([0, 1]\). Refine the grid step by step at least up to \(n = 1024\). For each grid, the table records the sum of the squares and the sum of the sizes of the increments.</p>`),
        widget: variationTable,
        explain: L('<p>Die Quadratsumme bleibt in der Nähe von 1 und schwankt immer weniger. Die Betragssumme verdoppelt sich ungefähr, wenn n sich vervierfacht.</p>',
          '<p>The sum of squares stays close to 1 and wobbles less and less. The sum of sizes roughly doubles whenever n quadruples.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Ein Brownscher Pfad auf \([0, 1]\) wird in \(n\) gleich lange Stücke zerlegt, mit \(n = 4, 16, 64, \dots\) bis mindestens 1024; die Tabelle zeigt für jedes \(n\) die Summe der Quadrate \(\sum (\Delta W)^2\) und die Summe der Beträge \(\sum |\Delta W|\) der Zuwächse.`,
          T`A Brownian path on \([0, 1]\) is cut into \(n\) pieces of equal length, with \(n = 4, 16, 64, \dots\) up to at least 1024; for each \(n\) the table shows the sum of the squares \(\sum (\Delta W)^2\) and the sum of the sizes \(\sum |\Delta W|\) of the increments.`),
        body: L('<p>Was zeigt die Tabelle, wenn n wächst?</p>', '<p>What does the table show as n grows?</p>'),
        options: [
          { value: 'sq1', label: L('Quadratsumme nahe 1, die Betragssumme wächst immer weiter', 'Sum of squares close to 1, the sum of sizes keeps growing') },
          { value: 'both', label: L('Beide pendeln sich ein', 'Both settle down'), why: L('Schau auf die letzte Spalte: Sie verdoppelt sich ungefähr mit jeder Zeile.', 'Look at the last column: it roughly doubles with every row.') },
          { value: 'sq0', label: L('Quadratsumme gegen 0, Betragssumme fest', 'Sum of squares to 0, sum of sizes fixed'), why: L('So verhalten sich glatte Kurven – Brownsche Pfade nicht.', 'That is how smooth curves behave – Brownian paths do not.') }
        ],
        answer: 'sq1',
        explain: L('<p>Genau umgekehrt wie bei der glatten Kurve: Die Quadrate bleiben übrig, die Beträge explodieren.</p>',
          '<p>The opposite of the smooth curve: the squares survive, the sizes explode.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Warum wächst die Betragssumme? Ein Zuwachs \(\Delta W \sim N(0, \Delta t)\) hat im Mittel den Betrag \(E|\Delta W| \approx 0{,}8\sqrt{\Delta t}\). Wie groß ist die Betragssumme ungefähr bei \(n = 10\,000\) Stücken von \([0, 1]\)?</p>`,
          T`<p>Why does the sum of sizes grow? An increment \(\Delta W \sim N(0, \Delta t)\) has average size \(E|\Delta W| \approx 0.8\sqrt{\Delta t}\). Roughly how large is the sum of sizes with \(n = 10\,000\) pieces of \([0, 1]\)?</p>`),
        answer: Math.round(10000 * ABS_FACTOR * 0.01),
        percentHint: false,
        mistakes: [
          { value: ABS_FACTOR, message: L('Das ist nur der Faktor. Es kommen 10 000 Beträge von je 0,8 · √Δt zusammen.', 'That is only the factor. 10,000 sizes of 0.8 · √Δt each add up.') },
          { value: 10000 * ABS_FACTOR, message: L('Hier fehlt der Faktor √Δt = 0,01.', 'The factor √Δt = 0.01 is missing here.') },
          { value: ABS_FACTOR * 0.01, message: L('Das ist ein einzelner Betrag. Es sind 10 000 davon.', 'That is a single size. There are 10,000 of them.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\sqrt{\Delta t}\) bei \(\Delta t = \tfrac{1}{10\,000}\)?</p>`, T`<p>What is \(\sqrt{\Delta t}\) for \(\Delta t = \tfrac{1}{10\,000}\)?</p>`),
          options: [{ value: 'a', label: texLabel(0.01) }, { value: 'b', label: texLabel(0.001) }, { value: 'c', label: texLabel(0.1) }],
          answer: 'a',
          explain: L(T`\(\sqrt{1/10\,000} = 1/100\).`, T`\(\sqrt{1/10\,000} = 1/100\).`)
        },
        explain: L(T`<p>\(10\,000 \cdot 0{,}8 \cdot 0{,}01 = 80\). Allgemein ist die Summe \(n \cdot 0{,}8\sqrt{1/n} = 0{,}8\sqrt n \to \infty\). Ein Brownscher Pfad legt auf jedem noch so kurzen Zeitstück unendlich viel Weg zurück.</p>`,
          T`<p>\(10\,000 \cdot 0.8 \cdot 0.01 = 80\). In general the sum is \(n \cdot 0.8\sqrt{1/n} = 0.8\sqrt n \to \infty\). A Brownian path travels an infinite distance on every time interval, however short.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Quadratsumme hat sogar einen festen Grenzwert: Über \([0, t]\) geht \(\sum (\Delta W)^2 \to t\). Diesen Grenzwert nennt man die <strong>quadratische Variation</strong>. Wie groß ist sie für \(W\) über \([0, 3]\)?</p>`,
          T`<p>The sum of squares even has a fixed limit: over \([0, t]\), \(\sum (\Delta W)^2 \to t\). This limit is called the <strong>quadratic variation</strong>. What is it for \(W\) over \([0, 3]\)?</p>`),
        options: [
          { value: 3, label: '3' },
          { value: 9, label: '9', why: L('Sie wächst linear mit der Zeit, wie die Varianz.', 'It grows linearly with time, like the variance.') },
          { value: 'root', label: T`\(\sqrt 3\)`, why: L('Das ist die Standardabweichung von W₃.', 'That is the standard deviation of W₃.') }
        ],
        answer: 3,
        layout: 'grid',
        explain: L(T`<p>Sie ist 3 – und zwar nicht nur im Mittel: Jedes \((\Delta W)^2\) hat die Varianz \(2\,\Delta t^2\), die ganze Summe also \(2\,t\,\Delta t \to 0\). Der Zufall verschwindet. Kurz notiert: \((dW)^2 = dt\).</p>`,
          T`<p>It is 3 – and not just on average: each \((\Delta W)^2\) has variance \(2\,\Delta t^2\), so the whole sum has \(2\,t\,\Delta t \to 0\). The randomness disappears. In short: \((dW)^2 = dt\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Mittelkurs bewegt sich als \(\sigma W_t\). Du addierst die quadrierten Minutenänderungen eines Handelstags mit \(T\) Minuten. Was schätzt diese <strong>realisierte Varianz</strong>?</p>`,
          T`<p>A mid-price moves as \(\sigma W_t\). You add up the squared one-minute changes of a trading day of \(T\) minutes. What does this <strong>realised variance</strong> estimate?</p>`),
        options: [
          { value: 'var', label: T`\(\sigma^2 T\)` },
          { value: 'lin', label: T`\(\sigma T\)`, why: L('Jedes Quadrat (σΔW)² trägt den Faktor σ², nicht σ.', 'Each square (σΔW)² carries the factor σ², not σ.') },
          { value: 'sd', label: T`\(\sigma\sqrt T\)`, why: L('Das ist die Standardabweichung der Tagesänderung, nicht die Summe der Quadrate.', 'That is the standard deviation of the daily change, not the sum of squares.') }
        ],
        answer: 'var',
        layout: 'grid',
        explain: L(T`<p>\(\sum (\sigma\,\Delta W)^2 = \sigma^2 \sum (\Delta W)^2 \approx \sigma^2 T\). Daraus schätzen Händler die Volatilität \(\sigma\). Im Modell wird die Schätzung mit feinerem Gitter genauer. In echten Tickdaten springt der Kurs aber zwischen Bid und Ask hin und her – sehr feine Gitter blähen die Summe dann auf.</p>`,
          T`<p>\(\sum (\sigma\,\Delta W)^2 = \sigma^2 \sum (\Delta W)^2 \approx \sigma^2 T\). Traders estimate the volatility \(\sigma\) from it. In the model the estimate gets more precise on a finer grid. In real tick data, however, the price bounces between bid and ask – very fine grids then inflate the sum.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Mittelkurs bewegt sich als \(2\,W_t\) (Cent, Minuten). Welchen Wert erwartest du für die Summe der quadrierten Minutenänderungen über 30 Minuten?</p>`,
          T`<p>A mid-price moves as \(2\,W_t\) (cents, minutes). What value do you expect for the sum of the squared one-minute changes over 30 minutes?</p>`),
        answer: 120,
        unit: L('Cent²', 'cents²'),
        percentHint: false,
        mistakes: [
          { value: 60, message: L('σ geht quadriert ein: 2² · 30.', 'σ enters squared: 2² · 30.') },
          { value: 30, message: L('Der Faktor σ² = 4 fehlt.', 'The factor σ² = 4 is missing.') }
        ],
        explain: L(T`<p>\(\sigma^2 T = 2^2 \cdot 30 = 120\) Cent². Umgekehrt: Aus einer gemessenen Quadratsumme von 120 über 30 Minuten schätzt du \(\sigma = \sqrt{120/30} = 2\).</p>`,
          T`<p>\(\sigma^2 T = 2^2 \cdot 30 = 120\) cents². Conversely, from a measured sum of squares of 120 over 30 minutes you estimate \(\sigma = \sqrt{120/30} = 2\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Brownscher Pfad auf \([0, 4]\) wird in \(n = 400\) gleich lange Stücke zerlegt. Wie groß ist die Summe der Beträge \(\sum |\Delta W|\) ungefähr? Nutze \(E|\Delta W| \approx 0{,}8\sqrt{\Delta t}\).</p>`,
          T`<p>A Brownian path on \([0, 4]\) is cut into \(n = 400\) pieces of equal length. Roughly how large is the sum of sizes \(\sum |\Delta W|\)? Use \(E|\Delta W| \approx 0.8\sqrt{\Delta t}\).</p>`),
        answer: Math.round(400 * ABS_FACTOR * 0.1),
        percentHint: false,
        mistakes: [
          { value: 4, message: L('Das ist die quadratische Variation über [0, 4]. Gefragt ist die Summe der Beträge.', 'That is the quadratic variation over [0, 4]. The sum of sizes is wanted.') },
          { value: 400 * ABS_FACTOR * 0.05, message: L('Jedes Stück ist 4/400 = 0,01 lang, nicht 1/400.', 'Each piece is 4/400 = 0.01 long, not 1/400.') },
          { value: ABS_FACTOR * 0.1, message: L('Das ist ein einzelner Betrag. Es sind 400 davon.', 'That is a single size. There are 400 of them.') }
        ],
        explain: L(T`<p>\(\Delta t = 4/400 = 0{,}01\), also \(400 \cdot 0{,}8 \cdot 0{,}1 = 32\). Die Quadratsumme läge dagegen nahe 4.</p>`,
          T`<p>\(\Delta t = 4/400 = 0.01\), so \(400 \cdot 0.8 \cdot 0.1 = 32\). The sum of squares, by contrast, would be close to 4.</p>`)
      }
    ]
  });

  // ---------- Lesson 4 widgets ----------

  const REFLECT_A = 1;
  const REFLECT_STEPS = 400;

  // A path that touches a = 1, and its mirror image at the line a from the first touch on.
  function reflectedPath(el, api) {
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const dt = 1 / REFLECT_STEPS;
    const sd = Math.sqrt(dt);

    // Paths that touch a early enough that the reflection is visible; almost always found within a few tries.
    function sample() {
      let best = null;
      for (let tries = 0; tries < 200; tries += 1) {
        const w = [0];
        let hit = -1;
        for (let i = 1; i <= REFLECT_STEPS; i += 1) {
          const v = w[i - 1] + sd * api.rng.normal();
          w.push(v);
          if (hit < 0 && v >= REFLECT_A) hit = i;
        }
        if (hit > 0) {
          best = { w, hit };
          if (hit < 0.8 * REFLECT_STEPS) return best;
        }
      }
      return best;
    }

    const btn = SL.ui.button(L('Neuer Pfad', 'New path'), () => draw(sample()), 'btn-primary');
    el.append(simButtons(btn), box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: L('Pfad', 'path') },
        { cls: 'c-theory is-line', label: L('Spiegelbild ab τ', 'mirror image from τ') }
      ]),
      stats);

    function draw(p) {
      clear(box);
      if (!p) {
        stats.textContent = L('Kein Pfad gefunden – versuche es noch einmal.', 'No path found – try again.');
        return;
      }
      const { w, hit } = p;
      const tau = (hit - 1) * dt + ((REFLECT_A - w[hit - 1]) / (w[hit] - w[hit - 1])) * dt;
      const orig = w.map((v, i) => [i * dt, v]);
      const mirror = [[tau, REFLECT_A]];
      for (let i = hit; i <= REFLECT_STEPS; i += 1) mirror.push([i * dt, 2 * REFLECT_A - w[i]]);
      let lo = 0;
      let hi = REFLECT_A;
      orig.concat(mirror).forEach((q) => { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); });
      const chart = SL.Chart(box, { x: [0, 1], y: [lo - 0.3, hi + 0.3], height: 210, xTicks: [0, 0.25, 0.5, 0.75, 1], xLabel: L('Zeit t', 'time t') });
      chart.hline(REFLECT_A, { cls: 'c-muted', label: 'a = 1' });
      chart.vline(tau, { cls: 'c-muted', label: 'τ' });
      thinLine(chart, orig, 'c-emp', 1.5);
      thinLine(chart, mirror, 'c-theory', 1.5, null, '5 3');
      const end = w[REFLECT_STEPS];
      chart.dots([[1, end]], { cls: 'c-emp', r: 4 });
      chart.dots([[1, 2 * REFLECT_A - end]], { cls: 'c-theory', r: 4 });
      const endText = end < 0 ? '(' + num(end, 2) + ')' : num(end, 2);
      stats.textContent = L('Pfad endet bei ' + num(end, 2) + '; Spiegelbild bei 2 · 1 − ' + endText + ' = ' + num(2 * REFLECT_A - end, 2),
        'path ends at ' + num(end, 2) + '; mirror image at 2 · 1 − ' + endText + ' = ' + num(2 * REFLECT_A - end, 2));
    }
    draw(sample());
  }

  const HIT_STEPS = 100;
  const HIT_LEVELS = [0.5, 1, 1.5];
  const HIT_SHOWN = 16;

  /*
   * Paths on [0, 1]: how many touch a, how many end above a? Between two grid points x and y (both below a)
   * the path touches a with probability exp(−2(a − x)(a − y)/Δt) (Brownian bridge), so the count of touches
   * is exact for continuous paths, not only on the grid.
   */
  function touchShare(el, api) {
    let a = 1;
    const tallies = {};
    const box = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const stats = h('p', { class: 'sim-stats' });
    const tallyFor = (x) => tallies[x] || (tallies[x] = { total: 0, hit: 0, above: 0, paths: [] });

    function run(m) {
      const dt = 1 / HIT_STEPS;
      const sd = Math.sqrt(dt);
      const tl = tallyFor(a);
      for (let k = 0; k < m; k += 1) {
        let w = 0;
        let hit = false;
        const pts = tl.paths.length < HIT_SHOWN ? [[0, 0]] : null;
        for (let i = 1; i <= HIT_STEPS; i += 1) {
          const v = w + sd * api.rng.normal();
          if (!hit) {
            if (v >= a) hit = true;
            else {
              const g = (2 * (a - w) * (a - v)) / dt;
              if (g < 30 && api.rng.uniform() < Math.exp(-g)) hit = true;
            }
          }
          w = v;
          if (pts) pts.push([i * dt, w]);
        }
        tl.total += 1;
        if (hit) tl.hit += 1;
        if (w >= a) tl.above += 1;
        if (pts) tl.paths.push({ pts, hit });
      }
      draw();
      if (tl.total >= 1000) api.done();
    }

    const runBtn = SL.ui.button(L('500 Pfade simulieren', 'Simulate 500 paths'), () => run(500), 'btn-primary');
    const seg = SL.ui.segmented({
      label: L('Höhe a', 'Level a'),
      options: HIT_LEVELS.map((v) => ({ value: v, label: 'a = ' + num(v, 1) })),
      value: a,
      onChange: (v) => { a = v; draw(); }
    });
    el.append(simButtons(runBtn), seg.el, box,
      SL.ui.legend([
        { cls: 'c-theory is-line', label: L('berührt a', 'touches a') },
        { cls: 'c-emp is-line', label: L('berührt a nicht', 'does not touch a') }
      ]),
      tableBox, stats);

    function draw() {
      const tl = tallyFor(a);
      clear(box);
      const chart = SL.Chart(box, { x: [0, 1], y: [-3, 3], height: 190, xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-3, -2, -1, 0, 1, 2, 3], xLabel: L('Zeit t', 'time t') });
      chart.hline(a, { cls: 'c-muted', label: 'a = ' + num(a, 1) });
      tl.paths.forEach((p) => thinLine(chart, p.pts, p.hit ? 'c-theory' : 'c-emp', 1.1, 0.7));
      const theory = 2 * (1 - Phi(a));
      const share = (x) => (tl.total ? pct(x / tl.total, 1) : '–');
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable([L('Anteil der Pfade', 'Share of paths'), 'a = ' + num(a, 1)], [
        [L('berührt a bis t = 1', 'touches a by t = 1'), share(tl.hit)],
        [L('endet über a', 'ends above a'), share(tl.above)],
        [L('2 × endet über a', '2 × ends above a'), share(2 * tl.above)],
        [L('Theorie: 2 P(W₁ ≥ a)', 'theory: 2 P(W₁ ≥ a)'), pct(theory, 1)]
      ]));
      stats.textContent = tl.total
        ? L(tl.total + ' Pfade für a = ' + num(a, 1) + (tl.total < 1000 ? '; Ziel: 1000' : ''), tl.total + ' paths for a = ' + num(a, 1) + (tl.total < 1000 ? '; goal: 1000' : ''))
        : L('Noch keine Pfade für diese Höhe.', 'No paths for this level yet.');
    }
    draw();
  }

  // ---------- Lesson 4 ----------

  const TOUCH1 = 2 * (1 - P1);
  const TOUCH34 = 2 * (1 - P15);
  const LIMIT8 = 2 * (1 - P2);
  const TOUCH14 = 2 * (1 - P05);

  SL.registerCardLesson({
    id: 'sp7-spiegelung',
    area: AREA,
    level: 7,
    order: 4,
    title: L('Das Spiegelungsprinzip', 'The reflection principle'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Der Mittelkurs startet bei 0 und bewegt sich als Brownsche Bewegung (Cent, Minuten). Eine Verkaufs-Limit-Order liegt 1 Cent höher. In etwa 16 % der Fälle liegt der Kurs nach einer Minute über 1 Cent. Wie oft hat er die Order während der Minute <strong>mindestens einmal berührt</strong>?</p>',
          '<p>The mid-price starts at 0 and moves as Brownian motion (cents, minutes). A sell limit order sits 1 cent higher. In about 16% of cases the price is above 1 cent after one minute. How often has it <strong>touched the order at least once</strong> during the minute?</p>'),
        options: [
          { value: 'same', label: L('Auch in etwa 16 % der Fälle', 'Also in about 16% of cases'), why: L('Dann zählten nur Pfade, die am Ende oben sind. Es gibt aber auch Pfade, die 1 Cent berühren und wieder fallen.', 'Then only paths that end up above would count. But there are also paths that touch 1 cent and fall back.') },
          { value: 'double', label: L('In etwa 32 % der Fälle', 'In about 32% of cases'), why: L('Ein starker Tipp – diese Lektion zeigt, warum es genau das Doppelte ist.', 'A strong guess – this lesson shows why it is exactly double.') },
          { value: 'most', label: L('In etwa 60 % der Fälle', 'In about 60% of cases'), why: L('Mehr als 16 % sicher – aber so viel? Prüfen wir es.', 'More than 16% for sure – but that much? Let’s check.') }
        ],
        explain: L('<p>Wir klären es in kleinen Schritten.</p>', '<p>Let’s settle it in small steps.</p>')
      },
      {
        type: 'choice',
        given: L('Der Mittelkurs startet bei 0 und bewegt sich als Brownsche Bewegung (Cent, Minuten); eine Verkaufs-Limit-Order liegt bei 1 Cent.',
          'The mid-price starts at 0 and moves as Brownian motion (cents, minutes); a sell limit order sits at 1 cent.'),
        body: L('<p>Ein Pfad liegt am Ende der Minute <strong>über</strong> 1 Cent. Hat er die Marke 1 Cent dann sicher irgendwann berührt?</p>',
          '<p>A path is <strong>above</strong> 1 cent at the end of the minute. Has it then certainly touched the 1-cent mark at some point?</p>'),
        options: [
          { value: 'yes', label: L('Ja, sicher', 'Yes, certainly') },
          { value: 'jump', label: L('Nein, er kann darüber springen', 'No, it can jump over it'), why: L('Ein Brownscher Pfad ist stetig, er springt nicht. Von 0 nach oberhalb von 1 muss er durch 1 hindurch.', 'A Brownian path is continuous; it does not jump. To get from 0 to above 1 it has to pass through 1.') },
          { value: 'half', label: L('Nur mit Wahrscheinlichkeit 1/2', 'Only with probability 1/2'), why: L('Hier gibt es keinen Zufall mehr: Stetigkeit erzwingt das Berühren.', 'There is no chance involved here: continuity forces the touch.') }
        ],
        answer: 'yes',
        explain: L('<p>Ja: Der Pfad ist stetig und muss die Marke kreuzen. Umgekehrt gilt das nicht: Ein Pfad kann 1 Cent berühren und am Ende wieder darunter liegen. Diese Pfade müssen wir noch zählen.</p>',
          '<p>Yes: the path is continuous and must cross the mark. The reverse does not hold: a path can touch 1 cent and end up below it again. Those paths still need to be counted.</p>')
      },
      {
        type: 'choice',
        given: L(T`Der Mittelkurs \(W_t\) startet bei \(W_0 = 0\) und bewegt sich als Brownsche Bewegung (Cent, Minuten); betrachtet wird die Minute bis \(t = 1\).`,
          T`The mid-price \(W_t\) starts at \(W_0 = 0\) and moves as Brownian motion (cents, minutes); the minute up to \(t = 1\) is considered.`),
        body: L(T`<p>Ein Pfad berührt die Marke \(a = 1\) zum ersten Mal zur Zeit \(\tau\), mitten in der Minute. Ab da läuft er mit frischen, unabhängigen Zuwächsen weiter. Wie wahrscheinlich liegt er am Ende über \(a\)?</p>`,
          T`<p>A path touches the mark \(a = 1\) for the first time at time \(\tau\), in the middle of the minute. From then on it carries on with fresh, independent increments. How likely is it to end above \(a\)?</p>`),
        options: [
          { value: 'half', label: L('Genau 1/2', 'Exactly 1/2') },
          { value: 'more', label: L('Mehr als 1/2 – er hat Schwung nach oben', 'More than 1/2 – it has upward momentum'), why: L('Brownsche Bewegung hat kein Gedächtnis und keinen Schwung: Ab τ ist der Zuwachs symmetrisch um 0.', 'Brownian motion has no memory and no momentum: from τ on, the increment is symmetric around 0.') },
          { value: 'less', label: L('Weniger als 1/2 – er fällt zum Start zurück', 'Less than 1/2 – it falls back to the start'), why: L('Es gibt keinen Zug zurück zum Start: Ab τ sind beide Richtungen gleich wahrscheinlich.', 'There is no pull back to the start: from τ on, both directions are equally likely.') }
        ],
        answer: 'half',
        scaffold: {
          body: L(T`<p>Ein Zuwachs \(W_1 - W_\tau \sim N(0,\ 1 - \tau)\): Mit welcher Wahrscheinlichkeit ist er positiv?</p>`,
            T`<p>An increment \(W_1 - W_\tau \sim N(0,\ 1 - \tau)\): with what probability is it positive?</p>`),
          options: [{ value: 'half', label: T`\(\tfrac12\)` }, { value: 'zero', label: '0' }, { value: 'dep', label: L('hängt von τ ab', 'depends on τ') }],
          answer: 'half',
          explain: L('Die Glocke um 0 ist symmetrisch – egal, wie breit sie ist.', 'The bell around 0 is symmetric – however wide it is.')
        },
        explain: L(T`<p>Genau \(\tfrac12\): Ab \(\tau\) startet der Pfad bei \(a\) neu, und der restliche Zuwachs ist ebenso oft positiv wie negativ. Das geht, weil \(\tau\) eine <strong>Stoppzeit</strong> ist (Level 6): Ob \(\tau\) schon war, erkennt man an der Vergangenheit.</p>`,
          T`<p>Exactly \(\tfrac12\): from \(\tau\) on the path starts afresh at \(a\), and the remaining increment is as often positive as negative. This works because \(\tau\) is a <strong>stopping time</strong> (Level 6): whether \(\tau\) has happened can be seen from the past.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Spiegle den Pfad ab \(\tau\) an der Linie \(a\): Aus jedem Wert \(W_s\) wird \(2a - W_s\). Das Bild zeigt Beispiele. Ein Pfad berührt \(a = 1\) und endet bei \(W_1 = -0{,}5\). Wo endet sein Spiegelbild?</p>`,
          T`<p>Reflect the path from \(\tau\) on at the line \(a\): every value \(W_s\) becomes \(2a - W_s\). The picture shows examples. A path touches \(a = 1\) and ends at \(W_1 = -0.5\). Where does its mirror image end?</p>`),
        widget: reflectedPath,
        answer: 2.5,
        percentHint: false,
        hint: L('Das Original endet 1,5 unter a. Das Spiegelbild endet ebenso weit über a.', 'The original ends 1.5 below a. The mirror image ends just as far above a.'),
        mistakes: [
          { value: 0.5, message: L('Das wäre eine Spiegelung an 0. Gespiegelt wird an a = 1: 2 · 1 − (−0,5).', 'That would be a reflection at 0. The reflection is at a = 1: 2 · 1 − (−0.5).') },
          { value: 1.5, message: L('Das ist der Abstand zu a. Das Spiegelbild liegt so weit über a, wie das Original darunter liegt.', 'That is the distance to a. The mirror image lies as far above a as the original lies below it.') }
        ],
        explain: L(T`<p>\(2 \cdot 1 - (-0{,}5) = 2{,}5\). Endet das Original unter \(a\), endet das Spiegelbild über \(a\) – und umgekehrt.</p>`,
          T`<p>\(2 \cdot 1 - (-0.5) = 2.5\). If the original ends below \(a\), the mirror image ends above \(a\) – and vice versa.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Brownsche Pfade mit Start bei 0 bis zur Zeit \(t\); \(\tau\) ist der erste Zeitpunkt, an dem ein Pfad die Höhe \(a \gt 0\) berührt; Spiegeln heißt: Ab \(\tau\) wird jeder Wert \(W_s\) zu \(2a - W_s\).`,
          T`Brownian paths starting at 0, up to time \(t\); \(\tau\) is the first time a path touches the level \(a \gt 0\); reflecting means: from \(\tau\) on, every value \(W_s\) becomes \(2a - W_s\).`),
        body: L(T`<p>Spiegeln ist umkehrbar und ändert die Wahrscheinlichkeit nicht, denn die Zuwächse nach \(\tau\) sind symmetrisch. Welche zwei Gruppen von Pfaden sind deshalb gleich wahrscheinlich?</p>`,
          T`<p>Reflecting can be undone and does not change probabilities, because the increments after \(\tau\) are symmetric. Which two groups of paths are therefore equally likely?</p>`),
        options: [
          { value: 'pair', label: L(T`„berührt \(a\), endet unter \(a\)“ und „endet über \(a\)“`, T`“touches \(a\), ends below \(a\)” and “ends above \(a\)”`) },
          { value: 'never', label: L(T`„berührt \(a\) nie“ und „endet über \(a\)“`, T`“never touches \(a\)” and “ends above \(a\)”`), why: L('Pfade, die a nie berühren, werden gar nicht gespiegelt.', 'Paths that never touch a are not reflected at all.') },
          { value: 'ends', label: L(T`„endet unter \(a\)“ und „endet über \(a\)“`, T`“ends below \(a\)” and “ends above \(a\)”`), why: L('Pfade, die a nie berühren, enden unter a und haben kein Spiegelbild über a.', 'Paths that never touch a end below a and have no mirror image above a.') }
        ],
        answer: 'pair',
        explain: L(T`<p>Jeder Pfad, der \(a\) berührt und darunter endet, hat genau ein Spiegelbild, das über \(a\) endet. Berühren heißt also: am Ende darüber, oder berührt und darunter – zwei gleich große Teile:</p>\[P\big(\max_{s \le t} W_s \ge a\big) = 2\,P(W_t \ge a).\]<p>Das ist das <strong>Spiegelungsprinzip</strong>.</p>`,
          T`<p>Every path that touches \(a\) and ends below it has exactly one mirror image that ends above \(a\). So touching means: ending above, or touching and ending below – two parts of equal size:</p>\[P\big(\max_{s \le t} W_s \ge a\big) = 2\,P(W_t \ge a).\]<p>This is the <strong>reflection principle</strong>.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es: Simuliere mindestens 1000 Pfade bis \(t = 1\). Die Tabelle zählt, wie viele die Höhe \(a\) berührt haben und wie viele am Ende über \(a\) liegen. Probiere auch die anderen Höhen.</p>`,
          T`<p>Check it: simulate at least 1000 paths up to \(t = 1\). The table counts how many touched the level \(a\) and how many end above \(a\). Try the other levels too.</p>`),
        widget: touchShare,
        explain: L('<p>Der Anteil der Pfade, die a berühren, ist etwa doppelt so groß wie der Anteil, der über a endet – für jede Höhe.</p>',
          '<p>The share of paths that touch a is about twice the share that end above a – for every level.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulierte Brownsche Pfade mit Start bei 0 bis \(t = 1\), für die Höhen \(a = ${tex(HIT_LEVELS[0])}\); \(a = ${tex(HIT_LEVELS[1])}\); \(a = ${tex(HIT_LEVELS[2])}\). Gezählt werden der Anteil der Pfade, die \(a\) berühren, und der Anteil, der am Ende über \(a\) liegt.`,
          T`Simulated Brownian paths starting at 0, up to \(t = 1\), for the levels \(a = ${tex(HIT_LEVELS[0])}\); \(a = ${tex(HIT_LEVELS[1])}\); \(a = ${tex(HIT_LEVELS[2])}\). Counted are the share of paths that touch \(a\) and the share that end above \(a\).`),
        body: L('<p>Wie verhält sich der Anteil „berührt a“ zum Anteil „endet über a“?</p>', '<p>How does the share “touches a” compare with the share “ends above a”?</p>'),
        options: [
          { value: 'equal', label: L('Etwa gleich groß', 'About the same'), why: L('Schau in die Tabelle: „berührt a“ ist deutlich größer.', 'Look at the table: “touches a” is clearly larger.') },
          { value: 'double', label: L('Etwa doppelt so groß', 'About twice as large') },
          { value: 'depends', label: L('Das Verhältnis hängt stark von a ab', 'The ratio depends strongly on a'), why: L('Probiere die drei Höhen: Das Verhältnis bleibt jedes Mal nahe 2.', 'Try the three levels: the ratio stays close to 2 every time.') }
        ],
        answer: 'double',
        explain: L('<p>Etwa doppelt so groß, wie vom Spiegelungsprinzip vorhergesagt – und nahe an der Theorie-Zeile.</p>',
          '<p>About twice as large, as the reflection principle predicts – and close to the theory row.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Rechne den Einstieg nach: Wie wahrscheinlich berührt \(W\) bis \(t = 1\) die Höhe \(a = 1\)? Nutze \(\Phi(1) \approx ${tex(P1)}\).</p>`,
          T`<p>Work out the opening question: how likely does \(W\) touch the level \(a = 1\) by \(t = 1\)? Use \(\Phi(1) \approx ${tex(P1)}\).</p>`),
        answer: TOUCH1,
        answerText: '2 · (1 − ' + num(P1, 4) + ') ≈ ' + n3(TOUCH1),
        mistakes: [
          { value: 1 - P1, message: L('Das ist P(W₁ ≥ 1). Die Pfade, die berühren und wieder fallen, fehlen noch.', 'That is P(W₁ ≥ 1). The paths that touch and fall back are still missing.') },
          { value: 2 * P1, message: L('Das ist 2 Φ(1), mehr als 1. Verdopple den Rand 1 − Φ(1).', 'That is 2 Φ(1), more than 1. Double the tail 1 − Φ(1).') }
        ],
        scaffold: {
          body: L(T`<p>Zuerst der Rand: Wie groß ist \(P(W_1 \ge 1)\)?</p>`, T`<p>First the tail: what is \(P(W_1 \ge 1)\)?</p>`),
          options: [
            { value: 'tail', label: texLabel(p3(1 - P1)) },
            { value: 'phi', label: texLabel(p3(P1)), why: L('Das ist die Fläche links von 1.', 'That is the area to the left of 1.') },
            { value: 'half', label: texLabel(0.5) }
          ],
          answer: 'tail',
          explain: L(T`\(1 - \Phi(1) \approx ${t3(1 - P1)}\). Jetzt verdoppeln.`, T`\(1 - \Phi(1) \approx ${t3(1 - P1)}\). Now double it.`)
        },
        explain: L(T`<p>\(2\,(1 - \Phi(1)) \approx ${t3(TOUCH1)}\) – das passt zu den knapp 32 % im Widget und zur Frage vom Anfang.</p>`,
          T`<p>\(2\,(1 - \Phi(1)) \approx ${t3(TOUCH1)}\) – which matches the almost 32% in the widget and the question from the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt \(a = 3\) und \(t = 4\). Wie groß ist \(P\big(\max_{s \le 4} W_s \ge 3\big)\)? Nutze \(\Phi(1{,}5) \approx ${tex(P15)}\).</p>`,
          T`<p>Now \(a = 3\) and \(t = 4\). What is \(P\big(\max_{s \le 4} W_s \ge 3\big)\)? Use \(\Phi(1.5) \approx ${tex(P15)}\).</p>`),
        answer: TOUCH34,
        answerText: '2 · (1 − ' + num(P15, 4) + ') ≈ ' + n3(TOUCH34),
        mistakes: [
          { value: 1 - P15, message: L('Das ist nur P(W₄ ≥ 3). Verdopple.', 'That is only P(W₄ ≥ 3). Double it.') },
          { value: 2 * (1 - Phi(0.75)), message: L('z = a/√t = 3/2, nicht a/t = 3/4.', 'z = a/√t = 3/2, not a/t = 3/4.') }
        ],
        scaffold: {
          body: L(T`<p>Welcher z-Wert gehört zu \(a = 3\) bei \(W_4 \sim N(0, 4)\)?</p>`, T`<p>Which z-value belongs to \(a = 3\) for \(W_4 \sim N(0, 4)\)?</p>`),
          options: [
            { value: 'a', label: texLabel(1.5) },
            { value: 'b', label: texLabel(0.75), why: L('Teile durch die Standardabweichung √4 = 2, nicht durch die Varianz 4.', 'Divide by the standard deviation √4 = 2, not by the variance 4.') },
            { value: 'c', label: '3' }
          ],
          answer: 'a',
          explain: L(T`\(z = 3/\sqrt 4 = 1{,}5\).`, T`\(z = 3/\sqrt 4 = 1.5\).`)
        },
        explain: L(T`<p>\(z = 3/\sqrt4 = 1{,}5\), also \(2\,(1 - \Phi(1{,}5)) \approx ${t3(TOUCH34)}\).</p>`,
          T`<p>\(z = 3/\sqrt4 = 1.5\), so \(2\,(1 - \Phi(1.5)) \approx ${t3(TOUCH34)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das Gegenereignis: \(W\) bleibt bis \(t\) <strong>immer unter</strong> \(a\). Seine Wahrscheinlichkeit ist \(1 - 2P(W_t \ge a)\). Welcher anderen Wahrscheinlichkeit ist das gleich?</p>`,
          T`<p>The complement: \(W\) stays <strong>below</strong> \(a\) the whole time up to \(t\). Its probability is \(1 - 2P(W_t \ge a)\). Which other probability is this equal to?</p>`),
        options: [
          { value: 'abs', label: T`\(P(-a \lt W_t \lt a)\)` },
          { value: 'below', label: T`\(P(W_t \lt a)\)`, why: L('Darin stecken auch Pfade, die a berührt haben und zurückgefallen sind.', 'That also contains paths that touched a and fell back.') },
          { value: 'half', label: T`\(\tfrac12\)`, why: L('Das hängt von a und t ab: Für sehr großes a ist es fast 1.', 'That depends on a and t: for a very large a it is almost 1.') }
        ],
        answer: 'abs',
        scaffold: {
          body: L(T`<p>Wegen der Symmetrie ist \(P(W_t \le -a) = P(W_t \ge a)\). Was bleibt von 1 übrig, wenn du beide Ränder abziehst?</p>`,
            T`<p>By symmetry, \(P(W_t \le -a) = P(W_t \ge a)\). What is left of 1 when you subtract both tails?</p>`),
          options: [{ value: 'a', label: T`\(P(-a \lt W_t \lt a)\)` }, { value: 'b', label: T`\(P(W_t \lt a)\)` }, { value: 'c', label: T`\(P(W_t \gt -a)\)` }],
          answer: 'a',
          explain: L('Nur die Mitte zwischen −a und a.', 'Only the middle between −a and a.')
        },
        explain: L(T`<p>\(1 - P(W_t \ge a) - P(W_t \le -a) = P(-a \lt W_t \lt a)\). Das Maximum bis \(t\) ist also genauso verteilt wie \(|W_t|\).</p>`,
          T`<p>\(1 - P(W_t \ge a) - P(W_t \le -a) = P(-a \lt W_t \lt a)\). So the maximum up to \(t\) has the same distribution as \(|W_t|\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Der Mittelkurs bewegt sich als \(2\,W_t\) (Cent, Minuten). Deine Verkaufs-Limit-Order liegt 8 Cent darüber. Wie wahrscheinlich berührt der Kurs sie innerhalb von 4 Minuten? Nutze \(\Phi(2) \approx ${tex(P2)}\).</p>`,
          T`<p>The mid-price moves as \(2\,W_t\) (cents, minutes). Your sell limit order sits 8 cents above it. How likely does the price touch it within 4 minutes? Use \(\Phi(2) \approx ${tex(P2)}\).</p>`),
        answer: LIMIT8,
        answerText: '2 · (1 − ' + num(P2, 4) + ') ≈ ' + n3(LIMIT8),
        mistakes: [
          { value: 1 - P2, message: L('Das ist nur „liegt nach 4 Minuten darüber“. Berühren ist doppelt so wahrscheinlich.', 'That is only “is above after 4 minutes”. Touching is twice as likely.') },
          { value: TOUCH1, message: L('Die Standardabweichung ist 2 · √4 = 4, nicht 2 · 4 = 8.', 'The standard deviation is 2 · √4 = 4, not 2 · 4 = 8.') }
        ],
        explain: L(T`<p>Standardabweichung nach 4 Minuten: \(2\sqrt4 = 4\) Cent, also \(z = 8/4 = 2\) und \(P = 2\,(1 - \Phi(2)) \approx ${t3(LIMIT8)}\).</p>`,
          T`<p>Standard deviation after 4 minutes: \(2\sqrt4 = 4\) cents, so \(z = 8/4 = 2\) and \(P = 2\,(1 - \Phi(2)) \approx ${t3(LIMIT8)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie wahrscheinlich erreicht \(W\) bis zur Zeit \(t = 4\) mindestens die Höhe 1? Nutze \(\Phi(0{,}5) \approx ${tex(P05)}\).</p>`,
          T`<p>How likely does \(W\) reach at least the level 1 by time \(t = 4\)? Use \(\Phi(0.5) \approx ${tex(P05)}\).</p>`),
        answer: TOUCH14,
        answerText: '2 · (1 − ' + num(P05, 4) + ') ≈ ' + n3(TOUCH14),
        mistakes: [
          { value: 1 - P05, message: L('Das ist P(W₄ ≥ 1). Berühren ist doppelt so wahrscheinlich.', 'That is P(W₄ ≥ 1). Touching is twice as likely.') },
          { value: 2 * (1 - Phi(0.25)), message: L('z = a/√t = 1/2, nicht a/t = 1/4.', 'z = a/√t = 1/2, not a/t = 1/4.') }
        ],
        explain: L(T`<p>\(z = 1/\sqrt4 = 0{,}5\), also \(2\,(1 - \Phi(0{,}5)) \approx ${t3(TOUCH14)}\). Mit mehr Zeit wird Berühren immer wahrscheinlicher – mehr dazu in der nächsten Lektion.</p>`,
          T`<p>\(z = 1/\sqrt4 = 0.5\), so \(2\,(1 - \Phi(0.5)) \approx ${t3(TOUCH14)}\). With more time, touching becomes more and more likely – more on that in the next lesson.</p>`)
      }
    ]
  });

  // ---------- Lesson 5 widget ----------

  const TAU_A = 1;
  const TAU_MAX = 16;
  const TAU_DT = 0.04;
  const MAX_PATHS = 10000;

  // Hitting times of level 1 up to t = 16 (Brownian-bridge check between grid points), against 2(1 − Φ(1/√t)).
  function hittingTimes(el, api) {
    const taus = [];
    let total = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const steps = Math.round(TAU_MAX / TAU_DT);
    const theory = (t) => (t <= 0 ? 0 : 2 * (1 - Phi(TAU_A / Math.sqrt(t))));

    function run(m) {
      const sd = Math.sqrt(TAU_DT);
      for (let k = 0; k < m && total < MAX_PATHS; k += 1) {
        let w = 0;
        for (let i = 1; i <= steps; i += 1) {
          const v = w + sd * api.rng.normal();
          if (v >= TAU_A) {
            taus.push((i - 1 + (TAU_A - w) / (v - w)) * TAU_DT);
            break;
          }
          const g = (2 * (TAU_A - w) * (TAU_A - v)) / TAU_DT;
          if (g < 30 && api.rng.uniform() < Math.exp(-g)) {
            taus.push((i - 0.5) * TAU_DT);
            break;
          }
          w = v;
        }
        total += 1;
      }
      taus.sort((x, y) => x - y);
      draw();
      if (total >= 600) api.done();
    }

    const runBtn = SL.ui.button(L('200 Pfade simulieren', 'Simulate 200 paths'), () => run(200), 'btn-primary');
    el.append(simButtons(runBtn), box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: L('Anteil, der 1 bis t berührt hat', 'share that has touched 1 by t') },
        { cls: 'c-theory is-line', label: '2 (1 − Φ(1/√t))' }
      ]),
      stats);

    function draw() {
      clear(box);
      const chart = SL.Chart(box, {
        x: [0, TAU_MAX], y: [0, 1], height: 200, xTicks: [0, 2, 4, 8, 12, 16], yTicks: [0, 0.25, 0.5, 0.75, 1],
        yFormat: (v) => pct(v, 0), xLabel: L('Zeit t in Minuten', 'time t in minutes')
      });
      chart.hline(0.5, { cls: 'c-muted' });
      chart.line(curve(theory, 0, TAU_MAX, 240), { cls: 'c-theory' });
      if (total) {
        const pts = [[0, 0]];
        const stride = Math.max(1, Math.floor(taus.length / 400));
        for (let i = 0; i < taus.length; i += stride) pts.push([taus[i], (i + 1) / total]);
        if (taus.length) pts.push([taus[taus.length - 1], taus.length / total]);
        chart.step(pts, { cls: 'c-emp', until: TAU_MAX });
      }
      stats.textContent = total
        ? L(total + ' Pfade; bis t = 16 berührt: ' + pct(taus.length / total, 1) + ' (Theorie ' + pct(theory(TAU_MAX), 1) + '); warten noch: ' + pct(1 - taus.length / total, 1),
          total + ' paths; touched by t = 16: ' + pct(taus.length / total, 1) + ' (theory ' + pct(theory(TAU_MAX), 1) + '); still waiting: ' + pct(1 - taus.length / total, 1))
        : L('Noch keine Pfade.', 'No paths yet.');
    }
    draw();
  }

  // ---------- Lesson 5 ----------

  const TAU16 = 2 * (1 - P025);

  SL.registerCardLesson({
    id: 'sp7-treffzeiten',
    area: AREA,
    level: 7,
    order: 5,
    title: L('Treffzeiten', 'Hitting times'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Verkaufs-Limit-Order liegt 1 Cent über dem Mittelkurs. Der Kurs bewegt sich wie eine Brownsche Bewegung, ohne Trend. Wird die Order irgendwann sicher berührt?</p>',
          '<p>A sell limit order sits 1 cent above the mid-price. The price moves like Brownian motion, with no trend. Will the order certainly be touched at some point?</p>'),
        options: [
          { value: 'sure', label: L('Ja, irgendwann sicher', 'Yes, certainly, at some point'), why: L('Gut vermutet. Die Überraschung kommt bei der Frage, wie lange das im Mittel dauert.', 'Good guess. The surprise comes with the question of how long it takes on average.') },
          { value: 'half', label: L('Nur mit etwa 50 % – der Kurs kann ja auch fallen', 'Only with about 50% – the price can fall, after all'), why: L('Er kann fallen – aber er kommt immer wieder zurück. Prüfen wir es.', 'It can fall – but it keeps coming back. Let’s check.') },
          { value: 'trend', label: L('Nur, wenn der Kurs einen Aufwärtstrend hat', 'Only if the price has an upward trend'), why: L('Ohne Trend kann es länger dauern – unmöglich ist es nicht.', 'Without a trend it may take longer – but it is not impossible.') }
        ],
        explain: L('<p>Diese Lektion klärt, wann die Order berührt wird – und warum „sicher“ nicht „bald“ heißt.</p>',
          '<p>This lesson works out when the order gets touched – and why “certainly” does not mean “soon”.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Die <strong>Treffzeit</strong> \(\tau_a\) ist der erste Zeitpunkt, an dem \(W\) die Höhe \(a \gt 0\) erreicht. Was bedeutet \(\tau_a \le t\)?</p>`,
          T`<p>The <strong>hitting time</strong> \(\tau_a\) is the first time at which \(W\) reaches the level \(a \gt 0\). What does \(\tau_a \le t\) mean?</p>`),
        options: [
          { value: 'max', label: T`\(\max_{s \le t} W_s \ge a\)` },
          { value: 'end', label: T`\(W_t \ge a\)`, why: L('Der Pfad kann a vor t erreicht haben und zur Zeit t wieder darunter liegen.', 'The path may have reached a before t and be below it again at time t.') },
          { value: 'exact', label: T`\(W_t = a\)`, why: L(T`\(\tau_a \le t\) heißt nur, dass \(a\) bis \(t\) erreicht wurde – nicht, dass der Pfad zur Zeit \(t\) genau dort ist.`, T`\(\tau_a \le t\) only means that \(a\) was reached by \(t\) – not that the path is exactly there at time \(t\).`) }
        ],
        answer: 'max',
        explain: L(T`<p>„Bis \(t\) getroffen“ heißt „das Maximum bis \(t\) ist mindestens \(a\)“. Mit dem Spiegelungsprinzip:</p>\[P(\tau_a \le t) = 2\,\big(1 - \Phi(a/\sqrt t)\big).\]`,
          T`<p>“Hit by \(t\)” means “the maximum up to \(t\) is at least \(a\)”. With the reflection principle:</p>\[P(\tau_a \le t) = 2\,\big(1 - \Phi(a/\sqrt t)\big).\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Kurs bewegt sich als \(W_t\) (Cent, Minuten). Wie wahrscheinlich wird die Order 1 Cent darüber innerhalb von 16 Minuten berührt, also \(P(\tau_1 \le 16)\)? Nutze \(\Phi(0{,}25) \approx ${tex(P025)}\).</p>`,
          T`<p>The price moves as \(W_t\) (cents, minutes). How likely is the order 1 cent above it touched within 16 minutes, that is \(P(\tau_1 \le 16)\)? Use \(\Phi(0.25) \approx ${tex(P025)}\).</p>`),
        answer: TAU16,
        answerText: '2 · (1 − ' + num(P025, 4) + ') ≈ ' + n3(TAU16),
        mistakes: [
          { value: 1 - P025, message: L('Das ist nur P(W₁₆ ≥ 1). Verdopple.', 'That is only P(W₁₆ ≥ 1). Double it.') },
          { value: 2 * (1 - Phi(1 / 16)), message: L('z = a/√t = 1/4, nicht a/t = 1/16.', 'z = a/√t = 1/4, not a/t = 1/16.') }
        ],
        scaffold: {
          body: L(T`<p>Welcher z-Wert gehört zu \(a = 1\) und \(t = 16\)?</p>`, T`<p>Which z-value belongs to \(a = 1\) and \(t = 16\)?</p>`),
          options: [
            { value: 'a', label: T`\(\tfrac14\)` },
            { value: 'b', label: T`\(\tfrac1{16}\)`, why: L('Teile durch √16 = 4, nicht durch 16.', 'Divide by √16 = 4, not by 16.') },
            { value: 'c', label: '4' }
          ],
          answer: 'a',
          explain: L(T`\(z = 1/\sqrt{16} = \tfrac14\).`, T`\(z = 1/\sqrt{16} = \tfrac14\).`)
        },
        explain: L(T`<p>\(z = 1/\sqrt{16} = 0{,}25\), also \(P(\tau_1 \le 16) = 2\,(1 - \Phi(0{,}25)) \approx ${t3(TAU16)}\). Selbst nach 16 Minuten wartet also noch etwa jede fünfte Order.</p>`,
          T`<p>\(z = 1/\sqrt{16} = 0.25\), so \(P(\tau_1 \le 16) = 2\,(1 - \Phi(0.25)) \approx ${t3(TAU16)}\). So even after 16 minutes, about one order in five is still waiting.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Simuliere mindestens 600 Pfade bis \(t = 16\). Die blaue Treppe zeigt den Anteil der Pfade, die die Höhe 1 bis zur Zeit \(t\) berührt haben, die orange Kurve ist \(2\,(1 - \Phi(1/\sqrt t))\). Die graue Linie markiert 50 %.</p>`,
          T`<p>Simulate at least 600 paths up to \(t = 16\). The blue staircase shows the share of paths that have touched the level 1 by time \(t\), the orange curve is \(2\,(1 - \Phi(1/\sqrt t))\). The grey line marks 50%.</p>`),
        widget: hittingTimes,
        explain: L('<p>Die Treppe folgt der Kurve: Am Anfang steigt sie schnell, dann immer langsamer. Bei t = 16 fehlen noch etwa 20 %.</p>',
          '<p>The staircase follows the curve: it rises fast at first, then more and more slowly. At t = 16 about 20% are still missing.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulierte Pfade der Brownschen Bewegung \(W_t\) (Start bei 0, Zeit in Minuten) bis \(t = 16\); das Bild zeigt den Anteil der Pfade, die die Höhe 1 bis zur Zeit \(t\) berührt haben, und die Kurve \(2\,(1 - \Phi(1/\sqrt t))\).`,
          T`Simulated paths of Brownian motion \(W_t\) (starting at 0, time in minutes) up to \(t = 16\); the picture shows the share of paths that have touched the level 1 by time \(t\), and the curve \(2\,(1 - \Phi(1/\sqrt t))\).`),
        body: L('<p>Lies am Bild ab: Ungefähr ab welcher Zeit hat die Hälfte der Pfade die Höhe 1 berührt?</p>',
          '<p>Read it off the picture: from roughly what time on has half of the paths touched the level 1?</p>'),
        options: [
          { value: 2, label: L('Nach etwa 2 Minuten', 'After about 2 minutes') },
          { value: 8, label: L('Nach etwa 8 Minuten', 'After about 8 minutes'), why: L('Schau, wo die Treppe die 50-%-Linie kreuzt: viel früher.', 'Look where the staircase crosses the 50% line: much earlier.') },
          { value: 16, label: L('Erst nach etwa 16 Minuten', 'Only after about 16 minutes'), why: L('Bei 16 Minuten haben schon etwa 80 % berührt.', 'By 16 minutes about 80% have already touched it.') }
        ],
        answer: 2,
        explain: L(T`<p>Genau: \(2\,(1 - \Phi(1/\sqrt t)) = \tfrac12\) ergibt \(\Phi(1/\sqrt t) = \tfrac34\), also \(1/\sqrt t \approx ${tex(Q75, 3)}\) und \(t \approx ${tex(MED1, 1)}\). Die erste Hälfte kommt schnell, der Rest lässt auf sich warten.</p>`,
          T`<p>Exactly: \(2\,(1 - \Phi(1/\sqrt t)) = \tfrac12\) gives \(\Phi(1/\sqrt t) = \tfrac34\), so \(1/\sqrt t \approx ${tex(Q75, 3)}\) and \(t \approx ${tex(MED1, 1)}\). The first half comes quickly, the rest takes its time.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Der Kurs bewegt sich als Brownsche Bewegung \(W_t\) (Cent, Minuten), ohne Trend; \(\tau_a\) ist der erste Zeitpunkt, an dem \(W\) die Höhe \(a\) erreicht.`,
          T`The price moves as Brownian motion \(W_t\) (cents, minutes), with no trend; \(\tau_a\) is the first time at which \(W\) reaches the level \(a\).`),
        body: L(T`<p>Für \(a = 1\) Cent liegt der Median von \(\tau_1\) bei etwa \(${tex(MED1, 1)}\) Minuten. Nach welcher Zeit wurde eine Order <strong>2 Cent</strong> über dem Kurs mit Wahrscheinlichkeit 50 % berührt?</p>`,
          T`<p>For \(a = 1\) cent the median of \(\tau_1\) is about \(${tex(MED1, 1)}\) minutes. After what time has an order <strong>2 cents</strong> above the price been touched with probability 50%?</p>`),
        options: [
          { value: 'x2', label: L('nach etwa ' + num(2 * MED1, 1) + ' Minuten', 'after about ' + num(2 * MED1, 1) + ' minutes'), why: L('Doppelter Abstand braucht mehr als doppelte Zeit: Die Streuung wächst nur wie √t.', 'Twice the distance needs more than twice the time: the spread only grows like √t.') },
          { value: 'x4', label: L('nach etwa ' + num(4 * MED1, 1) + ' Minuten', 'after about ' + num(4 * MED1, 1) + ' minutes') },
          { value: 'xr2', label: L('nach etwa ' + num(Math.SQRT2 * MED1, 1) + ' Minuten', 'after about ' + num(Math.SQRT2 * MED1, 1) + ' minutes'), why: L('Mit √2 wird der Abstand, nicht die Zeit skaliert. Die Zeit wächst mit dem Quadrat des Abstands.', 'The factor √2 scales the distance, not the time. Time grows with the square of the distance.') }
        ],
        answer: 'x4',
        scaffold: {
          body: L(T`<p>\(P(\tau_a \le t)\) hängt nur von \(a/\sqrt t\) ab. Wenn \(a\) sich verdoppelt, wie muss sich \(t\) ändern, damit \(a/\sqrt t\) gleich bleibt?</p>`,
            T`<p>\(P(\tau_a \le t)\) only depends on \(a/\sqrt t\). If \(a\) doubles, how must \(t\) change for \(a/\sqrt t\) to stay the same?</p>`),
          options: [{ value: 'x4', label: T`\(\times 4\)` }, { value: 'x2', label: T`\(\times 2\)` }, { value: 'xr2', label: T`\(\times \sqrt 2\)` }],
          answer: 'x4',
          explain: L(T`\(\sqrt t\) muss sich verdoppeln, also \(t\) vervierfachen.`, T`\(\sqrt t\) must double, so \(t\) must quadruple.`)
        },
        explain: L(T`<p>Viermal so lange: etwa \(${tex(4 * MED1, 1)}\) Minuten. Allgemein ist \(\tau_a\) so verteilt wie \(a^2\,\tau_1\) – die Skalierung \(W_{ct} \sim \sqrt c\, W_t\) aus Lektion 2. Doppelter Abstand zur Order heißt vierfache Wartezeit.</p>`,
          T`<p>Four times as long: about \(${tex(4 * MED1, 1)}\) minutes. In general \(\tau_a\) has the same distribution as \(a^2\,\tau_1\) – the scaling \(W_{ct} \sim \sqrt c\, W_t\) from lesson 2. Twice the distance to the order means four times the waiting time.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Aus Level 6 (Ruin des Spielers, für \(W\) gilt dasselbe): \(W\) erreicht \(+b\) vor \(-a\) mit Wahrscheinlichkeit \(\tfrac{a}{a+b}\), und die erwartete Dauer bis zu einer der Grenzen ist \(ab\). Was passiert, wenn die untere Grenze immer weiter wegrückt (\(a \to \infty\))?</p>`,
          T`<p>From Level 6 (gambler’s ruin, the same holds for \(W\)): \(W\) reaches \(+b\) before \(-a\) with probability \(\tfrac{a}{a+b}\), and the expected time until one of the barriers is \(ab\). What happens if the lower barrier moves further and further away (\(a \to \infty\))?</p>`),
        options: [
          { value: 'inf', label: L(T`\(\tfrac{a}{a+b} \to 1\), aber \(ab \to \infty\)`, T`\(\tfrac{a}{a+b} \to 1\), but \(ab \to \infty\)`) },
          { value: 'fin', label: L(T`\(\tfrac{a}{a+b} \to 1\) und \(ab\) bleibt endlich`, T`\(\tfrac{a}{a+b} \to 1\) and \(ab\) stays finite`), why: L('ab wächst mit a über alle Grenzen.', 'ab grows beyond all bounds as a grows.') },
          { value: 'zero', label: T`\(\tfrac{a}{a+b} \to 0\)`, why: L('Der Zähler wächst mit: a/(a+b) geht gegen 1.', 'The numerator grows too: a/(a+b) tends to 1.') }
        ],
        answer: 'inf',
        explain: L(T`<p>Ohne untere Grenze wird \(b\) sicher erreicht – aber die <strong>erwartete</strong> Wartezeit ist unendlich, denn sie ist mindestens \(ab\) für jedes \(a\). Schuld sind seltene Pfade, die weit in die falsche Richtung laufen. Der Median ist dagegen endlich, etwa \(${tex(MED1, 1)}\,b^2\). Das beantwortet die Frage vom Anfang.</p>`,
          T`<p>Without a lower barrier, \(b\) is reached for sure – but the <strong>expected</strong> waiting time is infinite, since it is at least \(ab\) for every \(a\). The culprits are rare paths that wander far in the wrong direction. The median, by contrast, is finite, about \(${tex(MED1, 1)}\,b^2\). That answers the question from the start.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Konkret: Du hast 1 Stück gekauft. Deine Take-Profit-Order verkauft 3 Cent über dem Kurs, dein Stop-Loss 1 Cent darunter. Der Kurs bewegt sich als \(W_t\) (Cent, Minuten). Wie wahrscheinlich wird zuerst der Take-Profit ausgeführt?</p>`,
          T`<p>A concrete case: you have bought 1 unit. Your take-profit order sells 3 cents above the price, your stop-loss 1 cent below. The price moves as \(W_t\) (cents, minutes). How likely is the take-profit executed first?</p>`),
        answer: 0.25,
        answerText: L('1/4 = 0,25', '1/4 = 0.25'),
        mistakes: [
          { value: 0.75, message: L('Vertauscht: Der Take-Profit liegt weiter weg und kommt daher seltener zuerst.', 'Swapped: the take-profit is further away and therefore comes first less often.') },
          { value: 0.5, message: L('Die beiden Orders sind nicht gleich weit weg.', 'The two orders are not equally far away.') },
          { value: 1 / 3, message: L('Das ist a/b. Im Nenner steht der ganze Abstand a + b = 4.', 'That is a/b. The denominator is the whole distance a + b = 4.') }
        ],
        scaffold: {
          body: L(T`<p>In \(\tfrac{a}{a+b}\) ist \(b\) der Abstand zum Ziel oben und \(a\) der Abstand zur Grenze unten. Was ist hier \(a\)?</p>`,
            T`<p>In \(\tfrac{a}{a+b}\), \(b\) is the distance to the target above and \(a\) the distance to the barrier below. What is \(a\) here?</p>`),
          options: [{ value: 1, label: '1' }, { value: 3, label: '3' }, { value: 4, label: '4' }],
          answer: 1,
          explain: L('Der Stop-Loss liegt 1 Cent unter dem Kurs.', 'The stop-loss is 1 cent below the price.')
        },
        explain: L(T`<p>\(a = 1\), \(b = 3\): \(\tfrac{1}{1+3} = \tfrac14\). Die nähere Grenze gewinnt meistens.</p>`,
          T`<p>\(a = 1\), \(b = 3\): \(\tfrac{1}{1+3} = \tfrac14\). The nearer barrier usually wins.</p>`)
      },
      {
        type: 'number',
        given: L(T`Du hast 1 Stück gekauft; deine Take-Profit-Order verkauft 3 Cent über dem Kurs, dein Stop-Loss 1 Cent darunter; der Kurs bewegt sich als \(W_t\) (Cent, Minuten).`,
          T`You have bought 1 unit; your take-profit order sells 3 cents above the price, your stop-loss 1 cent below; the price moves as \(W_t\) (cents, minutes).`),
        body: L('<p>Gleiche Orders: Wie viele Minuten dauert es im Mittel, bis eine der beiden ausgeführt wird?</p>',
          '<p>Same orders: how many minutes does it take on average until one of the two is executed?</p>'),
        answer: 3,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        hint: L('Erwartete Dauer aus Level 6: ab.', 'Expected duration from Level 6: ab.'),
        mistakes: [
          { value: 4, message: L('a + b ist die Breite des Korridors. Die Dauer ist das Produkt ab.', 'a + b is the width of the corridor. The duration is the product ab.') },
          { value: 9, message: L('Das ist b². Die Dauer ist a · b.', 'That is b². The duration is a · b.') }
        ],
        explain: L(T`<p>\(ab = 1 \cdot 3 = 3\) Minuten. Bewegt sich der Kurs als \(\sigma W_t\), zählen die Abstände in Einheiten von \(\sigma\): Die Dauer ist dann \(ab/\sigma^2\).</p>`,
          T`<p>\(ab = 1 \cdot 3 = 3\) minutes. If the price moves as \(\sigma W_t\), distances count in units of \(\sigma\): the duration is then \(ab/\sigma^2\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Mit Wahrscheinlichkeit 1/4 gewinnst du 3 Cent, mit Wahrscheinlichkeit 3/4 verlierst du 1 Cent. Wie groß ist dein erwarteter Gewinn?</p>',
          '<p>With probability 1/4 you gain 3 cents, with probability 3/4 you lose 1 cent. What is your expected profit?</p>'),
        options: [
          { value: 'zero', label: L('0 Cent', '0 cents') },
          { value: 'pos', label: L('Positiv – der Gewinn ist dreimal so groß wie der Verlust', 'Positive – the gain is three times the loss'), why: L('Dafür kommt er nur ein Drittel so oft wie der Verlust.', 'But it comes only a third as often as the loss.') },
          { value: 'neg', label: L('Negativ – du verlierst ja meistens', 'Negative – you lose most of the time'), why: L('Meistens ja, aber wenn du gewinnst, dann dreimal so viel.', 'Mostly, yes – but when you win, you win three times as much.') }
        ],
        answer: 'zero',
        explain: L(T`<p>\(\tfrac14 \cdot 3 - \tfrac34 \cdot 1 = 0\). Das ist Optional Stopping aus Level 6: Ohne Trend ist der Kurs ein Martingal, und keine Kombination aus Stop-Loss und Limit-Order erzeugt einen Vorteil – sie formt nur die Verteilung um. Ein Market Maker verdient am Spread, nicht an Ausstiegsregeln.</p>`,
          T`<p>\(\tfrac14 \cdot 3 - \tfrac34 \cdot 1 = 0\). This is optional stopping from Level 6: without a trend the price is a martingale, and no combination of stop-loss and limit order creates an edge – it only reshapes the distribution. A market maker earns from the spread, not from exit rules.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker hat Inventar aufgebaut. Er verkauft es, sobald der Kurs um 3 Cent steigt, und sichert ab, sobald er um 2 Cent fällt. Der Kurs bewegt sich als \(W_t\) (Cent, Minuten). Wie wahrscheinlich steigt der Kurs zuerst um 3 Cent?</p>`,
          T`<p>A market maker has built up inventory. It sells as soon as the price rises by 3 cents and hedges as soon as it falls by 2 cents. The price moves as \(W_t\) (cents, minutes). How likely does the price rise by 3 cents first?</p>`),
        answer: 0.4,
        answerText: L('2/5 = 0,4', '2/5 = 0.4'),
        mistakes: [
          { value: 0.6, message: L('Vertauscht: Die nähere Grenze (2 Cent nach unten) kommt öfter zuerst.', 'Swapped: the nearer barrier (2 cents down) comes first more often.') },
          { value: 2 / 3, message: L('Das ist a/b. Im Nenner steht a + b = 5.', 'That is a/b. The denominator is a + b = 5.') }
        ],
        explain: L(T`<p>\(\tfrac{a}{a+b} = \tfrac{2}{2+3} = 0{,}4\).</p>`, T`<p>\(\tfrac{a}{a+b} = \tfrac{2}{2+3} = 0.4\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Gleiche Grenzen (3 Cent nach oben, 2 Cent nach unten), aber der Kurs bewegt sich doppelt so stark, als \(2\,W_t\). Wie viele Minuten dauert es im Mittel, bis eine Grenze erreicht ist?</p>`,
          T`<p>Same barriers (3 cents up, 2 cents down), but the price moves twice as strongly, as \(2\,W_t\). How many minutes does it take on average until a barrier is reached?</p>`),
        answer: 1.5,
        unit: L('Minuten', 'minutes'),
        percentHint: false,
        mistakes: [
          { value: 6, message: L(T`Das gälte für \(W_t\). Mit \(\sigma = 2\) wird durch \(\sigma^2 = 4\) geteilt.`, T`That would hold for \(W_t\). With \(\sigma = 2\) you divide by \(\sigma^2 = 4\).`) },
          { value: 3, message: L('Geteilt wird durch σ² = 4, nicht durch σ = 2.', 'Divide by σ² = 4, not by σ = 2.') },
          { value: 24, message: L('Mehr Volatilität verkürzt die Wartezeit: ab/σ², nicht ab · σ².', 'More volatility shortens the wait: ab/σ², not ab · σ².') }
        ],
        explain: L(T`<p>In Einheiten von \(\sigma = 2\) sind die Grenzen 1,5 und 1 entfernt: \(1{,}5 \cdot 1 = 1{,}5\) Minuten, also \(ab/\sigma^2 = 6/4 = 1{,}5\). Doppelte Volatilität heißt ein Viertel der Wartezeit.</p>`,
          T`<p>In units of \(\sigma = 2\) the barriers are 1.5 and 1 away: \(1.5 \cdot 1 = 1.5\) minutes, so \(ab/\sigma^2 = 6/4 = 1.5\). Twice the volatility means a quarter of the waiting time.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const ZS = [0.5, 1, 1.5, 2];
  // Whole numbers in TeX with a thin space as thousands separator.
  const texInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\,');
  const proc = (s) => (s === 1 ? T`\(W_t\)` : T`\(${tex(s)}\,W_t\)`);
  const phiGiven = (z) => T`\(\Phi(${tex(z)}) \approx ${tex(PHI(z))}\)`;

  function stepSizeTask(rng) {
    const n = rng.pick([4, 16, 25, 100, 400, 2500, 10000]);
    const answer = 1 / Math.sqrt(n);
    return {
      prompt: L(T`<p>Eine Irrfahrt macht \(${texInt(n)}\) Schritte pro Zeiteinheit, also \(\Delta t = \tfrac{1}{${texInt(n)}}\). Wie groß muss jeder Schritt \(\pm h\) sein, damit die Position zur Zeit 1 die Varianz 1 hat?</p>`,
        T`<p>A random walk makes \(${texInt(n)}\) steps per time unit, so \(\Delta t = \tfrac{1}{${texInt(n)}}\). How large must each step \(\pm h\) be for the position at time 1 to have variance 1?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`\(${texInt(n)}\) unabhängige Schritte mit Varianz \(h^2\) ergeben zusammen \(${texInt(n)}\,h^2\).`, T`\(${texInt(n)}\) independent steps with variance \(h^2\) give \(${texInt(n)}\,h^2\) together.`),
        T`\(h = \sqrt{\Delta t}\)`
      ],
      solution: T`\(${texInt(n)}\,h^2 = 1 \Rightarrow h = \sqrt{1/${texInt(n)}} = ${tex(answer, 4)}\).`,
      mistakes: addMistake([], 1 / n, answer, L('Das ist Δt. Die Schrittgröße ist √Δt.', 'That is Δt. The step size is √Δt.'))
    };
  }

  function sdTask(rng) {
    let t, s;
    do { // not s = √t, where the answer would just repeat t (2 W_4, 0.5 W_0.25)
      t = rng.pick([0.25, 2.25, 4, 9, 16, 25, 36]);
      s = rng.pick([1, 1, 2, 3, 0.5]);
    } while (s * Math.sqrt(t) === t);
    const answer = s * Math.sqrt(t);
    const what = s === 1 ? T`\(W_{${tex(t)}}\)` : T`\(${tex(s)}\,W_{${tex(t)}}\)`;
    const mistakes = addMistake([], s * s * t, answer, L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.'));
    addMistake(mistakes, s * t, answer, L('Die Standardabweichung wächst mit √t, nicht mit t.', 'The standard deviation grows with √t, not with t.'));
    return {
      prompt: L(T`<p>\(W\) ist eine Brownsche Bewegung. Wie groß ist die Standardabweichung von ${what}?</p>`,
        T`<p>\(W\) is a Brownian motion. What is the standard deviation of ${what}?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`\(W_t \sim N(0, t)\) hat die Standardabweichung \(\sqrt t\).`, T`\(W_t \sim N(0, t)\) has standard deviation \(\sqrt t\).`),
        L(T`Ein Faktor \(\sigma\) vor \(W_t\) multipliziert die Standardabweichung mit \(\sigma\).`, T`A factor \(\sigma\) in front of \(W_t\) multiplies the standard deviation by \(\sigma\).`)
      ],
      solution: s === 1 ? T`\(\sqrt{${tex(t)}} = ${tex(answer)}\).` : T`\(${tex(s)} \cdot \sqrt{${tex(t)}} = ${tex(answer)}\).`,
      mistakes
    };
  }

  function incrementChoice(rng) {
    let s;
    let t;
    do {
      s = rng.int(1, 6);
      t = s + rng.int(2, 6);
    } while (new Set([t - s, t, t + s, (t - s) * (t - s)]).size < 4);
    const options = [
      { value: 'diff', label: T`\(N(0,\ ${t - s})\)` },
      { value: 'end', label: T`\(N(0,\ ${t})\)`, why: L(T`Das ist die Verteilung von \(W_{${t}}\) selbst. Der Zuwachs enthält nur die Zeit von ${s} bis ${t}.`, T`That is the distribution of \(W_{${t}}\) itself. The increment only contains the time from ${s} to ${t}.`) },
      { value: 'sum', label: T`\(N(0,\ ${t + s})\)`, why: L('Für den Zuwachs werden die Zeiten nicht addiert: Nur die Länge des Fensters zählt.', 'The times are not added for an increment: only the length of the window counts.') },
      { value: 'sq', label: T`\(N(0,\ ${(t - s) * (t - s)})\)`, why: L('Die Varianz wächst linear mit der Länge des Fensters, nicht quadratisch.', 'The variance grows linearly with the length of the window, not quadratically.') }
    ];
    return {
      type: 'choice',
      prompt: L(T`<p>Welche Verteilung hat der Zuwachs \(W_{${t}} - W_{${s}}\) einer Brownschen Bewegung?</p>`,
        T`<p>Which distribution does the increment \(W_{${t}} - W_{${s}}\) of a Brownian motion have?</p>`),
      options: rng.shuffle(options),
      answer: 'diff',
      hints: [L('Nur die Länge des Zeitfensters zählt, nicht seine Lage.', 'Only the length of the time window counts, not where it lies.')],
      solution: T`\(W_{${t}} - W_{${s}} \sim N(0,\ ${t} - ${s}) = N(0,\ ${t - s})\).`
    };
  }

  function qvTask(rng) {
    const s = rng.pick([0.5, 1, 1.5, 2, 3]);
    const T0 = rng.pick([10, 30, 60, 120]);
    const answer = s * s * T0;
    const mistakes = addMistake([], s * T0, answer, L('σ geht quadriert ein.', 'σ enters squared.'));
    addMistake(mistakes, T0, answer, L('Der Faktor σ² fehlt.', 'The factor σ² is missing.'));
    return {
      prompt: L(T`<p>Ein Mittelkurs bewegt sich als ${proc(s)} (Cent, Minuten). Welchen Wert erwartest du für die Summe der quadrierten Minutenänderungen über ${T0} Minuten?</p>`,
        T`<p>A mid-price moves as ${proc(s)} (cents, minutes). What value do you expect for the sum of the squared one-minute changes over ${T0} minutes?</p>`),
      answer,
      unit: L('Cent²', 'cents²'),
      percentHint: false,
      hints: [
        L(T`Über \([0, T]\) ist \(\sum (\Delta W)^2 \approx T\).`, T`Over \([0, T]\), \(\sum (\Delta W)^2 \approx T\).`),
        L(T`Mit dem Faktor \(\sigma\) wird jedes Quadrat mit \(\sigma^2\) multipliziert.`, T`With the factor \(\sigma\), every square is multiplied by \(\sigma^2\).`)
      ],
      solution: T`\(\sigma^2 T = ${pw(s, 2)} \cdot ${T0} = ${tex(answer)}\).`,
      mistakes
    };
  }

  function tailTask(rng) {
    const z = rng.pick(ZS);
    const r = rng.pick([1, 2, 3, 4, 5]);
    const t = r * r;
    const c = z * r;
    const P = PHI(z);
    const kind = rng.pick(['up', 'down', 'both', 'inside']);
    const formula = {
      up: (p) => 1 - p,
      down: (p) => 1 - p,
      both: (p) => 2 * (1 - p),
      inside: (p) => 2 * p - 1
    }[kind];
    const answer = formula(P);
    const ev = {
      up: T`\(P(W_{${t}} \gt ${tex(c)})\)`,
      down: T`\(P(W_{${t}} \lt -${tex(c)})\)`,
      both: T`\(P(|W_{${t}}| \gt ${tex(c)})\)`,
      inside: T`\(P(|W_{${t}}| \le ${tex(c)})\)`
    }[kind];
    const steps = {
      up: T`1 - \Phi(${tex(z)})`,
      down: T`1 - \Phi(${tex(z)})`,
      both: T`2\,(1 - \Phi(${tex(z)}))`,
      inside: T`2\,\Phi(${tex(z)}) - 1`
    }[kind];
    const mistakes = [];
    if (kind === 'up' || kind === 'down') {
      addMistake(mistakes, P, answer, L('Das ist die Fläche auf der anderen Seite.', 'That is the area on the other side.'));
      addMistake(mistakes, 2 * (1 - P), answer, L('Das sind beide Ränder. Gefragt ist nur einer.', 'That is both tails. Only one is wanted.'));
    } else if (kind === 'both') {
      addMistake(mistakes, 1 - P, answer, L('Das ist nur ein Rand. Der andere ist genauso groß.', 'That is only one tail. The other one is just as large.'));
      addMistake(mistakes, 2 * P - 1, answer, L('Das ist der Anteil innerhalb.', 'That is the share inside.'));
    } else {
      addMistake(mistakes, P, answer, L('Φ(z) ist P(W ≤ c) – der untere Rand muss noch weg.', 'Φ(z) is P(W ≤ c) – the lower tail still has to go.'));
      addMistake(mistakes, 2 * (1 - P), answer, L('Das ist der Anteil außerhalb.', 'That is the share outside.'));
    }
    if (t > 1) addMistake(mistakes, formula(Phi(c / t)), answer, L('Standardisiere mit √t, nicht mit t.', 'Standardise with √t, not with t.'));
    return {
      prompt: L(T`<p>\(W\) ist eine Brownsche Bewegung. Wie groß ist ${ev}? Nutze ${phiGiven(z)}.</p>`,
        T`<p>\(W\) is a Brownian motion. What is ${ev}? Use ${phiGiven(z)}.</p>`),
      answer,
      hints: [
        L(T`\(W_{${t}}\) hat die Standardabweichung \(\sqrt{${t}} = ${r}\): \(z = ${tex(c)}/${r}\).`, T`\(W_{${t}}\) has standard deviation \(\sqrt{${t}} = ${r}\): \(z = ${tex(c)}/${r}\).`),
        L('Die Glocke ist symmetrisch um 0.', 'The bell is symmetric around 0.')
      ],
      solution: T`\(z = ${tex(c)}/\sqrt{${t}} = ${tex(z)}\): \(${steps} = ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function reflectTask(rng) {
    const z = rng.pick(ZS);
    const r = rng.pick([1, 2, 3, 4]);
    const t = r * r;
    const a = z * r;
    const P = PHI(z);
    const answer = 2 * (1 - P);
    const mistakes = addMistake([], 1 - P, answer, L(T`Das ist nur \(P(W_t \ge a)\). Das Spiegelungsprinzip verdoppelt.`, T`That is only \(P(W_t \ge a)\). The reflection principle doubles it.`));
    if (t > 1) addMistake(mistakes, 2 * (1 - Phi(a / t)), answer, L('z = a/√t, nicht a/t.', 'z = a/√t, not a/t.'));
    return {
      prompt: L(T`<p>Wie wahrscheinlich erreicht eine Brownsche Bewegung bis zur Zeit \(t = ${t}\) mindestens die Höhe \(${tex(a)}\), also \(P\big(\max_{s \le ${t}} W_s \ge ${tex(a)}\big)\)? Nutze ${phiGiven(z)}.</p>`,
        T`<p>How likely does a Brownian motion reach at least the level \(${tex(a)}\) by time \(t = ${t}\), that is \(P\big(\max_{s \le ${t}} W_s \ge ${tex(a)}\big)\)? Use ${phiGiven(z)}.</p>`),
      answer,
      hints: [
        L(T`Spiegelungsprinzip: \(P(\max_{s \le t} W_s \ge a) = 2\,P(W_t \ge a)\).`, T`Reflection principle: \(P(\max_{s \le t} W_s \ge a) = 2\,P(W_t \ge a)\).`),
        T`\(z = a/\sqrt t\)`
      ],
      solution: T`\(z = ${tex(a)}/\sqrt{${t}} = ${tex(z)}\): \(2\,(1 - ${tex(P)}) = ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function conditionalTask(rng) {
    const s = rng.int(1, 3);
    const d = rng.pick([1, 4, 9]);
    const r = Math.sqrt(d);
    const t = s + d;
    const x = rng.pick([-2, -1, 1, 2, 3]);
    const z = rng.pick(ZS);
    const P = PHI(z);
    const kind = rng.pick(['above', 'below', 'aboveNear']);
    const y = kind === 'above' ? x + z * r : x - z * r;
    const rel = kind === 'below' ? '\\lt' : '\\gt';
    // P(W_t ⋚ y | W_s = x) as a function of the standardised distance.
    const formula = (zz, p) => (kind === 'aboveNear' ? p(zz) : 1 - p(zz));
    const answer = formula(z, () => P);
    const mistakes = addMistake([], formula(z, () => 1 - P), answer, L('Das ist die Fläche auf der anderen Seite.', 'That is the area on the other side.'));
    addMistake(mistakes, formula(Math.abs(y - x) / Math.sqrt(t), Phi), answer, L(T`Bis \(t = ${t}\) bleiben nur ${d === 1 ? 'eine Zeiteinheit' : d + ' Zeiteinheiten'} Zufall, nicht ${t}.`, T`Only ${d === 1 ? 'one time unit' : d + ' time units'} of randomness remain until \(t = ${t}\), not ${t}.`));
    return {
      prompt: L(T`<p>Du weißt: \(W_{${s}} = ${x}\). Wie wahrscheinlich ist dann \(W_{${t}} ${rel} ${tex(y)}\)? Nutze ${phiGiven(z)}.</p>`,
        T`<p>You know: \(W_{${s}} = ${x}\). How likely is \(W_{${t}} ${rel} ${tex(y)}\) then? Use ${phiGiven(z)}.</p>`),
      answer,
      hints: [
        L(T`\(W_{${t}} = ${x} + (W_{${t}} - W_{${s}})\) mit \(W_{${t}} - W_{${s}} \sim N(0, ${d})\), unabhängig von \(W_{${s}}\).`, T`\(W_{${t}} = ${x} + (W_{${t}} - W_{${s}})\) with \(W_{${t}} - W_{${s}} \sim N(0, ${d})\), independent of \(W_{${s}}\).`),
        L('Standardisiere den Abstand mit der Standardabweichung des Zuwachses.', 'Standardise the distance with the standard deviation of the increment.')
      ],
      solution: L(T`Der Zuwachs muss ${rel === '\\gt' ? 'größer' : 'kleiner'} als \(${tex(y - x)}\) sein, mit Standardabweichung \(\sqrt{${d}} = ${r}\): \(z = ${tex(z)}\), also \(${kind === 'aboveNear' ? T`\Phi(${tex(z)})` : T`1 - \Phi(${tex(z)})`} = ${tex(answer, 4)}\).`,
        T`The increment must be ${rel === '\\gt' ? 'greater' : 'less'} than \(${tex(y - x)}\), with standard deviation \(\sqrt{${d}} = ${r}\): \(z = ${tex(z)}\), so \(${kind === 'aboveNear' ? T`\Phi(${tex(z)})` : T`1 - \Phi(${tex(z)})`} = ${tex(answer, 4)}\).`),
      mistakes
    };
  }

  const ABS_CASES = [[1, 0.01], [1, 0.0025], [1, 0.0001], [4, 0.04], [4, 0.01], [9, 0.01], [4, 0.0004]];

  function absSumTask(rng) {
    const [T0, dt] = rng.pick(ABS_CASES);
    const n = Math.round(T0 / dt);
    const root = Math.round(Math.sqrt(dt) * 1e6) / 1e6;
    const answer = Math.round(n * ABS_FACTOR * root * 1e6) / 1e6;
    const mistakes = addMistake([], T0, answer, L('Das ist die quadratische Variation. Gefragt ist die Summe der Beträge.', 'That is the quadratic variation. The sum of sizes is wanted.'));
    addMistake(mistakes, n * ABS_FACTOR * dt, answer, L('Der mittlere Betrag ist 0,8 · √Δt, nicht 0,8 · Δt.', 'The average size is 0.8 · √Δt, not 0.8 · Δt.'));
    addMistake(mistakes, ABS_FACTOR * root, answer, L('Das ist ein einzelner Betrag. Es sind n davon.', 'That is a single size. There are n of them.'));
    return {
      prompt: L(T`<p>Ein Brownscher Pfad auf \([0, ${T0}]\) wird in \(n = ${texInt(n)}\) gleich lange Stücke zerlegt. Wie groß ist die Summe der Beträge \(\sum |\Delta W|\) ungefähr? Nutze \(E|\Delta W| \approx 0{,}8\sqrt{\Delta t}\).</p>`,
        T`<p>A Brownian path on \([0, ${T0}]\) is cut into \(n = ${texInt(n)}\) pieces of equal length. Roughly how large is the sum of sizes \(\sum |\Delta W|\)? Use \(E|\Delta W| \approx 0.8\sqrt{\Delta t}\).</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`Die Stücke sind \(\Delta t = ${T0}/${texInt(n)}\) lang.`, T`The pieces are \(\Delta t = ${T0}/${texInt(n)}\) long.`),
        L(T`Summe \(\approx n \cdot 0{,}8\sqrt{\Delta t}\).`, T`Sum \(\approx n \cdot 0.8\sqrt{\Delta t}\).`)
      ],
      solution: T`\(\Delta t = ${tex(dt)}\), \(\sqrt{\Delta t} = ${tex(root)}\): \(${texInt(n)} \cdot ${tex(ABS_FACTOR)} \cdot ${tex(root)} = ${tex(answer)}\).`,
      mistakes
    };
  }

  function bracketTask(rng) {
    let a;
    let b;
    do {
      a = rng.int(1, 5);
      b = rng.int(1, 6);
    } while (a === b);
    const s = rng.pick([1, 1, 2, 0.5]);
    const kind = rng.pick(['prob', 'time']);
    const setting = L(T`<p>Du hältst 1 Stück. Deine Take-Profit-Order liegt ${b} Cent über dem Mittelkurs, dein Stop-Loss ${a} Cent darunter. Der Mittelkurs bewegt sich als ${proc(s)} (Cent, Minuten).`,
      T`<p>You hold 1 unit. Your take-profit order sits ${b} ${b === 1 ? 'cent' : 'cents'} above the mid-price, your stop-loss ${a} ${a === 1 ? 'cent' : 'cents'} below. The mid-price moves as ${proc(s)} (cents, minutes).`);
    if (kind === 'prob') {
      const answer = a / (a + b);
      const mistakes = addMistake([], b / (a + b), answer, L('Vertauscht: Die nähere Grenze kommt öfter zuerst.', 'Swapped: the nearer barrier comes first more often.'));
      addMistake(mistakes, a / b, answer, L('Im Nenner steht der ganze Abstand a + b.', 'The denominator is the whole distance a + b.'));
      return {
        prompt: setting + L(' Wie wahrscheinlich wird zuerst der Take-Profit ausgeführt?</p>', ' How likely is the take-profit executed first?</p>'),
        answer,
        hints: [
          L(T`Ruin des Spielers: \(+b\) vor \(-a\) mit Wahrscheinlichkeit \(\tfrac{a}{a+b}\).`, T`Gambler’s ruin: \(+b\) before \(-a\) with probability \(\tfrac{a}{a+b}\).`),
          L('Der Faktor σ ändert die Reihenfolge nicht, nur das Tempo.', 'The factor σ does not change the order, only the speed.')
        ],
        solution: T`\(\tfrac{a}{a+b} = \tfrac{${a}}{${a} + ${b}} = ${tex(answer, 4)}\).`,
        mistakes
      };
    }
    const answer = (a * b) / (s * s);
    const mistakes = addMistake([], a * b, answer, L(T`Mit \(\sigma W_t\) wird durch \(\sigma^2\) geteilt.`, T`With \(\sigma W_t\) you divide by \(\sigma^2\).`));
    addMistake(mistakes, (a * b) / s, answer, L('Geteilt wird durch σ², nicht durch σ.', 'Divide by σ², not by σ.'));
    addMistake(mistakes, (a + b) / (s * s), answer, L('Die Dauer ist das Produkt ab, nicht die Summe.', 'The duration is the product ab, not the sum.'));
    return {
      prompt: setting + L(' Wie viele Minuten dauert es im Mittel, bis eine der beiden Orders ausgeführt wird?</p>', ' How many minutes does it take on average until one of the two orders is executed?</p>'),
      answer,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Für \(W_t\): erwartete Dauer \(ab\).`, T`For \(W_t\): expected duration \(ab\).`),
        L(T`Für \(\sigma W_t\): \(ab/\sigma^2\).`, T`For \(\sigma W_t\): \(ab/\sigma^2\).`)
      ],
      solution: T`\(ab/\sigma^2 = ${a} \cdot ${b} / ${pw(s, 2)} = ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function touchSigmaTask(rng) {
    const z = rng.pick(ZS);
    const s = rng.pick([0.5, 1.5, 2, 3]);
    const r = rng.pick([1, 2, 3, 4]);
    const t = r * r;
    const a = Math.round(z * s * r * 1000) / 1000;
    const P = PHI(z);
    const answer = 2 * (1 - P);
    const mistakes = addMistake([], 1 - P, answer, L('Das ist nur „liegt am Ende darüber“. Berühren ist doppelt so wahrscheinlich.', 'That is only “is above at the end”. Touching is twice as likely.'));
    if (t > 1) addMistake(mistakes, 2 * (1 - Phi(a / (s * t))), answer, L('Die Standardabweichung ist σ√t, nicht σt.', 'The standard deviation is σ√t, not σt.'));
    addMistake(mistakes, 2 * (1 - Phi(a / r)), answer, L('Der Faktor σ fehlt in der Standardabweichung.', 'The factor σ is missing from the standard deviation.'));
    return {
      prompt: L(T`<p>Der Mittelkurs bewegt sich als \(${tex(s)}\,W_t\) (Cent, Minuten). Deine Verkaufs-Limit-Order liegt ${num(a, 3)} Cent darüber. Wie wahrscheinlich berührt der Kurs sie innerhalb von ${t === 1 ? 'einer Minute' : t + ' Minuten'}? Nutze ${phiGiven(z)}.</p>`,
        T`<p>The mid-price moves as \(${tex(s)}\,W_t\) (cents, minutes). Your sell limit order sits ${num(a, 3)} ${a === 1 ? 'cent' : 'cents'} above it. How likely does the price touch it within ${t === 1 ? 'one minute' : t + ' minutes'}? Use ${phiGiven(z)}.</p>`),
      answer,
      hints: [
        L(T`Standardabweichung nach \(t\) Minuten: \(\sigma\sqrt t\).`, T`Standard deviation after \(t\) minutes: \(\sigma\sqrt t\).`),
        L('Spiegelungsprinzip: Berühren ist doppelt so wahrscheinlich wie „am Ende darüber“.', 'Reflection principle: touching is twice as likely as “above at the end”.')
      ],
      solution: T`\(\sigma\sqrt t = ${tex(s)} \cdot ${r} = ${tex(s * r)}\), \(z = ${tex(a)}/${tex(s * r)} = ${tex(z)}\): \(2\,(1 - ${tex(P)}) = ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  function horizonTask(rng) {
    const z = rng.pick([0.5, 1, 2]);
    const s = rng.pick([1, 2, 0.5]);
    const r = rng.pick([2, 3, 4, 5]);
    const t = r * r;
    const a = z * s * r;
    const P = PHI(z);
    const p = p3(2 * (1 - P));
    const mistakes = addMistake([], r, t, L('Das ist √t. Quadriere noch.', 'That is √t. Square it.'));
    if (s !== 1) addMistake(mistakes, (a / z) * (a / z), t, L('Der Faktor σ fehlt: z = a/(σ√t).', 'The factor σ is missing: z = a/(σ√t).'));
    return {
      prompt: L(T`<p>Der Mittelkurs bewegt sich als ${proc(s)} (Cent, Minuten). Eine Limit-Order liegt ${num(a, 3)} Cent darüber. Nach wie vielen Minuten ist die Wahrscheinlichkeit, dass der Kurs sie berührt hat, auf \(${tex(p, 6)}\) gestiegen? Nutze ${phiGiven(z)}.</p>`,
        T`<p>The mid-price moves as ${proc(s)} (cents, minutes). A limit order sits ${num(a, 3)} ${a === 1 ? 'cent' : 'cents'} above it. After how many minutes has the probability that the price has touched it risen to \(${tex(p, 6)}\)? Use ${phiGiven(z)}.</p>`),
      answer: t,
      unit: L('Minuten', 'minutes'),
      percentHint: false,
      hints: [
        L(T`Setze \(2\,(1 - \Phi(z)) = ${tex(p, 6)}\). Welches \(z\) passt?`, T`Set \(2\,(1 - \Phi(z)) = ${tex(p, 6)}\). Which \(z\) fits?`),
        L(T`\(z = \dfrac{a}{\sigma\sqrt t}\) – nach \(t\) auflösen.`, T`\(z = \dfrac{a}{\sigma\sqrt t}\) – solve for \(t\).`)
      ],
      solution: L(T`\(1 - ${tex(p, 6)}/2 \approx ${tex(P)} = \Phi(${tex(z)})\), also \(\tfrac{${tex(a)}}{${tex(s)}\sqrt t} = ${tex(z)}\): \(\sqrt t = ${r}\), \(t = ${t}\) Minuten.`,
        T`\(1 - ${tex(p, 6)}/2 \approx ${tex(P)} = \Phi(${tex(z)})\), so \(\tfrac{${tex(a)}}{${tex(s)}\sqrt t} = ${tex(z)}\): \(\sqrt t = ${r}\), \(t = ${t}\) minutes.`),
      mistakes
    };
  }

  function realisedVolTask(rng) {
    const s = rng.pick([0.5, 1.5, 2, 2.5, 3, 4]);
    const T0 = rng.pick([60, 100, 240, 390]);
    const R = s * s * T0;
    const mistakes = addMistake([], s * s, s, L('Das ist σ². Zieh noch die Wurzel.', 'That is σ². Take the square root.'));
    addMistake(mistakes, Math.sqrt(R), s, L('Teile zuerst durch die Zeit T.', 'First divide by the time T.'));
    addMistake(mistakes, R / T0 / 2, s, L('σ² = R/T, und σ ist die Wurzel daraus – nicht die Hälfte.', 'σ² = R/T, and σ is its square root – not half of it.'));
    return {
      prompt: L(T`<p>Du addierst die quadrierten Minutenänderungen eines Mittelkurses über ${T0} Minuten und erhältst ${num(R, 2)} Cent². Schätze \(\sigma\) im Modell \(\sigma W_t\) (Cent, Minuten).</p>`,
        T`<p>You add up the squared one-minute changes of a mid-price over ${T0} minutes and get ${num(R, 2)} cents². Estimate \(\sigma\) in the model \(\sigma W_t\) (cents, minutes).</p>`),
      answer: s,
      percentHint: false,
      hints: [
        L(T`Die realisierte Varianz schätzt \(\sigma^2 T\).`, T`The realised variance estimates \(\sigma^2 T\).`),
        T`\(\sigma = \sqrt{R/T}\)`
      ],
      solution: T`\(\sigma^2 \approx ${tex(R, 2)}/${T0} = ${tex(s * s, 4)}\), \(\sigma \approx ${tex(s)}\).`,
      mistakes
    };
  }

  function stayBelowTask(rng) {
    const z = rng.pick(ZS);
    const r = rng.pick([1, 2, 3, 4]);
    const t = r * r;
    const a = z * r;
    const P = PHI(z);
    const answer = 2 * P - 1;
    const mistakes = addMistake([], P, answer, L(T`Das ist \(P(W_t \lt a)\). Darin stecken Pfade, die \(a\) berührt haben und zurückgefallen sind.`, T`That is \(P(W_t \lt a)\). It contains paths that touched \(a\) and fell back.`));
    addMistake(mistakes, 2 * (1 - P), answer, L('Das ist die Wahrscheinlichkeit, a zu berühren – das Gegenereignis.', 'That is the probability of touching a – the complement.'));
    return {
      prompt: L(T`<p>Wie wahrscheinlich bleibt eine Brownsche Bewegung bis zur Zeit \(t = ${t}\) die ganze Zeit <strong>unter</strong> \(${tex(a)}\)? Nutze ${phiGiven(z)}.</p>`,
        T`<p>How likely does a Brownian motion stay <strong>below</strong> \(${tex(a)}\) the whole time up to \(t = ${t}\)? Use ${phiGiven(z)}.</p>`),
      answer,
      hints: [
        L('Gegenereignis: a bis t berühren – mit dem Spiegelungsprinzip.', 'Complement: touching a by t – use the reflection principle.'),
        T`\(z = a/\sqrt t\)`
      ],
      solution: T`\(z = ${tex(a)}/\sqrt{${t}} = ${tex(z)}\): \(1 - 2\,(1 - ${tex(P)}) = 2 \cdot ${tex(P)} - 1 = ${tex(answer, 4)}\).`,
      mistakes
    };
  }

  SL.registerPractice(AREA, 7, [
    { difficulty: 1, gen: stepSizeTask },
    { difficulty: 1, gen: sdTask },
    { difficulty: 1, gen: incrementChoice },
    { difficulty: 1, gen: qvTask },
    { difficulty: 2, gen: tailTask },
    { difficulty: 2, gen: reflectTask },
    { difficulty: 2, gen: conditionalTask },
    { difficulty: 2, gen: absSumTask },
    { difficulty: 3, gen: bracketTask },
    { difficulty: 3, gen: touchSigmaTask },
    { difficulty: 3, gen: horizonTask },
    { difficulty: 3, gen: realisedVolTask },
    { difficulty: 3, gen: stayBelowTask }
  ]);

  // ---------- Market-making link: what this level is for ----------
  {
    // Typical wrong results; near misses (within 2 %) and repeats are left out, so that a rounded answer still counts.
    const distinct = (answer, list) => list.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer)
      && list.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
    // The table values of Φ that the level uses.
    const PHI_TABLE = [{ z: 1, phi: 0.8413 }, { z: 1.5, phi: 0.9332 }, { z: 2, phi: 0.9772 }];
    const CENT = L('Cent', 'cents');
    const walk = (sig) => (sig === 1 ? 'W_t' : tex(sig) + T`\,W_t`);
    const model = (sig) => L(T`Der Mittelkurs bewegt sich im Modell als Brownsche Bewegung ohne Drift, \(${walk(sig)}\) (Cent, Minuten), also mit \(\sigma = ${tex(sig)}\) Cent pro \(\sqrt{\text{Minute}}\).`,
      T`In the model the mid-price moves as Brownian motion without drift, \(${walk(sig)}\) (cents, minutes), so with \(\sigma = ${tex(sig)}\) ${sig === 1 ? 'cent' : 'cents'} per \(\sqrt{\text{minute}}\).`);

    // Direct application: price risk grows like the square root of time.
    const mmPriceRisk = (rng) => {
      const sig = rng.pick([0.5, 1, 1.5, 2, 3]);
      const t = rng.pick([4, 9, 16, 25, 36]);
      const answer = sig * Math.sqrt(t);
      return {
        prompt: L(T`<p>${model(sig)} Du hältst dein Inventar ${t} Minuten lang. Wie groß ist die Standardabweichung der Kursänderung in dieser Zeit?</p>`,
          T`<p>${model(sig)} You hold your inventory for ${t} minutes. What is the standard deviation of the price change over this time?</p>`),
        answer,
        unit: CENT,
        percentHint: false,
        hints: [
          L(T`\(W_t\) hat die Varianz \(t\), also die Standardabweichung \(\sqrt t\).`, T`\(W_t\) has variance \(t\), so standard deviation \(\sqrt t\).`),
          L(T`Standardabweichung \(\sigma\sqrt t\).`, T`Standard deviation \(\sigma\sqrt t\).`)
        ],
        solution: L(T`\(${tex(sig)} \cdot \sqrt{${t}} = ${tex(sig)} \cdot ${Math.sqrt(t)} = ${tex(answer)}\) Cent. Viermal so lange halten verdoppelt nur das Risiko.`,
          T`\(${tex(sig)} \cdot \sqrt{${t}} = ${tex(sig)} \cdot ${Math.sqrt(t)} = ${tex(answer)}\) cents. Holding four times as long only doubles the risk.`),
        mistakes: distinct(answer, [
          { value: sig * t, message: L(T`Das Risiko wächst mit \(\sqrt t\), nicht mit \(t\).`, T`The risk grows with \(\sqrt t\), not with \(t\).`) },
          { value: sig * sig * t, message: L(T`Das ist die Varianz \(\sigma^2 t\). Gefragt ist die Standardabweichung.`, T`That is the variance \(\sigma^2 t\). The question asks for the standard deviation.`) }
        ])
      };
    };

    // Two steps: the reflection principle for a stop-loss.
    const mmStopTouch = (rng) => {
      const row = rng.pick(PHI_TABLE);
      const sig = rng.pick([1, 2, 3]);
      const t = rng.pick([1, 4, 9, 16]);
      const sd = sig * Math.sqrt(t);
      const d = row.z * sd;
      const answer = 2 * (1 - row.phi);
      return {
        prompt: L(T`<p>${model(sig)} Dein Stop-Loss liegt ${num(d)} Cent unter dem Kurs. Wie wahrscheinlich wird er innerhalb von ${t === 1 ? '1 Minute' : t + ' Minuten'} berührt? Nutze \(\Phi(${tex(row.z)}) \approx ${tex(row.phi)}\).</p>`,
          T`<p>${model(sig)} Your stop-loss is ${num(d)} ${d === 1 ? 'cent' : 'cents'} below the price. How likely is it to be touched within ${t === 1 ? '1 minute' : t + ' minutes'}? Use \(\Phi(${tex(row.z)}) \approx ${tex(row.phi)}\).</p>`),
        answer,
        hints: [
          L(T`Standardabweichung nach ${t} Minuten: \(${tex(sig)}\sqrt{${t}} = ${tex(sd)}\) Cent, also \(z = ${tex(d)}/${tex(sd)} = ${tex(row.z)}\).`, T`Standard deviation after ${t} minutes: \(${tex(sig)}\sqrt{${t}} = ${tex(sd)}\) cents, so \(z = ${tex(d)}/${tex(sd)} = ${tex(row.z)}\).`),
          L(T`Spiegelungsprinzip (nach unten genauso wie nach oben): \(P(\text{berührt}) = 2\,P(\text{endet jenseits}) = 2\,(1 - \Phi(z))\).`, T`Reflection principle (downwards just as upwards): \(P(\text{touched}) = 2\,P(\text{ends beyond}) = 2\,(1 - \Phi(z))\).`)
        ],
        solution: L(T`\(z = ${tex(row.z)}\), \(2\,(1 - ${tex(row.phi)}) = ${tex(answer, 4)}\). Nur auf den Endstand zu schauen, ergäbe die Hälfte, \(${tex(1 - row.phi, 4)}\).`,
          T`\(z = ${tex(row.z)}\), \(2\,(1 - ${tex(row.phi)}) = ${tex(answer, 4)}\). Looking only at the final price would give half of that, \(${tex(1 - row.phi, 4)}\).`),
        mistakes: distinct(answer, [
          { value: 1 - row.phi, message: L('Das ist die Wahrscheinlichkeit, am Ende unter dem Stop zu liegen. Berührt wird er doppelt so oft (Spiegelungsprinzip).', 'That is the probability of ending below the stop. It is touched twice as often (reflection principle).') },
          { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass der Stop nicht berührt wird.', 'That is the probability that the stop is not touched.') }
        ])
      };
    };

    // Small decision: how far away must the stop-loss be?
    const mmStopDistance = (rng) => {
      const row = rng.pick(PHI_TABLE);
      const sig = rng.pick([1, 1.5, 2, 3]);
      const t = rng.pick([4, 9, 16]);
      const target = 2 * (1 - row.phi);
      const answer = row.z * sig * Math.sqrt(t);
      return {
        prompt: L(T`<p>${model(sig)} Du willst einen Stop-Loss unter den Kurs legen, der innerhalb von ${t} Minuten nur mit Wahrscheinlichkeit \(${tex(target, 4)}\) berührt wird. Wie viele Cent unter dem Kurs muss er liegen? Nutze \(\Phi(${tex(row.z)}) \approx ${tex(row.phi)}\).</p>`,
          T`<p>${model(sig)} You want to place a stop-loss below the price that is touched within ${t} minutes only with probability \(${tex(target, 4)}\). How many cents below the price must it be? Use \(\Phi(${tex(row.z)}) \approx ${tex(row.phi)}\).</p>`),
        answer,
        unit: CENT,
        percentHint: false,
        hints: [
          L(T`Spiegelungsprinzip: \(2\,(1 - \Phi(z)) = ${tex(target, 4)}\). Welches \(z\) passt zum angegebenen Wert von \(\Phi\)?`, T`Reflection principle: \(2\,(1 - \Phi(z)) = ${tex(target, 4)}\). Which \(z\) fits the given value of \(\Phi\)?`),
          L(T`Der Abstand ist \(z\) Standardabweichungen: \(z \cdot \sigma\sqrt t\).`, T`The distance is \(z\) standard deviations: \(z \cdot \sigma\sqrt t\).`)
        ],
        solution: L(T`\(2\,(1 - ${tex(row.phi)}) = ${tex(target, 4)}\), also \(z = ${tex(row.z)}\). Abstand \(${tex(row.z)} \cdot ${tex(sig)} \cdot \sqrt{${t}} = ${tex(answer)}\) Cent.`,
          T`\(2\,(1 - ${tex(row.phi)}) = ${tex(target, 4)}\), so \(z = ${tex(row.z)}\). Distance \(${tex(row.z)} \cdot ${tex(sig)} \cdot \sqrt{${t}} = ${tex(answer)}\) cents.`),
        mistakes: distinct(answer, [
          { value: row.z * sig * t, message: L(T`Die Standardabweichung wächst mit \(\sqrt t\), nicht mit \(t\).`, T`The standard deviation grows with \(\sqrt t\), not with \(t\).`) },
          { value: row.z * Math.sqrt(t), message: L(T`Das σ fehlt: Eine Standardabweichung sind \(\sigma\sqrt t\) Cent.`, T`The σ is missing: one standard deviation is \(\sigma\sqrt t\) cents.`) },
          { value: row.z * sig * sig * t, message: L(T`Das ist mit der Varianz gerechnet. Der Abstand zählt in Standardabweichungen \(\sigma\sqrt t\).`, T`That uses the variance. The distance counts in standard deviations \(\sigma\sqrt t\).`) }
        ])
      };
    };

    SL.registerBridge(AREA, 7, {
      title: L('Wie weit läuft der Kurs, während du hältst?', 'How far does the price move while you hold?'),
      summary: L('Die Brownsche Bewegung beschreibt das Kursrisiko deines Inventars: Es wächst mit der Wurzel der Zeit, und Kursmarken werden öfter berührt, als der Endstand vermuten lässt.',
        'Brownian motion describes the price risk of your inventory: it grows with the square root of time, and price levels are touched more often than the final price suggests.'),
      situation: L(T`<p>Du hältst Inventar, und der Mittelkurs schwankt mit \(\sigma = 2\) Cent pro \(\sqrt{\text{Minute}}\). Wie weit kann er in 16 Minuten laufen? Dein Stop-Loss liegt 8 Cent unter dem Kurs: Wie wahrscheinlich wird er innerhalb von 4 Minuten ausgelöst?</p>`,
        T`<p>You hold inventory, and the mid-price moves with \(\sigma = 2\) cents per \(\sqrt{\text{minute}}\). How far can it travel in 16 minutes? Your stop-loss is 8 cents below the price: how likely is it to be triggered within 4 minutes?</p>`),
      contributes: L(T`<p>Im Modell ist der Mittelkurs \(2\,W_t\) (Cent, Minuten): Die Kursänderung über \(t\) Minuten ist normalverteilt mit Standardabweichung \(2\sqrt t\), über 16 Minuten also 8 Cent. Nach 4 Minuten sind es \(2\sqrt 4 = 4\) Cent, der Stop liegt \(z = 2\) Standardabweichungen entfernt. Das Spiegelungsprinzip verdoppelt die Wahrscheinlichkeit für den Endstand: \[2\,(1 - \Phi(2)) \approx ${tex(2 * (1 - 0.9772), 4)}.\] Wer nur auf den Endstand schaut, sieht die Hälfte des Risikos. σ selbst schätzt du aus der realisierten Varianz.</p>`,
        T`<p>In the model the mid-price is \(2\,W_t\) (cents, minutes): the price change over \(t\) minutes is normal with standard deviation \(2\sqrt t\), so 8 cents over 16 minutes. After 4 minutes it is \(2\sqrt 4 = 4\) cents, and the stop is \(z = 2\) standard deviations away. The reflection principle doubles the probability for the final price: \[2\,(1 - \Phi(2)) \approx ${tex(2 * (1 - 0.9772), 4)}.\] Looking only at the final price shows half the risk. You estimate σ itself from the realised variance.</p>`),
      later: L(T`<p>Im Avellaneda–Stoikov-Modell in Prozesse 8 ist genau diese Brownsche Bewegung der Mittelkurs, und das Risiko deines Inventars wird dort zu einer Verschiebung deiner Quotes. Beim Simulieren auf einem Gitter siehst du außerdem, warum ein grob geprüfter Stop-Loss Treffer verpasst.</p>`,
        T`<p>In the Avellaneda–Stoikov model in Processes 8, exactly this Brownian motion is the mid-price, and the risk of your inventory turns into a shift of your quotes. When you simulate on a grid, you also see why a stop-loss that is checked only coarsely misses hits.</p>`),
      tasks: [mmPriceRisk, mmStopTouch, mmStopDistance]
    });
  }
})(window.SL = window.SL || {});
