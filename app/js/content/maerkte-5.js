/* Statistik und Märkte, Level 5: Itô-Kalkül. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num } = SL.fmt;
  const AREA = 'maerkte';
  const NS = 'http://www.w3.org/2000/svg';

  // Counts, positions and other exact whole numbers.
  const INT = { abs: 0.01, rel: 0 };

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-9
      && mistakes.findIndex((o) => Math.abs(o.value - m.value) < 1e-9) === i);
  }

  // Draws random parameters until the task is well conditioned.
  function draw(rng, make, ok) {
    let p = make(rng);
    for (let i = 0; i < 100 && !ok(p); i += 1) p = make(rng);
    return p;
  }

  // TeX for "+ x" or "- |x|" after a previous term, and a number in brackets if negative.
  const plus = (x, d) => (x < 0 ? ' - ' : ' + ') + tex(Math.abs(x), d);
  const br = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));
  // A result inside TeX: "= 4" when the shown digits are exact, "\approx 4,1667" otherwise.
  const eq = (x, d) => (Math.abs(x * Math.pow(10, d) - Math.round(x * Math.pow(10, d))) < 1e-6 ? '= ' : '\\approx ') + tex(x, d);
  // TeX label for an option or scaffold button.
  const texLabel = (x, d) => '\\(' + tex(x, d) + '\\)';

  // ---------- Widget helpers ----------

  function svgNode(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }

  // The clipped group of an SL.Chart that holds bars and curves.
  const plotLayer = (chart) => chart.svg.querySelector('g[clip-path]');

  // A polyline with its own width, opacity and dash pattern, so that many paths stay readable.
  function thinLine(chart, pts, cls, width, opacity, dash) {
    if (!pts.length) return;
    let d = '';
    for (let i = 0; i < pts.length; i += 1) d += (i ? 'L' : 'M') + chart.px(pts[i][0]).toFixed(1) + ' ' + chart.py(pts[i][1]).toFixed(1);
    let style = 'stroke-width:' + width;
    if (opacity) style += ';stroke-opacity:' + opacity;
    if (dash) style += ';stroke-dasharray:' + dash;
    plotLayer(chart).appendChild(svgNode('path', { class: 'line ' + cls, d, style }));
  }

  function simButtons(...buttons) {
    return h('div', { class: 'sim-buttons' }, buttons);
  }

  // A Brownian path on [0, horizon] in n steps: w[0] = 0, …, w[n] = W at the horizon.
  function brownianPath(rng, n, horizon) {
    const w = new Float64Array(n + 1);
    const sd = Math.sqrt(horizon / n);
    for (let i = 1; i <= n; i += 1) w[i] = w[i - 1] + sd * rng.normal();
    return w;
  }

  const curve = (f, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });
  const TIME = L('Zeit t', 'time t');

  // =====================================================================
  // Lesson 1: The rule (dW)² = dt
  // =====================================================================

  // The grid of the first cards: [0, 1] in 100 steps of Δt = 0.01.
  const D1 = { dt: 0.01, n: 100 };
  const D1_STEP = Math.sqrt(D1.dt);
  const D1_SUM = D1.n * D1.dt;
  // Each (ΔW)² has variance 2(Δt)²; the n squares are independent.
  const D1_VAR = D1.n * 2 * D1.dt * D1.dt;
  // Σ Δt·ΔW = Δt · W_1 has standard deviation Δt · 1.
  const D1_SDDT = D1.dt * 1;
  // A mid-price dX = μ dt + σ dW (cents, minutes): squared changes over t minutes on a fine grid.
  const D1_MM = { mu: 2, sig: 3, t: 10 };
  const D1_MM_ANS = D1_MM.sig * D1_MM.sig * D1_MM.t;

  const QS_FINE = 4096;
  const QS_NS = [4, 16, 64, 256, 1024, 4096];
  const QS_PATHS = 20;

  // Twenty Brownian paths on [0, 1]; for each grid, the sum of squared increments of every path as one dot.
  function squareSums(el, api) {
    let paths = [];
    let level = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });

    function fresh() {
      paths = [];
      for (let p = 0; p < QS_PATHS; p += 1) paths.push(brownianPath(api.rng, QS_FINE, 1));
    }

    function sumSq(w, n) {
      const k = QS_FINE / n;
      let s = 0;
      for (let i = 1; i <= n; i += 1) {
        const d = w[i * k] - w[(i - 1) * k];
        s += d * d;
      }
      return s;
    }

    const finer = SL.ui.button(L('Feineres Gitter: n × 4', 'Finer grid: n × 4'), () => {
      level = level + 1 < QS_NS.length ? level + 1 : 0;
      paint();
      if (level >= 4) api.done();
    }, 'btn-primary');
    const again = SL.ui.button(L('Neue Pfade', 'New paths'), () => { fresh(); paint(); });
    el.append(simButtons(finer, again), box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Summe der Quadrate, ein Punkt je Pfad', 'sum of squares, one dot per path') },
        { cls: 'c-theory is-line', label: L('t = 1 und ±2 Standardabweichungen der Summe', 't = 1 and ±2 standard deviations of the sum') }
      ]),
      stats);

    function paint() {
      clear(box);
      const chart = SL.Chart(box, {
        x: [-0.6, QS_NS.length - 0.4], y: [0, 3], height: 230, xLabel: L('Gitter: n Stücke von [0, 1]', 'grid: n pieces of [0, 1]'),
        xTicks: QS_NS.map((_, i) => i), xFormat: (v) => String(QS_NS[v]), yTicks: [0, 0.5, 1, 1.5, 2, 2.5, 3], yFormat: (v) => num(v, 1)
      });
      chart.hline(1, { cls: 'c-theory' });
      let last = [];
      for (let lv = 0; lv <= level; lv += 1) {
        const n = QS_NS[lv];
        const band = 2 * Math.sqrt(2 / n);
        const ends = [{ x1: lv - 0.32, x2: lv + 0.32, y: 1 + band, cls: 'c-theory' }];
        if (1 - band > 0) ends.push({ x1: lv - 0.32, x2: lv + 0.32, y: 1 - band, cls: 'c-theory' });
        chart.segments(ends);
        const sums = paths.map((w) => sumSq(w, n));
        chart.dots(sums.map((s, p) => [lv + 0.5 * (p / (QS_PATHS - 1) - 0.5), s]), { cls: 'c-emp', r: lv === level ? 3.2 : 2.4 });
        last = sums;
      }
      const n = QS_NS[level];
      finer.textContent = level + 1 < QS_NS.length ? L('Feineres Gitter: n × 4', 'Finer grid: n × 4') : L('Von vorn: n = 4', 'Start again: n = 4');
      stats.textContent = 'n = ' + n + L(': Mittel der 20 Summen ', ': mean of the 20 sums ') + SL.fmt.fixed(S.mean(last), 2) +
        L('; Standardabweichung ', '; standard deviation ') + num(S.sd(last), 3) +
        L(' (Theorie √(2/n) = ', ' (theory √(2/n) = ') + num(Math.sqrt(2 / n), 3) + ')';
    }
    fresh();
    paint();
  }

  SL.registerCardLesson({
    id: 'm5-dw2',
    area: AREA,
    level: 5,
    order: 1,
    title: L('Die Regel (dW)² = dt', 'The rule (dW)² = dt'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>In der gewöhnlichen Analysis fallen Quadrate kleiner Änderungen weg: Ändert sich \(x\) um \(0{,}01\), ist \(0{,}01^2 = 0{,}0001\) winzig – 100 solche Quadrate ergeben nur \(0{,}01\).</p><p>Ein Brownscher Pfad über eine Minute, zerlegt in 100 Schritte: Wie groß ist die Summe der 100 quadrierten Zuwächse?</p>`,
          T`<p>In ordinary calculus, squares of small changes drop out: if \(x\) changes by \(0.01\), then \(0.01^2 = 0.0001\) is tiny – 100 such squares add up to only \(0.01\).</p><p>A Brownian path over one minute, cut into 100 steps: how large is the sum of the 100 squared increments?</p>`),
        options: [
          { value: 'tiny', label: L('Winzig, nahe 0', 'Tiny, close to 0'), why: L('So wäre es bei einem glatten Kurs. Brownsche Zuwächse über 0,01 Minuten sind aber viel größer als 0,01.', 'That is what a smooth price would give. But Brownian increments over 0.01 minutes are much larger than 0.01.') },
          { value: 'one', label: L('Etwa 1 – so viel wie die verstrichene Zeit', 'About 1 – as much as the time that has passed'), why: L('Ein mutiger Tipp – gleich rechnest du nach.', 'A bold guess – you’ll check it shortly.') },
          { value: 'luck', label: L('Das hängt stark vom Zufall ab', 'That depends heavily on luck'), why: L('Jedes einzelne Quadrat ist zufällig. Ob das auch für die Summe gilt, siehst du gleich.', 'Each single square is random. You’ll see shortly whether the sum is too.') }
        ],
        explain: L(T`<p>Fangen wir mit der Irrfahrt aus Prozesse 7 an: Ihre Schritte sind genau \(\pm\sqrt{\Delta t}\) groß.</p>`,
          T`<p>Let’s start with the random walk from Processes 7: its steps are exactly \(\pm\sqrt{\Delta t}\) in size.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Irrfahrt aus Prozesse 7 macht in jedem Zeitschritt \(\Delta t = 0{,}01\) einen Schritt \(+\sqrt{\Delta t}\) oder \(-\sqrt{\Delta t}\), also \(\pm 0{,}1\). Wie groß ist das Quadrat eines einzelnen Schritts?</p>`,
          T`<p>The random walk from Processes 7 takes a step of \(+\sqrt{\Delta t}\) or \(-\sqrt{\Delta t}\) in each time step \(\Delta t = 0.01\), that is \(\pm 0.1\). How large is the square of a single step?</p>`),
        options: [
          { value: 'dt', label: L(T`\(0{,}01\), egal ob der Schritt nach oben oder unten ging`, T`\(0.01\), whether the step went up or down`) },
          { value: 'step', label: L(T`\(0{,}1\)`, T`\(0.1\)`), why: L('Das ist der Schritt selbst. Quadriert: 0,1 · 0,1.', 'That is the step itself. Squared: 0.1 · 0.1.') },
          { value: 'sign', label: L(T`\(+0{,}01\) oder \(-0{,}01\), je nach Richtung`, T`\(+0.01\) or \(-0.01\), depending on the direction`), why: L('Ein Quadrat ist nie negativ: (−0,1)² = +0,01.', 'A square is never negative: (−0.1)² = +0.01.') }
        ],
        answer: 'dt',
        explain: L(T`<p>\((\pm 0{,}1)^2 = 0{,}01 = \Delta t\). Bei dieser Irrfahrt ist jedes Schrittquadrat genau \(\Delta t\): Der Zufall steckt nur im Vorzeichen, und das verschwindet beim Quadrieren.</p>`,
          T`<p>\((\pm 0.1)^2 = 0.01 = \Delta t\). For this random walk every squared step is exactly \(\Delta t\): the randomness sits only in the sign, and that disappears when you square.</p>`)
      },
      {
        type: 'number',
        given: L(T`Irrfahrt auf \([0, 1]\) mit Zeitschritt \(\Delta t = 0{,}01\); jeder Schritt ist \(+0{,}1\) oder \(-0{,}1\).`,
          T`Random walk on \([0, 1]\) with time step \(\Delta t = 0.01\); each step is \(+0.1\) or \(-0.1\).`),
        body: L(T`<p>Wie groß ist die Summe der Quadrate aller Schritte bis \(t = 1\)?</p>`, T`<p>How large is the sum of the squares of all steps up to \(t = 1\)?</p>`),
        answer: D1_SUM,
        tol: INT,
        percentHint: false,
        hint: L(T`Wie viele Schritte passen in \([0, 1]\)?`, T`How many steps fit into \([0, 1]\)?`),
        mistakes: [
          { value: 0, message: L('0 ist der Mittelwert der Summe der Schritte selbst. Quadrate sind aber nie negativ.', '0 is the average of the sum of the steps themselves. But squares are never negative.') },
          { value: D1.dt, message: L('Das ist ein einzelnes Quadrat. Bis t = 1 sind es 100 Schritte.', 'That is a single square. Up to t = 1 there are 100 steps.') },
          { value: D1.n * D1_STEP, message: L('Das ist die Summe der Beträge, 100 · 0,1. Gefragt sind die Quadrate.', 'That is the sum of the sizes, 100 · 0.1. The question asks for the squares.') }
        ],
        explain: L(T`<p>\(100 \cdot 0{,}01 = 1\). Allgemein ergeben \(n\) Schritte zu je \(\Delta t\) genau \(n\,\Delta t = t\): Die Summe der Quadrate ist die verstrichene Zeit – auf jedem Pfad, ohne Zufall.</p>`,
          T`<p>\(100 \cdot 0.01 = 1\). In general, \(n\) steps of \(\Delta t\) each give exactly \(n\,\Delta t = t\): the sum of the squares is the time that has passed – on every path, without randomness.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Brownsche Bewegung macht keine Schritte fester Größe: Ein Zuwachs über die Zeit \(\Delta t\) ist \(\Delta W \sim N(0, \Delta t)\). Welchen Erwartungswert hat \((\Delta W)^2\) für \(\Delta t = 0{,}01\)?</p>`,
          T`<p>Brownian motion does not take steps of a fixed size: an increment over the time \(\Delta t\) is \(\Delta W \sim N(0, \Delta t)\). What is the expected value of \((\Delta W)^2\) for \(\Delta t = 0.01\)?</p>`),
        answer: D1.dt,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Der Erwartungswert von ΔW ist 0 – der von (ΔW)² nicht, denn Quadrate sind nie negativ.', 'The expected value of ΔW is 0 – but not that of (ΔW)², since squares are never negative.') },
          { value: D1_STEP, message: L('Das ist die Standardabweichung √Δt. Gefragt ist der Erwartungswert des Quadrats.', 'That is the standard deviation √Δt. The question asks for the expected value of the square.') },
          { value: D1.dt * D1.dt, message: L('Das wäre (Δt)². Bei Erwartungswert 0 gilt E[X²] = Var(X).', 'That would be (Δt)². With expected value 0, E[X²] = Var(X).') }
        ],
        scaffold: {
          body: L(T`<p>Für eine Zufallsvariable mit \(E[X] = 0\) gilt \(E[X^2] = \operatorname{Var}(X)\). Welche Varianz hat \(\Delta W\)?</p>`,
            T`<p>For a random variable with \(E[X] = 0\), \(E[X^2] = \operatorname{Var}(X)\). What is the variance of \(\Delta W\)?</p>`),
          options: [
            { value: 'dt', label: T`\(\Delta t\)` },
            { value: 'root', label: T`\(\sqrt{\Delta t}\)` },
            { value: 'sq', label: T`\((\Delta t)^2\)` }
          ],
          answer: 'dt',
          explain: L(T`\(\Delta W \sim N(0, \Delta t)\) hat die Varianz \(\Delta t\), also \(E[(\Delta W)^2] = \Delta t\).`, T`\(\Delta W \sim N(0, \Delta t)\) has variance \(\Delta t\), so \(E[(\Delta W)^2] = \Delta t\).`)
        },
        explain: L(T`<p>\(E[(\Delta W)^2] = \operatorname{Var}(\Delta W) = \Delta t = 0{,}01\). Im Mittel ist ein Quadrat also so groß wie bei der Irrfahrt. Anders als dort schwankt aber jedes einzelne: mal \(0{,}0003\), mal \(0{,}03\).</p>`,
          T`<p>\(E[(\Delta W)^2] = \operatorname{Var}(\Delta W) = \Delta t = 0.01\). On average a square is as large as for the random walk. Unlike there, though, each single one varies: sometimes \(0.0003\), sometimes \(0.03\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>20 Brownsche Pfade auf \([0, 1]\). Für jeden Pfad wird die Summe der quadrierten Zuwächse auf einem Gitter mit \(n\) Stücken berechnet – ein Punkt pro Pfad. Verfeinere das Gitter bis mindestens \(n = 1024\).</p>`,
          T`<p>20 Brownian paths on \([0, 1]\). For each path, the sum of the squared increments on a grid of \(n\) pieces is computed – one dot per path. Refine the grid to at least \(n = 1024\).</p>`),
        widget: squareSums,
        explain: L('<p>Auf groben Gittern streuen die 20 Summen stark. Je feiner das Gitter, desto enger rücken sie an 1 – auf jedem Pfad.</p>',
          '<p>On coarse grids the 20 sums scatter widely. The finer the grid, the closer they move to 1 – on every path.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`20 Brownsche Pfade auf \([0, 1]\); für jeden Pfad die Summe der quadrierten Zuwächse auf Gittern mit \(n = 4, 16, 64, \dots\) Stücken, mit der Linie \(t = 1\).`,
          T`20 Brownian paths on \([0, 1]\); for each path the sum of the squared increments on grids of \(n = 4, 16, 64, \dots\) pieces, with the line \(t = 1\).`),
        body: L('<p>Was zeigt das Bild, wenn n wächst?</p>', '<p>What does the picture show as n grows?</p>'),
        options: [
          { value: 'tight', label: L('Die Summen rücken auf jedem Pfad immer enger an 1', 'On every path the sums move closer and closer to 1') },
          { value: 'single', label: L('Jedes einzelne Quadrat (ΔW)² wird gleich Δt', 'Each single square (ΔW)² becomes equal to Δt'), why: L('Das Bild zeigt Summen, nicht einzelne Quadrate. Ein einzelnes (ΔW)² bleibt zufällig – nur sein Mittelwert ist Δt.', 'The picture shows sums, not single squares. A single (ΔW)² stays random – only its mean is Δt.') },
          { value: 'zero', label: L('Die Summen fallen gegen 0', 'The sums fall towards 0'), why: L('Das wäre bei einem glatten Pfad so. Hier bleiben die Summen bei 1.', 'That would happen for a smooth path. Here the sums stay at 1.') }
        ],
        answer: 'tight',
        explain: L(T`<p>Der Mittelwert der Summe ist immer \(n\,\Delta t = 1\); ihre Streuung schrumpft. Der Grenzwert ist die <strong>quadratische Variation</strong> aus Prozesse 7: Für die Brownsche Bewegung ist sie auf \([0, t]\) genau \(t\). Wie schnell die Streuung schrumpft, rechnest du jetzt nach.</p>`,
          T`<p>The mean of the sum is always \(n\,\Delta t = 1\); its spread shrinks. The limit is the <strong>quadratic variation</strong> from Processes 7: for Brownian motion it is exactly \(t\) on \([0, t]\). You’ll now work out how fast the spread shrinks.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jedes Quadrat \((\Delta W)^2\) hat die Varianz \(2(\Delta t)^2\), und die Zuwächse sind unabhängig. Welche Varianz hat die Summe der \(n = 100\) Quadrate auf \([0, 1]\), also mit \(\Delta t = 0{,}01\)?</p>`,
          T`<p>Each square \((\Delta W)^2\) has variance \(2(\Delta t)^2\), and the increments are independent. What is the variance of the sum of the \(n = 100\) squares on \([0, 1]\), that is with \(\Delta t = 0.01\)?</p>`),
        answer: D1_VAR,
        percentHint: false,
        mistakes: [
          { value: 2 * D1.dt * D1.dt, message: L('Das ist die Varianz eines einzelnen Quadrats. Es sind 100 unabhängige.', 'That is the variance of a single square. There are 100 independent ones.') },
          { value: D1.n * 2 * D1.dt, message: L('Δt gehört quadriert in die Varianz jedes Summanden: 2 · 0,01².', 'Δt enters each term’s variance squared: 2 · 0.01².') },
          { value: D1_SUM, message: L('1 ist der Mittelwert der Summe, nicht ihre Varianz.', '1 is the mean of the sum, not its variance.') }
        ],
        scaffold: {
          body: L('<p>Varianzen unabhängiger Summanden addieren sich (Wahrscheinlichkeit 7). Was ist also zu rechnen?</p>', '<p>Variances of independent terms add up (Probability 7). So what do you calculate?</p>'),
          options: [
            { value: 'sum', label: L(T`\(100 \cdot 2 \cdot 0{,}01^2\)`, T`\(100 \cdot 2 \cdot 0.01^2\)`) },
            { value: 'one', label: L(T`\(2 \cdot 0{,}01^2\)`, T`\(2 \cdot 0.01^2\)`) },
            { value: 'sq', label: L(T`\(100^2 \cdot 2 \cdot 0{,}01^2\)`, T`\(100^2 \cdot 2 \cdot 0.01^2\)`) }
          ],
          answer: 'sum',
          explain: L('Hundert gleiche Varianzen addiert: 100-mal die Varianz eines Quadrats.', 'A hundred equal variances added: 100 times the variance of one square.')
        },
        explain: L(T`<p>\(100 \cdot 2 \cdot 0{,}0001 = ${tex(D1_VAR)}\), Standardabweichung \(\sqrt{${tex(D1_VAR)}} \approx ${tex(Math.sqrt(D1_VAR), 2)}\). Allgemein: \(n \cdot 2(\Delta t)^2 = 2t\,\Delta t\). Mit jedem feineren Gitter schrumpft das gegen 0.</p>`,
          T`<p>\(100 \cdot 2 \cdot 0.0001 = ${tex(D1_VAR)}\), standard deviation \(\sqrt{${tex(D1_VAR)}} \approx ${tex(Math.sqrt(D1_VAR), 2)}\). In general: \(n \cdot 2(\Delta t)^2 = 2t\,\Delta t\). With every finer grid this shrinks towards 0.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zusammen: Die Summe der \((\Delta W)^2\) über \([0, t]\) hat Mittelwert \(t\) und Varianz \(2t\,\Delta t \to 0\). Kurz notiert man das als \[(dW)^2 = dt.\] Wie ist diese Regel gemeint?</p>`,
          T`<p>Together: the sum of the \((\Delta W)^2\) over \([0, t]\) has mean \(t\) and variance \(2t\,\Delta t \to 0\). In short, this is written \[(dW)^2 = dt.\] How is this rule meant?</p>`),
        options: [
          { value: 'sum', label: L('In Summen über viele kleine Schritte darf man jedes (ΔW)² durch Δt ersetzen', 'In sums over many small steps you may replace each (ΔW)² by Δt') },
          { value: 'single', label: L('Jeder einzelne Zuwachs erfüllt (ΔW)² = Δt exakt', 'Every single increment satisfies (ΔW)² = Δt exactly'), why: L('Das gilt nur für die Irrfahrt mit festen Schritten ±√Δt. Ein Brownsches (ΔW)² ist zufällig; erst die Summe vieler wird sicher.', 'That holds only for the random walk with fixed steps ±√Δt. A Brownian (ΔW)² is random; only the sum of many becomes certain.') },
          { value: 'mean', label: L('Nur der Erwartungswert stimmt, die Summe bleibt zufällig', 'Only the expected value matches; the sum stays random'), why: L('Die Varianz der Summe geht gegen 0: Im Grenzwert ist die Summe nicht mehr zufällig, sondern genau t.', 'The variance of the sum goes to 0: in the limit the sum is no longer random but exactly t.') }
        ],
        answer: 'sum',
        explain: L(T`<p>\((dW)^2 = dt\) ist Kurzschrift für einen Grenzwert von Summen. So wird die Regel in diesem Level verwendet: immer innerhalb einer Summe oder eines Integrals, nie für einen einzelnen Zuwachs.</p>`,
          T`<p>\((dW)^2 = dt\) is shorthand for a limit of sums. That is how the rule is used in this level: always inside a sum or an integral, never for a single increment.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Was ist mit Produkten wie \(\Delta t \cdot \Delta W\)? Auf \([0, 1]\) mit Schritten \(\Delta t\) ist \(\sum \Delta t\,\Delta W = \Delta t \cdot W_1\). Welche Standardabweichung hat diese Summe für \(\Delta t = 0{,}01\)?</p>`,
          T`<p>What about products such as \(\Delta t \cdot \Delta W\)? On \([0, 1]\) with steps \(\Delta t\), \(\sum \Delta t\,\Delta W = \Delta t \cdot W_1\). What is the standard deviation of this sum for \(\Delta t = 0.01\)?</p>`),
        answer: D1_SDDT,
        percentHint: false,
        hint: L(T`Die Standardabweichung von \(c\,X\) ist \(c\) mal die von \(X\), und \(W_1\) hat die Standardabweichung 1.`, T`The standard deviation of \(c\,X\) is \(c\) times that of \(X\), and \(W_1\) has standard deviation 1.`),
        mistakes: [
          { value: D1_STEP, message: L('Das ist √Δt, die Standardabweichung eines einzelnen ΔW.', 'That is √Δt, the standard deviation of a single ΔW.') },
          { value: D1.dt * D1.dt, message: L('Das ist die Varianz (Δt)² · Var(W₁). Gefragt ist die Standardabweichung.', 'That is the variance (Δt)² · Var(W₁). The question asks for the standard deviation.') },
          { value: 1, message: L('Das ist die Standardabweichung von W₁ allein. Der Faktor Δt fehlt.', 'That is the standard deviation of W₁ alone. The factor Δt is missing.') }
        ],
        explain: L(T`<p>\(\Delta t \cdot 1 = 0{,}01\) – und das schrumpft mit \(\Delta t\) gegen 0. Ebenso verschwindet \(\sum (\Delta t)^2 = n(\Delta t)^2 = t\,\Delta t\). Also gilt in Summen: \(dt \cdot dW = 0\) und \(dt \cdot dt = 0\).</p>`,
          T`<p>\(\Delta t \cdot 1 = 0.01\) – and that shrinks to 0 with \(\Delta t\). Likewise, \(\sum (\Delta t)^2 = n(\Delta t)^2 = t\,\Delta t\) vanishes. So in sums: \(dt \cdot dW = 0\) and \(dt \cdot dt = 0\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(\Delta W\) ist von der Größe \(\sqrt{\Delta t}\), viel größer als \(\Delta t\). In einer Summe über \(n = t/\Delta t\) kleine Schritte: Welche der Produkte \(\Delta t \cdot \Delta t\), \(\Delta t \cdot \Delta W\), \(\Delta W \cdot \Delta W\) hinterlassen etwas, wenn \(\Delta t \to 0\)?</p>`,
          T`<p>\(\Delta W\) is of size \(\sqrt{\Delta t}\), much larger than \(\Delta t\). In a sum over \(n = t/\Delta t\) small steps: which of the products \(\Delta t \cdot \Delta t\), \(\Delta t \cdot \Delta W\), \(\Delta W \cdot \Delta W\) leave something behind as \(\Delta t \to 0\)?</p>`),
        options: [
          { value: 'ww', label: L(T`Nur \(\Delta W \cdot \Delta W\), und zwar \(t\)`, T`Only \(\Delta W \cdot \Delta W\), namely \(t\)`) },
          { value: 'all', label: L('Alle drei, weil keines exakt 0 ist', 'All three, because none is exactly 0'), why: L(T`\(n \cdot (\Delta t)^2 = t\,\Delta t\) geht gegen 0, und \(\sum \Delta t\,\Delta W = \Delta t\,W_t\) ebenso.`, T`\(n \cdot (\Delta t)^2 = t\,\Delta t\) goes to 0, and so does \(\sum \Delta t\,\Delta W = \Delta t\,W_t\).`) },
          { value: 'none', label: L('Keines – Produkte zweier kleiner Größen fallen weg', 'None – products of two small quantities drop out'), why: L(T`So denkt die gewöhnliche Analysis. Aber \(n\) Quadrate der Größe \(\Delta t\) ergeben \(n\,\Delta t = t\).`, T`That is how ordinary calculus thinks. But \(n\) squares of size \(\Delta t\) add up to \(n\,\Delta t = t\).`) }
        ],
        answer: 'ww',
        explain: L(T`<p>Die Rechentafel des Itô-Kalküls:</p>\[\begin{array}{c|cc} \cdot & dt & dW \\ \hline dt & 0 & 0 \\ dW & 0 & dt \end{array}\]<p>Mit ihr rechnest du in diesem Level jedes Quadrat einer kleinen Änderung aus.</p>`,
          T`<p>The multiplication table of Itô calculus:</p>\[\begin{array}{c|cc} \cdot & dt & dW \\ \hline dt & 0 & 0 \\ dW & 0 & dt \end{array}\]<p>With it you work out every square of a small change in this level.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        given: L(T`Rechentafel: \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\).`, T`Multiplication table: \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\).`),
        body: L(T`<p>Vereinfache mit der Rechentafel: \((3\,dt + 2\,dW)^2\).</p>`, T`<p>Simplify with the multiplication table: \((3\,dt + 2\,dW)^2\).</p>`),
        options: [
          { value: 'four', label: T`\(4\,dt\)` },
          { value: 'thirteen', label: T`\(13\,dt\)`, why: L(T`\((3\,dt)^2 = 9\,(dt)^2 = 0\), nicht \(9\,dt\).`, T`\((3\,dt)^2 = 9\,(dt)^2 = 0\), not \(9\,dt\).`) },
          { value: 'sixteen', label: T`\(16\,dt\)`, why: L(T`Der Mischterm \(2 \cdot 3 \cdot 2\,dt\,dW\) fällt weg, weil \(dt \cdot dW = 0\).`, T`The cross term \(2 \cdot 3 \cdot 2\,dt\,dW\) drops out, because \(dt \cdot dW = 0\).`) },
          { value: 'zero', label: T`\(0\)`, why: L(T`\((2\,dW)^2 = 4\,(dW)^2 = 4\,dt\) bleibt übrig.`, T`\((2\,dW)^2 = 4\,(dW)^2 = 4\,dt\) remains.`) }
        ],
        answer: 'four',
        layout: 'grid',
        explain: L(T`<p>\((3\,dt + 2\,dW)^2 = 9\,(dt)^2 + 12\,dt\,dW + 4\,(dW)^2 = 0 + 0 + 4\,dt\).</p>`,
          T`<p>\((3\,dt + 2\,dW)^2 = 9\,(dt)^2 + 12\,dt\,dW + 4\,(dW)^2 = 0 + 0 + 4\,dt\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Mittelkurs folgt \(dX = \mu\,dt + \sigma\,dW\) mit \(\mu = ${D1_MM.mu}\) Cent pro Minute und \(\sigma = ${D1_MM.sig}\) Cent pro \(\sqrt{\text{Minute}}\). Gegen welchen Wert strebt die Summe der quadrierten Kursänderungen über ${D1_MM.t} Minuten, wenn das Gitter immer feiner wird?</p>`,
          T`<p>A mid-price follows \(dX = \mu\,dt + \sigma\,dW\) with \(\mu = ${D1_MM.mu}\) cents per minute and \(\sigma = ${D1_MM.sig}\) cents per \(\sqrt{\text{minute}}\). Which value does the sum of the squared price changes over ${D1_MM.t} minutes approach as the grid gets finer and finer?</p>`),
        answer: D1_MM_ANS,
        tol: INT,
        unit: L('Cent²', 'cents²'),
        percentHint: false,
        mistakes: [
          { value: (D1_MM.mu * D1_MM.mu + D1_MM.sig * D1_MM.sig) * D1_MM.t, message: L('Die Drift trägt nichts bei: (μ dt)² und μ dt · σ dW fallen weg.', 'The drift contributes nothing: (μ dt)² and μ dt · σ dW drop out.') },
          { value: D1_MM.sig * D1_MM.t, message: L('σ geht quadriert ein: (σ dW)² = σ² dt.', 'σ enters squared: (σ dW)² = σ² dt.') },
          { value: D1_MM.sig * D1_MM.sig, message: L('Das ist der Beitrag einer einzigen Minute. Es sind 10 Minuten.', 'That is the contribution of a single minute. There are 10 minutes.') }
        ],
        explain: L(T`<p>\((dX)^2 = \mu^2(dt)^2 + 2\mu\sigma\,dt\,dW + \sigma^2(dW)^2 = \sigma^2\,dt\). Über ${D1_MM.t} Minuten: \(${D1_MM.sig}^2 \cdot ${D1_MM.t} = ${D1_MM_ANS}\) Cent². Die Drift fällt heraus: Aus den quadrierten Änderungen schätzt man \(\sigma\), nicht \(\mu\) – das kommt in Märkte 6 wieder.</p>`,
          T`<p>\((dX)^2 = \mu^2(dt)^2 + 2\mu\sigma\,dt\,dW + \sigma^2(dW)^2 = \sigma^2\,dt\). Over ${D1_MM.t} minutes: \(${D1_MM.sig}^2 \cdot ${D1_MM.t} = ${D1_MM_ANS}\) cents². The drift drops out: from squared changes you estimate \(\sigma\), not \(\mu\) – this comes back in Markets 6.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: The Itô integral
  // =====================================================================

  const G2 = { H: 3, from: 100, to: 101.5 };
  const G2_ANS = G2.H * (G2.to - G2.from);
  const G3 = { H: [2, -1, 3], dS: [1, 2, -1] };
  const G3_ANS = G3.H.reduce((a, x, i) => a + x * G3.dS[i], 0);
  const G3_LUMP = G3.H.reduce((a, x) => a + x, 0) * G3.dS.reduce((a, x) => a + x, 0);
  const G5 = { H: 5, sd: 0.1 };
  const G9 = { H: 2, t: 3 };
  const G9_ANS = G9.H * G9.H * G9.t;
  // ∫_0^1 E[W_s²] ds = ∫_0^1 s ds.
  const G10_ANS = 1 / 2;
  // Inventory ±3 (so q² = 9) for 60 minutes, σ = 2 cents per √minute.
  const G11 = { q: 3, sig: 2, T: 60 };
  const G11_VAR = G11.sig * G11.sig * G11.q * G11.q * G11.T;
  const G11_ANS = Math.sqrt(G11_VAR);

  const G3_TABLE = '<div class="table-scroll"><table class="stat-table"><thead><tr><th>' + L('Minute', 'Minute') + '</th>'
    + G3.H.map((_, i) => '<th>' + (i + 1) + '</th>').join('') + '</tr></thead><tbody>'
    + '<tr><th>' + L('Position vor der Minute', 'Position before the minute') + '</th>' + G3.H.map((v) => '<td>' + num(v) + '</td>').join('') + '</tr>'
    + '<tr><th>' + L('Kursänderung in der Minute', 'Price change in the minute') + '</th>' + G3.dS.map((v) => '<td>' + (v > 0 ? '+' : '') + num(v) + '</td>').join('') + '</tr>'
    + '</tbody></table></div>';

  const LAB = { steps: 50, batch: 500, cap: 16, lo: -10, hi: 10, bin: 0.5, target: 1000 };
  const LAB_RULES = [
    { value: 'hold', label: '+1', name: L('+1 halten', 'hold +1') },
    { value: 'trend', label: L('Trend', 'Momentum'), name: L('Trend', 'momentum') },
    { value: 'double', label: L('Verdoppeln', 'Double'), name: L('Verdoppeln nach Verlust', 'double after a loss') },
    { value: 'peek', label: L('Spicken', 'Peek'), name: L('Spicken', 'peek') }
  ];

  // Two decimals for the lab readouts; a mean that rounds to zero shows as 0,00, not −0,00.
  const two = (x) => SL.fmt.fixed(Math.abs(x) < 0.005 ? 0 : x, 2);

  // Total gain Σ H_k ΔW_k of one rule on one path. Only "peek" looks at the move it trades on.
  function labGain(rule, dW) {
    let H = 1;
    let g = 0;
    let lastGain = 0;
    for (let k = 0; k < dW.length; k += 1) {
      if (rule === 'trend') H = k === 0 ? 1 : (dW[k - 1] >= 0 ? 1 : -1);
      else if (rule === 'double') H = k === 0 ? 1 : (lastGain < 0 ? Math.min(2 * H, LAB.cap) : 1);
      else if (rule === 'peek') H = dW[k] >= 0 ? 1 : -1;
      else H = 1;
      lastGain = H * dW[k];
      g += lastGain;
    }
    return g;
  }

  // Paths of a fair price W on [0, 1] in 50 steps; a rule sets the position before each step. Each run plays all four
  // rules on the same paths, so the table always compares them; the histogram shows the chosen rule.
  function strategyLab(el, api) {
    const gains = { hold: [], trend: [], double: [], peek: [] };
    let rule = 'hold';
    let total = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const tableBox = h('div', { class: 'table-scroll' });
    const seg = SL.ui.segmented({
      label: L('Regel für die Position H', 'Rule for the position H'),
      options: LAB_RULES.map((r) => ({ value: r.value, label: r.label })),
      value: rule,
      onChange: (v) => { rule = v; paint(); }
    });
    const run = SL.ui.button(L('500 Pfade laufen lassen', 'Run 500 paths'), () => {
      const sd = Math.sqrt(1 / LAB.steps);
      const dW = new Float64Array(LAB.steps);
      for (let p = 0; p < LAB.batch; p += 1) {
        for (let k = 0; k < LAB.steps; k += 1) dW[k] = sd * api.rng.normal();
        LAB_RULES.forEach((r) => gains[r.value].push(labGain(r.value, dW)));
      }
      total += LAB.batch;
      paint();
      if (!finished && total >= LAB.target) {
        finished = true;
        api.done();
      }
    }, 'btn-primary');
    el.append(seg.el, simButtons(run), box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Anteil der Pfade mit diesem Gesamtgewinn', 'share of paths with this total gain') },
        { cls: 'c-theory is-line', label: L('Gewinn 0', 'gain 0') }
      ]),
      stats, tableBox);

    function paint() {
      clear(box);
      const list = gains[rule];
      const nb = Math.round((LAB.hi - LAB.lo) / LAB.bin);
      const counts = new Array(nb).fill(0);
      // Gains outside the chart are counted in the readout, not piled into the edge bars.
      let outside = 0;
      list.forEach((g) => {
        const k = Math.floor((g - LAB.lo) / LAB.bin);
        if (k >= 0 && k < nb) counts[k] += 1;
        else outside += 1;
      });
      const shares = counts.map((c) => (list.length ? c / list.length : 0));
      const edges = Array.from({ length: nb + 1 }, (_, i) => LAB.lo + i * LAB.bin);
      const chart = SL.Chart(box, {
        x: [LAB.lo, LAB.hi], y: [0, Math.max(0.1, ...shares) * 1.15], height: 200, xLabel: L('Gesamtgewinn eines Pfads', 'total gain of a path'),
        xTicks: [-10, -5, 0, 5, 10], xFormat: (v) => num(v, 0), yFormat: (v) => SL.fmt.pct(v, 0)
      });
      chart.hist(edges, shares, { cls: 'c-emp' });
      chart.vline(0, { cls: 'c-theory' });
      const name = LAB_RULES.find((r) => r.value === rule).name;
      if (!list.length) {
        stats.textContent = L('Regel „' + name + '“: noch keine Pfade.', 'Rule “' + name + '”: no paths yet.');
      } else {
        const m = S.mean(list);
        const sd = list.length > 1 ? S.sd(list) : 0;
        const half = 1.96 * sd / Math.sqrt(list.length);
        stats.textContent = L('Regel „' + name + '“: ' + list.length + ' Pfade; Mittel ' + two(m) + ' ± ' + two(half) + ' (95 %); Standardabweichung ' + two(sd),
          'Rule “' + name + '”: ' + list.length + ' paths; mean ' + two(m) + ' ± ' + two(half) + ' (95%); standard deviation ' + two(sd));
        if (outside) {
          stats.textContent += L('; ' + outside + ' Pfade außerhalb des Bildes (unter −10 oder über 10)',
            '; ' + outside + ' paths outside the chart (below −10 or above 10)');
        }
      }
      clear(tableBox);
      // The mean with its 95 % range, so that a rule whose mean lands a little above 0 is not read as a winner.
      // Every rule runs on the same paths, so the number of paths stands in the readout above, not in the table.
      const rows = LAB_RULES.filter((r) => gains[r.value].length > 1).map((r) => {
        const xs = gains[r.value];
        const s = S.sd(xs);
        // Non-breaking spaces keep "0,21 ± 0,28" on one line in narrow tables.
        return [r.name, two(S.mean(xs)) + ' ± ' + two(1.96 * s / Math.sqrt(xs.length)), two(s)];
      });
      if (rows.length) tableBox.appendChild(SL.ui.statTable([L('Regel', 'Rule'), L('Mittel ± 95 %', 'Mean ± 95%'), L('Std.-Abw.', 'Std. dev.')], rows));
    }
    paint();
  }

  SL.registerCardLesson({
    id: 'm5-integral',
    area: AREA,
    level: 5,
    order: 2,
    title: L('Das Itô-Integral', 'The Itô integral'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein fairer Kurs bewegt sich jede Minute zufällig nach oben oder unten. Vor jeder Bewegung legst du fest, ob du +1 oder −1 Aktie hältst – mit allem, was du bis dahin gesehen hast, aber ohne die nächste Bewegung zu kennen.</p><p>Gibt es eine Regel, die im Mittel Gewinn bringt?</p>',
          '<p>A fair price moves randomly up or down every minute. Before each move you decide whether to hold +1 or −1 share – using everything you have seen so far, but without knowing the next move.</p><p>Is there a rule that makes a profit on average?</p>'),
        options: [
          { value: 'trend', label: L('Ja: dem letzten Schritt folgen', 'Yes: follow the last move'), why: L('Bei einem fairen Kurs sagt der letzte Schritt nichts über den nächsten. Du prüfst es gleich im Labor.', 'For a fair price the last move says nothing about the next one. You’ll test it in the lab shortly.') },
          { value: 'double', label: L('Ja: nach jedem Verlust den Einsatz verdoppeln', 'Yes: double the stake after every loss'), why: L('Klingt verlockend – im Labor siehst du, was es wirklich bringt.', 'Sounds tempting – in the lab you’ll see what it really earns.') },
          { value: 'none', label: L('Nein, jede solche Regel hat Erwartungswert 0', 'No, every such rule has expected value 0'), why: L('Ein starker Tipp – gleich prüfst du ihn.', 'A strong guess – you’ll test it shortly.') }
        ],
        explain: L('<p>Zuerst die Buchhaltung: Wie rechnet man den Gewinn einer Handelsstrategie aus?</p>', '<p>First the bookkeeping: how do you work out the profit of a trading strategy?</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Du hältst ${G2.H} Aktien, der Kurs steigt von ${G2.from} auf ${num(G2.to)} Euro. Wie viel gewinnst du?</p>`,
          T`<p>You hold ${G2.H} shares, and the price rises from ${G2.from} to ${num(G2.to)} euros. How much do you gain?</p>`),
        answer: G2_ANS,
        unit: L('Euro', 'euros'),
        percentHint: false,
        mistakes: [
          { value: G2.to - G2.from, message: L('Das ist der Gewinn pro Aktie. Du hältst 3.', 'That is the gain per share. You hold 3.') },
          { value: G2.H * G2.to, message: L('Das ist der Wert der Aktien, nicht der Gewinn.', 'That is the value of the shares, not the gain.') }
        ],
        explain: L(T`<p>Gewinn = Position · Kursänderung \(= ${G2.H} \cdot ${tex(G2.to - G2.from)} = ${tex(G2_ANS)}\) Euro.</p>`,
          T`<p>Gain = position · price change \(= ${G2.H} \cdot ${tex(G2.to - G2.from)} = ${tex(G2_ANS)}\) euros.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Drei Minuten hintereinander. Vor jeder Minute legst du deine Position fest (negativ heißt leerverkauft):</p>', '<p>Three minutes in a row. Before each minute you set your position (negative means sold short):</p>')
          + G3_TABLE + L('<p>Wie groß ist dein Gesamtgewinn?</p>', '<p>What is your total gain?</p>'),
        answer: G3_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: G3_LUMP, message: L('Erst multiplizieren, dann addieren: Jede Minute zählt mit ihrer eigenen Position.', 'Multiply first, then add: each minute counts with its own position.') },
          { value: -G3_ANS, message: L('Vorzeichen prüfen: Short (−1) verliert, wenn der Kurs steigt.', 'Check the signs: short (−1) loses when the price rises.') }
        ],
        scaffold: {
          body: L('<p>Was gewinnst du allein in Minute 2?</p>', '<p>What do you gain in minute 2 alone?</p>'),
          options: [{ value: -2, label: T`\(-2\)` }, { value: 2, label: T`\(+2\)` }, { value: -1, label: T`\(-1\)` }],
          answer: -2,
          explain: L(T`\((-1) \cdot (+2) = -2\): Du warst short, und der Kurs stieg.`, T`\((-1) \cdot (+2) = -2\): you were short, and the price rose.`)
        },
        explain: L(T`<p>\(2 \cdot 1 + (-1) \cdot 2 + 3 \cdot (-1) = 2 - 2 - 3 = ${G3_ANS}\). Allgemein ist der Gewinn \[\sum_k H_k\,(S_{k+1} - S_k):\] Position vor der Bewegung mal Bewegung, aufsummiert.</p>`,
          T`<p>\(2 \cdot 1 + (-1) \cdot 2 + 3 \cdot (-1) = 2 - 2 - 3 = ${G3_ANS}\). In general the gain is \[\sum_k H_k\,(S_{k+1} - S_k):\] position before the move times the move, added up.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für einen Kurs \(W\) ist der Gewinn \(\sum_k H_k\,(W_{k+1} - W_k)\), und \(H_k\) muss <strong>vor</strong> der Bewegung \(W_{k+1} - W_k\) feststehen. Warum ist das so wichtig?</p>`,
          T`<p>For a price \(W\) the gain is \(\sum_k H_k\,(W_{k+1} - W_k)\), and \(H_k\) must be fixed <strong>before</strong> the move \(W_{k+1} - W_k\). Why does that matter so much?</p>`),
        options: [
          { value: 'peek', label: L('Sonst könnte man H nach der nächsten Bewegung wählen und bei jedem Schritt sicher gewinnen', 'Otherwise you could pick H after seeing the next move and win at every step') },
          { value: 'short', label: L('Damit die Formel kürzer wird', 'To keep the formula short'), why: L('Es geht nicht um Schreibweise: Wer die Zukunft kennt, gewinnt immer – das wäre kein Handel, sondern Hellsehen.', 'It is not about notation: whoever knows the future always wins – that would not be trading but clairvoyance.') },
          { value: 'sign', label: L('Damit H nie negativ wird', 'So that H is never negative'), why: L('Short-Positionen (negatives H) sind erlaubt. Entscheidend ist der Zeitpunkt, zu dem H feststeht.', 'Short positions (negative H) are allowed. What matters is the moment at which H is fixed.') }
        ],
        answer: 'peek',
        explain: L('<p>So handelst du auch wirklich: Erst steht deine Position, dann bewegt sich der Kurs. Die Position wird am <strong>linken Rand</strong> jedes Zeitstücks festgelegt.</p>',
          '<p>That is how you really trade: first your position is set, then the price moves. The position is fixed at the <strong>left end</strong> of each time step.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Vor einer Bewegung hältst du \(H = ${G5.H}\) Aktien; das steht fest. Die Bewegung \(\Delta W\) hat Erwartungswert 0 und Standardabweichung \(${tex(G5.sd)}\), egal was vorher war. Welchen Erwartungswert hat dein Gewinn \(H\,\Delta W\) aus diesem Schritt?</p>`,
          T`<p>Before a move you hold \(H = ${G5.H}\) shares; that is fixed. The move \(\Delta W\) has expected value 0 and standard deviation \(${tex(G5.sd)}\), whatever happened before. What is the expected value of your gain \(H\,\Delta W\) from this step?</p>`),
        answer: 0,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: G5.H * G5.sd, message: L('Das ist H mal die Standardabweichung – ein typischer Ausschlag, nicht der Mittelwert.', 'That is H times the standard deviation – a typical swing, not the mean.') }
        ],
        explain: L(T`<p>\(E[H\,\Delta W] = H \cdot E[\Delta W] = ${G5.H} \cdot 0 = 0\). Das gilt für jede Position, die nur von der Vergangenheit abhängt – wie klug sie auch berechnet ist. Also hat auch die Summe über alle Schritte den Erwartungswert 0.</p>`,
          T`<p>\(E[H\,\Delta W] = H \cdot E[\Delta W] = ${G5.H} \cdot 0 = 0\). This holds for every position that depends only on the past – however cleverly it is computed. So the sum over all steps has expected value 0 as well.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Das Labor: Pfade eines fairen Kurses \(W\) auf \([0, 1]\), je 50 Schritte. Jeder Lauf spielt alle vier Regeln für die Position auf denselben Pfaden; die Tabelle vergleicht sie. Das Histogramm zeigt den Gesamtgewinn \(\sum H_k\,\Delta W_k\) der gewählten Regel. Sieh dir mindestens zwei an, darunter „Spicken“ – die verbotene Regel, die die nächste Bewegung kennt.</p>`,
          T`<p>The lab: paths of a fair price \(W\) on \([0, 1]\), 50 steps each. Each run plays all four rules for the position on the same paths; the table compares them. The histogram shows the total gain \(\sum H_k\,\Delta W_k\) of the chosen rule. Look at at least two, including “Peek” – the forbidden rule that knows the next move.</p>`),
        widget: strategyLab,
        explain: L('<p>„+1 halten“, „Trend“ und „Verdoppeln“ liegen im Mittel nahe 0; „Verdoppeln“ streut nur viel stärker. „Spicken“ gewinnt auf jedem Pfad.</p>',
          '<p>“Hold +1”, “Momentum” and “Double” average close to 0; “Double” just scatters far more. “Peek” wins on every path.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Labor: 50 Schritte eines fairen Kurses je Pfad; Regeln „+1 halten“, „Trend“ (dem letzten Schritt folgen), „Verdoppeln nach Verlust“ und „Spicken“ (kennt die nächste Bewegung); gezeigt wurden je Regel der Mittelwert des Gesamtgewinns mit seinem 95-%-Bereich und die Standardabweichung.',
          'Lab: 50 steps of a fair price per path; rules “hold +1”, “momentum” (follow the last move), “double after a loss” and “peek” (knows the next move); for each rule the mean total gain with its 95% range and the standard deviation were shown.'),
        body: L('<p>Was zeigt das Labor?</p>', '<p>What does the lab show?</p>'),
        options: [
          { value: 'zero', label: L('Alle erlaubten Regeln liegen im Mittel nahe 0; nur Spicken gewinnt sicher', 'All allowed rules average close to 0; only peeking wins for sure') },
          { value: 'trend', label: L('Trend gewinnt im Mittel', 'Momentum wins on average'), why: L('Der Mittelwert von Trend schwankt um 0 – mal etwas darüber, mal darunter, fast immer innerhalb des 95-%-Bereichs. Mit mehr Pfaden rückt er näher an 0.', 'The mean of momentum wobbles around 0 – sometimes a little above, sometimes below, almost always within the 95% range. With more paths it moves closer to 0.') },
          { value: 'double', label: L('Verdoppeln gewinnt im Mittel, weil jeder Verlust wieder hereingeholt wird', 'Doubling wins on average, because every loss is won back'), why: L('Verdoppeln gewinnt zwar öfter, als es verliert – aber seltene, große Verluste gleichen das aus. Der Mittelwert bleibt nahe 0, nur die Streuung wächst.', 'Doubling does win more often than it loses – but rare, large losses make up for it. The mean stays near 0; only the spread grows.') }
        ],
        answer: 'zero',
        explain: L('<p>Solange die Position vor der Bewegung feststeht, ist der Gewinn ein faires Spiel. Nur wer in die Zukunft schaut, schlägt es.</p>',
          '<p>As long as the position is fixed before the move, the gain is a fair game. Only someone who looks into the future beats it.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Werden die Schritte immer kleiner, wird aus der Summe \(\sum_k H_{t_k}\,(W_{t_{k+1}} - W_{t_k})\) – Position am linken Rand – das <strong>Itô-Integral</strong> \[G_t = \int_0^t H_s\,dW_s.\] Jeder Schritt hat, gegeben die Vergangenheit, den Erwartungswert 0. Was folgt für den Gewinnprozess \(G_t\)?</p>`,
          T`<p>As the steps get smaller and smaller, the sum \(\sum_k H_{t_k}\,(W_{t_{k+1}} - W_{t_k})\) – position at the left end – becomes the <strong>Itô integral</strong> \[G_t = \int_0^t H_s\,dW_s.\] Given the past, each step has expected value 0. What follows for the gain process \(G_t\)?</p>`),
        options: [
          { value: 'mart', label: L('Er ist ein Martingal: Sein erwarteter künftiger Stand ist der heutige', 'It is a martingale: its expected future value is today’s value') },
          { value: 'grow', label: L('Er wächst im Mittel, wenn H klug gewählt ist', 'It grows on average if H is chosen cleverly'), why: L('Klugheit hilft nicht, solange H vor der Bewegung feststeht: Jeder Schritt hat Mittelwert 0.', 'Cleverness does not help as long as H is fixed before the move: each step has mean 0.') },
          { value: 'zero', label: L('Er ist immer 0', 'It is always 0'), why: L('Nur sein Erwartungswert ist 0. Einzelne Pfade gewinnen oder verlieren.', 'Only its expected value is 0. Single paths win or lose.') }
        ],
        answer: 'mart',
        explain: L(T`<p>Ein faires Spiel wie in Prozesse 6: \(E[G_t \mid \text{alles bis } s] = G_s\) für \(s \le t\), insbesondere \(E[G_t] = 0\). (Im Modell, für Positionen mit endlichem \(\int_0^t E[H_s^2]\,ds\).)</p>`,
          T`<p>A fair game as in Processes 6: \(E[G_t \mid \text{everything up to } s] = G_s\) for \(s \le t\), in particular \(E[G_t] = 0\). (In the model, for positions with finite \(\int_0^t E[H_s^2]\,ds\).)</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie stark schwankt der Gewinn? Bei konstanter Position \(H\) ist \(\int_0^t H\,dW_s = H\,W_t\). Du hältst \(H = ${G9.H}\) Aktien über \(t = ${G9.t}\) Minuten; der Kurs \(W\) ist in Euro angegeben, die Zeit in Minuten. Welche Varianz hat dein Gewinn, in Euro²?</p>`,
          T`<p>How much does the gain swing? With a constant position \(H\), \(\int_0^t H\,dW_s = H\,W_t\). You hold \(H = ${G9.H}\) shares for \(t = ${G9.t}\) minutes; the price \(W\) is in euros and time in minutes. What is the variance of your gain, in euros²?</p>`),
        answer: G9_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: G9.H * G9.t, message: L('H geht quadriert ein: Var(H · W_t) = H² · t.', 'H enters squared: Var(H · W_t) = H² · t.') },
          { value: Math.pow(G9.H * G9.t, 2), message: L('Die Varianz von W_t ist t, nicht t².', 'The variance of W_t is t, not t².') },
          { value: Math.sqrt(G9_ANS), message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\operatorname{Var}(c\,X)\) für eine Konstante \(c\)?</p>`, T`<p>What is \(\operatorname{Var}(c\,X)\) for a constant \(c\)?</p>`),
          options: [
            { value: 'sq', label: T`\(c^2 \operatorname{Var}(X)\)` },
            { value: 'lin', label: T`\(c \operatorname{Var}(X)\)` },
            { value: 'same', label: T`\(\operatorname{Var}(X)\)` }
          ],
          answer: 'sq',
          explain: L('Konstante Faktoren kommen quadriert aus der Varianz (Wahrscheinlichkeit 5).', 'Constant factors come out of the variance squared (Probability 5).')
        },
        explain: L(T`<p>\(\operatorname{Var}(${G9.H}\,W_${G9.t}) = ${G9.H}^2 \cdot ${G9.t} = ${G9_ANS}\). Allgemein gilt für jede Position, die vor der Bewegung feststeht:</p>\[\operatorname{Var}\Big(\int_0^t H_s\,dW_s\Big) = \int_0^t E[H_s^2]\,ds.\]<p>Jeder Schritt trägt \(E[H^2]\,\Delta t\) bei; Mischterme verschiedener Schritte haben den Erwartungswert 0.</p>`,
          T`<p>\(\operatorname{Var}(${G9.H}\,W_${G9.t}) = ${G9.H}^2 \cdot ${G9.t} = ${G9_ANS}\). In general, for every position fixed before the move:</p>\[\operatorname{Var}\Big(\int_0^t H_s\,dW_s\Big) = \int_0^t E[H_s^2]\,ds.\]<p>Each step contributes \(E[H^2]\,\Delta t\); cross terms of different steps have expected value 0.</p>`)
      },
      {
        type: 'number',
        given: L(T`Für Positionen, die vor jeder Bewegung feststehen: \(\operatorname{Var}\big(\int_0^t H_s\,dW_s\big) = \int_0^t E[H_s^2]\,ds\).`,
          T`For positions fixed before each move: \(\operatorname{Var}\big(\int_0^t H_s\,dW_s\big) = \int_0^t E[H_s^2]\,ds\).`),
        body: L(T`<p>Jetzt eine wechselnde Position: Du hältst \(H_s = W_s\) Aktien – je höher der Kurs, desto mehr. Es gilt \(E[W_s^2] = s\). Welche Varianz hat \(\int_0^1 W_s\,dW_s\)?</p>`,
          T`<p>Now a changing position: you hold \(H_s = W_s\) shares – the higher the price, the more. We have \(E[W_s^2] = s\). What is the variance of \(\int_0^1 W_s\,dW_s\)?</p>`),
        answer: G10_ANS,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('E[W_s²] = s ist nicht konstant 1: Am Anfang ist die Position noch klein.', 'E[W_s²] = s is not constantly 1: at the start the position is still small.') },
          { value: 0, message: L('0 ist der Erwartungswert des Itô-Integrals, nicht seine Varianz.', '0 is the expected value of the Itô integral, not its variance.') },
          { value: 1 / 4, message: L('∫₀¹ s ds = 1/2, nicht 1/4.', '∫₀¹ s ds = 1/2, not 1/4.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\int_0^1 s\,ds\)?</p>`, T`<p>What is \(\int_0^1 s\,ds\)?</p>`),
          options: [{ value: 'half', label: T`\(\tfrac12\)` }, { value: 'one', label: T`\(1\)` }, { value: 'two', label: T`\(2\)` }],
          answer: 'half',
          explain: L(T`Stammfunktion \(s^2/2\) (Werkzeuge 5): \(\tfrac12 - 0 = \tfrac12\).`, T`Antiderivative \(s^2/2\) (Toolkit 5): \(\tfrac12 - 0 = \tfrac12\).`)
        },
        explain: L(T`<p>\(\int_0^1 s\,ds = \tfrac12\). Die Standardabweichung ist \(\sqrt{0{,}5} \approx ${tex(Math.sqrt(G10_ANS), 2)}\) – kleiner als bei konstant einer Aktie, weil die Position \(W_s\) am Anfang klein ist.</p>`,
          T`<p>\(\int_0^1 s\,ds = \tfrac12\). The standard deviation is \(\sqrt{0.5} \approx ${tex(Math.sqrt(G10_ANS), 2)}\) – smaller than for a constant single share, because the position \(W_s\) is small at the start.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Als Market Maker hältst du in der nächsten Stunde stets \(+${G11.q}\) oder \(-${G11.q}\) Aktien, jeweils festgelegt vor der nächsten Kursbewegung. Der Mittelkurs bewegt sich als \(${G11.sig}\,W_t\) (Cent, Minuten). Welche Standardabweichung hat dein Gewinn aus dem Inventar über ${G11.T} Minuten?</p>`,
          T`<p>As a market maker you always hold \(+${G11.q}\) or \(-${G11.q}\) shares over the next hour, each time fixed before the next price move. The mid-price moves as \(${G11.sig}\,W_t\) (cents, minutes). What is the standard deviation of your gain from the inventory over ${G11.T} minutes?</p>`),
        answer: G11_ANS,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: distinct(G11_ANS, [
          { value: G11_VAR, message: L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.') },
          { value: G11.sig * G11.q * G11.T, message: L('Die Zeit geht unter die Wurzel: Die Varianz wächst mit t, die Standardabweichung mit √t.', 'Time goes under the square root: the variance grows with t, the standard deviation with √t.') },
          { value: G11.sig * Math.sqrt(G11.q * G11.T), message: L('Die Position geht quadriert in die Varianz ein: E[q²] = 9.', 'The position enters the variance squared: E[q²] = 9.') },
          { value: G11.sig * Math.sqrt(G11.T), message: L('Das wäre der Gewinn mit einer einzigen Aktie. Du hältst 3.', 'That would be the gain with a single share. You hold 3.') }
        ]),
        explain: L(T`<p>Gewinn \(= \int_0^{${G11.T}} q_t\,${G11.sig}\,dW_t\) mit Varianz \(${G11.sig}^2 \cdot \int_0^{${G11.T}} E[q_t^2]\,dt = ${G11.sig * G11.sig} \cdot ${G11.q * G11.q} \cdot ${G11.T} = ${G11_VAR}\), Standardabweichung \(\sqrt{${G11_VAR}} \approx ${tex(G11_ANS, 1)}\) Cent. Das Vorzeichen des Inventars spielt keine Rolle – nur \(q^2\). Das ist das Inventarrisiko, das ein Market Maker begrenzt.</p>`,
          T`<p>Gain \(= \int_0^{${G11.T}} q_t\,${G11.sig}\,dW_t\) with variance \(${G11.sig}^2 \cdot \int_0^{${G11.T}} E[q_t^2]\,dt = ${G11.sig * G11.sig} \cdot ${G11.q * G11.q} \cdot ${G11.T} = ${G11_VAR}\), standard deviation \(\sqrt{${G11_VAR}} \approx ${tex(G11_ANS, 1)}\) cents. The sign of the inventory does not matter – only \(q^2\). This is the inventory risk a market maker keeps in check.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Eine Strategie handelt Minute für Minute: Nach einer Minute mit Verlust verdoppelt sie ihre Position, nach einer Minute mit Gewinn kehrt sie zu 1 Aktie zurück. Die Position steht stets vor der Bewegung fest und wird nie größer als 64 Aktien. Der Kurs ist ein fairer Brownscher Mittelkurs. Welchen erwarteten Gewinn hat die Strategie über eine feste Stunde?</p>',
          '<p>A strategy trades minute by minute: after a losing minute it doubles its position, after a winning minute it goes back to 1 share. The position is always fixed before the move and never exceeds 64 shares. The price is a fair Brownian mid-price. What is the expected gain of the strategy over a fixed hour?</p>'),
        options: [
          { value: 'zero', label: L('Genau 0', 'Exactly 0') },
          { value: 'pos', label: L('Positiv, weil jeder Verlust wieder hereingeholt wird', 'Positive, because every loss is won back'), why: L('Nicht jeder: Eine lange Verlustserie stößt an die Obergrenze und kostet viel. Im Mittel gleicht sich das genau aus.', 'Not every one: a long losing streak hits the cap and costs a lot. On average this balances exactly.') },
          { value: 'neg', label: L('Negativ, weil die großen Positionen mehr riskieren', 'Negative, because the large positions risk more'), why: L('Mehr Risiko heißt mehr Streuung, nicht ein negativer Mittelwert: Jeder Schritt hat den Erwartungswert H · 0 = 0.', 'More risk means more spread, not a negative mean: each step has expected value H · 0 = 0.') }
        ],
        answer: 'zero',
        explain: L(T`<p>Der Gewinn ist ein Itô-Integral mit einer Position, die vor der Bewegung feststeht: Erwartungswert 0. Verdoppeln vergrößert nur die Varianz \(\int E[H_s^2]\,ds\).</p>`,
          T`<p>The gain is an Itô integral with a position fixed before the move: expected value 0. Doubling only increases the variance \(\int E[H_s^2]\,ds\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Itô's formula
  // =====================================================================

  // x = 3 grows by h = 0.1: (x + h)² − x² = 2xh + h².
  const F2 = { x: 3, h: 0.1 };
  const F2_ANS = 2 * F2.x * F2.h + F2.h * F2.h;
  const F2_DOWN = -2 * F2.x * F2.h + F2.h * F2.h;
  // A random-walk step ±h: the mean change of x² is h².
  const F3_ANS = (F2_ANS + F2_DOWN) / 2;
  // f(x) = x³: f''(x) = 6x.
  const F7_ANS = 6 * 1;
  // f'(1)h + ½ f''(1)h² for x³ with h = 0.1, and the exact change.
  const F8 = { x: 1, h: 0.1 };
  const F8_ANS = 3 * F8.x * F8.x * F8.h + 0.5 * 6 * F8.x * F8.h * F8.h;
  const F8_EXACT = Math.pow(F8.x + F8.h, 3) - Math.pow(F8.x, 3);
  // dt factor of d(W³) at W = 2 and of d(W⁴) at W = 0.5.
  const F10 = { w: 2 };
  const F10_ANS = 0.5 * 6 * F10.w;
  const F11 = { w: 0.5 };
  const F11_ANS = 0.5 * 12 * F11.w * F11.w;
  // P = σW with σ = 2: d(P²) has dt factor σ².
  const F12 = { sig: 2 };
  const F12_ANS = F12.sig * F12.sig;

  const IS_FINE = 4096;
  const IS_NS = [16, 64, 256, 1024, 4096];

  // One Brownian path on [0, 1]: W_t², the Itô sum Σ 2W_k ΔW_k and their gap, on a grid of n pieces.
  function itoSquare(el, api) {
    let w = brownianPath(api.rng, IS_FINE, 1);
    let level = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const finer = SL.ui.button(L('Feineres Gitter: n × 4', 'Finer grid: n × 4'), () => {
      level = (level + 1) % IS_NS.length;
      paint();
      if (level >= 3) api.done();
    }, 'btn-primary');
    const again = SL.ui.button(L('Neuer Pfad', 'New path'), () => { w = brownianPath(api.rng, IS_FINE, 1); paint(); });
    el.append(simButtons(finer, again), box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: 'W²' },
        { cls: 'c-theory is-line', label: L('Itô-Summe Σ 2W ΔW', 'Itô sum Σ 2W ΔW') },
        { cls: 'c-alt is-line', label: L('Abstand der beiden', 'gap between the two') },
        { cls: 'c-muted is-line', label: L('Gerade t', 'line t') }
      ]),
      stats);

    function paint() {
      const n = IS_NS[level];
      const k = IS_FINE / n;
      const sq = [];
      const ito = [];
      const gap = [];
      let I = 0;
      let lo = -0.5;
      let hi = 1.2;
      for (let i = 0; i <= n; i += 1) {
        const x = w[i * k];
        if (i > 0) {
          const prev = w[(i - 1) * k];
          I += 2 * prev * (x - prev);
        }
        const t = i / n;
        sq.push([t, x * x]);
        ito.push([t, I]);
        gap.push([t, x * x - I]);
        lo = Math.min(lo, I, x * x - I);
        hi = Math.max(hi, x * x, I, x * x - I);
      }
      const pad = 0.08 * (hi - lo);
      clear(box);
      const chart = SL.Chart(box, { x: [0, 1], y: [lo - pad, hi + pad], height: 230, xLabel: TIME, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: (v) => num(v, 2) });
      thinLine(chart, [[0, 0], [1, 1]], 'c-muted', 1.4, null, '5 4');
      thinLine(chart, sq, 'c-emp', 1.6);
      thinLine(chart, ito, 'c-theory', 1.6);
      thinLine(chart, gap, 'c-alt', 2);
      finer.textContent = level + 1 < IS_NS.length ? L('Feineres Gitter: n × 4', 'Finer grid: n × 4') : L('Von vorn: n = 16', 'Start again: n = 16');
      const end = sq[n][1];
      stats.textContent = 'n = ' + n + L(': bei t = 1 ist W² = ', ': at t = 1, W² = ') + num(end, 2) + L('; Itô-Summe ', '; Itô sum ') + num(I, 2) +
        L('; Abstand ', '; gap ') + num(end - I, 3) + L(' (= Summe der (ΔW)²)', ' (= sum of the (ΔW)²)');
    }
    paint();
  }

  SL.registerCardLesson({
    id: 'm5-formel',
    area: AREA,
    level: 5,
    order: 3,
    title: L('Die Itô-Formel', 'Itô’s formula'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Die gewöhnliche Kettenregel sagt \(d(x^2) = 2x\,dx\). Für die Brownsche Bewegung hieße das \(W_t^2 = \int_0^t 2W_s\,dW_s\). Jedes Itô-Integral hat aber den Erwartungswert 0 – und \(E[W_t^2] = t\).</p><p>Was stimmt hier nicht?</p>`,
          T`<p>The ordinary chain rule says \(d(x^2) = 2x\,dx\). For Brownian motion that would mean \(W_t^2 = \int_0^t 2W_s\,dW_s\). But every Itô integral has expected value 0 – and \(E[W_t^2] = t\).</p><p>What is wrong here?</p>`),
        options: [
          { value: 'extra', label: L('Für W fehlt in der Kettenregel ein Term', 'For W the chain rule is missing a term'), why: L('Gute Spur – in dieser Lektion findest du ihn.', 'Good lead – you’ll find it in this lesson.') },
          { value: 'mean', label: L('Itô-Integrale haben doch nicht immer den Erwartungswert 0', 'Itô integrals do not always have expected value 0 after all'), why: L('Doch, das bleibt richtig, solange die Position vor der Bewegung feststeht. Der Fehler steckt woanders.', 'They do, as long as the position is fixed before the move. The mistake lies elsewhere.') },
          { value: 'var', label: L(T`In Wahrheit ist \(E[W_t^2] = 0\)`, T`In truth \(E[W_t^2] = 0\)`), why: L(T`\(E[W_t^2] = \operatorname{Var}(W_t) = t\), denn \(E[W_t] = 0\).`, T`\(E[W_t^2] = \operatorname{Var}(W_t) = t\), because \(E[W_t] = 0\).`) }
        ],
        explain: L('<p>Der fehlende Teil baut sich mit der Zeit auf: bei t = 1 ist er 1, bei t = 2 schon 2. Suchen wir ihn in einem einzigen kleinen Schritt.</p>',
          '<p>The missing part builds up over time: at t = 1 it is 1, at t = 2 already 2. Let’s look for it in a single small step.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Ganz ohne Zufall: \(x = ${F2.x}\) wächst um \(h = ${tex(F2.h)}\). Um wie viel wächst \(x^2\)?</p>`, T`<p>No randomness at all: \(x = ${F2.x}\) grows by \(h = ${tex(F2.h)}\). By how much does \(x^2\) grow?</p>`),
        answer: F2_ANS,
        percentHint: false,
        mistakes: [
          { value: 2 * F2.x * F2.h, message: L('Das ist nur 2xh. Rechne 3,1² − 3² nach: Es kommt h² = 0,01 dazu.', 'That is only 2xh. Work out 3.1² − 3²: h² = 0.01 comes on top.') },
          { value: F2.h * F2.h, message: L('Das ist nur h². Der Hauptteil ist 2xh = 0,6.', 'That is only h². The main part is 2xh = 0.6.') },
          { value: Math.pow(F2.x + F2.h, 2), message: L('Das ist (x + h)² selbst. Gefragt ist der Zuwachs gegenüber x² = 9.', 'That is (x + h)² itself. The question asks for the increase over x² = 9.') }
        ],
        explain: L(T`<p>\(3{,}1^2 - 3^2 = 9{,}61 - 9 = ${tex(F2_ANS)} = 2 \cdot 3 \cdot 0{,}1 + 0{,}1^2\). Allgemein \((x+h)^2 - x^2 = 2xh + h^2\). Die gewöhnliche Analysis lässt \(h^2\) weg, weil es neben \(2xh\) winzig ist.</p>`,
          T`<p>\(3.1^2 - 3^2 = 9.61 - 9 = ${tex(F2_ANS)} = 2 \cdot 3 \cdot 0.1 + 0.1^2\). In general \((x+h)^2 - x^2 = 2xh + h^2\). Ordinary calculus drops \(h^2\), because it is tiny next to \(2xh\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt ein Zufallsschritt der Irrfahrt: \(x = ${F2.x}\), und der Schritt ist \(h = +${tex(F2.h)}\) oder \(h = -${tex(F2.h)}\), je mit Wahrscheinlichkeit ½. Um wie viel ändert sich \(x^2\) im Mittel?</p>`,
          T`<p>Now a random step of the random walk: \(x = ${F2.x}\), and the step is \(h = +${tex(F2.h)}\) or \(h = -${tex(F2.h)}\), each with probability ½. By how much does \(x^2\) change on average?</p>`),
        answer: F3_ANS,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Der Teil 2xh mittelt sich weg – h² = 0,01 aber nicht: Es ist bei beiden Schritten positiv.', 'The part 2xh averages out – but h² = 0.01 does not: it is positive for both steps.') },
          { value: F2_ANS, message: L('Das ist nur der Schritt nach oben. Mittle mit dem Schritt nach unten.', 'That is only the step up. Average it with the step down.') }
        ],
        scaffold: {
          body: L(T`<p>Um wie viel ändert sich \(x^2\) beim Schritt \(h = -${tex(F2.h)}\)?</p>`, T`<p>By how much does \(x^2\) change for the step \(h = -${tex(F2.h)}\)?</p>`),
          options: [
            { value: 'a', label: texLabel(F2_DOWN) },
            { value: 'b', label: texLabel(-F2_ANS) },
            { value: 'c', label: texLabel(-2 * F2.x * F2.h) }
          ],
          answer: 'a',
          explain: L(T`\(2{,}9^2 - 9 = 8{,}41 - 9 = ${tex(F2_DOWN)}\).`, T`\(2.9^2 - 9 = 8.41 - 9 = ${tex(F2_DOWN)}\).`)
        },
        explain: L(T`<p>\(\tfrac12\big(${tex(F2_ANS)} + (${tex(F2_DOWN)})\big) = ${tex(F3_ANS)}\). Der Teil \(2xh\) ist im Mittel 0, \(h^2 = ${tex(F3_ANS)}\) bleibt – das ist \(\Delta t\), denn die Irrfahrt springt um \(\pm\sqrt{\Delta t}\). Über viele Schritte summiert sich genau dieser Rest – zur verstrichenen Zeit.</p>`,
          T`<p>\(\tfrac12\big(${tex(F2_ANS)} + (${tex(F2_DOWN)})\big) = ${tex(F3_ANS)}\). The part \(2xh\) is 0 on average, \(h^2 = ${tex(F3_ANS)}\) remains – that is \(\Delta t\), because the random walk jumps by \(\pm\sqrt{\Delta t}\). Over many steps exactly this remainder adds up – to the time that has passed.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Ein Brownscher Pfad auf \([0, 1]\), zerlegt in \(n\) Schritte. Blau: \(W_t^2\). Orange: die Itô-Summe \(\sum 2W_k\,\Delta W_k\) bis \(t\), Position am linken Rand. Grün: der Abstand der beiden. Verfeinere das Gitter mindestens bis \(n = 1024\) und hol dir auch neue Pfade.</p>`,
          T`<p>A Brownian path on \([0, 1]\), cut into \(n\) steps. Blue: \(W_t^2\). Orange: the Itô sum \(\sum 2W_k\,\Delta W_k\) up to \(t\), position at the left end. Green: the gap between the two. Refine the grid to at least \(n = 1024\) and try new paths too.</p>`),
        widget: itoSquare,
        explain: L('<p>Blau und Orange wackeln mit dem Pfad. Der grüne Abstand aber liegt auf feinen Gittern fast genau auf der gestrichelten Geraden t.</p>',
          '<p>Blue and orange wiggle with the path. The green gap, however, lies almost exactly on the dashed line t on fine grids.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Ein Brownscher Pfad auf \([0, 1]\); gezeigt wurden \(W_t^2\), die Itô-Summe \(\sum 2W_k\,\Delta W_k\) und ihr Abstand, auf immer feineren Gittern, mit der Geraden \(t\) zum Vergleich.`,
          T`A Brownian path on \([0, 1]\); shown were \(W_t^2\), the Itô sum \(\sum 2W_k\,\Delta W_k\) and their gap, on finer and finer grids, with the line \(t\) for comparison.`),
        body: L(T`<p>Wie sah der Abstand \(W_t^2 - \sum 2W_k\,\Delta W_k\) auf feinen Gittern aus?</p>`, T`<p>What did the gap \(W_t^2 - \sum 2W_k\,\Delta W_k\) look like on fine grids?</p>`),
        options: [
          { value: 'line', label: L('Fast genau die Gerade t – auf jedem Pfad', 'Almost exactly the line t – on every path') },
          { value: 'zero', label: L('Er lag bei 0', 'It stayed at 0'), why: L('Dann gälte die gewöhnliche Kettenregel. Der grüne Abstand wuchs aber mit der Zeit.', 'Then the ordinary chain rule would hold. But the green gap grew with time.') },
          { value: 'rand', label: L('Er sprang zufällig hin und her', 'It jumped around at random'), why: L('Auf groben Gittern zittert er etwas; auf feinen liegt er auf der Geraden t – er ist ja die Summe der (ΔW)².', 'On coarse grids it trembles a little; on fine ones it lies on the line t – after all it is the sum of the (ΔW)².') }
        ],
        answer: 'line',
        explain: L(T`<p>Algebraisch ist der Abstand genau \(\sum (\Delta W_k)^2\), und die Summe strebt gegen \(t\) (Lektion 1). Also</p>\[W_t^2 = \int_0^t 2W_s\,dW_s + t.\]`,
          T`<p>Algebraically the gap is exactly \(\sum (\Delta W_k)^2\), and that sum approaches \(t\) (lesson 1). So</p>\[W_t^2 = \int_0^t 2W_s\,dW_s + t.\]`)
      },
      {
        type: 'choice',
        body: L(T`<p>Es gilt \(W_t^2 = \int_0^t 2W_s\,dW_s + t\), und Itô-Integrale sind Martingale. Welcher Prozess ist also ein Martingal?</p>`,
          T`<p>We have \(W_t^2 = \int_0^t 2W_s\,dW_s + t\), and Itô integrals are martingales. So which process is a martingale?</p>`),
        options: [
          { value: 'w2', label: T`\(W_t^2\)`, why: L(T`\(W_t^2\) wächst im Mittel: \(E[W_t^2] = t\).`, T`\(W_t^2\) grows on average: \(E[W_t^2] = t\).`) },
          { value: 'w2mt', label: T`\(W_t^2 - t\)` },
          { value: 'w2pt', label: T`\(W_t^2 + t\)`, why: L(T`Das wächst im Mittel sogar wie \(2t\).`, T`That even grows like \(2t\) on average.`) }
        ],
        answer: 'w2mt',
        layout: 'grid',
        explain: L(T`<p>\(W_t^2 - t = \int_0^t 2W_s\,dW_s\) – das stetige Gegenstück zu \(S_n^2 - n\) bei der Irrfahrt aus Prozesse 6.</p>`,
          T`<p>\(W_t^2 - t = \int_0^t 2W_s\,dW_s\) – the continuous counterpart of \(S_n^2 - n\) for the random walk in Processes 6.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Für andere Funktionen brauchst du die <strong>zweite Ableitung</strong> \(f''\): die Ableitung der Ableitung. Für \(f(x) = x^3\) ist \(f'(x) = 3x^2\). Wie groß ist \(f''(1)\)?</p>`,
          T`<p>For other functions you need the <strong>second derivative</strong> \(f''\): the derivative of the derivative. For \(f(x) = x^3\), \(f'(x) = 3x^2\). What is \(f''(1)\)?</p>`),
        answer: F7_ANS,
        tol: INT,
        percentHint: false,
        hint: L(T`Potenzregel (Werkzeuge 4): \((x^2)' = 2x\).`, T`Power rule (Toolkit 4): \((x^2)' = 2x\).`),
        mistakes: [
          { value: 3, message: L('Das ist f′(1). Leite 3x² noch einmal ab.', 'That is f′(1). Differentiate 3x² once more.') },
          { value: 1, message: L('Das ist f(1) selbst.', 'That is f(1) itself.') }
        ],
        explain: L(T`<p>\(f''(x) = (3x^2)' = 6x\), also \(f''(1) = 6\). Für \(x^2\) ist \(f'' = 2\) – überall gleich.</p>`,
          T`<p>\(f''(x) = (3x^2)' = 6x\), so \(f''(1) = 6\). For \(x^2\), \(f'' = 2\) – the same everywhere.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(f(x) = x^3\), \(f'(x) = 3x^2\), \(f''(x) = 6x\).`, T`\(f(x) = x^3\), \(f'(x) = 3x^2\), \(f''(x) = 6x\).`),
        body: L(T`<p>Bei \(x^2\) war \((x+h)^2 - x^2 = 2xh + h^2 = f'(x)\,h + \tfrac12 f''(x)\,h^2\) genau. Für glatte \(f\) gilt das näherungsweise: \[f(x+h) - f(x) \approx f'(x)\,h + \tfrac12 f''(x)\,h^2.\] Wie groß ist die rechte Seite für \(f(x) = x^3\), \(x = 1\) und \(h = ${tex(F8.h)}\)?</p>`,
          T`<p>For \(x^2\), \((x+h)^2 - x^2 = 2xh + h^2 = f'(x)\,h + \tfrac12 f''(x)\,h^2\) exactly. For smooth \(f\) this holds approximately: \[f(x+h) - f(x) \approx f'(x)\,h + \tfrac12 f''(x)\,h^2.\] What is the right-hand side for \(f(x) = x^3\), \(x = 1\) and \(h = ${tex(F8.h)}\)?</p>`),
        answer: F8_ANS,
        percentHint: false,
        mistakes: [
          { value: 3 * F8.h, message: L('Das ist nur f′(1)·h. Der Term ½ f″(1)·h² = 0,03 fehlt.', 'That is only f′(1)·h. The term ½ f″(1)·h² = 0.03 is missing.') },
          { value: 3 * F8.h + 6 * F8.h * F8.h, message: L('Der Faktor ½ vor f″ fehlt.', 'The factor ½ in front of f″ is missing.') },
          // Within 1 % of the answer: without this entry the exact left-hand side would be graded as correct.
          { value: F8_EXACT, message: L('Das ist die genaue Änderung 1,1³ − 1, die linke Seite. Gefragt ist die rechte Seite, die Näherung mit f′ und f″.', 'That is the exact change 1.1³ − 1, the left-hand side. The question asks for the right-hand side, the approximation with f′ and f″.') }
        ],
        explain: L(T`<p>\(3 \cdot 0{,}1 + \tfrac12 \cdot 6 \cdot 0{,}01 = 0{,}3 + 0{,}03 = ${tex(F8_ANS)}\). Genau ist \(1{,}1^3 - 1 = ${tex(F8_EXACT)}\): Der Term mit \(h^2\) holt fast den ganzen Rest. Was noch fehlt, ist von der Größe \(h^3\) – und Summen von \((\Delta W)^3\) verschwinden auf feinen Gittern.</p>`,
          T`<p>\(3 \cdot 0.1 + \tfrac12 \cdot 6 \cdot 0.01 = 0.3 + 0.03 = ${tex(F8_ANS)}\). Exactly, \(1.1^3 - 1 = ${tex(F8_EXACT)}\): the \(h^2\) term recovers almost all of the rest. What is still missing is of size \(h^3\) – and sums of \((\Delta W)^3\) vanish on fine grids.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Setzt man in \(f(x+h) - f(x) \approx f'(x)\,h + \tfrac12 f''(x)\,h^2\) den Zuwachs \(h = dW\) und \((dW)^2 = dt\) ein, erhält man die <strong>Itô-Formel</strong> \[df(W_t) = f'(W_t)\,dW_t + \tfrac12 f''(W_t)\,dt.\] Was liefert sie für \(f(x) = x^2\)?</p>`,
          T`<p>Putting the increment \(h = dW\) and \((dW)^2 = dt\) into \(f(x+h) - f(x) \approx f'(x)\,h + \tfrac12 f''(x)\,h^2\) gives <strong>Itô’s formula</strong> \[df(W_t) = f'(W_t)\,dW_t + \tfrac12 f''(W_t)\,dt.\] What does it give for \(f(x) = x^2\)?</p>`),
        options: [
          { value: 'ito', label: T`\(d(W^2) = 2W\,dW + dt\)` },
          { value: 'plain', label: T`\(d(W^2) = 2W\,dW\)`, why: L(T`Das ist die gewöhnliche Kettenregel. Es fehlt \(\tfrac12 f''\,dt = \tfrac12 \cdot 2\,dt\).`, T`That is the ordinary chain rule. It is missing \(\tfrac12 f''\,dt = \tfrac12 \cdot 2\,dt\).`) },
          { value: 'two', label: T`\(d(W^2) = 2W\,dW + 2\,dt\)`, why: L(T`Der Faktor \(\tfrac12\) fehlt: \(\tfrac12 \cdot f'' = \tfrac12 \cdot 2 = 1\).`, T`The factor \(\tfrac12\) is missing: \(\tfrac12 \cdot f'' = \tfrac12 \cdot 2 = 1\).`) }
        ],
        answer: 'ito',
        explain: L(T`<p>Genau das, was der Pfad gezeigt hat: \(d(W^2) = 2W\,dW + dt\). Der Term \(\tfrac12 f''\,dt\) ist der Unterschied zur gewöhnlichen Analysis.</p><p>Warum darf man in \(\sum \tfrac12 f''(W_k)\,(\Delta W_k)^2\) jedes Quadrat durch \(\Delta t\) ersetzen? Der Faktor \(f''(W_k)\) steht vor dem Schritt fest, und die Abweichungen \((\Delta W_k)^2 - \Delta t\) haben Mittelwert 0 – sie mitteln sich weg wie in Lektion 1.</p>`,
          T`<p>Exactly what the path showed: \(d(W^2) = 2W\,dW + dt\). The term \(\tfrac12 f''\,dt\) is the difference from ordinary calculus.</p><p>Why may each square in \(\sum \tfrac12 f''(W_k)\,(\Delta W_k)^2\) be replaced by \(\Delta t\)? The factor \(f''(W_k)\) is fixed before the step, and the deviations \((\Delta W_k)^2 - \Delta t\) have mean 0 – they average out as in lesson 1.</p>`)
      },
      {
        type: 'number',
        given: L(T`Itô-Formel: \(df(W_t) = f'(W_t)\,dW_t + \tfrac12 f''(W_t)\,dt\).`, T`Itô’s formula: \(df(W_t) = f'(W_t)\,dW_t + \tfrac12 f''(W_t)\,dt\).`),
        body: L(T`<p>Wende die Itô-Formel auf \(f(x) = x^3\) an. Wie groß ist der Faktor vor \(dt\) in \(d(W_t^3)\), wenn gerade \(W_t = ${F10.w}\) ist?</p>`,
          T`<p>Apply Itô’s formula to \(f(x) = x^3\). What is the factor in front of \(dt\) in \(d(W_t^3)\) when \(W_t = ${F10.w}\) right now?</p>`),
        answer: F10_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 6 * F10.w, message: L('Das ist f″(2) – oder f′(2). Vor dt steht ½ f″.', 'That is f″(2) – or f′(2). The factor in front of dt is ½ f″.') },
          { value: 0, message: L('Die gewöhnliche Kettenregel hätte keinen dt-Term. Die Itô-Formel hat ½ f″ dt.', 'The ordinary chain rule would have no dt term. Itô’s formula has ½ f″ dt.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(f''(x)\) für \(f(x) = x^3\)?</p>`, T`<p>What is \(f''(x)\) for \(f(x) = x^3\)?</p>`),
          options: [{ value: 'a', label: T`\(6x\)` }, { value: 'b', label: T`\(3x^2\)` }, { value: 'c', label: T`\(6\)` }],
          answer: 'a',
          explain: L(T`\(f' = 3x^2\), \(f'' = 6x\).`, T`\(f' = 3x^2\), \(f'' = 6x\).`)
        },
        explain: L(T`<p>\(d(W^3) = 3W^2\,dW + 3W\,dt\); bei \(W = ${F10.w}\) ist der dt-Faktor \(3 \cdot ${F10.w} = ${F10_ANS}\). Liegt \(W\) über 0, wächst \(W^3\) also im Mittel.</p>`,
          T`<p>\(d(W^3) = 3W^2\,dW + 3W\,dt\); at \(W = ${F10.w}\) the dt factor is \(3 \cdot ${F10.w} = ${F10_ANS}\). So when \(W\) is above 0, \(W^3\) grows on average.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist der Faktor vor \(dt\) in \(d(W_t^4)\), wenn gerade \(W_t = ${tex(F11.w)}\) ist?</p>`,
          T`<p>What is the factor in front of \(dt\) in \(d(W_t^4)\) when \(W_t = ${tex(F11.w)}\) right now?</p>`),
        answer: F11_ANS,
        percentHint: false,
        mistakes: [
          { value: 12 * F11.w * F11.w, message: L('Das ist f″(0,5). Vor dt steht ½ f″.', 'That is f″(0.5). The factor in front of dt is ½ f″.') },
          { value: 4 * Math.pow(F11.w, 3), message: L('Das ist f′(0,5), der Faktor vor dW.', 'That is f′(0.5), the factor in front of dW.') },
          { value: 0, message: L('Die Itô-Formel hat einen dt-Term: ½ f″ dt.', 'Itô’s formula has a dt term: ½ f″ dt.') }
        ],
        explain: L(T`<p>\(f''(x) = 12x^2\), also \(\tfrac12 \cdot 12 \cdot ${tex(F11.w * F11.w)} = ${tex(F11_ANS)}\). Ganz: \(d(W^4) = 4W^3\,dW + 6W^2\,dt\).</p>`,
          T`<p>\(f''(x) = 12x^2\), so \(\tfrac12 \cdot 12 \cdot ${tex(F11.w * F11.w)} = ${tex(F11_ANS)}\). In full: \(d(W^4) = 4W^3\,dW + 6W^2\,dt\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Dein Gewinn aus dem Inventar folgt \(P_t = ${F12.sig}\,W_t\) (Cent, Minuten). Das Risikoteam beobachtet \(P_t^2\). Um wie viel wächst \(E[P_t^2]\) pro Minute?</p>`,
          T`<p>Your gain from inventory follows \(P_t = ${F12.sig}\,W_t\) (cents, minutes). The risk team watches \(P_t^2\). By how much does \(E[P_t^2]\) grow per minute?</p>`),
        answer: F12_ANS,
        tol: INT,
        unit: L('Cent² pro Minute', 'cents² per minute'),
        percentHint: false,
        mistakes: [
          { value: F12.sig, message: L('Der Faktor 2 geht quadriert ein: (dP)² = 2² dt = 4 dt.', 'The factor 2 enters squared: (dP)² = 2² dt = 4 dt.') },
          { value: 2 * F12_ANS, message: L('Der Faktor ½ in der Itô-Formel fehlt: P² = 4W², also ½ · f″ = ½ · 8 = 4.', 'The factor ½ in Itô’s formula is missing: P² = 4W², so ½ · f″ = ½ · 8 = 4.') },
          { value: 0, message: L('Das sagt die gewöhnliche Kettenregel. Der Itô-Term fehlt.', 'That is what the ordinary chain rule says. The Itô term is missing.') }
        ],
        explain: L(T`<p>\(P^2 = ${F12_ANS}\,W^2\), also \(d(P^2) = ${F12_ANS}\,(2W\,dW + dt) = ${2 * F12_ANS}\,W\,dW + ${F12_ANS}\,dt\). Der dt-Teil ist \(${F12.sig}^2 = ${F12_ANS}\): \(E[P_t^2] = ${F12_ANS}\,t\). Die Varianz des Gewinns wächst linear mit der Zeit.</p>`,
          T`<p>\(P^2 = ${F12_ANS}\,W^2\), so \(d(P^2) = ${F12_ANS}\,(2W\,dW + dt) = ${2 * F12_ANS}\,W\,dW + ${F12_ANS}\,dt\). The dt part is \(${F12.sig}^2 = ${F12_ANS}\): \(E[P_t^2] = ${F12_ANS}\,t\). The variance of the gain grows linearly with time.</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Itô for processes
  // =====================================================================

  // The hook and cards 7–8: dX = μ dt + σ dW, f(x) = x².
  const P1 = { mu: 0.5, sig: 2 };
  const P7_ANS = 0 + P1.mu * 0 + 0.5 * P1.sig * P1.sig * 2;
  const P8 = { x: 3 };
  const P8_ANS = P1.sig * 2 * P8.x;
  // Partial derivatives of f(t, x) = t·x² at (t, x) = (2, 3).
  const P3 = { t: 2, x: 3 };
  const P3_FX = 2 * P3.t * P3.x;
  const P4_FT = P3.x * P3.x;
  const P5_FXX = 2 * P3.t;
  // Reservation price r = X − qγσ²(T − t) with dX = σ dW: f_t = qγσ², f_x = 1, f_xx = 0.
  const P11 = { q: 3, g: 0.1, sig: 2 };
  const P11_ANS = P11.q * P11.g * P11.sig * P11.sig;
  // f(t, x) = t·x² with μ = 1, σ = 3 at (t, x) = (2, 1).
  const P12 = { mu: 1, sig: 3, t: 2, x: 1 };
  const P12_FT = P12.x * P12.x;
  const P12_FX = 2 * P12.t * P12.x;
  const P12_FXX = 2 * P12.t;
  const P12_ANS = P12_FT + P12.mu * P12_FX + 0.5 * P12.sig * P12.sig * P12_FXX;

  const ITO_GIVEN = L(T`Itô-Formel für \(f(t, X_t)\) mit \(dX = \mu\,dt + \sigma\,dW\): \(df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW\).`,
    T`Itô’s formula for \(f(t, X_t)\) with \(dX = \mu\,dt + \sigma\,dW\): \(df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW\).`);

  const SQM = { n: 400, shown: 30, steps: 100, hor: 2 };

  // X starts at 0 with dX = μ dt + σ dW; paths of Y = X², their mean, Itô's prediction μ²t² + σ²t and the ordinary one μ²t².
  function squareMean(el, api) {
    let mu = 0.5;
    let sigma = 1;
    let changes = 0;
    let finished = false;
    let Z = null;
    const box = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const sMu = SL.ui.slider({ label: L('Drift μ', 'Drift μ'), min: 0, max: 1, step: 0.25, value: mu, format: (v) => num(v, 2), onInput: (v) => { mu = v; touch(); } });
    const sSig = SL.ui.slider({ label: L('Diffusion σ', 'Diffusion σ'), min: 0, max: 2, step: 0.25, value: sigma, format: (v) => num(v, 2), onInput: (v) => { sigma = v; touch(); } });

    function fresh() {
      Z = new Float64Array(SQM.n * SQM.steps);
      for (let i = 0; i < Z.length; i += 1) Z[i] = api.rng.normal();
    }

    el.append(
      simButtons(SL.ui.button(L('Neue Pfade', 'New paths'), () => { fresh(); touch(); }, 'btn-primary')),
      h('div', { class: 'controls' }, sMu.el, sSig.el),
      box,
      SL.ui.legend([
        { cls: 'c-muted is-line', label: L('30 Pfade von X²', '30 paths of X²') },
        { cls: 'c-emp is-line', label: L('Mittel von 400 Pfaden', 'mean of 400 paths') },
        { cls: 'c-theory is-line', label: L('Itô: μ²t² + σ²t', 'Itô: μ²t² + σ²t') },
        { cls: 'c-alt is-line', label: L('gewöhnliche Kettenregel: μ²t²', 'ordinary chain rule: μ²t²') }
      ]),
      readout, goal);

    function touch() {
      changes += 1;
      paint();
      if (changes >= 3 && !finished) {
        finished = true;
        api.done();
        paint();
      }
    }

    function paint() {
      const dt = SQM.hor / SQM.steps;
      const kick = sigma * Math.sqrt(dt);
      const mean = new Float64Array(SQM.steps + 1);
      const shown = [];
      for (let p = 0; p < SQM.n; p += 1) {
        let x = 0;
        const pts = p < SQM.shown ? [[0, 0]] : null;
        for (let k = 0; k < SQM.steps; k += 1) {
          x += mu * dt + kick * Z[p * SQM.steps + k];
          mean[k + 1] += x * x / SQM.n;
          if (pts) pts.push([(k + 1) * dt, x * x]);
        }
        if (pts) shown.push(pts);
      }
      const ito = (t) => mu * mu * t * t + sigma * sigma * t;
      const plain = (t) => mu * mu * t * t;
      const top = Math.max(1, 2.2 * ito(SQM.hor));
      clear(box);
      const chart = SL.Chart(box, { x: [0, SQM.hor], y: [0, top], height: 230, xLabel: TIME, xTicks: [0, 0.5, 1, 1.5, 2] });
      shown.forEach((pts) => thinLine(chart, pts, 'c-muted', 1, 0.45));
      thinLine(chart, curve(plain, 0, SQM.hor, 40), 'c-alt', 2, null, '6 5');
      thinLine(chart, curve(ito, 0, SQM.hor, 40), 'c-theory', 2.2);
      thinLine(chart, Array.from(mean, (v, k) => [k * dt, v]), 'c-emp', 2.4);
      readout.textContent = L('Bei t = 2: Mittel der 400 Pfade ', 'At t = 2: mean of the 400 paths ') + SL.fmt.fixed(mean[SQM.steps], 2) +
        L('; Itô ', '; Itô ') + num(ito(SQM.hor), 2) + L('; gewöhnliche Kettenregel ', '; ordinary chain rule ') + num(plain(SQM.hor), 2);
      goal.textContent = finished
        ? L('Gut. Probiere ruhig weiter – oder weiter zur Frage.', 'Good. Keep exploring – or go on to the question.')
        : L('Probiere: Stell σ auf 0. Dann vergrößere σ schrittweise.', 'Try this: set σ to 0. Then increase σ step by step.');
    }
    fresh();
    paint();
  }

  SL.registerCardLesson({
    id: 'm5-prozesse',
    area: AREA,
    level: 5,
    order: 4,
    title: L('Itô für Prozesse', 'Itô for processes'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Die Abweichung \(X\) des Mittelkurses von deinem Einstiegskurs (in Cent, Zeit in Minuten) folgt \(dX = \mu\,dt + \sigma\,dW\) mit \(\mu = ${tex(P1.mu)}\) und \(\sigma = ${P1.sig}\). Gerade ist \(X = 0\). Um wie viel wächst \(X^2\) jetzt im Mittel pro Minute?</p>`,
          T`<p>The deviation \(X\) of the mid-price from your entry price (in cents, time in minutes) follows \(dX = \mu\,dt + \sigma\,dW\) with \(\mu = ${tex(P1.mu)}\) and \(\sigma = ${P1.sig}\). Right now \(X = 0\). By how much does \(X^2\) grow per minute on average at this moment?</p>`),
        options: [
          { value: 'zero', label: L(T`Gar nicht: Bei \(X = 0\) ist die Steigung von \(x^2\) null`, T`Not at all: at \(X = 0\) the slope of \(x^2\) is zero`), why: L('So rechnet die gewöhnliche Kettenregel: 2X · μ = 0. Das Rauschen schiebt X aber nach beiden Seiten von 0 weg – und X² steigt dabei in beiden Fällen.', 'That is how the ordinary chain rule calculates: 2X · μ = 0. But the noise pushes X away from 0 on both sides – and X² rises either way.') },
          { value: 'mu', label: L(T`Um \(\mu = ${tex(P1.mu)}\)`, T`By \(\mu = ${tex(P1.mu)}\)`), why: L('Die Drift von X wirkt auf X² über die Steigung 2X – und die ist bei 0 null.', 'The drift of X acts on X² through the slope 2X – and that is zero at 0.') },
          { value: 'sig', label: L(T`Um \(\sigma^2 = ${P1.sig * P1.sig}\)`, T`By \(\sigma^2 = ${P1.sig * P1.sig}\)`), why: L('Ein starker Tipp – gleich rechnest du nach.', 'A strong guess – you’ll check it shortly.') }
        ],
        explain: L('<p>Dafür brauchst du die Itô-Formel für Prozesse mit Drift und Rauschen – und, wenn eine Größe auch von der Zeit abhängt, einen neuen Begriff: die partielle Ableitung.</p>',
          '<p>For this you need Itô’s formula for processes with drift and noise – and, when a quantity also depends on time, a new notion: the partial derivative.</p>')
      },
      {
        type: 'choice',
        given: L(T`Rechentafel: \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\).`, T`Multiplication table: \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\).`),
        body: L(T`<p>Für \(dX = \mu\,dt + \sigma\,dW\): Was ist \((dX)^2\)?</p>`, T`<p>For \(dX = \mu\,dt + \sigma\,dW\): what is \((dX)^2\)?</p>`),
        options: [
          { value: 'sig', label: T`\(\sigma^2\,dt\)` },
          { value: 'both', label: T`\((\mu^2 + \sigma^2)\,dt\)`, why: L(T`\((\mu\,dt)^2 = \mu^2\,(dt)^2 = 0\).`, T`\((\mu\,dt)^2 = \mu^2\,(dt)^2 = 0\).`) },
          { value: 'cross', label: T`\(\sigma^2\,dt + 2\mu\sigma\,dt\)`, why: L(T`Der Mischterm ist \(2\mu\sigma\,dt\,dW = 0\), nicht \(2\mu\sigma\,dt\).`, T`The cross term is \(2\mu\sigma\,dt\,dW = 0\), not \(2\mu\sigma\,dt\).`) }
        ],
        answer: 'sig',
        layout: 'grid',
        scaffold: {
          body: L(T`<p>Was ist \((\mu\,dt)^2\)?</p>`, T`<p>What is \((\mu\,dt)^2\)?</p>`),
          options: [{ value: 'zero', label: T`\(0\)` }, { value: 'mudt', label: T`\(\mu^2\,dt\)` }, { value: 'mu', label: T`\(\mu\,dt\)` }],
          answer: 'zero',
          explain: L(T`\(\mu^2\,(dt)^2\), und \((dt)^2 = 0\).`, T`\(\mu^2\,(dt)^2\), and \((dt)^2 = 0\).`)
        },
        explain: L(T`<p>\((dX)^2 = \mu^2(dt)^2 + 2\mu\sigma\,dt\,dW + \sigma^2(dW)^2 = \sigma^2\,dt\). Nur das Rauschen zählt.</p>`,
          T`<p>\((dX)^2 = \mu^2(dt)^2 + 2\mu\sigma\,dt\,dW + \sigma^2(dW)^2 = \sigma^2\,dt\). Only the noise counts.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Größe hängt von Zeit und Kurs ab: \(f(t, x) = t\,x^2\). Halte \(t = ${P3.t}\) fest; dann ist \(f = ${P3.t}x^2\) eine Funktion von \(x\) allein. Wie groß ist ihre Ableitung nach \(x\) bei \(x = ${P3.x}\)?</p>`,
          T`<p>A quantity depends on time and price: \(f(t, x) = t\,x^2\). Hold \(t = ${P3.t}\) fixed; then \(f = ${P3.t}x^2\) is a function of \(x\) alone. What is its derivative with respect to \(x\) at \(x = ${P3.x}\)?</p>`),
        answer: P3_FX,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 2 * P3.x, message: L('Der Faktor t = 2 bleibt stehen: (2x²)′ = 4x.', 'The factor t = 2 stays: (2x²)′ = 4x.') },
          { value: P3.t * P3.x * P3.x, message: L('Das ist der Wert f(2, 3), nicht die Ableitung.', 'That is the value f(2, 3), not the derivative.') }
        ],
        explain: L(T`<p>\((${P3.t}x^2)' = ${2 * P3.t}x\), bei \(x = ${P3.x}\) also ${P3_FX}. Das ist die <strong>partielle Ableitung nach x</strong>, geschrieben \(f_x\): Man leitet nach \(x\) ab und behandelt \(t\) wie eine Konstante. Allgemein \(f_x = 2tx\).</p>`,
          T`<p>\((${P3.t}x^2)' = ${2 * P3.t}x\), so ${P3_FX} at \(x = ${P3.x}\). This is the <strong>partial derivative with respect to x</strong>, written \(f_x\): you differentiate with respect to \(x\) and treat \(t\) as a constant. In general \(f_x = 2tx\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Umgekehrt für \(f(t, x) = t\,x^2\): Halte \(x = ${P3.x}\) fest; dann ist \(f = ${P3.x * P3.x}\,t\). Wie groß ist die <strong>partielle Ableitung nach t</strong>, \(f_t\), an der Stelle \((t, x) = (${P3.t}, ${P3.x})\)?</p>`,
          T`<p>The other way round for \(f(t, x) = t\,x^2\): hold \(x = ${P3.x}\) fixed; then \(f = ${P3.x * P3.x}\,t\). What is the <strong>partial derivative with respect to t</strong>, \(f_t\), at the point \((t, x) = (${P3.t}, ${P3.x})\)?</p>`),
        answer: P4_FT,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: P3_FX, message: L('Das ist f_x. Jetzt wird nach t abgeleitet, x bleibt fest.', 'That is f_x. Now you differentiate with respect to t, x stays fixed.') },
          { value: P3.t * P3.x * P3.x, message: L('Das ist der Wert f(2, 3), nicht die Ableitung.', 'That is the value f(2, 3), not the derivative.') }
        ],
        explain: L(T`<p>\(f_t = x^2 = ${P4_FT}\): nach \(t\) ableiten, \(x\) festhalten. Bei einer Funktion von Zeit und Kurs gibt es also zwei Steigungen – eine in jede Richtung.</p>`,
          T`<p>\(f_t = x^2 = ${P4_FT}\): differentiate with respect to \(t\), keep \(x\) fixed. A function of time and price thus has two slopes – one in each direction.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(f(t, x) = t\,x^2\) hat die partielle Ableitung \(f_x = 2tx\).`, T`\(f(t, x) = t\,x^2\) has the partial derivative \(f_x = 2tx\).`),
        body: L(T`<p>Die zweite partielle Ableitung \(f_{xx}\) leitet \(f_x\) noch einmal nach \(x\) ab. Wie groß ist \(f_{xx}\) bei \(t = ${P3.t}\)?</p>`,
          T`<p>The second partial derivative \(f_{xx}\) differentiates \(f_x\) once more with respect to \(x\). What is \(f_{xx}\) at \(t = ${P3.t}\)?</p>`),
        answer: P5_FXX,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 2, message: L('Der Faktor t = 2 bleibt: f_xx = 2t.', 'The factor t = 2 stays: f_xx = 2t.') },
          { value: P3_FX, message: L('Das ist f_x bei (2, 3). Leite 2tx noch einmal nach x ab.', 'That is f_x at (2, 3). Differentiate 2tx once more with respect to x.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist die Ableitung von \(2tx\) nach \(x\), wenn \(t\) fest ist?</p>`, T`<p>What is the derivative of \(2tx\) with respect to \(x\) when \(t\) is fixed?</p>`),
          options: [{ value: 'a', label: T`\(2t\)` }, { value: 'b', label: T`\(2x\)` }, { value: 'c', label: T`\(2tx\)` }],
          answer: 'a',
          explain: L(T`\(2t\) ist ein konstanter Faktor vor \(x\).`, T`\(2t\) is a constant factor in front of \(x\).`)
        },
        explain: L(T`<p>\(f_{xx} = 2t = ${P5_FXX}\) – hier unabhängig von \(x\).</p>`, T`<p>\(f_{xx} = 2t = ${P5_FXX}\) – here independent of \(x\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für \(Y_t = f(t, X_t)\) mit \(dX = \mu\,dt + \sigma\,dW\) entwickelt man nach \(dt\) und \(dX\): \(df = f_t\,dt + f_x\,dX + \tfrac12 f_{xx}\,(dX)^2\). Mit \((dX)^2 = \sigma^2\,dt\) ergibt das \[df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW.\] Welcher Term fehlt in der gewöhnlichen Kettenregel?</p>`,
          T`<p>For \(Y_t = f(t, X_t)\) with \(dX = \mu\,dt + \sigma\,dW\) you expand in \(dt\) and \(dX\): \(df = f_t\,dt + f_x\,dX + \tfrac12 f_{xx}\,(dX)^2\). With \((dX)^2 = \sigma^2\,dt\) this gives \[df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW.\] Which term is missing from the ordinary chain rule?</p>`),
        options: [
          { value: 'ito', label: T`\(\tfrac12\sigma^2 f_{xx}\,dt\)` },
          { value: 'ft', label: T`\(f_t\,dt\)`, why: L('Auch die gewöhnliche Analysis kennt die Änderung durch die Zeit allein.', 'Ordinary calculus also knows the change through time alone.') },
          { value: 'mu', label: T`\(\mu f_x\,dt\)`, why: L('Das ist die gewöhnliche Kettenregel: Steigung mal Drift.', 'That is the ordinary chain rule: slope times drift.') }
        ],
        answer: 'ito',
        layout: 'grid',
        explain: L(T`<p>Nur \(\tfrac12\sigma^2 f_{xx}\) ist neu. Er kommt aus \((dX)^2 = \sigma^2\,dt\); ohne Rauschen (\(\sigma = 0\)) verschwindet er. Terme mit \(dt\,dX\) oder \((dt)^2\) fallen nach der Rechentafel weg.</p>`,
          T`<p>Only \(\tfrac12\sigma^2 f_{xx}\) is new. It comes from \((dX)^2 = \sigma^2\,dt\); without noise (\(\sigma = 0\)) it disappears. Terms with \(dt\,dX\) or \((dt)^2\) drop out by the multiplication table.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(dX = \mu\,dt + \sigma\,dW\) mit \(\mu = ${tex(P1.mu)}\), \(\sigma = ${P1.sig}\). `, T`\(dX = \mu\,dt + \sigma\,dW\) with \(\mu = ${tex(P1.mu)}\), \(\sigma = ${P1.sig}\). `) + ITO_GIVEN,
        body: L(T`<p>Wie groß ist die Drift von \(X_t^2\), also der Faktor vor \(dt\), wenn gerade \(X_t = 0\) ist?</p>`, T`<p>What is the drift of \(X_t^2\), that is the factor in front of \(dt\), when \(X_t = 0\) right now?</p>`),
        answer: P7_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Das sagt die gewöhnliche Kettenregel. Es fehlt ½ σ² f_xx.', 'That is what the ordinary chain rule says. ½ σ² f_xx is missing.') },
          { value: 2 * P7_ANS, message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: 0.5 * P1.sig * 2, message: L('σ geht quadriert ein: ½ σ² f_xx.', 'σ enters squared: ½ σ² f_xx.') }
        ],
        scaffold: {
          body: L(T`<p>Was sind \(f_x\) und \(f_{xx}\) für \(f(x) = x^2\)?</p>`, T`<p>What are \(f_x\) and \(f_{xx}\) for \(f(x) = x^2\)?</p>`),
          options: [
            { value: 'a', label: L(T`\(2x\) und \(2\)`, T`\(2x\) and \(2\)`) },
            { value: 'b', label: L(T`\(x\) und \(1\)`, T`\(x\) and \(1\)`) },
            { value: 'c', label: L(T`\(2x\) und \(0\)`, T`\(2x\) and \(0\)`) }
          ],
          answer: 'a',
          explain: L(T`\(f_x = 2x\), \(f_{xx} = 2\); \(f_t = 0\), weil \(f\) nicht von \(t\) abhängt.`, T`\(f_x = 2x\), \(f_{xx} = 2\); \(f_t = 0\), because \(f\) does not depend on \(t\).`)
        },
        explain: L(T`<p>\(f_t = 0\), \(f_x = 2x = 0\), \(f_{xx} = 2\): Drift \(= 0 + ${tex(P1.mu)} \cdot 0 + \tfrac12 \cdot ${P1.sig * P1.sig} \cdot 2 = ${P7_ANS}\). Bei \(X = 0\) treibt allein das Rauschen \(X^2\) nach oben – die Antwort auf die Frage vom Anfang.</p>`,
          T`<p>\(f_t = 0\), \(f_x = 2x = 0\), \(f_{xx} = 2\): drift \(= 0 + ${tex(P1.mu)} \cdot 0 + \tfrac12 \cdot ${P1.sig * P1.sig} \cdot 2 = ${P7_ANS}\). At \(X = 0\) the noise alone drives \(X^2\) up – the answer to the question from the start.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(dX = \mu\,dt + \sigma\,dW\) mit \(\mu = ${tex(P1.mu)}\), \(\sigma = ${P1.sig}\). `, T`\(dX = \mu\,dt + \sigma\,dW\) with \(\mu = ${tex(P1.mu)}\), \(\sigma = ${P1.sig}\). `) + ITO_GIVEN,
        body: L(T`<p>Und der Faktor vor \(dW\) in \(d(X_t^2)\), wenn gerade \(X_t = ${P8.x}\) ist?</p>`, T`<p>And the factor in front of \(dW\) in \(d(X_t^2)\) when \(X_t = ${P8.x}\) right now?</p>`),
        answer: P8_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 2 * P8.x, message: L('Das ist f_x allein. Der Faktor vor dW ist σ f_x.', 'That is f_x alone. The factor in front of dW is σ f_x.') },
          { value: P1.sig, message: L('Das ist der dW-Faktor von X selbst. Für X² kommt f_x = 2X dazu.', 'That is the dW factor of X itself. For X², the factor f_x = 2X comes in as well.') },
          { value: P1.sig * P1.sig * 2 * P8.x, message: L('Vor dW steht σ, nicht σ².', 'The factor in front of dW contains σ, not σ².') }
        ],
        explain: L(T`<p>\(\sigma f_x = ${P1.sig} \cdot 2 \cdot ${P8.x} = ${P8_ANS}\). Dieser Faktor ist die <strong>Diffusion</strong> von \(Y = X^2\): wie stark \(Y\) gerade zufällig schwankt. Zusammen: \(d(X^2) = (2\mu X + \sigma^2)\,dt + 2\sigma X\,dW\) – Drift und Diffusion von \(Y\) lassen sich direkt ablesen.</p>`,
          T`<p>\(\sigma f_x = ${P1.sig} \cdot 2 \cdot ${P8.x} = ${P8_ANS}\). This factor is the <strong>diffusion</strong> of \(Y = X^2\): how strongly \(Y\) is swinging at random right now. Together: \(d(X^2) = (2\mu X + \sigma^2)\,dt + 2\sigma X\,dW\) – the drift and diffusion of \(Y\) can be read off directly.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>\(X\) startet bei 0 mit \(dX = \mu\,dt + \sigma\,dW\). Gezeigt sind 30 Pfade von \(Y = X^2\), der Mittelwert von 400 Pfaden, die Itô-Vorhersage \(E[Y_t] = \mu^2 t^2 + \sigma^2 t\) und die Kurve \(\mu^2 t^2\), die die gewöhnliche Kettenregel liefern würde. Verändere \(\mu\) und \(\sigma\).</p>`,
          T`<p>\(X\) starts at 0 with \(dX = \mu\,dt + \sigma\,dW\). Shown are 30 paths of \(Y = X^2\), the mean of 400 paths, Itô’s prediction \(E[Y_t] = \mu^2 t^2 + \sigma^2 t\) and the curve \(\mu^2 t^2\) that the ordinary chain rule would give. Change \(\mu\) and \(\sigma\).</p>`),
        widget: squareMean,
        explain: L('<p>Der blaue Mittelwert folgt der orangen Itô-Kurve. Bei σ = 0 fallen beide Kurven zusammen; mit wachsendem σ öffnet sich die Lücke zur grünen.</p>',
          '<p>The blue mean follows the orange Itô curve. At σ = 0 both curves coincide; as σ grows, the gap to the green one opens up.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`\(X_0 = 0\), \(dX = \mu\,dt + \sigma\,dW\); verglichen wurden der Mittelwert von \(X_t^2\) über 400 Pfade, die Itô-Kurve \(\mu^2 t^2 + \sigma^2 t\) und die gewöhnliche Kurve \(\mu^2 t^2\), für verschiedene \(\mu\) und \(\sigma\).`,
          T`\(X_0 = 0\), \(dX = \mu\,dt + \sigma\,dW\); compared were the mean of \(X_t^2\) over 400 paths, the Itô curve \(\mu^2 t^2 + \sigma^2 t\) and the ordinary curve \(\mu^2 t^2\), for different \(\mu\) and \(\sigma\).`),
        body: L('<p>Was zeigt der Vergleich?</p>', '<p>What does the comparison show?</p>'),
        options: [
          { value: 'ito', label: L('Der Mittelwert folgt der Itô-Kurve; die Lücke zur gewöhnlichen Kurve wächst mit σ und verschwindet bei σ = 0', 'The mean follows the Itô curve; the gap to the ordinary curve grows with σ and vanishes at σ = 0') },
          { value: 'ord', label: L('Der Mittelwert folgt der gewöhnlichen Kurve', 'The mean follows the ordinary curve'), why: L('Bei σ > 0 liegt der blaue Mittelwert deutlich über der grünen Kurve.', 'For σ > 0 the blue mean lies clearly above the green curve.') },
          { value: 'mu', label: L('Die Lücke hängt vor allem von μ ab', 'The gap depends mainly on μ'), why: L('Die Lücke ist σ²t – μ ändert sie nicht. Stell μ auf 0 und vergleiche.', 'The gap is σ²t – μ does not change it. Set μ to 0 and compare.') }
        ],
        answer: 'ito',
        explain: L(T`<p>Die Lücke ist der aufsummierte Itô-Term: \(\int_0^t \tfrac12\sigma^2 f_{xx}\,ds = \int_0^t \sigma^2\,ds = \sigma^2 t\).</p>`,
          T`<p>The gap is the accumulated Itô term: \(\int_0^t \tfrac12\sigma^2 f_{xx}\,ds = \int_0^t \sigma^2\,ds = \sigma^2 t\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Aus Prozesse 8: Mit festem Inventar \(q = ${P11.q}\) legst du deine Quotes um den Reservationspreis \(r_t = X_t - q\gamma\sigma^2(T - t)\). Der Mittelkurs folgt \(dX = \sigma\,dW\) mit \(\sigma = ${P11.sig}\) Cent pro \(\sqrt{\text{Minute}}\); deine Risikoaversion ist \(\gamma = ${tex(P11.g)}\). Wie groß ist die Drift von \(r_t\), in Cent pro Minute?</p>`,
          T`<p>From Processes 8: with a fixed inventory \(q = ${P11.q}\) you place your quotes around the reservation price \(r_t = X_t - q\gamma\sigma^2(T - t)\). The mid-price follows \(dX = \sigma\,dW\) with \(\sigma = ${P11.sig}\) cents per \(\sqrt{\text{minute}}\); your risk aversion is \(\gamma = ${tex(P11.g)}\). What is the drift of \(r_t\), in cents per minute?</p>`),
        answer: P11_ANS,
        unit: L('Cent pro Minute', 'cents per minute'),
        percentHint: false,
        mistakes: [
          { value: -P11_ANS, message: L('Vorzeichen: f_t ist die Ableitung von −qγσ²(T − t) nach t, also +qγσ².', 'Sign: f_t is the derivative of −qγσ²(T − t) with respect to t, so +qγσ².') },
          { value: 0, message: L('Der Mittelkurs hat keine Drift – r hängt aber zusätzlich von t ab: f_t ≠ 0.', 'The mid-price has no drift – but r also depends on t: f_t ≠ 0.') },
          { value: P11.q * P11.g * P11.sig, message: L('σ geht quadriert ein: qγσ².', 'σ enters squared: qγσ².') },
          { value: P11_ANS + 0.5 * P11.sig * P11.sig, message: L('r ist in x linear: f_xx = 0, also kein Itô-Term.', 'r is linear in x: f_xx = 0, so there is no Itô term.') }
        ],
        explain: L(T`<p>\(f(t, x) = x - q\gamma\sigma^2(T - t)\): \(f_t = q\gamma\sigma^2 = ${P11.q} \cdot ${tex(P11.g)} \cdot ${P11.sig * P11.sig} = ${tex(P11_ANS)}\), \(f_x = 1\), \(f_{xx} = 0\), \(\mu = 0\). Also \(dr = ${tex(P11_ANS)}\,dt + ${P11.sig}\,dW\): Je näher der Horizont rückt, desto kleiner der Abschlag, und \(r\) steigt im Mittel Richtung Mittelkurs.</p>`,
          T`<p>\(f(t, x) = x - q\gamma\sigma^2(T - t)\): \(f_t = q\gamma\sigma^2 = ${P11.q} \cdot ${tex(P11.g)} \cdot ${P11.sig * P11.sig} = ${tex(P11_ANS)}\), \(f_x = 1\), \(f_{xx} = 0\), \(\mu = 0\). So \(dr = ${tex(P11_ANS)}\,dt + ${P11.sig}\,dW\): the closer the horizon, the smaller the discount, and on average \(r\) rises towards the mid-price.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(Y_t = t\,X_t^2\) mit \(dX = \mu\,dt + \sigma\,dW\), \(\mu = ${P12.mu}\) und \(\sigma = ${P12.sig}\). Wie groß ist die Drift von \(Y\) zur Zeit \(t = ${P12.t}\), wenn gerade \(X_t = ${P12.x}\) ist?</p>`,
          T`<p>\(Y_t = t\,X_t^2\) with \(dX = \mu\,dt + \sigma\,dW\), \(\mu = ${P12.mu}\) and \(\sigma = ${P12.sig}\). What is the drift of \(Y\) at time \(t = ${P12.t}\) when \(X_t = ${P12.x}\) right now?</p>`),
        answer: P12_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: P12_FT + P12.mu * P12_FX, message: L('Der Itô-Term ½ σ² f_xx fehlt.', 'The Itô term ½ σ² f_xx is missing.') },
          { value: P12_FT + P12.mu * P12_FX + P12.sig * P12.sig * P12_FXX, message: L('Der Faktor ½ vor σ² f_xx fehlt.', 'The factor ½ in front of σ² f_xx is missing.') },
          { value: P12_FT + P12.mu * P12_FX + 0.5 * P12.sig * P12_FXX, message: L('σ geht quadriert ein.', 'σ enters squared.') },
          { value: P12.mu * P12_FX + 0.5 * P12.sig * P12.sig * P12_FXX, message: L('f_t = x² fehlt: Y hängt auch direkt von t ab.', 'f_t = x² is missing: Y also depends on t directly.') }
        ],
        explain: L(T`<p>\(f_t = x^2 = ${P12_FT}\), \(f_x = 2tx = ${P12_FX}\), \(f_{xx} = 2t = ${P12_FXX}\). Drift \(= ${P12_FT} + ${P12.mu} \cdot ${P12_FX} + \tfrac12 \cdot ${P12.sig * P12.sig} \cdot ${P12_FXX} = ${P12_ANS}\). Die Diffusion wäre \(\sigma f_x = ${P12.sig * P12_FX}\).</p>`,
          T`<p>\(f_t = x^2 = ${P12_FT}\), \(f_x = 2tx = ${P12_FX}\), \(f_{xx} = 2t = ${P12_FXX}\). Drift \(= ${P12_FT} + ${P12.mu} \cdot ${P12_FX} + \tfrac12 \cdot ${P12.sig * P12.sig} \cdot ${P12_FXX} = ${P12_ANS}\). The diffusion would be \(\sigma f_x = ${P12.sig * P12_FX}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Applying Itô
  // =====================================================================

  // W = ±1 with probability ½ each: the mean of e^W.
  const A2_ANS = (Math.E + 1 / Math.E) / 2;
  // d(e^W) has the dt factor ½ e^W; here e^W = 3.
  const A3 = { val: 3 };
  const A3_ANS = 0.5 * A3.val;
  // m' = m/2, m(0) = 1: E[e^{W_1}] = e^{1/2}.
  const A4_ANS = Math.exp(0.5);
  // W³ − c t W is a martingale for c = 3.
  const A8_ANS = 3;
  // OU mean: μ + (x0 − μ) e^{−θt}.
  const A10 = { x0: 10, mu: 4, th: 0.5, sig: 3, t: 2 };
  const A10_GAP = (A10.x0 - A10.mu) * Math.exp(-A10.th * A10.t);
  const A10_ANS = A10.mu + A10_GAP;
  // E[e^{2W_1}]: f = e^{2x}, drift 2f, so m(t) = e^{2t}.
  const A11_ANS = Math.exp(2);
  // Long-run E[q²] of dq = −θq dt + σ dW: σ²/(2θ).
  const A12 = { th: 0.5, sig: 2 };
  const A12_ANS = A12.sig * A12.sig / (2 * A12.th);

  const EM = { steps: 50, batch: 1000, target: 4000 };

  // Running means of e^{W_t} and e^{W_t − t/2} over simulated paths on [0, 1], against e^{t/2} and 1.
  function expMart(el, api) {
    const s1 = new Float64Array(EM.steps + 1);
    const s2 = new Float64Array(EM.steps + 1);
    // Sums of squares at t = 1, for the 95 % range of the two means.
    let q1 = 0;
    let q2 = 0;
    let count = 0;
    let finished = false;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    const run = SL.ui.button(L(EM.batch + ' Pfade simulieren', 'Simulate ' + EM.batch + ' paths'), () => {
      const sd = Math.sqrt(1 / EM.steps);
      for (let b = 0; b < EM.batch; b += 1) {
        let w = 0;
        s1[0] += 1;
        s2[0] += 1;
        for (let i = 1; i <= EM.steps; i += 1) {
          w += sd * api.rng.normal();
          const t = i / EM.steps;
          s1[i] += Math.exp(w);
          s2[i] += Math.exp(w - t / 2);
        }
        q1 += Math.exp(2 * w);
        q2 += Math.exp(2 * w - 1);
      }
      count += EM.batch;
      paint();
      if (!finished && count >= EM.target) {
        finished = true;
        api.done();
      }
    }, 'btn-primary');
    el.append(simButtons(run), box,
      SL.ui.legend([
        { cls: 'c-emp is-line', label: L('Mittel von e^W', 'mean of e^W') },
        { cls: 'c-theory is-line', label: 'e^(t/2)' },
        { cls: 'c-alt is-line', label: L('Mittel von e^(W − t/2)', 'mean of e^(W − t/2)') }
      ]),
      stats, goal);

    function paint() {
      clear(box);
      const chart = SL.Chart(box, { x: [0, 1], y: [0.6, 2.2], height: 220, xLabel: TIME, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: (v) => num(v, 2), yTicks: [0.6, 1, 1.4, 1.8, 2.2], yFormat: (v) => num(v, 1) });
      chart.hline(1, { cls: 'c-muted' });
      thinLine(chart, curve((t) => Math.exp(t / 2), 0, 1, 40), 'c-theory', 2.2);
      if (count) {
        const pts1 = [];
        const pts2 = [];
        for (let i = 0; i <= EM.steps; i += 1) {
          pts1.push([i / EM.steps, s1[i] / count]);
          pts2.push([i / EM.steps, s2[i] / count]);
        }
        thinLine(chart, pts1, 'c-emp', 2.2);
        thinLine(chart, pts2, 'c-alt', 2.2);
        const m1 = s1[EM.steps] / count;
        const m2 = s2[EM.steps] / count;
        const half = (sq, m) => 1.96 * Math.sqrt(Math.max(0, sq / count - m * m) / count);
        stats.textContent = count + L(' Pfade; bei t = 1: Mittel von e^W ', ' paths; at t = 1: mean of e^W ') + SL.fmt.fixed(m1, 2) + ' ± ' + SL.fmt.fixed(half(q1, m1), 2) +
          L(' (Theorie √e ≈ ', ' (theory √e ≈ ') + SL.fmt.fixed(Math.exp(0.5), 2) + L('); Mittel von e^(W − t/2) ', '); mean of e^(W − t/2) ') + SL.fmt.fixed(m2, 2) + ' ± ' + SL.fmt.fixed(half(q2, m2), 2) +
          L(' (Theorie 1; ± ist der 95-%-Bereich)', ' (theory 1; ± is the 95% range)');
      } else {
        stats.textContent = L('Noch keine Pfade.', 'No paths yet.');
      }
      goal.textContent = count >= EM.target
        ? L('Ziel erreicht.', 'Goal reached.')
        : L('Noch ' + (EM.target - count) + ' Pfade bis zum Ziel von ' + EM.target + '.', (EM.target - count) + ' more paths to reach the goal of ' + EM.target + '.');
    }
    paint();
  }

  SL.registerCardLesson({
    id: 'm5-anwenden',
    area: AREA,
    level: 5,
    order: 5,
    title: L('Itô anwenden', 'Applying Itô'),
    minutes: 12,
    cards: [
      {
        type: 'estimate',
        body: L(T`<p>\(W_1\) ist normalverteilt mit Mittelwert 0 und Varianz 1 – symmetrisch um 0. Schätze \(E[e^{W_1}]\).</p>`,
          T`<p>\(W_1\) is normally distributed with mean 0 and variance 1 – symmetric around 0. Estimate \(E[e^{W_1}]\).</p>`),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0.5, max: 3, step: 0.05, value: 1, format: (v) => num(v, 2) },
        feedback(v) {
          const tip = Math.abs(v - 1) < 0.03
            ? L(' Falls du e⁰ = 1 gerechnet hast: Ob man den Mittelwert einfach einsetzen darf, prüfst du gleich.', ' If you calculated e⁰ = 1: you’ll check shortly whether you may simply plug in the mean.')
            : '';
          return L('Deine Schätzung: <strong>' + num(v, 2) + '</strong>. Merk sie dir – in dieser Lektion rechnest du den genauen Wert aus.',
            'Your estimate: <strong>' + num(v, 2) + '</strong>. Remember it – in this lesson you’ll work out the exact value.') + tip;
        }
      },
      {
        type: 'choice',
        body: L(T`<p>Ein einfacher Fall: \(W\) ist mit gleicher Wahrscheinlichkeit \(+1\) oder \(-1\). Dann ist \(e^W\) entweder \(e \approx 2{,}718\) oder \(e^{-1} \approx 0{,}368\). Wo liegt der Mittelwert von \(e^W\) im Vergleich zu \(e^0 = 1\)?</p>`,
          T`<p>A simple case: \(W\) is \(+1\) or \(-1\) with equal probability. Then \(e^W\) is either \(e \approx 2.718\) or \(e^{-1} \approx 0.368\). Where does the mean of \(e^W\) lie compared with \(e^0 = 1\)?</p>`),
        options: [
          { value: 'above', label: L('Darüber', 'Above it') },
          { value: 'equal', label: L('Genau bei 1', 'Exactly at 1'), why: L(T`\(\tfrac12(2{,}718 + 0{,}368) \approx ${tex(A2_ANS, 3)}\): Der Ausschlag nach oben bringt mehr, als der nach unten kostet.`, T`\(\tfrac12(2.718 + 0.368) \approx ${tex(A2_ANS, 3)}\): the swing up gains more than the swing down costs.`) },
          { value: 'below', label: L('Darunter', 'Below it'), why: L(T`\(\tfrac12(2{,}718 + 0{,}368) \approx ${tex(A2_ANS, 3)}\) – über 1, nicht darunter.`, T`\(\tfrac12(2.718 + 0.368) \approx ${tex(A2_ANS, 3)}\) – above 1, not below.`) }
        ],
        answer: 'above',
        layout: 'grid',
        explain: L(T`<p>\(\tfrac12(2{,}718 + 0{,}368) \approx ${tex(A2_ANS, 3)} > 1\). Weil \(e^x\) nach oben gebogen ist, zählen Ausschläge nach oben mehr. Den Mittelwert von \(W\) einzusetzen, unterschätzt also \(E[e^W]\).</p>`,
          T`<p>\(\tfrac12(2.718 + 0.368) \approx ${tex(A2_ANS, 3)} > 1\). Because \(e^x\) bends upwards, swings up count for more. Plugging in the mean of \(W\) therefore underestimates \(E[e^W]\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Für \(f(x) = e^x\) ist \(f' = f'' = e^x\). Die Itô-Formel gibt also \[d(e^{W_t}) = e^{W_t}\,dW_t + \tfrac12 e^{W_t}\,dt.\] Wie groß ist der Faktor vor \(dt\), wenn gerade \(e^{W_t} = ${A3.val}\) ist?</p>`,
          T`<p>For \(f(x) = e^x\), \(f' = f'' = e^x\). So Itô’s formula gives \[d(e^{W_t}) = e^{W_t}\,dW_t + \tfrac12 e^{W_t}\,dt.\] What is the factor in front of \(dt\) when \(e^{W_t} = ${A3.val}\) right now?</p>`),
        answer: A3_ANS,
        percentHint: false,
        mistakes: [
          { value: A3.val, message: L('Der Faktor ½ fehlt.', 'The factor ½ is missing.') },
          { value: 0, message: L('Die gewöhnliche Kettenregel hätte keinen dt-Term; die Itô-Formel schon.', 'The ordinary chain rule would have no dt term; Itô’s formula does.') }
        ],
        explain: L(T`<p>\(\tfrac12 \cdot ${A3.val} = ${tex(A3_ANS)}\). Die Drift ist immer halb so groß wie der Wert selbst: \(e^{W_t}\) wächst im Mittel mit der Rate ½.</p>`,
          T`<p>\(\tfrac12 \cdot ${A3.val} = ${tex(A3_ANS)}\). The drift is always half the value itself: \(e^{W_t}\) grows on average at rate ½.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(d(e^{W_t}) = e^{W_t}\,dW_t + \tfrac12 e^{W_t}\,dt\), und \(e^{W_0} = 1\).`, T`\(d(e^{W_t}) = e^{W_t}\,dW_t + \tfrac12 e^{W_t}\,dt\), and \(e^{W_0} = 1\).`),
        body: L(T`<p>Nimm den Erwartungswert: Der \(dW\)-Teil hat Mittelwert 0, also gilt für \(m(t) = E[e^{W_t}]\) \[m'(t) = \tfrac12\,m(t), \qquad m(0) = 1.\] Wie groß ist \(E[e^{W_1}]\)?</p>`,
          T`<p>Take expectations: the \(dW\) part has mean 0, so \(m(t) = E[e^{W_t}]\) satisfies \[m'(t) = \tfrac12\,m(t), \qquad m(0) = 1.\] What is \(E[e^{W_1}]\)?</p>`),
        answer: A4_ANS,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Das ist e hoch E[W₁] – die Drift ½ fehlt.', 'That is e to the power E[W₁] – the drift ½ is missing.') },
          { value: 1.5, message: L('Das wäre lineares Wachstum 1 + t/2. m wächst aber proportional zu sich selbst.', 'That would be linear growth 1 + t/2. But m grows in proportion to itself.') },
          { value: Math.E, message: L('Die Rate ist ½, nicht 1.', 'The rate is ½, not 1.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Funktion erfüllt \(m' = \tfrac12 m\) und \(m(0) = 1\)?</p>`, T`<p>Which function satisfies \(m' = \tfrac12 m\) and \(m(0) = 1\)?</p>`),
          options: [{ value: 'a', label: T`\(e^{t/2}\)` }, { value: 'b', label: T`\(1 + t/2\)` }, { value: 'c', label: T`\(e^{2t}\)` }],
          answer: 'a',
          explain: L(T`\((e^{t/2})' = \tfrac12 e^{t/2}\) (Kettenregel, Werkzeuge 4), und \(e^0 = 1\).`, T`\((e^{t/2})' = \tfrac12 e^{t/2}\) (chain rule, Toolkit 4), and \(e^0 = 1\).`)
        },
        explain: L(T`<p>\(m(t) = e^{t/2}\), also \(E[e^{W_1}] = e^{0{,}5} \approx ${tex(A4_ANS, 3)}\). Vergleiche mit deiner Schätzung vom Anfang. Allgemein \(E[e^{W_t}] = e^{t/2}\) – nicht \(e^{E[W_t]} = 1\).</p>`,
          T`<p>\(m(t) = e^{t/2}\), so \(E[e^{W_1}] = e^{0.5} \approx ${tex(A4_ANS, 3)}\). Compare with your estimate from the start. In general \(E[e^{W_t}] = e^{t/2}\) – not \(e^{E[W_t]} = 1\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Prüfe es: Simuliere Pfade von \(W\) auf \([0, 1]\). Blau: der Mittelwert von \(e^{W_t}\) über alle Pfade, orange: \(e^{t/2}\). Grün: der Mittelwert von \(e^{W_t - t/2}\). Simuliere mindestens 4000 Pfade.</p>`,
          T`<p>Check it: simulate paths of \(W\) on \([0, 1]\). Blue: the mean of \(e^{W_t}\) over all paths, orange: \(e^{t/2}\). Green: the mean of \(e^{W_t - t/2}\). Simulate at least 4000 paths.</p>`),
        widget: expMart,
        explain: L('<p>Der blaue Mittelwert steigt mit der orangen Kurve bis etwa 1,65. Der grüne bleibt bei 1.</p>', '<p>The blue mean rises with the orange curve to about 1.65. The green one stays at 1.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulierte Pfade von \(W\) auf \([0, 1]\); verglichen wurden der Mittelwert von \(e^{W_t}\) mit \(e^{t/2}\) und der Mittelwert von \(e^{W_t - t/2}\) mit 1.`,
          T`Simulated paths of \(W\) on \([0, 1]\); compared were the mean of \(e^{W_t}\) with \(e^{t/2}\) and the mean of \(e^{W_t - t/2}\) with 1.`),
        body: L('<p>Was zeigte die Simulation?</p>', '<p>What did the simulation show?</p>'),
        options: [
          { value: 'ok', label: L(T`\(e^{W_t}\) wächst im Mittel wie \(e^{t/2}\); \(e^{W_t - t/2}\) bleibt im Mittel bei 1`, T`\(e^{W_t}\) grows on average like \(e^{t/2}\); \(e^{W_t - t/2}\) stays at 1 on average`) },
          { value: 'flat', label: L('Beide bleiben im Mittel bei 1', 'Both stay at 1 on average'), why: L('Die blaue Kurve steigt bis etwa 1,65 bei t = 1.', 'The blue curve rises to about 1.65 at t = 1.') },
          { value: 'both', label: L(T`Beide wachsen wie \(e^{t/2}\)`, T`Both grow like \(e^{t/2}\)`), why: L('Die grüne Kurve bleibt bei 1: Der Faktor e^(−t/2) gleicht das Wachstum genau aus.', 'The green curve stays at 1: the factor e^(−t/2) exactly offsets the growth.') }
        ],
        answer: 'ok',
        explain: L('<p>Der Abschlag t/2 im Exponenten entfernt die Drift. Das prüfst du jetzt mit der Itô-Formel.</p>', '<p>The discount t/2 in the exponent removes the drift. You’ll check that with Itô’s formula now.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>\(f(t, W_t)\) ist ein Martingal, wenn seine Drift überall 0 ist (hier \(\mu = 0\), \(\sigma = 1\)): \[f_t + \tfrac12 f_{xx} = 0.\] Welcher Prozess erfüllt das?</p>`,
          T`<p>\(f(t, W_t)\) is a martingale if its drift is 0 everywhere (here \(\mu = 0\), \(\sigma = 1\)): \[f_t + \tfrac12 f_{xx} = 0.\] Which process satisfies this?</p>`),
        options: [
          { value: 'mart', label: T`\(e^{W_t - t/2}\)` },
          { value: 'plain', label: T`\(e^{W_t}\)`, why: L(T`\(f_t = 0\), \(\tfrac12 f_{xx} = \tfrac12 e^{x}\): Die Drift \(\tfrac12 e^{W_t}\) ist nicht 0.`, T`\(f_t = 0\), \(\tfrac12 f_{xx} = \tfrac12 e^{x}\): the drift \(\tfrac12 e^{W_t}\) is not 0.`) },
          { value: 'plus', label: T`\(e^{W_t + t/2}\)`, why: L(T`\(f_t = +\tfrac12 f\) und \(\tfrac12 f_{xx} = \tfrac12 f\): Die Drift ist \(f\) – das wächst sogar doppelt so schnell wie \(e^{W_t}\).`, T`\(f_t = +\tfrac12 f\) and \(\tfrac12 f_{xx} = \tfrac12 f\): the drift is \(f\) – that grows even twice as fast as \(e^{W_t}\).`) }
        ],
        answer: 'mart',
        layout: 'grid',
        explain: L(T`<p>Für \(f = e^{x - t/2}\): \(f_t = -\tfrac12 f\), \(f_{xx} = f\), also \(f_t + \tfrac12 f_{xx} = 0\). Der Abschlag \(-t/2\) frisst genau die Itô-Drift. In Märkte 6 kehrt er als \(-\tfrac12\sigma^2 t\) im Exponenten der geometrischen Brownschen Bewegung wieder.</p><p>Genau genommen braucht die Regel noch, dass der \(dW\)-Teil endliche Varianz hat (Lektion 2); für alle Prozesse dieses Levels ist das erfüllt.</p>`,
          T`<p>For \(f = e^{x - t/2}\): \(f_t = -\tfrac12 f\), \(f_{xx} = f\), so \(f_t + \tfrac12 f_{xx} = 0\). The discount \(-t/2\) eats up exactly the Itô drift. In Markets 6 it returns as \(-\tfrac12\sigma^2 t\) in the exponent of geometric Brownian motion.</p><p>Strictly speaking, the rule also needs the \(dW\) part to have finite variance (lesson 2); every process in this level satisfies that.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(f(t, W_t)\) ist ein Martingal, wenn \(f_t + \tfrac12 f_{xx} = 0\) für alle \(t\) und \(x\).`, T`\(f(t, W_t)\) is a martingale if \(f_t + \tfrac12 f_{xx} = 0\) for all \(t\) and \(x\).`),
        body: L(T`<p>Für welche Konstante \(c\) ist \(W_t^3 - c\,t\,W_t\) ein Martingal?</p>`, T`<p>For which constant \(c\) is \(W_t^3 - c\,t\,W_t\) a martingale?</p>`),
        answer: A8_ANS,
        tol: INT,
        percentHint: false,
        mistakes: [
          { value: 6, message: L('Der Faktor ½ fehlt: ½ f_xx = ½ · 6x = 3x.', 'The factor ½ is missing: ½ f_xx = ½ · 6x = 3x.') },
          { value: 0, message: L('W³ allein ist kein Martingal: Seine Drift ist 3W.', 'W³ alone is not a martingale: its drift is 3W.') }
        ],
        scaffold: {
          body: L(T`<p>Was sind \(f_t\) und \(\tfrac12 f_{xx}\) für \(f(t, x) = x^3 - c\,t\,x\)?</p>`, T`<p>What are \(f_t\) and \(\tfrac12 f_{xx}\) for \(f(t, x) = x^3 - c\,t\,x\)?</p>`),
          options: [
            { value: 'a', label: L(T`\(-c\,x\) und \(3x\)`, T`\(-c\,x\) and \(3x\)`) },
            { value: 'b', label: L(T`\(-c\,t\) und \(6x\)`, T`\(-c\,t\) and \(6x\)`) },
            { value: 'c', label: L(T`\(-c\,x\) und \(6x\)`, T`\(-c\,x\) and \(6x\)`) }
          ],
          answer: 'a',
          explain: L(T`\(f_t = -c\,x\) (nach \(t\) ableiten, \(x\) fest); \(f_{xx} = 6x\), halbiert \(3x\).`, T`\(f_t = -c\,x\) (differentiate in \(t\), \(x\) fixed); \(f_{xx} = 6x\), halved \(3x\).`)
        },
        explain: L(T`<p>\(f_t + \tfrac12 f_{xx} = -c\,x + 3x = (3 - c)\,x\). Das ist für alle \(x\) null genau bei \(c = 3\). Also ist \(W_t^3 - 3t\,W_t\) ein Martingal.</p>`,
          T`<p>\(f_t + \tfrac12 f_{xx} = -c\,x + 3x = (3 - c)\,x\). This is zero for all \(x\) exactly when \(c = 3\). So \(W_t^3 - 3t\,W_t\) is a martingale.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Der Ornstein–Uhlenbeck-Prozess aus Prozesse 8: \(dX = \theta(\mu - X)\,dt + \sigma\,dW\). Nimm den Erwartungswert. Welche Gleichung erfüllt \(m(t) = E[X_t]\)?</p>`,
          T`<p>The Ornstein–Uhlenbeck process from Processes 8: \(dX = \theta(\mu - X)\,dt + \sigma\,dW\). Take expectations. Which equation does \(m(t) = E[X_t]\) satisfy?</p>`),
        options: [
          { value: 'ok', label: T`\(m' = \theta(\mu - m)\)` },
          { value: 'sig', label: T`\(m' = \theta(\mu - m) + \sigma\)`, why: L(T`\(E[\sigma\,dW] = 0\): Das Rauschen hat Mittelwert 0.`, T`\(E[\sigma\,dW] = 0\): the noise has mean 0.`) },
          { value: 'ito', label: T`\(m' = \theta(\mu - m) + \tfrac12\sigma^2\)`, why: L(T`Hier ist \(f(x) = x\), also \(f'' = 0\): kein Itô-Term. Den gibt es erst bei Funktionen mit \(f'' \ne 0\) wie \(x^2\).`, T`Here \(f(x) = x\), so \(f'' = 0\): no Itô term. That only appears for functions with \(f'' \ne 0\) such as \(x^2\).`) }
        ],
        answer: 'ok',
        explain: L(T`<p>Die Drift ist linear in \(X\), ihr Mittelwert also \(\theta(\mu - m)\). Lösung (Prozesse 8): \(m(t) = \mu + (x_0 - \mu)\,e^{-\theta t}\) – dieselbe Kurve wie ganz ohne Rauschen.</p>`,
          T`<p>The drift is linear in \(X\), so its mean is \(\theta(\mu - m)\). Solution (Processes 8): \(m(t) = \mu + (x_0 - \mu)\,e^{-\theta t}\) – the same curve as with no noise at all.</p>`)
      },
      {
        type: 'number',
        given: L(T`Für \(dX = \theta(\mu - X)\,dt + \sigma\,dW\) erfüllt \(m(t) = E[X_t]\) die Gleichung \(m' = \theta(\mu - m)\).`, T`For \(dX = \theta(\mu - X)\,dt + \sigma\,dW\), \(m(t) = E[X_t]\) satisfies \(m' = \theta(\mu - m)\).`),
        body: L(T`<p>\(X_0 = ${A10.x0}\), \(\mu = ${A10.mu}\), \(\theta = ${tex(A10.th)}\) pro Minute und \(\sigma = ${A10.sig}\). Welchen Erwartungswert hat \(X\) nach ${A10.t} Minuten?</p>`,
          T`<p>\(X_0 = ${A10.x0}\), \(\mu = ${A10.mu}\), \(\theta = ${tex(A10.th)}\) per minute and \(\sigma = ${A10.sig}\). What is the expected value of \(X\) after ${A10.t} minutes?</p>`),
        answer: A10_ANS,
        percentHint: false,
        hint: L(T`Der Abstand \(m - \mu\) zerfällt wie \(e^{-\theta t}\).`, T`The gap \(m - \mu\) decays like \(e^{-\theta t}\).`),
        mistakes: distinct(A10_ANS, [
          { value: A10.x0 * Math.exp(-A10.th * A10.t), message: L('Der Prozess zieht zu μ = 4, nicht zu 0.', 'The process is pulled towards μ = 4, not towards 0.') },
          { value: A10_GAP, message: L('Das ist nur der Abstand zu μ. Addiere μ.', 'That is only the gap to μ. Add μ.') },
          // Here θt = 1, so one straight Euler step lands exactly on μ: the message covers both readings of 4.
          { value: A10.mu + (A10.x0 - A10.mu) * (1 - A10.th * A10.t), message: L('Das ist μ selbst – als wäre die Lücke schon ganz geschlossen (so rechnet ein einziger großer Euler-Schritt). Sie zerfällt aber exponentiell: Nach θt = 1 ist noch der Anteil e⁻¹ ≈ 37 % übrig.', 'That is μ itself – as if the gap had already closed completely (which is what one single large Euler step gives). But it decays exponentially: after θt = 1 a share e⁻¹ ≈ 37% is still left.') },
          { value: A10.mu + (A10.x0 - A10.mu) * Math.exp(-A10.th * A10.t) + 0.5 * A10.sig * A10.sig * A10.t, message: L('σ spielt für den Mittelwert keine Rolle: E[σ dW] = 0.', 'σ plays no role for the mean: E[σ dW] = 0.') }
        ]),
        scaffold: {
          body: L(T`<p>Wie groß ist der erwartete Abstand zu \(\mu\) nach ${A10.t} Minuten, \((x_0 - \mu)\,e^{-\theta t}\)?</p>`, T`<p>How large is the expected gap to \(\mu\) after ${A10.t} minutes, \((x_0 - \mu)\,e^{-\theta t}\)?</p>`),
          options: [
            { value: 'a', label: L(T`\(6\,e^{-1} \approx ${tex(A10_GAP, 2)}\)`, T`\(6\,e^{-1} \approx ${tex(A10_GAP, 2)}\)`) },
            { value: 'b', label: L(T`\(10\,e^{-1} \approx ${tex(10 * Math.exp(-1), 2)}\)`, T`\(10\,e^{-1} \approx ${tex(10 * Math.exp(-1), 2)}\)`) },
            { value: 'c', label: L(T`\(6\,e^{-2} \approx ${tex(6 * Math.exp(-2), 2)}\)`, T`\(6\,e^{-2} \approx ${tex(6 * Math.exp(-2), 2)}\)`) }
          ],
          answer: 'a',
          explain: L(T`\(x_0 - \mu = 6\) und \(\theta t = ${tex(A10.th)} \cdot ${A10.t} = 1\).`, T`\(x_0 - \mu = 6\) and \(\theta t = ${tex(A10.th)} \cdot ${A10.t} = 1\).`)
        },
        explain: L(T`<p>\(${A10.mu} + 6\,e^{-1} \approx ${A10.mu} + ${tex(A10_GAP, 2)} = ${tex(A10_ANS, 2)}\). \(\sigma\) spielt für den Mittelwert keine Rolle – erst für die Streuung.</p>`,
          T`<p>\(${A10.mu} + 6\,e^{-1} \approx ${A10.mu} + ${tex(A10_GAP, 2)} = ${tex(A10_ANS, 2)}\). \(\sigma\) plays no role for the mean – only for the spread.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie groß ist \(E[e^{2W_1}]\)?</p>`, T`<p>What is \(E[e^{2W_1}]\)?</p>`),
        answer: A11_ANS,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Das wäre e hoch E[2W₁]. Die Itô-Drift fehlt.', 'That would be e to the power E[2W₁]. The Itô drift is missing.') },
          { value: Math.E, message: L('f = e^(2x) hat f″ = 4f, die Drift ist also ½ · 4f = 2f, nicht f.', 'f = e^(2x) has f″ = 4f, so the drift is ½ · 4f = 2f, not f.') },
          { value: Math.exp(4), message: L('Der Faktor ½ fehlt: Drift ½ · 4f = 2f.', 'The factor ½ is missing: drift ½ · 4f = 2f.') },
          { value: Math.exp(0.5), message: L('Das ist E[e^(W₁)]. Hier steht 2W₁ im Exponenten.', 'That is E[e^(W₁)]. Here the exponent is 2W₁.') }
        ],
        explain: L(T`<p>\(f = e^{2x}\): \(f' = 2f\), \(f'' = 4f\), Drift \(\tfrac12 \cdot 4f = 2f\). Also \(m' = 2m\), \(m(0) = 1\) und \(m(1) = e^2 \approx ${tex(A11_ANS, 3)}\). Allgemein \(E[e^{aW_t}] = e^{a^2 t/2}\).</p>`,
          T`<p>\(f = e^{2x}\): \(f' = 2f\), \(f'' = 4f\), drift \(\tfrac12 \cdot 4f = 2f\). So \(m' = 2m\), \(m(0) = 1\) and \(m(1) = e^2 \approx ${tex(A11_ANS, 3)}\). In general \(E[e^{aW_t}] = e^{a^2 t/2}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Dein Inventar wird zur 0 zurückgezogen: \(dq = -\theta q\,dt + \sigma\,dW\) mit \(\theta = ${tex(A12.th)}\) pro Minute und \(\sigma = ${A12.sig}\) Aktien pro \(\sqrt{\text{Minute}}\). Auf lange Sicht ändert sich \(E[q_t^2]\) nicht mehr. Welchen Wert hat \(E[q^2]\) dann? Nutze die Itô-Formel für \(q^2\).</p>`,
          T`<p>Your inventory is pulled back to 0: \(dq = -\theta q\,dt + \sigma\,dW\) with \(\theta = ${tex(A12.th)}\) per minute and \(\sigma = ${A12.sig}\) shares per \(\sqrt{\text{minute}}\). In the long run \(E[q_t^2]\) no longer changes. What is \(E[q^2]\) then? Use Itô’s formula for \(q^2\).</p>`),
        answer: A12_ANS,
        tol: INT,
        unit: L('Aktien²', 'shares²'),
        percentHint: false,
        mistakes: [
          { value: A12.sig * A12.sig / A12.th, message: L('Die Drift von q² ist −2θq² + σ²: Der Faktor 2 kommt aus f_x = 2q.', 'The drift of q² is −2θq² + σ²: the factor 2 comes from f_x = 2q.') },
          { value: A12.sig / Math.sqrt(2 * A12.th), message: L('Das ist die Standardabweichung σ/√(2θ). Gefragt ist E[q²].', 'That is the standard deviation σ/√(2θ). The question asks for E[q²].') },
          { value: 0, message: L('Das Rauschen schiebt q² ständig nach oben: Der Term σ² dt hält E[q²] über 0.', 'The noise keeps pushing q² up: the term σ² dt keeps E[q²] above 0.') }
        ],
        explain: L(T`<p>\(d(q^2) = 2q\,dq + (dq)^2 = (-2\theta q^2 + \sigma^2)\,dt + 2\sigma q\,dW\). Im Mittel gilt \(v' = -2\theta v + \sigma^2\) für \(v = E[q^2]\); bleibt \(v\) stehen, ist \(v = \sigma^2/(2\theta) = ${A12.sig * A12.sig}/${tex(2 * A12.th)} = ${tex(A12_ANS)}\). Die Standardabweichung \(\sigma/\sqrt{2\theta} = ${tex(Math.sqrt(A12_ANS))}\) Aktien kennst du aus Prozesse 8 – jetzt ist sie hergeleitet.</p>`,
          T`<p>\(d(q^2) = 2q\,dq + (dq)^2 = (-2\theta q^2 + \sigma^2)\,dt + 2\sigma q\,dW\). On average \(v' = -2\theta v + \sigma^2\) for \(v = E[q^2]\); if \(v\) stays put, \(v = \sigma^2/(2\theta) = ${A12.sig * A12.sig}/${tex(2 * A12.th)} = ${tex(A12_ANS)}\). You know the standard deviation \(\sigma/\sqrt{2\theta} = ${tex(Math.sqrt(A12_ANS))}\) shares from Processes 8 – now it is derived.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  const tableTask = (rows) => '<div class="table-scroll"><table class="stat-table"><tbody>'
    + rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
  const signed = (x) => (x > 0 ? '+' : '') + num(x);
  // Singular or plural of a unit after a number ("1 cent", "2 cents").
  const pl = (x, one, many) => (Math.abs(x) === 1 ? one : many);
  // TeX for a coefficient in front of a symbol, without "1·" or "−1·": coef(2, 'x') = 2\,x, coef(1, 'x') = x, coef(-1, 'x') = -x.
  const coef = (a, v) => (a === 1 ? '' : a === -1 ? '-' : tex(a) + '\\,') + v;
  // The mid-price σ W_t in TeX, written W_t for σ = 1.
  const sigW = (sig) => coef(sig, 'W_t');

  // Difficulty 1: the sum of squared changes on a fine grid.
  function qvTask(rng) {
    const sig = rng.pick([0.5, 1, 1.5, 2, 3, 4]);
    const mu = rng.pick([0, 0.5, 1, 2, -1]);
    const t = rng.pick([4, 10, 15, 30, 60]);
    const answer = sig * sig * t;
    return {
      prompt: L(T`<p>Ein Mittelkurs folgt \(dX = \mu\,dt + \sigma\,dW\) mit \(\mu = ${tex(mu)}\) Cent pro Minute und \(\sigma = ${tex(sig)}\) Cent pro \(\sqrt{\text{Minute}}\). Gegen welchen Wert strebt die Summe der quadrierten Kursänderungen über ${t} Minuten, wenn das Gitter immer feiner wird?</p>`,
        T`<p>A mid-price follows \(dX = \mu\,dt + \sigma\,dW\) with \(\mu = ${tex(mu)}\) ${pl(mu, 'cent', 'cents')} per minute and \(\sigma = ${tex(sig)}\) ${pl(sig, 'cent', 'cents')} per \(\sqrt{\text{minute}}\). Which value does the sum of the squared price changes over ${t} minutes approach as the grid gets finer and finer?</p>`),
      answer,
      unit: L('Cent²', 'cents²'),
      percentHint: false,
      hints: [L(T`Rechentafel: \((dX)^2 = (\mu\,dt + \sigma\,dW)^2\). Welche Terme bleiben?`, T`Multiplication table: \((dX)^2 = (\mu\,dt + \sigma\,dW)^2\). Which terms remain?`)],
      solution: L(T`\((dX)^2 = \sigma^2\,dt\); die Drift fällt heraus. Über ${t} Minuten: \(${tex(sig)}^2 \cdot ${t} = ${tex(answer)}\) Cent².`,
        T`\((dX)^2 = \sigma^2\,dt\); the drift drops out. Over ${t} minutes: \(${tex(sig)}^2 \cdot ${t} = ${tex(answer)}\) cents².`),
      mistakes: distinct(answer, [
        { value: sig * t, message: L('σ geht quadriert ein: (σ dW)² = σ² dt.', 'σ enters squared: (σ dW)² = σ² dt.') },
        { value: (mu * mu + sig * sig) * t, message: L('Die Drift trägt nichts bei: (μ dt)² = 0 und dt · dW = 0.', 'The drift contributes nothing: (μ dt)² = 0 and dt · dW = 0.') },
        { value: sig * Math.sqrt(t), message: L('Das ist die Standardabweichung der Kursänderung über t, nicht die Summe der Quadrate.', 'That is the standard deviation of the price change over t, not the sum of squares.') }
      ])
    };
  }

  // Difficulty 1: trading gains Σ H_k ΔS_k from a small table.
  function gainTask(rng) {
    const p = draw(rng, (r) => {
      const n = r.pick([3, 4]);
      const H = Array.from({ length: n }, () => r.pick([-3, -2, -1, 1, 2, 3]));
      const dS = Array.from({ length: n }, () => r.pick([-2, -1, -0.5, 0.5, 1, 2]));
      return { n, H, dS };
    }, (q) => {
      const g = q.H.reduce((a, x, i) => a + x * q.dS[i], 0);
      const lump = q.H.reduce((a, x) => a + x, 0) * q.dS.reduce((a, x) => a + x, 0);
      return Math.abs(g) >= 0.5 && Math.abs(g - lump) > 0.4 && q.H.some((x) => x < 0);
    });
    const answer = p.H.reduce((a, x, i) => a + x * p.dS[i], 0);
    const lump = p.H.reduce((a, x) => a + x, 0) * p.dS.reduce((a, x) => a + x, 0);
    const absH = p.H.reduce((a, x, i) => a + Math.abs(x) * p.dS[i], 0);
    const terms = p.H.map((x, i) => br(x) + ' \\cdot ' + br(p.dS[i])).join(' + ');
    return {
      prompt: L('<p>Vor jeder Minute legst du deine Position fest (negativ heißt leerverkauft); danach bewegt sich der Kurs:</p>', '<p>Before each minute you set your position (negative means sold short); then the price moves:</p>')
        + tableTask([[L('Minute', 'Minute')].concat(p.H.map((_, i) => String(i + 1))), [L('Position (Aktien)', 'Position (shares)')].concat(p.H.map((x) => num(x))), [L('Kursänderung (Euro)', 'Price change (euros)')].concat(p.dS.map(signed))])
        + L('<p>Wie groß ist dein Gesamtgewinn in Euro?</p>', '<p>What is your total gain in euros?</p>'),
      answer,
      tol: INT,
      percentHint: false,
      hints: [L(T`Gewinn \(= \sum_k H_k\,\Delta S_k\): jede Minute Position mal Kursänderung, dann addieren.`, T`Gain \(= \sum_k H_k\,\Delta S_k\): each minute position times price change, then add.`)],
      solution: T`\(${terms} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: lump, message: L('Erst multiplizieren, dann addieren: Jede Minute zählt mit ihrer eigenen Position.', 'Multiply first, then add: each minute counts with its own position.') },
        { value: absH, message: L('Eine Short-Position gewinnt, wenn der Kurs fällt: Das Vorzeichen von H zählt.', 'A short position gains when the price falls: the sign of H counts.') },
        { value: -answer, message: L('Vorzeichen prüfen: Long gewinnt bei steigendem Kurs, short bei fallendem.', 'Check the signs: long gains when the price rises, short when it falls.') }
      ])
    };
  }

  // Difficulty 1: variance or standard deviation of the gain with a constant position.
  function constVarTask(rng) {
    const H = rng.pick([-4, -3, -2, 2, 3, 4, 5]);
    const T0 = rng.pick([2, 3, 4, 5, 9, 16]);
    const askSd = rng.bernoulli(0.5);
    const v = H * H * T0;
    const sd = Math.abs(H) * Math.sqrt(T0);
    const answer = askSd ? sd : v;
    const what = askSd ? L('Standardabweichung', 'standard deviation') : L('Varianz', 'variance');
    return {
      prompt: L(T`<p>Du hältst über \(T = ${T0}\) Tage durchgehend \(H = ${H}\) Aktien eines fairen Kurses \(W\) (Euro, Zeit in Tagen). Dein Gewinn ist \(\int_0^T H\,dW_s = H\,W_T\). Welche <strong>${what}</strong> hat er?</p>`,
        T`<p>You hold \(H = ${H}\) shares of a fair price \(W\) (euros, time in days) throughout \(T = ${T0}\) days. Your gain is \(\int_0^T H\,dW_s = H\,W_T\). What is its <strong>${what}</strong>?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      percentHint: false,
      hints: [L(T`\(\operatorname{Var}\big(\int_0^T H_s\,dW_s\big) = \int_0^T E[H_s^2]\,ds\); hier ist \(H\) konstant.`, T`\(\operatorname{Var}\big(\int_0^T H_s\,dW_s\big) = \int_0^T E[H_s^2]\,ds\); here \(H\) is constant.`)],
      solution: askSd
        ? L(T`Varianz \(H^2 T = ${H * H} \cdot ${T0} = ${v}\), Standardabweichung \(\sqrt{${v}} ${eq(sd, 3)}\).`, T`Variance \(H^2 T = ${H * H} \cdot ${T0} = ${v}\), standard deviation \(\sqrt{${v}} ${eq(sd, 3)}\).`)
        : L(T`\(H^2 T = ${H * H} \cdot ${T0} = ${v}\). Das Vorzeichen von \(H\) spielt keine Rolle.`, T`\(H^2 T = ${H * H} \cdot ${T0} = ${v}\). The sign of \(H\) does not matter.`),
      mistakes: distinct(answer, [
        { value: askSd ? v : sd, message: askSd ? L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.') : L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') },
        { value: askSd ? Math.abs(H) * T0 : Math.abs(H) * T0, message: askSd ? L('Die Zeit geht unter die Wurzel: |H|·√T.', 'Time goes under the square root: |H|·√T.') : L('H geht quadriert ein: H² T.', 'H enters squared: H² T.') },
        { value: askSd ? Math.sqrt(T0) : T0, message: L('Die Position H fehlt.', 'The position H is missing.') }
      ])
    };
  }

  // Difficulty 1: the dt factor of d(W^n) at a point.
  function dtCoeffTask(rng) {
    const n = rng.pick([2, 3, 4, 5]);
    const w = rng.pick([-2, -1, -0.5, 0.5, 1, 2, 3]);
    const f2 = n * (n - 1) * Math.pow(w, n - 2);
    const answer = 0.5 * f2;
    // f'' and its value at w, without x^0 or x^1 for n = 2 and 3.
    const f2Tex = n === 2 ? '2' : n * (n - 1) + '\\,' + (n === 3 ? 'x' : 'x^{' + (n - 2) + '}');
    const base = Number.isInteger(w) && w >= 0 ? tex(w) : '(' + tex(w) + ')';
    const atW = n === 2 ? '' : ' \\cdot ' + (n === 3 ? br(w) : base + '^{' + (n - 2) + '}');
    return {
      prompt: L(T`<p>Wie groß ist der Faktor vor \(dt\) in \(d(W_t^{${n}})\), wenn gerade \(W_t = ${tex(w)}\) ist?</p>`,
        T`<p>What is the factor in front of \(dt\) in \(d(W_t^{${n}})\) when \(W_t = ${tex(w)}\) right now?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      percentHint: false,
      hints: [L(T`Itô-Formel: \(df(W) = f'(W)\,dW + \tfrac12 f''(W)\,dt\).`, T`Itô’s formula: \(df(W) = f'(W)\,dW + \tfrac12 f''(W)\,dt\).`)],
      solution: L(T`\(f(x) = x^{${n}}\), \(f''(x) = ${f2Tex}\). Faktor vor \(dt\): \(\tfrac12 \cdot ${n * (n - 1)}${atW} = ${tex(answer)}\).`,
        T`\(f(x) = x^{${n}}\), \(f''(x) = ${f2Tex}\). Factor in front of \(dt\): \(\tfrac12 \cdot ${n * (n - 1)}${atW} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: f2, message: L('Das ist f″(W). Vor dt steht ½ f″.', 'That is f″(W). The factor in front of dt is ½ f″.') },
        { value: n * Math.pow(w, n - 1), message: L('Das ist f′(W), der Faktor vor dW.', 'That is f′(W), the factor in front of dW.') },
        { value: 0, message: L('Die gewöhnliche Kettenregel hätte keinen dt-Term – die Itô-Formel schon.', 'The ordinary chain rule would have no dt term – Itô’s formula does.') }
      ])
    };
  }

  // Difficulty 1 (choice): the multiplication table on (a dt + b dW)².
  function tableChoice(rng) {
    const p = draw(rng, (r) => ({ a: r.int(1, 5), b: r.int(2, 4) }), (q) => q.a !== 2 * q.b);
    const { a, b } = p;
    // a dt and a² (dt)², written dt and (dt)² for a = 1.
    const adt = coef(a, 'dt');
    const a2dt2 = coef(a * a, '(dt)^2');
    const opts = rng.shuffle([
      { value: 'right', label: T`\(${b * b}\,dt\)` },
      { value: 'dtdt', label: T`\(${a * a + b * b}\,dt\)`, why: L(T`\((${adt})^2 = ${a2dt2} = 0\).`, T`\((${adt})^2 = ${a2dt2} = 0\).`) },
      { value: 'cross', label: T`\(${b * b + 2 * a * b}\,dt\)`, why: L(T`Der Mischterm \(${2 * a * b}\,dt\,dW\) ist 0, weil \(dt \cdot dW = 0\).`, T`The cross term \(${2 * a * b}\,dt\,dW\) is 0, because \(dt \cdot dW = 0\).`) },
      { value: 'nosq', label: T`\(${b}\,dt\)`, why: L(T`\((${b}\,dW)^2 = ${b * b}\,(dW)^2\): Der Faktor wird mitquadriert.`, T`\((${b}\,dW)^2 = ${b * b}\,(dW)^2\): the factor is squared too.`) }
    ]);
    return {
      type: 'choice',
      prompt: L(T`<p>Vereinfache mit der Rechentafel \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\): \((${adt} + ${b}\,dW)^2\).</p>`,
        T`<p>Simplify with the multiplication table \(dt \cdot dt = 0\), \(dt \cdot dW = 0\), \(dW \cdot dW = dt\): \((${adt} + ${b}\,dW)^2\).</p>`),
      options: opts,
      answer: 'right',
      hints: [L('Multipliziere aus und streiche, was nach der Tafel 0 ist.', 'Multiply out and cross out whatever the table makes 0.')],
      solution: T`\(${a2dt2} + ${2 * a * b}\,dt\,dW + ${b * b}\,(dW)^2 = 0 + 0 + ${b * b}\,dt\).`
    };
  }

  // Difficulty 2: Var(∫ (c + a W_s) dW_s) = c²T + a²T²/2.
  function varIntTask(rng) {
    const c = rng.pick([0, 1, 2]);
    const a = rng.pick([1, 2, 3]);
    const T0 = rng.pick([1, 2, 3, 4]);
    const answer = c * c * T0 + a * a * T0 * T0 / 2;
    const Hs = c === 0 ? (a === 1 ? 'W_s' : a + '\\,W_s') : c + ' + ' + (a === 1 ? 'W_s' : a + '\\,W_s');
    // E[H_s²] = c² + a²s and its integral, written without "0 +" or "1 ·".
    const sTerm = (a === 1 ? '' : a * a + '\\,') + 's';
    const e2 = c === 0 ? sTerm : c * c + ' + ' + sTerm;
    const half = (a === 1 ? '' : a * a + ' \\cdot ') + T0 * T0 + '/2';
    const calc = c === 0 ? half : c * c * T0 + ' + ' + half;
    const integrand = c === 0 ? e2 : '(' + e2 + ')';
    return {
      prompt: L(T`<p>Du hältst \(H_s = ${Hs}\) Aktien, jeweils vor der Kursbewegung festgelegt. Welche Varianz hat \(\int_0^{${T0}} H_s\,dW_s\)?</p>`,
        T`<p>You hold \(H_s = ${Hs}\) shares, each time fixed before the price move. What is the variance of \(\int_0^{${T0}} H_s\,dW_s\)?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      percentHint: false,
      hints: [L(T`\(\operatorname{Var}\big(\int_0^T H_s\,dW_s\big) = \int_0^T E[H_s^2]\,ds\).`, T`\(\operatorname{Var}\big(\int_0^T H_s\,dW_s\big) = \int_0^T E[H_s^2]\,ds\).`),
        L(T`\(E[W_s] = 0\) und \(E[W_s^2] = s\).`, T`\(E[W_s] = 0\) and \(E[W_s^2] = s\).`)],
      solution: L(T`\(E[H_s^2] = ${e2}\)${c === 0 ? '' : ' (der Mischterm hat Mittelwert 0)'}. \(\int_0^{${T0}} ${integrand}\,ds = ${calc} = ${tex(answer)}\).`,
        T`\(E[H_s^2] = ${e2}\)${c === 0 ? '' : ' (the cross term has mean 0)'}. \(\int_0^{${T0}} ${integrand}\,ds = ${calc} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: (c * c + a * a) * T0, message: L('E[W_s²] = s, nicht 1: Die Position wächst erst mit der Zeit.', 'E[W_s²] = s, not 1: the position only grows with time.') },
        { value: c * c * T0 + a * a * T0 * T0, message: L('∫₀ᵀ s ds = T²/2 – der Faktor ½ fehlt.', '∫₀ᵀ s ds = T²/2 – the factor ½ is missing.') },
        { value: 0, message: L('0 ist der Erwartungswert, nicht die Varianz.', '0 is the expected value, not the variance.') }
      ])
    };
  }

  // Difficulty 2: drift or diffusion of f(t, X) = a·t·x + b·x².
  function driftTXTask(rng) {
    const p = draw(rng, (r) => ({
      a: r.pick([1, 2, 3]), b: r.pick([1, 2]), mu: r.pick([-1, 0.5, 1, 2]), sig: r.pick([1, 2, 3]),
      t: r.pick([1, 2, 3]), x: r.pick([-2, -1, 1, 2]), drift: r.bernoulli(0.6)
    }), (q) => {
      const fx = q.a * q.t + 2 * q.b * q.x;
      const val = q.drift ? q.a * q.x + q.mu * fx + q.sig * q.sig * q.b : q.sig * fx;
      return Math.abs(val) >= 1;
    });
    const ft = p.a * p.x;
    const fx = p.a * p.t + 2 * p.b * p.x;
    const fxx = 2 * p.b;
    const drift = ft + p.mu * fx + 0.5 * p.sig * p.sig * fxx;
    const diff = p.sig * fx;
    const answer = p.drift ? drift : diff;
    const f = (p.a === 1 ? '' : p.a + '\\,') + 't\\,x + ' + (p.b === 1 ? '' : p.b + '\\,') + 'x^2';
    const ask = p.drift ? L('die <strong>Drift</strong> (der Faktor vor dt)', 'the <strong>drift</strong> (the factor in front of dt)') : L('die <strong>Diffusion</strong> (der Faktor vor dW)', 'the <strong>diffusion</strong> (the factor in front of dW)');
    return {
      prompt: L(T`<p>\(Y_t = f(t, X_t)\) mit \(f(t, x) = ${f}\) und \(dX = \mu\,dt + \sigma\,dW\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${p.sig}\). Wie groß ist ${ask} von \(Y\) zur Zeit \(t = ${p.t}\), wenn gerade \(X_t = ${p.x}\) ist?</p>`,
        T`<p>\(Y_t = f(t, X_t)\) with \(f(t, x) = ${f}\) and \(dX = \mu\,dt + \sigma\,dW\), \(\mu = ${tex(p.mu)}\), \(\sigma = ${p.sig}\). What is ${ask} of \(Y\) at time \(t = ${p.t}\) when \(X_t = ${p.x}\) right now?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      percentHint: false,
      hints: [L(T`\(df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW\).`, T`\(df = \big(f_t + \mu f_x + \tfrac12\sigma^2 f_{xx}\big)\,dt + \sigma f_x\,dW\).`),
        L(T`Partielle Ableitungen: \(f_t = ${p.a === 1 ? '' : p.a}x\), \(f_x = ${p.a === 1 ? '' : p.a}t + ${2 * p.b}x\), \(f_{xx} = ${fxx}\).`, T`Partial derivatives: \(f_t = ${p.a === 1 ? '' : p.a}x\), \(f_x = ${p.a === 1 ? '' : p.a}t + ${2 * p.b}x\), \(f_{xx} = ${fxx}\).`)],
      solution: p.drift
        ? L(T`\(f_t = ${ft}\), \(f_x = ${fx}\), \(f_{xx} = ${fxx}\). Drift \(= ${ft} + ${br(p.mu)} \cdot ${br(fx)} + \tfrac12 \cdot ${p.sig * p.sig} \cdot ${fxx} = ${tex(drift)}\).`,
          T`\(f_t = ${ft}\), \(f_x = ${fx}\), \(f_{xx} = ${fxx}\). Drift \(= ${ft} + ${br(p.mu)} \cdot ${br(fx)} + \tfrac12 \cdot ${p.sig * p.sig} \cdot ${fxx} = ${tex(drift)}\).`)
        : L(T`\(f_x = ${fx}\). Diffusion \(= \sigma f_x = ${p.sig} \cdot ${br(fx)} = ${tex(diff)}\).`, T`\(f_x = ${fx}\). Diffusion \(= \sigma f_x = ${p.sig} \cdot ${br(fx)} = ${tex(diff)}\).`),
      mistakes: distinct(answer, p.drift
        ? [
          { value: ft + p.mu * fx, message: L('Der Itô-Term ½ σ² f_xx fehlt.', 'The Itô term ½ σ² f_xx is missing.') },
          { value: ft + p.mu * fx + p.sig * p.sig * fxx, message: L('Der Faktor ½ vor σ² f_xx fehlt.', 'The factor ½ in front of σ² f_xx is missing.') },
          { value: ft + p.mu * fx + 0.5 * p.sig * fxx, message: L('σ geht quadriert ein.', 'σ enters squared.') },
          { value: p.mu * fx + 0.5 * p.sig * p.sig * fxx, message: L('f_t fehlt: Y hängt auch direkt von t ab.', 'f_t is missing: Y also depends on t directly.') }
        ]
        : [
          { value: fx, message: L('Das ist f_x allein. Vor dW steht σ f_x.', 'That is f_x alone. The factor in front of dW is σ f_x.') },
          { value: p.sig * p.sig * fx, message: L('Vor dW steht σ, nicht σ².', 'The factor in front of dW contains σ, not σ².') },
          { value: p.sig * fxx, message: L('Die Diffusion braucht die erste Ableitung f_x, nicht f_xx.', 'The diffusion needs the first derivative f_x, not f_xx.') }
        ])
    };
  }

  // Difficulty 2: E[e^{aW_t}] = e^{a²t/2}.
  function expMeanTask(rng) {
    const p = draw(rng, (r) => ({ a: r.pick([0.5, 1, 1.5, 2, -1, -2]), t: r.pick([0.5, 1, 2, 3]) }), (q) => q.a * q.a * q.t / 2 <= 4);
    const k = p.a * p.a / 2;
    const answer = Math.exp(k * p.t);
    const a2f = coef(p.a * p.a, 'f');
    return {
      prompt: L(T`<p>Wie groß ist \(E\big[e^{${coef(p.a, 'W')}_{${tex(p.t)}}}\big]\)?</p>`, T`<p>What is \(E\big[e^{${coef(p.a, 'W')}_{${tex(p.t)}}}\big]\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Itô für \(f(x) = e^{${coef(p.a, 'x')}}\): \(f'' = ${a2f}\), die Drift ist also \(\tfrac12 \cdot ${a2f}\).`, T`Itô for \(f(x) = e^{${coef(p.a, 'x')}}\): \(f'' = ${a2f}\), so the drift is \(\tfrac12 \cdot ${a2f}\).`),
        L(T`Für \(m(t) = E[f(W_t)]\) gilt \(m' = ${tex(k)}\,m\), \(m(0) = 1\).`, T`For \(m(t) = E[f(W_t)]\), \(m' = ${tex(k)}\,m\), \(m(0) = 1\).`)],
      solution: L(T`Mit \(a = ${tex(p.a)}\): Drift \(\tfrac12 a^2 f = ${tex(k)}\,f\), also \(m(t) = e^{${tex(k)}\,t}\) und \(m(${tex(p.t)}) = e^{${tex(k * p.t)}} \approx ${tex(answer, 4)}\). Allgemein \(E[e^{aW_t}] = e^{a^2 t/2}\).`,
        T`With \(a = ${tex(p.a)}\): drift \(\tfrac12 a^2 f = ${tex(k)}\,f\), so \(m(t) = e^{${tex(k)}\,t}\) and \(m(${tex(p.t)}) = e^{${tex(k * p.t)}} \approx ${tex(answer, 4)}\). In general \(E[e^{aW_t}] = e^{a^2 t/2}\).`),
      mistakes: distinct(answer, [
        { value: 1, message: L('Das ist e hoch E[aW_t] = e⁰. Die Itô-Drift fehlt.', 'That is e to the power E[aW_t] = e⁰. The Itô drift is missing.') },
        { value: Math.exp(p.a * p.a * p.t), message: L('Der Faktor ½ fehlt: Drift ½ a² f.', 'The factor ½ is missing: drift ½ a² f.') },
        { value: Math.exp(p.a * p.t / 2), message: L('a geht quadriert ein: f″ = a² f.', 'a enters squared: f″ = a² f.') }
      ])
    };
  }

  // Difficulty 2: the discount that makes e^{aW_t − bt} a martingale.
  function martRateTask(rng) {
    const a = rng.pick([0.5, 1, 1.5, 2.5, 3, 4]); // not 2: b = a²/2 = 2 would just repeat a
    const answer = a * a / 2;
    return {
      prompt: L(T`<p>Für welche Konstante \(b\) ist \(e^{${coef(a, 'W_t')} - b\,t}\) ein Martingal?</p>`, T`<p>For which constant \(b\) is \(e^{${coef(a, 'W_t')} - b\,t}\) a martingale?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      percentHint: false,
      hints: [L(T`\(f(t, W_t)\) ist ein Martingal, wenn \(f_t + \tfrac12 f_{xx} = 0\).`, T`\(f(t, W_t)\) is a martingale if \(f_t + \tfrac12 f_{xx} = 0\).`),
        L(T`Für \(f = e^{${coef(a, 'x')} - bt}\): \(f_t = -b\,f\) und \(f_{xx} = ${coef(a * a, 'f')}\).`, T`For \(f = e^{${coef(a, 'x')} - bt}\): \(f_t = -b\,f\) and \(f_{xx} = ${coef(a * a, 'f')}\).`)],
      solution: L(T`\(f_t + \tfrac12 f_{xx} = \big(-b + \tfrac12 \cdot ${tex(a * a)}\big)\,f = 0\), also \(b = ${tex(a * a)}/2 = ${tex(answer)}\).`,
        T`\(f_t + \tfrac12 f_{xx} = \big(-b + \tfrac12 \cdot ${tex(a * a)}\big)\,f = 0\), so \(b = ${tex(a * a)}/2 = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: a / 2, message: L('a geht quadriert ein: f_xx = a² f.', 'a enters squared: f_xx = a² f.') },
        { value: a * a, message: L('Der Faktor ½ fehlt: b = a²/2.', 'The factor ½ is missing: b = a²/2.') },
        { value: a, message: L('Die Drift ist ½ a² f, nicht a f.', 'The drift is ½ a² f, not a f.') }
      ])
    };
  }

  // Difficulty 3: standard deviation of inventory P&L with two inventory levels.
  function inventoryRiskTask(rng) {
    const p = draw(rng, (r) => ({
      q1: r.pick([-6, -4, -3, -2, 2, 3, 4, 5]), q2: r.pick([-5, -3, -2, -1, 1, 2, 4, 6]),
      t1: r.pick([5, 10, 15, 20, 30]), t2: r.pick([5, 10, 15, 20, 30]), sig: r.pick([0.5, 1, 2, 3])
    }), (q) => Math.abs(q.q1) !== Math.abs(q.q2));
    const v = p.sig * p.sig * (p.q1 * p.q1 * p.t1 + p.q2 * p.q2 * p.t2);
    const answer = Math.sqrt(v);
    return {
      prompt: L(T`<p>Der Mittelkurs bewegt sich als \(${sigW(p.sig)}\) (Cent, Minuten). Du hältst die ersten ${p.t1} Minuten \(q = ${p.q1}\) Aktien, danach ${p.t2} Minuten lang \(q = ${p.q2}\). Welche Standardabweichung hat dein Inventargewinn über die ganze Zeit?</p>`,
        T`<p>The mid-price moves as \(${sigW(p.sig)}\) (cents, minutes). You hold \(q = ${p.q1}\) shares for the first ${p.t1} minutes, then \(q = ${p.q2}\) for ${p.t2} minutes. What is the standard deviation of your inventory gain over the whole time?</p>`),
      answer,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [L(T`Gewinn \(= \sigma\int q_t\,dW_t\) mit Varianz \(\sigma^2 \int E[q_t^2]\,dt\).`, T`Gain \(= \sigma\int q_t\,dW_t\) with variance \(\sigma^2 \int E[q_t^2]\,dt\).`),
        L('Die Varianzen der beiden Abschnitte addieren sich, die Standardabweichungen nicht.', 'The variances of the two stretches add up, the standard deviations do not.')],
      solution: L(T`Varianz \(${tex(p.sig * p.sig)} \cdot (${p.q1 * p.q1} \cdot ${p.t1} + ${p.q2 * p.q2} \cdot ${p.t2}) = ${tex(v)}\), Standardabweichung \(\sqrt{${tex(v)}} ${eq(answer, 2)}\) Cent.`,
        T`Variance \(${tex(p.sig * p.sig)} \cdot (${p.q1 * p.q1} \cdot ${p.t1} + ${p.q2 * p.q2} \cdot ${p.t2}) = ${tex(v)}\), standard deviation \(\sqrt{${tex(v)}} ${eq(answer, 2)}\) cents.`),
      mistakes: distinct(answer, [
        { value: p.sig * (Math.abs(p.q1) * Math.sqrt(p.t1) + Math.abs(p.q2) * Math.sqrt(p.t2)), message: L('Standardabweichungen addieren sich nicht – Varianzen schon.', 'Standard deviations don’t add up – variances do.') },
        { value: v, message: L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.') },
        { value: p.sig * Math.sqrt(Math.abs(p.q1) * p.t1 + Math.abs(p.q2) * p.t2), message: L('Das Inventar geht quadriert in die Varianz ein: q².', 'The inventory enters the variance squared: q².') }
      ])
    };
  }

  // Difficulty 3: long-run E[q²] or standard deviation of a mean-reverting inventory.
  function ouSecondTask(rng) {
    const th = rng.pick([0.25, 0.5, 1, 2]);
    const sig = rng.pick([1, 2, 3]);
    const askSd = rng.bernoulli(0.5);
    const v = sig * sig / (2 * th);
    const sd = Math.sqrt(v);
    const answer = askSd ? sd : v;
    return {
      prompt: L(T`<p>Dein Inventar folgt \(dq = -\theta q\,dt + \sigma\,dW\) mit \(\theta = ${tex(th)}\) pro Minute und \(\sigma = ${sig}\) ${pl(sig, 'Aktie', 'Aktien')} pro \(\sqrt{\text{Minute}}\). Auf lange Sicht ändert sich \(E[q_t^2]\) nicht mehr. Wie groß ist dann ${askSd ? 'die Standardabweichung \\(\\sqrt{E[q^2]}\\)' : '\\(E[q^2]\\)'}?</p>`,
        T`<p>Your inventory follows \(dq = -\theta q\,dt + \sigma\,dW\) with \(\theta = ${tex(th)}\) per minute and \(\sigma = ${sig}\) ${pl(sig, 'share', 'shares')} per \(\sqrt{\text{minute}}\). In the long run \(E[q_t^2]\) no longer changes. What is ${askSd ? 'the standard deviation \\(\\sqrt{E[q^2]}\\)' : '\\(E[q^2]\\)'} then?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      unit: askSd ? L('Aktien', 'shares') : L('Aktien²', 'shares²'),
      percentHint: false,
      hints: [L(T`Itô für \(q^2\): \(d(q^2) = 2q\,dq + (dq)^2\).`, T`Itô for \(q^2\): \(d(q^2) = 2q\,dq + (dq)^2\).`),
        L(T`Für \(v = E[q^2]\) gilt \(v' = -2\theta v + \sigma^2\). Setze \(v' = 0\).`, T`For \(v = E[q^2]\), \(v' = -2\theta v + \sigma^2\). Set \(v' = 0\).`)],
      solution: L(T`\(d(q^2) = (-2\theta q^2 + \sigma^2)\,dt + 2\sigma q\,dW\). Im Gleichgewicht ist \(v' = 0\): \(v = \sigma^2/(2\theta) = ${sig * sig}/${tex(2 * th)} = ${tex(v)}\)${askSd ? T`, Standardabweichung \(\sqrt{${tex(v)}} ${eq(sd, 3)}\)` : ''}.`,
        T`\(d(q^2) = (-2\theta q^2 + \sigma^2)\,dt + 2\sigma q\,dW\). In the long run \(v' = 0\): \(v = \sigma^2/(2\theta) = ${sig * sig}/${tex(2 * th)} = ${tex(v)}\)${askSd ? T`, standard deviation \(\sqrt{${tex(v)}} ${eq(sd, 3)}\)` : ''}.`),
      mistakes: distinct(answer, [
        { value: askSd ? Math.sqrt(sig * sig / th) : sig * sig / th, message: L('Der Faktor 2 fehlt: Die Drift von q² ist −2θq² + σ².', 'The factor 2 is missing: the drift of q² is −2θq² + σ².') },
        { value: askSd ? v : sd, message: askSd ? L('Das ist E[q²]. Zieh die Wurzel.', 'That is E[q²]. Take the square root.') : L('Das ist die Standardabweichung. Gefragt ist E[q²].', 'That is the standard deviation. The question asks for E[q²].') },
        { value: askSd ? Math.sqrt(sig / (2 * th)) : sig / (2 * th), message: L('σ geht quadriert ein: (σ dW)² = σ² dt.', 'σ enters squared: (σ dW)² = σ² dt.') }
      ])
    };
  }

  // Difficulty 3 (choice): which of three processes is a martingale?
  // Processes f(t, W_t) with the drift f_t + ½ f_xx worked out (TeX).
  const MART_YES = [
    { tex: T`W_t^2 - t`, calc: T`-1 + \tfrac12 \cdot 2 = 0` },
    { tex: T`W_t^3 - 3t\,W_t`, calc: T`-3W_t + \tfrac12 \cdot 6W_t = 0` },
    { tex: T`e^{2W_t - 2t}`, calc: T`(-2 + \tfrac12 \cdot 4)\,f = 0` },
    { tex: T`e^{3W_t - ${tex(4.5)}t}`, calc: T`(-${tex(4.5)} + \tfrac12 \cdot 9)\,f = 0` }
  ];
  const MART_NO = [
    { tex: T`W_t^2`, calc: T`0 + \tfrac12 \cdot 2 = 1` },
    { tex: T`W_t^2 + t`, calc: T`1 + \tfrac12 \cdot 2 = 2` },
    { tex: T`W_t^3 - t\,W_t`, calc: T`-W_t + \tfrac12 \cdot 6W_t = 2W_t` },
    { tex: T`e^{2W_t - t}`, calc: T`(-1 + \tfrac12 \cdot 4)\,f = f` },
    { tex: T`e^{W_t}`, calc: T`0 + \tfrac12 e^{W_t} = \tfrac12 e^{W_t}` },
    { tex: T`t\,W_t`, calc: T`W_t + \tfrac12 \cdot 0 = W_t` }
  ];

  function martCheckTask(rng) {
    const yes = rng.pick(MART_YES);
    const no = rng.shuffle(MART_NO).slice(0, 2);
    const whyNo = (c) => L(T`Drift \(f_t + \tfrac12 f_{xx} = ${c.calc}\) – nicht 0.`, T`Drift \(f_t + \tfrac12 f_{xx} = ${c.calc}\) – not 0.`);
    const options = rng.shuffle([
      { value: 'yes', label: '\\(' + yes.tex + '\\)' },
      { value: 'no1', label: '\\(' + no[0].tex + '\\)', why: whyNo(no[0]) },
      { value: 'no2', label: '\\(' + no[1].tex + '\\)', why: whyNo(no[1]) }
    ]);
    return {
      type: 'choice',
      prompt: L('<p>Welcher dieser Prozesse ist ein Martingal?</p>', '<p>Which of these processes is a martingale?</p>'),
      options,
      answer: 'yes',
      hints: [L(T`Berechne für jeden die Drift \(f_t + \tfrac12 f_{xx}\) mit der Itô-Formel. Ein Martingal hat Drift 0.`, T`For each, compute the drift \(f_t + \tfrac12 f_{xx}\) with Itô’s formula. A martingale has drift 0.`)],
      solution: L(T`\(${yes.tex}\): Drift \(${yes.calc}\) – ein Martingal. \(${no[0].tex}\): Drift \(${no[0].calc}\). \(${no[1].tex}\): Drift \(${no[1].calc}\).`,
        T`\(${yes.tex}\): drift \(${yes.calc}\) – a martingale. \(${no[0].tex}\): drift \(${no[0].calc}\). \(${no[1].tex}\): drift \(${no[1].calc}\).`)
    };
  }

  // Difficulty 3: the contract that pays (S_T − S_0)²: its price, its hedge, or the hedger's P&L.
  function squareContractTask(rng) {
    const kind = rng.pick(['price', 'hedge', 'pnl']);
    if (kind === 'price') {
      const sig = rng.pick([0.5, 1, 1.5, 2]);
      const T0 = rng.pick([4, 9, 16, 20, 25]);
      const answer = sig * sig * T0;
      return {
        prompt: L(T`<p>Ein Kontrakt zahlt in \(T = ${T0}\) Tagen \((S_T - S_0)^2\) Euro. Im Modell ist \(dS = \sigma\,dW\) mit \(\sigma = ${tex(sig)}\) Euro pro \(\sqrt{\text{Tag}}\), ohne Zinsen. Was kostet es, die Auszahlung durch Handeln nachzubauen – also: Was ist der faire Preis?</p>`,
          T`<p>A contract pays \((S_T - S_0)^2\) euros in \(T = ${T0}\) days. In the model \(dS = \sigma\,dW\) with \(\sigma = ${tex(sig)}\) ${pl(sig, 'euro', 'euros')} per \(\sqrt{\text{day}}\), and no interest. What does it cost to rebuild the payoff by trading – that is, what is the fair price?</p>`),
        answer,
        tol: Number.isInteger(answer) ? INT : undefined,
        unit: L('Euro', 'euros'),
        percentHint: false,
        hints: [L(T`Itô: \(d(S - S_0)^2 = 2(S - S_0)\,dS + \sigma^2\,dt\).`, T`Itô: \(d(S - S_0)^2 = 2(S - S_0)\,dS + \sigma^2\,dt\).`),
          L('Der dS-Teil ist ein Handelsgewinn mit Erwartungswert 0; übrig bleibt der dt-Teil.', 'The dS part is a trading gain with expected value 0; the dt part remains.')],
        solution: L(T`\((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sigma^2 T\). Den ersten Teil liefert das Halten von \(2(S_t - S_0)\) Aktien, der Rest kostet \(\sigma^2 T = ${tex(sig * sig)} \cdot ${T0} = ${tex(answer)}\) Euro.`,
          T`\((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sigma^2 T\). Holding \(2(S_t - S_0)\) shares delivers the first part; the rest costs \(\sigma^2 T = ${tex(sig * sig)} \cdot ${T0} = ${tex(answer)}\) euros.`),
        mistakes: distinct(answer, [
          { value: sig * T0, message: L('σ geht quadriert ein: σ² T.', 'σ enters squared: σ² T.') },
          { value: sig * Math.sqrt(T0), message: L('Das ist die Standardabweichung von S_T − S_0, nicht der Erwartungswert ihres Quadrats.', 'That is the standard deviation of S_T − S_0, not the expected value of its square.') },
          { value: 0.5 * sig * sig * T0, message: L('Bei (S − S₀)² ist f″ = 2, also ½ f″ σ² = σ² – ohne Faktor ½.', 'For (S − S₀)², f″ = 2, so ½ f″ σ² = σ² – without a factor ½.') },
          { value: 0, message: L('Die gewöhnliche Kettenregel vergisst den Itô-Term σ² dt.', 'The ordinary chain rule forgets the Itô term σ² dt.') }
        ])
      };
    }
    if (kind === 'hedge') {
      const s0 = rng.pick([50, 80, 100]);
      const d = rng.pick([-3, -2, -1, 1, 2, 3, 4]);
      const answer = 2 * d;
      return {
        prompt: L(T`<p>Du hast einen Kontrakt verkauft, der später \((S_T - S_0)^2\) Euro zahlt, mit \(S_0 = ${s0}\); im Modell ist \(dS = \sigma\,dW\). Zur Absicherung hältst du stets so viele Aktien \(H_t\), dass dein Handelsgewinn \(\int H_t\,dS_t\) den Zufallsteil der Auszahlung aus der Itô-Formel nachbaut. Gerade steht der Kurs bei \(S_t = ${s0 + d}\). Wie viele Aktien hältst du (negativ heißt short)?</p>`,
          T`<p>You have sold a contract that will pay \((S_T - S_0)^2\) euros, with \(S_0 = ${s0}\); in the model \(dS = \sigma\,dW\). As a hedge you always hold as many shares \(H_t\) as make your trading gain \(\int H_t\,dS_t\) rebuild the random part of the payoff in Itô’s formula. Right now the price is \(S_t = ${s0 + d}\). How many shares do you hold (negative means short)?</p>`),
        answer,
        tol: INT,
        unit: L('Aktien', 'shares'),
        percentHint: false,
        hints: [L(T`\(d(S - S_0)^2 = 2(S - S_0)\,dS + \sigma^2\,dt\): Der Faktor vor \(dS\) ist die Position, die den Zufallsteil nachbaut.`, T`\(d(S - S_0)^2 = 2(S - S_0)\,dS + \sigma^2\,dt\): the factor in front of \(dS\) is the position that rebuilds the random part.`)],
        solution: L(T`Position \(2(S_t - S_0) = 2 \cdot ${br(d)} = ${answer}\) Aktien. Liegt der Kurs über \(S_0\), bist du long; darunter short.`,
          T`Position \(2(S_t - S_0) = 2 \cdot ${br(d)} = ${answer}\) shares. With the price above \(S_0\) you are long; below it, short.`),
        mistakes: distinct(answer, [
          { value: d, message: L('Der Faktor vor dS ist f′ = 2(S − S₀), nicht S − S₀.', 'The factor in front of dS is f′ = 2(S − S₀), not S − S₀.') },
          { value: -answer, message: L('Vorzeichen: Die Absicherung baut die Auszahlung nach, die du schuldest – über S₀ also long.', 'Sign: the hedge rebuilds the payoff you owe – so above S₀ you are long.') },
          { value: 2 * (s0 + d), message: L('Es zählt der Abstand zu S₀, nicht der Kurs selbst.', 'What counts is the distance to S₀, not the price itself.') }
        ])
      };
    }
    const sigI = rng.pick([0.4, 0.5, 0.6]);
    const sigR = sigI + rng.pick([-0.2, -0.1, 0.1, 0.2]);
    const T0 = rng.pick([10, 20, 25]);
    const prem = sigI * sigI * T0;
    const real = sigR * sigR * T0;
    const answer = prem - real;
    return {
      prompt: L(T`<p>Du verkaufst einen Kontrakt, der in \(T = ${T0}\) Tagen \((S_T - S_0)^2\) Euro zahlt, zum Modellpreis \(\sigma^2 T\) mit \(\sigma = ${tex(sigI)}\) Euro pro \(\sqrt{\text{Tag}}\), und sicherst dich laufend nach der Itô-Formel ab. Tatsächlich schwankt der Kurs mit \(\sigma = ${tex(sigR)}\). Wie groß ist dein Gewinn am Ende (negativ heißt Verlust)?</p>`,
        T`<p>You sell a contract that pays \((S_T - S_0)^2\) euros in \(T = ${T0}\) days, at the model price \(\sigma^2 T\) with \(\sigma = ${tex(sigI)}\) euros per \(\sqrt{\text{day}}\), and hedge continuously according to Itô’s formula. In fact the price moves with \(\sigma = ${tex(sigR)}\). What is your profit at the end (negative means a loss)?</p>`),
      answer,
      unit: L('Euro', 'euros'),
      percentHint: false,
      hints: [L(T`\((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2\). Die Absicherung liefert genau das Integral.`, T`\((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2\). The hedge delivers exactly the integral.`),
        L(T`Übrig bleibt Prämie minus \(\sum (\Delta S)^2 \to \sigma_{\text{echt}}^2 T\).`, T`What remains is premium minus \(\sum (\Delta S)^2 \to \sigma_{\text{real}}^2 T\).`)],
      solution: L(T`Prämie \(${tex(sigI * sigI)} \cdot ${T0} = ${tex(prem)}\). Die Absicherung hebt den Integralteil auf; die Auszahlung kostet zusätzlich die realisierte Varianz \(${tex(sigR * sigR)} \cdot ${T0} = ${tex(real)}\). Gewinn \(${tex(prem)} - ${tex(real)} = ${tex(answer)}\) Euro.`,
        T`Premium \(${tex(sigI * sigI)} \cdot ${T0} = ${tex(prem)}\). The hedge cancels the integral part; on top, the payoff costs the realised variance \(${tex(sigR * sigR)} \cdot ${T0} = ${tex(real)}\). Profit \(${tex(prem)} - ${tex(real)} = ${tex(answer)}\) euros.`),
      mistakes: distinct(answer, [
        { value: 0, message: L('Die Absicherung entfernt nur den Zufallsteil. Die realisierte Varianz bleibt als Kosten.', 'The hedge only removes the random part. The realised variance remains as a cost.') },
        { value: (sigI - sigR) * T0, message: L('Es zählt die Varianz σ², nicht σ.', 'What counts is the variance σ², not σ.') },
        { value: -answer, message: L('Vorzeichen: Als Verkäufer verlierst du, wenn es unruhiger kommt als bepreist.', 'Sign: as the seller you lose when it turns out more volatile than priced.') },
        { value: prem, message: L('Das ist nur die Prämie. Die realisierte Varianz geht ab.', 'That is only the premium. The realised variance comes off.') }
      ])
    };
  }

  SL.registerPractice(AREA, 5, [
    { difficulty: 1, gen: qvTask },
    { difficulty: 1, gen: gainTask },
    { difficulty: 1, gen: constVarTask },
    { difficulty: 1, gen: dtCoeffTask },
    { difficulty: 1, gen: tableChoice },
    { difficulty: 2, gen: varIntTask },
    { difficulty: 2, gen: driftTXTask },
    { difficulty: 2, gen: expMeanTask },
    { difficulty: 2, gen: martRateTask },
    { difficulty: 3, gen: inventoryRiskTask },
    { difficulty: 3, gen: ouSecondTask },
    { difficulty: 3, gen: martCheckTask },
    { difficulty: 3, gen: squareContractTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation of the link: inventory ±3 for 30 minutes, σ = 2 cents per √minute.
  const MM = { q: 3, sig: 2, T: 30 };
  const MM_VAR = MM.sig * MM.sig * MM.q * MM.q * MM.T;

  // Direct: standard deviation of the inventory gain with a constant inventory.
  function mmRiskTask(rng) {
    const q = rng.pick([-8, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 8]);
    const sig = rng.pick([0.5, 1, 1.5, 2, 3]);
    const T0 = rng.pick([4, 9, 16, 25, 30, 60]);
    const answer = Math.abs(q) * sig * Math.sqrt(T0);
    const pos = q > 0 ? L(`${q} Aktien long`, `long ${q} shares`) : L(`${-q} Aktien short`, `short ${-q} shares`);
    return {
      prompt: L(T`<p>Du bist für die nächsten ${T0} Minuten ${pos}. Der Mittelkurs bewegt sich als \(${sigW(sig)}\) (Cent, Minuten), im Modell ohne Drift. Welche Standardabweichung hat dein Gewinn aus dem Inventar?</p>`,
        T`<p>For the next ${T0} minutes you are ${pos}. The mid-price moves as \(${sigW(sig)}\) (cents, minutes), in the model without drift. What is the standard deviation of your gain from the inventory?</p>`),
      answer,
      tol: Number.isInteger(answer) ? INT : undefined,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [L(T`Gewinn \(= \int_0^T q\,\sigma\,dW_t\) mit Varianz \(\sigma^2 q^2 T\).`, T`Gain \(= \int_0^T q\,\sigma\,dW_t\) with variance \(\sigma^2 q^2 T\).`)],
      solution: L(T`Varianz \(${tex(sig * sig)} \cdot ${q * q} \cdot ${T0} = ${tex(sig * sig * q * q * T0)}\), Standardabweichung \(${Math.abs(q)} \cdot ${tex(sig)} \cdot \sqrt{${T0}} ${eq(answer, 2)}\) Cent. Ob long oder short, spielt keine Rolle.`,
        T`Variance \(${tex(sig * sig)} \cdot ${q * q} \cdot ${T0} = ${tex(sig * sig * q * q * T0)}\), standard deviation \(${Math.abs(q)} \cdot ${tex(sig)} \cdot \sqrt{${T0}} ${eq(answer, 2)}\) cents. Long or short makes no difference.`),
      mistakes: distinct(answer, [
        { value: Math.abs(q) * sig * T0, message: L('Die Zeit geht unter die Wurzel: Die Varianz wächst mit T.', 'Time goes under the square root: the variance grows with T.') },
        { value: q * q * sig * sig * T0, message: L('Das ist die Varianz. Zieh die Wurzel.', 'That is the variance. Take the square root.') },
        { value: sig * Math.sqrt(T0), message: L('Das gilt für eine einzige Aktie. Die Position geht als Faktor |q| ein.', 'That holds for a single share. The position enters as a factor |q|.') }
      ])
    };
  }

  // Two steps: the largest constant inventory within a risk limit.
  function mmLimitTask(rng) {
    const p = draw(rng, (r) => ({ lim: r.pick([20, 30, 40, 50, 60, 100]), sig: r.pick([0.5, 1, 2, 3]), T0: r.pick([4, 9, 16, 25, 30, 60]) }), (c) => {
      const x = c.lim / (c.sig * Math.sqrt(c.T0));
      const frac = x - Math.floor(x + 1e-9);
      return x >= 1.5 && x <= 40 && (frac < 1e-9 || (frac > 0.05 && frac < 0.95));
    });
    const x = p.lim / (p.sig * Math.sqrt(p.T0));
    const answer = Math.floor(x + 1e-9);
    return {
      prompt: L(T`<p>Dein Risikolimit: Die Standardabweichung deines Inventargewinns über die nächsten ${p.T0} Minuten darf höchstens ${p.lim} Cent betragen. Der Mittelkurs bewegt sich als \(${sigW(p.sig)}\) (Cent, Minuten). Wie viele Aktien darfst du höchstens durchgehend halten?</p>`,
        T`<p>Your risk limit: the standard deviation of your inventory gain over the next ${p.T0} minutes may be at most ${p.lim} cents. The mid-price moves as \(${sigW(p.sig)}\) (cents, minutes). How many shares may you hold throughout, at most?</p>`),
      answer,
      tol: INT,
      unit: L('Aktien', 'shares'),
      percentHint: false,
      hints: [L(T`Mit \(q\) Aktien ist die Standardabweichung \(q\,\sigma\sqrt T\).`, T`With \(q\) shares the standard deviation is \(q\,\sigma\sqrt T\).`),
        L(T`Löse \(q\,\sigma\sqrt T \le ${p.lim}\) nach \(q\) und runde ab.`, T`Solve \(q\,\sigma\sqrt T \le ${p.lim}\) for \(q\) and round down.`)],
      solution: L(T`\(q \le ${p.lim}/(${tex(p.sig)} \cdot \sqrt{${p.T0}}) ${eq(x, 2)}\), also höchstens ${answer} ${pl(answer, 'Aktie', 'Aktien')}. Mit ${answer + 1} läge die Standardabweichung bei \(${tex((answer + 1) * p.sig * Math.sqrt(p.T0), 1)}\) Cent.`,
        T`\(q \le ${p.lim}/(${tex(p.sig)} \cdot \sqrt{${p.T0}}) ${eq(x, 2)}\), so at most ${answer} ${pl(answer, 'share', 'shares')}. With ${answer + 1} the standard deviation would be \(${tex((answer + 1) * p.sig * Math.sqrt(p.T0), 1)}\) cents.`),
      mistakes: distinct(answer, [
        { value: answer + 1, message: L('Aufgerundet: Mit einer Aktie mehr läge die Standardabweichung über dem Limit.', 'Rounded up: with one more share the standard deviation would exceed the limit.') },
        { value: Math.floor(p.lim / (p.sig * p.T0) + 1e-9), message: L('Die Zeit geht unter die Wurzel: σ√T, nicht σT.', 'Time goes under the square root: σ√T, not σT.') },
        { value: Math.floor(p.lim / (p.sig * p.sig * p.T0) + 1e-9), message: L('Das Limit gilt für die Standardabweichung q σ √T, nicht für q σ² T.', 'The limit applies to the standard deviation q σ √T, not to q σ² T.') }
      ])
    };
  }

  // Decision (choice): which of two inventory plans carries less risk?
  const PLAN_SHAPES = [[2, 1 / 2], [3, 1 / 3], [2, 1 / 5], [3, 1 / 12], [4, 1 / 12], [2, 1 / 3]];
  function mmPlansTask(rng) {
    const sig = rng.pick([1, 2, 3]);
    const qA = rng.pick([2, 3, 4, 5]);
    const T0 = rng.pick([60, 120]);
    const [k, m] = rng.pick(PLAN_SHAPES);
    const qB = k * qA;
    const TB = Math.round(T0 * m);
    const vA = sig * sig * qA * qA * T0;
    const vB = sig * sig * qB * qB * TB;
    const answer = vA < vB ? 'A' : 'B';
    const cmp = L(T`Varianzen: A \(${sig * sig} \cdot ${qA * qA} \cdot ${T0} = ${vA}\), B \(${sig * sig} \cdot ${qB * qB} \cdot ${TB} = ${vB}\).`,
      T`Variances: A \(${sig * sig} \cdot ${qA * qA} \cdot ${T0} = ${vA}\), B \(${sig * sig} \cdot ${qB * qB} \cdot ${TB} = ${vB}\).`);
    return {
      type: 'choice',
      prompt: L(T`<p>Der Mittelkurs bewegt sich als \(${sigW(sig)}\) (Cent, Minuten). Für die nächsten ${T0} Minuten hast du zwei Pläne für dein Inventar. Plan A: durchgehend ${qA} Aktien halten. Plan B: ${qB} Aktien für ${TB} Minuten, danach glattstellen. Welcher Plan hat den weniger schwankenden Inventargewinn?</p>`,
        T`<p>The mid-price moves as \(${sigW(sig)}\) (cents, minutes). For the next ${T0} minutes you have two plans for your inventory. Plan A: hold ${qA} shares throughout. Plan B: ${qB} shares for ${TB} minutes, then flatten. Which plan has the less volatile inventory gain?</p>`),
      options: [
        // The "why" of the wrong plan explains why the other plan swings less.
        { value: 'A', label: L('Plan A', 'Plan A'), why: answer === 'A' ? undefined : L('Die größere Position von B kostet q², aber B ist so viel kürzer, dass sich das lohnt. ', 'B’s larger position costs q², but B is so much shorter that it pays off. ') + cmp },
        { value: 'B', label: L('Plan B', 'Plan B'), why: answer === 'B' ? undefined : L('Plan B ist kürzer, aber nicht so viel kürzer, wie die größere Position kostet. ', 'Plan B is shorter, but its larger position costs more than that saves. ') + cmp },
        { value: 'same', label: L('Beide gleich', 'Both the same'), why: L('Die Varianz wächst mit q² · Zeit, nicht mit Aktien mal Minuten. ', 'The variance grows with q² · time, not with shares times minutes. ') + cmp }
      ],
      answer,
      hints: [L(T`Varianz des Inventargewinns: \(\sigma^2 \int E[q_t^2]\,dt\) – für einen festen Bestand \(\sigma^2 q^2 \cdot\) Dauer.`, T`Variance of the inventory gain: \(\sigma^2 \int E[q_t^2]\,dt\) – for a fixed holding \(\sigma^2 q^2 \cdot\) duration.`)],
      solution: cmp + ' ' + (answer === 'A'
        ? L('Plan A schwankt weniger. Eine große Position kurz zu halten ist riskanter, als es die Aktien-Minuten vermuten lassen: q geht quadriert ein.', 'Plan A swings less. Holding a large position briefly is riskier than the share-minutes suggest: q enters squared.')
        : L('Plan B schwankt weniger: Er ist so viel kürzer, dass auch die quadrierte Position das nicht aufwiegt.', 'Plan B swings less: it is so much shorter that even the squared position does not outweigh that.'))
    };
  }

  SL.registerBridge(AREA, 5, {
    title: L('Gewinn ist Position mal Kursänderung', 'Profit is position times price change'),
    summary: L('Dein Gewinn aus dem Inventar ist ein Itô-Integral: im Mittel null, solange der Kurs fair ist, und seine Schwankung wächst mit dem Quadrat deines Inventars.',
      'Your gain from inventory is an Itô integral: zero on average while the price is fair, and its swings grow with the square of your inventory.'),
    situation: L(T`<p>Du stellst Quotes in einer Aktie. Der Mittelkurs schwankt mit \(\sigma = ${MM.sig}\) Cent pro \(\sqrt{\text{Minute}}\), ohne Drift. In der nächsten halben Stunde hältst du nach deinen Fills stets \(+${MM.q}\) oder \(-${MM.q}\) Aktien; angepasst wird immer vor der nächsten Kursbewegung, nie danach. Was bringt dir das Inventar im Mittel, und wie stark schwankt dieser Gewinn?</p>`,
      T`<p>You quote a share. The mid-price moves with \(\sigma = ${MM.sig}\) cents per \(\sqrt{\text{minute}}\), without drift. Over the next half hour your fills keep you at \(+${MM.q}\) or \(-${MM.q}\) shares; you always adjust before the next price move, never after it. What does the inventory earn you on average, and how much does that gain swing?</p>`),
    contributes: L(T`<p>Vereinfacht ist dein Inventargewinn \(\int_0^T q_t\,dS_t = \sigma\int_0^T q_t\,dW_t\), ein Itô-Integral. Weil \(q_t\) vor jeder Bewegung feststeht, ist sein Erwartungswert 0: Am Inventar verdienst du nichts, verdient wird am Spread. Seine Varianz ist</p>\[\sigma^2 \int_0^T E[q_t^2]\,dt = ${MM.sig * MM.sig} \cdot ${MM.q * MM.q} \cdot ${MM.T} = ${MM_VAR},\]<p>die Standardabweichung also etwa ${num(Math.sqrt(MM_VAR), 0)} Cent. Doppelt so viel Inventar heißt viermal so viel Varianz.</p>`,
      T`<p>Simplified, your inventory gain is \(\int_0^T q_t\,dS_t = \sigma\int_0^T q_t\,dW_t\), an Itô integral. Because \(q_t\) is fixed before each move, its expected value is 0: you earn nothing on the inventory; you earn on the spread. Its variance is</p>\[\sigma^2 \int_0^T E[q_t^2]\,dt = ${MM.sig * MM.sig} \cdot ${MM.q * MM.q} \cdot ${MM.T} = ${MM_VAR},\]<p>so the standard deviation is about ${num(Math.sqrt(MM_VAR), 0)} cents. Twice the inventory means four times the variance.</p>`),
    later: L(T`<p>In Märkte 6 liefert die Itô-Formel für \(\ln S\) die Lösung der geometrischen Brownschen Bewegung. In Märkte 7 steckt der Itô-Term \(\tfrac12\sigma^2 f_{xx}\) hinter Gamma und Theta einer Option. In Märkte 8 wird aus der Varianz \(\sigma^2 q^2 (T - t)\) des Inventargewinns der Abschlag im Reservationspreis.</p>`,
      T`<p>In Markets 6, Itô’s formula for \(\ln S\) yields the solution of geometric Brownian motion. In Markets 7 the Itô term \(\tfrac12\sigma^2 f_{xx}\) is behind an option’s gamma and theta. In Markets 8 the variance \(\sigma^2 q^2 (T - t)\) of the inventory gain becomes the discount in the reservation price.</p>`),
    tasks: [mmRiskTask, mmLimitTask, mmPlansTask]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // i1: E[W_t⁴] = ∫ 6 E[W_s²] ds = 3t².
  const I1 = { t: 3 };
  const I1_ANS = 3 * I1.t * I1.t;
  // i2: exit from (−4, +6) cents with σ = 2: in W units −2 and +3; E[τ] = ab.
  const I2 = { up: 6, down: 4, sig: 2 };
  const I2_A = I2.up / I2.sig;
  const I2_B = I2.down / I2.sig;
  const I2_P = I2_B / (I2_A + I2_B);
  const I2_ANS = (I2.up * I2.down) / (I2.sig * I2.sig);
  // i3: sell (S_T − S_0)² at σ = 0.5 for 20 days, hedge continuously, realised σ = 0.6.
  const I3 = { T: 20, sigI: 0.5, sigR: 0.6, sigLow: 0.4 };
  const I3_PREM = I3.sigI * I3.sigI * I3.T;
  const I3_REAL = I3.sigR * I3.sigR * I3.T;
  const I3_ANS = I3_PREM - I3_REAL;
  const I3_LOW = I3_PREM - I3.sigLow * I3.sigLow * I3.T;
  // Daily hedging: P&L = premium − Σ(ΔS_k)² with 20 daily changes; standard deviation σ_R²·√(2T).
  const I3_DAILY_SD = I3.sigR * I3.sigR * Math.sqrt(2 * I3.T);

  SL.registerInterview(AREA, 5, [
    {
      id: 'm5-i1',
      title: L('Das vierte Moment per Itô', 'The fourth moment via Itô'),
      difficulty: 1,
      tags: ['calculus', 'brownian', 'expectation'],
      prompt: L(T`<p>\(W\) ist eine Standard-Brownsche Bewegung. Berechne \(E[W_${I1.t}^4]\) – ohne eine Tabelle der Momente der Normalverteilung, nur mit der Itô-Formel.</p>`,
        T`<p>\(W\) is a standard Brownian motion. Compute \(E[W_${I1.t}^4]\) – without a table of moments of the normal distribution, using only Itô’s formula.</p>`),
      answer: I1_ANS,
      tol: INT,
      percentHint: false,
      mistakes: [
        { value: I1.t * I1.t, message: L('Das ist (E[W²])² = t². Aber E[W⁴] ist nicht (E[W²])² – W² schwankt.', 'That is (E[W²])² = t². But E[W⁴] is not (E[W²])² – W² fluctuates.') },
        { value: 6 * I1.t * I1.t, message: L('Der Faktor ½ in der Itô-Formel fehlt: ½ · 12W² = 6W².', 'The factor ½ in Itô’s formula is missing: ½ · 12W² = 6W².') },
        { value: 6 * I1.t, message: L('Hier wurde E[W_s²] = 1 gesetzt. Richtig ist E[W_s²] = s, also ∫₀³ 6s ds.', 'Here E[W_s²] was set to 1. Correct is E[W_s²] = s, so ∫₀³ 6s ds.') }
      ],
      hints: [
        L(T`Schreib \(d(W_t^4)\) mit der Itô-Formel auf.`, T`Write down \(d(W_t^4)\) with Itô’s formula.`),
        L(T`Der \(dW\)-Teil hat Erwartungswert 0. Was bleibt für \(\tfrac{d}{dt}E[W_t^4]\)?`, T`The \(dW\) part has expected value 0. What remains for \(\tfrac{d}{dt}E[W_t^4]\)?`),
        L(T`\(E[W_s^2] = s\).`, T`\(E[W_s^2] = s\).`)
      ],
      steps: [
        L(T`Itô für \(x^4\): \(d(W^4) = 4W^3\,dW + 6W^2\,dt\), weil \(\tfrac12 f'' = 6x^2\).`, T`Itô for \(x^4\): \(d(W^4) = 4W^3\,dW + 6W^2\,dt\), because \(\tfrac12 f'' = 6x^2\).`),
        L(T`Erwartungswert: Der \(dW\)-Teil fällt weg, also \(E[W_t^4] = \int_0^t 6\,E[W_s^2]\,ds\).`, T`Expectation: the \(dW\) part drops out, so \(E[W_t^4] = \int_0^t 6\,E[W_s^2]\,ds\).`),
        L(T`Mit \(E[W_s^2] = s\): \(\int_0^t 6s\,ds = 3t^2\), bei \(t = ${I1.t}\) also ${I1_ANS}.`, T`With \(E[W_s^2] = s\): \(\int_0^t 6s\,ds = 3t^2\), so ${I1_ANS} at \(t = ${I1.t}\).`),
        L(T`Prüft das Ergebnis: Für \(N(0, \sigma^2)\) ist das vierte Moment \(3\sigma^4\), hier \(3 \cdot ${I1.t}^2\).`, T`Checks the result: for \(N(0, \sigma^2)\) the fourth moment is \(3\sigma^4\), here \(3 \cdot ${I1.t}^2\).`)
      ],
      solution: L(T`<p>Itô für \(f(x) = x^4\) mit \(f' = 4x^3\) und \(f'' = 12x^2\):</p>\[d(W_t^4) = 4W_t^3\,dW_t + 6W_t^2\,dt.\]<p>Der \(dW\)-Teil ist ein Itô-Integral mit Erwartungswert 0. Mit \(E[W_s^2] = s\) bleibt</p>\[E[W_t^4] = \int_0^t 6\,E[W_s^2]\,ds = \int_0^t 6s\,ds = 3t^2.\]<p>Bei \(t = ${I1.t}\): \(3 \cdot ${I1.t * I1.t} = ${I1_ANS}\). Probe: \(W_${I1.t} \sim N(0, ${I1.t})\), und das vierte Moment einer \(N(0, \sigma^2)\)-Verteilung ist \(3\sigma^4 = 3 \cdot ${I1.t * I1.t}\).</p>`,
        T`<p>Itô for \(f(x) = x^4\) with \(f' = 4x^3\) and \(f'' = 12x^2\):</p>\[d(W_t^4) = 4W_t^3\,dW_t + 6W_t^2\,dt.\]<p>The \(dW\) part is an Itô integral with expected value 0. With \(E[W_s^2] = s\) what remains is</p>\[E[W_t^4] = \int_0^t 6\,E[W_s^2]\,ds = \int_0^t 6s\,ds = 3t^2.\]<p>At \(t = ${I1.t}\): \(3 \cdot ${I1.t * I1.t} = ${I1_ANS}\). Check: \(W_${I1.t} \sim N(0, ${I1.t})\), and the fourth moment of an \(N(0, \sigma^2)\) distribution is \(3\sigma^4 = 3 \cdot ${I1.t * I1.t}\).</p>`),
      followUps: [
        {
          q: L(T`Wie groß ist \(E[W_t^6]\)?`, T`What is \(E[W_t^6]\)?`),
          a: L(T`\(d(W^6) = 6W^5\,dW + 15W^4\,dt\), also \(E[W_t^6] = \int_0^t 15 \cdot 3s^2\,ds = 15t^3\); bei \(t = ${I1.t}\) sind das ${15 * Math.pow(I1.t, 3)}.`,
            T`\(d(W^6) = 6W^5\,dW + 15W^4\,dt\), so \(E[W_t^6] = \int_0^t 15 \cdot 3s^2\,ds = 15t^3\); at \(t = ${I1.t}\) that is ${num(15 * Math.pow(I1.t, 3))}.`)
        },
        {
          q: L(T`Wie groß ist die Varianz von \(W_${I1.t}^2\)?`, T`What is the variance of \(W_${I1.t}^2\)?`),
          a: L(T`\(E[W^4] - (E[W^2])^2 = ${I1_ANS} - ${I1.t * I1.t} = ${I1_ANS - I1.t * I1.t}\), allgemein \(2t^2\).`, T`\(E[W^4] - (E[W^2])^2 = ${I1_ANS} - ${I1.t * I1.t} = ${I1_ANS - I1.t * I1.t}\), in general \(2t^2\).`)
        },
        {
          q: L(T`Für welche \(a\) und \(b\) ist \(W_t^4 + a\,t\,W_t^2 + b\,t^2\) ein Martingal?`, T`For which \(a\) and \(b\) is \(W_t^4 + a\,t\,W_t^2 + b\,t^2\) a martingale?`),
          a: L(T`Die Drift \(f_t + \tfrac12 f_{xx} = a x^2 + 2bt + 6x^2 + a t\) muss für alle \(x\) und \(t\) verschwinden: \(a = -6\), \(b = 3\). Also ist \(W_t^4 - 6t\,W_t^2 + 3t^2\) ein Martingal – sein Erwartungswert 0 liefert wieder \(E[W_t^4] = 3t^2\).`,
            T`The drift \(f_t + \tfrac12 f_{xx} = a x^2 + 2bt + 6x^2 + a t\) must vanish for all \(x\) and \(t\): \(a = -6\), \(b = 3\). So \(W_t^4 - 6t\,W_t^2 + 3t^2\) is a martingale – its expected value 0 gives \(E[W_t^4] = 3t^2\) again.`)
        }
      ]
    },
    {
      id: 'm5-i2',
      title: L('Stop-Loss und Gewinnziel', 'Stop-loss and take-profit'),
      difficulty: 2,
      tags: ['martingale', 'brownian', 'market-making'],
      prompt: L(T`<p>Du hast gerade gekauft. Ab jetzt bewegt sich der Kurs als \(S_t = S_0 + \sigma W_t\) mit \(\sigma = ${I2.sig}\) Cent pro \(\sqrt{\text{Sekunde}}\), ohne Drift. Du schließt die Position, sobald der Kurs ${I2.up} Cent über deinem Kaufkurs liegt (Gewinnziel) oder ${I2.down} Cent darunter (Stop-Loss).</p><p>Wie lange dauert es im Mittel, bis eine der beiden Marken erreicht ist?</p>`,
        T`<p>You have just bought. From now on the price moves as \(S_t = S_0 + \sigma W_t\) with \(\sigma = ${I2.sig}\) cents per \(\sqrt{\text{second}}\), without drift. You close the position as soon as the price is ${I2.up} cents above your purchase price (take-profit) or ${I2.down} cents below it (stop-loss).</p><p>How long does it take on average until one of the two levels is reached?</p>`),
      answer: I2_ANS,
      tol: INT,
      unit: L('Sekunden', 'seconds'),
      percentHint: false,
      mistakes: [
        { value: I2.up * I2.down, message: L('Das ist ab in Cent². W läuft aber in √Sekunden: Teile durch σ² = 4.', 'That is ab in cents². But W runs in √seconds: divide by σ² = 4.') },
        { value: I2.up * I2.down / I2.sig, message: L('σ geht quadriert ein: E[τ] = ab/σ².', 'σ enters squared: E[τ] = ab/σ².') },
        { value: I2_A * I2_A, message: L('Das ist nur die Zeitskala des Gewinnziels. Der Stop-Loss beendet den Trade oft früher.', 'That is only the time scale of the take-profit. The stop-loss often ends the trade earlier.') }
      ],
      hints: [
        L(T`Rechne in Einheiten von \(W\): Die Marken liegen bei \(W = +${I2_A}\) und \(W = -${I2_B}\).`, T`Work in units of \(W\): the levels are at \(W = +${I2_A}\) and \(W = -${I2_B}\).`),
        L(T`\(W_t\) und \(W_t^2 - t\) sind Martingale. Stoppe beide zur Stoppzeit \(\tau\) (optionales Stoppen, Prozesse 6).`, T`\(W_t\) and \(W_t^2 - t\) are martingales. Stop both at the stopping time \(\tau\) (optional stopping, Processes 6).`),
        L(T`Aus \(E[W_\tau] = 0\) folgt, wie wahrscheinlich das Gewinnziel zuerst kommt; aus \(E[W_\tau^2 - \tau] = 0\) folgt \(E[\tau]\).`, T`From \(E[W_\tau] = 0\) you get how likely the take-profit comes first; from \(E[W_\tau^2 - \tau] = 0\) you get \(E[\tau]\).`)
      ],
      steps: [
        L(T`Übersetzt die Marken in \(W\)-Einheiten: \(+${I2.up}/${I2.sig} = +${I2_A}\) und \(-${I2.down}/${I2.sig} = -${I2_B}\).`, T`Translates the levels into \(W\) units: \(+${I2.up}/${I2.sig} = +${I2_A}\) and \(-${I2.down}/${I2.sig} = -${I2_B}\).`),
        L(T`\(E[W_\tau] = 0\) ergibt \(P(\text{Gewinnziel zuerst}) = ${I2_B}/(${I2_A} + ${I2_B}) = ${tex(I2_P)}\).`, T`\(E[W_\tau] = 0\) gives \(P(\text{take-profit first}) = ${I2_B}/(${I2_A} + ${I2_B}) = ${tex(I2_P)}\).`),
        L(T`\(W_t^2 - t\) ist ein Martingal (Itô: \(d(W^2) = 2W\,dW + dt\)), also \(E[\tau] = E[W_\tau^2] = ${tex(I2_P)} \cdot ${I2_A * I2_A} + ${tex(1 - I2_P)} \cdot ${I2_B * I2_B} = ${tex(I2_ANS)}\) Sekunden.`,
          T`\(W_t^2 - t\) is a martingale (Itô: \(d(W^2) = 2W\,dW + dt\)), so \(E[\tau] = E[W_\tau^2] = ${tex(I2_P)} \cdot ${I2_A * I2_A} + ${tex(1 - I2_P)} \cdot ${I2_B * I2_B} = ${tex(I2_ANS)}\) seconds.`),
        L(T`Begründet das Stoppen: \(W\) bleibt bis \(\tau\) zwischen den Marken, und \(\tau\) hat endlichen Erwartungswert – darum gelten beide Gleichungen.`, T`Justifies the stopping: \(W\) stays between the levels until \(\tau\), and \(\tau\) has finite expectation – that is why both equations hold.`)
      ],
      solution: L(T`<p>In Einheiten von \(W\) liegen die Marken bei \(a = ${I2_A}\) und \(-b = -${I2_B}\). Da \(W\) ein Martingal ist und bis \(\tau\) beschränkt bleibt, gilt \(E[W_\tau] = 0\):</p>\[p \cdot ${I2_A} - (1 - p) \cdot ${I2_B} = 0 \;\Rightarrow\; p = \tfrac{${I2_B}}{${I2_A + I2_B}} = ${tex(I2_P)}.\]<p>Aus der Itô-Formel \(d(W^2) = 2W\,dW + dt\) ist \(W_t^2 - t\) ein Martingal, also \(E[W_\tau^2] = E[\tau]\):</p>\[E[\tau] = ${tex(I2_P)} \cdot ${I2_A}^2 + ${tex(1 - I2_P)} \cdot ${I2_B}^2 = ${tex(I2_ANS)} = ab.\]<p>In Kurseinheiten: \(\tfrac{${I2.up} \cdot ${I2.down}}{\sigma^2} = \tfrac{${I2.up * I2.down}}{${I2.sig * I2.sig}} = ${tex(I2_ANS)}\) Sekunden – das stetige Gegenstück zur Spieldauer \(ab\) aus Prozesse 6.</p>`,
        T`<p>In units of \(W\) the levels are at \(a = ${I2_A}\) and \(-b = -${I2_B}\). Since \(W\) is a martingale and stays bounded until \(\tau\), \(E[W_\tau] = 0\):</p>\[p \cdot ${I2_A} - (1 - p) \cdot ${I2_B} = 0 \;\Rightarrow\; p = \tfrac{${I2_B}}{${I2_A + I2_B}} = ${tex(I2_P)}.\]<p>By Itô’s formula \(d(W^2) = 2W\,dW + dt\), \(W_t^2 - t\) is a martingale, so \(E[W_\tau^2] = E[\tau]\):</p>\[E[\tau] = ${tex(I2_P)} \cdot ${I2_A}^2 + ${tex(1 - I2_P)} \cdot ${I2_B}^2 = ${tex(I2_ANS)} = ab.\]<p>In price units: \(\tfrac{${I2.up} \cdot ${I2.down}}{\sigma^2} = \tfrac{${I2.up * I2.down}}{${I2.sig * I2.sig}} = ${tex(I2_ANS)}\) seconds – the continuous counterpart of the game duration \(ab\) from Processes 6.</p>`),
      followUps: [
        {
          q: L('Ist der Trade mit diesen beiden Marken im Mittel profitabel?', 'Is the trade with these two levels profitable on average?'),
          a: L(T`Nein: \(${tex(I2_P)} \cdot ${I2.up} - ${tex(1 - I2_P)} \cdot ${I2.down} = 0\) Cent. Stop-Loss und Gewinnziel ändern die Verteilung des Gewinns, nicht seinen Erwartungswert – \(S\) ist ein Martingal.`,
            T`No: \(${tex(I2_P)} \cdot ${I2.up} - ${tex(1 - I2_P)} \cdot ${I2.down} = 0\) cents. Stop-loss and take-profit change the distribution of the gain, not its expected value – \(S\) is a martingale.`)
        },
        {
          q: L('Was ändert sich, wenn es nur den Stop-Loss gibt und kein Gewinnziel?', 'What changes if there is only the stop-loss and no take-profit?'),
          a: L(T`Der Stop-Loss wird mit Wahrscheinlichkeit 1 erreicht, aber \(E[\tau] = \infty\): Lässt man das Gewinnziel immer weiter wachsen, wächst \(ab/\sigma^2\) ohne Grenze.`,
            T`The stop-loss is reached with probability 1, but \(E[\tau] = \infty\): letting the take-profit grow without limit makes \(ab/\sigma^2\) grow without bound.`)
        },
        {
          q: L('Und wenn sich σ verdoppelt?', 'And if σ doubles?'),
          a: L(T`\(E[\tau] = ab/\sigma^2\) viertelt sich: \(${I2.up * I2.down}/${4 * I2.sig * I2.sig} = ${tex(I2_ANS / 4)}\) Sekunden. Die Wahrscheinlichkeit \(${tex(I2_P)}\) bleibt gleich.`,
            T`\(E[\tau] = ab/\sigma^2\) drops to a quarter: \(${I2.up * I2.down}/${4 * I2.sig * I2.sig} = ${tex(I2_ANS / 4)}\) seconds. The probability \(${tex(I2_P)}\) stays the same.`)
        }
      ]
    },
    {
      id: 'm5-i3',
      title: L('Ein Kontrakt auf die quadrierte Kursänderung', 'A contract on the squared price change'),
      difficulty: 3,
      tags: ['calculus', 'options', 'market-making'],
      prompt: L(T`<p>Ein Kunde kauft von dir einen Kontrakt, der in \(T = ${I3.T}\) Tagen \((S_T - S_0)^2\) Euro zahlt. Du bepreist ihn im Modell \(dS = \sigma\,dW\) mit \(\sigma = ${tex(I3.sigI)}\) Euro pro \(\sqrt{\text{Tag}}\) (keine Drift, keine Zinsen), verlangst den fairen Preis und sicherst dich danach laufend so ab, wie es die Itô-Formel nahelegt.</p><p>Tatsächlich schwankt der Kurs mit \(\sigma = ${tex(I3.sigR)}\). Wie groß ist dein Gewinn am Ende (negativ heißt Verlust)?</p>`,
        T`<p>A client buys from you a contract that pays \((S_T - S_0)^2\) euros in \(T = ${I3.T}\) days. You price it in the model \(dS = \sigma\,dW\) with \(\sigma = ${tex(I3.sigI)}\) euros per \(\sqrt{\text{day}}\) (no drift, no interest), charge the fair price and then hedge continuously the way Itô’s formula suggests.</p><p>In fact the price moves with \(\sigma = ${tex(I3.sigR)}\). What is your profit at the end (negative means a loss)?</p>`),
      answer: I3_ANS,
      unit: L('Euro', 'euros'),
      percentHint: false,
      mistakes: [
        { value: 0, message: L('Die Absicherung entfernt nur den Zufallsteil. Die realisierte Varianz bleibt als Kosten.', 'The hedge only removes the random part. The realised variance remains as a cost.') },
        { value: (I3.sigI - I3.sigR) * I3.T, message: L('Es zählt die Varianz σ², nicht σ.', 'What counts is the variance σ², not σ.') },
        { value: -I3_ANS, message: L('Vorzeichen: Als Verkäufer verlierst du, wenn der Kurs stärker schwankt als bepreist.', 'Sign: as the seller you lose when the price swings more than priced.') },
        { value: I3_PREM, message: L('Das ist nur die Prämie. Die Auszahlung kostet dich zusätzlich die realisierte Varianz.', 'That is only the premium. The payoff also costs you the realised variance.') },
        { value: -I3_REAL, message: L('Die Prämie fehlt: Du hast den Kontrakt für σ²T verkauft.', 'The premium is missing: you sold the contract for σ²T.') }
      ],
      hints: [
        L(T`Was ist der faire Preis im Modell? Wende die Itô-Formel auf \(f(S) = (S - S_0)^2\) an.`, T`What is the fair price in the model? Apply Itô’s formula to \(f(S) = (S - S_0)^2\).`),
        L(T`Der \(dS\)-Teil ist ein Handelsgewinn: Halte \(2(S_t - S_0)\) Aktien. Was bleibt von der Auszahlung übrig?`, T`The \(dS\) part is a trading gain: hold \(2(S_t - S_0)\) shares. What is left of the payoff?`),
        L(T`Der Rest ist \(\sum (\Delta S)^2\), die realisierte quadratische Variation – mit welchem \(\sigma\)?`, T`The rest is \(\sum (\Delta S)^2\), the realised quadratic variation – with which \(\sigma\)?`)
      ],
      steps: [
        L(T`Itô: \(d(S - S_0)^2 = 2(S - S_0)\,dS + (dS)^2\), also \((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2\).`, T`Itô: \(d(S - S_0)^2 = 2(S - S_0)\,dS + (dS)^2\), so \((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2\).`),
        L(T`Fairer Preis im Modell: Das Integral hat Erwartungswert 0, also \(\sigma^2 T = ${tex(I3.sigI * I3.sigI)} \cdot ${I3.T} = ${tex(I3_PREM)}\) Euro.`, T`Fair price in the model: the integral has expected value 0, so \(\sigma^2 T = ${tex(I3.sigI * I3.sigI)} \cdot ${I3.T} = ${tex(I3_PREM)}\) euros.`),
        L(T`Absicherung: \(2(S_t - S_0)\) Aktien halten; ihr Handelsgewinn hebt den Integralteil der Auszahlung genau auf.`, T`Hedge: hold \(2(S_t - S_0)\) shares; their trading gain cancels the integral part of the payoff exactly.`),
        L(T`Übrig bleibt Prämie minus realisierte Varianz: \(${tex(I3_PREM)} - ${tex(I3.sigR * I3.sigR)} \cdot ${I3.T} = ${tex(I3_ANS)}\) Euro – fast ohne Zufall.`, T`What remains is premium minus realised variance: \(${tex(I3_PREM)} - ${tex(I3.sigR * I3.sigR)} \cdot ${I3.T} = ${tex(I3_ANS)}\) euros – almost without randomness.`)
      ],
      solution: L(T`<p>Itô für \(f(S) = (S - S_0)^2\) mit \(f' = 2(S - S_0)\) und \(f'' = 2\):</p>\[(S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2.\]<p>Im Modell strebt die Summe gegen \(\sigma^2 T\), das Integral hat Erwartungswert 0: Der faire Preis ist \(${tex(I3.sigI * I3.sigI)} \cdot ${I3.T} = ${tex(I3_PREM)}\) Euro. Als Absicherung hältst du jederzeit \(2(S_t - S_0)\) Aktien; ihr Handelsgewinn ist genau das Integral. Am Ende gilt also</p>\[\text{Gewinn} = \text{Prämie} + \text{Handelsgewinn} - \text{Auszahlung} = ${tex(I3_PREM)} - \sum (\Delta S)^2.\]<p>Die Summe misst die tatsächliche Schwankung: \(${tex(I3.sigR * I3.sigR)} \cdot ${I3.T} = ${tex(I3_REAL)}\). Dein Gewinn ist \(${tex(I3_PREM)} - ${tex(I3_REAL)} = ${tex(I3_ANS)}\) Euro. Wer den Kontrakt verkauft und absichert, ist <em>short realisierte Varianz</em>: Er verdient \((\sigma_{\text{Modell}}^2 - \sigma_{\text{echt}}^2)\,T\).</p>`,
        T`<p>Itô for \(f(S) = (S - S_0)^2\) with \(f' = 2(S - S_0)\) and \(f'' = 2\):</p>\[(S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sum (\Delta S)^2.\]<p>In the model the sum approaches \(\sigma^2 T\) and the integral has expected value 0: the fair price is \(${tex(I3.sigI * I3.sigI)} \cdot ${I3.T} = ${tex(I3_PREM)}\) euros. As a hedge you hold \(2(S_t - S_0)\) shares at all times; their trading gain is exactly the integral. So at the end</p>\[\text{profit} = \text{premium} + \text{trading gain} - \text{payoff} = ${tex(I3_PREM)} - \sum (\Delta S)^2.\]<p>The sum measures the actual swings: \(${tex(I3.sigR * I3.sigR)} \cdot ${I3.T} = ${tex(I3_REAL)}\). Your profit is \(${tex(I3_PREM)} - ${tex(I3_REAL)} = ${tex(I3_ANS)}\) euros. Whoever sells the contract and hedges it is <em>short realised variance</em>: they earn \((\sigma_{\text{model}}^2 - \sigma_{\text{real}}^2)\,T\).</p>`),
      followUps: [
        {
          q: L(T`Und wenn der Kurs nur mit \(\sigma = ${tex(I3.sigLow)}\) schwankt?`, T`And if the price moves with only \(\sigma = ${tex(I3.sigLow)}\)?`),
          a: L(T`\(${tex(I3_PREM)} - ${tex(I3.sigLow * I3.sigLow)} \cdot ${I3.T} = ${tex(I3_LOW)}\) Euro Gewinn. Der Verkäufer gewinnt, wenn es ruhiger kommt als bepreist.`,
            T`A profit of \(${tex(I3_PREM)} - ${tex(I3.sigLow * I3.sigLow)} \cdot ${I3.T} = ${tex(I3_LOW)}\) euros. The seller wins when it turns out calmer than priced.`)
        },
        {
          q: L('Ändert eine Drift μ des Kurses den fairen Preis?', 'Does a drift μ of the price change the fair price?'),
          a: L(T`Nein. Die Zerlegung \((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sigma^2 T\) gilt auf jedem Pfad, auch mit Drift; das Nachbauen kostet also \(\sigma^2 T\) – obwohl der Erwartungswert der Auszahlung dann \(\sigma^2 T + \mu^2 T^2\) wäre. Bewerten durch Nachbauen ist das Thema von Märkte 7.`,
            T`No. The decomposition \((S_T - S_0)^2 = \int_0^T 2(S_t - S_0)\,dS_t + \sigma^2 T\) holds on every path, drift or not; rebuilding the payoff therefore costs \(\sigma^2 T\) – although the expected payoff would then be \(\sigma^2 T + \mu^2 T^2\). Pricing by replication is the topic of Markets 7.`)
        },
        {
          q: L('Was ändert sich, wenn du nur einmal am Tag absicherst?', 'What changes if you hedge only once a day?'),
          a: L(T`Dann ist der Gewinn genau Prämie minus die Summe der ${I3.T} quadrierten Tagesänderungen. Im Mittel bleibt er bei \(${tex(I3_ANS)}\) Euro, schwankt aber mit der Standardabweichung \(\sigma_{\text{echt}}^2\sqrt{2T} =${tex(I3.sigR * I3.sigR)} \cdot \sqrt{${2 * I3.T}} \approx ${tex(I3_DAILY_SD, 1)}\) Euro.`,
            T`Then the profit is exactly the premium minus the sum of the ${I3.T} squared daily changes. On average it stays at \(${tex(I3_ANS)}\) euros, but it swings with standard deviation \(\sigma_{\text{real}}^2\sqrt{2T} =${tex(I3.sigR * I3.sigR)} \cdot \sqrt{${2 * I3.T}} \approx ${tex(I3_DAILY_SD, 1)}\) euros.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
