/* Wahrscheinlichkeit, Level 2: Bedingte Wahrscheinlichkeit und Unabhängigkeit. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // ---------- Shared data: the 200 orders from level 1 ----------

  const BUY = L('Kauf', 'Buy');
  const SELL = L('Verkauf', 'Sell');
  const SMALL = L('klein', 'small');
  const LARGE = L('groß', 'large');
  const ORDERS = { rows: [BUY, SELL], cols: [SMALL, LARGE], data: [[70, 30], [80, 20]] };
  const table = (extra) => (el) => W.twoWayTable(el, Object.assign({}, ORDERS, extra));
  const plainGrid = (el) => W.diceGrid(el, { mode: 'show', label: 'pair' });
  const markedGrid = (pred) => (el) => W.diceGrid(el, { mode: 'show', label: 'pair', classFor: (r, c) => (pred(r, c) ? 'is-a' : '') });

  function tableHtml(rows, cols, data) {
    const rowTotals = data.map((r) => r[0] + r[1]);
    const colTotals = [data[0][0] + data[1][0], data[0][1] + data[1][1]];
    const total = rowTotals[0] + rowTotals[1];
    const word = L('gesamt', 'total');
    return '<table class="two-way"><thead><tr><th></th><th>' + cols[0] + '</th><th>' + cols[1] + '</th><th class="tw-total">' + word + '</th></tr></thead><tbody>' +
      data.map((r, i) => '<tr><th>' + rows[i] + '</th><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="tw-total">' + rowTotals[i] + '</td></tr>').join('') +
      '<tr class="tw-total"><th>' + word + '</th><td>' + colTotals[0] + '</td><td>' + colTotals[1] + '</td><td>' + total + '</td></tr></tbody></table>';
  }

  // Diagnosed mistakes are only useful if they differ clearly from the answer.
  const distinct = (answer, mistakes) => mistakes.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.015 * Math.abs(answer) + 1e-9);

  // ---------- Level widgets ----------

  // The 200 orders as dots (colour = direction, size = order size); a filter narrows the sample space.
  const ORDER_GROUPS = [
    { buy: true, large: true, n: 30 },
    { buy: true, large: false, n: 70 },
    { buy: false, large: true, n: 20 },
    { buy: false, large: false, n: 80 }
  ];
  const ORDER_FILTERS = {
    all: { label: L('alle', 'all'), keep: () => true },
    large: { label: L('nur groß', 'only large'), keep: (o) => o.large },
    small: { label: L('nur klein', 'only small'), keep: (o) => !o.large },
    buy: { label: L('nur Käufe', 'only buys'), keep: (o) => o.buy },
    sell: { label: L('nur Verkäufe', 'only sells'), keep: (o) => !o.buy }
  };

  function orderDots(el, filters) {
    const keys = filters || ['all', 'large', 'small', 'buy', 'sell'];
    const COLS = 25;
    const ROWS = 8;
    const orders = [];
    ORDER_GROUPS.forEach((g) => { for (let i = 0; i < g.n; i += 1) orders.push(g); });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const control = SL.ui.segmented({
      label: L('Was weißt du über die Order?', 'What do you know about the order?'),
      options: keys.map((k) => ({ value: k, label: ORDER_FILTERS[k].label })),
      value: keys[0],
      onChange: draw
    });
    el.append(control.el, box,
      SL.ui.legend([
        { cls: 'c-emp', label: L('Kauf', 'buy') },
        { cls: 'c-theory', label: L('Verkauf', 'sell') },
        { cls: 'c-muted', label: L('ausgeschlossen', 'ruled out') }
      ]),
      h('p', { class: 'muted small' }, L('Große Punkte: große Orders. Kleine Punkte: kleine Orders.', 'Big dots: large orders. Small dots: small orders.')),
      stats);

    function draw(key) {
      const keep = ORDER_FILTERS[key].keep;
      clear(box);
      const width = box.clientWidth || 320;
      const cell = (width - 8) / COLS;
      const chart = SL.Chart(box, { x: [0, COLS], y: [0, ROWS], height: Math.round(cell * ROWS + 8), axes: false, margin: { top: 4, right: 4, bottom: 4, left: 4 } });
      const rBig = Math.min(8, cell * 0.46);
      const rSmall = rBig * 0.5;
      const groups = {};
      orders.forEach((o, i) => {
        const cls = keep(o) ? (o.buy ? 'c-emp' : 'c-theory') : 'c-muted';
        const id = cls + (o.large ? '|L' : '|S');
        if (!groups[id]) groups[id] = { cls, r: o.large ? rBig : rSmall, points: [] };
        groups[id].points.push([(i % COLS) + 0.5, ROWS - Math.floor(i / COLS) - 0.5]);
      });
      Object.keys(groups).forEach((id) => chart.dots(groups[id].points, { cls: groups[id].cls, r: groups[id].r }));
      chart.svg.querySelectorAll('.c-muted').forEach((node) => node.setAttribute('fill-opacity', '0.3'));

      const kept = orders.filter(keep);
      const n = kept.length;
      const buys = kept.filter((o) => o.buy).length;
      const large = kept.filter((o) => o.large).length;
      if (key === 'all') {
        stats.textContent = L('200 Orders; ' + buys + ' Käufe (' + pct(buys / n, 0) + '); ' + large + ' groß (' + pct(large / n, 0) + ')',
          '200 orders; ' + buys + ' buys (' + pct(buys / n, 0) + '); ' + large + ' large (' + pct(large / n, 0) + ')');
      } else if (key === 'large' || key === 'small') {
        stats.textContent = L(n + ' Orders bleiben übrig; davon ' + buys + ' Käufe: ' + pct(buys / n, 1),
          n + ' orders remain; ' + buys + ' of them are buys: ' + pct(buys / n, 1));
      } else {
        stats.textContent = L(n + ' Orders bleiben übrig; davon ' + large + ' groß: ' + pct(large / n, 1),
          n + ' orders remain; ' + large + ' of them are large: ' + pct(large / n, 1));
      }
    }
    draw(keys[0]);
  }

  // Two dice, many rounds: the share of "red shows 6" among all rounds vs. among rounds with sum >= 10.
  function conditionedDice(el, api) {
    const TARGET = 800;
    let runs = 0;
    let redSix = 0;
    let kept = 0;
    let keptSix = 0;
    let last = null;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const barAll = h('div', { class: 'share-bar' });
    const barKept = h('div', { class: 'share-bar' });
    const statAll = h('div', { class: 'sim-stats' });
    const statKept = h('div', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const r = api.rng.int(1, 6);
        const b = api.rng.int(1, 6);
        runs += 1;
        if (r === 6) redSix += 1;
        if (r + b >= 10) {
          kept += 1;
          if (r === 6) keptSix += 1;
        }
        last = [r, b];
      }
      draw();
      if (runs >= TARGET) api.done();
    }

    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('1 Runde', '1 round'), () => run(1)),
        SL.ui.button(L('100 Runden', '100 rounds'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1000 Runden', '1000 rounds'), () => run(1000))),
      lastBox,
      h('p', { class: 'small', style: 'margin: 14px 0 0' }, L('Alle Runden: Anteil „Rot zeigt 6“', 'All rounds: share of “red shows 6”')),
      barAll, statAll,
      h('p', { class: 'small', style: 'margin: 14px 0 0' }, L('Nur Runden mit Summe ≥ 10: Anteil „Rot zeigt 6“', 'Only rounds with sum ≥ 10: share of “red shows 6”')),
      barKept, statKept, goal);

    function fill(bar, share, theory) {
      clear(bar);
      bar.appendChild(h('div', { class: 'share-fill', style: 'width:' + (100 * share) + '%' }));
      bar.appendChild(h('div', { class: 'share-mark', style: 'left:' + (100 * theory) + '%', title: L('Theorie', 'Theory') }));
    }

    function draw() {
      clear(lastBox);
      if (last) {
        const counts = last[0] + last[1] >= 10;
        lastBox.append(h('span', { class: 'muted small' }, L('Letzte Runde: ', 'Last round: ')), W.dice(last, ['die-red', 'die-blue']),
          h('span', { class: 'sim-verdict' + (counts ? ' is-hit' : '') },
            counts ? L('Summe ≥ 10 – zählt unten mit', 'sum ≥ 10 – counts below') : L('Summe < 10 – unten ignoriert', 'sum < 10 – ignored below')));
      }
      fill(barAll, runs ? redSix / runs : 0, 1 / 6);
      fill(barKept, kept ? keptSix / kept : 0, 1 / 2);
      statAll.textContent = runs
        ? L(runs + ' Runden; ' + redSix + '× Rot 6; Anteil ' + pct(redSix / runs, 1) + ' (Theorie ' + pct(1 / 6, 1) + ')',
          runs + ' rounds; ' + redSix + '× red 6; share ' + pct(redSix / runs, 1) + ' (theory ' + pct(1 / 6, 1) + ')')
        : L('Noch keine Runde.', 'No rounds yet.');
      statKept.textContent = kept
        ? L(kept + ' Runden mit Summe ≥ 10; ' + keptSix + '× Rot 6; Anteil ' + pct(keptSix / kept, 1) + ' (Theorie ' + pct(0.5, 1) + ')',
          kept + ' rounds with sum ≥ 10; ' + keptSix + '× red 6; share ' + pct(keptSix / kept, 1) + ' (theory ' + pct(0.5, 1) + ')')
        : L('Noch keine Runde mit Summe ≥ 10.', 'No round with sum ≥ 10 yet.');
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + ' Runden bis zum Ziel von ' + TARGET + '.', (TARGET - runs) + ' more rounds to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // A bar for all orders; "zooming in" on the large orders turns B into the new whole.
  function zoomBar(el) {
    const pB = 0.4;
    const pAB = 0.1;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const control = SL.ui.segmented({
      options: [{ value: 'all', label: L('alle Orders', 'all orders') }, { value: 'B', label: L('nur große Orders', 'only large orders') }],
      value: 'all',
      onChange: draw
    });
    el.append(control.el, box,
      SL.ui.legend([
        { cls: 'c-alt2', label: L('große Käufe', 'large buys') },
        { cls: 'c-emp', label: L('große Verkäufe', 'large sells') },
        { cls: 'c-muted', label: L('kleine Orders', 'small orders') }
      ]),
      stats);

    function draw(mode) {
      clear(box);
      const chart = SL.Chart(box, { x: [0, 1], y: [0, 1], height: 84, xTicks: [0, 0.25, 0.5, 0.75, 1], xFormat: (v) => pct(v, 0), yAxis: false, grid: false, margin: { left: 18, right: 18, top: 6 } });
      if (mode === 'B') {
        const cut = pAB / pB;
        chart.hist([0, cut], [1], { cls: 'c-alt2' }).hist([cut, 1], [1], { cls: 'c-emp' });
        stats.textContent = L('Ganzer Balken = nur die großen Orders. Große Käufe: ' + pct(pAB, 0) + ' ÷ ' + pct(pB, 0) + ' = ' + pct(cut, 0) + ' davon.',
          'Whole bar = only the large orders. Large buys: ' + pct(pAB, 0) + ' ÷ ' + pct(pB, 0) + ' = ' + pct(cut, 0) + ' of them.');
      } else {
        chart.hist([0, pAB], [1], { cls: 'c-alt2' }).hist([pAB, pB], [1], { cls: 'c-emp' }).hist([pB, 1], [1], { cls: 'c-muted' });
        stats.textContent = L('Ganzer Balken = alle Orders. Große Käufe: ' + pct(pAB, 0) + '; große Orders: ' + pct(pB, 0) + '.',
          'Whole bar = all orders. Large buys: ' + pct(pAB, 0) + '; large orders: ' + pct(pB, 0) + '.');
      }
    }
    draw('all');
  }

  // 100 buys, 100 sells, 50 large orders; the slider sets how many of the large orders are buys.
  function independenceSlider(el) {
    const tableBox = h('div');
    const chartBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Anzahl großer Käufe', 'Number of large buys'), min: 0, max: 50, step: 1, value: 30, format: (v) => String(v), onInput: draw });
    el.append(s.el, tableBox, chartBox, stats);
    const names = [L('Käufe', 'buys'), L('alle', 'all'), L('Verkäufe', 'sells')];

    function draw(x) {
      clear(tableBox);
      W.twoWayTable(tableBox, { rows: [BUY, SELL], cols: [SMALL, LARGE], data: [[100 - x, x], [50 + x, 50 - x]], highlight: { col: 1 } });
      clear(chartBox);
      SL.Chart(chartBox, {
        x: [0.4, 3.6], y: [0, 0.55], height: 160, xTicks: [1, 2, 3], xFormat: (v) => names[v - 1] || '',
        yTicks: [0, 0.25, 0.5], yFormat: (v) => pct(v, 0), yLabel: L('Anteil groß', 'share large')
      })
        .bars([{ x: 1, y: x / 100 }], { cls: 'c-emp', width: 0.6 })
        .bars([{ x: 2, y: 0.25 }], { cls: 'c-muted', width: 0.6 })
        .bars([{ x: 3, y: (50 - x) / 100 }], { cls: 'c-theory', width: 0.6 })
        .hline(0.25, { cls: 'c-muted' });
      const same = x === 25;
      stats.textContent = L('P(groß | Kauf) = ' + pct(x / 100, 0) + '; P(groß | Verkauf) = ' + pct((50 - x) / 100, 0) + (same ? ' – gleich: Die Größe verrät nichts über die Richtung.' : ''),
        'P(large | buy) = ' + pct(x / 100, 0) + '; P(large | sell) = ' + pct((50 - x) / 100, 0) + (same ? ' – equal: the size reveals nothing about the direction.' : ''));
    }
    draw(30);
  }

  // Balls in a bowl: r = red, b = blue (reuses the dice colours).
  const BALL_WORD = { r: L('rot', 'red'), b: L('blau', 'blue') };
  function balls(seq) {
    return h('div', { class: 'die-row', role: 'img', 'aria-label': seq.split('').map((c) => BALL_WORD[c]).join(', ') },
      seq.split('').map((c) => h('span', { class: 'die ' + (c === 'r' ? 'die-red' : 'die-blue') }, '●')));
  }

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'w2-einschraenken',
    area: AREA,
    level: 2,
    order: 1,
    title: L('Den Ergebnisraum einschränken', 'Narrowing the sample space'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Am Ende von Level 1 hast du gesehen: Unter den <strong>großen</strong> Orders sind 60 % Käufe – mehr als die 50 % unter allen Orders.</p><p>Was vermutest du: Wenn du stattdessen erfährst, dass die gezogene Order <strong>klein</strong> ist – wie wahrscheinlich ist dann ein Kauf?</p>',
          '<p>At the end of level 1 you saw: among the <strong>large</strong> orders, 60% are buys – more than the 50% among all orders.</p><p>What do you think: if you learn instead that the order drawn is <strong>small</strong> – how likely is a buy then?</p>'),
        options: [
          { value: 'more', label: L('Mehr als 50 %', 'More than 50%'), why: L('Spannend – prüfen wir es gleich nach.', 'Interesting – let’s check it.') },
          { value: 'half', label: L('Genau 50 %', 'Exactly 50%'), why: L('Unter allen Orders sind es 50 % – aber du betrachtest jetzt nur noch die kleinen.', 'Among all orders it is 50% – but now you only look at the small ones.') },
          { value: 'less', label: L('Weniger als 50 %', 'Less than 50%'), why: L('Gute Intuition: Wenn die großen Orders eher Käufe sind, bleiben für die kleinen weniger übrig. Prüfen wir es.', 'Good intuition: if the large orders lean towards buys, fewer are left for the small ones. Let’s check.') }
        ],
        explain: L('Zählen wir nach – mit derselben Tabelle wie in Level 1.', 'Let’s count – with the same table as in level 1.')
      },
      {
        type: 'number',
        body: L('<p>Wie viele der 200 Orders sind <strong>klein</strong>?</p>', '<p>How many of the 200 orders are <strong>small</strong>?</p>'),
        widget: table({ totals: false, highlight: { col: 0 } }),
        answer: 150,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Addiere die Spalte „klein“.', 'Add up the “small” column.'),
        mistakes: [
          { value: 70, message: L('Das sind nur die kleinen Käufe. Die kleinen Verkäufe gehören auch dazu.', 'Those are only the small buys. The small sells count too.') },
          { value: 80, message: L('Das sind nur die kleinen Verkäufe. Die kleinen Käufe gehören auch dazu.', 'Those are only the small sells. The small buys count too.') }
        ],
        explain: L('<p>70 + 80 = 150. Weißt du, dass die Order klein ist, kommen nur noch diese 150 Orders infrage – die Spalte „groß“ fällt weg.</p>',
          '<p>70 + 80 = 150. If you know the order is small, only these 150 orders are still possible – the “large” column drops out.</p>')
      },
      {
        type: 'number',
        body: L('<p>Unter diesen 150 kleinen Orders: Welcher Anteil sind <strong>Käufe</strong>?</p>', '<p>Among these 150 small orders: what share are <strong>buys</strong>?</p>'),
        widget: table({ highlight: { col: 0 } }),
        answer: 70 / 150,
        answerText: L('70/150 ≈ 0,467', '70/150 ≈ 0.467'),
        mistakes: [
          { value: 70 / 200, message: L('Du hast durch alle 200 Orders geteilt. Die großen kommen aber nicht mehr infrage – teile durch die 150 kleinen.', 'You divided by all 200 orders. But the large ones are no longer possible – divide by the 150 small ones.') },
          { value: 0.5, message: L('50 % gilt für alle Orders. Zähle nur in der Spalte „klein“.', '50% holds for all orders. Count only in the “small” column.') },
          { value: 0.7, message: L('70 von 100 Käufen sind klein – das ist eine andere Frage. Hier zählst du innerhalb der Spalte „klein“.', '70 of the 100 buys are small – that is a different question. Here you count within the “small” column.') }
        ],
        scaffold: {
          body: L('<p>Durch welche Zahl teilst du die 70 kleinen Käufe?</p>', '<p>Which number do you divide the 70 small buys by?</p>'),
          options: [{ value: 200, label: '200' }, { value: 150, label: '150' }, { value: 100, label: '100' }],
          answer: 150,
          explain: L('Durch die 150 kleinen Orders – nur sie kommen noch infrage.', 'By the 150 small orders – only they are still possible.')
        },
        explain: L(T`<p>\(\tfrac{70}{150} \approx 0{,}467\) – etwas weniger als 50 %. Eine Information kann eine Wahrscheinlichkeit also nach oben oder nach unten verschieben.</p>`,
          T`<p>\(\tfrac{70}{150} \approx 0.467\) – slightly less than 50%. So a piece of information can push a probability up or down.</p>`)
      },
      {
        type: 'info',
        title: L('Bedingte Wahrscheinlichkeit', 'Conditional probability'),
        body: L(T`<p>Du hast eben nur noch die Orders gezählt, die zur Information „klein“ passen. Die Information <strong>schränkt den Ergebnisraum ein</strong> – probiere die Filter unten aus.</p><p>Man schreibt \(P(\text{Kauf} \mid \text{klein})\) und liest „Wahrscheinlichkeit für Kauf, gegeben klein“. Hinter dem senkrechten Strich steht, was du schon weißt.</p>`,
          T`<p>You just counted only the orders that fit the information “small”. The information <strong>narrows the sample space</strong> – try the filters below.</p><p>We write \(P(\text{buy} \mid \text{small})\) and read “probability of buy, given small”. After the vertical bar comes what you already know.</p>`),
        widget: (el) => orderDots(el)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt andersherum: Du weißt, die Order ist ein <strong>Kauf</strong>. Wie wahrscheinlich ist sie groß? Gesucht ist \(P(\text{groß} \mid \text{Kauf})\).</p>`,
          T`<p>Now the other way round: you know the order is a <strong>buy</strong>. How likely is it to be large? We want \(P(\text{large} \mid \text{buy})\).</p>`),
        widget: table({ highlight: { row: 0 } }),
        answer: 0.3,
        answerText: L('30/100 = 0,3', '30/100 = 0.3'),
        hint: L('Hinter dem Strich steht die Bedingung: Du betrachtest nur die Zeile „Kauf“.', 'The condition comes after the bar: you look only at the “Buy” row.'),
        mistakes: [
          { value: 0.15, message: L('Du hast durch alle 200 geteilt. Der Ergebnisraum ist jetzt die Zeile „Kauf“ mit 100 Orders.', 'You divided by all 200. The sample space is now the “Buy” row with 100 orders.') },
          { value: 0.6, message: L('30/50 ist der Anteil der Käufe unter den großen Orders. Hier ist die Bedingung aber „Kauf“ – zähle in der Zeile.', '30/50 is the share of buys among the large orders. Here the condition is “buy”, though – count in the row.') }
        ],
        explain: L(T`<p>\(\tfrac{30}{100} = 0{,}3\). Ohne Information wäre \(P(\text{groß}) = \tfrac{50}{200} = 0{,}25\).</p>`,
          T`<p>\(\tfrac{30}{100} = 0.3\). Without information it would be \(P(\text{large}) = \tfrac{50}{200} = 0.25\).</p>`)
      },
      {
        type: 'select',
        body: L('<p>Jetzt zwei Würfel (rot, blau). Jemand verrät dir: Die Augensumme ist <strong>mindestens 10</strong>. Markiere alle Ergebnisse, die dann noch möglich sind.</p>',
          '<p>Now two dice (red, blue). Someone tells you: the sum is <strong>at least 10</strong>. Mark all outcomes that are still possible.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => r + c >= 10,
        hint: L('Summe 10, 11 oder 12.', 'Sum 10, 11 or 12.'),
        explain: L('<p>Sechs Ergebnisse. Sie bilden den neuen, eingeschränkten Ergebnisraum – die übrigen 30 sind ausgeschlossen.</p>',
          '<p>Six outcomes. They form the new, narrowed sample space – the other 30 are ruled out.</p>')
      },
      {
        type: 'number',
        given: L('Zwei Würfel (rot, blau); bekannt ist: Die Augensumme ist mindestens 10.',
          'Two dice (red, blue); you know: the sum is at least 10.'),
        body: L('<p>Wie wahrscheinlich ist es jetzt, dass der <span class="dg-red">rote</span> Würfel eine <strong>6</strong> zeigt?</p>',
          '<p>Now how likely is it that the <span class="dg-red">red</span> die shows a <strong>6</strong>?</p>'),
        widget: markedGrid((r, c) => r + c >= 10),
        answer: 0.5,
        answerText: L('3/6 = 0,5', '3/6 = 0.5'),
        mistakes: [
          { value: 3 / 36, message: L('Du hast durch alle 36 geteilt – möglich sind aber nur noch die 6 markierten Ergebnisse.', 'You divided by all 36 – but only the 6 marked outcomes are still possible.') },
          { value: 1 / 6, message: L('Das wäre die Wahrscheinlichkeit ohne Information. Zähle nur unter den markierten Feldern.', 'That would be the probability without information. Count only among the marked cells.') }
        ],
        scaffold: {
          body: L('<p>In wie vielen der 6 markierten Felder zeigt der rote Würfel (Zeile) eine 6?</p>', '<p>In how many of the 6 marked cells does the red die (row) show a 6?</p>'),
          options: [{ value: 1, label: '1' }, { value: 3, label: '3' }, { value: 6, label: '6' }],
          answer: 3,
          explain: '(6,4), (6,5), (6,6).'
        },
        explain: L(T`<p>\(P(\text{Rot } 6 \mid \text{Summe} \ge 10) = \tfrac36 = \tfrac12\). Ohne Information wäre es \(\tfrac16\) – die Information verdreifacht die Wahrscheinlichkeit.</p>`,
          T`<p>\(P(\text{red } 6 \mid \text{sum} \ge 10) = \tfrac36 = \tfrac12\). Without information it would be \(\tfrac16\) – the information triples the probability.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe es mit einer Simulation. Runden mit einer Summe unter 10 werden unten <strong>ignoriert</strong> – genau wie beim Einschränken. Die obere Leiste zählt in allen Runden, die untere nur in den Runden mit Summe ≥ 10.</p>',
          '<p>Check it with a simulation. Rounds with a sum below 10 are <strong>ignored</strong> below – just like narrowing. The upper bar counts in all rounds, the lower one only in rounds with sum ≥ 10.</p>'),
        widget: conditionedDice,
        explain: L('In allen Runden zeigt Rot in etwa einem Sechstel der Fälle eine 6, in den behaltenen Runden in etwa der Hälfte.',
          'Across all rounds red shows a 6 in about one sixth of the cases, in the rounds that are kept in about half.')
      },
      {
        type: 'choice',
        given: L('Simulation mit zwei Würfeln (rot, blau), viele Runden: Die obere Leiste zeigt den Anteil „Rot zeigt 6“ unter allen Runden; die untere zeigt denselben Anteil nur unter den Runden mit Augensumme ≥ 10.',
          'Simulation with two dice (red, blue), many rounds: the upper bar shows the share of “red shows 6” among all rounds; the lower bar shows the same share only among the rounds with sum ≥ 10.'),
        body: L('<p>Warum liegen die beiden Anteile in der Simulation so weit auseinander?</p>', '<p>Why are the two shares in the simulation so far apart?</p>'),
        options: [
          { value: 'space', label: L('Unten zählen nur die Runden mit Summe ≥ 10 – ein kleinerer Ergebnisraum', 'Below, only rounds with sum ≥ 10 count – a smaller sample space') },
          { value: 'dice', label: L('Die Würfel fallen anders, wenn die Summe groß ist', 'The dice behave differently when the sum is large'), why: L('Die Würfel ändern sich nicht. Was sich ändert, ist, welche Runden du mitzählst.', 'The dice don’t change. What changes is which rounds you count.') },
          { value: 'luck', label: L('Zufall – mit mehr Runden gleichen sich die Anteile an', 'Chance – with more rounds the shares become equal'), why: L('Mit mehr Runden nähern sich die Anteile ihren eigenen Werten ⅙ und ½ – nicht einander.', 'With more rounds each share approaches its own value, ⅙ and ½ – not each other.') }
        ],
        answer: 'space',
        explain: L('<p>Bedingen heißt: nur die Fälle zählen, in denen die Bedingung eintritt. Gleiche Würfel, kleinerer Ergebnisraum, andere Wahrscheinlichkeit.</p>',
          '<p>Conditioning means: count only the cases in which the condition holds. Same dice, smaller sample space, different probability.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Zwei Würfel. Du erfährst: <strong>Mindestens einer</strong> zeigt eine 6. Wie wahrscheinlich ist ein Sechserpasch (beide zeigen 6)?</p>',
          '<p>Two dice. You learn: <strong>at least one</strong> of them shows a 6. How likely is a double six (both show 6)?</p>'),
        widget: plainGrid,
        answer: 1 / 11,
        answerText: L('1/11 ≈ 0,091', '1/11 ≈ 0.091'),
        mistakes: [
          { value: 1 / 36, message: L('Das ist die Wahrscheinlichkeit ohne Information. Schränke zuerst auf „mindestens eine 6“ ein.', 'That is the probability without information. First narrow down to “at least one 6”.') },
          { value: 1 / 6, message: L('Das gälte, wenn du wüsstest, dass der rote Würfel eine 6 zeigt. „Mindestens einer“ lässt mehr Ergebnisse zu.', 'That would hold if you knew the red die shows a 6. “At least one” allows more outcomes.') }
        ],
        explain: L(T`<p>„Mindestens eine 6“ umfasst 11 Ergebnisse (letzte Zeile und letzte Spalte), nur eines davon ist \((6,6)\): \(\tfrac{1}{11} \approx 0{,}091\).</p>`,
          T`<p>“At least one 6” covers 11 outcomes (last row and last column), only one of which is \((6,6)\): \(\tfrac{1}{11} \approx 0.091\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zurück zu den 200 Orders. Die gezogene Order ist ein <strong>Verkauf</strong>. Wie groß ist \(P(\text{groß} \mid \text{Verkauf})\)?</p>`,
          T`<p>Back to the 200 orders. The order drawn is a <strong>sell</strong>. What is \(P(\text{large} \mid \text{sell})\)?</p>`),
        widget: table({}),
        answer: 0.2,
        answerText: L('20/100 = 0,2', '20/100 = 0.2'),
        mistakes: [
          { value: 0.1, message: L('Du hast durch alle 200 geteilt. Gegeben „Verkauf“, zählt nur die Zeile mit 100 Verkäufen.', 'You divided by all 200. Given “sell”, only the row with 100 sells counts.') },
          { value: 0.4, message: L('20/50 ist der Anteil der Verkäufe unter den großen Orders – die Bedingung ist hier aber „Verkauf“.', '20/50 is the share of sells among the large orders – but here the condition is “sell”.') }
        ],
        explain: L(T`<p>\(\tfrac{20}{100} = 0{,}2\) – bei Käufen waren es 0,3. Ein Market Maker, der nur die Richtung einer Order sieht, kann also schon etwas über ihre Größe sagen.</p>`,
          T`<p>\(\tfrac{20}{100} = 0.2\) – for buys it was 0.3. So a market maker who only sees the direction of an order can already say something about its size.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'w2-formel',
    area: AREA,
    level: 2,
    order: 2,
    title: L('Die Formel für P(A|B)', 'The formula for P(A|B)'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Eine Börse veröffentlicht nur Anteile, keine Anzahlen: <strong>40 %</strong> aller Orders sind groß, und <strong>10 %</strong> aller Orders sind große Käufe.</p><p>Eine große Order kommt herein. Wie wahrscheinlich ist sie ein Kauf? Schätze.</p>',
          '<p>An exchange only publishes shares, not counts: <strong>40%</strong> of all orders are large, and <strong>10%</strong> of all orders are large buys.</p><p>A large order comes in. How likely is it to be a buy? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          let tip = '';
          if (Math.abs(v - 10) <= 2) tip = L(' Vorsicht: 10 % ist der Anteil großer Käufe unter <em>allen</em> Orders.', ' Careful: 10% is the share of large buys among <em>all</em> orders.');
          else if (Math.abs(v - 40) <= 2) tip = L(' Vorsicht: 40 % ist der Anteil der großen Orders, nicht der Käufe darunter.', ' Careful: 40% is the share of large orders, not of the buys among them.');
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Auf den nächsten Karten rechnest du es genau aus.',
            'Your estimate: <strong>' + v + '%</strong>. On the next cards you’ll work it out exactly.') + tip;
        }
      },
      {
        type: 'number',
        given: L('Laut Börse sind 40 % aller Orders groß.', 'According to the exchange, 40% of all orders are large.'),
        body: L('<p>Stell dir 1000 Orders vor. Wie viele davon sind <strong>groß</strong>?</p>', '<p>Imagine 1000 orders. How many of them are <strong>large</strong>?</p>'),
        answer: 400,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 40, message: L('40 % von 1000 sind nicht 40, sondern 400.', '40% of 1000 is not 40 but 400.') }],
        explain: L('<p>40 % von 1000 = 400.</p>', '<p>40% of 1000 = 400.</p>')
      },
      {
        type: 'number',
        given: L('Laut Börse sind 10 % aller Orders große Käufe.', 'According to the exchange, 10% of all orders are large buys.'),
        body: L('<p>Wie viele der 1000 Orders sind <strong>große Käufe</strong>?</p>', '<p>How many of the 1000 orders are <strong>large buys</strong>?</p>'),
        answer: 100,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [{ value: 10, message: L('10 % von 1000 sind 100.', '10% of 1000 is 100.') }],
        explain: L('<p>10 % von 1000 = 100. Alle 100 großen Käufe gehören zu den 400 großen Orders.</p>', '<p>10% of 1000 = 100. All 100 large buys belong to the 400 large orders.</p>')
      },
      {
        type: 'number',
        given: L('Von 1000 Orders sind 400 groß; darunter sind 100 Käufe.',
          'Of 1000 orders, 400 are large; among them are 100 buys.'),
        body: L('<p>Eine der großen Orders kommt herein. Wie wahrscheinlich ist sie ein <strong>Kauf</strong>?</p>', '<p>One of the large orders comes in. How likely is it to be a <strong>buy</strong>?</p>'),
        answer: 0.25,
        answerText: L('100/400 = 0,25', '100/400 = 0.25'),
        mistakes: [
          { value: 0.1, message: L('Das ist der Anteil großer Käufe an <em>allen</em> 1000 Orders. Gegeben „groß“, zählen nur die 400 großen.', 'That is the share of large buys among <em>all</em> 1000 orders. Given “large”, only the 400 large ones count.') },
          { value: 0.4, message: L('Das ist der Anteil der großen Orders. Gefragt ist, wie viele davon Käufe sind.', 'That is the share of large orders. The question is how many of them are buys.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Orders kommen noch infrage, wenn du weißt, dass die Order groß ist?</p>', '<p>How many orders are still possible if you know the order is large?</p>'),
          options: [{ value: 1000, label: '1000' }, { value: 400, label: '400' }, { value: 100, label: '100' }],
          answer: 400,
          explain: L('Die 400 großen. Unter ihnen sind 100 Käufe.', 'The 400 large ones. 100 of them are buys.')
        },
        explain: L(T`<p>\(\tfrac{100}{400} = 0{,}25\). Vergleiche mit deiner Schätzung vom Anfang.</p>`, T`<p>\(\tfrac{100}{400} = 0.25\). Compare with your estimate from the start.</p>`)
      },
      {
        type: 'info',
        title: L('Die Formel', 'The formula'),
        body: L(T`<p>Die 1000 war beliebig – sie kürzt sich weg: \(\tfrac{100}{400} = \tfrac{0{,}10}{0{,}40}\). Allgemein gilt, falls \(P(B) > 0\) ist:</p>\[P(A \mid B) = \frac{P(A \cap B)}{P(B)}.\]<p>Bildlich: B wird zum neuen Ganzen, und \(A \cap B\) ist der Teil davon, in dem auch A eintritt. Schalte unten auf „nur große Orders“.</p>`,
          T`<p>The 1000 was arbitrary – it cancels out: \(\tfrac{100}{400} = \tfrac{0.10}{0.40}\). In general, if \(P(B) > 0\):</p>\[P(A \mid B) = \frac{P(A \cap B)}{P(B)}.\]<p>As a picture: B becomes the new whole, and \(A \cap B\) is the part of it where A happens too. Switch to “only large orders” below.</p>`),
        widget: zoomBar
      },
      {
        type: 'number',
        body: L(T`<p>In der Tabelle aus Level 1 ist \(P(\text{Kauf} \cap \text{groß}) = 0{,}15\) und \(P(\text{groß}) = 0{,}25\). Berechne \(P(\text{Kauf} \mid \text{groß})\) mit der Formel.</p>`,
          T`<p>In the table from level 1, \(P(\text{buy} \cap \text{large}) = 0.15\) and \(P(\text{large}) = 0.25\). Use the formula to calculate \(P(\text{buy} \mid \text{large})\).</p>`),
        answer: 0.6,
        mistakes: [
          { value: 0.15 * 0.25, message: L('Teilen, nicht multiplizieren: Die Bedingung steht im Nenner.', 'Divide, don’t multiply: the condition goes in the denominator.') },
          { value: 0.25 / 0.15, message: L('Der Bruch ist umgedreht – das Ergebnis ist größer als 1. Der Schnitt gehört in den Zähler.', 'The fraction is upside down – the result is greater than 1. The intersection goes in the numerator.') },
          { value: 0.15, message: L('Das ist der Schnitt. Du musst noch durch P(groß) teilen.', 'That is the intersection. You still have to divide by P(large).') }
        ],
        scaffold: {
          body: L('<p>Was gehört in den Nenner?</p>', '<p>What goes in the denominator?</p>'),
          options: [
            { value: 'large', label: L(T`\(P(\text{groß}) = 0{,}25\)`, T`\(P(\text{large}) = 0.25\)`) },
            { value: 'buy', label: L(T`\(P(\text{Kauf}) = 0{,}5\)`, T`\(P(\text{buy}) = 0.5\)`), why: L('„Kauf“ ist das Ereignis, nach dem gefragt wird – nicht die Bedingung.', '“Buy” is the event asked about – not the condition.') },
            { value: 'cap', label: L(T`\(P(\text{Kauf} \cap \text{groß}) = 0{,}15\)`, T`\(P(\text{buy} \cap \text{large}) = 0.15\)`), why: L('Der Schnitt gehört in den Zähler.', 'The intersection goes in the numerator.') }
          ],
          answer: 'large',
          explain: L('Die Bedingung – hier „groß“ – steht im Nenner.', 'The condition – here “large” – goes in the denominator.')
        },
        explain: L(T`<p>\(\tfrac{0{,}15}{0{,}25} = 0{,}6\) – dieselben 60 % wie beim Zählen in Level 1: 30 von 50 großen Orders sind Käufe.</p>`,
          T`<p>\(\tfrac{0.15}{0.25} = 0.6\) – the same 60% as when counting in level 1: 30 of the 50 large orders are buys.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Welcher Ausdruck ist \(P(B \mid A)\)?</p>`, T`<p>Which expression is \(P(B \mid A)\)?</p>`),
        options: [
          { value: 'a', label: T`\(\dfrac{P(A \cap B)}{P(A)}\)` },
          { value: 'b', label: T`\(\dfrac{P(A \cap B)}{P(B)}\)`, why: L(T`Das ist \(P(A \mid B)\). Im Nenner steht immer die Bedingung – das, was hinter dem Strich steht.`, T`That is \(P(A \mid B)\). The denominator always holds the condition – what comes after the bar.`) },
          { value: 'c', label: T`\(\dfrac{P(B)}{P(A)}\)`, why: L(T`Im Zähler steht das Ereignis, dass beides eintritt: \(A \cap B\).`, T`The numerator is the event that both happen: \(A \cap B\).`) }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>Die Bedingung A steht im Nenner. Der Zähler bleibt gleich, denn \(A \cap B\) und \(B \cap A\) sind dieselbe Menge.</p>`,
          T`<p>The condition A goes in the denominator. The numerator stays the same, because \(A \cap B\) and \(B \cap A\) are the same set.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Die Formel funktioniert auch rückwärts. In 300 von 1000 Minuten bekommt eine deiner Quotes einen Fill. In 40 % dieser Fill-Minuten bewegt sich der Preis danach gegen dich.</p><p>In wie vielen der 1000 Minuten passiert <strong>beides</strong>?</p>',
          '<p>The formula also works backwards. In 300 of 1000 minutes one of your quotes gets a fill. In 40% of these fill minutes the price then moves against you.</p><p>In how many of the 1000 minutes does <strong>both</strong> happen?</p>'),
        answer: 120,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('40 % von 300.', '40% of 300.'),
        mistakes: [
          { value: 400, message: L('Die 40 % gelten nur für die 300 Minuten mit Fill, nicht für alle 1000.', 'The 40% applies only to the 300 minutes with a fill, not to all 1000.') },
          { value: 700, message: L('Addiert – „beides“ heißt: unter den 300 Fill-Minuten die mit Preisbewegung gegen dich.', 'Added – “both” means: among the 300 fill minutes, those with an adverse move.') }
        ],
        explain: L(T`<p>\(0{,}4 \cdot 300 = 120\) Minuten. Als Wahrscheinlichkeit: \(\tfrac{120}{1000} = 0{,}12\).</p>`,
          T`<p>\(0.4 \cdot 300 = 120\) minutes. As a probability: \(\tfrac{120}{1000} = 0.12\).</p>`)
      },
      {
        type: 'choice',
        given: L('In 300 von 1000 Minuten bekommt eine deiner Quotes einen Fill; in 40 % dieser Fill-Minuten bewegt sich der Preis danach gegen dich; du hast ausgerechnet, in wie vielen der 1000 Minuten beides passiert.',
          'In 300 of 1000 minutes one of your quotes gets a fill; in 40% of these fill minutes the price then moves against you; you worked out in how many of the 1000 minutes both happen.'),
        body: L('<p>Was hast du eben gerechnet – in Wahrscheinlichkeiten geschrieben?</p>', '<p>What did you just calculate – written in probabilities?</p>'),
        options: [
          { value: 'mult', label: L(T`\(P(\text{Fill}) \cdot P(\text{gegen dich} \mid \text{Fill}) = 0{,}3 \cdot 0{,}4\)`, T`\(P(\text{fill}) \cdot P(\text{adverse} \mid \text{fill}) = 0.3 \cdot 0.4\)`) },
          { value: 'add', label: L(T`\(P(\text{Fill}) + P(\text{gegen dich} \mid \text{Fill}) = 0{,}3 + 0{,}4\)`, T`\(P(\text{fill}) + P(\text{adverse} \mid \text{fill}) = 0.3 + 0.4\)`), why: L('Das ergäbe 0,7 – mehr als P(Fill). „Beides“ kann aber nie wahrscheinlicher sein als „Fill“ allein.', 'That would give 0.7 – more than P(fill). But “both” can never be more likely than “fill” alone.') },
          { value: 'div', label: L(T`\(P(\text{gegen dich} \mid \text{Fill}) / P(\text{Fill}) = 0{,}4 / 0{,}3\)`, T`\(P(\text{adverse} \mid \text{fill}) / P(\text{fill}) = 0.4 / 0.3\)`), why: L('Das ist größer als 1 – keine Wahrscheinlichkeit. Du hast 40 % <em>von</em> 300 genommen: ein Produkt.', 'That is greater than 1 – not a probability. You took 40% <em>of</em> 300: a product.') }
        ],
        answer: 'mult',
        explain: L(T`<p>Das ist der <strong>Multiplikationssatz</strong>:</p>\[P(A \cap B) = P(B) \cdot P(A \mid B).\]<p>Es ist die Formel von vorhin, mit \(P(B)\) malgenommen. In Worten: Erst muss B eintreten, dann – unter dieser Bedingung – A.</p>`,
          T`<p>This is the <strong>multiplication rule</strong>:</p>\[P(A \cap B) = P(B) \cdot P(A \mid B).\]<p>It is the formula from before, multiplied by \(P(B)\). In words: first B has to happen, then – given that – A.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Würfel. A: „Augensumme 8“, B: „Pasch“. Berechne \(P(A \mid B)\).</p>`, T`<p>Two dice. A: “sum 8”, B: “doubles”. Calculate \(P(A \mid B)\).</p>`),
        widget: plainGrid,
        answer: 1 / 6,
        answerText: L('(1/36)/(6/36) = 1/6 ≈ 0,167', '(1/36)/(6/36) = 1/6 ≈ 0.167'),
        mistakes: [
          { value: 1 / 36, message: L(T`Das ist \(P(A \cap B)\). Teile noch durch \(P(B)\).`, T`That is \(P(A \cap B)\). Now divide by \(P(B)\).`) },
          { value: 5 / 36, message: L(T`Das ist \(P(A)\) ohne Bedingung.`, T`That is \(P(A)\) without the condition.`) },
          { value: 1 / 5, message: L(T`Das ist \(P(B \mid A)\): ein Pasch unter den 5 Ergebnissen mit Summe 8. Gefragt ist die umgekehrte Bedingung.`, T`That is \(P(B \mid A)\): one double among the 5 outcomes with sum 8. The question asks for the reverse condition.`) }
        ],
        explain: L(T`<p>\(A \cap B = \{(4,4)\}\), also \(P(A \mid B) = \tfrac{1/36}{6/36} = \tfrac16\). Zur Probe gezählt: Von den 6 Päschen hat genau einer die Summe 8.</p>`,
          T`<p>\(A \cap B = \{(4,4)\}\), so \(P(A \mid B) = \tfrac{1/36}{6/36} = \tfrac16\). Checked by counting: of the 6 doubles, exactly one has sum 8.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>An einem anderen Tag sind 60 % aller Orders Käufe, und 30 % der Käufe sind groß. Wie wahrscheinlich ist eine zufällige Order ein <strong>großer Kauf</strong>?</p>',
          '<p>On another day 60% of all orders are buys, and 30% of the buys are large. How likely is a random order to be a <strong>large buy</strong>?</p>'),
        answer: 0.18,
        mistakes: [
          { value: 0.9, message: L('Addiert – für „und“ brauchst du den Multiplikationssatz.', 'Added – for “and” you need the multiplication rule.') },
          { value: 0.3, message: L('Das ist der Anteil großer Orders unter den Käufen. Gefragt ist der Anteil an allen Orders.', 'That is the share of large orders among the buys. The question asks for the share of all orders.') },
          { value: 0.5, message: L('Geteilt – richtig ist hier ein Produkt.', 'Divided – a product is right here.') }
        ],
        explain: L(T`<p>\(P(\text{Kauf} \cap \text{groß}) = P(\text{Kauf}) \cdot P(\text{groß} \mid \text{Kauf}) = 0{,}6 \cdot 0{,}3 = 0{,}18\).</p>`,
          T`<p>\(P(\text{buy} \cap \text{large}) = P(\text{buy}) \cdot P(\text{large} \mid \text{buy}) = 0.6 \cdot 0.3 = 0.18\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const CASE = {
    rows: [L('Täter', 'culprit'), L('unschuldig', 'innocent')],
    cols: [L('Spur passt', 'trace matches'), L('passt nicht', 'no match')],
    data: [[1, 0], [20, 19979]]
  };

  SL.registerCardLesson({
    id: 'w2-umkehren',
    area: AREA,
    level: 2,
    order: 3,
    title: L('P(A|B) ist nicht P(B|A)', 'P(A|B) is not P(B|A)'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Fast alle Basketball-Profis sind größer als 1,90 m. Ist dann auch fast jeder Mensch über 1,90 m ein Basketball-Profi?</p>',
          '<p>Almost all professional basketball players are taller than 1.90 m. So is almost everyone taller than 1.90 m a professional basketball player?</p>'),
        options: [
          { value: 'yes', label: L('Ja', 'Yes'), why: L('Es gibt viel mehr Menschen über 1,90 m als Profis – die allermeisten von ihnen spielen kein Profi-Basketball.', 'There are far more people over 1.90 m than pros – the vast majority of them do not play professional basketball.') },
          { value: 'no', label: L('Nein', 'No'), why: L('Genau – hier wirkt es offensichtlich. In weniger offensichtlichen Fällen passiert genau dieser Fehler ständig.', 'Right – here it seems obvious. In less obvious cases exactly this mistake happens all the time.') }
        ],
        explain: L(T`<p>\(P(\text{über 1,90 m} \mid \text{Profi})\) ist fast 1, aber \(P(\text{Profi} \mid \text{über 1,90 m})\) ist winzig. Wer die Bedingung umdreht, bekommt eine ganz andere Wahrscheinlichkeit.</p>`,
          T`<p>\(P(\text{over 1.90 m} \mid \text{pro})\) is almost 1, but \(P(\text{pro} \mid \text{over 1.90 m})\) is tiny. Reversing the condition gives a completely different probability.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zurück zu den 200 Orders. Vergleiche mit den Filtern \(P(\text{groß} \mid \text{Kauf})\) und \(P(\text{Kauf} \mid \text{groß})\). Was stellst du fest?</p>`,
          T`<p>Back to the 200 orders. Use the filters to compare \(P(\text{large} \mid \text{buy})\) and \(P(\text{buy} \mid \text{large})\). What do you find?</p>`),
        widget: (el) => orderDots(el, ['all', 'buy', 'large']),
        options: [
          { value: 'equal', label: L('Beide sind gleich – es geht ja beide Male um die großen Käufe', 'Both are equal – both times it’s about the large buys'), why: L('Der Zähler ist derselbe (30 große Käufe), aber der Nenner nicht: 100 Käufe gegenüber 50 großen Orders.', 'The numerator is the same (30 large buys), but the denominator is not: 100 buys versus 50 large orders.') },
          { value: 'buyLarge', label: L(T`\(P(\text{Kauf} \mid \text{groß})\) ist doppelt so groß`, T`\(P(\text{buy} \mid \text{large})\) is twice as large`) },
          { value: 'largeBuy', label: L(T`\(P(\text{groß} \mid \text{Kauf})\) ist größer`, T`\(P(\text{large} \mid \text{buy})\) is larger`), why: L('Filtere auf „nur Käufe“: 30 von 100 sind groß, also 30 %. Unter den großen Orders sind dagegen 60 % Käufe.', 'Filter on “only buys”: 30 of 100 are large, so 30%. Among the large orders, on the other hand, 60% are buys.') }
        ],
        answer: 'buyLarge',
        explain: L(T`<p>\(P(\text{groß} \mid \text{Kauf}) = \tfrac{30}{100} = 0{,}3\), aber \(P(\text{Kauf} \mid \text{groß}) = \tfrac{30}{50} = 0{,}6\). Gleicher Zähler, anderer Nenner – je nachdem, worauf du einschränkst.</p>`,
          T`<p>\(P(\text{large} \mid \text{buy}) = \tfrac{30}{100} = 0.3\), but \(P(\text{buy} \mid \text{large}) = \tfrac{30}{50} = 0.6\). Same numerator, different denominator – depending on what you narrow down to.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Kollege sagt: „30 % unserer Käufe sind groß. Also sind auch 30 % der großen Orders Käufe.“ Was stimmt daran nicht?</p>',
          '<p>A colleague says: “30% of our buys are large. So 30% of the large orders are buys, too.” What is wrong with that?</p>'),
        options: [
          { value: 'swap', label: L(T`Er vertauscht \(P(\text{groß} \mid \text{Kauf})\) und \(P(\text{Kauf} \mid \text{groß})\)`, T`He swaps \(P(\text{large} \mid \text{buy})\) and \(P(\text{buy} \mid \text{large})\)`) },
          { value: 'fine', label: L('Nichts – das ist dieselbe Aussage', 'Nothing – it is the same statement'), why: L('Unter den 50 großen Orders sind 30 Käufe – also 60 %, nicht 30 %.', 'Among the 50 large orders, 30 are buys – that is 60%, not 30%.') },
          { value: 'number', label: L('Die 30 % sind falsch berechnet', 'The 30% is calculated wrongly'), why: L('30 von 100 Käufen sind groß – die 30 % stimmen. Falsch ist der Schluss daraus.', '30 of 100 buys are large – the 30% is right. The conclusion drawn from it is wrong.') }
        ],
        answer: 'swap',
        explain: L('<p>Die Bedingung umzudrehen ist einer der häufigsten Denkfehler mit Wahrscheinlichkeiten. Vor Gericht kann er – wie du gleich siehst – sehr teuer werden.</p>',
          '<p>Reversing the condition is one of the most common mistakes with probabilities. In court it can be very costly – as you’ll see shortly.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Oft kennst du nur eine Richtung. Ein anderer Markt: \(P(\text{Kauf}) = 0{,}4\), \(P(\text{groß}) = 0{,}2\) und \(P(\text{groß} \mid \text{Kauf}) = 0{,}3\).</p><p>Erster Schritt: Wie groß ist \(P(\text{Kauf} \cap \text{groß})\)?</p>`,
          T`<p>Often you only know one direction. Another market: \(P(\text{buy}) = 0.4\), \(P(\text{large}) = 0.2\) and \(P(\text{large} \mid \text{buy}) = 0.3\).</p><p>First step: what is \(P(\text{buy} \cap \text{large})\)?</p>`),
        answer: 0.12,
        hint: L(T`Multiplikationssatz: \(P(\text{Kauf}) \cdot P(\text{groß} \mid \text{Kauf})\).`, T`Multiplication rule: \(P(\text{buy}) \cdot P(\text{large} \mid \text{buy})\).`),
        mistakes: [
          { value: 0.06, message: L(T`Die Bedingung ist „Kauf“ – multipliziere mit \(P(\text{Kauf})\), nicht mit \(P(\text{groß})\).`, T`The condition is “buy” – multiply by \(P(\text{buy})\), not by \(P(\text{large})\).`) },
          { value: 0.7, message: L('Addiert – für „und“ brauchst du den Multiplikationssatz.', 'Added – for “and” you need the multiplication rule.') }
        ],
        explain: L(T`<p>\(0{,}4 \cdot 0{,}3 = 0{,}12\).</p>`, T`<p>\(0.4 \cdot 0.3 = 0.12\).</p>`)
      },
      {
        type: 'number',
        given: L(T`\(P(\text{groß}) = 0{,}2\); zuvor berechnet: \(P(\text{Kauf} \cap \text{groß}) = 0{,}12\).`,
          T`\(P(\text{large}) = 0.2\); computed before: \(P(\text{buy} \cap \text{large}) = 0.12\).`),
        body: L(T`<p>Zweiter Schritt, jetzt umgedreht: Wie groß ist \(P(\text{Kauf} \mid \text{groß})\)?</p>`, T`<p>Second step, now reversed: what is \(P(\text{buy} \mid \text{large})\)?</p>`),
        answer: 0.6,
        mistakes: [
          { value: 0.3, message: L(T`Das ist \(P(\text{groß} \mid \text{Kauf})\) – die Bedingung ist vertauscht.`, T`That is \(P(\text{large} \mid \text{buy})\) – the condition is swapped.`) },
          { value: 0.12, message: L('Das ist der Schnitt. Teile noch durch die neue Bedingung.', 'That is the intersection. Now divide by the new condition.') },
          { value: 0.12 * 0.2, message: L(T`Teilen, nicht multiplizieren: \(\tfrac{0{,}12}{0{,}2}\).`, T`Divide, don’t multiply: \(\tfrac{0.12}{0.2}\).`) }
        ],
        scaffold: {
          body: L('<p>Was gehört jetzt in den Nenner?</p>', '<p>What goes in the denominator now?</p>'),
          options: [
            { value: 'large', label: L(T`\(P(\text{groß}) = 0{,}2\)`, T`\(P(\text{large}) = 0.2\)`) },
            { value: 'buy', label: L(T`\(P(\text{Kauf}) = 0{,}4\)`, T`\(P(\text{buy}) = 0.4\)`), why: L('Das war die alte Bedingung. Jetzt steht „groß“ hinter dem Strich.', 'That was the old condition. Now “large” comes after the bar.') }
          ],
          answer: 'large',
          explain: L('Die neue Bedingung „groß“.', 'The new condition “large”.')
        },
        explain: L(T`<p>\(\tfrac{0{,}12}{0{,}2} = 0{,}6\): Unter den großen Orders sind 60 % Käufe – obwohl nur 30 % der Käufe groß sind. Umdrehen geht in zwei Schritten: erst den Schnitt, dann durch die neue Bedingung teilen.</p>`,
          T`<p>\(\tfrac{0.12}{0.2} = 0.6\): 60% of the large orders are buys – although only 30% of the buys are large. Reversing takes two steps: first the intersection, then divide by the new condition.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Kriminalfall: Am Tatort wurde eine Spur gefunden. Die Spur eines Unschuldigen passt zufällig mit Wahrscheinlichkeit 1 zu 1000. In der Stadt leben 20 000 Menschen, einer davon ist der Täter – seine Spur passt sicher.</p><p>Wie viele <strong>Unschuldige</strong> passen etwa zufällig zur Spur?</p>',
          '<p>A criminal case: a trace was found at the crime scene. An innocent person’s trace matches by chance with probability 1 in 1000. The town has 20,000 inhabitants, one of whom is the culprit – the culprit’s trace matches for sure.</p><p>About how many <strong>innocent</strong> people match the trace by chance?</p>'),
        answer: 20,
        tol: { abs: 0.5 },
        percentHint: false,
        hint: L('Ein Tausendstel von knapp 20 000.', 'One thousandth of just under 20,000.'),
        mistakes: [
          { value: 1, message: L('Das ist nur der Täter. Gefragt sind die Unschuldigen: 1 von 1000 der übrigen Einwohner.', 'That is only the culprit. The question is about the innocent: 1 in 1000 of the other inhabitants.') },
          { value: 0.001, message: L('Das ist die Wahrscheinlichkeit für eine Person. Gefragt ist eine Anzahl von Menschen.', 'That is the probability for one person. The question asks for a number of people.') }
        ],
        explain: L(T`<p>\(19\,999 \cdot \tfrac{1}{1000} \approx 20\) Unschuldige – dazu kommt der Täter.</p>`, T`<p>\(19\,999 \cdot \tfrac{1}{1000} \approx 20\) innocent people – plus the culprit.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Die Polizei findet eine Person, deren Spur passt – sonst gibt es keine Hinweise. Wie wahrscheinlich ist sie der <strong>Täter</strong>?</p>',
          '<p>The police find a person whose trace matches – there is no other evidence. How likely is this person the <strong>culprit</strong>?</p>'),
        widget: (el) => W.twoWayTable(el, Object.assign({ highlight: { col: 0 } }, CASE)),
        answer: 1 / 21,
        answerText: L('1/21 ≈ 0,048', '1/21 ≈ 0.048'),
        mistakes: [
          { value: 0.999, message: L('Das ist 1 − 1/1000 – genau der Fehlschluss, um den es gleich geht. Zähle in der Spalte „Spur passt“.', 'That is 1 − 1/1000 – exactly the fallacy we’ll look at next. Count in the “trace matches” column.') },
          { value: 0.001, message: L('Das ist die Wahrscheinlichkeit, dass ein Unschuldiger passt. Gefragt ist die umgekehrte Bedingung.', 'That is the probability that an innocent person matches. The question asks for the reverse condition.') },
          { value: 1 / 20, message: L('Fast: Auch der Täter passt. In der Spalte stehen 21 Personen.', 'Almost: the culprit matches too. The column holds 21 people.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Menschen in der Stadt passen insgesamt zur Spur?</p>', '<p>How many people in the town match the trace in total?</p>'),
          options: [{ value: 1, label: '1' }, { value: 20, label: '20' }, { value: 21, label: '21' }],
          answer: 21,
          explain: L('20 Unschuldige und der Täter.', '20 innocent people and the culprit.')
        },
        explain: L(T`<p>Unter den 21 passenden Personen ist nur einer der Täter: \(P(\text{Täter} \mid \text{passt}) = \tfrac{1}{21} \approx 0{,}048\).</p>`,
          T`<p>Among the 21 matching people only one is the culprit: \(P(\text{culprit} \mid \text{match}) = \tfrac{1}{21} \approx 0.048\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Vor Gericht sagt der Ankläger: „Ein Unschuldiger passt nur mit Wahrscheinlichkeit 1/1000. Also ist der Angeklagte zu 99,9 % schuldig.“ Was verwechselt er?</p>',
          '<p>In court the prosecutor says: “An innocent person matches only with probability 1/1000. So the defendant is guilty with 99.9% probability.” What is he mixing up?</p>'),
        options: [
          { value: 'swap', label: L(T`\(P(\text{passt} \mid \text{unschuldig})\) mit \(P(\text{unschuldig} \mid \text{passt})\)`, T`\(P(\text{match} \mid \text{innocent})\) with \(P(\text{innocent} \mid \text{match})\)`) },
          { value: 'fine', label: L('Nichts – die Rechnung stimmt', 'Nothing – the calculation is right'), why: L('Unter den 21 passenden Personen sind 20 unschuldig. Schuldig ist der Angeklagte nur mit etwa 5 %, nicht mit 99,9 %.', 'Among the 21 matching people, 20 are innocent. The defendant is guilty with only about 5%, not 99.9%.') },
          { value: 'town', label: L('Er rechnet mit der falschen Einwohnerzahl', 'He uses the wrong number of inhabitants'), why: L('Er nennt die Einwohnerzahl gar nicht – und genau das ist das Problem: Erst sie zeigt, wie viele Unschuldige zufällig passen.', 'He doesn’t mention the number of inhabitants at all – and that is exactly the problem: only that number shows how many innocent people match by chance.') }
        ],
        answer: 'swap',
        explain: L(T`<p>Das ist der <strong>Fehlschluss des Anklägers</strong>: \(P(\text{passt} \mid \text{unschuldig}) = 0{,}001\) ist winzig, aber \(P(\text{unschuldig} \mid \text{passt}) = \tfrac{20}{21} \approx 0{,}95\) ist groß – weil es so viele Unschuldige gibt. In Level 3 lernst du dafür die Bayes-Regel.</p>`,
          T`<p>This is the <strong>prosecutor’s fallacy</strong>: \(P(\text{match} \mid \text{innocent}) = 0.001\) is tiny, but \(P(\text{innocent} \mid \text{match}) = \tfrac{20}{21} \approx 0.95\) is large – because there are so many innocent people. In level 3 you’ll learn Bayes’ rule for this.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Market Maker weiß: 80 % der Orders informierter Händler sind groß. Jetzt kommt eine große Order herein. Stammt sie also mit 80 % Wahrscheinlichkeit von einem informierten Händler?</p>',
          '<p>A market maker knows: 80% of the orders from informed traders are large. Now a large order comes in. So does it come from an informed trader with 80% probability?</p>'),
        options: [
          { value: 'yes', label: L('Ja', 'Yes'), why: L(T`Das dreht die Bedingung um: Bekannt ist \(P(\text{groß} \mid \text{informiert})\), gefragt ist \(P(\text{informiert} \mid \text{groß})\).`, T`That reverses the condition: \(P(\text{large} \mid \text{informed})\) is known, \(P(\text{informed} \mid \text{large})\) is asked for.`) },
          { value: 'no', label: L('Nicht unbedingt', 'Not necessarily') },
          { value: 'never', label: L('Nein, das ist unmöglich', 'No, that is impossible'), why: L('Möglich ist es schon. Es hängt davon ab, wie viele große Orders von uninformierten Händlern kommen.', 'It is possible. It depends on how many large orders come from uninformed traders.') }
        ],
        answer: 'no',
        explain: L(T`<p>Wie beim Basketball: Sind informierte Händler selten, können die meisten großen Orders trotzdem von uninformierten stammen. Kennst du zusätzlich \(P(\text{informiert})\) und \(P(\text{groß})\), drehst du um wie vorhin: erst den Schnitt, dann teilen.</p>`,
          T`<p>As with basketball: if informed traders are rare, most large orders can still come from uninformed ones. If you also know \(P(\text{informed})\) and \(P(\text{large})\), you reverse as before: first the intersection, then divide.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>In einem Markt sind 30 % aller Orders groß und 40 % aller Orders Käufe. Unter den großen Orders sind 60 % Käufe. Wie groß ist \(P(\text{groß} \mid \text{Kauf})\)?</p>`,
          T`<p>In a market 30% of all orders are large and 40% of all orders are buys. Among the large orders, 60% are buys. What is \(P(\text{large} \mid \text{buy})\)?</p>`),
        answer: 0.45,
        mistakes: [
          { value: 0.6, message: L('Das ist die gegebene, umgekehrte Bedingung.', 'That is the given, reversed condition.') },
          { value: 0.18, message: L(T`Das ist \(P(\text{Kauf} \cap \text{groß})\). Teile noch durch \(P(\text{Kauf})\).`, T`That is \(P(\text{buy} \cap \text{large})\). Now divide by \(P(\text{buy})\).`) },
          { value: 0.24, message: L(T`Der Schnitt ist \(P(\text{groß}) \cdot P(\text{Kauf} \mid \text{groß})\) – die gegebene Bedingung ist „groß“.`, T`The intersection is \(P(\text{large}) \cdot P(\text{buy} \mid \text{large})\) – the given condition is “large”.`) }
        ],
        explain: L(T`<p>Schnitt: \(0{,}3 \cdot 0{,}6 = 0{,}18\). Umgedreht: \(\tfrac{0{,}18}{0{,}4} = 0{,}45\).</p>`, T`<p>Intersection: \(0.3 \cdot 0.6 = 0.18\). Reversed: \(\tfrac{0.18}{0.4} = 0.45\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Würfel. Wie groß ist \(P(\text{Pasch} \mid \text{Augensumme } 4)\)?</p>`, T`<p>Two dice. What is \(P(\text{doubles} \mid \text{sum } 4)\)?</p>`),
        widget: plainGrid,
        answer: 1 / 3,
        answerText: L('1/3 ≈ 0,333', '1/3 ≈ 0.333'),
        mistakes: [
          { value: 1 / 6, message: L(T`Das ist \(P(\text{Summe } 4 \mid \text{Pasch})\): einer von 6 Päschen. Die Bedingung ist hier aber die Summe.`, T`That is \(P(\text{sum } 4 \mid \text{doubles})\): one of the 6 doubles. Here, though, the condition is the sum.`) },
          { value: 1 / 36, message: L('Das ist die Wahrscheinlichkeit für (2,2) ohne Bedingung.', 'That is the probability of (2,2) without a condition.') },
          { value: 3 / 36, message: L('Das ist die Wahrscheinlichkeit für die Summe 4.', 'That is the probability of the sum 4.') }
        ],
        explain: L(T`<p>Summe 4: \((1,3), (2,2), (3,1)\) – davon ist einer ein Pasch: \(\tfrac13\). Umgekehrt ist \(P(\text{Summe } 4 \mid \text{Pasch}) = \tfrac16\).</p>`,
          T`<p>Sum 4: \((1,3), (2,2), (3,1)\) – one of them is a double: \(\tfrac13\). The other way round, \(P(\text{sum } 4 \mid \text{doubles}) = \tfrac16\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  SL.registerCardLesson({
    id: 'w2-unabhaengig',
    area: AREA,
    level: 2,
    order: 4,
    title: L('Unabhängige Ereignisse', 'Independent events'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Zwei Würfel (rot, blau). Ohne Information hat die Augensumme 7 die Wahrscheinlichkeit \(\tfrac16\).</p><p>Jetzt erfährst du: Der <span class="dg-red">rote</span> Würfel zeigt eine <strong>gerade</strong> Zahl. Was passiert mit der Wahrscheinlichkeit für die Summe 7?</p>`,
          T`<p>Two dice (red, blue). Without any information, a sum of 7 has probability \(\tfrac16\).</p><p>Now you learn: the <span class="dg-red">red</span> die shows an <strong>even</strong> number. What happens to the probability of a sum of 7?</p>`),
        options: [
          { value: 'up', label: L('Sie steigt', 'It goes up'), why: L('Spannend – prüfen wir es gleich im Gitter.', 'Interesting – let’s check it in the grid.') },
          { value: 'same', label: L('Sie bleibt bei 1/6', 'It stays at 1/6'), why: L('Ein mutiger Tipp – prüfen wir ihn gleich im Gitter.', 'A bold guess – let’s check it in the grid.') },
          { value: 'down', label: L('Sie sinkt', 'It goes down'), why: L('Spannend – prüfen wir es gleich im Gitter.', 'Interesting – let’s check it in the grid.') }
        ],
        explain: L('Zählen wir nach.', 'Let’s count.')
      },
      {
        type: 'number',
        body: L('<p>Rot gerade: Es bleiben die 18 markierten Ergebnisse. Wie wahrscheinlich ist darunter die <strong>Augensumme 7</strong>?</p>',
          '<p>Red even: the 18 marked outcomes remain. How likely is a <strong>sum of 7</strong> among them?</p>'),
        widget: markedGrid((r) => r % 2 === 0),
        answer: 1 / 6,
        answerText: L('3/18 = 1/6 ≈ 0,167', '3/18 = 1/6 ≈ 0.167'),
        hint: L('Suche in den Zeilen 2, 4 und 6 die Felder mit Summe 7.', 'Look for the cells with sum 7 in rows 2, 4 and 6.'),
        mistakes: [{ value: 3 / 36, message: L('Du hast durch alle 36 geteilt – möglich sind nur noch die 18 markierten.', 'You divided by all 36 – only the 18 marked ones are still possible.') }],
        explain: L(T`<p>Drei Felder: \((2,5), (4,3), (6,1)\). \(\tfrac{3}{18} = \tfrac16\) – genau wie ohne Information! Ob Rot gerade ist, verrät nichts über die Summe 7.</p>`,
          T`<p>Three cells: \((2,5), (4,3), (6,1)\). \(\tfrac{3}{18} = \tfrac16\) – exactly as without information! Whether red is even reveals nothing about the sum 7.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine andere Information: Rot zeigt eine <strong>6</strong> (markiert). Wie wahrscheinlich ist jetzt eine Augensumme von <strong>mindestens 10</strong>? Ohne Information wäre es \(\tfrac{6}{36} = \tfrac16\).</p>`,
          T`<p>A different piece of information: red shows a <strong>6</strong> (marked). How likely is a sum of <strong>at least 10</strong> now? Without information it would be \(\tfrac{6}{36} = \tfrac16\).</p>`),
        widget: markedGrid((r) => r === 6),
        answer: 0.5,
        answerText: L('3/6 = 0,5', '3/6 = 0.5'),
        mistakes: [
          { value: 3 / 36, message: L('Du hast durch alle 36 geteilt – möglich ist nur noch die markierte Zeile.', 'You divided by all 36 – only the marked row is still possible.') },
          { value: 1 / 6, message: L('Das ist der Wert ohne Information. Zähle in der markierten Zeile.', 'That is the value without information. Count in the marked row.') }
        ],
        explain: L(T`<p>\((6,4), (6,5), (6,6)\): \(\tfrac36 = \tfrac12\). Hier ändert die Information viel – von \(\tfrac16\) auf \(\tfrac12\).</p>`,
          T`<p>\((6,4), (6,5), (6,6)\): \(\tfrac36 = \tfrac12\). Here the information changes a lot – from \(\tfrac16\) to \(\tfrac12\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Ohne Zusatzinformation gilt \(P(\text{Summe } 7) = P(\text{Summe} \ge 10) = \tfrac16\). Zuvor berechnet: \(P(\text{Summe } 7 \mid \text{Rot gerade}) = \tfrac16\) und \(P(\text{Summe} \ge 10 \mid \text{Rot } 6) = \tfrac12\).`,
          T`Without extra information, \(P(\text{sum } 7) = P(\text{sum} \ge 10) = \tfrac16\). Computed before: \(P(\text{sum } 7 \mid \text{red even}) = \tfrac16\) and \(P(\text{sum} \ge 10 \mid \text{red } 6) = \tfrac12\).`),
        body: L(T`<p>Zwei Ereignisse heißen <strong>unabhängig</strong>, wenn die Information über das eine die Wahrscheinlichkeit des anderen nicht ändert:</p>\[P(A \mid B) = P(A).\]<p>Welches Paar von eben ist unabhängig?</p>`,
          T`<p>Two events are called <strong>independent</strong> if information about one does not change the probability of the other:</p>\[P(A \mid B) = P(A).\]<p>Which pair from before is independent?</p>`),
        options: [
          { value: 'even7', label: L('„Rot gerade“ und „Summe 7“', '“red even” and “sum 7”') },
          { value: 'six10', label: L('„Rot 6“ und „Summe mindestens 10“', '“red 6” and “sum at least 10”'), why: L('Hier stieg die Wahrscheinlichkeit von 1/6 auf 1/2 – die Information ändert viel. Diese Ereignisse sind abhängig.', 'Here the probability rose from 1/6 to 1/2 – the information changes a lot. These events are dependent.') },
          { value: 'both', label: L('beide Paare', 'both pairs'), why: L('Nur bei einem Paar blieb die Wahrscheinlichkeit gleich.', 'Only for one pair did the probability stay the same.') }
        ],
        answer: 'even7',
        explain: L('<p>„Rot gerade“ und „Summe 7“ sind unabhängig, „Rot 6“ und „Summe ≥ 10“ sind <strong>abhängig</strong>. Unabhängig heißt nicht „haben nichts miteinander zu tun“ – beide Paare hängen am roten Würfel. Es heißt nur: Die Information verschiebt die Wahrscheinlichkeit nicht.</p>',
          '<p>“Red even” and “sum 7” are independent, “red 6” and “sum ≥ 10” are <strong>dependent</strong>. Independent does not mean “have nothing to do with each other” – both pairs involve the red die. It only means: the information does not shift the probability.</p>')
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich ist „Rot gerade <strong>und</strong> Augensumme 7“? Zähle im Gitter.</p>', '<p>How likely is “red even <strong>and</strong> sum 7”? Count in the grid.</p>'),
        widget: plainGrid,
        answer: 3 / 36,
        answerText: L('3/36 = 1/12 ≈ 0,083', '3/36 = 1/12 ≈ 0.083'),
        mistakes: [
          { value: 2 / 3, message: L('1/2 + 1/6 addiert – „und“ ist der Schnitt, und der ist kleiner als jedes der beiden Ereignisse.', '1/2 + 1/6 added – “and” is the intersection, which is smaller than either event.') },
          { value: 1 / 6, message: L('Das ist die bedingte Wahrscheinlichkeit von eben. Gefragt ist der Schnitt unter allen 36 Ergebnissen.', 'That is the conditional probability from before. The question asks for the intersection among all 36 outcomes.') }
        ],
        explain: L(T`<p>\(\tfrac{3}{36} = \tfrac{1}{12}\) – und das ist genau \(P(A) \cdot P(B) = \tfrac12 \cdot \tfrac16\).</p><p>Kein Zufall: Setzt man \(P(A \mid B) = P(A)\) in den Multiplikationssatz ein, entsteht die <strong>Produktregel</strong> für unabhängige Ereignisse:</p>\[P(A \cap B) = P(A) \cdot P(B).\]`,
          T`<p>\(\tfrac{3}{36} = \tfrac{1}{12}\) – and that is exactly \(P(A) \cdot P(B) = \tfrac12 \cdot \tfrac16\).</p><p>No coincidence: putting \(P(A \mid B) = P(A)\) into the multiplication rule gives the <strong>product rule</strong> for independent events:</p>\[P(A \cap B) = P(A) \cdot P(B).\]`)
      },
      {
        type: 'number',
        body: L('<p>Zurück zu den 200 Orders: 100 Käufe, 100 Verkäufe, 50 davon groß. Mit dem Regler verschiebst du, wie viele der großen Orders Käufe sind.</p><p>Bei wie vielen großen Käufen verrät die Größe <strong>nichts</strong> über die Richtung?</p>',
          '<p>Back to the 200 orders: 100 buys, 100 sells, 50 of them large. The slider moves how many of the large orders are buys.</p><p>For how many large buys does the size reveal <strong>nothing</strong> about the direction?</p>'),
        widget: independenceSlider,
        answer: 25,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 30, message: L('Das sind die echten Daten: Dort sind 30 % der Käufe groß, aber nur 20 % der Verkäufe.', 'Those are the real data: there 30% of the buys are large, but only 20% of the sells.') },
          { value: 50, message: L('Dann wäre jede große Order ein Kauf – stärker abhängig geht es kaum.', 'Then every large order would be a buy – about as dependent as it gets.') },
          { value: 0, message: L('Dann wäre jede große Order ein Verkauf – stärker abhängig geht es kaum.', 'Then every large order would be a sell – about as dependent as it gets.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(P(\text{groß})\) unter allen 200 Orders?</p>`, T`<p>What is \(P(\text{large})\) among all 200 orders?</p>`),
          options: [{ value: 25, label: L('25 %', '25%') }, { value: 30, label: L('30 %', '30%') }, { value: 50, label: L('50 %', '50%') }],
          answer: 25,
          explain: L('50 von 200. Unabhängig heißt: Auch unter den 100 Käufen müssen 25 % groß sein.', '50 of 200. Independent means: 25% of the 100 buys must be large, too.')
        },
        explain: L(T`<p>Bei 25 großen Käufen ist \(P(\text{groß} \mid \text{Kauf}) = P(\text{groß} \mid \text{Verkauf}) = 0{,}25 = P(\text{groß})\). In den echten Daten (30 große Käufe) sind Größe und Richtung abhängig – darum verrät eine große Order etwas.</p>`,
          T`<p>With 25 large buys, \(P(\text{large} \mid \text{buy}) = P(\text{large} \mid \text{sell}) = 0.25 = P(\text{large})\). In the real data (30 large buys) size and direction are dependent – that is why a large order reveals something.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Orderflow: Insgesamt sind 50 % der Orders Käufe. Direkt nach einem Kauf ist die nächste Order aber in 70 % der Fälle wieder ein Kauf.</p><p>Sind die Richtungen aufeinanderfolgender Orders unabhängig?</p>',
          '<p>Order flow: overall, 50% of the orders are buys. Right after a buy, however, the next order is a buy again in 70% of cases.</p><p>Are the directions of consecutive orders independent?</p>'),
        options: [
          { value: 'no', label: L(T`Nein: \(P(\text{Kauf} \mid \text{vorher Kauf}) = 0{,}7 \ne 0{,}5\)`, T`No: \(P(\text{buy} \mid \text{previous buy}) = 0.7 \ne 0.5\)`) },
          { value: 'yes', label: L('Ja – jede Order kommt von einem eigenen Händler', 'Yes – every order comes from its own trader'), why: L('Das klingt plausibel, aber die Zahlen sagen etwas anderes: Nach einem Kauf steigt die Wahrscheinlichkeit für einen Kauf.', 'That sounds plausible, but the numbers say otherwise: after a buy, the probability of a buy rises.') },
          { value: 'unknown', label: L('Das lässt sich nicht entscheiden', 'That cannot be decided'), why: L('Doch: Vergleiche die bedingte Wahrscheinlichkeit 0,7 mit der unbedingten 0,5.', 'It can: compare the conditional probability 0.7 with the unconditional 0.5.') }
        ],
        answer: 'no',
        explain: L('<p>Echter Orderflow sieht oft so aus: Große Aufträge werden in vielen Stücken ausgeführt, Käufe folgen auf Käufe. Ein Modell mit unabhängigen Orders unterschätzt dann lange Serien – und damit, wie weit das Inventar eines Market Makers in eine Richtung laufen kann.</p>',
          '<p>Real order flow often looks like this: big orders are executed in many pieces, so buys follow buys. A model with independent orders then underestimates long runs – and with them, how far a market maker’s inventory can drift in one direction.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Würfel, ein Wurf. A: „eine 1“, B: „eine 2“. A und B sind <strong>disjunkt</strong> – sie treten nie gemeinsam ein. Sind sie auch unabhängig?</p>',
          '<p>One die, one roll. A: “a 1”, B: “a 2”. A and B are <strong>disjoint</strong> – they never occur together. Are they also independent?</p>'),
        options: [
          { value: 'yes', label: L('Ja – sie haben ja nichts miteinander zu tun', 'Yes – they have nothing to do with each other'), why: L('Im Gegenteil: Weißt du, dass A eingetreten ist, ist B ausgeschlossen. Stärker kann eine Information kaum sein.', 'On the contrary: if you know A occurred, B is ruled out. Information can hardly be stronger.') },
          { value: 'no', label: L('Nein', 'No') },
          { value: 'depends', label: L('Das hängt vom Würfel ab', 'That depends on the die'), why: L('Bei jedem Würfel, der 1 und 2 zeigen kann, schließt A das Ereignis B aus.', 'For any die that can show 1 and 2, A rules out B.') }
        ],
        answer: 'no',
        scaffold: {
          body: L('<p>Du weißt: Es fiel eine 1. Wie wahrscheinlich ist dann eine 2?</p>', '<p>You know: a 1 came up. How likely is a 2 then?</p>'),
          options: [{ value: 0, label: '0' }, { value: 1, label: '1/6' }, { value: 2, label: '1/2' }],
          answer: 0,
          explain: L('Null – ohne Information wäre es aber 1/6.', 'Zero – but without information it would be 1/6.')
        },
        explain: L(T`<p>\(P(B \mid A) = 0\), aber \(P(B) = \tfrac16\): abhängig. Disjunkt heißt „schließen sich aus“ – und das ist eine starke Abhängigkeit. Auch die Produktregel scheitert: \(P(A \cap B) = 0 \ne \tfrac{1}{36}\).</p>`,
          T`<p>\(P(B \mid A) = 0\), but \(P(B) = \tfrac16\): dependent. Disjoint means “rule each other out” – and that is a strong dependence. The product rule fails too: \(P(A \cap B) = 0 \ne \tfrac{1}{36}\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Bei welchem Paar weißt du <strong>ohne Zählen</strong>, dass es unabhängig ist?</p>', '<p>For which pair do you know <strong>without counting</strong> that it is independent?</p>'),
        options: [
          { value: 'dice', label: L('„Rot zeigt 6“ und „Blau zeigt 6“', '“red shows 6” and “blue shows 6”') },
          { value: 'sum', label: L('„Rot zeigt 6“ und „Summe 12“', '“red shows 6” and “sum 12”'), why: L(T`Summe 12 geht nur mit Rot 6: \(P(\text{Summe } 12 \mid \text{Rot } 6) = \tfrac16\), aber \(P(\text{Summe } 12) = \tfrac{1}{36}\).`, T`A sum of 12 needs red 6: \(P(\text{sum } 12 \mid \text{red } 6) = \tfrac16\), but \(P(\text{sum } 12) = \tfrac{1}{36}\).`) },
          { value: 'same', label: L('„Rot zeigt 6“ und „Rot zeigt 5“', '“red shows 6” and “red shows 5”'), why: L('Disjunkt – also abhängig, wie eben gesehen.', 'Disjoint – so dependent, as you just saw.') }
        ],
        answer: 'dice',
        explain: L(T`<p>Zwei getrennte Würfel beeinflussen sich nicht. Darum gilt \(P(\text{Rot } 6 \cap \text{Blau } 6) = \tfrac16 \cdot \tfrac16 = \tfrac{1}{36}\) – das 6×6-Gitter ist genau so gebaut. Ebenso sind mehrere Münzwürfe unabhängig; daher kam in Level 1 die \(\tfrac{1}{1024}\) für eine Folge aus zehn Würfen.</p>`,
          T`<p>Two separate dice do not influence each other. That is why \(P(\text{red } 6 \cap \text{blue } 6) = \tfrac16 \cdot \tfrac16 = \tfrac{1}{36}\) – the 6×6 grid is built exactly this way. Likewise, several coin tosses are independent; that is where the \(\tfrac{1}{1024}\) for a sequence of ten tosses came from in level 1.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Dein Bid wird in der nächsten Minute mit Wahrscheinlichkeit 0,4 gefüllt, dein Ask mit 0,5. Nimm an, die beiden Fills sind unabhängig. Wie wahrscheinlich werden <strong>beide</strong> gefüllt?</p>',
          '<p>Your bid gets filled in the next minute with probability 0.4, your ask with 0.5. Assume the two fills are independent. How likely is it that <strong>both</strong> get filled?</p>'),
        answer: 0.2,
        mistakes: [
          { value: 0.9, message: L('Addiert – für „beide“ unabhängiger Ereignisse gilt die Produktregel.', 'Added – for “both” of two independent events the product rule applies.') },
          { value: 0.7, message: L('Das ist „mindestens eine Seite“. Gefragt ist „beide“.', 'That is “at least one side”. The question asks for “both”.') }
        ],
        explain: L(T`<p>Produktregel: \(0{,}4 \cdot 0{,}5 = 0{,}2\). In der Praxis ist die Annahme heikel: Springt der Preis, wird oft nur eine Seite gefüllt – dann sind die Fills abhängig.</p>`,
          T`<p>Product rule: \(0.4 \cdot 0.5 = 0.2\). In practice the assumption is delicate: when the price jumps, often only one side gets filled – then the fills are dependent.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Zwei Würfel. Wie groß ist \(P(\text{Rot zeigt 5 oder 6} \mid \text{Summe } 7)\)?</p>`, T`<p>Two dice. What is \(P(\text{red shows 5 or 6} \mid \text{sum } 7)\)?</p>`),
        widget: plainGrid,
        answer: 1 / 3,
        answerText: L('2/6 = 1/3 ≈ 0,333', '2/6 = 1/3 ≈ 0.333'),
        mistakes: [
          { value: 2 / 36, message: L('Das ist der Schnitt unter allen 36 Ergebnissen. Gegeben „Summe 7“, bleiben nur 6.', 'That is the intersection among all 36 outcomes. Given “sum 7”, only 6 remain.') },
          { value: 1 / 6, message: L('Das ist die Wahrscheinlichkeit für die Summe 7 selbst.', 'That is the probability of the sum 7 itself.') }
        ],
        explain: L(T`<p>Von den 6 Ergebnissen mit Summe 7 haben zwei Rot 5 oder 6: \((5,2), (6,1)\). Also \(\tfrac26 = \tfrac13\) – genau \(P(\text{Rot 5 oder 6}) = \tfrac{12}{36}\). Unabhängig, wie bei „Rot gerade“: Zu jeder roten Zahl passt genau eine blaue, die die Summe 7 ergibt.</p>`,
          T`<p>Of the 6 outcomes with sum 7, two have red 5 or 6: \((5,2), (6,1)\). So \(\tfrac26 = \tfrac13\) – exactly \(P(\text{red 5 or 6}) = \tfrac{12}{36}\). Independent, as with “red even”: for every red number exactly one blue number makes the sum 7.</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  SL.registerCardLesson({
    id: 'w2-mehrstufig',
    area: AREA,
    level: 2,
    order: 5,
    title: L('Mehrstufige Experimente', 'Multi-stage experiments'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>In einer Schale liegen 3 rote und 2 blaue Kugeln. Du ziehst zwei Kugeln nacheinander, <strong>ohne</strong> die erste zurückzulegen.</p><p>Wie wahrscheinlich sind beide rot? Schätze.</p>',
          '<p>A bowl holds 3 red and 2 blue balls. You draw two balls one after the other, <strong>without</strong> putting the first one back.</p><p>How likely are both red? Estimate.</p>'),
        widget: (el) => el.appendChild(balls('rrrbb')),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          const tip = Math.abs(v - 36) <= 2
            ? L(' Falls du 3/5 · 3/5 = 36 % gerechnet hast: Wir prüfen gleich, ob das ohne Zurücklegen stimmt.', ' If you calculated 3/5 · 3/5 = 36%: we’ll check shortly whether that holds without putting the ball back.')
            : '';
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Gleich rechnest du es Zug für Zug aus.', 'Your estimate: <strong>' + v + '%</strong>. You’ll work it out draw by draw in a moment.') + tip;
        }
      },
      {
        type: 'choice',
        body: L('<p>Erster Zug: Wie wahrscheinlich ist die erste Kugel rot?</p>', '<p>First draw: how likely is the first ball red?</p>'),
        widget: (el) => el.appendChild(balls('rrrbb')),
        options: [
          { value: 'a', label: T`\(\tfrac35\)` },
          { value: 'b', label: T`\(\tfrac12\)`, why: L('Zwei Farben heißt nicht gleich wahrscheinlich: 3 der 5 Kugeln sind rot.', 'Two colours does not mean equally likely: 3 of the 5 balls are red.') },
          { value: 'c', label: T`\(\tfrac25\)`, why: L('Das ist der Anteil der blauen Kugeln.', 'That is the share of blue balls.') }
        ],
        answer: 'a',
        layout: 'grid',
        explain: L(T`<p>3 von 5 Kugeln: \(\tfrac35\).</p>`, T`<p>3 of 5 balls: \(\tfrac35\).</p>`)
      },
      {
        type: 'choice',
        given: L('Anfangs liegen in der Schale 3 rote und 2 blaue Kugeln; du ziehst zwei Kugeln nacheinander ohne Zurücklegen.',
          'At the start the bowl holds 3 red and 2 blue balls; you draw two balls one after the other without replacement.'),
        body: L('<p>Die erste Kugel war rot und bleibt draußen. Was liegt jetzt noch in der Schale?</p>', '<p>The first ball was red and stays out. What is left in the bowl now?</p>'),
        options: [
          { value: '2r2b', label: L('2 rote und 2 blaue', '2 red and 2 blue') },
          { value: '3r2b', label: L('3 rote und 2 blaue', '3 red and 2 blue'), why: L('Die rote Kugel wird nicht zurückgelegt – sie fehlt jetzt.', 'The red ball is not put back – it is missing now.') },
          { value: '3r1b', label: L('3 rote und 1 blaue', '3 red and 1 blue'), why: L('Gezogen wurde eine rote Kugel, keine blaue.', 'A red ball was drawn, not a blue one.') }
        ],
        answer: '2r2b',
        explain: L(T`<p>Noch 2 rote und 2 blaue. Also ist \(P(\text{2. rot} \mid \text{1. rot}) = \tfrac24 = \tfrac12\). Der zweite Zug hängt vom ersten ab – die Züge sind <strong>nicht unabhängig</strong>.</p>`,
          T`<p>2 red and 2 blue left. So \(P(\text{2nd red} \mid \text{1st red}) = \tfrac24 = \tfrac12\). The second draw depends on the first – the draws are <strong>not independent</strong>.</p>`)
      },
      {
        type: 'number',
        given: L(T`Schale mit 3 roten und 2 blauen Kugeln; zwei Züge nacheinander ohne Zurücklegen; die erste Kugel ist mit Wahrscheinlichkeit \(\tfrac35\) rot; danach liegen noch 2 rote und 2 blaue Kugeln in der Schale.`,
          T`A bowl with 3 red and 2 blue balls; two draws one after the other without replacement; the first ball is red with probability \(\tfrac35\); after that, 2 red and 2 blue balls are left in the bowl.`),
        body: L('<p>Wie wahrscheinlich sind also <strong>beide</strong> Kugeln rot?</p>', '<p>So how likely are <strong>both</strong> balls red?</p>'),
        answer: 0.3,
        answerText: L('3/5 · 2/4 = 0,3', '3/5 · 2/4 = 0.3'),
        mistakes: [
          { value: 9 / 25, message: L('3/5 · 3/5 gälte mit Zurücklegen. Ohne Zurücklegen sind beim zweiten Zug nur noch 2 von 4 Kugeln rot.', '3/5 · 3/5 would hold with replacement. Without replacement only 2 of 4 balls are red on the second draw.') },
          { value: 0.5, message: L('Das ist nur der zweite Zug. Zuerst muss auch der erste rot sein.', 'That is only the second draw. The first one has to be red as well.') },
          { value: 1.1, message: L('Addiert – für „und“ brauchst du den Multiplikationssatz.', 'Added – for “and” you need the multiplication rule.') }
        ],
        scaffold: {
          body: L('<p>Welcher Ausdruck verbindet die beiden Züge?</p>', '<p>Which expression connects the two draws?</p>'),
          options: [
            { value: 'mult', label: L(T`\(P(\text{1. rot}) \cdot P(\text{2. rot} \mid \text{1. rot})\)`, T`\(P(\text{1st red}) \cdot P(\text{2nd red} \mid \text{1st red})\)`) },
            { value: 'add', label: L(T`\(P(\text{1. rot}) + P(\text{2. rot} \mid \text{1. rot})\)`, T`\(P(\text{1st red}) + P(\text{2nd red} \mid \text{1st red})\)`), why: L('„Und“-Ereignisse werden nicht addiert.', '“And” events are not added.') },
            { value: 'square', label: L(T`\(P(\text{1. rot}) \cdot P(\text{1. rot})\)`, T`\(P(\text{1st red}) \cdot P(\text{1st red})\)`), why: L('Das gälte mit Zurücklegen.', 'That would hold with replacement.') }
          ],
          answer: 'mult',
          explain: L('Der Multiplikationssatz aus Lektion 2.', 'The multiplication rule from lesson 2.')
        },
        explain: L(T`\[P(\text{1. rot} \cap \text{2. rot}) = \tfrac35 \cdot \tfrac24 = \tfrac{6}{20} = 0{,}3.\]`,
          T`\[P(\text{1st red} \cap \text{2nd red}) = \tfrac35 \cdot \tfrac24 = \tfrac{6}{20} = 0.3.\]`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe es: Ziehe mindestens 500-mal zwei Kugeln ohne Zurücklegen (danach kommen beide wieder in die Schale). Der Strich in der Leiste markiert den berechneten Wert.</p>',
          '<p>Check it: draw two balls without replacement at least 500 times (afterwards both go back into the bowl). The line in the bar marks the calculated value.</p>'),
        widget: (el, api) => W.repeatTrials(el, api, {
          target: 500,
          theory: 0.3,
          label: L('beide rot', 'both red'),
          missLabel: L('nicht beide rot', 'not both red'),
          trial(rng) {
            const drawn = rng.shuffle(['r', 'r', 'r', 'b', 'b']).slice(0, 2);
            return { hit: drawn[0] === 'r' && drawn[1] === 'r', view: balls(drawn.join('')) };
          }
        }),
        explain: L('Der Anteil landet bei etwa 30 % – nicht bei 36 %.', 'The share lands at about 30% – not at 36%.')
      },
      {
        type: 'choice',
        given: L(T`Schale mit 3 roten und 2 blauen Kugeln; zwei Züge nacheinander ohne Zurücklegen; berechnet: \(P(\text{beide rot}) = 0{,}3\).`,
          T`A bowl with 3 red and 2 blue balls; two draws one after the other without replacement; calculated: \(P(\text{both red}) = 0.3\).`),
        body: L(T`<p>Warum sind es weniger als \(\tfrac35 \cdot \tfrac35 = 36\,\%\)?</p>`, T`<p>Why is it less than \(\tfrac35 \cdot \tfrac35 = 36\%\)?</p>`),
        options: [
          { value: 'fewer', label: L('Nach einer roten Kugel ist Rot seltener geworden: 2 von 4 statt 3 von 5', 'After a red ball, red has become rarer: 2 of 4 instead of 3 of 5') },
          { value: 'luck', label: L('Zufall – mit mehr Runden käme 36 % heraus', 'Chance – with more rounds it would come out at 36%'), why: L('Der Anteil pendelt sich bei 30 % ein, egal wie viele Runden du ziehst.', 'The share settles at 30%, however many rounds you draw.') },
          { value: 'order', label: L('Weil die Reihenfolge der Züge zählt', 'Because the order of the draws matters'), why: L('Die Reihenfolge erklärt die Zahl nicht. Entscheidend ist, dass die erste Kugel fehlt.', 'The order doesn’t explain the number. What matters is that the first ball is missing.') }
        ],
        answer: 'fewer',
        explain: L('<p>Ohne Zurücklegen verändert jeder Zug die Schale. Mit Zurücklegen wären die Züge unabhängig, und die Produktregel gäbe 36 %.</p>',
          '<p>Without replacement every draw changes the bowl. With replacement the draws would be independent, and the product rule would give 36%.</p>')
      },
      {
        type: 'number',
        body: L('<p>Wieder zwei Züge ohne Zurücklegen. Wie wahrscheinlich sind <strong>beide</strong> Kugeln blau?</p>', '<p>Two draws without replacement again. How likely are <strong>both</strong> balls blue?</p>'),
        widget: (el) => el.appendChild(balls('rrrbb')),
        answer: 0.1,
        answerText: L('2/5 · 1/4 = 0,1', '2/5 · 1/4 = 0.1'),
        hint: L('Nach einer blauen Kugel ist nur noch eine blaue unter 4 Kugeln.', 'After a blue ball, only one blue is left among 4 balls.'),
        mistakes: [
          { value: 4 / 25, message: L('2/5 · 2/5 gälte mit Zurücklegen.', '2/5 · 2/5 would hold with replacement.') },
          { value: 0.2, message: L('Nach der ersten blauen Kugel ist nur noch 1 blaue in der Schale, nicht 2.', 'After the first blue ball only 1 blue is left in the bowl, not 2.') }
        ],
        explain: L(T`<p>\(\tfrac25 \cdot \tfrac14 = \tfrac{2}{20} = 0{,}1\).</p>`, T`<p>\(\tfrac25 \cdot \tfrac14 = \tfrac{2}{20} = 0.1\).</p>`)
      },
      {
        type: 'number',
        given: L('In der Schale liegen 3 rote und 2 blaue Kugeln.', 'The bowl holds 3 red and 2 blue balls.'),
        body: L('<p>Jetzt <strong>drei</strong> Züge ohne Zurücklegen. Wie wahrscheinlich ist genau die Folge rot, rot, blau?</p>', '<p>Now <strong>three</strong> draws without replacement. How likely is exactly the sequence red, red, blue?</p>'),
        widget: (el) => el.appendChild(balls('rrb')),
        answer: 0.2,
        answerText: L('3/5 · 2/4 · 2/3 = 0,2', '3/5 · 2/4 · 2/3 = 0.2'),
        mistakes: [
          { value: 0.6 * 0.6 * 0.4, message: L('3/5 · 3/5 · 2/5 gälte mit Zurücklegen.', '3/5 · 3/5 · 2/5 would hold with replacement.') },
          { value: 0.6 * 0.5 * 0.4, message: L('Auch die Gesamtzahl schrumpft: Vor dem dritten Zug liegen nur noch 3 Kugeln in der Schale.', 'The total shrinks too: before the third draw only 3 balls are left in the bowl.') },
          { value: 0.3, message: L('Der dritte Faktor fehlt: Auch die blaue Kugel im dritten Zug hat eine Wahrscheinlichkeit.', 'The third factor is missing: the blue ball on the third draw has a probability too.') }
        ],
        scaffold: {
          body: L('<p>Nach rot, rot: Was liegt vor dem dritten Zug noch in der Schale?</p>', '<p>After red, red: what is left in the bowl before the third draw?</p>'),
          options: [
            { value: 'a', label: L('1 rote, 2 blaue', '1 red, 2 blue') },
            { value: 'b', label: L('3 rote, 2 blaue', '3 red, 2 blue'), why: L('Zwei rote Kugeln wurden schon gezogen und nicht zurückgelegt.', 'Two red balls have already been drawn and not put back.') },
            { value: 'c', label: L('1 rote, 1 blaue', '1 red, 1 blue'), why: L('Blau wurde noch gar nicht gezogen.', 'No blue ball has been drawn yet.') }
          ],
          answer: 'a',
          explain: L('Also ist Blau im dritten Zug 2 von 3.', 'So blue on the third draw is 2 of 3.')
        },
        explain: L(T`\[\tfrac35 \cdot \tfrac24 \cdot \tfrac23 = \tfrac{12}{60} = 0{,}2.\]<p>Jeder Faktor ist eine bedingte Wahrscheinlichkeit – gegeben alles, was vorher passiert ist.</p>`,
          T`\[\tfrac35 \cdot \tfrac24 \cdot \tfrac23 = \tfrac{12}{60} = 0.2.\]<p>Each factor is a conditional probability – given everything that happened before.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Schale mit 3 roten und 2 blauen Kugeln; drei Züge ohne Zurücklegen; deine Rechnung für die Folge rot, rot, blau: \(\tfrac35 \cdot \tfrac24 \cdot \tfrac23 = 0{,}2\).`,
          T`A bowl with 3 red and 2 blue balls; three draws without replacement; your calculation for the sequence red, red, blue: \(\tfrac35 \cdot \tfrac24 \cdot \tfrac23 = 0.2\).`),
        body: L('<p>Welche Formel beschreibt deine Rechnung für drei Züge A, B, C allgemein?</p>', '<p>Which formula describes your calculation for three draws A, B, C in general?</p>'),
        options: [
          { value: 'chain', label: T`\(P(A) \cdot P(B \mid A) \cdot P(C \mid A \cap B)\)` },
          { value: 'indep', label: T`\(P(A) \cdot P(B) \cdot P(C)\)`, why: L('Das gilt nur für unabhängige Züge, also mit Zurücklegen.', 'That only holds for independent draws, i.e. with replacement.') },
          { value: 'last', label: T`\(P(A) \cdot P(B \mid A) \cdot P(C \mid B)\)`, why: L('Fast: Der dritte Zug hängt von beiden vorherigen ab, nicht nur vom zweiten.', 'Almost: the third draw depends on both previous draws, not just on the second.') }
        ],
        answer: 'chain',
        explain: L(T`<p>Das ist die <strong>Kettenregel</strong> – der Multiplikationssatz mehrfach angewendet:</p>\[P(A \cap B \cap C) = P(A) \cdot P(B \mid A) \cdot P(C \mid A \cap B).\]<p>In Level 3 zeichnest du solche Ketten als Pfade in Baumdiagrammen.</p>`,
          T`<p>This is the <strong>chain rule</strong> – the multiplication rule applied several times:</p>\[P(A \cap B \cap C) = P(A) \cdot P(B \mid A) \cdot P(C \mid A \cap B).\]<p>In level 3 you’ll draw such chains as paths in tree diagrams.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Heute handeln 12 Händler, 4 davon sind informiert. Die nächsten zwei Orders kommen von zwei <strong>verschiedenen</strong>, zufällig ausgewählten Händlern. Wie wahrscheinlich sind beide informiert?</p>',
          '<p>Today 12 traders are active, 4 of them informed. The next two orders come from two <strong>different</strong> traders chosen at random. How likely are both informed?</p>'),
        answer: (4 / 12) * (3 / 11),
        answerText: L('4/12 · 3/11 = 1/11 ≈ 0,091', '4/12 · 3/11 = 1/11 ≈ 0.091'),
        mistakes: [
          { value: (4 / 12) * (4 / 12), message: L('4/12 · 4/12 gälte, wenn derselbe Händler zweimal drankommen könnte.', '4/12 · 4/12 would hold if the same trader could be picked twice.') },
          { value: 4 / 12 + 3 / 11, message: L('Addiert – für „beide“ brauchst du den Multiplikationssatz.', 'Added – for “both” you need the multiplication rule.') }
        ],
        explain: L(T`<p>\(\tfrac{4}{12} \cdot \tfrac{3}{11} = \tfrac{12}{132} = \tfrac{1}{11} \approx 0{,}091\). Für einen Market Maker hieße das: zweimal hintereinander an einen informierten Händler handeln. Wie man solche Händler am Orderflow erkennt, ist ein Thema von Level 3.</p>`,
          T`<p>\(\tfrac{4}{12} \cdot \tfrac{3}{11} = \tfrac{12}{132} = \tfrac{1}{11} \approx 0.091\). For a market maker this would mean trading with an informed trader twice in a row. How to spot such traders in the order flow is a topic of level 3.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>In einer Lostrommel liegen 10 Lose, 3 davon sind Gewinne. Du ziehst 2 Lose. Wie wahrscheinlich ist <strong>mindestens ein</strong> Gewinn?</p>',
          '<p>A lottery drum holds 10 tickets, 3 of them winners. You draw 2 tickets. How likely is <strong>at least one</strong> winner?</p>'),
        answer: 1 - (7 / 10) * (6 / 9),
        answerText: L('1 − 7/10 · 6/9 = 8/15 ≈ 0,533', '1 − 7/10 · 6/9 = 8/15 ≈ 0.533'),
        mistakes: [
          { value: 1 - 0.7 * 0.7, message: L('1 − 0,7 · 0,7 gälte mit Zurücklegen. Nach einer Niete liegen nur noch 6 Nieten unter 9 Losen.', '1 − 0.7 · 0.7 would hold with replacement. After a blank only 6 blanks are left among 9 tickets.') },
          { value: 0.6, message: L('3/10 + 3/10 zählt „zwei Gewinne“ doppelt. Rechne über das Gegenereignis.', '3/10 + 3/10 counts “two winners” twice. Work via the complement.') },
          { value: (7 / 10) * (6 / 9), message: L('Das ist die Wahrscheinlichkeit für keinen Gewinn – das Gegenereignis.', 'That is the probability of no winner – the complement.') }
        ],
        explain: L(T`<p>Gegenereignis „kein Gewinn“: \(\tfrac{7}{10} \cdot \tfrac69 = \tfrac{42}{90}\). Also \(1 - \tfrac{42}{90} = \tfrac{48}{90} = \tfrac{8}{15} \approx 0{,}533\).</p>`,
          T`<p>Complement “no winner”: \(\tfrac{7}{10} \cdot \tfrac69 = \tfrac{42}{90}\). So \(1 - \tfrac{42}{90} = \tfrac{48}{90} = \tfrac{8}{15} \approx 0.533\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // Difficulty 1: one concept, direct application.

  function tableCond(rng) {
    const data = [[rng.int(30, 90), rng.int(10, 40)], [rng.int(30, 90), rng.int(10, 40)]];
    const total = data[0][0] + data[0][1] + data[1][0] + data[1][1];
    const rowT = [data[0][0] + data[0][1], data[1][0] + data[1][1]];
    const colT = [data[0][0] + data[1][0], data[0][1] + data[1][1]];
    const cases = {
      buyLarge: { cell: data[0][1], cond: colT[1], other: rowT[0], ask: L(T`\(P(\text{Kauf} \mid \text{groß})\)`, T`\(P(\text{buy} \mid \text{large})\)`), where: L('der Spalte „groß“', 'the “large” column') },
      largeBuy: { cell: data[0][1], cond: rowT[0], other: colT[1], ask: L(T`\(P(\text{groß} \mid \text{Kauf})\)`, T`\(P(\text{large} \mid \text{buy})\)`), where: L('der Zeile „Kauf“', 'the “Buy” row') },
      sellSmall: { cell: data[1][0], cond: colT[0], other: rowT[1], ask: L(T`\(P(\text{Verkauf} \mid \text{klein})\)`, T`\(P(\text{sell} \mid \text{small})\)`), where: L('der Spalte „klein“', 'the “small” column') },
      smallSell: { cell: data[1][0], cond: rowT[1], other: colT[0], ask: L(T`\(P(\text{klein} \mid \text{Verkauf})\)`, T`\(P(\text{small} \mid \text{sell})\)`), where: L('der Zeile „Verkauf“', 'the “Sell” row') }
    };
    const c = cases[rng.pick(Object.keys(cases))];
    const answer = c.cell / c.cond;
    return {
      prompt: L('<p>Beobachtete Marktorders:</p>', '<p>Observed market orders:</p>') + tableHtml([BUY, SELL], [SMALL, LARGE], data) +
        L('<p>Eine der ' + total + ' Orders wird zufällig gezogen. Wie groß ist ' + c.ask + '?</p>', '<p>One of the ' + total + ' orders is drawn at random. What is ' + c.ask + '?</p>'),
      answer,
      hints: [L('Die Bedingung steht hinter dem Strich. Zähle nur in ' + c.where + '.', 'The condition comes after the bar. Count only within ' + c.where + '.')],
      solution: L(T`Gezählt wird nur in ${c.where}: \(\tfrac{${c.cell}}{${c.cond}} \approx ${tex(answer, 3)}\).`,
        T`Count only within ${c.where}: \(\tfrac{${c.cell}}{${c.cond}} \approx ${tex(answer, 3)}\).`),
      mistakes: distinct(answer, [
        { value: c.cell / total, message: L('Du hast durch alle Orders geteilt. Zähle und teile nur in ' + c.where + '.', 'You divided by all orders. Count and divide only within ' + c.where + '.') },
        { value: c.cell / c.other, message: L('Bedingung vertauscht: Das ist die umgekehrte bedingte Wahrscheinlichkeit.', 'Condition swapped: that is the reverse conditional probability.') }
      ])
    };
  }

  const DICE_EVENTS = [
    { fact: L('Die Augensumme ist mindestens 9.', 'The sum is at least 9.'), noun: L('eine Augensumme von mindestens 9', 'a sum of at least 9'), test: (r, c) => r + c >= 9 },
    { fact: L('Es ist ein Pasch gefallen.', 'The dice show doubles.'), noun: L('ein Pasch', 'doubles'), test: (r, c) => r === c },
    { fact: L('Der rote Würfel zeigt eine gerade Zahl.', 'The red die shows an even number.'), noun: L('eine gerade Zahl auf dem roten Würfel', 'an even number on the red die'), test: (r) => r % 2 === 0 },
    { fact: L('Mindestens ein Würfel zeigt eine 6.', 'At least one die shows a 6.'), noun: L('mindestens eine 6', 'at least one 6'), test: (r, c) => r === 6 || c === 6 },
    { fact: L('Die Augensumme ist 7.', 'The sum is 7.'), noun: L('eine Augensumme von 7', 'a sum of 7'), test: (r, c) => r + c === 7 },
    { fact: L('Der blaue Würfel zeigt höchstens 2.', 'The blue die shows at most 2.'), noun: L('höchstens 2 auf dem blauen Würfel', 'at most 2 on the blue die'), test: (r, c) => c <= 2 },
    { fact: L('Die Augensumme ist gerade.', 'The sum is even.'), noun: L('eine gerade Augensumme', 'an even sum'), test: (r, c) => (r + c) % 2 === 0 },
    { fact: L('Der rote Würfel zeigt eine 6.', 'The red die shows a 6.'), noun: L('eine 6 auf dem roten Würfel', 'a 6 on the red die'), test: (r) => r === 6 },
    { fact: L('Die Augensumme ist höchstens 5.', 'The sum is at most 5.'), noun: L('eine Augensumme von höchstens 5', 'a sum of at most 5'), test: (r, c) => r + c <= 5 }
  ];

  function countDice(a, b) {
    let nA = 0;
    let nB = 0;
    let nAB = 0;
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 6; c += 1) {
        if (a(r, c)) nA += 1;
        if (b(r, c)) nB += 1;
        if (a(r, c) && b(r, c)) nAB += 1;
      }
    }
    return { nA, nB, nAB };
  }

  function diceCond(rng) {
    let A = DICE_EVENTS[7];
    let B = DICE_EVENTS[0];
    for (let tries = 0; tries < 60; tries += 1) {
      const a = rng.pick(DICE_EVENTS);
      const b = rng.pick(DICE_EVENTS);
      if (a === b) continue;
      const n = countDice(a.test, b.test);
      if (n.nAB > 0 && n.nAB < n.nB) {
        A = a;
        B = b;
        break;
      }
    }
    const { nA, nB, nAB } = countDice(A.test, B.test);
    const answer = nAB / nB;
    return {
      prompt: L('<p>Zwei faire Würfel (rot, blau) werden geworfen. Du erfährst: <strong>' + B.fact + '</strong></p><p>Wie wahrscheinlich ist dann ' + A.noun + '?</p>',
        '<p>Two fair dice (red, blue) are rolled. You learn: <strong>' + B.fact + '</strong></p><p>Now how likely is it to get ' + A.noun + '?</p>'),
      answer,
      hints: [L('Zähle zuerst, wie viele der 36 Paare noch möglich sind. Zähle dann nur unter diesen.', 'First count how many of the 36 pairs are still possible. Then count only among those.')],
      solution: L(T`Eingeschränkter Ergebnisraum: ${nB} Paare. Davon gehören ${nAB} zum gefragten Ereignis: \(\tfrac{${nAB}}{${nB}} \approx ${tex(answer, 3)}\).`,
        T`Narrowed sample space: ${nB} pairs. ${nAB} of them belong to the event asked about: \(\tfrac{${nAB}}{${nB}} \approx ${tex(answer, 3)}\).`),
      mistakes: distinct(answer, [
        { value: nAB / 36, message: L('Du hast durch 36 geteilt. Möglich sind aber nur noch die Paare, die zur Information passen.', 'You divided by 36. But only the pairs that fit the information are still possible.') },
        { value: nA / 36, message: L('Das ist die Wahrscheinlichkeit ohne Information.', 'That is the probability without the information.') }
      ])
    };
  }

  function formulaDirect(rng) {
    const pB = rng.pick([0.2, 0.25, 0.4, 0.5, 0.8]);
    let q;
    do { q = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75]); } while (q === pB); // the answer should not repeat P(B)
    const pAB = Math.round(pB * q * 1000) / 1000;
    const answer = pAB / pB;
    return {
      prompt: L(T`<p>Es gilt \(P(B) = ${tex(pB)}\) und \(P(A \cap B) = ${tex(pAB)}\). Wie groß ist \(P(A \mid B)\)?</p>`,
        T`<p>Suppose \(P(B) = ${tex(pB)}\) and \(P(A \cap B) = ${tex(pAB)}\). What is \(P(A \mid B)\)?</p>`),
      answer,
      hints: [T`\(P(A \mid B) = \dfrac{P(A \cap B)}{P(B)}\)`],
      solution: T`\(P(A \mid B) = \dfrac{${tex(pAB)}}{${tex(pB)}} = ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: pAB * pB, message: L('Teilen, nicht multiplizieren.', 'Divide, don’t multiply.') },
        { value: pB / pAB, message: L('Der Bruch ist umgedreht: Die Bedingung B gehört in den Nenner.', 'The fraction is upside down: the condition B goes in the denominator.') },
        { value: pAB, message: L('Das ist der Schnitt. Teile noch durch P(B).', 'That is the intersection. Now divide by P(B).') }
      ])
    };
  }

  function multDirect(rng) {
    const fill = rng.bernoulli(0.5);
    const p1 = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
    const p2 = rng.pick([0.25, 0.3, 0.4, 0.5, 0.6, 0.75]);
    const answer = p1 * p2;
    const prompt = fill
      ? L('<p>In einer Minute bekommt eine deiner Quotes mit Wahrscheinlichkeit ' + num(p1) + ' einen Fill. Nach einem Fill bewegt sich der Preis mit Wahrscheinlichkeit ' + num(p2) + ' gegen dich. Wie wahrscheinlich ist „<strong>Fill und Preis gegen dich</strong>“?</p>',
        '<p>In a given minute one of your quotes gets a fill with probability ' + num(p1) + '. After a fill, the price moves against you with probability ' + num(p2) + '. How likely is “<strong>fill and adverse move</strong>”?</p>')
      : L('<p>' + pct(p1, 0) + ' aller Orders sind Käufe, und ' + pct(p2, 0) + ' der Käufe sind groß. Wie wahrscheinlich ist eine zufällige Order ein <strong>großer Kauf</strong>?</p>',
        '<p>' + pct(p1, 0) + ' of all orders are buys, and ' + pct(p2, 0) + ' of the buys are large. How likely is a random order to be a <strong>large buy</strong>?</p>');
    return {
      prompt,
      answer,
      hints: [L(T`Multiplikationssatz: \(P(A \cap B) = P(B) \cdot P(A \mid B)\).`, T`Multiplication rule: \(P(A \cap B) = P(B) \cdot P(A \mid B)\).`)],
      solution: T`\(${tex(p1)} \cdot ${tex(p2)} = ${tex(answer, 4)}\)` + L(' (Multiplikationssatz).', ' (multiplication rule).'),
      mistakes: distinct(answer, [
        { value: p1 + p2, message: L('Addiert – für „und“ brauchst du den Multiplikationssatz.', 'Added – for “and” you need the multiplication rule.') },
        { value: p2, message: L('Das ist nur die bedingte Wahrscheinlichkeit. Erst muss die Bedingung selbst eintreten.', 'That is only the conditional probability. The condition itself has to happen first.') }
      ])
    };
  }

  // Difficulty 2: two steps, a complement, or comparing.

  function multComplement(rng) {
    const fill = rng.bernoulli(0.5);
    const p1 = fill ? rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]) : rng.pick([0.4, 0.45, 0.5, 0.55, 0.6]);
    const p2 = fill ? rng.pick([0.25, 0.3, 0.4, 0.5, 0.6]) : rng.pick([0.2, 0.25, 0.3, 0.35, 0.4]);
    const answer = p1 * (1 - p2);
    const prompt = fill
      ? L('<p>In einer Minute bekommt eine deiner Quotes mit Wahrscheinlichkeit ' + num(p1) + ' einen Fill. Nach einem Fill bewegt sich der Preis mit Wahrscheinlichkeit ' + num(p2) + ' gegen dich. Wie wahrscheinlich ist ein Fill, nach dem sich der Preis <strong>nicht</strong> gegen dich bewegt?</p>',
        '<p>In a given minute one of your quotes gets a fill with probability ' + num(p1) + '. After a fill, the price moves against you with probability ' + num(p2) + '. How likely is a fill after which the price does <strong>not</strong> move against you?</p>')
      : L('<p>' + pct(p1, 0) + ' aller Orders sind Käufe, und ' + pct(p2, 0) + ' der Käufe sind groß. Wie wahrscheinlich ist eine zufällige Order ein <strong>kleiner Kauf</strong>?</p>',
        '<p>' + pct(p1, 0) + ' of all orders are buys, and ' + pct(p2, 0) + ' of the buys are large. How likely is a random order to be a <strong>small buy</strong>?</p>');
    return {
      prompt,
      answer,
      hints: [
        L('Wie groß ist die bedingte Wahrscheinlichkeit für das Gegenteil (gegeben die Bedingung)?', 'What is the conditional probability of the opposite (given the condition)?'),
        L(T`Dann Multiplikationssatz: \(P(B) \cdot P(\bar A \mid B)\).`, T`Then the multiplication rule: \(P(B) \cdot P(\bar A \mid B)\).`)
      ],
      solution: L(T`Gegeben die Bedingung, ist das Gegenteil \(1 - ${tex(p2)} = ${tex(1 - p2)}\) wahrscheinlich. Also \(${tex(p1)} \cdot ${tex(1 - p2)} = ${tex(answer, 4)}\).`,
        T`Given the condition, the opposite has probability \(1 - ${tex(p2)} = ${tex(1 - p2)}\). So \(${tex(p1)} \cdot ${tex(1 - p2)} = ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: p1 * p2, message: L('Das ist der andere Zweig – gefragt ist das Gegenteil.', 'That is the other branch – the question asks for the opposite.') },
        { value: 1 - p1 * p2, message: L('Das ist das Gegenereignis von „beides“ – es enthält auch alle Fälle ohne die Bedingung.', 'That is the complement of “both” – it also contains all cases without the condition.') },
        { value: 1 - p2, message: L('Das ist nur die bedingte Wahrscheinlichkeit. Multipliziere noch mit der Wahrscheinlichkeit der Bedingung.', 'That is only the conditional probability. Multiply by the probability of the condition as well.') }
      ])
    };
  }

  function twoDraws(rng) {
    const r = rng.int(2, 6);
    const b = rng.int(2, 6);
    const n = r + b;
    const kind = rng.pick(['rr', 'bb', 'rb']);
    const spec = {
      rr: { f1: [r, n], f2: [r - 1, n - 1], rep: (r / n) * (r / n), text: L('beide Kugeln rot sind', 'both balls are red') },
      bb: { f1: [b, n], f2: [b - 1, n - 1], rep: (b / n) * (b / n), text: L('beide Kugeln blau sind', 'both balls are blue') },
      rb: { f1: [r, n], f2: [b, n - 1], rep: (r / n) * (b / n), text: L('zuerst eine rote und dann eine blaue Kugel kommt', 'first a red and then a blue ball comes out') }
    }[kind];
    const answer = (spec.f1[0] / spec.f1[1]) * (spec.f2[0] / spec.f2[1]);
    return {
      prompt: L('<p>In einer Schale liegen ' + r + ' rote und ' + b + ' blaue Kugeln. Du ziehst zwei Kugeln nacheinander ohne Zurücklegen. Wie wahrscheinlich ist es, dass ' + spec.text + '?</p>',
        '<p>A bowl holds ' + r + ' red and ' + b + ' blue balls. You draw two balls one after the other without replacement. How likely is it that ' + spec.text + '?</p>'),
      answer,
      hints: [L('Nach dem ersten Zug liegt eine Kugel weniger in der Schale.', 'After the first draw there is one ball fewer in the bowl.')],
      solution: T`\(\tfrac{${spec.f1[0]}}{${spec.f1[1]}} \cdot \tfrac{${spec.f2[0]}}{${spec.f2[1]}} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [{ value: spec.rep, message: L('Das gälte mit Zurücklegen. Ohne Zurücklegen ändert sich die Schale nach dem ersten Zug.', 'That would hold with replacement. Without replacement the bowl changes after the first draw.') }])
    };
  }

  function independenceCheck(rng) {
    const pA = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
    const pB = rng.pick([0.2, 0.25, 0.4, 0.5]);
    const round3 = (x) => Math.round(x * 1000) / 1000;
    const prod = round3(pA * pB);
    const kind = rng.pick(['indep', 'pos', 'neg']);
    let d = rng.pick([0.02, 0.03, 0.05]);
    if (kind === 'neg') d = Math.min(d, round3(prod - 0.01));
    const pAB = round3(kind === 'indep' ? prod : kind === 'pos' ? prod + d : prod - d);
    const check = L(T`Vergleiche \(P(A \cap B)\) mit \(P(A) \cdot P(B)\).`, T`Compare \(P(A \cap B)\) with \(P(A) \cdot P(B)\).`);
    const verdict = {
      indep: L(T`Das ist genau \(P(A \cap B)\): unabhängig.`, T`That is exactly \(P(A \cap B)\): independent.`),
      pos: L(T`\(P(A \cap B) = ${tex(pAB)}\) ist größer: A und B treten öfter gemeinsam auf.`, T`\(P(A \cap B) = ${tex(pAB)}\) is larger: A and B occur together more often.`),
      neg: L(T`\(P(A \cap B) = ${tex(pAB)}\) ist kleiner: A und B treten seltener gemeinsam auf.`, T`\(P(A \cap B) = ${tex(pAB)}\) is smaller: A and B occur together less often.`)
    }[kind];
    return {
      type: 'choice',
      prompt: L(T`<p>Es gilt \(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) und \(P(A \cap B) = ${tex(pAB)}\). Was trifft zu?</p>`,
        T`<p>Suppose \(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) and \(P(A \cap B) = ${tex(pAB)}\). Which statement is true?</p>`),
      options: [
        { value: 'indep', label: L('A und B sind unabhängig.', 'A and B are independent.'), why: check },
        { value: 'pos', label: L('Abhängig: Tritt B ein, wird A wahrscheinlicher.', 'Dependent: if B occurs, A becomes more likely.'), why: check },
        { value: 'neg', label: L('Abhängig: Tritt B ein, wird A unwahrscheinlicher.', 'Dependent: if B occurs, A becomes less likely.'), why: check }
      ],
      answer: kind,
      hints: [check],
      solution: L(T`\(P(A) \cdot P(B) = ${tex(pA)} \cdot ${tex(pB)} = ${tex(prod)}\). ${verdict} Ebenso: \(P(A \mid B) = \tfrac{${tex(pAB)}}{${tex(pB)}} = ${tex(pAB / pB, 3)}\) im Vergleich zu \(P(A) = ${tex(pA)}\).`,
        T`\(P(A) \cdot P(B) = ${tex(pA)} \cdot ${tex(pB)} = ${tex(prod)}\). ${verdict} Likewise: \(P(A \mid B) = \tfrac{${tex(pAB)}}{${tex(pB)}} = ${tex(pAB / pB, 3)}\) compared with \(P(A) = ${tex(pA)}\).`)
    };
  }

  function independentFills(rng) {
    const p = rng.pick([0.3, 0.4, 0.5, 0.6, 0.7]);
    const q = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
    const neither = (1 - p) * (1 - q);
    const kind = rng.pick(['neither', 'atLeastOne', 'onlyBid']);
    const ask = {
      neither: L('dass <strong>keine</strong> der beiden Quotes gefüllt wird', 'that <strong>neither</strong> quote is filled'),
      atLeastOne: L('dass <strong>mindestens eine</strong> Quote gefüllt wird', 'that <strong>at least one</strong> quote is filled'),
      onlyBid: L('dass <strong>nur das Bid</strong> gefüllt wird (das Ask nicht)', 'that <strong>only the bid</strong> is filled (not the ask)')
    }[kind];
    const answer = { neither, atLeastOne: 1 - neither, onlyBid: p * (1 - q) }[kind];
    const solution = {
      neither: T`\((1 - ${tex(p)}) \cdot (1 - ${tex(q)}) = ${tex(1 - p)} \cdot ${tex(1 - q)} = ${tex(neither, 4)}\)` + L(' – die Produktregel gilt auch für die Gegenereignisse.', ' – the product rule also holds for the complements.'),
      atLeastOne: L(T`Gegenereignis „keine“: \(${tex(1 - p)} \cdot ${tex(1 - q)} = ${tex(neither, 4)}\), also \(1 - ${tex(neither, 4)} = ${tex(1 - neither, 4)}\).`,
        T`Complement “neither”: \(${tex(1 - p)} \cdot ${tex(1 - q)} = ${tex(neither, 4)}\), so \(1 - ${tex(neither, 4)} = ${tex(1 - neither, 4)}\).`),
      onlyBid: L(T`Bid ja, Ask nein: \(${tex(p)} \cdot (1 - ${tex(q)}) = ${tex(p * (1 - q), 4)}\).`, T`Bid yes, ask no: \(${tex(p)} \cdot (1 - ${tex(q)}) = ${tex(p * (1 - q), 4)}\).`)
    }[kind];
    const both = { value: p * q, message: L('Das ist „beide gefüllt“.', 'That is “both filled”.') };
    const mistakes = {
      neither: [{ value: 1 - p * q, message: L('Das ist das Gegenteil von „beide“. „Keine“ ist strenger.', 'That is the opposite of “both”. “Neither” is stricter.') }],
      atLeastOne: [{ value: p + q, message: L('Addiert – dabei wird „beide gefüllt“ doppelt gezählt.', 'Added – that counts “both filled” twice.') }, both],
      onlyBid: [{ value: p, message: L('Das Ask darf nicht gefüllt werden – multipliziere noch mit 1 − q.', 'The ask must not be filled – multiply by 1 − q as well.') }, both]
    }[kind];
    return {
      prompt: L('<p>Dein Bid wird in der nächsten Minute mit Wahrscheinlichkeit ' + num(p) + ' gefüllt, dein Ask mit Wahrscheinlichkeit ' + num(q) + '. Nimm an, die beiden Fills sind unabhängig. Wie wahrscheinlich ist es, ' + ask + '?</p>',
        '<p>Your bid gets filled in the next minute with probability ' + num(p) + ', your ask with probability ' + num(q) + '. Assume the two fills are independent. How likely is it ' + ask + '?</p>'),
      answer,
      hints: [L(T`Unabhängig: \(P(A \cap B) = P(A) \cdot P(B)\) – auch für Gegenereignisse.`, T`Independent: \(P(A \cap B) = P(A) \cdot P(B)\) – also for complements.`)],
      solution,
      mistakes: distinct(answer, mistakes)
    };
  }

  // Difficulty 3: reverse a condition, combine steps, market-making contexts.

  function reverseCond(rng) {
    // Drawn again while the answer would repeat a given share (for P(large) = P(buy) the two conditionals agree).
    const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));
    if (rng.bernoulli(0.5)) {
      let pL, pBuy, c;
      do {
        pL = rng.pick([0.2, 0.25, 0.3, 0.4]);
        pBuy = rng.pick([0.4, 0.5, 0.6]);
        c = rng.pick([0.5, 0.6, 0.7, 0.75, 0.8]);
      } while (repeats(pL * c / pBuy, [pL, pBuy, c]));
      const joint = pL * c;
      const answer = joint / pBuy;
      return {
        prompt: L(T`<p>In einem Markt sind ${pct(pL, 0)} aller Orders groß und ${pct(pBuy, 0)} aller Orders Käufe. Unter den großen Orders sind ${pct(c, 0)} Käufe. Wie groß ist \(P(\text{groß} \mid \text{Kauf})\)?</p>`,
          T`<p>In a market ${pct(pL, 0)} of all orders are large and ${pct(pBuy, 0)} of all orders are buys. Among the large orders, ${pct(c, 0)} are buys. What is \(P(\text{large} \mid \text{buy})\)?</p>`),
        answer,
        hints: [
          L(T`Erst den Schnitt: \(P(\text{Kauf} \cap \text{groß}) = P(\text{groß}) \cdot P(\text{Kauf} \mid \text{groß})\).`, T`First the intersection: \(P(\text{buy} \cap \text{large}) = P(\text{large}) \cdot P(\text{buy} \mid \text{large})\).`),
          L(T`Dann durch die neue Bedingung \(P(\text{Kauf})\) teilen.`, T`Then divide by the new condition \(P(\text{buy})\).`)
        ],
        solution: L(T`Schnitt: \(${tex(pL)} \cdot ${tex(c)} = ${tex(joint, 4)}\). Umgedreht: \(\tfrac{${tex(joint, 4)}}{${tex(pBuy)}} \approx ${tex(answer, 4)}\).`,
          T`Intersection: \(${tex(pL)} \cdot ${tex(c)} = ${tex(joint, 4)}\). Reversed: \(\tfrac{${tex(joint, 4)}}{${tex(pBuy)}} \approx ${tex(answer, 4)}\).`),
        mistakes: distinct(answer, [
          { value: c, message: L('Das ist die gegebene, umgekehrte Bedingung.', 'That is the given, reversed condition.') },
          { value: joint, message: L(T`Das ist der Schnitt. Teile noch durch \(P(\text{Kauf})\).`, T`That is the intersection. Now divide by \(P(\text{buy})\).`) }
        ])
      };
    }
    let pI, c, pL;
    do {
      pI = rng.pick([0.05, 0.1, 0.15, 0.2]);
      c = rng.pick([0.6, 0.7, 0.8, 0.9]);
      pL = rng.pick([0.25, 0.3, 0.4]);
    } while (repeats(pI * c / pL, [pI, c, pL]));
    const joint = pI * c;
    const answer = joint / pL;
    return {
      prompt: L(T`<p>${pct(pI, 0)} der Orders stammen von informierten Händlern, und ${pct(c, 0)} ihrer Orders sind groß. Insgesamt sind ${pct(pL, 0)} aller Orders groß. Eine große Order kommt herein. Wie groß ist \(P(\text{informiert} \mid \text{groß})\)?</p>`,
        T`<p>${pct(pI, 0)} of the orders come from informed traders, and ${pct(c, 0)} of their orders are large. Overall, ${pct(pL, 0)} of all orders are large. A large order comes in. What is \(P(\text{informed} \mid \text{large})\)?</p>`),
      answer,
      hints: [
        L(T`Erst den Schnitt: \(P(\text{informiert} \cap \text{groß}) = P(\text{informiert}) \cdot P(\text{groß} \mid \text{informiert})\).`, T`First the intersection: \(P(\text{informed} \cap \text{large}) = P(\text{informed}) \cdot P(\text{large} \mid \text{informed})\).`),
        L(T`Dann durch \(P(\text{groß})\) teilen.`, T`Then divide by \(P(\text{large})\).`)
      ],
      solution: L(T`Schnitt: \(${tex(pI)} \cdot ${tex(c)} = ${tex(joint, 4)}\). Umgedreht: \(\tfrac{${tex(joint, 4)}}{${tex(pL)}} \approx ${tex(answer, 4)}\). ` + (answer < 0.5
          ? 'Die meisten großen Orders stammen trotzdem von uninformierten Händlern.'
          : 'Hier stammen also die meisten großen Orders von informierten Händlern.'),
        T`Intersection: \(${tex(pI)} \cdot ${tex(c)} = ${tex(joint, 4)}\). Reversed: \(\tfrac{${tex(joint, 4)}}{${tex(pL)}} \approx ${tex(answer, 4)}\). ` + (answer < 0.5
          ? 'Most large orders still come from uninformed traders.'
          : 'So here most large orders do come from informed traders.')),
      mistakes: distinct(answer, [
        { value: c, message: L(T`Bedingung vertauscht: Das ist \(P(\text{groß} \mid \text{informiert})\).`, T`Condition swapped: that is \(P(\text{large} \mid \text{informed})\).`) },
        { value: joint, message: L(T`Das ist der Schnitt. Teile noch durch \(P(\text{groß})\).`, T`That is the intersection. Now divide by \(P(\text{large})\).`) }
      ])
    };
  }

  function atLeastOneDraw(rng) {
    const n = rng.int(8, 15);
    const k = rng.int(2, 4);
    const m = rng.pick([2, 3]);
    let none = 1;
    const factors = [];
    for (let i = 0; i < m; i += 1) {
      none *= (n - k - i) / (n - i);
      factors.push(T`\tfrac{${n - k - i}}{${n - i}}`);
    }
    const answer = 1 - none;
    return {
      prompt: L('<p>Unter den ' + n + ' Trades des Tages waren ' + k + ' Verlusttrades. Du prüfst ' + m + ' verschiedene, zufällig ausgewählte Trades. Wie wahrscheinlich ist <strong>mindestens ein</strong> Verlusttrade darunter?</p>',
        '<p>Among the day’s ' + n + ' trades, ' + k + ' were losing trades. You check ' + m + ' different trades chosen at random. How likely is <strong>at least one</strong> losing trade among them?</p>'),
      answer,
      hints: [
        L('Rechne über das Gegenereignis „kein Verlusttrade“.', 'Work via the complement “no losing trade”.'),
        L('Nach jedem geprüften Trade bleibt einer weniger übrig – Kettenregel.', 'After each checked trade one fewer is left – chain rule.')
      ],
      solution: L(T`Kein Verlusttrade: \(${factors.join(T` \cdot `)} \approx ${tex(none, 4)}\). Also \(1 - ${tex(none, 4)} \approx ${tex(answer, 4)}\).`,
        T`No losing trade: \(${factors.join(T` \cdot `)} \approx ${tex(none, 4)}\). So \(1 - ${tex(none, 4)} \approx ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: 1 - Math.pow((n - k) / n, m), message: L('Das gälte mit Zurücklegen. Derselbe Trade kann aber nicht zweimal geprüft werden.', 'That would hold with replacement. But the same trade cannot be checked twice.') },
        { value: (m * k) / n, message: L('Addiert – Fälle mit mehreren Verlusttrades zählen dann mehrfach. Rechne über das Gegenereignis.', 'Added – cases with several losing trades then count more than once. Work via the complement.') },
        { value: none, message: L('Das ist die Wahrscheinlichkeit für keinen Verlusttrade – das Gegenereignis.', 'That is the probability of no losing trade – the complement.') }
      ])
    };
  }

  function informedPair(rng) {
    const N = rng.int(8, 12);
    const I = rng.int(3, 5);
    const both = rng.bernoulli(0.5);
    const pathA = (I / N) * ((N - I) / (N - 1));
    const answer = both ? (I / N) * ((I - 1) / (N - 1)) : 2 * pathA;
    const intro = L('<p>Heute handeln ' + N + ' Händler, ' + I + ' davon sind informiert. Die nächsten zwei Orders kommen von zwei <strong>verschiedenen</strong>, zufällig ausgewählten Händlern. ',
      '<p>Today ' + N + ' traders are active, ' + I + ' of them informed. The next two orders come from two <strong>different</strong> traders chosen at random. ');
    if (both) {
      return {
        prompt: intro + L('Wie wahrscheinlich stammen <strong>beide</strong> von informierten Händlern?</p>', 'How likely is it that <strong>both</strong> come from informed traders?</p>'),
        answer,
        hints: [L('Nach dem ersten informierten Händler ist ein informierter weniger übrig – und insgesamt ein Händler weniger.', 'After the first informed trader, one informed trader fewer is left – and one trader fewer in total.')],
        solution: T`\(\tfrac{${I}}{${N}} \cdot \tfrac{${I - 1}}{${N - 1}} \approx ${tex(answer, 4)}\).`,
        mistakes: distinct(answer, [
          { value: (I / N) * (I / N), message: L('Das gälte, wenn derselbe Händler zweimal drankommen könnte.', 'That would hold if the same trader could be picked twice.') }
        ])
      };
    }
    return {
      prompt: intro + L('Wie wahrscheinlich stammt <strong>genau eine</strong> der beiden von einem informierten Händler?</p>', 'How likely is it that <strong>exactly one</strong> of the two comes from an informed trader?</p>'),
      answer,
      hints: [
        L('Es gibt zwei Wege: erst informiert, dann nicht – oder erst nicht, dann informiert.', 'There are two ways: first informed, then not – or first not, then informed.'),
        L('Die beiden Wege schließen sich aus: Ihre Wahrscheinlichkeiten werden addiert.', 'The two ways are disjoint: their probabilities add up.')
      ],
      solution: T`\(\tfrac{${I}}{${N}} \cdot \tfrac{${N - I}}{${N - 1}} + \tfrac{${N - I}}{${N}} \cdot \tfrac{${I}}{${N - 1}} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: pathA, message: L('Das ist nur ein Weg (erst informiert, dann nicht). Der umgekehrte Weg gehört auch dazu.', 'That is only one way (first informed, then not). The reverse order counts too.') },
        { value: 2 * (I / N) * ((N - I) / N), message: L('Das gälte mit Zurücklegen. Der zweite Händler ist ein anderer.', 'That would hold with replacement. The second trader is a different one.') }
      ])
    };
  }

  function independenceBackwards(rng) {
    const p = rng.pick([0.2, 0.3, 0.4, 0.5]);
    let q;
    do { q = rng.pick([0.2, 0.25, 0.4, 0.5, 0.6]); } while (q === p); // exchange 2 should not just repeat exchange 1
    const u = Math.round((p + q - p * q) * 10000) / 10000;
    const answer = 1 - (1 - u) / (1 - p);
    return {
      prompt: L('<p>Du quotest an zwei Börsen; die Fills dort sind unabhängig. Börse 1 füllt in der nächsten Minute mit Wahrscheinlichkeit ' + num(p) + '. Die Wahrscheinlichkeit, dass <strong>mindestens eine</strong> Börse füllt, ist ' + num(u, 4) + '. Mit welcher Wahrscheinlichkeit füllt Börse 2?</p>',
        '<p>You quote on two exchanges; the fills there are independent. Exchange 1 fills in the next minute with probability ' + num(p) + '. The probability that <strong>at least one</strong> exchange fills is ' + num(u, 4) + '. With what probability does exchange 2 fill?</p>'),
      answer,
      hints: [
        L(T`„Keine Börse füllt“ hat die Wahrscheinlichkeit \(1 - ${tex(u, 4)}\).`, T`“No exchange fills” has probability \(1 - ${tex(u, 4)}\).`),
        L(T`Unabhängig: \(P(\text{keine}) = (1 - p_1)(1 - p_2)\). Löse nach \(p_2\) auf.`, T`Independent: \(P(\text{none}) = (1 - p_1)(1 - p_2)\). Solve for \(p_2\).`)
      ],
      solution: L(T`\(1 - ${tex(u, 4)} = ${tex(1 - u, 4)} = (1 - ${tex(p)})(1 - p_2)\), also \(1 - p_2 = \tfrac{${tex(1 - u, 4)}}{${tex(1 - p)}} = ${tex(1 - answer, 4)}\) und \(p_2 = ${tex(answer, 4)}\).`,
        T`\(1 - ${tex(u, 4)} = ${tex(1 - u, 4)} = (1 - ${tex(p)})(1 - p_2)\), so \(1 - p_2 = \tfrac{${tex(1 - u, 4)}}{${tex(1 - p)}} = ${tex(1 - answer, 4)}\) and \(p_2 = ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: u - p, message: L(T`Das gälte für disjunkte Ereignisse. Unabhängige Fills überlappen: \(P(\text{beide}) = p_1 p_2\).`, T`That would hold for disjoint events. Independent fills overlap: \(P(\text{both}) = p_1 p_2\).`) },
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass Börse 2 nicht füllt.', 'That is the probability that exchange 2 does not fill.') }
      ])
    };
  }

  SL.registerPractice(AREA, 2, [
    { difficulty: 1, gen: tableCond },
    { difficulty: 1, gen: diceCond },
    { difficulty: 1, gen: formulaDirect },
    { difficulty: 1, gen: multDirect },
    { difficulty: 2, gen: multComplement },
    { difficulty: 2, gen: twoDraws },
    { difficulty: 2, gen: independenceCheck },
    { difficulty: 2, gen: independentFills },
    { difficulty: 3, gen: reverseCond },
    { difficulty: 3, gen: atLeastOneDraw },
    { difficulty: 3, gen: informedPair },
    { difficulty: 3, gen: independenceBackwards }
  ]);

  // ---------- Market-making link ----------

  // Task 1: a large order comes in – how likely is it a buy?
  function bridgeBuyGivenLarge(rng) {
    const data = [[rng.int(40, 90), rng.int(15, 45)], [rng.int(40, 90), rng.int(10, 40)]];
    const total = data[0][0] + data[0][1] + data[1][0] + data[1][1];
    const buy = data[0][0] + data[0][1];
    const big = data[0][1] + data[1][1];
    const both = data[0][1];
    const answer = both / big;
    return {
      prompt: L('<p>Eine <strong>große</strong> Marktorder kommt herein. Deine bisherigen Beobachtungen:</p>', '<p>A <strong>large</strong> market order comes in. Your observations so far:</p>') +
        tableHtml([BUY, SELL], [SMALL, LARGE], data) +
        L(T`<p>Wie wahrscheinlich ist die Order ein Kauf, der deinen Ask trifft? Gesucht ist \(P(\text{Kauf} \mid \text{groß})\).</p>`,
          T`<p>How likely is the order a buy that hits your ask? Find \(P(\text{buy} \mid \text{large})\).</p>`),
      answer,
      hints: [L('Die Information „groß“ schränkt den Ergebnisraum ein: Zähle nur noch die großen Orders.', 'The information “large” narrows the sample space: count only the large orders.')],
      solution: L(T`Nur die ${big} großen Orders zählen: \(P(\text{Kauf} \mid \text{groß}) = \tfrac{${both}}{${big}} \approx ${tex(answer, 3)}\). Ohne die Information wäre \(P(\text{Kauf}) = \tfrac{${buy}}{${total}} \approx ${tex(buy / total, 3)}\).`,
        T`Only the ${big} large orders count: \(P(\text{buy} \mid \text{large}) = \tfrac{${both}}{${big}} \approx ${tex(answer, 3)}\). Without the information, \(P(\text{buy}) = \tfrac{${buy}}{${total}} \approx ${tex(buy / total, 3)}\).`),
      mistakes: distinct(answer, [
        { value: both / total, message: L('Das ist P(Kauf ∩ groß). Teile durch die großen Orders, nicht durch alle.', 'That is P(buy ∩ large). Divide by the large orders, not by all of them.') },
        { value: both / buy, message: L('Das ist P(groß | Kauf) – die Bedingung ist umgedreht.', 'That is P(large | buy) – the condition is the wrong way round.') },
        { value: buy / total, message: L('Das ist P(Kauf) ohne die Information „groß“.', 'That is P(buy) without the information “large”.') }
      ])
    };
  }

  // Task 2: two buys in a row when buys tend to follow buys (multiplication rule).
  function bridgeTwoBuys(rng) {
    let b;
    let c;
    do {
      b = rng.pick([0.4, 0.5, 0.6]);
      c = rng.pick([0.6, 0.65, 0.7, 0.75, 0.8]);
    } while (c < b + 0.1 - 1e-9);
    const answer = b * c;
    return {
      prompt: L(`<p>Eine zufällige Marktorder ist mit Wahrscheinlichkeit ${num(b)} ein Kauf. Direkt nach einem Kauf ist die nächste Order aber mit Wahrscheinlichkeit ${num(c)} wieder ein Kauf. Jeder Kauf trifft deinen Ask und senkt dein Inventar um 1. Wie wahrscheinlich sind eine zufällige Order <strong>und</strong> die nächste beide Käufe?</p>`,
        `<p>A random market order is a buy with probability ${num(b)}. Directly after a buy, however, the next order is a buy again with probability ${num(c)}. Each buy hits your ask and lowers your inventory by 1. How likely are a random order <strong>and</strong> the next one both buys?</p>`),
      answer,
      hints: [L(T`Multiplikationsregel: \(P(A \cap B) = P(A) \cdot P(B \mid A)\).`, T`Multiplication rule: \(P(A \cap B) = P(A) \cdot P(B \mid A)\).`)],
      solution: L(T`\(P(\text{Kauf}) \cdot P(\text{Kauf} \mid \text{vorher Kauf}) = ${tex(b)} \cdot ${tex(c)} = ${tex(answer)}\). Bei unabhängigen Orders wären es nur \(${tex(b)}^2 = ${tex(b * b)}\): Ein solches Modell unterschätzt Serien – und wie weit dein Inventar läuft.`,
        T`\(P(\text{buy}) \cdot P(\text{buy} \mid \text{buy before}) = ${tex(b)} \cdot ${tex(c)} = ${tex(answer)}\). With independent orders it would be only \(${tex(b)}^2 = ${tex(b * b)}\): such a model underestimates runs – and how far your inventory drifts.`),
      mistakes: distinct(answer, [
        { value: b * b, message: L('Das gilt nur für unabhängige Orders. Hier ist die zweite Order nach einem Kauf mit ' + num(c) + ' ein Kauf.', 'That only holds for independent orders. Here the second order is a buy with probability ' + num(c) + ' after a buy.') },
        { value: c, message: L('Das ist nur die zweite Stufe. Auch die erste Order muss ein Kauf sein.', 'That is only the second stage. The first order has to be a buy as well.') }
      ])
    };
  }

  // Task 3 (decision): may the model treat consecutive orders as independent?
  function bridgeIndependentOrders(rng) {
    const total = rng.pick([400, 500, 800, 1000]);
    const s = rng.pick([0.4, 0.5, 0.6]);
    const kind = rng.pick(['indep', 'runs', 'alternate']);
    const d = rng.pick([0.15, 0.2, 0.25]);
    const buys = Math.round(s * total);
    const c = kind === 'indep' ? s : kind === 'runs' ? s + d : s - d;
    const again = Math.round(c * buys);
    const cHat = again / buys;
    const compare = L(T`Nach einem Kauf: \(\tfrac{${again}}{${buys}} \approx ${tex(cHat, 3)}\), insgesamt: \(\tfrac{${buys}}{${total}} = ${tex(s)}\).`,
      T`After a buy: \(\tfrac{${again}}{${buys}} \approx ${tex(cHat, 3)}\); overall: \(\tfrac{${buys}}{${total}} = ${tex(s)}\).`);
    const labels = {
      indep: L('Ja: Nach einem Kauf ist ein Kauf genauso wahrscheinlich wie sonst.', 'Yes: after a buy, a buy is just as likely as otherwise.'),
      runs: L('Nein: Nach einem Kauf kommen öfter Käufe – ein Modell mit unabhängigen Orders unterschätzt Serien.', 'No: buys follow buys more often – a model with independent orders underestimates runs.'),
      alternate: L('Nein: Nach einem Kauf kommen seltener Käufe – die Richtung wechselt öfter als bei Unabhängigkeit.', 'No: buys follow buys less often – the direction switches more often than under independence.')
    };
    const verdict = {
      indep: L('Die Information „vorher Kauf“ ändert nichts: unabhängig.', 'The information “buy before” changes nothing: independent.'),
      runs: L('Nach einem Kauf ist ein Kauf wahrscheinlicher: abhängig, mit Serien, die dein Inventar weit laufen lassen.', 'After a buy, a buy is more likely: dependent, with runs that let your inventory drift far.'),
      alternate: L('Nach einem Kauf ist ein Kauf unwahrscheinlicher: abhängig, die Richtung wechselt oft.', 'After a buy, a buy is less likely: dependent, the direction switches often.')
    }[kind];
    return {
      type: 'choice',
      prompt: L(`<p>Du hast ${total} aufeinanderfolgende Marktorders protokolliert, ${buys} davon waren Käufe. Von den ${buys} Orders direkt nach diesen Käufen waren ${again} wieder Käufe. Nimm die Anteile als Wahrscheinlichkeiten. Darfst du in deinem Modell aufeinanderfolgende Orders als <strong>unabhängig</strong> behandeln?</p>`,
        `<p>You recorded ${total} consecutive market orders; ${buys} of them were buys. Of the ${buys} orders directly after these buys, ${again} were buys again. Take the shares as probabilities. May your model treat consecutive orders as <strong>independent</strong>?</p>`),
      options: ['indep', 'runs', 'alternate'].map((v) => ({ value: v, label: labels[v], why: v === kind ? undefined : compare })),
      answer: kind,
      hints: [L(T`Vergleiche \(P(\text{Kauf} \mid \text{vorher Kauf})\) mit \(P(\text{Kauf})\).`, T`Compare \(P(\text{buy} \mid \text{buy before})\) with \(P(\text{buy})\).`)],
      solution: compare + ' ' + verdict
    };
  }

  SL.registerBridge(AREA, 2, {
    title: L('Was verrät die letzte Order?', 'What does the last order tell you?'),
    summary: L('Bedingte Wahrscheinlichkeit zeigt dir, wie eine Beobachtung – ein Kauf eben, eine große Order – deine Erwartung an die nächsten Orders verschiebt.',
      'Conditional probability shows you how an observation – a buy just now, a large order – shifts what you expect from the next orders.'),
    situation: L('<p>Gerade hat ein Käufer deinen Ask getroffen: Du hast verkauft, dein Inventar ist −1. Insgesamt ist die Hälfte aller Marktorders ein Kauf. Doch direkt nach einem Kauf ist die nächste Order in 70 % der Fälle wieder ein Kauf. Musst du dich auf den nächsten Kauf einstellen?</p>',
      '<p>A buyer has just hit your ask: you sold, and your inventory is −1. Overall, half of all market orders are buys. But directly after a buy, the next order is a buy again in 70% of cases. Should you brace yourself for the next buy?</p>'),
    contributes: L(T`<p>Bedingen heißt: Du rechnest nur mit den Fällen, die zu deiner Beobachtung passen. Hier ist \(P(\text{Kauf} \mid \text{vorher Kauf}) = 0{,}7\), aber \(P(\text{Kauf}) = 0{,}5\) – aufeinanderfolgende Orders sind abhängig. Zwei Käufe in Folge kommen mit \(0{,}5 \cdot 0{,}7 = 0{,}35\) statt \(0{,}5 \cdot 0{,}5 = 0{,}25\). Ein Modell mit unabhängigen Orders unterschätzt solche Serien – und damit, wie weit dein Inventar in eine Richtung läuft.</p>`,
      T`<p>Conditioning means you only count the cases that match what you have seen. Here \(P(\text{buy} \mid \text{buy before}) = 0.7\), but \(P(\text{buy}) = 0.5\) – consecutive orders are dependent. Two buys in a row come with probability \(0.5 \cdot 0.7 = 0.35\) instead of \(0.5 \cdot 0.5 = 0.25\). A model with independent orders underestimates such runs – and with them how far your inventory drifts in one direction.</p>`),
    later: L('<p>Wahrscheinlichkeit 3 dreht die Bedingung um und fragt, ob hinter einer großen Order ein informierter Händler steckt. Wahrscheinlichkeit 7 misst solche Zusammenhänge als Kovarianz, und in Prozesse 4 hängt die nächste Order vom aktuellen Zustand ab: eine Markov-Kette.</p>',
      '<p>Probability 3 turns the condition around and asks whether an informed trader is behind a large order. Probability 7 measures such links as a covariance, and in Processes 4 the next order depends on the current state: a Markov chain.</p>'),
    tasks: [bridgeBuyGivenLarge, bridgeTwoBuys, bridgeIndependentOrders]
  });
})(window.SL = window.SL || {});
