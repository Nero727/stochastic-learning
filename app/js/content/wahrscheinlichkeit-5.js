/* Wahrscheinlichkeit, Level 5: Varianz und diskrete Verteilungen. Six card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // ---------- Exact helpers ----------

  function fact(n) {
    let r = 1;
    for (let i = 2; i <= n; i += 1) r *= i;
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

  const binomP = (k, n, p) => choose(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  const geomP = (k, p) => Math.pow(1 - p, k - 1) * p;
  const poisP = (k, lam) => Math.exp(-lam) * Math.pow(lam, k) / fact(k);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // Mean, E[X^2], variance and standard deviation of a finite distribution.
  function moments(xs, ps) {
    let mu = 0;
    let ex2 = 0;
    xs.forEach((x, i) => {
      mu += x * ps[i];
      ex2 += x * x * ps[i];
    });
    let v = 0;
    xs.forEach((x, i) => { v += (x - mu) * (x - mu) * ps[i]; });
    return { mu, ex2, v, sd: Math.sqrt(v) };
  }

  // Counts are exact integers.
  const COUNT = { abs: 0.01, rel: 0 };

  // Diagnosed mistakes that coincide with the answer are dropped; near misses stay, the checker tells them apart.
  function distinct(answer, mistakes) {
    return mistakes.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 1e-9);
  }

  // A sequence of orders: 1 = hits the quote (✓), 0 = does not (✗).
  const hitSeq = (s) => s.split('').map((c) => (c === '1' ? '<span class="chip chip-ok">✓</span>' : '<span class="chip">✗</span>')).join(' ');

  // Distribution as a small table: values in the header row, one row of probabilities per entry of rows.
  function pmfTable(head, xs, rows) {
    return '<div class="table-scroll"><table class="two-way"><thead><tr><th>' + head + '</th>' + xs.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr><th>' + r[0] + '</th>' + r[1].map((p) => '<td>' + num(p, 3) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  // ---------- Chart helpers ----------

  // A chart container that is already attached, because SL.Chart measures its width.
  function chartBox(el) {
    const box = h('div', { class: 'chart-wrap' });
    el.appendChild(box);
    return box;
  }

  // Bars of one or more distributions on a shared axis; bars of several series stand side by side.
  // series: [{ xs, ps, cls }]; o: { x, top, height, xTicks, xLabel, width }
  function drawPmf(box, series, o) {
    clear(box);
    const maxP = Math.max(...series.map((s) => Math.max(...s.ps)));
    const top = o.top || Math.max(0.1, Math.ceil(maxP * 1.15 * 20) / 20);
    const chart = SL.Chart(box, { x: o.x, y: [0, top], height: o.height || 180, integerX: true, xTicks: o.xTicks, xLabel: o.xLabel, yFormat: (v) => pct(v, 0) });
    const m = series.length;
    const width = o.width || (m > 1 ? 0.7 / m : 0.7);
    series.forEach((s, i) => {
      const shift = (i - (m - 1) / 2) * width;
      chart.bars(s.xs.map((x, j) => ({ x: x + shift, y: s.ps[j] })), { cls: s.cls || 'c-emp', width });
    });
    return chart;
  }

  // ---------- Lesson 1 data and widgets ----------

  const THIRD = [1 / 3, 1 / 3, 1 / 3];
  const PAYOUT = L('Auszahlung in €', 'Payout in €');
  const GAME_C = [0.1, 0.8, 0.1];
  const GAME_D = [0.4, 0.2, 0.4];
  const VAR_B = moments([0, 5, 10], THIRD).v;
  const ABS_B = 10 / 3;
  const VAR_C = moments([0, 5, 10], GAME_C).v;
  const VAR_D = moments([0, 5, 10], GAME_D).v;
  const NH1 = moments([2, 4, 9], THIRD);
  const NH1_ABS = (3 + 1 + 4) / 3;
  const PNL = moments([2, -3], [0.7, 0.3]);

  // Games A (4, 5, 6) and B (0, 5, 10), each value with probability 1/3.
  function gamesChart(withMean) {
    return (el) => {
      const chart = drawPmf(chartBox(el), [{ xs: [4, 5, 6], ps: THIRD, cls: 'c-emp' }, { xs: [0, 5, 10], ps: THIRD, cls: 'c-theory' }],
        { x: [-0.8, 10.8], top: 0.45, xTicks: [0, 2, 4, 6, 8, 10], xLabel: PAYOUT });
      if (withMean) chart.vline(5, { cls: 'c-alt', label: 'μ = 5' });
      el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Spiel A', 'Game A') }, { cls: 'c-theory', label: L('Spiel B', 'Game B') }]));
    };
  }

  // Game B stretched by a factor c around its mean 5, with a table of deviations and squares.
  function stretchWidget(el) {
    const box = h('div', { class: 'chart-wrap' });
    const tableBox = h('div', { class: 'table-scroll' });
    const stats = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Streckfaktor c', 'Stretch factor c'), min: 0.5, max: 3, step: 0.5, value: 1, format: (v) => num(v, 1), onInput: draw });
    el.append(s.el, box, tableBox, stats);

    function draw(c) {
      const xs = [5 - 5 * c, 5, 5 + 5 * c];
      drawPmf(box, [{ xs, ps: THIRD, cls: 'c-theory' }], { x: [-11, 21], top: 0.45, xTicks: [-10, -5, 0, 5, 10, 15, 20], xLabel: PAYOUT, width: 1.4 })
        .vline(5, { cls: 'c-alt', label: 'μ = 5' });
      const dev = xs.map((x) => x - 5);
      clear(tableBox);
      tableBox.appendChild(SL.ui.statTable([L('Auszahlung', 'Payout')].concat(xs.map((x) => num(x, 1))), [
        [L('Abweichung', 'Deviation')].concat(dev.map((d) => num(d, 1))),
        [L('Quadrat', 'Square')].concat(dev.map((d) => num(d * d, 2)))
      ]));
      stats.textContent = L('Varianz bei c = ', 'Variance at c = ') + num(c, 1) + ': ' + num(moments(xs, THIRD).v, 2) + ' €²';
    }
    draw(1);
  }

  // Games C and D: the same values 0, 5, 10 with different weights.
  function weightsChart(el) {
    drawPmf(chartBox(el), [{ xs: [0, 5, 10], ps: GAME_C, cls: 'c-emp' }, { xs: [0, 5, 10], ps: GAME_D, cls: 'c-theory' }],
      { x: [-1.2, 11.2], top: 0.9, xTicks: [0, 5, 10], xLabel: PAYOUT, width: 0.9 })
      .vline(5, { cls: 'c-alt', label: 'μ = 5' });
    el.appendChild(SL.ui.legend([{ cls: 'c-emp', label: L('Spiel C', 'Game C') }, { cls: 'c-theory', label: L('Spiel D', 'Game D') }]));
  }

  const CD_TABLE = pmfTable(L('Auszahlung', 'Payout'), [L('0 €', '€0'), L('5 €', '€5'), L('10 €', '€10')],
    [[L('Spiel C', 'Game C'), GAME_C], [L('Spiel D', 'Game D'), GAME_D]]);

  // Game B restated for cards that come after card 1.
  const GAME_B_GIVEN = L('Spiel B zahlt 0, 5 oder 10 €, jeden Betrag mit Wahrscheinlichkeit ⅓.',
    'Game B pays out €0, €5 or €10, each amount with probability ⅓.');
  const GAME_B_MU_GIVEN = L(T`Spiel B zahlt 0, 5 oder 10 €, jeden Betrag mit Wahrscheinlichkeit ⅓; sein Erwartungswert ist \(\mu = 5\) €.`,
    T`Game B pays out €0, €5 or €10, each amount with probability ⅓; its expected value is \(\mu = 5\) euros.`);

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'w5-streuung',
    area: AREA,
    level: 5,
    order: 1,
    title: L('Streuung messen', 'Measuring spread'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Zwei Glücksspiele kosten denselben Einsatz. <strong>Spiel A</strong> zahlt 4, 5 oder 6 € aus, <strong>Spiel B</strong> zahlt 0, 5 oder 10 € – jeder Betrag mit Wahrscheinlichkeit ⅓. Welches Spiel zahlt im Mittel mehr aus?</p>',
          '<p>Two games cost the same stake. <strong>Game A</strong> pays out €4, €5 or €6, <strong>game B</strong> pays out €0, €5 or €10 – each amount with probability ⅓. Which game pays more on average?</p>'),
        widget: gamesChart(false),
        options: [
          { value: 'A', label: L('Spiel A – es zahlt verlässlicher', 'Game A – it pays more reliably'), why: L('Verlässlicher ja – aber auch mehr im Mittel? Rechne kurz nach.', 'More reliably, yes – but more on average? Check quickly.') },
          { value: 'B', label: L('Spiel B – es kann 10 € bringen', 'Game B – it can pay €10'), why: L('Die 10 € locken – aber B kann genauso gut 0 € bringen.', 'The €10 is tempting – but B is just as likely to pay €0.') },
          { value: 'same', label: L('Beide gleich viel', 'Both the same'), why: L('Genau – beide liegen symmetrisch um 5 €.', 'Exactly – both are symmetric around €5.') }
        ],
        explain: L(T`<p>Beide haben den Erwartungswert 5 €: \(\tfrac13(4+5+6) = \tfrac13(0+5+10) = 5\). Den Erwartungswert kürzen wir ab jetzt mit \(\mu\) (mü) ab.</p><p>Trotzdem fühlen sich die Spiele ganz verschieden an. Um diesen Unterschied – die <strong>Streuung</strong> – geht es in dieser Lektion.</p>`,
          T`<p>Both have expected value €5: \(\tfrac13(4+5+6) = \tfrac13(0+5+10) = 5\). From now on we write the expected value as \(\mu\) (mu).</p><p>Still, the two games feel very different. This difference – the <strong>spread</strong> – is what this lesson is about.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Bei welchem Spiel landet die Auszahlung typischerweise <strong>weiter weg</strong> von \(\mu = 5\) €?</p>`,
          T`<p>In which game does the payout typically land <strong>further away</strong> from \(\mu = 5\)?</p>`),
        widget: gamesChart(true),
        options: [
          { value: 'A', label: L('Spiel A', 'Game A'), why: L('Bei A liegt jede Auszahlung höchstens 1 € neben 5 €.', 'In A every payout lies at most €1 away from €5.') },
          { value: 'B', label: L('Spiel B', 'Game B') },
          { value: 'same', label: L('Beide gleich weit – der Erwartungswert ist ja gleich', 'Both equally far – the expected value is the same, after all'), why: L('Gleicher Erwartungswert heißt nicht gleiche Streuung: B kann 5 € danebenliegen, A höchstens 1 €.', 'The same expected value does not mean the same spread: B can be €5 off, A at most €1.') }
        ],
        answer: 'B',
        explain: L('<p>Spiel B streut stärker. Jetzt wollen wir das in einer einzigen Zahl messen.</p>', '<p>Game B spreads more. Now we want to measure that in a single number.</p>')
      },
      {
        type: 'number',
        given: GAME_B_MU_GIVEN,
        body: L(T`<p>Die <strong>Abweichung</strong> einer Auszahlung \(x\) vom Erwartungswert ist \(x - \mu\) – mit Vorzeichen: Liegt \(x\) unter \(\mu\), ist sie negativ.</p><p>Welche Abweichung hat die Auszahlung 0 € in Spiel B?</p>`,
          T`<p>The <strong>deviation</strong> of a payout \(x\) from the expected value is \(x - \mu\) – with a sign: if \(x\) lies below \(\mu\), it is negative.</p><p>What is the deviation of the payout €0 in game B?</p>`),
        answer: -5,
        tol: COUNT,
        percentHint: false,
        hint: L(T`Rechne \(x - \mu\) mit \(x = 0\) und \(\mu = 5\).`, T`Work out \(x - \mu\) with \(x = 0\) and \(\mu = 5\).`),
        mistakes: [{ value: 5, message: L('Die Abweichung hat ein Vorzeichen: 0 liegt unter μ = 5, also ist sie negativ.', 'The deviation has a sign: 0 lies below μ = 5, so it is negative.') }],
        explain: L(T`<p>\(0 - 5 = -5\). Die drei Abweichungen in Spiel B sind \(-5, 0, +5\), in Spiel A nur \(-1, 0, +1\).</p>`,
          T`<p>\(0 - 5 = -5\). The three deviations in game B are \(-5, 0, +5\); in game A only \(-1, 0, +1\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Wie groß ist die <strong>mittlere Abweichung</strong> in Spiel B, also der Erwartungswert von \(X - \mu\)? Jede der Abweichungen \(-5, 0, +5\) hat Wahrscheinlichkeit ⅓.</p>`,
          T`<p>What is the <strong>average deviation</strong> in game B, i.e. the expected value of \(X - \mu\)? Each of the deviations \(-5, 0, +5\) has probability ⅓.</p>`),
        options: [
          { value: 0, label: T`\(0\)` },
          { value: 'third', label: T`\(\tfrac{10}{3}\)`, why: L('Das wäre der mittlere Abstand ohne Vorzeichen. Mit Vorzeichen heben sich −5 und +5 auf.', 'That would be the average distance without signs. With signs, −5 and +5 cancel.') },
          { value: 5, label: T`\(5\)`, why: L('5 ist die größte Abweichung, nicht die mittlere – und −5 und +5 heben sich auf.', '5 is the largest deviation, not the average one – and −5 and +5 cancel.') }
        ],
        answer: 0,
        layout: 'grid',
        explain: L(T`<p>\(\tfrac13 \cdot (-5) + \tfrac13 \cdot 0 + \tfrac13 \cdot 5 = 0\). Plus und Minus heben sich auf – die mittlere Abweichung ist 0, obwohl B stark streut.</p>`,
          T`<p>\(\tfrac13 \cdot (-5) + \tfrac13 \cdot 0 + \tfrac13 \cdot 5 = 0\). Plus and minus cancel – the average deviation is 0, even though B spreads a lot.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>In Spiel A ist die mittlere Abweichung ebenfalls 0. Gilt das für <strong>jede</strong> Zufallsvariable?</p>',
          '<p>In game A the average deviation is 0 as well. Does that hold for <strong>every</strong> random variable?</p>'),
        options: [
          { value: 'always', label: L(T`Ja, immer: \(E[X - \mu] = E[X] - \mu = 0\)`, T`Yes, always: \(E[X - \mu] = E[X] - \mu = 0\)`) },
          { value: 'sym', label: L('Nur bei symmetrischen Verteilungen', 'Only for symmetric distributions'), why: L(T`Probier eine schiefe: 0 € mit Wahrscheinlichkeit \(0{,}8\), 10 € mit \(0{,}2\). Dann ist \(\mu = 2\) und \(0{,}8 \cdot (-2) + 0{,}2 \cdot 8 = 0\).`, T`Try a skewed one: €0 with probability \(0.8\), €10 with \(0.2\). Then \(\mu = 2\) and \(0.8 \cdot (-2) + 0.2 \cdot 8 = 0\).`) },
          { value: 'no', label: L('Nein, das war Zufall', 'No, that was a coincidence'), why: L('Kein Zufall: Denk an die Linearität des Erwartungswerts aus Level 4.', 'No coincidence: think of linearity of expectation from level 4.') }
        ],
        answer: 'always',
        explain: L(T`<p>Linearität (Level 4): \(E[X - \mu] = E[X] - \mu = \mu - \mu = 0\). Der Erwartungswert ist der Schwerpunkt – die Abweichungen gleichen sich immer genau aus. Als Maß für die Streuung taugt die mittlere Abweichung also nichts: Wir müssen das Vorzeichen loswerden.</p>`,
          T`<p>Linearity (level 4): \(E[X - \mu] = E[X] - \mu = \mu - \mu = 0\). The expected value is the centre of mass – the deviations always balance exactly. So the average deviation is useless as a measure of spread: we have to get rid of the sign.</p>`)
      },
      {
        type: 'number',
        given: GAME_B_GIVEN,
        body: L(T`<p>Erster Versuch: den <strong>Abstand</strong> \(|x - \mu|\) nehmen, also die Abweichung ohne Vorzeichen. Wie groß ist der mittlere Abstand von \(\mu = 5\) € in Spiel B?</p>`,
          T`<p>First attempt: take the <strong>distance</strong> \(|x - \mu|\), i.e. the deviation without its sign. What is the average distance from \(\mu = 5\) in game B?</p>`),
        answer: ABS_B,
        answerText: '10/3 ≈ ' + num(ABS_B, 2),
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Das ist die mittlere Abweichung mit Vorzeichen. Abstände sind nie negativ.', 'That is the average deviation with signs. Distances are never negative.') },
          { value: 5, message: L('Die Auszahlung 5 € zählt mit: Ihr Abstand ist 0, aber sie hat Wahrscheinlichkeit ⅓. Teile durch 3.', 'The payout €5 counts too: its distance is 0, but it has probability ⅓. Divide by 3.') }
        ],
        scaffold: {
          body: L(T`<p>Welche Abstände haben die Auszahlungen 0, 5 und 10 € von \(\mu = 5\) €?</p>`, T`<p>What are the distances of the payouts €0, €5 and €10 from \(\mu = 5\)?</p>`),
          options: [
            { value: 'a', label: '5, 0, 5' },
            { value: 'b', label: '−5, 0, 5', why: L('Abstände haben kein Vorzeichen.', 'Distances have no sign.') },
            { value: 'c', label: '0, 5, 10', why: L('Das sind die Auszahlungen selbst, nicht ihre Abstände von 5.', 'Those are the payouts themselves, not their distances from 5.') }
          ],
          answer: 'a',
          explain: L('Genau: 5, 0 und 5 – jeder mit Wahrscheinlichkeit ⅓.', 'Exactly: 5, 0 and 5 – each with probability ⅓.')
        },
        explain: L(T`<p>\(\tfrac13(5 + 0 + 5) = \tfrac{10}{3} \approx ${tex(ABS_B, 2)}\) €. Bei Spiel A wären es nur \(\tfrac23\) €. Der Abstand misst Streuung – aber mit Beträgen rechnet es sich umständlich.</p>`,
          T`<p>\(\tfrac13(5 + 0 + 5) = \tfrac{10}{3} \approx ${tex(ABS_B, 2)}\) euros. For game A it would be only \(\tfrac23\). The distance measures spread – but absolute values are awkward to calculate with.</p>`)
      },
      {
        type: 'number',
        given: GAME_B_MU_GIVEN,
        body: L(T`<p>Die übliche Lösung: Abweichungen <strong>quadrieren</strong>. Quadrate sind nie negativ, und große Abweichungen zählen besonders stark. Wie groß ist in Spiel B der Mittelwert der quadrierten Abweichungen \((x - \mu)^2\)?</p>`,
          T`<p>The usual solution: <strong>square</strong> the deviations. Squares are never negative, and large deviations count especially strongly. In game B, what is the average of the squared deviations \((x - \mu)^2\)?</p>`),
        answer: VAR_B,
        answerText: '50/3 ≈ ' + num(VAR_B, 2),
        percentHint: false,
        hint: L(T`Die Abweichungen sind \(-5, 0, 5\).`, T`The deviations are \(-5, 0, 5\).`),
        mistakes: [
          { value: ABS_B * ABS_B, message: L('Du hast den mittleren Abstand quadriert. Quadriere zuerst jede Abweichung, dann bilde den Mittelwert.', 'You squared the average distance. Square each deviation first, then take the average.') },
          { value: 25, message: L('Die Abweichung 0 zählt mit Wahrscheinlichkeit ⅓ mit: (25 + 0 + 25)/3.', 'The deviation 0 counts too, with probability ⅓: (25 + 0 + 25)/3.') },
          { value: 50, message: L('Noch mit ⅓ gewichten – also durch 3 teilen.', 'You still need to weight by ⅓ – divide by 3.') }
        ],
        explain: L(T`<p>\(\tfrac13(25 + 0 + 25) = \tfrac{50}{3} \approx ${tex(VAR_B, 2)}\). Dieser Wert heißt <strong>Varianz</strong>: \[\operatorname{Var}(X) = E\big[(X - \mu)^2\big],\] der Erwartungswert der quadrierten Abweichung. Ihre Einheit ist €², weil quadriert wird.</p>`,
          T`<p>\(\tfrac13(25 + 0 + 25) = \tfrac{50}{3} \approx ${tex(VAR_B, 2)}\). This value is called the <strong>variance</strong>: \[\operatorname{Var}(X) = E\big[(X - \mu)^2\big],\] the expected squared deviation. Its unit is €², because we square.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit dem Regler streckst du Spiel B: Alle Abweichungen werden mit \(c\) multipliziert. Bei \(c = 1\) ist die Varianz \(\tfrac{50}{3} \approx ${tex(VAR_B, 2)}\). Was passiert mit der Varianz bei \(c = 2\)?</p>`,
          T`<p>With the slider you stretch game B: all deviations are multiplied by \(c\). At \(c = 1\) the variance is \(\tfrac{50}{3} \approx ${tex(VAR_B, 2)}\). What happens to the variance at \(c = 2\)?</p>`),
        widget: stretchWidget,
        options: [
          { value: 'x2', label: L('Sie verdoppelt sich', 'It doubles'), why: L('Die Abweichungen verdoppeln sich – aber sie werden quadriert. Schau in die Tabelle.', 'The deviations double – but they get squared. Look at the table.') },
          { value: 'x4', label: L('Sie vervierfacht sich', 'It quadruples') },
          { value: 'same', label: L('Sie bleibt gleich', 'It stays the same'), why: L('Der Erwartungswert bleibt 5, aber die Auszahlungen liegen weiter weg.', 'The expected value stays at 5, but the payouts lie further away.') }
        ],
        answer: 'x4',
        explain: L(T`<p>Doppelte Abweichungen, vierfache Quadrate: \(\tfrac13(100 + 0 + 100) = \tfrac{200}{3} = 4 \cdot \tfrac{50}{3}\). Die Varianz wächst mit dem <em>Quadrat</em> des Streckfaktors – das greifen wir in der nächsten Lektion wieder auf.</p>`,
          T`<p>Twice the deviations, four times the squares: \(\tfrac13(100 + 0 + 100) = \tfrac{200}{3} = 4 \cdot \tfrac{50}{3}\). The variance grows with the <em>square</em> of the stretch factor – we’ll come back to this in the next lesson.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei weitere Spiele zahlen beide 0, 5 oder 10 €, aber mit verschiedenen Wahrscheinlichkeiten:</p>', '<p>Two more games both pay €0, €5 or €10, but with different probabilities:</p>') + CD_TABLE +
          L(T`<p>Beide haben \(\mu = 5\) €. Welches hat die größere Varianz?</p>`, T`<p>Both have \(\mu = 5\). Which has the larger variance?</p>`),
        widget: weightsChart,
        options: [
          { value: 'C', label: L('Spiel C', 'Game C'), why: L('Bei C liegt die Auszahlung meist genau auf 5 € – mit Abweichung 0.', 'In C the payout is usually exactly €5 – with deviation 0.') },
          { value: 'D', label: L('Spiel D', 'Game D') },
          { value: 'same', label: L('Gleich – dieselben möglichen Beträge', 'The same – the same possible amounts'), why: L('Gleiche Werte, aber andere Gewichte: Bei D liegt viel mehr Wahrscheinlichkeit weit draußen.', 'The same values, but different weights: in D much more probability sits far out.') }
        ],
        answer: 'D',
        explain: L('<p>Die Varianz gewichtet jede quadrierte Abweichung mit ihrer Wahrscheinlichkeit. Bei D liegen 80 % der Wahrscheinlichkeit 5 € neben μ, bei C nur 20 %.</p>',
          '<p>The variance weights each squared deviation by its probability. In D, 80% of the probability lies €5 away from μ; in C only 20%.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Allgemein: \[\operatorname{Var}(X) = \sum_x (x - \mu)^2 \cdot P(X = x)\] – jede quadrierte Abweichung mal ihre Wahrscheinlichkeit. Wie groß ist die Varianz von Spiel D?</p>`,
          T`<p>In general: \[\operatorname{Var}(X) = \sum_x (x - \mu)^2 \cdot P(X = x)\] – each squared deviation times its probability. What is the variance of game D?</p>`) + CD_TABLE,
        answer: VAR_D,
        percentHint: false,
        mistakes: [
          { value: VAR_B, message: L('Das wäre die Varianz mit gleichen Gewichten ⅓. Bei D sind die Gewichte 0,4, 0,2 und 0,4.', 'That would be the variance with equal weights ⅓. In D the weights are 0.4, 0.2 and 0.4.') },
          { value: 50, message: L('Gewichte die Quadrate mit ihren Wahrscheinlichkeiten, statt sie nur zu addieren.', 'Weight the squares by their probabilities instead of just adding them.') },
          { value: VAR_C, message: L('Das ist die Varianz von Spiel C.', 'That is the variance of game C.') }
        ],
        scaffold: {
          body: L('<p>Welchen Beitrag liefert die Auszahlung 10 €?</p>', '<p>What does the payout €10 contribute?</p>'),
          options: [
            { value: 'a', label: L(T`\(0{,}4 \cdot 25 = 10\)`, T`\(0.4 \cdot 25 = 10\)`) },
            { value: 'b', label: L(T`\(0{,}4 \cdot 5 = 2\)`, T`\(0.4 \cdot 5 = 2\)`), why: L('Die Abweichung 5 muss noch quadriert werden.', 'The deviation 5 still has to be squared.') },
            { value: 'c', label: L(T`\(0{,}4 \cdot 100 = 40\)`, T`\(0.4 \cdot 100 = 40\)`), why: L('Quadriert wird die Abweichung 10 − 5 = 5, nicht die Auszahlung 10.', 'You square the deviation 10 − 5 = 5, not the payout 10.') }
          ],
          answer: 'a',
          explain: L('Genau. Die Auszahlung 0 € liefert ebenso viel, die 5 € liefern 0.', 'Exactly. The payout €0 contributes just as much, the €5 contributes 0.')
        },
        explain: L(T`<p>\(0{,}4 \cdot 25 + 0{,}2 \cdot 0 + 0{,}4 \cdot 25 = ${tex(VAR_D)}\) €². Spiel C hat nur \(0{,}1 \cdot 25 + 0{,}1 \cdot 25 = ${tex(VAR_C)}\) €² – gemessen an der Varianz streut D viermal so stark.</p>`,
          T`<p>\(0.4 \cdot 25 + 0.2 \cdot 0 + 0.4 \cdot 25 = ${tex(VAR_D)}\) €². Game C has only \(0.1 \cdot 25 + 0.1 \cdot 25 = ${tex(VAR_C)}\) €² – measured by variance, D spreads four times as much.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Eine Zufallsvariable nimmt die Werte 2, 4 und 9 an, jeden mit Wahrscheinlichkeit ⅓. Wie groß ist ihre Varianz?</p>`,
          T`<p>A random variable takes the values 2, 4 and 9, each with probability ⅓. What is its variance?</p>`),
        answer: NH1.v,
        answerText: '26/3 ≈ ' + num(NH1.v, 2),
        percentHint: false,
        mistakes: [
          { value: 0, message: L('Das ist die mittlere Abweichung – sie ist immer 0. Quadriere die Abweichungen.', 'That is the average deviation – it is always 0. Square the deviations.') },
          { value: NH1_ABS, message: L('Das ist der mittlere Abstand. Für die Varianz werden die Abweichungen quadriert.', 'That is the average distance. For the variance the deviations are squared.') },
          { value: 26, message: L('Noch mit ⅓ gewichten – also durch 3 teilen.', 'You still need to weight by ⅓ – divide by 3.') }
        ],
        explain: L(T`<p>\(\mu = \tfrac13(2 + 4 + 9) = 5\). Abweichungen \(-3, -1, 4\), Quadrate \(9, 1, 16\). Varianz \(\tfrac13(9 + 1 + 16) = \tfrac{26}{3} \approx ${tex(NH1.v, 2)}\).</p>`,
          T`<p>\(\mu = \tfrac13(2 + 4 + 9) = 5\). Deviations \(-3, -1, 4\), squares \(9, 1, 16\). Variance \(\tfrac13(9 + 1 + 16) = \tfrac{26}{3} \approx ${tex(NH1.v, 2)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Market Maker verdient an einem Fill meist den halben Spread; manchmal verliert er, weil der Kurs danach gegen ihn läuft. Sein Gewinn pro Fill in Ticks: +2 mit Wahrscheinlichkeit 0,7 und −3 mit Wahrscheinlichkeit 0,3. Wie groß ist die Varianz des Gewinns?</p>',
          '<p>A market maker usually earns half the spread on a fill; sometimes he loses because the price then moves against him. His profit per fill in ticks: +2 with probability 0.7 and −3 with probability 0.3. What is the variance of the profit?</p>'),
        answer: PNL.v,
        percentHint: false,
        mistakes: [
          { value: PNL.mu, message: L('Das ist der Erwartungswert μ. Gefragt ist die Varianz.', 'That is the expected value μ. The question asks for the variance.') },
          { value: PNL.ex2, message: L('Du hast die Werte selbst quadriert. Quadriere ihre Abweichungen von μ = 0,5.', 'You squared the values themselves. Square their deviations from μ = 0.5.') },
          { value: (1.5 * 1.5 + 3.5 * 3.5) / 2, message: L('Gewichte mit 0,7 und 0,3, nicht mit je ½.', 'Weight by 0.7 and 0.3, not by ½ each.') }
        ],
        explain: L(T`<p>\(\mu = 0{,}7 \cdot 2 + 0{,}3 \cdot (-3) = ${tex(PNL.mu)}\). Abweichungen \(1{,}5\) und \(-3{,}5\). Varianz \(0{,}7 \cdot 2{,}25 + 0{,}3 \cdot 12{,}25 = ${tex(PNL.v)}\) Ticks². Im Mittel verdient er einen halben Tick pro Fill – bei beachtlicher Streuung.</p>`,
          T`<p>\(\mu = 0.7 \cdot 2 + 0.3 \cdot (-3) = ${tex(PNL.mu)}\). Deviations \(1.5\) and \(-3.5\). Variance \(0.7 \cdot 2.25 + 0.3 \cdot 12.25 = ${tex(PNL.v)}\) ticks². On average he earns half a tick per fill – with considerable spread.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 data and widgets ----------

  const DIE = moments(range(1, 6), new Array(6).fill(1 / 6));
  const DIE_ABS = (2.5 + 1.5 + 0.5) / 3;
  const FILLS = { xs: [0, 1, 2], ps: [0.5, 0.3, 0.2] };
  const FILL_M = moments(FILLS.xs, FILLS.ps);
  const NH2 = moments([0, 1, 4], [0.2, 0.5, 0.3]);
  const SD_FILLS = 0.8;

  // x, x − μ and (x − μ)² for the six faces of a die.
  function dieTable(el) {
    const xs = range(1, 6);
    el.appendChild(h('div', { class: 'table-scroll' }, SL.ui.statTable(['x'].concat(xs.map(String)), [
      ['x − μ'].concat(xs.map((x) => num(x - DIE.mu, 1))),
      ['(x − μ)²'].concat(xs.map((x) => num((x - DIE.mu) * (x - DIE.mu), 2)))
    ])));
  }

  function fillsChart(el) {
    drawPmf(chartBox(el), [{ xs: FILLS.xs, ps: FILLS.ps, cls: 'c-emp' }], { x: [-0.7, 2.7], top: 0.6, xTicks: [0, 1, 2], xLabel: L('Fills pro Minute', 'Fills per minute'), height: 160 })
      .vline(FILL_M.mu, { cls: 'c-alt', label: 'μ = ' + num(FILL_M.mu, 1) });
  }

  // Y = aX + b for a die roll X, with sliders for a and b; the bar shows E[Y] ± σ.
  function scaleShift(el) {
    let a = 1;
    let b = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    el.append(h('div', { class: 'controls' },
      SL.ui.slider({ label: L('Faktor a', 'Factor a'), min: -2, max: 3, step: 1, value: a, format: String, onInput: (v) => { a = v; draw(); } }).el,
      SL.ui.slider({ label: L('Verschiebung b', 'Shift b'), min: -6, max: 6, step: 1, value: b, format: (v) => (v > 0 ? '+' : '') + v, onInput: (v) => { b = v; draw(); } }).el),
    box,
    SL.ui.legend([{ cls: 'c-muted', label: L('Wurf X', 'Roll X') }, { cls: 'c-emp', label: 'Y = aX + b' }, { cls: 'c-theory', label: 'E[Y] ± σ' }]),
    stats);

    function draw() {
      clear(box);
      const ys = {};
      range(1, 6).forEach((x) => {
        const y = a * x + b;
        ys[y] = (ys[y] || 0) + 1 / 6;
      });
      const top = a === 0 ? 1.1 : 0.3;
      const chart = SL.Chart(box, { x: [-20, 26], y: [0, top], height: 180, xTicks: [-20, -10, 0, 10, 20], yFormat: (v) => pct(v, 0) });
      chart.bars(range(1, 6).map((x) => ({ x, y: 1 / 6 })), { cls: 'c-muted', width: 0.9 });
      chart.bars(Object.keys(ys).map((y) => ({ x: Number(y), y: ys[y] })), { cls: 'c-emp', width: 0.9 });
      const mu = a * DIE.mu + b;
      const sd = Math.abs(a) * DIE.sd;
      chart.vline(mu, { cls: 'c-theory' });
      if (sd > 0) chart.segments([{ x1: mu - sd, x2: mu + sd, y: top * 0.9, cls: 'c-theory' }]);
      stats.textContent = 'Var(X) = ' + num(DIE.v, 2) + '; E[Y] = ' + num(mu, 2) + '; Var(Y) = ' + num(a * a * DIE.v, 2) + '; σ(Y) = ' + num(sd, 2);
    }
    draw();
  }

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'w5-varianz',
    area: AREA,
    level: 5,
    order: 2,
    title: L('Varianz berechnen', 'Computing variance'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Ein fairer Würfel hat den Erwartungswert 3,5. Wie weit liegt ein Wurf <strong>typischerweise</strong> von 3,5 entfernt? Schätze.</p>',
          '<p>A fair die has expected value 3.5. How far from 3.5 does a roll <strong>typically</strong> land? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 3, step: 0.1, value: 1, format: (v) => num(v, 1) },
        feedback: (v) => L('Deine Schätzung: <strong>' + num(v, 1) + '</strong>. Am Ende der Lektion kennst du das übliche Maß dafür, die Standardabweichung, und kannst vergleichen.',
          'Your estimate: <strong>' + num(v, 1) + '</strong>. By the end of the lesson you’ll know the standard measure for this, the standard deviation, and can compare.')
      },
      {
        type: 'choice',
        body: L('<p>Die Würfe 1 und 6 weichen um 2,5 von 3,5 ab, die Würfe 3 und 4 nur um 0,5. Welche tragen mehr zur Varianz bei?</p>',
          '<p>The rolls 1 and 6 deviate from 3.5 by 2.5, the rolls 3 and 4 only by 0.5. Which contribute more to the variance?</p>'),
        options: [
          { value: 'outer', label: L('1 und 6 – sogar viel mehr', '1 and 6 – far more, in fact') },
          { value: 'equal', label: L('Alle gleich viel – jeder Wurf hat Wahrscheinlichkeit ⅙', 'All the same – each roll has probability ⅙'), why: L('Die Gewichte sind gleich, die quadrierten Abweichungen aber nicht.', 'The weights are equal, but the squared deviations are not.') },
          { value: 'inner', label: L('3 und 4 – sie liegen näher am Erwartungswert', '3 and 4 – they are closer to the expected value'), why: L('Nah am Erwartungswert heißt kleine Abweichung – also kleiner Beitrag.', 'Close to the expected value means a small deviation – hence a small contribution.') }
        ],
        answer: 'outer',
        explain: L(T`<p>\(2{,}5^2 = 6{,}25\) gegen \(0{,}5^2 = 0{,}25\): Ein Wurf am Rand trägt 25-mal so viel bei wie einer in der Mitte. Das Quadrieren betont große Abweichungen.</p>`,
          T`<p>\(2.5^2 = 6.25\) against \(0.5^2 = 0.25\): a roll at the edge contributes 25 times as much as one in the middle. Squaring emphasises large deviations.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Die Tabelle listet für jeden Wurf die Abweichung und ihr Quadrat. Jeder Wurf hat Wahrscheinlichkeit ⅙. Wie groß ist die Varianz eines Würfelwurfs?</p>',
          '<p>The table lists the deviation and its square for every roll. Each roll has probability ⅙. What is the variance of one roll of a die?</p>'),
        widget: dieTable,
        answer: DIE.v,
        answerText: L('17,5/6 ≈ ', '17.5/6 ≈ ') + num(DIE.v, 3),
        percentHint: false,
        mistakes: [
          { value: 17.5, message: L('Das ist die Summe der Quadrate. Gewichte jedes Quadrat mit ⅙.', 'That is the sum of the squares. Weight each square by ⅙.') },
          { value: DIE_ABS, message: L('Das ist der mittlere Abstand. Die Varianz mittelt die Quadrate.', 'That is the average distance. The variance averages the squares.') },
          { value: 0, message: L('Das ist die mittlere Abweichung mit Vorzeichen – sie ist immer 0.', 'That is the average deviation with signs – it is always 0.') }
        ],
        explain: L(T`<p>\(\tfrac16(6{,}25 + 2{,}25 + 0{,}25 + 0{,}25 + 2{,}25 + 6{,}25) = \tfrac{17{,}5}{6} \approx ${tex(DIE.v, 3)}\).</p>`,
          T`<p>\(\tfrac16(6.25 + 2.25 + 0.25 + 0.25 + 2.25 + 6.25) = \tfrac{17.5}{6} \approx ${tex(DIE.v, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Es gibt einen kürzeren Weg ohne die Abweichungen. Dafür brauchst du \(E[X^2]\), den Erwartungswert der <em>quadrierten</em> Augenzahl. Wie groß ist \(E[X^2]\) beim Würfel?</p>`,
          T`<p>There is a shorter route that avoids the deviations. For it you need \(E[X^2]\), the expected value of the <em>squared</em> score. What is \(E[X^2]\) for a die?</p>`),
        answer: DIE.ex2,
        answerText: '91/6 ≈ ' + num(DIE.ex2, 2),
        percentHint: false,
        hint: L(T`\(E[X^2] = \tfrac16(1 + 4 + 9 + 16 + 25 + 36)\).`, T`\(E[X^2] = \tfrac16(1 + 4 + 9 + 16 + 25 + 36)\).`),
        mistakes: [
          { value: DIE.mu * DIE.mu, message: L('Das ist (E[X])² = 3,5²: erst gemittelt, dann quadriert. Bei E[X²] wird erst quadriert, dann gemittelt.', 'That is (E[X])² = 3.5²: averaged first, then squared. For E[X²] you square first, then average.') },
          { value: 91, message: L('Das ist die Summe der Quadrate. Gewichte jedes Quadrat mit ⅙.', 'That is the sum of the squares. Weight each square by ⅙.') },
          { value: DIE.mu, message: L('Das ist E[X]. Quadriere zuerst jede Augenzahl.', 'That is E[X]. Square every score first.') }
        ],
        scaffold: {
          body: L(T`<p>Was wird bei \(E[X^2]\) gemittelt?</p>`, T`<p>What gets averaged in \(E[X^2]\)?</p>`),
          options: [
            { value: 'sq', label: L('Die Quadrate 1, 4, 9, …, 36', 'The squares 1, 4, 9, …, 36') },
            { value: 'raw', label: L('Die Augenzahlen – danach wird quadriert', 'The scores – squared afterwards'), why: L('Das ergibt (E[X])². Bei E[X²] steht das Quadrat innen.', 'That gives (E[X])². In E[X²] the square sits inside.') },
            { value: 'dev', label: L('Die Abweichungen von 3,5', 'The deviations from 3.5'), why: L('Genau die wollen wir beim kürzeren Weg vermeiden.', 'Those are exactly what the shorter route avoids.') }
          ],
          answer: 'sq',
          explain: L('Genau: Jede Augenzahl wird quadriert, dann mit ⅙ gewichtet.', 'Exactly: square every score, then weight by ⅙.')
        },
        explain: L(T`<p>\(E[X^2] = \tfrac{91}{6} \approx ${tex(DIE.ex2, 2)}\). Achtung: Das ist nicht \(3{,}5^2 = 12{,}25\).</p>`,
          T`<p>\(E[X^2] = \tfrac{91}{6} \approx ${tex(DIE.ex2, 2)}\). Careful: that is not \(3.5^2 = 12.25\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Augenzahl \(X\) eines fairen Würfels: \(\mu = 3{,}5\) und \(E[X^2] = \tfrac{91}{6} \approx ${tex(DIE.ex2, 2)}\).`,
          T`Score \(X\) of a fair die: \(\mu = 3.5\) and \(E[X^2] = \tfrac{91}{6} \approx ${tex(DIE.ex2, 2)}\).`),
        body: L(T`<p>Der kürzere Weg lautet \[\operatorname{Var}(X) = E[X^2] - \mu^2.\] Berechne damit die Varianz des Würfels.</p>`,
          T`<p>The shorter route is \[\operatorname{Var}(X) = E[X^2] - \mu^2.\] Use it to calculate the variance of the die.</p>`),
        answer: DIE.v,
        answerText: L('91/6 − 12,25 ≈ ', '91/6 − 12.25 ≈ ') + num(DIE.v, 3),
        percentHint: false,
        mistakes: [
          { value: DIE.ex2 - DIE.mu, message: L('μ muss quadriert werden: 3,5² = 12,25.', 'μ has to be squared: 3.5² = 12.25.') },
          { value: DIE.ex2, message: L('Davon wird noch μ² = 12,25 abgezogen.', 'You still need to subtract μ² = 12.25.') }
        ],
        explain: L(T`<p>\(\tfrac{91}{6} - 12{,}25 \approx ${tex(DIE.v, 3)}\) – dasselbe wie mit der Tabelle. Warum? Ausmultiplizieren gibt \((X - \mu)^2 = X^2 - 2\mu X + \mu^2\), und mit Linearität \(E[X^2] - 2\mu \cdot \mu + \mu^2 = E[X^2] - \mu^2\).</p><p>Weil eine Varianz nie negativ ist, gilt nebenbei immer \(E[X^2] \ge (E[X])^2\).</p>`,
          T`<p>\(\tfrac{91}{6} - 12.25 \approx ${tex(DIE.v, 3)}\) – the same as with the table. Why? Expanding gives \((X - \mu)^2 = X^2 - 2\mu X + \mu^2\), and by linearity \(E[X^2] - 2\mu \cdot \mu + \mu^2 = E[X^2] - \mu^2\).</p><p>Since a variance is never negative, it also follows that always \(E[X^2] \ge (E[X])^2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Market Maker zählt die Fills seiner Quote in einer Minute: 0 Fills mit Wahrscheinlichkeit 0,5, 1 Fill mit 0,3 und 2 Fills mit 0,2. Es ist \(\mu = 0{,}7\). Wie groß ist die Varianz?</p>`,
          T`<p>A market maker counts the fills on his quote in one minute: 0 fills with probability 0.5, 1 fill with 0.3 and 2 fills with 0.2. Here \(\mu = 0.7\). What is the variance?</p>`),
        widget: fillsChart,
        answer: FILL_M.v,
        percentHint: false,
        mistakes: [
          { value: FILL_M.ex2, message: L('Das ist E[X²]. Ziehe noch μ² = 0,49 ab.', 'That is E[X²]. You still need to subtract μ² = 0.49.') },
          { value: FILL_M.ex2 - FILL_M.mu, message: L('μ muss quadriert werden: 0,7² = 0,49.', 'μ has to be squared: 0.7² = 0.49.') },
          { value: FILL_M.mu, message: L('Das ist μ, der Erwartungswert.', 'That is μ, the expected value.') }
        ],
        scaffold: {
          body: L(T`<p>Zuerst \(E[X^2]\): Wie groß ist es?</p>`, T`<p>First \(E[X^2]\): what is it?</p>`),
          options: [
            { value: 'a', label: num(FILL_M.ex2, 2) },
            { value: 'b', label: num(FILL_M.mu * FILL_M.mu, 2), why: L('Das ist μ² – erst gemittelt, dann quadriert.', 'That is μ² – averaged first, then squared.') },
            { value: 'c', label: num(FILL_M.mu, 2), why: L('Das ist E[X]. Quadriere die Fill-Zahlen: 0, 1, 4.', 'That is E[X]. Square the numbers of fills: 0, 1, 4.') }
          ],
          answer: 'a',
          explain: L(T`\(0{,}5 \cdot 0 + 0{,}3 \cdot 1 + 0{,}2 \cdot 4 = 1{,}1\).`, T`\(0.5 \cdot 0 + 0.3 \cdot 1 + 0.2 \cdot 4 = 1.1\).`)
        },
        explain: L(T`<p>\(E[X^2] = 0{,}3 \cdot 1 + 0{,}2 \cdot 4 = ${tex(FILL_M.ex2)}\), also \(\operatorname{Var}(X) = ${tex(FILL_M.ex2)} - 0{,}7^2 = ${tex(FILL_M.v)}\) Fills².</p>`,
          T`<p>\(E[X^2] = 0.3 \cdot 1 + 0.2 \cdot 4 = ${tex(FILL_M.ex2)}\), so \(\operatorname{Var}(X) = ${tex(FILL_M.ex2)} - 0.7^2 = ${tex(FILL_M.v)}\) fills².</p>`)
      },
      {
        type: 'number',
        given: L(T`Varianz eines fairen Würfelwurfs: \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE.v, 3)}\).`,
          T`Variance of one roll of a fair die: \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE.v, 3)}\).`),
        body: L(T`<p>Die Varianz hat quadrierte Einheiten (Augen², €², Fills²). Darum zieht man oft die Wurzel: \(\sigma = \sqrt{\operatorname{Var}(X)}\) heißt <strong>Standardabweichung</strong> und hat wieder die Einheit von \(X\). Wie groß ist sie beim Würfel?</p>`,
          T`<p>The variance has squared units (points², €², fills²). That is why we often take the square root: \(\sigma = \sqrt{\operatorname{Var}(X)}\) is called the <strong>standard deviation</strong> and has the unit of \(X\) again. What is it for the die?</p>`),
        answer: DIE.sd,
        percentHint: false,
        mistakes: [
          { value: DIE.v, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. You still need the square root.') },
          { value: DIE.v / 2, message: L('Halbieren ist nicht Wurzelziehen.', 'Halving is not taking the square root.') },
          { value: DIE.v * DIE.v, message: L('Wurzel, nicht Quadrat.', 'Square root, not square.') }
        ],
        explain: L(T`<p>\(\sigma = \sqrt{${tex(DIE.v, 3)}} \approx ${tex(DIE.sd, 2)}\). Vergleiche mit deiner Schätzung vom Anfang: Ein Wurf liegt typischerweise etwa 1,7 von 3,5 entfernt. (Der mittlere Abstand ist \(${tex(DIE_ABS)}\) – ähnlich, aber nicht gleich.)</p>`,
          T`<p>\(\sigma = \sqrt{${tex(DIE.v, 3)}} \approx ${tex(DIE.sd, 2)}\). Compare with your estimate from the start: a roll typically lands about 1.7 away from 3.5. (The average distance is \(${tex(DIE_ABS)}\) – similar, but not the same.)</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Was passiert mit der Streuung, wenn man alle Werte verschiebt oder streckt? Die Regler machen aus dem Wurf \(X\) die neue Größe \(Y = aX + b\). Stell \(a = 1\) und \(b = +5\) ein: Jeder Wert steigt um 5. Wie ändert sich die Varianz?</p>`,
          T`<p>What happens to the spread if you shift or stretch all values? The sliders turn the roll \(X\) into the new quantity \(Y = aX + b\). Set \(a = 1\) and \(b = +5\): every value goes up by 5. How does the variance change?</p>`),
        widget: scaleShift,
        options: [
          { value: 'plus5', label: L('Sie steigt um 5', 'It goes up by 5'), why: L('Alle Werte rücken um 5 – der Erwartungswert auch. Die Abweichungen bleiben gleich.', 'All values move by 5 – and so does the expected value. The deviations stay the same.') },
          { value: 'plus25', label: L('Sie steigt um 25', 'It goes up by 25'), why: L('Quadriert werden die Abweichungen, und die ändern sich durch das Verschieben nicht.', 'It is the deviations that get squared, and shifting does not change them.') },
          { value: 'same', label: L('Sie bleibt gleich', 'It stays the same') }
        ],
        answer: 'same',
        explain: L(T`<p>\(\operatorname{Var}(X + b) = \operatorname{Var}(X)\): Eine Verschiebung bewegt die Werte <em>und</em> den Erwartungswert, die Abweichungen ändern sich nicht. Ein fester Bonus von 5 € macht ein Spiel nicht riskanter.</p>`,
          T`<p>\(\operatorname{Var}(X + b) = \operatorname{Var}(X)\): a shift moves the values <em>and</em> the expected value; the deviations do not change. A fixed bonus of €5 does not make a game riskier.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Jetzt \(b = 0\) und \(a = -2\): Jeder Wert wird verdoppelt und sein Vorzeichen umgedreht. Mit welchem Faktor ändert sich die Varianz?</p>`,
          T`<p>Now \(b = 0\) and \(a = -2\): every value is doubled and its sign flipped. By what factor does the variance change?</p>`),
        widget: scaleShift,
        options: [
          { value: -2, label: T`\(-2\)`, why: L('Eine Varianz ist nie negativ – die Abweichungen werden ja quadriert.', 'A variance is never negative – the deviations get squared, after all.') },
          { value: 2, label: T`\(2\)`, why: L('Die Abweichungen verdoppeln sich, ihre Quadrate vervierfachen sich.', 'The deviations double, their squares quadruple.') },
          { value: 4, label: T`\(4\)` },
          { value: -4, label: T`\(-4\)`, why: L('Eine Varianz ist nie negativ.', 'A variance is never negative.') }
        ],
        answer: 4,
        layout: 'grid',
        explain: L(T`<p>Jede Abweichung wird mit \(-2\) multipliziert, ihr Quadrat mit \((-2)^2 = 4\). Zusammen mit der Verschiebung gilt \[\operatorname{Var}(aX + b) = a^2 \operatorname{Var}(X), \qquad \sigma_{aX+b} = |a|\,\sigma_X.\]</p>`,
          T`<p>Every deviation is multiplied by \(-2\), its square by \((-2)^2 = 4\). Together with the shift, \[\operatorname{Var}(aX + b) = a^2 \operatorname{Var}(X), \qquad \sigma_{aX+b} = |a|\,\sigma_X.\]</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Würfelspiel zahlt \(Y = 10X - 20\) Euro, wobei \(X\) die Augenzahl ist, mit \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE.v, 3)}\). Wie groß ist \(\operatorname{Var}(Y)\)?</p>`,
          T`<p>A dice game pays \(Y = 10X - 20\) euros, where \(X\) is the score, with \(\operatorname{Var}(X) = \tfrac{35}{12} \approx ${tex(DIE.v, 3)}\). What is \(\operatorname{Var}(Y)\)?</p>`),
        answer: 100 * DIE.v,
        answerText: '100 · 35/12 ≈ ' + num(100 * DIE.v, 1),
        percentHint: false,
        mistakes: [
          { value: 10 * DIE.v, message: L('Der Faktor 10 geht quadriert ein: 10² = 100.', 'The factor 10 enters squared: 10² = 100.') },
          { value: 100 * DIE.v - 20, message: L('Die Verschiebung −20 ändert die Varianz nicht.', 'The shift −20 does not change the variance.') },
          { value: 10 * DIE.v - 20, message: L('Die −20 verschiebt nur, und der Faktor 10 geht quadriert ein.', 'The −20 only shifts, and the factor 10 enters squared.') }
        ],
        scaffold: {
          body: L(T`<p>Welcher Teil von \(Y = 10X - 20\) verändert die Varianz?</p>`, T`<p>Which part of \(Y = 10X - 20\) changes the variance?</p>`),
          options: [
            { value: 'a', label: L('Nur der Faktor 10', 'Only the factor 10') },
            { value: 'b', label: L('Nur die −20', 'Only the −20'), why: L('Verschieben ändert keine Abweichung.', 'Shifting changes no deviation.') },
            { value: 'c', label: L('Beide', 'Both'), why: L('Die −20 verschiebt nur – sie ändert keine Abweichung.', 'The −20 only shifts – it changes no deviation.') }
          ],
          answer: 'a',
          explain: L('Genau – und zwar mit 10².', 'Exactly – and it enters as 10².')
        },
        explain: L(T`<p>\(10^2 \cdot \tfrac{35}{12} \approx ${tex(100 * DIE.v, 1)}\) €². Die Standardabweichung ist \(10 \cdot ${tex(DIE.sd, 3)} \approx ${tex(10 * DIE.sd, 1)}\) €.</p>`,
          T`<p>\(10^2 \cdot \tfrac{35}{12} \approx ${tex(100 * DIE.v, 1)}\) €². The standard deviation is \(10 \cdot ${tex(DIE.sd, 3)} \approx ${tex(10 * DIE.sd, 1)}\) euros.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(X\) nimmt die Werte 0, 1 und 4 an, mit den Wahrscheinlichkeiten 0,2, 0,5 und 0,3. Wie groß ist \(\operatorname{Var}(X)\)?</p>`,
          T`<p>\(X\) takes the values 0, 1 and 4 with probabilities 0.2, 0.5 and 0.3. What is \(\operatorname{Var}(X)\)?</p>`),
        answer: NH2.v,
        percentHint: false,
        mistakes: [
          { value: NH2.ex2, message: L('Das ist E[X²]. Ziehe noch μ² ab.', 'That is E[X²]. You still need to subtract μ².') },
          { value: NH2.mu, message: L('Das ist μ, der Erwartungswert.', 'That is μ, the expected value.') },
          { value: NH2.ex2 - NH2.mu, message: L('μ muss quadriert werden.', 'μ has to be squared.') }
        ],
        explain: L(T`<p>\(\mu = 0{,}5 \cdot 1 + 0{,}3 \cdot 4 = ${tex(NH2.mu)}\), \(E[X^2] = 0{,}5 \cdot 1 + 0{,}3 \cdot 16 = ${tex(NH2.ex2)}\), also \(\operatorname{Var}(X) = ${tex(NH2.ex2)} - ${tex(NH2.mu)}^2 = ${tex(NH2.v)}\).</p>`,
          T`<p>\(\mu = 0.5 \cdot 1 + 0.3 \cdot 4 = ${tex(NH2.mu)}\), \(E[X^2] = 0.5 \cdot 1 + 0.3 \cdot 16 = ${tex(NH2.ex2)}\), so \(\operatorname{Var}(X) = ${tex(NH2.ex2)} - ${tex(NH2.mu)}^2 = ${tex(NH2.v)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Anzahl \(X\) der Fills pro Minute hat die Standardabweichung 0,8. Jeder Fill bringt 3 Ticks, pro Minute fällt 1 Tick Gebühr an: Der Gewinn ist \(G = 3X - 1\). Wie groß ist die Standardabweichung von \(G\)?</p>`,
          T`<p>The number \(X\) of fills per minute has standard deviation 0.8. Each fill brings 3 ticks, and a fee of 1 tick is due per minute: the profit is \(G = 3X - 1\). What is the standard deviation of \(G\)?</p>`),
        answer: 3 * SD_FILLS,
        percentHint: false,
        mistakes: [
          { value: 3 * SD_FILLS - 1, message: L('Die Gebühr verschiebt nur – sie ändert die Streuung nicht.', 'The fee only shifts – it does not change the spread.') },
          { value: 9 * SD_FILLS, message: L('Mit a² skaliert die Varianz; die Standardabweichung skaliert nur mit |a|.', 'The variance scales with a²; the standard deviation only with |a|.') },
          { value: 9 * SD_FILLS * SD_FILLS, message: L('Das ist die Varianz von G. Gefragt ist die Standardabweichung.', 'That is the variance of G. The question asks for the standard deviation.') }
        ],
        explain: L(T`<p>\(\sigma_G = |3| \cdot 0{,}8 = ${tex(3 * SD_FILLS)}\) Ticks. Die Varianz wäre \(9 \cdot 0{,}64 = ${tex(9 * SD_FILLS * SD_FILLS)}\) Ticks².</p>`,
          T`<p>\(\sigma_G = |3| \cdot 0.8 = ${tex(3 * SD_FILLS)}\) ticks. The variance would be \(9 \cdot 0.64 = ${tex(9 * SD_FILLS * SD_FILLS)}\) ticks².</p>`)
      }
    ]
  });

  // ---------- Lesson 3 data and widgets ----------

  const P_HIT = 0.3;
  const SEQ_100 = P_HIT * (1 - P_HIT) * (1 - P_HIT);
  const ONE_OF_3 = choose(3, 1) * SEQ_100;
  const HOOK_P = binomP(3, 10, P_HIT);
  const NH3_P = binomP(2, 5, 0.4);
  const NH3_V = 40 * 0.25 * 0.75;

  // Binomial distribution with sliders for n and p; checks the variance from the bars against np(1 − p).
  function binomialExplorer(el) {
    let n = 10;
    let p = P_HIT;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    el.append(h('div', { class: 'controls' },
      SL.ui.slider({ label: L('Anzahl Orders n', 'Number of orders n'), min: 1, max: 40, step: 1, value: n, format: String, onInput: (v) => { n = v; draw(); } }).el,
      SL.ui.slider({ label: L('Trefferwahrscheinlichkeit p', 'Hit probability p'), min: 0.05, max: 0.95, step: 0.05, value: p, format: (v) => num(v, 2), onInput: (v) => { p = v; draw(); } }).el),
    box, stats);

    function draw() {
      const ks = range(0, n);
      const ps = ks.map((k) => S.binomialPmf(k, n, p));
      const m = moments(ks, ps);
      drawPmf(box, [{ xs: ks, ps, cls: 'c-emp' }], { x: [-0.7, n + 0.7], xLabel: L('Anzahl Fills k', 'Number of fills k'), height: 190, width: 0.8 })
        .vline(n * p, { cls: 'c-theory', label: 'n·p' });
      stats.textContent = L('E[X] = n·p = ' + num(n * p, 2) + '; Varianz aus den Balken: ' + num(m.v, 3) + '; n·p·(1 − p) = ' + num(n * p * (1 - p), 3),
        'E[X] = n·p = ' + num(n * p, 2) + '; variance from the bars: ' + num(m.v, 3) + '; n·p·(1 − p) = ' + num(n * p * (1 - p), 3));
    }
    draw();
  }

  // ---------- Lesson 3 ----------

  SL.registerCardLesson({
    id: 'w5-binomial',
    area: AREA,
    level: 5,
    order: 3,
    title: L('Bernoulli und Binomial', 'Bernoulli and binomial'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Jede der nächsten 10 Marktorders trifft deine Quote mit Wahrscheinlichkeit 0,3 – unabhängig voneinander. Im Mittel erwartest du also 3 Fills. Wie wahrscheinlich sind <strong>genau 3</strong> Fills?</p>',
          '<p>Each of the next 10 market orders hits your quote with probability 0.3 – independently of each other. So on average you expect 3 fills. How likely are <strong>exactly 3</strong> fills?</p>'),
        options: [
          { value: 'low', label: L('Etwa 10 %', 'About 10%'), why: L('Vorsichtig geschätzt. In dieser Lektion rechnest du es genau aus.', 'A cautious guess. In this lesson you’ll work it out exactly.') },
          { value: 'mid', label: L('Etwa 27 %', 'About 27%'), why: L('Ein guter Riecher – am Ende der Lektion kannst du es begründen.', 'Good instinct – by the end of the lesson you’ll be able to justify it.') },
          { value: 'half', label: L('Etwa 50 %', 'About 50%'), why: L('Viele denken: Der Erwartungswert ist doch das Typische. Wir prüfen das.', 'Many think: the expected value is surely the typical outcome. We’ll check that.') },
          { value: 'high', label: L('Über 80 %', 'Over 80%'), why: L('3 ist der Erwartungswert – aber trifft er auch oft genau ein? Wir rechnen nach.', '3 is the expected value – but does it often come out exactly? We’ll work it out.') }
        ],
        layout: 'grid',
        explain: L('<p>Dafür brauchst du die <strong>Binomialverteilung</strong>. Wir bauen sie aus einzelnen Orders auf.</p>', '<p>For this you need the <strong>binomial distribution</strong>. We’ll build it up from single orders.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Zuerst eine einzige Order. Sei \(X = 1\), wenn sie deine Quote trifft (Wahrscheinlichkeit 0,3), sonst \(X = 0\). Wie groß ist \(E[X]\)?</p>`,
          T`<p>First a single order. Let \(X = 1\) if it hits your quote (probability 0.3), otherwise \(X = 0\). What is \(E[X]\)?</p>`),
        answer: P_HIT,
        mistakes: [
          { value: 1 - P_HIT, message: L('Das ist die Wahrscheinlichkeit für X = 0.', 'That is the probability of X = 0.') },
          { value: 0.5, message: L('Die beiden Werte 0 und 1 sind nicht gleich wahrscheinlich.', 'The two values 0 and 1 are not equally likely.') }
        ],
        explain: L(T`<p>\(E[X] = 0 \cdot 0{,}7 + 1 \cdot 0{,}3 = 0{,}3\). Eine Zufallsvariable mit nur den Werten 0 und 1 heißt <strong>Bernoulli-verteilt</strong> mit Parameter \(p\) – ein Indikator wie in Level 4, mit \(E[X] = p\).</p>`,
          T`<p>\(E[X] = 0 \cdot 0.7 + 1 \cdot 0.3 = 0.3\). A random variable with only the values 0 and 1 is called <strong>Bernoulli</strong> with parameter \(p\) – an indicator as in level 4, with \(E[X] = p\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Eine Order trifft deine Quote mit Wahrscheinlichkeit 0,3: \(X = 1\) bei einem Treffer, sonst \(X = 0\); \(E[X] = 0{,}3\).`,
          T`An order hits your quote with probability 0.3: \(X = 1\) for a hit, otherwise \(X = 0\); \(E[X] = 0.3\).`),
        body: L(T`<p>Wie groß ist die Varianz dieser Bernoulli-Variable? Nutze \(\operatorname{Var}(X) = E[X^2] - \mu^2\).</p>`,
          T`<p>What is the variance of this Bernoulli variable? Use \(\operatorname{Var}(X) = E[X^2] - \mu^2\).</p>`),
        answer: P_HIT * (1 - P_HIT),
        percentHint: false,
        hint: L(T`\(0^2 = 0\) und \(1^2 = 1\) – also ist \(X^2 = X\).`, T`\(0^2 = 0\) and \(1^2 = 1\) – so \(X^2 = X\).`),
        mistakes: [
          { value: P_HIT, message: L('Das ist E[X²] = E[X]. Ziehe noch μ² = 0,09 ab.', 'That is E[X²] = E[X]. You still need to subtract μ² = 0.09.') },
          { value: P_HIT * P_HIT, message: L('Das ist μ². Gesucht ist E[X²] − μ².', 'That is μ². You need E[X²] − μ².') }
        ],
        scaffold: {
          body: L(T`<p>Welche Werte nimmt \(X^2\) an?</p>`, T`<p>Which values does \(X^2\) take?</p>`),
          options: [
            { value: 'same', label: L(T`\(X^2 = X\): 0 bleibt 0, 1 bleibt 1`, T`\(X^2 = X\): 0 stays 0, 1 stays 1`) },
            { value: 'one', label: L(T`\(X^2\) ist immer 1`, T`\(X^2\) is always 1`), why: T`\(0^2 = 0\).` },
            { value: 'double', label: T`\(X^2 = 2X\)`, why: L(T`Bei \(X = 1\) wäre das 2, aber \(1^2 = 1\).`, T`At \(X = 1\) that would be 2, but \(1^2 = 1\).`) }
          ],
          answer: 'same',
          explain: L(T`Also ist \(E[X^2] = E[X] = 0{,}3\).`, T`So \(E[X^2] = E[X] = 0.3\).`)
        },
        explain: L(T`<p>\(E[X^2] = E[X] = 0{,}3\), also \(\operatorname{Var}(X) = 0{,}3 - 0{,}3^2 = ${tex(P_HIT * (1 - P_HIT))}\). Allgemein gilt für eine Bernoulli-Variable \[\operatorname{Var}(X) = p\,(1-p).\]</p>`,
          T`<p>\(E[X^2] = E[X] = 0.3\), so \(\operatorname{Var}(X) = 0.3 - 0.3^2 = ${tex(P_HIT * (1 - P_HIT))}\). In general, a Bernoulli variable has \[\operatorname{Var}(X) = p\,(1-p).\]</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Für welches \(p\) ist eine Bernoulli-Variable am unberechenbarsten – hat also die größte Varianz \(p(1-p)\)?</p>`,
          T`<p>For which \(p\) is a Bernoulli variable most unpredictable – i.e. has the largest variance \(p(1-p)\)?</p>`),
        options: [
          { value: 'low', label: L(T`\(p = 0{,}1\)`, T`\(p = 0.1\)`), why: L(T`Dann ist \(X\) fast immer 0 – kaum Überraschung: \(0{,}1 \cdot 0{,}9 = 0{,}09\).`, T`Then \(X\) is almost always 0 – hardly a surprise: \(0.1 \cdot 0.9 = 0.09\).`) },
          { value: 'half', label: L(T`\(p = 0{,}5\)`, T`\(p = 0.5\)`) },
          { value: 'high', label: L(T`\(p = 0{,}9\)`, T`\(p = 0.9\)`), why: L(T`Dann ist \(X\) fast immer 1: \(0{,}9 \cdot 0{,}1 = 0{,}09\).`, T`Then \(X\) is almost always 1: \(0.9 \cdot 0.1 = 0.09\).`) }
        ],
        answer: 'half',
        layout: 'grid',
        explain: L(T`<p>\(0{,}5 \cdot 0{,}5 = 0{,}25\) ist das Maximum. Bei \(p = 0{,}5\) ist der Ausgang am offensten; nahe 0 oder 1 ist er fast sicher.</p>`,
          T`<p>\(0.5 \cdot 0.5 = 0.25\) is the maximum. At \(p = 0.5\) the outcome is most open; near 0 or 1 it is almost certain.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Jetzt drei Orders, unabhängig voneinander, jede trifft mit Wahrscheinlichkeit 0,3. Wie wahrscheinlich ist genau die Folge <strong>Treffer, kein Treffer, kein Treffer</strong>?</p><p>', '<p>Now three orders, independent of each other, each hits with probability 0.3. How likely is exactly the sequence <strong>hit, no hit, no hit</strong>?</p><p>') + hitSeq('100') + '</p>',
        answer: SEQ_100,
        answerText: L('0,3 · 0,7 · 0,7 = ', '0.3 · 0.7 · 0.7 = ') + num(SEQ_100, 3),
        hint: L('Unabhängige Ereignisse: Wahrscheinlichkeiten multiplizieren (Level 2).', 'Independent events: multiply the probabilities (level 2).'),
        mistakes: [
          { value: Math.pow(P_HIT, 3), message: L('Nur die erste Order trifft. Die beiden anderen treffen nicht – jeweils mit Wahrscheinlichkeit 0,7.', 'Only the first order hits. The other two do not – each with probability 0.7.') },
          { value: P_HIT, message: L('Auch die beiden Fehlschläge haben ihre Wahrscheinlichkeit: mal 0,7 mal 0,7.', 'The two misses have their probability too: times 0.7 times 0.7.') }
        ],
        explain: L(T`<p>Unabhängig heißt multiplizieren: \(0{,}3 \cdot 0{,}7 \cdot 0{,}7 = ${tex(SEQ_100)}\).</p>`, T`<p>Independent means multiply: \(0.3 \cdot 0.7 \cdot 0.7 = ${tex(SEQ_100)}\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie viele Treffer-Folgen aus 3 Orders enthalten <strong>genau einen</strong> Treffer?</p>', '<p>How many hit sequences of 3 orders contain <strong>exactly one</strong> hit?</p>'),
        answer: choose(3, 1),
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 1, message: L('Der Treffer kann bei der ersten, zweiten oder dritten Order kommen.', 'The hit can come with the first, second or third order.') },
          { value: 8, message: L('8 sind alle Folgen. Nur ein Teil davon hat genau einen Treffer.', '8 is all the sequences. Only some of them have exactly one hit.') }
        ],
        explain: '<p>' + ['100', '010', '001'].map(hitSeq).join('; &nbsp;') + '</p>' +
          L(T`<p>\(\binom{3}{1} = 3\) – wie die Münzfolgen mit genau einmal Kopf aus Werkzeuge 6: Man wählt die Stelle des Treffers.</p>`,
            T`<p>\(\binom{3}{1} = 3\) – like the coin sequences with exactly one head from Toolkit level 6: you choose the position of the hit.</p>`)
      },
      {
        type: 'number',
        given: L('Drei unabhängige Orders, jede trifft deine Quote mit Wahrscheinlichkeit 0,3; die Folgen mit genau einem Treffer sind ',
          'Three independent orders, each hitting your quote with probability 0.3; the sequences with exactly one hit are ') +
          hitSeq('100') + ', ' + hitSeq('010') + L(' und ', ' and ') + hitSeq('001') + '.',
        body: L(T`<p>Jede dieser drei Folgen hat dieselbe Wahrscheinlichkeit \(${tex(SEQ_100)}\) – es sind dieselben Faktoren in anderer Reihenfolge. Wie wahrscheinlich ist <strong>genau ein</strong> Treffer bei 3 Orders?</p>`,
          T`<p>Each of these three sequences has the same probability \(${tex(SEQ_100)}\) – the same factors in a different order. How likely is <strong>exactly one</strong> hit among 3 orders?</p>`),
        answer: ONE_OF_3,
        answerText: L('3 · 0,147 = ', '3 · 0.147 = ') + num(ONE_OF_3, 3),
        mistakes: [
          { value: SEQ_100, message: L('Das ist nur eine der drei Folgen.', 'That is only one of the three sequences.') },
          { value: 0.25, message: L('0, 1, 2 oder 3 Treffer sind nicht gleich wahrscheinlich.', '0, 1, 2 or 3 hits are not equally likely.') }
        ],
        explain: L(T`<p>\(3 \cdot ${tex(SEQ_100)} = ${tex(ONE_OF_3)}\). Allgemein gilt für die Anzahl \(X\) der Treffer bei \(n\) unabhängigen Versuchen mit Trefferwahrscheinlichkeit \(p\): \[P(X = k) = \binom{n}{k}\, p^k (1-p)^{n-k}.\] Das ist die <strong>Binomialverteilung</strong>: \(\binom{n}{k}\) zählt die Folgen, \(p^k (1-p)^{n-k}\) ist die Wahrscheinlichkeit jeder einzelnen.</p>`,
          T`<p>\(3 \cdot ${tex(SEQ_100)} = ${tex(ONE_OF_3)}\). In general, the number \(X\) of hits in \(n\) independent trials with hit probability \(p\) has \[P(X = k) = \binom{n}{k}\, p^k (1-p)^{n-k}.\] This is the <strong>binomial distribution</strong>: \(\binom{n}{k}\) counts the sequences, \(p^k (1-p)^{n-k}\) is the probability of each one.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Zurück zur Frage vom Anfang: 10 Orders, \(p = 0{,}3\). Wie wahrscheinlich sind genau 3 Fills? Es ist \(\binom{10}{3} = ${choose(10, 3)}\).</p>`,
          T`<p>Back to the question from the start: 10 orders, \(p = 0.3\). How likely are exactly 3 fills? Note that \(\binom{10}{3} = ${choose(10, 3)}\).</p>`),
        answer: HOOK_P,
        mistakes: [
          { value: Math.pow(0.3, 3) * Math.pow(0.7, 7), message: L('Das ist eine einzelne Folge. Es gibt 120 davon.', 'That is one single sequence. There are 120 of them.') },
          { value: 120 * Math.pow(0.3, 3), message: L('Es fehlt der Faktor 0,7⁷: Die anderen 7 Orders treffen nicht.', 'The factor 0.7⁷ is missing: the other 7 orders do not hit.') },
          { value: P_HIT, message: L('Das ist die Trefferwahrscheinlichkeit einer einzelnen Order.', 'That is the hit probability of a single order.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 10 Orders treffen bei genau 3 Fills <em>nicht</em>?</p>', '<p>With exactly 3 fills, how many of the 10 orders do <em>not</em> hit?</p>'),
          options: [
            { value: 7, label: '7' },
            { value: 3, label: '3', why: L('Das sind die Treffer.', 'Those are the hits.') },
            { value: 10, label: '10', why: L('Von den 10 Orders treffen 3 – nur der Rest trifft nicht.', 'Of the 10 orders, 3 hit – only the rest do not.') }
          ],
          answer: 7,
          explain: L(T`Also kommt der Faktor \(0{,}7^7\) dazu.`, T`So the factor \(0.7^7\) comes in.`)
        },
        explain: L(T`<p>\(${choose(10, 3)} \cdot 0{,}3^3 \cdot 0{,}7^7 \approx ${tex(HOOK_P, 3)}\) – etwa 27 %. Vergleiche mit deinem Tipp: Der Erwartungswert 3 ist hier zwar der wahrscheinlichste Wert, aber in fast drei von vier Fällen kommt etwas anderes heraus.</p>`,
          T`<p>\(${choose(10, 3)} \cdot 0.3^3 \cdot 0.7^7 \approx ${tex(HOOK_P, 3)}\) – about 27%. Compare with your guess: here the expected value 3 is the most likely value, yet in almost three out of four cases something else comes out.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das Diagramm zeigt die Binomialverteilung. Verändere \(n\) und \(p\). Wo liegt der höchste Balken ungefähr?</p>`,
          T`<p>The chart shows the binomial distribution. Change \(n\) and \(p\). Roughly where is the tallest bar?</p>`),
        widget: binomialExplorer,
        options: [
          { value: 'np', label: L(T`In der Nähe von \(n \cdot p\)`, T`Close to \(n \cdot p\)`) },
          { value: 'half', label: L(T`Immer bei \(n/2\)`, T`Always at \(n/2\)`), why: L(T`Stell \(p = 0{,}2\) ein: Der Gipfel wandert nach links.`, T`Set \(p = 0.2\): the peak moves to the left.`) },
          { value: 'end', label: L(T`Ganz rechts bei \(k = n\)`, T`Far right at \(k = n\)`), why: L('Dass alle Orders treffen, ist meist sehr unwahrscheinlich – außer p liegt nahe 1.', 'All orders hitting is usually very unlikely – unless p is close to 1.') }
        ],
        answer: 'np',
        explain: L(T`<p>Der Gipfel liegt nahe \(np\), dem Erwartungswert (gestrichelt). Denn \(X = X_1 + \dots + X_n\) ist eine Summe von Bernoulli-Indikatoren, und mit Linearität gilt \[E[X] = n\,p.\] Unter dem Diagramm steht außerdem die Varianz, direkt aus den Balken berechnet – vergleiche sie mit \(n\,p\,(1-p)\).</p>`,
          T`<p>The peak is close to \(np\), the expected value (dashed). Because \(X = X_1 + \dots + X_n\) is a sum of Bernoulli indicators, linearity gives \[E[X] = n\,p.\] Below the chart you also see the variance, calculated directly from the bars – compare it with \(n\,p\,(1-p)\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Varianz aus den Balken stimmt immer mit \(n\,p\,(1-p)\) überein: Die Varianzen \(p(1-p)\) der einzelnen Orders addieren sich, weil die Orders unabhängig sind (warum, zeigt Level 7). \[\operatorname{Var}(X) = n\,p\,(1-p).\] Wie groß ist die Varianz der Fills bei \(n = 50\) Orders mit \(p = 0{,}2\)?</p>`,
          T`<p>The variance from the bars always matches \(n\,p\,(1-p)\): the variances \(p(1-p)\) of the single orders add up because the orders are independent (level 7 shows why). \[\operatorname{Var}(X) = n\,p\,(1-p).\] What is the variance of the number of fills for \(n = 50\) orders with \(p = 0.2\)?</p>`),
        answer: 50 * 0.2 * 0.8,
        percentHint: false,
        mistakes: [
          { value: 50 * 0.2, message: L('Das ist der Erwartungswert np.', 'That is the expected value np.') },
          { value: 0.2 * 0.8, message: L('Das ist p(1 − p) für eine einzelne Order. Es sind 50 Orders.', 'That is p(1 − p) for a single order. There are 50 orders.') },
          { value: Math.sqrt(50 * 0.2 * 0.8), message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') }
        ],
        explain: L(T`<p>\(50 \cdot 0{,}2 \cdot 0{,}8 = ${tex(50 * 0.2 * 0.8)}\), also \(\sigma = \sqrt{8} \approx ${tex(Math.sqrt(8), 2)}\) Fills. Im Mittel 10 Fills, typischerweise etwa 3 mehr oder weniger.</p>`,
          T`<p>\(50 \cdot 0.2 \cdot 0.8 = ${tex(50 * 0.2 * 0.8)}\), so \(\sigma = \sqrt{8} \approx ${tex(Math.sqrt(8), 2)}\) fills. On average 10 fills, typically about 3 more or fewer.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>5 unabhängige Orders treffen deine Quote jeweils mit Wahrscheinlichkeit 0,4. Wie wahrscheinlich sind genau 2 Fills?</p>',
          '<p>5 independent orders each hit your quote with probability 0.4. How likely are exactly 2 fills?</p>'),
        answer: NH3_P,
        mistakes: [
          { value: 0.16 * 0.216, message: L('Das ist eine einzelne Folge. Es gibt 10 Folgen mit genau 2 Treffern.', 'That is one single sequence. There are 10 sequences with exactly 2 hits.') },
          { value: 0.4, message: L('Das ist die Trefferwahrscheinlichkeit einer Order.', 'That is the hit probability of one order.') },
          { value: 10 * 0.16, message: L('Es fehlt der Faktor 0,6³ für die drei Orders, die nicht treffen.', 'The factor 0.6³ for the three orders that miss is missing.') }
        ],
        explain: L(T`<p>\(\binom{5}{2} \cdot 0{,}4^2 \cdot 0{,}6^3 = 10 \cdot 0{,}16 \cdot 0{,}216 = ${tex(NH3_P)}\).</p>`,
          T`<p>\(\binom{5}{2} \cdot 0.4^2 \cdot 0.6^3 = 10 \cdot 0.16 \cdot 0.216 = ${tex(NH3_P)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Quote wird von jeder der nächsten 40 Orders unabhängig mit Wahrscheinlichkeit 0,25 getroffen. Wie groß ist die <strong>Standardabweichung</strong> der Anzahl der Fills?</p>',
          '<p>A quote is hit independently by each of the next 40 orders with probability 0.25. What is the <strong>standard deviation</strong> of the number of fills?</p>'),
        answer: Math.sqrt(NH3_V),
        percentHint: false,
        mistakes: [
          { value: NH3_V, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. You still need the square root.') },
          { value: 10, message: L('Das ist der Erwartungswert np.', 'That is the expected value np.') },
          { value: Math.sqrt(10), message: L('Die Varianz ist np(1 − p), nicht np.', 'The variance is np(1 − p), not np.') }
        ],
        explain: L(T`<p>\(\operatorname{Var}(X) = 40 \cdot 0{,}25 \cdot 0{,}75 = ${tex(NH3_V)}\), also \(\sigma = \sqrt{${tex(NH3_V)}} \approx ${tex(Math.sqrt(NH3_V), 2)}\) Fills.</p>`,
          T`<p>\(\operatorname{Var}(X) = 40 \cdot 0.25 \cdot 0.75 = ${tex(NH3_V)}\), so \(\sigma = \sqrt{${tex(NH3_V)}} \approx ${tex(Math.sqrt(NH3_V), 2)}\) fills.</p>`)
      }
    ]
  });

  // ---------- Lesson 4 data and widgets ----------

  const P6 = 1 / 6;
  const T2 = geomP(2, P6);
  const T4 = geomP(4, P6);
  const MORE6 = Math.pow(1 - P6, 6);
  const NH4_MEM = Math.pow(0.8, 3);

  const GEO_P = [0.05, 0.1, 1 / 6, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9];
  const pLabel = (p) => (Math.abs(p - 1 / 6) < 1e-9 ? '1/6' : num(p, 2));

  // Geometric probabilities P(T = k) with a slider for p; the dashed line marks E[T] = 1/p.
  function geometricChart(el) {
    let p = 1 / 6;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Erfolgswahrscheinlichkeit p', 'Success probability p'), min: 0, max: GEO_P.length - 1, step: 1, value: 2, format: (i) => pLabel(GEO_P[i]), onInput: (i) => { p = GEO_P[i]; draw(); } });
    el.append(s.el, box, stats);

    function draw() {
      const ks = range(1, 25);
      drawPmf(box, [{ xs: ks, ps: ks.map((k) => geomP(k, p)), cls: 'c-emp' }], { x: [0.3, 25.7], xLabel: L('Wartezeit k (Versuche)', 'Waiting time k (trials)'), height: 190, width: 0.75 })
        .vline(1 / p, { cls: 'c-theory', label: 'E[T]' });
      stats.textContent = 'P(T = 1) = p = ' + pLabel(p) + '; E[T] = 1/p = ' + num(1 / p, 2);
    }
    draw();
  }

  // Roll until the first 6, many rounds: histogram of the waiting times against P(T = k).
  function waitSim(el, api) {
    const TARGET = 500;
    const MAXK = 25;
    const counts = new Array(MAXK + 1).fill(0);
    let runs = 0;
    let total = 0;
    let longest = 0;
    let last = null;
    const lastBox = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        const faces = [];
        let f;
        do {
          f = api.rng.int(1, 6);
          faces.push(f);
        } while (f !== 6);
        runs += 1;
        total += faces.length;
        longest = Math.max(longest, faces.length);
        if (faces.length <= MAXK) counts[faces.length] += 1;
        last = faces;
      }
      draw();
      if (runs >= TARGET) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Runde', '1 round'), () => run(1)),
      SL.ui.button(L('100 Runden', '100 rounds'), () => run(100), 'btn-primary'),
      SL.ui.button(L('1000 Runden', '1000 rounds'), () => run(1000))),
    lastBox, box,
    SL.ui.legend([{ cls: 'c-emp', label: L('simuliert', 'simulated') }, { cls: 'c-theory', label: 'P(T = k)' }]),
    stats, goal);

    function draw() {
      clear(lastBox);
      if (last) {
        const shown = last.slice(-12);
        lastBox.append(h('span', { class: 'muted small' }, L('Letzte Runde: ', 'Last round: ') + (last.length > shown.length ? '… ' : '')),
          W.dice(shown, shown.map((f) => (f === 6 ? 'die-hit' : ''))),
          h('span', { class: 'sim-verdict is-hit' }, 'T = ' + last.length));
      }
      const ks = range(1, MAXK);
      const freq = ks.map((k) => (runs ? counts[k] / runs : 0));
      const top = Math.max(0.2, Math.ceil(Math.max(...freq) * 1.1 * 20) / 20);
      drawPmf(box, [{ xs: ks, ps: freq, cls: 'c-emp' }], { x: [0.3, MAXK + 0.7], top, xLabel: L('Würfe bis zur ersten 6', 'Rolls until the first 6'), height: 190, width: 0.75 })
        .dots(ks.map((k) => [k, geomP(k, P6)]), { cls: 'c-theory', r: 3 });
      stats.textContent = runs
        ? L(runs + ' Runden; durchschnittliche Wartezeit ' + num(total / runs, 2) + ' Würfe; längste Runde ' + longest + ' Würfe',
          runs + ' rounds; average waiting time ' + num(total / runs, 2) + ' rolls; longest round ' + longest + ' rolls')
        : L('Noch keine Runde.', 'No rounds yet.');
      goal.textContent = runs < TARGET
        ? L('Noch ' + (TARGET - runs) + ' Runden bis zum Ziel von ' + TARGET + '.', (TARGET - runs) + ' more rounds to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // ---------- Lesson 4 ----------

  SL.registerCardLesson({
    id: 'w5-geometrisch',
    area: AREA,
    level: 5,
    order: 4,
    title: L('Die geometrische Verteilung', 'The geometric distribution'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du würfelst so lange, bis die erste 6 fällt. Wie viele Würfe brauchst du im Mittel – den Wurf mit der 6 mitgezählt?</p>',
          '<p>You roll a die until the first 6 comes up. How many rolls do you need on average – counting the roll that shows the 6?</p>'),
        options: [
          { value: 'mean', label: L('Etwa 3,5', 'About 3.5'), why: L('3,5 ist der Erwartungswert der Augenzahl. Hier zählen wir aber Würfe.', '3.5 is the expected score. Here, though, we count rolls.') },
          { value: 'six', label: L('Etwa 6', 'About 6'), why: L('Naheliegend – wir prüfen es gleich mit einer Simulation.', 'A natural guess – we’ll check it with a simulation shortly.') },
          { value: 'more', label: L('Deutlich mehr als 6 – manchmal dauert es ewig', 'Clearly more than 6 – sometimes it takes forever'), why: L('Lange Wartezeiten kommen vor. Ob sie den Mittelwert stark nach oben ziehen, sehen wir gleich.', 'Long waits do happen. We’ll see shortly whether they pull the average up a lot.') },
          { value: 'less', label: L('Weniger als 6 – oft kommt die 6 schnell', 'Fewer than 6 – the 6 often comes quickly'), why: L('Tatsächlich kommt die 6 oft schnell. Wie das zum Mittelwert passt, klären wir.', 'The 6 does often come quickly. We’ll sort out how that fits with the average.') }
        ],
        explain: L(T`<p>Die Anzahl der Würfe bis zur ersten 6 nennen wir \(T\). Wir bauen ihre Verteilung Schritt für Schritt auf.</p>`,
          T`<p>We call the number of rolls until the first 6 \(T\). We’ll build up its distribution step by step.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich ist es, dass schon der <strong>erste</strong> Wurf eine 6 zeigt, also \(T = 1\)?</p>`,
          T`<p>How likely is it that the <strong>first</strong> roll already shows a 6, i.e. \(T = 1\)?</p>`),
        answer: P6,
        answerText: L('1/6 ≈ 0,167', '1/6 ≈ 0.167'),
        mistakes: [{ value: 5 / 6, message: L('Das ist die Wahrscheinlichkeit für keine 6.', 'That is the probability of no 6.') }],
        explain: L(T`<p>\(P(T = 1) = \tfrac16\) – die Erfolgswahrscheinlichkeit \(p\) eines einzelnen Wurfs.</p>`, T`<p>\(P(T = 1) = \tfrac16\) – the success probability \(p\) of a single roll.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie wahrscheinlich ist \(T = 2\): Die erste 6 kommt genau im zweiten Wurf?</p>`, T`<p>How likely is \(T = 2\): the first 6 comes exactly on the second roll?</p>`),
        answer: T2,
        answerText: L('5/6 · 1/6 = 5/36 ≈ 0,139', '5/6 · 1/6 = 5/36 ≈ 0.139'),
        mistakes: [
          { value: P6, message: L('Der erste Wurf ist nicht egal: Er darf keine 6 zeigen.', 'The first roll matters: it must not show a 6.') },
          { value: 1 / 36, message: L('Zwei Sechsen? Der erste Wurf darf gerade keine 6 zeigen.', 'Two sixes? The first roll must not show a 6.') }
        ],
        scaffold: {
          body: L('<p>Was muss im ersten Wurf passieren?</p>', '<p>What has to happen on the first roll?</p>'),
          options: [
            { value: 'no6', label: L('Keine 6 – Wahrscheinlichkeit 5/6', 'No 6 – probability 5/6') },
            { value: 'six', label: L('Eine 6', 'A 6'), why: L(T`Dann wäre schon \(T = 1\).`, T`Then \(T = 1\) already.`) },
            { value: 'any', label: L('Egal', 'Anything'), why: L('Zeigt der erste Wurf eine 6, endet das Warten schon dort.', 'If the first roll shows a 6, the wait ends right there.') }
          ],
          answer: 'no6',
          explain: L('Genau: erst keine 6, dann eine 6.', 'Exactly: first no 6, then a 6.')
        },
        explain: L(T`<p>Erst keine 6, dann eine 6: \(\tfrac56 \cdot \tfrac16 = \tfrac{5}{36} \approx ${tex(T2, 3)}\).</p>`, T`<p>First no 6, then a 6: \(\tfrac56 \cdot \tfrac16 = \tfrac{5}{36} \approx ${tex(T2, 3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Und \(T = 4\): drei Würfe ohne 6, dann eine 6?</p>`, T`<p>And \(T = 4\): three rolls without a 6, then a 6?</p>`),
        answer: T4,
        answerText: L('(5/6)³ · 1/6 ≈ 0,0965', '(5/6)³ · 1/6 ≈ 0.0965'),
        mistakes: [
          { value: Math.pow(5 / 6, 4) * P6, message: L('Vor der 6 kommen nur 3 Würfe ohne 6, nicht 4.', 'Before the 6 there are only 3 rolls without a 6, not 4.') },
          { value: Math.pow(P6, 4), message: L('Nur der vierte Wurf zeigt eine 6, die drei davor nicht.', 'Only the fourth roll shows a 6, the three before do not.') },
          { value: Math.pow(5 / 6, 3), message: L('Der vierte Wurf muss noch die 6 zeigen: mal 1/6.', 'The fourth roll still has to show the 6: times 1/6.') }
        ],
        explain: L(T`<p>\(\left(\tfrac56\right)^3 \cdot \tfrac16 \approx ${tex(T4, 4)}\). Allgemein, mit Erfolgswahrscheinlichkeit \(p\) pro Versuch: \[P(T = k) = (1-p)^{k-1}\, p, \qquad k = 1, 2, 3, \dots\] Das ist die <strong>geometrische Verteilung</strong>.</p>`,
          T`<p>\(\left(\tfrac56\right)^3 \cdot \tfrac16 \approx ${tex(T4, 4)}\). In general, with success probability \(p\) per trial: \[P(T = k) = (1-p)^{k-1}\, p, \qquad k = 1, 2, 3, \dots\] This is the <strong>geometric distribution</strong>.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Das Diagramm zeigt \(P(T = k)\). Verändere \(p\). Welcher Wert von \(T\) ist <strong>am wahrscheinlichsten</strong>?</p>`,
          T`<p>The chart shows \(P(T = k)\). Change \(p\). Which value of \(T\) is the <strong>most likely</strong>?</p>`),
        widget: geometricChart,
        options: [
          { value: 'one', label: L(T`Immer \(k = 1\)`, T`Always \(k = 1\)`) },
          { value: 'mean', label: L(T`Etwa \(k = 1/p\)`, T`About \(k = 1/p\)`), why: L('Bei 1/p liegt der Mittelwert (gestrichelt) – der höchste Balken steht woanders.', 'The mean lies at 1/p (dashed) – the tallest bar is somewhere else.') },
          { value: 'late', label: L('Ein später Wert – Warten dauert eben', 'A late value – waiting takes time'), why: L('Jeder Balken ist um den Faktor (1 − p) kleiner als sein linker Nachbar.', 'Each bar is smaller than its left neighbour by the factor (1 − p).') }
        ],
        answer: 'one',
        explain: L(T`<p>Der erste Balken ist immer der höchste: Jeder weitere Versuch multipliziert mit \((1-p) < 1\). Die wahrscheinlichste Wartezeit ist 1 – trotzdem liegt der Mittelwert weiter rechts, weil lange Wartezeiten ihn nach oben ziehen. Erwartet heißt eben nicht typisch (Level 4).</p>`,
          T`<p>The first bar is always the tallest: each further trial multiplies by \((1-p) < 1\). The most likely waiting time is 1 – yet the mean lies further right, because long waits pull it up. Expected does not mean typical (level 4).</p>`)
      },
      {
        type: 'number',
        given: L(T`Du würfelst mit einem fairen Würfel, bis die erste 6 fällt; \(T\) ist die Anzahl der Würfe, den Wurf mit der 6 mitgezählt.`,
          T`You roll a fair die until the first 6 comes up; \(T\) is the number of rolls, counting the roll that shows the 6.`),
        body: L(T`<p>Wie wahrscheinlich ist es, dass du <strong>mehr als 6</strong> Würfe brauchst, also \(T > 6\)?</p>`,
          T`<p>How likely is it that you need <strong>more than 6</strong> rolls, i.e. \(T > 6\)?</p>`),
        answer: MORE6,
        answerText: L('(5/6)⁶ ≈ 0,335', '(5/6)⁶ ≈ 0.335'),
        mistakes: [
          { value: 1 - MORE6, message: L('Das ist P(T ≤ 6): mindestens eine 6 unter den ersten 6 Würfen.', 'That is P(T ≤ 6): at least one 6 among the first 6 rolls.') },
          { value: geomP(6, P6), message: L('Das ist P(T = 6). T > 6 heißt: die ersten 6 Würfe ohne 6.', 'That is P(T = 6). T > 6 means: the first 6 rolls without a 6.') },
          { value: Math.pow(5 / 6, 7), message: L('Es geht um die ersten 6 Würfe, nicht um 7.', 'It is about the first 6 rolls, not 7.') }
        ],
        scaffold: {
          body: L(T`<p>\(T > 6\) bedeutet …</p>`, T`<p>\(T > 6\) means …</p>`),
          options: [
            { value: 'a', label: L('… die ersten 6 Würfe zeigen keine 6', '… the first 6 rolls show no 6') },
            { value: 'b', label: L('… der 7. Wurf zeigt eine 6', '… the 7th roll shows a 6'), why: L(T`Das wäre \(T = 7\). \(T > 6\) umfasst auch \(T = 8, 9, \dots\)`, T`That would be \(T = 7\). \(T > 6\) also includes \(T = 8, 9, \dots\)`) },
            { value: 'c', label: L('… unter den ersten 6 Würfen ist genau eine 6', '… exactly one 6 among the first 6 rolls'), why: L(T`Dann wäre \(T \le 6\).`, T`Then \(T \le 6\).`) }
          ],
          answer: 'a',
          explain: L('Genau: sechs Fehlschläge in Folge.', 'Exactly: six failures in a row.')
        },
        explain: L(T`<p>\(T > 6\) heißt: sechs Würfe ohne 6. \(P(T > 6) = \left(\tfrac56\right)^6 \approx ${tex(MORE6, 3)}\) – in etwa jeder dritten Runde brauchst du mehr als 6 Würfe. Allgemein: \(P(T > k) = (1-p)^k\).</p>`,
          T`<p>\(T > 6\) means: six rolls without a 6. \(P(T > 6) = \left(\tfrac56\right)^6 \approx ${tex(MORE6, 3)}\) – in about one round in three you need more than 6 rolls. In general: \(P(T > k) = (1-p)^k\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ergeben alle \(P(T = k) = (1-p)^{k-1}p\) zusammen 1? Mit der geometrischen Reihe \(\sum_{j=0}^{\infty} q^j = \frac{1}{1-q}\) aus Werkzeuge 3 und \(q = 1 - p\) gilt \[\sum_{k=1}^{\infty} (1-p)^{k-1} p = p \cdot \frac{1}{1 - (1-p)} = \;?\]</p>`,
          T`<p>Do all the \(P(T = k) = (1-p)^{k-1}p\) add up to 1? With the geometric series \(\sum_{j=0}^{\infty} q^j = \frac{1}{1-q}\) from Toolkit level 3 and \(q = 1 - p\): \[\sum_{k=1}^{\infty} (1-p)^{k-1} p = p \cdot \frac{1}{1 - (1-p)} = \;?\]</p>`),
        options: [
          { value: 'one', label: T`\(p \cdot \tfrac1p = 1\)` },
          { value: 'less', label: L('Etwas weniger als 1 – man könnte ja ewig warten', 'A little less than 1 – you might wait forever'), why: L(T`„Ewig warten“ hat Wahrscheinlichkeit 0: \(P(T > k) = (1-p)^k\) geht gegen 0.`, T`“Waiting forever” has probability 0: \(P(T > k) = (1-p)^k\) tends to 0.`) },
          { value: 'p', label: T`\(p\)`, why: L(T`Die Reihe hat den Wert \(\frac{1}{1-q} = \frac1p\), nicht 1.`, T`The series equals \(\frac{1}{1-q} = \frac1p\), not 1.`) }
        ],
        answer: 'one',
        explain: L(T`<p>\(p \cdot \tfrac{1}{p} = 1\). Von genau dieser Reihe hat die Verteilung ihren Namen. Und „ewig warten“ hat Wahrscheinlichkeit 0, denn \(P(T > k) = (1-p)^k \to 0\).</p>`,
          T`<p>\(p \cdot \tfrac{1}{p} = 1\). The distribution takes its name from exactly this series. And “waiting forever” has probability 0, because \(P(T > k) = (1-p)^k \to 0\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt zum Mittelwert. Spiele mindestens 500 Runden „würfeln bis zur ersten 6“. Die Balken zeigen, wie oft jede Wartezeit vorkam, die Punkte \(P(T = k)\).</p>`,
          T`<p>Now for the mean. Play at least 500 rounds of “roll until the first 6”. The bars show how often each waiting time occurred, the dots show \(P(T = k)\).</p>`),
        widget: waitSim,
        explain: L('<p>Kurze Wartezeiten sind am häufigsten, aber einzelne Runden dauern 20 Würfe und mehr.</p>', '<p>Short waits are the most frequent, but some rounds take 20 rolls or more.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simuliert wurden mindestens 500 Runden „würfeln bis zur ersten 6“ mit einem fairen Würfel; die Wartezeit einer Runde ist die Anzahl ihrer Würfe, den Wurf mit der 6 mitgezählt.',
          'At least 500 rounds of “roll until the first 6” with a fair die were simulated; the waiting time of a round is its number of rolls, counting the roll that shows the 6.'),
        body: L('<p>Wo pendelt sich die durchschnittliche Wartezeit in deiner Simulation ein?</p>', '<p>Where does the average waiting time in your simulation settle?</p>'),
        options: [
          { value: 'mean', label: L('Bei etwa 3,5', 'At about 3.5'), why: L('Schau auf die Statistik unter dem Diagramm.', 'Look at the statistics below the chart.') },
          { value: 'six', label: L('Bei etwa 6', 'At about 6') },
          { value: 'twelve', label: L('Bei etwa 12', 'At about 12'), why: L('Lange Runden kommen vor, aber nicht so oft. Schau auf die Statistik unter dem Diagramm.', 'Long rounds do occur, but not that often. Look at the statistics below the chart.') }
        ],
        answer: 'six',
        explain: L(T`<p>Bei etwa 6. Ein Argument: In sehr vielen Würfen ist ungefähr jeder sechste eine 6 – von einer 6 bis zur nächsten sind es also im Mittel 6 Würfe. Allgemein: \[E[T] = \frac{1}{p}.\]</p>`,
          T`<p>At about 6. One argument: in very many rolls, roughly every sixth one is a 6 – so from one 6 to the next there are 6 rolls on average. In general: \[E[T] = \frac{1}{p}.\]</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Du hast schon 10-mal ohne 6 gewürfelt. Wie viele Würfe brauchst du von jetzt an im Mittel noch?</p>',
          '<p>You have already rolled 10 times without a 6. On average, how many more rolls do you need from now on?</p>'),
        options: [
          { value: 'fewer', label: L('Weniger als 6 – die 6 ist überfällig', 'Fewer than 6 – the 6 is overdue'), why: L('Der Würfel erinnert sich nicht. Die nächsten Würfe sind genau wie am Anfang.', 'The die remembers nothing. The next rolls are exactly like those at the start.') },
          { value: 'six', label: L('Wieder 6', '6 again') },
          { value: 'more', label: L('Mehr als 6 – heute läuft es schlecht', 'More than 6 – it’s a bad day'), why: L('Pech in der Vergangenheit ändert die Zukunft nicht – die Würfe sind unabhängig.', 'Bad luck in the past does not change the future – the rolls are independent.') }
        ],
        answer: 'six',
        explain: L(T`<p>Wieder 6. Formal: \[P(T > m + k \mid T > m) = \frac{(1-p)^{m+k}}{(1-p)^m} = (1-p)^k = P(T > k).\] Das heißt <strong>Gedächtnislosigkeit</strong>: Wer schon \(m\) Versuche gewartet hat, startet neu. Für Market Maker: Eine Order, die lange nicht gefüllt wurde, ist in diesem Modell nicht „dran“.</p>`,
          T`<p>6 again. Formally: \[P(T > m + k \mid T > m) = \frac{(1-p)^{m+k}}{(1-p)^m} = (1-p)^k = P(T > k).\] This is called <strong>memorylessness</strong>: after waiting \(m\) trials you start afresh. For market makers: an order that has not been filled for a long time is not “due” in this model.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Deine Limit-Order wird in jeder Minute mit Wahrscheinlichkeit 0,25 gefüllt, unabhängig von den anderen Minuten. Wie viele Minuten dauert es im Mittel bis zum Fill, die Minute des Fills mitgezählt?</p>',
          '<p>Your limit order gets filled in each minute with probability 0.25, independently of the other minutes. On average, how many minutes does it take until the fill, counting the minute of the fill?</p>'),
        answer: 1 / 0.25,
        percentHint: false,
        mistakes: [
          { value: 0.25, message: L('Das ist die Wahrscheinlichkeit pro Minute. Gesucht ist die mittlere Wartezeit.', 'That is the probability per minute. The question asks for the average waiting time.') },
          { value: 3, message: L('Das zählt nur die Minuten vor dem Fill. Die Minute des Fills zählt mit.', 'That counts only the minutes before the fill. The minute of the fill counts too.') }
        ],
        explain: L(T`<p>\(E[T] = \tfrac{1}{0{,}25} = ${tex(1 / 0.25)}\) Minuten.</p>`, T`<p>\(E[T] = \tfrac{1}{0.25} = ${tex(1 / 0.25)}\) minutes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine andere Order wird pro Minute mit Wahrscheinlichkeit 0,2 gefüllt. Nach 5 Minuten ist sie noch nicht gefüllt. Wie wahrscheinlich ist es, dass sie auch nach 8 Minuten noch nicht gefüllt ist?</p>',
          '<p>Another order gets filled with probability 0.2 per minute. After 5 minutes it is still not filled. How likely is it that it is still not filled after 8 minutes?</p>'),
        answer: NH4_MEM,
        mistakes: [
          { value: Math.pow(0.8, 8), message: L('Die ersten 5 Minuten sind schon vorbei – ohne Fill. Es zählen nur die 3 Minuten danach.', 'The first 5 minutes are already over – without a fill. Only the 3 minutes after that count.') },
          { value: 1 - NH4_MEM, message: L('Das ist die Wahrscheinlichkeit, dass sie in diesen 3 Minuten gefüllt wird.', 'That is the probability that it gets filled in those 3 minutes.') },
          { value: Math.pow(0.8, 5), message: L('Gefragt sind die Minuten 6 bis 8 – das sind 3, nicht 5.', 'The question is about minutes 6 to 8 – that is 3 minutes, not 5.') }
        ],
        explain: L(T`<p>Gedächtnislos: Nur die 3 weiteren Minuten zählen. \(P(T > 8 \mid T > 5) = 0{,}8^3 = ${tex(NH4_MEM)}\).</p>`,
          T`<p>Memoryless: only the 3 further minutes count. \(P(T > 8 \mid T > 5) = 0.8^3 = ${tex(NH4_MEM)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5 data and widgets ----------

  const LAM = 2;
  const EMPTY60 = Math.pow(29 / 30, 60);
  const P0 = poisP(0, LAM);
  const P1 = poisP(1, LAM);
  const P3 = poisP(3, LAM);
  const NH5_A = poisP(2, 3);
  const NH5_B = 1 - Math.exp(-1.5);

  const SLOTS = [3, 5, 10, 20, 60, 200, 1000];

  // Binomial(n, 2/n) bars against the limiting distribution (dots), with a slider for the number of slots n.
  function binomToPoisson(el) {
    let n = 10;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({ label: L('Anzahl Stücke n', 'Number of slots n'), min: 0, max: SLOTS.length - 1, step: 1, value: 2, format: (i) => String(SLOTS[i]), onInput: (i) => { n = SLOTS[i]; draw(); } });
    el.append(s.el, box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Binomial mit p = 2/n', 'Binomial with p = 2/n') }, { cls: 'c-theory', label: L('Grenzverteilung', 'Limiting distribution') }]),
      stats);

    function draw() {
      const ks = range(0, 8);
      drawPmf(box, [{ xs: ks, ps: ks.map((k) => S.binomialPmf(k, n, LAM / n)), cls: 'c-emp' }], { x: [-0.7, 8.7], top: 0.5, xLabel: L('Orders in der Minute', 'Orders in the minute'), height: 190 })
        .dots(ks.map((k) => [k, poisP(k, LAM)]), { cls: 'c-theory', r: 4 });
      stats.textContent = 'p = 2/' + n + ' = ' + num(LAM / n, 4) + L('; P(keine Order) = ', '; P(no order) = ') + num(S.binomialPmf(0, n, LAM / n), 4) +
        L('; Grenzwert e^(−2) = ', '; limit e^(−2) = ') + num(P0, 4);
    }
    draw();
  }

  // Many simulated minutes with on average 2 orders: the last minute as a timeline, the counts against the Poisson dots.
  function poissonCountSim(el, api) {
    const TARGET = 300;
    const MAXK = 9;
    const counts = [];
    let lastTimes = null;
    const lineBox = h('div', { class: 'chart-wrap' });
    const lastNote = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        lastTimes = SL.random.poissonArrivals(api.rng, LAM, 1);
        counts.push(lastTimes.length);
      }
      draw();
      if (counts.length >= TARGET) api.done();
    }

    el.append(h('div', { class: 'sim-buttons' },
      SL.ui.button(L('1 Minute', '1 minute'), () => run(1)),
      SL.ui.button(L('100 Minuten', '100 minutes'), () => run(100), 'btn-primary'),
      SL.ui.button(L('1000 Minuten', '1000 minutes'), () => run(1000))),
    lineBox, lastNote, box,
    SL.ui.legend([{ cls: 'c-emp', label: L('simuliert', 'simulated') }, { cls: 'c-theory', label: 'Poisson, λ = 2' }]),
    stats, goal);

    function draw() {
      clear(lineBox);
      if (lastTimes) {
        SL.timeline(lineBox, [{ times: lastTimes, cls: 'c-emp', label: L('letzte Minute', 'last minute') }], 1, { xLabel: L('Zeit in Minuten', 'Time in minutes') });
        lastNote.textContent = L('Orders in der letzten Minute: ', 'Orders in the last minute: ') + lastTimes.length;
      } else {
        lastNote.textContent = L('Noch keine Minute simuliert.', 'No minute simulated yet.');
      }
      const n = counts.length;
      const tally = S.tally(counts, MAXK);
      const ks = range(0, MAXK);
      const freq = ks.map((k) => (n ? tally.counts[k] / n : 0));
      const top = Math.max(0.35, Math.ceil(Math.max(...freq) * 1.1 * 20) / 20);
      drawPmf(box, [{ xs: ks, ps: freq, cls: 'c-emp' }], { x: [-0.7, MAXK + 0.7], top, xLabel: L('Orders pro Minute', 'Orders per minute'), height: 180 })
        .dots(ks.map((k) => [k, poisP(k, LAM)]), { cls: 'c-theory', r: 4 });
      stats.textContent = n >= 2
        ? L(n + ' Minuten; Mittelwert ' + num(S.mean(counts), 2) + '; Varianz ' + num(S.variance(counts), 2),
          n + ' minutes; mean ' + num(S.mean(counts), 2) + '; variance ' + num(S.variance(counts), 2))
        : L('Mittelwert und Varianz erscheinen ab 2 Minuten.', 'Mean and variance appear from 2 minutes on.');
      goal.textContent = n < TARGET
        ? L('Noch ' + (TARGET - n) + ' Minuten bis zum Ziel von ' + TARGET + '.', (TARGET - n) + ' more minutes to reach the goal of ' + TARGET + '.')
        : L('Ziel erreicht.', 'Goal reached.');
    }
    draw();
  }

  // ---------- Lesson 5 ----------

  SL.registerCardLesson({
    id: 'w5-poisson',
    area: AREA,
    level: 5,
    order: 5,
    title: L('Die Poisson-Verteilung', 'The Poisson distribution'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>An deiner Quote kommen im Mittel 2 Marktorders pro Minute an, zu zufälligen Zeitpunkten. Wie wahrscheinlich ist eine Minute <strong>ganz ohne</strong> Order?</p>',
          '<p>On average 2 market orders per minute arrive at your quote, at random times. How likely is a minute with <strong>no order at all</strong>?</p>'),
        options: [
          { value: 'zero', label: L('Fast 0 % – im Mittel kommen ja 2', 'Almost 0% – on average 2 arrive, after all'), why: L('Der Mittelwert 2 schließt leere Minuten nicht aus. Wir rechnen nach.', 'An average of 2 does not rule out empty minutes. We’ll work it out.') },
          { value: 'small', label: L('Etwa 14 %', 'About 14%'), why: L('Ein guter Riecher – gleich kannst du es begründen.', 'Good instinct – you’ll be able to justify it shortly.') },
          { value: 'third', label: L('Etwa 33 %', 'About 33%'), why: L('Mal sehen – wir rechnen es gleich aus.', 'Let’s see – we’ll calculate it shortly.') },
          { value: 'half', label: L('Etwa 50 %', 'About 50%'), why: L('Das wäre viel. Wir rechnen nach.', 'That would be a lot. We’ll work it out.') }
        ],
        layout: 'grid',
        explain: L('<p>Um das zu berechnen, zerlegen wir die Minute in viele kleine Stücke – und landen bei einer neuen Verteilung.</p>',
          '<p>To calculate this, we cut the minute into many small slots – and arrive at a new distribution.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Zerlege die Minute in 60 Sekunden. In jeder Sekunde kommt höchstens eine Order, mit derselben kleinen Wahrscheinlichkeit \(p\), unabhängig von den anderen Sekunden. Welches \(p\) ergibt im Mittel 2 Orders pro Minute?</p>`,
          T`<p>Cut the minute into 60 seconds. In each second at most one order arrives, with the same small probability \(p\), independently of the other seconds. Which \(p\) gives 2 orders per minute on average?</p>`),
        options: [
          { value: 'right', label: T`\(p = \tfrac{2}{60} = \tfrac{1}{30}\)` },
          { value: 'sixtieth', label: T`\(p = \tfrac{1}{60}\)`, why: L(T`Dann kämen im Mittel nur \(60 \cdot \tfrac{1}{60} = 1\) Order.`, T`Then on average only \(60 \cdot \tfrac{1}{60} = 1\) order would arrive.`) },
          { value: 'two', label: T`\(p = 2\)`, why: L(T`Eine Wahrscheinlichkeit ist höchstens 1. Gesucht ist \(p\) mit \(60 \cdot p = 2\).`, T`A probability is at most 1. You need \(p\) with \(60 \cdot p = 2\).`) }
        ],
        answer: 'right',
        layout: 'grid',
        explain: L(T`<p>Die Anzahl der Orders ist dann binomialverteilt mit \(n = 60\) und \(p = \tfrac{1}{30}\), und \(E[X] = np = 2\).</p>`,
          T`<p>The number of orders is then binomial with \(n = 60\) and \(p = \tfrac{1}{30}\), and \(E[X] = np = 2\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Die Minute ist in 60 Sekunden zerlegt; in jeder Sekunde kommt mit Wahrscheinlichkeit \(p = \tfrac{1}{30}\) eine Order, sonst keine, unabhängig von den anderen Sekunden.`,
          T`The minute is cut into 60 seconds; in each second an order arrives with probability \(p = \tfrac{1}{30}\), otherwise none, independently of the other seconds.`),
        body: L('<p>Wie wahrscheinlich ist in diesem Modell eine Minute ohne Order – alle 60 Sekunden leer?</p>', '<p>In this model, how likely is a minute without an order – all 60 seconds empty?</p>'),
        answer: EMPTY60,
        answerText: L('(29/30)⁶⁰ ≈ ', '(29/30)⁶⁰ ≈ ') + num(EMPTY60, 3),
        hint: L('Die Sekunden sind unabhängig: Wahrscheinlichkeiten multiplizieren.', 'The seconds are independent: multiply the probabilities.'),
        mistakes: [
          { value: 29 / 30, message: L('Das ist eine einzelne leere Sekunde. Alle 60 müssen leer sein.', 'That is one single empty second. All 60 have to be empty.') },
          { value: 1 - EMPTY60, message: L('Das ist die Wahrscheinlichkeit für mindestens eine Order.', 'That is the probability of at least one order.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist eine einzelne leere Sekunde?</p>', '<p>How likely is a single empty second?</p>'),
          options: [
            { value: 'a', label: T`\(\tfrac{29}{30}\)` },
            { value: 'b', label: T`\(\tfrac{1}{30}\)`, why: L('Das ist die Wahrscheinlichkeit für eine Order in dieser Sekunde.', 'That is the probability of an order in that second.') },
            { value: 'c', label: T`\(\tfrac{1}{60}\)`, why: L(T`Die Wahrscheinlichkeit für eine Order ist \(\tfrac{1}{30}\); leer ist die Sekunde mit dem Rest.`, T`The probability of an order is \(\tfrac{1}{30}\); the second is empty with the rest.`) }
          ],
          answer: 'a',
          explain: L('Und das 60-mal hintereinander.', 'And that 60 times in a row.')
        },
        explain: L(T`<p>\(\left(\tfrac{29}{30}\right)^{60} \approx ${tex(EMPTY60, 3)}\).</p>`, T`<p>\(\left(\tfrac{29}{30}\right)^{60} \approx ${tex(EMPTY60, 3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Warum gerade 60 Stücke? Mit dem Regler zerlegst du die Minute in \(n\) Stücke, jedes mit \(p = 2/n\). Die Balken zeigen die Binomialverteilung. Schieb \(n\) nach oben. Was passiert?</p>`,
          T`<p>Why exactly 60 slots? With the slider you cut the minute into \(n\) slots, each with \(p = 2/n\). The bars show the binomial distribution. Push \(n\) up. What happens?</p>`),
        widget: binomToPoisson,
        options: [
          { value: 'settle', label: L('Die Balken pendeln sich auf eine feste Form ein', 'The bars settle into a fixed shape') },
          { value: 'spread', label: L('Die Balken werden immer breiter', 'The bars spread out more and more'), why: L('Der Erwartungswert bleibt n · 2/n = 2 – die Form wandert nicht weg.', 'The expected value stays at n · 2/n = 2 – the shape does not drift away.') },
          { value: 'vanish', label: L('Alle Balken schrumpfen gegen 0', 'All bars shrink towards 0'), why: L('Es gibt mehr Stücke, aber jedes ist unwahrscheinlicher – das gleicht sich aus.', 'There are more slots, but each one is less likely – the two balance out.') }
        ],
        answer: 'settle',
        explain: L(T`<p>Die Balken nähern sich den Punkten, einer festen <strong>Grenzverteilung</strong>. Zum Beispiel \(P(X = 0) = \left(1 - \tfrac2n\right)^n \to e^{-2} \approx ${tex(P0, 3)}\) – wie \(\left(1 + \tfrac{x}{n}\right)^n \to e^x\) aus Werkzeuge 1. Das passt zu deinem Wert \(${tex(EMPTY60, 3)}\) für \(n = 60\).</p>`,
          T`<p>The bars approach the dots, a fixed <strong>limiting distribution</strong>. For example \(P(X = 0) = \left(1 - \tfrac2n\right)^n \to e^{-2} \approx ${tex(P0, 3)}\) – just like \(\left(1 + \tfrac{x}{n}\right)^n \to e^x\) from Toolkit level 1. That fits your value \(${tex(EMPTY60, 3)}\) for \(n = 60\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Die Grenzverteilung heißt <strong>Poisson-Verteilung</strong> mit Parameter \(\lambda\) (lambda), der mittleren Anzahl – hier \(\lambda = 2\): \[P(X = k) = e^{-\lambda}\,\frac{\lambda^k}{k!}.\] Wie wahrscheinlich ist bei \(\lambda = 2\) genau <strong>eine</strong> Order in der Minute?</p>`,
          T`<p>The limiting distribution is called the <strong>Poisson distribution</strong> with parameter \(\lambda\) (lambda), the average number – here \(\lambda = 2\): \[P(X = k) = e^{-\lambda}\,\frac{\lambda^k}{k!}.\] With \(\lambda = 2\), how likely is exactly <strong>one</strong> order in the minute?</p>`),
        answer: P1,
        answerText: '2·e^(−2) ≈ ' + num(P1, 3),
        hint: L('Du kannst e^(−2) als exp(-2) oder e^-2 eintippen.', 'You can type e^(−2) as exp(-2) or e^-2.'),
        mistakes: [
          { value: P0, message: L('Das ist P(X = 0). Für k = 1 kommt der Faktor λ¹/1! = 2 dazu.', 'That is P(X = 0). For k = 1 the factor λ¹/1! = 2 comes in.') },
          { value: 2, message: L('Der Faktor e^(−2) fehlt.', 'The factor e^(−2) is missing.') }
        ],
        explain: L(T`<p>\(e^{-2} \cdot \tfrac{2^1}{1!} = 2e^{-2} \approx ${tex(P1, 3)}\).</p>`, T`<p>\(e^{-2} \cdot \tfrac{2^1}{1!} = 2e^{-2} \approx ${tex(P1, 3)}\).</p>`)
      },
      {
        type: 'number',
        given: L('Die Anzahl der Orders in einer Minute ist Poisson-verteilt.', 'The number of orders in a minute is Poisson distributed.'),
        body: L(T`<p>Und genau 3 Orders bei \(\lambda = 2\)?</p>`, T`<p>And exactly 3 orders with \(\lambda = 2\)?</p>`),
        answer: P3,
        answerText: 'e^(−2) · 8/6 ≈ ' + num(P3, 4),
        mistakes: [
          { value: 8 * P0, message: L('Ohne 3! im Nenner käme mehr als 1 heraus.', 'Without 3! in the denominator you get more than 1.') },
          { value: P0 * 8 / 3, message: L('3! ist 3 · 2 · 1 = 6, nicht 3.', '3! is 3 · 2 · 1 = 6, not 3.') },
          { value: P1, message: L('Das ist P(X = 1).', 'That is P(X = 1).') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist \(3!\)?</p>`, T`<p>What is \(3!\)?</p>`),
          options: [
            { value: 3, label: '3', why: T`\(3! = 3 \cdot 2 \cdot 1\).` },
            { value: 6, label: '6' },
            { value: 9, label: '9', why: L(T`\(3!\) ist das Produkt \(3 \cdot 2 \cdot 1\), kein Quadrat.`, T`\(3!\) is the product \(3 \cdot 2 \cdot 1\), not a square.`) }
          ],
          answer: 6,
          explain: T`\(3! = 3 \cdot 2 \cdot 1 = 6\).`
        },
        explain: L(T`<p>\(e^{-2} \cdot \tfrac{2^3}{3!} = e^{-2} \cdot \tfrac86 \approx ${tex(P3, 4)}\).</p>`, T`<p>\(e^{-2} \cdot \tfrac{2^3}{3!} = e^{-2} \cdot \tfrac86 \approx ${tex(P3, 4)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ergeben alle Poisson-Wahrscheinlichkeiten zusammen 1? Erinnere dich an die Reihe aus Werkzeuge 3: \[e^{\lambda} = \sum_{k=0}^{\infty} \frac{\lambda^k}{k!}.\]</p>`,
          T`<p>Do all the Poisson probabilities add up to 1? Remember the series from Toolkit level 3: \[e^{\lambda} = \sum_{k=0}^{\infty} \frac{\lambda^k}{k!}.\]</p>`),
        options: [
          { value: 'yes', label: L(T`Ja: \(e^{-\lambda} \cdot e^{\lambda} = 1\)`, T`Yes: \(e^{-\lambda} \cdot e^{\lambda} = 1\)`) },
          { value: 'almost', label: L('Nur ungefähr – k kann ja beliebig groß werden', 'Only roughly – k can get arbitrarily large'), why: L('Unendlich viele Summanden können trotzdem genau 1 ergeben – wie bei der geometrischen Reihe.', 'Infinitely many terms can still add up to exactly 1 – as with the geometric series.') },
          { value: 'lam', label: L(T`Nein, sie ergeben \(\lambda\)`, T`No, they add up to \(\lambda\)`), why: L('λ ist der Erwartungswert, nicht die Summe der Wahrscheinlichkeiten.', 'λ is the expected value, not the sum of the probabilities.') }
        ],
        answer: 'yes',
        explain: L(T`<p>\(\sum_k e^{-\lambda}\frac{\lambda^k}{k!} = e^{-\lambda} \sum_k \frac{\lambda^k}{k!} = e^{-\lambda} e^{\lambda} = 1\). Genau dafür war die Reihe für \(e^x\) gut.</p>`,
          T`<p>\(\sum_k e^{-\lambda}\frac{\lambda^k}{k!} = e^{-\lambda} \sum_k \frac{\lambda^k}{k!} = e^{-\lambda} e^{\lambda} = 1\). This is exactly what the series for \(e^x\) was good for.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Simuliere viele Minuten mit im Mittel 2 Orders pro Minute – mindestens 300. Oben siehst du die letzte Minute als Zeitstrahl, darunter, wie oft jede Anzahl vorkam. Achte auf Mittelwert und Varianz der Anzahlen.</p>',
          '<p>Simulate many minutes with on average 2 orders per minute – at least 300. At the top you see the last minute as a timeline, below it how often each count occurred. Watch the mean and the variance of the counts.</p>'),
        widget: poissonCountSim,
        explain: L('<p>Die Häufigkeiten liegen nah an den Poisson-Punkten.</p>', '<p>The frequencies lie close to the Poisson dots.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simuliert wurden mindestens 300 Minuten, in denen Orders zufällig und unabhängig voneinander eintreffen, im Mittel 2 pro Minute; die Anzahl pro Minute ist Poisson-verteilt mit \(\lambda = 2\).`,
          T`At least 300 minutes were simulated in which orders arrive at random and independently of each other, on average 2 per minute; the number per minute is Poisson distributed with \(\lambda = 2\).`),
        body: L('<p>Was fällt dir an Mittelwert und Varianz der simulierten Anzahlen auf?</p>', '<p>What do you notice about the mean and the variance of the simulated counts?</p>'),
        options: [
          { value: 'both', label: L('Beide liegen nahe 2', 'Both are close to 2') },
          { value: 'sq', label: L(T`Die Varianz liegt nahe \(4 = \lambda^2\)`, T`The variance is close to \(4 = \lambda^2\)`), why: L('Schau noch einmal in die Statistik: Die Varianz liegt bei etwa 2.', 'Look at the statistics again: the variance is about 2.') },
          { value: 'small', label: L('Die Varianz ist viel kleiner als der Mittelwert', 'The variance is much smaller than the mean'), why: L('Schau noch einmal in die Statistik: Beide liegen bei etwa 2.', 'Look at the statistics again: both are about 2.') }
        ],
        answer: 'both',
        explain: L(T`<p>Bei der Poisson-Verteilung gilt \[E[X] = \operatorname{Var}(X) = \lambda.\] Der Grund: Die Binomialverteilung hat Varianz \(np(1-p) = \lambda\left(1 - \tfrac{\lambda}{n}\right)\), und für \(n \to \infty\) geht das gegen \(\lambda\). Die Standardabweichung ist \(\sqrt{\lambda}\).</p>`,
          T`<p>For the Poisson distribution, \[E[X] = \operatorname{Var}(X) = \lambda.\] The reason: the binomial has variance \(np(1-p) = \lambda\left(1 - \tfrac{\lambda}{n}\right)\), and as \(n \to \infty\) this tends to \(\lambda\). The standard deviation is \(\sqrt{\lambda}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Fills an deiner Quote kommen im Mittel 3-mal pro Minute; die Anzahl pro Minute ist Poisson-verteilt. Wie wahrscheinlich sind genau 2 Fills in einer Minute?</p>',
          '<p>Fills on your quote come 3 times per minute on average; the number per minute is Poisson distributed. How likely are exactly 2 fills in a minute?</p>'),
        answer: NH5_A,
        mistakes: [
          { value: 9 * Math.exp(-3), message: L('Teile noch durch 2! = 2.', 'You still need to divide by 2! = 2.') },
          { value: Math.exp(-3), message: L('Das ist P(X = 0).', 'That is P(X = 0).') },
          { value: poisP(1, 3), message: L('Das ist P(X = 1). Für k = 2 brauchst du den Faktor λ²/2!.', 'That is P(X = 1). For k = 2 you need the factor λ²/2!.') }
        ],
        explain: L(T`<p>\(e^{-3} \cdot \frac{3^2}{2!} = 4{,}5\,e^{-3} \approx ${tex(NH5_A, 3)}\).</p>`, T`<p>\(e^{-3} \cdot \frac{3^2}{2!} = 4.5\,e^{-3} \approx ${tex(NH5_A, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Im Mittel kommen 1,5 Orders pro Minute, Poisson-verteilt. Wie wahrscheinlich ist <strong>mindestens eine</strong> Order in einer Minute?</p>',
          '<p>On average 1.5 orders arrive per minute, Poisson distributed. How likely is <strong>at least one</strong> order in a minute?</p>'),
        answer: NH5_B,
        mistakes: [
          { value: Math.exp(-1.5), message: L('Das ist P(keine Order). Gesucht ist das Gegenereignis.', 'That is P(no order). The question asks for the complement.') },
          { value: 1.5 * Math.exp(-1.5), message: L('Das ist P(genau eine). Mindestens eine heißt: 1 − P(keine).', 'That is P(exactly one). At least one means: 1 − P(none).') }
        ],
        explain: L(T`<p>Über das Gegenereignis: \(1 - P(X = 0) = 1 - e^{-1{,}5} \approx ${tex(NH5_B, 3)}\).</p>`, T`<p>Via the complement: \(1 - P(X = 0) = 1 - e^{-1.5} \approx ${tex(NH5_B, 3)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 6 data and widgets ----------

  const EXACT_1000 = Math.pow(0.998, 1000);
  const NH6_BIN = binomP(2, 8, 0.25);
  const NH6_GEO = Math.pow(0.9, 5);
  const NH6_POI = Math.exp(-2.5) * (1 + 2.5);

  const THREE = {
    bin: { label: 'Binomial', note: L('n = 10, p = 0,3', 'n = 10, p = 0.3'), pmf: (k) => S.binomialPmf(k, 10, 0.3), mean: 3, v: 10 * 0.3 * 0.7 },
    geo: { label: L('Geometrisch', 'Geometric'), note: L('p = 0,3', 'p = 0.3'), pmf: (k) => (k >= 1 ? geomP(k, 0.3) : 0), mean: 1 / 0.3, v: 0.7 / (0.3 * 0.3) },
    poi: { label: 'Poisson', note: 'λ = 3', pmf: (k) => poisP(k, 3), mean: 3, v: 3 }
  };

  // Switch between three distributions and compare variance with mean.
  function compareThree(el) {
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const seg = SL.ui.segmented({ options: Object.keys(THREE).map((k) => ({ value: k, label: THREE[k].label })), value: 'bin', onChange: draw });
    el.append(seg.el, box, stats);

    function draw(key) {
      const d = THREE[key];
      const ks = range(0, 15);
      drawPmf(box, [{ xs: ks, ps: ks.map(d.pmf), cls: 'c-emp' }], { x: [-0.7, 15.7], top: 0.35, xLabel: 'k', height: 180 })
        .vline(d.mean, { cls: 'c-theory', label: L('Mittelwert', 'mean') });
      const rel = Math.abs(d.v - d.mean) < 1e-9 ? '=' : d.v < d.mean ? '<' : '>';
      stats.textContent = d.label + ' (' + d.note + '); ' + L('Mittelwert ', 'mean ') + num(d.mean, 2) + L('; Varianz ', '; variance ') + num(d.v, 2) +
        ' → ' + L('Varianz ' + rel + ' Mittelwert', 'variance ' + rel + ' mean');
    }
    draw('bin');
  }

  const DIST_LABEL = { bern: 'Bernoulli', bin: L('Binomial', 'Binomial'), geo: L('Geometrisch', 'Geometric'), poi: 'Poisson' };

  // The four distributions as options; whys explains each wrong option.
  const distOptions = (whys) => ['bern', 'bin', 'geo', 'poi'].map((v) => ({ value: v, label: DIST_LABEL[v], why: whys[v] }));

  // ---------- Lesson 6 ----------

  SL.registerCardLesson({
    id: 'w5-welche',
    area: AREA,
    level: 5,
    order: 6,
    title: L('Welche Verteilung passt?', 'Which distribution fits?'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Drei Fragen zu derselben Quote:</p><ol><li>Wie viele der nächsten 20 Orders treffen sie?</li><li>Wie viele Orders kommen bis zum ersten Treffer?</li><li>Wie viele Treffer gibt es in der nächsten Minute?</li></ol><p>Haben alle drei Anzahlen dieselbe Verteilung?</p>',
          '<p>Three questions about the same quote:</p><ol><li>How many of the next 20 orders hit it?</li><li>How many orders arrive until the first hit?</li><li>How many hits are there in the next minute?</li></ol><p>Do all three counts have the same distribution?</p>'),
        options: [
          { value: 'same', label: L('Ja – es geht ja immer um Treffer', 'Yes – it is always about hits'), why: L('Es geht um Treffer – aber gezählt wird jedes Mal etwas anderes.', 'It is about hits – but each time something different is counted.') },
          { value: 'two', label: L('1 und 3 gleich, 2 anders', '1 and 3 the same, 2 different'), why: L('Nicht schlecht: 1 und 3 zählen beide Treffer. Aber bei 1 ist die Zahl der Orders fest, bei 3 die Zeit.', 'Not bad: 1 and 3 both count hits. But in 1 the number of orders is fixed, in 3 the time is.') },
          { value: 'all', label: L('Drei verschiedene Verteilungen', 'Three different distributions'), why: L('Genau das sortieren wir in dieser Lektion.', 'That is exactly what we sort out in this lesson.') }
        ],
        explain: L('<p>Feste Zahl von Versuchen → binomial. Warten auf den ersten Treffer → geometrisch. Zählen in einem Zeitfenster, wenn die Ereignisse einzeln und unabhängig voneinander eintreffen → Poisson. Diese Faustregeln übst du jetzt.</p>',
          '<p>A fixed number of trials → binomial. Waiting for the first hit → geometric. Counting in a time window, when the events arrive one at a time and independently of each other → Poisson. You’ll now practise these rules of thumb.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Die Anzahl der Sechsen in 10 Würfen eines fairen Würfels. Welche Verteilung passt?</p>', '<p>The number of sixes in 10 rolls of a fair die. Which distribution fits?</p>'),
        options: distOptions({
          bern: L('Bernoulli beschreibt einen einzigen Versuch mit Ergebnis 0 oder 1. Hier zählen wir über 10 Würfe.', 'Bernoulli describes a single trial with outcome 0 or 1. Here we count over 10 rolls.'),
          geo: L('Geometrisch zählt Versuche bis zum ersten Erfolg. Hier steht die Zahl der Würfe fest.', 'Geometric counts trials until the first success. Here the number of rolls is fixed.'),
          poi: L('Poisson zählt in einem Zeitfenster ohne feste Zahl von Versuchen. Hier gibt es genau 10.', 'Poisson counts in a time window without a fixed number of trials. Here there are exactly 10.')
        }),
        answer: 'bin',
        layout: 'grid',
        explain: L(T`<p>Binomial mit \(n = 10\) und \(p = \tfrac16\): eine feste Zahl unabhängiger Versuche, gezählt werden die Erfolge.</p>`,
          T`<p>Binomial with \(n = 10\) and \(p = \tfrac16\): a fixed number of independent trials, counting the successes.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Die Anzahl der Würfe bis zur ersten 6. Welche Verteilung passt?</p>', '<p>The number of rolls until the first 6. Which distribution fits?</p>'),
        options: distOptions({
          bern: L('Es gibt mehr als einen Versuch, und T kann größer als 1 sein.', 'There is more than one trial, and T can be larger than 1.'),
          bin: L('Bei der Binomialverteilung steht die Zahl der Versuche fest. Hier ist sie gerade die Zufallsgröße.', 'In the binomial the number of trials is fixed. Here it is the random quantity itself.'),
          poi: L('Hier zählen wir Versuche bis zum Erfolg, nicht Ereignisse in einem Zeitfenster.', 'Here we count trials until a success, not events in a time window.')
        }),
        answer: 'geo',
        layout: 'grid',
        explain: L(T`<p>Geometrisch mit \(p = \tfrac16\): Gezählt wird, wie viele Versuche es bis zum ersten Erfolg braucht.</p>`,
          T`<p>Geometric with \(p = \tfrac16\): we count how many trials it takes until the first success.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Die Anzahl der Orders, die in einer Sekunde an einer Börse eintreffen. Sehr viele Händler könnten senden, jeder nur selten und unabhängig von den anderen. Welche Verteilung passt am besten?</p>',
          '<p>The number of orders arriving at an exchange in one second. Very many traders could send one, each only rarely and independently of the others. Which distribution fits best?</p>'),
        options: distOptions({
          bern: L('Es können mehrere Orders kommen, nicht nur 0 oder 1.', 'Several orders can arrive, not just 0 or 1.'),
          bin: L('Es gibt keine feste, bekannte Zahl von Versuchen. Viele seltene Gelegenheiten in einem Zeitfenster – das ist genau der Grenzfall, der zu einer anderen Verteilung führt.', 'There is no fixed, known number of trials. Many rare opportunities in a time window – that is exactly the limiting case that leads to another distribution.'),
          geo: L('Hier wird nicht auf ein erstes Ereignis gewartet, sondern gezählt.', 'Nothing waits for a first event here – we count.')
        }),
        answer: 'poi',
        layout: 'grid',
        explain: L('<p>Poisson: Zählen in einem Zeitfenster, wenn es viele seltene, voneinander unabhängige Gelegenheiten gibt.</p>', '<p>Poisson: counting in a time window when there are many rare opportunities that are independent of each other.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Binomial und geometrisch beruhen beide auf unabhängigen Versuchen mit Erfolgswahrscheinlichkeit \(p\). Was ist jeweils fest, was zufällig?</p>`,
          T`<p>Binomial and geometric both rest on independent trials with success probability \(p\). What is fixed and what is random in each?</p>`),
        options: [
          { value: 'right', label: L('Binomial: Versuche fest, Erfolge zufällig. Geometrisch: ein Erfolg fest, Versuche zufällig.', 'Binomial: trials fixed, successes random. Geometric: one success fixed, trials random.') },
          { value: 'swap', label: L('Binomial: Erfolge fest, Versuche zufällig. Geometrisch: umgekehrt.', 'Binomial: successes fixed, trials random. Geometric: the other way round.'), why: L('Genau vertauscht: Bei 10 Würfen (binomial) steht die Zahl der Würfe fest.', 'Exactly swapped: with 10 rolls (binomial) the number of rolls is fixed.') },
          { value: 'p', label: L('Der Unterschied liegt nur im p', 'The only difference is p'), why: L('Beide können dasselbe p haben – der Unterschied ist, was gezählt wird.', 'Both can have the same p – the difference is what gets counted.') }
        ],
        answer: 'right',
        explain: L(T`<p>Darum hat die Binomialverteilung die Werte \(0, 1, \dots, n\), die geometrische dagegen \(1, 2, 3, \dots\) ohne obere Grenze.</p>`,
          T`<p>That is why the binomial has the values \(0, 1, \dots, n\), whereas the geometric has \(1, 2, 3, \dots\) without an upper limit.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Von 20 Orders im Buch stammen 4 von einem informierten Händler. Du ziehst 5 der 20 Orders zufällig, <strong>ohne Zurücklegen</strong>. Ist die Anzahl der informierten Orders unter den 5 binomialverteilt mit \(n = 5\), \(p = 0{,}2\)?</p>`,
          T`<p>Of 20 orders in the book, 4 come from an informed trader. You draw 5 of the 20 orders at random, <strong>without replacement</strong>. Is the number of informed orders among the 5 binomial with \(n = 5\), \(p = 0.2\)?</p>`),
        options: [
          { value: 'yes', label: L('Ja – 5 Versuche, jeder mit p = 0,2', 'Yes – 5 trials, each with p = 0.2'), why: L('Ohne Zurücklegen ändern sich die Wahrscheinlichkeiten: Nach einer informierten Order sind nur noch 3 von 19 informiert.', 'Without replacement the probabilities change: after an informed order only 3 of 19 are informed.') },
          { value: 'no', label: L('Nein – die Züge sind nicht unabhängig', 'No – the draws are not independent') },
          { value: 'poi', label: L('Nein, sie ist Poisson-verteilt', 'No, it is Poisson'), why: L('Es gibt eine feste Zahl von Zügen und höchstens 4 Treffer – kein Zählen in einem Zeitfenster.', 'There is a fixed number of draws and at most 4 hits – no counting in a time window.') }
        ],
        answer: 'no',
        scaffold: {
          body: L('<p>Die erste gezogene Order ist informiert. Wie wahrscheinlich ist auch die zweite informiert?</p>', '<p>The first order drawn is informed. How likely is the second one informed too?</p>'),
          options: [
            { value: 'a', label: '3/19' },
            { value: 'b', label: '4/20', why: L('Eine informierte Order ist schon gezogen – sie fehlt jetzt im Buch.', 'One informed order has already been drawn – it is now missing from the book.') },
            { value: 'c', label: '4/19', why: L('Von den 4 informierten ist eine schon weg.', 'One of the 4 informed orders is already gone.') }
          ],
          answer: 'a',
          explain: L(T`\(\tfrac{3}{19} \approx 0{,}158\) statt \(0{,}2\) – die Wahrscheinlichkeit ändert sich von Zug zu Zug.`, T`\(\tfrac{3}{19} \approx 0.158\) instead of \(0.2\) – the probability changes from draw to draw.`)
        },
        explain: L('<p>Ohne Zurücklegen hängt jeder Zug von den vorherigen ab (Level 2). Die Binomialverteilung braucht unabhängige Versuche mit gleichem p. Hier ist sie nur eine Näherung – eine gute, wenn man wenige aus sehr vielen zieht.</p>',
          '<p>Without replacement each draw depends on the previous ones (level 2). The binomial needs independent trials with the same p. Here it is only an approximation – a good one when you draw a few out of very many.</p>')
      },
      {
        type: 'choice',
        body: L('<p>1000 Händler senden in einer bestimmten Sekunde jeweils mit Wahrscheinlichkeit 0,002 eine Order, unabhängig voneinander. Exakt ist die Anzahl binomialverteilt. Welche Poisson-Verteilung ist eine gute Näherung?</p>',
          '<p>In a given second, each of 1000 traders sends an order with probability 0.002, independently of each other. Exactly, the number is binomial. Which Poisson distribution is a good approximation?</p>'),
        options: [
          { value: 'l2', label: T`\(\lambda = 2\)` },
          { value: 'small', label: L(T`\(\lambda = 0{,}002\)`, T`\(\lambda = 0.002\)`), why: L('λ ist die mittlere Anzahl n · p, nicht die Wahrscheinlichkeit pro Händler.', 'λ is the average number n · p, not the probability per trader.') },
          { value: 'big', label: T`\(\lambda = 1000\)`, why: L('Nicht alle 1000 senden – im Mittel nur n · p.', 'Not all 1000 send – on average only n · p.') }
        ],
        answer: 'l2',
        layout: 'grid',
        explain: L(T`<p>\(\lambda = np = 1000 \cdot 0{,}002 = 2\). Faustregel: großes \(n\), kleines \(p\) → Poisson mit \(\lambda = np\).</p>`,
          T`<p>\(\lambda = np = 1000 \cdot 0.002 = 2\). Rule of thumb: large \(n\), small \(p\) → Poisson with \(\lambda = np\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Die Anzahl der Orders pro Sekunde wird durch eine Poisson-Verteilung mit \(\lambda = ${LAM}\) angenähert.`,
          T`The number of orders per second is approximated by a Poisson distribution with \(\lambda = ${LAM}\).`),
        body: L('<p>Wie wahrscheinlich ist mit dieser Näherung eine Sekunde ganz ohne Order?</p>', '<p>Using this approximation, how likely is a second without any order?</p>'),
        answer: P0,
        answerText: 'e^(−2) ≈ ' + num(P0, 4),
        mistakes: [
          { value: 0.998, message: L('Das gilt für einen einzelnen Händler. Alle 1000 dürfen nicht senden.', 'That holds for a single trader. None of the 1000 may send.') },
          { value: P1, message: L('Das ist P(genau eine Order).', 'That is P(exactly one order).') },
          { value: 1 - P0, message: L('Das ist die Wahrscheinlichkeit für mindestens eine Order.', 'That is the probability of at least one order.') }
        ],
        explain: L(T`<p>\(P(X = 0) \approx e^{-2} \approx ${tex(P0, 4)}\). Exakt wäre es \(0{,}998^{1000} \approx ${tex(EXACT_1000, 4)}\) – die Näherung ist hervorragend.</p>`,
          T`<p>\(P(X = 0) \approx e^{-2} \approx ${tex(P0, 4)}\). Exactly, it is \(0.998^{1000} \approx ${tex(EXACT_1000, 4)}\) – the approximation is excellent.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Schalte zwischen den drei Verteilungen um und vergleiche Varianz und Mittelwert. In deinen Daten haben die Fills pro Minute den Mittelwert 4 und die Varianz 9. Passt ein Poisson-Modell?</p>',
          '<p>Switch between the three distributions and compare variance and mean. In your data, the fills per minute have mean 4 and variance 9. Does a Poisson model fit?</p>'),
        widget: compareThree,
        options: [
          { value: 'ok', label: L('Ja – Poisson passt zu jeder Zählung pro Minute', 'Yes – Poisson fits any count per minute'), why: L('Poisson verlangt Varianz = Mittelwert. 9 ist mehr als doppelt so viel wie 4.', 'Poisson requires variance = mean. 9 is more than twice 4.') },
          { value: 'over', label: L('Eher nicht – die Varianz ist viel größer als der Mittelwert', 'Hardly – the variance is much larger than the mean') },
          { value: 'bin', label: L('Binomial passt besser', 'The binomial fits better'), why: L('Binomial hat sogar Varianz < Mittelwert, denn np(1 − p) < np. Das passt noch schlechter.', 'The binomial even has variance < mean, because np(1 − p) < np. That fits even worse.') }
        ],
        answer: 'over',
        explain: L('<p>Poisson heißt Varianz = Mittelwert. Deutlich mehr Varianz deutet darauf hin, dass Fills in Schüben kommen – ein typischer Befund bei echtem Orderflow, dem du in den Prozess-Levels wieder begegnest.</p>',
          '<p>Poisson means variance = mean. Much more variance suggests that fills come in bursts – a typical finding for real order flow, which you’ll meet again in the process levels.</p>')
      },
      {
        type: 'number',
        body: L('<p>Deine Quote wird von jeder der nächsten 8 Orders unabhängig mit Wahrscheinlichkeit 0,25 getroffen. Wie wahrscheinlich sind genau 2 Treffer?</p>',
          '<p>Your quote is hit independently by each of the next 8 orders with probability 0.25. How likely are exactly 2 hits?</p>'),
        answer: NH6_BIN,
        mistakes: [
          { value: Math.pow(0.25, 2) * Math.pow(0.75, 6), message: L('Das ist eine einzelne Folge. Es gibt 28 Folgen mit genau 2 Treffern.', 'That is one single sequence. There are 28 sequences with exactly 2 hits.') },
          { value: poisP(2, 2), message: L('Das ist die Poisson-Näherung mit λ = 2. Bei nur 8 Orders ist sie zu grob – nimm die exakte Binomialverteilung.', 'That is the Poisson approximation with λ = 2. With only 8 orders it is too rough – use the exact binomial.') },
          { value: 0.25, message: L('Das ist die Trefferwahrscheinlichkeit einer Order.', 'That is the hit probability of one order.') }
        ],
        scaffold: {
          body: L('<p>Welche Verteilung hat die Anzahl der Treffer?</p>', '<p>Which distribution does the number of hits have?</p>'),
          options: [
            { value: 'bin', label: L('Binomial, n = 8, p = 0,25', 'Binomial, n = 8, p = 0.25') },
            { value: 'poi', label: 'Poisson, λ = 2', why: L('Es gibt eine feste, kleine Zahl von Orders – binomial ist exakt.', 'There is a fixed, small number of orders – the binomial is exact.') },
            { value: 'geo', label: L('Geometrisch, p = 0,25', 'Geometric, p = 0.25'), why: L('Hier wird nicht auf den ersten Treffer gewartet.', 'Nothing waits for the first hit here.') }
          ],
          answer: 'bin',
          explain: L(T`Also \(\binom{8}{2} p^2 (1-p)^6\).`, T`So \(\binom{8}{2} p^2 (1-p)^6\).`)
        },
        explain: L(T`<p>\(\binom{8}{2} \cdot 0{,}25^2 \cdot 0{,}75^6 = 28 \cdot 0{,}0625 \cdot ${tex(Math.pow(0.75, 6), 4)} \approx ${tex(NH6_BIN, 3)}\).</p>`,
          T`<p>\(\binom{8}{2} \cdot 0.25^2 \cdot 0.75^6 = 28 \cdot 0.0625 \cdot ${tex(Math.pow(0.75, 6), 4)} \approx ${tex(NH6_BIN, 3)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Deine Limit-Order wird in jeder Minute unabhängig mit Wahrscheinlichkeit 0,1 gefüllt. Wie wahrscheinlich ist es, dass sie in den ersten 5 Minuten <strong>nicht</strong> gefüllt wird?</p>',
          '<p>Your limit order gets filled independently in each minute with probability 0.1. How likely is it that it does <strong>not</strong> get filled in the first 5 minutes?</p>'),
        answer: NH6_GEO,
        mistakes: [
          { value: 1 - NH6_GEO, message: L('Das ist die Wahrscheinlichkeit, dass sie gefüllt wird.', 'That is the probability that it gets filled.') },
          { value: geomP(5, 0.1), message: L('Das ist P(T = 5): der Fill genau in Minute 5.', 'That is P(T = 5): the fill exactly in minute 5.') },
          { value: 0.5, message: L('1 − 5 · 0,1 addiert Wahrscheinlichkeiten einfach auf. Multipliziere die Wahrscheinlichkeiten für „kein Fill“.', '1 − 5 · 0.1 simply adds probabilities up. Multiply the probabilities of “no fill”.') }
        ],
        explain: L(T`<p>Geometrische Wartezeit: \(P(T > 5) = 0{,}9^5 \approx ${tex(NH6_GEO, 4)}\).</p>`, T`<p>Geometric waiting time: \(P(T > 5) = 0.9^5 \approx ${tex(NH6_GEO, 4)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Fills kommen im Mittel 2,5-mal pro Minute; die Anzahl ist Poisson-verteilt. Wie wahrscheinlich sind <strong>höchstens 1</strong> Fill in einer Minute?</p>',
          '<p>Fills come 2.5 times per minute on average; the number is Poisson distributed. How likely is <strong>at most 1</strong> fill in a minute?</p>'),
        answer: NH6_POI,
        mistakes: [
          { value: Math.exp(-2.5), message: L('Das ist nur P(X = 0). Höchstens 1 heißt: 0 oder 1.', 'That is only P(X = 0). At most 1 means: 0 or 1.') },
          { value: 2.5 * Math.exp(-2.5), message: L('Das ist nur P(X = 1). Höchstens 1 heißt: 0 oder 1.', 'That is only P(X = 1). At most 1 means: 0 or 1.') },
          { value: 1 - NH6_POI, message: L('Das ist P(X ≥ 2).', 'That is P(X ≥ 2).') }
        ],
        explain: L(T`<p>\(P(X \le 1) = e^{-2{,}5}\left(1 + 2{,}5\right) \approx ${tex(NH6_POI, 3)}\).</p>`, T`<p>\(P(X \le 1) = e^{-2.5}\left(1 + 2.5\right) \approx ${tex(NH6_POI, 3)}\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // "=" when four decimals show the value exactly, otherwise "≈" (as TeX).
  const eqSign = (x) => (Math.abs(x - Math.round(x * 1e4) / 1e4) < 1e-9 ? '=' : '\\approx');

  // "genau eine Order" / "exactly 1 order" against the plural for other k.
  const ordersWord = (k) => (k === 1 ? L('genau eine Order', 'exactly one order') : L(T`genau \(${k}\) Orders`, T`exactly \(${k}\) orders`));

  // "2, 5 oder 8 €" / "€2, €5 or €8"
  const eurList = (xs) => L(xs.slice(0, -1).join(', ') + ' oder ' + xs[xs.length - 1] + ' €',
    xs.slice(0, -1).map((x) => '€' + x).join(', ') + ' or €' + xs[xs.length - 1]);

  function spreadTask(rng) {
    const m = rng.int(4, 9);
    const d = rng.int(1, 4);
    const three = rng.bernoulli(0.5);
    const xs = three ? [m - d, m, m + d] : [m - d, m + d];
    const k = xs.length;
    const sq = xs.map((x) => (x - m) * (x - m));
    const sumSq = sq.reduce((a, b) => a + b, 0);
    const answer = sumSq / k;
    const share = three ? '⅓' : '½';
    return {
      prompt: L('<p>Ein Spiel zahlt ' + eurList(xs) + ' aus, jeden Betrag mit Wahrscheinlichkeit ' + share + '. Wie groß ist die Varianz der Auszahlung (in €²)?</p>',
        '<p>A game pays out ' + eurList(xs) + ', each amount with probability ' + share + '. What is the variance of the payout (in €²)?</p>'),
      answer,
      percentHint: false,
      hints: [
        L(T`Der Erwartungswert ist \(\mu = ${m}\).`, T`The expected value is \(\mu = ${m}\).`),
        L('Quadriere die Abweichungen x − μ und bilde ihren Mittelwert.', 'Square the deviations x − μ and take their average.')
      ],
      solution: L(T`\(\mu = ${m}\). Quadrierte Abweichungen: \(${sq.join(', ')}\). Varianz \(\tfrac{${sumSq}}{${k}} ${eqSign(answer)} ${tex(answer, 4)}\).`,
        T`\(\mu = ${m}\). Squared deviations: \(${sq.join(', ')}\). Variance \(\tfrac{${sumSq}}{${k}} ${eqSign(answer)} ${tex(answer, 4)}\).`),
      mistakes: distinct(answer, [
        { value: 0, message: L('Das ist die mittlere Abweichung mit Vorzeichen – sie ist immer 0. Quadriere die Abweichungen.', 'That is the average deviation with signs – it is always 0. Square the deviations.') },
        { value: (2 * d) / k, message: L('Das ist der mittlere Abstand. Für die Varianz werden die Abweichungen quadriert.', 'That is the average distance. For the variance the deviations are squared.') },
        { value: sumSq, message: L('Gewichte jedes Quadrat noch mit seiner Wahrscheinlichkeit.', 'You still need to weight each square by its probability.') }
      ])
    };
  }

  const P_LIST = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.55, 0.6, 0.7, 0.8, 0.9];

  function bernoulliTask(rng) {
    const p = rng.pick(P_LIST);
    const answer = p * (1 - p);
    const order = rng.bernoulli(0.5);
    return {
      prompt: order
        ? L(T`<p>Eine Order trifft deine Quote mit Wahrscheinlichkeit \(${tex(p)}\). Sei \(X = 1\) bei einem Treffer, sonst \(X = 0\). Wie groß ist \(\operatorname{Var}(X)\)?</p>`,
          T`<p>An order hits your quote with probability \(${tex(p)}\). Let \(X = 1\) for a hit, otherwise \(X = 0\). What is \(\operatorname{Var}(X)\)?</p>`)
        : L(T`<p>Ein Bauteil ist mit Wahrscheinlichkeit \(${tex(p)}\) defekt. Der Indikator \(X\) ist 1 bei einem Defekt, sonst 0. Wie groß ist \(\operatorname{Var}(X)\)?</p>`,
          T`<p>A component is faulty with probability \(${tex(p)}\). The indicator \(X\) is 1 if it is faulty, otherwise 0. What is \(\operatorname{Var}(X)\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Für eine Bernoulli-Variable gilt \(\operatorname{Var}(X) = p(1-p)\).`, T`For a Bernoulli variable, \(\operatorname{Var}(X) = p(1-p)\).`)],
      solution: T`\(\operatorname{Var}(X) = p(1-p) = ${tex(p)} \cdot ${tex(1 - p)} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: p, message: L('Das ist E[X] = p. Die Varianz ist p(1 − p).', 'That is E[X] = p. The variance is p(1 − p).') },
        { value: p * p, message: L('Das ist μ² = p². Die Varianz ist E[X²] − μ² = p − p².', 'That is μ² = p². The variance is E[X²] − μ² = p − p².') },
        { value: Math.sqrt(answer), message: L('Das ist die Standardabweichung. Gefragt ist die Varianz.', 'That is the standard deviation. The question asks for the variance.') }
      ])
    };
  }

  const BIN_P = [0.1, 0.2, 0.25, 0.3, 0.4, 0.5];

  function binomMomentTask(rng) {
    const n = rng.int(2, 12) * 5;
    const p = rng.pick(BIN_P);
    const askVar = rng.bernoulli(0.5);
    const mean = n * p;
    const v = n * p * (1 - p);
    const answer = askVar ? v : mean;
    const what = askVar ? L('die Varianz', 'the variance') : L('der Erwartungswert', 'the expected value');
    return {
      prompt: L(T`<p>Jede von \(${n}\) Orders trifft deine Quote unabhängig mit Wahrscheinlichkeit \(${tex(p)}\). Wie groß ist <strong>${what}</strong> der Anzahl der Fills?</p>`,
        T`<p>Each of \(${n}\) orders hits your quote independently with probability \(${tex(p)}\). What is <strong>${what}</strong> of the number of fills?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`Binomialverteilung: \(E[X] = np\), \(\operatorname{Var}(X) = np(1-p)\).`, T`Binomial distribution: \(E[X] = np\), \(\operatorname{Var}(X) = np(1-p)\).`)],
      solution: askVar
        ? T`\(np(1-p) = ${n} \cdot ${tex(p)} \cdot ${tex(1 - p)} = ${tex(v)}\).`
        : T`\(np = ${n} \cdot ${tex(p)} = ${tex(mean)}\).`,
      mistakes: distinct(answer, askVar
        ? [
          { value: mean, message: L('Das ist der Erwartungswert np.', 'That is the expected value np.') },
          { value: p * (1 - p), message: L('Das ist p(1 − p) für eine einzelne Order. Mal n.', 'That is p(1 − p) for a single order. Multiply by n.') },
          { value: Math.sqrt(v), message: L('Das ist die Standardabweichung.', 'That is the standard deviation.') }
        ]
        : [
          { value: v, message: L('Das ist die Varianz np(1 − p).', 'That is the variance np(1 − p).') },
          { value: n * (1 - p), message: L('Das ist die erwartete Zahl der Orders, die nicht treffen.', 'That is the expected number of orders that miss.') }
        ])
    };
  }

  function geomMeanTask(rng) {
    const kind = rng.pick(['die', 'coin', 'order', 'order', 'double']);
    let p;
    let prompt;
    if (kind === 'die') {
      p = 1 / 6;
      prompt = L('<p>Du würfelst, bis die erste 6 fällt. Wie viele Würfe brauchst du im Mittel (den Wurf mit der 6 mitgezählt)?</p>',
        '<p>You roll a die until the first 6. How many rolls do you need on average (counting the roll with the 6)?</p>');
    } else if (kind === 'coin') {
      p = 0.5;
      prompt = L('<p>Du wirfst eine faire Münze, bis zum ersten Mal Kopf fällt. Wie viele Würfe brauchst du im Mittel (den letzten mitgezählt)?</p>',
        '<p>You toss a fair coin until heads comes up for the first time. How many tosses do you need on average (counting the last one)?</p>');
    } else if (kind === 'double') {
      p = 1 / 6;
      prompt = L('<p>Du wirfst zwei Würfel, bis zum ersten Mal ein Pasch fällt (Wahrscheinlichkeit 1/6 pro Wurf). Wie viele Würfe brauchst du im Mittel (den letzten mitgezählt)?</p>',
        '<p>You roll two dice until doubles come up for the first time (probability 1/6 per roll). How many rolls do you need on average (counting the last one)?</p>');
    } else {
      p = rng.pick([0.05, 0.1, 0.2, 0.25, 0.4, 0.5]);
      prompt = L(T`<p>Deine Limit-Order wird in jeder Minute unabhängig mit Wahrscheinlichkeit \(${tex(p)}\) gefüllt. Wie viele Minuten dauert es im Mittel bis zum Fill (die Minute des Fills mitgezählt)?</p>`,
        T`<p>Your limit order gets filled independently in each minute with probability \(${tex(p)}\). On average, how many minutes does it take until the fill (counting the minute of the fill)?</p>`);
    }
    const answer = 1 / p;
    return {
      prompt,
      answer,
      percentHint: false,
      hints: [L(T`Geometrische Wartezeit: \(E[T] = \tfrac1p\).`, T`Geometric waiting time: \(E[T] = \tfrac1p\).`)],
      solution: T`\(E[T] = \tfrac{1}{p} = \tfrac{1}{${kind === 'die' || kind === 'double' ? '1/6' : tex(p)}} = ${tex(answer, 3)}\).`,
      mistakes: distinct(answer, [
        { value: p, message: L('Das ist die Erfolgswahrscheinlichkeit pro Versuch, nicht die Wartezeit.', 'That is the success probability per trial, not the waiting time.') },
        { value: answer - 1, message: L('Das zählt nur die Fehlversuche davor. Der erfolgreiche Versuch zählt mit.', 'That counts only the failed trials before. The successful trial counts too.') }
      ])
    };
  }

  function poissonPointTask(rng) {
    const lam = rng.pick([0.5, 1, 1.5, 2, 2.5, 3, 4]);
    const k = rng.int(0, 3);
    const answer = poisP(k, lam);
    return {
      prompt: L(T`<p>An deiner Quote ${lam === 1 ? 'kommt' : 'kommen'} im Mittel \(${tex(lam)}\) ${lam === 1 ? 'Order' : 'Orders'} pro Minute an; die Anzahl pro Minute ist Poisson-verteilt. Wie wahrscheinlich ${k === 1 ? 'ist' : 'sind'} ${ordersWord(k)} in einer Minute?</p>`,
        T`<p>On average \(${tex(lam)}\) ${lam === 1 ? 'order per minute arrives' : 'orders per minute arrive'} at your quote; the number per minute is Poisson distributed. How likely ${k === 1 ? 'is' : 'are'} ${ordersWord(k)} in a minute?</p>`),
      answer,
      hints: [L(T`\(P(X = k) = e^{-\lambda}\frac{\lambda^k}{k!}\) mit \(\lambda = ${tex(lam)}\).`, T`\(P(X = k) = e^{-\lambda}\frac{\lambda^k}{k!}\) with \(\lambda = ${tex(lam)}\).`)],
      solution: T`\(P(X = ${k}) = e^{-${tex(lam)}} \cdot \frac{${tex(lam)}^{${k}}}{${k}!} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: Math.exp(-lam) * Math.pow(lam, k), message: L('Teile noch durch k!.', 'You still need to divide by k!.') },
        { value: Math.exp(-lam), message: L('Das ist P(X = 0).', 'That is P(X = 0).') },
        { value: Math.pow(lam, k) / fact(k), message: L('Der Faktor e^(−λ) fehlt.', 'The factor e^(−λ) is missing.') }
      ])
    };
  }

  const FILL_DISTS = [
    [[0, 1, 2], [0.5, 0.3, 0.2]],
    [[0, 1, 2], [0.4, 0.4, 0.2]],
    [[0, 1, 2], [0.3, 0.5, 0.2]],
    [[0, 1, 2], [0.6, 0.3, 0.1]],
    [[0, 1, 2], [0.2, 0.5, 0.3]],
    [[0, 1, 2], [0.1, 0.6, 0.3]],
    [[0, 1, 2, 3], [0.4, 0.3, 0.2, 0.1]],
    [[0, 1, 2, 3], [0.1, 0.4, 0.4, 0.1]],
    [[0, 1, 2, 3], [0.3, 0.3, 0.2, 0.2]],
    [[0, 1, 2, 3], [0.2, 0.3, 0.3, 0.2]],
    [[0, 1, 2, 3], [0.5, 0.2, 0.2, 0.1]]
  ];

  function shortcutTask(rng) {
    const [xs, ps] = rng.pick(FILL_DISTS);
    const m = moments(xs, ps);
    const answer = m.v;
    return {
      prompt: L('<p>Die Anzahl der Fills pro Minute an einer Quote ist so verteilt:</p>', '<p>The number of fills per minute on a quote has this distribution:</p>') +
        pmfTable(L('Fills', 'Fills'), xs, [[L('Wahrscheinlichkeit', 'Probability'), ps]]) +
        L('<p>Wie groß ist die Varianz?</p>', '<p>What is the variance?</p>'),
      answer,
      percentHint: false,
      hints: [
        L(T`Berechne \(\mu = E[X]\) und \(E[X^2]\).`, T`Calculate \(\mu = E[X]\) and \(E[X^2]\).`),
        T`\(\operatorname{Var}(X) = E[X^2] - \mu^2\).`
      ],
      solution: T`\(\mu = ${tex(m.mu)}\), \(E[X^2] = ${tex(m.ex2)}\), \(\operatorname{Var}(X) = ${tex(m.ex2)} - ${tex(m.mu)}^2 = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: m.ex2, message: L('Das ist E[X²]. Ziehe noch μ² ab.', 'That is E[X²]. You still need to subtract μ².') },
        { value: m.ex2 - m.mu, message: L('μ muss quadriert werden.', 'μ has to be squared.') },
        { value: m.mu, message: L('Das ist der Erwartungswert μ.', 'That is the expected value μ.') }
      ])
    };
  }

  function linearTask(rng) {
    const a = rng.pick([-3, -2, 2, 3, 4, 5, 10]);
    let b = rng.int(-10, 10);
    if (b === 0) b = 5;
    const askSd = rng.bernoulli(0.5);
    const yTex = T`Y = ${a}X ${b > 0 ? '+' : '-'} ${Math.abs(b)}`;
    if (askSd) {
      const s = rng.pick([0.5, 0.8, 1.2, 1.5, 2, 3]);
      const answer = Math.abs(a) * s;
      return {
        prompt: L(T`<p>\(X\) hat die Standardabweichung \(\sigma_X = ${tex(s)}\). Wie groß ist die Standardabweichung von \(${yTex}\)?</p>`,
          T`<p>\(X\) has standard deviation \(\sigma_X = ${tex(s)}\). What is the standard deviation of \(${yTex}\)?</p>`),
        answer,
        percentHint: false,
        hints: [L(T`\(\sigma_{aX+b} = |a|\,\sigma_X\): Die Verschiebung \(b\) spielt keine Rolle.`, T`\(\sigma_{aX+b} = |a|\,\sigma_X\): the shift \(b\) plays no role.`)],
        solution: T`\(\sigma_Y = |${a}| \cdot ${tex(s)} = ${tex(answer)}\).`,
        mistakes: distinct(answer, [
          { value: a * a * s, message: L('Mit a² skaliert die Varianz, die Standardabweichung nur mit |a|.', 'The variance scales with a², the standard deviation only with |a|.') },
          { value: answer + b, message: L('Die Verschiebung b ändert die Streuung nicht.', 'The shift b does not change the spread.') },
          { value: a * s, message: L('Eine Standardabweichung ist nie negativ: |a| statt a.', 'A standard deviation is never negative: |a| instead of a.') },
          { value: a * a * s * s, message: L('Das ist die Varianz von Y. Gefragt ist die Standardabweichung.', 'That is the variance of Y. The question asks for the standard deviation.') }
        ])
      };
    }
    const v = rng.pick([0.5, 1.2, 2, 2.5, 3, 4]);
    const answer = a * a * v;
    return {
      prompt: L(T`<p>\(X\) hat die Varianz \(\operatorname{Var}(X) = ${tex(v)}\). Wie groß ist \(\operatorname{Var}(Y)\) für \(${yTex}\)?</p>`,
        T`<p>\(X\) has variance \(\operatorname{Var}(X) = ${tex(v)}\). What is \(\operatorname{Var}(Y)\) for \(${yTex}\)?</p>`),
      answer,
      percentHint: false,
      hints: [L(T`\(\operatorname{Var}(aX + b) = a^2 \operatorname{Var}(X)\).`, T`\(\operatorname{Var}(aX + b) = a^2 \operatorname{Var}(X)\).`)],
      solution: T`\(\operatorname{Var}(Y) = (${a})^2 \cdot ${tex(v)} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: a * v, message: L('Der Faktor a geht quadriert ein.', 'The factor a enters squared.') },
        { value: answer + b, message: L('Die Verschiebung b ändert die Varianz nicht.', 'The shift b does not change the variance.') },
        { value: Math.abs(a) * v, message: L('Der Faktor a geht quadriert ein, nicht als Betrag.', 'The factor a enters squared, not as an absolute value.') }
      ])
    };
  }

  function binomPointTask(rng) {
    let n, p, k, answer;
    do { // drawn again when the answer happens to repeat p (0.3025 for p = 0.3)
      n = rng.int(4, 10);
      p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6]);
      k = rng.int(0, n);
      for (let tries = 0; binomP(k, n, p) < 0.02 && tries < 20; tries += 1) k = rng.int(0, n);
      if (binomP(k, n, p) < 0.02) k = Math.floor((n + 1) * p);
      answer = binomP(k, n, p);
    } while (SL.ui.isCorrect(p, { answer }));
    const coin = p === 0.5 && rng.bernoulli(0.5);
    return {
      prompt: coin
        ? L(T`<p>Eine faire Münze wird \(${n}\)-mal geworfen. Wie wahrscheinlich ist genau \(${k}\)-mal Kopf?</p>`,
          T`<p>A fair coin is tossed \(${n}\) times. How likely ${k === 1 ? 'is' : 'are'} exactly \(${k}\) ${k === 1 ? 'head' : 'heads'}?</p>`)
        : L(T`<p>Jede von \(${n}\) Orders trifft deine Quote unabhängig mit Wahrscheinlichkeit \(${tex(p)}\). Wie wahrscheinlich ${k === 1 ? 'ist genau ein Fill' : T`sind genau \(${k}\) Fills`}?</p>`,
          T`<p>Each of \(${n}\) orders hits your quote independently with probability \(${tex(p)}\). How likely ${k === 1 ? 'is exactly one fill' : T`are exactly \(${k}\) fills`}?</p>`),
      answer,
      hints: [
        T`\(P(X = k) = \binom{n}{k} p^k (1-p)^{n-k}\).`,
        L(T`\(\binom{${n}}{${k}} = ${choose(n, k)}\).`, T`\(\binom{${n}}{${k}} = ${choose(n, k)}\).`)
      ],
      solution: T`\(\binom{${n}}{${k}} \cdot ${tex(p)}^{${k}} \cdot ${tex(1 - p)}^{${n - k}} = ${choose(n, k)} \cdot ${tex(p)}^{${k}} \cdot ${tex(1 - p)}^{${n - k}} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: Math.pow(p, k) * Math.pow(1 - p, n - k), message: L('Das ist eine einzelne Folge. Multipliziere mit der Anzahl der Folgen.', 'That is one single sequence. Multiply by the number of sequences.') },
        { value: choose(n, k) * Math.pow(p, k), message: L('Es fehlt der Faktor (1 − p)^(n − k) für die Fehlversuche.', 'The factor (1 − p)^(n − k) for the misses is missing.') },
        { value: k / n, message: L('k/n ist ein Anteil, keine Wahrscheinlichkeit.', 'k/n is a share, not a probability.') }
      ])
    };
  }

  function geomTailTask(rng) {
    const p = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5]);
    const k = rng.int(2, 8);
    const kind = rng.pick(['tail', 'exact', 'within']);
    const q = 1 - p;
    const answer = kind === 'tail' ? Math.pow(q, k) : kind === 'exact' ? geomP(k, p) : 1 - Math.pow(q, k);
    const ask = {
      tail: L('dass sie in den ersten ' + k + ' Minuten <strong>nicht</strong> gefüllt wird', 'that it is <strong>not</strong> filled in the first ' + k + ' minutes'),
      exact: L('dass der Fill <strong>genau in Minute ' + k + '</strong> kommt', 'that the fill comes <strong>exactly in minute ' + k + '</strong>'),
      within: L('dass sie <strong>spätestens in Minute ' + k + '</strong> gefüllt wird', 'that it is filled <strong>by minute ' + k + ' at the latest</strong>')
    }[kind];
    const solution = {
      tail: T`\(P(T > ${k}) = ${tex(q)}^{${k}} \approx ${tex(answer, 4)}\).`,
      exact: T`\(P(T = ${k}) = ${tex(q)}^{${k - 1}} \cdot ${tex(p)} \approx ${tex(answer, 4)}\).`,
      within: T`\(P(T \le ${k}) = 1 - ${tex(q)}^{${k}} \approx ${tex(answer, 4)}\).`
    }[kind];
    return {
      prompt: L(T`<p>Deine Limit-Order wird in jeder Minute unabhängig mit Wahrscheinlichkeit \(${tex(p)}\) gefüllt. Wie wahrscheinlich ist es, ${ask}?</p>`,
        T`<p>Your limit order gets filled independently in each minute with probability \(${tex(p)}\). How likely is it ${ask}?</p>`),
      answer,
      hints: [L(T`Geometrisch: \(P(T = k) = (1-p)^{k-1}p\) und \(P(T > k) = (1-p)^k\).`, T`Geometric: \(P(T = k) = (1-p)^{k-1}p\) and \(P(T > k) = (1-p)^k\).`)],
      solution,
      mistakes: distinct(answer, [
        { value: Math.pow(q, k), message: L(T`Das ist \(P(T > ${k})\): kein Fill in den ersten ${k} Minuten.`, T`That is \(P(T > ${k})\): no fill in the first ${k} minutes.`) },
        { value: 1 - Math.pow(q, k), message: L(T`Das ist \(P(T \le ${k})\): ein Fill bis Minute ${k}.`, T`That is \(P(T \le ${k})\): a fill by minute ${k}.`) },
        { value: geomP(k, p), message: L(T`Das ist \(P(T = ${k})\): der Fill genau in Minute ${k}.`, T`That is \(P(T = ${k})\): the fill exactly in minute ${k}.`) },
        { value: Math.pow(q, k - 1), message: L('Zähle die Minuten noch einmal: Es geht um ' + k + ' Minuten.', 'Count the minutes again: it is about ' + k + ' minutes.') },
        { value: k * p, message: L('Wahrscheinlichkeiten pro Minute einfach zu addieren, zählt Überschneidungen falsch.', 'Simply adding the probabilities per minute miscounts the overlaps.') }
      ])
    };
  }

  function poissonAtLeastTask(rng) {
    const lam = rng.pick([0.5, 1, 1.5, 2, 2.5, 3, 4]);
    const kind = rng.pick(['atLeast1', 'atMost1', 'atLeast2']);
    const p0 = Math.exp(-lam);
    const p1 = lam * p0;
    const answer = kind === 'atLeast1' ? 1 - p0 : kind === 'atMost1' ? p0 + p1 : 1 - p0 - p1;
    const ask = { atLeast1: L('mindestens ein Fill', 'at least one fill'), atMost1: L('höchstens ein Fill', 'at most one fill'), atLeast2: L('mindestens zwei Fills', 'at least two fills') }[kind];
    const solution = {
      atLeast1: T`\(1 - e^{-${tex(lam)}} \approx ${tex(answer, 4)}\).`,
      atMost1: T`\(e^{-${tex(lam)}}(1 + ${tex(lam)}) \approx ${tex(answer, 4)}\).`,
      atLeast2: T`\(1 - e^{-${tex(lam)}}(1 + ${tex(lam)}) \approx ${tex(answer, 4)}\).`
    }[kind];
    return {
      prompt: L(T`<p>Fills an deiner Quote kommen im Mittel \(${tex(lam)}\)-mal pro Minute; die Anzahl ist Poisson-verteilt. Wie wahrscheinlich ist <strong>${ask}</strong> in einer Minute?</p>`,
        T`<p>Fills on your quote come ${lam === 1 ? 'once' : T`\(${tex(lam)}\) times`} per minute on average; the number is Poisson distributed. How likely is <strong>${ask}</strong> in a minute?</p>`),
      answer,
      hints: [
        L(T`\(P(X = 0) = e^{-\lambda}\), \(P(X = 1) = \lambda e^{-\lambda}\).`, T`\(P(X = 0) = e^{-\lambda}\), \(P(X = 1) = \lambda e^{-\lambda}\).`),
        L('„Mindestens“ geht am schnellsten über das Gegenereignis.', '“At least” is quickest via the complement.')
      ],
      solution,
      mistakes: distinct(answer, [
        { value: p0, message: L('Das ist P(X = 0).', 'That is P(X = 0).') },
        { value: p1, message: L('Das ist P(X = 1).', 'That is P(X = 1).') },
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit des Gegenereignisses.', 'That is the probability of the complement.') },
        { value: 1 - p1, message: {
          atLeast1: L('Das Gegenereignis ist „kein Fill“, also X = 0. Ziehe P(X = 0) ab, nicht P(X = 1).', 'The complement is “no fill”, that is X = 0. Subtract P(X = 0), not P(X = 1).'),
          atMost1: L('Das ist P(X ≠ 1). „Höchstens ein Fill“ heißt X = 0 oder X = 1.', 'That is P(X ≠ 1). “At most one fill” means X = 0 or X = 1.'),
          atLeast2: L('Zum Gegenereignis gehören hier mehrere Werte – prüfe, welche.', 'The complement contains several values here – check which ones.')
        }[kind] }
      ])
    };
  }

  const SCENARIOS = [
    { text: L('die Anzahl der Fills unter den nächsten 25 Orders, wenn jede unabhängig mit Wahrscheinlichkeit 0,2 trifft', 'the number of fills among the next 25 orders if each hits independently with probability 0.2'), answer: 'bin' },
    { text: L('die Anzahl der Orders bis zum ersten Fill deiner Quote (jede trifft unabhängig mit derselben Wahrscheinlichkeit)', 'the number of orders until the first fill on your quote (each hits independently with the same probability)'), answer: 'geo' },
    { text: L('die Anzahl der Marktorders, die in einer Minute an der Börse eintreffen, wenn viele Händler unabhängig voneinander senden', 'the number of market orders arriving at the exchange in one minute, if many traders send independently of each other'), answer: 'poi' },
    { text: L('ob die nächste Order ein Kauf ist (1) oder nicht (0)', 'whether the next order is a buy (1) or not (0)'), answer: 'bern' },
    { text: L('die Anzahl der Würfe mit zwei Würfeln bis zum ersten Pasch', 'the number of rolls of two dice until the first doubles'), answer: 'geo' },
    { text: L('die Anzahl der Pasche in 12 Würfen mit zwei Würfeln', 'the number of doubles in 12 rolls of two dice'), answer: 'bin' },
    { text: L('die Anzahl der Stornierungen pro Sekunde in einem großen Orderbuch, wenn viele Händler unabhängig voneinander stornieren', 'the number of cancellations per second in a large order book, if many traders cancel independently of each other'), answer: 'poi' },
    { text: L('ob deine Quote in der nächsten Sekunde getroffen wird (ja = 1, nein = 0)', 'whether your quote gets hit in the next second (yes = 1, no = 0)'), answer: 'bern' },
    { text: L('die Anzahl der Handelstage bis zum ersten Verlusttag, wenn jeder Tag unabhängig mit derselben Wahrscheinlichkeit ein Verlusttag ist', 'the number of trading days until the first losing day, if each day is independently a losing day with the same probability'), answer: 'geo' },
    { text: L('die Anzahl der Sechsen in 30 Würfen', 'the number of sixes in 30 rolls of a die'), answer: 'bin' }
  ];

  const DIST_WHY = {
    bern: L('Bernoulli beschreibt einen einzelnen Versuch mit Ergebnis 0 oder 1.', 'Bernoulli describes a single trial with outcome 0 or 1.'),
    bin: L('Binomial braucht eine feste Zahl unabhängiger Versuche; gezählt werden die Erfolge.', 'The binomial needs a fixed number of independent trials; it counts the successes.'),
    geo: L('Geometrisch zählt die Versuche bis zum ersten Erfolg.', 'Geometric counts the trials until the first success.'),
    poi: L('Poisson zählt Ereignisse in einem Zeitfenster, die einzeln und unabhängig voneinander eintreffen – ohne feste Zahl von Versuchen.', 'Poisson counts events in a time window that arrive one at a time and independently of each other – without a fixed number of trials.')
  };

  function whichDistTask(rng) {
    const s = rng.pick(SCENARIOS);
    return {
      type: 'choice',
      prompt: L('<p>Welche Verteilung passt am besten zu: <strong>' + s.text + '</strong>?</p>', '<p>Which distribution fits best: <strong>' + s.text + '</strong>?</p>'),
      options: ['bern', 'bin', 'geo', 'poi'].map((v) => (v === s.answer ? { value: v, label: DIST_LABEL[v] } : { value: v, label: DIST_LABEL[v], why: DIST_WHY[v] })),
      answer: s.answer,
      hints: [L('Frag dich: Ein einziger Versuch? Eine feste Zahl von Versuchen? Warten auf den ersten Erfolg? Zählen in einem Zeitfenster?', 'Ask yourself: a single trial? A fixed number of trials? Waiting for the first success? Counting in a time window?')],
      solution: DIST_LABEL[s.answer] + ': ' + DIST_WHY[s.answer]
    };
  }

  const BACK_P = [0.1, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8];

  function binomBackwardsTask(rng) {
    const p = rng.pick(BACK_P);
    const n = rng.int(2, 12) * 4;
    const mean = Math.round(n * p * 1e6) / 1e6;
    const v = Math.round(n * p * (1 - p) * 1e6) / 1e6;
    const askN = rng.bernoulli(0.5);
    const given = L(T`<p>Die Anzahl der Fills unter \(n\) Orders ist binomialverteilt mit Erwartungswert \(${tex(mean)}\) und Varianz \(${tex(v)}\).</p>`,
      T`<p>The number of fills among \(n\) orders is binomial with expected value \(${tex(mean)}\) and variance \(${tex(v)}\).</p>`);
    const hints = [
      L(T`Teile die Varianz durch den Erwartungswert: \(\frac{np(1-p)}{np} = 1 - p\).`, T`Divide the variance by the expected value: \(\frac{np(1-p)}{np} = 1 - p\).`),
      L(T`Mit \(p\) folgt \(n = \frac{E[X]}{p}\).`, T`With \(p\) known, \(n = \frac{E[X]}{p}\).`)
    ];
    const pStep = T`\(1 - p = \frac{${tex(v)}}{${tex(mean)}} = ${tex(1 - p)}\)`;
    if (askN) {
      const t = { answer: n, tol: COUNT, percentHint: false };
      return Object.assign(t, {
        prompt: given + L(T`<p>Wie groß ist \(n\)?</p>`, T`<p>What is \(n\)?</p>`),
        hints,
        solution: L(T`${pStep}, also \(p = ${tex(p)}\) und \(n = \frac{${tex(mean)}}{${tex(p)}} = ${n}\).`, T`${pStep}, so \(p = ${tex(p)}\) and \(n = \frac{${tex(mean)}}{${tex(p)}} = ${n}\).`),
        mistakes: distinct(n, [
          { value: (mean * mean) / v, message: L(T`Du hast \(1 - p\) als \(p\) verwendet. \(\frac{\text{Var}}{E}\) ist \(1 - p\).`, T`You used \(1 - p\) as \(p\). \(\frac{\text{Var}}{E}\) is \(1 - p\).`) },
          { value: mean, message: L('Das ist der Erwartungswert np, nicht n.', 'That is the expected value np, not n.') }
        ], COUNT)
      });
    }
    return {
      prompt: given + L(T`<p>Wie groß ist die Trefferwahrscheinlichkeit \(p\)?</p>`, T`<p>What is the hit probability \(p\)?</p>`),
      answer: p,
      hints,
      solution: L(T`${pStep}, also \(p = ${tex(p)}\).`, T`${pStep}, so \(p = ${tex(p)}\).`),
      mistakes: distinct(p, [
        { value: v / mean, message: L(T`Das ist \(1 - p\). Gesucht ist \(p\).`, T`That is \(1 - p\). You need \(p\).`) },
        { value: mean / v, message: L('Teile die Varianz durch den Erwartungswert, nicht umgekehrt.', 'Divide the variance by the expected value, not the other way round.') }
      ])
    };
  }

  function memorylessTask(rng) {
    const p = rng.pick([0.1, 0.15, 0.2, 0.25, 0.3, 0.4]);
    const m = rng.int(3, 10);
    const k = rng.int(2, 5);
    const q = 1 - p;
    const setup = L(T`<p>Deine Limit-Order wird in jeder Minute unabhängig mit Wahrscheinlichkeit \(${tex(p)}\) gefüllt. Sie ist nach ${m} Minuten noch nicht gefüllt.</p>`,
      T`<p>Your limit order gets filled independently in each minute with probability \(${tex(p)}\). After ${m} minutes it is still not filled.</p>`);
    if (rng.bernoulli(0.5)) {
      const answer = 1 / p;
      return {
        prompt: setup + L('<p>Wie viele <strong>weitere</strong> Minuten dauert es von jetzt an im Mittel bis zum Fill (die Minute des Fills mitgezählt)?</p>',
          '<p>On average, how many <strong>more</strong> minutes does it take from now until the fill (counting the minute of the fill)?</p>'),
        answer,
        percentHint: false,
        hints: [L('Die geometrische Verteilung ist gedächtnislos: Nach jeder Minute ohne Fill beginnt das Warten neu.', 'The geometric distribution is memoryless: after every minute without a fill the wait starts afresh.')],
        solution: L(T`Gedächtnislos: Die restliche Wartezeit ist wieder geometrisch mit \(p = ${tex(p)}\), also im Mittel \(\tfrac1p = ${tex(answer, 3)}\) Minuten – egal, wie lange du schon wartest.`,
          T`Memoryless: the remaining wait is geometric again with \(p = ${tex(p)}\), so on average \(\tfrac1p = ${tex(answer, 3)}\) minutes – no matter how long you have already waited.`),
        mistakes: distinct(answer, [
          { value: answer - m, message: L('Die Order ist nicht „überfällig“: Die vergangenen Minuten verkürzen die Wartezeit nicht.', 'The order is not “overdue”: the minutes that have passed do not shorten the wait.') },
          { value: answer + m, message: L('Gefragt ist die Wartezeit ab jetzt, nicht ab dem Start.', 'The question asks for the wait from now on, not from the start.') },
          { value: answer - 1, message: L('Die Minute des Fills zählt mit.', 'The minute of the fill counts too.') }
        ])
      };
    }
    const answer = Math.pow(q, k);
    return {
      prompt: setup + L('<p>Wie wahrscheinlich ist es, dass sie auch in den nächsten ' + k + ' Minuten nicht gefüllt wird?</p>',
        '<p>How likely is it that it is not filled in the next ' + k + ' minutes either?</p>'),
      answer,
      hints: [L(T`Gedächtnislosigkeit: \(P(T > m + k \mid T > m) = P(T > k) = (1-p)^k\).`, T`Memorylessness: \(P(T > m + k \mid T > m) = P(T > k) = (1-p)^k\).`)],
      solution: T`\(P(T > ${m + k} \mid T > ${m}) = ${tex(q)}^{${k}} \approx ${tex(answer, 4)}\).`,
      mistakes: distinct(answer, [
        { value: Math.pow(q, m + k), message: L('Die ersten ' + m + ' Minuten sind schon ohne Fill vorbei. Es zählen nur die nächsten ' + k + '.', 'The first ' + m + ' minutes have already passed without a fill. Only the next ' + k + ' count.') },
        { value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit, dass sie in diesen Minuten gefüllt wird.', 'That is the probability that it gets filled in those minutes.') },
        { value: Math.pow(q, m), message: L('Gefragt sind die nächsten ' + k + ' Minuten.', 'The question is about the next ' + k + ' minutes.') }
      ])
    };
  }

  function pnlSdTask(rng) {
    const n = rng.int(2, 10) * 5;
    let p, a;
    do { // not a²p(1 − p) = 1 (2 ticks at p = 0.5), where the variance would just repeat n
      p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4, 0.5]);
      a = rng.int(2, 5);
    } while (a * a * p * (1 - p) === 1);
    const c = rng.int(1, 10);
    const v = n * p * (1 - p);
    const askSd = rng.bernoulli(0.6);
    const answer = askSd ? a * Math.sqrt(v) : a * a * v;
    const what = askSd ? L('die Standardabweichung', 'the standard deviation') : L('die Varianz', 'the variance');
    return {
      prompt: L(T`<p>Jede von \(${n}\) Orders trifft deine Quote unabhängig mit Wahrscheinlichkeit \(${tex(p)}\). Jeder Fill bringt ${a} Ticks, dazu kommen feste Kosten von ${c} ${c === 1 ? 'Tick' : 'Ticks'}: Der Gewinn ist \(G = ${a}X - ${c}\), wobei \(X\) die Anzahl der Fills ist. Wie groß ist <strong>${what}</strong> von \(G\)?</p>`,
        T`<p>Each of \(${n}\) orders hits your quote independently with probability \(${tex(p)}\). Each fill brings ${a} ticks, and there are fixed costs of ${c} ${c === 1 ? 'tick' : 'ticks'}: the profit is \(G = ${a}X - ${c}\), where \(X\) is the number of fills. What is <strong>${what}</strong> of \(G\)?</p>`),
      answer,
      percentHint: false,
      hints: [
        L(T`\(X\) ist binomialverteilt: \(\operatorname{Var}(X) = np(1-p)\).`, T`\(X\) is binomial: \(\operatorname{Var}(X) = np(1-p)\).`),
        L(T`\(\operatorname{Var}(aX - c) = a^2 \operatorname{Var}(X)\) und \(\sigma_{aX - c} = |a|\,\sigma_X\).`, T`\(\operatorname{Var}(aX - c) = a^2 \operatorname{Var}(X)\) and \(\sigma_{aX - c} = |a|\,\sigma_X\).`)
      ],
      solution: askSd
        ? T`\(\operatorname{Var}(X) = ${n} \cdot ${tex(p)} \cdot ${tex(1 - p)} = ${tex(v)}\), \(\sigma_G = ${a} \cdot \sqrt{${tex(v)}} \approx ${tex(answer, 3)}\).`
        : T`\(\operatorname{Var}(X) = ${n} \cdot ${tex(p)} \cdot ${tex(1 - p)} = ${tex(v)}\), \(\operatorname{Var}(G) = ${a}^2 \cdot ${tex(v)} = ${tex(answer, 3)}\).`,
      mistakes: distinct(answer, askSd
        ? [
          { value: a * a * v, message: L('Das ist die Varianz von G. Zieh noch die Wurzel.', 'That is the variance of G. You still need the square root.') },
          { value: a * v, message: L('Erst die Wurzel aus der Varianz von X ziehen, dann mit a multiplizieren.', 'First take the square root of the variance of X, then multiply by a.') },
          { value: a * Math.sqrt(n * p), message: L('Die Varianz der Binomialverteilung ist np(1 − p), nicht np.', 'The variance of the binomial is np(1 − p), not np.') },
          { value: a * Math.sqrt(v) - c, message: L('Die festen Kosten verschieben nur – sie ändern die Streuung nicht.', 'The fixed costs only shift – they do not change the spread.') }
        ]
        : [
          { value: a * v, message: L('Der Faktor a geht quadriert ein.', 'The factor a enters squared.') },
          { value: a * Math.sqrt(v), message: L('Das ist die Standardabweichung von G.', 'That is the standard deviation of G.') },
          { value: a * a * v - c, message: L('Die festen Kosten verschieben nur – sie ändern die Varianz nicht.', 'The fixed costs only shift – they do not change the variance.') },
          { value: a * a * n * p, message: L('Die Varianz der Binomialverteilung ist np(1 − p), nicht np.', 'The variance of the binomial is np(1 − p), not np.') }
        ])
    };
  }

  function poissonApproxTask(rng) {
    const N = rng.pick([1000, 2000, 5000]);
    const lam = rng.pick([1, 1.5, 2, 2.5, 3]);
    const q = lam / N;
    const k = rng.int(0, 3);
    const answer = poisP(k, lam);
    const exact = S.binomialPmf(k, N, q);
    return {
      prompt: L(T`<p>${N} Händler senden in einer bestimmten Sekunde jeweils unabhängig mit Wahrscheinlichkeit \(${tex(q, 6)}\) eine Order. Wie wahrscheinlich ${k === 1 ? 'ist' : 'sind'} (näherungsweise) ${ordersWord(k)} in dieser Sekunde?</p>`,
        T`<p>In a given second, each of ${N} traders independently sends an order with probability \(${tex(q, 6)}\). Approximately, how likely ${k === 1 ? 'is' : 'are'} ${ordersWord(k)} in that second?</p>`),
      answer,
      hints: [
        L(T`Großes \(n\), kleines \(p\): Poisson mit \(\lambda = np\).`, T`Large \(n\), small \(p\): Poisson with \(\lambda = np\).`),
        L(T`\(\lambda = ${N} \cdot ${tex(q, 6)} = ${tex(lam)}\).`, T`\(\lambda = ${N} \cdot ${tex(q, 6)} = ${tex(lam)}\).`)
      ],
      solution: L(T`\(\lambda = ${tex(lam)}\), \(P(X = ${k}) \approx e^{-${tex(lam)}} \frac{${tex(lam)}^{${k}}}{${k}!} \approx ${tex(answer, 4)}\). Exakt (binomial): \(${tex(exact, 4)}\).`,
        T`\(\lambda = ${tex(lam)}\), \(P(X = ${k}) \approx e^{-${tex(lam)}} \frac{${tex(lam)}^{${k}}}{${k}!} \approx ${tex(answer, 4)}\). Exactly (binomial): \(${tex(exact, 4)}\).`),
      mistakes: distinct(answer, [
        { value: q, message: L('Das ist die Wahrscheinlichkeit für einen einzelnen Händler.', 'That is the probability for a single trader.') },
        { value: Math.exp(-lam) * Math.pow(lam, k), message: L('Teile noch durch k!.', 'You still need to divide by k!.') },
        { value: Math.exp(-lam), message: L('Das ist P(X = 0).', 'That is P(X = 0).') }
      ])
    };
  }

  SL.registerPractice(AREA, 5, [
    { difficulty: 1, gen: spreadTask },
    { difficulty: 1, gen: bernoulliTask },
    { difficulty: 1, gen: binomMomentTask },
    { difficulty: 1, gen: geomMeanTask },
    { difficulty: 1, gen: poissonPointTask },
    { difficulty: 2, gen: shortcutTask },
    { difficulty: 2, gen: linearTask },
    { difficulty: 2, gen: binomPointTask },
    { difficulty: 2, gen: geomTailTask },
    { difficulty: 2, gen: poissonAtLeastTask },
    { difficulty: 3, gen: whichDistTask },
    { difficulty: 3, gen: binomBackwardsTask },
    { difficulty: 3, gen: memorylessTask },
    { difficulty: 3, gen: pnlSdTask },
    { difficulty: 3, gen: poissonApproxTask }
  ]);

  // ---------- Market-making link ----------

  // Diagnosed mistakes that differ clearly from the answer (a rounded answer must not land closer to one).
  const bridgeDistinct = (answer, list) => list.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.015 * Math.abs(answer) + 1e-9);
  // A signed amount of money: "+30 €" / "+€30", "−20 €" / "−€20".
  const bridgeMoney = (x) => (x < 0 ? '−' : '+') + L(num(Math.abs(x)) + ' €', '€' + num(Math.abs(x)));
  const TICKS = L('Ticks', 'ticks');

  // Task 1: exactly k fills among n independent orders (binomial).
  function bridgeBinomFills(rng) {
    let n, p, k, c, one, answer;
    do { // drawn again when the answer happens to repeat p
      n = rng.int(5, 10);
      p = rng.pick([0.2, 0.25, 0.3, 0.4]);
      k = Math.min(n - 1, Math.max(1, Math.round(n * p) + rng.int(-1, 1)));
      c = choose(n, k);
      one = Math.pow(p, k) * Math.pow(1 - p, n - k);
      answer = c * one;
    } while (SL.ui.isCorrect(p, { answer }));
    return {
      prompt: L(`<p>Jede der nächsten ${n} Marktorders trifft deine Quote mit Wahrscheinlichkeit ${num(p)}, im Modell unabhängig voneinander. Wie wahrscheinlich bekommst du <strong>genau ${k}</strong> ${k === 1 ? 'Fill' : 'Fills'}?</p>`,
        `<p>Each of the next ${n} market orders hits your quote with probability ${num(p)}, independently of each other in the model. How likely are you to get <strong>exactly ${k}</strong> ${k === 1 ? 'fill' : 'fills'}?</p>`),
      answer,
      hints: [
        L(T`Eine bestimmte Folge mit ${k} Treffern hat die Wahrscheinlichkeit \(${tex(p)}^{${k}} \cdot ${tex(1 - p)}^{${n - k}}\).`, T`One particular sequence with ${k} hits has probability \(${tex(p)}^{${k}} \cdot ${tex(1 - p)}^{${n - k}}\).`),
        L(T`Wie viele solche Folgen gibt es? \(\binom{${n}}{${k}}\).`, T`How many such sequences are there? \(\binom{${n}}{${k}}\).`)
      ],
      solution: T`\(\binom{${n}}{${k}} \cdot ${tex(p)}^{${k}} \cdot ${tex(1 - p)}^{${n - k}} = ${c} \cdot ${tex(one, 5)} \approx ${tex(answer, 4)}\).`,
      mistakes: bridgeDistinct(answer, [
        { value: one, message: L(T`Das ist eine einzelne Folge. Es gibt \(\binom{${n}}{${k}} = ${c}\) solche Folgen.`, T`That is a single sequence. There are \(\binom{${n}}{${k}} = ${c}\) such sequences.`) },
        { value: c * Math.pow(p, k), message: L(T`Die ${n - k} Orders ohne Treffer fehlen: Faktor \(${tex(1 - p)}^{${n - k}}\).`, T`The ${n - k} orders without a hit are missing: factor \(${tex(1 - p)}^{${n - k}}\).`) }
      ])
    };
  }

  // Task 2: standard deviation of the profit per fill (half-spread or adverse move).
  function bridgeFillSd(rng) {
    let a, b, p, mu, variance, answer;
    do { // drawn again when the answer happens to repeat a given probability (σ = 0.9 for +1, −2, p = 0.9)
      a = rng.pick([1, 2, 3]);
      b = rng.pick([2, 3, 4, 5]);
      p = rng.pick([0.6, 0.7, 0.75, 0.8, 0.9]);
      mu = p * a - (1 - p) * b;
      variance = p * (a - mu) * (a - mu) + (1 - p) * (b + mu) * (b + mu);
      answer = Math.sqrt(variance);
    } while ([p, 1 - p].some((x) => SL.ui.isCorrect(x, { answer })));
    const second = p * a * a + (1 - p) * b * b;
    return {
      prompt: L(`<p>Dein Gewinn pro Fill in Ticks: \\(+${a}\\) mit Wahrscheinlichkeit ${num(p)} (du verdienst den halben Spread) und \\(-${b}\\) mit Wahrscheinlichkeit ${num(1 - p)} (der Kurs läuft danach gegen dich). Wie groß ist die <strong>Standardabweichung</strong> des Gewinns pro Fill?</p>`,
        `<p>Your profit per fill in ticks: \\(+${a}\\) with probability ${num(p)} (you earn the half-spread) and \\(-${b}\\) with probability ${num(1 - p)} (the price then moves against you). What is the <strong>standard deviation</strong> of the profit per fill?</p>`),
      answer,
      unit: TICKS,
      percentHint: false,
      hints: [
        L(T`Zuerst der Erwartungswert: \(\mu = ${tex(p)} \cdot ${a} - ${tex(1 - p)} \cdot ${b}\).`, T`First the expectation: \(\mu = ${tex(p)} \cdot ${a} - ${tex(1 - p)} \cdot ${b}\).`),
        L(T`\(\operatorname{Var} = \sum (x - \mu)^2 \cdot P(X = x)\), dann \(\sigma = \sqrt{\operatorname{Var}}\).`, T`\(\operatorname{Var} = \sum (x - \mu)^2 \cdot P(X = x)\), then \(\sigma = \sqrt{\operatorname{Var}}\).`)
      ],
      solution: L(T`\(\mu = ${tex(p * a)} - ${tex((1 - p) * b)} = ${tex(mu)}\). \(\operatorname{Var} = ${tex(p)} \cdot ${tex(a - mu)}^2 + ${tex(1 - p)} \cdot ${tex(b + mu)}^2 \approx ${tex(variance, 4)}\) Ticks², also \(\sigma \approx ${tex(answer, 3)}\) Ticks.`,
        T`\(\mu = ${tex(p * a)} - ${tex((1 - p) * b)} = ${tex(mu)}\). \(\operatorname{Var} = ${tex(p)} \cdot ${tex(a - mu)}^2 + ${tex(1 - p)} \cdot ${tex(b + mu)}^2 \approx ${tex(variance, 4)}\) ticks², so \(\sigma \approx ${tex(answer, 3)}\) ticks.`),
      mistakes: bridgeDistinct(answer, [
        { value: variance, message: L('Das ist die Varianz in Ticks². Zieh noch die Wurzel.', 'That is the variance in ticks². Take the square root as well.') },
        { value: Math.sqrt(second), message: L(T`Du hast \(\mu^2\) nicht abgezogen: \(\operatorname{Var} = E[X^2] - \mu^2\).`, T`You did not subtract \(\mu^2\): \(\operatorname{Var} = E[X^2] - \mu^2\).`) },
        { value: Math.abs(mu), message: L('Das ist der Betrag des Erwartungswerts, nicht die Streuung.', 'That is the size of the expectation, not the spread of the outcomes.') }
      ])
    };
  }

  // Task 3 (decision): two strategies with the same mean – which fit a limit on the standard deviation?
  function bridgeRiskLimit(rng) {
    const C_SHAPES = [[0.5, 20, 20], [0.5, 40, 40], [0.5, 60, 60], [0.8, 10, 40], [0.8, 20, 80], [0.8, 30, 120],
      [0.75, 10, 30], [0.75, 20, 60], [0.75, 30, 90], [0.9, 5, 45], [0.9, 10, 90]];
    let u;
    let shape;
    let sdC;
    let limit;
    do {
      u = rng.pick([10, 20, 30, 40, 50, 60]);
      shape = rng.pick(C_SHAPES);
      sdC = Math.sqrt(shape[1] * shape[2]);
      limit = rng.pick([15, 25, 35, 45, 55]);
    } while (Math.abs(u - limit) < 3 || Math.abs(sdC - limit) < 3 || (shape[0] === 0.5 && shape[1] === u));
    const [p, d1, d2] = shape;
    const m = rng.pick([10, 20, 30]);
    const okB = u <= limit;
    const okC = sdC <= limit;
    const answer = okB && okC ? 'both' : okB ? 'B' : okC ? 'C' : 'none';
    const exact = Number.isInteger(sdC);
    const sdCDe = T`\(\sigma_C ${exact ? '=' : '\\approx'} ${tex(sdC, 1)}\) €`;
    const sdCEn = T`\(\sigma_C\) ${exact ? '=' : '≈'} €${num(sdC, 1)}`;
    const compare = L(T`\(\sigma_B = ${u}\) €, ${sdCDe} – vergleiche beide mit ${limit} €.`,
      T`\(\sigma_B\) = €${u}, ${sdCEn} – compare both with €${limit}.`);
    const labels = {
      B: L('Nur B', 'Only B'),
      C: L('Nur C', 'Only C'),
      both: L('Beide', 'Both'),
      none: L('Keine', 'Neither')
    };
    return {
      type: 'choice',
      prompt: L(`<p>Zwei Strategien bringen im Mittel je ${m} € am Tag. B: ${bridgeMoney(m + u)} oder ${bridgeMoney(m - u)}, je mit Wahrscheinlichkeit ½. C: ${bridgeMoney(m + d1)} mit Wahrscheinlichkeit ${num(p)} und ${bridgeMoney(m - d2)} mit Wahrscheinlichkeit ${num(1 - p)}. Deine Risikoregel: Die Standardabweichung des Tagesgewinns ist höchstens ${limit} €. Welche Strategien darfst du laufen lassen?</p>`,
        `<p>Two strategies each make €${m} a day on average. B: ${bridgeMoney(m + u)} or ${bridgeMoney(m - u)}, each with probability ½. C: ${bridgeMoney(m + d1)} with probability ${num(p)} and ${bridgeMoney(m - d2)} with probability ${num(1 - p)}. Your risk rule: the standard deviation of the daily profit is at most €${limit}. Which strategies may you run?</p>`),
      options: ['B', 'C', 'both', 'none'].map((v) => ({ value: v, label: labels[v], why: v === answer ? undefined : compare })),
      answer,
      hints: [L('Beide Erwartungswerte sind gleich. Berechne für jede Strategie die Abweichungen vom Mittel und daraus die Standardabweichung.', 'Both expectations are equal. For each strategy, work out the deviations from the mean and from them the standard deviation.')],
      solution: L(T`B weicht um \(\pm ${u}\) € ab, also \(\sigma_B = ${u}\) €. C weicht um \(+${d1}\) und \(-${d2}\) € ab: \(\operatorname{Var} = ${tex(p)} \cdot ${d1}^2 + ${tex(1 - p)} \cdot ${d2}^2 = ${tex(d1 * d2)}\), also ${sdCDe}. Erlaubt ist: ${labels[answer]}.`,
        T`B deviates by \(\pm ${u}\), so \(\sigma_B\) = €${u}. C deviates by \(+${d1}\) and \(-${d2}\): \(\operatorname{Var} = ${tex(p)} \cdot ${d1}^2 + ${tex(1 - p)} \cdot ${d2}^2 = ${tex(d1 * d2)}\), so ${sdCEn}. Allowed: ${labels[answer]}.`)
    };
  }

  SL.registerBridge(AREA, 5, {
    title: L('Gleicher Gewinn, anderes Risiko', 'Same profit, different risk'),
    summary: L('Die Varianz misst, wie stark dein Tagesgewinn schwankt; Binomial- und Poisson-Verteilung beschreiben, wie viele Fills und Orders kommen.',
      'Variance measures how much your daily profit swings; the binomial and Poisson distributions describe how many fills and orders arrive.'),
    situation: L('<p>Zwei Quote-Strategien bringen im Mittel je 20 € am Tag. B liefert fast jeden Tag ziemlich genau +20 €. C bringt mit Wahrscheinlichkeit ½ +120 € und mit ½ −80 €. Dein Risikolimit erlaubt höchstens 50 € Verlust pro Tag. Der Erwartungswert sieht keinen Unterschied – du schon.</p>',
      '<p>Two quoting strategies each make €20 a day on average. B delivers almost exactly +€20 every day. C makes +€120 with probability ½ and −€80 with probability ½. Your risk limit allows a loss of at most €50 a day. Expectation sees no difference – you do.</p>'),
    contributes: L(T`<p>Die Varianz mittelt die quadrierten Abweichungen vom Erwartungswert. Für C (in €²):</p>\[\operatorname{Var} = \tfrac12 \cdot 100^2 + \tfrac12 \cdot (-100)^2 = 10\,000,\]<p>also \(\sigma = 100\) €; bei B ist sie fast 0. C reißt dein Limit im Mittel an jedem zweiten Tag. Auch die Zufallszahlen dahinter kennst du jetzt: Im Modell sind die Fills unter \(n\) Orders binomialverteilt, die Orders pro Minute Poisson-verteilt.</p>`,
      T`<p>Variance averages the squared deviations from the expectation. For C (in €²):</p>\[\operatorname{Var} = \tfrac12 \cdot 100^2 + \tfrac12 \cdot (-100)^2 = 10\,000,\]<p>so \(\sigma\) is €100; for B it is almost 0. C breaks your limit on every second day on average. You also know the random counts behind it now: in the model, the fills among \(n\) orders are binomial and the orders per minute are Poisson.</p>`),
    later: L('<p>In Wahrscheinlichkeit 8 bestimmt die Streuung pro Trade, wie viele Trades du brauchst, bis ein kleiner Vorteil sichtbar wird. Ab Prozesse 1 wird aus der Poisson-Anzahl der Poisson-Prozess – der Fill-Teil des Avellaneda–Stoikov-Modells in Prozesse 8.</p>',
      '<p>In Probability 8, the variability per trade decides how many trades you need before a small edge shows. From Processes 1 on, the Poisson count becomes the Poisson process – the fill part of the Avellaneda–Stoikov model in Processes 8.</p>'),
    tasks: [bridgeBinomFills, bridgeFillSd, bridgeRiskLimit]
  });
})(window.SL = window.SL || {});
