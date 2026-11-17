/* Statistik und Märkte, Level 2: Hypothesentests. Five card lessons, the level's practice tasks, its market-making link and three interview problems. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'maerkte';

  // Counts and other whole numbers are entered exactly.
  const COUNT = { abs: 0.01, rel: 0 };
  // The 95 % quantile used since Wahrscheinlichkeit 8.
  const Z95 = 1.96;
  const round6 = (x) => Math.round(x * 1e6) / 1e6;

  // Diagnosed mistakes that lie within 2 % of the answer or repeat an earlier one are dropped,
  // so that an answer rounded to three significant digits is still accepted.
  function distinct(answer, mistakes) {
    return mistakes.filter((m, i) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.02 * Math.abs(answer) + 1e-12
      && mistakes.findIndex((o) => Math.abs(o.value - m.value) < 1e-12) === i);
  }

  // Whole numbers: German writes four digits without a separator (2000), English groups them (2,000).
  const int = (x) => (SL.lang !== 'en' && Math.abs(x) < 10000 ? String(x) : num(x, 0));

  // Binomial coefficient as an exact integer for the small n of the cards (n ≤ 30).
  function choose(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i += 1) r = (r * (n - k + i)) / i;
    return Math.round(r);
  }

  // P(X ≥ k) and P(X ≤ k) for X ~ Bin(n, p).
  function upper(n, p, k) {
    let s = 0;
    for (let j = Math.max(0, k); j <= n; j += 1) s += S.binomialPmf(j, n, p);
    return Math.min(1, s);
  }
  function lower(n, p, k) {
    let s = 0;
    for (let j = 0; j <= Math.min(n, k); j += 1) s += S.binomialPmf(j, n, p);
    return Math.min(1, s);
  }

  // Complementary error function (Numerical Recipes, relative error below 1.2e-7).
  function erfc(x) {
    const z = Math.abs(x);
    const t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }

  // Standard normal distribution function, and the four-digit value of Φ(z) that cards and tasks give;
  // answers are computed from the given value, so the learner can reproduce them exactly.
  const Phi = (z) => 0.5 * erfc(-z / Math.SQRT2);
  const PHI = (z) => Math.round(Phi(z) * 1e4) / 1e4;
  const normalPdf = (z) => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

  // ---------- Shared widget helpers ----------

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  function setGoal(el, n, target, de, en) {
    el.textContent = n < target
      ? L('Noch ' + int(target - n) + ' ' + de + ' bis zum Ziel von ' + int(target) + '.', int(target - n) + ' more ' + en + ' to reach the goal of ' + int(target) + '.')
      : L('Ziel erreicht.', 'Goal reached.');
  }

  // A small HTML table of the four outcomes of a test.
  const errorTable = () => '<table class="two-way"><thead><tr><th></th><th>' + L(T`\(H_0\) stimmt`, T`\(H_0\) true`) + '</th><th>' + L(T`\(H_0\) falsch`, T`\(H_0\) false`) + '</th></tr></thead><tbody>' +
    '<tr><th>' + L(T`\(H_0\) verwerfen`, T`reject \(H_0\)`) + '</th><td>' + L('Fehler 1. Art (Fehlalarm)', 'type I error (false alarm)') + '</td><td>' + L('richtig', 'correct') + '</td></tr>' +
    '<tr><th>' + L(T`\(H_0\) beibehalten`, T`keep \(H_0\)`) + '</th><td>' + L('richtig', 'correct') + '</td><td>' + L('Fehler 2. Art (übersehen)', 'type II error (missed)') + '</td></tr></tbody></table>';

  // =====================================================================
  // Lesson 1: Chance or effect?
  // =====================================================================

  const L1_P60 = upper(100, 0.5, 60);
  const L1_P55 = upper(100, 0.5, 55);
  const L1_P50 = S.binomialPmf(50, 100, 0.5);
  const L1_SD = Math.sqrt(100 * 0.5 * 0.5);
  const L1_Z = (60 - 50) / L1_SD;
  // The normal curve itself beyond 2 standard deviations (the 68–95–99.7 rule rounds it to 2.5 %).
  const L1_NORMAL2 = 1 - Phi(2);
  // Order flow: 495 buys among 900 orders.
  const L1_ORD_N = 900;
  const L1_ORD_K = 495;
  const L1_ORD_SD = Math.sqrt(L1_ORD_N * 0.25);
  const L1_ORD_Z = (L1_ORD_K - L1_ORD_N / 2) / L1_ORD_SD;
  // A die: 140 sixes in 720 rolls.
  const L1_DIE_N = 720;
  const L1_DIE_K = 140;
  const L1_DIE_MEAN = L1_DIE_N / 6;
  const L1_DIE_SD = Math.sqrt(L1_DIE_N * (1 / 6) * (5 / 6));
  const L1_DIE_Z = round6((L1_DIE_K - L1_DIE_MEAN) / L1_DIE_SD);

  // Many series of 100 fair tosses: how often do at least 60 heads come up?
  function coinSeriesSim(el, api) {
    const TARGET = 2000;
    const counts = new Array(101).fill(0);
    let runs = 0;
    let hits = 0;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('1000 Serien', '1,000 series'), () => run(1000), true], [L('100 Serien', '100 series'), () => run(100)], [L('1 Serie', '1 series'), () => run(1)]]),
      box,
      SL.ui.legend([{ cls: 'c-emp', label: L('weniger als 60-mal Kopf', 'fewer than 60 heads') }, { cls: 'c-bad', label: L('mindestens 60-mal Kopf', 'at least 60 heads') }]),
      stats, goal);

    function run(m) {
      for (let s = 0; s < m; s += 1) {
        let k = 0;
        for (let i = 0; i < 100; i += 1) if (api.rng.bernoulli(0.5)) k += 1;
        counts[k] += 1;
        runs += 1;
        if (k >= 60) hits += 1;
      }
      draw();
      if (runs >= TARGET) api.done();
    }

    function draw() {
      clear(box);
      const below = [];
      const above = [];
      for (let k = 30; k <= 70; k += 1) (k >= 60 ? above : below).push({ x: k, y: runs ? counts[k] / runs : 0 });
      const top = Math.max(0.1, ...below.map((b) => b.y), ...above.map((b) => b.y)) * 1.15;
      SL.Chart(box, { x: [29, 71], y: [0, top], height: 190, xLabel: L('Anzahl Kopf in einer Serie von 100 Würfen', 'Heads in a series of 100 tosses'), yFormat: (v) => pct(v, 0) })
        .bars(below, { cls: 'c-emp', width: 0.8 })
        .bars(above, { cls: 'c-bad', width: 0.8 });
      stats.textContent = runs
        ? L(int(runs) + ' Serien; davon mindestens 60-mal Kopf: ' + int(hits) + ' (' + pct(hits / runs, 1) + ')',
          int(runs) + ' series; at least 60 heads: ' + int(hits) + ' (' + pct(hits / runs, 1) + ')')
        : L('Noch keine Serie.', 'No series yet.');
      setGoal(goal, runs, TARGET, 'Serien', 'series');
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm2-zufall',
    area: AREA,
    level: 2,
    order: 1,
    title: L('Zufall oder Effekt?', 'Chance or effect?'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Eine Freundin wirft eine Münze 100-mal und bekommt 60-mal Kopf. Sie sagt: „Die Münze ist gezinkt.“ Was meinst du?</p>',
          '<p>A friend tosses a coin 100 times and gets 60 heads. She says: “The coin is biased.” What do you think?</p>'),
        options: [
          { value: 'biased', label: L('Sie hat recht – 60 ist weit weg von 50', 'She is right – 60 is far from 50'), why: L('Ein naheliegender Eindruck. Aber was heißt „weit“? Das hängt davon ab, wie stark faire Münzen schwanken.', 'A natural impression. But what does “far” mean? That depends on how much fair coins vary.') },
          { value: 'chance', label: L('Das kann Zufall sein – auch faire Münzen weichen ab', 'That can be chance – fair coins deviate too'), why: L('Abweichungen gibt es immer. Die Frage ist, wie oft eine so große vorkommt.', 'There are always deviations. The question is how often one this large comes up.') },
          { value: 'count', label: L('Kommt darauf an, wie oft eine faire Münze so etwas liefert', 'It depends on how often a fair coin produces this'), why: L('Genau diese Frage beantwortest du in dieser Lektion.', 'That is exactly the question you will answer in this lesson.') }
        ],
        explain: L('<p>Gleich findest du heraus, wie oft eine faire Münze 60-mal Kopf oder mehr liefert – und was daraus über die Münze deiner Freundin folgt.</p>',
          '<p>You will soon find out how often a fair coin gives 60 heads or more – and what that tells you about your friend’s coin.</p>')
      },
      {
        type: 'number',
        body: L('<p>Angenommen, die Münze ist fair: Kopf und Zahl sind gleich wahrscheinlich. Wie oft erwartest du bei 100 Würfen im Mittel Kopf?</p>',
          '<p>Suppose the coin is fair: heads and tails are equally likely. How many heads do you expect on average in 100 tosses?</p>'),
        answer: 50,
        tol: COUNT,
        percentHint: false,
        mistakes: [{ value: 0.5, message: L('Das ist die Wahrscheinlichkeit für Kopf bei einem Wurf. Gefragt ist die Anzahl bei 100 Würfen.', 'That is the probability of heads in one toss. The question asks for the number in 100 tosses.') }],
        explain: L(T`<p>\(100 \cdot 0{,}5 = 50\). Genau 50 kommt aber nur selten heraus: Die Anzahl Kopf schwankt von Serie zu Serie um 50.</p>`,
          T`<p>\(100 \cdot 0.5 = 50\). Exactly 50 comes out only rarely, though: the number of heads varies around 50 from series to series.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Eine Münze wird 100-mal geworfen und zeigt 53-mal Kopf. Ist das ein Grund, an ihrer Fairness zu zweifeln?</p>',
          '<p>A coin is tossed 100 times and shows 53 heads. Is that a reason to doubt that it is fair?</p>'),
        options: [
          { value: 'no', label: L('Nein – so kleine Abweichungen sind bei fairen Münzen normal', 'No – small deviations like this are normal for fair coins') },
          { value: 'exact', label: L('Ja – eine faire Münze müsste genau 50-mal Kopf zeigen', 'Yes – a fair coin should show exactly 50 heads'), why: L('Genau 50-mal Kopf zeigt eine faire Münze nur in etwa ' + pct(L1_P50, 0) + ' der Serien. Abweichungen sind die Regel.', 'A fair coin shows exactly 50 heads in only about ' + pct(L1_P50, 0) + ' of series. Deviations are the rule.') },
          { value: 'three', label: L('Ja – schon 3 zu viel sind verdächtig', 'Yes – even 3 too many is suspicious'), why: L('Faire Münzen weichen bei 100 Würfen typischerweise um etwa 5 von 50 ab.', 'With 100 tosses, fair coins typically deviate from 50 by about 5.') }
        ],
        answer: 'no',
        explain: L(T`<p>Die Anzahl Kopf bei 100 fairen Würfen hat die Standardabweichung \(\sqrt{100 \cdot 0{,}5 \cdot 0{,}5} = 5\) (Wahrscheinlichkeit 8). 53 liegt weniger als eine Standardabweichung über 50 – ganz gewöhnlich. Und 60?</p>`,
          T`<p>The number of heads in 100 fair tosses has standard deviation \(\sqrt{100 \cdot 0.5 \cdot 0.5} = 5\) (Probability 8). 53 is less than one standard deviation above 50 – entirely ordinary. And 60?</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Hier ist die Münze garantiert fair. Eine Serie sind 100 Würfe; der Balken bei k zeigt den Anteil der Serien mit genau k-mal Kopf. Rot sind die Serien mit mindestens 60-mal Kopf. Simuliere mindestens 2000 Serien.</p>',
          '<p>Here the coin is guaranteed to be fair. A series is 100 tosses; the bar at k shows the share of series with exactly k heads. Red marks the series with at least 60 heads. Simulate at least 2,000 series.</p>'),
        widget: coinSeriesSim,
        explain: L('<p>Die meisten Serien landen zwischen 40 und 60. 60-mal Kopf oder mehr ist selten – aber es kommt vor.</p>',
          '<p>Most series land between 40 and 60. 60 heads or more is rare – but it happens.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: viele Serien von je 100 Würfen einer fairen Münze; gezählt wurde der Anteil der Serien mit mindestens 60-mal Kopf.',
          'Simulation: many series of 100 tosses of a fair coin each; the share of series with at least 60 heads was counted.'),
        body: L('<p>Wie oft lieferte die faire Münze mindestens 60-mal Kopf?</p>', '<p>How often did the fair coin give at least 60 heads?</p>'),
        options: [
          { value: 'tiny', label: L('In etwa 0,3 % der Serien', 'In about 0.3% of series'), why: L('So selten ist es nicht: Schau auf den Anteil unter dem Bild.', 'It is not that rare: look at the share below the chart.') },
          { value: 'small', label: L('In etwa 3 % der Serien', 'In about 3% of series') },
          { value: 'large', label: L('In etwa 30 % der Serien', 'In about 30% of series'), why: L('Dann wären 60-mal Kopf ganz gewöhnlich. Die roten Balken sind aber nur ein kleiner Teil.', 'Then 60 heads would be quite ordinary. But the red bars are only a small part.') }
        ],
        answer: 'small',
        explain: L(T`<p>Etwa 3 von 100 fairen Serien. Genau gerechnet mit der Binomialverteilung (Wahrscheinlichkeit 5): \(P(X \ge 60) \approx ${tex(L1_P60, 4)}\), wobei X die Anzahl Kopf ist.</p>`,
          T`<p>About 3 in 100 fair series. Computed exactly with the binomial distribution (Probability 5): \(P(X \ge 60) \approx ${tex(L1_P60, 4)}\), where X is the number of heads.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei 100 fairen Würfen hat die Anzahl Kopf den Erwartungswert 50 und die Standardabweichung \(\sqrt{100 \cdot 0{,}5 \cdot 0{,}5} = 5\). Wie viele Standardabweichungen liegt 60 über 50?</p>`,
          T`<p>With 100 fair tosses, the number of heads has expected value 50 and standard deviation \(\sqrt{100 \cdot 0.5 \cdot 0.5} = 5\). How many standard deviations above 50 is 60?</p>`),
        answer: L1_Z,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 60 - 50, message: L('Das ist der Abstand in Würfen. Teile ihn durch die Standardabweichung 5.', 'That is the distance in tosses. Divide it by the standard deviation 5.') },
          { value: (60 - 50) / 25, message: L('Du hast durch die Varianz 25 geteilt. Teile durch die Standardabweichung 5.', 'You divided by the variance 25. Divide by the standard deviation 5.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist der Abstand von 60 zu 50, gemessen in Würfen?</p>', '<p>How large is the distance from 50 to 60, measured in tosses?</p>'),
          options: [{ value: 10, label: '10' }, { value: 5, label: '5', why: L('5 ist die Standardabweichung, nicht der Abstand.', '5 is the standard deviation, not the distance.') }, { value: 60, label: '60', why: L('Gefragt ist der Abstand zu 50.', 'The question is the distance from 50.') }],
          answer: 10,
          explain: L('Genau: 10 Würfe. Jetzt miss sie in Standardabweichungen.', 'Exactly: 10 tosses. Now measure them in standard deviations.')
        },
        explain: L(T`<p>\(\tfrac{60 - 50}{5} = 2\). Diesen standardisierten Abstand kennst du als z-Wert (Wahrscheinlichkeit 6): \[z = \frac{60 - 50}{5} = 2.\]</p>`,
          T`<p>\(\tfrac{60 - 50}{5} = 2\). You know this standardised distance as the z-value (Probability 6): \[z = \frac{60 - 50}{5} = 2.\]</p>`)
      },
      {
        type: 'choice',
        given: L('Bei 100 fairen Würfen hat die Anzahl Kopf Erwartungswert 50 und Standardabweichung 5; 60 liegt bei z = 2.',
          'With 100 fair tosses the number of heads has expected value 50 and standard deviation 5; 60 lies at z = 2.'),
        body: L('<p>Nach dem zentralen Grenzwertsatz ist die Anzahl Kopf fast normalverteilt. In welchem Anteil der Serien liegt sie dann mindestens 2 Standardabweichungen <strong>über</strong> 50?</p>',
          '<p>By the central limit theorem, the number of heads is almost normal. In what share of series does it then lie at least 2 standard deviations <strong>above</strong> 50?</p>'),
        options: [
          { value: 5, label: L('etwa 5 %', 'about 5%'), why: L('5 % liegen außerhalb von ±2 Standardabweichungen – oben und unten zusammen. Gefragt ist nur oben.', '5% lie outside ±2 standard deviations – above and below together. The question asks only about above.') },
          { value: 2.5, label: L('etwa 2,5 %', 'about 2.5%') },
          { value: 0.15, label: L('etwa 0,15 %', 'about 0.15%'), why: L('Das gehört zu 3 Standardabweichungen.', 'That belongs to 3 standard deviations.') }
        ],
        answer: 2.5,
        layout: 'grid',
        explain: L(`<p>68–95–99,7-Regel: 95 % liegen innerhalb von ±2 Standardabweichungen, die übrigen 5 % je zur Hälfte oben und unten. Also etwa 2,5 % (die Normalkurve genau: ${pct(L1_NORMAL2, 1)}) – nahe an den exakten ${pct(L1_P60, 1)} der Binomialverteilung. Der kleine Unterschied kommt vor allem daher, dass die Anzahl nur ganze Werte annimmt: Der Balken bei genau 60 zählt in der Binomialverteilung ganz mit, unter der Normalkurve nur zur Hälfte.</p>`,
          `<p>68–95–99.7 rule: 95% lie within ±2 standard deviations, the other 5% split equally above and below. So about 2.5% (the normal curve exactly: ${pct(L1_NORMAL2, 1)}) – close to the exact ${pct(L1_P60, 1)} of the binomial distribution. The small difference comes mainly from the count taking only whole values: the bar at exactly 60 counts in full in the binomial distribution, but only half under the normal curve.</p>`)
      },
      {
        type: 'choice',
        given: L('Eine Freundin bekam 60-mal Kopf in 100 Würfen und hält ihre Münze für gezinkt.',
          'A friend got 60 heads in 100 tosses and thinks her coin is biased.'),
        body: L('<p>Um Zufall von einem Effekt zu trennen, nimmst du zuerst die langweiligste Erklärung an und prüfst, ob die Daten dazu passen. Was ist bei der Münze diese Annahme?</p>',
          '<p>To separate chance from an effect, you first assume the most boring explanation and check whether the data fit it. What is that assumption for the coin?</p>'),
        options: [
          { value: 'fair', label: L(T`Die Münze ist fair: \(P(\text{Kopf}) = 0{,}5\)`, T`The coin is fair: \(P(\text{heads}) = 0.5\)`) },
          { value: 'biased', label: L('Die Münze ist gezinkt', 'The coin is biased'), why: L('Das ist die Behauptung, die du prüfen willst. Rechnen kannst du nur unter einer genau festgelegten Annahme – und „gezinkt“ legt nicht fest, wie stark.', 'That is the claim you want to check. You can only calculate under a precisely fixed assumption – and “biased” does not say by how much.') },
          { value: 'data', label: L('Es kommt 60-mal Kopf', '60 heads come up'), why: L('Das ist die Beobachtung, keine Annahme über die Münze.', 'That is the observation, not an assumption about the coin.') }
        ],
        answer: 'fair',
        explain: L(T`<p>Diese Annahme heißt <strong>Nullhypothese</strong> \(H_0\): „kein Effekt, nur Zufall“. Unter \(H_0\) kannst du ausrechnen, wie oft ein Ergebnis wie 60-mal Kopf vorkommt.</p>`,
          T`<p>This assumption is called the <strong>null hypothesis</strong> \(H_0\): “no effect, only chance”. Under \(H_0\) you can work out how often a result like 60 heads comes up.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Freundin: 60-mal Kopf in 100 Würfen; \(H_0\): Die Münze ist fair; unter \(H_0\) liefern etwa 3 % der Serien mindestens 60-mal Kopf.`,
          T`Friend: 60 heads in 100 tosses; \(H_0\): the coin is fair; under \(H_0\) about 3% of series give at least 60 heads.`),
        body: L('<p>Was folgt aus den 60-mal Kopf deiner Freundin?</p>', '<p>What follows from your friend’s 60 heads?</p>'),
        options: [
          { value: 'sure', label: L('Die Münze ist sicher gezinkt', 'The coin is certainly biased'), why: L('Sicher nicht: In etwa 3 von 100 fairen Serien passiert genau das.', 'Certainly not: in about 3 of 100 fair series exactly this happens.') },
          { value: 'either', label: L(T`Entweder ist ein seltener Zufall passiert, oder \(H_0\) stimmt nicht: Die Daten sprechen gegen eine faire Münze`, T`Either a rare accident happened, or \(H_0\) is false: the data speak against a fair coin`) },
          { value: 'p97', label: L('Die Münze ist mit 97 % Wahrscheinlichkeit gezinkt', 'The coin is biased with probability 97%'), why: L('Die 3 % sind unter der Annahme „fair“ gerechnet: Sie sagen, wie oft faire Münzen so etwas liefern – nicht, wie wahrscheinlich diese Münze fair ist. Mehr dazu in der nächsten Lektion.', 'The 3% are computed assuming “fair”: they say how often fair coins produce this – not how likely this coin is to be fair. More on this in the next lesson.') }
        ],
        answer: 'either',
        scaffold: {
          body: L('<p>Kann eine faire Münze in 100 Würfen 60-mal Kopf liefern?</p>', '<p>Can a fair coin give 60 heads in 100 tosses?</p>'),
          options: [
            { value: 'yes', label: L('Ja, in etwa 3 % der Serien', 'Yes, in about 3% of series') },
            { value: 'no', label: L('Nein, nie', 'No, never'), why: L('Doch – die Simulation hat es gezeigt.', 'It can – the simulation showed it.') }
          ],
          answer: 'yes',
          explain: L(T`Ein einzelnes solches Ergebnis beweist also nichts. Es macht \(H_0\) nur unglaubwürdiger.`, T`So a single result like this proves nothing. It only makes \(H_0\) less credible.`)
        },
        explain: L(T`<p>Das ist die Logik jedes Tests: Nimm \(H_0\) an. Bilde aus den Daten eine Zahl, die <strong>Teststatistik</strong> – hier die Anzahl Kopf oder ihren z-Wert. Frag, wie oft unter \(H_0\) ein mindestens so extremes Ergebnis vorkommt. Ist das sehr selten, verwirfst du \(H_0\) – mit dem Risiko, eine faire Münze zu Unrecht zu beschuldigen.</p>`,
          T`<p>This is the logic of every test: assume \(H_0\). Compute a number from the data, the <strong>test statistic</strong> – here the number of heads or its z-value. Ask how often a result at least this extreme comes up under \(H_0\). If that is very rare, you reject \(H_0\) – at the risk of wrongly accusing a fair coin.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Du beobachtest 900 Marktorders. \(H_0\): Jede ist unabhängig mit Wahrscheinlichkeit ½ ein Kauf – niemand weiß etwas über den künftigen Kurs. Es kommen 495 Käufe. Wie viele Standardabweichungen liegt 495 über dem Erwartungswert unter \(H_0\)?</p>`,
          T`<p>You observe 900 market orders. \(H_0\): each one is independently a buy with probability ½ – nobody knows anything about the future price. There are 495 buys. How many standard deviations above the expected value under \(H_0\) is 495?</p>`),
        answer: L1_ORD_Z,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: L1_ORD_K - L1_ORD_N / 2, message: L('Das ist der Abstand in Orders. Teile ihn durch die Standardabweichung.', 'That is the distance in orders. Divide it by the standard deviation.') },
          { value: (L1_ORD_K - L1_ORD_N / 2) / (L1_ORD_SD * L1_ORD_SD), message: L('Du hast durch die Varianz 225 geteilt. Die Standardabweichung ist ihre Wurzel.', 'You divided by the variance 225. The standard deviation is its square root.') }
        ],
        scaffold: {
          body: L(T`<p>Wie groß ist die Standardabweichung der Anzahl Käufe unter \(H_0\), also \(\sqrt{900 \cdot 0{,}5 \cdot 0{,}5}\)?</p>`, T`<p>What is the standard deviation of the number of buys under \(H_0\), that is \(\sqrt{900 \cdot 0.5 \cdot 0.5}\)?</p>`),
          options: [{ value: 15, label: '15' }, { value: 225, label: '225', why: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') }, { value: 30, label: '30', why: L(T`\(\sqrt{900} = 30\) vergisst den Faktor \(0{,}5 \cdot 0{,}5\).`, T`\(\sqrt{900} = 30\) forgets the factor \(0.5 \cdot 0.5\).`) }],
          answer: 15,
          explain: L(T`\(\sqrt{225} = 15\).`, T`\(\sqrt{225} = 15\).`)
        },
        explain: L(T`<p>Erwartungswert 450, Standardabweichung 15, also \(z = \tfrac{495 - 450}{15} = 3\). Mindestens 3 Standardabweichungen über dem Mittel liegen nur etwa 0,15 % (68–95–99,7-Regel). Ein starkes Indiz, dass der Orderflow einseitig ist. Als Market Maker würdest du dich fragen, ob informierte Käufer am Werk sind (Wahrscheinlichkeit 3), und deine Quotes anpassen.</p>`,
          T`<p>Expected value 450, standard deviation 15, so \(z = \tfrac{495 - 450}{15} = 3\). Only about 0.15% lie at least 3 standard deviations above the mean (68–95–99.7 rule). Strong evidence that the order flow is one-sided. As a market maker you would ask whether informed buyers are at work (Probability 3) and adjust your quotes.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Würfel wird 720-mal geworfen und zeigt 140 Sechsen. \(H_0\): Der Würfel ist fair. Wie groß ist der z-Wert der Anzahl Sechsen?</p>`,
          T`<p>A die is rolled 720 times and shows 140 sixes. \(H_0\): the die is fair. What is the z-value of the number of sixes?</p>`),
        answer: L1_DIE_Z,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: L1_DIE_K - L1_DIE_MEAN, message: L('Das ist der Abstand zum Erwartungswert. Teile ihn durch die Standardabweichung.', 'That is the distance from the expected value. Divide it by the standard deviation.') },
          { value: (L1_DIE_K - L1_DIE_MEAN) / (L1_DIE_SD * L1_DIE_SD), message: L('Du hast durch die Varianz 100 geteilt. Die Standardabweichung ist ihre Wurzel.', 'You divided by the variance 100. The standard deviation is its square root.') },
          { value: (L1_DIE_K - L1_DIE_MEAN) / Math.sqrt(L1_DIE_N * 0.25), message: L('Bei einem Würfel ist die Wahrscheinlichkeit einer Sechs 1/6, nicht 1/2.', 'For a die, the probability of a six is 1/6, not 1/2.') }
        ],
        explain: L(T`<p>Unter \(H_0\): Erwartungswert \(720 \cdot \tfrac16 = 120\), Standardabweichung \(\sqrt{720 \cdot \tfrac16 \cdot \tfrac56} = \sqrt{100} = 10\). Also \(z = \tfrac{140 - 120}{10} = 2\) – ähnlich selten wie 60-mal Kopf bei 100 Münzwürfen.</p>`,
          T`<p>Under \(H_0\): expected value \(720 \cdot \tfrac16 = 120\), standard deviation \(\sqrt{720 \cdot \tfrac16 \cdot \tfrac56} = \sqrt{100} = 10\). So \(z = \tfrac{140 - 120}{10} = 2\) – about as rare as 60 heads in 100 coin tosses.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Eine Münze zeigt bei 100 Würfen 55-mal Kopf. Spricht das deutlich gegen \(H_0\): „Die Münze ist fair“?</p>`,
          T`<p>A coin shows 55 heads in 100 tosses. Is that clear evidence against \(H_0\): “the coin is fair”?</p>`),
        options: [
          { value: 'no', label: L('Nein: 55 liegt nur 1 Standardabweichung über 50 – das kommt bei fairen Münzen oft vor', 'No: 55 is only 1 standard deviation above 50 – that happens often with fair coins') },
          { value: 'more', label: L('Ja: 55 ist mehr als 50', 'Yes: 55 is more than 50'), why: L('Mehr als 50-mal Kopf liefern faire Münzen in fast der Hälfte der Serien. Entscheidend ist, wie weit darüber – gemessen in Standardabweichungen.', 'Fair coins give more than 50 heads in almost half of all series. What matters is how far above – measured in standard deviations.') },
          { value: 'rare', label: L('Ja: Nur etwa 2,5 % der fairen Serien liefern 55 oder mehr', 'Yes: only about 2.5% of fair series give 55 or more'), why: L('2,5 % gehören zu 2 Standardabweichungen, also zu 60. 55 liegt bei z = 1.', '2.5% belongs to 2 standard deviations, that is to 60. 55 lies at z = 1.') }
        ],
        answer: 'no',
        explain: L(T`<p>\(z = \tfrac{55 - 50}{5} = 1\). Exakt liefern ${pct(L1_P55, 0)} der fairen Serien mindestens 55-mal Kopf – fast jede fünfte. Kein Grund, \(H_0\) zu verwerfen.</p>`,
          T`<p>\(z = \tfrac{55 - 50}{5} = 1\). Exactly ${pct(L1_P55, 0)} of fair series give at least 55 heads – almost one in five. No reason to reject \(H_0\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 2: The p-value
  // =====================================================================

  const L2_P9 = (choose(10, 9) + choose(10, 10)) / 1024;
  const L2_TWO60 = 2 * L1_P60;
  // Two-sided p-value for k heads in 100 fair tosses: results at least |k − 50| away from 50.
  const twoSided100 = (k) => Math.min(1, upper(100, 0.5, 50 + Math.abs(k - 50)) + lower(100, 0.5, 50 - Math.abs(k - 50)) - (k === 50 ? S.binomialPmf(50, 100, 0.5) : 0));
  // The first count from which the p-value is at most 0.05, two-sided and one-sided.
  const L2_FIRST_TWO = (() => { let k = 50; while (twoSided100(k) > 0.05) k += 1; return k; })();
  const L2_FIRST_ONE = (() => { let k = 50; while (upper(100, 0.5, k) > 0.05) k += 1; return k; })();
  const L2_FAIR = 980;
  const L2_BIASED = 20;
  const L2_FLAG_FAIR = round6(L2_FAIR * 0.05);
  const L2_FLAGGED = L2_FLAG_FAIR + L2_BIASED;
  const L2_SHARE = L2_FLAG_FAIR / L2_FLAGGED;
  const L2_P6 = upper(10, 0.5, 6);
  const L2_P6_ALT = upper(10, 0.6, 6);
  const L2_NH_HITS = choose(12, 10) + choose(12, 11) + choose(12, 12);
  const L2_NH_A = L2_NH_HITS / 4096;
  const L2_PHI25 = PHI(2.5);
  const L2_NH_B = round6(2 * (1 - L2_PHI25));

  // The distribution of heads in 100 fair tosses; the results at least as extreme as the observed one are highlighted.
  function pValueExplorer(el) {
    let k = 60;
    let two = false;
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const slider = SL.ui.slider({ label: L('Beobachtete Anzahl Kopf', 'Observed number of heads'), min: 50, max: 72, step: 1, value: k, format: String, onInput: (v) => { k = v; draw(); } });
    const seg = SL.ui.segmented({
      label: L('Alternative', 'Alternative'),
      options: [{ value: 'one', label: L('einseitig: zu oft Kopf', 'one-sided: too many heads') }, { value: 'two', label: L('zweiseitig: gezinkt', 'two-sided: biased') }],
      value: 'one',
      onChange: (v) => { two = v === 'two'; draw(); }
    });
    el.append(h('div', { class: 'controls' }, slider.el, seg.el), box,
      SL.ui.legend([{ cls: 'c-theory', label: L('mindestens so extrem wie beobachtet', 'at least as extreme as observed') }, { cls: 'c-muted', label: L('weniger extrem', 'less extreme') }]),
      stats);

    function draw() {
      const d = k - 50;
      const extreme = (j) => (two ? Math.abs(j - 50) >= d : j >= k);
      const hot = [];
      const cold = [];
      for (let j = 25; j <= 75; j += 1) (extreme(j) ? hot : cold).push({ x: j, y: S.binomialPmf(j, 100, 0.5) });
      clear(box);
      SL.Chart(box, { x: [24, 76], y: [0, 0.09], height: 190, xLabel: L('Anzahl Kopf X bei 100 fairen Würfen', 'Number of heads X in 100 fair tosses'), yFormat: (v) => pct(v, 0) })
        .bars(cold, { cls: 'c-muted', width: 0.8 })
        .bars(hot, { cls: 'c-theory', width: 0.8 });
      const p = two ? twoSided100(k) : upper(100, 0.5, k);
      stats.textContent = two
        ? L('Beobachtet: ' + k + '-mal Kopf; zweiseitiger p-Wert P(|X − 50| ≥ ' + d + ') = ' + num(p, 4), 'Observed: ' + k + ' heads; two-sided p-value P(|X − 50| ≥ ' + d + ') = ' + num(p, 4))
        : L('Beobachtet: ' + k + '-mal Kopf; einseitiger p-Wert P(X ≥ ' + k + ') = ' + num(p, 4), 'Observed: ' + k + ' heads; one-sided p-value P(X ≥ ' + k + ') = ' + num(p, 4));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm2-pwert',
    area: AREA,
    level: 2,
    order: 2,
    title: L('Der p-Wert', 'The p-value'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Kollege sagt: „60-mal Kopf in 100 Würfen – der p-Wert ist 0,03. Also ist die Münze mit 97 % Wahrscheinlichkeit gezinkt.“ Stimmt das?</p>',
          '<p>A colleague says: “60 heads in 100 tosses – the p-value is 0.03. So the coin is biased with probability 97%.” Is that right?</p>'),
        options: [
          { value: 'yes', label: L('Ja, genau das sagt der p-Wert', 'Yes, that is exactly what the p-value says'), why: L('So lesen ihn viele – sogar in Fachartikeln. Am Ende der Lektion weißt du, was daran nicht stimmt.', 'Many read it that way – even in research papers. By the end of the lesson you will know what is wrong with it.') },
          { value: 'no', label: L('Nein, so darf man das nicht lesen', 'No, it must not be read that way'), why: L('Gutes Gespür. Was genau stimmt nicht? Das klärt diese Lektion.', 'Good instinct. What exactly is wrong? This lesson sorts it out.') },
          { value: 'unsure', label: L('Ich bin nicht sicher', 'I am not sure'), why: L('Dann bist du hier richtig.', 'Then you are in the right place.') }
        ],
        explain: L('<p>Zuerst die genaue Definition – dann prüfst du den Satz des Kollegen.</p>', '<p>First the exact definition – then you check the colleague’s statement.</p>')
      },
      {
        type: 'choice',
        body: L('<p>In Lektion 1 lieferten etwa 3 % der simulierten Serien mindestens 60-mal Kopf. Unter welcher Annahme ist dieser Anteil berechnet?</p>',
          '<p>In lesson 1, about 3% of the simulated series gave at least 60 heads. Under which assumption is this share computed?</p>'),
        options: [
          { value: 'fair', label: L('Dass die Münze fair ist', 'That the coin is fair') },
          { value: 'biased', label: L('Dass die Münze gezinkt ist', 'That the coin is biased'), why: L('Im Widget war die Münze fair – für eine gezinkte Münze hätte die Simulation ein anderes P(Kopf) gebraucht.', 'In the widget the coin was fair – a biased coin would have needed a different P(heads) in the simulation.') },
          { value: 'none', label: L('Unter gar keiner', 'Under none at all'), why: L('Ohne Annahme über die Münze lässt sich nichts ausrechnen oder simulieren.', 'Without an assumption about the coin, nothing can be computed or simulated.') }
        ],
        answer: 'fair',
        explain: L(T`<p>Die Wahrscheinlichkeit, die dieser Anteil schätzt, heißt <strong>p-Wert</strong>: die Wahrscheinlichkeit, berechnet unter \(H_0\), ein Ergebnis zu bekommen, das mindestens so extrem ist wie das beobachtete. Hier \[p = P_{H_0}(X \ge 60) \approx ${tex(L1_P60, 3)}.\] Das tiefgestellte \(H_0\) heißt: unter der Annahme \(H_0\) gerechnet.</p>`,
          T`<p>The probability this share estimates is called the <strong>p-value</strong>: the probability, computed under \(H_0\), of a result at least as extreme as the one observed. Here \[p = P_{H_0}(X \ge 60) \approx ${tex(L1_P60, 3)}.\] The subscript \(H_0\) means: computed under the assumption \(H_0\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Münze wird 10-mal geworfen und zeigt 9-mal Kopf. \(H_0\): Die Münze ist fair, alle \(2^{10} = 1024\) Folgen sind gleich wahrscheinlich. Wie groß ist der p-Wert \(P_{H_0}(X \ge 9)\)?</p>`,
          T`<p>A coin is tossed 10 times and shows 9 heads. \(H_0\): the coin is fair, all \(2^{10} = 1024\) sequences are equally likely. What is the p-value \(P_{H_0}(X \ge 9)\)?</p>`),
        answer: L2_P9,
        answerText: L('11/1024 ≈ 0,0107', '11/1024 ≈ 0.0107'),
        hint: L('Mindestens 9-mal Kopf heißt: genau 9-mal oder genau 10-mal.', 'At least 9 heads means: exactly 9 or exactly 10.'),
        mistakes: [
          { value: choose(10, 9) / 1024, message: L('Das ist nur P(X = 9). „Mindestens so extrem“ schließt auch 10-mal Kopf ein.', 'That is only P(X = 9). “At least as extreme” also includes 10 heads.') },
          { value: 1 / 1024, message: L('Das ist nur P(X = 10). Auch die Folgen mit genau 9-mal Kopf gehören dazu.', 'That is only P(X = 10). The sequences with exactly 9 heads belong too.') },
          { value: 0.9, message: L('Das ist der Anteil Kopf in den Daten, keine Wahrscheinlichkeit unter H0.', 'That is the share of heads in the data, not a probability under H0.') }
        ],
        scaffold: {
          body: L('<p>Wie viele der 1024 Folgen haben genau 9-mal Kopf?</p>', '<p>How many of the 1,024 sequences have exactly 9 heads?</p>'),
          options: [
            { value: 1, label: '1', why: L('Die eine Zahl kann an jeder der 10 Stellen stehen.', 'The single tails can be in any of the 10 positions.') },
            { value: 9, label: '9', why: L('Zähle die Stellen für die eine Zahl: Es sind 10.', 'Count the positions for the single tails: there are 10.') },
            { value: 10, label: '10' }
          ],
          answer: 10,
          explain: L('10: Man wählt die Stelle der einen Zahl (Werkzeuge 6).', '10: you choose the position of the single tails (Toolkit 6).')
        },
        explain: L(T`<p>\(\binom{10}{9} = 10\) Folgen mit genau 9-mal Kopf, dazu 1 Folge mit 10-mal Kopf: \[p = \frac{10 + 1}{1024} = \frac{11}{1024} \approx ${tex(L2_P9, 4)}.\]</p>`,
          T`<p>\(\binom{10}{9} = 10\) sequences with exactly 9 heads, plus 1 sequence with 10 heads: \[p = \frac{10 + 1}{1024} = \frac{11}{1024} \approx ${tex(L2_P9, 4)}.\]</p>`)
      },
      {
        type: 'choice',
        body: L(`<p>Bei 100 fairen Würfen ist selbst das typischste Ergebnis selten: Genau 50-mal Kopf kommt nur mit Wahrscheinlichkeit ${num(L1_P50, 4)} vor. Was folgt daraus für den p-Wert?</p>`,
          `<p>With 100 fair tosses even the most typical result is rare: exactly 50 heads comes up with probability only ${num(L1_P50, 4)}. What does that mean for the p-value?</p>`),
        options: [
          { value: 'tail', label: L('Die Wahrscheinlichkeit genau des Beobachteten taugt nicht als Maß, denn bei vielen Würfen ist jeder einzelne Wert selten. Darum zählt man alle mindestens so extremen Ergebnisse.', 'The probability of exactly what was observed is no use as a measure, since with many tosses every single value is rare. That is why all results at least as extreme are counted.') },
          { value: 'reject', label: L('Selbst 50-mal Kopf spricht gegen eine faire Münze', 'Even 50 heads speaks against a fair coin'), why: L('Das wäre absurd: 50 ist genau, was H0 vorhersagt. Genau deshalb taugt „Wie wahrscheinlich ist genau das Beobachtete?“ nicht.', 'That would be absurd: 50 is exactly what H0 predicts. That is precisely why “how likely is exactly what was observed?” does not work.') },
          { value: 'impossible', label: L('Bei vielen Würfen kann man gar nicht testen', 'With many tosses you cannot test at all'), why: L('Doch – mit der richtigen Frage: Wie oft ist das Ergebnis mindestens so extrem?', 'You can – with the right question: how often is the result at least this extreme?') }
        ],
        answer: 'tail',
        explain: L('<p>Ein Ergebnis ist verdächtig, wenn es weit draußen liegt – nicht, wenn es für sich allein unwahrscheinlich ist. Darum summiert der p-Wert den ganzen Rand ab dem beobachteten Wert.</p>',
          '<p>A result is suspicious when it lies far out – not when it is unlikely on its own. That is why the p-value sums the whole tail from the observed value on.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Deine Freundin fragte: „Ist die Münze gezinkt?“ – egal, in welche Richtung. Welche Ergebnisse sind dann mindestens so extrem wie 60-mal Kopf in 100 Würfen?</p>',
          '<p>Your friend asked: “Is the coin biased?” – in either direction. Which results are then at least as extreme as 60 heads in 100 tosses?</p>'),
        options: [
          { value: 'up', label: L('60-mal Kopf oder mehr', '60 heads or more'), why: L('40-mal Kopf wäre genauso verdächtig – nur in die andere Richtung.', '40 heads would be just as suspicious – only in the other direction.') },
          { value: 'both', label: L('60 oder mehr und 40 oder weniger: mindestens 10 von 50 entfernt', '60 or more and 40 or fewer: at least 10 away from 50') },
          { value: 'exact', label: L('Genau 60 und genau 40', 'Exactly 60 and exactly 40'), why: L('Noch weiter entfernte Ergebnisse sind erst recht extrem und gehören dazu.', 'Results further away are even more extreme and belong too.') }
        ],
        answer: 'both',
        explain: L(T`<p>Die Alternative, gegen die du testest, heißt \(H_1\). Hier ist \(H_1: P(\text{Kopf}) \ne 0{,}5\) – zwei Seiten, also zählt der <strong>zweiseitige</strong> p-Wert beide Ränder. Fragst du nur „Kommt zu oft Kopf?“, also \(H_1: P(\text{Kopf}) > 0{,}5\), zählt nur der obere Rand: <strong>einseitig</strong>.</p>`,
          T`<p>The alternative you test against is called \(H_1\). Here \(H_1: P(\text{heads}) \ne 0.5\) – two sides, so the <strong>two-sided</strong> p-value counts both tails. If you only ask “Do heads come up too often?”, that is \(H_1: P(\text{heads}) > 0.5\), only the upper tail counts: <strong>one-sided</strong>.</p>`)
      },
      {
        type: 'number',
        given: L(T`\(H_0\): faire Münze, 100 Würfe; \(P_{H_0}(X \ge 60) \approx ${tex(L1_P60, 5)}\); die Verteilung der Anzahl Kopf X ist unter \(H_0\) symmetrisch um 50.`,
          T`\(H_0\): fair coin, 100 tosses; \(P_{H_0}(X \ge 60) \approx ${tex(L1_P60, 5)}\); under \(H_0\) the distribution of the number of heads X is symmetric about 50.`),
        body: L('<p>Wie groß ist der <strong>zweiseitige</strong> p-Wert für 60-mal Kopf?</p>', '<p>What is the <strong>two-sided</strong> p-value for 60 heads?</p>'),
        answer: L2_TWO60,
        mistakes: [
          { value: L1_P60, message: L('Das ist nur der obere Rand. Zweiseitig zählt auch P(X ≤ 40).', 'That is only the upper tail. Two-sided also counts P(X ≤ 40).') },
          { value: L1_P60 / 2, message: L('Zweiseitig wird der p-Wert größer, nicht kleiner: Es kommen Ergebnisse dazu.', 'Two-sided, the p-value gets larger, not smaller: results are added.') }
        ],
        explain: L(T`<p>Wegen der Symmetrie ist \(P(X \le 40) = P(X \ge 60)\), also \(p = 2 \cdot ${tex(L1_P60, 5)} \approx ${tex(L2_TWO60, 4)}\).</p><p>Lege vor dem Blick auf die Daten fest, ob du ein- oder zweiseitig testest. Wer erst die Daten ansieht und dann die passende Seite wählt, halbiert seinen p-Wert zu Unrecht.</p>`,
          T`<p>By symmetry \(P(X \le 40) = P(X \ge 60)\), so \(p = 2 \cdot ${tex(L1_P60, 5)} \approx ${tex(L2_TWO60, 4)}\).</p><p>Decide whether you test one-sided or two-sided before you look at the data. Looking at the data first and then picking the convenient side halves your p-value without justification.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Das Bild zeigt die Verteilung der Anzahl Kopf bei 100 Würfen unter H0. Orange sind alle Ergebnisse, die mindestens so extrem sind wie das beobachtete; ihre Summe ist der p-Wert. Probiere Werte aus: Ab welcher Anzahl Kopf ist der <strong>zweiseitige</strong> p-Wert erstmals höchstens 0,05?</p>',
          '<p>The chart shows the distribution of the number of heads in 100 tosses under H0. Orange marks all results at least as extreme as the observed one; their sum is the p-value. Try some values: from which number of heads on is the <strong>two-sided</strong> p-value at most 0.05 for the first time?</p>'),
        widget: pValueExplorer,
        answer: L2_FIRST_TWO,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: L2_FIRST_TWO - 1, message: L(`Bei ${L2_FIRST_TWO - 1} ist der zweiseitige p-Wert ${num(twoSided100(L2_FIRST_TWO - 1), 3)} – knapp über 0,05.`, `At ${L2_FIRST_TWO - 1} the two-sided p-value is ${num(twoSided100(L2_FIRST_TWO - 1), 3)} – just above 0.05.`) },
          { value: L2_FIRST_ONE, message: L('Das gilt einseitig. Zweiseitig zählt auch der untere Rand mit.', 'That holds one-sided. Two-sided, the lower tail counts too.') }
        ],
        explain: L(T`<p>Bei ${L2_FIRST_TWO - 1}-mal Kopf ist der zweiseitige p-Wert \(${tex(twoSided100(L2_FIRST_TWO - 1), 3)}\), bei ${L2_FIRST_TWO} nur \(${tex(twoSided100(L2_FIRST_TWO), 3)}\). Ist der p-Wert höchstens eine vorher gewählte Schwelle, meist 0,05, heißt das Ergebnis <strong>signifikant</strong>. Hier also ab ${L2_FIRST_TWO}-mal Kopf oder bei höchstens ${100 - L2_FIRST_TWO}-mal.</p>`,
          T`<p>At ${L2_FIRST_TWO - 1} heads the two-sided p-value is \(${tex(twoSided100(L2_FIRST_TWO - 1), 3)}\), at ${L2_FIRST_TWO} only \(${tex(twoSided100(L2_FIRST_TWO), 3)}\). If the p-value is at most a threshold chosen in advance, usually 0.05, the result is called <strong>significant</strong>. Here, then, from ${L2_FIRST_TWO} heads on, or at ${100 - L2_FIRST_TWO} or fewer.</p>`)
      },
      {
        type: 'number',
        body: L('<p>In einer Kiste liegen 1000 Münzen: 980 faire und 20 gezinkte, die fast immer Kopf zeigen. Du testest jede; der Test meldet „gezinkt“, wenn p ≤ 0,05. Nimm an, er meldet so 5 % der fairen Münzen und alle 20 gezinkten. Wie viele <strong>faire</strong> Münzen meldet er?</p>',
          '<p>A box holds 1,000 coins: 980 fair ones and 20 biased ones that almost always show heads. You test each; the test reports “biased” if p ≤ 0.05. Assume that it reports 5% of the fair coins this way, and all 20 biased ones. How many <strong>fair</strong> coins does it report?</p>'),
        answer: L2_FLAG_FAIR,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 50, message: L('Das sind 5 % aller 1000 Münzen. Der Test meldet 5 % der 980 fairen.', 'That is 5% of all 1,000 coins. The test reports 5% of the 980 fair ones.') },
          { value: L2_FLAGGED, message: L('Das sind alle gemeldeten Münzen, auch die 20 gezinkten.', 'That is all reported coins, including the 20 biased ones.') }
        ],
        explain: L(T`<p>\(980 \cdot 0{,}05 = ${L2_FLAG_FAIR}\). Zusammen mit den 20 gezinkten meldet der Test ${L2_FLAGGED} Münzen.</p>`,
          T`<p>\(980 \cdot 0.05 = ${L2_FLAG_FAIR}\). Together with the 20 biased ones the test reports ${L2_FLAGGED} coins.</p>`)
      },
      {
        type: 'number',
        given: L(`980 faire und 20 gezinkte Münzen; der Test meldet ${L2_FLAG_FAIR} faire und alle 20 gezinkten als „gezinkt“.`,
          `980 fair and 20 biased coins; the test reports ${L2_FLAG_FAIR} fair ones and all 20 biased ones as “biased”.`),
        body: L('<p>Du ziehst zufällig eine der gemeldeten Münzen. Wie wahrscheinlich ist sie fair?</p>', '<p>You pick one of the reported coins at random. How likely is it to be fair?</p>'),
        answer: L2_SHARE,
        answerText: L(`${L2_FLAG_FAIR}/${L2_FLAGGED} ≈ ${num(L2_SHARE, 2)}`, `${L2_FLAG_FAIR}/${L2_FLAGGED} ≈ ${num(L2_SHARE, 2)}`),
        mistakes: [
          { value: 0.05, message: L('Das ist der Anteil der fairen Münzen, die gemeldet werden: P(gemeldet | fair). Gefragt ist die Umkehrung, P(fair | gemeldet) (Wahrscheinlichkeit 2).', 'That is the share of fair coins that get reported: P(reported | fair). The question asks for the reverse, P(fair | reported) (Probability 2).') },
          { value: 0.95, message: L('Das ist der Anteil der fairen Münzen, die nicht gemeldet werden.', 'That is the share of fair coins that are not reported.') },
          { value: L2_BIASED / L2_FLAGGED, message: L('Das ist der Anteil der gezinkten unter den gemeldeten Münzen.', 'That is the share of biased coins among the reported ones.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Münzen meldet der Test insgesamt?</p>', '<p>How many coins does the test report in total?</p>'),
          options: [{ value: L2_FLAGGED, label: String(L2_FLAGGED) }, { value: L2_FLAG_FAIR, label: String(L2_FLAG_FAIR), why: L('Das sind nur die fairen. Die 20 gezinkten kommen dazu.', 'Those are only the fair ones. The 20 biased ones come on top.') }, { value: 20, label: '20', why: L('Das sind nur die gezinkten.', 'Those are only the biased ones.') }],
          answer: L2_FLAGGED,
          explain: L(`${L2_FLAG_FAIR} faire plus 20 gezinkte.`, `${L2_FLAG_FAIR} fair plus 20 biased.`)
        },
        explain: L(T`<p>\(\tfrac{${L2_FLAG_FAIR}}{${L2_FLAGGED}} \approx ${tex(L2_SHARE, 2)}\). Jede dieser Münzen hatte p ≤ 0,05 – trotzdem sind ${pct(L2_SHARE, 0)} von ihnen fair.</p><p>Der p-Wert ist \(P(\text{mindestens so extrem} \mid H_0)\), nicht \(P(H_0 \mid \text{Daten})\). Wie wahrscheinlich \(H_0\) ist, hängt auch davon ab, wie selten echte Effekte überhaupt sind – die Basisrate aus Wahrscheinlichkeit 3. Der Satz des Kollegen vom Anfang war also falsch.</p>`,
          T`<p>\(\tfrac{${L2_FLAG_FAIR}}{${L2_FLAGGED}} \approx ${tex(L2_SHARE, 2)}\). Every one of these coins had p ≤ 0.05 – and yet ${pct(L2_SHARE, 0)} of them are fair.</p><p>The p-value is \(P(\text{at least as extreme} \mid H_0)\), not \(P(H_0 \mid \text{data})\). How likely \(H_0\) is also depends on how rare real effects are in the first place – the base rate from Probability 3. So the colleague’s statement from the start was wrong.</p>`)
      },
      {
        type: 'choice',
        body: L(`<p>Eine andere Münze zeigt bei 10 Würfen 6-mal Kopf. Der einseitige p-Wert ist P(X ≥ 6) ≈ ${num(L2_P6, 3)}. Was folgt daraus?</p>`,
          `<p>Another coin shows 6 heads in 10 tosses. The one-sided p-value is P(X ≥ 6) ≈ ${num(L2_P6, 3)}. What follows?</p>`),
        options: [
          { value: 'fair', label: L('Die Münze ist erwiesenermaßen fair', 'The coin is proven to be fair'), why: L(`Auch eine Münze mit P(Kopf) = 0,6 liefert bei 10 Würfen in ${pct(L2_P6_ALT, 0)} der Fälle mindestens 6-mal Kopf. Mit so wenigen Daten lässt sich H0 nicht beweisen.`, `A coin with P(heads) = 0.6 also gives at least 6 heads in 10 tosses in ${pct(L2_P6_ALT, 0)} of cases. With so little data, H0 cannot be proven.`) },
          { value: 'nothing', label: L('Die Daten sprechen nicht gegen H0 – aber auch nicht klar dafür: Mit 10 Würfen erkennt man eine leicht gezinkte Münze kaum', 'The data do not speak against H0 – but not clearly for it either: with 10 tosses a slightly biased coin is hard to spot') },
          { value: 'prob', label: L(`H0 stimmt mit ${pct(L2_P6, 1)} Wahrscheinlichkeit`, `H0 is true with probability ${pct(L2_P6, 1)}`), why: L('Dieselbe Verwechslung wie beim Kollegen: Der p-Wert ist keine Wahrscheinlichkeit für H0.', 'The same mix-up as the colleague’s: the p-value is not a probability of H0.') }
        ],
        answer: 'nothing',
        explain: L('<p>Ein großer p-Wert heißt nur: Die Daten passen zu H0. Sie passen oft auch zu Alternativen. „Nicht signifikant“ heißt nicht „kein Effekt“ – wie gut ein Test Effekte findet, misst Lektion 3.</p>',
          '<p>A large p-value only means: the data fit H0. They often fit alternatives too. “Not significant” does not mean “no effect” – lesson 3 measures how well a test finds effects.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Händler behauptet, er könne vorhersagen, ob der nächste Kurssprung nach oben oder unten geht. Bei 12 Versuchen liegt er 10-mal richtig. H0: Er rät, und jede Vorhersage stimmt unabhängig mit Wahrscheinlichkeit ½. Wie groß ist der einseitige p-Wert?</p>',
          '<p>A trader claims he can predict whether the next price jump goes up or down. In 12 attempts he is right 10 times. H0: he is guessing, and each prediction is right independently with probability ½. What is the one-sided p-value?</p>'),
        answer: L2_NH_A,
        answerText: L(`${L2_NH_HITS}/4096 ≈ ${num(L2_NH_A, 4)}`, `${L2_NH_HITS}/4096 ≈ ${num(L2_NH_A, 4)}`),
        mistakes: [
          { value: choose(12, 10) / 4096, message: L('Das ist nur P(X = 10). Mindestens so extrem sind auch 11 und 12 Treffer.', 'That is only P(X = 10). 11 and 12 hits are at least as extreme too.') },
          { value: 2 * L2_NH_A, message: L('Das ist zweiseitig. Er behauptet, besser als Raten zu sein: eine Seite.', 'That is two-sided. He claims to beat guessing: one side.') }
        ],
        explain: L(T`<p>\(\binom{12}{10} + \binom{12}{11} + \binom{12}{12} = 66 + 12 + 1 = ${L2_NH_HITS}\) von \(2^{12} = 4096\) gleich wahrscheinlichen Folgen: \(p = \tfrac{${L2_NH_HITS}}{4096} \approx ${tex(L2_NH_A, 4)}\).</p>`,
          T`<p>\(\binom{12}{10} + \binom{12}{11} + \binom{12}{12} = 66 + 12 + 1 = ${L2_NH_HITS}\) of \(2^{12} = 4096\) equally likely sequences: \(p = \tfrac{${L2_NH_HITS}}{4096} \approx ${tex(L2_NH_A, 4)}\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Von 400 Marktorders sind 225 Käufe. \(H_0\): Jede Order ist unabhängig mit Wahrscheinlichkeit ½ ein Kauf. Wie groß ist der zweiseitige p-Wert in der Normalnäherung? Es ist \(\Phi(2{,}5) \approx ${tex(L2_PHI25)}\).</p>`,
          T`<p>Of 400 market orders, 225 are buys. \(H_0\): each order is independently a buy with probability ½. What is the two-sided p-value in the normal approximation? You have \(\Phi(2.5) \approx ${tex(L2_PHI25)}\).</p>`),
        answer: L2_NH_B,
        mistakes: [
          { value: round6(1 - L2_PHI25), message: L('Das ist nur ein Rand. Zweiseitig zählen beide.', 'That is only one tail. Two-sided counts both.') },
          { value: L2_PHI25, message: L(T`\(\Phi(2{,}5)\) ist die Fläche links von 2,5 – die weniger extremen Werte.`, T`\(\Phi(2.5)\) is the area to the left of 2.5 – the less extreme values.`) }
        ],
        explain: L(T`<p>Unter \(H_0\): Erwartungswert 200, Standardabweichung \(\sqrt{400 \cdot 0{,}25} = 10\), also \(z = \tfrac{225 - 200}{10} = 2{,}5\). Zweiseitig: \(2\,(1 - ${tex(L2_PHI25)}) = ${tex(L2_NH_B)}\). Ein so einseitiger Orderflow wäre unter \(H_0\) selten.</p>`,
          T`<p>Under \(H_0\): expected value 200, standard deviation \(\sqrt{400 \cdot 0.25} = 10\), so \(z = \tfrac{225 - 200}{10} = 2.5\). Two-sided: \(2\,(1 - ${tex(L2_PHI25)}) = ${tex(L2_NH_B)}\). Order flow this one-sided would be rare under \(H_0\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 3: Two kinds of error
  // =====================================================================

  // The coin test of the lesson: "biased" from 2 standard deviations above half, computed under H0.
  const L3_RULES = [{ n: 100, c: 60 }, { n: 400, c: 220 }];
  const L3_P1 = 0.6;
  const L3_ALPHA = L3_RULES.map((r) => upper(r.n, 0.5, r.c));
  const L3_POWER = L3_RULES.map((r) => upper(r.n, L3_P1, r.c));
  // The quoting rule: true edge 0.05 ticks, σ = 1 tick, 400 trades, adopt from 1.96 standard errors.
  const L3_EDGE = 0.05;
  const L3_SE = 1 / Math.sqrt(400);
  const L3_CUT = round6(Z95 * L3_SE);
  const L3_GAP = round6((L3_CUT - L3_EDGE) / L3_SE);
  const L3_PHI_GAP = PHI(L3_GAP);
  const L3_POWER_MM = round6(1 - L3_PHI_GAP);
  // Trades needed so that the threshold 1.96/√n is at most the edge 0.05: power at least 50 %.
  const L3_N_RAW = round6(Math.pow(Z95 / L3_EDGE, 2));
  const L3_N50 = Math.ceil(L3_N_RAW);

  // Biased coins (P(heads) = 0.6) tested with 100 and with 400 tosses; how often does the test reject H0?
  function powerSim(el, api) {
    const TARGET = 500;
    const data = L3_RULES.map(() => ({ counts: new Map(), runs: 0, hits: 0 }));
    const boxes = L3_RULES.map(() => h('div', { class: 'chart-wrap' }));
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('100 Münzen testen', 'Test 100 coins'), () => run(100), true], [L('1 Münze testen', 'Test 1 coin'), () => run(1)]]),
      h('p', { class: 'muted small' }, L('100 Würfe je Münze; „gezinkt“ ab 60-mal Kopf', '100 tosses per coin; “biased” from 60 heads')), boxes[0],
      h('p', { class: 'muted small' }, L('400 Würfe je Münze; „gezinkt“ ab 220-mal Kopf', '400 tosses per coin; “biased” from 220 heads')), boxes[1],
      SL.ui.legend([{ cls: 'c-alt', label: L(T`erkannt: \(H_0\) verworfen`, T`detected: \(H_0\) rejected`) }, { cls: 'c-bad', label: L('übersehen: Fehler 2. Art', 'missed: type II error') }]),
      stats, goal);

    function run(m) {
      for (let s = 0; s < m; s += 1) {
        L3_RULES.forEach((r, i) => {
          let k = 0;
          for (let j = 0; j < r.n; j += 1) if (api.rng.bernoulli(L3_P1)) k += 1;
          const d = data[i];
          d.counts.set(k, (d.counts.get(k) || 0) + 1);
          d.runs += 1;
          if (k >= r.c) d.hits += 1;
        });
      }
      draw();
      if (data[0].runs >= TARGET) api.done();
    }

    function draw() {
      L3_RULES.forEach((r, i) => {
        const d = data[i];
        const mean = r.n * L3_P1;
        const half = Math.ceil(3.6 * Math.sqrt(r.n * L3_P1 * (1 - L3_P1)));
        const lo = mean - half;
        const hi = mean + half;
        const hit = [];
        const miss = [];
        for (let k = lo; k <= hi; k += 1) (k >= r.c ? hit : miss).push({ x: k, y: d.runs ? (d.counts.get(k) || 0) / d.runs : 0 });
        const top = Math.max(r.n === 100 ? 0.1 : 0.05, ...hit.map((b) => b.y), ...miss.map((b) => b.y)) * 1.15;
        clear(boxes[i]);
        SL.Chart(boxes[i], { x: [lo - 1, hi + 1], y: [0, top], height: 150, xLabel: L('Anzahl Kopf', 'Number of heads'), yFormat: (v) => pct(v, 0) })
          .bars(miss, { cls: 'c-bad', width: 0.8 })
          .bars(hit, { cls: 'c-alt', width: 0.8 })
          .vline(r.c - 0.5, { cls: 'c-theory' });
      });
      stats.textContent = data[0].runs
        ? L3_RULES.map((r, i) => L(r.n + ' Würfe: ' + int(data[i].runs) + ' Münzen, erkannt ' + pct(data[i].hits / data[i].runs, 1), r.n + ' tosses: ' + int(data[i].runs) + ' coins, detected ' + pct(data[i].hits / data[i].runs, 1))).join('; ')
        : L('Noch keine Münze getestet.', 'No coin tested yet.');
      setGoal(goal, data[0].runs, TARGET, 'Münzen', 'coins');
    }
    draw();
  }

  // Fair and biased coin with 100 tosses each and a movable threshold: the two kinds of error side by side.
  function tradeoffExplorer(el) {
    let c = 60;
    const top = h('div', { class: 'chart-wrap' });
    const bottom = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const slider = SL.ui.slider({ label: L('Schwelle: „gezinkt“ ab so oft Kopf', 'Threshold: “biased” from this many heads'), min: 52, max: 70, step: 1, value: c, format: String, onInput: (v) => { c = v; draw(); } });
    el.append(h('div', { class: 'controls' }, slider.el),
      h('p', { class: 'muted small' }, L(T`Faire Münze (\(H_0\) stimmt)`, T`Fair coin (\(H_0\) true)`)), top,
      SL.ui.legend([{ cls: 'c-theory', label: L('Fehler 1. Art: zu Unrecht „gezinkt“', 'type I error: wrongly “biased”') }]),
      h('p', { class: 'muted small' }, L(T`Gezinkte Münze, \(P(\text{Kopf}) = 0{,}6\) (\(H_1\) stimmt)`, T`Biased coin, \(P(\text{heads}) = 0.6\) (\(H_1\) true)`)), bottom,
      SL.ui.legend([{ cls: 'c-alt', label: L('erkannt', 'detected') }, { cls: 'c-bad', label: L('Fehler 2. Art: übersehen', 'type II error: missed') }]),
      stats);

    function panel(box, p, clsAbove, clsBelow) {
      const above = [];
      const below = [];
      for (let k = 32; k <= 78; k += 1) (k >= c ? above : below).push({ x: k, y: S.binomialPmf(k, 100, p) });
      clear(box);
      SL.Chart(box, { x: [31, 79], y: [0, 0.09], height: 130, yFormat: (v) => pct(v, 0) })
        .bars(below, { cls: clsBelow, width: 0.8 })
        .bars(above, { cls: clsAbove, width: 0.8 })
        .vline(c - 0.5, { cls: 'c-theory' });
    }

    function draw() {
      panel(top, 0.5, 'c-theory', 'c-muted');
      panel(bottom, L3_P1, 'c-alt', 'c-bad');
      const a = upper(100, 0.5, c);
      const pw = upper(100, L3_P1, c);
      stats.textContent = L('Schwelle ' + c + ': P(Fehler 1. Art) = α = ' + pct(a, 1) + '; Power = ' + pct(pw, 1) + '; P(Fehler 2. Art) = ' + pct(1 - pw, 1),
        'Threshold ' + c + ': P(type I error) = α = ' + pct(a, 1) + '; power = ' + pct(pw, 1) + '; P(type II error) = ' + pct(1 - pw, 1));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm2-fehler',
    area: AREA,
    level: 2,
    order: 3,
    title: L('Zwei Arten von Fehlern', 'Two kinds of error'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du prüfst, ob eine neue Quotierregel besser ist als die alte. Zwei Fehler sind möglich: Du führst eine nutzlose Regel ein – oder du verwirfst eine, die wirklich besser ist. Welcher Fehler ist schlimmer?</p>',
          '<p>You check whether a new quoting rule is better than the old one. Two mistakes are possible: you adopt a useless rule – or you discard one that really is better. Which mistake is worse?</p>'),
        options: [
          { value: 'adopt', label: L('Eine nutzlose Regel einführen', 'Adopting a useless rule'), why: L('Sie kostet Umstellung und Risiko und bringt nichts. Der andere Fehler kostet aber auch: entgangenen Gewinn.', 'It costs effort and risk and brings nothing. But the other mistake costs too: lost profit.') },
          { value: 'discard', label: L('Eine gute Regel verwerfen', 'Discarding a good rule'), why: L('Dann entgeht dir Gewinn – leise, ohne dass es jemand bemerkt. Aber auch der andere Fehler kostet.', 'Then you miss out on profit – quietly, without anyone noticing. But the other mistake costs too.') },
          { value: 'depends', label: L('Kommt darauf an, was jeder Fehler kostet', 'It depends on what each mistake costs'), why: L('Genau: Beide kosten etwas, und ein Test muss zwischen ihnen abwägen.', 'Exactly: both cost something, and a test has to balance them.') }
        ],
        explain: L('<p>Beide Fehler gibt es bei jedem Test. Diese Lektion gibt ihnen Namen und zeigt, wie man beide klein hält.</p>',
          '<p>Every test can make both mistakes. This lesson names them and shows how to keep both small.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Ein Rauchmelder piept, obwohl es nicht brennt. Was ist passiert?</p>', '<p>A smoke alarm beeps although nothing is burning. What has happened?</p>'),
        options: [
          { value: 'false', label: L('Ein Fehlalarm', 'A false alarm') },
          { value: 'miss', label: L('Ein übersehener Brand', 'A missed fire'), why: L('Übersehen wäre: Es brennt, und der Melder bleibt still.', 'Missed would be: there is a fire, and the alarm stays silent.') },
          { value: 'fine', label: L('Gar kein Fehler – lieber einmal zu viel', 'No mistake at all – better once too often'), why: L('Vorsicht ist vernünftig, trotzdem war der Alarm falsch: Es brannte nicht.', 'Caution is sensible, but the alarm was still wrong: nothing was burning.') }
        ],
        answer: 'false',
        explain: L('<p>Ein Melder kann auf zwei Arten irren: Alarm ohne Feuer und Feuer ohne Alarm. Ein Test genauso.</p>',
          '<p>An alarm can go wrong in two ways: an alarm without a fire, and a fire without an alarm. So can a test.</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Test prüft \(H_0\): „Die Münze ist fair.“ Du erklärst eine faire Münze für gezinkt. Wie heißt dieser Fehler?</p>`,
          T`<p>A test checks \(H_0\): “the coin is fair”. You declare a fair coin biased. What is this mistake called?</p>`),
        options: [
          { value: 'I', label: L(T`Fehler 1. Art: \(H_0\) verworfen, obwohl \(H_0\) stimmt`, T`Type I error: \(H_0\) rejected although \(H_0\) is true`) },
          { value: 'II', label: L(T`Fehler 2. Art: \(H_0\) beibehalten, obwohl \(H_0\) falsch ist`, T`Type II error: \(H_0\) kept although \(H_0\) is false`), why: L('Das wäre der übersehene Brand: eine gezinkte Münze, die als fair durchgeht.', 'That would be the missed fire: a biased coin that passes as fair.') },
          { value: 'none', label: L('Kein Fehler: lieber zu vorsichtig', 'No mistake: better too careful'), why: L('Die Münze war fair. Sie für gezinkt zu erklären ist falsch – wie der Alarm ohne Feuer.', 'The coin was fair. Declaring it biased is wrong – like the alarm without a fire.') }
        ],
        answer: 'I',
        explain: L('<p>Die vier Fälle eines Tests:</p>', '<p>The four cases of a test:</p>') + errorTable() +
          L('<p>Fehler 1. Art ist der Fehlalarm, Fehler 2. Art der übersehene Effekt.</p>', '<p>A type I error is the false alarm, a type II error the missed effect.</p>')
      },
      {
        type: 'choice',
        body: L('<p>Deine Regel: „Bei mindestens 60-mal Kopf in 100 Würfen erkläre ich die Münze für gezinkt.“ Welche Wahrscheinlichkeit gibt an, wie oft diese Regel einen Fehler 1. Art begeht?</p>',
          '<p>Your rule: “With at least 60 heads in 100 tosses I declare the coin biased.” Which probability says how often this rule makes a type I error?</p>'),
        options: [
          { value: 'alpha', label: L('P(mindestens 60-mal Kopf), gerechnet mit einer fairen Münze', 'P(at least 60 heads), computed with a fair coin') },
          { value: 'fair', label: L('Die Wahrscheinlichkeit, dass die Münze fair ist', 'The probability that the coin is fair'), why: L('Die Münze ist fair oder nicht – das ist kein Zufall der Würfe. Der Fehler 1. Art ist eine Wahrscheinlichkeit über die Würfe, gerechnet unter H0.', 'The coin is fair or it is not – that is not a matter of chance in the tosses. The type I error is a probability over the tosses, computed under H0.') },
          { value: 'biased', label: L('P(mindestens 60-mal Kopf), gerechnet mit einer gezinkten Münze', 'P(at least 60 heads), computed with a biased coin'), why: L('Bei einer gezinkten Münze ist „gezinkt“ die richtige Entscheidung – kein Fehler.', 'For a biased coin, “biased” is the right decision – no mistake.') }
        ],
        answer: 'alpha',
        scaffold: {
          body: L('<p>Wann begeht die Regel einen Fehler 1. Art?</p>', '<p>When does the rule make a type I error?</p>'),
          options: [
            { value: 'fair', label: L('Wenn eine faire Münze mindestens 60-mal Kopf zeigt', 'When a fair coin shows at least 60 heads') },
            { value: 'biased', label: L('Wenn eine gezinkte Münze weniger als 60-mal Kopf zeigt', 'When a biased coin shows fewer than 60 heads'), why: L('Das wäre ein Fehler 2. Art.', 'That would be a type II error.') }
          ],
          answer: 'fair',
          explain: L('Genau – gefragt ist also, wie oft eine faire Münze das tut.', 'Exactly – so the question is how often a fair coin does that.')
        },
        explain: L(T`<p>Diese Wahrscheinlichkeit heißt <strong>Signifikanzniveau</strong> \(\alpha\): \[\alpha = P_{H_0}(H_0 \text{ wird verworfen}).\] Hier \(\alpha \approx ${tex(L3_ALPHA[0], 3)}\). Wer \(H_0\) verwirft, wenn der p-Wert höchstens 0,05 ist, hält \(\alpha\) bei höchstens 5 %.</p>`,
          T`<p>This probability is called the <strong>significance level</strong> \(\alpha\): \[\alpha = P_{H_0}(H_0 \text{ is rejected}).\] Here \(\alpha \approx ${tex(L3_ALPHA[0], 3)}\). Rejecting \(H_0\) whenever the p-value is at most 0.05 keeps \(\alpha\) at 5% or below.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Test verwirft \(H_0\), wenn die Teststatistik z – unter \(H_0\) standardnormalverteilt – außerhalb von \(\pm 1{,}96\) landet. Wie groß ist sein Signifikanzniveau \(\alpha\)?</p>`,
          T`<p>A test rejects \(H_0\) if the test statistic z – standard normal under \(H_0\) – lands outside \(\pm 1.96\). What is its significance level \(\alpha\)?</p>`),
        options: [
          { value: 2.5, label: L('2,5 %', '2.5%'), why: L('Das ist nur ein Rand. Die Regel verwirft auf beiden Seiten.', 'That is only one tail. The rule rejects on both sides.') },
          { value: 5, label: L('5 %', '5%') },
          { value: 95, label: L('95 %', '95%'), why: L('95 % landen innerhalb von ±1,96 – dort wird H0 beibehalten.', '95% land within ±1.96 – there H0 is kept.') }
        ],
        answer: 5,
        layout: 'grid',
        explain: L(T`<p>Innerhalb von \(\pm 1{,}96\) liegen 95 % (Wahrscheinlichkeit 8), außerhalb 5 %: \(\alpha = 5\,\%\). Eine einseitige Regel „verwerfen ab \(z \ge 1{,}96\)“ hat \(\alpha = 2{,}5\,\%\).</p>`,
          T`<p>95% lie within \(\pm 1.96\) (Probability 8), 5% outside: \(\alpha = 5\%\). A one-sided rule “reject from \(z \ge 1.96\)” has \(\alpha = 2.5\%\).</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Jetzt ist die Münze wirklich gezinkt: \(P(\text{Kopf}) = 0{,}6\). Der Test weiß das nicht. Er verwirft \(H_0\), wenn die Anzahl Kopf mindestens 2 Standardabweichungen über der Hälfte liegt (gerechnet unter \(H_0\)): bei 100 Würfen ab 60, bei 400 Würfen ab 220. Jeder Klick testet 100 solche Münzen mit beiden Wurfzahlen. Teste mindestens 500.</p>`,
          T`<p>Now the coin really is biased: \(P(\text{heads}) = 0.6\). The test does not know that. It rejects \(H_0\) if the number of heads is at least 2 standard deviations above half (computed under \(H_0\)): with 100 tosses from 60, with 400 tosses from 220. Each click tests 100 such coins with both numbers of tosses. Test at least 500.</p>`),
        widget: powerSim,
        explain: L('<p>Mit 100 Würfen erkennt der Test die gezinkte Münze nur etwa jedes zweite Mal, mit 400 Würfen fast immer.</p>',
          '<p>With 100 tosses the test detects the biased coin only about every other time, with 400 tosses almost always.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation: gezinkte Münzen mit \(P(\text{Kopf}) = 0{,}6\); Test mit 100 Würfen, der \(H_0\) ab 60-mal Kopf verwirft; gezählt wurde, wie oft \(H_0\) verworfen wurde.`,
          T`Simulation: biased coins with \(P(\text{heads}) = 0.6\); a test with 100 tosses that rejects \(H_0\) from 60 heads; it was counted how often \(H_0\) was rejected.`),
        body: L('<p>Wie oft hat der Test mit 100 Würfen die gezinkte Münze erkannt?</p>', '<p>How often did the test with 100 tosses detect the biased coin?</p>'),
        options: [
          { value: 'rare', label: L('In etwa 5 % der Fälle', 'In about 5% of cases'), why: L('So schlecht ist er nicht – schau auf den grünen Anteil bei 100 Würfen.', 'It is not that bad – look at the green share for 100 tosses.') },
          { value: 'half', label: L('In gut der Hälfte der Fälle', 'In just over half of the cases') },
          { value: 'always', label: L('Fast immer', 'Almost always'), why: L('Das gilt erst bei 400 Würfen.', 'That only holds with 400 tosses.') }
        ],
        answer: 'half',
        explain: L(T`<p>Exakt in ${pct(L3_POWER[0], 1)} der Fälle. Diese Wahrscheinlichkeit, einen echten Effekt zu erkennen, heißt <strong>Teststärke</strong> oder <strong>Power</strong>: \[\text{Power} = P_{H_1}(H_0 \text{ wird verworfen}).\] In den übrigen ${pct(1 - L3_POWER[0], 1)} begeht der Test einen Fehler 2. Art.</p>`,
          T`<p>Exactly in ${pct(L3_POWER[0], 1)} of cases. This probability of detecting a real effect is called the <strong>power</strong> of the test: \[\text{power} = P_{H_1}(H_0 \text{ is rejected}).\] In the remaining ${pct(1 - L3_POWER[0], 1)} the test makes a type II error.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Gezinkte Münze, \(P(\text{Kopf}) = 0{,}6\). Mit 100 Würfen (Schwelle 60) ist die Power ${pct(L3_POWER[0], 0)}, mit 400 Würfen (Schwelle 220) ${pct(L3_POWER[1], 0)}; der Fehler 1. Art ist mit ${pct(L3_ALPHA[0], 1)} und ${pct(L3_ALPHA[1], 1)} fast gleich.`,
          T`Biased coin, \(P(\text{heads}) = 0.6\). With 100 tosses (threshold 60) the power is ${pct(L3_POWER[0], 0)}, with 400 tosses (threshold 220) ${pct(L3_POWER[1], 0)}; the type I error is almost the same at ${pct(L3_ALPHA[0], 1)} and ${pct(L3_ALPHA[1], 1)}.`),
        body: L('<p>Warum erkennt der Test mit 400 Würfen die gezinkte Münze so viel öfter?</p>', '<p>Why does the test with 400 tosses detect the biased coin so much more often?</p>'),
        options: [
          { value: 'narrow', label: L('Der Anteil Kopf schwankt mit mehr Würfen weniger: Faire und gezinkte Münzen überlappen kaum noch', 'The share of heads varies less with more tosses: fair and biased coins hardly overlap any more') },
          { value: 'alarms', label: L('Der Test erlaubt mit 400 Würfen mehr Fehlalarme', 'With 400 tosses the test allows more false alarms'), why: L('Nein: Der Fehler 1. Art ist sogar etwas kleiner geworden.', 'No: the type I error has even become slightly smaller.') },
          { value: 'luck', label: L('Zufall der Simulation', 'Chance in the simulation'), why: L('Die exakten Werte aus der Binomialverteilung zeigen denselben Unterschied.', 'The exact values from the binomial distribution show the same difference.') }
        ],
        answer: 'narrow',
        scaffold: {
          body: L(T`<p>Wie ändert sich die Standardabweichung des Anteils Kopf, \(\sqrt{p(1-p)/n}\), wenn n viermal so groß wird?</p>`, T`<p>How does the standard deviation of the share of heads, \(\sqrt{p(1-p)/n}\), change when n becomes four times as large?</p>`),
          options: [
            { value: 'half', label: L('Sie halbiert sich', 'It halves') },
            { value: 'quarter', label: L('Sie viertelt sich', 'It drops to a quarter'), why: L('n steht unter der Wurzel: Die Wurzel aus 4 ist 2.', 'n is under the root: the square root of 4 is 2.') },
            { value: 'same', label: L('Sie bleibt gleich', 'It stays the same'), why: L('n steht unter dem Bruchstrich – mehr Würfe machen den Anteil ruhiger.', 'n is in the denominator – more tosses make the share steadier.') }
          ],
          answer: 'half',
          explain: L(T`Genau: \(\sqrt 4 = 2\).`, T`Exactly: \(\sqrt 4 = 2\).`)
        },
        explain: L(T`<p>Der Anteil Kopf hat die Standardabweichung \(\sqrt{p(1-p)/n}\); viermal so viele Würfe halbieren sie. Der Abstand zwischen 0,5 und 0,6 bleibt gleich, gemessen in Standardabweichungen wird er doppelt so groß. So kauft man Power mit Daten.</p>`,
          T`<p>The share of heads has standard deviation \(\sqrt{p(1-p)/n}\); four times as many tosses halve it. The gap between 0.5 and 0.6 stays the same; measured in standard deviations it doubles. That is how data buy power.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Oben die faire Münze, unten die gezinkte, je 100 Würfe. Die Linie ist deine Schwelle. Verschiebe sie. Was passiert, wenn du die Schwelle <strong>erhöhst</strong>?</p>',
          '<p>Above, the fair coin; below, the biased one; 100 tosses each. The line is your threshold. Move it. What happens when you <strong>raise</strong> the threshold?</p>'),
        widget: tradeoffExplorer,
        options: [
          { value: 'trade', label: L('Fehler 1. Art werden seltener, Fehler 2. Art häufiger', 'Type I errors become rarer, type II errors more frequent') },
          { value: 'both', label: L('Beide Fehler werden seltener', 'Both errors become rarer'), why: L('Schau auf das untere Bild: Der rote Teil wächst.', 'Look at the lower chart: the red part grows.') },
          { value: 'worse', label: L('Beide Fehler werden häufiger', 'Both errors become more frequent'), why: L('Schau auf das obere Bild: Der orange Teil schrumpft.', 'Look at the upper chart: the orange part shrinks.') }
        ],
        answer: 'trade',
        explain: L('<p>Bei fester Datenmenge ist das ein Tauschgeschäft: Ein strengerer Test schlägt seltener falschen Alarm, übersieht aber mehr echte Effekte. Beide Fehler zugleich senken nur mehr Daten – oder ein größerer echter Effekt.</p>',
          '<p>With a fixed amount of data it is a trade-off: a stricter test raises fewer false alarms but misses more real effects. Only more data – or a larger real effect – lowers both errors at once.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Eine neue Quotierregel bringt wirklich 0,05 Ticks pro Trade, bei 1 Tick Standardabweichung. Nach 400 Trades ist der Durchschnitt ungefähr normalverteilt um 0,05 mit Standardfehler \(1/\sqrt{400} = 0{,}05\). Du führst die Regel ein, wenn der Durchschnitt mindestens \(1{,}96 \cdot 0{,}05 = ${tex(L3_CUT)}\) beträgt. Wie groß ist die Power? Es ist \(\Phi(${tex(L3_GAP)}) \approx ${tex(L3_PHI_GAP)}\).</p>`,
          T`<p>A new quoting rule really earns 0.05 ticks per trade, with a standard deviation of 1 tick. After 400 trades the average is roughly normal around 0.05 with standard error \(1/\sqrt{400} = 0.05\). You adopt the rule if the average is at least \(1.96 \cdot 0.05 = ${tex(L3_CUT)}\). What is the power? You have \(\Phi(${tex(L3_GAP)}) \approx ${tex(L3_PHI_GAP)}\).</p>`),
        answer: L3_POWER_MM,
        mistakes: [
          { value: L3_PHI_GAP, message: L(`Das ist P(Durchschnitt unter ${num(L3_CUT)}): die Wahrscheinlichkeit, die gute Regel zu übersehen.`, `That is P(average below ${num(L3_CUT)}): the probability of missing the good rule.`) },
          { value: 0.025, message: L('Das ist der Fehler 1. Art der Regel. Gefragt ist, wie oft sie eine wirklich gute Regel erkennt.', 'That is the type I error of the rule. The question is how often it detects a rule that really is good.') },
          { value: 0.5, message: L('Die Schwelle liegt nicht beim wahren Mittel 0,05, sondern ' + num(L3_GAP) + ' Standardfehler darüber.', 'The threshold is not at the true mean 0.05 but ' + num(L3_GAP) + ' standard errors above it.') }
        ],
        scaffold: {
          body: L(T`<p>Wie viele Standardfehler liegt die Schwelle \(${tex(L3_CUT)}\) über dem wahren Mittel 0,05?</p>`, T`<p>How many standard errors above the true mean 0.05 is the threshold \(${tex(L3_CUT)}\)?</p>`),
          options: [
            { value: 'gap', label: L(num(L3_GAP), num(L3_GAP)) },
            { value: 'z', label: L('1,96', '1.96'), why: L('1,96 Standardfehler über 0 – das wahre Mittel liegt aber bei 0,05, also 1 Standardfehler über 0.', '1.96 standard errors above 0 – but the true mean is 0.05, one standard error above 0.') },
            { value: 'raw', label: L(num(L3_CUT - L3_EDGE), num(L3_CUT - L3_EDGE)), why: L('Das ist der Abstand in Ticks. Teile ihn durch den Standardfehler 0,05.', 'That is the distance in ticks. Divide it by the standard error 0.05.') }
          ],
          answer: 'gap',
          explain: L(T`\((${tex(L3_CUT)} - 0{,}05)/0{,}05 = ${tex(L3_GAP)}\).`, T`\((${tex(L3_CUT)} - 0.05)/0.05 = ${tex(L3_GAP)}\).`)
        },
        explain: L(T`<p>Die Schwelle liegt \(\tfrac{${tex(L3_CUT)} - 0{,}05}{0{,}05} = ${tex(L3_GAP)}\) Standardfehler über dem wahren Mittel, also ist die Power \(1 - \Phi(${tex(L3_GAP)}) \approx ${tex(L3_POWER_MM, 4)}\). Mit 400 Trades übersiehst du einen echten Vorteil dieser Größe in ${pct(L3_PHI_GAP, 0)} der Fälle.</p>`,
          T`<p>The threshold is \(\tfrac{${tex(L3_CUT)} - 0.05}{0.05} = ${tex(L3_GAP)}\) standard errors above the true mean, so the power is \(1 - \Phi(${tex(L3_GAP)}) \approx ${tex(L3_POWER_MM, 4)}\). With 400 trades you miss a real edge of this size in ${pct(L3_PHI_GAP, 0)} of cases.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Echter Vorteil 0,05 Ticks pro Trade, Standardabweichung 1 Tick; nach n Trades führst du die Regel ein, wenn der Durchschnitt mindestens \(1{,}96/\sqrt n\) beträgt. Liegt diese Schwelle höchstens beim wahren Vorteil, ist die Power mindestens 50 %. Wie viele Trades brauchst du dafür mindestens?</p>`,
          T`<p>True edge 0.05 ticks per trade, standard deviation 1 tick; after n trades you adopt the rule if the average is at least \(1.96/\sqrt n\). If this threshold is at most the true edge, the power is at least 50%. How many trades do you need for that, at least?</p>`),
        answer: L3_N50,
        tol: COUNT,
        percentHint: false,
        unit: L('Trades', 'trades'),
        mistakes: [
          { value: Math.pow(2 / L3_EDGE, 2), message: L('Du hast mit 2 statt mit 1,96 gerechnet.', 'You calculated with 2 instead of 1.96.') },
          { value: Math.pow(1 / L3_EDGE, 2), message: L('Hier fehlt der Faktor 1,96.', 'The factor 1.96 is missing here.') },
          { value: round6(Z95 / L3_EDGE), message: L('Das ist √n. Quadriere noch.', 'That is √n. Now square it.') },
          { value: L3_N_RAW, message: L('n muss eine ganze Zahl sein, und bei ' + (L3_N50 - 1) + ' Trades liegt die Schwelle noch knapp über 0,05: Runde auf.', 'n has to be a whole number, and at ' + int(L3_N50 - 1) + ' trades the threshold is still just above 0.05: round up.') }
        ],
        explain: L(T`<p>\(\tfrac{1{,}96}{\sqrt n} \le 0{,}05 \iff \sqrt n \ge 39{,}2 \iff n \ge ${tex(L3_N_RAW)}\), also ${L3_N50} Trades – fast viermal so viele wie 400, und das nur für 50 % Power.</p>`,
          T`<p>\(\tfrac{1.96}{\sqrt n} \le 0.05 \iff \sqrt n \ge 39.2 \iff n \ge ${tex(L3_N_RAW)}\), so ${int(L3_N50)} trades – almost four times as many as 400, and that only for 50% power.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Ein Kollege testet eine Quotierregel über 50 Trades und erhält p = 0,4. Er schließt: „Die Regel bringt nichts.“ Was sagst du?</p>',
          '<p>A colleague tests a quoting rule over 50 trades and gets p = 0.4. He concludes: “The rule is worthless.” What do you say?</p>'),
        options: [
          { value: 'early', label: L('Zu früh: Mit 50 Trades hat der Test gegen einen kleinen Vorteil kaum Power – „nicht signifikant“ heißt nicht „kein Vorteil“', 'Too early: with 50 trades the test has hardly any power against a small edge – “not significant” does not mean “no edge”') },
          { value: 'agree', label: L('Er hat recht: p = 0,4 zeigt, dass es keinen Vorteil gibt', 'He is right: p = 0.4 shows there is no edge'), why: L('Ein großer p-Wert zeigt nur, dass die Daten zu H0 passen. Zu einem kleinen Vorteil passen sie genauso.', 'A large p-value only shows that the data fit H0. They fit a small edge just as well.') },
          { value: 'prob', label: L('Die Regel ist mit 40 % Wahrscheinlichkeit nutzlos', 'The rule is worthless with probability 40%'), why: L('Der p-Wert ist keine Wahrscheinlichkeit für H0 (Lektion 2).', 'The p-value is not a probability of H0 (lesson 2).') }
        ],
        answer: 'early',
        explain: L(T`<p>Bei einer Standardabweichung von zum Beispiel 1 Tick ist der Standardfehler nach 50 Trades \(1/\sqrt{50} \approx ${tex(1 / Math.sqrt(50), 2)}\) Ticks – ein Vorteil von 0,05 Ticks geht darin unter. Ehrlich ist: „Die Daten reichen nicht, um es zu sagen.“</p>`,
          T`<p>With, say, a standard deviation of 1 tick, the standard error after 50 trades is \(1/\sqrt{50} \approx ${tex(1 / Math.sqrt(50), 2)}\) ticks – an edge of 0.05 ticks disappears in it. The honest answer is: “The data are not enough to tell.”</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 4: Is the mean really positive?
  // =====================================================================

  const L4_N = 400;
  const L4_MEAN = 0.4;
  const L4_S = 3;
  const L4_SE = round6(L4_S / Math.sqrt(L4_N));
  const L4_Z = L4_MEAN / L4_SE;
  const L4_PHI = PHI(2.67);
  const L4_P = round6(1 - L4_PHI);
  const L4_LO = round6(L4_MEAN - Z95 * L4_SE);
  const L4_HI = round6(L4_MEAN + Z95 * L4_SE);
  // Spread capture: 900 trades, mean 0.12 ticks, s = 1.5 ticks.
  const L4_MM_SE = round6(1.5 / Math.sqrt(900));
  const L4_MM_Z = round6(0.12 / L4_MM_SE);
  const L4_MM_P = round6(1 - PHI(L4_MM_Z));
  // A losing desk: 2500 trades, mean −0.02 ticks, s = 0.5 ticks.
  const L4_NH_SE = round6(0.5 / Math.sqrt(2500));
  const L4_NH_Z = round6(-0.02 / L4_NH_SE);
  const L4_PHI2 = PHI(2);
  const L4_NH_P = round6(2 * (1 - L4_PHI2));
  const L4_NH_N = Math.round(Math.pow(2 * 1 / 0.05, 2));
  // Two-sided 5 % quantiles of the t-distribution with 4 and 29 degrees of freedom (n = 5 and n = 30),
  // and P(|T| > 1.96) for 4 degrees of freedom, from the closed form of the t₄ distribution function.
  const T4 = 2.776;
  const T29 = 2.045;
  const T4_TAIL = (() => { const t = Z95; const a = t / Math.sqrt(4 + t * t); return 1 - (a * (1 + 2 / (4 + t * t)) * 1); })();

  // Backtests without edge: how often does z = x̄/(s/√n) land outside ±1.96, for n = 5, 30 and 400?
  function zSim(el, api) {
    const TARGET = 2000;
    const NS = [5, 30, 400];
    const SIGMA = 3;
    const WIDTH = 0.245;
    const data = { 5: [], 30: [], 400: [] };
    let show = 5;
    const seg = SL.ui.segmented({
      label: L('Trades pro Backtest im Bild', 'Trades per backtest in the chart'),
      options: NS.map((n) => ({ value: n, label: 'n = ' + n })),
      value: show,
      onChange: (v) => { show = v; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(seg.el, simButtons([[L('1000 Backtests je n', '1,000 backtests per n'), () => run(1000), true]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('|z| ≤ 1,96', '|z| ≤ 1.96') }, { cls: 'c-bad', label: L('|z| > 1,96', '|z| > 1.96') }, { cls: 'c-theory', label: L('Standardnormalverteilung', 'standard normal curve') }]),
      stats, goal);

    function run(m) {
      for (let r = 0; r < m; r += 1) {
        NS.forEach((n) => {
          let sum = 0;
          let sq = 0;
          for (let i = 0; i < n; i += 1) {
            const x = SIGMA * api.rng.normal();
            sum += x;
            sq += x * x;
          }
          const mean = sum / n;
          const s = Math.sqrt(Math.max(0, (sq - n * mean * mean) / (n - 1)));
          data[n].push(s > 0 ? mean / (s / Math.sqrt(n)) : 0);
        });
      }
      draw();
      if (data[5].length >= TARGET) api.done();
    }

    function draw() {
      const zs = data[show];
      const hist = S.histogram(zs, -20 * WIDTH, 20 * WIDTH, 40);
      const dens = hist.counts.map((c) => (zs.length ? c / (zs.length * hist.width) : 0));
      const inner = [];
      const outer = [];
      dens.forEach((d, i) => {
        const mid = (hist.edges[i] + hist.edges[i + 1]) / 2;
        (Math.abs(mid) > Z95 ? outer : inner).push({ x: mid, y: d });
      });
      const curve = [];
      for (let i = 0; i <= 160; i += 1) {
        const x = -4.9 + (9.8 * i) / 160;
        curve.push([x, normalPdf(x)]);
      }
      clear(box);
      SL.Chart(box, { x: [-4.9, 4.9], y: [0, 0.48], height: 190, xLabel: L('z-Wert eines Backtests ohne Vorteil', 'z-value of a backtest without edge'), yAxis: false })
        .bars(inner, { cls: 'c-emp', width: WIDTH * 0.92 })
        .bars(outer, { cls: 'c-bad', width: WIDTH * 0.92 })
        .line(curve, { cls: 'c-theory' })
        .vline(-Z95, { cls: 'c-muted' })
        .vline(Z95, { cls: 'c-muted' });
      const share = (n) => data[n].filter((z) => Math.abs(z) > Z95).length / data[n].length;
      stats.textContent = data[5].length
        ? L('Anteil mit |z| > 1,96 – ', 'Share with |z| > 1.96 – ') + NS.map((n) => 'n = ' + n + ': ' + pct(share(n), 1)).join('; ')
        : L('Noch keine Backtests.', 'No backtests yet.');
      setGoal(goal, data[5].length, TARGET, L('Backtests je n', 'backtests per n'), L('Backtests je n', 'backtests per n'));
    }
    draw();
  }

  const MEAN_GIVEN = L(T`400 Trades: Durchschnitt \(\bar x = 0{,}4\) Ticks, Standardabweichung \(s = 3\) Ticks, Standardfehler \(s/\sqrt n = 0{,}15\) Ticks.`,
    T`400 trades: average \(\bar x = 0.4\) ticks, standard deviation \(s = 3\) ticks, standard error \(s/\sqrt n = 0.15\) ticks.`);

  SL.registerCardLesson({
    id: 'm2-ztest',
    area: AREA,
    level: 2,
    order: 4,
    title: L('Ist der Mittelwert wirklich positiv?', 'Is the mean really positive?'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Deine 400 Trades der letzten Woche brachten im Mittel +0,4 Ticks pro Trade. Einzelne Trades schwanken aber stark: Standardabweichung 3 Ticks. Echter Vorteil oder Glück?</p>',
          '<p>Your 400 trades last week made +0.4 ticks per trade on average. But single trades vary a lot: standard deviation 3 ticks. Real edge or luck?</p>'),
        options: [
          { value: 'luck', label: L('Eher Glück: 0,4 ist winzig gegen 3', 'Rather luck: 0.4 is tiny next to 3'), why: L('Gegen einen einzelnen Trade ist 0,4 klein. Der Mittelwert von 400 Trades schwankt aber viel weniger als ein einzelner.', 'Next to a single trade, 0.4 is small. But the mean of 400 trades varies much less than a single one.') },
          { value: 'real', label: L('Eher echt: 400 Trades sind viele', 'Rather real: 400 trades are a lot'), why: L('Vielleicht – aber „viele“ muss man an der Streuung messen.', 'Perhaps – but “a lot” has to be measured against the spread.') },
          { value: 'calc', label: L('Das muss man ausrechnen', 'That needs a calculation'), why: L('Genau das tust du jetzt.', 'That is exactly what you will do now.') }
        ],
        explain: L('<p>Du hast alle Werkzeuge: den Standardfehler aus Märkte 1 und den p-Wert aus Lektion 2.</p>',
          '<p>You have all the tools: the standard error from Markets 1 and the p-value from lesson 2.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Der Mittelwert von n unabhängigen Trades schwankt weniger als ein einzelner Trade: Sein Standardfehler ist \(s/\sqrt n\) (Märkte 1). Wie groß ist er für \(s = 3\) Ticks und \(n = 400\)?</p>`,
          T`<p>The mean of n independent trades varies less than a single trade: its standard error is \(s/\sqrt n\) (Markets 1). What is it for \(s = 3\) ticks and \(n = 400\)?</p>`),
        answer: L4_SE,
        unit: L('Ticks', 'ticks'),
        percentHint: false,
        mistakes: [
          { value: L4_S / L4_N, message: L('Teile durch √n = 20, nicht durch n = 400.', 'Divide by √n = 20, not by n = 400.') },
          { value: L4_S, message: L('Das ist die Streuung eines einzelnen Trades. Der Mittelwert streut viel weniger.', 'That is the spread of a single trade. The mean varies much less.') },
          { value: L4_S * L4_S / L4_N, message: L('Das ist die Varianz des Mittelwerts. Der Standardfehler ist ihre Wurzel.', 'That is the variance of the mean. The standard error is its square root.') }
        ],
        explain: L(T`<p>\(3/\sqrt{400} = 3/20 = ${tex(L4_SE)}\) Ticks.</p>`, T`<p>\(3/\sqrt{400} = 3/20 = ${tex(L4_SE)}\) ticks.</p>`)
      },
      {
        type: 'number',
        given: MEAN_GIVEN,
        body: L(T`<p>Unter \(H_0\): „kein Vorteil, \(\mu = 0\)“ liegt der Durchschnitt um 0 herum. Wie viele Standardfehler liegt der beobachtete Durchschnitt 0,4 über 0?</p>`,
          T`<p>Under \(H_0\): “no edge, \(\mu = 0\)” the average lies around 0. How many standard errors above 0 is the observed average 0.4?</p>`),
        answer: L4_Z,
        answerText: L('0,4/0,15 ≈ 2,67', '0.4/0.15 ≈ 2.67'),
        percentHint: false,
        mistakes: [
          { value: L4_MEAN / L4_S, message: L('Du hast durch s geteilt. Der Durchschnitt schwankt mit dem Standardfehler 0,15, nicht mit 3.', 'You divided by s. The average varies with the standard error 0.15, not with 3.') },
          { value: L4_MEAN * L4_SE, message: L('Teile durch den Standardfehler, statt mit ihm zu multiplizieren.', 'Divide by the standard error instead of multiplying by it.') }
        ],
        scaffold: {
          body: L('<p>Ein Standardfehler sind 0,15 Ticks. Wie viele Standardfehler sind 0,3 Ticks?</p>', '<p>One standard error is 0.15 ticks. How many standard errors are 0.3 ticks?</p>'),
          options: [{ value: 2, label: '2' }, { value: 0.5, label: L('0,5', '0.5'), why: L('Umgekehrt: 0,3 geteilt durch 0,15.', 'The other way round: 0.3 divided by 0.15.') }, { value: 0.045, label: L('0,045', '0.045'), why: L('Das ist 0,3 · 0,15. Gefragt ist, wie oft 0,15 in 0,3 passt.', 'That is 0.3 · 0.15. The question is how often 0.15 fits into 0.3.') }],
          answer: 2,
          explain: L('0,3/0,15 = 2. Für 0,4 rechnest du genauso.', '0.3/0.15 = 2. For 0.4 you calculate the same way.')
        },
        explain: L(T`<p>\[z = \frac{\bar x}{s/\sqrt n} = \frac{0{,}4}{0{,}15} \approx ${tex(L4_Z, 2)}.\] Das ist die Teststatistik des <strong>z-Tests</strong> für \(H_0: \mu = 0\).</p>`,
          T`<p>\[z = \frac{\bar x}{s/\sqrt n} = \frac{0.4}{0.15} \approx ${tex(L4_Z, 2)}.\] This is the test statistic of the <strong>z-test</strong> for \(H_0: \mu = 0\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Warum ist \(z = \bar x/(s/\sqrt n)\) unter \(H_0\) ungefähr standardnormalverteilt – obwohl einzelne Gewinne pro Trade gar nicht normalverteilt sein müssen?</p>`,
          T`<p>Why is \(z = \bar x/(s/\sqrt n)\) roughly standard normal under \(H_0\) – although single profits per trade need not be normal at all?</p>`),
        options: [
          { value: 'clt', label: L('Der zentrale Grenzwertsatz macht den Mittelwert vieler unabhängiger Trades fast normal, und bei großem n ist s fast gleich σ', 'The central limit theorem makes the mean of many independent trades almost normal, and with large n, s is almost equal to σ') },
          { value: 'normal', label: L('Weil Gewinne pro Trade immer normalverteilt sind', 'Because profits per trade are always normal'), why: L('Oft sind sie es nicht: Sie sind schief, mit seltenen großen Verlusten. Der Test braucht das aber auch nicht.', 'Often they are not: they are skewed, with rare large losses. But the test does not need it either.') },
          { value: 'any', label: L('Das gilt für jedes n, auch für 5 Trades', 'That holds for every n, even for 5 trades'), why: L('Für kleine n stimmt die Näherung schlecht – gleich zeigt es die Simulation.', 'For small n the approximation is poor – the simulation will show it shortly.') }
        ],
        answer: 'clt',
        explain: L(T`<p>Zwei Näherungen stecken darin: \(\bar x\) ist fast normal (zentraler Grenzwertsatz, Wahrscheinlichkeit 8), und die geschätzte Standardabweichung s liegt nahe beim wahren σ. Beides braucht genug unabhängige Daten.</p>`,
          T`<p>Two approximations are involved: \(\bar x\) is almost normal (central limit theorem, Probability 8), and the estimated standard deviation s is close to the true σ. Both need enough independent data.</p>`)
      },
      {
        type: 'number',
        given: L(T`400 Trades, \(\bar x = 0{,}4\) Ticks, \(s = 3\) Ticks; \(z \approx 2{,}67\); \(H_0: \mu = 0\).`, T`400 trades, \(\bar x = 0.4\) ticks, \(s = 3\) ticks; \(z \approx 2.67\); \(H_0: \mu = 0\).`),
        body: L(T`<p>Du willst wissen, ob die Strategie Geld verdient: \(H_1: \mu > 0\). Wie groß ist der einseitige p-Wert? Es ist \(\Phi(2{,}67) \approx ${tex(L4_PHI)}\).</p>`,
          T`<p>You want to know whether the strategy makes money: \(H_1: \mu > 0\). What is the one-sided p-value? You have \(\Phi(2.67) \approx ${tex(L4_PHI)}\).</p>`),
        answer: L4_P,
        mistakes: [
          { value: L4_PHI, message: L('Das ist P(z ≤ 2,67). Der p-Wert ist der Rand darüber.', 'That is P(z ≤ 2.67). The p-value is the tail above it.') },
          { value: 2 * L4_P, message: L('Das ist zweiseitig. H1: μ > 0 hat nur eine Seite.', 'That is two-sided. H1: μ > 0 has only one side.') }
        ],
        scaffold: {
          body: L('<p>Welche Fläche unter der Standardnormalkurve ist der einseitige p-Wert?</p>', '<p>Which area under the standard normal curve is the one-sided p-value?</p>'),
          options: [
            { value: 'right', label: L(T`Rechts von 2,67: \(1 - \Phi(2{,}67)\)`, T`To the right of 2.67: \(1 - \Phi(2.67)\)`) },
            { value: 'left', label: L(T`Links von 2,67: \(\Phi(2{,}67)\)`, T`To the left of 2.67: \(\Phi(2.67)\)`), why: L('Das sind die weniger extremen Werte.', 'Those are the less extreme values.') },
            { value: 'both', label: L('Beide Ränder jenseits von ±2,67', 'Both tails beyond ±2.67'), why: L('Das wäre zweiseitig.', 'That would be two-sided.') }
          ],
          answer: 'right',
          explain: L('Genau: alle z-Werte, die mindestens so groß sind wie 2,67.', 'Exactly: all z-values at least as large as 2.67.')
        },
        explain: L(T`<p>\(1 - ${tex(L4_PHI)} = ${tex(L4_P)}\). Ohne echten Vorteil käme ein mindestens so guter Durchschnitt nur in etwa 4 von 1000 Wochen vor. Ob die Woche typisch war und die Trades wirklich unabhängig sind, sagt der Test allerdings nicht.</p>`,
          T`<p>\(1 - ${tex(L4_PHI)} = ${tex(L4_P)}\). Without a real edge, an average at least this good would come up in only about 4 in 1,000 weeks. Whether the week was typical and the trades really independent, though, the test does not say.</p>`)
      },
      {
        type: 'choice',
        given: MEAN_GIVEN,
        body: L(T`<p>Das 95-%-Konfidenzintervall für μ ist \(0{,}4 \pm 1{,}96 \cdot 0{,}15 \approx [${tex(L4_LO, 3)};\ ${tex(L4_HI, 3)}]\) (Wahrscheinlichkeit 8). Es enthält die 0 nicht, und \(z \approx 2{,}67 > 1{,}96\). Zufall?</p>`,
          T`<p>The 95% confidence interval for μ is \(0.4 \pm 1.96 \cdot 0.15 \approx [${tex(L4_LO, 3)},\ ${tex(L4_HI, 3)}]\) (Probability 8). It does not contain 0, and \(z \approx 2.67 > 1.96\). A coincidence?</p>`),
        options: [
          { value: 'same', label: L('Nein: Der zweiseitige 5-%-Test verwirft μ = 0 genau dann, wenn das 95-%-Intervall die 0 nicht enthält', 'No: the two-sided 5% test rejects μ = 0 exactly when the 95% interval does not contain 0') },
          { value: 'chance', label: L('Ja, Test und Intervall haben nichts miteinander zu tun', 'Yes, the test and the interval have nothing to do with each other'), why: L('Beide benutzen dieselben Zutaten: den Durchschnitt, den Standardfehler und 1,96.', 'Both use the same ingredients: the average, the standard error and 1.96.') },
          { value: 'prob', label: L('Nein: Die 0 liegt mit 95 % Wahrscheinlichkeit außerhalb', 'No: 0 lies outside with probability 95%'), why: L('Die 95 % gehören zum Verfahren, nicht zu einem einzelnen Intervall (Wahrscheinlichkeit 8).', 'The 95% belongs to the method, not to a single interval (Probability 8).') }
        ],
        answer: 'same',
        scaffold: {
          body: L(T`<p>Die untere Grenze ist \(\bar x - 1{,}96 \cdot \text{SE}\). Wann ist sie größer als 0?</p>`, T`<p>The lower end is \(\bar x - 1.96 \cdot \text{SE}\). When is it greater than 0?</p>`),
          options: [
            { value: 'z', label: L(T`Wenn \(\bar x/\text{SE} > 1{,}96\)`, T`If \(\bar x/\text{SE} > 1.96\)`) },
            { value: 'x', label: L(T`Wenn \(\bar x > 1{,}96\)`, T`If \(\bar x > 1.96\)`), why: L('Es kommt auf den Durchschnitt im Verhältnis zum Standardfehler an.', 'What matters is the average relative to the standard error.') },
            { value: 'se', label: L(T`Wenn \(\text{SE} > 1{,}96\)`, T`If \(\text{SE} > 1.96\)`), why: L('Ein großer Standardfehler macht das Intervall breiter, nicht positiver.', 'A large standard error makes the interval wider, not more positive.') }
          ],
          answer: 'z',
          explain: L(T`Teile \(\bar x - 1{,}96\,\text{SE} > 0\) durch SE.`, T`Divide \(\bar x - 1.96\,\text{SE} > 0\) by SE.`)
        },
        explain: L(T`<p>\(\bar x - 1{,}96\,\text{SE} > 0 \iff \bar x/\text{SE} > 1{,}96\): dieselbe Bedingung (und ebenso für die obere Grenze bei negativem \(\bar x\)). Das Intervall sagt aber mehr als „signifikant oder nicht“: Es zeigt, welche Werte von μ zu den Daten passen – hier etwa 0,1 bis 0,7 Ticks.</p>`,
          T`<p>\(\bar x - 1.96\,\text{SE} > 0 \iff \bar x/\text{SE} > 1.96\): the same condition (and likewise for the upper end when \(\bar x\) is negative). The interval tells you more than “significant or not”, though: it shows which values of μ fit the data – here about 0.1 to 0.7 ticks.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Wie gut passt die Normalnäherung? Hier hat die Strategie keinen Vorteil: \(\mu = 0\), Gewinne pro Trade im Modell normalverteilt mit \(\sigma = 3\). Jeder Klick spielt je 1000 Backtests mit 5, 30 und 400 Trades durch und berechnet \(z = \bar x/(s/\sqrt n)\) mit dem geschätzten s. Simuliere mindestens 2000 Backtests je n und vergleiche.</p>`,
          T`<p>How good is the normal approximation? Here the strategy has no edge: \(\mu = 0\), profits per trade normal in the model with \(\sigma = 3\). Each click runs 1,000 backtests each with 5, 30 and 400 trades and computes \(z = \bar x/(s/\sqrt n)\) with the estimated s. Simulate at least 2,000 backtests per n and compare.</p>`),
        widget: zSim,
        explain: L(T`<p>Bei 400 Trades liegen etwa 5 % der z-Werte außerhalb von \(\pm 1{,}96\) – so, wie die Normalverteilung es verspricht; bei 30 Trades etwas mehr. Bei 5 Trades sind es mehr als doppelt so viele.</p>`,
          T`<p>With 400 trades about 5% of the z-values lie outside \(\pm 1.96\) – just as the normal distribution promises; with 30 trades slightly more. With 5 trades there are more than twice as many.</p>`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Simulation ohne echten Vorteil: \(z = \bar x/(s/\sqrt n)\) für Backtests mit 5, 30 und 400 Trades; gezählt wurde der Anteil mit \(|z| > 1{,}96\).`,
          T`Simulation without a real edge: \(z = \bar x/(s/\sqrt n)\) for backtests with 5, 30 and 400 trades; the share with \(|z| > 1.96\) was counted.`),
        body: L(T`<p>Welcher Anteil der z-Werte lag bei <strong>5 Trades</strong> außerhalb von \(\pm 1{,}96\)?</p>`, T`<p>What share of the z-values lay outside \(\pm 1.96\) with <strong>5 trades</strong>?</p>`),
        options: [
          { value: 5, label: L('etwa 5 %', 'about 5%'), why: L('Das gilt ungefähr für 30 und 400 Trades. Schau auf den Wert für n = 5.', 'That holds roughly for 30 and 400 trades. Look at the value for n = 5.') },
          { value: 12, label: L('etwa 12 %', 'about 12%') },
          { value: 50, label: L('etwa 50 %', 'about 50%'), why: L('So schlimm ist es nicht – schau auf die Statistik unter dem Bild.', 'It is not that bad – look at the statistics below the chart.') }
        ],
        answer: 12,
        layout: 'grid',
        explain: L(`<p>Exakt ${pct(T4_TAIL, 1)}. Mit 5 Trades ist s selbst sehr unsicher und oft zu klein; dann wird z zu groß. Bei normalverteilten Gewinnen ohne echten Vorteil (μ = 0) folgt z genau der <strong>t-Verteilung</strong> mit n − 1 Freiheitsgraden, die breitere Ränder hat. Ihre zweiseitige 5-%-Schwelle liegt für n = 5 bei ${num(T4, 2)} statt 1,96, für n = 30 bei ${num(T29, 2)}. Bei Hunderten von Trades ist der Unterschied vernachlässigbar.</p>`,
          `<p>Exactly ${pct(T4_TAIL, 1)}. With 5 trades, s itself is very uncertain and often too small; then z becomes too large. With normal profits and no real edge (μ = 0), z follows exactly the <strong>t-distribution</strong> with n − 1 degrees of freedom, which has wider tails. Its two-sided 5% threshold is ${num(T4, 2)} instead of 1.96 for n = 5, and ${num(T29, 2)} for n = 30. With hundreds of trades the difference is negligible.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Bei welchem Backtest kannst du dem z-Test am ehesten trauen?</p>', '<p>For which backtest can you trust the z-test most?</p>'),
        options: [
          { value: 'big', label: L('2000 unabhängige Trades, Gewinne etwas schief verteilt', '2,000 independent trades, profits somewhat skewed') },
          { value: 'outlier', label: L('12 Trades, darunter ein einziger riesiger Gewinn', '12 trades, including a single huge win'), why: L('Bei 12 Trades ist der Mittelwert noch nicht fast normal, und der Ausreißer bestimmt Durchschnitt und s fast allein.', 'With 12 trades the mean is not yet almost normal, and the outlier nearly single-handedly sets the average and s.') },
          { value: 'dep', label: L('5000 Trades, aber je 50 hängen an derselben Position und gewinnen oder verlieren gemeinsam', '5,000 trades, but each 50 belong to the same position and win or lose together'), why: L('Abhängige Trades sind weniger wert, als ihre Anzahl verspricht (Wahrscheinlichkeit 8: effektive Stichprobengröße). s/√5000 ist dann viel zu klein und z viel zu groß.', 'Dependent trades are worth less than their number suggests (Probability 8: effective sample size). s/√5000 is then far too small and z far too large.') }
        ],
        answer: 'big',
        explain: L(T`<p>Der z-Test braucht genug unabhängige Beobachtungen und keine Einzelwerte, die alles bestimmen. Für Anzahlen wie in Lektion 1 und 2 gilt die Faustregel: \(np\) und \(n(1-p)\) jeweils mindestens etwa 10.</p>`,
          T`<p>The z-test needs enough independent observations and no single values that dominate everything. For counts as in lessons 1 and 2 the rule of thumb is: \(np\) and \(n(1-p)\) each at least about 10.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine Quotierregel verdient über 900 unabhängige Trades im Mittel 0,12 Ticks Spread pro Trade, mit \(s = 1{,}5\) Ticks. Wie groß ist z für \(H_0: \mu = 0\)?</p>`,
          T`<p>A quoting rule captures 0.12 ticks of spread per trade on average, over 900 independent trades, with \(s = 1.5\) ticks. What is z for \(H_0: \mu = 0\)?</p>`),
        answer: L4_MM_Z,
        percentHint: false,
        mistakes: [
          { value: 0.12 / 1.5, message: L('Du hast durch s geteilt statt durch den Standardfehler s/√n.', 'You divided by s instead of by the standard error s/√n.') },
          { value: 0.12 / (1.5 / 900), message: L('Teile s durch √n = 30, nicht durch n = 900.', 'Divide s by √n = 30, not by n = 900.') }
        ],
        explain: L(T`<p>\(\text{SE} = 1{,}5/\sqrt{900} = ${tex(L4_MM_SE)}\), also \(z = 0{,}12/${tex(L4_MM_SE)} = ${tex(L4_MM_Z)}\). Einseitiger p-Wert \(1 - \Phi(${tex(L4_MM_Z)}) \approx ${tex(L4_MM_P, 4)}\): Ohne echten Vorteil wäre ein mindestens so guter Durchschnitt sehr selten – ein starkes Indiz für einen echten Vorteil, sofern du nur diese eine Regel getestet hast (Lektion 5). Wie wahrscheinlich die Regel wirklich verdient, sagt der p-Wert allein nicht (Lektion 2).</p>`,
          T`<p>\(\text{SE} = 1.5/\sqrt{900} = ${tex(L4_MM_SE)}\), so \(z = 0.12/${tex(L4_MM_SE)} = ${tex(L4_MM_Z)}\). One-sided p-value \(1 - \Phi(${tex(L4_MM_Z)}) \approx ${tex(L4_MM_P, 4)}\): without a real edge, an average at least this good would be very rare – strong evidence of a real edge, provided you tested only this one rule (lesson 5). How likely the rule really is to make money, the p-value alone does not say (lesson 2).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Ein Desk verliert über 2500 unabhängige Trades im Mittel 0,02 Ticks pro Trade, mit \(s = 0{,}5\) Ticks. Wie groß ist der zweiseitige p-Wert für \(H_0: \mu = 0\)? Es ist \(\Phi(2) \approx ${tex(L4_PHI2)}\).</p>`,
          T`<p>A desk loses 0.02 ticks per trade on average over 2,500 independent trades, with \(s = 0.5\) ticks. What is the two-sided p-value for \(H_0: \mu = 0\)? You have \(\Phi(2) \approx ${tex(L4_PHI2)}\).</p>`),
        answer: L4_NH_P,
        mistakes: [
          { value: round6(1 - L4_PHI2), message: L('Das ist nur ein Rand. Zweiseitig zählen beide.', 'That is only one tail. Two-sided counts both.') },
          { value: L4_PHI2, message: L('Das ist P(z ≤ 2), die weniger extremen Werte auf einer Seite.', 'That is P(z ≤ 2), the less extreme values on one side.') },
          { value: round6(2 * L4_PHI2 - 1), message: L('Das ist die Fläche zwischen −2 und 2. Der p-Wert sind die Ränder außerhalb.', 'That is the area between −2 and 2. The p-value is the tails outside.') }
        ],
        explain: L(T`<p>\(\text{SE} = 0{,}5/\sqrt{2500} = ${tex(L4_NH_SE)}\), \(z = -0{,}02/${tex(L4_NH_SE)} = ${tex(L4_NH_Z)}\). Zweiseitig: \(2\,(1 - \Phi(2)) = ${tex(L4_NH_P)}\). Der Verlust ist zum Niveau 5 % signifikant – der Desk sollte seine Regel überdenken.</p>`,
          T`<p>\(\text{SE} = 0.5/\sqrt{2500} = ${tex(L4_NH_SE)}\), \(z = -0.02/${tex(L4_NH_SE)} = ${tex(L4_NH_Z)}\). Two-sided: \(2\,(1 - \Phi(2)) = ${tex(L4_NH_P)}\). The loss is significant at the 5% level – the desk should rethink its rule.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Wie viele unabhängige Trades brauchst du, damit ein Durchschnitt von 0,05 Ticks bei \(s = 1\) Tick den z-Wert 2 ergibt?</p>`,
          T`<p>How many independent trades do you need for an average of 0.05 ticks, with \(s = 1\) tick, to give a z-value of 2?</p>`),
        answer: L4_NH_N,
        tol: COUNT,
        percentHint: false,
        unit: L('Trades', 'trades'),
        mistakes: [
          { value: 40, message: L('Das ist √n. Quadriere noch.', 'That is √n. Now square it.') },
          { value: 400, message: L('Damit wäre z = 1. Für doppeltes z brauchst du viermal so viele Trades.', 'That would give z = 1. For twice the z you need four times as many trades.') }
        ],
        explain: L(T`<p>\(z = \frac{0{,}05}{1/\sqrt n} = 0{,}05\sqrt n = 2 \iff \sqrt n = 40 \iff n = ${L4_NH_N}\).</p>`,
          T`<p>\(z = \frac{0.05}{1/\sqrt n} = 0.05\sqrt n = 2 \iff \sqrt n = 40 \iff n = ${L4_NH_N}\).</p>`)
      }
    ]
  });

  // =====================================================================
  // Lesson 5: Many tests, many lucky hits
  // =====================================================================

  // 20 rules without edge, each tested at 5 %.
  const L5_M = 20;
  const L5_A = 0.05;
  const L5_EXPECT = round6(L5_M * L5_A);
  const L5_NONE = Math.pow(1 - L5_A, L5_M);
  const L5_FWER = 1 - L5_NONE;
  // The best of 20 shows p = 0.03.
  const L5_BEST_P = 0.03;
  const L5_BEST = 1 - Math.pow(1 - L5_BEST_P, L5_M);
  // Bonferroni: each test at α/m.
  const L5_BONF = round6(L5_A / L5_M);
  const L5_BONF_FWER = 1 - Math.pow(1 - L5_BONF, L5_M);
  // One-sided z thresholds for p ≤ 0.05 and p ≤ 0.0025, and the power for a real rule whose z lies around 2.5.
  const L5_Z05 = S.normalQuantile(1 - L5_A);
  const L5_ZB = S.normalQuantile(1 - L5_BONF);
  const L5_SHIFT = 2.5;
  const L5_POW_A = 1 - Phi(L5_Z05 - L5_SHIFT);
  const L5_POW_B = 1 - Phi(L5_ZB - L5_SHIFT);
  // p-hacking: 4 · 5 · 3 variants of one rule.
  const L5_VARIANTS = 4 * 5 * 3;
  const L5_HACK = 1 - Math.pow(0.99, L5_VARIANTS);
  const L5_HACK_CUT = L5_A / L5_VARIANTS;
  // Transfer: 50 useless signals at 1 % each.
  const L5_NH_M = 50;
  const L5_NH_A = 0.01;
  const L5_NH_NONE = Math.pow(1 - L5_NH_A, L5_NH_M);
  const L5_NH = 1 - L5_NH_NONE;
  // Market making: 30 rules tried, the best with z = 2.5 over 400 trades.
  const L5_MM_M = 30;
  const L5_MM_PHI = PHI(2.5);
  const L5_MM_P = round6(1 - L5_MM_PHI);
  const L5_MM_CUT = L5_A / L5_MM_M;

  // Rounds of 20 backtests without edge (100 trades each, σ = 1 tick known): z = x̄/(σ/√n) is standard normal,
  // and a strategy is a "winner" if its one-sided p-value is at most 0.05.
  function strategyLab(el, api) {
    // 100 rounds: the share of rounds with a winner (64 %) then lies within about ±10 points, clearly near two thirds.
    const TARGET = 100;
    const TRADES = 100;
    const perRound = new Array(L5_M + 1).fill(0);
    let rounds = 0;
    let withWinner = 0;
    let winners = 0;
    let last = [];
    const top = h('div', { class: 'chart-wrap' });
    const bottom = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const goal = h('p', { class: 'sim-goal' });
    el.append(simButtons([[L('20 Runden', '20 rounds'), () => run(20), true], [L('1 Runde', '1 round'), () => run(1)]]),
      h('p', { class: 'muted small' }, L('Letzte Runde: z-Wert jeder der 20 Strategien; gestrichelt die Schwelle für p = 0,05', 'Last round: the z-value of each of the 20 strategies; dashed, the threshold for p = 0.05')), top,
      SL.ui.legend([{ cls: 'c-emp', label: L('p > 0,05', 'p > 0.05') }, { cls: 'c-bad', label: L('„Gewinner“: p ≤ 0,05', '“winner”: p ≤ 0.05') }]),
      h('p', { class: 'muted small' }, L('Alle Runden: Anteil der Runden mit k Gewinnern', 'All rounds: share of rounds with k winners')), bottom,
      SL.ui.legend([{ cls: 'c-emp', label: L('simuliert', 'simulated') }, { cls: 'c-theory', label: L('Binomialverteilung, n = 20; p = 0,05', 'binomial distribution, n = 20; p = 0.05') }]),
      stats, goal);

    function run(m) {
      for (let r = 0; r < m; r += 1) {
        last = [];
        let k = 0;
        for (let s = 0; s < L5_M; s += 1) {
          let sum = 0;
          for (let i = 0; i < TRADES; i += 1) sum += api.rng.normal();
          const z = (sum / TRADES) / (1 / Math.sqrt(TRADES));
          const win = 1 - Phi(z) <= L5_A;
          if (win) k += 1;
          last.push({ z, win });
        }
        perRound[k] += 1;
        rounds += 1;
        winners += k;
        if (k > 0) withWinner += 1;
      }
      draw();
      if (rounds >= TARGET) api.done();
    }

    function draw() {
      clear(top);
      const chart = SL.Chart(top, { x: [0.3, 20.7], y: [-3.5, 3.5], height: 170, xLabel: L('Strategie', 'Strategy'), integerX: true, xTicks: [1, 5, 10, 15, 20] })
        .hline(0, { cls: 'c-muted' })
        .hline(L5_Z05, { cls: 'c-bad' });
      last.forEach((d, i) => {
        const y = Math.max(-3.4, Math.min(3.4, d.z));
        chart.marks([i + 1], { cls: d.win ? 'c-bad' : 'c-emp', lo: 0, hi: y }).dots([[i + 1, y]], { cls: d.win ? 'c-bad' : 'c-emp', r: 4 });
      });
      clear(bottom);
      const shown = 6;
      const bars = [];
      const theory = [];
      for (let k = 0; k < shown; k += 1) {
        const count = k < shown - 1 ? perRound[k] : perRound.slice(k).reduce((a, b) => a + b, 0);
        bars.push({ x: k, y: rounds ? count / rounds : 0 });
        theory.push([k, k < shown - 1 ? S.binomialPmf(k, L5_M, L5_A) : upper(L5_M, L5_A, k)]);
      }
      SL.Chart(bottom, { x: [-0.6, shown - 0.4], y: [0, 0.5], height: 150, xLabel: L('Gewinner in einer Runde (5 = 5 oder mehr)', 'Winners in a round (5 = 5 or more)'), integerX: true, xTicks: [0, 1, 2, 3, 4, 5], yFormat: (v) => pct(v, 0) })
        .bars(bars, { cls: 'c-emp', width: 0.7 })
        .dots(theory, { cls: 'c-theory', r: 4 });
      stats.textContent = rounds
        ? L(int(rounds) + ' Runden; mit mindestens einem Gewinner: ' + int(withWinner) + ' (' + pct(withWinner / rounds, 1) + '); Gewinner pro Runde im Mittel: ' + num(winners / rounds, 2),
          int(rounds) + ' rounds; with at least one winner: ' + int(withWinner) + ' (' + pct(withWinner / rounds, 1) + '); winners per round on average: ' + num(winners / rounds, 2))
        : L('Noch keine Runde.', 'No rounds yet.');
      setGoal(goal, rounds, TARGET, 'Runden', 'rounds');
    }
    draw();
  }

  // P(at least one false alarm) among m independent tests at 5 %, without correction and with Bonferroni.
  function fwerExplorer(el) {
    let m = L5_M;
    const plain = (k) => 1 - Math.pow(1 - L5_A, k);
    const bonf = (k) => 1 - Math.pow(1 - L5_A / k, k);
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats', 'aria-live': 'polite' });
    const slider = SL.ui.slider({ label: L('Anzahl Tests m', 'Number of tests m'), min: 1, max: 100, step: 1, value: m, format: String, onInput: (v) => { m = v; draw(); } });
    el.append(h('div', { class: 'controls' }, slider.el), box,
      SL.ui.legend([{ cls: 'c-bad', label: L('ohne Korrektur: je 0,05', 'uncorrected: 0.05 each') }, { cls: 'c-alt', label: L('Bonferroni: je 0,05/m', 'Bonferroni: 0.05/m each') }]),
      stats);

    function draw() {
      const a = [];
      const b = [];
      for (let k = 1; k <= 100; k += 1) {
        a.push([k, plain(k)]);
        b.push([k, bonf(k)]);
      }
      clear(box);
      SL.Chart(box, { x: [0, 100], y: [0, 1], height: 190, xLabel: L('Anzahl Tests m', 'Number of tests m'), yFormat: (v) => pct(v, 0) })
        .hline(L5_A, { cls: 'c-muted', label: pct(L5_A, 0) })
        .line(a, { cls: 'c-bad' })
        .line(b, { cls: 'c-alt' })
        .vline(m, { cls: 'c-muted' })
        .dots([[m, plain(m)]], { cls: 'c-bad', r: 4.5 })
        .dots([[m, bonf(m)]], { cls: 'c-alt', r: 4.5 });
      stats.textContent = L('m = ' + m + ': P(mindestens ein Fehlalarm) ohne Korrektur ' + pct(plain(m), 1) + '; mit Bonferroni ' + pct(bonf(m), 1),
        'm = ' + m + ': P(at least one false alarm) uncorrected ' + pct(plain(m), 1) + '; with Bonferroni ' + pct(bonf(m), 1));
    }
    draw();
  }

  SL.registerCardLesson({
    id: 'm2-viele-tests',
    area: AREA,
    level: 2,
    order: 5,
    title: L('Viele Tests, viele Zufallstreffer', 'Many tests, many lucky hits'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Dein Team testet 20 neue Quotierregeln im Backtest. Keine davon bringt wirklich etwas – aber das weiß niemand. Eine Regel gilt als „Gewinner“, wenn ihr p-Wert höchstens 0,05 ist. Wie viele „Gewinner“ erwartest du?</p>',
          '<p>Your team backtests 20 new quoting rules. None of them really earns anything – but nobody knows that. A rule counts as a “winner” if its p-value is at most 0.05. How many “winners” do you expect?</p>'),
        options: [
          { value: 'none', label: L('Keinen – ohne echten Vorteil ist nichts signifikant', 'None – without a real edge nothing is significant'), why: L('Jeder Test schlägt mit 5 % Wahrscheinlichkeit falschen Alarm (Lektion 3). Bei 20 Tests sammelt sich das.', 'Each test raises a false alarm with probability 5% (lesson 3). Over 20 tests that adds up.') },
          { value: 'one', label: L('Etwa einen', 'About one'), why: L('Gutes Gespür. Gleich rechnest du nach – und siehst, wie oft es sogar mehrere sind.', 'Good instinct. You will check it shortly – and see how often there are even several.') },
          { value: 'half', label: L('Etwa die Hälfte', 'About half'), why: L('So viele werden es nicht: Ohne Vorteil ist ein p-Wert unter 0,05 selten – aber eben nicht unmöglich.', 'Not that many: without an edge a p-value below 0.05 is rare – but not impossible.') }
        ],
        explain: L('<p>Gleich rechnest und simulierst du es. Die Antwort erklärt, warum so viele Entdeckungen aus Backtests im echten Handel verschwinden.</p>',
          '<p>You will calculate and simulate it shortly. The answer explains why so many discoveries from backtests vanish in live trading.</p>')
      },
      {
        type: 'number',
        body: L(T`<p>Eine Regel ohne Vorteil wird mit Wahrscheinlichkeit 0,05 trotzdem signifikant – ein Fehler 1. Art. Wie viele der 20 nutzlosen Regeln werden im Mittel signifikant?</p>`,
          T`<p>A rule without an edge still becomes significant with probability 0.05 – a type I error. How many of the 20 useless rules become significant on average?</p>`),
        answer: L5_EXPECT,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: L5_A, message: L('Das ist die Wahrscheinlichkeit für eine einzelne Regel. Gefragt ist die mittlere Anzahl unter 20.', 'That is the probability for a single rule. The question asks for the average number among 20.') },
          { value: L5_M, message: L('Das sind alle Regeln. Signifikant wird im Mittel nur ein kleiner Teil.', 'That is all the rules. On average only a small part becomes significant.') }
        ],
        explain: L(T`<p>\(20 \cdot 0{,}05 = ${tex(L5_EXPECT)}\) (Linearität des Erwartungswerts, Wahrscheinlichkeit 4). Ein „Gewinner“ ist also allein durch Zufall zu erwarten – und er sieht genauso überzeugend aus wie ein echter.</p>`,
          T`<p>\(20 \cdot 0.05 = ${tex(L5_EXPECT)}\) (linearity of expectation, Probability 4). So one “winner” is expected by chance alone – and it looks just as convincing as a real one.</p>`)
      },
      {
        type: 'sim',
        body: L(T`<p>Im Labor hat keine Strategie einen Vorteil: Gewinne pro Trade sind zufällig, im Mittel 0, mit Standardabweichung 1 Tick. Eine Runde testet 20 Strategien mit je 100 Trades. „Gewinner“ ist, wer einseitig p ≤ 0,05 erreicht – ein roter Punkt über der Linie. Spiele mindestens 100 Runden.</p>`,
          T`<p>In the lab no strategy has an edge: profits per trade are random, 0 on average, with a standard deviation of 1 tick. A round tests 20 strategies with 100 trades each. A “winner” is one that reaches a one-sided p ≤ 0.05 – a red dot above the line. Play at least 100 rounds.</p>`),
        widget: strategyLab,
        explain: L('<p>In den meisten Runden gibt es mindestens einen „Gewinner“, manchmal zwei oder drei. Jeder davon ist reiner Zufall.</p>',
          '<p>Most rounds have at least one “winner”, sometimes two or three. Every one of them is pure chance.</p>')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Simulation: Runden zu je 20 Strategien ohne Vorteil; „Gewinner“ heißt einseitig p ≤ 0,05; gezählt wurde der Anteil der Runden mit mindestens einem Gewinner.',
          'Simulation: rounds of 20 strategies without an edge each; a “winner” means a one-sided p ≤ 0.05; the share of rounds with at least one winner was counted.'),
        body: L('<p>In welchem Anteil der Runden gab es mindestens einen „Gewinner“?</p>', '<p>In what share of the rounds was there at least one “winner”?</p>'),
        options: [
          { value: 'five', label: L('In etwa 5 % der Runden', 'In about 5% of rounds'), why: L('5 % ist die Fehlalarm-Rate eines einzelnen Tests. Mit 20 Tests pro Runde sammeln sich die Chancen.', '5% is the false-alarm rate of a single test. With 20 tests per round the chances add up.') },
          { value: 'third', label: L('In etwa einem Drittel der Runden', 'In about a third of rounds'), why: L('Schau auf den Anteil unter dem Bild: Runden mit Gewinner sind häufiger als Runden ohne.', 'Look at the share below the chart: rounds with a winner are more common than rounds without.') },
          { value: 'two-thirds', label: L('In etwa zwei Dritteln der Runden', 'In about two thirds of rounds') }
        ],
        answer: 'two-thirds',
        explain: L(`<p>Genau gerechnet sind es ${pct(L5_FWER, 1)} – das rechnest du gleich selbst nach. Mit 20 Tests ist ein Zufallstreffer also eher die Regel als die Ausnahme.</p>`,
          `<p>Computed exactly, it is ${pct(L5_FWER, 1)} – you will work it out yourself in a moment. With 20 tests a lucky hit is the rule rather than the exception.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Rechne nach: 20 unabhängige Tests von Regeln ohne Vorteil, jeder schlägt mit Wahrscheinlichkeit 0,05 falschen Alarm. Wie wahrscheinlich ist <strong>mindestens ein</strong> falscher Alarm?</p>',
          '<p>Work it out: 20 independent tests of rules without an edge, each raising a false alarm with probability 0.05. How likely is <strong>at least one</strong> false alarm?</p>'),
        answer: L5_FWER,
        mistakes: [
          { value: L5_EXPECT, message: L('Die 20 Wahrscheinlichkeiten zu addieren zählt Runden mit mehreren Fehlalarmen mehrfach – bei 21 Tests käme mehr als 1 heraus.', 'Adding the 20 probabilities counts rounds with several false alarms more than once – with 21 tests you would get more than 1.') },
          { value: L5_NONE, message: L('Das ist die Wahrscheinlichkeit für keinen einzigen Fehlalarm, das Gegenereignis.', 'That is the probability of no false alarm at all, the complement.') },
          { value: L5_A, message: L('Das gilt für einen einzelnen Test.', 'That holds for a single test.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich bleibt eine einzelne nutzlose Regel unauffällig, also nicht signifikant?</p>', '<p>How likely is a single useless rule to stay inconspicuous, that is not significant?</p>'),
          options: [
            { value: 0.95, label: L('0,95', '0.95') },
            { value: 0.05, label: L('0,05', '0.05'), why: L('Das ist die Wahrscheinlichkeit eines Fehlalarms.', 'That is the probability of a false alarm.') },
            { value: 0.5, label: L('0,5', '0.5'), why: L('Ohne Vorteil ist ein signifikantes Ergebnis selten, nicht halb so häufig wie alle.', 'Without an edge a significant result is rare, not one in two.') }
          ],
          answer: 0.95,
          explain: L(T`Genau. Alle 20 unauffällig, bei unabhängigen Tests: \(0{,}95^{20}\).`, T`Exactly. All 20 inconspicuous, with independent tests: \(0.95^{20}\).`)
        },
        explain: L(T`<p>\(P(\text{kein Fehlalarm}) = 0{,}95^{20} \approx ${tex(L5_NONE, 3)}\), also \[P(\text{mindestens ein Fehlalarm}) = 1 - 0{,}95^{20} \approx ${tex(L5_FWER, 3)}.\] Allgemein bei m unabhängigen Tests zum Niveau \(\alpha\): \(1 - (1 - \alpha)^m\).</p>`,
          T`<p>\(P(\text{no false alarm}) = 0.95^{20} \approx ${tex(L5_NONE, 3)}\), so \[P(\text{at least one false alarm}) = 1 - 0.95^{20} \approx ${tex(L5_FWER, 3)}.\] In general, with m independent tests at level \(\alpha\): \(1 - (1 - \alpha)^m\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Kollege hat 20 Quotierregeln mit z-Tests geprüft und zeigt dir nur die beste: p = 0,03. Wie beeindruckt solltest du sein?</p>',
          '<p>A colleague has checked 20 quoting rules with z-tests and shows you only the best: p = 0.03. How impressed should you be?</p>'),
        options: [
          { value: 'very', label: L('Sehr: p = 0,03 liegt unter 0,05', 'Very: p = 0.03 is below 0.05'), why: L(`Für eine einzelne, vorher festgelegte Regel wäre das ein Indiz. Hier ist die beste von 20 ausgesucht – und schon unter 20 nutzlosen Regeln erreicht die beste in ${pct(L5_BEST, 0)} der Fälle p ≤ 0,03.`, `For a single rule fixed in advance this would be evidence. Here the best of 20 has been picked – and even among 20 useless rules the best reaches p ≤ 0.03 in ${pct(L5_BEST, 0)} of cases.`) },
          { value: 'little', label: L('Wenig: Unter 20 nutzlosen Regeln hat die beste oft p ≤ 0,03', 'Little: among 20 useless rules the best often has p ≤ 0.03') },
          { value: 'prob', label: L('Die Regel ist mit 97 % Wahrscheinlichkeit echt', 'The rule is real with probability 97%'), why: L('Der p-Wert ist keine Wahrscheinlichkeit für eine Hypothese (Lektion 2).', 'The p-value is not a probability of a hypothesis (lesson 2).') }
        ],
        answer: 'little',
        scaffold: {
          body: L('<p>Eine einzelne nutzlose Regel, geprüft mit einem z-Test: Wie wahrscheinlich ist ihr p-Wert höchstens 0,03?</p>', '<p>A single useless rule, checked with a z-test: how likely is its p-value to be at most 0.03?</p>'),
          options: [
            { value: 0.03, label: L('0,03', '0.03') },
            { value: 0.97, label: L('0,97', '0.97'), why: L('Das ist die Wahrscheinlichkeit für p > 0,03.', 'That is the probability of p > 0.03.') },
            { value: 0.5, label: L('0,5', '0.5'), why: L('So kleine p-Werte sind unter H0 selten.', 'p-values this small are rare under H0.') }
          ],
          answer: 0.03,
          explain: L('Genau: Unter H0 ist P(p ≤ 0,03) = 0,03 – so wie die Schwelle 0,05 genau α = 0,05 ergibt.', 'Exactly: under H0, P(p ≤ 0.03) = 0.03 – just as the threshold 0.05 gives exactly α = 0.05.')
        },
        explain: L(T`<p>Dass <em>mindestens eine</em> von 20 unabhängigen nutzlosen Regeln p ≤ 0,03 erreicht, hat die Wahrscheinlichkeit \(1 - 0{,}97^{20} \approx ${tex(L5_BEST, 2)}\). Der p-Wert der besten von 20 ist kein ehrlicher p-Wert mehr: Er verschweigt die 19 anderen Versuche.</p>`,
          T`<p>The probability that <em>at least one</em> of 20 independent useless rules reaches p ≤ 0.03 is \(1 - 0.97^{20} \approx ${tex(L5_BEST, 2)}\). The p-value of the best of 20 is no longer an honest p-value: it hides the 19 other attempts.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Ein Ausweg: Teste jede der m Regeln zum strengeren Niveau \(\alpha/m\). Nach dem Additionssatz (Wahrscheinlichkeit 1) ist die Wahrscheinlichkeit, dass mindestens eine falsch anschlägt, höchstens die Summe der Einzelwahrscheinlichkeiten: \(m \cdot \alpha/m = \alpha\). Welche Schwelle für den p-Wert jeder Regel gilt bei \(m = 20\) und \(\alpha = 0{,}05\)?</p>`,
          T`<p>One way out: test each of the m rules at the stricter level \(\alpha/m\). By the addition rule (Probability 1), the probability that at least one raises a false alarm is at most the sum of the single probabilities: \(m \cdot \alpha/m = \alpha\). What threshold for the p-value of each rule applies with \(m = 20\) and \(\alpha = 0.05\)?</p>`),
        answer: L5_BONF,
        mistakes: [
          { value: L5_A * L5_M, message: L('Geteilt, nicht multipliziert: Jeder Test wird strenger.', 'Divided, not multiplied: each test becomes stricter.') },
          { value: L5_A, message: L('Das ist die Schwelle ohne Korrektur.', 'That is the threshold without correction.') }
        ],
        explain: L(T`<p>\(0{,}05/20 = ${tex(L5_BONF)}\). Diese Regel heißt <strong>Bonferroni-Korrektur</strong>. Sie braucht keine Unabhängigkeit, denn die Schranke \(P(A_1 \cup \dots \cup A_m) \le P(A_1) + \dots + P(A_m)\) gilt immer.</p>`,
          T`<p>\(0.05/20 = ${tex(L5_BONF)}\). This rule is called the <strong>Bonferroni correction</strong>. It needs no independence, because the bound \(P(A_1 \cup \dots \cup A_m) \le P(A_1) + \dots + P(A_m)\) always holds.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Rot: die Wahrscheinlichkeit für mindestens einen Fehlalarm bei m unabhängigen Tests zu je 5 %. Grün: dasselbe mit Bonferroni, also je 0,05/m. Verschiebe m. Was passiert, wenn m wächst?</p>',
          '<p>Red: the probability of at least one false alarm with m independent tests at 5% each. Green: the same with Bonferroni, that is 0.05/m each. Move m. What happens as m grows?</p>'),
        widget: fwerExplorer,
        options: [
          { value: 'apart', label: L('Ohne Korrektur steigt sie gegen 100 %, mit Bonferroni bleibt sie knapp unter 5 %', 'Uncorrected it rises towards 100%; with Bonferroni it stays just below 5%') },
          { value: 'flat', label: L('Beide bleiben bei 5 %, weil jeder Test 5 % hat', 'Both stay at 5%, because each test has 5%'), why: L(`Jeder einzelne Test hat 5 % – aber die Chancen sammeln sich: Bei 20 Tests sind es schon ${pct(L5_FWER, 0)}.`, `Each single test has 5% – but the chances accumulate: with 20 tests it is already ${pct(L5_FWER, 0)}.`) },
          { value: 'both', label: L('Auch mit Bonferroni steigt sie gegen 100 %', 'With Bonferroni it also rises towards 100%'), why: L('Schau auf die grüne Kurve: Sie bleibt flach, weil jeder Test mit wachsendem m strenger wird.', 'Look at the green curve: it stays flat, because each test becomes stricter as m grows.') }
        ],
        answer: 'apart',
        explain: L(T`<p>Bei m = 20: ohne Korrektur ${pct(L5_FWER, 1)}, mit Bonferroni \(1 - (1 - ${tex(L5_BONF)})^{20} \approx ${tex(L5_BONF_FWER, 4)}\) – knapp unter der Schranke 0,05. Bei unabhängigen Tests ist Bonferroni also sogar etwas vorsichtiger als nötig.</p>`,
          T`<p>At m = 20: uncorrected ${pct(L5_FWER, 1)}, with Bonferroni \(1 - (1 - ${tex(L5_BONF)})^{20} \approx ${tex(L5_BONF_FWER, 4)}\) – just below the bound 0.05. With independent tests, then, Bonferroni is even slightly more cautious than necessary.</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Mit Bonferroni bei 20 Regeln muss eine Regel statt einseitig \(z \ge ${tex(L5_Z05, 2)}\) (p ≤ 0,05) nun \(z \ge ${tex(L5_ZB, 2)}\) (p ≤ ${num(L5_BONF, 4)}) schaffen. Was kostet das?</p>`,
          T`<p>With Bonferroni for 20 rules, a rule now has to reach \(z \ge ${tex(L5_ZB, 2)}\) (p ≤ ${num(L5_BONF, 4)}) instead of the one-sided \(z \ge ${tex(L5_Z05, 2)}\) (p ≤ 0.05). What does that cost?</p>`),
        options: [
          { value: 'power', label: L('Power: Echte, aber kleine Vorteile werden öfter übersehen – außer du sammelst mehr Daten', 'Power: real but small edges are missed more often – unless you collect more data') },
          { value: 'nothing', label: L('Nichts – echte Regeln haben ohnehin große z-Werte', 'Nothing – real rules have large z-values anyway'), why: L('Kleine echte Vorteile haben oft z-Werte um 2 bis 3; viele davon scheitern an der höheren Schwelle.', 'Small real edges often have z-values around 2 to 3; many of them fail at the higher threshold.') },
          { value: 'alarms', label: L('Mehr Fehlalarme', 'More false alarms'), why: L('Umgekehrt: Die strengere Schwelle senkt die Fehlalarme. Dafür steigen die Fehler 2. Art.', 'The other way round: the stricter threshold lowers the false alarms. In return, type II errors rise.') }
        ],
        answer: 'power',
        explain: L(T`<p>Liegt der z-Wert einer echten Regel ungefähr normalverteilt um ${num(L5_SHIFT, 1)} (Standardabweichung 1), erkennt der Test sie ohne Korrektur mit Power \(1 - \Phi(${tex(L5_Z05, 2)} - ${tex(L5_SHIFT)}) \approx ${tex(L5_POW_A, 2)}\), mit Bonferroni nur mit \(1 - \Phi(${tex(L5_ZB, 2)} - ${tex(L5_SHIFT)}) \approx ${tex(L5_POW_B, 2)}\). Weniger Fehler 1. Art kosten mehr Fehler 2. Art (Lektion 3) – darum lohnt es sich, wenige, gut begründete Regeln zu testen.</p>`,
          T`<p>If the z-value of a real rule is roughly normal around ${num(L5_SHIFT, 1)} (standard deviation 1), the test detects it uncorrected with power \(1 - \Phi(${tex(L5_Z05, 2)} - ${tex(L5_SHIFT)}) \approx ${tex(L5_POW_A, 2)}\), with Bonferroni only with \(1 - \Phi(${tex(L5_ZB, 2)} - ${tex(L5_SHIFT)}) \approx ${tex(L5_POW_B, 2)}\). Fewer type I errors cost more type II errors (lesson 3) – which is why it pays to test a few well-founded rules.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Ein Kollege backtestet eine Quotierregel. Er probiert 4 Rückblickfenster, 5 Spread-Einstellungen und 3 Tageszeit-Filter durch und berichtet die beste Kombination: p = 0,01. Was ist das Problem?</p>',
          '<p>A colleague backtests a quoting rule. He tries 4 lookback windows, 5 spread settings and 3 time-of-day filters and reports the best combination: p = 0.01. What is the problem?</p>'),
        options: [
          { value: 'hidden', label: L(`Er hat 4 · 5 · 3 = ${L5_VARIANTS} Varianten getestet und zeigt nur die beste: Ihr p-Wert sagt kaum etwas`, `He tested 4 · 5 · 3 = ${L5_VARIANTS} variants and shows only the best: its p-value says very little`) },
          { value: 'fine', label: L('Keins: p = 0,01 liegt deutlich unter 0,05', 'None: p = 0.01 is well below 0.05'), why: L(`Wären die ${L5_VARIANTS} Varianten unabhängig, hätte selbst ohne jeden Vorteil mit ${pct(L5_HACK, 0)} Wahrscheinlichkeit mindestens eine p ≤ 0,01.`, `If the ${L5_VARIANTS} variants were independent, at least one would reach p ≤ 0.01 with probability ${pct(L5_HACK, 0)}, even without any edge.`) },
          { value: 'power', label: L('Der Test hat zu wenig Power', 'The test has too little power'), why: L('Power betrifft übersehene echte Effekte. Hier droht das Gegenteil: ein Fehlalarm.', 'Power concerns missed real effects. Here the danger is the opposite: a false alarm.') }
        ],
        answer: 'hidden',
        explain: L(T`<p>Varianten durchzuprobieren, bis etwas signifikant wird, heißt <strong>p-Hacking</strong>. Weil sich ähnliche Varianten gleichen, ist die Chance auf einen Zufallstreffer kleiner als ${pct(L5_HACK, 0)} – meist aber deutlich größer als 1 %. Der Backtest ist <strong>überangepasst</strong>: Er passt zum Rauschen genau dieser Daten. Abhilfe: alle Varianten zählen (Bonferroni: \(0{,}05/${L5_VARIANTS} \approx ${tex(L5_HACK_CUT, 5)}\)) und die Siegerin auf frischen Daten prüfen (Märkte 4).</p>`,
          T`<p>Trying variants until something becomes significant is called <strong>p-hacking</strong>. Because similar variants resemble each other, the chance of a lucky hit is smaller than ${pct(L5_HACK, 0)} – but usually still well above 1%. The backtest is <strong>overfitted</strong>: it fits the noise of exactly these data. The remedy: count every variant (Bonferroni: \(0.05/${L5_VARIANTS} \approx ${tex(L5_HACK_CUT, 5)}\)) and check the winner on fresh data (Markets 4).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein Desk prüft jeden Monat 50 Signale, von denen keines etwas taugt, jedes unabhängig zum Niveau 1 %. Wie wahrscheinlich meldet in einem Monat mindestens ein Signal einen „Erfolg“?</p>',
          '<p>Every month a desk checks 50 signals, none of which is any good, each independently at the 1% level. How likely is at least one signal to report a “success” in a month?</p>'),
        answer: L5_NH,
        mistakes: [
          { value: round6(L5_NH_M * L5_NH_A), message: L('Die Wahrscheinlichkeiten zu addieren zählt Monate mit mehreren Treffern mehrfach.', 'Adding the probabilities counts months with several hits more than once.') },
          { value: L5_NH_NONE, message: L('Das ist die Wahrscheinlichkeit für keinen einzigen Treffer.', 'That is the probability of no hit at all.') },
          { value: L5_NH_A, message: L('Das gilt für ein einzelnes Signal.', 'That holds for a single signal.') }
        ],
        explain: L(T`<p>\(1 - 0{,}99^{50} \approx ${tex(L5_NH, 3)}\): In fast vier von zehn Monaten gibt es einen Zufallsfund. Mit Bonferroni würde jedes Signal zum Niveau \(0{,}01/50 = ${tex(L5_NH_A / L5_NH_M)}\) getestet.</p>`,
          T`<p>\(1 - 0.99^{50} \approx ${tex(L5_NH, 3)}\): almost four months in ten bring a lucky find. With Bonferroni each signal would be tested at the level \(0.01/50 = ${tex(L5_NH_A / L5_NH_M)}\).</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L(T`<p>Du hast im letzten Jahr 30 Quotierregeln getestet. Die beste brachte über 400 Trades im Mittel +0,125 Ticks pro Trade bei \(s = 1\) Tick: \(z = 2{,}5\), einseitiger p-Wert \(1 - \Phi(2{,}5) \approx ${tex(L5_MM_P)}\). Führst du sie ein?</p>`,
          T`<p>Over the last year you tested 30 quoting rules. The best earned +0.125 ticks per trade on average over 400 trades, with \(s = 1\) tick: \(z = 2.5\), one-sided p-value \(1 - \Phi(2.5) \approx ${tex(L5_MM_P)}\). Do you adopt it?</p>`),
        options: [
          { value: 'adopt', label: L(`Ja: p ≈ ${num(L5_MM_P, 4)} liegt weit unter 0,05`, `Yes: p ≈ ${num(L5_MM_P, 4)} is far below 0.05`), why: L('Für eine einzelne, vorab gewählte Regel stimmt das. Sie ist aber die beste von 30.', 'For a single rule chosen in advance, that is true. But it is the best of 30.') },
          { value: 'fresh', label: L(`Noch nicht: Nach Bonferroni gilt die Schwelle 0,05/30 ≈ ${num(L5_MM_CUT, 4)} – erst auf frischen Trades bestätigen`, `Not yet: after Bonferroni the threshold is 0.05/30 ≈ ${num(L5_MM_CUT, 4)} – confirm it on fresh trades first`) },
          { value: 'never', label: L('Nein: Sie ist nachweislich nur Glück', 'No: it is provably just luck'), why: L('Auch das zeigen die Daten nicht. Nicht signifikant nach der Korrektur heißt nicht „kein Vorteil“ (Lektion 2).', 'The data do not show that either. Not significant after the correction does not mean “no edge” (lesson 2).') }
        ],
        answer: 'fresh',
        explain: L(T`<p>Bonferroni-Schwelle \(0{,}05/30 \approx ${tex(L5_MM_CUT, 5)}\); der p-Wert \(${tex(L5_MM_P)}\) liegt darüber. Die Regel ist ein Kandidat, kein Beweis. Teste sie auf neuen Trades, die bei der Auswahl keine Rolle spielten: Dort ist sie eine einzelne, vorab festgelegte Regel, und das Niveau 5 % gilt wieder.</p>`,
          T`<p>Bonferroni threshold \(0.05/30 \approx ${tex(L5_MM_CUT, 5)}\); the p-value \(${tex(L5_MM_P)}\) lies above it. The rule is a candidate, not proof. Test it on new trades that played no part in the selection: there it is a single rule fixed in advance, and the 5% level applies again.</p>`)
      }
    ]
  });

  // =====================================================================
  // Practice tasks (difficulty 1–3)
  // =====================================================================

  // Draws until a condition holds; the fallback keeps every seed sensible.
  function until(draw, ok, fallback) {
    for (let i = 0; i < 200; i += 1) {
      const x = draw();
      if (ok(x)) return x;
    }
    return fallback;
  }

  // A standard error s/√n with at most four decimals, so that it can be written out exactly.
  const cleanSE = (rng) => until(() => {
    const n = rng.pick([100, 400, 900, 1600, 2500]);
    const s = rng.pick([0.5, 1, 1.5, 2, 3]);
    return { n, s, root: Math.round(Math.sqrt(n)), se: round6(s / Math.sqrt(n)) };
  }, (x) => Math.abs(x.se * 1e4 - Math.round(x.se * 1e4)) < 1e-6, { n: 400, s: 1, root: 20, se: 0.05 });

  const TICKS = L('Ticks', 'ticks');
  // The unit after a standard deviation in the text: 1 tick, otherwise ticks.
  const tickDe = (x) => (x === 1 ? 'Tick' : 'Ticks');
  const tickEn = (x) => (x === 1 ? 'tick' : 'ticks');

  // Difficulty 1

  function zCountTask(rng) {
    const kind = rng.pick(['coin', 'orders', 'die']);
    const die = kind === 'die';
    const n = die ? rng.pick([180, 720, 1620]) : rng.pick([100, 400, 900, 1600, 2500]);
    const mean = die ? n / 6 : n / 2;
    // n · p · (1 − p) is a perfect square for these n: 25, 100, 225, 400 or 625.
    const sd = Math.round(Math.sqrt(die ? n * 5 / 36 : n / 4));
    const z = rng.pick([1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4, 2.6, 2.8, 3]) * (die || rng.bernoulli(0.7) ? 1 : -1);
    const d = Math.round(z * sd);
    const k = mean + d;
    const ans = round6(d / sd);
    const pTex = die ? T`\tfrac16` : tex(0.5);
    const qTex = die ? T`\tfrac56` : tex(0.5);
    const prompt = {
      coin: L(T`<p>Eine Münze wird ${int(n)}-mal geworfen und zeigt ${int(k)}-mal Kopf. \(H_0\): Die Münze ist fair. Wie groß ist der z-Wert der Anzahl Kopf?</p>`,
        T`<p>A coin is tossed ${int(n)} times and shows ${int(k)} heads. \(H_0\): the coin is fair. What is the z-value of the number of heads?</p>`),
      orders: L(T`<p>Von ${int(n)} Marktorders sind ${int(k)} Käufe. \(H_0\): Jede Order ist unabhängig mit Wahrscheinlichkeit ½ ein Kauf. Wie groß ist der z-Wert der Anzahl Käufe?</p>`,
        T`<p>Of ${int(n)} market orders, ${int(k)} are buys. \(H_0\): each order is independently a buy with probability ½. What is the z-value of the number of buys?</p>`),
      die: L(T`<p>Ein Würfel wird ${int(n)}-mal geworfen und zeigt ${int(k)} Sechsen. \(H_0\): Der Würfel ist fair. Wie groß ist der z-Wert der Anzahl Sechsen?</p>`,
        T`<p>A die is rolled ${int(n)} times and shows ${int(k)} sixes. \(H_0\): the die is fair. What is the z-value of the number of sixes?</p>`)
    }[kind];
    return {
      prompt,
      answer: ans,
      percentHint: false,
      hints: [L(T`Unter \(H_0\): Erwartungswert \(np\), Standardabweichung \(\sqrt{np(1-p)}\); dann \(z = (k - np)/\sqrt{np(1-p)}\).`, T`Under \(H_0\): expected value \(np\), standard deviation \(\sqrt{np(1-p)}\); then \(z = (k - np)/\sqrt{np(1-p)}\).`)],
      solution: L(T`Erwartungswert \(${n} \cdot ${pTex} = ${mean}\), Standardabweichung \(\sqrt{${n} \cdot ${pTex} \cdot ${qTex}} = ${sd}\). Also \(z = \tfrac{${k} - ${mean}}{${sd}} = ${tex(ans)}\).`,
        T`Expected value \(${n} \cdot ${pTex} = ${mean}\), standard deviation \(\sqrt{${n} \cdot ${pTex} \cdot ${qTex}} = ${sd}\). So \(z = \tfrac{${k} - ${mean}}{${sd}} = ${tex(ans)}\).`),
      mistakes: distinct(ans, [
        { value: d, message: L('Das ist der Abstand zum Erwartungswert. Teile ihn durch die Standardabweichung.', 'That is the distance from the expected value. Divide it by the standard deviation.') },
        { value: round6(d / (sd * sd)), message: L('Du hast durch die Varianz geteilt. Die Standardabweichung ist ihre Wurzel.', 'You divided by the variance. The standard deviation is its square root.') },
        die
          ? { value: round6(d / Math.sqrt(n / 4)), message: L('Bei einem Würfel ist die Wahrscheinlichkeit einer Sechs 1/6, nicht 1/2.', 'For a die, the probability of a six is 1/6, not 1/2.') }
          : { value: round6(d / Math.sqrt(n)), message: L(T`Unter die Wurzel gehört \(n \cdot p(1-p) = n/4\), nicht \(n\).`, T`\(n \cdot p(1-p) = n/4\) belongs under the root, not \(n\).`) }
      ])
    };
  }

  function zMeanTask(rng) {
    const c = until(() => {
      const n = rng.pick([100, 144, 225, 400, 625, 900, 1600, 2500]);
      const s = rng.pick([0.5, 0.8, 1, 1.2, 1.5, 2, 2.5, 3]);
      const target = rng.pick([0.8, 1.2, 1.5, 1.8, 2.2, 2.5, 2.8, 3.2]);
      const mean = Math.round(target * s / Math.sqrt(n) * 1000) / 1000;
      return { n, s, root: Math.round(Math.sqrt(n)), mean };
    }, (x) => x.mean >= 0.005 && ![x.s, x.mean].some((v) => SL.ui.isCorrect(v, { answer: x.mean * x.root / x.s })), // z must not repeat s
    { n: 400, s: 1, root: 20, mean: 0.1 });
    const loss = rng.bernoulli(0.25);
    const xbar = loss ? -c.mean : c.mean;
    const se = c.s / c.root;
    const ans = round6(xbar * c.root / c.s);
    return {
      prompt: loss
        ? L(T`<p>Ein Desk verliert über ${int(c.n)} unabhängige Trades im Mittel ${num(c.mean, 6)} Ticks pro Trade, bei \(s = ${tex(c.s)}\) ${tickDe(c.s)}. Wie groß ist der z-Wert für \(H_0: \mu = 0\)?</p>`,
          T`<p>A desk loses ${num(c.mean, 6)} ticks per trade on average over ${int(c.n)} independent trades, with \(s = ${tex(c.s)}\) ${tickEn(c.s)}. What is the z-value for \(H_0: \mu = 0\)?</p>`)
        : L(T`<p>Eine Quotierregel bringt über ${int(c.n)} unabhängige Trades im Mittel ${num(c.mean, 6)} Ticks pro Trade, bei \(s = ${tex(c.s)}\) ${tickDe(c.s)}. Wie groß ist der z-Wert für \(H_0: \mu = 0\)?</p>`,
          T`<p>A quoting rule earns ${num(c.mean, 6)} ticks per trade on average over ${int(c.n)} independent trades, with \(s = ${tex(c.s)}\) ${tickEn(c.s)}. What is the z-value for \(H_0: \mu = 0\)?</p>`),
      answer: ans,
      percentHint: false,
      hints: [L(T`\(z = \bar x/(s/\sqrt n)\); ein Verlust ergibt einen negativen z-Wert.`, T`\(z = \bar x/(s/\sqrt n)\); a loss gives a negative z-value.`)],
      solution: L(T`Standardfehler \(${tex(c.s)}/\sqrt{${c.n}} = ${tex(c.s)}/${c.root} \approx ${tex(se, 4)}\), also \(z = \tfrac{${tex(xbar)} \cdot ${c.root}}{${tex(c.s)}} \approx ${tex(ans, 3)}\).`,
        T`Standard error \(${tex(c.s)}/\sqrt{${c.n}} = ${tex(c.s)}/${c.root} \approx ${tex(se, 4)}\), so \(z = \tfrac{${tex(xbar)} \cdot ${c.root}}{${tex(c.s)}} \approx ${tex(ans, 3)}\).`),
      mistakes: distinct(ans, [
        { value: round6(xbar / c.s), message: L('Du hast durch s geteilt. Der Durchschnitt schwankt mit dem Standardfehler s/√n.', 'You divided by s. The average varies with the standard error s/√n.') },
        { value: round6(xbar * c.n / c.s), message: L('Teile s durch √n, nicht durch n.', 'Divide s by √n, not by n.') },
        { value: -ans, message: L('Achte auf das Vorzeichen: z hat das Vorzeichen des Durchschnitts.', 'Watch the sign: z has the sign of the average.') }
      ])
    };
  }

  function expectedFalseTask(rng) {
    const alpha = rng.pick([0.01, 0.05, 0.1]);
    const m = rng.pick(alpha === 0.01 ? [50, 100, 200, 300] : alpha === 0.05 ? [10, 20, 40, 60, 100] : [10, 20, 30, 50]);
    const ans = round6(m * alpha);
    const atLeast = 1 - Math.pow(1 - alpha, m);
    return {
      prompt: L(`<p>Dein Team testet ${m} Signale, von denen keines einen echten Vorteil hat, jedes zum Niveau ${pct(alpha, 0)}. Wie viele davon werden im Mittel trotzdem signifikant?</p>`,
        `<p>Your team tests ${m} signals, none of which has a real edge, each at the ${pct(alpha, 0)} level. How many of them become significant on average all the same?</p>`),
      answer: ans,
      tol: Number.isInteger(ans) ? COUNT : undefined,
      percentHint: false,
      hints: [L('Jedes nutzlose Signal wird mit Wahrscheinlichkeit α signifikant; Erwartungswerte addieren sich.', 'Each useless signal becomes significant with probability α; expected values add up.')],
      solution: L(T`Linearität des Erwartungswerts: \(${m} \cdot ${tex(alpha)} = ${tex(ans)}\) falsche Treffer im Mittel.`,
        T`Linearity of expectation: \(${m} \cdot ${tex(alpha)} = ${tex(ans)}\) false hits on average.`),
      mistakes: distinct(ans, [
        { value: alpha, message: L('Das ist die Wahrscheinlichkeit für ein einzelnes Signal.', 'That is the probability for a single signal.') },
        { value: atLeast, message: L('Das ist die Wahrscheinlichkeit für mindestens einen Treffer. Gefragt ist die mittlere Anzahl.', 'That is the probability of at least one hit. The question asks for the average number.') },
        { value: round6(m * (1 - alpha)), message: L('Das sind die im Mittel nicht signifikanten Signale.', 'Those are the signals that are not significant on average.') }
      ])
    };
  }

  function errorTypeTask(rng) {
    const cases = [
      { answer: 'I', de: 'Eine Quotierregel ohne echten Vorteil liefert im Backtest p = 0,02, und du führst sie ein.', en: 'A quoting rule without a real edge gives p = 0.02 in the backtest, and you adopt it.' },
      { answer: 'I', de: 'Eine faire Münze zeigt in 100 Würfen 62-mal Kopf, und du erklärst sie für gezinkt.', en: 'A fair coin shows 62 heads in 100 tosses, and you declare it biased.' },
      { answer: 'II', de: 'Eine Quotierregel mit echtem Vorteil liefert im Backtest p = 0,3, und du verwirfst sie.', en: 'A quoting rule with a real edge gives p = 0.3 in the backtest, and you discard it.' },
      { answer: 'II', de: 'Informierte Händler kaufen seit Tagen etwas mehr als sonst; dein Test auf einseitigen Orderflow schlägt nicht an.', en: 'Informed traders have been buying slightly more than usual for days; your test for one-sided order flow does not fire.' },
      { answer: 'ok', de: 'Eine Quotierregel mit echtem Vorteil liefert im Backtest p = 0,001, und du führst sie ein.', en: 'A quoting rule with a real edge gives p = 0.001 in the backtest, and you adopt it.' },
      { answer: 'ok', de: 'Ein fairer Würfel zeigt in 600 Würfen 104 Sechsen, und du behältst die Annahme „fair“ bei.', en: 'A fair die shows 104 sixes in 600 rolls, and you keep the assumption “fair”.' }
    ];
    const c = rng.pick(cases);
    const why = {
      I: L(T`Ein Fehler 1. Art verwirft ein wahres \(H_0\). Prüfe: Stimmt \(H_0\) hier, und wurde es verworfen?`, T`A type I error rejects a true \(H_0\). Check: is \(H_0\) true here, and was it rejected?`),
      II: L(T`Ein Fehler 2. Art behält ein falsches \(H_0\) bei. Prüfe: Ist \(H_0\) hier falsch, und wurde es beibehalten?`, T`A type II error keeps a false \(H_0\). Check: is \(H_0\) false here, and was it kept?`),
      ok: L('Vergleiche die Wahrheit mit der Entscheidung: Passen sie zusammen?', 'Compare the truth with the decision: do they match?')
    };
    const verdict = {
      I: L(T`\(H_0\) stimmt (kein Effekt), wurde aber verworfen: ein Fehlalarm, also ein Fehler 1. Art.`, T`\(H_0\) is true (no effect) but was rejected: a false alarm, that is a type I error.`),
      II: L(T`\(H_0\) ist falsch (es gibt einen Effekt), wurde aber beibehalten: ein übersehener Effekt, also ein Fehler 2. Art.`, T`\(H_0\) is false (there is an effect) but was kept: a missed effect, that is a type II error.`),
      ok: L('Die Entscheidung passt zur Wahrheit: kein Fehler.', 'The decision matches the truth: no error.')
    };
    const opts = [
      { value: 'I', label: L('Fehler 1. Art (Fehlalarm)', 'Type I error (false alarm)') },
      { value: 'II', label: L('Fehler 2. Art (übersehener Effekt)', 'Type II error (missed effect)') },
      { value: 'ok', label: L('Kein Fehler', 'No error') }
    ];
    return {
      type: 'choice',
      prompt: L(T`<p>\(H_0\) ist jeweils „kein Effekt“: kein Vorteil, faire Münze oder fairer Würfel, kein einseitiger Orderflow. Welcher Fall liegt vor?</p><p>`, T`<p>In each case \(H_0\) is “no effect”: no edge, a fair coin or die, no one-sided order flow. Which case is this?</p><p>`) + L(c.de, c.en) + '</p>',
      options: opts.map((o) => (o.value === c.answer ? o : Object.assign({}, o, { why: why[o.value] }))),
      answer: c.answer,
      hints: [L(T`Frag zuerst: Stimmt \(H_0\) in Wahrheit? Dann: Was hat der Test entschieden?`, T`First ask: is \(H_0\) actually true? Then: what did the test decide?`)],
      solution: verdict[c.answer]
    };
  }

  // Difficulty 2

  function exactPValueTask(rng) {
    const n = rng.pick([8, 10, 12]);
    const k = rng.int(n - 2, n);
    const total = Math.pow(2, n);
    const terms = [];
    for (let j = k; j <= n; j += 1) terms.push(j);
    const counts = terms.map((j) => choose(n, j));
    const hits = counts.reduce((a, b) => a + b, 0);
    const ans = hits / total;
    const coin = rng.bernoulli(0.5);
    const binoms = terms.map((j) => T`\binom{${n}}{${j}}`).join(' + ');
    return {
      prompt: coin
        ? L(T`<p>Eine Münze zeigt in ${n} Würfen ${k}-mal Kopf. \(H_0\): Die Münze ist fair. Wie groß ist der einseitige p-Wert \(P_{H_0}(X \ge ${k})\)?</p>`,
          T`<p>A coin shows ${k} heads in ${n} tosses. \(H_0\): the coin is fair. What is the one-sided p-value \(P_{H_0}(X \ge ${k})\)?</p>`)
        : L(T`<p>Ein Händler sagt bei ${n} Kurssprüngen ${k}-mal die Richtung richtig vorher. \(H_0\): Er rät, und jede Vorhersage stimmt unabhängig mit Wahrscheinlichkeit ½. Wie groß ist der einseitige p-Wert?</p>`,
          T`<p>A trader calls the direction of ${n} price jumps correctly ${k} times. \(H_0\): he is guessing, and each call is right independently with probability ½. What is the one-sided p-value?</p>`),
      answer: ans,
      // Relative tolerance only: p-values down to 1/4096 must not be accepted within the default 0.0001.
      tol: { rel: 0.01, abs: 1e-7 },
      hints: [
        L(`Mindestens ${k} von ${n}: zähle die Folgen mit ${terms.join(L(' oder ', ' or '))} Treffern.`, `At least ${k} of ${n}: count the sequences with ${terms.join(' or ')} hits.`),
        L(T`Unter \(H_0\) sind alle \(2^{${n}} = ${total}\) Folgen gleich wahrscheinlich.`, T`Under \(H_0\) all \(2^{${n}} = ${total}\) sequences are equally likely.`)
      ],
      solution: L(T`\(${binoms} = ${counts.join(' + ')} = ${hits}\) von \(2^{${n}} = ${total}\) Folgen: \(p = \tfrac{${hits}}{${total}} \approx ${tex(ans, 4)}\).`,
        T`\(${binoms} = ${counts.join(' + ')} = ${hits}\) of \(2^{${n}} = ${total}\) sequences: \(p = \tfrac{${hits}}{${total}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: choose(n, k) / total, message: L(`Das ist nur P(X = ${k}). „Mindestens so extrem“ schließt auch mehr Treffer ein.`, `That is only P(X = ${k}). “At least as extreme” also includes more hits.`) },
        { value: Math.min(1, 2 * ans), message: L('Das ist zweiseitig. Gefragt ist der einseitige p-Wert.', 'That is two-sided. The question asks for the one-sided p-value.') },
        { value: k / n, message: L('Das ist der Anteil der Treffer in den Daten, keine Wahrscheinlichkeit unter H0.', 'That is the share of hits in the data, not a probability under H0.') }
      ])
    };
  }

  function normalPValueTask(rng) {
    let c, sided, zAbs, loss, xbar, phi, one, ans;
    do { // drawn again when the p-value is within rounding of the average or s (0.0359 next to 0.036 ticks)
      c = cleanSE(rng);
      sided = rng.pick(['one', 'two']);
      zAbs = rng.pick([1.5, 1.8, 2, 2.2, 2.4, 2.5, 2.8]);
      loss = sided === 'two' && rng.bernoulli(0.4);
      xbar = round6((loss ? -1 : 1) * zAbs * c.se);
      phi = PHI(zAbs);
      one = round6(1 - phi);
      ans = sided === 'one' ? one : round6(2 * (1 - phi));
    } while ([Math.abs(xbar), c.s].some((v) => SL.ui.isCorrect(v, { answer: ans })));
    const setup = loss
      ? L(T`Über ${int(c.n)} unabhängige Trades verlor eine Regel im Mittel ${num(-xbar, 6)} Ticks pro Trade, bei \(s = ${tex(c.s)}\) ${tickDe(c.s)}.`, T`Over ${int(c.n)} independent trades a rule lost ${num(-xbar, 6)} ticks per trade on average, with \(s = ${tex(c.s)}\) ${tickEn(c.s)}.`)
      : L(T`Über ${int(c.n)} unabhängige Trades verdiente eine Regel im Mittel ${num(xbar, 6)} Ticks pro Trade, bei \(s = ${tex(c.s)}\) ${tickDe(c.s)}.`, T`Over ${int(c.n)} independent trades a rule earned ${num(xbar, 6)} ticks per trade on average, with \(s = ${tex(c.s)}\) ${tickEn(c.s)}.`);
    const ask = sided === 'one'
      ? L(T`Du willst wissen, ob sie Geld verdient: \(H_0: \mu = 0\) gegen \(H_1: \mu > 0\). Wie groß ist der einseitige p-Wert?`, T`You want to know whether it makes money: \(H_0: \mu = 0\) against \(H_1: \mu > 0\). What is the one-sided p-value?`)
      : L(T`\(H_0: \mu = 0\) gegen \(H_1: \mu \ne 0\). Wie groß ist der zweiseitige p-Wert?`, T`\(H_0: \mu = 0\) against \(H_1: \mu \ne 0\). What is the two-sided p-value?`);
    return {
      prompt: '<p>' + setup + ' ' + ask + ' ' + L(T`Es ist \(\Phi(${tex(zAbs)}) \approx ${tex(phi)}\).`, T`You have \(\Phi(${tex(zAbs)}) \approx ${tex(phi)}\).`) + '</p>',
      answer: ans,
      hints: [
        L(T`Erst \(z = \bar x/(s/\sqrt n)\).`, T`First \(z = \bar x/(s/\sqrt n)\).`),
        sided === 'one'
          ? L(T`Einseitig: die Fläche rechts von z, also \(1 - \Phi(z)\).`, T`One-sided: the area to the right of z, that is \(1 - \Phi(z)\).`)
          : L(T`Zweiseitig: beide Ränder jenseits von \(\pm|z|\), also \(2\,(1 - \Phi(|z|))\).`, T`Two-sided: both tails beyond \(\pm|z|\), that is \(2\,(1 - \Phi(|z|))\).`)
      ],
      solution: L(T`Standardfehler \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), \(z = ${tex(xbar, 6)}/${tex(c.se)} = ${tex(xbar / c.se)}\). ` + (sided === 'one' ? T`Einseitig: \(1 - ${tex(phi)} = ${tex(ans)}\).` : T`Zweiseitig: \(2\,(1 - ${tex(phi)}) = ${tex(ans)}\).`),
        T`Standard error \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), \(z = ${tex(xbar, 6)}/${tex(c.se)} = ${tex(xbar / c.se)}\). ` + (sided === 'one' ? T`One-sided: \(1 - ${tex(phi)} = ${tex(ans)}\).` : T`Two-sided: \(2\,(1 - ${tex(phi)}) = ${tex(ans)}\).`)),
      mistakes: distinct(ans, [
        { value: phi, message: L(T`\(\Phi(z)\) ist die Fläche links von z – die weniger extremen Werte.`, T`\(\Phi(z)\) is the area to the left of z – the less extreme values.`) },
        sided === 'one'
          ? { value: round6(2 * (1 - phi)), message: L(T`Das ist zweiseitig. \(H_1: \mu > 0\) hat nur eine Seite.`, T`That is two-sided. \(H_1: \mu > 0\) has only one side.`) }
          : { value: one, message: L('Das ist nur ein Rand. Zweiseitig zählen beide.', 'That is only one tail. Two-sided counts both.') },
        { value: round6(2 * phi - 1), message: L('Das ist die Fläche zwischen −|z| und |z|. Der p-Wert sind die Ränder außerhalb.', 'That is the area between −|z| and |z|. The p-value is the tails outside.') }
      ])
    };
  }

  function fwerTask(rng) {
    const alpha = rng.pick([0.01, 0.05, 0.1]);
    const m = rng.pick(alpha === 0.01 ? [20, 30, 40, 50] : alpha === 0.05 ? [5, 8, 10, 15, 20, 30, 40] : [3, 5, 8, 10, 15]);
    const none = Math.pow(1 - alpha, m);
    const ans = 1 - none;
    const q = tex(1 - alpha);
    return {
      prompt: L(`<p>${m} unabhängige Signale ohne echten Vorteil werden getestet, jedes zum Niveau ${pct(alpha, 0)}. Wie wahrscheinlich wird <strong>mindestens eines</strong> signifikant?</p>`,
        `<p>${m} independent signals without a real edge are tested, each at the ${pct(alpha, 0)} level. How likely is <strong>at least one</strong> to become significant?</p>`),
      answer: ans,
      hints: [L('Über das Gegenereignis: Keines der Signale wird signifikant.', 'Via the complement: none of the signals becomes significant.')],
      solution: L(T`\(P(\text{keines}) = ${q}^{${m}} \approx ${tex(none, 4)}\), also \(1 - ${q}^{${m}} \approx ${tex(ans, 4)}\).`,
        T`\(P(\text{none}) = ${q}^{${m}} \approx ${tex(none, 4)}\), so \(1 - ${q}^{${m}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: round6(m * alpha), message: L('Die Wahrscheinlichkeiten zu addieren zählt Fälle mit mehreren Treffern mehrfach.', 'Adding the probabilities counts cases with several hits more than once.') },
        { value: none, message: L('Das ist die Wahrscheinlichkeit, dass keines signifikant wird.', 'That is the probability that none becomes significant.') },
        { value: alpha, message: L('Das gilt für ein einzelnes Signal.', 'That holds for a single signal.') }
      ])
    };
  }

  function minMeanTask(rng) {
    const n = rng.pick([100, 225, 400, 625, 900, 1600, 2500]);
    const s = rng.pick([0.5, 1, 1.5, 2, 2.5, 3]);
    const root = Math.round(Math.sqrt(n));
    const ans = round6(Z95 * s / root);
    return {
      prompt: L(T`<p>Eine Quotierregel soll über ${int(n)} unabhängige Trades getestet werden; ein einzelner Trade schwankt mit \(s = ${tex(s)}\) ${tickDe(s)}. Ab welchem Durchschnittsgewinn pro Trade ist das Ergebnis zweiseitig zum Niveau 5 % signifikant, also \(|z| \ge 1{,}96\)?</p>`,
        T`<p>A quoting rule is to be tested over ${int(n)} independent trades; a single trade varies with \(s = ${tex(s)}\) ${tickEn(s)}. From what average profit per trade is the result significant two-sided at the 5% level, that is \(|z| \ge 1.96\)?</p>`),
      answer: ans,
      unit: TICKS,
      percentHint: false,
      hints: [L(T`\(z = \bar x/(s/\sqrt n) \ge 1{,}96\) nach \(\bar x\) auflösen.`, T`Solve \(z = \bar x/(s/\sqrt n) \ge 1.96\) for \(\bar x\).`)],
      solution: L(T`\(\bar x \ge 1{,}96 \cdot s/\sqrt n = 1{,}96 \cdot ${tex(s)}/${root} \approx ${tex(ans, 4)}\) Ticks.`,
        T`\(\bar x \ge 1.96 \cdot s/\sqrt n = 1.96 \cdot ${tex(s)}/${root} \approx ${tex(ans, 4)}\) ticks.`),
      mistakes: distinct(ans, [
        { value: round6(Z95 * s / n), message: L('Teile s durch √n, nicht durch n.', 'Divide s by √n, not by n.') },
        { value: round6(s / root), message: L('Das ist nur der Standardfehler. Der Durchschnitt muss 1,96 Standardfehler groß sein.', 'That is only the standard error. The average has to be 1.96 standard errors.') },
        { value: round6(Z95 * s), message: L('Hier fehlt das √n: Der Durchschnitt schwankt viel weniger als ein einzelner Trade.', 'The √n is missing here: the average varies much less than a single trade.') },
        { value: round6(2 * s / root), message: L('Rechne mit 1,96, nicht mit 2.', 'Use 1.96, not 2.') }
      ])
    };
  }

  // Difficulty 3

  function powerTask(rng) {
    const c = cleanSE(rng);
    const r = rng.pick([1, 1.5, 2.5, 3, 3.5]);
    const mu = round6(r * c.se);
    const cut = round6(Z95 * c.se);
    // Distance from the true mean to the threshold, in standard errors.
    const gap = round6(Z95 - r);
    const g = Math.abs(gap);
    const phi = PHI(g);
    const ans = gap > 0 ? round6(1 - phi) : phi;
    return {
      prompt: L(T`<p>Eine neue Quotierregel verdient wirklich ${num(mu, 6)} Ticks pro Trade; ein Trade schwankt mit \(s = ${tex(c.s)}\) ${tickDe(c.s)}. Nach ${int(c.n)} unabhängigen Trades führst du sie ein, wenn der Durchschnitt mindestens 1,96 Standardfehler über 0 liegt. Wie groß ist die Power, also die Wahrscheinlichkeit, dass du sie einführst? Es ist \(\Phi(${tex(g)}) \approx ${tex(phi)}\).</p>`,
        T`<p>A new quoting rule really earns ${num(mu, 6)} ticks per trade; a trade varies with \(s = ${tex(c.s)}\) ${tickEn(c.s)}. After ${int(c.n)} independent trades you adopt it if the average is at least 1.96 standard errors above 0. What is the power, that is the probability that you adopt it? You have \(\Phi(${tex(g)}) \approx ${tex(phi)}\).</p>`),
      answer: ans,
      hints: [
        L(T`Standardfehler \(s/\sqrt n\); die Schwelle ist \(1{,}96 \cdot s/\sqrt n\).`, T`Standard error \(s/\sqrt n\); the threshold is \(1.96 \cdot s/\sqrt n\).`),
        L('Der Durchschnitt ist ungefähr normalverteilt um den wahren Vorteil. Wie viele Standardfehler liegt die Schwelle darüber oder darunter?', 'The average is roughly normal around the true edge. How many standard errors above or below it is the threshold?'),
        L(T`Für negatives a gilt \(P(Z \ge a) = \Phi(|a|)\).`, T`For negative a, \(P(Z \ge a) = \Phi(|a|)\).`)
      ],
      solution: L(T`Standardfehler \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), Schwelle \(1{,}96 \cdot ${tex(c.se)} = ${tex(cut, 6)}\). Sie liegt \(\tfrac{${tex(cut, 6)} - ${tex(mu, 6)}}{${tex(c.se)}} = ${tex(gap)}\) Standardfehler vom wahren Mittel entfernt. Power \(= P(Z \ge ${tex(gap)}) = ` + (gap > 0 ? T`1 - \Phi(${tex(g)})` : T`\Phi(${tex(g)})`) + T` \approx ${tex(ans)}\).`,
        T`Standard error \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), threshold \(1.96 \cdot ${tex(c.se)} = ${tex(cut, 6)}\). It lies \(\tfrac{${tex(cut, 6)} - ${tex(mu, 6)}}{${tex(c.se)}} = ${tex(gap)}\) standard errors from the true mean. Power \(= P(Z \ge ${tex(gap)}) = ` + (gap > 0 ? T`1 - \Phi(${tex(g)})` : T`\Phi(${tex(g)})`) + T` \approx ${tex(ans)}\).`),
      mistakes: distinct(ans, [
        gap > 0
          ? { value: phi, message: L('Das ist die Wahrscheinlichkeit, die gute Regel zu übersehen: der Fehler 2. Art.', 'That is the probability of missing the good rule: the type II error.') }
          : { value: round6(1 - phi), message: L('Die Schwelle liegt unter dem wahren Mittel, also ist die Power größer als 50 %.', 'The threshold lies below the true mean, so the power is greater than 50%.') },
        { value: 0.025, message: L('Das ist der Fehler 1. Art dieser einseitigen Regel. Gefragt ist die Power.', 'That is the type I error of this one-sided rule. The question asks for the power.') },
        { value: 0.5, message: L('Die Schwelle liegt nicht genau beim wahren Mittel.', 'The threshold does not lie exactly at the true mean.') }
      ])
    };
  }

  function sampleSizeTask(rng) {
    const ratio = rng.pick([10, 15, 20, 25, 30, 40]);
    const mu = rng.pick([0.02, 0.025, 0.04, 0.05, 0.1]);
    const s = round6(ratio * mu);
    const mode = rng.pick(['z2', 'power']);
    const k = mode === 'z2' ? 2 : Z95;
    const root = round6(k * ratio);
    const raw = round6(root * root);
    const ans = Math.ceil(raw - 1e-9);
    const otherK = mode === 'z2' ? Z95 : 2;
    return {
      prompt: mode === 'z2'
        ? L(T`<p>Wie viele unabhängige Trades brauchst du, damit ein Durchschnitt von ${num(mu, 6)} Ticks bei \(s = ${tex(s)}\) ${tickDe(s)} den z-Wert 2 ergibt?</p>`,
          T`<p>How many independent trades do you need for an average of ${num(mu, 6)} ticks, with \(s = ${tex(s)}\) ${tickEn(s)}, to give a z-value of 2?</p>`)
        : L(T`<p>Eine Quotierregel verdient wirklich ${num(mu, 6)} Ticks pro Trade, ein Trade schwankt mit \(s = ${tex(s)}\) ${tickDe(s)}. Nach n Trades führst du sie ein, wenn der Durchschnitt mindestens \(1{,}96 \cdot s/\sqrt n\) beträgt. Wie viele Trades brauchst du mindestens, damit diese Schwelle höchstens beim wahren Vorteil liegt – die Power also mindestens 50 % ist?</p>`,
          T`<p>A quoting rule really earns ${num(mu, 6)} ticks per trade; a trade varies with \(s = ${tex(s)}\) ${tickEn(s)}. After n trades you adopt it if the average is at least \(1.96 \cdot s/\sqrt n\). How many trades do you need at least, so that this threshold is at most the true edge – that is, the power is at least 50%?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: L('Trades', 'trades'),
      hints: [mode === 'z2'
        ? L(T`\(z = \bar x \sqrt n / s = 2\) nach \(\sqrt n\) auflösen, dann quadrieren.`, T`Solve \(z = \bar x \sqrt n / s = 2\) for \(\sqrt n\), then square.`)
        : L(T`\(1{,}96 \cdot s/\sqrt n \le \mu\) nach \(\sqrt n\) auflösen, quadrieren und aufrunden.`, T`Solve \(1.96 \cdot s/\sqrt n \le \mu\) for \(\sqrt n\), square and round up.`)],
      solution: mode === 'z2'
        ? L(T`\(\sqrt n = 2 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), also \(n = ${tex(root)}^2 = ${ans}\) Trades.`,
          T`\(\sqrt n = 2 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), so \(n = ${tex(root)}^2 = ${ans}\) trades.`)
        : L(T`\(\sqrt n \ge 1{,}96 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), also \(n \ge ${tex(raw)}\): mindestens ${int(ans)} Trades.`,
          T`\(\sqrt n \ge 1.96 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), so \(n \ge ${tex(raw)}\): at least ${int(ans)} trades.`),
      mistakes: distinct(ans, [
        { value: root, message: L('Das ist √n. Quadriere noch.', 'That is √n. Now square it.') },
        { value: ratio * ratio, message: L(mode === 'z2' ? 'Damit wäre z = 1. Für z = 2 brauchst du viermal so viele Trades.' : 'Hier fehlt der Faktor 1,96.', mode === 'z2' ? 'That would give z = 1. For z = 2 you need four times as many trades.' : 'The factor 1.96 is missing here.') },
        { value: Math.ceil(round6(Math.pow(otherK * ratio, 2)) - 1e-9), message: L(mode === 'z2' ? 'Hier ist z = 2 verlangt, nicht 1,96.' : 'Du hast mit 2 statt mit 1,96 gerechnet.', mode === 'z2' ? 'Here z = 2 is required, not 1.96.' : 'You calculated with 2 instead of 1.96.') }
      ].concat(raw !== ans ? [{ value: Math.floor(raw), message: L('Abgerundet ist es zu wenig: Runde auf.', 'Rounded down it is not enough: round up.') }] : []))
    };
  }

  function bonferroniTask(rng) {
    const m = rng.pick([5, 10, 20, 25, 40, 50]);
    const cut = round6(0.05 / m);
    const want = rng.pick(['pass', 'only', 'none']);
    const p = want === 'pass' ? round6(cut * rng.pick([0.2, 0.4, 0.6]))
      : want === 'only' ? rng.pick([0.012, 0.018, 0.024, 0.03, 0.04].filter((x) => x > 1.5 * cut))
        : rng.pick([0.07, 0.09, 0.12, 0.2]);
    const pText = num(p, 5);
    const cutText = num(cut, 5);
    return {
      type: 'choice',
      prompt: L(`<p>Du hast ${m} Quotierregeln getestet, jede einseitig darauf, ob sie Geld verdient. Die beste hat den p-Wert ${pText}. Du willst insgesamt höchstens 5 % Risiko für einen Fehlalarm. Was folgt?</p>`,
        `<p>You tested ${m} quoting rules, each one-sided for whether it makes money. The best has a p-value of ${pText}. You want at most a 5% risk of a false alarm overall. What follows?</p>`),
      options: [
        { value: 'pass', label: L('Auch nach Bonferroni signifikant: ein ernsthafter Kandidat', 'Significant even after Bonferroni: a serious candidate'), why: L(`Bonferroni verlangt p ≤ 0,05/${m} = ${cutText}. Vergleiche.`, `Bonferroni requires p ≤ 0.05/${m} = ${cutText}. Compare.`) },
        { value: 'only', label: L('Nur ohne Korrektur signifikant: erst auf frischen Daten prüfen', 'Significant only without correction: check it on fresh data first'), why: L(`Prüfe beide Schwellen: 0,05 für eine einzelne Regel und 0,05/${m} = ${cutText} für ${m} Regeln.`, `Check both thresholds: 0.05 for a single rule and 0.05/${m} = ${cutText} for ${m} rules.`) },
        { value: 'none', label: L('Nicht einmal für sich allein signifikant', 'Not significant even on its own'), why: L('Liegt der p-Wert wirklich über 0,05?', 'Is the p-value really above 0.05?') }
      ].map((o) => (o.value === want ? { value: o.value, label: o.label } : o)),
      answer: want,
      hints: [L(T`Bonferroni: Bei m Tests gilt für jeden die Schwelle \(0{,}05/m\).`, T`Bonferroni: with m tests, each one gets the threshold \(0.05/m\).`)],
      solution: L(`Bonferroni-Schwelle 0,05/${m} = ${cutText}. `, `Bonferroni threshold 0.05/${m} = ${cutText}. `) + {
        pass: L(`p = ${pText} liegt darunter: Die Regel besteht auch die Korrektur.`, `p = ${pText} lies below it: the rule passes even the correction.`),
        only: L(`p = ${pText} liegt darüber, aber unter 0,05: Für sich allein wäre das signifikant, als beste von ${m} nicht. Bestätige sie auf neuen Daten.`, `p = ${pText} lies above it but below 0.05: on its own this would be significant, as the best of ${m} it is not. Confirm it on new data.`),
        none: L(`p = ${pText} liegt sogar über 0,05: kein Beleg für einen Vorteil.`, `p = ${pText} lies even above 0.05: no evidence of an edge.`)
      }[want]
    };
  }

  function falseShareTask(rng) {
    const ask = rng.pick(['useless', 'real']);
    const share = (x) => (ask === 'useless' ? x.fp : x.tp) / (x.tp + x.fp);
    const c = until(() => {
      const N = rng.pick([200, 500, 1000, 2000]);
      const f = rng.pick([0.02, 0.05, 0.1, 0.2]);
      const power = rng.pick([0.4, 0.5, 0.6, 0.8]);
      const alpha = rng.pick([0.05, 0.01]);
      const real = round6(N * f);
      const useless = N - real;
      return { N, f, power, alpha, real, useless, tp: round6(real * power), fp: round6(useless * alpha) };
    }, (x) => Number.isInteger(x.real) && Number.isInteger(x.tp) && Number.isInteger(x.fp) && x.tp >= 1 && x.fp >= 1 &&
      ![x.f, x.power, x.alpha].some((v) => SL.ui.isCorrect(v, { answer: share(x) })), // the share must not repeat a given rate
    { N: 1000, f: 0.1, power: 0.5, alpha: 0.05, real: 100, useless: 900, tp: 50, fp: 45 });
    const sig = c.tp + c.fp;
    const ans = ask === 'useless' ? c.fp / sig : c.tp / sig;
    return {
      prompt: L(`<p>Dein Team testet ${int(c.N)} Quotierregeln. Erfahrungsgemäß haben ${pct(c.f, 0)} davon einen echten Vorteil. Der Test hat das Niveau ${pct(c.alpha, 0)} und für echte Regeln die Power ${pct(c.power, 0)}. Welcher Anteil der signifikanten Regeln ist im Mittel <strong>${ask === 'useless' ? 'nutzlos' : 'echt'}</strong>?</p>`,
        `<p>Your team tests ${int(c.N)} quoting rules. From experience, ${pct(c.f, 0)} of them have a real edge. The test has level ${pct(c.alpha, 0)} and, for real rules, power ${pct(c.power, 0)}. What share of the significant rules is <strong>${ask === 'useless' ? 'useless' : 'real'}</strong> on average?</p>`),
      answer: ans,
      hints: [
        L('Rechne mit erwarteten Anzahlen: Wie viele Regeln sind echt, wie viele nutzlos?', 'Work with expected counts: how many rules are real, how many useless?'),
        L('Signifikant werden die echten mal Power und die nutzlosen mal Niveau.', 'The real ones times the power and the useless ones times the level become significant.')
      ],
      solution: L(T`Echt: ${int(c.real)}, davon signifikant \(${c.real} \cdot ${tex(c.power)} = ${c.tp}\). Nutzlos: ${int(c.useless)}, davon signifikant \(${c.useless} \cdot ${tex(c.alpha)} = ${c.fp}\). Anteil: \(\tfrac{${ask === 'useless' ? c.fp : c.tp}}{${c.tp} + ${c.fp}} \approx ${tex(ans, 4)}\).`,
        T`Real: ${int(c.real)}, of which significant \(${c.real} \cdot ${tex(c.power)} = ${c.tp}\). Useless: ${int(c.useless)}, of which significant \(${c.useless} \cdot ${tex(c.alpha)} = ${c.fp}\). Share: \(\tfrac{${ask === 'useless' ? c.fp : c.tp}}{${c.tp} + ${c.fp}} \approx ${tex(ans, 4)}\).`),
      mistakes: distinct(ans, [
        { value: ask === 'useless' ? c.alpha : c.power, message: ask === 'useless'
          ? L('Das ist P(signifikant | nutzlos). Gefragt ist die Umkehrung, P(nutzlos | signifikant).', 'That is P(significant | useless). The question asks for the reverse, P(useless | significant).')
          : L('Das ist P(signifikant | echt), die Power. Gefragt ist die Umkehrung, P(echt | signifikant).', 'That is P(significant | real), the power. The question asks for the reverse, P(real | significant).') },
        { value: ask === 'useless' ? 1 - c.f : c.f, message: L('Das ist die Basisrate vor dem Test. Der Test verschiebt sie.', 'That is the base rate before the test. The test shifts it.') },
        { value: 1 - ans, message: ask === 'useless'
          ? L('Das ist der Anteil der echten Regeln unter den signifikanten.', 'That is the share of real rules among the significant ones.')
          : L('Das ist der Anteil der nutzlosen Regeln unter den signifikanten.', 'That is the share of useless rules among the significant ones.') }
      ])
    };
  }

  SL.registerPractice(AREA, 2, [
    { difficulty: 1, gen: zCountTask },
    { difficulty: 1, gen: zMeanTask },
    { difficulty: 1, gen: expectedFalseTask },
    { difficulty: 1, gen: errorTypeTask },
    { difficulty: 2, gen: exactPValueTask },
    { difficulty: 2, gen: normalPValueTask },
    { difficulty: 2, gen: fwerTask },
    { difficulty: 2, gen: minMeanTask },
    { difficulty: 3, gen: powerTask },
    { difficulty: 3, gen: sampleSizeTask },
    { difficulty: 3, gen: bonferroniTask },
    { difficulty: 3, gen: falseShareTask }
  ]);

  // =====================================================================
  // Market-making link
  // =====================================================================

  // The situation: +0.05 ticks per trade over 400 trades, σ = 1 tick.
  const MM_EDGE = 0.05;
  const MM_N = 400;
  const MM_SE = round6(1 / Math.sqrt(MM_N));
  const MM_Z = round6(MM_EDGE / MM_SE);
  const MM_PHI = PHI(MM_Z);
  const MM_P = round6(1 - MM_PHI);

  // Task 1: the one-sided p-value of a new quoting rule.
  function bridgePValue(rng) {
    const c = cleanSE(rng);
    const z = rng.pick([0.8, 1, 1.2, 1.5, 2, 2.5]);
    const xbar = round6(z * c.se);
    const phi = PHI(z);
    const ans = round6(1 - phi);
    return {
      prompt: L(T`<p>Eine neue Quotierregel verdiente über ${int(c.n)} unabhängige Trades im Mittel ${num(xbar, 6)} Ticks pro Trade mehr als die alte; ein Trade schwankt mit \(s = ${tex(c.s)}\) ${tickDe(c.s)}. Wie groß ist der einseitige p-Wert für \(H_0\): „kein Vorteil“? Es ist \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`,
        T`<p>Over ${int(c.n)} independent trades, a new quoting rule earned ${num(xbar, 6)} ticks per trade more than the old one on average; a trade varies with \(s = ${tex(c.s)}\) ${tickEn(c.s)}. What is the one-sided p-value for \(H_0\): “no edge”? You have \(\Phi(${tex(z)}) \approx ${tex(phi)}\).</p>`),
      answer: ans,
      hints: [L(T`Erst \(z = \bar x/(s/\sqrt n)\), dann die Fläche rechts davon: \(1 - \Phi(z)\).`, T`First \(z = \bar x/(s/\sqrt n)\), then the area to its right: \(1 - \Phi(z)\).`)],
      solution: L(T`Standardfehler \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), \(z = ${tex(xbar, 6)}/${tex(c.se)} = ${tex(z)}\), p-Wert \(1 - ${tex(phi)} = ${tex(ans)}\).` + (ans > 0.05 ? ' Kein Beleg für einen Vorteil – aber auch kein Beleg dagegen.' : ' Für eine einzelne, vorab festgelegte Regel ein Indiz für einen echten Vorteil.'),
        T`Standard error \(${tex(c.s)}/${c.root} = ${tex(c.se)}\), \(z = ${tex(xbar, 6)}/${tex(c.se)} = ${tex(z)}\), p-value \(1 - ${tex(phi)} = ${tex(ans)}\).` + (ans > 0.05 ? ' No evidence of an edge – but no evidence against one either.' : ' For a single rule fixed in advance, evidence of a real edge.')),
      mistakes: distinct(ans, [
        { value: phi, message: L(T`\(\Phi(z)\) ist die Fläche links von z – die weniger extremen Werte.`, T`\(\Phi(z)\) is the area to the left of z – the less extreme values.`) },
        { value: round6(2 * (1 - phi)), message: L('Das ist zweiseitig. Du fragst nur, ob die Regel besser ist: eine Seite.', 'That is two-sided. You only ask whether the rule is better: one side.') }
      ])
    };
  }

  // Task 2: how many trades before a real edge of this size is detected at least half of the time.
  function bridgeTradesNeeded(rng) {
    const ratio = rng.pick([10, 15, 20, 25, 30, 40]);
    const mu = rng.pick([0.02, 0.025, 0.04, 0.05]);
    const s = round6(ratio * mu);
    const root = round6(Z95 * ratio);
    const raw = round6(root * root);
    const ans = Math.ceil(raw - 1e-9);
    return {
      prompt: L(T`<p>Du vermutest, dass eine neue Quotierregel ${num(mu, 6)} Ticks pro Trade mehr verdient; ein Trade schwankt mit \(s = ${tex(s)}\) ${tickDe(s)}. Du wirst sie einführen, wenn der Durchschnitt nach n Trades mindestens \(1{,}96 \cdot s/\sqrt n\) beträgt. Wie viele Trades musst du mindestens abwarten, damit du einen echten Vorteil dieser Größe in mindestens der Hälfte der Fälle erkennst?</p>`,
        T`<p>You suspect that a new quoting rule earns ${num(mu, 6)} ticks per trade more; a trade varies with \(s = ${tex(s)}\) ${tickEn(s)}. You will adopt it if the average after n trades is at least \(1.96 \cdot s/\sqrt n\). How many trades must you wait at least, so that you detect a real edge of this size in at least half of the cases?</p>`),
      answer: ans,
      tol: COUNT,
      percentHint: false,
      unit: L('Trades', 'trades'),
      hints: [
        L('Liegt die Schwelle genau beim wahren Vorteil, ist die Power 50 %.', 'If the threshold lies exactly at the true edge, the power is 50%.'),
        L(T`\(1{,}96 \cdot s/\sqrt n \le \mu\) nach \(n\) auflösen und aufrunden.`, T`Solve \(1.96 \cdot s/\sqrt n \le \mu\) for \(n\) and round up.`)
      ],
      solution: L(T`\(\sqrt n \ge 1{,}96 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), also \(n \ge ${tex(raw)}\): ${int(ans)} Trades. Vorher geht ein Vorteil dieser Größe meist im Rauschen unter.`,
        T`\(\sqrt n \ge 1.96 \cdot ${tex(s)}/${tex(mu)} = ${tex(root)}\), so \(n \ge ${tex(raw)}\): ${int(ans)} trades. Before that, an edge of this size mostly drowns in the noise.`),
      mistakes: distinct(ans, [
        { value: root, message: L('Das ist √n. Quadriere noch.', 'That is √n. Now square it.') },
        { value: ratio * ratio, message: L('Hier fehlt der Faktor 1,96.', 'The factor 1.96 is missing here.') },
        { value: 4 * ratio * ratio, message: L('Du hast mit 2 statt mit 1,96 gerechnet.', 'You calculated with 2 instead of 1.96.') }
      ].concat(raw !== ans ? [{ value: Math.floor(raw), message: L('Abgerundet reicht es nicht: Runde auf.', 'Rounded down it is not enough: round up.') }] : []))
    };
  }

  // Task 3 (decision): adopt, confirm on fresh trades, or keep the old rule – with several rules tried.
  function bridgeDecision(rng) {
    const want = rng.pick(['adopt', 'fresh', 'keep']);
    const m = want === 'fresh' ? rng.pick([5, 10, 20]) : rng.pick([1, 5, 10, 20]);
    const cut = round6(0.05 / m);
    const grid = [];
    for (let z = 1; z <= 3.6 + 1e-9; z += 0.1) grid.push(round6(z));
    const pOf = (z) => round6(1 - PHI(z));
    const fits = grid.filter((z) => {
      const p = pOf(z);
      return want === 'adopt' ? p <= 0.8 * cut : want === 'fresh' ? p > 1.25 * cut && p <= 0.04 : p > 0.06;
    });
    const z = fits.length ? rng.pick(fits) : 3.5;
    const phi = PHI(z);
    const p = pOf(z);
    const answer = p <= cut ? 'adopt' : p <= 0.05 ? 'fresh' : 'keep';
    const single = m === 1;
    const tried = single
      ? L('Du hast genau diese eine Regel vorab festgelegt und getestet.', 'You fixed exactly this one rule in advance and tested it.')
      : L(`Du hast ${m} Quotierregeln getestet; dies ist die beste.`, `You tested ${m} quoting rules; this is the best.`);
    const threshold = single
      ? L('Bei einer einzigen, vorab festgelegten Regel gilt die Schwelle 0,05.', 'For a single rule fixed in advance the threshold is 0.05.')
      : L(`Bei ${m} getesteten Regeln gilt die Schwelle 0,05/${m} = ${num(cut, 5)}.`, `With ${m} rules tested the threshold is 0.05/${m} = ${num(cut, 5)}.`);
    const options = [
      { value: 'adopt', label: L('Einführen: Sie besteht auch die Korrektur für alle getesteten Regeln', 'Adopt it: it passes even the correction for all rules tested'), why: threshold + L(' Liegt p darunter?', ' Is p below it?') },
      { value: 'fresh', label: L('Noch nicht: Sie ist nur ohne Korrektur signifikant – erst auf frischen Trades bestätigen', 'Not yet: it is significant only without correction – confirm it on fresh trades first'), why: single
        ? L('Es wurde nur diese eine Regel getestet: Es gibt nichts zu korrigieren.', 'Only this one rule was tested: there is nothing to correct.')
        : L(`Vergleiche p mit beiden Schwellen: 0,05 und 0,05/${m} = ${num(cut, 5)}.`, `Compare p with both thresholds: 0.05 and 0.05/${m} = ${num(cut, 5)}.`) },
      { value: 'keep', label: L('Bei der alten Regel bleiben: kein Beleg für einen Vorteil – oder viel länger testen', 'Keep the old rule: no evidence of an edge – or test for much longer'), why: L('Liegt p wirklich über 0,05?', 'Is p really above 0.05?') }
    ];
    return {
      type: 'choice',
      prompt: L(T`<p>${tried} Sie erreicht \(z = ${tex(z)}\), einseitiger p-Wert \(1 - \Phi(${tex(z)}) \approx ${tex(p)}\). Insgesamt willst du höchstens 5 % Risiko, eine nutzlose Regel einzuführen. Was tust du?</p>`,
        T`<p>${tried} It reaches \(z = ${tex(z)}\), one-sided p-value \(1 - \Phi(${tex(z)}) \approx ${tex(p)}\). Overall you want at most a 5% risk of adopting a useless rule. What do you do?</p>`),
      options: options.map((o) => (o.value === answer ? { value: o.value, label: o.label } : o)),
      answer,
      hints: [L(T`Bei m getesteten Regeln: Schwelle \(0{,}05/m\) (Bonferroni).`, T`With m rules tested: threshold \(0.05/m\) (Bonferroni).`)],
      solution: threshold + L(` p ≈ ${num(p, 4)}. `, ` p ≈ ${num(p, 4)}. `) + {
        adopt: L('p liegt darunter: Einführen ist vertretbar – beobachte die Regel trotzdem weiter.', 'p lies below it: adopting is justified – keep watching the rule all the same.'),
        fresh: L(`p liegt zwischen den Schwellen: Für sich allein signifikant, als beste von ${m} nicht. Auf neuen Trades ist sie eine einzelne Regel, und dort zählt wieder 0,05.`, `p lies between the thresholds: significant on its own, but not as the best of ${m}. On new trades it is a single rule, and 0.05 counts again there.`),
        keep: L('p liegt über 0,05: kein Beleg. Ein kleiner echter Vorteil ist damit aber nicht ausgeschlossen; nur viel mehr Trades könnten ihn zeigen.', 'p lies above 0.05: no evidence. That does not rule out a small real edge, though; only many more trades could show it.')
      }[answer]
    };
  }

  SL.registerBridge(AREA, 2, {
    title: L('Glück oder bessere Quotierregel?', 'Luck or a better quoting rule?'),
    summary: L('Ein Test sagt dir, ob der Gewinn einer neuen Quotierregel mehr ist als Glück – und wie viele Trades du brauchst, bevor du überhaupt etwas sehen kannst.',
      'A test tells you whether the profit of a new quoting rule is more than luck – and how many trades you need before you can see anything at all.'),
    situation: L(`<p>Du hast eine neue Quotierregel ausprobiert. Über ${MM_N} Trades verdiente sie im Mittel +0,05 Ticks pro Trade mehr als die alte, bei einer Standardabweichung von 1 Tick pro Trade. Eine Kollegin will sie sofort einführen. Echter Vorteil oder Glück?</p>`,
      `<p>You have tried out a new quoting rule. Over ${MM_N} trades it earned +0.05 ticks per trade more than the old one on average, with a standard deviation of 1 tick per trade. A colleague wants to adopt it at once. A real edge or luck?</p>`),
    contributes: L(T`<p>Unter \(H_0\): „kein Vorteil“ ist der Standardfehler \(1/\sqrt{${MM_N}} = ${tex(MM_SE)}\), also \(z = ${tex(MM_Z)}\) und der einseitige p-Wert \(1 - \Phi(${tex(MM_Z)}) \approx ${tex(MM_P, 2)}\): kein Beleg. Aber auch kein Gegenbeweis: Selbst ein echter Vorteil von 0,05 Ticks würde nach ${MM_N} Trades nur mit Power ${pct(L3_POWER_MM, 0)} erkannt (Schwelle \(z \ge 1{,}96\)). Und wer 20 Regeln ohne jeden Vorteil unabhängig zum Niveau 5 % testet, findet mit ${pct(L5_FWER, 0)} Wahrscheinlichkeit mindestens einen Zufallsgewinner.</p>`,
      T`<p>Under \(H_0\): “no edge” the standard error is \(1/\sqrt{${MM_N}} = ${tex(MM_SE)}\), so \(z = ${tex(MM_Z)}\) and the one-sided p-value is \(1 - \Phi(${tex(MM_Z)}) \approx ${tex(MM_P, 2)}\): no evidence. But no disproof either: even a real edge of 0.05 ticks would be detected after ${MM_N} trades only with power ${pct(L3_POWER_MM, 0)} (threshold \(z \ge 1.96\)). And testing 20 rules without any edge independently at the 5% level turns up at least one lucky winner with probability ${pct(L5_FWER, 0)}.</p>`),
    later: L('<p>Schon in Märkte 3 prüft dasselbe Werkzeug, ob die Steigung einer Regression mehr ist als Zufall. In Märkte 4 liest du Backtests ehrlich: Die Sharpe-Ratio mal √(Jahre) ist ungefähr ein t-Wert, und es zählt, wie viele Strategien du ausprobiert hast.</p>',
      '<p>First, in Markets 3, the same tool checks whether the slope of a regression is more than chance. In Markets 4 you read backtests honestly: the Sharpe ratio times √(years) is roughly a t-statistic, and the number of strategies you tried counts.</p>'),
    tasks: [bridgePValue, bridgeTradesNeeded, bridgeDecision]
  });

  // =====================================================================
  // Interview problems
  // =====================================================================

  // Problem 1: 11 of 12 winning weeks, 40 traders on the floor.
  const I1_WEEKS = 12;
  const I1_WINS = 11;
  const I1_TRADERS = 40;
  const I1_TOTAL = Math.pow(2, I1_WEEKS);
  const I1_HITS = choose(I1_WEEKS, I1_WINS) + choose(I1_WEEKS, I1_WEEKS);
  const I1_ONE = I1_HITS / I1_TOTAL;
  const I1_NONE = Math.pow(1 - I1_ONE, I1_TRADERS);
  const I1_ANS = 1 - I1_NONE;
  const I1_EXACT_ONLY = 1 - Math.pow(1 - choose(I1_WEEKS, I1_WINS) / I1_TOTAL, I1_TRADERS);
  const I1_SUM = I1_TRADERS * I1_ONE;
  const I1_BONF = 0.05 / I1_TRADERS;
  const I1_HALF = (() => { let m = 1; while (1 - Math.pow(1 - I1_ONE, m) < 0.5) m += 1; return m; })();

  // Problem 2: trades needed for 80 % power, edge 0.05 ticks, σ = 1 tick.
  const I2_EDGE = 0.05;
  const I2_ZB = 0.84;
  const I2_ROOT = round6((Z95 + I2_ZB) / I2_EDGE);
  const I2_ANS = Math.ceil(round6(I2_ROOT * I2_ROOT) - 1e-9);
  const I2_HALF = Math.ceil(round6(Math.pow(Z95 / I2_EDGE, 2)) - 1e-9);
  const I2_EXACT = Math.ceil(Math.pow((Z95 + S.normalQuantile(0.8)) / I2_EDGE, 2));
  const I2_POWER_CHECK = Phi(I2_EDGE * Math.sqrt(I2_ANS) - Z95);
  const I2_WRONG_SIGN = round6(Math.pow((Z95 - I2_ZB) / I2_EDGE, 2));
  const I2_ONLY_B = round6(Math.pow(I2_ZB / I2_EDGE, 2));

  // Problem 3: 200 signals a year, 10 % real, α = 5 %, power 50 %, a second independent test on fresh data.
  const I3_N = 200;
  const I3_F = 0.1;
  const I3_ALPHA = 0.05;
  const I3_POWER = 0.5;
  const I3_REAL = round6(I3_N * I3_F);
  const I3_USELESS = I3_N - I3_REAL;
  const I3_TP1 = round6(I3_REAL * I3_POWER);
  const I3_FP1 = round6(I3_USELESS * I3_ALPHA);
  const I3_ONE = I3_TP1 / (I3_TP1 + I3_FP1);
  const I3_TP2 = round6(I3_TP1 * I3_POWER);
  const I3_FP2 = round6(I3_FP1 * I3_ALPHA);
  const I3_ANS = I3_TP2 / (I3_TP2 + I3_FP2);
  // Follow-ups: one stricter one-sided z-test at 0.25 % on the first data, and a base rate of 1 % with two tests.
  // Power 50 % at 5 % puts the mean z of a real signal at the 5 % threshold; the power at the stricter threshold follows.
  const I3_Z05 = Math.round(S.normalQuantile(1 - I3_ALPHA) * 100) / 100;
  const I3_ZS = Math.round(S.normalQuantile(1 - I3_ALPHA * I3_ALPHA) * 100) / 100;
  const I3_STRICT_POWER = Math.round((1 - Phi(I3_ZS - I3_Z05)) * 100) / 100;
  const I3_STRICT_TP = round6(I3_REAL * I3_STRICT_POWER);
  const I3_STRICT_FP = round6(I3_USELESS * 0.0025);
  const I3_STRICT = I3_STRICT_TP / (I3_STRICT_TP + I3_STRICT_FP);
  const I3_RARE_TP = round6(I3_N * 0.01 * I3_POWER * I3_POWER);
  const I3_RARE_FP = round6(I3_N * 0.99 * I3_ALPHA * I3_ALPHA);
  const I3_RARE = I3_RARE_TP / (I3_RARE_TP + I3_RARE_FP);

  SL.registerInterview(AREA, 2, [
    {
      id: 'm2-i1',
      title: L('Der Trader mit der Glückssträhne', 'The trader on a lucky streak'),
      difficulty: 1,
      tags: ['statistics', 'counting'],
      prompt: L(`<p>Ein Trader auf deinem Floor hat in ${I1_WINS} der letzten ${I1_WEEKS} Wochen besser abgeschnitten als seine Benchmark. Er hält das für Können.</p><p>Nimm an, niemand hat Können: Jede Woche schlägt jeder Trader die Benchmark unabhängig mit Wahrscheinlichkeit ½. Auf dem Floor sitzen ${I1_TRADERS} Trader. Wie wahrscheinlich ist es, dass <strong>mindestens einer</strong> von ihnen eine Bilanz von mindestens ${I1_WINS} aus ${I1_WEEKS} Wochen hat?</p>`,
        `<p>A trader on your floor has beaten his benchmark in ${I1_WINS} of the last ${I1_WEEKS} weeks. He puts it down to skill.</p><p>Assume nobody has any skill: each week every trader beats the benchmark independently with probability ½. There are ${I1_TRADERS} traders on the floor. How likely is it that <strong>at least one</strong> of them has a record of at least ${I1_WINS} out of ${I1_WEEKS} weeks?</p>`),
      answer: I1_ANS,
      mistakes: [
        { value: I1_ONE, message: L('Das ist die Wahrscheinlichkeit für einen einzelnen Trader. Auf dem Floor sitzen aber 40.', 'That is the probability for a single trader. But there are 40 on the floor.') },
        { value: I1_SUM, message: L('40 Wahrscheinlichkeiten zu addieren zählt Fälle mit mehreren Glückspilzen mehrfach. Rechne über „keiner“.', 'Adding 40 probabilities counts cases with several lucky traders more than once. Work via “none”.') },
        { value: I1_EXACT_ONLY, message: L('Hier fehlt der Fall 12 aus 12: „mindestens 11“ schließt ihn ein.', 'The case 12 out of 12 is missing here: “at least 11” includes it.') },
        { value: I1_NONE, message: L('Das ist die Wahrscheinlichkeit, dass keiner eine solche Bilanz hat.', 'That is the probability that nobody has such a record.') }
      ],
      hints: [
        L(`Rechne zuerst für einen einzelnen Trader: Wie viele der 2^${I1_WEEKS} Wochenfolgen haben mindestens ${I1_WINS} Siege?`, `First work it out for a single trader: how many of the 2^${I1_WEEKS} week sequences have at least ${I1_WINS} wins?`),
        L(`Mindestens einer von ${I1_TRADERS}: über das Gegenereignis „keiner“.`, `At least one of ${I1_TRADERS}: via the complement “none”.`)
      ],
      steps: [
        L('Formuliert die Nullhypothese: jede Woche ein fairer Münzwurf, unabhängig über Wochen und Trader.', 'States the null hypothesis: each week a fair coin toss, independent across weeks and traders.'),
        L(`Ein Trader: ${I1_HITS} von ${I1_TOTAL} Folgen, also p ≈ ${num(I1_ONE, 4)} – für sich allein hoch signifikant.`, `One trader: ${I1_HITS} of ${int(I1_TOTAL)} sequences, so p ≈ ${num(I1_ONE, 4)} – highly significant on its own.`),
        L(`${I1_TRADERS} Trader: 1 − (1 − ${I1_HITS}/${I1_TOTAL})^${I1_TRADERS} ≈ ${num(I1_ANS, 3)} über das Gegenereignis.`, `${I1_TRADERS} traders: 1 − (1 − ${I1_HITS}/${I1_TOTAL})^${I1_TRADERS} ≈ ${num(I1_ANS, 3)} via the complement.`),
        L('Deutet: Der Beste wurde erst hinterher ausgewählt, seine Bilanz allein ist ein schwacher Beleg.', 'Interprets: the best was picked only afterwards, so his record alone is weak evidence.')
      ],
      solution: L(T`<p>Für einen Trader ohne Können ist „mindestens ${I1_WINS} aus ${I1_WEEKS}“: \(\binom{12}{11} + \binom{12}{12} = 12 + 1 = ${I1_HITS}\) von \(2^{12} = ${I1_TOTAL}\) gleich wahrscheinlichen Folgen, also \(p = ${I1_HITS}/${I1_TOTAL} \approx ${tex(I1_ONE, 5)}\). Für sich allein wäre das hoch signifikant.</p><p>Aber er wurde ausgewählt, <em>weil</em> er der Beste von ${I1_TRADERS} ist. Dass keiner der ${I1_TRADERS} eine solche Bilanz hat, hat die Wahrscheinlichkeit \((1 - ${I1_HITS}/${I1_TOTAL})^{${I1_TRADERS}} \approx ${tex(I1_NONE, 3)}\), also</p>\[P(\text{mindestens einer}) = 1 - (1 - ${I1_HITS}/${I1_TOTAL})^{${I1_TRADERS}} \approx ${tex(I1_ANS, 3)}.\]<p>Auf einem Floor mit ${I1_TRADERS} Tradern ohne jedes Können taucht also in etwa jedem achten Zeitraum von ${I1_WEEKS} Wochen allein durch Zufall ein solcher „Star“ auf. Das liegt weit über 5 %: Seine Bilanz allein belegt kein Können.</p>`,
        T`<p>For a trader without skill, “at least ${I1_WINS} out of ${I1_WEEKS}” is \(\binom{12}{11} + \binom{12}{12} = 12 + 1 = ${I1_HITS}\) of \(2^{12} = ${I1_TOTAL}\) equally likely sequences, so \(p = ${I1_HITS}/${I1_TOTAL} \approx ${tex(I1_ONE, 5)}\). On its own that would be highly significant.</p><p>But he was picked <em>because</em> he is the best of ${I1_TRADERS}. The probability that none of the ${I1_TRADERS} has such a record is \((1 - ${I1_HITS}/${I1_TOTAL})^{${I1_TRADERS}} \approx ${tex(I1_NONE, 3)}\), so</p>\[P(\text{at least one}) = 1 - (1 - ${I1_HITS}/${I1_TOTAL})^{${I1_TRADERS}} \approx ${tex(I1_ANS, 3)}.\]<p>So on a floor of ${I1_TRADERS} traders without any skill, such a “star” turns up by chance alone in roughly one ${I1_WEEKS}-week period in eight. That is far above 5%: his record alone does not prove skill.</p>`),
      followUps: [
        {
          q: L('Ab wie vielen Tradern ist ein solcher Glückspilz wahrscheinlicher als nicht?', 'From how many traders on is such a lucky trader more likely than not?'),
          a: L(T`Gesucht ist das kleinste m mit \(1 - (1 - ${I1_HITS}/${I1_TOTAL})^m \ge 0{,}5\), also \(m \ge \ln 0{,}5/\ln(1 - ${I1_HITS}/${I1_TOTAL})\): ab ${I1_HALF} Tradern.`,
            T`You need the smallest m with \(1 - (1 - ${I1_HITS}/${I1_TOTAL})^m \ge 0.5\), that is \(m \ge \ln 0.5/\ln(1 - ${I1_HITS}/${I1_TOTAL})\): from ${I1_HALF} traders on.`)
        },
        {
          q: L('Besteht seine Bilanz eine Bonferroni-Korrektur für den ganzen Floor?', 'Does his record pass a Bonferroni correction for the whole floor?'),
          a: L(T`Die Schwelle wäre \(0{,}05/${I1_TRADERS} = ${tex(I1_BONF, 5)}\). Sein p-Wert \(${tex(I1_ONE, 5)}\) liegt darüber – nein. Überzeugender wäre eine vorab angekündigte Prüfung auf den nächsten Wochen.`,
            T`The threshold would be \(0.05/${I1_TRADERS} = ${tex(I1_BONF, 5)}\). His p-value \(${tex(I1_ONE, 5)}\) lies above it – no. A test on the coming weeks, announced in advance, would be more convincing.`)
        },
        {
          q: L('Was ändert sich, wenn die Wochen eines Traders nicht unabhängig sind, etwa weil ein langer Trend seinem Stil liegt?', 'What changes if a trader’s weeks are not independent, for instance because a long trend suits his style?'),
          a: L('Dann sind Serien wahrscheinlicher als im Münzmodell, die 12 Wochen sind weniger unabhängige Information wert (effektive Stichprobengröße, Wahrscheinlichkeit 8), und der p-Wert von 13/4096 ist zu klein. Die Bilanz beweist dann noch weniger.',
            'Then streaks are more likely than in the coin model, the 12 weeks are worth less independent information (effective sample size, Probability 8), and the p-value of 13/4096 is too small. The record then proves even less.')
        }
      ]
    },
    {
      id: 'm2-i2',
      title: L('Wie viele Trades für 80 % Power?', 'How many trades for 80% power?'),
      difficulty: 2,
      tags: ['statistics', 'market-making'],
      prompt: L(T`<p>Du glaubst, dass eine neue Quotierregel 0,05 Ticks pro Trade mehr verdient. Ein einzelner Trade schwankt mit Standardabweichung 1 Tick, Trades sind unabhängig. Du wirst die Regel einführen, wenn nach n Trades \(z = \bar x/(1/\sqrt n) \ge 1{,}96\) ist.</p><p>Wie viele Trades brauchst du, damit du eine wirklich so gute Regel mit 80 % Wahrscheinlichkeit einführst? Es ist \(\Phi(0{,}84) \approx 0{,}80\).</p>`,
        T`<p>You believe that a new quoting rule earns 0.05 ticks per trade more. A single trade varies with a standard deviation of 1 tick, and trades are independent. You will adopt the rule if after n trades \(z = \bar x/(1/\sqrt n) \ge 1.96\).</p><p>How many trades do you need so that you adopt a rule that really is this good with probability 80%? You have \(\Phi(0.84) \approx 0.80\).</p>`),
      answer: I2_ANS,
      tol: COUNT,
      percentHint: false,
      unit: L('Trades', 'trades'),
      mistakes: [
        { value: I2_HALF, message: L('Damit liegt die Schwelle genau beim wahren Vorteil: Das gibt nur 50 % Power.', 'That puts the threshold exactly at the true edge: it gives only 50% power.') },
        { value: Math.pow(2 / I2_EDGE, 2), message: L('Das ist die Zahl für einen typischen z-Wert von 2 – das sind etwa 50 % Power, nicht 80 %.', 'That is the number for a typical z-value of 2 – about 50% power, not 80%.') },
        { value: I2_ROOT, message: L('Das ist √n. Quadriere noch.', 'That is √n. Now square it.') },
        { value: I2_WRONG_SIGN, message: L('Vorzeichen: Der wahre Mittelwert von z muss 0,84 über der Schwelle 1,96 liegen, nicht darunter.', 'Sign: the true mean of z has to lie 0.84 above the threshold 1.96, not below it.') },
        { value: I2_ONLY_B, message: L('Hier fehlt die Schwelle 1,96: Der Mittelwert von z muss 1,96 + 0,84 erreichen.', 'The threshold 1.96 is missing here: the mean of z has to reach 1.96 + 0.84.') }
      ],
      hints: [
        L('Wenn die Regel wirklich 0,05 Ticks bringt: Um welchen Mittelwert schwankt z, und mit welcher Standardabweichung?', 'If the rule really earns 0.05 ticks: around what mean does z vary, and with what standard deviation?'),
        L(T`z ist ungefähr normalverteilt um \(0{,}05\sqrt n\) mit Standardabweichung 1. Die Power ist \(P(z \ge 1{,}96)\).`, T`z is roughly normal around \(0.05\sqrt n\) with standard deviation 1. The power is \(P(z \ge 1.96)\).`),
        L(T`80 % Power heißt: Die Schwelle 1,96 liegt 0,84 Standardabweichungen <em>unter</em> dem Mittelwert von z.`, T`80% power means: the threshold 1.96 lies 0.84 standard deviations <em>below</em> the mean of z.`)
      ],
      steps: [
        L(T`Unter der Alternative ist \(\bar x \approx N(0{,}05;\ 1/n)\), also z ungefähr normalverteilt um \(0{,}05\sqrt n\) mit Standardabweichung 1.`, T`Under the alternative, \(\bar x \approx N(0.05, 1/n)\), so z is roughly normal around \(0.05\sqrt n\) with standard deviation 1.`),
        L(T`Power \(= P(z \ge 1{,}96) = \Phi(0{,}05\sqrt n - 1{,}96)\).`, T`Power \(= P(z \ge 1.96) = \Phi(0.05\sqrt n - 1.96)\).`),
        L(T`80 % verlangt \(0{,}05\sqrt n - 1{,}96 = 0{,}84\), also \(\sqrt n = 2{,}8/0{,}05 = 56\).`, T`80% requires \(0.05\sqrt n - 1.96 = 0.84\), so \(\sqrt n = 2.8/0.05 = 56\).`),
        L(`n = ${I2_ANS}: etwa doppelt so viele wie die ${I2_HALF} Trades für 50 % Power; nennt die Annahmen (unabhängige Trades, Standardabweichung bekannt, Normalnäherung).`, `n = ${int(I2_ANS)}: about twice the ${int(I2_HALF)} trades for 50% power; states the assumptions (independent trades, known standard deviation, normal approximation).`)
      ],
      solution: L(T`<p>Bringt die Regel wirklich 0,05 Ticks, ist \(\bar x\) ungefähr normalverteilt um 0,05 mit Standardfehler \(1/\sqrt n\). Dann ist \(z = \bar x\sqrt n\) ungefähr normalverteilt um \(0{,}05\sqrt n\) mit Standardabweichung 1, und</p>\[\text{Power} = P(z \ge 1{,}96) = \Phi(0{,}05\sqrt n - 1{,}96).\]<p>Für 80 % muss \(0{,}05\sqrt n - 1{,}96 = 0{,}84\) sein, also \(\sqrt n = 2{,}8/0{,}05 = ${tex(I2_ROOT)}\) und \(n = ${tex(I2_ROOT)}^2 = ${I2_ANS}\) Trades. Zum Vergleich: Für 50 % Power reichen ${I2_HALF}. Mit dem genaueren Quantil 0,8416 statt 0,84 wären es ${I2_EXACT}.</p>`,
        T`<p>If the rule really earns 0.05 ticks, \(\bar x\) is roughly normal around 0.05 with standard error \(1/\sqrt n\). Then \(z = \bar x\sqrt n\) is roughly normal around \(0.05\sqrt n\) with standard deviation 1, and</p>\[\text{power} = P(z \ge 1.96) = \Phi(0.05\sqrt n - 1.96).\]<p>For 80% you need \(0.05\sqrt n - 1.96 = 0.84\), so \(\sqrt n = 2.8/0.05 = ${tex(I2_ROOT)}\) and \(n = ${tex(I2_ROOT)}^2 = ${I2_ANS}\) trades. For comparison: ${int(I2_HALF)} are enough for 50% power. With the more precise quantile 0.8416 instead of 0.84 it would be ${int(I2_EXACT)}.</p>`),
      followUps: [
        {
          q: L('Und wenn der Vorteil nur halb so groß ist, 0,025 Ticks?', 'And if the edge is only half as large, 0.025 ticks?'),
          a: L(T`n wächst mit \(1/\mu^2\): viermal so viele, \(4 \cdot ${I2_ANS} = ${4 * I2_ANS}\) Trades. Kleine Vorteile sind teuer zu beweisen.`,
            T`n grows like \(1/\mu^2\): four times as many, \(4 \cdot ${I2_ANS} = ${4 * I2_ANS}\) trades. Small edges are expensive to prove.`)
        },
        {
          q: L('Was, wenn je 10 aufeinanderfolgende Trades zur selben Position gehören und gemeinsam gewinnen oder verlieren?', 'What if each 10 consecutive trades belong to the same position and win or lose together?'),
          a: L(T`Dann zählen 10 Trades wie einer: Die Varianz des Durchschnitts ist etwa zehnmal so groß wie bei unabhängigen Trades. Du brauchst rund \(10 \cdot ${I2_ANS} = ${10 * I2_ANS}\) Trades – und ein naiv mit \(1/\sqrt n\) berechnetes z wäre viel zu groß.`,
            T`Then 10 trades count like one: the variance of the average is about ten times that for independent trades. You need around \(10 \cdot ${I2_ANS} = ${10 * I2_ANS}\) trades – and a z computed naively with \(1/\sqrt n\) would be far too large.`)
        },
        {
          q: L('Warum nicht einfach 99 % Power verlangen?', 'Why not simply ask for 99% power?'),
          a: L(T`Mit \(\Phi(2{,}33) \approx 0{,}99\) wäre \(\sqrt n = (1{,}96 + 2{,}33)/0{,}05 = 85{,}8\), also etwa ${int(Math.ceil(round6(Math.pow((Z95 + 2.33) / I2_EDGE, 2)) - 1e-9))} Trades. Mehr Gewissheit kostet Zeit, in der du die Regel nicht nutzt – ein Abwägen wie zwischen den beiden Fehlerarten.`,
            T`With \(\Phi(2.33) \approx 0.99\), \(\sqrt n = (1.96 + 2.33)/0.05 = 85.8\), so about ${int(Math.ceil(round6(Math.pow((Z95 + 2.33) / I2_EDGE, 2)) - 1e-9))} trades. More certainty costs time in which you do not use the rule – a trade-off like the one between the two kinds of error.`)
        }
      ]
    },
    {
      id: 'm2-i3',
      title: L('Signale, die zweimal bestehen', 'Signals that pass twice'),
      difficulty: 3,
      tags: ['bayes', 'statistics', 'market-making'],
      prompt: L(`<p>Dein Research-Team prüft jedes Jahr ${I3_N} neue Signale für die Quotierung. Erfahrungsgemäß hat jedes zehnte einen echten Vorteil. Der Test hat das Signifikanzniveau 5 % und für echte Signale die Power 50 %.</p><p>Jedes signifikante Signal wird auf frischen Daten ein zweites Mal getestet – unabhängig, mit demselben Niveau und derselben Power. Welcher Anteil der Signale, die <strong>beide</strong> Tests bestehen, hat einen echten Vorteil?</p>`,
        `<p>Your research team checks ${I3_N} new signals for quoting every year. From experience, one in ten has a real edge. The test has significance level 5% and, for real signals, power 50%.</p><p>Every significant signal is tested a second time on fresh data – independently, with the same level and the same power. What share of the signals that pass <strong>both</strong> tests has a real edge?</p>`),
      answer: I3_ANS,
      mistakes: [
        { value: I3_ONE, message: L('Das ist der Anteil nach dem ersten Test. Der zweite Test filtert weiter.', 'That is the share after the first test. The second test filters further.') },
        { value: 1 - I3_ALPHA, message: L('1 − α ist die Wahrscheinlichkeit, dass ein nutzloses Signal durchfällt – nicht der Anteil echter Signale unter den bestandenen.', '1 − α is the probability that a useless signal fails – not the share of real signals among those that pass.') },
        { value: 1 - I3_ALPHA * I3_ALPHA, message: L('Das ignoriert die Basisrate: Nutzlose Signale sind neunmal so häufig wie echte.', 'That ignores the base rate: useless signals are nine times as common as real ones.') },
        { value: I3_POWER * I3_POWER, message: L('Das ist die Wahrscheinlichkeit, dass ein echtes Signal beide Tests besteht – nicht der Anteil echter unter den bestandenen.', 'That is the probability that a real signal passes both tests – not the share of real ones among those that pass.') },
        { value: I3_F, message: L('Das ist die Basisrate vor jedem Test.', 'That is the base rate before any test.') }
      ],
      hints: [
        L(`Rechne mit erwarteten Anzahlen: Wie viele der ${I3_N} Signale sind echt, wie viele nutzlos?`, `Work with expected counts: how many of the ${I3_N} signals are real, how many useless?`),
        L('Nach dem ersten Test: echte mal Power, nutzlose mal Niveau.', 'After the first test: real ones times the power, useless ones times the level.'),
        L('Der zweite Test wirkt auf die Bestandenen genauso noch einmal.', 'The second test acts on the survivors in the same way once more.')
      ],
      steps: [
        L(`Basisraten: ${I3_REAL} echte und ${I3_USELESS} nutzlose Signale.`, `Base rates: ${I3_REAL} real and ${I3_USELESS} useless signals.`),
        L(`Erster Test: ${num(I3_TP1)} echte und ${num(I3_FP1)} nutzlose Treffer – nur ${pct(I3_ONE, 0)} echt, obwohl α = 5 %.`, `First test: ${num(I3_TP1)} real and ${num(I3_FP1)} useless hits – only ${pct(I3_ONE, 0)} real, although α = 5%.`),
        L(`Zweiter Test: ${num(I3_TP2)} echte und ${num(I3_FP2)} nutzlose bestehen beide.`, `Second test: ${num(I3_TP2)} real and ${num(I3_FP2)} useless ones pass both.`),
        L(`Anteil ${num(I3_TP2)}/${num(I3_TP2 + I3_FP2)} ≈ ${num(I3_ANS, 3)}; die Wiederholung multipliziert die falschen Treffer mit α, die echten nur mit der Power.`, `Share ${num(I3_TP2)}/${num(I3_TP2 + I3_FP2)} ≈ ${num(I3_ANS, 3)}; the repetition multiplies the false hits by α but the real ones only by the power.`)
      ],
      solution: L(T`<p>Im Mittel sind ${I3_REAL} der ${I3_N} Signale echt und ${I3_USELESS} nutzlos. Nach dem ersten Test bleiben \(${I3_REAL} \cdot ${tex(I3_POWER)} = ${tex(I3_TP1)}\) echte und \(${I3_USELESS} \cdot ${tex(I3_ALPHA)} = ${tex(I3_FP1)}\) nutzlose Treffer: Nur \(${tex(I3_TP1)}/${tex(I3_TP1 + I3_FP1)} \approx ${tex(I3_ONE, 3)}\) der signifikanten Signale sind echt – trotz α = 5 %.</p><p>Der zweite, unabhängige Test lässt \(${tex(I3_TP1)} \cdot ${tex(I3_POWER)} = ${tex(I3_TP2)}\) echte und \(${tex(I3_FP1)} \cdot ${tex(I3_ALPHA)} = ${tex(I3_FP2)}\) nutzlose übrig:</p>\[\frac{${tex(I3_TP2)}}{${tex(I3_TP2)} + ${tex(I3_FP2)}} \approx ${tex(I3_ANS, 3)}.\]<p>Die Wiederholung auf frischen Daten multipliziert die falschen Treffer mit 0,05, die echten nur mit 0,5. Das ist Bayes (Wahrscheinlichkeit 3) mit dem Test als Indiz.</p>`,
        T`<p>On average ${I3_REAL} of the ${I3_N} signals are real and ${I3_USELESS} useless. After the first test, \(${I3_REAL} \cdot ${tex(I3_POWER)} = ${tex(I3_TP1)}\) real and \(${I3_USELESS} \cdot ${tex(I3_ALPHA)} = ${tex(I3_FP1)}\) useless hits remain: only \(${tex(I3_TP1)}/${tex(I3_TP1 + I3_FP1)} \approx ${tex(I3_ONE, 3)}\) of the significant signals are real – despite α = 5%.</p><p>The second, independent test leaves \(${tex(I3_TP1)} \cdot ${tex(I3_POWER)} = ${tex(I3_TP2)}\) real and \(${tex(I3_FP1)} \cdot ${tex(I3_ALPHA)} = ${tex(I3_FP2)}\) useless ones:</p>\[\frac{${tex(I3_TP2)}}{${tex(I3_TP2)} + ${tex(I3_FP2)}} \approx ${tex(I3_ANS, 3)}.\]<p>Repeating on fresh data multiplies the false hits by 0.05 but the real ones only by 0.5. This is Bayes (Probability 3) with the test as evidence.</p>`),
      followUps: [
        {
          q: L('Warum muss der zweite Test auf frischen Daten laufen?', 'Why must the second test run on fresh data?'),
          a: L('Auf denselben Daten ist er nicht unabhängig: Ein Signal, das zufällig gut aussah, sieht dort wieder gut aus. Die falschen Treffer würden fast alle erneut bestehen, und der Filter wirkt nicht.',
            'On the same data it is not independent: a signal that looked good by chance looks good there again. Almost all false hits would pass again, and the filter does not work.')
        },
        {
          q: L('Statt zweier Tests ein einziger, strengerer einseitiger z-Test zum Niveau 0,25 %: dieselbe Statistik auf denselben ersten Daten, nur mit höherer Schwelle. Nimm an, der z-Wert eines echten Signals ist normalverteilt mit Standardabweichung 1. Welche Power hat der Test, und welcher Anteil der Treffer ist dann echt?', 'Instead of two tests, a single stricter one-sided z-test at the 0.25% level: the same statistic on the same first data, only with a higher threshold. Assume the z-value of a real signal is normal with standard deviation 1. What is the power of the test, and what share of the hits is real then?'),
          a: L(T`Mit Standardabweichung 1 legt die Power 50 % zum Niveau 5 % den Mittelwert fest: Der z-Wert eines echten Signals liegt im Mittel genau auf der 5-%-Schwelle ${num(I3_Z05, 2)}. Die neue Schwelle ist ${num(I3_ZS, 2)}, also Power \(1 - \Phi(${tex(I3_ZS, 2)} - ${tex(I3_Z05, 2)}) \approx ${tex(I3_STRICT_POWER, 2)}\). Dann \(${I3_REAL} \cdot ${tex(I3_STRICT_POWER, 2)} = ${tex(I3_STRICT_TP)}\) echte gegen \(${I3_USELESS} \cdot 0{,}0025 = ${tex(I3_STRICT_FP)}\) nutzlose Treffer: \(${tex(I3_STRICT, 3)}\). Fast so sauber, aber du findest nur etwa halb so viele echte Signale (${num(I3_STRICT_TP)} statt ${num(I3_TP2)}) – dafür braucht der zweite Test frische Daten.`,
            T`With standard deviation 1, power 50% at the 5% level fixes the mean: the z-value of a real signal lies on average exactly at the 5% threshold ${num(I3_Z05, 2)}. The new threshold is ${num(I3_ZS, 2)}, so the power is \(1 - \Phi(${tex(I3_ZS, 2)} - ${tex(I3_Z05, 2)}) \approx ${tex(I3_STRICT_POWER, 2)}\). Then \(${I3_REAL} \cdot ${tex(I3_STRICT_POWER, 2)} = ${tex(I3_STRICT_TP)}\) real against \(${I3_USELESS} \cdot 0.0025 = ${tex(I3_STRICT_FP)}\) useless hits: \(${tex(I3_STRICT, 3)}\). Almost as clean, but you find only about half as many real signals (${num(I3_STRICT_TP)} instead of ${num(I3_TP2)}) – in return, the second test needs fresh data.`)
        },
        {
          q: L('Und wenn nur jedes hundertste Signal echt ist?', 'And if only one signal in a hundred is real?'),
          a: L(T`Dann sind es nach beiden Tests im Mittel \(${tex(I3_RARE_TP)}\) echte gegen \(${tex(I3_RARE_FP)}\) nutzlose: nur \(${tex(I3_RARE, 3)}\). Bei seltenen echten Effekten entscheidet die Basisrate – selbst zwei bestandene Tests überzeugen dann kaum.`,
            T`Then after both tests there are on average \(${tex(I3_RARE_TP)}\) real against \(${tex(I3_RARE_FP)}\) useless: only \(${tex(I3_RARE, 3)}\). When real effects are rare, the base rate decides – even two passed tests then hardly convince.`)
        }
      ]
    }
  ]);
})(window.SL = window.SL || {});
