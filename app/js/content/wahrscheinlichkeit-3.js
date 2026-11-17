/* Wahrscheinlichkeit, Level 3: Bayes und Baumdiagramme. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // Counts must be entered exactly; prices to the cent.
  const COUNT = { abs: 0.5, rel: 0 };
  const PRICE = { abs: 0.05, rel: 0 };
  const round6 = (x) => Math.round(x * 1e6) / 1e6;

  // ---------- Level widgets: tree diagram, icon array, explorers ----------

  /*
   * Tree diagram drawn with SL.Chart. A node is { label, p, pText, nText, leafText, hl, kids }:
   * p is the probability on the branch into the node (pText replaces its label), nText the count
   * shown at the node, hl marks a leaf whose whole path is coloured (true: orange, 'alt': blue).
   * opts: { paths: show path probabilities right of the leaves, legend: [{ cls, label }], title }
   */
  function drawTree(box, root, opts) {
    const o = opts || {};
    const items = [];
    const leaves = [];
    let depth = 0;
    (function walk(nd, d, parent, prob) {
      const it = { nd, d, parent, prob, kids: [] };
      items.push(it);
      if (parent) parent.kids.push(it);
      depth = Math.max(depth, d);
      (nd.kids || []).forEach((k) => walk(k, d + 1, it, prob * (typeof k.p === 'number' ? k.p : NaN)));
      if (!it.kids.length) leaves.push(it);
    })(root, 0, null, 1);

    // Leaves are spread evenly; inner nodes sit in the middle of their children. Items are in
    // pre-order, so walking backwards visits children before their parents.
    leaves.forEach((it, i) => { it.y = 1 - (i + 0.5) / leaves.length; });
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const it = items[i];
      if (it.kids.length) it.y = it.kids.reduce((s, k) => s + k.y, 0) / it.kids.length;
      if (it.nd.hl && it.hl !== true) it.hl = it.nd.hl;
      if (it.hl && it.parent && it.parent.hl !== true) it.parent.hl = it.hl;
    }

    const wrap = h('div', { class: 'chart-wrap', style: 'max-width:560px' });
    box.appendChild(wrap);
    const twoLines = items.some((it) => it.d > 0 && it.nd.nText !== undefined);
    const chart = SL.Chart(wrap, {
      x: [0, 1],
      y: [0, 1],
      axes: false,
      height: Math.max(2, leaves.length) * (twoLines ? 46 : 36) + 16,
      margin: { top: 8, right: 4, bottom: 8, left: 4 },
      title: o.title || L('Baumdiagramm', 'Tree diagram')
    });
    const ux = 1 / (chart.px(1) - chart.px(0));
    const uy = 1 / (chart.py(0) - chart.py(1));
    const charW = (s) => String(s).length * 6.4 + 6;

    items.forEach((it) => {
      it.lines = [it.d ? it.nd.label : '', it.nd.nText].filter((s) => s !== undefined && s !== null && s !== '');
      it.hw = it.lines.length ? (Math.max(...it.lines.map(charW)) / 2) * ux : 5 * ux;
    });
    const pathW = o.paths ? (charW('0,000') + 6) * ux : 0;
    const lastHw = Math.max(...items.filter((it) => it.d === depth).map((it) => it.hw));
    const x0 = items[0].hw + 2 * ux;
    const x1 = 1 - pathW - lastHw - 2 * ux;
    items.forEach((it) => { it.x = depth ? x0 + ((x1 - x0) * it.d) / depth : 0.5; });

    // Branches with their probability on the outer side: above rising branches, below falling ones.
    items.forEach((it) => {
      const P = it.parent;
      if (!P) return;
      const a = [P.x + P.hw + 3 * ux, P.y];
      const b = [it.x - it.hw - 3 * ux, it.y];
      chart.line([a, b], { cls: it.hl === true ? 'c-theory' : it.hl ? 'c-emp' : 'c-muted' });
      const text = it.nd.pText !== undefined ? it.nd.pText : typeof it.nd.p === 'number' ? num(it.nd.p, 3) : '';
      if (!text) return;
      const X1 = chart.px(a[0]);
      const Y1 = chart.py(a[1]);
      const X2 = chart.px(b[0]);
      const Y2 = chart.py(b[1]);
      const len = Math.hypot(X2 - X1, Y2 - Y1) || 1;
      const side = Y2 > Y1 + 0.5 ? -1 : 1;
      const nx = (side * (Y2 - Y1)) / len;
      const ny = (-side * (X2 - X1)) / len;
      // Distance from the branch so that the label box does not touch it.
      const r = (charW(text) / 2) * Math.abs(nx) + 6 * Math.abs(ny) + 3;
      const X = (X1 + X2) / 2 + r * nx;
      const Y = (Y1 + Y2) / 2 + r * ny;
      chart.text((X - chart.px(0)) * ux, (chart.py(0) - Y) * uy, text, { anchor: 'middle' });
    });

    items.forEach((it) => {
      if (!it.lines.length) {
        chart.dots([[it.x, it.y]], { cls: 'c-muted', r: 4 });
        return;
      }
      const two = it.lines.length > 1;
      it.lines.forEach((line, k) => {
        const y = it.y + (two ? (k === 0 ? 7 : -7) * uy : 0);
        chart.text(it.x, y, line, { anchor: 'middle', cls: two && k === 0 ? 'tick' : 'row-label' });
      });
    });

    if (o.paths) {
      leaves.forEach((it) => {
        const t = it.nd.leafText !== undefined ? it.nd.leafText : Number.isFinite(it.prob) ? num(it.prob, 4) : '';
        if (t) chart.text(1 - pathW + 4 * ux, it.y, t, { anchor: 'start', cls: it.hl ? 'row-label' : 'chart-note' });
      });
    }
    if (o.legend) wrap.appendChild(SL.ui.legend(o.legend));
    return chart;
  }

  /*
   * Two-stage tree: first a[0] (probability p) or a[1], then b[0] (probability q[i]) or b[1].
   * n: total count shown at the root. hide: keys whose text becomes '?' ('p0', 'p01', 'n1', 'n10', …).
   * hl: { '00': true, '10': 'alt' } colours leaf paths. expand: [bool, bool] limits the second stage.
   */
  function tree2(s) {
    const hide = s.hide || [];
    const hl = s.hl || {};
    const show = (key, text) => (hide.includes(key) ? '?' : text);
    const count = (key, v) => (s.n === undefined ? undefined : show('n' + key, String(Math.round(v))));
    const first = [s.p, 1 - s.p];
    return {
      nText: s.n === undefined ? undefined : String(s.n),
      kids: [0, 1].map((i) => {
        const second = [s.q[i], 1 - s.q[i]];
        return {
          label: s.a[i],
          p: first[i],
          pText: show('p' + i, num(first[i], 3)),
          nText: count(String(i), s.n * first[i]),
          kids: s.expand && !s.expand[i] ? [] : [0, 1].map((j) => ({
            label: s.b[j],
            p: second[j],
            pText: show('p' + i + j, num(second[j], 3)),
            nText: count('' + i + j, s.n * first[i] * second[j]),
            hl: hl['' + i + j]
          }))
        };
      })
    };
  }

  const showTree = (spec, opts) => (el) => drawTree(el, spec, opts);

  // Icon array: one dot per case, filled row by row in the order of the groups.
  function iconArray(box, groups, opts) {
    const o = Object.assign({ cols: 40, maxWidth: 480 }, opts);
    const total = groups.reduce((s, g) => s + g.n, 0);
    const rows = Math.ceil(total / o.cols);
    const wrap = h('div', { class: 'chart-wrap', style: 'max-width:' + o.maxWidth + 'px' });
    box.appendChild(wrap);
    // SL.Chart falls back to 640 px when the container cannot be measured; use the same width here.
    const width = wrap.clientWidth > 0 ? wrap.clientWidth : 640;
    const cell = (width - 8) / o.cols;
    const chart = SL.Chart(wrap, {
      x: [0, o.cols],
      y: [0, rows],
      axes: false,
      height: Math.round(rows * cell) + 8,
      margin: { top: 4, right: 4, bottom: 4, left: 4 },
      title: o.title || L('Ein Punkt pro Fall', 'One dot per case')
    });
    let k = 0;
    groups.forEach((g) => {
      const pts = [];
      for (let i = 0; i < g.n; i += 1) {
        pts.push([(k % o.cols) + 0.5, rows - Math.floor(k / o.cols) - 0.5]);
        k += 1;
      }
      chart.dots(pts, { cls: g.cls, r: Math.max(1.5, cell * 0.36) });
    });
    wrap.appendChild(SL.ui.legend(groups.map((g) => ({ cls: g.cls, label: g.label + ': ' + g.n }))));
    return chart;
  }

  // ---------- Shared numbers and labels ----------

  // Orders (lessons 1 and 3): 60 % buys; buys are large with 0.3, sells with 0.2.
  const OP = 0.6;
  const OQ = [0.3, 0.2];
  const BUY = L('Kauf', 'buy');
  const SELL = L('Verkauf', 'sell');
  const LARGE = L('groß', 'large');
  const SMALL = L('klein', 'small');
  const P_BL = OP * OQ[0];
  const P_SL = (1 - OP) * OQ[1];
  const P_L = P_BL + P_SL;
  const P_SS = (1 - OP) * (1 - OQ[1]);
  const orders = (extra) => tree2(Object.assign({ a: [BUY, SELL], b: [LARGE, SMALL], p: OP, q: OQ }, extra));

  // Commute (lessons 2 and 3): sunny 80 % of days; on time with 0.9 when sunny, 0.5 when it rains.
  const SUN = L('Sonne', 'sun');
  const RAIN = L('Regen', 'rain');
  const ONTIME = L('pünktlich', 'on time');
  const LATE = L('zu spät', 'late');
  const P_ON = 0.8 * 0.9 + 0.2 * 0.5;
  const weather = (extra) => tree2(Object.assign({ a: [SUN, RAIN], b: [ONTIME, LATE], p: 0.8, q: [0.9, 0.5] }, extra));

  // ---------- Lesson 1 widgets ----------

  // Orders run through the tree one by one; the nodes count what happened.
  function orderTreeSim(el, api) {
    const target = 1000;
    const c = { n: 0, buy: 0, buyL: 0, sellL: 0 };
    const treeBox = h('div');
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const buy = api.rng.bernoulli(OP);
        const large = api.rng.bernoulli(buy ? OQ[0] : OQ[1]);
        c.n += 1;
        if (buy) c.buy += 1;
        if (large && buy) c.buyL += 1;
        if (large && !buy) c.sellL += 1;
      }
      draw();
      if (c.n >= target) api.done();
    }

    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Order', '1 order'), () => run(1)),
        SL.ui.button(L('100 Orders', '100 orders'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1000 Orders', '1000 orders'), () => run(1000))),
      treeBox, stats, goal);

    function draw() {
      clear(treeBox);
      const sells = c.n - c.buy;
      drawTree(treeBox, {
        nText: String(c.n),
        kids: [
          { label: BUY, p: OP, nText: String(c.buy), kids: [
            { label: LARGE, p: OQ[0], nText: String(c.buyL), hl: true },
            { label: SMALL, p: 1 - OQ[0], nText: String(c.buy - c.buyL) }] },
          { label: SELL, p: 1 - OP, nText: String(sells), kids: [
            { label: LARGE, p: OQ[1], nText: String(c.sellL), hl: true },
            { label: SMALL, p: 1 - OQ[1], nText: String(sells - c.sellL) }] }
        ]
      });
      const large = c.buyL + c.sellL;
      stats.textContent = c.n
        ? L(c.n + ' Orders; davon groß: ' + large + ' (' + pct(large / c.n, 1) + '); Rechnung: ' + pct(P_L, 0),
          c.n + ' orders; large: ' + large + ' (' + pct(large / c.n, 1) + '); calculated: ' + pct(P_L, 0))
        : L('Noch keine Order geschickt.', 'No orders sent yet.');
      goal.textContent = c.n < target
        ? L('Noch ' + (target - c.n) + ' Orders bis zum Ziel von ' + target + '.', (target - c.n) + ' more orders to reach the goal of ' + target + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // ---------- Lesson 1 ----------

  const BUS = 0.8 * 0.9 + 0.2 * 0.3;

  SL.registerCardLesson({
    id: 'w3-baum',
    area: AREA,
    level: 3,
    order: 1,
    title: L('Baumdiagramme', 'Tree diagrams'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du bist Market Maker und beobachtest die eingehenden Marktorders: 60 % davon sind Käufe, und von den Käufen sind 30 % groß.</p><p>Wie viele <strong>große Käufe</strong> erwartest du unter den nächsten 1000 Orders?</p>',
          '<p>You are a market maker watching the incoming market orders: 60% of them are buys, and 30% of the buys are large.</p><p>How many <strong>large buys</strong> do you expect among the next 1000 orders?</p>'),
        options: [
          { value: 180, label: L('etwa 180', 'about 180'), why: L('Ein guter Tipp. Wir prüfen ihn gleich Schritt für Schritt.', 'A good guess. We’ll check it step by step.') },
          { value: 300, label: L('etwa 300', 'about 300'), why: L('Das wären 30 % von allen 1000 Orders. Gelten die 30 % für alle Orders?', 'That would be 30% of all 1000 orders. Do the 30% apply to all orders?') },
          { value: 900, label: L('etwa 900', 'about 900'), why: L('Das wären 60 % + 30 % = 90 %. Prozentsätze einfach zu addieren passt hier nicht, wie du gleich siehst.', 'That would be 60% + 30% = 90%. Simply adding percentages doesn’t work here, as you’ll see shortly.') }
        ],
        layout: 'grid',
        explain: L('Wir gehen Stufe für Stufe vor: erst die Richtung, dann die Größe.', 'We go one stage at a time: first the direction, then the size.')
      },
      {
        type: 'number',
        body: L('<p>Ein Bild hilft: Links stehen alle 1000 Orders. Sie verzweigen nach der Richtung, an den Ästen stehen die Anteile.</p><p>Wie viele der 1000 Orders sind <strong>Käufe</strong>?</p>',
          '<p>A picture helps: on the left are all 1000 orders. They branch by direction, with the shares written on the branches.</p><p>How many of the 1000 orders are <strong>buys</strong>?</p>'),
        widget: showTree(orders({ n: 1000, expand: [false, false], hide: ['n0', 'n1'] })),
        answer: 600,
        tol: COUNT,
        percentHint: false,
        mistakes: [{ value: 0.6, message: L('Das ist der Anteil. Gefragt ist die Anzahl der Käufe.', 'That is the share. The question asks for the number of buys.') }],
        explain: L(T`<p>\(0{,}6 \cdot 1000 = 600\) Käufe – und damit 400 Verkäufe.</p>`, T`<p>\(0.6 \cdot 1000 = 600\) buys – and so 400 sells.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Jetzt verzweigen die 600 Käufe nach ihrer Größe. Wie viele davon sind <strong>groß</strong>?</p>', '<p>Now the 600 buys branch by size. How many of them are <strong>large</strong>?</p>'),
        widget: showTree(orders({ n: 1000, expand: [true, false], hide: ['n00', 'n01'] })),
        answer: 180,
        tol: COUNT,
        percentHint: false,
        mistakes: [{ value: 300, message: L('Das sind 30 % von allen 1000 Orders. Die 30 % gelten aber nur für die Käufe.', 'That is 30% of all 1000 orders. But the 30% only apply to the buys.') }],
        scaffold: {
          body: L('<p>Worauf beziehen sich die 30 %?</p>', '<p>What do the 30% refer to?</p>'),
          options: [
            { value: 'buys', label: L('auf die 600 Käufe', 'the 600 buys') },
            { value: 'all', label: L('auf alle 1000 Orders', 'all 1000 orders'), why: L('Schau, wo der Ast mit 0,3 beginnt: am Knoten „Kauf“.', 'Look where the branch with 0.3 starts: at the “buy” node.') }
          ],
          answer: 'buys',
          explain: L('Genau: 30 % von 600.', 'Exactly: 30% of 600.')
        },
        explain: L(T`<p>\(0{,}3 \cdot 600 = 180\) große Käufe. Vergleiche mit deinem Tipp vom Anfang.</p>`, T`<p>\(0.3 \cdot 600 = 180\) large buys. Compare with your guess from the start.</p>`)
      },
      {
        type: 'info',
        title: L('Das Baumdiagramm', 'The tree diagram'),
        body: L(T`<p>Vollständig sieht das so aus. So ein Bild heißt <strong>Baumdiagramm</strong>: Jede Stufe des Zufalls ist eine Verzweigung. An den Ästen stehen Wahrscheinlichkeiten, an den Knoten Anzahlen.</p><p>Die Äste der zweiten Stufe sind <strong>bedingte</strong> Wahrscheinlichkeiten: Die 0,3 hinter „Kauf“ ist \(P(\text{groß} \mid \text{Kauf})\).</p>`,
          T`<p>Complete, it looks like this. Such a picture is called a <strong>tree diagram</strong>: each stage of chance is a fork. The branches carry probabilities, the nodes carry counts.</p><p>The branches of the second stage are <strong>conditional</strong> probabilities: the 0.3 after “buy” is \(P(\text{large} \mid \text{buy})\).</p>`),
        widget: showTree(orders({ n: 1000 }))
      },
      {
        type: 'choice',
        body: L('<p>Jetzt ohne Anzahlen, nur mit Wahrscheinlichkeiten: Welche Zahl gehört an den Ast von „Kauf“ nach „klein“?</p>', '<p>Now without counts, only probabilities: which number belongs on the branch from “buy” to “small”?</p>'),
        widget: showTree(orders({ hide: ['p01'] })),
        options: [
          { value: 0.7, label: T`\(${tex(0.7)}\)` },
          { value: 0.3, label: T`\(${tex(0.3)}\)`, why: L('0,3 steht schon am Ast nach „groß“. Jeder Kauf ist entweder groß oder klein.', '0.3 is already on the branch to “large”. Every buy is either large or small.') },
          { value: 0.4, label: T`\(${tex(0.4)}\)`, why: L('0,4 ist der Anteil der Verkäufe – mit der Größe der Käufe hat er nichts zu tun.', '0.4 is the share of sells – it has nothing to do with the size of the buys.') }
        ],
        answer: 0.7,
        layout: 'grid',
        explain: L(T`<p>Die Äste, die von einem Knoten ausgehen, ergeben zusammen 1: \(1 - 0{,}3 = 0{,}7\). Das passt: 420 der 600 Käufe sind klein.</p>`,
          T`<p>The branches leaving one node add up to 1: \(1 - 0.3 = 0.7\). It fits: 420 of the 600 buys are small.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich ist eine zufällige Order ein <strong>großer Kauf</strong>? Rechne nur mit den Ästen.</p>', '<p>How likely is a random order to be a <strong>large buy</strong>? Work only with the branches.</p>'),
        widget: showTree(orders({ hl: { '00': true } })),
        answer: P_BL,
        mistakes: [
          { value: OP + OQ[0], message: L('Entlang eines Pfads wird nicht addiert: Es sind 30 % <em>von</em> 60 %.', 'You don’t add along a path: it is 30% <em>of</em> 60%.') },
          { value: OQ[0], message: L(T`Das ist \(P(\text{groß} \mid \text{Kauf})\), der Anteil unter den Käufen. Gefragt ist der Anteil unter allen Orders.`, T`That is \(P(\text{large} \mid \text{buy})\), the share among the buys. The question asks for the share among all orders.`) },
          { value: 180, message: L('Gefragt ist eine Wahrscheinlichkeit, keine Anzahl.', 'The question asks for a probability, not a count.') }
        ],
        scaffold: {
          body: L('<p>30 % von 60 % – wie rechnest du das?</p>', '<p>30% of 60% – how do you calculate that?</p>'),
          options: [
            { value: 'times', label: T`\(${tex(0.3)} \cdot ${tex(0.6)}\)` },
            { value: 'plus', label: T`\(${tex(0.3)} + ${tex(0.6)}\)`, why: L('„Von“ heißt mal, nicht plus.', '“Of” means times, not plus.') },
            { value: 'minus', label: T`\(${tex(0.6)} - ${tex(0.3)}\)`, why: L('„Von“ heißt mal.', '“Of” means times.') }
          ],
          answer: 'times',
          explain: L('Genau: „30 % von“ heißt „mal 0,3“.', 'Exactly: “30% of” means “times 0.3”.')
        },
        explain: L(T`<p>\(0{,}6 \cdot 0{,}3 = ${tex(P_BL)}\) – genau 180 von 1000.</p><p><strong>Pfadregel:</strong> Entlang eines Pfads werden die Wahrscheinlichkeiten <strong>multipliziert</strong>. Das ist die Multiplikationsregel aus Level 2: \(P(\text{Kauf} \cap \text{groß}) = P(\text{Kauf}) \cdot P(\text{groß} \mid \text{Kauf})\).</p>`,
          T`<p>\(0.6 \cdot 0.3 = ${tex(P_BL)}\) – exactly 180 of 1000.</p><p><strong>Path rule:</strong> along a path, the probabilities are <strong>multiplied</strong>. This is the multiplication rule from level 2: \(P(\text{buy} \cap \text{large}) = P(\text{buy}) \cdot P(\text{large} \mid \text{buy})\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich ist ein <strong>kleiner Verkauf</strong>? Ein Ast fehlt im Bild – ergänze ihn zuerst.</p>', '<p>How likely is a <strong>small sell</strong>? One branch is missing from the picture – fill it in first.</p>'),
        widget: showTree(orders({ hide: ['p11'], hl: { '11': true } })),
        answer: P_SS,
        hint: L('Jeder Verkauf ist groß oder klein.', 'Every sell is large or small.'),
        mistakes: [
          { value: P_SL, message: L('Das ist der große Verkauf. Der Ast nach „klein“ trägt 1 − 0,2 = 0,8.', 'That is the large sell. The branch to “small” carries 1 − 0.2 = 0.8.') },
          { value: 1 - OQ[1], message: L('Das ist nur der zweite Ast. Multipliziere mit dem Ast davor.', 'That is only the second branch. Multiply by the branch before it.') },
          { value: (1 - OP) + (1 - OQ[1]), message: L('Entlang des Pfads wird multipliziert, nicht addiert.', 'Along the path you multiply, not add.') }
        ],
        explain: L(T`<p>\(0{,}4 \cdot (1 - 0{,}2) = 0{,}4 \cdot 0{,}8 = ${tex(P_SS)}\) – passend zu 320 von 1000.</p>`, T`<p>\(0.4 \cdot (1 - 0.2) = 0.4 \cdot 0.8 = ${tex(P_SS)}\) – matching 320 of 1000.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich ist eine <strong>große</strong> Order – egal, ob Kauf oder Verkauf? Rechts stehen jetzt die Wahrscheinlichkeiten der ganzen Pfade.</p>', '<p>How likely is a <strong>large</strong> order – whether buy or sell? On the right you now see the probabilities of the whole paths.</p>'),
        widget: showTree(orders({ hl: { '00': true, '10': true } }), { paths: true }),
        answer: P_L,
        mistakes: [
          { value: OQ[0] + OQ[1], message: L('0,3 + 0,2 addiert Äste, nicht Pfade. Jeder Pfad muss zuerst multipliziert werden.', '0.3 + 0.2 adds branches, not paths. Each path has to be multiplied first.') },
          { value: (OQ[0] + OQ[1]) / 2, message: L('Der Mittelwert von 0,3 und 0,2 übersieht, dass es mehr Käufe als Verkäufe gibt.', 'The average of 0.3 and 0.2 ignores that there are more buys than sells.') },
          { value: P_BL, message: L('Das ist nur der Pfad über „Kauf“. Große Verkäufe zählen auch.', 'That is only the path through “buy”. Large sells count too.') }
        ],
        scaffold: {
          body: L('<p>Auf wie vielen Pfaden landet man bei „groß“?</p>', '<p>On how many paths do you end up at “large”?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 4, label: '4' }],
          answer: 2,
          explain: L('Zwei: über „Kauf“ und über „Verkauf“.', 'Two: through “buy” and through “sell”.')
        },
        explain: L(T`<p>\(${tex(P_BL)} + ${tex(P_SL)} = ${tex(P_L)}\) – also 260 von 1000.</p><p><strong>Summenregel:</strong> Führen mehrere Pfade zum Ziel, werden ihre Wahrscheinlichkeiten <strong>addiert</strong>. Das ist erlaubt, weil sich die Pfade ausschließen: Eine Order ist nie zugleich Kauf und Verkauf.</p>`,
          T`<p>\(${tex(P_BL)} + ${tex(P_SL)} = ${tex(P_L)}\) – so 260 of 1000.</p><p><strong>Sum rule:</strong> if several paths lead to the goal, their probabilities are <strong>added</strong>. This is allowed because the paths exclude each other: an order is never both a buy and a sell.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe beide Regeln mit einer Simulation: Jede Order wird zufällig Kauf (60 %) oder Verkauf und danach zufällig groß oder klein – mit den Wahrscheinlichkeiten an den Ästen. Schicke mindestens 1000 Orders durch den Baum.</p>',
          '<p>Check both rules with a simulation: each order randomly becomes a buy (60%) or a sell, and then randomly large or small – with the probabilities on the branches. Send at least 1000 orders through the tree.</p>'),
        widget: orderTreeSim,
        explain: L('Die Anzahlen an den Knoten wachsen ungefähr im Verhältnis der Äste – wie in der Rechnung mit 1000 Orders.', 'The counts at the nodes grow roughly in proportion to the branches – as in the calculation with 1000 orders.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Jede Order ist mit Wahrscheinlichkeit 0,6 ein Kauf, sonst ein Verkauf; danach ist ein Kauf mit 0,3 groß, ein Verkauf mit 0,2.',
          'Simulation: each order is a buy with probability 0.6, otherwise a sell; then a buy is large with probability 0.3, a sell with 0.2.'),
        body: L('<p>Welcher Anteil deiner simulierten Orders war <strong>groß</strong>?</p>', '<p>What share of your simulated orders was <strong>large</strong>?</p>'),
        options: [
          { value: 18, label: L('etwa 18 %', 'about 18%'), why: L('Das sind nur die großen Käufe. Zähle die großen Verkäufe dazu.', 'Those are only the large buys. Add the large sells.') },
          { value: 26, label: L('etwa 26 %', 'about 26%') },
          { value: 50, label: L('etwa 50 %', 'about 50%'), why: L('Schau auf die beiden Knoten „groß“ und teile durch die Gesamtzahl.', 'Look at the two “large” nodes and divide by the total.') }
        ],
        answer: 26,
        layout: 'grid',
        explain: L('Nahe bei 26 %, wie mit Pfad- und Summenregel berechnet. Ein einzelner Durchgang weicht etwas ab; mit mehr Orders wird die Abweichung kleiner.', 'Close to 26%, as calculated with the path and sum rules. A single run deviates a little; with more orders the deviation gets smaller.')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Dein Bus ist mit Wahrscheinlichkeit 0,8 pünktlich. Ist er pünktlich, erreichst du deinen Zug mit Wahrscheinlichkeit 0,9; ist er verspätet, nur mit 0,3. Wie wahrscheinlich erreichst du den Zug?</p>',
          '<p>Your bus is on time with probability 0.8. If it is on time, you catch your train with probability 0.9; if it is late, only with 0.3. How likely are you to catch the train?</p>'),
        answer: BUS,
        mistakes: [
          { value: 0.8 * 0.9, message: L('Das ist nur der Pfad über den pünktlichen Bus. Auch mit verspätetem Bus kannst du den Zug erreichen.', 'That is only the path through the punctual bus. You can also catch the train when the bus is late.') },
          { value: 0.6, message: L('Der Mittelwert von 0,9 und 0,3 übersieht, dass der Bus meistens pünktlich ist.', 'The average of 0.9 and 0.3 ignores that the bus is usually on time.') },
          { value: 1.2, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') }
        ],
        explain: L(T`<p>Zwei Pfade führen zum Zug: \(0{,}8 \cdot 0{,}9 + 0{,}2 \cdot 0{,}3 = 0{,}72 + 0{,}06 = ${tex(BUS)}\).</p>`,
          T`<p>Two paths lead to the train: \(0.8 \cdot 0.9 + 0.2 \cdot 0.3 = 0.72 + 0.06 = ${tex(BUS)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einer Schale liegen 2 rote und 3 blaue Kugeln. Du ziehst zweimal ohne Zurücklegen. Wie wahrscheinlich ziehst du <strong>eine rote und eine blaue</strong> Kugel – egal in welcher Reihenfolge?</p>',
          '<p>A bowl holds 2 red and 3 blue balls. You draw twice without replacement. How likely are you to get <strong>one red and one blue</strong> ball – in either order?</p>'),
        answer: 0.6,
        answerText: L('12/20 = 0,6', '12/20 = 0.6'),
        mistakes: [
          { value: 0.3, message: L('Das ist nur eine Reihenfolge. „Erst blau, dann rot“ ist ein zweiter Pfad.', 'That is only one order. “First blue, then red” is a second path.') },
          { value: 0.48, message: L('Das wäre mit Zurücklegen. Nach dem ersten Zug liegen nur noch 4 Kugeln in der Schale.', 'That would be with replacement. After the first draw only 4 balls are left in the bowl.') }
        ],
        explain: L(T`<p>Pfad rot–blau: \(\tfrac25 \cdot \tfrac34 = \tfrac{6}{20}\). Pfad blau–rot: \(\tfrac35 \cdot \tfrac24 = \tfrac{6}{20}\). Zusammen \(\tfrac{12}{20} = 0{,}6\).</p>`,
          T`<p>Path red–blue: \(\tfrac25 \cdot \tfrac34 = \tfrac{6}{20}\). Path blue–red: \(\tfrac35 \cdot \tfrac24 = \tfrac{6}{20}\). Together \(\tfrac{12}{20} = 0.6\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2 widgets ----------

  // The share of rainy days moves P(on time) along the line between 0.9 and 0.5.
  function weightWidget(el) {
    const box = h('div', { class: 'chart-wrap', style: 'max-width:560px' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Anteil der Regentage', 'Share of rainy days'), min: 0, max: 1, step: 0.05, value: 0.2, format: (v) => pct(v, 0), onInput: () => draw() });
    el.append(s.el, box, out);

    function draw() {
      const r = s.value;
      const total = (1 - r) * 0.9 + r * 0.5;
      clear(box);
      SL.Chart(box, {
        x: [0, 1],
        y: [0.4, 1],
        height: 200,
        xLabel: L('Anteil der Regentage', 'Share of rainy days'),
        xTicks: [0, 0.25, 0.5, 0.75, 1],
        yTicks: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1],
        xFormat: (v) => pct(v, 0),
        yFormat: (v) => pct(v, 0)
      })
        .hline(0.9, { cls: 'c-alt', label: L('Sonne: 90 %', 'sun: 90%') })
        .hline(0.5, { cls: 'c-emp' })
        .text(0.02, 0.455, L('Regen: 50 %', 'rain: 50%'))
        .line([[0, 0.9], [1, 0.5]], { cls: 'c-muted' })
        .dots([[r, total]], { cls: 'c-theory', r: 6 });
      out.textContent = L('P(pünktlich) = ' + num(1 - r, 2) + ' · 0,9 + ' + num(r, 2) + ' · 0,5 = ' + num(total, 3),
        'P(on time) = ' + num(1 - r, 2) + ' · 0.9 + ' + num(r, 2) + ' · 0.5 = ' + num(total, 3));
    }
    draw();
  }

  // ---------- Lesson 2 ----------

  const CALM = L('ruhig', 'calm');
  const BUSY = L('hektisch', 'busy');
  const FILL = L('Fill', 'fill');
  const NOFILL = L('kein Fill', 'no fill');
  const P_FILL = 0.75 * 0.2 + 0.25 * 0.6;
  const TYPES = [[L('Privat', 'retail'), 0.5, 0.1], [L('Fonds', 'funds'), 0.3, 0.5], ['HFT', 0.2, 0.2]];
  const P_TYPES = TYPES.reduce((s, t) => s + t[1] * t[2], 0);
  const typesTree = { kids: TYPES.map(([label, p, q]) => ({ label, p, kids: [{ label: LARGE, p: q, hl: true }, { label: SMALL, p: 1 - q }] })) };
  const P_DEFECT = 0.6 * 0.02 + 0.4 * 0.05;
  const P_FLAG = 0.3 * 0.95 + 0.7 * 0.02;

  SL.registerCardLesson({
    id: 'w3-total',
    area: AREA,
    level: 3,
    order: 2,
    title: L('Die totale Wahrscheinlichkeit', 'The law of total probability'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Bei Sonne kommst du in 90 % der Fälle pünktlich zur Arbeit, bei Regen nur in 50 %. Es regnet an 20 % der Tage.</p><p>Wie oft kommst du <strong>insgesamt</strong> pünktlich?</p>',
          '<p>When it is sunny you get to work on time 90% of the time, when it rains only 50% of the time. It rains on 20% of days.</p><p>How often are you on time <strong>overall</strong>?</p>'),
        options: [
          { value: 'mid', label: L('etwa 70 % – genau dazwischen', 'about 70% – exactly in between'), why: L('Das wäre richtig, wenn es an der Hälfte der Tage regnete.', 'That would be right if it rained on half of all days.') },
          { value: 'sun', label: L('näher an 90 %', 'closer to 90%'), why: L('Gutes Gespür: Die meisten Tage sind Sonnentage.', 'Good instinct: most days are sunny.') },
          { value: 'rain', label: L('näher an 50 %', 'closer to 50%'), why: L('Regentage sind selten. Sie ziehen den Wert nur ein wenig nach unten.', 'Rainy days are rare. They pull the value down only a little.') }
        ],
        explain: L('Wir zählen es mit 100 Tagen genau aus.', 'Let’s count it exactly with 100 days.')
      },
      {
        type: 'number',
        body: L('<p>Stell dir 100 Tage vor: 80 mit Sonne, 20 mit Regen. An wie vielen der <strong>Regentage</strong> kommst du pünktlich?</p>', '<p>Picture 100 days: 80 sunny, 20 rainy. On how many of the <strong>rainy days</strong> are you on time?</p>'),
        widget: showTree(weather({ n: 100, hide: ['n00', 'n01', 'n10', 'n11'] })),
        answer: 10,
        tol: COUNT,
        percentHint: false,
        mistakes: [{ value: 50, message: L('Das sind 50 % von 100 Tagen. Die 50 % gelten aber nur für die 20 Regentage.', 'That is 50% of 100 days. But the 50% only apply to the 20 rainy days.') }],
        explain: L(T`<p>Die Hälfte von 20: \(0{,}5 \cdot 20 = 10\) Tage.</p>`, T`<p>Half of 20: \(0.5 \cdot 20 = 10\) days.</p>`)
      },
      {
        type: 'number',
        body: L('<p>An wie vielen der 100 Tage kommst du <strong>insgesamt</strong> pünktlich?</p>', '<p>On how many of the 100 days are you on time <strong>overall</strong>?</p>'),
        widget: showTree(weather({ n: 100, hide: ['n00', 'n01'], hl: { '00': true, '10': true } })),
        answer: 82,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 70, message: L('Das ist der einfache Mittelwert von 90 und 50. Sonnentage sind aber viermal so häufig wie Regentage.', 'That is the simple average of 90 and 50. But sunny days are four times as common as rainy days.') },
          { value: 72, message: L('Das sind nur die Sonnentage. Die 10 pünktlichen Regentage fehlen.', 'Those are only the sunny days. The 10 rainy days on which you are on time are missing.') },
          { value: 140, message: L('90 und 50 sind Prozentsätze verschiedener Gruppen – sie lassen sich nicht einfach addieren.', '90 and 50 are percentages of different groups – they can’t simply be added.') }
        ],
        scaffold: {
          body: L('<p>An wie vielen der 80 Sonnentage kommst du pünktlich?</p>', '<p>On how many of the 80 sunny days are you on time?</p>'),
          options: [
            { value: 72, label: '72' },
            { value: 90, label: '90', why: L('Es sind 90 % von 80, nicht von 100.', 'It is 90% of 80, not of 100.') },
            { value: 80, label: '80', why: L('Auch bei Sonne bist du nicht immer pünktlich.', 'Even when it is sunny you are not always on time.') }
          ],
          answer: 72,
          explain: L(T`\(0{,}9 \cdot 80 = 72\).`, T`\(0.9 \cdot 80 = 72\).`)
        },
        explain: L(T`<p>\(72 + 10 = 82\) Tage, also 82 %. Vergleiche mit deiner Vorhersage.</p>`, T`<p>\(72 + 10 = 82\) days, so 82%. Compare with your prediction.</p>`)
      },
      {
        type: 'info',
        title: L('Die totale Wahrscheinlichkeit', 'The law of total probability'),
        body: L(T`<p>Du hast „pünktlich“ in zwei Fälle zerlegt – Sonne oder Regen – und die beiden Pfade addiert. Mit \(A\) = Sonne und \(B\) = pünktlich:</p>\[\begin{aligned} P(B) &= P(A) \cdot P(B \mid A) \\ &\quad + P(\bar A) \cdot P(B \mid \bar A) \end{aligned}\]<p>Hier: \(0{,}8 \cdot 0{,}9 + 0{,}2 \cdot 0{,}5 = ${tex(P_ON)}\). Das ist der <strong>Satz von der totalen Wahrscheinlichkeit</strong> – die Summenregel im Baum.</p>`,
          T`<p>You split “on time” into two cases – sun or rain – and added the two paths. With \(A\) = sun and \(B\) = on time:</p>\[\begin{aligned} P(B) &= P(A) \cdot P(B \mid A) \\ &\quad + P(\bar A) \cdot P(B \mid \bar A) \end{aligned}\]<p>Here: \(0.8 \cdot 0.9 + 0.2 \cdot 0.5 = ${tex(P_ON)}\). This is the <strong>law of total probability</strong> – the sum rule in the tree.</p>`),
        widget: showTree(weather({ hl: { '00': true, '10': true } }), { paths: true })
      },
      {
        type: 'choice',
        given: L('Bei Sonne kommst du zu 90 % pünktlich zur Arbeit, bei Regen zu 50 %; es regnet an 20 % der Tage.',
          'When it is sunny you get to work on time 90% of the time, when it rains 50% of the time; it rains on 20% of days.'),
        body: L('<p>Der einfache Mittelwert von 90 % und 50 % ist 70 %. Wann wäre <strong>er</strong> die richtige Antwort?</p>', '<p>The simple average of 90% and 50% is 70%. When would <strong>it</strong> be the right answer?</p>'),
        options: [
          { value: 'half', label: L('Wenn es an der Hälfte der Tage regnet', 'If it rains on half of all days') },
          { value: 'never', label: L('Wenn es nie regnet', 'If it never rains'), why: L('Dann kämst du in 90 % der Fälle pünktlich – der Regenwert spielt keine Rolle mehr.', 'Then you would be on time 90% of the time – the rain value would no longer matter.') },
          { value: 'always', label: L('Immer – Mittelwert ist Mittelwert', 'Always – an average is an average'), why: L('Dann käme 70 % heraus und nicht 82 %. Häufige Fälle zählen stärker.', 'Then the answer would be 70%, not 82%. Common cases count more.') }
        ],
        answer: 'half',
        explain: L(T`<p>Mit \(P(\text{Regen}) = 0{,}5\): \(0{,}5 \cdot 0{,}9 + 0{,}5 \cdot 0{,}5 = 0{,}7\). Allgemein ist die totale Wahrscheinlichkeit ein <strong>gewichteter Mittelwert</strong>: Jeder Fall zählt mit seiner Wahrscheinlichkeit.</p>`,
          T`<p>With \(P(\text{rain}) = 0.5\): \(0.5 \cdot 0.9 + 0.5 \cdot 0.5 = 0.7\). In general, the total probability is a <strong>weighted average</strong>: each case counts with its probability.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Verschiebe den Anteil der Regentage. Der Punkt zeigt \(P(\text{pünktlich})\). Wo kann er überhaupt landen?</p>`, T`<p>Move the share of rainy days. The dot shows \(P(\text{on time})\). Where can it end up at all?</p>`),
        widget: weightWidget,
        options: [
          { value: 'between', label: L('Immer zwischen 50 % und 90 %', 'Always between 50% and 90%') },
          { value: 'above', label: L('Auch über 90 %, wenn es selten regnet', 'Also above 90%, if it rarely rains'), why: L('Selbst ganz ohne Regen sind es genau 90 % – mehr geht nicht.', 'Even with no rain at all it is exactly 90% – it can’t go higher.') },
          { value: 'below', label: L('Auch unter 50 %, wenn es oft regnet', 'Also below 50%, if it often rains'), why: L('Selbst wenn es immer regnet, sind es 50 % – nie weniger.', 'Even if it always rains it is 50% – never less.') }
        ],
        answer: 'between',
        explain: L('<p>Ein gewichteter Mittelwert liegt immer zwischen dem kleinsten und dem größten Wert. Das ist eine schnelle Probe für jede Rechnung mit der totalen Wahrscheinlichkeit.</p>',
          '<p>A weighted average always lies between the smallest and the largest value. That is a quick check for every calculation with the law of total probability.</p>')
      },
      {
        type: 'number',
        body: L('<p>Du stellst als Market Maker eine Quote ins Orderbuch. In ruhigen Phasen wird sie mit Wahrscheinlichkeit 0,2 gefüllt (jemand handelt gegen sie), in hektischen mit 0,6. Der Markt ist 25 % der Zeit hektisch. Wie wahrscheinlich wird deine Quote gefüllt?</p>',
          '<p>As a market maker you place a quote in the order book. In calm phases it gets filled (someone trades against it) with probability 0.2, in busy phases with 0.6. The market is busy 25% of the time. How likely is your quote to be filled?</p>'),
        widget: showTree(tree2({ a: [CALM, BUSY], b: [FILL, NOFILL], p: 0.75, q: [0.2, 0.6] })),
        answer: P_FILL,
        mistakes: [
          { value: 0.4, message: L('Der einfache Mittelwert von 0,2 und 0,6 übersieht, dass ruhige Phasen dreimal so häufig sind.', 'The simple average of 0.2 and 0.6 ignores that calm phases are three times as common.') },
          { value: 0.8, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') },
          { value: 0.15, message: L('Das ist nur ein Pfad. Beide Phasen können zu einem Fill führen.', 'That is only one path. Both phases can lead to a fill.') }
        ],
        explain: L(T`<p>\(0{,}75 \cdot 0{,}2 + 0{,}25 \cdot 0{,}6 = 0{,}15 + 0{,}15 = ${tex(P_FILL)}\). Plausibel: zwischen 20 % und 60 %, näher an den häufigen ruhigen Phasen.</p>`,
          T`<p>\(0.75 \cdot 0.2 + 0.25 \cdot 0.6 = 0.15 + 0.15 = ${tex(P_FILL)}\). Plausible: between 20% and 60%, closer to the common calm phases.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Orders kommen von drei Typen von Händlern: 50 % von Privatanlegern, 30 % von Fonds, 20 % von Hochfrequenzhändlern (HFT). Groß sind 10 % der Privat-Orders, 50 % der Fonds-Orders und 20 % der HFT-Orders. Wie wahrscheinlich ist eine Order groß?</p>',
          '<p>Orders come from three types of traders: 50% from retail investors, 30% from funds, 20% from high-frequency traders (HFT). 10% of retail orders, 50% of fund orders and 20% of HFT orders are large. How likely is an order to be large?</p>'),
        widget: showTree(typesTree),
        answer: P_TYPES,
        mistakes: [
          { value: (0.1 + 0.5 + 0.2) / 3, message: L('Der einfache Mittelwert übersieht, wie häufig die drei Typen sind.', 'The simple average ignores how common the three types are.') },
          { value: 0.8, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') },
          { value: 0.15, message: L('Das ist nur der Pfad über die Fonds.', 'That is only the path through the funds.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist eine große Order <strong>von einem Fonds</strong>?</p>', '<p>How likely is a large order <strong>from a fund</strong>?</p>'),
          options: [
            { value: 'a', label: T`\(${tex(0.15)}\)` },
            { value: 'b', label: T`\(${tex(0.5)}\)`, why: L('Das ist nur der Ast. Multipliziere mit dem Anteil der Fonds.', 'That is only the branch. Multiply by the share of funds.') },
            { value: 'c', label: T`\(${tex(0.8)}\)`, why: L('0,3 + 0,5: Entlang eines Pfads wird multipliziert.', '0.3 + 0.5: along a path you multiply.') }
          ],
          answer: 'a',
          explain: L(T`\(0{,}3 \cdot 0{,}5 = 0{,}15\). Rechne die beiden anderen Pfade genauso.`, T`\(0.3 \cdot 0.5 = 0.15\). Work out the other two paths the same way.`)
        },
        explain: L(T`<p>\(0{,}5 \cdot 0{,}1 + 0{,}3 \cdot 0{,}5 + 0{,}2 \cdot 0{,}2 = 0{,}05 + 0{,}15 + 0{,}04 = ${tex(P_TYPES)}\). Die Regel funktioniert mit beliebig vielen Fällen.</p>`,
          T`<p>\(0.5 \cdot 0.1 + 0.3 \cdot 0.5 + 0.2 \cdot 0.2 = 0.05 + 0.15 + 0.04 = ${tex(P_TYPES)}\). The rule works with any number of cases.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Die totale Wahrscheinlichkeit braucht Fälle, die sich <strong>gegenseitig ausschließen</strong> und zusammen <strong>alles abdecken</strong>. Welche Einteilung der Handelstage passt?</p>',
          '<p>The law of total probability needs cases that <strong>exclude each other</strong> and together <strong>cover everything</strong>. Which way of splitting trading days works?</p>'),
        options: [
          { value: 'ok', label: L('Kurs gestiegen / gefallen / unverändert', 'price rose / fell / unchanged') },
          { value: 'gap', label: L('Kurs gestiegen / Kurs gefallen', 'price rose / price fell'), why: L('Tage mit unverändertem Kurs fallen durchs Raster – die Fälle decken nicht alles ab.', 'Days with an unchanged price slip through – the cases don’t cover everything.') },
          { value: 'overlap', label: L('Kurs gestiegen / hohes Volumen', 'price rose / high volume'), why: L('Ein Tag kann beides sein – die Fälle überlappen, und solche Tage würden doppelt gezählt.', 'A day can be both – the cases overlap, and such days would be counted twice.') }
        ],
        answer: 'ok',
        explain: L('<p>Nur dann liegt jeder Tag auf genau einem Pfad: Die Summe zählt nichts doppelt und lässt nichts aus.</p>', '<p>Only then does every day lie on exactly one path: the sum counts nothing twice and leaves nothing out.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Maschine A stellt 60 % aller Teile her, davon sind 2 % defekt. Maschine B stellt den Rest her, davon sind 5 % defekt. Welcher Anteil aller Teile ist defekt?</p>',
          '<p>Machine A makes 60% of all parts, 2% of which are faulty. Machine B makes the rest, 5% of which are faulty. What share of all parts is faulty?</p>'),
        answer: P_DEFECT,
        mistakes: [
          { value: 0.035, message: L('Der einfache Mittelwert übersieht, dass A mehr Teile herstellt als B.', 'The simple average ignores that A makes more parts than B.') },
          { value: 0.07, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') },
          { value: 0.012, message: L('Das ist nur der Pfad über Maschine A.', 'That is only the path through machine A.') }
        ],
        explain: L(T`<p>\(0{,}6 \cdot 0{,}02 + 0{,}4 \cdot 0{,}05 = 0{,}012 + 0{,}020 = ${tex(P_DEFECT)}\), also 3,2 %.</p>`,
          T`<p>\(0.6 \cdot 0.02 + 0.4 \cdot 0.05 = 0.012 + 0.020 = ${tex(P_DEFECT)}\), so 3.2%.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>30 % aller E-Mails sind Spam. Ein Filter markiert 95 % der Spam-Mails, aber auch 2 % der normalen Mails. Welcher Anteil aller Mails wird markiert?</p>',
          '<p>30% of all emails are spam. A filter flags 95% of spam emails, but also 2% of normal emails. What share of all emails gets flagged?</p>'),
        answer: P_FLAG,
        mistakes: [
          { value: 0.285, message: L('Das ist nur der Spam-Pfad. Auch normale Mails werden manchmal markiert.', 'That is only the spam path. Normal emails sometimes get flagged too.') },
          { value: 0.485, message: L('Der einfache Mittelwert übersieht, dass die meisten Mails kein Spam sind.', 'The simple average ignores that most emails are not spam.') },
          { value: 0.97, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') }
        ],
        explain: L(T`<p>\(0{,}3 \cdot 0{,}95 + 0{,}7 \cdot 0{,}02 = 0{,}285 + 0{,}014 = ${tex(P_FLAG)}\).</p><p>In der nächsten Lektion drehst du die Frage um: Wie wahrscheinlich ist eine markierte Mail wirklich Spam?</p>`,
          T`<p>\(0.3 \cdot 0.95 + 0.7 \cdot 0.02 = 0.285 + 0.014 = ${tex(P_FLAG)}\).</p><p>In the next lesson you turn the question around: how likely is a flagged email really spam?</p>`)
      }
    ]
  });

  // ---------- Lesson 3 widgets ----------

  // Sliders for the three probabilities of the order tree; 1000 orders keep every count an integer.
  function bayesExplorer(el) {
    const st = { p: OP, a: OQ[0], b: OQ[1] };
    const treeBox = h('div');
    const out = h('p', { class: 'sim-stats' });
    const control = (label, key, min, max, step) => SL.ui.slider({
      label, min, max, step, value: st[key], format: (v) => num(v, 2),
      onInput: (v) => { st[key] = v; draw(); }
    }).el;
    el.append(h('div', { class: 'controls' },
      control(L('P(Kauf)', 'P(buy)'), 'p', 0.1, 0.9, 0.1),
      // Minimum 0.05: with both at 0 there are no large orders and P(buy | large) is undefined.
      control(L('P(groß | Kauf)', 'P(large | buy)'), 'a', 0.05, 1, 0.05),
      control(L('P(groß | Verkauf)', 'P(large | sell)'), 'b', 0.05, 1, 0.05)), treeBox, out);

    function draw() {
      const buys = Math.round(1000 * st.p);
      const bl = Math.round(1000 * st.p * st.a);
      const sl = Math.round(1000 * (1 - st.p) * st.b);
      clear(treeBox);
      drawTree(treeBox, {
        nText: '1000',
        kids: [
          { label: BUY, p: st.p, nText: String(buys), kids: [
            { label: LARGE, p: st.a, nText: String(bl), hl: true },
            { label: SMALL, p: 1 - st.a, nText: String(buys - bl) }] },
          { label: SELL, p: 1 - st.p, nText: String(1000 - buys), kids: [
            { label: LARGE, p: st.b, nText: String(sl), hl: 'alt' },
            { label: SMALL, p: 1 - st.b, nText: String(1000 - buys - sl) }] }
        ]
      }, { legend: [{ cls: 'c-theory', label: L('große Käufe', 'large buys') }, { cls: 'c-emp', label: L('große Verkäufe', 'large sells') }] });
      const large = bl + sl;
      out.textContent = large
        ? L('P(Kauf | groß) = ' + bl + '/' + large + ' ≈ ' + num(bl / large, 3) + '; vorher: P(Kauf) = ' + num(st.p, 2),
          'P(buy | large) = ' + bl + '/' + large + ' ≈ ' + num(bl / large, 3) + '; before: P(buy) = ' + num(st.p, 2))
        : L('Keine großen Orders – es gibt nichts zu beobachten.', 'No large orders – there is nothing to observe.');
    }
    draw();
  }

  // ---------- Lesson 3 ----------

  const P_BUY_L = P_BL / P_L;
  const P_SELL_L = P_SL / P_L;
  const P_RAIN_LATE = (0.2 * 0.5) / (0.2 * 0.5 + 0.8 * 0.1);
  const P_B_DEFECT = (0.4 * 0.05) / P_DEFECT;
  const P_BUY_UP = (0.5 * 0.7) / (0.5 * 0.7 + 0.5 * 0.2);
  const HEADS = L('Kopf', 'heads');
  const coinTree = {
    kids: [
      { label: L('doppelt', 'double'), p: 0.5, kids: [{ label: HEADS, p: 1, hl: true }] },
      { label: L('fair', 'fair'), p: 0.5, kids: [{ label: HEADS, p: 0.5, hl: 'alt' }, { label: L('Zahl', 'tails'), p: 0.5 }] }
    ]
  };

  SL.registerCardLesson({
    id: 'w3-bayes',
    area: AREA,
    level: 3,
    order: 3,
    title: L('Die Bayes-Regel', 'Bayes’ rule'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zurück zu den Orders aus der ersten Lektion: 60 % sind Käufe. Käufe sind zu 30 % groß, Verkäufe zu 20 %.</p><p>Jetzt kommt eine <strong>große</strong> Order herein. Wie wahrscheinlich ist sie ein Kauf?</p>',
          '<p>Back to the orders from the first lesson: 60% are buys. Buys are large 30% of the time, sells 20% of the time.</p><p>Now a <strong>large</strong> order comes in. How likely is it to be a buy?</p>'),
        widget: showTree(orders()),
        options: [
          { value: 'more', label: L('mehr als 60 %', 'more than 60%'), why: L('Gutes Gespür: Große Orders sind unter Käufen häufiger als unter Verkäufen.', 'Good instinct: large orders are more common among buys than among sells.') },
          { value: 'same', label: L('genau 60 %', 'exactly 60%'), why: L('Die Größe verrät etwas: Unter Käufen sind große Orders häufiger.', 'The size reveals something: large orders are more common among buys.') },
          { value: 'less', label: L('weniger als 60 %', 'less than 60%'), why: L('Eher umgekehrt: Große Orders sind unter Käufen häufiger.', 'Rather the opposite: large orders are more common among buys.') }
        ],
        explain: L('Wie viel mehr? Das zählen wir mit 1000 Orders aus.', 'How much more? Let’s count it with 1000 orders.')
      },
      {
        type: 'number',
        body: L('<p>Hier noch einmal die 1000 Orders. Wie viele davon sind <strong>groß</strong>?</p>', '<p>Here are the 1000 orders again. How many of them are <strong>large</strong>?</p>'),
        widget: showTree(orders({ n: 1000, hl: { '00': true, '10': true } })),
        answer: Math.round(1000 * P_L),
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 180, message: L('Das sind nur die großen Käufe. Große Verkäufe gibt es auch.', 'Those are only the large buys. There are large sells too.') },
          { value: 500, message: L('Die 30 % und 20 % gelten nur für die Käufe bzw. die Verkäufe, nicht für alle 1000.', 'The 30% and 20% apply only to the buys and the sells respectively, not to all 1000.') }
        ],
        explain: L(T`<p>\(180 + 80 = 260\) große Orders.</p>`, T`<p>\(180 + 80 = 260\) large orders.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine der 260 großen Orders wird zufällig gezogen. Wie wahrscheinlich ist sie ein <strong>Kauf</strong>?</p>', '<p>One of the 260 large orders is drawn at random. How likely is it to be a <strong>buy</strong>?</p>'),
        widget: showTree(orders({ n: 1000, hl: { '00': true, '10': 'alt' } }), { legend: [{ cls: 'c-theory', label: L('große Käufe', 'large buys') }, { cls: 'c-emp', label: L('große Verkäufe', 'large sells') }] }),
        answer: P_BUY_L,
        answerText: L('180/260 ≈ 0,692', '180/260 ≈ 0.692'),
        mistakes: [
          { value: OQ[0], message: L(T`Das ist \(P(\text{groß} \mid \text{Kauf})\): der Anteil großer Orders unter den Käufen. Gefragt ist umgekehrt der Anteil der Käufe unter den großen Orders.`, T`That is \(P(\text{large} \mid \text{buy})\): the share of large orders among the buys. The question asks the other way round: the share of buys among the large orders.`) },
          { value: P_BL, message: L('Teile durch die 260 großen Orders, nicht durch alle 1000.', 'Divide by the 260 large orders, not by all 1000.') },
          { value: OP, message: L('Das ist der Anteil der Käufe unter allen Orders – die Information „groß“ fehlt noch.', 'That is the share of buys among all orders – the information “large” is still missing.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 260 großen Orders sind Käufe?</p>', '<p>How many of the 260 large orders are buys?</p>'),
          options: [
            { value: 180, label: '180' },
            { value: 600, label: '600', why: L('Das sind alle Käufe, auch die kleinen.', 'Those are all buys, including the small ones.') },
            { value: 80, label: '80', why: L('Das sind die großen Verkäufe.', 'Those are the large sells.') }
          ],
          answer: 180,
          explain: L('Genau: die 180 großen Käufe.', 'Exactly: the 180 large buys.')
        },
        explain: L(T`<p>\(\tfrac{180}{260} \approx ${tex(P_BUY_L, 3)}\). Die Information „groß“ hebt die Wahrscheinlichkeit für einen Kauf von 60 % auf rund 69 %.</p>`,
          T`<p>\(\tfrac{180}{260} \approx ${tex(P_BUY_L, 3)}\). The information “large” raises the probability of a buy from 60% to about 69%.</p>`)
      },
      {
        type: 'info',
        title: L('Die Bayes-Regel', 'Bayes’ rule'),
        body: L(T`<p>Du hast den orangen Pfad durch <em>alle</em> Pfade nach „groß“ geteilt:</p>\[\begin{aligned} P(\text{Kauf} \mid \text{groß}) &= \frac{0{,}6 \cdot 0{,}3}{0{,}6 \cdot 0{,}3 + 0{,}4 \cdot 0{,}2} \\ &= \frac{${tex(P_BL)}}{${tex(P_L)}} \end{aligned}\]<p>Allgemein ist das die <strong>Bayes-Regel</strong>. Den Nenner liefert die totale Wahrscheinlichkeit:</p>\[P(A \mid B) = \frac{P(A) \cdot P(B \mid A)}{P(B)}\]`,
          T`<p>You divided the orange path by <em>all</em> paths to “large”:</p>\[\begin{aligned} P(\text{buy} \mid \text{large}) &= \frac{0.6 \cdot 0.3}{0.6 \cdot 0.3 + 0.4 \cdot 0.2} \\ &= \frac{${tex(P_BL)}}{${tex(P_L)}} \end{aligned}\]<p>In general this is <strong>Bayes’ rule</strong>. The law of total probability supplies the denominator:</p>\[P(A \mid B) = \frac{P(A) \cdot P(B \mid A)}{P(B)}\]`),
        widget: showTree(orders({ hl: { '00': true, '10': 'alt' } }), { paths: true, legend: [{ cls: 'c-theory', label: L('Zähler', 'numerator') }, { cls: 'c-emp', label: L('kommt im Nenner dazu', 'added in the denominator') }] })
      },
      {
        type: 'choice',
        body: L('<p>Mit denselben Zahlen: Wie wahrscheinlich ist eine große Order ein <strong>Verkauf</strong>?</p>', '<p>Same numbers: how likely is a large order to be a <strong>sell</strong>?</p>'),
        widget: showTree(orders({ n: 1000, hl: { '00': 'alt', '10': true } })),
        options: [
          { value: 'right', label: T`\(\tfrac{80}{260} \approx ${tex(P_SELL_L, 2)}\)` },
          { value: 'cond', label: T`\(\tfrac{80}{400} = ${tex(0.2)}\)`, why: L(T`Das ist \(P(\text{groß} \mid \text{Verkauf})\) – der Anteil großer Orders unter den Verkäufen.`, T`That is \(P(\text{large} \mid \text{sell})\) – the share of large orders among the sells.`) },
          { value: 'joint', label: T`\(\tfrac{80}{1000} = ${tex(0.08)}\)`, why: L(T`Das ist \(P(\text{Verkauf} \cap \text{groß})\). Unter der Bedingung „groß“ zählen nur die 260 großen Orders.`, T`That is \(P(\text{sell} \cap \text{large})\). Given “large”, only the 260 large orders count.`) }
        ],
        answer: 'right',
        explain: L(T`<p>\(\tfrac{80}{260} \approx ${tex(P_SELL_L, 3)}\). Zusammen mit \(${tex(P_BUY_L, 3)}\) ergibt das 1: Eine große Order ist entweder Kauf oder Verkauf.</p>`,
          T`<p>\(\tfrac{80}{260} \approx ${tex(P_SELL_L, 3)}\). Together with \(${tex(P_BUY_L, 3)}\) this makes 1: a large order is either a buy or a sell.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Zurück zum Arbeitsweg: Es regnet an 20 % der Tage. Bei Regen kommst du zu 50 % zu spät, bei Sonne zu 10 %.</p><p>Heute bist du zu spät. Wie wahrscheinlich hat es geregnet?</p>',
          '<p>Back to the commute: it rains on 20% of days. When it rains you are late 50% of the time, when it is sunny 10% of the time.</p><p>Today you are late. How likely is it that it rained?</p>'),
        widget: showTree(tree2({ a: [SUN, RAIN], b: [LATE, ONTIME], p: 0.8, q: [0.1, 0.5], hl: { '10': true, '00': 'alt' } })),
        answer: P_RAIN_LATE,
        answerText: L('0,1/0,18 ≈ 0,556', '0.1/0.18 ≈ 0.556'),
        mistakes: [
          { value: 0.5, message: L(T`Das ist \(P(\text{zu spät} \mid \text{Regen})\). Gefragt ist umgekehrt \(P(\text{Regen} \mid \text{zu spät})\).`, T`That is \(P(\text{late} \mid \text{rain})\). The question asks the other way round: \(P(\text{rain} \mid \text{late})\).`) },
          { value: 0.1, message: L('Das ist der Pfad „Regen und zu spät“. Teile ihn noch durch die Wahrscheinlichkeit, überhaupt zu spät zu kommen.', 'That is the path “rain and late”. Divide it by the probability of being late at all.') },
          { value: 0.2, message: L('Das ist die Regenwahrscheinlichkeit ohne die Information „zu spät“.', 'That is the probability of rain without the information “late”.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich kommst du an einem beliebigen Tag zu spät?</p>', '<p>How likely are you to be late on an arbitrary day?</p>'),
          options: [
            { value: 'a', label: T`\(${tex(0.18)}\)` },
            { value: 'b', label: T`\(${tex(0.6)}\)`, why: L('0,5 + 0,1 addiert Äste. Erst entlang der Pfade multiplizieren.', '0.5 + 0.1 adds branches. Multiply along the paths first.') },
            { value: 'c', label: T`\(${tex(0.1)}\)`, why: L('Das ist nur der Pfad über Regen. Auch an Sonnentagen kommst du manchmal zu spät.', 'That is only the path through rain. You are sometimes late on sunny days too.') }
          ],
          answer: 'a',
          explain: L(T`Totale Wahrscheinlichkeit: \(0{,}2 \cdot 0{,}5 + 0{,}8 \cdot 0{,}1 = 0{,}18\).`, T`Law of total probability: \(0.2 \cdot 0.5 + 0.8 \cdot 0.1 = 0.18\).`)
        },
        explain: L(T`<p>\(\dfrac{0{,}2 \cdot 0{,}5}{0{,}18} = \dfrac{0{,}10}{0{,}18} \approx ${tex(P_RAIN_LATE, 3)}\). Zu spät zu kommen ist ein starker Hinweis auf Regen: von 20 % auf 56 %. In 100 Tagen: 18 Verspätungen, 10 davon an Regentagen.</p>`,
          T`<p>\(\dfrac{0.2 \cdot 0.5}{0.18} = \dfrac{0.10}{0.18} \approx ${tex(P_RAIN_LATE, 3)}\). Being late is a strong clue for rain: from 20% to 56%. In 100 days: 18 late arrivals, 10 of them on rainy days.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Probiere es selbst: Die Regler verändern den Baum mit 1000 Orders. Stelle \(P(\text{groß} \mid \text{Kauf})\) und \(P(\text{groß} \mid \text{Verkauf})\) auf <strong>denselben</strong> positiven Wert. Was gilt dann für \(P(\text{Kauf} \mid \text{groß})\)?</p>`,
          T`<p>Try it yourself: the sliders change the tree of 1000 orders. Set \(P(\text{large} \mid \text{buy})\) and \(P(\text{large} \mid \text{sell})\) to the <strong>same</strong> positive value. What happens to \(P(\text{buy} \mid \text{large})\)?</p>`),
        widget: bayesExplorer,
        options: [
          { value: 'prior', label: L(T`Sie ist gleich \(P(\text{Kauf})\) – die Größe verrät nichts`, T`It equals \(P(\text{buy})\) – the size reveals nothing`) },
          { value: 'one', label: L('Sie ist 1', 'It is 1'), why: L('Dann wäre jede große Order ein Kauf. Schau auf die Zahl unter dem Baum.', 'Then every large order would be a buy. Look at the number below the tree.') },
          { value: 'half', label: L('Sie ist 50 %', 'It is 50%'), why: L(T`Nur wenn auch \(P(\text{Kauf}) = 0{,}5\) ist. Probiere einen anderen Wert für \(P(\text{Kauf})\).`, T`Only if \(P(\text{buy}) = 0.5\) as well. Try another value for \(P(\text{buy})\).`) }
        ],
        answer: 'prior',
        explain: L('<p>Sind große Orders unter Käufen und Verkäufen gleich häufig, sind „Kauf“ und „groß“ unabhängig (Level 2) – die Beobachtung ändert nichts. Je stärker sich die beiden Äste unterscheiden, desto mehr verrät sie.</p>',
          '<p>If large orders are equally common among buys and sells, “buy” and “large” are independent (level 2) – the observation changes nothing. The more the two branches differ, the more it reveals.</p>')
      },
      {
        type: 'number',
        body: L('<p>In einem Beutel liegen zwei Münzen: eine faire und eine mit Kopf auf beiden Seiten. Du ziehst blind eine und wirfst sie: Kopf. Wie wahrscheinlich ist es die Münze mit zwei Köpfen?</p>',
          '<p>A bag holds two coins: a fair one and one with heads on both sides. You draw one blindly and toss it: heads. How likely is it the coin with two heads?</p>'),
        widget: showTree(coinTree),
        answer: 2 / 3,
        answerText: L('2/3 ≈ 0,667', '2/3 ≈ 0.667'),
        hint: L('Stell dir 100 Durchgänge vor: In 50 ziehst du die doppelte Münze, in 50 die faire. Wie oft fällt jeweils Kopf?', 'Picture 100 rounds: in 50 you draw the double-headed coin, in 50 the fair one. How often does heads come up in each case?'),
        mistakes: [
          { value: 0.5, message: L('Die Beobachtung „Kopf“ ändert etwas: Mit der doppelten Münze ist Kopf sicher, mit der fairen nur halb so wahrscheinlich.', 'Seeing heads changes things: with the double-headed coin heads is certain, with the fair one only half as likely.') },
          { value: 1, message: L('Auch die faire Münze zeigt oft Kopf.', 'The fair coin often shows heads too.') }
        ],
        explain: L(T`<p>Von 100 Durchgängen: 50-mal Kopf mit der doppelten Münze, 25-mal mit der fairen. Also \(\tfrac{50}{75} = \tfrac23\). Mit Bayes: \(\dfrac{0{,}5 \cdot 1}{0{,}5 \cdot 1 + 0{,}5 \cdot 0{,}5} = \tfrac23\).</p>`,
          T`<p>Out of 100 rounds: heads 50 times with the double-headed coin, 25 times with the fair one. So \(\tfrac{50}{75} = \tfrac23\). With Bayes: \(\dfrac{0.5 \cdot 1}{0.5 \cdot 1 + 0.5 \cdot 0.5} = \tfrac23\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Maschine A stellt 60 % der Teile her (2 % davon defekt), Maschine B 40 % (5 % davon defekt). Ein Teil ist defekt. Wie wahrscheinlich stammt es von <strong>B</strong>?</p>',
          '<p>Machine A makes 60% of the parts (2% of them faulty), machine B 40% (5% of them faulty). A part is faulty. How likely is it to come from <strong>B</strong>?</p>'),
        answer: P_B_DEFECT,
        mistakes: [
          { value: 0.05, message: L(T`Das ist \(P(\text{defekt} \mid \text{B})\). Gefragt ist die umgekehrte Bedingung.`, T`That is \(P(\text{faulty} \mid \text{B})\). The question asks for the reversed condition.`) },
          { value: 0.4, message: L('Das ist der Anteil von B ohne die Information „defekt“.', 'That is the share of B without the information “faulty”.') },
          { value: 0.02, message: L('Das ist der Pfad „B und defekt“. Teile ihn noch durch die Wahrscheinlichkeit für „defekt“.', 'That is the path “B and faulty”. Divide it by the probability of “faulty”.') }
        ],
        explain: L(T`<p>\(\dfrac{0{,}4 \cdot 0{,}05}{0{,}6 \cdot 0{,}02 + 0{,}4 \cdot 0{,}05} = \dfrac{0{,}020}{0{,}032} = ${tex(P_B_DEFECT)}\). B stellt nur 40 % der Teile her, aber 62,5 % der defekten.</p>`,
          T`<p>\(\dfrac{0.4 \cdot 0.05}{0.6 \cdot 0.02 + 0.4 \cdot 0.05} = \dfrac{0.020}{0.032} = ${tex(P_B_DEFECT)}\). B makes only 40% of the parts, but 62.5% of the faulty ones.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Nach einem Kauf steigt der Kurs mit Wahrscheinlichkeit 0,7, nach einem Verkauf nur mit 0,2. Die Hälfte aller Orders sind Käufe. Du siehst nur, dass der Kurs gestiegen ist. Wie wahrscheinlich war die Order ein Kauf?</p>',
          '<p>After a buy the price rises with probability 0.7, after a sell only with 0.2. Half of all orders are buys. You only see that the price rose. How likely was the order a buy?</p>'),
        answer: P_BUY_UP,
        mistakes: [
          { value: 0.7, message: L(T`Das ist \(P(\text{steigt} \mid \text{Kauf})\). Gefragt ist die umgekehrte Bedingung.`, T`That is \(P(\text{rise} \mid \text{buy})\). The question asks for the reversed condition.`) },
          { value: 0.5, message: L('Das ist die Wahrscheinlichkeit vor der Beobachtung.', 'That is the probability before the observation.') },
          { value: 0.35, message: L('Das ist der Pfad „Kauf und steigt“. Teile ihn noch durch die Wahrscheinlichkeit, dass der Kurs steigt.', 'That is the path “buy and rise”. Divide it by the probability that the price rises.') }
        ],
        explain: L(T`<p>\(\dfrac{0{,}5 \cdot 0{,}7}{0{,}5 \cdot 0{,}7 + 0{,}5 \cdot 0{,}2} = \dfrac{0{,}35}{0{,}45} \approx ${tex(P_BUY_UP, 3)}\). Kursbewegungen verraten etwas über den Orderflow – darauf baut die letzte Lektion auf.</p>`,
          T`<p>\(\dfrac{0.5 \cdot 0.7}{0.5 \cdot 0.7 + 0.5 \cdot 0.2} = \dfrac{0.35}{0.45} \approx ${tex(P_BUY_UP, 3)}\). Price moves reveal something about the order flow – the last lesson builds on this.</p>`)
      }
    ]
  });

  // ---------- Lesson 4 widgets ----------

  // Test with 90 % detection and 10 % false alarms, shown for 1000 people.
  const TS = 0.9;
  const TF = 0.1;
  function testGroups(sick) {
    const tp = Math.round(sick * TS);
    const fp = Math.round((1000 - sick) * TF);
    return [
      { n: tp, cls: 'c-emp', label: L('krank, positiv', 'ill, positive') },
      { n: fp, cls: 'c-theory', label: L('gesund, positiv', 'healthy, positive') },
      { n: sick - tp, cls: 'c-alt2', label: L('krank, negativ', 'ill, negative') },
      { n: 1000 - sick - fp, cls: 'c-muted', label: L('gesund, negativ', 'healthy, negative') }
    ];
  }

  // Base rates for which 1000 people give whole numbers of hits and false alarms.
  const RATES = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5];
  function baseRateExplorer(el) {
    let idx = 0;
    const arrBox = h('div');
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({
      label: L('Basisrate (Anteil der Kranken)', 'Base rate (share who are ill)'),
      min: 0, max: RATES.length - 1, step: 1, value: 0,
      format: (v) => pct(RATES[Math.round(v)], 0),
      onInput: (v) => { idx = Math.round(v); draw(); }
    });
    el.append(s.el, arrBox, out);

    function draw() {
      const sick = Math.round(1000 * RATES[idx]);
      const groups = testGroups(sick);
      const tp = groups[0].n;
      const fp = groups[1].n;
      clear(arrBox);
      iconArray(arrBox, groups);
      out.textContent = L('Positiv: ' + tp + ' + ' + fp + ' = ' + (tp + fp) + '; davon krank: ' + pct(tp / (tp + fp), 1),
        'Positive: ' + tp + ' + ' + fp + ' = ' + (tp + fp) + '; of these ill: ' + pct(tp / (tp + fp), 1));
    }
    draw();
  }

  // ---------- Lesson 4 ----------

  const ILL = L('krank', 'ill');
  const HEALTHY = L('gesund', 'healthy');
  const POS = L('positiv', 'positive');
  const NEG = L('negativ', 'negative');
  const testTree = (extra) => tree2(Object.assign({ a: [ILL, HEALTHY], b: [POS, NEG], p: 0.01, q: [TS, TF] }, extra));
  const P_ILL_POS = 9 / 108;
  const P_TWO = ((1 / 12) * TS) / ((1 / 12) * TS + (11 / 12) * TF);
  const P_SURV = 99 / (99 + 999);
  const P_SIGNAL = (0.05 * 0.8) / (0.05 * 0.8 + 0.95 * 0.1);
  const P_RISK = (0.25 * TS) / (0.25 * TS + 0.75 * TF);

  SL.registerCardLesson({
    id: 'w3-alarme',
    area: AREA,
    level: 3,
    order: 4,
    title: L('Seltene Ereignisse und falsche Alarme', 'Rare events and false alarms'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Eine Krankheit betrifft 1 % der Menschen. Ein Test erkennt 90 % der Kranken, schlägt aber auch bei 10 % der Gesunden fälschlich an.</p><p>Dein Test ist <strong>positiv</strong>. Wie wahrscheinlich bist du krank? Schätze.</p>',
          '<p>A disease affects 1% of people. A test detects 90% of those who are ill, but also wrongly goes off for 10% of healthy people.</p><p>Your test is <strong>positive</strong>. How likely are you to be ill? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Viele Menschen – auch Ärztinnen und Ärzte – schätzen hier 80 bis 90 %. In dieser Lektion zählst du nach.',
            'Your estimate: <strong>' + v + '%</strong>. Many people – doctors included – estimate 80 to 90% here. In this lesson you’ll count it out.');
        }
      },
      {
        type: 'number',
        body: L('<p>Stell dir 1000 getestete Menschen vor. Wie viele von ihnen sind <strong>krank und positiv getestet</strong>?</p>', '<p>Picture 1000 people who get tested. How many of them are <strong>ill and test positive</strong>?</p>'),
        widget: showTree(testTree({ n: 1000, hide: ['n0', 'n1', 'n00', 'n01', 'n10', 'n11'] })),
        answer: 9,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 900, message: L('Das sind 90 % von 1000. Die 90 % gelten aber nur für die Kranken.', 'That is 90% of 1000. But the 90% only apply to those who are ill.') },
          { value: 10, message: L('Das sind alle Kranken. Der Test erkennt nur 90 % von ihnen.', 'Those are all who are ill. The test only detects 90% of them.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 1000 sind krank?</p>', '<p>How many of the 1000 are ill?</p>'),
          options: [
            { value: 10, label: '10' },
            { value: 100, label: '100', why: L('Das wären 10 %. Krank ist 1 %.', 'That would be 10%. 1% are ill.') },
            { value: 1, label: '1', why: L('1 % von 1000 ist mehr als 1.', '1% of 1000 is more than 1.') }
          ],
          answer: 10,
          explain: L('1 % von 1000 sind 10.', '1% of 1000 is 10.')
        },
        explain: L(T`<p>10 Kranke, davon \(0{,}9 \cdot 10 = 9\) positiv.</p>`, T`<p>10 ill people, of whom \(0.9 \cdot 10 = 9\) test positive.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Und wie viele der <strong>990 Gesunden</strong> testen fälschlich positiv?</p>', '<p>And how many of the <strong>990 healthy</strong> people wrongly test positive?</p>'),
        widget: showTree(testTree({ n: 1000, hide: ['n10', 'n11'] })),
        answer: 99,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 100, message: L('Das sind 10 % von 1000. Die 10 % gelten aber nur für die 990 Gesunden.', 'That is 10% of 1000. But the 10% only apply to the 990 healthy people.') },
          { value: 891, message: L('Das sind die Gesunden mit negativem Test – 90 % von 990.', 'Those are the healthy people with a negative test – 90% of 990.') }
        ],
        explain: L(T`<p>\(0{,}1 \cdot 990 = 99\) Fehlalarme.</p>`, T`<p>\(0.1 \cdot 990 = 99\) false alarms.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Hier sind alle 1000 Menschen als Punkte. Wie wahrscheinlich ist jemand mit positivem Test <strong>wirklich krank</strong>?</p>', '<p>Here are all 1000 people as dots. How likely is someone with a positive test <strong>really ill</strong>?</p>'),
        widget: (el) => iconArray(el, testGroups(10)),
        answer: P_ILL_POS,
        answerText: L('9/108 ≈ 0,083', '9/108 ≈ 0.083'),
        mistakes: [
          { value: 0.9, message: L(T`Das ist \(P(\text{positiv} \mid \text{krank})\), die Trefferquote. Gefragt ist umgekehrt \(P(\text{krank} \mid \text{positiv})\).`, T`That is \(P(\text{positive} \mid \text{ill})\), the hit rate. The question asks the other way round: \(P(\text{ill} \mid \text{positive})\).`) },
          { value: 9 / 99, message: L('Teile durch alle 108 positiven Tests, nicht nur durch die 99 Fehlalarme.', 'Divide by all 108 positive tests, not only by the 99 false alarms.') },
          { value: 0.01, message: L('Das ist die Basisrate ohne Testergebnis.', 'That is the base rate without a test result.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 1000 testen insgesamt positiv?</p>', '<p>How many of the 1000 test positive in total?</p>'),
          options: [
            { value: 108, label: '108' },
            { value: 99, label: '99', why: L('Das sind nur die Fehlalarme. Die 9 echten Treffer sind auch positiv.', 'Those are only the false alarms. The 9 true hits are positive too.') },
            { value: 9, label: '9', why: L('Das sind nur die echten Treffer.', 'Those are only the true hits.') }
          ],
          answer: 108,
          explain: L('9 + 99 = 108.', '9 + 99 = 108.')
        },
        explain: L(T`<p>\(\tfrac{9}{108} \approx ${tex(P_ILL_POS, 3)}\) – nur etwa jeder Zwölfte mit positivem Test ist krank. Vergleiche mit deiner Schätzung.</p>`,
          T`<p>\(\tfrac{9}{108} \approx ${tex(P_ILL_POS, 3)}\) – only about one in twelve people with a positive test is ill. Compare with your estimate.</p>`)
      },
      {
        type: 'choice',
        given: L('Eine Krankheit betrifft 1 % der Menschen; der Test schlägt bei 10 % der Gesunden fälschlich an.',
          'A disease affects 1% of people; the test wrongly goes off for 10% of healthy people.'),
        body: L('<p>Der Test erkennt doch 90 % der Kranken. Warum ist ein positives Ergebnis trotzdem meistens ein Fehlalarm?</p>', '<p>The test does detect 90% of those who are ill. So why is a positive result still mostly a false alarm?</p>'),
        options: [
          { value: 'base', label: L('Weil Gesunde viel häufiger sind: 10 % von 990 sind mehr als 90 % von 10', 'Because healthy people are far more common: 10% of 990 is more than 90% of 10') },
          { value: 'bad', label: L('Weil der Test meistens falsch liegt', 'Because the test is usually wrong'), why: L('Er liegt bei 900 von 1000 Menschen richtig. Das Problem sind die vielen Gesunden, an denen die kleine Fehlerquote wirkt.', 'It is right for 900 of 1000 people. The problem is the many healthy people the small error rate acts on.') },
          { value: 'misread', label: L('Weil 10 % Fehlalarme heißt: 10 % der Positiven sind gesund', 'Because 10% false alarms means: 10% of positives are healthy'), why: L(T`Die 10 % beziehen sich auf die Gesunden: \(P(\text{positiv} \mid \text{gesund})\). Das ist nicht \(P(\text{gesund} \mid \text{positiv})\).`, T`The 10% refer to the healthy people: \(P(\text{positive} \mid \text{healthy})\). That is not \(P(\text{healthy} \mid \text{positive})\).`) }
        ],
        answer: 'base',
        explain: L('<p>Den Anteil der Kranken vor dem Test nennt man <strong>Basisrate</strong>. Wer sie übersieht, begeht den <strong>Basisratenfehler</strong>. Bei seltenen Ereignissen erzeugen selbst gute Tests mehr Fehlalarme als Treffer.</p>',
          '<p>The share of ill people before the test is called the <strong>base rate</strong>. Overlooking it is called <strong>base-rate neglect</strong>. With rare events, even good tests produce more false alarms than hits.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Wie hängt das von der Basisrate ab? Verschiebe sie. Bei welcher Basisrate ist ein positiver Test <strong>genau zur Hälfte</strong> ein echter Treffer?</p>', '<p>How does this depend on the base rate? Move it. At which base rate is a positive test a true hit <strong>exactly half</strong> of the time?</p>'),
        widget: baseRateExplorer,
        options: [
          { value: 1, label: L('1 %', '1%'), why: L('Bei 1 % ist es nur etwa jeder Zwölfte.', 'At 1% it is only about one in twelve.') },
          { value: 10, label: L('10 %', '10%') },
          { value: 50, label: L('50 %', '50%'), why: L('Bei 50 % sind schon 90 % der Positiven krank. Die Hälfte erreicht man viel früher.', 'At 50%, already 90% of positives are ill. Half is reached much earlier.') }
        ],
        answer: 10,
        layout: 'grid',
        explain: L('<p>Bei 10 %: 90 echte Treffer und 90 Fehlalarme. Je seltener das Ereignis, desto mehr Fehlalarme kommen auf einen echten Treffer.</p>', '<p>At 10%: 90 true hits and 90 false alarms. The rarer the event, the more false alarms there are per true hit.</p>')
      },
      {
        type: 'number',
        given: L('Der Test erkennt 90 % der Kranken und schlägt bei 10 % der Gesunden fälschlich an.',
          'The test detects 90% of those who are ill and wrongly goes off for 10% of healthy people.'),
        body: L(T`<p>Nach einem positiven Test bist du mit Wahrscheinlichkeit \(\tfrac{9}{108} = \tfrac{1}{12}\) krank. Ein zweiter Test mit denselben Quoten ist <strong>auch positiv</strong>. Bei Kranken wie bei Gesunden hängt sein Ergebnis nicht vom ersten Test ab. Wie wahrscheinlich bist du jetzt krank?</p>`,
          T`<p>After one positive test you are ill with probability \(\tfrac{9}{108} = \tfrac{1}{12}\). A second test with the same rates is <strong>also positive</strong>. Among the ill as among the healthy, its result does not depend on the first test. How likely are you to be ill now?</p>`),
        answer: P_TWO,
        answerText: L('9/20 = 0,45', '9/20 = 0.45'),
        mistakes: [
          { value: 0.9, message: L('Das ist wieder die Trefferquote des Tests, keine Wahrscheinlichkeit für „krank“.', 'That is the hit rate of the test again, not a probability of being ill.') },
          { value: P_ILL_POS, message: L('Das war der Stand nach dem ersten Test. Der zweite positive Test ist ein weiterer Hinweis.', 'That was the state after the first test. The second positive test is another clue.') },
          { value: 0.81, message: L('Das ist die Wahrscheinlichkeit, dass ein Kranker zweimal positiv testet.', 'That is the probability that an ill person tests positive twice.') }
        ],
        scaffold: {
          body: L('<p>Welche Basisrate gilt jetzt für den zweiten Test?</p>', '<p>Which base rate applies to the second test now?</p>'),
          options: [
            { value: 'new', label: T`\(\tfrac{1}{12}\)` },
            { value: 'old', label: L('1 %', '1%'), why: L('Du weißt schon mehr als am Anfang: Der erste Test war positiv.', 'You already know more than at the start: the first test was positive.') },
            { value: 'sens', label: L('90 %', '90%'), why: L('Das ist die Trefferquote des Tests, keine Basisrate.', 'That is the test’s hit rate, not a base rate.') }
          ],
          answer: 'new',
          explain: L('Genau: Das Ergebnis nach dem ersten Test ist die Ausgangslage für den zweiten.', 'Exactly: the result after the first test is the starting point for the second.')
        },
        explain: L(T`<p>Nimm 120 Menschen mit positivem erstem Test: 10 krank, 110 gesund. Beim zweiten Test sind \(0{,}9 \cdot 10 = 9\) Kranke und \(0{,}1 \cdot 110 = 11\) Gesunde positiv: \(\tfrac{9}{20} = ${tex(P_TWO, 2)}\).</p><p>Aus 1 % wurden 8 % und dann 45 %: Jede Beobachtung aktualisiert die Einschätzung.</p>`,
          T`<p>Take 120 people with a positive first test: 10 ill, 110 healthy. On the second test, \(0.9 \cdot 10 = 9\) ill and \(0.1 \cdot 110 = 11\) healthy people are positive: \(\tfrac{9}{20} = ${tex(P_TWO, 2)}\).</p><p>1% became 8% and then 45%: each observation updates the assessment.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Eine Börse überwacht Trades auf Marktmanipulation. Nur 1 von 1000 Trades ist manipulativ. Das System markiert 99 % davon, aber auch 1 % der normalen Trades. Ein Trade wird markiert. Was stimmt?</p>',
          '<p>An exchange monitors trades for market manipulation. Only 1 in 1000 trades is manipulative. The system flags 99% of them, but also 1% of normal trades. A trade gets flagged. Which is true?</p>'),
        options: [
          { value: 'p99', label: L('Er ist zu 99 % manipulativ', 'It is manipulative with 99% probability'), why: L(T`99 % ist \(P(\text{markiert} \mid \text{Manipulation})\). Bei so seltenen Fällen überwiegen die Fehlalarme.`, T`99% is \(P(\text{flagged} \mid \text{manipulation})\). With such rare cases, false alarms dominate.`) },
          { value: 'half', label: L('Etwa 50 zu 50', 'About 50:50'), why: L('Rechne mit 100 000 Trades: 99 echte Treffer, aber 999 Fehlalarme.', 'Work with 100,000 trades: 99 true hits, but 999 false alarms.') },
          { value: 'eleven', label: L('Nur etwa jeder elfte markierte Trade ist manipulativ', 'Only about one in eleven flagged trades is manipulative') }
        ],
        answer: 'eleven',
        explain: L(T`<p>Von 100 000 Trades sind 100 manipulativ, 99 davon werden markiert. Von den 99 900 normalen werden 999 markiert. \(\tfrac{99}{99 + 999} \approx ${tex(P_SURV, 3)}\) – etwa jeder elfte.</p>`,
          T`<p>Of 100,000 trades, 100 are manipulative and 99 of them get flagged. Of the 99,900 normal ones, 999 get flagged. \(\tfrac{99}{99 + 999} \approx ${tex(P_SURV, 3)}\) – about one in eleven.</p>`)
      },
      {
        type: 'choice',
        given: L('Eine Börse überwacht Trades auf Marktmanipulation: 1 von 1000 Trades ist manipulativ; das System markiert 99 % davon, aber auch 1 % der normalen Trades; dadurch ist nur etwa jeder elfte markierte Trade wirklich manipulativ.',
          'An exchange monitors trades for market manipulation: 1 in 1000 trades is manipulative; the system flags 99% of them, but also 1% of normal trades; as a result, only about one in eleven flagged trades is really manipulative.'),
        body: L('<p>Wie verbessert die Börse ihre Überwachung am wirksamsten?</p>', '<p>What is the most effective way for the exchange to improve its monitoring?</p>'),
        options: [
          { value: 'fp', label: L('Die Fehlalarmquote senken, etwa von 1 % auf 0,1 %', 'Lower the false-alarm rate, say from 1% to 0.1%') },
          { value: 'tp', label: L('Die Erkennung von 99 % auf 100 % steigern', 'Raise detection from 99% to 100%'), why: L('Das bringt einen echten Treffer mehr (100 statt 99) – gegen 999 Fehlalarme fast nichts.', 'That adds one true hit (100 instead of 99) – next to 999 false alarms, almost nothing.') },
          { value: 'more', label: L('Mehr Trades überwachen', 'Monitor more trades'), why: L('Treffer und Fehlalarme wachsen dann im gleichen Verhältnis – der Anteil echter Treffer bleibt gleich.', 'Hits and false alarms then grow in the same proportion – the share of true hits stays the same.') }
        ],
        answer: 'fp',
        explain: L('<p>Mit 0,1 % Fehlalarmen: 99 Treffer gegen etwa 100 Fehlalarme, also rund 50 %. Bei seltenen Ereignissen entscheidet die Fehlalarmquote.</p>', '<p>With 0.1% false alarms: 99 hits against about 100 false alarms, so roughly 50%. With rare events, the false-alarm rate decides.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Handelssignal soll Kurssprünge ankündigen. Kurssprünge gibt es an 5 % der Tage. Vor einem Sprung schlägt das Signal in 80 % der Fälle an, an anderen Tagen in 10 %. Heute schlägt es an. Wie wahrscheinlich kommt ein Sprung?</p>',
          '<p>A trading signal is meant to announce price jumps. Price jumps happen on 5% of days. Before a jump the signal fires 80% of the time, on other days 10% of the time. Today it fires. How likely is a jump?</p>'),
        answer: P_SIGNAL,
        mistakes: [
          { value: 0.8, message: L('Das ist die Trefferquote des Signals. Gefragt ist die umgekehrte Bedingung.', 'That is the signal’s hit rate. The question asks for the reversed condition.') },
          { value: 0.05, message: L('Das ist die Basisrate ohne das Signal.', 'That is the base rate without the signal.') },
          { value: 0.04, message: L('Das ist der Pfad „Sprung und Signal“. Teile ihn noch durch die Wahrscheinlichkeit eines Signals.', 'That is the path “jump and signal”. Divide it by the probability of a signal.') }
        ],
        explain: L(T`<p>\(\dfrac{0{,}05 \cdot 0{,}8}{0{,}05 \cdot 0{,}8 + 0{,}95 \cdot 0{,}1} = \dfrac{0{,}04}{0{,}135} \approx ${tex(P_SIGNAL, 3)}\). Mit 1000 Tagen: 40 echte Signale und 95 Fehlalarme.</p>`,
          T`<p>\(\dfrac{0.05 \cdot 0.8}{0.05 \cdot 0.8 + 0.95 \cdot 0.1} = \dfrac{0.04}{0.135} \approx ${tex(P_SIGNAL, 3)}\). With 1000 days: 40 true signals and 95 false alarms.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Derselbe Test wie am Anfang (erkennt 90 % der Kranken, 10 % Fehlalarme) wird nur bei Menschen mit Symptomen eingesetzt. Von ihnen sind 25 % krank. Wie wahrscheinlich ist jemand mit positivem Test krank?</p>',
          '<p>The same test as at the start (detects 90% of the ill, 10% false alarms) is used only on people with symptoms. 25% of them are ill. How likely is someone with a positive test to be ill?</p>'),
        answer: P_RISK,
        mistakes: [
          { value: 0.9, message: L('Das ist die Trefferquote des Tests.', 'That is the test’s hit rate.') },
          { value: 0.25, message: L('Das ist die Basisrate ohne Testergebnis.', 'That is the base rate without a test result.') },
          { value: P_ILL_POS, message: L('Das galt bei einer Basisrate von 1 %. Hier ist sie 25 %.', 'That held for a base rate of 1%. Here it is 25%.') }
        ],
        explain: L(T`<p>Von 1000 Menschen mit Symptomen sind 250 krank, davon 225 positiv; von 750 Gesunden sind 75 positiv. \(\tfrac{225}{300} = ${tex(P_RISK)}\). Gleicher Test, andere Basisrate – ganz andere Aussage.</p>`,
          T`<p>Of 1000 people with symptoms, 250 are ill and 225 of them test positive; of the 750 healthy people, 75 test positive. \(\tfrac{225}{300} = ${tex(P_RISK)}\). Same test, different base rate – a completely different conclusion.</p>`)
      }
    ]
  });

  // ---------- Lesson 5 widgets ----------

  // Stock worth 110 or 90 (equally likely), mid-price 100, share MU of informed traders.
  const MU = 0.2;
  const VH = 110;
  const VL = 90;
  const MID = 100;
  const gmAsk = (mu) => MID + mu * (VH - MID);
  const gmBid = (mu) => MID - mu * (MID - VL);

  function spreadExplorer(el) {
    const box = h('div', { class: 'chart-wrap', style: 'max-width:560px' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Anteil informierter Händler', 'Share of informed traders'), min: 0, max: 1, step: 0.05, value: MU, format: (v) => pct(v, 0), onInput: () => draw() });
    el.append(s.el, box, SL.ui.legend([{ cls: 'c-theory', label: 'Ask' }, { cls: 'c-emp', label: 'Bid' }]), out);

    function draw() {
      const mu = s.value;
      const ask = gmAsk(mu);
      const bid = gmBid(mu);
      clear(box);
      SL.Chart(box, {
        x: [0, 1],
        y: [VL, VH],
        height: 200,
        xLabel: L('Anteil informierter Händler', 'Share of informed traders'),
        xTicks: [0, 0.25, 0.5, 0.75, 1],
        yTicks: [90, 95, 100, 105, 110],
        xFormat: (v) => pct(v, 0)
      })
        .hline(MID, { cls: 'c-muted', label: L('Mittelkurs', 'mid-price') })
        .line([[0, MID], [1, VH]], { cls: 'c-theory' })
        .line([[0, MID], [1, VL]], { cls: 'c-emp' })
        .vline(mu, { cls: 'c-muted' })
        .dots([[mu, ask]], { cls: 'c-theory', r: 5 })
        .dots([[mu, bid]], { cls: 'c-emp', r: 5 });
      out.textContent = L('P(110 | Kauf) = ' + pct((1 + mu) / 2, 1) + '; Bid ' + num(bid, 2) + '; Ask ' + num(ask, 2) + '; Spread ' + num(ask - bid, 2),
        'P(110 | buy) = ' + pct((1 + mu) / 2, 1) + '; bid ' + num(bid, 2) + '; ask ' + num(ask, 2) + '; spread ' + num(ask - bid, 2));
    }
    draw();
  }

  // The 100 buyers out of 200 orders (100 in each world).
  const buyersArray = (el) => iconArray(el, [
    { n: 20, cls: 'c-theory', label: L('informiert, Wert 110', 'informed, value 110') },
    { n: 40, cls: 'c-emp', label: L('uninformiert, Wert 110', 'uninformed, value 110') },
    { n: 40, cls: 'c-alt', label: L('uninformiert, Wert 90', 'uninformed, value 90') }
  ], { cols: 20, maxWidth: 360, title: L('Die 100 Käufer', 'The 100 buyers') });

  // ---------- Lesson 5 ----------

  const INF = L('informiert', 'informed');
  const UNINF = L('uninformiert', 'uninformed');
  const P_HB = (1 + MU) / 2;
  const ASK = round6(gmAsk(MU));
  const BID = round6(gmBid(MU));
  const P_HB2 = (1 + 0.3) / 2;
  const ASK2 = round6(0.6 * 55 + 0.4 * 45);
  const traderTree = (high) => ({
    nText: '100',
    kids: [
      { label: INF, p: MU, nText: '20', kids: [{ label: high ? BUY : SELL, p: 1, nText: '20', hl: high }] },
      { label: UNINF, p: 1 - MU, nText: '80', kids: [{ label: BUY, p: 0.5, nText: '?', hl: true }, { label: SELL, p: 0.5, nText: '?' }] }
    ]
  });

  SL.registerCardLesson({
    id: 'w3-informiert',
    area: AREA,
    level: 3,
    order: 5,
    title: L('Informierte Händler erkennen', 'Spotting informed traders'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du bist Market Maker für eine Aktie. Morgen kommt eine Nachricht; danach ist die Aktie <strong>110</strong> oder <strong>90</strong> wert – beides gleich wahrscheinlich. Heute verkaufst du an jeden, der kaufen will, zum Mittelkurs <strong>100</strong>.</p><p>Einige Händler kennen die Nachricht schon. Wie schneidest du mit diesen Verkäufen im Mittel ab?</p>',
          '<p>You are a market maker for a stock. Tomorrow some news comes out; after that the stock is worth <strong>110</strong> or <strong>90</strong> – both equally likely. Today you sell to anyone who wants to buy at the mid-price of <strong>100</strong>.</p><p>Some traders already know the news. How do you fare with these sales on average?</p>'),
        options: [
          { value: 'gain', label: L('mit Gewinn', 'at a profit'), why: L('Spannend – wir prüfen das gleich mit konkreten Zahlen.', 'Interesting – we’ll check it with concrete numbers.') },
          { value: 'zero', label: L('weder Gewinn noch Verlust – 100 liegt genau in der Mitte', 'neither profit nor loss – 100 is exactly in the middle'), why: L('Das stimmt, solange niemand etwas weiß. Ändern die Informierten das?', 'True as long as nobody knows anything. Do the informed traders change that?') },
          { value: 'loss', label: L('mit Verlust', 'at a loss'), why: L('Gutes Gespür. Aber warum genau – und wie viel?', 'Good instinct. But why exactly – and how much?') }
        ],
        explain: L('Wir zählen es in den nächsten Karten aus.', 'We’ll count it out over the next cards.')
      },
      {
        type: 'number',
        body: L('<p>Das Modell: 20 % der Händler sind <strong>informiert</strong>: Sie kaufen, wenn die Aktie 110 wert wird, sonst verkaufen sie. Die übrigen 80 % sind <strong>uninformiert</strong> und kaufen oder verkaufen zufällig, je zur Hälfte.</p><p>Angenommen, der Wert wird 110. Wie viele von 100 Händlern <strong>kaufen</strong>?</p>',
          '<p>The model: 20% of traders are <strong>informed</strong>: they buy if the stock will be worth 110, otherwise they sell. The other 80% are <strong>uninformed</strong> and buy or sell at random, half and half.</p><p>Suppose the value will be 110. How many of 100 traders <strong>buy</strong>?</p>'),
        widget: showTree(traderTree(true)),
        answer: 60,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 20, message: L('Das sind nur die Informierten. Auch die Hälfte der Uninformierten kauft.', 'Those are only the informed traders. Half of the uninformed buy as well.') },
          { value: 40, message: L('Das sind nur die uninformierten Käufer. Die 20 Informierten kaufen auch.', 'Those are only the uninformed buyers. The 20 informed traders buy too.') }
        ],
        explain: L(T`<p>\(20 + 0{,}5 \cdot 80 = 20 + 40 = 60\) Käufer und 40 Verkäufer.</p>`, T`<p>\(20 + 0.5 \cdot 80 = 20 + 40 = 60\) buyers and 40 sellers.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Und wenn der Wert <strong>90</strong> wird? Wie viele der 100 Händler kaufen dann?</p>', '<p>And if the value will be <strong>90</strong>? How many of the 100 traders buy then?</p>'),
        widget: showTree(traderTree(false)),
        answer: 40,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 60, message: L('Bei 90 verkaufen die Informierten – kaufen tun nur Uninformierte.', 'At 90 the informed traders sell – only uninformed traders buy.') },
          { value: 20, message: L('Die 20 Informierten verkaufen jetzt. Wie viele Uninformierte kaufen?', 'The 20 informed traders now sell. How many uninformed traders buy?') }
        ],
        explain: L('<p>Nur die Hälfte der Uninformierten kauft: 40. Die 20 Informierten verkaufen.</p>', '<p>Only half of the uninformed traders buy: 40. The 20 informed traders sell.</p>')
      },
      {
        type: 'number',
        body: L('<p>Als Market Maker siehst du nur Orders, nicht die Händler. Hier sind 200 Orders: 100 aus der Welt „110“, 100 aus der Welt „90“. Ein <strong>Kauf</strong> kommt an. Wie wahrscheinlich wird die Aktie 110 wert?</p>',
          '<p>As a market maker you only see orders, not the traders. Here are 200 orders: 100 from the “110” world, 100 from the “90” world. A <strong>buy</strong> comes in. How likely is the stock to be worth 110?</p>'),
        widget: showTree(tree2({ a: [L('Wert 110', 'value 110'), L('Wert 90', 'value 90')], b: [BUY, SELL], p: 0.5, q: [P_HB, 1 - P_HB], n: 200, hl: { '00': true, '10': 'alt' } })),
        answer: P_HB,
        mistakes: [
          { value: 0.5, message: L('Das ist die Wahrscheinlichkeit vor dem Kauf. Der Kauf ist ein Hinweis.', 'That is the probability before the buy. The buy is a clue.') },
          { value: 0.3, message: L('60 von 200 – unter der Bedingung „Kauf“ zählen nur die 100 Käufe.', '60 of 200 – given “buy”, only the 100 buys count.') },
          { value: MU, message: L('Das ist der Anteil der Informierten.', 'That is the share of informed traders.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 200 Orders sind Käufe?</p>', '<p>How many of the 200 orders are buys?</p>'),
          options: [
            { value: 100, label: '100' },
            { value: 60, label: '60', why: L('Das sind nur die Käufe in der Welt „110“.', 'Those are only the buys in the “110” world.') },
            { value: 200, label: '200', why: L('Das sind alle Orders, auch die Verkäufe.', 'Those are all orders, sells included.') }
          ],
          answer: 100,
          explain: L('60 + 40 = 100.', '60 + 40 = 100.')
        },
        explain: L(T`<p>\(\tfrac{60}{100} = ${tex(P_HB)}\). Vorher 50 %, nach dem Kauf 60 %: Ein Kauf ist ein kleiner Hinweis auf gute Nachrichten. Das ist Bayes – ein Pfad durch alle Pfade, die zu „Kauf“ führen.</p>`,
          T`<p>\(\tfrac{60}{100} = ${tex(P_HB)}\). Before, 50%; after the buy, 60%: a buy is a small clue pointing to good news. That is Bayes – one path divided by all paths that lead to “buy”.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wer steckt hinter den 100 Käufen? Das Bild zeigt sie einzeln. Welcher Anteil der Käufer ist <strong>informiert</strong>?</p>', '<p>Who is behind the 100 buys? The picture shows them one by one. What share of the buyers is <strong>informed</strong>?</p>'),
        widget: buyersArray,
        answer: MU,
        mistakes: [
          { value: 1 / 3, message: L('Das ist der Anteil unter den 60 Käufen der Welt „110“. Gefragt ist der Anteil unter allen 100 Käufen.', 'That is the share among the 60 buys in the “110” world. The question asks for the share among all 100 buys.') },
          { value: 0.1, message: L('Teile durch die 100 Käufe, nicht durch alle 200 Orders.', 'Divide by the 100 buys, not by all 200 orders.') }
        ],
        explain: L(T`<p>\(P(\text{informiert} \mid \text{Kauf}) = \tfrac{20}{100} = 0{,}2\). Einem einzelnen Kauf siehst du nicht an, ob er informiert ist. Aber alle 20 informierten Käufe stammen aus der Welt „110“ – genau dort, wo Verkaufen für dich teuer ist.</p>`,
          T`<p>\(P(\text{informed} \mid \text{buy}) = \tfrac{20}{100} = 0.2\). You can’t tell from a single buy whether it is informed. But all 20 informed buys come from the “110” world – exactly where selling is expensive for you.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Du verkaufst allen 100 Käufern zum Mittelkurs 100. Nach der Nachricht rechnest du ab. Wie hoch ist dein Gewinn insgesamt? Einen Verlust gibst du negativ ein.</p>', '<p>You sell to all 100 buyers at the mid-price of 100. After the news you settle up. What is your total profit? Enter a loss as a negative number.</p>'),
        widget: buyersArray,
        answer: -200,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 200, message: L('Vorzeichen prüfen: Du verkaufst für 100, was danach 110 wert ist – das ist ein Verlust.', 'Check the sign: you sell for 100 what is then worth 110 – that is a loss.') },
          { value: -600, message: L('Du hast nur die Verluste gezählt. An den 40 Käufen in der Welt „90“ verdienst du je 10.', 'You only counted the losses. On the 40 buys in the “90” world you earn 10 each.') },
          { value: 0, message: L('Die uninformierten Käufe gleichen sich aus – die informierten nicht.', 'The uninformed buys cancel out – the informed ones don’t.') }
        ],
        scaffold: {
          body: L('<p>Was bringen dir die 80 <strong>uninformierten</strong> Käufer zusammen?</p>', '<p>What do the 80 <strong>uninformed</strong> buyers bring you in total?</p>'),
          options: [
            { value: 0, label: '0' },
            { value: -400, label: '−400', why: L('An den 40 in der Welt „90“ verdienst du je 10.', 'On the 40 in the “90” world you earn 10 each.') },
            { value: 400, label: '+400', why: L('An den 40 in der Welt „110“ verlierst du je 10.', 'On the 40 in the “110” world you lose 10 each.') }
          ],
          answer: 0,
          explain: L('Genau: 40 kosten je 10, 40 bringen je 10. Bleiben die 20 Informierten.', 'Exactly: 40 cost 10 each, 40 bring 10 each. That leaves the 20 informed buyers.')
        },
        explain: L(T`<p>60 Käufe in der Welt „110“ kosten je 10, 40 in der Welt „90“ bringen je 10: \(-600 + 400 = -200\). Das sind genau die 20 Informierten mal 10.</p><p>Das heißt <strong>adverse Selektion</strong>: Wer bei dir kauft, tut das besonders oft dann, wenn es für dich schlecht ausgeht.</p>`,
          T`<p>60 buys in the “110” world cost 10 each, 40 in the “90” world bring 10 each: \(-600 + 400 = -200\). That is exactly the 20 informed buyers times 10.</p><p>This is called <strong>adverse selection</strong>: the people who buy from you do so especially often when it turns out badly for you.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du verlangst von Käufern stattdessen den Preis \(a\), den <strong>Ask</strong>. Dann kosten dich 60 Käufe je \(110 - a\), und 40 bringen je \(a - 90\). Bei welchem \(a\) gleicht sich das genau aus?</p>`,
          T`<p>Instead, you charge buyers the price \(a\), the <strong>ask</strong>. Then 60 buys cost you \(110 - a\) each, and 40 bring you \(a - 90\) each. At which \(a\) does this balance exactly?</p>`),
        answer: ASK,
        tol: PRICE,
        percentHint: false,
        hint: L('Probiere Preise zwischen 100 und 110 aus, etwa 101, 102 und 103.', 'Try prices between 100 and 110, such as 101, 102 and 103.'),
        mistakes: [
          { value: MID, message: L('Beim Mittelkurs verlierst du 200. Du musst mehr verlangen.', 'At the mid-price you lose 200. You have to charge more.') },
          { value: VH, message: L('Bei 110 verlierst du nie, gewinnst aber an jedem Kauf in der Welt „90“ – das ist mehr als ausgeglichen.', 'At 110 you never lose, but you gain on every buy in the “90” world – that is more than balanced.') },
          { value: 105, message: L('105 ist zu hoch: 60 · 5 = 300 Verlust gegen 40 · 15 = 600 Gewinn.', '105 is too high: a loss of 60 · 5 = 300 against a gain of 40 · 15 = 600.') }
        ],
        explain: L(T`<p>\(60 \cdot (110 - 102) = 480\) und \(40 \cdot (102 - 90) = 480\): ausgeglichen. Kürzer: \(a = 0{,}6 \cdot 110 + 0{,}4 \cdot 90 = ${tex(ASK)}\) – die beiden Werte, gewichtet mit den Wahrscheinlichkeiten <em>nach</em> einem Kauf.</p>`,
          T`<p>\(60 \cdot (110 - 102) = 480\) and \(40 \cdot (102 - 90) = 480\): balanced. In short: \(a = 0.6 \cdot 110 + 0.4 \cdot 90 = ${tex(ASK)}\) – the two values, weighted with the probabilities <em>after</em> a buy.</p>`)
      },
      {
        type: 'choice',
        given: L('Nach der Nachricht ist die Aktie 110 oder 90 wert.', 'After the news the stock is worth 110 or 90.'),
        body: L('<p>Genauso für Verkäufer: Nach einem Verkauf wird die Aktie nur mit 40 % 110 wert. Zu welchem Preis, dem <strong>Bid</strong>, kannst du Verkäufern die Aktie abkaufen, ohne im Mittel zu verlieren?</p>',
          '<p>The same for sellers: after a sell, the stock is worth 110 with only 40% probability. At which price, the <strong>bid</strong>, can you buy the stock from sellers without losing on average?</p>'),
        options: [
          { value: 98, label: '98' },
          { value: 100, label: '100', why: L('Beim Mittelkurs verlierst du an Verkäufern genauso wie vorher an Käufern.', 'At the mid-price you lose on sellers just as you did on buyers.') },
          { value: 102, label: '102', why: L('Das ist der Ask. Ein Verkauf deutet eher auf 90 hin – du musst weniger bieten.', 'That is the ask. A sell points rather towards 90 – you have to bid less.') }
        ],
        answer: BID,
        layout: 'grid',
        explain: L(T`<p>\(0{,}4 \cdot 110 + 0{,}6 \cdot 90 = ${tex(BID)}\). Deine Quote lautet also 98 zu 102: ein <strong>Spread</strong> von ${tex(ASK - BID)} – allein wegen der Informierten.</p>`,
          T`<p>\(0.4 \cdot 110 + 0.6 \cdot 90 = ${tex(BID)}\). So your quote is 98 to 102: a <strong>spread</strong> of ${tex(ASK - BID)} – purely because of the informed traders.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Mit dem Regler änderst du den Anteil der Informierten. Kurz vor Quartalszahlen wissen mehr Händler Bescheid. Was tut ein Market Maker dann?</p>', '<p>The slider changes the share of informed traders. Shortly before quarterly results, more traders are in the know. What does a market maker do then?</p>'),
        widget: spreadExplorer,
        options: [
          { value: 'wider', label: L('Er macht den Spread breiter', 'They widen the spread') },
          { value: 'narrower', label: L('Er macht den Spread enger, um mehr zu handeln', 'They narrow the spread to trade more'), why: L('Mehr Handel mit Informierten heißt mehr Verluste. Schau, wohin Bid und Ask im Bild wandern.', 'More trading with informed traders means more losses. Look where bid and ask move in the picture.') },
          { value: 'same', label: L('Nichts – der Spread hängt nur von den Kosten ab', 'Nothing – the spread depends only on costs'), why: L('Im Bild hängen Bid und Ask direkt vom Anteil der Informierten ab.', 'In the picture, bid and ask depend directly on the share of informed traders.') }
        ],
        answer: 'wider',
        explain: L('<p>Bei 20 % Informierten: ' + num(gmBid(0.2), 2) + ' zu ' + num(gmAsk(0.2), 2) + '. Bei 50 %: ' + num(gmBid(0.5), 2) + ' zu ' + num(gmAsk(0.5), 2) + '. Ohne Informierte wäre der Spread hier null. Je mehr Informierte, desto mehr verrät jede Order – und desto breiter der Spread.</p>',
          '<p>With 20% informed traders: ' + num(gmBid(0.2), 2) + ' to ' + num(gmAsk(0.2), 2) + '. With 50%: ' + num(gmBid(0.5), 2) + ' to ' + num(gmAsk(0.5), 2) + '. Without informed traders the spread would be zero here. The more informed traders, the more each order reveals – and the wider the spread.</p>')
      },
      {
        type: 'choice',
        given: L('Eine Aktie wird nach einer Nachricht 110 oder 90 wert, je mit 50 %; 20 % der Händler sind informiert und kaufen, wenn die Aktie 110 wert wird, sonst verkaufen sie; die übrigen 80 % kaufen oder verkaufen zufällig, je zur Hälfte.',
          'After some news a stock will be worth 110 or 90, each with 50%; 20% of traders are informed and buy if the stock will be worth 110, otherwise they sell; the other 80% buy or sell at random, half and half.'),
        body: L('<p>Bei Bid 98 und Ask 102 macht der Market Maker im Mittel weder Gewinn noch Verlust. Wer bezahlt dann eigentlich den Spread?</p>', '<p>With a bid of 98 and an ask of 102, the market maker makes neither profit nor loss on average. So who actually pays the spread?</p>'),
        options: [
          { value: 'uninf', label: L('Die Uninformierten – sie handeln im Mittel mit Verlust', 'The uninformed traders – they trade at a loss on average') },
          { value: 'inf', label: L('Die Informierten', 'The informed traders'), why: L('Sie verdienen weiterhin: Sie kaufen für 102, was 110 wert wird.', 'They still profit: they buy for 102 what will be worth 110.') },
          { value: 'nobody', label: L('Niemand – der Spread ist reiner Gewinn', 'Nobody – the spread is pure profit'), why: L('Im Modell gleicht der Spread nur aus, was der Market Maker an die Informierten verliert.', 'In the model the spread only makes up for what the market maker loses to the informed traders.') }
        ],
        answer: 'uninf',
        explain: L('<p>Bei 100 Käufen zu 102 verliert der Market Maker an die 20 Informierten je 8, zusammen 160. An den 80 Uninformierten gewinnt er zusammen 160 (40 · (−8) + 40 · 12). Das ist die Idee des <strong>Glosten-Milgrom-Modells</strong> (1985): Der Spread schützt vor Informierten und wird von Uninformierten bezahlt.</p>',
          '<p>With 100 buys at 102, the market maker loses 8 to each of the 20 informed traders, 160 in total. From the 80 uninformed traders he gains 160 in total (40 · (−8) + 40 · 12). This is the idea of the <strong>Glosten–Milgrom model</strong> (1985): the spread protects against informed traders and is paid for by uninformed ones.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine andere Aktie wird 105 oder 95 wert, je mit 50 %. 30 % der Händler sind informiert, die übrigen kaufen oder verkaufen zufällig, je zur Hälfte. Ein Kauf kommt an. Wie wahrscheinlich wird die Aktie 105 wert?</p>',
          '<p>Another stock will be worth 105 or 95, each with 50%. 30% of traders are informed; the rest buy or sell at random, half and half. A buy comes in. How likely is the stock to be worth 105?</p>'),
        answer: P_HB2,
        mistakes: [
          { value: 0.5, message: L('Das ist die Wahrscheinlichkeit vor dem Kauf.', 'That is the probability before the buy.') },
          { value: 0.3, message: L('Das ist der Anteil der Informierten, nicht die Wahrscheinlichkeit für den Wert.', 'That is the share of informed traders, not the probability of the value.') },
          { value: P_HB2 / 2, message: L('65 von 200 – unter der Bedingung „Kauf“ zählen nur die 100 Käufe.', '65 of 200 – given “buy”, only the 100 buys count.') }
        ],
        explain: L(T`<p>Je 100 Händler: In der Welt „105“ kaufen \(30 + 35 = 65\), in der Welt „95“ nur 35. \(\tfrac{65}{65 + 35} = ${tex(P_HB2)}\).</p>`,
          T`<p>Per 100 traders: in the “105” world \(30 + 35 = 65\) buy, in the “95” world only 35. \(\tfrac{65}{65 + 35} = ${tex(P_HB2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Aktie wird 55 oder 45 wert, je mit 50 %; 20 % der Händler sind informiert. Welchen Ask musst du mindestens verlangen, um an Käufern im Mittel nicht zu verlieren?</p>',
          '<p>A stock will be worth 55 or 45, each with 50%; 20% of traders are informed. What is the lowest ask you can charge without losing to buyers on average?</p>'),
        answer: ASK2,
        tol: PRICE,
        percentHint: false,
        mistakes: [
          { value: 50, message: L('Beim Mittelkurs verlierst du an die Informierten.', 'At the mid-price you lose to the informed traders.') },
          { value: 55, message: L('Bei 55 verlierst du nie – aber das ist mehr als nötig.', 'At 55 you never lose – but that is more than necessary.') },
          { value: 52, message: L('Nach einem Kauf ist der Wert mit 60 % bei 55. Gewichte die beiden Werte damit.', 'After a buy the value is 55 with probability 60%. Weight the two values with that.') }
        ],
        explain: L(T`<p>Nach einem Kauf ist \(P(55) = 0{,}6\), also Ask \(= 0{,}6 \cdot 55 + 0{,}4 \cdot 45 = ${tex(ASK2)}\). Der Bid liegt entsprechend bei 49 – ein Spread von 2.</p>`,
          T`<p>After a buy, \(P(55) = 0.6\), so ask \(= 0.6 \cdot 55 + 0.4 \cdot 45 = ${tex(ASK2)}\). The bid is correspondingly 49 – a spread of 2.</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Two-stage settings: first stage A (probability p) or not A, second stage B with q1 after A and q2 otherwise.
  const CTX = [
    {
      ps: [0.3, 0.4, 0.6, 0.7], q1s: [0.2, 0.25, 0.3, 0.35, 0.4], q2s: [0.05, 0.1, 0.15],
      a: L('Kauf', 'buy'), b: L('groß', 'large'),
      first: (p) => L(T`Eine Marktorder ist mit Wahrscheinlichkeit \(${tex(p)}\) ein Kauf, sonst ein Verkauf.`, T`A market order is a buy with probability \(${tex(p)}\), otherwise a sell.`),
      cond: (q1, q2) => L(T`Käufe sind mit Wahrscheinlichkeit \(${tex(q1)}\) groß, Verkäufe mit \(${tex(q2)}\).`, T`Buys are large with probability \(${tex(q1)}\), sells with probability \(${tex(q2)}\).`),
      total: (t) => L(T`Insgesamt ist ein Anteil \(${tex(t, 4)}\) aller Orders groß.`, T`Overall, a share \(${tex(t, 4)}\) of all orders is large.`),
      ask: {
        AB: L('Wie wahrscheinlich ist eine Order ein <strong>großer Kauf</strong>?', 'How likely is an order to be a <strong>large buy</strong>?'),
        AnB: L('Wie wahrscheinlich ist eine Order ein <strong>kleiner Kauf</strong>?', 'How likely is an order to be a <strong>small buy</strong>?'),
        nAB: L('Wie wahrscheinlich ist eine Order ein <strong>großer Verkauf</strong>?', 'How likely is an order to be a <strong>large sell</strong>?'),
        B: L('Wie wahrscheinlich ist eine Order <strong>groß</strong>?', 'How likely is an order to be <strong>large</strong>?'),
        AgB: L('Eine Order ist groß. Wie wahrscheinlich ist sie ein <strong>Kauf</strong>?', 'An order is large. How likely is it to be a <strong>buy</strong>?'),
        A: L('Wie groß ist der Anteil der Käufe?', 'What is the share of buys?')
      }
    },
    {
      ps: [0.1, 0.2, 0.3, 0.4], q1s: [0.4, 0.5, 0.6], q2s: [0.05, 0.1, 0.15, 0.2],
      a: L('Regen', 'rain'), b: L('zu spät', 'late'),
      first: (p) => L(T`Es regnet an einem Anteil \(${tex(p)}\) der Tage.`, T`It rains on a share \(${tex(p)}\) of days.`),
      cond: (q1, q2) => L(T`An Regentagen kommst du mit Wahrscheinlichkeit \(${tex(q1)}\) zu spät, an trockenen Tagen mit \(${tex(q2)}\).`, T`On rainy days you are late with probability \(${tex(q1)}\), on dry days with probability \(${tex(q2)}\).`),
      total: (t) => L(T`Insgesamt kommst du an einem Anteil \(${tex(t, 4)}\) der Tage zu spät.`, T`Overall, you are late on a share \(${tex(t, 4)}\) of days.`),
      ask: {
        AB: L('Wie wahrscheinlich regnet es an einem Tag <strong>und</strong> du kommst zu spät?', 'How likely is it that on a given day it rains <strong>and</strong> you are late?'),
        AnB: L('Wie wahrscheinlich regnet es an einem Tag <strong>und</strong> du kommst pünktlich?', 'How likely is it that on a given day it rains <strong>and</strong> you are on time?'),
        nAB: L('Wie wahrscheinlich bleibt es an einem Tag trocken <strong>und</strong> du kommst trotzdem zu spät?', 'How likely is it that on a given day it stays dry <strong>and</strong> you are late anyway?'),
        B: L('Wie wahrscheinlich kommst du an einem zufälligen Tag zu spät?', 'How likely are you to be late on a random day?'),
        AgB: L('Heute kommst du zu spät. Wie wahrscheinlich hat es geregnet?', 'Today you are late. How likely is it that it rained?'),
        A: L('An welchem Anteil der Tage regnet es?', 'On what share of days does it rain?')
      }
    },
    {
      ps: [0.2, 0.25, 0.3, 0.4], q1s: [0.5, 0.6, 0.7, 0.8], q2s: [0.1, 0.15, 0.2, 0.25],
      a: L('hektisch', 'busy'), b: L('Fill', 'fill'),
      first: (p) => L(T`Der Markt ist mit Wahrscheinlichkeit \(${tex(p)}\) hektisch, sonst ruhig.`, T`The market is busy with probability \(${tex(p)}\), otherwise calm.`),
      cond: (q1, q2) => L(T`Deine Quote im Orderbuch wird in hektischen Phasen mit Wahrscheinlichkeit \(${tex(q1)}\) gefüllt, in ruhigen mit \(${tex(q2)}\).`, T`Your quote in the order book gets filled with probability \(${tex(q1)}\) in busy phases and \(${tex(q2)}\) in calm ones.`),
      total: (t) => L(T`Über einen langen Zeitraum wird deine Quote in einem Anteil \(${tex(t, 4)}\) der Fälle gefüllt.`, T`Over a long period, your quote gets filled in a share \(${tex(t, 4)}\) of cases.`),
      ask: {
        AB: L('Wie wahrscheinlich ist der Markt hektisch <strong>und</strong> deine Quote wird gefüllt?', 'How likely is it that the market is busy <strong>and</strong> your quote gets filled?'),
        AnB: L('Wie wahrscheinlich ist der Markt hektisch <strong>und</strong> deine Quote wird nicht gefüllt?', 'How likely is it that the market is busy <strong>and</strong> your quote is not filled?'),
        nAB: L('Wie wahrscheinlich ist der Markt ruhig <strong>und</strong> deine Quote wird trotzdem gefüllt?', 'How likely is it that the market is calm <strong>and</strong> your quote still gets filled?'),
        B: L('Wie wahrscheinlich wird deine Quote gefüllt?', 'How likely is your quote to be filled?'),
        AgB: L('Deine Quote wurde gerade gefüllt. Wie wahrscheinlich ist der Markt hektisch?', 'Your quote has just been filled. How likely is it that the market is busy?'),
        A: L('Welchen Anteil der Zeit ist der Markt hektisch?', 'For what share of the time is the market busy?')
      }
    },
    {
      ps: [0.3, 0.4, 0.6, 0.7], q1s: [0.01, 0.02, 0.03], q2s: [0.04, 0.05, 0.06, 0.08],
      a: 'A', b: L('defekt', 'faulty'),
      first: (p) => L(T`Maschine A stellt einen Anteil \(${tex(p)}\) aller Teile her, Maschine B den Rest.`, T`Machine A makes a share \(${tex(p)}\) of all parts, machine B the rest.`),
      cond: (q1, q2) => L(T`Ein Teil von A ist mit Wahrscheinlichkeit \(${tex(q1)}\) defekt, ein Teil von B mit \(${tex(q2)}\).`, T`A part from A is faulty with probability \(${tex(q1)}\), a part from B with probability \(${tex(q2)}\).`),
      total: (t) => L(T`Insgesamt ist ein Anteil \(${tex(t, 4)}\) aller Teile defekt.`, T`Overall, a share \(${tex(t, 4)}\) of all parts is faulty.`),
      ask: {
        AB: L('Wie wahrscheinlich stammt ein zufälliges Teil von A <strong>und</strong> ist defekt?', 'How likely is a random part to come from A <strong>and</strong> be faulty?'),
        AnB: L('Wie wahrscheinlich stammt ein zufälliges Teil von A <strong>und</strong> ist in Ordnung?', 'How likely is a random part to come from A <strong>and</strong> be fine?'),
        nAB: L('Wie wahrscheinlich stammt ein zufälliges Teil von B <strong>und</strong> ist defekt?', 'How likely is a random part to come from B <strong>and</strong> be faulty?'),
        B: L('Wie wahrscheinlich ist ein zufälliges Teil defekt?', 'How likely is a random part to be faulty?'),
        AgB: L('Ein Teil ist defekt. Wie wahrscheinlich stammt es von Maschine A?', 'A part is faulty. How likely is it to come from machine A?'),
        A: L('Welchen Anteil der Teile stellt Maschine A her?', 'What share of the parts does machine A make?')
      }
    }
  ];

  // The given value would be accepted as the answer; a value agrees with the answer to three significant digits.
  const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));
  const coincides = (answer, values) => values.some((v) => Number(v.toPrecision(3)) === Number(answer.toPrecision(3)));

  // A tree setting, drawn again while bad(setting) holds: an answer that repeats a given value, or a
  // diagnosed mistake that gives the right answer (for P(busy) = P(fill) the two conditionals agree).
  function setting(rng, bad) {
    let s;
    do {
      const c = rng.pick(CTX);
      s = { c, p: rng.pick(c.ps), q1: rng.pick(c.q1s), q2: rng.pick(c.q2s) };
    } while (bad && bad(s));
    return s;
  }

  // Difficulty 1: multiply along one path.
  function pathTask(rng) {
    const { c, p, q1, q2 } = setting(rng, (s) => repeats(s.p * s.q1, [s.p, s.q1, s.q2]));
    const ans = p * q1;
    return {
      prompt: '<p>' + c.first(p) + ' ' + c.cond(q1, q2) + '</p><p>' + c.ask.AB + '</p>',
      answer: ans,
      hints: [L('Pfadregel: Entlang eines Pfads im Baum werden die Wahrscheinlichkeiten multipliziert.', 'Path rule: along a path in the tree, the probabilities are multiplied.')],
      solution: L(T`Pfadregel: \(P(\text{${c.a}} \cap \text{${c.b}}) = ${tex(p)} \cdot ${tex(q1)} = ${tex(ans, 4)}\).`, T`Path rule: \(P(\text{${c.a}} \cap \text{${c.b}}) = ${tex(p)} \cdot ${tex(q1)} = ${tex(ans, 4)}\).`),
      mistakes: [
        { value: p + q1, message: L('Entlang eines Pfads wird multipliziert, nicht addiert.', 'Along a path you multiply, not add.') },
        { value: q1, message: L('Das ist nur der zweite Ast, eine bedingte Wahrscheinlichkeit. Multipliziere mit dem ersten Ast.', 'That is only the second branch, a conditional probability. Multiply by the first branch.') }
      ]
    };
  }

  // Difficulty 1: natural frequencies through two stages.
  function countTask(rng) {
    const days = rng.bernoulli(0.5);
    const N = days ? rng.pick([200, 1000]) : rng.pick([200, 1000, 2000]);
    const p = days ? rng.pick([0.1, 0.2, 0.3]) : rng.pick([0.3, 0.4, 0.5, 0.6, 0.7]);
    const q = days ? rng.pick([0.25, 0.4, 0.5, 0.6]) : rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]);
    const n1 = Math.round(N * p);
    const ans = Math.round(N * p * q);
    const prompt = days
      ? L('<p>Du betrachtest ' + N + ' Arbeitstage. An ' + pct(p, 0) + ' davon regnet es, und an Regentagen kommst du in ' + pct(q, 0) + ' der Fälle zu spät. An wie vielen Tagen regnet es <strong>und</strong> du kommst zu spät?</p>',
        '<p>You look at ' + N + ' working days. It rains on ' + pct(p, 0) + ' of them, and on rainy days you are late ' + pct(q, 0) + ' of the time. On how many days does it rain <strong>and</strong> you are late?</p>')
      : L('<p>Von ' + N + ' Marktorders sind ' + pct(p, 0) + ' Käufe, und von den Käufen sind ' + pct(q, 0) + ' groß. Wie viele <strong>große Käufe</strong> erwartest du?</p>',
        '<p>Of ' + N + ' market orders, ' + pct(p, 0) + ' are buys, and ' + pct(q, 0) + ' of the buys are large. How many <strong>large buys</strong> do you expect?</p>');
    return {
      prompt,
      answer: ans,
      tol: COUNT,
      percentHint: false,
      hints: [L('Rechne Stufe für Stufe: erst die erste Verzweigung, dann den Anteil davon.', 'Work stage by stage: first the first fork, then the share of that.')],
      solution: L('Erste Stufe: ' + pct(p, 0) + ' von ' + N + ' sind ' + n1 + '. Zweite Stufe: ' + pct(q, 0) + ' von ' + n1 + ' sind ' + ans + '.',
        'First stage: ' + pct(p, 0) + ' of ' + N + ' is ' + n1 + '. Second stage: ' + pct(q, 0) + ' of ' + n1 + ' is ' + ans + '.'),
      mistakes: [
        { value: Math.round(N * q), message: L('Der zweite Anteil bezieht sich nur auf die erste Gruppe, nicht auf alle.', 'The second share refers only to the first group, not to all of them.') },
        { value: n1, message: L('Das ist erst die erste Stufe.', 'That is only the first stage.') }
      ]
    };
  }

  // Difficulty 1: a conditional probability read off natural frequencies.
  function countBayesTask(rng) {
    if (rng.bernoulli(0.5)) {
      const buys = 1000 * rng.pick([0.4, 0.5, 0.6, 0.7]);
      const sells = 1000 - buys;
      const bl = Math.round(buys * rng.pick([0.2, 0.25, 0.3, 0.35, 0.4, 0.5]));
      const sl = Math.round(sells * rng.pick([0.1, 0.15, 0.2]));
      const ans = bl / (bl + sl);
      return {
        prompt: L('<p>Von 1000 Marktorders sind ' + buys + ' Käufe, davon ' + bl + ' groß. Von den ' + sells + ' Verkäufen sind ' + sl + ' groß.</p><p>Eine der großen Orders wird zufällig gezogen. Wie wahrscheinlich ist sie ein <strong>Kauf</strong>?</p>',
          '<p>Of 1000 market orders, ' + buys + ' are buys, ' + bl + ' of them large. Of the ' + sells + ' sells, ' + sl + ' are large.</p><p>One of the large orders is drawn at random. How likely is it to be a <strong>buy</strong>?</p>'),
        answer: ans,
        hints: [L('Zähle zuerst alle großen Orders.', 'First count all large orders.')],
        solution: L(T`Große Orders: \(${bl} + ${sl} = ${bl + sl}\), davon ${bl} Käufe: \(\tfrac{${bl}}{${bl + sl}} \approx ${tex(ans, 3)}\).`,
          T`Large orders: \(${bl} + ${sl} = ${bl + sl}\), of which ${bl} are buys: \(\tfrac{${bl}}{${bl + sl}} \approx ${tex(ans, 3)}\).`),
        mistakes: [
          { value: bl / buys, message: L('Das ist der Anteil großer Orders unter den Käufen – die Bedingung ist vertauscht.', 'That is the share of large orders among the buys – the condition is reversed.') },
          { value: bl / 1000, message: L('Teile durch die großen Orders, nicht durch alle 1000.', 'Divide by the large orders, not by all 1000.') }
        ]
      };
    }
    const N = 10000;
    const ill = rng.pick([100, 200, 500]);
    const tp = Math.round(ill * rng.pick([0.8, 0.9, 0.95]));
    const fp = Math.round((N - ill) * rng.pick([0.02, 0.05, 0.1]));
    const ans = tp / (tp + fp);
    return {
      prompt: L('<p>Von ' + num(N) + ' getesteten Menschen sind ' + ill + ' krank; ' + tp + ' von ihnen testen positiv. Von den ' + num(N - ill) + ' Gesunden testen ' + fp + ' fälschlich positiv.</p><p>Jemand testet positiv. Wie wahrscheinlich ist die Person <strong>krank</strong>?</p>',
        '<p>Of ' + num(N) + ' people tested, ' + ill + ' are ill; ' + tp + ' of them test positive. Of the ' + num(N - ill) + ' healthy people, ' + fp + ' wrongly test positive.</p><p>Someone tests positive. How likely is that person to be <strong>ill</strong>?</p>'),
      answer: ans,
      hints: [L('Zähle zuerst alle positiven Tests.', 'First count all positive tests.')],
      solution: L(T`Positiv sind \(${tp} + ${fp} = ${tp + fp}\), davon ${tp} krank: \(\tfrac{${tp}}{${tp + fp}} \approx ${tex(ans, 3)}\).`,
        T`\(${tp} + ${fp} = ${tp + fp}\) test positive, ${tp} of them ill: \(\tfrac{${tp}}{${tp + fp}} \approx ${tex(ans, 3)}\).`),
      mistakes: [
        { value: tp / ill, message: L('Das ist die Trefferquote des Tests – die Bedingung ist vertauscht.', 'That is the test’s hit rate – the condition is reversed.') },
        { value: tp / fp, message: L('Teile durch alle Positiven, auch die echten Treffer.', 'Divide by all positives, including the true hits.') }
      ]
    };
  }

  // Difficulty 2: the law of total probability.
  function totalTask(rng) {
    const { c, p, q1, q2 } = setting(rng, (s) => {
      const t = s.p * s.q1 + (1 - s.p) * s.q2;
      return repeats(t, [s.p, s.q1, s.q2]) || coincides(t, [(s.q1 + s.q2) / 2, s.p * s.q1]);
    });
    const x1 = p * q1;
    const x2 = (1 - p) * q2;
    const ans = x1 + x2;
    const sum = T`\(${tex(p)} \cdot ${tex(q1)} + ${tex(1 - p)} \cdot ${tex(q2)} = ${tex(x1, 4)} + ${tex(x2, 4)} = ${tex(ans, 4)}\)`;
    return {
      prompt: '<p>' + c.first(p) + ' ' + c.cond(q1, q2) + '</p><p>' + c.ask.B + '</p>',
      answer: ans,
      hints: [L('Zwei Pfade führen dorthin: Multipliziere entlang jedes Pfads, dann addiere.', 'Two paths lead there: multiply along each path, then add.')],
      solution: L('Totale Wahrscheinlichkeit: ', 'Law of total probability: ') + sum + '.',
      mistakes: [
        { value: (q1 + q2) / 2, message: L('Der einfache Mittelwert übersieht, wie häufig die beiden Fälle sind.', 'The simple average ignores how common the two cases are.') },
        { value: q1 + q2, message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') },
        { value: x1, message: L('Das ist nur ein Pfad. Auch der zweite Fall führt dorthin.', 'That is only one path. The second case leads there too.') }
      ]
    };
  }

  // Difficulty 2: Bayes' rule.
  function bayesTask(rng) {
    const { c, p, q1, q2 } = setting(rng, (s) => {
      const post = s.p * s.q1 / (s.p * s.q1 + (1 - s.p) * s.q2);
      return repeats(post, [s.p, s.q1, s.q2]) || coincides(post, [s.p * s.q1]);
    });
    const x1 = p * q1;
    const x2 = (1 - p) * q2;
    const tot = x1 + x2;
    const ans = x1 / tot;
    return {
      prompt: '<p>' + c.first(p) + ' ' + c.cond(q1, q2) + '</p><p>' + c.ask.AgB + '</p>',
      answer: ans,
      hints: [
        L('Berechne zuerst die totale Wahrscheinlichkeit der Beobachtung.', 'First compute the total probability of the observation.'),
        L('Bayes: der passende Pfad geteilt durch alle Pfade, die zur Beobachtung führen.', 'Bayes: the matching path divided by all paths that lead to the observation.')
      ],
      solution: T`\(P(\text{${c.a}} \mid \text{${c.b}}) = \dfrac{${tex(p)} \cdot ${tex(q1)}}{${tex(p)} \cdot ${tex(q1)} + ${tex(1 - p)} \cdot ${tex(q2)}} = \dfrac{${tex(x1, 4)}}{${tex(tot, 4)}} \approx ${tex(ans, 3)}\).`,
      mistakes: [
        { value: q1, message: L(T`Das ist \(P(\text{${c.b}} \mid \text{${c.a}})\). Gefragt ist die umgekehrte Bedingung.`, T`That is \(P(\text{${c.b}} \mid \text{${c.a}})\). The question asks for the reversed condition.`) },
        { value: p, message: L('Das ist die Wahrscheinlichkeit vor der Beobachtung.', 'That is the probability before the observation.') },
        { value: x1, message: L('Das ist der Pfad. Teile ihn noch durch die Wahrscheinlichkeit der Beobachtung.', 'That is the path. Divide it by the probability of the observation.') }
      ]
    };
  }

  // Difficulty 2: a path through a complementary branch.
  function complementTask(rng) {
    const firstPath = rng.bernoulli(0.5);
    const { c, p, q1, q2 } = setting(rng, (s) => {
      const x = firstPath ? s.p * (1 - s.q1) : (1 - s.p) * s.q2;
      const wrong = firstPath ? [s.p * s.q1, 1 - s.p * s.q1] : [s.p * s.q2, (1 - s.p) * (1 - s.q2)];
      return repeats(x, [s.p, s.q1, s.q2]) || coincides(x, wrong);
    });
    const ans = firstPath ? p * (1 - q1) : (1 - p) * q2;
    const solution = firstPath
      ? T`\(${tex(p)} \cdot (1 - ${tex(q1)}) = ${tex(p)} \cdot ${tex(1 - q1)} = ${tex(ans, 4)}\).`
      : T`\((1 - ${tex(p)}) \cdot ${tex(q2)} = ${tex(1 - p)} \cdot ${tex(q2)} = ${tex(ans, 4)}\).`;
    return {
      prompt: '<p>' + c.first(p) + ' ' + c.cond(q1, q2) + '</p><p>' + (firstPath ? c.ask.AnB : c.ask.nAB) + '</p>',
      answer: ans,
      hints: [L('Ergänze zuerst den fehlenden Ast: Die Äste aus einem Knoten ergeben zusammen 1.', 'First fill in the missing branch: the branches leaving a node add up to 1.')],
      solution,
      mistakes: firstPath
        ? [
          { value: p * q1, message: L('Das ist der Pfad zum anderen Ast. Der gesuchte Ast trägt die Gegenwahrscheinlichkeit.', 'That is the path to the other branch. The branch you need carries the complementary probability.') },
          { value: 1 - p * q1, message: L('Das ist das Gegenereignis des anderen Pfads – dazu gehören auch Pfade über den anderen ersten Ast.', 'That is the complement of the other path – it also contains paths through the other first branch.') }
        ]
        : [
          { value: p * q2, message: L('Der erste Ast führt hier zum Gegenfall: Er trägt 1 minus die angegebene Wahrscheinlichkeit.', 'The first branch leads to the other case here: it carries 1 minus the given probability.') },
          { value: (1 - p) * (1 - q2), message: L('Am zweiten Ast steht die angegebene Wahrscheinlichkeit, nicht ihr Gegenteil.', 'The second branch carries the given probability, not its complement.') }
        ]
    };
  }

  // Difficulty 3: rare events and false alarms.
  const ALARMS = [
    (b, s, f) => L(T`Eine Krankheit betrifft einen Anteil \(${tex(b)}\) der Bevölkerung. Ein Test erkennt Kranke mit Wahrscheinlichkeit \(${tex(s)}\), schlägt aber auch bei Gesunden mit Wahrscheinlichkeit \(${tex(f)}\) an. Jemand testet positiv. Wie wahrscheinlich ist die Person krank?`,
      T`A disease affects a share \(${tex(b)}\) of the population. A test detects ill people with probability \(${tex(s)}\), but also goes off for healthy people with probability \(${tex(f)}\). Someone tests positive. How likely is that person to be ill?`),
    (b, s, f) => L(T`Ein Anteil \(${tex(b)}\) aller Kartenzahlungen ist Betrug. Das Prüfsystem schlägt bei Betrug mit Wahrscheinlichkeit \(${tex(s)}\) Alarm, bei echten Zahlungen mit \(${tex(f)}\). Eine Zahlung löst Alarm aus. Wie wahrscheinlich ist sie Betrug?`,
      T`A share \(${tex(b)}\) of all card payments are fraudulent. The checking system raises an alarm for fraud with probability \(${tex(s)}\), and for genuine payments with probability \(${tex(f)}\). A payment triggers an alarm. How likely is it to be fraud?`),
    (b, s, f) => L(T`Ein Anteil \(${tex(b)}\) aller Trades an einer Börse ist manipulativ. Die Überwachung markiert manipulative Trades mit Wahrscheinlichkeit \(${tex(s)}\) und normale mit \(${tex(f)}\). Ein Trade wird markiert. Wie wahrscheinlich ist er manipulativ?`,
      T`A share \(${tex(b)}\) of all trades on an exchange are manipulative. Surveillance flags manipulative trades with probability \(${tex(s)}\) and normal ones with probability \(${tex(f)}\). A trade gets flagged. How likely is it to be manipulative?`)
  ];

  function alarmTask(rng) {
    const b = rng.pick([0.002, 0.005, 0.01, 0.02, 0.05]);
    const s = rng.pick([0.8, 0.9, 0.95, 0.99]);
    const f = rng.pick([0.01, 0.02, 0.05, 0.1]);
    const N = 100000;
    const events = Math.round(N * b);
    const tp = Math.round(events * s);
    const others = N - events;
    const fp = Math.round(others * f);
    const ans = tp / (tp + fp);
    return {
      prompt: '<p>' + rng.pick(ALARMS)(b, s, f) + '</p>',
      answer: ans,
      hints: [
        L('Stell dir 100 000 Fälle vor und zähle echte Treffer und Fehlalarme.', 'Imagine 100,000 cases and count true hits and false alarms.'),
        L('Gesucht ist: echte Treffer geteilt durch alle Alarme.', 'You want: true hits divided by all alarms.')
      ],
      solution: L('Mit ' + num(N) + ' Fällen: ' + num(events) + ' echte, davon ' + num(tp) + ' erkannt; ' + num(others) + ' andere, davon ' + num(fp) + ' Fehlalarme. ',
        'With ' + num(N) + ' cases: ' + num(events) + ' real ones, ' + num(tp) + ' of them detected; ' + num(others) + ' others, ' + num(fp) + ' of them false alarms. ') +
        T`\(\dfrac{${tp}}{${tp} + ${fp}} \approx ${tex(ans, 3)}\).`,
      mistakes: [
        { value: s, message: L('Das ist die Trefferquote – die Bedingung ist vertauscht.', 'That is the hit rate – the condition is reversed.') },
        { value: b, message: L('Das ist die Basisrate ohne den Alarm.', 'That is the base rate without the alarm.') },
        { value: 1 - f, message: L('Das ist der Anteil der normalen Fälle, die keinen Alarm auslösen – nicht die gesuchte Wahrscheinlichkeit.', 'That is the share of normal cases that trigger no alarm – not the probability asked for.') }
      ]
    };
  }

  // Difficulty 3: informed traders and the break-even quotes (Glosten–Milgrom intuition).
  function informedTask(rng) {
    const M = rng.pick([50, 100, 200]);
    const d = rng.pick([10, 20]);
    const mu = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5]);
    const hi = M + d;
    const lo = M - d;
    const post = (1 + mu) / 2;
    const ask = round6(post * hi + (1 - post) * lo);
    const bid = round6((1 - post) * hi + post * lo);
    const spread = round6(ask - bid);
    const kind = rng.pick(['post', 'ask', 'bid', 'spread']);
    const setup = L('<p>Eine Aktie wird nach einer Nachricht ' + hi + ' oder ' + lo + ' wert sein, beides mit Wahrscheinlichkeit 50 %. ' + pct(mu, 0) + ' der Händler kennen die Nachricht schon: Sie kaufen bei guter und verkaufen bei schlechter Nachricht. Die übrigen kaufen oder verkaufen zufällig, je zur Hälfte.</p>',
      '<p>After some news a stock will be worth ' + hi + ' or ' + lo + ', each with probability 50%. ' + pct(mu, 0) + ' of traders already know the news: they buy on good news and sell on bad news. The rest buy or sell at random, half and half.</p>');
    const question = {
      post: L('<p>Ein Kauf kommt an. Wie wahrscheinlich wird die Aktie ' + hi + ' wert?</p>', '<p>A buy comes in. How likely is the stock to be worth ' + hi + '?</p>'),
      ask: L('<p>Welchen Ask musst du als Market Maker mindestens verlangen, um an Käufern im Mittel nicht zu verlieren?</p>', '<p>As a market maker, what is the lowest ask you can charge without losing to buyers on average?</p>'),
      bid: L('<p>Welchen Bid darfst du als Market Maker höchstens bieten, um an Verkäufern im Mittel nicht zu verlieren?</p>', '<p>As a market maker, what is the highest bid you can offer without losing to sellers on average?</p>'),
      spread: L('<p>Wie breit ist der Spread (Ask minus Bid), bei dem du als Market Maker im Mittel weder gewinnst noch verlierst?</p>', '<p>How wide is the spread (ask minus bid) at which you as a market maker neither win nor lose on average?</p>')
    }[kind];
    const buyers = L(T`Je 100 Händler kaufen bei Wert ${hi} genau \(${tex(100 * mu)} + ${tex(50 * (1 - mu))} = ${tex(100 * post)}\), bei Wert ${lo} nur \(${tex(50 * (1 - mu))}\). Also \(P(${hi} \mid \text{Kauf}) = ${tex(post)}\).`,
      T`Per 100 traders, at value ${hi} exactly \(${tex(100 * mu)} + ${tex(50 * (1 - mu))} = ${tex(100 * post)}\) buy, at value ${lo} only \(${tex(50 * (1 - mu))}\). So \(P(${hi} \mid \text{buy}) = ${tex(post)}\).`);
    const askText = T` Ask \(= ${tex(post)} \cdot ${hi} + ${tex(1 - post)} \cdot ${lo} = ${tex(ask)}\).`;
    const bidText = T` Bid \(= ${tex(1 - post)} \cdot ${hi} + ${tex(post)} \cdot ${lo} = ${tex(bid)}\).`;
    const solution = {
      post: buyers,
      ask: buyers + askText,
      bid: buyers + L(' Nach einem Verkauf ist es genau umgekehrt.', ' After a sell it is exactly the other way round.') + bidText,
      spread: buyers + askText + bidText + T` Spread \(= ${tex(ask)} - ${tex(bid)} = ${tex(spread)}\).`
    }[kind];
    const mistakes = {
      post: [
        { value: mu, message: L('Das ist der Anteil der Informierten. Auch die Hälfte der Uninformierten kauft.', 'That is the share of informed traders. Half of the uninformed buy as well.') },
        { value: 0.5, message: L('Das ist die Wahrscheinlichkeit vor dem Kauf.', 'That is the probability before the buy.') }
      ],
      ask: [
        { value: M, message: L('Beim Mittelkurs verlierst du an die Informierten.', 'At the mid-price you lose to the informed traders.') },
        { value: hi, message: L('Das ist mehr als nötig: Nach einem Kauf ist der hohe Wert nicht sicher.', 'That is more than necessary: after a buy the high value is not certain.') },
        { value: lo + mu * (hi - lo), message: L('Nach einem Kauf ist der hohe Wert wahrscheinlicher als der Anteil der Informierten: Auch Uninformierte kaufen.', 'After a buy the high value is more likely than the share of informed traders: uninformed traders buy too.') }
      ],
      bid: [
        { value: M, message: L('Beim Mittelkurs verlierst du an die Informierten.', 'At the mid-price you lose to the informed traders.') },
        { value: lo, message: L('Das ist weniger als nötig: Nach einem Verkauf ist der niedrige Wert nicht sicher.', 'That is less than necessary: after a sell the low value is not certain.') }
      ],
      spread: [
        { value: round6(mu * d), message: L('Das ist nur der Abstand des Ask zum Mittelkurs. Der Spread reicht vom Bid bis zum Ask.', 'That is only the distance from the ask to the mid-price. The spread runs from the bid to the ask.') },
        { value: 2 * d, message: L('Das ist der Abstand der beiden möglichen Werte.', 'That is the distance between the two possible values.') }
      ]
    }[kind];
    const price = kind !== 'post';
    return {
      prompt: setup + question,
      answer: { post, ask, bid, spread }[kind],
      tol: price ? PRICE : undefined,
      percentHint: price ? false : undefined,
      hints: [
        L('Zähle je 100 Händler in beiden Welten: Wie viele kaufen jeweils?', 'Count 100 traders in each of the two worlds: how many buy in each?'),
        L('Der faire Preis nach einem Kauf ist der Mittelwert der beiden Werte, gewichtet mit den Wahrscheinlichkeiten nach dem Kauf.', 'The fair price after a buy is the average of the two values, weighted with the probabilities after the buy.')
      ],
      solution,
      mistakes
    };
  }

  // Difficulty 3: work backwards from the total probability.
  function backwardsTask(rng) {
    const { c, p, q1, q2 } = setting(rng, (s) => {
      const t = round6(s.p * s.q1 + (1 - s.p) * s.q2);
      return repeats(s.p, [s.q1, s.q2, t]) || coincides(s.p, [1 - s.p, t / s.q1]);
    });
    const t = round6(p * q1 + (1 - p) * q2);
    const eq = T`\(x \cdot ${tex(q1)} + (1 - x) \cdot ${tex(q2)} = ${tex(t, 4)}\)`;
    return {
      prompt: '<p>' + c.cond(q1, q2) + ' ' + c.total(t) + '</p><p>' + c.ask.A + '</p>',
      answer: p,
      hints: [
        L(T`Nenne den gesuchten Anteil \(x\) und schreibe die totale Wahrscheinlichkeit als Gleichung.`, T`Call the unknown share \(x\) and write the law of total probability as an equation.`),
        eq
      ],
      solution: L('Aus ', 'From ') + eq + L(' folgt ', ' it follows that ') + T`\(x = \dfrac{${tex(t, 4)} - ${tex(q2)}}{${tex(q1)} - ${tex(q2)}} = ${tex(p)}\).`,
      mistakes: [
        { value: 1 - p, message: L('Das ist der Anteil des anderen Falls.', 'That is the share of the other case.') },
        { value: t / q1, message: L('Hier fehlt der zweite Pfad: Auch der andere Fall trägt zur Gesamtwahrscheinlichkeit bei.', 'The second path is missing here: the other case also contributes to the total.') }
      ]
    };
  }

  // Difficulty 3: three trader types – total probability or Bayes.
  function threeTypesTask(rng) {
    let shares, rates, paths, total, askTotal, k;
    do { // drawn again while the answer repeats a given share or agrees with a diagnosed mistake
      shares = rng.pick([[0.5, 0.3, 0.2], [0.6, 0.3, 0.1], [0.4, 0.4, 0.2], [0.5, 0.4, 0.1]]);
      rates = rng.shuffle([0.05, 0.1, 0.2, 0.3, 0.5, 0.6]).slice(0, 3);
      paths = shares.map((s, i) => s * rates[i]);
      total = paths.reduce((a, b) => a + b, 0);
      askTotal = rng.bernoulli(0.5);
      k = rng.int(0, 2);
    } while (askTotal
      ? repeats(total, shares.concat(rates)) || coincides(total, [(rates[0] + rates[1] + rates[2]) / 3])
      : repeats(paths[k] / total, shares.concat(rates)));
    const one = [L('einem Privatanleger', 'a retail investor'), L('einem Fonds', 'a fund'), L('einem Hochfrequenzhändler', 'a high-frequency trader')];
    const terms = shares.map((s, i) => T`${tex(s)} \cdot ${tex(rates[i])}`).join(' + ');
    const sumText = T`\(${terms} = ${tex(total, 4)}\)`;
    const setup = L('<p>Orders stammen von drei Händlertypen: ' + pct(shares[0], 0) + ' von Privatanlegern, ' + pct(shares[1], 0) + ' von Fonds und ' + pct(shares[2], 0) + ' von Hochfrequenzhändlern. Bei ihnen sind ' + pct(rates[0], 0) + ', ' + pct(rates[1], 0) + ' beziehungsweise ' + pct(rates[2], 0) + ' der Orders groß.</p>',
      '<p>Orders come from three types of traders: ' + pct(shares[0], 0) + ' from retail investors, ' + pct(shares[1], 0) + ' from funds and ' + pct(shares[2], 0) + ' from high-frequency traders. For these types, ' + pct(rates[0], 0) + ', ' + pct(rates[1], 0) + ' and ' + pct(rates[2], 0) + ' of the orders, respectively, are large.</p>');
    if (askTotal) {
      return {
        prompt: setup + L('<p>Wie wahrscheinlich ist eine zufällige Order <strong>groß</strong>?</p>', '<p>How likely is a random order to be <strong>large</strong>?</p>'),
        answer: total,
        hints: [L('Drei Pfade führen zu „groß“. Multipliziere entlang jedes Pfads und addiere.', 'Three paths lead to “large”. Multiply along each path and add.')],
        solution: L('Totale Wahrscheinlichkeit: ', 'Law of total probability: ') + sumText + '.',
        mistakes: [
          { value: (rates[0] + rates[1] + rates[2]) / 3, message: L('Der einfache Mittelwert übersieht, wie häufig die Typen sind.', 'The simple average ignores how common the types are.') },
          { value: rates[0] + rates[1] + rates[2], message: L('Erst entlang jedes Pfads multiplizieren, dann addieren.', 'Multiply along each path first, then add.') }
        ]
      };
    }
    const ans = paths[k] / total;
    return {
      prompt: setup + L('<p>Eine Order ist groß. Wie wahrscheinlich stammt sie von ' + one[k] + '?</p>', '<p>An order is large. How likely is it to come from ' + one[k] + '?</p>'),
      answer: ans,
      hints: [
        L('Berechne zuerst, wie wahrscheinlich eine Order überhaupt groß ist.', 'First work out how likely an order is to be large at all.'),
        L('Bayes: der Pfad dieses Typs geteilt durch alle Pfade zu „groß“.', 'Bayes: this type’s path divided by all paths to “large”.')
      ],
      solution: L('Totale Wahrscheinlichkeit: ', 'Law of total probability: ') + sumText + L('. Bayes: ', '. Bayes: ') +
        T`\(\dfrac{${tex(shares[k])} \cdot ${tex(rates[k])}}{${tex(total, 4)}} \approx ${tex(ans, 3)}\).`,
      mistakes: [
        { value: rates[k], message: L('Das ist der Anteil großer Orders bei diesem Typ – die Bedingung ist vertauscht.', 'That is the share of large orders for this type – the condition is reversed.') },
        { value: shares[k], message: L('Das ist der Anteil dieses Typs vor der Beobachtung.', 'That is the share of this type before the observation.') }
      ]
    };
  }

  SL.registerPractice(AREA, 3, [
    { difficulty: 1, gen: pathTask },
    { difficulty: 1, gen: countTask },
    { difficulty: 1, gen: countBayesTask },
    { difficulty: 2, gen: totalTask },
    { difficulty: 2, gen: bayesTask },
    { difficulty: 2, gen: complementTask },
    { difficulty: 3, gen: alarmTask },
    { difficulty: 3, gen: informedTask },
    { difficulty: 3, gen: backwardsTask },
    { difficulty: 3, gen: threeTypesTask }
  ]);

  // ---------- Market-making link ----------

  // Diagnosed mistakes are only useful if they differ clearly from the answer (relative gap, or an absolute one for prices).
  const bridgeDistinct = (answer, list, gap) => list.filter((m) => Number.isFinite(m.value) &&
    Math.abs(m.value - answer) > (gap === undefined ? 0.015 * Math.abs(answer) : gap) + 1e-9);

  // The news model of lesson 5 in running text: worth hi or lo, a share mu of informed traders.
  const bridgeNews = (hi, lo, mu) => L('Morgen ist die Aktie ' + hi + ' oder ' + lo + ' wert, beides mit Wahrscheinlichkeit 50 %. Im Modell kennen ' + pct(mu, 0) + ' der Händler die Nachricht schon: Sie kaufen, wenn ' + hi + ' kommt, und verkaufen sonst. Die übrigen kaufen oder verkaufen zufällig, je zur Hälfte.',
    'Tomorrow the stock is worth ' + hi + ' or ' + lo + ', each with probability 50%. In the model, ' + pct(mu, 0) + ' of traders already know the news: they buy if it will be ' + hi + ' and sell otherwise. The rest buy or sell at random, half and half.');

  // Task 1: is the trader behind a large order informed? (Bayes)
  function bridgeInformedLarge(rng) {
    let mu, a, b, inf, uninf, answer;
    do { // drawn again when the answer repeats a given share
      mu = rng.pick([0.05, 0.1, 0.2, 0.25]);
      a = rng.pick([0.5, 0.6, 0.7, 0.8]);
      b = rng.pick([0.1, 0.15, 0.2, 0.25]);
      inf = mu * a;
      uninf = (1 - mu) * b;
      answer = inf / (inf + uninf);
    } while (repeats(answer, [mu, a, b]));
    const nInf = Math.round(10000 * inf);
    const nUninf = Math.round(10000 * uninf);
    return {
      prompt: L('<p>Im Modell sind ' + pct(mu, 0) + ' deiner Gegenparteien informiert. Informierte senden zu ' + pct(a, 0) + ' große Orders, Uninformierte nur zu ' + pct(b, 0) + '. Eine große Order kommt herein. Wie wahrscheinlich steckt ein <strong>informierter</strong> Händler dahinter?</p>',
        '<p>In the model, ' + pct(mu, 0) + ' of your counterparties are informed. Informed traders send large orders ' + pct(a, 0) + ' of the time, uninformed ones only ' + pct(b, 0) + '. A large order comes in. How likely is an <strong>informed</strong> trader behind it?</p>'),
      answer,
      hints: [
        L('Stell dir 10 000 Orders vor: Wie viele sind informiert und groß, wie viele uninformiert und groß?', 'Imagine 10,000 orders: how many are informed and large, how many uninformed and large?'),
        L('Bayes: den Pfad „informiert, groß“ durch alle Pfade nach „groß“ teilen.', 'Bayes: divide the path “informed, large” by all paths that lead to “large”.')
      ],
      solution: L(T`\(P(\text{informiert} \mid \text{groß}) = \dfrac{${tex(mu)} \cdot ${tex(a)}}{${tex(mu)} \cdot ${tex(a)} + ${tex(1 - mu)} \cdot ${tex(b)}} = \dfrac{${tex(inf)}}{${tex(inf + uninf)}} \approx ${tex(answer, 3)}\). Mit 10 000 Orders: ${nInf} informierte und ${nUninf} uninformierte große Orders.`,
        T`\(P(\text{informed} \mid \text{large}) = \dfrac{${tex(mu)} \cdot ${tex(a)}}{${tex(mu)} \cdot ${tex(a)} + ${tex(1 - mu)} \cdot ${tex(b)}} = \dfrac{${tex(inf)}}{${tex(inf + uninf)}} \approx ${tex(answer, 3)}\). With 10,000 orders: ${num(nInf, 0)} informed and ${num(nUninf, 0)} uninformed large orders.`),
      mistakes: bridgeDistinct(answer, [
        { value: a, message: L('Das ist P(groß | informiert) – die Bedingung ist umgedreht.', 'That is P(large | informed) – the condition is the wrong way round.') },
        { value: mu, message: L('Das ist der Anteil der Informierten vor der Beobachtung. Die große Order verschiebt ihn.', 'That is the share of informed traders before the observation. The large order shifts it.') },
        { value: inf, message: L('Das ist nur der Pfad „informiert und groß“. Teile noch durch alle großen Orders.', 'That is only the path “informed and large”. You still have to divide by all large orders.') }
      ])
    };
  }

  // Task 2: the break-even ask in the news model.
  function bridgeAskPrice(rng) {
    const [hi, lo] = rng.pick([[110, 90], [120, 80], [55, 45], [52, 48]]);
    const mu = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5]);
    const mid = (hi + lo) / 2;
    const post = round6((1 + mu) / 2);
    const answer = round6(post * hi + (1 - post) * lo);
    const bid = round6(mid - (answer - mid));
    return {
      prompt: '<p>' + bridgeNews(hi, lo, mu) + '</p>' +
        L('<p>Welchen <strong>Ask</strong> musst du mindestens verlangen, damit du an Käufern im Mittel nicht verlierst?</p>',
          '<p>What is the lowest <strong>ask</strong> you can charge without losing to buyers on average?</p>'),
      answer,
      tol: PRICE,
      percentHint: false,
      hints: [
        L('Zähle je 100 Händler: Wie viele kaufen, wenn ' + hi + ' kommt, und wie viele, wenn ' + lo + ' kommt?', 'Count per 100 traders: how many buy if it will be ' + hi + ', and how many if it will be ' + lo + '?'),
        L(T`Mit \(P(${hi} \mid \text{Kauf})\) ist der Ask der erwartete Wert nach einem Kauf.`, T`With \(P(${hi} \mid \text{buy})\), the ask is the expected value after a buy.`)
      ],
      solution: L(T`Je 100 Händler kaufen bei ${hi} genau \(${tex(100 * mu)} + ${tex(50 * (1 - mu))} = ${tex(100 * post)}\), bei ${lo} nur \(${tex(50 * (1 - mu))}\). Also \(P(${hi} \mid \text{Kauf}) = ${tex(post)}\) und Ask \(= ${tex(post)} \cdot ${hi} + ${tex(1 - post)} \cdot ${lo} = ${tex(answer)}\). Der Bid liegt entsprechend bei ${tex(bid)}.`,
        T`Per 100 traders, \(${tex(100 * mu)} + ${tex(50 * (1 - mu))} = ${tex(100 * post)}\) buy if it will be ${hi}, only \(${tex(50 * (1 - mu))}\) if it will be ${lo}. So \(P(${hi} \mid \text{buy}) = ${tex(post)}\) and ask \(= ${tex(post)} \cdot ${hi} + ${tex(1 - post)} \cdot ${lo} = ${tex(answer)}\). The bid is ${tex(bid)} by the same reasoning.`),
      mistakes: bridgeDistinct(answer, [
        { value: mid, message: L('Das wäre richtig ohne Informierte. Ein Kauf ist aber ein Hinweis auf ' + hi + '.', 'That would be right without informed traders. But a buy is a hint towards ' + hi + '.') },
        { value: hi, message: L('So viel nur, wenn jeder Käufer informiert wäre.', 'Only if every buyer were informed.') },
        { value: bid, message: L('Das ist der Bid – der Preis für Verkäufer.', 'That is the bid – the price for sellers.') }
      ], 0.1)
    };
  }

  // Task 3 (decision): more informed traders before earnings – how much wider must the spread be?
  function bridgeWidenSpread(rng) {
    const [hi, lo] = rng.pick([[105, 95], [110, 90], [55, 45], [120, 80]]);
    const mu1 = rng.pick([0.1, 0.2]);
    const mu2 = rng.pick([0.3, 0.4, 0.5]);
    const mid = (hi + lo) / 2;
    const s1 = round6(mu1 * (hi - lo));
    const s2 = round6(mu2 * (hi - lo));
    const answer = round6(s2 - s1);
    return {
      prompt: '<p>' + bridgeNews(hi, lo, mu1) + '</p>' +
        L('<p>Kurz vor den Quartalszahlen steigt der Anteil der Informierten auf ' + pct(mu2, 0) + '. Um wie viel musst du deinen Spread (Ask minus Bid) <strong>verbreitern</strong>, damit du im Mittel weiter nicht verlierst?</p>',
          '<p>Shortly before quarterly results, the share of informed traders rises to ' + pct(mu2, 0) + '. By how much must you <strong>widen</strong> your spread (ask minus bid) so that you still don’t lose on average?</p>'),
      answer,
      tol: PRICE,
      percentHint: false,
      hints: [L(T`Berechne Ask und Bid für beide Anteile. Mit \(\mu\) Informierten liegt der Ask bei \(${tex(mid)} + \mu \cdot ${tex(hi - mid)}\).`,
        T`Work out ask and bid for both shares. With a share \(\mu\) of informed traders, the ask is \(${tex(mid)} + \mu \cdot ${tex(hi - mid)}\).`)],
      solution: L(T`Ask und Bid liegen \(\mu \cdot ${tex(hi - mid)}\) über und unter ${tex(mid)}, der Spread ist also \(\mu \cdot ${hi - lo}\). Vorher: \(${tex(mu1)} \cdot ${hi - lo} = ${tex(s1)}\), nachher: \(${tex(mu2)} \cdot ${hi - lo} = ${tex(s2)}\). Du verbreiterst um ${tex(answer)}.`,
        T`Ask and bid lie \(\mu \cdot ${tex(hi - mid)}\) above and below ${tex(mid)}, so the spread is \(\mu \cdot ${hi - lo}\). Before: \(${tex(mu1)} \cdot ${hi - lo} = ${tex(s1)}\); after: \(${tex(mu2)} \cdot ${hi - lo} = ${tex(s2)}\). You widen by ${tex(answer)}.`),
      mistakes: bridgeDistinct(answer, [
        { value: s2, message: L('Das ist der neue Spread. Gefragt ist, um wie viel er wächst.', 'That is the new spread. The question asks how much it grows.') },
        { value: answer / 2, message: L('Ask und Bid wandern beide nach außen – zähle beide Seiten.', 'Ask and bid both move outwards – count both sides.') }
      ], 0.1)
    };
  }

  SL.registerBridge(AREA, 3, {
    title: L('Ist der Käufer informiert?', 'Is the buyer informed?'),
    summary: L('Mit der Bayes-Regel schließt du von einer Order auf das, was der Händler dahinter weiß – und siehst, warum informierte Händler den Spread breiter machen.',
      'With Bayes’ rule you infer from an order what the trader behind it knows – and see why informed traders widen the spread.'),
    situation: L('<p>Morgen kommt eine Nachricht: Danach ist die Aktie 110 oder 90 wert, je mit 50 %. 20 % der Händler kennen sie schon und kaufen, wenn 110 kommt, sonst verkaufen sie; die übrigen handeln zufällig. Zu welchem Preis kannst du einem Käufer verkaufen, ohne im Mittel zu verlieren?</p>',
      '<p>Tomorrow brings news: afterwards the stock is worth 110 or 90, each with probability 50%. 20% of traders already know it and buy if it will be 110, otherwise they sell; the rest trade at random. At what price can you sell to a buyer without losing on average?</p>'),
    contributes: L(T`<p>Bayes dreht „Wie oft kaufen Informierte?“ um in „Was verrät dieser Kauf?“. Je 100 Händler kaufen in der Welt „110“ 60, in der Welt „90“ nur 40. Also ist \(P(110 \mid \text{Kauf}) = \tfrac{60}{60 + 40} = 0{,}6\) und dein Ask</p>\[0{,}6 \cdot 110 + 0{,}4 \cdot 90 = 102.\]<p>Der Bid liegt entsprechend bei 98. Den Spread von 4 erzwingt im Modell allein die adverse Selektion; bezahlt wird er von den Uninformierten.</p>`,
      T`<p>Bayes turns “how often do informed traders buy?” into “what does this buy reveal?”. Per 100 traders, 60 buy in the “110” world and only 40 in the “90” world. So \(P(110 \mid \text{buy}) = \tfrac{60}{60 + 40} = 0.6\), and your ask is</p>\[0.6 \cdot 110 + 0.4 \cdot 90 = 102.\]<p>The bid is 98 by symmetry. In the model, adverse selection alone forces this spread of 4; the uninformed traders pay for it.</p>`),
    later: L('<p>In Wahrscheinlichkeit 7 kehrt die adverse Selektion als positive Kovarianz zwischen Orderrichtung und nächster Kursbewegung zurück. Das Grundmodell von Avellaneda–Stoikov in Prozesse 8 kennt keine Informierten; adverse Selektion ist eine übliche Erweiterung, die den Spread zusätzlich verbreitert.</p>',
      '<p>Adverse selection returns in Probability 7 as a positive covariance between order direction and the next price move. The basic Avellaneda–Stoikov model in Processes 8 has no informed traders; adverse selection is a standard extension that widens the spread further.</p>'),
    tasks: [bridgeInformedLarge, bridgeAskPrice, bridgeWidenSpread]
  });
})(window.SL = window.SL || {});
