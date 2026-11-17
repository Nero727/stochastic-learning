/* Werkzeuge, Level 7: Vektoren und Matrizen. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { h, clear } = SL.ui;
  const { tex, num } = SL.fmt;
  const AREA = 'werkzeuge';

  // ---------- Shared helpers ----------

  // Removes floating-point noise such as 0.30000000000000004.
  const clean = (x) => Math.round(x * 1e9) / 1e9;
  const dot = (a, b) => clean(a.reduce((s, x, i) => s + x * b[i], 0));
  const col = (M, j) => M.map((r) => r[j]);
  const sum = (xs) => clean(xs.reduce((a, b) => a + b, 0));
  // Row vector times matrix (the Markov convention): (pP)_j = p_1 P_1j + p_2 P_2j + …
  const vecMat = (p, M) => M[0].map((_, j) => dot(p, col(M, j)));
  const matMul = (A, B) => A.map((row) => B[0].map((_, j) => dot(row, col(B, j))));

  // Vectors in TeX. German separates components with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const cell = (x, d) => (typeof x === 'string' ? x : tex(x, d));
  const vec = (v, d) => '(' + v.map((x) => cell(x, d)).join(SEP) + ')';
  const mat = (M, d) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => cell(x, d)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  const paren = (x, d) => (x < 0 ? '(' + tex(x, d) + ')' : tex(x, d));
  // "a1 · b1 + a2 · b2 + …" in TeX.
  const dotTex = (a, b, d) => a.map((x, i) => paren(x, d) + T` \cdot ` + paren(b[i], d)).join(' + ');
  // Plain-text vector for widget read-outs.
  const vecText = (v, d) => '(' + v.map((x) => num(x, d === undefined ? 2 : d)).join(L('; ', ', ')) + ')';

  // Diagnosed mistakes are only useful if they differ clearly from the answer and from each other.
  function distinct(answer, list) {
    const out = [];
    list.forEach((m) => {
      if (!Number.isFinite(m.value)) return;
      if (Math.abs(m.value - answer) <= 0.015 * Math.abs(answer) + 1e-9) return;
      if (out.some((o) => Math.abs(o.value - m.value) <= 1e-9)) return;
      out.push(m);
    });
    return out;
  }

  /*
   * Matrix as a table with state labels: rows = now (from), columns = next step (to).
   * o: { hl: [[i, j], …], hlRow, hlCol, hide: [i, j], sums, digits }
   */
  function matTable(M, labels, o) {
    const opt = o || {};
    const d = opt.digits === undefined ? 2 : opt.digits;
    const isHl = (i, j) => opt.hlRow === i || opt.hlCol === j || (opt.hl || []).some(([a, b]) => a === i && b === j);
    const head = '<tr><th class="tw-total">' + L('von ↓<br>nach →', 'from ↓<br>to →') + '</th>' +
      labels.map((l) => '<th>' + l + '</th>').join('') +
      (opt.sums ? '<th class="tw-total">' + L('Summe', 'sum') + '</th>' : '') + '</tr>';
    const body = M.map((row, i) => '<tr><th>' + labels[i] + '</th>' + row.map((x, j) => {
      const hidden = opt.hide && opt.hide[0] === i && opt.hide[1] === j;
      return '<td' + (isHl(i, j) ? ' class="is-hl"' : '') + '>' + (hidden ? '?' : num(x, d)) + '</td>';
    }).join('') + (opt.sums ? '<td class="tw-total">' + num(sum(row), d) + '</td>' : '') + '</tr>').join('');
    return '<div class="table-scroll"><table class="two-way"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }
  const tableWidget = (M, labels, o) => (el) => el.appendChild(h('div', { html: matTable(M, labels, o) }));

  // Fixed values for a `given` box: a lead sentence and a small table whose rows start with a header cell.
  const givenTable = (lead, head, rows) => lead +
    '<div class="table-scroll"><table class="stat-table"><thead><tr>' + head.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map((r) => '<tr><th>' + r[0] + '</th>' + r.slice(1).map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>';

  // ---------- Shared models ----------

  const THIN = L('dünn', 'thin');
  const NORMAL = L('normal', 'normal');
  const DEEP = L('tief', 'deep');
  const BOOK_STATES = [THIN, NORMAL, DEEP];
  // Order book: thin / normal / deep, one step = one minute.
  const BOOK = [[0.5, 0.4, 0.1], [0.2, 0.6, 0.2], [0.1, 0.3, 0.6]];

  const CALM = L('ruhig', 'calm');
  const HECTIC = L('hektisch', 'hectic');
  const MARKET = [CALM, HECTIC];
  // A market that is calm or hectic in every minute.
  const P = [[0.9, 0.1], [0.4, 0.6]];
  const P2 = matMul(P, P);

  const INV_STATES = [L('short', 'short'), L('flach', 'flat'), L('long', 'long')];
  const LOTS = L('Lots', 'lots');

  // ---------- Lesson 1: vectors as lists ----------

  const INV = [3, -2, 5];
  const TRADES = [-1, 4, 0];
  const EVENING = INV.map((x, i) => x + TRADES[i]);
  const HALF = EVENING.map((x) => x / 2);
  const BOOK_P = [0.2, 0.5, 0.3];
  const SPREAD = [3, 2, 1];
  const AVG_SPREAD = dot(BOOK_P, SPREAD);
  const WHEEL_P = [0.5, 0.3, 0.2];
  const WHEEL = [0, 2, 10];
  const WHEEL_MEAN = dot(WHEEL_P, WHEEL);

  // Two sliders set p1 and p2; p3 = 1 - p1 - p2 is computed and drawn as the third bar.
  function vectorBuilder(el) {
    let p1 = 0.2;
    let p2 = 0.5;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s1 = SL.ui.slider({ label: 'p₁ (' + THIN + ')', min: 0, max: 1, step: 0.05, value: p1, format: (v) => num(v, 2), onInput: (v) => { p1 = v; draw(); } });
    const s2 = SL.ui.slider({ label: 'p₂ (' + NORMAL + ')', min: 0, max: 1, step: 0.05, value: p2, format: (v) => num(v, 2), onInput: (v) => { p2 = v; draw(); } });
    el.append(h('div', { class: 'controls' }, s1.el, s2.el), box, out,
      SL.ui.legend([{ cls: 'c-emp', label: L('von dir gewählt', 'set by you') }, { cls: 'c-theory', label: L('p₃ = Rest bis 1', 'p₃ = remainder up to 1') }]));
    function draw() {
      const p3 = clean(1 - p1 - p2);
      clear(box);
      const c = SL.Chart(box, {
        x: [0.4, 3.6],
        y: [0, 1],
        height: 190,
        xTicks: [1, 2, 3],
        xFormat: (v) => BOOK_STATES[v - 1],
        yTicks: [0, 0.25, 0.5, 0.75, 1],
        yFormat: (v) => num(v, 2)
      });
      c.bars([{ x: 1, y: p1 }, { x: 2, y: p2 }], { cls: 'c-emp', width: 0.6 });
      if (p3 >= 0) c.bars([{ x: 3, y: p3 }], { cls: 'c-theory', width: 0.6 });
      else c.text(3, 0.08, L('negativ!', 'negative!'), { anchor: 'middle' });
      out.textContent = 'p₃ = 1 − ' + num(p1, 2) + ' − ' + num(p2, 2) + ' = ' + num(p3, 2) + '; ' +
        (p3 >= 0 ? L('ein gültiger Wahrscheinlichkeitsvektor', 'a valid probability vector') : L('p₃ < 0: kein Wahrscheinlichkeitsvektor', 'p₃ < 0: not a probability vector'));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'wz7-vektoren',
    area: AREA,
    level: 7,
    order: 1,
    title: L('Vektoren als Listen', 'Vectors as lists'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L(T`<p>Ein Market Maker notiert sein Inventar in drei Aktien A, B und C als Liste \(${vec(INV)}\), gemessen in Lots. Negativ heißt: leerverkauft.</p><p>Eine Kollegin notiert für denselben Moment \(${vec([5, 3, -2])}\). Hat sich jemand verschrieben?</p>`,
          T`<p>A market maker records the inventory in three shares A, B and C as the list \(${vec(INV)}\), measured in lots. Negative means: sold short.</p><p>A colleague records \(${vec([5, 3, -2])}\) for the same moment. Has someone made a mistake?</p>`),
        options: [
          { value: 'typo', label: L('Ja – die Zahlen stehen an anderen Stellen', 'Yes – the numbers are in different places'), why: L('Möglich. Aber nur, wenn ihr beide die Aktien in derselben Reihenfolge aufschreibt.', 'Possibly. But only if you both write the shares in the same order.') },
          { value: 'same', label: L('Nein – es sind dieselben drei Zahlen', 'No – they are the same three numbers'), why: L('Dieselben Zahlen allein reichen nicht: An erster Stelle steht bei dir 3, bei ihr 5. Es kommt darauf an, welche Stelle zu welcher Aktie gehört.', 'The same numbers alone are not enough: in first place you have 3 and she has 5. What matters is which position belongs to which share.') },
          { value: 'order', label: L('Kommt darauf an, in welcher Reihenfolge sie die Aktien notiert', 'It depends on the order in which she lists the shares'), why: L('Genau das ist der Knackpunkt.', 'That is exactly the crux.') }
        ],
        explain: L('<p>Notiert die Kollegin in der Reihenfolge C, A, B, stimmen beide Listen überein: C = 5, A = 3, B = −2. Eine Liste sagt erst dann etwas, wenn feststeht, welche Stelle zu welchem Objekt gehört.</p>',
          '<p>If your colleague lists the shares in the order C, A, B, both lists agree: C = 5, A = 3, B = −2. A list only means something once it is fixed which position belongs to which object.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Ihr einigt euch auf die Reihenfolge A, B, C. Dein Inventar ist also \(v = ${vec(INV)}\). Welche Zahl gehört zu Aktie B?</p>`,
          T`<p>You agree on the order A, B, C. So your inventory is \(v = ${vec(INV)}\). Which number belongs to share B?</p>`),
        options: [
          { value: 3, label: '3', why: L('3 steht an erster Stelle – das ist A.', '3 is in first place – that is A.') },
          { value: -2, label: '−2' },
          { value: 5, label: '5', why: L('5 steht an dritter Stelle – das ist C.', '5 is in third place – that is C.') }
        ],
        answer: -2,
        layout: 'grid',
        explain: L(T`<p>Eine Liste mit fester Reihenfolge heißt <strong>Vektor</strong>, ihre Einträge heißen <strong>Komponenten</strong>. Die zweite Komponente schreibt man \(v_2\): hier \(v_2 = -2\).</p><p>Komponenten trennen wir mit Semikolon, damit sie nicht mit dem Dezimalkomma verwechselt werden.</p>`,
          T`<p>A list with a fixed order is called a <strong>vector</strong>, and its entries are its <strong>components</strong>. The second component is written \(v_2\): here \(v_2 = -2\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(w = ${vec([4, 0, -1, 7])}\). Wie groß ist \(w_3\)?</p>`, T`<p>\(w = ${vec([4, 0, -1, 7])}\). What is \(w_3\)?</p>`),
        answer: -1,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Zähle von links und beginne bei 1.', 'Count from the left, starting at 1.'),
        mistakes: [
          { value: 7, message: L(T`Du hast bei 0 zu zählen begonnen. \(w_1\) ist die erste Komponente, also 4.`, T`You started counting at 0. \(w_1\) is the first component, so 4.`) },
          { value: 0, message: L(T`Das ist \(w_2\).`, T`That is \(w_2\).`) }
        ],
        explain: L(T`<p>Die dritte Komponente von links: \(w_3 = -1\). Dieser Vektor hat vier Komponenten – ein Vektor kann beliebig viele haben.</p>`,
          T`<p>The third component from the left: \(w_3 = -1\). This vector has four components – a vector can have as many as you like.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Morgens ist dein Inventar \(v = ${vec(INV)}\). Über den Tag handelst du \(d = ${vec(TRADES)}\): ein Lot A verkauft, vier Lots B gekauft, C unverändert. Wie groß ist deine Position in B am Abend?</p>`,
          T`<p>In the morning your inventory is \(v = ${vec(INV)}\). During the day you trade \(d = ${vec(TRADES)}\): one lot of A sold, four lots of B bought, C unchanged. What is your position in B in the evening?</p>`),
        answer: EVENING[1],
        unit: LOTS,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: -6, message: L('Ein Kauf erhöht die Position: −2 + 4, nicht −2 − 4.', 'A buy increases the position: −2 + 4, not −2 − 4.') },
          { value: 4, message: L('Das ist nur die Änderung über den Tag. Die Position vom Morgen gehört dazu.', 'That is only the change during the day. The morning position belongs to it as well.') },
          { value: -8, message: L('Positionen und Änderungen werden addiert, nicht multipliziert.', 'Positions and changes are added, not multiplied.') }
        ],
        scaffold: {
          body: L('<p>Welche beiden Zahlen gehören zu Aktie B?</p>', '<p>Which two numbers belong to share B?</p>'),
          options: [
            { value: 'b', label: L(T`\(-2\) und \(4\)`, T`\(-2\) and \(4\)`) },
            { value: 'a', label: L(T`\(3\) und \(-1\)`, T`\(3\) and \(-1\)`), why: L('Das sind die Zahlen für A.', 'Those are the numbers for A.') },
            { value: 'c', label: L(T`\(-2\) und \(0\)`, T`\(-2\) and \(0\)`), why: L('Die 0 ist die Änderung bei C.', 'The 0 is the change in C.') }
          ],
          answer: 'b',
          explain: L('Morgens −2, über den Tag +4.', 'In the morning −2, during the day +4.')
        },
        explain: L(T`<p>Komponenten an derselben Stelle werden addiert:</p>\[v + d = (3 + (-1)${SEP}-2 + 4${SEP}5 + 0) = ${vec(EVENING)}.\]<p>Am Abend bist du in B also 2 Lots long.</p>`,
          T`<p>Components in the same position are added:</p>\[v + d = (3 + (-1)${SEP}-2 + 4${SEP}5 + 0) = ${vec(EVENING)}.\]<p>So in the evening you are 2 lots long in B.</p>`)
      },
      {
        type: 'number',
        given: L('Inventar in den Aktien A, B und C, in dieser Reihenfolge, gemessen in Lots.', 'Inventory in the shares A, B and C, in this order, measured in lots.'),
        body: L(T`<p>Um das Risiko zu senken, halbierst du jede Position: \(\tfrac12 \cdot ${vec(EVENING)}\). Wie groß ist danach deine Position in C?</p>`,
          T`<p>To reduce risk, you halve every position: \(\tfrac12 \cdot ${vec(EVENING)}\). What is your position in C afterwards?</p>`),
        answer: HALF[2],
        unit: LOTS,
        percentHint: false,
        mistakes: [
          { value: EVENING[2], message: L('Das ist die alte Position. Halbiere sie.', 'That is the old position. Halve it.') },
          { value: 2 * EVENING[2], message: L('Halbieren heißt durch 2 teilen, nicht verdoppeln.', 'Halving means dividing by 2, not doubling.') }
        ],
        explain: L(T`<p>Eine Zahl mal einen Vektor: <strong>jede</strong> Komponente wird mit der Zahl multipliziert.</p>\[\tfrac12 \cdot ${vec(EVENING)} = ${vec(HALF)}.\]`,
          T`<p>A number times a vector: <strong>every</strong> component is multiplied by the number.</p>\[\tfrac12 \cdot ${vec(EVENING)} = ${vec(HALF)}.\]`)
      },
      {
        type: 'number',
        body: L('<p>Du beobachtest ein Orderbuch 200-mal. Es ist 40-mal <em>dünn</em> (wenige Orders), 100-mal <em>normal</em> und 60-mal <em>tief</em> (viele Orders). Welcher Anteil der Beobachtungen war tief?</p>',
          '<p>You observe an order book 200 times. It is <em>thin</em> (few orders) 40 times, <em>normal</em> 100 times and <em>deep</em> (many orders) 60 times. What share of the observations was deep?</p>'),
        answer: BOOK_P[2],
        answerText: L('60/200 = 0,3', '60/200 = 0.3'),
        hint: L('Anteil = Anzahl geteilt durch alle Beobachtungen.', 'Share = count divided by all observations.'),
        mistakes: [
          { value: 60, message: L('Das ist die Anzahl. Gefragt ist der Anteil an allen 200 Beobachtungen.', 'That is the count. The question asks for the share of all 200 observations.') },
          { value: 0.6, message: L('Teile durch alle 200 Beobachtungen, nicht durch 100.', 'Divide by all 200 observations, not by 100.') }
        ],
        explain: L(T`<p>\(\tfrac{60}{200} = 0{,}3\). Alle drei Anteile auf einmal:</p>\[\tfrac{1}{200} \cdot ${vec([40, 100, 60])} = ${vec(BOOK_P)}\]<p>– derselbe Trick wie eben, nur mit dem Faktor \(\tfrac{1}{200}\).</p>`,
          T`<p>\(\tfrac{60}{200} = 0.3\). All three shares at once:</p>\[\tfrac{1}{200} \cdot ${vec([40, 100, 60])} = ${vec(BOOK_P)}\]<p>– the same trick as before, just with the factor \(\tfrac{1}{200}\).</p>`)
      },
      {
        type: 'number',
        title: L('Wahrscheinlichkeitsvektoren', 'Probability vectors'),
        body: L(T`<p>Ein Vektor wie \(${vec(BOOK_P)}\) heißt <strong>Wahrscheinlichkeitsvektor</strong>: Alle Komponenten sind \(\ge 0\), und zusammen ergeben sie 1. Probier es mit den Reglern aus.</p><p>Wie groß muss \(p_3\) sein, damit \(p = ${vec([0.35, 0.45, 'p_3'])}\) ein Wahrscheinlichkeitsvektor ist?</p>`,
          T`<p>A vector such as \(${vec(BOOK_P)}\) is called a <strong>probability vector</strong>: all components are \(\ge 0\), and together they add up to 1. Try it out with the sliders.</p><p>How large must \(p_3\) be for \(p = ${vec([0.35, 0.45, 'p_3'])}\) to be a probability vector?</p>`),
        widget: vectorBuilder,
        answer: clean(1 - 0.35 - 0.45),
        hint: L('Zusammen müssen alle drei Komponenten 1 ergeben.', 'All three components must add up to 1.'),
        mistakes: [{ value: 0.8, message: L('Das ist die Summe der beiden anderen. Was fehlt noch bis 1?', 'That is the sum of the other two. What is still missing up to 1?') }],
        explain: L(T`<p>\(1 - 0{,}35 - 0{,}45 = 0{,}2\). Ein Wahrscheinlichkeitsvektor ist eine ganze Verteilung auf einmal: Für jeden Zustand steht da, wie wahrscheinlich er ist.</p>`,
          T`<p>\(1 - 0.35 - 0.45 = 0.2\). A probability vector is a whole distribution at once: for each state it says how likely that state is.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Welcher dieser Vektoren ist ein Wahrscheinlichkeitsvektor?</p>', '<p>Which of these vectors is a probability vector?</p>'),
        options: [
          { value: 'neg', label: T`\(${vec([0.6, 0.5, -0.1])}\)`, why: L('Die Summe ist 1, aber −0,1 ist keine Wahrscheinlichkeit.', 'The sum is 1, but −0.1 is not a probability.') },
          { value: 'short', label: T`\(${vec([0.2, 0.3, 0.4])}\)`, why: L('Die Summe ist nur 0,9 – es fehlen 10 %.', 'The sum is only 0.9 – 10% are missing.') },
          { value: 'ok', label: T`\(${vec([0.25, 0.25, 0.5])}\)` },
          { value: 'over', label: T`\(${vec([0.5, 0.5, 0.5])}\)`, why: L('Die Summe ist 1,5 – mehr als 100 % geht nicht.', 'The sum is 1.5 – more than 100% is impossible.') }
        ],
        answer: 'ok',
        explain: L(T`<p>Nur \(${vec([0.25, 0.25, 0.5])}\) erfüllt beide Bedingungen: keine negative Komponente, Summe genau 1.</p>`,
          T`<p>Only \(${vec([0.25, 0.25, 0.5])}\) meets both conditions: no negative component, and the sum is exactly 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ist \(p = ${vec([0, 1, 0])}\) ein Wahrscheinlichkeitsvektor für (dünn, normal, tief)? Und was würde er bedeuten?</p>`,
          T`<p>Is \(p = ${vec([0, 1, 0])}\) a probability vector for (thin, normal, deep)? And what would it mean?</p>`),
        options: [
          { value: 'sure', label: L('Ja: Das Buch ist sicher normal', 'Yes: the book is certainly normal') },
          { value: 'zeros', label: L('Nein: Nullen sind nicht erlaubt', 'No: zeros are not allowed'), why: L('„≥ 0“ erlaubt die 0: ein Zustand, der sicher nicht vorliegt.', '“≥ 0” allows 0: a state that is certainly not present.') },
          { value: 'spread', label: L('Nein: Die Wahrscheinlichkeit muss auf mehrere Zustände verteilt sein', 'No: the probability must be spread over several states'), why: L('Das verlangt niemand. Beide Bedingungen – alles ≥ 0, Summe 1 – sind erfüllt.', 'Nobody requires that. Both conditions – everything ≥ 0, sum 1 – are met.') }
        ],
        answer: 'sure',
        explain: L('<p>Ein Vektor mit einer 1 und sonst Nullen beschreibt einen <strong>sicher bekannten</strong> Zustand. Solche Vektoren sind oft der Startpunkt einer Rechnung: „Jetzt ist das Buch normal – wie geht es weiter?“</p>',
          '<p>A vector with one 1 and zeros elsewhere describes a state that is <strong>known for sure</strong>. Such vectors are often the starting point of a calculation: “Right now the book is normal – what happens next?”</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Der Spread hängt vom Zustand des Buchs ab: dünn 3 Ticks, normal 2 Ticks, tief 1 Tick, also \(s = ${vec(SPREAD)}\). Die Zustände treten mit \(p = ${vec(BOOK_P)}\) auf. Wie groß ist der Spread im Mittel über viele Beobachtungen?</p>`,
          T`<p>The spread depends on the state of the book: thin 3 ticks, normal 2 ticks, deep 1 tick, so \(s = ${vec(SPREAD)}\). The states occur with \(p = ${vec(BOOK_P)}\). What is the spread on average over many observations?</p>`),
        answer: AVG_SPREAD,
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        mistakes: [
          { value: 2, message: L('(3 + 2 + 1)/3 tut so, als wären alle Zustände gleich häufig. Gewichte jeden Spread mit seiner Wahrscheinlichkeit.', '(3 + 2 + 1)/3 pretends that all states are equally frequent. Weight each spread by its probability.') },
          { value: 6, message: L('Das ist die Summe der Spreads. Jeder Spread zählt nur so oft, wie sein Zustand vorkommt.', 'That is the sum of the spreads. Each spread only counts as often as its state occurs.') }
        ],
        scaffold: {
          body: L('<p>Denk an 100 Beobachtungen: 20 dünn, 50 normal, 30 tief. Wie viele Ticks Spread steuern die 20 dünnen Beobachtungen zusammen bei?</p>',
            '<p>Think of 100 observations: 20 thin, 50 normal, 30 deep. How many ticks of spread do the 20 thin observations contribute together?</p>'),
          options: [{ value: 60, label: '60' }, { value: 20, label: '20', why: L('Jede dünne Beobachtung bringt 3 Ticks.', 'Each thin observation brings 3 ticks.') }, { value: 3, label: '3', why: L('3 Ticks pro Beobachtung – und es sind 20 Beobachtungen.', '3 ticks per observation – and there are 20 observations.') }],
          answer: 60,
          explain: L('20 · 3 = 60 Ticks. Ebenso 50 · 2 = 100 und 30 · 1 = 30, zusammen 190 Ticks in 100 Beobachtungen.', '20 · 3 = 60 ticks. Likewise 50 · 2 = 100 and 30 · 1 = 30, together 190 ticks in 100 observations.')
        },
        explain: L(T`\[${dotTex(BOOK_P, SPREAD)} = 0{,}6 + 1 + 0{,}3 = ${tex(AVG_SPREAD)}.\]<p>Komponenten paarweise multiplizieren und addieren: Diese <strong>gewichtete Summe</strong> heißt auch <strong>Skalarprodukt</strong>. Aus genau diesem Baustein besteht gleich jede Rechnung mit Matrizen.</p>`,
          T`\[${dotTex(BOOK_P, SPREAD)} = 0.6 + 1 + 0.3 = ${tex(AVG_SPREAD)}.\]<p>Multiply the components pairwise and add: this <strong>weighted sum</strong> is also called the <strong>dot product</strong>. Every calculation with matrices coming up is built from exactly this piece.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(p = ${vec([0.15, 'p_2', 0.6, 0.05])}\) ist ein Wahrscheinlichkeitsvektor mit vier Komponenten. Wie groß ist \(p_2\)?</p>`,
          T`<p>\(p = ${vec([0.15, 'p_2', 0.6, 0.05])}\) is a probability vector with four components. What is \(p_2\)?</p>`),
        answer: clean(1 - 0.15 - 0.6 - 0.05),
        mistakes: [{ value: 0.8, message: L('Das ist die Summe der anderen Komponenten. Was fehlt bis 1?', 'That is the sum of the other components. What is missing up to 1?') }],
        explain: L(T`<p>\(1 - 0{,}15 - 0{,}6 - 0{,}05 = 0{,}2\).</p>`, T`<p>\(1 - 0.15 - 0.6 - 0.05 = 0.2\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Glücksrad zahlt 0 €, 2 € oder 10 € mit den Wahrscheinlichkeiten \(${vec(WHEEL_P)}\). Wie viel zahlt es im Mittel pro Dreh?</p>`,
          T`<p>A prize wheel pays €0, €2 or €10 with probabilities \(${vec(WHEEL_P)}\). How much does it pay on average per spin?</p>`),
        answer: WHEEL_MEAN,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 4, message: L('(0 + 2 + 10)/3 behandelt alle Felder als gleich wahrscheinlich.', '(0 + 2 + 10)/3 treats all outcomes as equally likely.') },
          { value: 12, message: L('Das ist die Summe der Gewinne, ohne Gewichte.', 'That is the sum of the prizes, without weights.') }
        ],
        explain: L(T`<p>Skalarprodukt aus Wahrscheinlichkeiten und Gewinnen: \(${dotTex(WHEEL_P, WHEEL)} = 0 + 0{,}6 + 2 = ${tex(WHEEL_MEAN)}\) €.</p>`,
          T`<p>Dot product of probabilities and prizes: \(${dotTex(WHEEL_P, WHEEL)} = 0 + 0.6 + 2 = ${tex(WHEEL_MEAN)}\) euros.</p>`)
      }
    ]
  });

  // ---------- Lesson 2: matrix times vector ----------

  const P_HALF = vecMat([0.5, 0.5], P);
  const P7 = [0.2, 0.8];
  const P7_NEXT = vecMat(P7, P);
  const P_FIX = [0.8, 0.2];
  const Q2 = [[0.8, 0.2], [0.5, 0.5]];
  const Q2_P = [0.3, 0.7];
  const Q2_NEXT = vecMat(Q2_P, Q2);
  const BOOK_NEXT = vecMat(BOOK_P, BOOK);
  // Share "calm" after n minutes from the three starts of the stepper (surely calm, 50 : 50, surely hectic).
  const calmAfter = (p, n) => (n === 0 ? p[0] : calmAfter(vecMat(p, P), n - 1));
  const SETTLE_TABLE = givenTable(
    L(T`Berechneter Anteil ruhiger Märkte nach \(n\) Minuten, gerundet; der Anteil hektischer Märkte ergänzt jeweils auf 1:`,
      T`Computed share of calm markets after \(n\) minutes, rounded; the share of hectic markets always makes up the rest to 1:`),
    [T`\(n\)`, L('Start ruhig', 'Start calm'), L('Start 50 : 50', 'Start 50 : 50'), L('Start hektisch', 'Start hectic')],
    [1, 4, 8].map((n) => [String(n)].concat([[1, 0], [0.5, 0.5], [0, 1]].map((p) => num(calmAfter(p, n), 4)))));

  // Each click computes p -> pP for the calm/hectic market; lines show both components over the minutes.
  function marketStepper(el, api) {
    const STARTS = { half: [0.5, 0.5], calm: [1, 0], hectic: [0, 1] };
    const MAX = 12;
    const GOAL = 5;
    let rows = [];
    let steps = 0;
    const chartEl = h('div', { class: 'chart-wrap' });
    const readout = h('p', { class: 'sim-stats' });
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    const start = SL.ui.segmented({
      label: L('Startvektor', 'Start vector'),
      options: [
        { value: 'half', label: vecText(STARTS.half, 1) },
        { value: 'calm', label: L('sicher ruhig', 'surely calm') },
        { value: 'hectic', label: L('sicher hektisch', 'surely hectic') }
      ],
      value: 'half',
      onChange: (v) => reset(v)
    });
    el.append(start.el,
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('Eine Minute weiter', 'One minute on'), step, 'btn-primary'),
        SL.ui.button(L('Neu starten', 'Start again'), () => reset(start.value))),
      chartEl,
      SL.ui.legend([{ cls: 'c-emp', label: CALM }, { cls: 'c-theory', label: HECTIC }]),
      readout, tableEl, goal);

    function reset(key) {
      rows = [STARTS[key]];
      draw();
    }

    function step() {
      if (rows.length > MAX) {
        goal.textContent = L('Ende des Bildes erreicht – starte neu oder wähle einen anderen Startvektor.', 'End of the picture reached – start again or choose another start vector.');
        return;
      }
      rows.push(vecMat(rows[rows.length - 1], P));
      steps += 1;
      draw();
      if (steps >= GOAL) api.done();
    }

    function draw() {
      clear(chartEl);
      const c = SL.Chart(chartEl, { x: [0, MAX], y: [0, 1], height: 200, integerX: true, xLabel: L('Minute n', 'minute n'), yTicks: [0, 0.2, 0.4, 0.6, 0.8, 1] });
      const calm = rows.map((r, n) => [n, r[0]]);
      const hectic = rows.map((r, n) => [n, r[1]]);
      c.line(calm, { cls: 'c-emp' }).dots(calm, { cls: 'c-emp' });
      c.line(hectic, { cls: 'c-theory' }).dots(hectic, { cls: 'c-theory' });
      const n = rows.length - 1;
      readout.textContent = L('Minute ', 'Minute ') + n + ': p = ' + vecText(rows[n], 3);
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable(['n', CALM, HECTIC], rows.map((r, k) => [String(k), num(r[0], 3), num(r[1], 3)]).slice(-6)));
      goal.textContent = steps >= GOAL
        ? L('Gut. Probier auch die anderen Startvektoren aus.', 'Good. Try the other start vectors too.')
        : L('Klicke noch ' + (GOAL - steps) + '-mal auf „Eine Minute weiter“.', 'Click “One minute on” ' + (GOAL - steps) + ' more ' + (GOAL - steps === 1 ? 'time.' : 'times.'));
    }

    reset('half');
  }

  SL.registerCardLesson({
    id: 'wz7-matrix-vektor',
    area: AREA,
    level: 7,
    order: 2,
    title: L('Matrix mal Vektor', 'Matrix times vector'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Markt ist in jeder Minute entweder <strong>ruhig</strong> oder <strong>hektisch</strong>. Nach einer ruhigen Minute folgt zu 90 % wieder eine ruhige, zu 10 % eine hektische. Nach einer hektischen folgt zu 40 % eine ruhige, zu 60 % wieder eine hektische.</p><p>Gerade steht es 50 : 50, ob der Markt ruhig oder hektisch ist. Wie sieht es eine Minute später aus?</p>',
          '<p>A market is either <strong>calm</strong> or <strong>hectic</strong> in every minute. After a calm minute, another calm one follows 90% of the time and a hectic one 10% of the time. After a hectic minute, a calm one follows 40% of the time and another hectic one 60% of the time.</p><p>Right now it is 50 : 50 whether the market is calm or hectic. What does it look like one minute later?</p>'),
        options: [
          { value: 'calm', label: L('Eher ruhig', 'More likely calm'), why: L('Gutes Gespür – wir rechnen es gleich nach.', 'Good instinct – we’ll check it in a moment.') },
          { value: 'hectic', label: L('Eher hektisch', 'More likely hectic'), why: L('Hektische Minuten halten sich zu 60 % – ruhige aber zu 90 %. Wir rechnen es gleich nach.', 'Hectic minutes persist 60% of the time – but calm ones 90% of the time. We’ll check it in a moment.') },
          { value: 'same', label: L('Wieder 50 : 50', '50 : 50 again'), why: L('Das wäre so, wenn beide Zustände gleich „klebrig“ wären. Sind sie das?', 'That would be the case if both states were equally “sticky”. Are they?') }
        ],
        explain: L('<p>Rechnen wir es mit 1000 gleichartigen Märkten aus – da braucht man nur Prozentrechnung.</p>', '<p>Let’s work it out with 1000 markets of this kind – all you need is percentages.</p>')
      },
      {
        type: 'number',
        given: L('Nach einer ruhigen Minute folgt mit Wahrscheinlichkeit 10 % eine hektische Minute.', 'After a calm minute, a hectic minute follows with probability 10%.'),
        body: L('<p>Stell dir 1000 solche Märkte vor: 500 sind gerade ruhig, 500 hektisch. Wie viele der 500 <strong>ruhigen</strong> Märkte sind eine Minute später im Mittel hektisch?</p>',
          '<p>Imagine 1000 such markets: 500 are calm right now and 500 hectic. On average, how many of the 500 <strong>calm</strong> markets are hectic one minute later?</p>'),
        answer: 50,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('10 % der ruhigen Märkte werden hektisch.', '10% of the calm markets turn hectic.'),
        mistakes: [
          { value: 450, message: L('So viele bleiben ruhig. Gefragt sind die, die hektisch werden.', 'That many stay calm. The question asks for those that turn hectic.') },
          { value: 0.1, message: L('Das ist der Anteil. Gefragt ist die Anzahl der Märkte.', 'That is the share. The question asks for the number of markets.') }
        ],
        explain: L('<p>10 % von 500 = 50 Märkte. Das ist ein Mittelwert: Mal werden es ein paar mehr, mal ein paar weniger.</p>', '<p>10% of 500 = 50 markets. That is an average: sometimes a few more turn hectic, sometimes a few fewer.</p>')
      },
      {
        type: 'number',
        given: L('Von den ruhigen Märkten werden im Mittel 50 hektisch. Von den derzeit 500 hektischen Märkten bleiben 60 % hektisch.',
          'On average, 50 of the calm markets turn hectic. Of the 500 markets that are hectic right now, 60% stay hectic.'),
        body: L('<p>Wie viele der 1000 Märkte sind eine Minute später im Mittel <strong>insgesamt</strong> hektisch?</p>', '<p>On average, how many of the 1000 markets are hectic <strong>in total</strong> one minute later?</p>'),
        answer: 350,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 300, message: L('Das sind die hektischen Märkte, die hektisch bleiben. Die 50 aus den ruhigen Märkten kommen dazu.', 'Those are the hectic markets that stay hectic. The 50 from the calm markets come on top.') },
          { value: 700, message: L('10 % + 60 % von 1000? Jeder Prozentsatz gilt nur für seine 500 Märkte.', '10% + 60% of 1000? Each percentage only applies to its own 500 markets.') },
          { value: 650, message: L('So viele sind danach ruhig.', 'That many are calm afterwards.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 500 <strong>hektischen</strong> Märkte bleiben hektisch?</p>', '<p>How many of the 500 <strong>hectic</strong> markets stay hectic?</p>'),
          options: [{ value: 300, label: '300' }, { value: 200, label: '200', why: L('So viele werden ruhig (40 %).', 'That many turn calm (40%).') }, { value: 60, label: '60', why: L('60 % – aber von 500 Märkten.', '60% – but of 500 markets.') }],
          answer: 300,
          explain: L('60 % von 500 = 300.', '60% of 500 = 300.')
        },
        explain: L(T`<p>50 neu hektische plus 300, die hektisch bleiben: im Mittel 350 von 1000, also ein Anteil von \(0{,}35\). Ruhig sind im Mittel die übrigen 650: ein Anteil von \(0{,}65\). Ruhig ist also wahrscheinlicher geworden.</p>`,
          T`<p>50 newly hectic plus 300 that stay hectic: on average 350 of 1000, a share of \(0.35\). The other 650 are calm on average: a share of \(0.65\). So calm has become more likely.</p>`)
      },
      {
        type: 'info',
        title: L('Eine Matrix', 'A matrix'),
        body: L(T`<p>Die vier Prozentsätze passen in eine Tabelle: <strong>Zeile = jetzt</strong>, <strong>Spalte = eine Minute später</strong>. Eine rechteckige Zahlentabelle heißt <strong>Matrix</strong>. Unsere nennen wir \(P\):</p>\[P = ${mat(P)}\]<p>Aus dem Zeilenvektor \(p = ${vec([0.5, 0.5])}\) für „jetzt“ wurde eben \(${vec(P_HALF)}\) für „eine Minute später“.</p>`,
          T`<p>The four percentages fit into a table: <strong>row = now</strong>, <strong>column = one minute later</strong>. A rectangular table of numbers is called a <strong>matrix</strong>. We call ours \(P\):</p>\[P = ${mat(P)}\]<p>The row vector \(p = ${vec([0.5, 0.5])}\) for “now” has just become \(${vec(P_HALF)}\) for “one minute later”.</p>`),
        widget: tableWidget(P, MARKET)
      },
      {
        type: 'choice',
        body: L(T`<p>Den Eintrag in Zeile \(i\) und Spalte \(j\) schreibt man \(P_{ij}\). Was bedeutet \(P_{21} = 0{,}4\)?</p>`,
          T`<p>The entry in row \(i\) and column \(j\) is written \(P_{ij}\). What does \(P_{21} = 0.4\) mean?</p>`),
        widget: tableWidget(P, MARKET, { hl: [[1, 0]] }),
        options: [
          { value: 'hc', label: L('Von hektisch nach ruhig: 40 %', 'From hectic to calm: 40%') },
          { value: 'ch', label: L('Von ruhig nach hektisch: 40 %', 'From calm to hectic: 40%'), why: L(T`Erst die Zeile (von), dann die Spalte (nach). Von ruhig nach hektisch ist \(P_{12} = 0{,}1\).`, T`First the row (from), then the column (to). From calm to hectic is \(P_{12} = 0.1\).`) },
          { value: 'share', label: L('40 % aller Minuten sind ruhig', '40% of all minutes are calm'), why: L('Ein Eintrag beschreibt einen Übergang: Zeile 2 (jetzt hektisch), Spalte 1 (dann ruhig).', 'An entry describes a move: row 2 (hectic now), column 1 (calm next).') }
        ],
        answer: 'hc',
        explain: L('<p>Zeile 2 = jetzt hektisch, Spalte 1 = eine Minute später ruhig. Jede Zeile beschreibt, wohin es von einem Zustand aus geht.</p>',
          '<p>Row 2 = hectic now, column 1 = calm one minute later. Each row describes where things go from one state.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Für \(p = ${vec([0.5, 0.5])}\) kam für „ruhig“ \(0{,}65\) heraus: ruhige Märkte, die ruhig bleiben, plus hektische, die ruhig werden. Welche Rechnung ist das?</p>`,
          T`<p>For \(p = ${vec([0.5, 0.5])}\) the result for “calm” was \(0.65\): calm markets that stay calm plus hectic ones that turn calm. Which calculation is that?</p>`),
        widget: tableWidget(P, MARKET),
        options: [
          { value: 'col', label: T`\(${dotTex([0.5, 0.5], col(P, 0))}\)` },
          { value: 'row', label: T`\(${dotTex([0.5, 0.5], P[0])}\)`, why: L('Das sind die Zahlen der Zeile „ruhig“: wohin ruhige Märkte <em>gehen</em>. Für „ruhig“ danach brauchst du, was nach ruhig <em>führt</em> – die Spalte.', 'Those are the numbers of the row “calm”: where calm markets <em>go</em>. For “calm” afterwards you need what <em>leads</em> to calm – the column.') },
          { value: 'add', label: T`\(${tex(P[0][0])} + ${tex(P[1][0])}\)`, why: L('Ohne die Gewichte 0,5 kommt 1,3 heraus – mehr als 1 kann kein Anteil sein.', 'Without the weights 0.5 you get 1.3 – no share can exceed 1.') }
        ],
        answer: 'col',
        explain: L(T`<p>Für die Komponente „ruhig“ läuft \(p\) die <strong>Spalte</strong> „ruhig“ entlang: paarweise multiplizieren, addieren – ein Skalarprodukt. Das Ergebnis schreibt man \(pP\):</p>\[pP = ${vec([0.5, 0.5])} ${mat(P)} = ${vec(P_HALF)}.\]`,
          T`<p>For the component “calm”, \(p\) runs down the <strong>column</strong> “calm”: multiply pairwise, add – a dot product. The result is written \(pP\):</p>\[pP = ${vec([0.5, 0.5])} ${mat(P)} = ${vec(P_HALF)}.\]`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt startet der Markt mit \(p = ${vec(P7)}\). Wie groß ist die Komponente „ruhig“ von \(pP\)?</p>`,
          T`<p>Now the market starts with \(p = ${vec(P7)}\). What is the component “calm” of \(pP\)?</p>`),
        widget: tableWidget(P, MARKET),
        answer: P7_NEXT[0],
        mistakes: [
          { value: dot(P7, P[0]), message: L('Du hast die Zeile „ruhig“ genommen. Für die Komponente „ruhig“ von pP brauchst du die Spalte „ruhig“.', 'You used the row “calm”. For the component “calm” of pP you need the column “calm”.') },
          { value: P7[0], message: L('Das ist der alte Wert vor dem Schritt.', 'That is the old value before the step.') }
        ],
        scaffold: {
          body: L('<p>Welche Zahlen aus P brauchst du für die Komponente „ruhig“?</p>', '<p>Which numbers from P do you need for the component “calm”?</p>'),
          options: [
            { value: 'col', label: L(T`\(${tex(P[0][0])}\) und \(${tex(P[1][0])}\) – die Spalte „ruhig“`, T`\(${tex(P[0][0])}\) and \(${tex(P[1][0])}\) – the column “calm”`) },
            { value: 'row', label: L(T`\(${tex(P[0][0])}\) und \(${tex(P[0][1])}\) – die Zeile „ruhig“`, T`\(${tex(P[0][0])}\) and \(${tex(P[0][1])}\) – the row “calm”`), why: L('Die Zeile sagt, wohin ruhige Märkte gehen – nicht, was nach ruhig führt.', 'The row says where calm markets go – not what leads to calm.') }
          ],
          answer: 'col',
          explain: L('Was nach „ruhig“ führt, steht in der Spalte „ruhig“.', 'What leads to “calm” is in the column “calm”.')
        },
        explain: L(T`<p>\(${dotTex(P7, col(P, 0))} = ${tex(P7_NEXT[0])}\), und für „hektisch“ bleiben \(${tex(P7_NEXT[1])}\).</p><p>Dieselbe Rechnung anders gesehen: \(pP = ${tex(P7[0])} \cdot (\text{Zeile ruhig}) + ${tex(P7[1])} \cdot (\text{Zeile hektisch})\) – eine Mischung der Zeilen, gewichtet mit \(p\).</p>`,
          T`<p>\(${dotTex(P7, col(P, 0))} = ${tex(P7_NEXT[0])}\), which leaves \(${tex(P7_NEXT[1])}\) for “hectic”.</p><p>The same calculation seen differently: \(pP = ${tex(P7[0])} \cdot (\text{row calm}) + ${tex(P7[1])} \cdot (\text{row hectic})\) – a mixture of the rows, weighted by \(p\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jeder Klick auf „Eine Minute weiter“ macht aus dem aktuellen Vektor \(p\) den Vektor \(pP\). Klicke mehrmals und probier verschiedene Startvektoren.</p>`,
          T`<p>Each click on “One minute on” turns the current vector \(p\) into \(pP\). Click several times and try different start vectors.</p>`),
        widget: marketStepper,
        explain: L(T`<p>Egal wo du startest: Die Verteilung nähert sich \(${vec(P_FIX)}\) und bewegt sich dann kaum noch.</p>`,
          T`<p>Wherever you start: the distribution approaches \(${vec(P_FIX)}\) and then hardly moves any more.</p>`)
      },
      {
        type: 'choice',
        given: SETTLE_TABLE,
        body: L('<p>Was hast du beobachtet?</p>', '<p>What did you observe?</p>'),
        options: [
          { value: 'settle', label: L(T`Die Verteilung pendelt sich bei etwa \(${vec(P_FIX)}\) ein – egal, wo sie startet`, T`The distribution settles at about \(${vec(P_FIX)}\) – wherever it starts`) },
          { value: 'jump', label: L('Sie springt dauerhaft hin und her', 'It keeps jumping back and forth'), why: L('Schau auf die Tabelle: Die Änderungen werden von Minute zu Minute kleiner.', 'Look at the table: the changes get smaller from minute to minute.') },
          { value: 'calm', label: L(T`Am Ende sind alle Märkte ruhig: \(${vec([1, 0])}\)`, T`In the end all markets are calm: \(${vec([1, 0])}\)`), why: L('Hektische Minuten sterben nicht aus: Jede Minute werden 10 % der ruhigen Märkte hektisch.', 'Hectic minutes do not die out: every minute 10% of the calm markets turn hectic.') }
        ],
        answer: 'settle',
        explain: L(T`<p>Prüfe es: \(${vec(P_FIX)} P = (${dotTex(P_FIX, col(P, 0))}${SEP}${dotTex(P_FIX, col(P, 1))}) = ${vec(vecMat(P_FIX, P))}\). Dieser Vektor ändert sich nicht mehr. Solche <strong>Fixvektoren</strong> sind ein Thema von Level 8.</p>`,
          T`<p>Check it: \(${vec(P_FIX)} P = (${dotTex(P_FIX, col(P, 0))}${SEP}${dotTex(P_FIX, col(P, 1))}) = ${vec(vecMat(P_FIX, P))}\). This vector no longer changes. Such <strong>fixed vectors</strong> are a topic of level 8.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Nebenbei: Viele Lehrbücher stellen den Vektor als <em>Spalte</em> rechts neben die Matrix, \(Ax\), und rechnen „Zeile von \(A\) mal \(x\)“. Bei Markov-Ketten steht der Zeilenvektor links: \(pP\).</p><p>Mit welchen Zahlen aus \(P\) wird \(p\) für die Komponente „hektisch“ von \(pP\) verrechnet?</p>`,
          T`<p>By the way: many textbooks put the vector as a <em>column</em> to the right of the matrix, \(Ax\), and compute “row of \(A\) times \(x\)”. In Markov chains the row vector stands on the left: \(pP\).</p><p>Which numbers from \(P\) are combined with \(p\) for the component “hectic” of \(pP\)?</p>`),
        widget: tableWidget(P, MARKET),
        options: [
          { value: 'col', label: L(T`Spalte „hektisch“: \(${tex(P[0][1])}\) und \(${tex(P[1][1])}\)`, T`Column “hectic”: \(${tex(P[0][1])}\) and \(${tex(P[1][1])}\)`) },
          { value: 'row', label: L(T`Zeile „hektisch“: \(${tex(P[1][0])}\) und \(${tex(P[1][1])}\)`, T`Row “hectic”: \(${tex(P[1][0])}\) and \(${tex(P[1][1])}\)`), why: L(T`Das wäre die Rechnung \(Px\) mit einem Spaltenvektor \(x\) – die andere Schreibweise. Bei \(pP\) läuft \(p\) die Spalte entlang.`, T`That would be the calculation \(Px\) with a column vector \(x\) – the other convention. In \(pP\), \(p\) runs down the column.`) }
        ],
        answer: 'col',
        explain: L(T`<p>Zeilenvektor mal Matrix nimmt die Spalten, Matrix mal Spaltenvektor die Zeilen. Wer lieber mit Spalten rechnet, muss die Matrix kippen (Zeilen werden zu Spalten). In diesem Kurs gilt immer: \(p_{n+1} = p_n P\) – die Verteilung nach dem nächsten Schritt.</p>`,
          T`<p>Row vector times matrix uses the columns, matrix times column vector uses the rows. If you prefer columns, you have to flip the matrix (rows become columns). In this course it is always \(p_{n+1} = p_n P\) – the distribution after the next step.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein anderer Markt mit den Zuständen ruhig, hektisch: \(Q = ${mat(Q2)}\) und \(p = ${vec(Q2_P)}\). Wie groß ist die Komponente „hektisch“ von \(pQ\)?</p>`,
          T`<p>Another market with the states calm, hectic: \(Q = ${mat(Q2)}\) and \(p = ${vec(Q2_P)}\). What is the component “hectic” of \(pQ\)?</p>`),
        answer: Q2_NEXT[1],
        mistakes: distinct(Q2_NEXT[1], [
          { value: dot(Q2_P, Q2[1]), message: L('Das ist p mal die Zeile „hektisch“. Nimm die Spalte „hektisch“.', 'That is p times the row “hectic”. Use the column “hectic”.') },
          { value: Q2_NEXT[0], message: L('Das ist die Komponente „ruhig“.', 'That is the component “calm”.') },
          { value: Q2_P[1], message: L('Das ist der alte Wert vor dem Schritt.', 'That is the old value before the step.') }
        ]),
        explain: L(T`<p>\(${dotTex(Q2_P, col(Q2, 1))} = ${tex(Q2_NEXT[1])}\).</p>`, T`<p>\(${dotTex(Q2_P, col(Q2, 1))} = ${tex(Q2_NEXT[1])}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Gleiche Regel, drei Zustände: Ein Orderbuch ist dünn, normal oder tief. Mit \(p = ${vec(BOOK_P)}\) und</p>\[M = ${mat(BOOK)}\]<p>wie groß ist die Komponente „normal“ von \(pM\)?</p>`,
          T`<p>Same rule, three states: an order book is thin, normal or deep. With \(p = ${vec(BOOK_P)}\) and</p>\[M = ${mat(BOOK)}\]<p>what is the component “normal” of \(pM\)?</p>`),
        answer: BOOK_NEXT[1],
        mistakes: distinct(BOOK_NEXT[1], [
          { value: dot(BOOK_P, BOOK[1]), message: L('Das ist p mal die Zeile „normal“. Nimm die Spalte „normal“.', 'That is p times the row “normal”. Use the column “normal”.') },
          { value: BOOK_P[1], message: L('Das ist der alte Wert vor dem Schritt.', 'That is the old value before the step.') },
          { value: BOOK_NEXT[0], message: L('Das ist die Komponente „dünn“.', 'That is the component “thin”.') }
        ]),
        explain: L(T`<p>\(p\) mal Spalte 2: \(${dotTex(BOOK_P, col(BOOK, 1))} = ${tex(BOOK_NEXT[1])}\). Ganz: \(pM = ${vec(BOOK_NEXT)}\).</p>`,
          T`<p>\(p\) times column 2: \(${dotTex(BOOK_P, col(BOOK, 1))} = ${tex(BOOK_NEXT[1])}\). In full: \(pM = ${vec(BOOK_NEXT)}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 3: matrix times matrix ----------

  const A3 = [[1, 2], [3, 4]];
  const B3 = [[2, 0], [1, 3]];
  const AB3 = matMul(A3, B3);
  const BA3 = matMul(B3, A3);
  const A_NH = [[2, -1], [0, 3]];
  const B_NH = [[1, 4], [2, 5]];
  const AB_NH = matMul(A_NH, B_NH);
  const Q3 = [[0.7, 0.3], [0.2, 0.8]];
  const Q3SQ = matMul(Q3, Q3);
  const HALF2 = vecMat(P_HALF, P);
  // Paths from calm to hectic in two minutes: via calm and via hectic.
  const VIA = [0, 1].map((k) => clean(P[0][k] * P[k][1]));

  // Pick an entry of AB; the matching row of A and column of B light up and the sum is spelt out.
  function productExplorer(el) {
    const A = [[2, 1], [0, 3]];
    const B = [[1, 4], [2, 1]];
    const C = matMul(A, B);
    const SUB = ['₁', '₂'];
    let sel = [0, 1];
    const figure = h('div', { class: 'table-scroll' });
    const out = h('p', { class: 'sim-stats' });
    const ctl = SL.ui.segmented({
      label: L('Eintrag von AB', 'Entry of AB'),
      options: [[0, 0], [0, 1], [1, 0], [1, 1]].map(([i, j]) => ({ value: String(i) + j, label: '(AB)' + SUB[i] + SUB[j] })),
      value: '01',
      onChange: (v) => {
        sel = [Number(v[0]), Number(v[1])];
        draw();
      }
    });
    el.append(ctl.el, figure, out);

    const grid = (M, on) => h('table', { class: 'two-way', style: 'margin:0' },
      h('tbody', null, M.map((r, a) => h('tr', null, r.map((x, b) => h('td', { class: on(a, b) ? 'is-hl' : '' }, num(x)))))));
    const labelled = (name, table) => h('div', { style: 'display:flex;flex-direction:column;align-items:center;gap:4px' },
      h('span', { class: 'muted small' }, name), table);
    const op = (s) => h('span', { style: 'font-size:1.3rem;padding-top:18px' }, s);

    function draw() {
      const [i, j] = sel;
      clear(figure);
      figure.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px;margin:10px 0' },
        labelled('A', grid(A, (a) => a === i)),
        op('·'),
        labelled('B', grid(B, (a, b) => b === j)),
        op('='),
        labelled('AB', grid(C, (a, b) => a === i && b === j))));
      out.textContent = '(AB)' + SUB[i] + SUB[j] + ' = ' + L('Zeile ', 'row ') + (i + 1) + L(' von A · Spalte ', ' of A · column ') + (j + 1) + L(' von B', ' of B') +
        ' = ' + A[i].map((a, k) => num(a) + ' · ' + num(B[k][j])).join(' + ') + ' = ' + num(C[i][j]);
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'wz7-matrix-matrix',
    area: AREA,
    level: 7,
    order: 3,
    title: L('Matrix mal Matrix', 'Matrix times matrix'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Derselbe Markt wie in der letzten Lektion: Ruhig bleibt zu 90 % ruhig, hektisch bleibt zu 60 % hektisch. Jetzt ist der Markt <strong>sicher ruhig</strong>. Wie wahrscheinlich ist er in <strong>zwei</strong> Minuten hektisch?</p>',
          '<p>The same market as in the last lesson: calm stays calm 90% of the time, hectic stays hectic 60% of the time. Right now the market is <strong>certainly calm</strong>. How likely is it to be hectic in <strong>two</strong> minutes?</p>'),
        widget: tableWidget(P, MARKET),
        options: [
          { value: 'sq', label: L(T`\(0{,}01\), also \(0{,}1 \cdot 0{,}1\)`, T`\(0.01\), that is \(0.1 \cdot 0.1\)`), why: L('Zweimal hintereinander „ruhig → hektisch“ passt nicht: Nach dem ersten Sprung ist der Markt schon hektisch.', 'Twice in a row “calm → hectic” does not fit: after the first jump the market is already hectic.') },
          { value: 'add', label: L(T`\(0{,}2\), also \(0{,}1 + 0{,}1\)`, T`\(0.2\), that is \(0.1 + 0.1\)`), why: L('Ein mutiger Tipp – wir prüfen gleich, ob die Chance einfach so wächst.', 'A bold guess – we will check shortly whether the chance simply grows like that.') },
          { value: 'same', label: L(T`\(0{,}1\) – wie nach einer Minute`, T`\(0.1\) – the same as after one minute`), why: L('Nach einer Minute können schon hektische Märkte dabei sein – und die bleiben eher hektisch.', 'After one minute some markets may already be hectic – and those tend to stay hectic.') },
          { value: 'other', label: L('Etwas zwischen 0,1 und 0,2', 'Something between 0.1 and 0.2'), why: L('Gutes Gespür – rechnen wir es aus.', 'Good instinct – let’s work it out.') }
        ],
        explain: L('<p>Wir rechnen es Minute für Minute aus.</p>', '<p>Let’s work it out minute by minute.</p>')
      },
      {
        type: 'number',
        given: L('Jetzt ist der Markt sicher ruhig; Komponenten in der Reihenfolge (ruhig; hektisch).', 'Right now the market is certainly calm; components in the order (calm, hectic).'),
        body: L(T`<p>Nach einer Minute ist die Verteilung \(${vec(P[0])}\) – genau die Zeile „ruhig“ von \(P\). Wie wahrscheinlich ist der Markt nach <strong>zwei</strong> Minuten hektisch?</p>`,
          T`<p>After one minute the distribution is \(${vec(P[0])}\) – exactly the row “calm” of \(P\). How likely is the market to be hectic after <strong>two</strong> minutes?</p>`),
        widget: tableWidget(P, MARKET),
        answer: P2[0][1],
        mistakes: [
          { value: 0.01, message: L('0,1 · 0,1 hieße zweimal „ruhig → hektisch“ – nach dem ersten Sprung ist der Markt aber schon hektisch.', '0.1 · 0.1 would mean “calm → hectic” twice – but after the first jump the market is already hectic.') },
          { value: 0.2, message: L('Die Chance wächst nicht einfach um 0,1 pro Minute.', 'The chance does not simply grow by 0.1 per minute.') },
          { value: VIA[0], message: L('Das ist nur der Weg ruhig → ruhig → hektisch. Der Weg über hektisch fehlt.', 'That is only the path calm → calm → hectic. The path via hectic is missing.') },
          { value: VIA[1], message: L('Das ist nur der Weg ruhig → hektisch → hektisch. Der Weg über ruhig fehlt.', 'That is only the path calm → hectic → hectic. The path via calm is missing.') }
        ],
        scaffold: {
          body: L('<p>Denk an 1000 ruhige Märkte. Nach einer Minute sind 900 ruhig und 100 hektisch. Wie viele sind nach der zweiten Minute hektisch?</p>',
            '<p>Think of 1000 calm markets. After one minute 900 are calm and 100 hectic. How many are hectic after the second minute?</p>'),
          options: [
            { value: 150, label: '150' },
            { value: 100, label: '100', why: L('Von den 900 ruhigen werden 10 % hektisch, und von den 100 hektischen bleiben nur 60 % hektisch.', 'Of the 900 calm ones, 10% turn hectic, and of the 100 hectic ones only 60% stay hectic.') },
            { value: 190, label: '190', why: L('Von den 100 hektischen bleiben nur 60 % hektisch, nicht alle.', 'Only 60% of the 100 hectic ones stay hectic, not all of them.') }
          ],
          answer: 150,
          explain: L('900 · 0,1 = 90 werden hektisch, 100 · 0,6 = 60 bleiben hektisch.', '900 · 0.1 = 90 turn hectic, 100 · 0.6 = 60 stay hectic.')
        },
        explain: L(T`<p>Zwei Wege führen in zwei Minuten von ruhig nach hektisch:</p><ul><li>ruhig → ruhig → hektisch: \(${dotTex([P[0][0]], [P[0][1]])} = ${tex(VIA[0])}\)</li><li>ruhig → hektisch → hektisch: \(${dotTex([P[0][1]], [P[1][1]])} = ${tex(VIA[1])}\)</li></ul><p>Zusammen \(${tex(P2[0][1])}\) – mehr als nach einer Minute, aber weniger als \(0{,}2\).</p>`,
          T`<p>Two paths lead from calm to hectic in two minutes:</p><ul><li>calm → calm → hectic: \(${dotTex([P[0][0]], [P[0][1]])} = ${tex(VIA[0])}\)</li><li>calm → hectic → hectic: \(${dotTex([P[0][1]], [P[1][1]])} = ${tex(VIA[1])}\)</li></ul><p>Together \(${tex(P2[0][1])}\) – more than after one minute, but less than \(0.2\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Die Rechnung \(${dotTex(P[0], col(P, 1))}\) nimmt zwei Zahlenpaare aus \(P\). Welche?</p>`,
          T`<p>The calculation \(${dotTex(P[0], col(P, 1))}\) takes two pairs of numbers from \(P\). Which ones?</p>`),
        widget: tableWidget(P, MARKET),
        options: [
          { value: 'rc', label: L(T`Zeile „ruhig“ \(${vec(P[0])}\) mal Spalte „hektisch“ \(${vec(col(P, 1))}\)`, T`Row “calm” \(${vec(P[0])}\) times column “hectic” \(${vec(col(P, 1))}\)`) },
          { value: 'rr', label: L(T`Zeile „ruhig“ mal Zeile „hektisch“ \(${vec(P[1])}\)`, T`Row “calm” times row “hectic” \(${vec(P[1])}\)`), why: L(T`Das ergäbe \(${dotTex(P[0], P[1])} = ${tex(dot(P[0], P[1]))}\).`, T`That would give \(${dotTex(P[0], P[1])} = ${tex(dot(P[0], P[1]))}\).`) },
          { value: 'cc', label: L(T`Spalte „ruhig“ \(${vec(col(P, 0))}\) mal Spalte „hektisch“`, T`Column “calm” \(${vec(col(P, 0))}\) times column “hectic”`), why: L(T`Das ergäbe \(${dotTex(col(P, 0), col(P, 1))} = ${tex(dot(col(P, 0), col(P, 1)))}\).`, T`That would give \(${dotTex(col(P, 0), col(P, 1))} = ${tex(dot(col(P, 0), col(P, 1)))}\).`) }
        ],
        answer: 'rc',
        explain: L('<p>Erster Schritt: die Zeile „ruhig“ – wohin es von ruhig aus geht. Zweiter Schritt: die Spalte „hektisch“ – was nach hektisch führt. <strong>Zeile mal Spalte</strong>: Genau so multipliziert man Matrizen.</p>',
          '<p>First step: the row “calm” – where things go from calm. Second step: the column “hectic” – what leads to hectic. <strong>Row times column</strong>: that is exactly how matrices are multiplied.</p>')
      },
      {
        type: 'info',
        title: L('Matrix mal Matrix', 'Matrix times matrix'),
        body: L(T`<p>Im Produkt \(AB\) zweier Matrizen ist jeder Eintrag „Zeile mal Spalte“:</p>\[\begin{aligned} (AB)_{ij} &= (\text{Zeile } i \text{ von } A) \\ &\quad \cdot (\text{Spalte } j \text{ von } B). \end{aligned}\]<p>Paarweise multiplizieren, addieren. Wähle einen Eintrag und sieh, welche Zeile und welche Spalte zusammenkommen. Auch \(pP\) war schon so ein Produkt: \(p\) ist eine Matrix mit nur einer Zeile.</p>`,
          T`<p>In the product \(AB\) of two matrices, every entry is “row times column”:</p>\[\begin{aligned} (AB)_{ij} &= (\text{row } i \text{ of } A) \\ &\quad \cdot (\text{column } j \text{ of } B). \end{aligned}\]<p>Multiply pairwise, add. Pick an entry and see which row and which column come together. \(pP\) was already such a product: \(p\) is a matrix with just one row.</p>`),
        widget: productExplorer
      },
      {
        type: 'number',
        body: L(T`<p>\(A = ${mat(A3)}\), \(B = ${mat(B3)}\). Wie groß ist \((AB)_{12}\)?</p>`, T`<p>\(A = ${mat(A3)}\), \(B = ${mat(B3)}\). What is \((AB)_{12}\)?</p>`),
        answer: AB3[0][1],
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: A3[0][1] * B3[0][1], message: L(T`Einträge an derselben Stelle zu multiplizieren (\(2 \cdot 0\)) ist nicht das Matrixprodukt. Nimm Zeile 1 von \(A\) und Spalte 2 von \(B\).`, T`Multiplying entries in the same position (\(2 \cdot 0\)) is not the matrix product. Use row 1 of \(A\) and column 2 of \(B\).`) },
          { value: dot(A3[0], B3[1]), message: L(T`Du hast Zeile 1 von \(A\) mit Zeile 2 von \(B\) kombiniert. Aus \(B\) brauchst du die Spalte 2: \(${vec(col(B3, 1))}\).`, T`You combined row 1 of \(A\) with row 2 of \(B\). From \(B\) you need column 2: \(${vec(col(B3, 1))}\).`) },
          { value: dot(col(A3, 0), col(B3, 1)), message: L(T`Du hast Spalte 1 von \(A\) benutzt. Aus \(A\) kommt die Zeile 1: \(${vec(A3[0])}\).`, T`You used column 1 of \(A\). From \(A\) you take row 1: \(${vec(A3[0])}\).`) },
          { value: BA3[0][1], message: L(T`Das ist \((BA)_{12}\) – die Reihenfolge ist vertauscht.`, T`That is \((BA)_{12}\) – the order is swapped.`) }
        ],
        scaffold: {
          body: L('<p>Welche Zeile und welche Spalte brauchst du?</p>', '<p>Which row and which column do you need?</p>'),
          options: [
            { value: 'ok', label: L('Zeile 1 von A, Spalte 2 von B', 'Row 1 of A, column 2 of B') },
            { value: 'swap', label: L('Zeile 2 von A, Spalte 1 von B', 'Row 2 of A, column 1 of B'), why: L(T`Das wäre \((AB)_{21}\).`, T`That would be \((AB)_{21}\).`) },
            { value: 'rows', label: L('Zeile 1 von A, Zeile 2 von B', 'Row 1 of A, row 2 of B'), why: L('Aus dem rechten Faktor kommt immer eine Spalte.', 'From the right factor you always take a column.') }
          ],
          answer: 'ok',
          explain: L('Erster Index = Zeile von A, zweiter Index = Spalte von B.', 'First index = row of A, second index = column of B.')
        },
        explain: L(T`<p>\(${vec(A3[0])}\) mal \(${vec(col(B3, 1))}\): \(${dotTex(A3[0], col(B3, 1))} = ${AB3[0][1]}\). Ganz ausgerechnet: \(AB = ${mat(AB3)}\).</p>`,
          T`<p>\(${vec(A3[0])}\) times \(${vec(col(B3, 1))}\): \(${dotTex(A3[0], col(B3, 1))} = ${AB3[0][1]}\). Fully worked out: \(AB = ${mat(AB3)}\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Dieselben Matrizen \(A = ${mat(A3)}\) und \(B = ${mat(B3)}\), aber andersherum: Wie groß ist \((BA)_{12}\)?</p>`,
          T`<p>The same matrices \(A = ${mat(A3)}\) and \(B = ${mat(B3)}\), but the other way round: what is \((BA)_{12}\)?</p>`),
        answer: BA3[0][1],
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Zeile 1 von \(B\) mal Spalte 2 von \(A\).`, T`Row 1 of \(B\) times column 2 of \(A\).`),
        mistakes: [
          { value: AB3[0][1], message: L(T`Das ist \((AB)_{12}\). Bei \(BA\) kommt die Zeile aus \(B\) und die Spalte aus \(A\).`, T`That is \((AB)_{12}\). In \(BA\) the row comes from \(B\) and the column from \(A\).`) },
          { value: B3[0][1] * A3[0][1], message: L('Einträge an derselben Stelle zu multiplizieren ist nicht das Matrixprodukt.', 'Multiplying entries in the same position is not the matrix product.') }
        ],
        explain: L(T`<p>Zeile 1 von \(B\), \(${vec(B3[0])}\), mal Spalte 2 von \(A\), \(${vec(col(A3, 1))}\): \(${dotTex(B3[0], col(A3, 1))} = ${BA3[0][1]}\). Ganz: \(BA = ${mat(BA3)}\).</p>`,
          T`<p>Row 1 of \(B\), \(${vec(B3[0])}\), times column 2 of \(A\), \(${vec(col(A3, 1))}\): \(${dotTex(B3[0], col(A3, 1))} = ${BA3[0][1]}\). In full: \(BA = ${mat(BA3)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(AB = ${mat(AB3)}\), aber \(BA = ${mat(BA3)}\). Was folgt daraus?</p>`, T`<p>\(AB = ${mat(AB3)}\), but \(BA = ${mat(BA3)}\). What follows?</p>`),
        options: [
          { value: 'order', label: L(T`Bei Matrizen kommt es auf die Reihenfolge an: \(AB \ne BA\)`, T`With matrices the order matters: \(AB \ne BA\)`) },
          { value: 'error', label: L(T`Da steckt ein Rechenfehler drin – bei Zahlen gilt ja \(2 \cdot 3 = 3 \cdot 2\)`, T`There must be a calculation error – after all, \(2 \cdot 3 = 3 \cdot 2\) for numbers`), why: L('Für Zahlen stimmt das. Matrizen nehmen aber Zeilen aus dem linken und Spalten aus dem rechten Faktor – vertauscht man sie, treffen andere Zahlen aufeinander.', 'That holds for numbers. But matrices take rows from the left factor and columns from the right one – swap them and different numbers meet.') },
          { value: 'luck', label: L('Nur einzelne Einträge weichen zufällig ab', 'Only a few entries happen to differ'), why: L('Drei von vier Einträgen sind verschieden – und schon ein einziger reicht, damit AB ≠ BA.', 'Three of four entries differ – and a single one would be enough for AB ≠ BA.') }
        ],
        answer: 'order',
        explain: L(T`<p>Im Allgemeinen ist \(AB \ne BA\). Für Markov-Ketten heißt das: Erst ein Schritt nach Matrix \(A\), dann einer nach Matrix \(B\) – das ist \(AB\). In umgekehrter Reihenfolge ist es ein anderer Ablauf mit anderen Wahrscheinlichkeiten.</p>`,
          T`<p>In general \(AB \ne BA\). For Markov chains this means: first a step according to matrix \(A\), then one according to matrix \(B\) – that is \(AB\). In the reverse order it is a different process with different probabilities.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Für zwei Minuten im selben Markt brauchst du \(P \cdot P\), kurz \(P^2\). Mit \(P = ${mat(P)}\): Wie groß ist \((P^2)_{21}\), die Wahrscheinlichkeit, in zwei Minuten von hektisch nach ruhig zu kommen?</p>`,
          T`<p>For two minutes in the same market you need \(P \cdot P\), written \(P^2\). With \(P = ${mat(P)}\): what is \((P^2)_{21}\), the probability of getting from hectic to calm in two minutes?</p>`),
        answer: P2[1][0],
        hint: L(T`Zeile 2 von \(P\) mal Spalte 1 von \(P\).`, T`Row 2 of \(P\) times column 1 of \(P\).`),
        mistakes: [
          { value: clean(P[1][0] * P[1][0]), message: L(T`Das ist \(0{,}4^2\) – nur ein Eintrag quadriert. Rechne Zeile 2 mal Spalte 1.`, T`That is \(0.4^2\) – just one entry squared. Compute row 2 times column 1.`) },
          { value: P[1][0], message: L(T`Das ist \(P_{21}\), der Wert nach einer Minute.`, T`That is \(P_{21}\), the value after one minute.`) },
          { value: clean(P[1][0] * P[0][0]), message: L('Das ist nur der Weg hektisch → ruhig → ruhig.', 'That is only the path hectic → calm → calm.') },
          { value: clean(P[1][1] * P[1][0]), message: L('Das ist nur der Weg hektisch → hektisch → ruhig.', 'That is only the path hectic → hectic → calm.') }
        ],
        explain: L(T`<p>\(${dotTex(P[1], col(P, 0))} = ${tex(clean(P[1][0] * P[0][0]))} + ${tex(clean(P[1][1] * P[1][0]))} = ${tex(P2[1][0])}\). Ganz: \(P^2 = ${mat(P2)}\).</p>`,
          T`<p>\(${dotTex(P[1], col(P, 0))} = ${tex(clean(P[1][0] * P[0][0]))} + ${tex(clean(P[1][1] * P[1][0]))} = ${tex(P2[1][0])}\). In full: \(P^2 = ${mat(P2)}\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(P^2 = ${mat(P2)}\). Was fällt dir auf?</p>`, T`<p>\(P^2 = ${mat(P2)}\). What do you notice?</p>`),
        options: [
          { value: 'rows', label: L('Jede Zeile ergibt wieder 1', 'Every row adds up to 1 again') },
          { value: 'cols', label: L('Jede Spalte ergibt 1', 'Every column adds up to 1'), why: L(T`Die erste Spalte ergibt \(${tex(P2[0][0])} + ${tex(P2[1][0])} = ${tex(P2[0][0] + P2[1][0])}\).`, T`The first column adds up to \(${tex(P2[0][0])} + ${tex(P2[1][0])} = ${tex(P2[0][0] + P2[1][0])}\).`) },
          { value: 'squares', label: L('Die Einträge sind die Quadrate der Einträge von P', 'The entries are the squares of the entries of P'), why: L(T`\(${tex(P[0][0])}^2 = ${tex(P[0][0] * P[0][0])}\), aber oben links steht \(${tex(P2[0][0])}\): Der Weg über „hektisch“ zählt mit.`, T`\(${tex(P[0][0])}^2 = ${tex(P[0][0] * P[0][0])}\), but the top left entry is \(${tex(P2[0][0])}\): the path via “hectic” counts too.`) }
        ],
        answer: 'rows',
        explain: L(T`<p>Zeile \(i\) von \(P^2\) ist die Verteilung nach zwei Minuten, wenn der Markt in \(i\) startet – irgendwo landet jeder Markt. Zeilensummen 1 bleiben beim Multiplizieren erhalten; mehr dazu in der nächsten Lektion.</p>`,
          T`<p>Row \(i\) of \(P^2\) is the distribution after two minutes if the market starts in \(i\) – every market ends up somewhere. Row sums of 1 survive multiplication; more on that in the next lesson.</p>`)
      },
      {
        type: 'number',
        given: L(T`Zustände in der Reihenfolge ruhig, hektisch: für die Komponenten von \(p\) ebenso wie für Zeilen und Spalten von \(P^2\).`,
          T`States in the order calm, hectic: for the components of \(p\) as well as for the rows and columns of \(P^2\).`),
        body: L(T`<p>Zwei Minuten auf einmal: Der Markt startet mit \(p = ${vec([0.5, 0.5])}\). Wie wahrscheinlich ist er nach zwei Minuten hektisch? Nutze \(P^2 = ${mat(P2)}\).</p>`,
          T`<p>Two minutes at once: the market starts with \(p = ${vec([0.5, 0.5])}\). How likely is it to be hectic after two minutes? Use \(P^2 = ${mat(P2)}\).</p>`),
        answer: HALF2[1],
        hint: L(T`Komponente „hektisch“ von \(pP^2\): \(p\) mal Spalte 2 von \(P^2\).`, T`Component “hectic” of \(pP^2\): \(p\) times column 2 of \(P^2\).`),
        mistakes: [
          { value: P_HALF[1], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: P2[0][1], message: L('Das gilt nur, wenn der Markt sicher ruhig startet.', 'That only holds if the market certainly starts calm.') },
          { value: clean(P2[0][1] + P2[1][1]), message: L(T`Die Spalte muss mit \(p = ${vec([0.5, 0.5])}\) gewichtet werden.`, T`The column has to be weighted with \(p = ${vec([0.5, 0.5])}\).`) }
        ],
        explain: L(T`<p>\(${dotTex([0.5, 0.5], col(P2, 1))} = ${tex(HALF2[1])}\).</p><p>Probe in zwei Einzelschritten: \(pP = ${vec(P_HALF)}\), dann \(${dotTex(P_HALF, col(P, 1))} = ${tex(HALF2[1])}\). Beides gleich: \(p(PP) = (pP)P\).</p>`,
          T`<p>\(${dotTex([0.5, 0.5], col(P2, 1))} = ${tex(HALF2[1])}\).</p><p>Check in two single steps: \(pP = ${vec(P_HALF)}\), then \(${dotTex(P_HALF, col(P, 1))} = ${tex(HALF2[1])}\). Both agree: \(p(PP) = (pP)P\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(A = ${mat(A_NH)}\), \(B = ${mat(B_NH)}\). Wie groß ist \((AB)_{12}\)?</p>`, T`<p>\(A = ${mat(A_NH)}\), \(B = ${mat(B_NH)}\). What is \((AB)_{12}\)?</p>`),
        answer: AB_NH[0][1],
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 13, message: L(T`Vorzeichen: \((-1) \cdot 5 = -5\).`, T`Mind the sign: \((-1) \cdot 5 = -5\).`) },
          { value: matMul(B_NH, A_NH)[0][1], message: L(T`Das ist \((BA)_{12}\) – die Reihenfolge ist vertauscht.`, T`That is \((BA)_{12}\) – the order is swapped.`) },
          { value: A_NH[0][1] * B_NH[0][1], message: L('Einträge an derselben Stelle zu multiplizieren ist nicht das Matrixprodukt.', 'Multiplying entries in the same position is not the matrix product.') }
        ],
        explain: L(T`<p>Zeile 1 von \(A\) mal Spalte 2 von \(B\): \(${dotTex(A_NH[0], col(B_NH, 1))} = 8 - 5 = ${AB_NH[0][1]}\).</p>`,
          T`<p>Row 1 of \(A\) times column 2 of \(B\): \(${dotTex(A_NH[0], col(B_NH, 1))} = 8 - 5 = ${AB_NH[0][1]}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker ist jede Minute entweder <em>flach</em> (Zustand 1, kein Inventar) oder er <em>hält Inventar</em> (Zustand 2): \(Q = ${mat(Q3)}\). Gerade hält er Inventar. Wie wahrscheinlich ist er in <strong>zwei</strong> Minuten flach?</p>`,
          T`<p>A market maker is either <em>flat</em> (state 1, no inventory) or <em>holds inventory</em> (state 2) in every minute: \(Q = ${mat(Q3)}\). Right now the market maker holds inventory. How likely is it to be flat in <strong>two</strong> minutes?</p>`),
        answer: Q3SQ[1][0],
        mistakes: [
          { value: Q3[1][0], message: L('Das ist der Wert nach einer Minute.', 'That is the value after one minute.') },
          { value: clean(Q3[1][0] * Q3[1][0]), message: L('Ein Eintrag quadriert ist nicht der Eintrag von Q². Summiere über beide Zwischenzustände.', 'One entry squared is not the entry of Q². Sum over both intermediate states.') },
          { value: clean(Q3[1][0] * Q3[0][0]), message: L('Das ist nur der Weg Inventar → flach → flach.', 'That is only the path inventory → flat → flat.') },
          { value: clean(Q3[1][1] * Q3[1][0]), message: L('Das ist nur der Weg Inventar → Inventar → flach.', 'That is only the path inventory → inventory → flat.') }
        ],
        explain: L(T`<p>\((Q^2)_{21}\) = Zeile 2 mal Spalte 1: \(${dotTex(Q3[1], col(Q3, 0))} = ${tex(clean(Q3[1][0] * Q3[0][0]))} + ${tex(clean(Q3[1][1] * Q3[1][0]))} = ${tex(Q3SQ[1][0])}\) – „sofort flach und flach bleiben“ oder „erst Inventar halten, dann flach werden“.</p>`,
          T`<p>\((Q^2)_{21}\) = row 2 times column 1: \(${dotTex(Q3[1], col(Q3, 0))} = ${tex(clean(Q3[1][0] * Q3[0][0]))} + ${tex(clean(Q3[1][1] * Q3[1][0]))} = ${tex(Q3SQ[1][0])}\) – “flat at once and staying flat” or “holding inventory first, then becoming flat”.</p>`)
      }
    ]
  });

  // ---------- Lesson 4: stochastic matrices ----------

  const BOOK2 = matMul(BOOK, BOOK);
  const BOOK_COLS = [0, 1, 2].map((j) => sum(col(BOOK, j)));
  const BOOK_PATHS = [0, 1, 2].map((k) => clean(BOOK[0][k] * BOOK[k][2]));
  const S_OK = [[0.7, 0.3], [0.6, 0.4]];
  const INV_OK = [[0.6, 0.4, 0], [0.25, 0.5, 0.25], [0, 0.4, 0.6]];
  const INV_T = INV_OK[0].map((_, j) => col(INV_OK, j));

  // Simulates the order book step by step and counts where it goes after "thin".
  function bookSim(el, api) {
    const GOAL = 300;
    const WINDOW = 60;
    let state = 0;
    let steps = 0;
    const path = [0];
    const counts = BOOK.map(() => [0, 0, 0]);
    const chartEl = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const tableEl = h('div', { class: 'table-scroll' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(
      h('div', { class: 'sim-buttons' },
        SL.ui.button(L('100 Schritte', '100 steps'), () => run(100), 'btn-primary'),
        SL.ui.button(L('1 Schritt', '1 step'), () => run(1))),
      chartEl, stats, tableEl, goal);

    function next(s) {
      const u = api.rng.uniform();
      let acc = 0;
      for (let j = 0; j < 3; j += 1) {
        acc += BOOK[s][j];
        if (u < acc) return j;
      }
      return 2;
    }

    function run(m) {
      for (let k = 0; k < m; k += 1) {
        const t = next(state);
        counts[state][t] += 1;
        state = t;
        path.push(t);
      }
      steps += m;
      if (path.length > WINDOW + 1) path.splice(0, path.length - WINDOW - 1);
      draw();
      if (steps >= GOAL) api.done();
    }

    function draw() {
      clear(chartEl);
      const c = SL.Chart(chartEl, {
        x: [0, WINDOW],
        y: [0.5, 3.5],
        height: 150,
        xTicks: [],
        yTicks: [1, 2, 3],
        yFormat: (v) => BOOK_STATES[v - 1] || '',
        xLabel: L('die letzten 60 Schritte', 'the last 60 steps'),
        margin: { left: 58 }
      });
      const pts = path.map((s, k) => [k, s + 1]);
      c.step(pts, { cls: 'c-emp' });
      c.dots(pts.slice(-1), { cls: 'c-theory', r: 4.5 });
      const fromThin = sum(counts[0]);
      stats.textContent = L('Schritte: ', 'Steps: ') + steps + '; ' + L('davon aus „dünn“ gestartet: ', 'of which started in “thin”: ') + fromThin;
      clear(tableEl);
      tableEl.appendChild(SL.ui.statTable(
        [L('dünn → …', 'thin → …'), L('Anzahl', 'count'), L('Anteil', 'share'), L('Zeile „dünn“', 'row “thin”')],
        BOOK_STATES.map((s, j) => [s, String(counts[0][j]), fromThin ? num(counts[0][j] / fromThin, 2) : '–', num(BOOK[0][j], 2)])));
      goal.textContent = steps >= GOAL
        ? L('Ziel erreicht. Mehr Schritte machen die Anteile noch genauer.', 'Goal reached. More steps make the shares even more accurate.')
        : L('Simuliere mindestens 300 Schritte.', 'Simulate at least 300 steps.');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'wz7-stochastisch',
    area: AREA,
    level: 7,
    order: 4,
    title: L('Stochastische Matrizen', 'Stochastic matrices'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Kollege schätzt für ein Orderbuch: Ist es jetzt <em>dünn</em>, dann ist es eine Minute später zu 50 % dünn, zu 40 % normal und zu 20 % tief. Fällt dir etwas auf?</p>',
          '<p>A colleague estimates for an order book: if it is <em>thin</em> now, then one minute later it is thin with 50%, normal with 40% and deep with 20%. Do you notice anything?</p>'),
        options: [
          { value: 'sum', label: L('Ja: Zusammen sind das 110 %', 'Yes: together that makes 110%'), why: L('Genau – irgendetwas passiert sicher, aber mehr als „sicher“ geht nicht.', 'Exactly – something certainly happens, but nothing can be more than certain.') },
          { value: 'fine', label: L('Nein, klingt plausibel', 'No, it sounds plausible'), why: L('Rechne die drei Zahlen einmal zusammen …', 'Try adding up the three numbers …') },
          { value: 'data', label: L('Ohne Daten kann man das nicht beurteilen', 'You cannot judge that without data'), why: L('Die einzelnen Werte kann man ohne Daten nicht prüfen – eine Sache aber schon: Was ergeben die drei zusammen?', 'The single values cannot be checked without data – but one thing can: what do the three add up to?') }
        ],
        explain: L('<p>Nach einer Minute ist das Buch in genau einem der drei Zustände. Die drei Wahrscheinlichkeiten müssen deshalb zusammen genau 1 ergeben – 50 % + 40 % + 20 % = 110 % ist unmöglich. Um diese Zeilenregel geht es in dieser Lektion.</p>',
          '<p>After one minute the book is in exactly one of the three states. So the three probabilities must add up to exactly 1 – 50% + 40% + 20% = 110% is impossible. This row rule is what this lesson is about.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein besser geschätztes Modell (Zeile = jetzt, Spalte = eine Minute später). Wie wahrscheinlich wird aus einem <strong>tiefen</strong> Buch in einer Minute ein <strong>normales</strong>?</p>',
          '<p>A better estimated model (row = now, column = one minute later). How likely is a <strong>deep</strong> book to become a <strong>normal</strong> one within a minute?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES),
        options: [
          { value: 'ok', label: num(BOOK[2][1]) },
          { value: 'swap', label: num(BOOK[1][2]), why: L(T`Das ist \(P_{23}\): von normal nach tief. Zuerst die Zeile (jetzt tief), dann die Spalte (dann normal).`, T`That is \(P_{23}\): from normal to deep. First the row (deep now), then the column (normal next).`) },
          { value: 'stay', label: num(BOOK[2][2]), why: L('Das ist die Chance, dass ein tiefes Buch tief bleibt.', 'That is the chance that a deep book stays deep.') }
        ],
        answer: 'ok',
        layout: 'grid',
        explain: L(T`<p>Zeile „tief“, Spalte „normal“: \(P_{32} = 0{,}3\).</p>`, T`<p>Row “deep”, column “normal”: \(P_{32} = 0.3\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>In einer Kopie dieser Matrix ist ein Eintrag verloren gegangen. Welche Zahl gehört an die Stelle des Fragezeichens?</p>',
          '<p>In a copy of this matrix one entry has been lost. Which number belongs where the question mark is?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES, { hide: [1, 1] }),
        answer: BOOK[1][1],
        mistakes: [
          { value: clean(1 - BOOK[0][1] - BOOK[2][1]), message: L('Du hast in der Spalte ergänzt. Zu 1 ergänzen muss sich die Zeile.', 'You completed the column. It is the row that has to add up to 1.') },
          { value: clean(BOOK[1][0] + BOOK[1][2]), message: L('Das ist die Summe der beiden anderen Einträge der Zeile. Was fehlt noch bis 1?', 'That is the sum of the other two entries in the row. What is still missing up to 1?') }
        ],
        scaffold: {
          body: L('<p>Welche Zahlen stehen in derselben <strong>Zeile</strong> wie das Fragezeichen?</p>', '<p>Which numbers are in the same <strong>row</strong> as the question mark?</p>'),
          options: [
            { value: 'row', label: L(T`\(${tex(BOOK[1][0])}\) und \(${tex(BOOK[1][2])}\)`, T`\(${tex(BOOK[1][0])}\) and \(${tex(BOOK[1][2])}\)`) },
            { value: 'col', label: L(T`\(${tex(BOOK[0][1])}\) und \(${tex(BOOK[2][1])}\)`, T`\(${tex(BOOK[0][1])}\) and \(${tex(BOOK[2][1])}\)`), why: L('Das ist die Spalte „normal“.', 'That is the column “normal”.') }
          ],
          answer: 'row',
          explain: L('Die Zeile „normal“: Von normal geht es nach dünn, normal oder tief.', 'The row “normal”: from normal the book goes to thin, normal or deep.')
        },
        explain: L(T`<p>Aus „normal“ geht es sicher irgendwohin: \(1 - 0{,}2 - 0{,}2 = 0{,}6\). Das Buch bleibt also mit 60 % normal.</p>`,
          T`<p>From “normal” the book certainly goes somewhere: \(1 - 0.2 - 0.2 = 0.6\). So the book stays normal with 60%.</p>`)
      },
      {
        type: 'info',
        title: L('Stochastische Matrizen', 'Stochastic matrices'),
        body: L(T`<p>Eine quadratische Matrix heißt <strong>stochastisch</strong>, wenn</p><ul><li>alle Einträge \(\ge 0\) sind und</li><li>jede <strong>Zeile</strong> die Summe 1 hat.</li></ul><p>Jede Zeile ist also ein Wahrscheinlichkeitsvektor: die Verteilung des nächsten Zustands, wenn man im Zustand dieser Zeile startet.</p>`,
          T`<p>A square matrix is called <strong>stochastic</strong> if</p><ul><li>all entries are \(\ge 0\), and</li><li>every <strong>row</strong> adds up to 1.</li></ul><p>So every row is a probability vector: the distribution of the next state if you start in the state of that row.</p>`),
        widget: tableWidget(BOOK, BOOK_STATES, { sums: true })
      },
      {
        type: 'choice',
        body: L('<p>Welche dieser Matrizen ist stochastisch?</p>', '<p>Which of these matrices is stochastic?</p>'),
        options: [
          { value: 'cols', label: T`\(${mat([[0.7, 0.4], [0.3, 0.6]])}\)`, why: L('Hier ergeben die Spalten 1, die Zeilen aber 1,1 und 0,9.', 'Here the columns add up to 1, but the rows give 1.1 and 0.9.') },
          { value: 'neg', label: T`\(${mat([[1.2, -0.2], [0.5, 0.5]])}\)`, why: L('Die Zeilensummen stimmen, aber −0,2 ist keine Wahrscheinlichkeit.', 'The row sums are right, but −0.2 is not a probability.') },
          { value: 'ok', label: T`\(${mat(S_OK)}\)` },
          { value: 'short', label: T`\(${mat([[0.5, 0.5], [0.5, 0.4]])}\)`, why: L('Die zweite Zeile ergibt nur 0,9.', 'The second row only adds up to 0.9.') }
        ],
        answer: 'ok',
        layout: 'grid',
        explain: L(T`<p>Nur \(${mat(S_OK)}\): Alle Einträge sind \(\ge 0\), und beide Zeilen ergeben 1.</p>`, T`<p>Only \(${mat(S_OK)}\): all entries are \(\ge 0\), and both rows add up to 1.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Im Orderbuch-Modell ergeben die Spalten \(${tex(BOOK_COLS[0])}\), \(${tex(BOOK_COLS[1])}\) und \(${tex(BOOK_COLS[2])}\). Ist die Matrix deshalb ungültig?</p>`,
          T`<p>In the order-book model the columns add up to \(${tex(BOOK_COLS[0])}\), \(${tex(BOOK_COLS[1])}\) and \(${tex(BOOK_COLS[2])}\). Is the matrix therefore invalid?</p>`),
        widget: tableWidget(BOOK, BOOK_STATES),
        options: [
          { value: 'ok', label: L('Nein – nur die Zeilen müssen 1 ergeben', 'No – only the rows have to add up to 1') },
          { value: 'bad', label: L('Ja – auch jede Spalte muss 1 ergeben', 'Yes – every column has to add up to 1 as well'), why: L('Eine Spalte sammelt, was aus <em>verschiedenen</em> Startzuständen in einen Zielzustand führt. Diese Zahlen gehören zu verschiedenen Ausgangslagen und müssen zusammen nichts Bestimmtes ergeben.', 'A column collects what leads into one target state from <em>different</em> starting states. These numbers belong to different starting situations and need not add up to anything in particular.') },
          { value: 'total', label: L('Ja – alle Einträge zusammen müssen 1 ergeben', 'Yes – all entries together must add up to 1'), why: L('Alle Einträge zusammen ergeben hier 3: eine 1 pro Zeile. Genau so soll es sein.', 'All entries together add up to 3 here: one 1 per row. That is exactly how it should be.') }
        ],
        answer: 'ok',
        explain: L(T`<p>Die Spaltensumme \(${tex(BOOK_COLS[1])}\) bei „normal“ heißt nur: Viele Wege führen nach „normal“. Matrizen, bei denen zusätzlich die Spalten 1 ergeben, gibt es auch – sie heißen doppelt stochastisch –, aber das ist ein Sonderfall.</p>`,
          T`<p>The column sum \(${tex(BOOK_COLS[1])}\) for “normal” only means: many paths lead to “normal”. Matrices whose columns also add up to 1 do exist – they are called doubly stochastic – but they are a special case.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Wie wahrscheinlich <strong>verlässt</strong> ein normales Buch in der nächsten Minute den Zustand „normal“?</p>', '<p>How likely is a normal book to <strong>leave</strong> the state “normal” in the next minute?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES),
        answer: clean(1 - BOOK[1][1]),
        mistakes: [
          { value: BOOK[1][1], message: L('Das ist die Chance, normal zu bleiben.', 'That is the chance of staying normal.') },
          { value: BOOK[1][0], message: L('Das ist nur der Weg nach dünn (oder nach tief). Verlassen kann das Buch „normal“ in beide Richtungen.', 'That is only the move to thin (or to deep). The book can leave “normal” in both directions.') }
        ],
        scaffold: {
          body: L('<p>Welcher Eintrag gibt an, dass ein normales Buch normal <strong>bleibt</strong>?</p>', '<p>Which entry says that a normal book <strong>stays</strong> normal?</p>'),
          options: [
            { value: 'p22', label: T`\(P_{22} = ${tex(BOOK[1][1])}\)` },
            { value: 'p21', label: T`\(P_{21} = ${tex(BOOK[1][0])}\)`, why: L('Das ist der Weg von normal nach dünn.', 'That is the move from normal to thin.') },
            { value: 'p12', label: T`\(P_{12} = ${tex(BOOK[0][1])}\)`, why: L('Das ist der Weg von dünn nach normal.', 'That is the move from thin to normal.') }
          ],
          answer: 'p22',
          explain: L('Zeile normal, Spalte normal – ein Eintrag auf der Diagonale.', 'Row normal, column normal – an entry on the diagonal.')
        },
        explain: L(T`<p>\(1 - P_{22} = 1 - 0{,}6 = 0{,}4\) – oder direkt \(0{,}2 + 0{,}2\). Die Diagonale einer stochastischen Matrix zeigt, wie „klebrig“ jeder Zustand ist.</p>`,
          T`<p>\(1 - P_{22} = 1 - 0.6 = 0.4\) – or directly \(0.2 + 0.2\). The diagonal of a stochastic matrix shows how “sticky” each state is.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Was bedeutet ein Eintrag wie \(P_{12} = 0{,}4\) in der Praxis? Simuliere das Orderbuch mindestens 300 Schritte lang. Die Tabelle zählt, wohin es jeweils nach „dünn“ ging.</p>`,
          T`<p>What does an entry such as \(P_{12} = 0.4\) mean in practice? Simulate the order book for at least 300 steps. The table counts where it went each time after “thin”.</p>`),
        widget: bookSim,
        explain: L('<p>Unter allen Schritten, die in „dünn“ starteten, liegen die Anteile in der Nähe der Zeile „dünn“ der Matrix.</p>', '<p>Among all steps that started in “thin”, the shares lie close to the row “thin” of the matrix.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Zustandsreihenfolge: dünn, normal, tief; Zeile = jetzt, Spalte = nächste Minute: \(P = ${mat(BOOK)}\). Die Tabelle zeigt die beobachteten Übergangsanteile nach „dünn“.`,
          T`State order: thin, normal, deep; row = now, column = next minute: \(P = ${mat(BOOK)}\). The table shows the observed shares of the transitions after “thin”.`),
        body: L('<p>Wie passen die Anteile in der Tabelle zur Matrix?</p>', '<p>How do the shares in the table relate to the matrix?</p>'),
        options: [
          { value: 'row', label: L(T`Sie liegen nahe bei der Zeile „dünn“: \(${vec(BOOK[0])}\)`, T`They are close to the row “thin”: \(${vec(BOOK[0])}\)`) },
          { value: 'col', label: L(T`Sie liegen nahe bei der Spalte „dünn“: \(${vec(col(BOOK, 0))}\)`, T`They are close to the column “thin”: \(${vec(col(BOOK, 0))}\)`), why: L('Die Spalte „dünn“ sagt, wie man <em>nach</em> dünn kommt. Gezählt wurde, wohin es <em>von</em> dünn aus geht.', 'The column “thin” says how you get <em>to</em> thin. The table counted where things go <em>from</em> thin.') },
          { value: 'exact', label: L('Sie stimmen exakt mit der Zeile überein', 'They match the row exactly'), why: L('Zufall schwankt: Bei ein paar Dutzend Schritten aus „dünn“ weichen die Anteile um einige Prozentpunkte ab. Erst auf lange Sicht kommen sie heran.', 'Chance fluctuates: with a few dozen steps out of “thin”, the shares are off by several percentage points. Only in the long run do they get close.') }
        ],
        answer: 'row',
        explain: L(T`<p>Ein Eintrag \(P_{ij}\) ist ein langfristiger Anteil: Von allen Schritten, die in \(i\) starten, enden auf Dauer etwa \(P_{ij}\) in \(j\). Genau so schätzt man solche Matrizen aus echten Orderbuchdaten.</p>`,
          T`<p>An entry \(P_{ij}\) is a long-run share: of all steps that start in \(i\), about \(P_{ij}\) end in \(j\) in the long run. That is exactly how such matrices are estimated from real order-book data.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit \(p = ${vec(BOOK_P)}\) ist \(pP = ${vec(BOOK_NEXT)}\) – die Summe ist wieder 1. Warum klappt das bei einer stochastischen Matrix immer?</p>`,
          T`<p>With \(p = ${vec(BOOK_P)}\) we get \(pP = ${vec(BOOK_NEXT)}\) – the sum is 1 again. Why does this always work for a stochastic matrix?</p>`),
        options: [
          { value: 'rows', label: L(T`Jeder Anteil \(p_i\) wird über Zeile \(i\) vollständig verteilt, weil diese Zeile 1 ergibt`, T`Each share \(p_i\) is spread completely over row \(i\), because that row adds up to 1`) },
          { value: 'cols', label: L(T`Weil die Spalten von \(P\) die Summe 1 haben`, T`Because the columns of \(P\) add up to 1`), why: L(T`Hier ergeben sie \(${tex(BOOK_COLS[0])}\), \(${tex(BOOK_COLS[1])}\) und \(${tex(BOOK_COLS[2])}\) – daran kann es nicht liegen.`, T`Here they add up to \(${tex(BOOK_COLS[0])}\), \(${tex(BOOK_COLS[1])}\) and \(${tex(BOOK_COLS[2])}\) – so that cannot be the reason.`) },
          { value: 'luck', label: L('Glück – sonst müsste man am Ende durch die Summe teilen', 'Luck – otherwise you would have to divide by the sum at the end'), why: L('Kein Glück: Es klappt für jeden Wahrscheinlichkeitsvektor p.', 'Not luck: it works for every probability vector p.') }
        ],
        answer: 'rows',
        explain: L(T`<p>Der Anteil \(0{,}2\) von „dünn“ wird als \(0{,}2 \cdot ${vec(BOOK[0])}\) auf die drei Zustände verteilt – zusammen wieder \(0{,}2\). Ebenso bei „normal“ und „tief“. Also: \(p\) Wahrscheinlichkeitsvektor und \(P\) stochastisch \(\Rightarrow\) \(pP\) ist wieder ein Wahrscheinlichkeitsvektor.</p>`,
          T`<p>The share \(0.2\) of “thin” is spread over the three states as \(0.2 \cdot ${vec(BOOK[0])}\) – together \(0.2\) again. Likewise for “normal” and “deep”. So: \(p\) a probability vector and \(P\) stochastic \(\Rightarrow\) \(pP\) is a probability vector again.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Ein Market Maker hält höchstens ein Lot short oder long. Seine Zustände sind short, flach und long (in dieser Reihenfolge). Welche Matrix kann sein Inventar von Minute zu Minute beschreiben?</p>',
          '<p>A market maker holds at most one lot short or long. The states are short, flat and long (in this order). Which matrix can describe the inventory from minute to minute?</p>'),
        options: [
          { value: 'ok', label: T`\(${mat(INV_OK)}\)` },
          { value: 'cols', label: T`\(${mat(INV_T)}\)`, why: L(T`Hier ergeben die Spalten 1, die Zeilen aber \(${tex(sum(INV_T[0]))}\), \(${tex(sum(INV_T[1]))}\) und \(${tex(sum(INV_T[2]))}\).`, T`Here the columns add up to 1, but the rows give \(${tex(sum(INV_T[0]))}\), \(${tex(sum(INV_T[1]))}\) and \(${tex(sum(INV_T[2]))}\).`) },
          { value: 'neg', label: T`\(${mat([[0.7, 0.4, -0.1], INV_OK[1], INV_OK[2]])}\)`, why: L('Die erste Zeile ergibt zwar 1, enthält aber −0,1.', 'The first row does add up to 1, but it contains −0.1.') },
          { value: 'over', label: T`\(${mat([INV_OK[0], INV_OK[1], [0, 0.6, 0.6]])}\)`, why: L('Die letzte Zeile ergibt 1,2.', 'The last row adds up to 1.2.') }
        ],
        answer: 'ok',
        explain: L('<p>Nur die erste: Alle Einträge sind ≥ 0, und jede Zeile ergibt 1. Die Nullen sind erlaubt – von short nach long kommt man in einer Minute eben nicht.</p>',
          '<p>Only the first: all entries are ≥ 0, and every row adds up to 1. The zeros are allowed – you simply cannot get from short to long within one minute.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Zurück zum Orderbuch. Wie wahrscheinlich ist ein Buch, das jetzt <strong>dünn</strong> ist, in <strong>zwei</strong> Minuten <strong>tief</strong>?</p>',
          '<p>Back to the order book. How likely is a book that is <strong>thin</strong> now to be <strong>deep</strong> in <strong>two</strong> minutes?</p>'),
        widget: tableWidget(BOOK, BOOK_STATES),
        answer: BOOK2[0][2],
        mistakes: distinct(BOOK2[0][2], [
          { value: BOOK[0][2], message: L('Das ist die Wahrscheinlichkeit nach einer Minute.', 'That is the probability after one minute.') },
          { value: clean(BOOK[0][2] * BOOK[0][2]), message: L('Einen Eintrag zu quadrieren reicht nicht. Summiere über alle drei Zwischenzustände.', 'Squaring one entry is not enough. Sum over all three intermediate states.') },
          { value: BOOK_PATHS[2], message: L('Das ist nur der Weg über „tief“. Es gibt drei Zwischenzustände.', 'That is only the path via “deep”. There are three intermediate states.') },
          { value: BOOK_PATHS[1], message: L('Das ist nur der Weg über „normal“. Es gibt drei Zwischenzustände.', 'That is only the path via “normal”. There are three intermediate states.') },
          { value: BOOK_PATHS[0], message: L('Das ist nur der Weg über „dünn“. Es gibt drei Zwischenzustände.', 'That is only the path via “thin”. There are three intermediate states.') }
        ]),
        explain: L(T`<p>Zeile „dünn“ mal Spalte „tief“: \(${dotTex(BOOK[0], col(BOOK, 2))} = ${BOOK_PATHS.map((x) => tex(x)).join(' + ')} = ${tex(BOOK2[0][2])} = (P^2)_{13}\).</p>`,
          T`<p>Row “thin” times column “deep”: \(${dotTex(BOOK[0], col(BOOK, 2))} = ${BOOK_PATHS.map((x) => tex(x)).join(' + ')} = ${tex(BOOK2[0][2])} = (P^2)_{13}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5: systems of linear equations ----------

  // Stationary share of state 1 for [[1 - a, a], [b, 1 - b]]: a·π1 = b·π2 and π1 + π2 = 1.
  const stationaryFirst = (M) => clean(M[1][0] / (M[0][1] + M[1][0]));
  const Q5_PI = stationaryFirst(Q3);

  // Two lines x + y = 100 and x - y = d; the slider moves the second line and its crossing point.
  function linesWidget(el) {
    let d = 20;
    const box = h('div', { class: 'chart-wrap' });
    const out = h('p', { class: 'sim-stats' });
    const s = SL.ui.slider({
      label: L('Differenz d = Käufe − Verkäufe', 'difference d = buys − sells'),
      min: 0,
      max: 80,
      step: 5,
      value: d,
      format: (v) => num(v, 0),
      onInput: (v) => {
        d = v;
        draw();
      }
    });
    el.append(s.el, box, out, SL.ui.legend([{ cls: 'c-emp', label: 'x + y = 100' }, { cls: 'c-theory', label: 'x − y = d' }, { cls: 'c-alt', label: L('Schnittpunkt', 'crossing point') }]));
    function draw() {
      clear(box);
      const c = SL.Chart(box, { x: [0, 100], y: [0, 100], height: 240, xLabel: L('x: Käufe', 'x: buys'), yLabel: L('y: Verkäufe', 'y: sells') });
      c.line([[0, 100], [100, 0]], { cls: 'c-emp' });
      c.line([[d, 0], [100, 100 - d]], { cls: 'c-theory' });
      const x = (100 + d) / 2;
      const y = (100 - d) / 2;
      c.dots([[x, y]], { cls: 'c-alt', r: 5.5 });
      out.textContent = L('Schnittpunkt: x = ', 'Crossing point: x = ') + num(x, 1) + L(' Käufe, y = ', ' buys, y = ') + num(y, 1) + L(' Verkäufe', ' sells');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'wz7-lgs',
    area: AREA,
    level: 7,
    order: 5,
    title: L('Lineare Gleichungssysteme', 'Systems of linear equations'),
    minutes: 12,
    cards: [
      {
        type: 'number',
        body: L('<p>Ein Market Maker hat heute 100 Orders ausgeführt, darunter 20 Käufe mehr als Verkäufe. Wie viele Käufe waren es?</p>',
          '<p>Today a market maker executed 100 orders, with 20 more buys than sells. How many buys were there?</p>'),
        answer: 60,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Probier: Bei 50 Käufen und 50 Verkäufen ist die Differenz 0. Was ändert sich, wenn ein Verkauf zum Kauf wird?', 'Try it: with 50 buys and 50 sells the difference is 0. What changes when one sell becomes a buy?'),
        mistakes: [
          { value: 80, message: L('Dann gäbe es 20 Verkäufe – und 60 Käufe mehr als Verkäufe.', 'Then there would be 20 sells – and 60 more buys than sells.') },
          { value: 40, message: L('Das sind die Verkäufe.', 'Those are the sells.') },
          { value: 70, message: L('Dann gäbe es 30 Verkäufe – die Differenz wäre 40.', 'Then there would be 30 sells – the difference would be 40.') }
        ],
        explain: L('<p>60 Käufe und 40 Verkäufe: zusammen 100, Differenz 20. Du hast gerade ein Gleichungssystem gelöst – vermutlich durch geschicktes Probieren. Jetzt kommt ein Verfahren, das auch ohne Glück funktioniert.</p>',
          '<p>60 buys and 40 sells: 100 together, difference 20. You have just solved a system of equations – probably by clever trial and error. Next comes a method that works without luck.</p>')
      },
      {
        type: 'choice',
        given: L('Ein Market Maker hat heute 100 Orders ausgeführt, darunter 20 Käufe mehr als Verkäufe.', 'Today a market maker executed 100 orders, with 20 more buys than sells.'),
        body: L(T`<p>Nenne die Anzahl der Käufe \(x\) und die der Verkäufe \(y\). Welche zwei Gleichungen beschreiben die Situation?</p>`,
          T`<p>Call the number of buys \(x\) and the number of sells \(y\). Which two equations describe the situation?</p>`),
        options: [
          { value: 'ok', label: L(T`\(x + y = 100\) und \(x - y = 20\)`, T`\(x + y = 100\) and \(x - y = 20\)`) },
          { value: 'x20', label: L(T`\(x + y = 100\) und \(x = 20\)`, T`\(x + y = 100\) and \(x = 20\)`), why: L(T`„20 mehr“ ist ein Unterschied zwischen Käufen und Verkäufen: \(x - y = 20\).`, T`“20 more” is a difference between buys and sells: \(x - y = 20\).`) },
          { value: 'swap', label: L(T`\(x - y = 100\) und \(x + y = 20\)`, T`\(x - y = 100\) and \(x + y = 20\)`), why: L(T`100 ist die Gesamtzahl – also die Summe \(x + y\).`, T`100 is the total – so it is the sum \(x + y\).`) }
        ],
        answer: 'ok',
        explain: L(T`<p>Zwei Gleichungen mit zwei Unbekannten bilden ein <strong>lineares Gleichungssystem</strong>. „Linear“ heißt: Die Unbekannten werden nur mit Zahlen multipliziert und addiert – keine Quadrate, keine Produkte wie \(xy\).</p>`,
          T`<p>Two equations in two unknowns form a <strong>system of linear equations</strong>. “Linear” means: the unknowns are only multiplied by numbers and added – no squares, no products such as \(xy\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Löse durch <strong>Einsetzen</strong>: Aus \(x - y = 20\) folgt \(x = y + 20\). Setze das in \(x + y = 100\) ein. Wie groß ist \(y\)?</p>`,
          T`<p>Solve by <strong>substitution</strong>: from \(x - y = 20\) we get \(x = y + 20\). Substitute this into \(x + y = 100\). What is \(y\)?</p>`),
        answer: 40,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 60, message: L(T`Das ist \(x\). Gefragt ist \(y\).`, T`That is \(x\). The question asks for \(y\).`) },
          { value: 80, message: L(T`Das ist \(2y\). Teile noch durch 2.`, T`That is \(2y\). Now divide by 2.`) },
          { value: 50, message: L(T`Die 20 aus \(x = y + 20\) fehlt.`, T`The 20 from \(x = y + 20\) is missing.`) }
        ],
        scaffold: {
          body: L(T`<p>Nach dem Einsetzen steht da \((y + 20) + y = 100\). Was ist \(2y\)?</p>`, T`<p>After substituting you have \((y + 20) + y = 100\). What is \(2y\)?</p>`),
          options: [
            { value: 80, label: '80' },
            { value: 120, label: '120', why: L('Die 20 wird auf beiden Seiten abgezogen: 2y = 100 − 20.', 'Subtract 20 on both sides: 2y = 100 − 20.') },
            { value: 100, label: '100', why: L('Die 20 steht noch links. Zieh sie auf beiden Seiten ab.', 'The 20 is still on the left. Subtract it on both sides.') }
          ],
          answer: 80,
          explain: L(T`\(2y + 20 = 100\), also \(2y = 80\).`, T`\(2y + 20 = 100\), so \(2y = 80\).`)
        },
        explain: L(T`<p>\(2y + 20 = 100 \Rightarrow 2y = 80 \Rightarrow y = 40\), und zurück eingesetzt \(x = 40 + 20 = 60\). Das ist die <strong>Einsetzmethode</strong>: eine Gleichung nach einer Unbekannten auflösen, in die andere einsetzen, lösen, zurückrechnen.</p>`,
          T`<p>\(2y + 20 = 100 \Rightarrow 2y = 80 \Rightarrow y = 40\), and substituting back \(x = 40 + 20 = 60\). This is the <strong>substitution method</strong>: solve one equation for one unknown, substitute into the other, solve, work back.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jede Gleichung ist eine Gerade: alle Punkte, die sie erfüllen. Die Lösung des Systems ist der <strong>Schnittpunkt</strong>. Verschiebe den Regler: Bei welcher Differenz \(d\) liegt der Schnittpunkt bei \(x = 75\) Käufen?</p>`,
          T`<p>Each equation is a straight line: all points that satisfy it. The solution of the system is the <strong>crossing point</strong>. Move the slider: for which difference \(d\) is the crossing point at \(x = 75\) buys?</p>`),
        widget: linesWidget,
        answer: 50,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 75, message: L(T`Das ist \(x\). Gesucht ist \(d = x - y\).`, T`That is \(x\). The question asks for \(d = x - y\).`) },
          { value: 25, message: L(T`Das ist \(y\). Gesucht ist \(d = x - y\).`, T`That is \(y\). The question asks for \(d = x - y\).`) }
        ],
        explain: L(T`<p>Bei \(x = 75\) bleiben \(y = 100 - 75 = 25\) Verkäufe, also \(d = 75 - 25 = 50\). Im Bild verschiebt sich die orange Gerade mit \(d\), und der Schnittpunkt wandert auf der blauen Geraden mit.</p>`,
          T`<p>With \(x = 75\) there are \(y = 100 - 75 = 25\) sells left, so \(d = 75 - 25 = 50\). In the picture the orange line shifts with \(d\), and the crossing point moves along the blue line.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein neues System: \(2x + y = 7\) und \(x - y = -1\). Wie groß ist \(y\)?</p>`, T`<p>A new system: \(2x + y = 7\) and \(x - y = -1\). What is \(y\)?</p>`),
        answer: 3,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 2, message: L(T`Das ist \(x\). Gefragt ist \(y\).`, T`That is \(x\). The question asks for \(y\).`) },
          { value: 9, message: L(T`Das ist \(3y\). Teile noch durch 3.`, T`That is \(3y\). Now divide by 3.`) },
          { value: 5 / 3, message: L(T`Aus \(x - y = -1\) folgt \(x = y - 1\), nicht \(y + 1\).`, T`From \(x - y = -1\) you get \(x = y - 1\), not \(y + 1\).`) }
        ],
        scaffold: {
          body: L(T`<p>Löse \(x - y = -1\) nach \(x\) auf:</p>`, T`<p>Solve \(x - y = -1\) for \(x\):</p>`),
          options: [
            { value: 'm', label: T`\(x = y - 1\)` },
            { value: 'p', label: T`\(x = y + 1\)`, why: L(T`Probe: Dann wäre \(x - y = +1\).`, T`Check: then \(x - y = +1\).`) },
            { value: 'n', label: T`\(x = 1 - y\)`, why: L(T`Probe: Dann wäre \(x + y = 1\).`, T`Check: then \(x + y = 1\).`) }
          ],
          answer: 'm',
          explain: L(T`Auf beiden Seiten \(y\) addieren: \(x = y - 1\).`, T`Add \(y\) on both sides: \(x = y - 1\).`)
        },
        explain: L(T`<p>\(x = y - 1\) einsetzen: \(2(y - 1) + y = 7 \Rightarrow 3y - 2 = 7 \Rightarrow y = 3\), dann \(x = 2\). Probe: \(2 \cdot 2 + 3 = 7\) und \(2 - 3 = -1\).</p>`,
          T`<p>Substitute \(x = y - 1\): \(2(y - 1) + y = 7 \Rightarrow 3y - 2 = 7 \Rightarrow y = 3\), then \(x = 2\). Check: \(2 \cdot 2 + 3 = 7\) and \(2 - 3 = -1\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>\(x + y = 1\) und \(2x + 2y = 2\). Wie viele Lösungen hat dieses System?</p>`, T`<p>\(x + y = 1\) and \(2x + 2y = 2\). How many solutions does this system have?</p>`),
        options: [
          { value: 'one', label: L('Genau eine', 'Exactly one'), why: L('Probier x = 0,3 und y = 0,7 – und dann x = 0,5 und y = 0,5. Beide Paare erfüllen beide Gleichungen.', 'Try x = 0.3 and y = 0.7 – and then x = 0.5 and y = 0.5. Both pairs satisfy both equations.') },
          { value: 'none', label: L('Keine', 'None'), why: L(T`Keine Lösung gibt es bei Widersprüchen wie \(x + y = 1\) und \(x + y = 2\) – parallele Geraden. Hier widerspricht sich nichts.`, T`There is no solution when the equations contradict each other, as in \(x + y = 1\) and \(x + y = 2\) – parallel lines. Nothing contradicts here.`) },
          { value: 'many', label: L('Unendlich viele', 'Infinitely many') }
        ],
        answer: 'many',
        explain: L(T`<p>Die zweite Gleichung ist nur das Doppelte der ersten: Sie bringt <strong>keine neue Information</strong>, beide beschreiben dieselbe Gerade. Für genau eine Lösung braucht man so viele Gleichungen mit wirklich neuer Information wie Unbekannte. Das wird gleich wichtig.</p>`,
          T`<p>The second equation is just twice the first: it brings <strong>no new information</strong>, and both describe the same line. For exactly one solution you need as many equations with genuinely new information as unknowns. This will matter in a moment.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Jetzt drei Unbekannte: \(x + y + z = 1\), \(y = 2x\) und \(z = 3x\). Wie groß ist \(x\)?</p>`, T`<p>Now three unknowns: \(x + y + z = 1\), \(y = 2x\) and \(z = 3x\). What is \(x\)?</p>`),
        answer: 1 / 6,
        answerText: L('1/6 ≈ 0,167', '1/6 ≈ 0.167'),
        percentHint: false,
        mistakes: [
          { value: 0.2, message: L(T`Du hast \(x\) selbst vergessen: \(x + 2x + 3x\).`, T`You forgot \(x\) itself: \(x + 2x + 3x\).`) },
          { value: 6, message: L(T`Aus \(6x = 1\) folgt \(x = \tfrac16\), nicht 6.`, T`From \(6x = 1\) you get \(x = \tfrac16\), not 6.`) }
        ],
        scaffold: {
          body: L(T`<p>Setze \(y = 2x\) und \(z = 3x\) in die erste Gleichung ein. Was steht dann links?</p>`, T`<p>Substitute \(y = 2x\) and \(z = 3x\) into the first equation. What is on the left then?</p>`),
          options: [
            { value: '6x', label: T`\(6x\)` },
            { value: '5x', label: T`\(5x\)`, why: L(T`\(x\) selbst zählt auch mit: \(x + 2x + 3x\).`, T`\(x\) itself counts too: \(x + 2x + 3x\).`) },
            { value: '6', label: T`\(6\)`, why: L(T`Die Unbekannte \(x\) bleibt stehen: \(x + 2x + 3x = 6x\).`, T`The unknown \(x\) stays: \(x + 2x + 3x = 6x\).`) }
          ],
          answer: '6x',
          explain: T`\(x + 2x + 3x = 6x\).`
        },
        explain: L(T`<p>\(6x = 1 \Rightarrow x = \tfrac16\), also \((x${SEP}y${SEP}z) = (\tfrac16${SEP}\tfrac26${SEP}\tfrac36)\) – ein Wahrscheinlichkeitsvektor! Genau so berechnet man gleich Gleichgewichte von Markov-Ketten: alles durch eine Unbekannte ausdrücken, dann „Summe = 1“ benutzen.</p>`,
          T`<p>\(6x = 1 \Rightarrow x = \tfrac16\), so \((x${SEP}y${SEP}z) = (\tfrac16${SEP}\tfrac26${SEP}\tfrac36)\) – a probability vector! This is exactly how equilibria of Markov chains are computed in a moment: express everything through one unknown, then use “sum = 1”.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(x + y + z = 12\), \(x - y = 2\) und \(y - z = 2\). Wie groß ist \(x\)?</p>`, T`<p>\(x + y + z = 12\), \(x - y = 2\) and \(y - z = 2\). What is \(x\)?</p>`),
        answer: 6,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`Drücke \(y\) und \(x\) durch \(z\) aus und setze in die erste Gleichung ein.`, T`Express \(y\) and \(x\) in terms of \(z\) and substitute into the first equation.`),
        mistakes: [
          { value: 2, message: L(T`Das ist \(z\). Gefragt ist \(x\).`, T`That is \(z\). The question asks for \(x\).`) },
          { value: 4, message: L(T`Das ist \(y\). Gefragt ist \(x\).`, T`That is \(y\). The question asks for \(x\).`) }
        ],
        explain: L(T`<p>\(y = z + 2\) und \(x = y + 2 = z + 4\). Einsetzen: \((z + 4) + (z + 2) + z = 3z + 6 = 12 \Rightarrow z = 2\), also \(y = 4\) und \(x = 6\).</p>`,
          T`<p>\(y = z + 2\) and \(x = y + 2 = z + 4\). Substituting: \((z + 4) + (z + 2) + z = 3z + 6 = 12 \Rightarrow z = 2\), so \(y = 4\) and \(x = 6\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Zurück zum Markt mit \(P = ${mat(P)}\) (ruhig, hektisch). Gesucht ist eine Verteilung \(\pi = (a${SEP}b)\), die sich nach einem Schritt nicht mehr ändert: \(\pi P = \pi\). Welche Gleichung sagt „die Komponente ruhig bleibt gleich“?</p>`,
          T`<p>Back to the market with \(P = ${mat(P)}\) (calm, hectic). We are looking for a distribution \(\pi = (a${SEP}b)\) that no longer changes after a step: \(\pi P = \pi\). Which equation says “the component calm stays the same”?</p>`),
        options: [
          { value: 'col', label: L(T`\(a = 0{,}9a + 0{,}4b\)`, T`\(a = 0.9a + 0.4b\)`) },
          { value: 'row', label: L(T`\(a = 0{,}9a + 0{,}1b\)`, T`\(a = 0.9a + 0.1b\)`), why: L(T`Das ist die Zeile „ruhig“. Für die Komponente „ruhig“ von \(\pi P\) läuft \(\pi\) die Spalte „ruhig“ entlang.`, T`That is the row “calm”. For the component “calm” of \(\pi P\), \(\pi\) runs down the column “calm”.`) },
          { value: 'num', label: L(T`\(a = 0{,}9 + 0{,}4\)`, T`\(a = 0.9 + 0.4\)`), why: L('Die Anteile a und b fehlen – und 1,3 wäre auch kein Anteil.', 'The shares a and b are missing – and 1.3 would not be a share anyway.') }
        ],
        answer: 'col',
        explain: L(T`<p>Die Komponente „ruhig“ von \(\pi P\) ist \(0{,}9a + 0{,}4b\) – Spalte „ruhig“, wie in Lektion 2. Sie soll gleich \(a\) bleiben. Der griechische Buchstabe \(\pi\) (pi) ist der übliche Name für eine solche Verteilung.</p>`,
          T`<p>The component “calm” of \(\pi P\) is \(0.9a + 0.4b\) – column “calm”, as in lesson 2. It must stay equal to \(a\). The Greek letter \(\pi\) (pi) is the usual name for such a distribution.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>\(a = 0{,}9a + 0{,}4b\) vereinfacht sich zu \(0{,}1a = 0{,}4b\), also \(a = 4b\). Die Gleichung für „hektisch“ liefert dasselbe – keine neue Information, wie eben bei \(2x + 2y = 2\). Dafür gilt \(a + b = 1\). Wie groß ist \(b\)?</p>`,
          T`<p>\(a = 0.9a + 0.4b\) simplifies to \(0.1a = 0.4b\), so \(a = 4b\). The equation for “hectic” gives the same – no new information, just like \(2x + 2y = 2\) earlier. But we also know \(a + b = 1\). What is \(b\)?</p>`),
        answer: P_FIX[1],
        mistakes: [
          { value: P_FIX[0], message: L(T`Das ist \(a\). Gefragt ist \(b\).`, T`That is \(a\). The question asks for \(b\).`) },
          { value: 0.25, message: L(T`Aus \(a = 4b\) folgt nicht \(b = \tfrac14\) – \(a\) ist ja nicht 1. Setze \(a = 4b\) in \(a + b = 1\) ein.`, T`\(a = 4b\) does not give \(b = \tfrac14\) – after all, \(a\) is not 1. Substitute \(a = 4b\) into \(a + b = 1\).`) }
        ],
        scaffold: {
          body: L(T`<p>Setze \(a = 4b\) in \(a + b = 1\) ein. Was entsteht?</p>`, T`<p>Substitute \(a = 4b\) into \(a + b = 1\). What do you get?</p>`),
          options: [
            { value: '5b', label: T`\(5b = 1\)` },
            { value: '4b', label: T`\(4b = 1\)`, why: L(T`\(b\) selbst zählt auch: \(4b + b\).`, T`\(b\) itself counts too: \(4b + b\).`) },
            { value: 'b4', label: T`\(4 + b = 1\)`, why: L(T`\(a\) ist \(4 \cdot b\), nicht \(4 + b\).`, T`\(a\) is \(4 \cdot b\), not \(4 + b\).`) }
          ],
          answer: '5b',
          explain: T`\(4b + b = 5b = 1\).`
        },
        explain: L(T`<p>\(5b = 1 \Rightarrow b = 0{,}2\) und \(a = 0{,}8\): \(\pi = ${vec(P_FIX)}\) – genau der Vektor, bei dem sich die Verteilung im Schritt-Bild aus Lektion 2 eingependelt hat. \(\pi P = \pi\) zusammen mit \(\pi_1 + \pi_2 = 1\) ist das Werkzeug für Level 8 und die Markov-Ketten.</p>`,
          T`<p>\(5b = 1 \Rightarrow b = 0.2\) and \(a = 0.8\): \(\pi = ${vec(P_FIX)}\) – exactly the vector at which the distribution settled in the stepping picture of lesson 2. \(\pi P = \pi\) together with \(\pi_1 + \pi_2 = 1\) is the tool for level 8 and for Markov chains.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Auf einem Hof leben Hühner und Kaninchen: zusammen 30 Köpfe und 84 Beine. Wie viele Kaninchen sind es?</p>', '<p>A farm has chickens and rabbits: 30 heads and 84 legs together. How many rabbits are there?</p>'),
        answer: 12,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 18, message: L('Das sind die Hühner.', 'Those are the chickens.') },
          { value: 21, message: L('84/4 tut so, als wären alle Tiere Kaninchen.', '84/4 pretends that all animals are rabbits.') }
        ],
        explain: L(T`<p>Hühner \(x\), Kaninchen \(y\): \(x + y = 30\) und \(2x + 4y = 84\). Mit \(x = 30 - y\): \(60 - 2y + 4y = 84 \Rightarrow 2y = 24 \Rightarrow y = 12\) Kaninchen und 18 Hühner.</p>`,
          T`<p>Chickens \(x\), rabbits \(y\): \(x + y = 30\) and \(2x + 4y = 84\). With \(x = 30 - y\): \(60 - 2y + 4y = 84 \Rightarrow 2y = 24 \Rightarrow y = 12\) rabbits and 18 chickens.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Market Maker ist jede Minute entweder <em>flach</em> oder er <em>hält Inventar</em>: \(Q = ${mat(Q3)}\). Welchen Anteil der Zeit ist er auf lange Sicht flach? Löse \(\pi Q = \pi\) mit \(\pi_1 + \pi_2 = 1\).</p>`,
          T`<p>A market maker is either <em>flat</em> or <em>holds inventory</em> in every minute: \(Q = ${mat(Q3)}\). What share of the time is the market maker flat in the long run? Solve \(\pi Q = \pi\) with \(\pi_1 + \pi_2 = 1\).</p>`),
        answer: Q5_PI,
        mistakes: [
          { value: clean(1 - Q5_PI), message: L('Das ist der Anteil der Zeit mit Inventar.', 'That is the share of the time with inventory.') },
          { value: Q3[0][0], message: L('Das ist nur die Chance, eine Minute lang flach zu bleiben.', 'That is only the chance of staying flat for one minute.') },
          { value: 0.5, message: L('Die beiden Zustände sind unterschiedlich „klebrig“ – rechne mit der Gleichung für die erste Komponente.', 'The two states are not equally “sticky” – work with the equation for the first component.') }
        ],
        explain: L(T`<p>Erste Komponente: \(\pi_1 = 0{,}7\pi_1 + 0{,}2\pi_2 \Rightarrow 0{,}3\pi_1 = 0{,}2\pi_2 \Rightarrow \pi_2 = 1{,}5\,\pi_1\). Mit \(\pi_1 + 1{,}5\,\pi_1 = 1\): \(\pi_1 = ${tex(Q5_PI)}\) und \(\pi_2 = ${tex(1 - Q5_PI)}\). Probe: \(${vec([Q5_PI, clean(1 - Q5_PI)])} Q = ${vec(vecMat([Q5_PI, clean(1 - Q5_PI)], Q3))}\).</p>`,
          T`<p>First component: \(\pi_1 = 0.7\pi_1 + 0.2\pi_2 \Rightarrow 0.3\pi_1 = 0.2\pi_2 \Rightarrow \pi_2 = 1.5\,\pi_1\). With \(\pi_1 + 1.5\,\pi_1 = 1\): \(\pi_1 = ${tex(Q5_PI)}\) and \(\pi_2 = ${tex(1 - Q5_PI)}\). Check: \(${vec([Q5_PI, clean(1 - Q5_PI)])} Q = ${vec(vecMat([Q5_PI, clean(1 - Q5_PI)], Q3))}\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  // n positive multiples of 1/unit that add up to 1: a random probability vector without zeros.
  function randomProb(rng, n, unit) {
    const cuts = new Set();
    while (cuts.size < n - 1) cuts.add(rng.int(1, unit - 1));
    const edges = [0].concat(Array.from(cuts).sort((a, b) => a - b), [unit]);
    return edges.slice(1).map((e, i) => clean((e - edges[i]) / unit));
  }
  // A random stochastic matrix; drawn again if all rows agree, since such a chain forgets its state at once.
  function randomStochastic(rng, n, unit) {
    let M;
    do {
      M = Array.from({ length: n }, () => randomProb(rng, n, unit));
    } while (M.every((row) => row.join() === M[0].join()));
    return M;
  }
  // The given value would be accepted as the answer.
  const repeats = (answer, given) => given.some((x) => SL.ui.isCorrect(x, { answer }));
  const two = (a, b) => [[clean(1 - a), a], [b, clean(1 - b)]];
  // Coefficient in front of an unknown: 1 -> "", 2 -> "2", -1 -> "-".
  const coef = (c) => (c === 1 ? '' : c === -1 ? '-' : String(c));
  // "=" for results with at most four decimals, otherwise "≈" (TeX).
  const approx = (x) => (Math.abs(x * 1e4 - Math.round(x * 1e4)) < 1e-6 ? '=' : T`\approx`);

  // Difficulty 1: the missing component of a probability vector.
  function missingComponent(rng) {
    const n = rng.pick([3, 4]);
    let p, k, others;
    do { // the missing component should not just repeat one that is shown
      p = randomProb(rng, n, 20);
      k = rng.int(0, n - 1);
      others = p.filter((_, i) => i !== k);
    } while (repeats(p[k], others));
    const shown = p.map((x, i) => (i === k ? 'p_{' + (k + 1) + '}' : x));
    return {
      prompt: L(T`<p>\(p = ${vec(shown)}\) ist ein Wahrscheinlichkeitsvektor. Wie groß ist \(p_{${k + 1}}\)?</p>`, T`<p>\(p = ${vec(shown)}\) is a probability vector. What is \(p_{${k + 1}}\)?</p>`),
      answer: p[k],
      hints: [L('Die Komponenten eines Wahrscheinlichkeitsvektors ergeben zusammen 1.', 'The components of a probability vector add up to 1.')],
      solution: T`\(p_{${k + 1}} = 1 - ${others.map((x) => tex(x)).join(' - ')} = ${tex(p[k])}\).`,
      mistakes: distinct(p[k], [{ value: sum(others), message: L('Das ist die Summe der übrigen Komponenten. Was fehlt noch bis 1?', 'That is the sum of the other components. What is still missing up to 1?') }])
    };
  }

  // Difficulty 1: weighted sum – average spread or average payout.
  function weightedSum(rng) {
    const p = randomProb(rng, 3, 10);
    const spread = rng.bernoulli(0.5);
    let s;
    let prompt;
    let unit;
    if (spread) {
      const thin = rng.int(3, 5);
      s = [thin, rng.int(2, thin - 1), 1];
      unit = L('Ticks', 'ticks');
      prompt = L(T`<p>Der Spread beträgt im dünnen Orderbuch ${s[0]} Ticks, im normalen ${s[1]} Ticks und im tiefen 1 Tick. Die drei Zustände treten mit den Wahrscheinlichkeiten \(${vec(p)}\) auf. Wie groß ist der Spread im Mittel?</p>`,
        T`<p>The spread is ${s[0]} ticks in a thin order book, ${s[1]} ticks in a normal one and 1 tick in a deep one. The three states occur with probabilities \(${vec(p)}\). What is the spread on average?</p>`);
    } else {
      s = [0, rng.pick([1, 2, 3]), rng.pick([5, 8, 10])];
      unit = '€';
      prompt = L(T`<p>Ein Glücksrad zahlt 0 €, ${s[1]} € oder ${s[2]} € mit den Wahrscheinlichkeiten \(${vec(p)}\). Wie viel zahlt es im Mittel pro Dreh?</p>`,
        T`<p>A prize wheel pays €0, €${s[1]} or €${s[2]} with probabilities \(${vec(p)}\). How much does it pay on average per spin?</p>`);
    }
    const answer = dot(p, s);
    if (repeats(answer, p)) return weightedSum(rng); // €0.70 on average next to the probability 0.7
    return {
      prompt,
      answer,
      unit,
      percentHint: false,
      hints: [L('Multipliziere jeden Wert mit seiner Wahrscheinlichkeit und addiere (Skalarprodukt).', 'Multiply each value by its probability and add (dot product).')],
      solution: T`\(${dotTex(p, s)} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: clean(sum(s) / 3), message: L('Das ist der einfache Durchschnitt. Gewichte jeden Wert mit seiner Wahrscheinlichkeit.', 'That is the plain average. Weight each value by its probability.') },
        { value: sum(s), message: L('Das ist die Summe der Werte, ohne Gewichte.', 'That is the sum of the values, without weights.') }
      ])
    };
  }

  // Difficulty 1: read a transition probability off a labelled matrix.
  function readEntry(rng) {
    const labels = rng.bernoulli(0.5) ? BOOK_STATES : INV_STATES;
    const M = randomStochastic(rng, 3, 10);
    const i = rng.int(0, 2);
    const j = rng.int(0, 2);
    const answer = M[i][j];
    const ask = i === j
      ? L('<p>Wie wahrscheinlich bleibt der Zustand <strong>' + labels[i] + '</strong> im nächsten Schritt erhalten?</p>', '<p>How likely does the state <strong>' + labels[i] + '</strong> persist in the next step?</p>')
      : L('<p>Wie wahrscheinlich geht es im nächsten Schritt von <strong>' + labels[i] + '</strong> nach <strong>' + labels[j] + '</strong>?</p>', '<p>How likely is a move from <strong>' + labels[i] + '</strong> to <strong>' + labels[j] + '</strong> in the next step?</p>');
    return {
      prompt: L('<p>Zeile = jetzt, Spalte = nächster Schritt:</p>', '<p>Row = now, column = next step:</p>') + matTable(M, labels) + ask,
      answer,
      hints: [L('Zeile = von, Spalte = nach.', 'Row = from, column = to.')],
      solution: L(T`Zeile „${labels[i]}“, Spalte „${labels[j]}“: \(P_{${i + 1}${j + 1}} = ${tex(answer)}\).`, T`Row “${labels[i]}”, column “${labels[j]}”: \(P_{${i + 1}${j + 1}} = ${tex(answer)}\).`),
      mistakes: i === j ? [] : distinct(answer, [{ value: M[j][i], message: L('Das ist der umgekehrte Übergang. Zuerst die Zeile (von), dann die Spalte (nach).', 'That is the reverse move. First the row (from), then the column (to).') }])
    };
  }

  // Difficulty 1: a missing entry of a stochastic matrix.
  function rowMissing(rng) {
    const n = rng.pick([2, 3]);
    const M = randomStochastic(rng, n, n === 2 ? 10 : 20);
    const i = rng.int(0, n - 1);
    const j = rng.int(0, n - 1);
    const shown = M.map((r, a) => r.map((x, b) => (a === i && b === j ? '?' : x)));
    const others = M[i].filter((_, b) => b !== j);
    const fromColumn = clean(1 - sum(col(M, j).filter((_, a) => a !== i)));
    return {
      prompt: L(T`<p>Die Matrix \(${mat(shown)}\) ist stochastisch. Welche Zahl gehört an die Stelle des Fragezeichens?</p>`, T`<p>The matrix \(${mat(shown)}\) is stochastic. Which number belongs where the question mark is?</p>`),
      answer: M[i][j],
      hints: [L('In einer stochastischen Matrix ergibt jede Zeile 1.', 'In a stochastic matrix every row adds up to 1.')],
      solution: L(T`Zeile ${i + 1} ergibt 1: \(1 - ${others.map((x) => tex(x)).join(' - ')} = ${tex(M[i][j])}\).`, T`Row ${i + 1} adds up to 1: \(1 - ${others.map((x) => tex(x)).join(' - ')} = ${tex(M[i][j])}\).`),
      mistakes: distinct(M[i][j], [
        { value: fromColumn, message: L('Du hast in der Spalte ergänzt. Zu 1 ergänzen muss sich die Zeile.', 'You completed the column. It is the row that has to add up to 1.') },
        { value: sum(others), message: L('Das ist die Summe der übrigen Einträge der Zeile. Was fehlt noch bis 1?', 'That is the sum of the other entries in the row. What is still missing up to 1?') }
      ])
    };
  }

  // Difficulty 2: one step p -> pP with two states.
  function oneStep2(rng) {
    let M, p, j, answer;
    do { // not with equal rows or a p that the step leaves unchanged
      M = two(rng.pick([0.1, 0.2, 0.3, 0.4]), rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]));
      const q = rng.pick([0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9]);
      p = [q, clean(1 - q)];
      j = rng.int(0, 1);
      answer = vecMat(p, M)[j];
    } while (M[0][0] === M[1][0] || repeats(answer, p));
    return {
      prompt: L(T`<p>Ein Markt ist ruhig (Zustand 1) oder hektisch (Zustand 2), mit \(P = ${mat(M)}\). Jetzt gilt \(p = ${vec(p)}\). Wie wahrscheinlich ist der Markt nach einem Schritt <strong>${MARKET[j]}</strong>?</p>`,
        T`<p>A market is calm (state 1) or hectic (state 2), with \(P = ${mat(M)}\). Right now \(p = ${vec(p)}\). How likely is the market to be <strong>${MARKET[j]}</strong> after one step?</p>`),
      answer,
      hints: [L(T`Komponente ${j + 1} von \(pP\): \(p\) mal Spalte ${j + 1} von \(P\).`, T`Component ${j + 1} of \(pP\): \(p\) times column ${j + 1} of \(P\).`)],
      solution: T`\(${dotTex(p, col(M, j))} = ${tex(answer)}\).`,
      mistakes: distinct(answer, [
        { value: dot(p, M[j]), message: L('Du hast die Zeile genommen. Für die Komponente von pP läuft p die Spalte entlang.', 'You used the row. For a component of pP, p runs down the column.') },
        { value: p[j], message: L('Das ist der Wert vor dem Schritt.', 'That is the value before the step.') },
        { value: clean(1 - answer), message: L('Das ist die andere Komponente.', 'That is the other component.') }
      ])
    };
  }

  // Difficulty 2: an entry of the product of two 2×2 integer matrices.
  function productEntry(rng) {
    let A;
    let B;
    let i;
    let j;
    let answer;
    do {
      A = [[rng.int(-2, 4), rng.int(0, 4)], [rng.int(0, 4), rng.int(-2, 4)]];
      B = [[rng.int(0, 4), rng.int(-2, 4)], [rng.int(-2, 4), rng.int(0, 4)]];
      i = rng.int(0, 1);
      j = rng.int(0, 1);
      answer = dot(A[i], col(B, j));
    } while (answer === 0);
    return {
      prompt: L(T`<p>\(A = ${mat(A)}\), \(B = ${mat(B)}\). Wie groß ist \((AB)_{${i + 1}${j + 1}}\)?</p>`, T`<p>\(A = ${mat(A)}\), \(B = ${mat(B)}\). What is \((AB)_{${i + 1}${j + 1}}\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Zeile ${i + 1} von \(A\) mal Spalte ${j + 1} von \(B\): paarweise multiplizieren, addieren.`, T`Row ${i + 1} of \(A\) times column ${j + 1} of \(B\): multiply pairwise, add.`)],
      solution: L(T`Zeile ${i + 1} von \(A\) mal Spalte ${j + 1} von \(B\): \(${dotTex(A[i], col(B, j))} = ${answer}\).`, T`Row ${i + 1} of \(A\) times column ${j + 1} of \(B\): \(${dotTex(A[i], col(B, j))} = ${answer}\).`),
      mistakes: distinct(answer, [
        { value: dot(B[i], col(A, j)), message: L(T`Das ist \((BA)_{${i + 1}${j + 1}}\) – die Reihenfolge ist vertauscht.`, T`That is \((BA)_{${i + 1}${j + 1}}\) – the order is swapped.`) },
        { value: A[i][j] * B[i][j], message: L('Einträge an derselben Stelle zu multiplizieren ist nicht das Matrixprodukt.', 'Multiplying entries in the same position is not the matrix product.') },
        { value: dot(A[i], B[j]), message: L(T`Aus \(B\) brauchst du eine Spalte, keine Zeile.`, T`From \(B\) you need a column, not a row.`) }
      ])
    };
  }

  // Difficulty 2: two-step probability (P²)_ij with two states.
  function twoStep(rng) {
    const M = two(rng.pick([0.1, 0.2, 0.3, 0.4]), rng.pick([0.1, 0.2, 0.3, 0.5]));
    const i = rng.int(0, 1);
    const j = rng.int(0, 1);
    const answer = matMul(M, M)[i][j];
    const paths = [0, 1].map((k) => clean(M[i][k] * M[k][j]));
    return {
      prompt: L(T`<p>Ein Markt ist ruhig (Zustand 1) oder hektisch (Zustand 2), mit \(P = ${mat(M)}\). Der Markt ist jetzt <strong>${MARKET[i]}</strong>. Wie wahrscheinlich ist er nach <strong>zwei</strong> Schritten <strong>${MARKET[j]}</strong>?</p>`,
        T`<p>A market is calm (state 1) or hectic (state 2), with \(P = ${mat(M)}\). The market is <strong>${MARKET[i]}</strong> now. How likely is it to be <strong>${MARKET[j]}</strong> after <strong>two</strong> steps?</p>`),
      answer,
      hints: [L(T`Gesucht ist \((P^2)_{${i + 1}${j + 1}}\): Zeile ${i + 1} von \(P\) mal Spalte ${j + 1} von \(P\).`, T`You need \((P^2)_{${i + 1}${j + 1}}\): row ${i + 1} of \(P\) times column ${j + 1} of \(P\).`)],
      solution: L(T`Zwei Wege, über Zustand 1 oder 2: \(${dotTex(M[i], col(M, j))} = ${tex(paths[0])} + ${tex(paths[1])} = ${tex(answer)}\).`, T`Two paths, via state 1 or 2: \(${dotTex(M[i], col(M, j))} = ${tex(paths[0])} + ${tex(paths[1])} = ${tex(answer)}\).`),
      mistakes: distinct(answer, [
        { value: M[i][j], message: L('Das ist die Wahrscheinlichkeit nach einem Schritt.', 'That is the probability after one step.') },
        { value: clean(M[i][j] * M[i][j]), message: L('Ein Eintrag quadriert ist nicht der Eintrag von P². Summiere über beide Zwischenzustände.', 'One entry squared is not the entry of P². Sum over both intermediate states.') },
        { value: paths[0], message: L('Das ist nur der Weg über Zustand 1.', 'That is only the path via state 1.') },
        { value: paths[1], message: L('Das ist nur der Weg über Zustand 2.', 'That is only the path via state 2.') }
      ])
    };
  }

  // Difficulty 2: a 2×2 linear system solved by substitution.
  function solve2x2(rng) {
    const x = rng.int(1, 9);
    let y;
    do { y = rng.int(1, 9); } while (y === x); // x − y = 0 would give the solution away (and read "x = y + 0")
    const a = rng.pick([1, 2, 3]);
    const c1 = a * x + y;
    const askX = rng.bernoulli(0.5);
    let eq2;
    let solution;
    if (rng.bernoulli(0.5)) {
      const d = x - y;
      const shift = d >= 0 ? '+ ' + d : '- ' + -d;
      eq2 = T`x - y = ${d}`;
      solution = L(T`Aus \(x - y = ${d}\) folgt \(x = y ${shift}\). Einsetzen: \(${coef(a)}(y ${shift}) + y = ${c1}\), also \(${a + 1}y = ${c1 - a * d}\), \(y = ${y}\) und \(x = ${x}\).`,
        T`From \(x - y = ${d}\) we get \(x = y ${shift}\). Substituting: \(${coef(a)}(y ${shift}) + y = ${c1}\), so \(${a + 1}y = ${c1 - a * d}\), \(y = ${y}\) and \(x = ${x}\).`);
    } else {
      const b = rng.pick([2, 3]);
      const c2 = x + b * y;
      eq2 = T`x + ${b}y = ${c2}`;
      solution = L(T`Aus der ersten Gleichung: \(y = ${c1} - ${coef(a)}x\). Einsetzen: \(x + ${b}(${c1} - ${coef(a)}x) = ${c2}\), also \(${1 - a * b}x = ${c2 - b * c1}\), \(x = ${x}\) und \(y = ${y}\).`,
        T`From the first equation: \(y = ${c1} - ${coef(a)}x\). Substituting: \(x + ${b}(${c1} - ${coef(a)}x) = ${c2}\), so \(${1 - a * b}x = ${c2 - b * c1}\), \(x = ${x}\) and \(y = ${y}\).`);
    }
    const name = askX ? 'x' : 'y';
    const answer = askX ? x : y;
    return {
      prompt: L(T`<p>Löse das Gleichungssystem \(${coef(a)}x + y = ${c1}\) und \(${eq2}\). Wie groß ist \(${name}\)?</p>`, T`<p>Solve the system \(${coef(a)}x + y = ${c1}\) and \(${eq2}\). What is \(${name}\)?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Löse eine Gleichung nach einer Unbekannten auf und setze sie in die andere ein.', 'Solve one equation for one unknown and substitute it into the other.')],
      solution,
      mistakes: distinct(answer, [{ value: askX ? y : x, message: L('Das ist die andere Unbekannte.', 'That is the other unknown.') }])
    };
  }

  // Difficulty 2: which matrix is stochastic? (choice)
  function whichStochastic(rng) {
    const n = rng.pick([2, 3]);
    let M;
    do {
      M = randomStochastic(rng, n, 10);
    } while ([0, 1, 2].slice(0, n).every((j) => Math.abs(sum(col(M, j)) - 1) < 1e-9));
    const Tr = M[0].map((_, j) => col(M, j));
    const neg = M.map((r) => r.slice());
    const r1 = rng.int(0, n - 1);
    neg[r1][0] = clean(neg[r1][0] + neg[r1][1] + 0.1);
    neg[r1][1] = -0.1;
    const off = M.map((r) => r.slice());
    const r2 = rng.int(0, n - 1);
    off[r2][n - 1] = clean(off[r2][n - 1] + 0.1);
    const options = rng.shuffle([
      { value: 'ok', label: T`\(${mat(M)}\)` },
      { value: 'cols', label: T`\(${mat(Tr)}\)`, why: L('Hier ergeben die Spalten 1, nicht alle Zeilen.', 'Here the columns add up to 1, not all the rows.') },
      { value: 'neg', label: T`\(${mat(neg)}\)`, why: L('Die Zeilensummen stimmen, aber ein negativer Eintrag ist keine Wahrscheinlichkeit.', 'The row sums are right, but a negative entry is not a probability.') },
      { value: 'off', label: T`\(${mat(off)}\)`, why: L(T`Zeile ${r2 + 1} ergibt \(${tex(sum(off[r2]))}\), nicht 1.`, T`Row ${r2 + 1} adds up to \(${tex(sum(off[r2]))}\), not 1.`) }
    ]);
    return {
      type: 'choice',
      prompt: L('<p>Welche dieser Matrizen ist stochastisch?</p>', '<p>Which of these matrices is stochastic?</p>'),
      options,
      answer: 'ok',
      hints: [L('Stochastisch: alle Einträge ≥ 0 und jede Zeile ergibt 1.', 'Stochastic: all entries ≥ 0 and every row adds up to 1.')],
      solution: L(T`Nur \(${mat(M)}\): Alle Einträge sind \(\ge 0\), und jede Zeile ergibt 1.`, T`Only \(${mat(M)}\): all entries are \(\ge 0\), and every row adds up to 1.`)
    };
  }

  // Difficulty 3: one step with three order-book states.
  function oneStep3(rng) {
    let M, p, j, next, answer;
    do { // drawn again when the answer could be copied from p
      M = randomStochastic(rng, 3, 10);
      p = randomProb(rng, 3, 10);
      j = rng.int(0, 2);
      next = vecMat(p, M);
      answer = next[j];
    } while (repeats(answer, p));
    return {
      prompt: L('<p>Ein Orderbuch wechselt jede Minute nach dieser Matrix (Zeile = jetzt, Spalte = in einer Minute):</p>', '<p>An order book changes every minute according to this matrix (row = now, column = in one minute):</p>') + matTable(M, BOOK_STATES) +
        L(T`<p>Jetzt gilt \(p = ${vec(p)}\) für (dünn, normal, tief). Wie wahrscheinlich ist das Buch in einer Minute <strong>${BOOK_STATES[j]}</strong>?</p>`,
          T`<p>Right now \(p = ${vec(p)}\) for (thin, normal, deep). How likely is the book to be <strong>${BOOK_STATES[j]}</strong> in one minute?</p>`),
      answer,
      hints: [L(T`\(p\) mal die Spalte „${BOOK_STATES[j]}“.`, T`\(p\) times the column “${BOOK_STATES[j]}”.`)],
      solution: T`\(${dotTex(p, col(M, j))} = ${tex(answer)}\); \(pP = ${vec(next)}\).`,
      mistakes: distinct(answer, [
        { value: dot(p, M[j]), message: L('Du hast die Zeile genommen. Für eine Komponente von pP läuft p die Spalte entlang.', 'You used the row. For a component of pP, p runs down the column.') },
        { value: p[j], message: L('Das ist der Wert vor dem Schritt.', 'That is the value before the step.') }
      ])
    };
  }

  // Difficulty 3: stationary distribution of a two-state chain.
  function stationary2(rng) {
    let a;
    let b;
    do {
      a = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5]);
      b = rng.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6]);
    } while (a === b || Math.abs(1 - a - b) < 1e-9); // a + b = 1: equal rows, the long run is just a row
    const M = two(a, b);
    const pi1 = b / (a + b);
    const pi2 = a / (a + b);
    const k = rng.int(0, 1);
    const answer = k === 0 ? pi1 : pi2;
    const labels = [L('flach', 'flat'), L('hält Inventar', 'holds inventory')];
    return {
      prompt: L(T`<p>Ein Market Maker ist jede Minute flach (Zustand 1) oder hält Inventar (Zustand 2), mit \(Q = ${mat(M)}\). Welchen Anteil der Zeit ist er auf lange Sicht im Zustand „${labels[k]}“? Löse \(\pi Q = \pi\) mit \(\pi_1 + \pi_2 = 1\).</p>`,
        T`<p>A market maker is flat (state 1) or holds inventory (state 2) in every minute, with \(Q = ${mat(M)}\). What share of the time is the market maker in the state “${labels[k]}” in the long run? Solve \(\pi Q = \pi\) with \(\pi_1 + \pi_2 = 1\).</p>`),
      answer,
      hints: [
        L(T`Erste Komponente: \(\pi_1 = ${tex(1 - a)}\pi_1 + ${tex(b)}\pi_2\).`, T`First component: \(\pi_1 = ${tex(1 - a)}\pi_1 + ${tex(b)}\pi_2\).`),
        L(T`Daraus folgt \(${tex(a)}\pi_1 = ${tex(b)}\pi_2\). Setze in \(\pi_1 + \pi_2 = 1\) ein.`, T`This gives \(${tex(a)}\pi_1 = ${tex(b)}\pi_2\). Substitute into \(\pi_1 + \pi_2 = 1\).`)
      ],
      solution: L(T`\(\pi_1 = ${tex(1 - a)}\pi_1 + ${tex(b)}\pi_2 \Rightarrow ${tex(a)}\pi_1 = ${tex(b)}\pi_2\). Mit \(\pi_1 + \pi_2 = 1\): \(\pi_1 = \frac{${tex(b)}}{${tex(a)} + ${tex(b)}} ${approx(pi1)} ${tex(pi1, 4)}\) und \(\pi_2 ${approx(pi2)} ${tex(pi2, 4)}\).`,
        T`\(\pi_1 = ${tex(1 - a)}\pi_1 + ${tex(b)}\pi_2 \Rightarrow ${tex(a)}\pi_1 = ${tex(b)}\pi_2\). With \(\pi_1 + \pi_2 = 1\): \(\pi_1 = \frac{${tex(b)}}{${tex(a)} + ${tex(b)}} ${approx(pi1)} ${tex(pi1, 4)}\) and \(\pi_2 ${approx(pi2)} ${tex(pi2, 4)}\).`),
      mistakes: distinct(answer, [
        { value: k === 0 ? pi2 : pi1, message: L('Das ist der Anteil des anderen Zustands – Zähler vertauscht.', 'That is the share of the other state – numerators swapped.') },
        { value: M[k][k], message: L('Das ist nur die Chance, einen Schritt lang im Zustand zu bleiben.', 'That is only the chance of staying in the state for one step.') },
        { value: 0.5, message: L('Die beiden Zustände sind unterschiedlich „klebrig“. Löse die Gleichung.', 'The two states are not equally “sticky”. Solve the equation.') }
      ])
    };
  }

  // Difficulty 3: work backwards from pP to p.
  function backwards(rng) {
    let a;
    let b;
    let q;
    let r;
    do { // not with equal rows, nor a stationary p, where the value before equals the value after
      a = rng.pick([0.1, 0.2, 0.3, 0.4]);
      b = rng.pick([0.2, 0.3, 0.4, 0.5, 0.6]);
      q = rng.pick([0.1, 0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9]);
      r = clean(q * (1 - a) + (1 - q) * b);
    } while (Math.abs(1 - a - b) < 1e-9 || repeats(q, [r]));
    const M = two(a, b);
    return {
      prompt: L(T`<p>Ein Markt ist ruhig (Zustand 1) oder hektisch (Zustand 2), mit \(P = ${mat(M)}\). Nach einem Schritt ist er mit Wahrscheinlichkeit \(${tex(r)}\) ruhig. Wie wahrscheinlich war er <strong>einen Schritt vorher</strong> ruhig?</p>`,
        T`<p>A market is calm (state 1) or hectic (state 2), with \(P = ${mat(M)}\). After one step it is calm with probability \(${tex(r)}\). How likely was it calm <strong>one step earlier</strong>?</p>`),
      answer: q,
      hints: [
        L(T`Nenne die gesuchte Wahrscheinlichkeit \(q\). Dann ist \(p = (q${SEP}1 - q)\).`, T`Call the unknown probability \(q\). Then \(p = (q${SEP}1 - q)\).`),
        L(T`Komponente „ruhig“ von \(pP\): \(${tex(M[0][0])}\,q + ${tex(M[1][0])}\,(1 - q) = ${tex(r)}\). Löse nach \(q\) auf.`, T`Component “calm” of \(pP\): \(${tex(M[0][0])}\,q + ${tex(M[1][0])}\,(1 - q) = ${tex(r)}\). Solve for \(q\).`)
      ],
      solution: L(T`\(${tex(M[0][0])}\,q + ${tex(M[1][0])}\,(1 - q) = ${tex(r)} \Rightarrow ${tex(clean(M[0][0] - M[1][0]))}\,q = ${tex(clean(r - M[1][0]))} \Rightarrow q = ${tex(q)}\).`,
        T`\(${tex(M[0][0])}\,q + ${tex(M[1][0])}\,(1 - q) = ${tex(r)} \Rightarrow ${tex(clean(M[0][0] - M[1][0]))}\,q = ${tex(clean(r - M[1][0]))} \Rightarrow q = ${tex(q)}\).`),
      mistakes: distinct(q, [
        { value: r, message: L('Das ist der Wert nach dem Schritt. Gesucht ist der Wert davor.', 'That is the value after the step. The question asks for the value before it.') },
        { value: clean(1 - q), message: L('Das ist die Wahrscheinlichkeit für hektisch.', 'That is the probability of hectic.') },
        { value: clean(r / M[0][0]), message: L('Auch hektische Märkte werden ruhig – dieser Beitrag fehlt.', 'Hectic markets turn calm as well – that contribution is missing.') }
      ])
    };
  }

  // Difficulty 3: small and large fills with different earnings – a 2×2 word problem.
  function fillsSystem(rng) {
    const s1 = rng.pick([1, 2]);
    const s2 = rng.pick([3, 4, 5]);
    const x = rng.int(6, 30);
    const y = rng.int(2, 15);
    const N = x + y;
    const total = s1 * x + s2 * y;
    const askLarge = rng.bernoulli(0.5);
    const answer = askLarge ? y : x;
    const k = s2 - s1;
    const steps = T`${coef(s1)}(${N} - y) + ${s2}y = ${total} \Rightarrow ${coef(k)}y = ${total - s1 * N}` + (k === 1 ? '' : T` \Rightarrow y = ${y}`);
    return {
      prompt: L(`<p>Ein Market Maker verdient an jedem kleinen Fill ${s1} ${s1 === 1 ? 'Tick' : 'Ticks'} und an jedem großen ${s2} Ticks. Heute: ${N} Fills, zusammen ${total} Ticks. Wie viele Fills waren <strong>${askLarge ? 'groß' : 'klein'}</strong>?</p>`,
        `<p>A market maker earns ${s1} ${s1 === 1 ? 'tick' : 'ticks'} on each small fill and ${s2} ticks on each large fill. Today: ${N} fills, ${total} ticks in total. How many fills were <strong>${askLarge ? 'large' : 'small'}</strong>?</p>`),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [
        L(T`Kleine Fills \(x\), große \(y\): \(x + y = ${N}\) und \(${coef(s1)}x + ${s2}y = ${total}\).`, T`Small fills \(x\), large \(y\): \(x + y = ${N}\) and \(${coef(s1)}x + ${s2}y = ${total}\).`),
        L(T`Setze \(x = ${N} - y\) in die zweite Gleichung ein.`, T`Substitute \(x = ${N} - y\) into the second equation.`)
      ],
      solution: L(T`\(x = ${N} - y\) einsetzen: \(${steps}\). Also ${y} große und ${x} kleine Fills.`,
        T`Substitute \(x = ${N} - y\): \(${steps}\). So ${y} large and ${x} small fills.`),
      mistakes: distinct(answer, [
        { value: askLarge ? x : y, message: L('Das ist die andere Sorte Fills.', 'That is the other kind of fill.') },
        { value: clean(total / s2), message: L('Das tut so, als wären alle Fills groß.', 'That pretends that all fills are large.') }
      ])
    };
  }

  // Difficulty 3: three unknowns by substitution (an equilibrium-like system or a chain of differences).
  function solve3(rng) {
    const names = ['x', 'y', 'z'];
    const k = rng.int(0, 2);
    if (rng.bernoulli(0.5)) {
      const a = rng.pick([2, 3]);
      const b = rng.pick([1, 2, 4]);
      const vals = [1, a, b].map((c) => c / (1 + a + b));
      return {
        prompt: L(T`<p>\(x + y + z = 1\), \(y = ${a}x\) und \(z = ${coef(b)}x\). Wie groß ist \(${names[k]}\)?</p>`, T`<p>\(x + y + z = 1\), \(y = ${a}x\) and \(z = ${coef(b)}x\). What is \(${names[k]}\)?</p>`),
        answer: vals[k],
        percentHint: false,
        hints: [L(T`Setze \(y\) und \(z\) in die erste Gleichung ein: \(x + ${a}x + ${coef(b)}x = 1\).`, T`Substitute \(y\) and \(z\) into the first equation: \(x + ${a}x + ${coef(b)}x = 1\).`)],
        solution: L(T`\(${1 + a + b}x = 1 \Rightarrow x = \tfrac{1}{${1 + a + b}}\), \(y = \tfrac{${a}}{${1 + a + b}}\), \(z = \tfrac{${b}}{${1 + a + b}}\); also \(${names[k]} ${approx(vals[k])} ${tex(vals[k], 4)}\).`,
          T`\(${1 + a + b}x = 1 \Rightarrow x = \tfrac{1}{${1 + a + b}}\), \(y = \tfrac{${a}}{${1 + a + b}}\), \(z = \tfrac{${b}}{${1 + a + b}}\); so \(${names[k]} ${approx(vals[k])} ${tex(vals[k], 4)}\).`),
        mistakes: distinct(vals[k], [
          { value: [1, a, b][k] / (a + b), message: L(T`\(x\) selbst zählt in der Summe mit: \(x + ${a}x + ${coef(b)}x\).`, T`\(x\) itself counts in the sum: \(x + ${a}x + ${coef(b)}x\).`) },
          { value: 1 + a + b, message: L(T`Aus \(${1 + a + b}x = 1\) folgt \(x = \tfrac{1}{${1 + a + b}}\).`, T`From \(${1 + a + b}x = 1\) you get \(x = \tfrac{1}{${1 + a + b}}\).`) }
        ])
      };
    }
    const z = rng.int(1, 6);
    const d1 = rng.int(1, 4);
    const d2 = rng.int(1, 4);
    const y = z + d2;
    const x = y + d1;
    const S = x + y + z;
    const vals = [x, y, z];
    return {
      prompt: L(T`<p>\(x + y + z = ${S}\), \(x - y = ${d1}\) und \(y - z = ${d2}\). Wie groß ist \(${names[k]}\)?</p>`, T`<p>\(x + y + z = ${S}\), \(x - y = ${d1}\) and \(y - z = ${d2}\). What is \(${names[k]}\)?</p>`),
      answer: vals[k],
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L(T`Drücke \(y\) und \(x\) durch \(z\) aus: \(y = z + ${d2}\), \(x = z + ${d1 + d2}\).`, T`Express \(y\) and \(x\) in terms of \(z\): \(y = z + ${d2}\), \(x = z + ${d1 + d2}\).`)],
      solution: L(T`Einsetzen: \((z + ${d1 + d2}) + (z + ${d2}) + z = 3z + ${d1 + 2 * d2} = ${S} \Rightarrow z = ${z}\), \(y = ${y}\), \(x = ${x}\).`,
        T`Substituting: \((z + ${d1 + d2}) + (z + ${d2}) + z = 3z + ${d1 + 2 * d2} = ${S} \Rightarrow z = ${z}\), \(y = ${y}\), \(x = ${x}\).`),
      mistakes: distinct(vals[k], vals.filter((_, i) => i !== k).map((v) => ({ value: v, message: L('Das ist eine der anderen Unbekannten.', 'That is one of the other unknowns.') })))
    };
  }

  SL.registerPractice(AREA, 7, [
    { difficulty: 1, gen: missingComponent },
    { difficulty: 1, gen: weightedSum },
    { difficulty: 1, gen: readEntry },
    { difficulty: 1, gen: rowMissing },
    { difficulty: 2, gen: oneStep2 },
    { difficulty: 2, gen: productEntry },
    { difficulty: 2, gen: twoStep },
    { difficulty: 2, gen: solve2x2 },
    { difficulty: 2, gen: whichStochastic },
    { difficulty: 3, gen: oneStep3 },
    { difficulty: 3, gen: stationary2 },
    { difficulty: 3, gen: backwards },
    { difficulty: 3, gen: fillsSystem },
    { difficulty: 3, gen: solve3 }
  ]);

  // ---------- Market-making link ----------

  const MM_SPREADS = [[3, 2, 1], [4, 2, 1], [5, 3, 1], [4, 3, 2]];
  const bookIntro = (M) => L('<p>Dein Orderbuch wechselt im Modell jede Minute nach dieser Matrix (Zeile = jetzt, Spalte = in einer Minute):</p>',
    '<p>In the model, your order book changes every minute according to this matrix (row = now, column = in one minute):</p>') + matTable(M, BOOK_STATES);

  // Direct: the average spread is the dot product of the state probabilities and the spreads.
  function mmAvgSpread(rng) {
    const p = randomProb(rng, 3, 10);
    const s = rng.pick(MM_SPREADS);
    const answer = dot(p, s);
    return {
      prompt: L(T`<p>Über viele Beobachtungen war dein Orderbuch mit den Wahrscheinlichkeiten \(p = ${vec(p)}\) dünn, normal oder tief. Der Spread beträgt in diesen Zuständen \(s = ${vec(s)}\) Ticks. Welchen Spread siehst du im Mittel?</p>`,
        T`<p>Over many observations your order book was thin, normal or deep with probabilities \(p = ${vec(p)}\). In these states the spread is \(s = ${vec(s)}\) ticks. What spread do you see on average?</p>`),
      answer,
      unit: L('Ticks', 'ticks'),
      percentHint: false,
      hints: [L('Gewichte jeden Spread mit der Wahrscheinlichkeit seines Zustands und addiere – das Skalarprodukt.', 'Weight each spread with the probability of its state and add – the dot product.')],
      solution: T`\(${dotTex(p, s)} ${approx(answer)} ${tex(answer)}\)` + L(' Ticks.', ' ticks.'),
      mistakes: distinct(answer, [
        { value: sum(s) / 3, message: L('Das ist der einfache Mittelwert der Spreads. Die Zustände sind aber nicht gleich häufig.', 'That is the plain average of the spreads. But the states are not equally frequent.') },
        { value: dot(p, s.slice().reverse()), message: L('Die Reihenfolge zählt: Der erste Spread gehört zu „dünn“, der letzte zu „tief“.', 'The order matters: the first spread belongs to “thin”, the last to “deep”.') }
      ])
    };
  }

  // One step on, then the dot product: the expected spread in one minute, (pM) · s.
  function mmSpreadNext(rng) {
    const M = randomStochastic(rng, 3, 10);
    const p = randomProb(rng, 3, 10);
    const s = rng.pick(MM_SPREADS);
    const next = vecMat(p, M);
    const answer = dot(next, s);
    return {
      prompt: bookIntro(M) + L(T`<p>Jetzt gilt \(p = ${vec(p)}\) für (dünn, normal, tief), und der Spread beträgt in diesen Zuständen \(s = ${vec(s)}\) Ticks. Welchen Spread erwartest du in einer Minute?</p>`,
        T`<p>Right now \(p = ${vec(p)}\) for (thin, normal, deep), and the spread in these states is \(s = ${vec(s)}\) ticks. What spread do you expect in one minute?</p>`),
      answer,
      unit: L('Ticks', 'ticks'),
      percentHint: false,
      hints: [
        L(T`Erst einen Schritt weiter: \(pM\) – \(p\) mal jede Spalte.`, T`First one step on: \(pM\) – \(p\) times each column.`),
        L(T`Dann das Skalarprodukt von \(pM\) mit \(s\).`, T`Then the dot product of \(pM\) with \(s\).`)
      ],
      solution: T`\(pM = ${vec(next)}\), \(${dotTex(next, s)} ${approx(answer)} ${tex(answer)}\)` + L(' Ticks.', ' ticks.'),
      mistakes: distinct(answer, [
        { value: dot(p, s), message: L('Das ist der Spread jetzt. Gehe zuerst mit der Matrix eine Minute weiter.', 'That is the spread now. First move one minute on with the matrix.') },
        { value: dot(M.map((row) => dot(row, p)), s), message: L(T`Für \(pM\) läuft \(p\) die Spalten entlang, nicht die Zeilen.`, T`For \(pM\), \(p\) runs down the columns, not along the rows.`) }
      ])
    };
  }

  // Decision: widen now if the book is likely to be thin in a minute.
  function mmWidenNow(rng) {
    const thr = rng.pick([0.25, 0.3]);
    let M;
    let p;
    let q;
    let tries = 0;
    do {
      M = randomStochastic(rng, 3, 10);
      p = randomProb(rng, 3, 10);
      q = vecMat(p, M)[0];
      tries += 1;
    } while (Math.abs(q - thr) < 0.03 && tries < 50);
    if (Math.abs(q - thr) < 0.03) {
      M = BOOK;
      p = [0.6, 0.3, 0.1];
      q = vecMat(p, M)[0];
    }
    const widen = q > thr;
    const thrText = num(thr, 2);
    const verdict = widen
      ? L(T`In einer Minute ist das Buch mit \(${tex(q)}\) dünn – mehr als ${thrText}: Deine Regel sagt „weiter stellen“.`, T`In one minute the book is thin with probability \(${tex(q)}\) – above ${thrText}: your rule says “widen”.`)
      : L(T`In einer Minute ist das Buch nur mit \(${tex(q)}\) dünn – nicht mehr als ${thrText}: Deine Regel sagt „so lassen“.`, T`In one minute the book is thin with probability only \(${tex(q)}\) – not above ${thrText}: your rule says “keep”.`);
    return {
      type: 'choice',
      prompt: bookIntro(M) + L(T`<p>Jetzt gilt \(p = ${vec(p)}\) für (dünn, normal, tief). Deine Regel: Ist das Buch in einer Minute mit mehr als ${thrText} Wahrscheinlichkeit dünn, stellst du deine Quotes schon jetzt weiter. Was tust du?</p>`,
        T`<p>Right now \(p = ${vec(p)}\) for (thin, normal, deep). Your rule: if the book will be thin in one minute with probability above ${thrText}, you widen your quotes now. What do you do?</p>`),
      options: [
        { value: 'widen', label: L('Quotes weiter stellen', 'Widen the quotes'), why: verdict },
        { value: 'keep', label: L('Quotes so lassen', 'Keep the quotes'), why: verdict }
      ],
      answer: widen ? 'widen' : 'keep',
      hints: [L(T`Gesucht ist die erste Komponente von \(pM\): \(p\) mal die Spalte „dünn“.`, T`You need the first component of \(pM\): \(p\) times the column “thin”.`)],
      solution: L(T`\(${dotTex(p, col(M, 0))} ${approx(q)} ${tex(q)}\) – ` + (widen ? `mehr als ${thrText}, also weiter stellen.` : `nicht mehr als ${thrText}, also so lassen.`),
        T`\(${dotTex(p, col(M, 0))} ${approx(q)} ${tex(q)}\) – ` + (widen ? `above ${thrText}, so widen.` : `not above ${thrText}, so keep them.`))
    };
  }

  const MM_NEXT = vecMat(BOOK_P, BOOK);
  SL.registerBridge(AREA, 7, {
    title: L('Dünn, normal oder tief?', 'Thin, normal or deep?'),
    summary: L('Ein Wahrscheinlichkeitsvektor beschreibt den Zustand des Orderbuchs auf einen Schlag, und ein Schritt Vektor mal Matrix schiebt ihn eine Minute weiter.',
      'A probability vector describes the state of the order book in one go, and one step of vector times matrix moves it a minute ahead.'),
    situation: L(T`<p>Du hast ein Orderbuch 200-mal beobachtet: 40-mal dünn, 100-mal normal, 60-mal tief, also \(p = ${vec(BOOK_P)}\). Der Spread beträgt dabei 3, 2 oder 1 Tick, im Mittel \(${tex(AVG_SPREAD)}\) Ticks. Doch der Zustand wechselt von Minute zu Minute. Welchen Spread erwartest du in einer Minute?</p>`,
      T`<p>You observed an order book 200 times: thin 40 times, normal 100 times, deep 60 times, so \(p = ${vec(BOOK_P)}\). The spread is then 3, 2 or 1 tick, on average \(${tex(AVG_SPREAD)}\) ticks. But the state switches from minute to minute. What spread do you expect in one minute?</p>`),
    contributes: L(T`<p>Die Übergangsmatrix \(M\) dieses Levels schiebt die ganze Verteilung eine Minute weiter: \[\begin{aligned} pM &= ${vec(BOOK_P)}\,${mat(BOOK)} \\ &= ${vec(MM_NEXT)}. \end{aligned}\] Das Skalarprodukt mit \(s = ${vec(SPREAD)}\) gibt den erwarteten Spread: \(${dotTex(MM_NEXT, SPREAD)} = ${tex(dot(MM_NEXT, SPREAD))}\) Ticks.</p>`,
      T`<p>This level’s transition matrix \(M\) moves the whole distribution one minute on: \[\begin{aligned} pM &= ${vec(BOOK_P)}\,${mat(BOOK)} \\ &= ${vec(MM_NEXT)}. \end{aligned}\] The dot product with \(s = ${vec(SPREAD)}\) gives the expected spread: \(${dotTex(MM_NEXT, SPREAD)} = ${tex(dot(MM_NEXT, SPREAD))}\) ticks.</p>`),
    later: L(T`<p>Werkzeuge 8 fragt, wohin \(p, pM, pM^2, \dots\) auf lange Sicht laufen. Prozesse 4 macht daraus die Markov-Kette des Orderbuchs. Im Avellaneda–Stoikov-Modell aus Prozesse 8 bleiben die Volatilität \(\sigma\) und die Fill-Parameter \(A\) und \(\kappa\) fest; die Fill-Rate \(A e^{-\kappa\delta}\) ändert sich nur mit deinem Quote-Abstand \(\delta\). Zustände wie dünn oder tief wären eine Erweiterung – gerechnet mit genau dieser Matrixarithmetik.</p>`,
      T`<p>Toolkit 8 asks where \(p, pM, pM^2, \dots\) lead in the long run. Processes 4 turns this into the Markov chain of the order book. In the Avellaneda–Stoikov model of Processes 8, the volatility \(\sigma\) and the fill parameters \(A\) and \(\kappa\) stay fixed; the fill rate \(A e^{-\kappa\delta}\) changes only with your quote distance \(\delta\). States such as thin or deep would be an extension – computed with exactly this matrix arithmetic.</p>`),
    tasks: [mmAvgSpread, mmSpreadNext, mmWidenNow]
  });
})(window.SL = window.SL || {});
