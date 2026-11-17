/* Wahrscheinlichkeit, Level 8: Grenzwertsätze und Bootstrap. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const S = SL.stats;
  const { h, clear } = SL.ui;
  const { tex, num, pct } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // Counts and positions must be entered exactly.
  const COUNT = { abs: 0.01, rel: 0 };
  const round6 = (x) => Math.round(x * 1e6) / 1e6;
  const Z95 = 1.96;

  // Sequences are stored as K/Z; the displayed letters follow the language (H/T in English).
  const coinHtml = (seq) => '<span class="coins coins-inline">' +
    seq.split('').map((c) => '<span class="coin coin-' + (c === 'K' ? 'k' : 'z') + '">' + W.coinLetter(c) + '</span>').join('') + '</span>';

  // ---------- Shared widget helpers ----------

  function simButtons(items) {
    return h('div', { class: 'sim-buttons' }, items.map(([label, fn, primary]) => SL.ui.button(label, fn, primary ? 'btn-primary' : '')));
  }

  function setGoal(el, n, target, de, en) {
    el.textContent = n < target
      ? L('Noch ' + int(target - n) + ' ' + de + ' bis zum Ziel von ' + int(target) + '.', int(target - n) + ' more ' + en + ' to reach the goal of ' + int(target) + '.')
      : L('Ziel erreicht.', 'Goal reached.');
  }

  // Points [i, f(i)] for i = 1..n, thinned to about 300 so long runs stay light.
  function sampled(n, f) {
    const pts = [];
    const step = Math.max(1, Math.floor(n / 300));
    for (let i = 1; i <= n; i += step) pts.push([i, f(i)]);
    if (n && pts[pts.length - 1][0] !== n) pts.push([n, f(n)]);
    return pts;
  }

  function normalPdf(x, mu, sd) {
    const z = (x - mu) / sd;
    return Math.exp(-0.5 * z * z) / (sd * Math.sqrt(2 * Math.PI));
  }

  const signed = (x, d) => (x > 0 ? '+' : '') + num(x, d);
  // Whole numbers: German writes four digits without a separator (1600), English groups them (1,600).
  const int = (x) => (SL.lang !== 'en' && Math.abs(x) < 10000 ? String(x) : num(x, 0));

  // ---------- Lesson 1 widgets ----------

  // A die rolled again and again; the running mean approaches 3.5.
  function runningMeanDie(el, api) {
    const target = 500;
    const cum = [0];
    const last = [];
    const recent = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const stats = h('p', { class: 'sim-stats' });
    const box = h('div', { class: 'chart-wrap' });
    const goal = h('p', { class: 'sim-goal' });

    function roll(m) {
      for (let i = 0; i < m; i += 1) {
        const v = api.rng.int(1, 6);
        cum.push(cum[cum.length - 1] + v);
        last.push(v);
      }
      while (last.length > 12) last.shift();
      draw();
      if (cum.length - 1 >= target) api.done();
    }

    el.append(simButtons([[L('1 Wurf', '1 roll'), () => roll(1)], [L('10 Würfe', '10 rolls'), () => roll(10)], [L('100 Würfe', '100 rolls'), () => roll(100), true]]),
      recent, stats, box, goal);

    function draw() {
      const n = cum.length - 1;
      clear(recent);
      if (n) recent.append(h('span', { class: 'muted small' }, L('Letzte Würfe:', 'Last rolls:')), W.dice(last));
      stats.textContent = n
        ? L(int(n) + ' Würfe; laufender Mittelwert ' + num(cum[n] / n, 3), int(n) + ' rolls; running mean ' + num(cum[n] / n, 3))
        : L('Noch nicht gewürfelt.', 'No rolls yet.');
      clear(box);
      SL.Chart(box, { x: [0, Math.max(20, n)], y: [1, 6], height: 190, xLabel: L('Anzahl Würfe', 'Number of rolls'), yTicks: [1, 2, 3, 4, 5, 6] })
        .hline(3.5, { cls: 'c-theory', label: num(3.5, 1) })
        .line(sampled(n, (i) => cum[i] / i), { cls: 'c-emp' });
      setGoal(goal, n, target, 'Würfe', 'rolls');
    }
    draw();
  }

  // Share of heads versus the count difference (heads minus half the tosses), with ± one SD.
  function countVsShare(el, api) {
    const target = 10000;
    const cum = [0];
    const stats = h('p', { class: 'sim-stats' });
    const shareBox = h('div', { class: 'chart-wrap' });
    const diffBox = h('div', { class: 'chart-wrap' });
    const goal = h('p', { class: 'sim-goal' });

    function toss(m) {
      for (let i = 0; i < m; i += 1) cum.push(cum[cum.length - 1] + (api.rng.bernoulli(0.5) ? 1 : 0));
      draw();
      if (cum.length - 1 >= target) api.done();
    }

    el.append(simButtons([[L('10 Würfe', '10 tosses'), () => toss(10)], [L('100 Würfe', '100 tosses'), () => toss(100)], [L('1000 Würfe', '1000 tosses'), () => toss(1000), true]]),
      stats,
      h('p', { class: 'muted small' }, L('Anteil von Kopf', 'Share of heads')), shareBox,
      h('p', { class: 'muted small' }, L('Anzahl Kopf minus die Hälfte der Würfe', 'Number of heads minus half the tosses')), diffBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('deine Würfe', 'your tosses') }, { cls: 'c-theory', label: L('± eine Standardabweichung', '± one standard deviation') }]),
      goal);

    function draw() {
      const n = cum.length - 1;
      const xMax = Math.max(100, n);
      clear(shareBox);
      SL.Chart(shareBox, { x: [0, xMax], y: [0.3, 0.7], height: 150, yTicks: [0.3, 0.4, 0.5, 0.6, 0.7], yFormat: (v) => pct(v, 0) })
        .hline(0.5, { cls: 'c-muted' })
        .line(sampled(xMax, (i) => 0.5 + 0.5 / Math.sqrt(i)), { cls: 'c-theory' })
        .line(sampled(xMax, (i) => 0.5 - 0.5 / Math.sqrt(i)), { cls: 'c-theory' })
        .line(sampled(n, (i) => cum[i] / i), { cls: 'c-emp' });
      let maxAbs = 0;
      for (let i = 1; i <= n; i += 1) maxAbs = Math.max(maxAbs, Math.abs(cum[i] - i / 2));
      const yMax = Math.ceil(Math.max(10, 1.15 * maxAbs, 1.1 * Math.sqrt(xMax)));
      clear(diffBox);
      SL.Chart(diffBox, { x: [0, xMax], y: [-yMax, yMax], height: 170, xLabel: L('Anzahl Würfe', 'Number of tosses') })
        .hline(0, { cls: 'c-muted' })
        .line(sampled(xMax, (i) => Math.sqrt(i) / 2), { cls: 'c-theory' })
        .line(sampled(xMax, (i) => -Math.sqrt(i) / 2), { cls: 'c-theory' })
        .line(sampled(n, (i) => cum[i] - i / 2), { cls: 'c-emp' });
      stats.textContent = n
        ? L(int(n) + ' Würfe; ' + int(cum[n]) + '× Kopf; Anteil ' + pct(cum[n] / n, 2) + '; Kopf minus Hälfte: ' + signed(cum[n] - n / 2, 1),
          int(n) + ' tosses; ' + int(cum[n]) + ' heads; share ' + pct(cum[n] / n, 2) + '; heads minus half: ' + signed(cum[n] - n / 2, 1))
        : L('Noch nicht geworfen.', 'No tosses yet.');
      setGoal(goal, n, target, 'Würfe', 'tosses');
    }
    draw();
  }

  // ---------- Lesson 1 ----------

  const SD_COUNT = Math.sqrt(10000 * 0.5 * 0.5);
  const SD_SHARE = SD_COUNT / 10000;
  const DILUTED = (530 + 500) / 2000;
  const FILL_SD = round6(Math.sqrt(0.2 * 0.8 / 400));

  SL.registerCardLesson({
    id: 'w8-lln',
    area: AREA,
    level: 8,
    order: 1,
    title: L('Das Gesetz der großen Zahlen', 'The law of large numbers'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Du würfelst sehr oft mit einem fairen Würfel und bildest den Durchschnitt aller Augenzahlen. In der Nähe welcher Zahl landet dieser Durchschnitt? Schätze.</p>',
          '<p>You roll a fair die very many times and average all the numbers rolled. Close to which number does this average end up? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 1, max: 6, step: 0.1, value: 2, format: (v) => num(v, 1) },
        feedback(v) {
          const close = Math.abs(v - 3.5) <= 0.2;
          return L('Deine Schätzung: <strong>' + num(v, 1) + '</strong>. ' + (close ? 'Sehr nah dran! ' : '') + 'Der Erwartungswert eines Würfels ist (1 + 2 + … + 6)/6 = 3,5 (Level 4). Ob der Durchschnitt wirklich dorthin läuft, prüfst du gleich selbst.',
            'Your estimate: <strong>' + num(v, 1) + '</strong>. ' + (close ? 'Very close! ' : '') + 'The expected value of a die is (1 + 2 + … + 6)/6 = 3.5 (Level 4). Whether the average really heads there, you’ll check for yourself in a moment.');
        }
      },
      {
        type: 'number',
        body: L('<p>In Level 1 pendelte sich der Anteil von Kopf bei 50 % ein. Ein Anteil ist auch ein Durchschnitt: Schreib 1 für Kopf und 0 für Zahl.</p><p>Fünf Würfe ergaben ' + coinHtml('KZKKZ') + ', also 1, 0, 1, 1, 0. Was ist der Durchschnitt dieser Zahlen?</p>',
          '<p>In Level 1 the share of heads settled near 50%. A share is also an average: write 1 for heads and 0 for tails.</p><p>Five tosses gave ' + coinHtml('KZKKZ') + ', i.e. 1, 0, 1, 1, 0. What is the average of these numbers?</p>'),
        answer: 0.6,
        answerText: L('3/5 = 0,6', '3/5 = 0.6'),
        hint: L('Addiere die fünf Zahlen und teile durch 5.', 'Add the five numbers and divide by 5.'),
        mistakes: [{ value: 3, message: L('Das ist die Summe, also die Anzahl Kopf. Teile noch durch die 5 Würfe.', 'That is the sum, i.e. the number of heads. Now divide by the 5 tosses.') }],
        explain: L(T`<p>\(\tfrac{1+0+1+1+0}{5} = \tfrac35 = 0{,}6\) – genau der Anteil von Kopf. Alles, was für Durchschnitte gilt, gilt also auch für Anteile.</p>`,
          T`<p>\(\tfrac{1+0+1+1+0}{5} = \tfrac35 = 0.6\) – exactly the share of heads. So everything that holds for averages also holds for shares.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Jetzt ein Würfel. Würfle mindestens 500-mal. Die blaue Kurve zeigt den <strong>laufenden Mittelwert</strong>: den Durchschnitt aller bisherigen Würfe. Die orange Linie liegt bei 3,5.</p>',
          '<p>Now a die. Roll it at least 500 times. The blue curve shows the <strong>running mean</strong>: the average of all rolls so far. The orange line is at 3.5.</p>'),
        widget: runningMeanDie,
        explain: L('Anfangs springt der Mittelwert stark, mit vielen Würfen wird er ruhig.', 'At first the mean jumps around a lot; with many rolls it calms down.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Ein fairer Würfel wird immer wieder geworfen; der laufende Mittelwert ist der Durchschnitt aller bisherigen Würfe.',
          'A fair die is rolled again and again; the running mean is the average of all rolls so far.'),
        body: L('<p>Was passiert mit dem laufenden Mittelwert, wenn die Zahl der Würfe wächst?</p>', '<p>What happens to the running mean as the number of rolls grows?</p>'),
        options: [
          { value: 'closer', label: L('Er bleibt immer näher bei 3,5', 'It stays ever closer to 3.5') },
          { value: 'exact', label: L('Irgendwann trifft er genau 3,5 und bleibt dort', 'At some point it hits exactly 3.5 and stays there'), why: L('Er schwankt weiter ein wenig – aber die Schwankungen werden immer kleiner.', 'It keeps fluctuating a little – but the fluctuations become ever smaller.') },
          { value: 'drift', label: L('Nach einer Weile entfernt er sich wieder von 3,5', 'After a while it drifts away from 3.5 again'), why: L('Schau auf die Kurve: Späte Würfe bewegen den Mittelwert kaum, denn jeder neue Wurf ist nur einer von vielen.', 'Look at the curve: late rolls barely move the mean, because each new roll is only one of many.') }
        ],
        answer: 'closer',
        explain: L(T`<p>Das ist das <strong>Gesetz der großen Zahlen</strong>: Der Mittelwert von n unabhängigen Würfen,</p>\[\bar X_n = \frac{X_1 + \dots + X_n}{n},\]<p>kommt mit wachsendem n beliebig nahe an den Erwartungswert \(E[X] = 3{,}5\). Die Münze aus Level 1 ist der Fall mit den Werten 1 und 0.</p>`,
          T`<p>This is the <strong>law of large numbers</strong>: the mean of n independent rolls,</p>\[\bar X_n = \frac{X_1 + \dots + X_n}{n},\]<p>gets arbitrarily close to the expected value \(E[X] = 3.5\) as n grows. The coin from Level 1 is the case with the values 1 and 0.</p>`)
      },
      {
        type: 'predict',
        body: L('<p>Jetzt die andere Seite der Medaille. Bei 100 fairen Münzwürfen liegt die Anzahl Kopf typischerweise etwa 5 neben 50. Wie weit liegt sie bei <strong>10 000</strong> Würfen typischerweise neben 5000?</p>',
          '<p>Now the other side of the coin. With 100 fair tosses, the number of heads typically lands about 5 away from 50. How far from 5000 does it typically land with <strong>10,000</strong> tosses?</p>'),
        options: [
          { value: 'smaller', label: L('Weniger als 5 daneben – viele Würfe gleichen aus', 'Less than 5 off – many tosses even things out'), why: L('So denken viele. Gleich siehst du, ob es stimmt.', 'Many people think so. You’ll see shortly whether it holds.') },
          { value: 'same', label: L('Auch etwa 5 daneben', 'Also about 5 off'), why: L('Ein vorsichtiger Tipp – die Simulation entscheidet.', 'A cautious guess – the simulation will decide.') },
          { value: 'larger', label: L('Mehr als 5 daneben', 'More than 5 off'), why: L('Mutig – prüfen wir es.', 'Bold – let’s check it.') }
        ],
        explain: L('Wirf und beobachte beides: den Anteil und die Anzahl.', 'Toss and watch both: the share and the count.')
      },
      {
        type: 'sim',
        body: L('<p>Wirf bis zu 10 000-mal. Oben: der Anteil von Kopf. Unten: die Anzahl Kopf minus die Hälfte der Würfe. Die orangen Kurven zeigen die typische Größe der Abweichung (eine Standardabweichung).</p>',
          '<p>Toss up to 10,000 times. Top: the share of heads. Bottom: the number of heads minus half the tosses. The orange curves show the typical size of the deviation (one standard deviation).</p>'),
        widget: countVsShare,
        explain: L('Der Anteil kommt 50 % immer näher. Die Differenz bei der Anzahl wandert dagegen weiter – und ihre typische Größe wächst.', 'The share gets ever closer to 50%. The difference in the count, though, keeps wandering – and its typical size grows.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Eine faire Münze; beobachtet wurden der Anteil von Kopf (Ziel 50 %) und die Anzahl-Differenz, also die Anzahl Kopf minus die Hälfte der Würfe (Ziel 0).',
          'A fair coin; observed were the share of heads (target 50%) and the count difference, i.e. the number of heads minus half the tosses (target 0).'),
        body: L('<p>Was hast du nach 10 000 Würfen beobachtet?</p>', '<p>What did you observe after 10,000 tosses?</p>'),
        options: [
          { value: 'both', label: L('Anteil und Anzahl-Differenz kommen beide ihrem Ziel näher', 'Share and count difference both get closer to their targets'), why: L('Schau auf das untere Bild: Die Anzahl-Differenz schrumpft nicht gegen 0.', 'Look at the lower chart: the count difference does not shrink towards 0.') },
          { value: 'share', label: L('Der Anteil kommt 50 % nahe, die Anzahl-Differenz schrumpft aber nicht', 'The share gets close to 50%, but the count difference does not shrink') },
          { value: 'neither', label: L('Keines von beiden beruhigt sich', 'Neither of them settles'), why: L('Schau auf das obere Bild: Der Anteil beruhigt sich sehr wohl bei 50 %.', 'Look at the upper chart: the share does settle near 50%.') }
        ],
        answer: 'share',
        explain: L(T`<p>Die Abweichung der Anzahl wächst wie \(\sqrt n\) – aber n wächst schneller. Darum schrumpft die Abweichung des Anteils, also Anzahl-Abweichung geteilt durch n. Das Gesetz der großen Zahlen spricht über Anteile und Mittelwerte, nie über Anzahlen.</p>`,
          T`<p>The deviation of the count grows like \(\sqrt n\) – but n grows faster. So the deviation of the share, the count deviation divided by n, shrinks. The law of large numbers talks about shares and averages, never about counts.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Aus Level 5: Die Anzahl Kopf bei n Würfen ist binomialverteilt mit Varianz \(np(1-p)\). Wie groß ist die <strong>Standardabweichung</strong> der Anzahl Kopf bei \(n = 10\,000\) fairen Würfen?</p>`,
          T`<p>From Level 5: the number of heads in n tosses is binomial with variance \(np(1-p)\). What is the <strong>standard deviation</strong> of the number of heads in \(n = 10\,000\) fair tosses?</p>`),
        answer: SD_COUNT,
        percentHint: false,
        mistakes: [
          { value: 2500, message: L('Das ist die Varianz. Die Standardabweichung ist ihre Wurzel.', 'That is the variance. The standard deviation is its square root.') },
          { value: 100, message: L('√10 000 = 100 vergisst den Faktor p(1 − p) = 1/4 unter der Wurzel.', '√10,000 = 100 forgets the factor p(1 − p) = 1/4 under the root.') },
          { value: 5000, message: L('Das ist die erwartete Anzahl Kopf, nicht ihre Streuung.', 'That is the expected number of heads, not its spread.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(np(1-p)\) für \(n = 10\,000\) und \(p = 0{,}5\)?</p>`, T`<p>What is \(np(1-p)\) for \(n = 10\,000\) and \(p = 0.5\)?</p>`),
          options: [{ value: 2500, label: '2500' }, { value: 5000, label: '5000' }, { value: 50, label: '50' }],
          answer: 2500,
          explain: L(T`\(10\,000 \cdot 0{,}5 \cdot 0{,}5 = 2500\) – das ist die Varianz.`, T`\(10\,000 \cdot 0.5 \cdot 0.5 = 2500\) – that is the variance.`)
        },
        explain: L(T`<p>\(\sqrt{2500} = ${tex(SD_COUNT)}\). Bei 100 Würfen war es \(\sqrt{25} = 5\): 100-mal so viele Würfe, 10-mal so große typische Abweichung der Anzahl.</p>`,
          T`<p>\(\sqrt{2500} = ${tex(SD_COUNT)}\). With 100 tosses it was \(\sqrt{25} = 5\): 100 times as many tosses, a 10 times larger typical deviation of the count.</p>`)
      },
      {
        type: 'number',
        given: L('Eine faire Münze; die Anzahl Kopf hat die Standardabweichung ' + num(SD_COUNT, 0) + '.',
          'A fair coin; the number of heads has standard deviation ' + num(SD_COUNT, 0) + '.'),
        body: L('<p>Und die Standardabweichung des <strong>Anteils</strong> von Kopf, also der Anzahl geteilt durch 10 000?</p>', '<p>And the standard deviation of the <strong>share</strong> of heads, i.e. the count divided by 10,000?</p>'),
        answer: SD_SHARE,
        answerText: L('50/10 000 = 0,005 = 0,5 %', '50/10,000 = 0.005 = 0.5%'),
        mistakes: [
          { value: SD_COUNT, message: L('Das ist die Standardabweichung der Anzahl. Teile sie noch durch n = 10 000.', 'That is the standard deviation of the count. Now divide it by n = 10,000.') },
          { value: 0.25, message: L('Du hast die Varianz 2500 durch n geteilt. Teile die Standardabweichung 50 durch n.', 'You divided the variance 2500 by n. Divide the standard deviation 50 by n.') }
        ],
        scaffold: {
          body: L('<p>Teilst du eine Zufallsvariable durch 10 000, dann wird ihre Standardabweichung geteilt durch …</p>', '<p>If you divide a random variable by 10,000, its standard deviation is divided by …</p>'),
          options: [{ value: 100, label: '100' }, { value: 10000, label: L('10 000', '10,000') }, { value: 1, label: '1' }],
          answer: 10000,
          explain: L('Durch 10 000 – die Standardabweichung skaliert wie die Zufallsvariable selbst (Level 5).', 'By 10,000 – the standard deviation scales like the random variable itself (Level 5).')
        },
        explain: L(T`<p>\(50/10\,000 = ${tex(SD_SHARE)}\), also 0,5 Prozentpunkte. Bei 100 Würfen waren es \(5/100 = 0{,}05\). Allgemein hat der Anteil die Standardabweichung \(\sqrt{p(1-p)/n}\) – sie schrumpft wie \(1/\sqrt n\).</p>`,
          T`<p>\(50/10\,000 = ${tex(SD_SHARE)}\), i.e. 0.5 percentage points. With 100 tosses it was \(5/100 = 0.05\). In general the share has standard deviation \(\sqrt{p(1-p)/n}\) – it shrinks like \(1/\sqrt n\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Nach 1000 Würfen hast du 530-mal Kopf – 30 mehr als die Hälfte. Du wirfst noch 1000-mal. Welchen Anteil Kopf erwartest du nach allen 2000 Würfen?</p>',
          '<p>After 1000 tosses you have 530 heads – 30 more than half. You toss 1000 more times. What share of heads do you expect after all 2000 tosses?</p>'),
        answer: DILUTED,
        answerText: L('1030/2000 = 0,515', '1030/2000 = 0.515'),
        mistakes: [
          { value: 0.5, message: L('Dafür müsste Zahl aufholen. Die Münze hat kein Gedächtnis: Die nächsten 1000 Würfe bringen im Mittel 500-mal Kopf.', 'For that, tails would have to catch up. The coin has no memory: the next 1000 tosses give 500 heads on average.') },
          { value: 0.53, message: L('Auch die Glückssträhne setzt sich nicht fort: Die nächsten 1000 Würfe bringen im Mittel 500-mal Kopf.', 'The lucky streak doesn’t continue either: the next 1000 tosses give 500 heads on average.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Kopf erwartest du bei den nächsten 1000 Würfen?</p>', '<p>How many heads do you expect in the next 1000 tosses?</p>'),
          options: [
            { value: 470, label: '470', why: L('Die Münze gleicht nichts aus – sie hat kein Gedächtnis.', 'The coin doesn’t compensate – it has no memory.') },
            { value: 500, label: '500' },
            { value: 530, label: '530', why: L('Auch eine Glückssträhne setzt sich nicht fort.', 'A lucky streak doesn’t continue either.') }
          ],
          answer: 500,
          explain: L('Genau: 500, wie bei jeden 1000 fairen Würfen.', 'Exactly: 500, as for any 1000 fair tosses.')
        },
        explain: L(T`<p>\(\tfrac{530 + 500}{2000} = ${tex(DILUTED)}\). Der Überschuss von 30 bleibt im Mittel bestehen – aber er wird verdünnt: von 3 auf 1,5 Prozentpunkte über der Hälfte. Das Gesetz der großen Zahlen wirkt durch <strong>Verdünnen, nicht durch Ausgleichen</strong>.</p>`,
          T`<p>\(\tfrac{530 + 500}{2000} = ${tex(DILUTED)}\). The surplus of 30 remains on average – but it gets diluted: from 3 to 1.5 percentage points above half. The law of large numbers works by <strong>dilution, not compensation</strong>.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Jede deiner Quotes wird unabhängig mit Wahrscheinlichkeit 0,2 gefüllt. Du schätzt die Fill-Rate als Anteil gefüllter Quotes unter 400 Quotes. Wie groß ist die Standardabweichung dieses Anteils?</p>',
          '<p>Each of your quotes is filled independently with probability 0.2. You estimate the fill rate as the share of filled quotes among 400 quotes. What is the standard deviation of this share?</p>'),
        answer: FILL_SD,
        mistakes: [
          { value: 8, message: L('Das ist die Standardabweichung der Anzahl Fills. Teile noch durch 400.', 'That is the standard deviation of the number of fills. Now divide by 400.') },
          { value: 0.0004, message: L('Das ist die Varianz des Anteils. Zieh noch die Wurzel.', 'That is the variance of the share. Take the square root.') },
          { value: 0.16, message: L('p(1 − p) allein berücksichtigt die 400 Quotes nicht.', 'p(1 − p) alone does not take the 400 quotes into account.') }
        ],
        explain: L(T`<p>\(\sqrt{0{,}2 \cdot 0{,}8 / 400} = \sqrt{0{,}0004} = ${tex(FILL_SD)}\). Die beobachtete Fill-Rate liegt also typischerweise etwa 2 Prozentpunkte neben den wahren 20 %. Mit 1600 Quotes wäre es 1 Punkt.</p>`,
          T`<p>\(\sqrt{0.2 \cdot 0.8 / 400} = \sqrt{0.0004} = ${tex(FILL_SD)}\). So the observed fill rate typically lands about 2 percentage points from the true 20%. With 1600 quotes it would be 1 point.</p>`)
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Viele Leute werfen jeweils eine faire Münze 1 000 000-mal. Was stimmt für die Anzahl Kopf in ihren Serien?</p>', '<p>Many people each toss a fair coin 1,000,000 times. What is true of the number of heads in their series?</p>'),
        options: [
          { value: 'pinned', label: L('In fast allen Serien liegt sie höchstens 3 neben 500 000', 'In almost all series it is within 3 of 500,000'), why: L('Die Anzahl weicht typischerweise um etwa 500 ab. Höchstens 3 daneben landet sie in weniger als 1 % solcher Serien.', 'The count typically deviates by about 500. It lands within 3 of half in less than 1% of such series.') },
          { value: 'plausible', label: L('Typisch sind Abweichungen von einigen Hundert, etwa 500 412-mal Kopf – Anteil 50,04 %', 'Deviations of a few hundred are typical, such as 500,412 heads – a share of 50.04%') },
          { value: 'far', label: L('Ergebnisse wie 530 000-mal Kopf – Anteil 53 % – kommen regelmäßig vor', 'Results like 530,000 heads – a share of 53% – come up regularly'), why: L('Der Anteil hat nur 0,05 Prozentpunkte Standardabweichung. 53 % lägen 60 Standardabweichungen daneben.', 'The share has a standard deviation of only 0.05 percentage points. 53% would be 60 standard deviations away.') }
        ],
        answer: 'plausible',
        explain: L(T`<p>Standardabweichung der Anzahl: \(\sqrt{10^6 \cdot 0{,}25} = 500\), des Anteils: 0,05 Prozentpunkte. 412 zu viel ist weniger als eine Standardabweichung – und als Anteil winzig.</p>`,
          T`<p>Standard deviation of the count: \(\sqrt{10^6 \cdot 0.25} = 500\); of the share: 0.05 percentage points. 412 too many is less than one standard deviation – and tiny as a share.</p>`)
      }
    ]
  });

  // ---------- Lesson 2 widget ----------

  const CLT_SOURCES = {
    unif: { draw: (rng) => rng.uniform(), mu: 0.5, sigma: Math.sqrt(1 / 12), lo: 0, hi: 1, bins: 40, xLabel: L('Mittelwert von n Zufallszahlen', 'Average of n random numbers') },
    exp: { draw: (rng) => rng.exponential(1), mu: 1, sigma: 1, lo: 0, hi: 4, bins: 40, xLabel: L('mittlere Wartezeit (Sekunden)', 'Average waiting time (seconds)') }
  };

  // Many averages of n values from a source distribution, with the matching normal curve.
  function cltWidget(el, api, o) {
    const src = CLT_SOURCES[o.source];
    const target = 3000;
    let n = o.ns[0];
    let means = [];
    let made = 0;
    const seg = SL.ui.segmented({
      label: L('Wie viele Werte pro Mittelwert?', 'How many values per average?'),
      options: o.ns.map((k) => ({ value: k, label: 'n = ' + k })),
      value: n,
      onChange: (v) => { n = v; means = []; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let i = 0; i < m; i += 1) {
        let s = 0;
        for (let j = 0; j < n; j += 1) s += src.draw(api.rng);
        means.push(s / n);
      }
      made += m;
      draw();
      if (made >= target) api.done();
    }

    el.append(seg.el, simButtons([[L('1000 Mittelwerte', '1000 averages'), () => run(1000), true]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('deine Mittelwerte', 'your averages') }, { cls: 'c-theory', label: L('Normalverteilung mit gleichem Mittelwert und gleicher Standardabweichung', 'normal curve with the same mean and standard deviation') }]),
      stats, goal);

    function draw() {
      const sd = src.sigma / Math.sqrt(n);
      const hist = S.histogram(means, src.lo, src.hi, src.bins);
      const dens = hist.counts.map((c) => (means.length ? c / (means.length * hist.width) : 0));
      const curve = [];
      for (let i = 0; i <= 200; i += 1) {
        const x = src.lo + ((src.hi - src.lo) * i) / 200;
        curve.push([x, normalPdf(x, src.mu, sd)]);
      }
      const top = Math.max(normalPdf(src.mu, src.mu, sd), ...dens) * 1.12;
      clear(box);
      SL.Chart(box, { x: [src.lo, src.hi], y: [0, top], height: 200, xLabel: src.xLabel, yAxis: false })
        .hist(hist.edges, dens, { cls: 'c-emp' })
        .line(curve, { cls: 'c-theory' });
      stats.textContent = means.length > 1
        ? L('n = ' + n + '; ' + int(means.length) + ' Mittelwerte; ihre Standardabweichung ' + num(S.sd(means), 3) + ' (ein einzelner Wert: ' + num(src.sigma, 3) + ')',
          'n = ' + n + '; ' + int(means.length) + ' averages; their standard deviation ' + num(S.sd(means), 3) + ' (a single value: ' + num(src.sigma, 3) + ')')
        : L('Noch keine Mittelwerte für n = ' + n + '.', 'No averages yet for n = ' + n + '.');
      setGoal(goal, made, target, 'Mittelwerte', 'averages');
    }
    draw();
  }

  // ---------- Lesson 2 ----------

  const SIG_U = Math.sqrt(1 / 12);
  const SD_U12 = SIG_U / Math.sqrt(12);

  SL.registerCardLesson({
    id: 'w8-zgs',
    area: AREA,
    level: 8,
    order: 2,
    title: L('Der zentrale Grenzwertsatz', 'The central limit theorem'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Ein Würfel: Alle sechs Augenzahlen sind gleich wahrscheinlich – die Verteilung ist flach. Jetzt wirfst du <strong>zehn</strong> Würfel und addierst, immer wieder. Welche Form hat die Verteilung der Summe?</p>',
          '<p>One die: all six numbers are equally likely – the distribution is flat. Now you roll <strong>ten</strong> dice and add them up, again and again. What shape does the distribution of the sum have?</p>'),
        options: [
          { value: 'flat', label: L('Auch flach', 'Flat as well'), why: L('Viele erwarten das – jeder einzelne Würfel ist ja flach.', 'Many expect this – after all, each single die is flat.') },
          { value: 'bell', label: L('Glockenförmig', 'Bell-shaped'), why: L('Ein gutes Gespür – gleich sehen wir, warum.', 'A good instinct – we’ll see why shortly.') },
          { value: 'u', label: L('U-förmig: extreme Summen sind häufig', 'U-shaped: extreme sums are common'), why: L('Eine interessante Idee – prüfen wir sie.', 'An interesting idea – let’s test it.') }
        ],
        explain: L('Fangen wir mit zwei Würfeln an.', 'Let’s start with two dice.')
      },
      {
        type: 'choice',
        body: L('<p>Mit zwei Würfeln: Welche Augensumme ist am häufigsten?</p>', '<p>With two dice: which sum is the most frequent?</p>'),
        options: [
          { value: 2, label: '2', why: L('Die 2 entsteht nur aus (1,1) – einem von 36 Paaren.', 'A 2 arises only from (1,1) – one of 36 pairs.') },
          { value: 7, label: '7' },
          { value: 12, label: '12', why: L('Die 12 entsteht nur aus (6,6) – einem von 36 Paaren.', 'A 12 arises only from (6,6) – one of 36 pairs.') }
        ],
        answer: 7,
        layout: 'grid',
        explain: L('<p>Die 7: Sechs der 36 Paare ergeben 7, aber nur eines die 2 oder die 12. Schon zwei flache Würfel bevorzugen die Mitte, denn mittlere Summen lassen sich auf viele Arten erreichen, extreme auf wenige.</p>',
          '<p>7: six of the 36 pairs give 7, but only one gives 2 or 12. Even two flat dice favour the middle, because middle sums can be reached in many ways and extreme ones in few.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Auch eine gleichverteilte Zufallszahl auf [0, 1] (Level 6) ist flach. Das Widget bildet 1000-mal den Mittelwert von n solchen Zahlen. Probiere n = 1, 2, 3 und 12. Die orange Kurve ist eine Normalverteilung mit demselben Mittelwert und derselben Standardabweichung.</p>',
          '<p>A uniform random number on [0, 1] (Level 6) is flat too. The widget takes the average of n such numbers, 1000 times per click. Try n = 1, 2, 3 and 12. The orange curve is a normal curve with the same mean and standard deviation.</p>'),
        widget: (el, api) => cltWidget(el, api, { source: 'unif', ns: [1, 2, 3, 12] }),
        explain: L('Mit n = 1 ist das Histogramm flach, mit n = 2 ein Dreieck, ab etwa n = 3 eine Glocke – und es wird schmaler.', 'With n = 1 the histogram is flat, with n = 2 a triangle, from about n = 3 on a bell – and it gets narrower.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Immer wieder wird der Mittelwert von n gleichverteilten Zufallszahlen auf [0, 1] gebildet (n = 1, 2, 3 und 12); das Histogramm zeigt diese Mittelwerte.',
          'Again and again the average of n uniform random numbers on [0, 1] is taken (n = 1, 2, 3 and 12); the histogram shows these averages.'),
        body: L('<p>Was passiert mit dem Histogramm der Mittelwerte, wenn n wächst?</p>', '<p>What happens to the histogram of the averages as n grows?</p>'),
        options: [
          { value: 'flatNarrow', label: L('Es bleibt flach, wird aber schmaler', 'It stays flat but gets narrower'), why: L('Schau auf n = 3 oder n = 12: Die Mitte ist viel häufiger als die Ränder.', 'Look at n = 3 or n = 12: the middle is much more frequent than the edges.') },
          { value: 'bellWide', label: L('Es wird glockenförmig, behält aber seine Breite', 'It becomes bell-shaped but keeps its width'), why: L('Vergleiche die Achse: Bei n = 12 liegen fast alle Mittelwerte zwischen 0,3 und 0,7.', 'Compare the axis: at n = 12 almost all averages lie between 0.3 and 0.7.') },
          { value: 'bellNarrow', label: L('Es wird glockenförmig und schmaler', 'It becomes bell-shaped and narrower') }
        ],
        answer: 'bellNarrow',
        explain: L('Zwei Effekte zugleich: Die Form nähert sich der Normalverteilung, und die Streuung schrumpft. Als Nächstes: um wie viel?', 'Two effects at once: the shape approaches the normal curve, and the spread shrinks. Next: by how much?')
      },
      {
        type: 'choice',
        body: L(T`<p>Aus Level 7: Eine Summe von n unabhängigen Kopien hat die Standardabweichung \(\sigma\sqrt n\), wenn eine Kopie \(\sigma\) hat. Der Mittelwert ist die Summe geteilt durch n. Welche Standardabweichung hat der Mittelwert?</p>`,
          T`<p>From Level 7: a sum of n independent copies has standard deviation \(\sigma\sqrt n\) if one copy has \(\sigma\). The average is the sum divided by n. What is the standard deviation of the average?</p>`),
        options: [
          { value: 'n', label: T`\(\sigma/n\)`, why: L(T`Teilen durch n macht aus \(\sigma\sqrt n\) den Wert \(\sigma\sqrt n/n\) – das ist \(\sigma/\sqrt n\), nicht \(\sigma/n\).`, T`Dividing by n turns \(\sigma\sqrt n\) into \(\sigma\sqrt n/n\) – that is \(\sigma/\sqrt n\), not \(\sigma/n\).`) },
          { value: 'root', label: T`\(\sigma/\sqrt n\)` },
          { value: 'sum', label: T`\(\sigma\sqrt n\)`, why: L('Das ist die Standardabweichung der Summe. Der Mittelwert teilt sie durch n.', 'That is the standard deviation of the sum. The average divides it by n.') }
        ],
        answer: 'root',
        layout: 'grid',
        scaffold: {
          body: L('<p>Teilst du eine Zufallsvariable durch n, dann wird ihre Standardabweichung geteilt durch …</p>', '<p>If you divide a random variable by n, its standard deviation is divided by …</p>'),
          options: [{ value: 'n', label: 'n' }, { value: 'sqrt', label: T`\(\sqrt n\)` }, { value: 'sq', label: T`\(n^2\)`, why: L(T`Durch \(n^2\) wird die Varianz geteilt – die Standardabweichung ist ihre Wurzel.`, T`The variance is divided by \(n^2\) – the standard deviation is its square root.`) }],
          answer: 'n',
          explain: L(T`Durch n: \(\operatorname{Var}(X/n) = \operatorname{Var}(X)/n^2\), also wird die Standardabweichung durch n geteilt.`, T`By n: \(\operatorname{Var}(X/n) = \operatorname{Var}(X)/n^2\), so the standard deviation is divided by n.`)
        },
        explain: L(T`<p>\(\sigma\sqrt n / n = \sigma/\sqrt n\). Viermal so viele Daten halbieren also die Standardabweichung des Mittelwerts.</p>`,
          T`<p>\(\sigma\sqrt n / n = \sigma/\sqrt n\). So four times as much data halves the standard deviation of the average.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Eine gleichverteilte Zahl auf [0, 1] hat die Standardabweichung \(\sigma \approx ${tex(SIG_U, 4)}\). Welche Standardabweichung hat der Mittelwert von \(n = 12\) solchen Zahlen?</p>`,
          T`<p>A uniform number on [0, 1] has standard deviation \(\sigma \approx ${tex(SIG_U, 4)}\). What is the standard deviation of the average of \(n = 12\) such numbers?</p>`),
        answer: SD_U12,
        percentHint: false,
        hint: L(T`\(\sigma/\sqrt n\) mit \(\sqrt{12} \approx 3{,}46\).`, T`\(\sigma/\sqrt n\) with \(\sqrt{12} \approx 3.46\).`),
        mistakes: [
          { value: SIG_U / 12, message: L('Du hast durch n geteilt. Teile durch √n.', 'You divided by n. Divide by √n.') },
          { value: SIG_U * Math.sqrt(12), message: L('Das ist die Standardabweichung der Summe der 12 Zahlen.', 'That is the standard deviation of the sum of the 12 numbers.') }
        ],
        explain: L(T`<p>\(${tex(SIG_U, 4)}/\sqrt{12} \approx ${tex(SD_U12, 4)}\). Das passt zur schmalen Glocke bei n = 12 im Widget.</p>`,
          T`<p>\(${tex(SIG_U, 4)}/\sqrt{12} \approx ${tex(SD_U12, 4)}\). That matches the narrow bell at n = 12 in the widget.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Wartezeiten zwischen Orders sind schief: meist kurz, ab und zu sehr lang (Exponentialverteilung, Level 6). Werden auch ihre Mittelwerte glockenförmig? Probiere n = 1, 2, 5 und 30.</p>',
          '<p>Waiting times between orders are skewed: mostly short, now and then very long (exponential distribution, Level 6). Do their averages become bell-shaped too? Try n = 1, 2, 5 and 30.</p>'),
        widget: (el, api) => cltWidget(el, api, { source: 'exp', ns: [1, 2, 5, 30] }),
        explain: L('Mit n = 1 siehst du die schiefe Exponentialform. Der Mittelwert von 30 Wartezeiten ist fast glockenförmig – nur eine leichte Neigung nach rechts bleibt.', 'With n = 1 you see the skewed exponential shape. The average of 30 waiting times is almost bell-shaped – only a slight lean to the right remains.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Wartezeiten zwischen Orders sind exponentialverteilt: meist kurz, ab und zu sehr lang; das Histogramm zeigt viele Mittelwerte von je n solchen Wartezeiten.',
          'Waiting times between orders are exponential: mostly short, now and then very long; the histogram shows many averages of n such waiting times each.'),
        body: L('<p>Wie sieht das Histogramm der Mittelwerte von n = 30 Wartezeiten aus?</p>', '<p>What does the histogram of the averages of n = 30 waiting times look like?</p>'),
        options: [
          { value: 'skewed', label: L('So schief wie eine einzelne Wartezeit', 'As skewed as a single waiting time'), why: L('Vergleiche n = 1 und n = 30: Der lange rechte Ausläufer verschwindet fast.', 'Compare n = 1 and n = 30: the long right tail almost disappears.') },
          { value: 'nearBell', label: L('Fast glockenförmig, um die mittlere Wartezeit herum', 'Almost bell-shaped, centred on the mean waiting time') },
          { value: 'exact', label: L('Exakt normalverteilt', 'Exactly normal'), why: L('Fast – aber eine leichte Rechtsschiefe bleibt. Der Satz ist eine Näherung, die mit wachsendem n besser wird.', 'Almost – but a slight right skew remains. The theorem is an approximation that improves as n grows.') }
        ],
        answer: 'nearBell',
        explain: L(T`<p><strong>Zentraler Grenzwertsatz:</strong> Sind \(X_1, \dots, X_n\) unabhängig und gleich verteilt mit Mittelwert \(\mu\) und Standardabweichung \(\sigma\), dann gilt für großes n</p>\[\bar X_n \approx N\!\left(\mu,\ \frac{\sigma^2}{n}\right)\]<p>– egal, welche Form eine einzelne Beobachtung hat. Die Summe ist ungefähr \(N(n\mu,\ n\sigma^2)\).</p>`,
          T`<p><strong>Central limit theorem:</strong> if \(X_1, \dots, X_n\) are independent and identically distributed with mean \(\mu\) and standard deviation \(\sigma\), then for large n</p>\[\bar X_n \approx N\!\left(\mu,\ \frac{\sigma^2}{n}\right)\]<p>– whatever the shape of a single observation. The sum is approximately \(N(n\mu,\ n\sigma^2)\).</p>`)
      },
      {
        type: 'number',
        body: L('<p>Ein Market Maker verdient pro Trade im Mittel 0,05 € bei einer Standardabweichung von 1 € (meist ein kleiner Gewinn, manchmal ein großer Verlust). Die Trades sind unabhängig. Welche Standardabweichung hat der Gesamtgewinn eines Tages mit 400 Trades?</p>',
          '<p>A market maker earns €0.05 per trade on average, with a standard deviation of €1 (mostly a small gain, sometimes a big loss). The trades are independent. What is the standard deviation of the total profit of a day with 400 trades?</p>'),
        answer: 20,
        unit: '€',
        percentHint: false,
        mistakes: [
          { value: 400, message: L('Das ist die Varianz der Summe. Zieh noch die Wurzel.', 'That is the variance of the total. Take the square root.') },
          { value: 0.05, message: L('1/√400 = 0,05 wäre die Standardabweichung des Durchschnitts pro Trade. Die Summe hat σ√n.', '1/√400 = 0.05 would be the standard deviation of the average per trade. The total has σ√n.') }
        ],
        scaffold: {
          body: L('<p>Die Varianzen unabhängiger Trades addieren sich. Welche Varianz hat der Gesamtgewinn?</p>', '<p>The variances of independent trades add up. What is the variance of the total profit?</p>'),
          options: [{ value: 400, label: '400' }, { value: 20, label: '20' }, { value: 1, label: '1' }],
          answer: 400,
          explain: L(T`\(400 \cdot 1^2 = 400\).`, T`\(400 \cdot 1^2 = 400\).`)
        },
        explain: L(T`<p>\(1 \cdot \sqrt{400} = 20\) €. Der erwartete Gesamtgewinn ist \(400 \cdot 0{,}05 = 20\) € – genauso groß wie die Standardabweichung.</p>`,
          T`<p>\(1 \cdot \sqrt{400} = 20\) euros. The expected total is \(400 \cdot 0.05 = 20\) euros – the same size as the standard deviation.</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Nach dem zentralen Grenzwertsatz ist der Tagesgewinn ungefähr normalverteilt mit Mittelwert 20 € und Standardabweichung 20 €. Nimm an, dass diese Normalnäherung hier gut passt. Wie wahrscheinlich ist ungefähr ein Verlusttag (Summe unter 0)?</p>',
          '<p>By the central limit theorem the daily total is approximately normal with mean €20 and standard deviation €20. Assume that this normal approximation fits well here. Roughly how likely is a losing day (total below 0)?</p>'),
        options: [
          { value: '2.5', label: L('etwa 2,5 %', 'about 2.5%'), why: L('2,5 % lägen 2 Standardabweichungen unter dem Mittelwert. 0 liegt nur eine unter 20.', '2.5% would be 2 standard deviations below the mean. 0 is only one below 20.') },
          { value: '16', label: L('etwa 16 %', 'about 16%') },
          { value: '50', label: L('etwa 50 %', 'about 50%'), why: L('Das gälte, wenn der Mittelwert 0 wäre. Er ist 20.', 'That would hold if the mean were 0. It is 20.') }
        ],
        answer: '16',
        layout: 'grid',
        scaffold: {
          body: L('<p>Wie viele Standardabweichungen liegt der Wert 0 unter dem Mittelwert 20?</p>', '<p>How many standard deviations below the mean of 20 is the value 0?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 20, label: '20' }],
          answer: 1,
          explain: L('Eine: (20 − 0)/20 = 1.', 'One: (20 − 0)/20 = 1.')
        },
        explain: L('<p>68–95–99,7-Regel: 68 % liegen innerhalb ±1 Standardabweichung, also je 16 % darunter und darüber. Etwa jeder sechste Tag ist ein Verlusttag – trotz positivem Vorteil.</p><p>Vorsicht: Sind die Verluste selten, aber sehr groß, passt die Näherung oft erst bei viel mehr Trades.</p>',
          '<p>68–95–99.7 rule: 68% lie within ±1 standard deviation, so 16% lie below and 16% above. Roughly one day in six is a losing day – despite a positive edge.</p><p>Careful: if the losses are rare but very large, the approximation often only fits for many more trades.</p>')
      },
      {
        type: 'choice',
        given: L('Gewinn pro Trade: Standardabweichung 1 €; die Trades sind unabhängig.',
          'Profit per trade: standard deviation €1; the trades are independent.'),
        noHelp: true,
        body: L('<p>Dieselben Trades, aber 1600 Stück (vier Tage). Der Gesamtgewinn hat den Mittelwert 1600 · 0,05 € = 80 €. Wie wahrscheinlich ist insgesamt ein Verlust, wenn die Normalnäherung gut passt?</p>',
          '<p>The same trades, but 1600 of them (four days). The total profit has mean 1600 · €0.05 = €80. How likely is an overall loss if the normal approximation fits well?</p>'),
        options: [
          { value: '16', label: L('etwa 16 %', 'about 16%'), why: L('Bei 1600 Trades wächst der Mittelwert um den Faktor 4, die Standardabweichung nur um den Faktor 2: 0 liegt jetzt 2 Standardabweichungen darunter.', 'With 1600 trades the mean grows by a factor of 4, the standard deviation only by a factor of 2: 0 now lies 2 standard deviations below.') },
          { value: '2.5', label: L('etwa 2,5 %', 'about 2.5%') },
          { value: '0.15', label: L('etwa 0,15 %', 'about 0.15%'), why: L('Das wären 3 Standardabweichungen unter dem Mittelwert. Rechne die Standardabweichung der Summe nach.', 'That would be 3 standard deviations below the mean. Recompute the standard deviation of the total.') }
        ],
        answer: '2.5',
        layout: 'grid',
        explain: L(T`<p>Standardabweichung \(\sqrt{1600} = 40\) €, also liegt 0 genau \(80/40 = 2\) Standardabweichungen unter dem Mittelwert: etwa 2,5 %. Der Mittelwert wächst wie n, die Streuung nur wie \(\sqrt n\) – darum setzt sich ein Vorteil auf lange Sicht durch.</p>`,
          T`<p>Standard deviation \(\sqrt{1600} = 40\) euros, so 0 lies exactly \(80/40 = 2\) standard deviations below the mean: about 2.5%. The mean grows like n, the spread only like \(\sqrt n\) – that is why an edge wins out in the long run.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ordergrößen sind schief verteilt: Mittelwert 300 Aktien, Standardabweichung 400 Aktien. Du mittelst die Größen von 64 unabhängigen Orders. Welche Standardabweichung hat dieser Mittelwert?</p>',
          '<p>Order sizes are skewed: mean 300 shares, standard deviation 400 shares. You average the sizes of 64 independent orders. What is the standard deviation of this average?</p>'),
        answer: 400 / Math.sqrt(64),
        unit: L('Aktien', 'shares'),
        percentHint: false,
        mistakes: [
          { value: 400 / 64, message: L('Du hast durch n geteilt. Teile durch √n = 8.', 'You divided by n. Divide by √n = 8.') },
          { value: 400 * 8, message: L('Das ist die Standardabweichung der Summe der 64 Größen.', 'That is the standard deviation of the sum of the 64 sizes.') },
          { value: 400 * 400 / 64, message: L('Das ist die Varianz des Mittelwerts. Zieh die Wurzel.', 'That is the variance of the average. Take the square root.') }
        ],
        explain: L(T`<p>\(400/\sqrt{64} = 50\) Aktien. Nach dem zentralen Grenzwertsatz ist der Mittelwert ungefähr normalverteilt um 300 – obwohl einzelne Größen schief verteilt sind.</p>`,
          T`<p>\(400/\sqrt{64} = 50\) shares. By the central limit theorem the average is approximately normal around 300 – even though single sizes are skewed.</p>`)
      }
    ]
  });

  // ---------- Lesson 3 widget ----------

  const CI_MU = 3;
  // Spreads in cents: Gamma(9, rate 3) is positive and mildly skewed with mean 3 and standard deviation 1.
  // With s estimated from the data, the coverage of x̄ ± 1.96 s/√n is about 93.5 % at n = 25 and 94.7 % at n = 100.
  const spreadDraw = (rng) => rng.gamma(9, 3);

  // 50 confidence intervals per click from fresh samples; red ones miss the true mean.
  function ciWidget(el, api) {
    const target = 200;
    let n = 25;
    let batch = [];
    let made = 0;
    const tally = { 25: [0, 0], 100: [0, 0] };
    const seg = SL.ui.segmented({
      label: L('Momentaufnahmen pro Intervall', 'Snapshots per interval'),
      options: [{ value: 25, label: 'n = 25' }, { value: 100, label: 'n = 100' }],
      value: n,
      onChange: (v) => { n = v; batch = []; draw(); }
    });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run() {
      batch = [];
      for (let k = 0; k < 50; k += 1) {
        const xs = [];
        for (let i = 0; i < n; i += 1) xs.push(spreadDraw(api.rng));
        const m = S.mean(xs);
        const half = (Z95 * S.sd(xs)) / Math.sqrt(n);
        const hit = Math.abs(m - CI_MU) <= half;
        batch.push({ m, half, hit });
        tally[n][0] += 1;
        if (hit) tally[n][1] += 1;
      }
      made += 50;
      draw();
      if (made >= target) api.done();
    }

    el.append(seg.el, simButtons([[L('50 Intervalle', '50 intervals'), run, true]]), box,
      SL.ui.legend([{ cls: 'c-emp', label: L('enthält den wahren Wert', 'contains the true value') }, { cls: 'c-bad', label: L('verfehlt ihn', 'misses it') }, { cls: 'c-theory', label: L('wahrer Wert 3,0 Cent', 'true value 3.0 cents') }]),
      stats, goal);

    function draw() {
      clear(box);
      const chart = SL.Chart(box, { x: [2, 4], y: [0, 51], height: 280, xLabel: L('durchschnittlicher Spread (Cent)', 'average spread (cents)'), yAxis: false });
      chart.segments(batch.map((b, k) => ({ x1: b.m - b.half, x2: b.m + b.half, y: 50 - k, cls: b.hit ? 'c-emp' : 'c-bad' })));
      chart.dots(batch.map((b, k) => [b.m, 50 - k]), { cls: 'c-muted', r: 1.8 });
      chart.vline(CI_MU, { cls: 'c-theory' });
      const parts = [];
      if (batch.length) {
        const hits = batch.filter((b) => b.hit).length;
        parts.push(L('Diese 50: ' + hits + ' treffen.', 'These 50: ' + hits + ' hit.'));
      }
      [25, 100].forEach((k) => {
        const [m, hits] = tally[k];
        if (m) parts.push(L('Alle mit n = ' + k + ': ' + pct(hits / m, 1) + ' von ' + m + ' treffen.', 'All with n = ' + k + ': ' + pct(hits / m, 1) + ' of ' + m + ' hit.'));
      });
      stats.textContent = parts.length ? parts.join(' ') : L('Noch keine Intervalle.', 'No intervals yet.');
      setGoal(goal, made, target, 'Intervalle', 'intervals');
    }
    draw();
  }

  // ---------- Lesson 3 ----------

  const SE25 = 1 / Math.sqrt(25);
  const HALF25 = round6(Z95 * SE25);
  const UPPER25 = round6(3 + HALF25);
  const FILL_HALF = round6(Z95 * Math.sqrt(0.2 * 0.8 / 400));
  const SE64 = 1.6 / Math.sqrt(64);
  const LOWER64 = round6(4 - Z95 * SE64);

  SL.registerCardLesson({
    id: 'w8-konfidenz',
    area: AREA,
    level: 8,
    order: 3,
    title: L('Konfidenzintervalle', 'Confidence intervals'),
    minutes: 11,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Du hast den Spread einer Aktie zu 25 zufälligen Zeitpunkten notiert: im Durchschnitt 3,0 Cent, Standardabweichung 1,0 Cent. Der wahre langfristige Durchschnitt ist unbekannt. Wie weit kann er von 3,0 entfernt sein? Wähle einen Bereich ±, dem du in 95 von 100 Fällen trauen würdest.</p>',
          '<p>You recorded a stock’s spread at 25 random moments: on average 3.0 cents, standard deviation 1.0 cent. The true long-run average is unknown. How far from 3.0 might it be? Choose a range ± that you would trust in 95 out of 100 cases.</p>'),
        slider: { label: L('Bereich ± (Cent)', 'Range ± (cents)'), min: 0, max: 1.5, step: 0.05, value: 0.75, format: (v) => '± ' + num(v, 2) },
        feedback(v) {
          const extra = v >= 0.9
            ? L(' Viele wählen etwa die Standardabweichung der Einzelwerte (1,0 Cent). Der Durchschnitt schwankt aber viel weniger als einzelne Werte.', ' Many choose about the standard deviation of single values (1.0 cent). But the average fluctuates much less than single values.')
            : '';
          return L('Dein Bereich: 3,0 ± ' + num(v, 2) + ' Cent. Im Lauf der Lektion rechnest du ihn genau aus.', 'Your range: 3.0 ± ' + num(v, 2) + ' cents. During this lesson you’ll work it out exactly.') + extra;
        }
      },
      {
        type: 'choice',
        given: L('Spread einer Aktie zu 25 zufälligen Zeitpunkten notiert: Durchschnitt 3,0 Cent, Standardabweichung 1,0 Cent; der wahre langfristige Durchschnitt ist unbekannt.',
          'A stock’s spread recorded at 25 random moments: average 3.0 cents, standard deviation 1.0 cent; the true long-run average is unknown.'),
        body: L('<p>Was würde einen ehrlichen Bereich um deinen Durchschnitt <strong>schmaler</strong> machen?</p>', '<p>What would make an honest range around your average <strong>narrower</strong>?</p>'),
        options: [
          { value: 'fewer', label: L('Weniger Zeitpunkte, etwa 10 statt 25', 'Fewer moments, say 10 instead of 25'), why: L('Weniger Daten machen den Durchschnitt unsicherer.', 'Less data make the average more uncertain.') },
          { value: 'more', label: L('Mehr Zeitpunkte, etwa 100 statt 25', 'More moments, say 100 instead of 25') },
          { value: 'wild', label: L('Eine Aktie, deren Spread stärker schwankt', 'A stock whose spread varies more'), why: L('Stärker schwankende Einzelwerte machen auch den Durchschnitt unsicherer.', 'More variable single values make the average more uncertain too.') }
        ],
        answer: 'more',
        explain: L(T`<p>Mehr Daten – der Mittelwert schwankt weniger (Lektion 2: Standardabweichung \(\sigma/\sqrt n\)).</p>`, T`<p>More data – the average fluctuates less (lesson 2: standard deviation \(\sigma/\sqrt n\)).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Der Mittelwert hat die Standardabweichung \(\sigma/\sqrt n\). Du kennst \(\sigma\) nicht und nimmst stattdessen die Standardabweichung deiner Daten, \(s = 1{,}0\) Cent. Berechne \(s/\sqrt n\) für \(n = 25\).</p>`,
          T`<p>The average has standard deviation \(\sigma/\sqrt n\). You don’t know \(\sigma\), so you use the standard deviation of your data instead, \(s = 1.0\) cent. Compute \(s/\sqrt n\) for \(n = 25\).</p>`),
        answer: SE25,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 1 / 25, message: L('Du hast durch n geteilt. Teile durch √n = 5.', 'You divided by n. Divide by √n = 5.') },
          { value: 5, message: L('Das ist die Standardabweichung der Summe von 25 Werten.', 'That is the standard deviation of the sum of 25 values.') }
        ],
        explain: L(T`<p>\(1{,}0/\sqrt{25} = ${tex(SE25)}\) Cent. Diese geschätzte Standardabweichung des Mittelwerts heißt <strong>Standardfehler</strong>: \(\text{SE} = s/\sqrt n\).</p>`,
          T`<p>\(1.0/\sqrt{25} = ${tex(SE25)}\) cents. This estimated standard deviation of the average is called the <strong>standard error</strong>: \(\text{SE} = s/\sqrt n\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Nach dem zentralen Grenzwertsatz ist der Durchschnitt \(\bar x\) deiner Daten ungefähr normalverteilt um den wahren Mittelwert \(\mu\), mit Standardabweichung SE. In welchem Anteil der Stichproben landet \(\bar x\) innerhalb von \(\pm 1{,}96\,\text{SE}\) um \(\mu\)?</p>`,
          T`<p>By the central limit theorem, the average \(\bar x\) of your data is approximately normal around the true mean \(\mu\), with standard deviation SE. In what share of samples does \(\bar x\) land within \(\pm 1.96\,\text{SE}\) of \(\mu\)?</p>`),
        options: [
          { value: 68, label: L('68 %', '68%'), why: L('68 % gehören zu ±1 Standardabweichung.', '68% belongs to ±1 standard deviation.') },
          { value: 95, label: L('95 %', '95%') },
          { value: 99.7, label: L('99,7 %', '99.7%'), why: L('99,7 % gehören zu ±3 Standardabweichungen.', '99.7% belongs to ±3 standard deviations.') }
        ],
        answer: 95,
        layout: 'grid',
        explain: L('<p>95 %. Die 1,96 ist die genaue Version der „2“ aus der 68–95–99,7-Regel (Level 6).</p>', '<p>95%. The 1.96 is the precise version of the “2” in the 68–95–99.7 rule (Level 6).</p>')
      },
      {
        type: 'choice',
        body: L(T`<p>Liegt \(\bar x\) höchstens \(1{,}96\,\text{SE}\) von \(\mu\) entfernt, dann liegt auch \(\mu\) höchstens \(1{,}96\,\text{SE}\) von \(\bar x\) entfernt. Welcher Bereich enthält also in 95 % der Stichproben den wahren Wert \(\mu\)?</p>`,
          T`<p>If \(\bar x\) is at most \(1.96\,\text{SE}\) away from \(\mu\), then \(\mu\) is also at most \(1.96\,\text{SE}\) away from \(\bar x\). So which range contains the true value \(\mu\) in 95% of samples?</p>`),
        options: [
          { value: 'mu', label: L(T`\(\mu \pm 1{,}96\,\text{SE}\)`, T`\(\mu \pm 1.96\,\text{SE}\)`), why: L('μ kennen wir nicht – genau das suchen wir. Der Bereich muss aus den Daten kommen.', 'We don’t know μ – that is exactly what we are looking for. The range must come from the data.') },
          { value: 'xbar', label: L(T`\(\bar x \pm 1{,}96\,\text{SE}\)`, T`\(\bar x \pm 1.96\,\text{SE}\)`) },
          { value: 's', label: L(T`\(\bar x \pm 1{,}96\,s\)`, T`\(\bar x \pm 1.96\,s\)`), why: L('s beschreibt einzelne Werte. Der Durchschnitt schwankt viel weniger: Nimm SE = s/√n.', 's describes single values. The average fluctuates much less: use SE = s/√n.') }
        ],
        answer: 'xbar',
        scaffold: {
          body: L(T`<p>Angenommen, \(\bar x = 3{,}0\) liegt 0,3 unter \(\mu\). Wo liegt \(\mu\), von \(\bar x\) aus gesehen?</p>`, T`<p>Suppose \(\bar x = 3.0\) lies 0.3 below \(\mu\). Where does \(\mu\) lie, seen from \(\bar x\)?</p>`),
          options: [
            { value: 'above', label: L('0,3 darüber', '0.3 above') },
            { value: 'below', label: L('0,3 darunter', '0.3 below'), why: L('Liegt x̄ unter μ, dann liegt μ über x̄.', 'If x̄ lies below μ, then μ lies above x̄.') },
            { value: 'unknown', label: L('Lässt sich nicht sagen', 'Can’t say'), why: L('Doch: Der Abstand ist in beide Richtungen derselbe.', 'Yes you can: the distance is the same in both directions.') }
          ],
          answer: 'above',
          explain: L('Genau: Abstand ist symmetrisch. Liegt x̄ nah an μ, liegt μ genauso nah an x̄.', 'Exactly: distance is symmetric. If x̄ is close to μ, then μ is just as close to x̄.')
        },
        explain: L(T`<p>Das ist das <strong>95-%-Konfidenzintervall</strong>:</p>\[\bar x \pm 1{,}96\,\frac{s}{\sqrt n}.\]<p>Genauer ist es eine Näherung: Sie passt gut, wenn n groß genug ist, dass \(\bar x\) fast normalverteilt und s nah an σ ist.</p>`,
          T`<p>This is the <strong>95% confidence interval</strong>:</p>\[\bar x \pm 1.96\,\frac{s}{\sqrt n}.\]<p>Strictly, it is an approximation: it works well when n is large enough for \(\bar x\) to be nearly normal and for s to be close to σ.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Deine Daten: \(\bar x = 3{,}0\) Cent, \(s = 1{,}0\), \(n = 25\). Wo liegt das <strong>obere Ende</strong> des 95-%-Konfidenzintervalls?</p>`,
          T`<p>Your data: \(\bar x = 3.0\) cents, \(s = 1.0\), \(n = 25\). Where is the <strong>upper end</strong> of the 95% confidence interval?</p>`),
        answer: UPPER25,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 3 + Z95 * 1, message: L('Hier fehlt das √n: Der Durchschnitt schwankt weniger als einzelne Werte.', 'The √n is missing here: the average fluctuates less than single values.') },
          { value: 3 + SE25, message: L('Der Faktor 1,96 fehlt – so bekämst du nur etwa 68 %.', 'The factor 1.96 is missing – that would give only about 68%.') },
          { value: 3 + Z95 / 25, message: L('Teile s durch √n = 5, nicht durch n = 25.', 'Divide s by √n = 5, not by n = 25.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die halbe Breite 1,96 · SE mit SE = 0,2?</p>', '<p>What is the half-width 1.96 · SE with SE = 0.2?</p>'),
          options: [{ value: 'a', label: L('0,392', '0.392') }, { value: 'b', label: L('1,96', '1.96') }, { value: 'c', label: L('0,2', '0.2') }],
          answer: 'a',
          explain: L(T`\(1{,}96 \cdot 0{,}2 = ${tex(HALF25)}\).`, T`\(1.96 \cdot 0.2 = ${tex(HALF25)}\).`)
        },
        explain: L(T`<p>\(3{,}0 + 1{,}96 \cdot 0{,}2 = ${tex(UPPER25)}\). Das Intervall ist \([${tex(3 - HALF25)};\ ${tex(UPPER25)}]\) – etwa \(\pm 0{,}39\) Cent. Vergleiche mit deiner Schätzung vom Anfang.</p>`,
          T`<p>\(3.0 + 1.96 \cdot 0.2 = ${tex(UPPER25)}\). The interval is \([${tex(3 - HALF25)},\ ${tex(UPPER25)}]\) – about \(\pm 0.39\) cents. Compare with your estimate from the start.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Was bedeutet „95 %“? Hier kennt das Widget die Wahrheit: Der durchschnittliche Spread ist 3,0 Cent. Jede Linie ist ein Konfidenzintervall aus 25 neuen Momentaufnahmen. Rote Intervalle verfehlen die Wahrheit. Erzeuge mindestens 200 Intervalle und probiere auch n = 100.</p>',
          '<p>What does “95%” mean? Here the widget knows the truth: the average spread is 3.0 cents. Each line is a confidence interval from 25 new snapshots. Red intervals miss the truth. Create at least 200 intervals and also try n = 100.</p>'),
        widget: ciWidget,
        explain: L('Etwa 5 bis 7 von 100 Intervallen verfehlen den wahren Wert – bei n = 25 etwas mehr als 5, weil auch s nur geschätzt ist. Mit n = 100 sind die Intervalle halb so breit, und die Trefferquote liegt sehr nah bei 95 %.',
          'Roughly 5 to 7 of every 100 intervals miss the true value – with n = 25 slightly more than 5, because s itself is only an estimate. With n = 100 the intervals are half as wide and the hit rate is very close to 95%.')
      },
      {
        type: 'choice',
        body: L('<p>Was bedeutet „95 % Konfidenz“?</p>', '<p>What does “95% confidence” mean?</p>'),
        options: [
          { value: 'moves', label: L('Der wahre Wert wandert umher und liegt zu 95 % in diesem einen Intervall', 'The true value moves around and lies in this particular interval 95% of the time'), why: L('Der wahre Wert steht fest (im Widget 3,0). Was sich von Stichprobe zu Stichprobe bewegt, ist das Intervall.', 'The true value is fixed (3.0 in the widget). What moves from sample to sample is the interval.') },
          { value: 'data', label: L('95 % der einzelnen Beobachtungen liegen im Intervall', '95% of the single observations lie in the interval'), why: L('Das Intervall gehört zum Mittelwert. Einzelne Spreads streuen viel weiter.', 'The interval is about the mean. Single spreads scatter much more widely.') },
          { value: 'method', label: L('95 % der so gebauten Intervalle enthalten den wahren Wert', '95% of the intervals built this way contain the true value') }
        ],
        answer: 'method',
        explain: L(T`<p>Die 95 % gehören zum Verfahren: Über viele Stichproben fangen etwa 95 % der Intervalle \(\mu\) ein. Ob ein bestimmtes Intervall zu den Treffern gehört, weißt du nicht.</p>`,
          T`<p>The 95% belongs to the method: across many samples, about 95% of the intervals catch \(\mu\). Whether one particular interval is among the hits, you don’t know.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Mit 25 Momentaufnahmen ist dein Intervall ±0,39 Cent breit. Wie viele Momentaufnahmen brauchst du für ein <strong>halb so breites</strong> Intervall?</p>',
          '<p>With 25 snapshots your interval is ±0.39 cents wide. How many snapshots do you need for an interval <strong>half as wide</strong>?</p>'),
        answer: 100,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 50, message: L('Doppelt so viele Daten machen das Intervall nur um den Faktor √2 ≈ 1,41 schmaler.', 'Twice as much data narrows the interval only by a factor of √2 ≈ 1.41.') },
          { value: 625, message: L('Das macht das Intervall 5-mal schmaler – mehr als nötig.', 'That makes the interval 5 times narrower – more than needed.') }
        ],
        scaffold: {
          body: L(T`<p>Die Breite ist proportional zu \(1/\sqrt n\). Um sie zu halbieren, muss \(\sqrt n\) …</p>`, T`<p>The width is proportional to \(1/\sqrt n\). To halve it, \(\sqrt n\) must …</p>`),
          options: [{ value: 'double', label: L('sich verdoppeln', 'double') }, { value: 'half', label: L('sich halbieren', 'halve') }, { value: 'four', label: L('sich vervierfachen', 'quadruple') }],
          answer: 'double',
          explain: L(T`Genau: \(\sqrt n\) von 5 auf 10.`, T`Exactly: \(\sqrt n\) from 5 to 10.`)
        },
        explain: L(T`<p>\(\sqrt n\) muss sich verdoppeln, also n vervierfachen: \(4 \cdot 25 = 100\). Genauigkeit ist teuer: Jede Halbierung des Fehlers braucht viermal so viele Daten.</p>`,
          T`<p>\(\sqrt n\) must double, so n must quadruple: \(4 \cdot 25 = 100\). Precision is expensive: every halving of the error needs four times as much data.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Von 400 Quotes wurden 80 gefüllt: \(\hat p = 0{,}2\). Für einen Anteil ist die Standardabweichung einer einzelnen Beobachtung (1 = gefüllt, 0 = nicht) gleich \(\sqrt{\hat p(1-\hat p)}\). Wie groß ist die halbe Breite des 95-%-Konfidenzintervalls für die Fill-Rate?</p>`,
          T`<p>Of 400 quotes, 80 were filled: \(\hat p = 0.2\). For a share, the standard deviation of a single observation (1 = filled, 0 = not) is \(\sqrt{\hat p(1-\hat p)}\). What is the half-width of the 95% confidence interval for the fill rate?</p>`),
        answer: FILL_HALF,
        mistakes: [
          { value: 0.02, message: L('Das ist der Standardfehler. Multipliziere noch mit 1,96.', 'That is the standard error. Now multiply by 1.96.') },
          { value: Z95 * 0.16 / 20, message: L('Unter dem Bruchstrich steht √n, oben aber √(p̂(1 − p̂)) – nicht p̂(1 − p̂).', 'The numerator needs √(p̂(1 − p̂)), not p̂(1 − p̂).') },
          { value: Z95 * 0.4, message: L('Hier fehlt das √n = 20.', 'The √n = 20 is missing here.') }
        ],
        explain: L(T`<p>\(\text{SE} = \sqrt{0{,}2 \cdot 0{,}8/400} = 0{,}02\), halbe Breite \(1{,}96 \cdot 0{,}02 \approx ${tex(FILL_HALF)}\). Fill-Rate: 20 % ± 3,9 Prozentpunkte, also etwa \([16{,}1\,\%;\ 23{,}9\,\%]\).</p>`,
          T`<p>\(\text{SE} = \sqrt{0.2 \cdot 0.8/400} = 0.02\), half-width \(1.96 \cdot 0.02 \approx ${tex(FILL_HALF)}\). Fill rate: 20% ± 3.9 percentage points, i.e. about \([16.1\%,\ 23.9\%]\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Aus 64 Momentaufnahmen einer anderen Aktie erhältst du einen durchschnittlichen Spread von \(\bar x = 4{,}0\) Cent mit \(s = 1{,}6\) Cent. Wo liegt das <strong>untere Ende</strong> des 95-%-Konfidenzintervalls?</p>`,
          T`<p>From 64 snapshots of another stock you get an average spread of \(\bar x = 4.0\) cents with \(s = 1.6\) cents. Where is the <strong>lower end</strong> of the 95% confidence interval?</p>`),
        answer: LOWER64,
        unit: L('Cent', 'cents'),
        percentHint: false,
        mistakes: [
          { value: 4 - Z95 * 1.6, message: L('Hier fehlt das √n = 8.', 'The √n = 8 is missing here.') },
          { value: 4 - SE64, message: L('Der Faktor 1,96 fehlt.', 'The factor 1.96 is missing.') },
          { value: 4 - Z95 * 1.6 / 64, message: L('Teile s durch √n = 8, nicht durch n = 64.', 'Divide s by √n = 8, not by n = 64.') }
        ],
        explain: L(T`<p>\(\text{SE} = 1{,}6/\sqrt{64} = ${tex(SE64)}\), also \(4{,}0 - 1{,}96 \cdot ${tex(SE64)} = ${tex(LOWER64)}\). Das Intervall ist etwa \([${tex(LOWER64, 2)};\ ${tex(8 - LOWER64, 2)}]\) Cent.</p>`,
          T`<p>\(\text{SE} = 1.6/\sqrt{64} = ${tex(SE64)}\), so \(4.0 - 1.96 \cdot ${tex(SE64)} = ${tex(LOWER64)}\). The interval is about \([${tex(LOWER64, 2)},\ ${tex(8 - LOWER64, 2)}]\) cents.</p>`)
      }
    ]
  });

  // ---------- Lesson 4 widget ----------

  // Profits of 8 trades in ticks: skewed by one big winner.
  const DATA = [1, 1, 2, 2, 2, 3, 4, 9];
  const DATA_MEAN = S.mean(DATA);
  // The bootstrap standard error uses the plug-in variance (divided by n) of the data.
  const BOOT_SE = Math.sqrt(DATA.reduce((a, x) => a + (x - DATA_MEAN) * (x - DATA_MEAN), 0) / DATA.length / DATA.length);

  // Exact 2.5 % and 97.5 % quantiles of the bootstrap distribution of the mean (sums by convolution).
  const EXACT_PI = (function () {
    let dist = new Map([[0, 1]]);
    for (let k = 0; k < DATA.length; k += 1) {
      const next = new Map();
      dist.forEach((p, s) => DATA.forEach((v) => next.set(s + v, (next.get(s + v) || 0) + p / DATA.length)));
      dist = next;
    }
    const sums = Array.from(dist.keys()).sort((a, b) => a - b);
    let cum = 0;
    let lo = null;
    let hi = null;
    sums.forEach((s) => {
      cum += dist.get(s);
      if (lo === null && cum >= 0.025) lo = s / DATA.length;
      if (hi === null && cum >= 0.975) hi = s / DATA.length;
    });
    return [lo, hi];
  })();

  const CHIP = 'display:inline-block;min-width:1.9em;padding:2px 6px;margin:2px;border:1px solid var(--border);border-radius:6px;text-align:center;font-variant-numeric:tabular-nums';
  const chips = (values) => h('span', null, values.map((v) => h('span', { style: CHIP + (v === 9 ? ';font-weight:700' : '') }, String(v))));

  // Lower and upper end of the 95 % percentile interval: positions ceil(0.025 B) and ceil(0.975 B).
  function percentileInterval(sorted) {
    const N = sorted.length;
    return [sorted[Math.ceil(0.025 * N) - 1], sorted[Math.ceil(0.975 * N) - 1]];
  }

  function bootstrapWidget(el, api) {
    const target = 500;
    const means = [];
    let last = null;
    const lastRow = h('div', { class: 'sim-last', 'aria-live': 'polite' });
    const box = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run(m) {
      for (let b = 0; b < m; b += 1) {
        const r = [];
        for (let i = 0; i < DATA.length; i += 1) r.push(api.rng.pick(DATA));
        last = r;
        means.push(S.mean(r));
      }
      draw();
      if (means.length >= target) api.done();
    }

    el.append(h('div', { class: 'sim-last' }, h('span', { class: 'muted small' }, L('Daten:', 'Data:')), chips(DATA)),
      simButtons([[L('1 Stichprobe', '1 resample'), () => run(1)], [L('100 Stichproben', '100 resamples'), () => run(100), true], [L('1000 Stichproben', '1000 resamples'), () => run(1000)]]),
      lastRow, box,
      SL.ui.legend([{ cls: 'c-emp', label: L('Mittelwerte der Bootstrap-Stichproben', 'means of the resamples') }, { cls: 'c-theory', label: L('Mittelwert der Daten', 'mean of the data') }, { cls: 'c-alt', label: L('mittlere 95 % (Perzentilintervall)', 'middle 95% (percentile interval)') }]),
      stats, goal);

    function draw() {
      clear(lastRow);
      if (last) {
        lastRow.append(h('span', { class: 'muted small' }, L('Letzte Bootstrap-Stichprobe:', 'Last resample:')), chips(last),
          h('span', { class: 'sim-verdict' }, L('Mittelwert ', 'mean ') + num(S.mean(last), 3)));
      }
      const N = means.length;
      const counts = {};
      means.forEach((m) => {
        const k = Math.round(m * DATA.length);
        counts[k] = (counts[k] || 0) + 1;
      });
      const items = Object.keys(counts).map((k) => ({ x: Number(k) / DATA.length, y: counts[k] / N }));
      const top = Math.max(0.05, ...items.map((it) => it.y)) * 1.15;
      clear(box);
      const chart = SL.Chart(box, { x: [0.5, 7.5], y: [0, top], height: 200, xLabel: L('Mittelwert einer Bootstrap-Stichprobe (Ticks)', 'Mean of one resample (ticks)'), yFormat: (v) => pct(v, 0) });
      chart.bars(items, { cls: 'c-emp', width: 0.1 });
      chart.vline(DATA_MEAN, { cls: 'c-theory' });
      let ci = null;
      if (N >= 100) {
        ci = percentileInterval(means.slice().sort((a, b) => a - b));
        chart.vline(ci[0], { cls: 'c-alt' }).vline(ci[1], { cls: 'c-alt' });
      }
      stats.textContent = N
        ? L(int(N) + ' Bootstrap-Stichproben; Standardabweichung ihrer Mittelwerte ' + num(S.sd(means), 2) + (ci ? '; 95-%-Perzentilintervall [' + num(ci[0], 3) + '; ' + num(ci[1], 3) + ']' : ''),
          int(N) + ' resamples; standard deviation of their means ' + num(S.sd(means), 2) + (ci ? '; 95% percentile interval [' + num(ci[0], 3) + ', ' + num(ci[1], 3) + ']' : ''))
        : L('Noch keine Bootstrap-Stichprobe.', 'No resamples yet.');
      setGoal(goal, N, target, 'Stichproben', 'resamples');
    }
    draw();
  }

  // ---------- Lesson 4 ----------

  const RESAMPLE = [2, 9, 1, 2, 9, 3, 2, 4];
  const RESAMPLE_MEAN = S.mean(RESAMPLE);

  SL.registerCardLesson({
    id: 'w8-bootstrap',
    area: AREA,
    level: 8,
    order: 4,
    title: L('Der Bootstrap', 'The bootstrap'),
    minutes: 11,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du kennst den Gewinn von nur 8 Trades, in Ticks: 1, 1, 2, 2, 2, 3, 4, 9. Mittelwert: 3 Ticks. Wie stark würde dieser Mittelwert bei 8 anderen Trades schwanken? Kannst du das ohne neue Trades herausfinden?</p>',
          '<p>You know the profit of only 8 trades, in ticks: 1, 1, 2, 2, 2, 3, 4, 9. Mean: 3 ticks. How much would this mean vary with 8 other trades? Can you find out without new trades?</p>'),
        options: [
          { value: 'no', label: L('Nein – dafür braucht man neue Trades', 'No – that needs new trades'), why: L('Klingt logisch – aber es gibt einen überraschend einfachen Trick.', 'Sounds logical – but there is a surprisingly simple trick.') },
          { value: 'resample', label: L('Ja – neue Stichproben von 8 Werten aus diesen 8 Zahlen ziehen', 'Yes – draw new samples of 8 values from these 8 numbers'), why: L('Genau das ist die Idee dieser Lektion.', 'That is exactly the idea of this lesson.') },
          { value: 'formula', label: L('Nur mit einer Formel wie s/√n', 'Only with a formula such as s/√n'), why: L('Die Formel geht auch (Lektion 3) – aber bei 8 schiefen Werten ist die Normalnäherung wackelig. Es gibt eine Alternative.', 'The formula works too (lesson 3) – but with 8 skewed values the normal approximation is shaky. There is an alternative.') }
        ],
        explain: L('Der Trick heißt <strong>Bootstrap</strong>: Die Daten spielen selbst die Rolle der Gesamtheit.', 'The trick is called the <strong>bootstrap</strong>: the data themselves play the role of the population.')
      },
      {
        type: 'choice',
        given: L('Daten: Gewinne von 8 Trades in Ticks: 1, 1, 2, 2, 2, 3, 4, 9.', 'Data: profits of 8 trades in ticks: 1, 1, 2, 2, 2, 3, 4, 9.'),
        body: L('<p>Eine <strong>Bootstrap-Stichprobe</strong>: Zieh zufällig eine der 8 Zahlen, notiere sie, <em>leg sie zurück</em> – und wiederhole das, bis du 8 Zahlen hast. Kann die 9 darin zweimal vorkommen?</p>',
          '<p>A <strong>resample</strong>: draw one of the 8 numbers at random, note it, <em>put it back</em> – and repeat until you have 8 numbers. Can the 9 appear twice in it?</p>'),
        options: [
          { value: 'yes', label: L('Ja', 'Yes') },
          { value: 'no', label: L('Nein – in den Daten gibt es nur eine 9', 'No – there is only one 9 in the data'), why: L('Weil du zurücklegst, kann die 9 bei jedem Zug wieder gezogen werden.', 'Because you put it back, the 9 can be drawn again at every draw.') }
        ],
        answer: 'yes',
        explain: L('Ja – Ziehen mit Zurücklegen (Werkzeuge, Level 6). Eine Bootstrap-Stichprobe kann manche Werte mehrfach enthalten und andere gar nicht.', 'Yes – drawing with replacement (Toolkit, Level 6). A resample can contain some values several times and others not at all.')
      },
      {
        type: 'number',
        body: L('<p>Eine Bootstrap-Stichprobe: 2, 9, 1, 2, 9, 3, 2, 4. Wie groß ist ihr Mittelwert?</p>', '<p>A resample: 2, 9, 1, 2, 9, 3, 2, 4. What is its mean?</p>'),
        answer: RESAMPLE_MEAN,
        unit: 'Ticks',
        percentHint: false,
        mistakes: [
          { value: DATA_MEAN, message: L('Das ist der Mittelwert der ursprünglichen Daten.', 'That is the mean of the original data.') },
          { value: S.sum(RESAMPLE), message: L('Das ist die Summe – teile noch durch 8.', 'That is the sum – now divide by 8.') }
        ],
        scaffold: {
          body: L('<p>Wie groß ist die Summe der 8 Zahlen?</p>', '<p>What is the sum of the 8 numbers?</p>'),
          options: [{ value: 24, label: '24' }, { value: 32, label: '32' }, { value: 36, label: '36' }],
          answer: 32,
          explain: '2 + 9 + 1 + 2 + 9 + 3 + 2 + 4 = 32.'
        },
        explain: L(T`<p>\(32/8 = ${tex(RESAMPLE_MEAN)}\). Zwei Neunen ziehen den Mittelwert dieser Stichprobe nach oben – so wie 8 neue Trades mit zwei großen Gewinnern.</p>`,
          T`<p>\(32/8 = ${tex(RESAMPLE_MEAN)}\). Two 9s pull the mean of this resample up – just like 8 new trades with two big winners would.</p>`)
      },
      {
        type: 'choice',
        given: L('Daten: Gewinne von 8 Trades in Ticks: 1, 1, 2, 2, 2, 3, 4, 9; eine Bootstrap-Stichprobe zieht 8-mal zufällig eine dieser Zahlen und legt sie jedes Mal zurück.',
          'Data: profits of 8 trades in ticks: 1, 1, 2, 2, 2, 3, 4, 9; a resample draws one of these numbers at random 8 times and puts it back each time.'),
        body: L('<p>Warum musst du die Zahlen zurücklegen?</p>', '<p>Why do you have to put the numbers back?</p>'),
        options: [
          { value: 'faster', label: L('Es geht einfach schneller', 'It is simply quicker'), why: L('Um Tempo geht es nicht: Ohne Zurücklegen ist jede Stichprobe nur eine Umordnung der Daten.', 'It isn’t about speed: without replacement every sample is just a reordering of the data.') },
          { value: 'same', label: L('Ohne Zurücklegen bestünde jede Stichprobe aus denselben 8 Zahlen – ihr Mittelwert wäre immer 3', 'Without replacement every sample would consist of the same 8 numbers – its mean would always be 3') },
          { value: 'bias', label: L('Zurücklegen macht den Mittelwert größer', 'Putting back makes the mean larger'), why: L('Im Mittel ist der Stichprobenmittelwert wieder 3. Zurücklegen erzeugt Schwankung, keine Verschiebung.', 'On average the resample mean is 3 again. Putting back creates variation, not a shift.') }
        ],
        answer: 'same',
        explain: L('Ziehen mit Zurücklegen ahmt nach, neue Trades aus einer Gesamtheit zu ziehen, die so aussieht wie deine Daten.', 'Drawing with replacement imitates drawing new trades from a population that looks like your data.')
      },
      {
        type: 'sim',
        body: L('<p>Erzeuge mindestens 500 Bootstrap-Stichproben. Das Histogramm zeigt ihre Mittelwerte. Die grünen Linien schließen die mittleren 95 % davon ein.</p>',
          '<p>Create at least 500 resamples. The histogram shows their means. The green lines enclose the middle 95% of them.</p>'),
        widget: bootstrapWidget,
        explain: L('Die Bootstrap-Mittelwerte streuen um 3. Ihre Streuung zeigt, wie unsicher der Mittelwert von 8 Trades ist.', 'The bootstrap means scatter around 3. Their spread shows how uncertain the mean of 8 trades is.')
      },
      {
        type: 'choice',
        given: L('Das Histogramm zeigt Mittelwerte von Bootstrap-Stichproben mit jeweils acht Trades.',
          'The histogram shows the means of bootstrap samples of eight trades each.'),
        body: L('<p>Was sagt dir die Breite des Histogramms?</p>', '<p>What does the width of the histogram tell you?</p>'),
        options: [
          { value: 'single', label: L('Wie stark einzelne Trades schwanken', 'How much single trades vary'), why: L('Einzelne Trades reichen von 1 bis 9. Das Histogramm zeigt Mittelwerte von 8 Trades – die schwanken viel weniger.', 'Single trades range from 1 to 9. The histogram shows means of 8 trades – they vary much less.') },
          { value: 'mean', label: L('Wie stark der Mittelwert von 8 Trades von Stichprobe zu Stichprobe schwankt', 'How much the mean of 8 trades varies from sample to sample') },
          { value: 'truth', label: L('Wo genau der wahre Mittelwert liegt', 'Exactly where the true mean lies'), why: L('Es zeigt Unsicherheit, nicht die Wahrheit: Das Histogramm liegt um den Mittelwert deiner Daten, nicht um den wahren.', 'It shows uncertainty, not the truth: the histogram is centred on the mean of your data, not on the true mean.') }
        ],
        answer: 'mean',
        explain: L('Die Standardabweichung der Bootstrap-Mittelwerte ist der <strong>Standardfehler</strong> nach dem Bootstrap, hier etwa ' + num(BOOT_SE, 2) + ' Ticks.',
          'The standard deviation of the bootstrap means is the bootstrap <strong>standard error</strong>, here about ' + num(BOOT_SE, 2) + ' ticks.')
      },
      {
        type: 'number',
        body: L('<p>Sortiere 1000 Bootstrap-Mittelwerte vom kleinsten zum größten. Das <strong>95-%-Perzentilintervall</strong> reicht vom 2,5-%-Quantil bis zum 97,5-%-Quantil. An welcher Position (vom kleinsten Wert aus gezählt) steht das 2,5-%-Quantil?</p>',
          '<p>Sort 1000 bootstrap means from smallest to largest. The <strong>95% percentile interval</strong> runs from the 2.5% quantile to the 97.5% quantile. At which position (counted from the smallest value) is the 2.5% quantile?</p>'),
        answer: 25,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 250, message: L('Das wären 25 % der Werte.', 'That would be 25% of the values.') },
          { value: 975, message: L('Das ist das obere Ende.', 'That is the upper end.') }
        ],
        scaffold: {
          body: L('<p>Wie viel sind 2,5 % von 1000?</p>', '<p>What is 2.5% of 1000?</p>'),
          options: [{ value: 'a', label: L('2,5', '2.5') }, { value: 'b', label: '25' }, { value: 'c', label: '250' }],
          answer: 'b',
          explain: L('25 – ein Vierzigstel von 1000.', '25 – one fortieth of 1000.')
        },
        explain: L('<p>2,5 % von 1000 = 25: Der 25.-kleinste Mittelwert ist das untere Ende, der 975.-kleinste das obere. Dazwischen liegen 95 % der Bootstrap-Mittelwerte.</p>',
          '<p>2.5% of 1000 = 25: the 25th smallest mean is the lower end, the 975th smallest the upper end. Between them lie 95% of the bootstrap means.</p>')
      },
      {
        type: 'choice',
        given: L('Gewinne der 8 Trades in Ticks: 1, 1, 2, 2, 2, 3, 4, 9.', 'Profits of the 8 trades in ticks: 1, 1, 2, 2, 2, 3, 4, 9.'),
        body: L('<p>Für unsere 8 Trades liegt das Perzentilintervall bei etwa [' + num(EXACT_PI[0], 1) + '; ' + num(EXACT_PI[1], 1) + '] – nicht symmetrisch um 3. Warum?</p>',
          '<p>For our 8 trades the percentile interval is about [' + num(EXACT_PI[0], 1) + ', ' + num(EXACT_PI[1], 1) + '] – not symmetric around 3. Why?</p>'),
        options: [
          { value: 'noise', label: L('Reiner Simulationszufall', 'Pure simulation noise'), why: L('Die Schiefe bleibt auch bei 100 000 Bootstrap-Stichproben: Sie kommt aus den Daten.', 'The asymmetry stays even with 100,000 resamples: it comes from the data.') },
          { value: 'skew', label: L('Die 9 macht die Daten schief: Stichproben mit mehreren Neunen ziehen den Mittelwert weit nach oben', 'The 9 makes the data skewed: resamples with several 9s pull the mean far up') },
          { value: 'error', label: L('Ein Fehler – Intervalle müssen symmetrisch sein', 'An error – intervals must be symmetric'), why: L('Intervalle müssen nicht symmetrisch sein. Die Formel x̄ ± 1,96 SE erzwingt Symmetrie; das Perzentilintervall folgt der tatsächlichen Form.', 'Intervals need not be symmetric. The formula x̄ ± 1.96 SE forces symmetry; the percentile interval follows the actual shape.') }
        ],
        answer: 'skew',
        explain: L('Das ist eine Stärke des Perzentilintervalls: Es passt sich schiefen Daten an, wo x̄ ± 1,96 SE stur symmetrisch bliebe.', 'This is a strength of the percentile interval: it adapts to skewed data, where x̄ ± 1.96 SE would stay rigidly symmetric.')
      },
      {
        type: 'choice',
        body: L(T`<p>Wofür hilft der Bootstrap am meisten im Vergleich zu \(\bar x \pm 1{,}96\, s/\sqrt n\)?</p>`, T`<p>Where does the bootstrap help most compared with \(\bar x \pm 1.96\, s/\sqrt n\)?</p>`),
        options: [
          { value: 'bigmean', label: L('Für ein Konfidenzintervall für den Mittelwert von 10 000 unabhängigen Beobachtungen', 'For a confidence interval for the mean of 10,000 independent observations'), why: L('Hier funktioniert die Normalnäherung sehr gut, und die Formel ist einfach.', 'Here the normal approximation works very well and the formula is simple.') },
          { value: 'median', label: L('Für ein Konfidenzintervall für den <em>Median</em> der Wartezeit bis zum Fill', 'For a confidence interval for the <em>median</em> waiting time until a fill') },
          { value: 'truth', label: L('Um aus 8 Trades den wahren Mittelwert exakt zu bestimmen', 'To determine the true mean exactly from 8 trades'), why: L('Das kann keine Methode. Der Bootstrap misst nur die Unsicherheit.', 'No method can do that. The bootstrap only measures the uncertainty.') }
        ],
        answer: 'median',
        explain: L('Für Mediane, Quantile oder Verhältnisse gibt es oft keine einfache Formel für den Standardfehler. Der Bootstrap funktioniert für jede Kennzahl gleich: neu ziehen, neu berechnen, Perzentile ablesen.',
          'For medians, quantiles or ratios there is often no simple formula for the standard error. The bootstrap works the same way for any statistic: resample, recompute, read off percentiles.')
      },
      {
        type: 'choice',
        body: L('<p>Deine 8 Trades stammen alle von einem ruhigen Vormittag. Zeigt dir der Bootstrap, wie der Mittelwert an hektischen Nachmittagen schwanken würde?</p>',
          '<p>Your 8 trades all come from one calm morning. Does the bootstrap show you how the mean would vary on hectic afternoons?</p>'),
        options: [
          { value: 'yes', label: L('Ja – 1000 Stichproben decken alle Situationen ab', 'Yes – 1000 resamples cover all situations'), why: L('Jede Bootstrap-Stichprobe enthält nur Werte vom ruhigen Vormittag. Was in den Daten fehlt, kann in keiner Stichprobe auftauchen.', 'Every resample contains only values from the calm morning. What is missing from the data cannot appear in any resample.') },
          { value: 'more', label: L('Ja, mit 100 000 Stichproben', 'Yes, with 100,000 resamples'), why: L('Mehr Stichproben verringern nur den Simulationszufall. Neue Information entsteht dadurch nicht.', 'More resamples only reduce the simulation noise. They create no new information.') },
          { value: 'no', label: L('Nein – er kann nur neu mischen, was in den Daten steckt', 'No – it can only reshuffle what is in the data') }
        ],
        answer: 'no',
        explain: L('Der Bootstrap setzt voraus, dass die Daten eine faire, unabhängige Stichprobe aus der Gesamtheit sind, die dich interessiert. Sind sie ausgewählt oder abhängig, scheitert auch er – das Thema der nächsten Lektion.',
          'The bootstrap assumes that the data are a fair, independent sample from the population you care about. If they are selected or dependent, it fails too – the topic of the next lesson.')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Du ziehst B = 2000 Bootstrap-Stichproben. An welcher Position (vom kleinsten Mittelwert aus gezählt) steht das <strong>obere</strong> Ende des 95-%-Perzentilintervalls?</p>',
          '<p>You draw B = 2000 resamples. At which position (counted from the smallest mean) is the <strong>upper</strong> end of the 95% percentile interval?</p>'),
        answer: 1950,
        tol: COUNT,
        percentHint: false,
        mistakes: [
          { value: 50, message: L('Das ist das untere Ende.', 'That is the lower end.') },
          { value: 1975, message: L('97,5 % von 2000 sind 1950, nicht 1975.', '97.5% of 2000 is 1950, not 1975.') },
          { value: 1900, message: L('Das wäre das 95-%-Quantil – das obere Ende eines 90-%-Intervalls.', 'That would be the 95% quantile – the upper end of a 90% interval.') }
        ],
        explain: L('<p>97,5 % von 2000 = 1950. Das untere Ende steht an Position 50.</p>', '<p>97.5% of 2000 = 1950. The lower end is at position 50.</p>')
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Daten: Wartezeiten bis zum Fill von 2, 3, 3, 5 und 8 Sekunden. Welche Folge kann <strong>keine</strong> Bootstrap-Stichprobe sein?</p>',
          '<p>Data: waiting times until a fill of 2, 3, 3, 5 and 8 seconds. Which list can <strong>not</strong> be a resample?</p>'),
        options: [
          { value: 'eights', label: '8, 8, 8, 8, 8', why: L('Möglich: Die 8 kann jedes Mal gezogen werden.', 'Possible: the 8 can be drawn every time.') },
          { value: 'data', label: '2, 3, 3, 5, 8', why: L('Möglich: Das sind die Daten selbst – eine von vielen Bootstrap-Stichproben.', 'Possible: those are the data themselves – one of many resamples.') },
          { value: 'four', label: '2, 3, 4, 5, 8' }
        ],
        answer: 'four',
        explain: L('Eine Bootstrap-Stichprobe enthält nur Werte aus den Daten – eine 4 kommt nie vor. Wiederholungen und fehlende Werte sind dagegen erlaubt.', 'A resample contains only values from the data – a 4 never appears. Repeats and missing values, on the other hand, are fine.')
      }
    ]
  });

  // ---------- Lesson 5 widgets ----------

  const RHOS = [0, 0.5, 0.9];

  // Series of 100 values with neighbour correlation ρ (AR(1) with variance 1); their means against the naive range.
  function dependenceWidget(el, api) {
    const N = 100;
    const target = 300;
    const naive = Z95 / Math.sqrt(N);
    let rho = 0;
    const store = {};
    RHOS.forEach((r) => { store[r] = []; });
    let path = null;
    let made = 0;
    const seg = SL.ui.segmented({
      label: L('Korrelation benachbarter Werte', 'Correlation of neighbouring values'),
      options: RHOS.map((r) => ({ value: r, label: 'ρ = ' + num(r, 1) })),
      value: rho,
      onChange: (v) => { rho = v; path = null; draw(); }
    });
    const pathBox = h('div', { class: 'chart-wrap' });
    const meanBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function series(r) {
      const xs = [];
      const c = Math.sqrt(1 - r * r);
      let x = api.rng.normal();
      for (let i = 0; i < N; i += 1) {
        if (i) x = r * x + c * api.rng.normal();
        xs.push(x);
      }
      return xs;
    }

    function run(m) {
      for (let k = 0; k < m; k += 1) {
        path = series(rho);
        store[rho].push(S.mean(path));
      }
      made += m;
      draw();
      if (made >= target) api.done();
    }

    el.append(seg.el, simButtons([[L('100 Messreihen', '100 series'), () => run(100), true]]),
      h('p', { class: 'muted small' }, L('Die letzte Messreihe', 'The last series')), pathBox,
      h('p', { class: 'muted small' }, L('Mittelwerte aller Messreihen mit diesem ρ', 'Means of all series with this ρ')), meanBox,
      SL.ui.legend([{ cls: 'c-emp', label: L('Mittelwerte der Reihen', 'means of the series') }, { cls: 'c-alt', label: L('naiver 95-%-Bereich ±1,96 · σ/√n', 'naive 95% range ±1.96 · σ/√n') }]),
      stats, goal);

    function draw() {
      clear(pathBox);
      const pc = SL.Chart(pathBox, { x: [1, N], y: [-3.5, 3.5], height: 140, xLabel: L('Messung Nr.', 'Reading no.'), yTicks: [-3, 0, 3] })
        .hline(0, { cls: 'c-muted' });
      if (path) pc.line(path.map((v, i) => [i + 1, v]), { cls: 'c-emp' });
      const ms = store[rho];
      const hist = S.histogram(ms, -1.2, 1.2, 24);
      const rel = hist.counts.map((c) => (ms.length ? c / ms.length : 0));
      const top = Math.max(0.1, ...rel) * 1.15;
      clear(meanBox);
      SL.Chart(meanBox, { x: [-1.2, 1.2], y: [0, top], height: 170, xLabel: L('Mittelwert einer Messreihe', 'Mean of one series'), yAxis: false })
        .hist(hist.edges, rel, { cls: 'c-emp' })
        .vline(-naive, { cls: 'c-alt' })
        .vline(naive, { cls: 'c-alt' });
      const outside = ms.filter((m) => Math.abs(m) > naive).length;
      stats.textContent = ms.length > 1
        ? L('ρ = ' + num(rho, 1) + '; ' + ms.length + ' Reihen; Standardabweichung der Mittelwerte ' + num(S.sd(ms), 2) + ' (naiv σ/√n = ' + num(1 / Math.sqrt(N), 2) + '); außerhalb des naiven Bereichs: ' + pct(outside / ms.length, 0),
          'ρ = ' + num(rho, 1) + '; ' + ms.length + ' series; standard deviation of the means ' + num(S.sd(ms), 2) + ' (naive σ/√n = ' + num(1 / Math.sqrt(N), 2) + '); outside the naive range: ' + pct(outside / ms.length, 0))
        : L('Noch keine Messreihen mit ρ = ' + num(rho, 1) + '.', 'No series yet with ρ = ' + num(rho, 1) + '.');
      setGoal(goal, made, target, 'Messreihen', 'series');
    }
    draw();
  }

  const BT_SD = 10;

  // Many strategies without edge are backtested; the best one is then traded live.
  function backtestWidget(el, api) {
    const target = 5;
    let k = 200;
    const rounds = { 20: [], 200: [] };
    let last = null;
    let made = 0;
    const seg = SL.ui.segmented({
      label: L('Getestete Strategien pro Runde', 'Strategies tested per round'),
      options: [{ value: 20, label: '20' }, { value: 200, label: '200' }],
      value: k,
      onChange: (v) => { k = v; last = null; draw(); }
    });
    const btBox = h('div', { class: 'chart-wrap' });
    const roundBox = h('div', { class: 'chart-wrap' });
    const stats = h('p', { class: 'sim-stats' });
    const goal = h('p', { class: 'sim-goal' });

    function run() {
      const res = [];
      for (let i = 0; i < k; i += 1) res.push(BT_SD * api.rng.normal());
      let best = 0;
      res.forEach((v, i) => { if (v > res[best]) best = i; });
      const live = BT_SD * api.rng.normal();
      last = { res, best, live };
      rounds[k].push({ bt: res[best], live });
      made += 1;
      draw();
      if (made >= target) api.done();
    }

    el.append(seg.el, simButtons([[L('Neue Runde', 'New round'), run, true]]),
      h('p', { class: 'muted small' }, L('Backtest der letzten Runde: jede Strategie ein Punkt', 'Backtest of the last round: one dot per strategy')), btBox,
      h('p', { class: 'muted small' }, L('Alle Runden: bester Backtest und sein Live-Ergebnis', 'All rounds: best backtest and its live result')), roundBox,
      SL.ui.legend([{ cls: 'c-muted', label: L('andere Strategien', 'other strategies') }, { cls: 'c-theory', label: L('beste im Backtest', 'best in the backtest') }, { cls: 'c-alt', label: L('dieselbe live', 'the same one live') }]),
      stats, goal);

    function draw() {
      const yTicks = [-40, -20, 0, 20, 40];
      clear(btBox);
      const c1 = SL.Chart(btBox, { x: [0, k + 1], y: [-40, 40], height: 170, xLabel: L('Strategie Nr.', 'Strategy no.'), yTicks })
        .hline(0, { cls: 'c-muted' });
      if (last) {
        c1.dots(last.res.map((v, i) => [i + 1, v]).filter((p, i) => i !== last.best), { cls: 'c-muted', r: k > 50 ? 2 : 3 });
        c1.dots([[last.best + 1, last.res[last.best]]], { cls: 'c-theory', r: 5 });
        c1.dots([[last.best + 1, last.live]], { cls: 'c-alt', r: 5 });
      }
      const rs = rounds[k];
      clear(roundBox);
      SL.Chart(roundBox, { x: [0.5, Math.max(5, rs.length) + 0.5], y: [-40, 40], height: 150, xLabel: L('Runde', 'Round'), integerX: true, yTicks })
        .hline(0, { cls: 'c-muted' })
        .dots(rs.map((r, i) => [i + 1, r.bt]), { cls: 'c-theory', r: 4 })
        .dots(rs.map((r, i) => [i + 1, r.live]), { cls: 'c-alt', r: 4 });
      if (rs.length) {
        const bt = S.mean(rs.map((r) => r.bt));
        const live = S.mean(rs.map((r) => r.live));
        stats.textContent = L(rs.length + (rs.length === 1 ? ' Runde' : ' Runden') + ' mit ' + k + ' Strategien; bester Backtest im Mittel ' + signed(bt, 1) + '; live im Mittel ' + signed(live, 1) + ' (Tsd. € pro Jahr)',
          rs.length + (rs.length === 1 ? ' round' : ' rounds') + ' with ' + k + ' strategies; best backtest on average ' + signed(bt, 1) + '; live on average ' + signed(live, 1) + ' (thousand € per year)');
      } else {
        stats.textContent = L('Noch keine Runde mit ' + k + ' Strategien.', 'No round yet with ' + k + ' strategies.');
      }
      setGoal(goal, made, target, 'Runden', 'rounds');
    }
    draw();
  }

  // ---------- Lesson 5 ----------

  const NEFF = 3600 * (1 - 0.9) / (1 + 0.9);
  const SE_FACTOR = Math.sqrt(3600 / NEFF);
  const NEFF2 = 800 * (1 - 0.6) / (1 + 0.6);

  SL.registerCardLesson({
    id: 'w8-abhaengigkeit',
    area: AREA,
    level: 8,
    order: 5,
    title: L('Abhängigkeit und Selektionsverzerrung', 'Dependence and selection bias'),
    minutes: 12,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du notierst den Spread einer Aktie eine Stunde lang jede Sekunde: 3600 Werte. Von einer Sekunde zur nächsten ändert sich der Spread aber selten. Sind diese Werte so aussagekräftig wie 3600 unabhängige?</p>',
          '<p>You record a stock’s spread every second for an hour: 3600 values. But from one second to the next the spread rarely changes. Are these values as informative as 3600 independent ones?</p>'),
        options: [
          { value: 'same', label: L('Ja – 3600 Werte sind 3600 Werte', 'Yes – 3600 values are 3600 values'), why: L('Prüfen wir das gleich.', 'Let’s check that in a moment.') },
          { value: 'less', label: L('Weniger – benachbarte Werte sind fast Kopien', 'Less – neighbouring values are almost copies'), why: L('Ein gutes Gespür. Wie viel weniger, rechnen wir aus.', 'A good instinct. How much less, we’ll work out.') },
          { value: 'more', label: L('Mehr – die Reihe ist schön glatt', 'More – the series is nice and smooth'), why: L('Glatt heißt nicht aussagekräftig – schauen wir es uns an.', 'Smooth doesn’t mean informative – let’s look at it.') }
        ],
        explain: L('Beginnen wir mit einem Extremfall.', 'Let’s start with an extreme case.')
      },
      {
        type: 'choice',
        body: L('<p>Extremfall: Du schreibst denselben Messwert 100-mal auf. Wie viele unabhängige Informationen hast du?</p>', '<p>Extreme case: you write down the same reading 100 times. How many independent pieces of information do you have?</p>'),
        options: [
          { value: 1, label: '1' },
          { value: 50, label: '50', why: L('Um die Hälfte geht es nicht: Jede Kopie wiederholt genau dieselbe Information.', 'It is not about half: each copy repeats exactly the same information.') },
          { value: 100, label: '100', why: L('100 Kopien eines Messwerts sagen nicht mehr als der Messwert selbst.', '100 copies of one reading say no more than the reading itself.') }
        ],
        answer: 1,
        layout: 'grid',
        explain: L('Eine. Kopien bringen keine neue Information – und stark korrelierte Werte sind fast Kopien.', 'One. Copies bring no new information – and strongly correlated values are almost copies.')
      },
      {
        type: 'sim',
        body: L(T`<p>Jede Messreihe hat 100 Werte mit Mittelwert 0 und Standardabweichung 1; \(\rho\) ist die Korrelation benachbarter Werte (Level 7). Simuliere Messreihen und vergleiche, wie ihre Mittelwerte bei \(\rho = 0\) und \(\rho = 0{,}9\) streuen. Grün: der naive 95-%-Bereich \(\pm 1{,}96\,\sigma/\sqrt n\).</p>`,
          T`<p>Each series has 100 values with mean 0 and standard deviation 1; \(\rho\) is the correlation of neighbouring values (Level 7). Simulate series and compare how their means scatter for \(\rho = 0\) and \(\rho = 0.9\). Green: the naive 95% range \(\pm 1.96\,\sigma/\sqrt n\).</p>`),
        widget: dependenceWidget,
        explain: L(T`Bei \(\rho = 0\) liegen etwa 95 % der Mittelwerte im Bereich. Bei \(\rho = 0{,}9\) streuen sie weit darüber hinaus.`, T`With \(\rho = 0\) about 95% of the means lie inside the range. With \(\rho = 0.9\) they scatter far beyond it.`)
      },
      {
        type: 'choice',
        replay: true,
        given: L(T`Jede Messreihe hat 100 Werte mit Mittelwert 0 und Standardabweichung 1; \(\rho\) ist die Korrelation benachbarter Werte; verglichen wurde die Streuung der Mittelwerte vieler Reihen mit dem naiven 95-%-Bereich \(\pm 1{,}96\,\sigma/\sqrt n\).`,
          T`Each series has 100 values with mean 0 and standard deviation 1; \(\rho\) is the correlation of neighbouring values; the scatter of the means of many series was compared with the naive 95% range \(\pm 1.96\,\sigma/\sqrt n\).`),
        body: L(T`<p>Was hast du bei \(\rho = 0{,}9\) gesehen?</p>`, T`<p>What did you see with \(\rho = 0.9\)?</p>`),
        options: [
          { value: 'same', label: L('Dasselbe wie bei unabhängigen Werten', 'The same as with independent values'), why: L('Vergleiche den Anteil außerhalb des Bereichs: Bei ρ = 0,9 liegt er weit über 5 %.', 'Compare the share outside the range: with ρ = 0.9 it is far above 5%.') },
          { value: 'more', label: L(T`Die Mittelwerte streuen viel stärker, als \(\sigma/\sqrt n\) behauptet`, T`The means scatter much more than \(\sigma/\sqrt n\) claims`) },
          { value: 'less', label: L('Die Mittelwerte streuen weniger, weil die Reihe glatter ist', 'The means scatter less, because the series is smoother'), why: L('Glatte Reihen wandern langsam von 0 weg und bleiben dort – ganze Reihen liegen über oder unter dem Mittel.', 'Smooth series wander slowly away from 0 and stay there – whole series sit above or below the mean.') }
        ],
        answer: 'more',
        explain: L(T`<p>Korrelierte Werte schieben den Mittelwert gemeinsam in dieselbe Richtung. Der Standardfehler \(\sigma/\sqrt n\) setzt unabhängige Werte voraus und ist hier zu klein.</p>`,
          T`<p>Correlated values push the mean in the same direction together. The standard error \(\sigma/\sqrt n\) assumes independent values and is too small here.</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Faustregel: Haben benachbarte Werte die Korrelation \(\rho\) und Werte im Abstand k die Korrelation \(\rho^k\) (wie in der Simulation), sind n Werte etwa so viel wert wie</p>\[n_{\text{eff}} = n\,\frac{1-\rho}{1+\rho}\]<p>unabhängige – die <strong>effektive Stichprobengröße</strong>. Wie groß ist \(n_{\text{eff}}\) für \(n = 3600\) und \(\rho = 0{,}9\)?</p>`,
          T`<p>Rule of thumb: if neighbouring values have correlation \(\rho\) and values k steps apart have correlation \(\rho^k\) (as in the simulation), then n values are worth about</p>\[n_{\text{eff}} = n\,\frac{1-\rho}{1+\rho}\]<p>independent ones – the <strong>effective sample size</strong>. What is \(n_{\text{eff}}\) for \(n = 3600\) and \(\rho = 0.9\)?</p>`),
        answer: NEFF,
        answerText: L('3600 · 0,1/1,9 ≈ 189', '3600 · 0.1/1.9 ≈ 189'),
        percentHint: false,
        mistakes: [
          { value: 360, message: L('Du hast noch nicht durch 1 + ρ = 1,9 geteilt.', 'You haven’t divided by 1 + ρ = 1.9 yet.') },
          { value: 3600 * 0.9, message: L('Im Zähler steht 1 − ρ = 0,1, nicht ρ.', 'The numerator is 1 − ρ = 0.1, not ρ.') },
          { value: 3600 / 1.9, message: L('Der Faktor 1 − ρ = 0,1 im Zähler fehlt.', 'The factor 1 − ρ = 0.1 in the numerator is missing.') }
        ],
        scaffold: {
          body: L(T`<p>Was ist \(\frac{1-\rho}{1+\rho}\) für \(\rho = 0{,}9\)?</p>`, T`<p>What is \(\frac{1-\rho}{1+\rho}\) for \(\rho = 0.9\)?</p>`),
          options: [{ value: 'a', label: L('0,1/1,9 ≈ 0,053', '0.1/1.9 ≈ 0.053') }, { value: 'b', label: L('0,9', '0.9') }, { value: 'c', label: L('0,1', '0.1') }],
          answer: 'a',
          explain: L('Genau: 0,1 geteilt durch 1,9.', 'Exactly: 0.1 divided by 1.9.')
        },
        explain: L(T`<p>\(3600 \cdot \tfrac{0{,}1}{1{,}9} \approx ${tex(NEFF, 0)}\). Die Stunde mit sekündlichen Spreads ist nur etwa so viel wert wie 190 unabhängige Messungen.</p>`,
          T`<p>\(3600 \cdot \tfrac{0.1}{1.9} \approx ${tex(NEFF, 0)}\). The hour of second-by-second spreads is worth only about 190 independent readings.</p>`)
      },
      {
        type: 'choice',
        given: L(T`Die 3600 Werte sind sekündlich notierte Spreads einer Stunde; benachbarte Werte haben die Korrelation \(\rho = 0{,}9\), Werte im Abstand k die Korrelation \(0{,}9^k\); effektive Stichprobengröße \(n_{\text{eff}} \approx ${tex(NEFF, 0)}\).`,
          T`The 3600 values are spreads recorded every second for an hour; neighbouring values have correlation \(\rho = 0.9\), values k steps apart correlation \(0.9^k\); effective sample size \(n_{\text{eff}} \approx ${tex(NEFF, 0)}\).`),
        body: L(T`<p>Du hast ein 95-%-Intervall mit \(n = 3600\) berechnet: \(\bar x \pm 1{,}96\,\sigma/\sqrt{3600}\). Stimmt es?</p>`,
          T`<p>You computed a 95% interval with \(n = 3600\): \(\bar x \pm 1.96\,\sigma/\sqrt{3600}\). Is it right?</p>`),
        options: [
          { value: 'wide', label: L('Es ist zu breit', 'It is too wide'), why: L('Abhängigkeit macht den Mittelwert unsicherer, nicht sicherer.', 'Dependence makes the mean more uncertain, not less.') },
          { value: 'fine', label: L('Es stimmt – der zentrale Grenzwertsatz gilt ja', 'It is right – the central limit theorem holds after all'), why: L('Der Satz, wie du ihn gelernt hast, braucht unabhängige Beobachtungen. Bei Abhängigkeit muss der Standardfehler n_eff oder ein Modell der Abhängigkeit verwenden.', 'The theorem as you learned it needs independent observations. With dependence the standard error must use n_eff or a model of the dependence.') },
          { value: 'narrow', label: L('Es ist zu schmal – es tut so, als gäbe es 3600 unabhängige Werte', 'It is too narrow – it pretends there are 3600 independent values') }
        ],
        answer: 'narrow',
        explain: L(T`<p>Mit \(n_{\text{eff}} \approx ${tex(NEFF, 0)}\) ist der wahre Standardfehler etwa \(\sqrt{3600/${tex(NEFF, 0)}} \approx ${tex(SE_FACTOR, 1)}\)-mal so groß. Abhängigkeit muss modelliert werden – mehr Ablesungen derselben Sache sind keine neue Information.</p>`,
          T`<p>With \(n_{\text{eff}} \approx ${tex(NEFF, 0)}\) the true standard error is about \(\sqrt{3600/${tex(NEFF, 0)}} \approx ${tex(SE_FACTOR, 1)}\) times as large. Dependence must be modelled – more readings of the same thing are not new information.</p>`)
      },
      {
        type: 'number',
        body: L('<p>Eine Datenbank listet Handelsstrategien. Jede Strategie macht im ersten Jahr +20 % oder −20 %, je mit Wahrscheinlichkeit ½ – erwartete Rendite 0. Strategien mit Verlust werden geschlossen und gelöscht. Welche durchschnittliche Erstjahresrendite zeigt die Datenbank?</p>',
          '<p>A database lists trading strategies. Each strategy makes +20% or −20% in its first year, each with probability ½ – expected return 0. Strategies with a loss are closed and deleted. What average first-year return does the database show?</p>'),
        answer: 0.2,
        answerText: L('0,2 = 20 %', '0.2 = 20%'),
        percentHint: false,
        mistakes: [{ value: 0, message: L('Das ist die wahre erwartete Rendite. Die Datenbank enthält aber nur die Überlebenden.', 'That is the true expected return. But the database only contains the survivors.') }],
        scaffold: {
          body: L('<p>Welche Erstjahresrenditen stehen noch in der Datenbank?</p>', '<p>Which first-year returns are still in the database?</p>'),
          options: [
            { value: 'plus', label: L('nur +20 %', 'only +20%') },
            { value: 'both', label: L('+20 % und −20 %', '+20% and −20%'), why: L('Die Verlierer wurden gelöscht.', 'The losers were deleted.') },
            { value: 'minus', label: L('nur −20 %', 'only −20%'), why: L('Gelöscht wurden die Verlierer, nicht die Gewinner.', 'The losers were deleted, not the winners.') }
          ],
          answer: 'plus',
          explain: L('Nur die Gewinner mit +20 % sind übrig.', 'Only the winners with +20% remain.')
        },
        explain: L('<p>Nur Gewinner überleben, also zeigt die Datenbank +20 % – obwohl die wahre erwartete Rendite 0 ist. Das ist <strong>Survivorship Bias</strong>, eine Form der <strong>Selektionsverzerrung</strong>: Welche Daten du siehst, hängt vom Ergebnis ab.</p>',
          '<p>Only winners survive, so the database shows +20% – although the true expected return is 0. This is <strong>survivorship bias</strong>, a form of <strong>selection bias</strong>: which data you see depends on the outcome.</p>')
      },
      {
        type: 'choice',
        given: L('Jede Strategie macht im ersten Jahr +20 % oder −20 %, je mit Wahrscheinlichkeit ½; wahre erwartete Rendite 0; Strategien mit Verlust werden geschlossen und aus der Datenbank gelöscht.',
          'Each strategy makes +20% or −20% in its first year, each with probability ½; true expected return 0; strategies with a loss are closed and deleted from the database.'),
        body: L('<p>Die Datenbank wächst von 100 auf 10 000 Strategien. Was passiert mit ihrer Durchschnittsrendite?</p>', '<p>The database grows from 100 to 10,000 strategies. What happens to its average return?</p>'),
        options: [
          { value: 'zero', label: L('Sie nähert sich den wahren 0 % (Gesetz der großen Zahlen)', 'It approaches the true 0% (law of large numbers)'), why: L('Der Durchschnitt konvergiert – aber gegen den Mittelwert dessen, was in den Daten steht: der Überlebenden. Auswahl mittelt sich nicht weg.', 'The average converges – but to the mean of what is in the data: the survivors. Selection does not average out.') },
          { value: 'stays', label: L('Sie bleibt bei +20 % – mehr Daten machen die falsche Zahl nur genauer', 'It stays at +20% – more data only make the wrong number more precise') },
          { value: 'wobbly', label: L('Sie schwankt stärker', 'It fluctuates more'), why: L('Mehr Daten verringern Schwankungen. Das Problem ist die systematische Verschiebung.', 'More data reduce fluctuations. The problem is the systematic shift.') }
        ],
        answer: 'stays',
        explain: L('<p>Mehr effektive Beobachtungen verringern den <em>Stichprobenfehler</em>. Gegen <em>Selektionsverzerrung</em> helfen sie nicht: Dafür brauchst du die gelöschten Strategien – oder ein Modell dafür, wie die Daten ausgewählt wurden.</p>',
          '<p>More effective observations reduce the <em>sampling error</em>. They do nothing against <em>selection bias</em>: for that you need the deleted strategies – or a model of how the data were selected.</p>')
      },
      {
        type: 'sim',
        body: L('<p>Auswahl im Backtest: Jede Strategie hier hat den wahren erwarteten Gewinn 0 – ihr Backtest-Ergebnis ist reines Glück. Teste 200 Strategien, wähle die beste und handle sie ein Jahr live. Wiederhole das mindestens fünfmal; probiere auch 20 Strategien.</p>',
          '<p>Selection in a backtest: every strategy here has a true expected profit of 0 – its backtest result is pure luck. Test 200 strategies, pick the best and trade it live for a year. Repeat at least five times; also try 20 strategies.</p>'),
        widget: backtestWidget,
        explain: L('Der beste von 200 Backtests zeigt typischerweise etwa +25 bis +30 Tsd. € – live verdient dieselbe Strategie im Mittel etwa 0. Bei 20 getesteten Strategien ist der beste Backtest weniger extrem (etwa +19).', 'The best of 200 backtests typically shows about +25 to +30 thousand € – live, the same strategy earns about 0 on average. With 20 strategies tested, the best backtest is less extreme (about +19).')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Jede Strategie hat den wahren erwarteten Gewinn 0, ihr Backtest-Ergebnis ist reines Glück; von 200 (oder 20) getesteten Strategien wurde jeweils die beste im Backtest ausgewählt und ein Jahr live gehandelt.',
          'Every strategy has a true expected profit of 0, its backtest result is pure luck; from 200 (or 20) tested strategies the best in the backtest was picked each time and traded live for a year.'),
        body: L('<p>Was haben die ausgewählten Strategien live im Mittel verdient?</p>', '<p>What did the selected strategies earn live, on average?</p>'),
        options: [
          { value: 'same', label: L('Etwa so viel wie im Backtest', 'About as much as in the backtest'), why: L('Live-Ergebnisse sind neue Zufallszüge – das Glück aus dem Backtest wiederholt sich nicht.', 'Live results are fresh random draws – the luck from the backtest doesn’t repeat.') },
          { value: 'half', label: L('Etwa die Hälfte des Backtest-Gewinns', 'About half of the backtest profit'), why: L('Hier hat jede Strategie den wahren Vorteil 0, also streuen die Live-Ergebnisse um 0.', 'Here every strategy has a true edge of 0, so the live results scatter around 0.') },
          { value: 'zero', label: L('Etwa 0 – die Auswahl des besten Backtests hat das größte Glück ausgewählt', 'About 0 – picking the best backtest picked the biggest luck') }
        ],
        answer: 'zero',
        explain: L('<p>Den besten von vielen Backtests zu wählen ist Auswahl nach dem Ergebnis. Je mehr Varianten du probierst, desto größer die Lücke zwischen Backtest und Live-Handel. Dagegen helfen Tests auf neuen Daten (out of sample) und das ehrliche Mitzählen aller probierten Varianten.</p>',
          '<p>Picking the best of many backtests is selection on the outcome. The more variants you try, the larger the gap between backtest and live trading. Tests on fresh data (out of sample) and honestly counting every variant you tried help against it.</p>')
      },
      {
        type: 'choice',
        noHelp: true,
        body: L('<p>Dein Logger zeichnet Fills nur an Tagen ohne technische Probleme auf – und Probleme gibt es vor allem an hektischen Tagen, an denen die Fill-Rate anders ist. Du sammelst doppelt so viele aufgezeichnete Tage. Was stimmt?</p>',
          '<p>Your logger records fills only on days without technical problems – and problems mostly occur on hectic days, when the fill rate is different. You collect twice as many logged days. Which statement is true?</p>'),
        options: [
          { value: 'both', label: L('Stichprobenfehler und Verzerrung sinken beide', 'Sampling error and bias both fall'), why: L('Die fehlenden Tage fehlen auch in jeder zusätzlichen Stichprobe: Die Verzerrung bleibt.', 'The missing days are missing from every additional sample too: the bias stays.') },
          { value: 'right', label: L('Der Stichprobenfehler sinkt, die Verzerrung durch die fehlenden hektischen Tage bleibt', 'The sampling error falls, but the bias from the missing hectic days stays') },
          { value: 'none', label: L('Es ändert sich gar nichts', 'Nothing changes at all'), why: L('Der Stichprobenfehler sinkt sehr wohl: Mehr Tage machen die Schätzung genauer – nur um den falschen Wert herum.', 'The sampling error does fall: more days make the estimate more precise – just around the wrong value.') }
        ],
        answer: 'right',
        explain: L('<p>Mehr effektive Beobachtungen verringern den Stichprobenfehler, aber nicht die Selektionsverzerrung. Abhilfe schafft nur, die Aufzeichnung zu reparieren – oder zu modellieren, welche Tage fehlen.</p>',
          '<p>More effective observations reduce the sampling error, but not the selection bias. The only remedy is to fix the logging – or to model which days are missing.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>Die Größen aufeinanderfolgender Fills haben die Nachbarkorrelation \(\rho = 0{,}6\), Fills im Abstand k die Korrelation \(0{,}6^k\). Du hast \(n = 800\) davon. Wie vielen unabhängigen Beobachtungen entsprechen sie ungefähr?</p>`,
          T`<p>The sizes of consecutive fills have neighbour correlation \(\rho = 0.6\), fills k steps apart correlation \(0.6^k\). You have \(n = 800\) of them. About how many independent observations are they worth?</p>`),
        answer: NEFF2,
        percentHint: false,
        mistakes: [
          { value: 800 * 0.4, message: L('Teile noch durch 1 + ρ = 1,6.', 'Now divide by 1 + ρ = 1.6.') },
          { value: 800 / 1.6, message: L('Der Faktor 1 − ρ = 0,4 im Zähler fehlt.', 'The factor 1 − ρ = 0.4 in the numerator is missing.') },
          { value: 800 * 0.6, message: L('Im Zähler steht 1 − ρ, nicht ρ.', 'The numerator is 1 − ρ, not ρ.') }
        ],
        explain: L(T`<p>\(800 \cdot \tfrac{0{,}4}{1{,}6} = ${tex(NEFF2)}\). Dein Standardfehler ist also etwa \(\sqrt{800/${tex(NEFF2)}} = ${tex(Math.sqrt(800 / NEFF2))}\)-mal so groß wie das naive \(\sigma/\sqrt{800}\).</p>`,
          T`<p>\(800 \cdot \tfrac{0.4}{1.6} = ${tex(NEFF2)}\). So your standard error is about \(\sqrt{800/${tex(NEFF2)}} = ${tex(Math.sqrt(800 / NEFF2))}\) times as large as the naive \(\sigma/\sqrt{800}\).</p>`)
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const SE_CONTEXTS = [
    { de: 'Spreads', en: 'spreads', unit: L('Cent', 'cents'), sigmas: [0.8, 1.2, 1.5, 2] },
    { de: 'Ordergrößen', en: 'order sizes', unit: L('Aktien', 'shares'), sigmas: [40, 60, 120, 300] },
    { de: 'Wartezeiten bis zum Fill', en: 'waiting times until a fill', unit: L('Sekunden', 'seconds'), sigmas: [3, 4, 6, 10] },
    { de: 'Gewinne pro Trade', en: 'profits per trade', unit: L('Ticks', 'ticks'), sigmas: [1.5, 2, 2.5, 4] }
  ];

  // Difficulty 1: standard deviation of an average.
  function seMeanTask(rng) {
    const c = rng.pick(SE_CONTEXTS);
    const sigma = rng.pick(c.sigmas);
    const n = rng.pick([16, 25, 36, 49, 64, 100, 144, 400]);
    const r = Math.sqrt(n);
    const ans = round6(sigma / r);
    const unit = c.unit;
    return {
      prompt: L('<p>Einzelne ' + c.de + ' haben die Standardabweichung ' + num(sigma) + ' ' + unit + '. Du mittelst ' + n + ' unabhängige Beobachtungen. Welche Standardabweichung hat der Mittelwert?</p>',
        '<p>Single ' + c.en + ' have standard deviation ' + num(sigma) + ' ' + unit + '. You average ' + n + ' independent observations. What is the standard deviation of the average?</p>'),
      answer: ans,
      unit,
      percentHint: false,
      hints: [L(T`Die Standardabweichung eines Mittelwerts ist \(\sigma/\sqrt n\).`, T`The standard deviation of an average is \(\sigma/\sqrt n\).`)],
      solution: T`\(${tex(sigma)}/\sqrt{${n}} = ${tex(sigma)}/${r} = ${tex(ans, 4)}\) ` + unit + '.',
      mistakes: [
        { value: sigma / n, message: L('Du hast durch n geteilt. Teile durch √n.', 'You divided by n. Divide by √n.') },
        { value: sigma * r, message: L('Das ist die Standardabweichung der Summe. Der Mittelwert teilt sie durch n.', 'That is the standard deviation of the sum. The average divides it by n.') }
      ]
    };
  }

  // Difficulty 1: standard deviation of a count or of a share.
  function countShareTask(rng) {
    const fill = rng.bernoulli(0.5);
    const p = fill ? rng.pick([0.1, 0.2]) : 0.5;
    const n = rng.pick([100, 400, 900, 1600, 2500, 10000]);
    const share = rng.bernoulli(0.5);
    const variance = round6(n * p * (1 - p));
    const sdCount = round6(Math.sqrt(variance));
    const sdShare = round6(sdCount / n);
    const setup = fill
      ? L('<p>Jede deiner Quotes wird unabhängig mit Wahrscheinlichkeit ' + num(p) + ' gefüllt. Du stellst ' + int(n) + ' Quotes.</p>', '<p>Each of your quotes is filled independently with probability ' + num(p) + '. You post ' + int(n) + ' quotes.</p>')
      : L('<p>Eine faire Münze wird ' + int(n) + '-mal geworfen.</p>', '<p>A fair coin is tossed ' + int(n) + ' times.</p>');
    const countWord = fill ? L('der Anzahl der Fills', 'the number of fills') : L('der Anzahl Kopf', 'the number of heads');
    const shareWord = fill ? L('der Fill-Rate (Anteil gefüllter Quotes)', 'the fill rate (share of filled quotes)') : L('des Anteils von Kopf', 'the share of heads');
    const countSolution = T`\(\sqrt{np(1-p)} = \sqrt{${n} \cdot ${tex(p)} \cdot ${tex(1 - p)}} = \sqrt{${tex(variance)}} = ${tex(sdCount)}\)`;
    if (!share) {
      return {
        prompt: setup + L('<p>Wie groß ist die Standardabweichung ' + countWord + '?</p>', '<p>What is the standard deviation of ' + countWord + '?</p>'),
        answer: sdCount,
        percentHint: false,
        hints: [L(T`Die Anzahl ist binomialverteilt mit Varianz \(np(1-p)\).`, T`The count is binomial with variance \(np(1-p)\).`)],
        solution: countSolution + '.',
        mistakes: [
          { value: variance, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Take the square root.') },
          { value: n * p, message: L('Das ist die erwartete Anzahl, nicht ihre Streuung.', 'That is the expected count, not its spread.') }
        ]
      };
    }
    return {
      prompt: setup + L('<p>Wie groß ist die Standardabweichung ' + shareWord + '?</p>', '<p>What is the standard deviation of ' + shareWord + '?</p>'),
      answer: sdShare,
      hints: [L(T`Die Standardabweichung eines Anteils ist \(\sqrt{p(1-p)/n}\) – die der Anzahl geteilt durch n.`, T`The standard deviation of a share is \(\sqrt{p(1-p)/n}\) – that of the count divided by n.`)],
      solution: countSolution + L(T` für die Anzahl, geteilt durch n: \(${tex(sdCount)}/${n} = ${tex(sdShare)}\).`, T` for the count, divided by n: \(${tex(sdCount)}/${n} = ${tex(sdShare)}\).`),
      mistakes: [
        { value: sdCount, message: L('Das ist die Standardabweichung der Anzahl. Teile noch durch n.', 'That is the standard deviation of the count. Now divide by n.') },
        { value: p * (1 - p) / n, message: L('Das ist die Varianz des Anteils. Zieh noch die Wurzel.', 'That is the variance of the share. Take the square root.') }
      ]
    };
  }

  // Difficulty 1: positions of a percentile interval among B sorted bootstrap means.
  function percentileTask(rng) {
    const B = rng.pick([1000, 2000, 4000, 10000]);
    const level = rng.pick([90, 95, 99]);
    const upper = rng.bernoulli(0.5);
    const tail = (100 - level) / 2;
    const lo = Math.round((B * tail) / 100);
    const hi = B - lo;
    const levelDe = level + '-%-Perzentilintervall';
    const levelEn = level + '% percentile interval';
    const qLo = num(tail, 1);
    const qHi = num(100 - tail, 1);
    return {
      prompt: L('<p>Du ziehst B = ' + int(B) + ' Bootstrap-Stichproben und sortierst ihre Mittelwerte aufsteigend. Das ' + levelDe + ' reicht vom ' + qLo + '-%-Quantil bis zum ' + qHi + '-%-Quantil. An welcher Position (vom kleinsten Wert aus gezählt) steht sein <strong>' + (upper ? 'oberes' : 'unteres') + '</strong> Ende?</p>',
        '<p>You draw B = ' + int(B) + ' resamples and sort their means in increasing order. The ' + levelEn + ' runs from the ' + qLo + '% quantile to the ' + qHi + '% quantile. At which position (counted from the smallest value) is its <strong>' + (upper ? 'upper' : 'lower') + '</strong> end?</p>'),
      answer: upper ? hi : lo,
      tol: COUNT,
      percentHint: false,
      hints: [L('Die ausgelassenen ' + (100 - level) + ' % teilen sich je zur Hälfte auf beide Enden auf.', 'The ' + (100 - level) + '% left out are split equally between the two ends.')],
      solution: L((upper ? qHi : qLo) + ' % von ' + int(B) + ' = ' + int(upper ? hi : lo) + '. Das ' + (upper ? 'untere' : 'obere') + ' Ende steht an Position ' + int(upper ? lo : hi) + '.',
        (upper ? qHi : qLo) + '% of ' + int(B) + ' = ' + int(upper ? hi : lo) + '. The ' + (upper ? 'lower' : 'upper') + ' end is at position ' + int(upper ? lo : hi) + '.'),
      mistakes: upper
        ? [
          { value: lo, message: L('Das ist das untere Ende.', 'That is the lower end.') },
          { value: Math.round((B * level) / 100), message: L('Das ist das ' + level + '-%-Quantil. Oben bleiben nur ' + num(tail, 1) + ' % übrig, nicht ' + (100 - level) + ' %.', 'That is the ' + level + '% quantile. Only ' + num(tail, 1) + '% remain above, not ' + (100 - level) + '%.') }
        ]
        : [
          { value: hi, message: L('Das ist das obere Ende.', 'That is the upper end.') },
          { value: Math.round((B * (100 - level)) / 100), message: L('Die ausgelassenen ' + (100 - level) + ' % verteilen sich auf beide Enden – unten liegen nur ' + num(tail, 1) + ' %.', 'The ' + (100 - level) + '% left out are shared by both ends – only ' + num(tail, 1) + '% lie below.') }
        ]
    };
  }

  const SHRINK_CONTEXTS = [
    { de: 'Münzwürfe', en: 'coin tosses', countDe: 'Die Anzahl Kopf minus die Hälfte der Würfe', countEn: 'The number of heads minus half the tosses', shareDe: 'Der Anteil von Kopf minus 50 %', shareEn: 'The share of heads minus 50%' },
    { de: 'Quotes mit Fill-Wahrscheinlichkeit 20 %', en: 'quotes with fill probability 20%', countDe: 'Die Anzahl der Fills minus 20 % der Quotes', countEn: 'The number of fills minus 20% of the quotes', shareDe: 'Die Fill-Rate minus 20 %', shareEn: 'The fill rate minus 20%' },
    { de: 'Würfe eines Würfels', en: 'rolls of a die', countDe: 'Die Anzahl der Sechsen minus ein Sechstel der Würfe', countEn: 'The number of sixes minus one sixth of the rolls', shareDe: 'Der Anteil der Sechsen minus 1/6', shareEn: 'The share of sixes minus 1/6' }
  ];

  // Difficulty 1: which deviation shrinks – the count's or the share's?
  function shrinkTask(rng) {
    const c = rng.pick(SHRINK_CONTEXTS);
    const options = rng.shuffle([
      { value: 'share', label: L(c.shareDe, c.shareEn) },
      { value: 'count', label: L(c.countDe, c.countEn), why: L('Diese Abweichung wächst typischerweise wie √n.', 'This deviation typically grows like √n.') },
      { value: 'both', label: L('Beide', 'Both'), why: L('Nur der Anteil kommt näher. Die Abweichung der Anzahl wächst wie √n – nur langsamer als n.', 'Only the share gets closer. The deviation of the count grows like √n – just more slowly than n.') }
    ]);
    return {
      type: 'choice',
      prompt: L('<p>Du beobachtest immer mehr ' + c.de + '. Welche Abweichung wird typischerweise <strong>kleiner</strong>, je mehr Beobachtungen du hast?</p>',
        '<p>You observe more and more ' + c.en + '. Which deviation typically gets <strong>smaller</strong> the more observations you have?</p>'),
      options,
      answer: 'share',
      hints: [L('Die Abweichung der Anzahl wächst wie √n; der Anteil ist die Anzahl geteilt durch n.', 'The deviation of the count grows like √n; the share is the count divided by n.')],
      solution: L(T`Die Abweichung der Anzahl wächst typischerweise wie \(\sqrt n\), die des Anteils schrumpft wie \(\sqrt n / n = 1/\sqrt n\). Das Gesetz der großen Zahlen gilt für Anteile, nicht für Anzahlen.`,
        T`The deviation of the count typically grows like \(\sqrt n\); that of the share shrinks like \(\sqrt n / n = 1/\sqrt n\). The law of large numbers holds for shares, not for counts.`)
    };
  }

  const CI_CONTEXTS = [
    { de: 'Momentaufnahmen des Spreads', en: 'snapshots of the spread', unit: L('Cent', 'cents') },
    { de: 'Wartezeiten bis zum Fill', en: 'waiting times until a fill', unit: L('Sekunden', 'seconds') },
    { de: 'Gewinnen pro Trade', en: 'profits per trade', unit: L('Ticks', 'ticks') }
  ];

  // Difficulty 2: one end of a 95 % confidence interval.
  function ciEndTask(rng) {
    const c = rng.pick(CI_CONTEXTS);
    const n = rng.pick([16, 25, 36, 64, 100]);
    const r = Math.sqrt(n);
    const s = rng.pick([0.8, 1, 1.2, 1.5, 2]);
    const xbar = rng.pick([2.4, 3, 3.5, 4.2, 5]);
    const se = round6(s / r);
    const half = round6(Z95 * se);
    const upper = rng.bernoulli(0.5);
    const sign = upper ? 1 : -1;
    const ans = round6(xbar + sign * half);
    const op = upper ? '+' : '-';
    return {
      prompt: L(T`<p>Aus ${n} unabhängigen ${c.de} erhältst du den Mittelwert \(\bar x = ${tex(xbar)}\) ${c.unit} und die Standardabweichung \(s = ${tex(s)}\). Wo liegt das <strong>${upper ? 'obere' : 'untere'}</strong> Ende des näherungsweisen 95-%-Konfidenzintervalls (mit 1,96) für den wahren Mittelwert?</p>`,
        T`<p>From ${n} independent ${c.en} you get the average \(\bar x = ${tex(xbar)}\) ${c.unit} and the standard deviation \(s = ${tex(s)}\). Where is the <strong>${upper ? 'upper' : 'lower'}</strong> end of the approximate 95% confidence interval (with 1.96) for the true mean?</p>`),
      answer: ans,
      tol: { abs: 0.01, rel: 0 },
      unit: c.unit,
      percentHint: false,
      hints: [
        L(T`Standardfehler: \(\text{SE} = s/\sqrt n\).`, T`Standard error: \(\text{SE} = s/\sqrt n\).`),
        L(T`Intervall: \(\bar x \pm 1{,}96\,\text{SE}\).`, T`Interval: \(\bar x \pm 1.96\,\text{SE}\).`)
      ],
      solution: T`\(\text{SE} = ${tex(s)}/\sqrt{${n}} = ${tex(se, 4)}\); \(${tex(xbar)} ${op} ${tex(Z95)} \cdot ${tex(se, 4)} = ${tex(ans, 4)}\).`,
      mistakes: [
        { value: xbar + sign * Z95 * s, message: L('Hier fehlt das √n: Der Mittelwert schwankt weniger als einzelne Werte.', 'The √n is missing: the average fluctuates less than single values.') },
        { value: xbar + sign * se, message: L('Der Faktor 1,96 fehlt.', 'The factor 1.96 is missing.') },
        { value: xbar + (sign * Z95 * s) / n, message: L('Teile s durch √n, nicht durch n.', 'Divide s by √n, not by n.') }
      ]
    };
  }

  // Difficulty 2: how the width of an interval scales with n.
  function widthTask(rng) {
    const n = rng.pick([20, 25, 50, 100, 200]);
    const k = rng.pick([2, 3, 4, 5]);
    const t = rng.pick([0.05, 0.1, 0.2]);
    const h0 = round6(t * k);
    const m = n * k * k;
    if (rng.bernoulli(0.5)) {
      return {
        prompt: L(T`<p>Ein 95-%-Konfidenzintervall für den mittleren Spread aus ${n} unabhängigen Momentaufnahmen hat die halbe Breite \(\pm ${tex(h0)}\) Cent. Wie viele Momentaufnahmen brauchst du für \(\pm ${tex(t)}\) Cent?</p>`,
          T`<p>A 95% confidence interval for the mean spread from ${n} independent snapshots has half-width \(\pm ${tex(h0)}\) cents. How many snapshots do you need for \(\pm ${tex(t)}\) cents?</p>`),
        answer: m,
        tol: COUNT,
        percentHint: false,
        hints: [L(T`Die Breite ist proportional zu \(1/\sqrt n\).`, T`The width is proportional to \(1/\sqrt n\).`)],
        solution: L(T`Die Breite soll um den Faktor ${k} schrumpfen, also muss \(\sqrt n\) um ${k} wachsen und n um \(${k}^2 = ${k * k}\): \(${n} \cdot ${k * k} = ${m}\).`,
          T`The width must shrink by a factor of ${k}, so \(\sqrt n\) must grow by ${k} and n by \(${k}^2 = ${k * k}\): \(${n} \cdot ${k * k} = ${m}\).`),
        mistakes: [{ value: n * k, message: L('Die Breite schrumpft nur wie 1/√n: ' + k + '-mal so viele Daten machen sie nur √' + k + '-mal schmaler.', 'The width shrinks only like 1/√n: ' + k + ' times as much data make it only √' + k + ' times narrower.') }]
      };
    }
    return {
      prompt: L(T`<p>Ein 95-%-Konfidenzintervall für den mittleren Spread aus ${n} unabhängigen Momentaufnahmen hat die halbe Breite \(\pm ${tex(h0)}\) Cent. Du sammelst stattdessen ${m} Momentaufnahmen. Welche halbe Breite erwartest du?</p>`,
        T`<p>A 95% confidence interval for the mean spread from ${n} independent snapshots has half-width \(\pm ${tex(h0)}\) cents. Instead you collect ${m} snapshots. What half-width do you expect?</p>`),
      answer: t,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [L(T`Die Breite ist proportional zu \(1/\sqrt n\). Um welchen Faktor wächst \(\sqrt n\)?`, T`The width is proportional to \(1/\sqrt n\). By what factor does \(\sqrt n\) grow?`)],
      solution: L(T`\(${m}/${n} = ${k * k}\), also wächst \(\sqrt n\) um den Faktor ${k}: \(${tex(h0)}/${k} = ${tex(t)}\) Cent.`,
        T`\(${m}/${n} = ${k * k}\), so \(\sqrt n\) grows by a factor of ${k}: \(${tex(h0)}/${k} = ${tex(t)}\) cents.`),
      mistakes: [{ value: h0 / (k * k), message: L('Die Breite schrumpft wie 1/√n, nicht wie 1/n.', 'The width shrinks like 1/√n, not like 1/n.') }]
    };
  }

  // Difficulty 2: the law of large numbers dilutes an early surplus instead of compensating it.
  function dilutionTask(rng) {
    const coin = rng.bernoulli(0.5);
    const p = coin ? 0.5 : rng.pick([0.2, 0.3]);
    const n = rng.pick([100, 200]);
    const e = rng.pick([-0.1, -0.08, -0.06, 0.06, 0.08, 0.1]);
    const k = Math.round(n * (p + e));
    const m = n * rng.pick([1, 2, 3]);
    const mp = Math.round(m * p);
    const ans = round6((k + mp) / (n + m));
    const prompt = coin
      ? L('<p>Nach ' + n + ' fairen Münzwürfen hast du ' + k + '-mal Kopf. Du wirfst noch ' + m + '-mal. Welchen Anteil Kopf erwartest du nach allen ' + (n + m) + ' Würfen?</p>',
        '<p>After ' + n + ' fair coin tosses you have ' + k + ' heads. You toss ' + m + ' more times. What share of heads do you expect after all ' + (n + m) + ' tosses?</p>')
      : L('<p>Jede deiner Quotes wird unabhängig mit Wahrscheinlichkeit ' + num(p) + ' gefüllt. Von den ersten ' + n + ' Quotes wurden ' + k + ' gefüllt. Du stellst ' + m + ' weitere Quotes. Welche Fill-Rate erwartest du über alle ' + (n + m) + ' Quotes?</p>',
        '<p>Each of your quotes is filled independently with probability ' + num(p) + '. Of the first ' + n + ' quotes, ' + k + ' were filled. You post ' + m + ' more quotes. What fill rate do you expect over all ' + (n + m) + ' quotes?</p>');
    return {
      prompt,
      answer: ans,
      hints: [
        L('Wie viele Treffer erwartest du bei den weiteren ' + m + ' Versuchen?', 'How many hits do you expect in the further ' + m + ' trials?'),
        L('Die bisherigen Treffer bleiben, die neuen kommen im Mittel mit der Wahrscheinlichkeit p dazu.', 'The hits so far stay; the new ones arrive on average with probability p.')
      ],
      solution: L(T`Erwartet: \(${m} \cdot ${tex(p)} = ${mp}\) weitere Treffer. Anteil \(\tfrac{${k} + ${mp}}{${n + m}} \approx ${tex(ans, 4)}\). Die frühe Abweichung wird verdünnt, nicht ausgeglichen.`,
        T`Expected: \(${m} \cdot ${tex(p)} = ${mp}\) further hits. Share \(\tfrac{${k} + ${mp}}{${n + m}} \approx ${tex(ans, 4)}\). The early deviation is diluted, not compensated.`),
      mistakes: [
        { value: p, message: L('Das setzt voraus, dass die Abweichung ausgeglichen wird. Der Zufall hat kein Gedächtnis.', 'That assumes the deviation gets compensated. Chance has no memory.') },
        { value: k / n, message: L('Das setzt voraus, dass sich die bisherige Quote fortsetzt. Neue Versuche treffen mit Wahrscheinlichkeit p.', 'That assumes the rate so far continues. New trials hit with probability p.') }
      ]
    };
  }

  const FILL_CASES = [[400, 0.2], [100, 0.5], [900, 0.1], [1600, 0.2], [625, 0.2], [2500, 0.5], [400, 0.5]];

  // Difficulty 2: confidence interval for a fill rate.
  function fillCITask(rng) {
    const [n, p] = rng.pick(FILL_CASES);
    const k = Math.round(n * p);
    const se = round6(Math.sqrt((p * (1 - p)) / n));
    const half = round6(Z95 * se);
    const kind = rng.pick(['half', 'upper', 'lower']);
    const sign = kind === 'lower' ? -1 : 1;
    const ans = kind === 'half' ? half : round6(p + sign * half);
    const ask = {
      half: L('die halbe Breite', 'the half-width'),
      upper: L('das obere Ende', 'the upper end'),
      lower: L('das untere Ende', 'the lower end')
    }[kind];
    const seText = T`\(\text{SE} = \sqrt{${tex(p)} \cdot ${tex(1 - p)}/${n}} = ${tex(se, 4)}\)`;
    const halfText = L(T`\(1{,}96 \cdot ${tex(se, 4)} = ${tex(half, 4)}\)`, T`\(1.96 \cdot ${tex(se, 4)} = ${tex(half, 4)}\)`);
    return {
      prompt: L(T`<p>Von ${n} Quotes wurden ${k} gefüllt, also \(\hat p = ${tex(p)}\). ${kind === 'half' ? 'Wie groß ist' : 'Wo liegt'} <strong>${ask}</strong> des 95-%-Konfidenzintervalls für die Fill-Rate?</p>`,
        T`<p>Of ${n} quotes, ${k} were filled, so \(\hat p = ${tex(p)}\). What is <strong>${ask}</strong> of the 95% confidence interval for the fill rate?</p>`),
      answer: ans,
      tol: kind === 'half' ? undefined : { abs: 0.001, rel: 0 },
      hints: [
        L(T`Für einen Anteil ist \(\text{SE} = \sqrt{\hat p(1-\hat p)/n}\).`, T`For a share, \(\text{SE} = \sqrt{\hat p(1-\hat p)/n}\).`),
        L(T`Halbe Breite: \(1{,}96\,\text{SE}\).`, T`Half-width: \(1.96\,\text{SE}\).`)
      ],
      solution: seText + L(', halbe Breite ', ', half-width ') + halfText +
        (kind === 'half' ? '.' : T`; \(${tex(p)} ${sign > 0 ? '+' : '-'} ${tex(half, 4)} = ${tex(ans, 4)}\).`),
      mistakes: kind === 'half'
        ? [
          { value: se, message: L('Das ist der Standardfehler. Multipliziere noch mit 1,96.', 'That is the standard error. Now multiply by 1.96.') },
          { value: Z95 * Math.sqrt(p * (1 - p)), message: L('Hier fehlt das √n.', 'The √n is missing here.') },
          { value: (Z95 * p * (1 - p)) / Math.sqrt(n), message: L('Im Zähler gehört √(p̂(1 − p̂)), nicht p̂(1 − p̂).', 'The numerator needs √(p̂(1 − p̂)), not p̂(1 − p̂).') }
        ]
        : [
          { value: p + sign * se, message: L('Der Faktor 1,96 fehlt.', 'The factor 1.96 is missing.') },
          { value: p + sign * Z95 * Math.sqrt(p * (1 - p)), message: L('Hier fehlt das √n.', 'The √n is missing here.') }
        ]
    };
  }

  // Difficulty 3: effective sample size and the corrected standard error.
  function nEffTask(rng) {
    const rho = rng.pick([0.5, 0.6, 0.8, 0.9]);
    const n = rng.pick([600, 1200, 1800, 3600]);
    const neff = round6((n * (1 - rho)) / (1 + rho));
    const sigma = rng.pick([1, 2, 4]);
    const setup = L(T`<p>Du hast \(n = ${n}\) Messungen des Spreads; benachbarte Messungen haben die Korrelation \(\rho = ${tex(rho)}\), Messungen im Abstand k die Korrelation \(\rho^k\). Einzelne Messungen haben die Standardabweichung \(\sigma = ${sigma}\) Cent.</p>`,
      T`<p>You have \(n = ${n}\) readings of the spread; neighbouring readings have correlation \(\rho = ${tex(rho)}\), readings k steps apart correlation \(\rho^k\). Single readings have standard deviation \(\sigma = ${sigma}\) cents.</p>`);
    const neffText = T`\(n_{\text{eff}} = ${n} \cdot \tfrac{${tex(1 - rho)}}{${tex(1 + rho)}} \approx ${tex(neff, 2)}\)`;
    const hint = L(T`Effektive Stichprobengröße: \(n_{\text{eff}} = n\,\frac{1-\rho}{1+\rho}\).`, T`Effective sample size: \(n_{\text{eff}} = n\,\frac{1-\rho}{1+\rho}\).`);
    if (rng.bernoulli(0.5)) {
      const mistakes = [
        { value: n * (1 - rho), message: L('Teile noch durch 1 + ρ.', 'Now divide by 1 + ρ.') },
        { value: n / (1 + rho), message: L('Der Faktor 1 − ρ im Zähler fehlt.', 'The factor 1 − ρ in the numerator is missing.') }
      ];
      if (rho !== 0.5) mistakes.push({ value: n * rho, message: L('Im Zähler steht 1 − ρ, nicht ρ.', 'The numerator is 1 − ρ, not ρ.') });
      return {
        prompt: setup + L('<p>Wie vielen unabhängigen Messungen entsprechen sie ungefähr?</p>', '<p>About how many independent readings are they worth?</p>'),
        answer: neff,
        percentHint: false,
        hints: [hint],
        solution: neffText + '.',
        mistakes
      };
    }
    const se = round6(sigma / Math.sqrt(neff));
    return {
      prompt: setup + L(T`<p>Wie groß ist der Standardfehler ihres Mittelwerts, wenn du die Abhängigkeit über \(n_{\text{eff}}\) berücksichtigst?</p>`,
        T`<p>What is the standard error of their mean if you account for the dependence via \(n_{\text{eff}}\)?</p>`),
      answer: se,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [hint, L(T`Dann \(\sigma/\sqrt{n_{\text{eff}}}\).`, T`Then \(\sigma/\sqrt{n_{\text{eff}}}\).`)],
      solution: neffText + T`, \(${sigma}/\sqrt{${tex(neff, 2)}} \approx ${tex(se, 4)}\)` + L(' Cent.', ' cents.'),
      mistakes: [
        { value: sigma / Math.sqrt(n), message: L('Das ist der naive Standardfehler, der die Abhängigkeit ignoriert.', 'That is the naive standard error, which ignores the dependence.') },
        { value: sigma / neff, message: L('Teile durch √n_eff, nicht durch n_eff.', 'Divide by √n_eff, not by n_eff.') }
      ]
    };
  }

  // Difficulty 3: chance of a loss over many trades via the CLT and the 68–95–99.7 rule.
  function losingTask(rng) {
    const sigma = rng.pick([1, 2]);
    const mu = rng.pick([0.05, 0.1, 0.2]);
    const k = rng.pick([1, 2, 3]);
    const n = Math.round(Math.pow((k * sigma) / mu, 2));
    const meanTotal = round6(n * mu);
    const sdTotal = round6(sigma * Math.sqrt(n));
    const all = [
      { value: '50', label: L('etwa 50 %', 'about 50%'), why: L('Das gälte bei einem erwarteten Gewinn von 0. Hier ist er positiv.', 'That would hold for an expected profit of 0. Here it is positive.') },
      { value: '16', label: L('etwa 16 %', 'about 16%'), why: L('Das ist der Anteil unter Mittelwert − 1 Standardabweichung.', 'That is the share below mean − 1 standard deviation.') },
      { value: '2.5', label: L('etwa 2,5 %', 'about 2.5%'), why: L('Das ist der Anteil unter Mittelwert − 2 Standardabweichungen.', 'That is the share below mean − 2 standard deviations.') },
      { value: '0.15', label: L('etwa 0,15 %', 'about 0.15%'), why: L('Das ist der Anteil unter Mittelwert − 3 Standardabweichungen.', 'That is the share below mean − 3 standard deviations.') }
    ];
    const answer = { 1: '16', 2: '2.5', 3: '0.15' }[k];
    const options = all.map((o) => (o.value === answer ? { value: o.value, label: o.label } : o));
    const right = all.find((o) => o.value === answer).label;
    return {
      type: 'choice',
      prompt: L(T`<p>Ein Market Maker verdient pro Trade im Mittel \(${tex(mu)}\) € bei einer Standardabweichung von \(${sigma}\) €; die Trades sind unabhängig, und die Normalnäherung passt gut. Wie wahrscheinlich ist nach ${int(n)} Trades insgesamt ein <strong>Verlust</strong>?</p>`,
        T`<p>A market maker earns \(${tex(mu)}\) euros per trade on average, with a standard deviation of \(${sigma}\) ${sigma === 1 ? 'euro' : 'euros'}; the trades are independent, and the normal approximation fits well. How likely is an overall <strong>loss</strong> after ${int(n)} trades?</p>`),
      options,
      answer,
      hints: [
        L(T`Die Summe hat den Mittelwert \(n\mu\) und die Standardabweichung \(\sigma\sqrt n\).`, T`The total has mean \(n\mu\) and standard deviation \(\sigma\sqrt n\).`),
        L('Wie viele Standardabweichungen liegt 0 unter dem Mittelwert? Dann die 68–95–99,7-Regel.', 'How many standard deviations below the mean is 0? Then use the 68–95–99.7 rule.')
      ],
      solution: L(T`Mittelwert der Summe \(${n} \cdot ${tex(mu)} = ${tex(meanTotal)}\), Standardabweichung \(${sigma} \cdot \sqrt{${n}} = ${tex(sdTotal)}\). Nach dem zentralen Grenzwertsatz ist die Summe ungefähr normalverteilt; 0 liegt ${k} Standardabweichung${k > 1 ? 'en' : ''} unter dem Mittelwert, also ${right}.`,
        T`Mean of the total \(${n} \cdot ${tex(mu)} = ${tex(meanTotal)}\), standard deviation \(${sigma} \cdot \sqrt{${n}} = ${tex(sdTotal)}\). By the central limit theorem the total is approximately normal; 0 lies ${k} standard deviation${k > 1 ? 's' : ''} below the mean, so ${right}.`)
    };
  }

  // Difficulty 3: survivorship bias in a strategy database.
  function survivorTask(rng) {
    let g, l, p, truth, bias, kind;
    do { // drawn again when the answer would repeat a given rate (bias (1 − 0.4) · 0.5 = 0.3 = the loss)
      g = rng.pick([0.1, 0.15, 0.2, 0.3]);
      l = rng.pick([0.1, 0.2, 0.3]);
      p = rng.pick([0.4, 0.5, 0.6]);
      truth = round6(p * g - (1 - p) * l);
      bias = round6(g - truth);
      kind = Math.abs(truth) >= 0.02 && rng.bernoulli(0.5) ? 'truth' : 'bias';
    } while ([g, l, p].some((x) => SL.ui.isCorrect(x, { answer: kind === 'truth' ? truth : bias })));
    const setup = L('<p>Eine Datenbank listet Strategien mit ihrer Erstjahresrendite. Jede Strategie gewinnt mit Wahrscheinlichkeit ' + pct(p, 0) + ' genau ' + pct(g, 0) + ' und verliert sonst ' + pct(l, 0) + '. Strategien mit Verlust werden geschlossen und gelöscht – die Datenbank zeigt deshalb im Mittel +' + pct(g, 0) + '.</p>',
      '<p>A database lists strategies with their first-year return. Each strategy gains exactly ' + pct(g, 0) + ' with probability ' + pct(p, 0) + ' and otherwise loses ' + pct(l, 0) + '. Strategies with a loss are closed and deleted – so the database shows +' + pct(g, 0) + ' on average.</p>');
    const truthText = T`\(${tex(p)} \cdot ${tex(g)} - ${tex(1 - p)} \cdot ${tex(l)} = ${tex(truth, 4)}\)`;
    const hints = [L('Die wahre erwartete Rendite zählt Gewinner und Verlierer, gewichtet mit ihren Wahrscheinlichkeiten.', 'The true expected return counts winners and losers, weighted by their probabilities.')];
    if (kind === 'truth') {
      const mistakes = [
        { value: g, message: L('Das ist der Datenbank-Durchschnitt – nur Überlebende.', 'That is the database average – survivors only.') },
        { value: p * g, message: L('Die Verlierer zählen auch mit, mit −' + pct(l, 0) + '.', 'The losers count too, with −' + pct(l, 0) + '.') }
      ];
      if (p !== 0.5) mistakes.push({ value: (g - l) / 2, message: L('Gewichte mit den Wahrscheinlichkeiten ' + pct(p, 0) + ' und ' + pct(1 - p, 0) + ', nicht je mit ½.', 'Weight with the probabilities ' + pct(p, 0) + ' and ' + pct(1 - p, 0) + ', not ½ each.') });
      return {
        prompt: setup + L('<p>Wie groß ist die <strong>wahre</strong> erwartete Erstjahresrendite einer Strategie? (Als Dezimalzahl oder mit %.)</p>', '<p>What is the <strong>true</strong> expected first-year return of a strategy? (As a decimal or with %.)</p>'),
        answer: truth,
        percentHint: false,
        hints,
        solution: truthText + '.',
        mistakes
      };
    }
    return {
      prompt: setup + L('<p>Um wie viel überschätzt die Datenbank die wahre erwartete Rendite (Datenbank-Durchschnitt minus wahre erwartete Rendite)? (Als Dezimalzahl oder mit %.)</p>', '<p>By how much does the database overstate the true expected return (database average minus true expected return)? (As a decimal or with %.)</p>'),
      answer: bias,
      percentHint: false,
      hints: hints.concat([L('Berechne zuerst die wahre erwartete Rendite.', 'First compute the true expected return.')]),
      solution: L('Wahre erwartete Rendite: ', 'True expected return: ') + truthText + L('. Verzerrung: ', '. Bias: ') + T`\(${tex(g)} - (${tex(truth, 4)}) = ${tex(bias, 4)}\).`,
      mistakes: [
        { value: g, message: L('Das ist der Datenbank-Durchschnitt selbst.', 'That is the database average itself.') },
        { value: (1 - p) * g, message: L('Die Verlierer verlieren ' + pct(l, 0) + ' – das gehört in die wahre erwartete Rendite.', 'The losers lose ' + pct(l, 0) + ' – that belongs in the true expected return.') },
        { value: truth, message: L('Das ist die wahre erwartete Rendite. Gefragt ist der Abstand zum Datenbank-Durchschnitt.', 'That is the true expected return. The question asks for its distance from the database average.') }
      ].filter((m) => Math.abs(m.value - bias) > 1e-9)
    };
  }

  // Difficulty 3: work backwards from a confidence interval.
  function ciBackTask(rng) {
    let s, n, r, se, half, a, b, askS;
    do { // drawn again when the answer is within rounding of an end of the interval (s = 2.5, interval from 2.51)
      s = rng.pick([0.5, 0.8, 1, 1.5, 2, 2.5]);
      n = rng.pick([25, 64, 100, 400]);
      const xbar = rng.pick([3, 4, 5, 6]);
      r = Math.sqrt(n);
      se = round6(s / r);
      half = round6(Z95 * se);
      a = round6(xbar - half);
      b = round6(xbar + half);
      askS = rng.bernoulli(0.5);
    } while ([a, b].some((x) => SL.ui.isCorrect(x, { answer: askS ? s : se })));
    const setup = L(T`<p>Aus ${n} unabhängigen Momentaufnahmen des Spreads wurde das 95-%-Konfidenzintervall \([${tex(a, 4)};\ ${tex(b, 4)}]\) Cent berechnet (mit \(\bar x \pm 1{,}96\, s/\sqrt n\)).</p>`,
      T`<p>From ${n} independent snapshots of the spread, the 95% confidence interval \([${tex(a, 4)},\ ${tex(b, 4)}]\) cents was computed (with \(\bar x \pm 1.96\, s/\sqrt n\)).</p>`);
    const halfText = T`\(\tfrac{${tex(b, 4)} - ${tex(a, 4)}}{2} = ${tex(half, 4)}\)`;
    const seText = T`\(${tex(half, 4)}/${tex(Z95)} = ${tex(se, 4)}\)`;
    if (askS) {
      return {
        prompt: setup + L('<p>Wie groß war die Standardabweichung <strong>s</strong> der einzelnen Momentaufnahmen?</p>', '<p>What was the standard deviation <strong>s</strong> of the single snapshots?</p>'),
        answer: s,
        unit: L('Cent', 'cents'),
        percentHint: false,
        hints: [
          L('Die halbe Breite ist die halbe Differenz der Enden.', 'The half-width is half the difference of the ends.'),
          L(T`Halbe Breite \(= 1{,}96\,s/\sqrt n\): nach \(s\) auflösen.`, T`Half-width \(= 1.96\,s/\sqrt n\): solve for \(s\).`)
        ],
        solution: L('Halbe Breite ', 'Half-width ') + halfText + L(', Standardfehler ', ', standard error ') + seText + T`, \(s = ${tex(se, 4)} \cdot \sqrt{${n}} = ${tex(s)}\).`,
        mistakes: [
          { value: half * r, message: L('Teile die halbe Breite zuerst durch 1,96.', 'First divide the half-width by 1.96.') },
          { value: ((b - a) * r) / Z95, message: L('Das ist die ganze Breite. Nimm die halbe.', 'That uses the full width. Take half of it.') },
          { value: se, message: L('Das ist der Standardfehler. Multipliziere noch mit √n.', 'That is the standard error. Now multiply by √n.') }
        ]
      };
    }
    return {
      prompt: setup + L('<p>Wie groß ist der <strong>Standardfehler</strong> des Mittelwerts?</p>', '<p>What is the <strong>standard error</strong> of the average?</p>'),
      answer: se,
      unit: L('Cent', 'cents'),
      percentHint: false,
      hints: [L(T`Halbe Breite \(= 1{,}96 \cdot \text{SE}\).`, T`Half-width \(= 1.96 \cdot \text{SE}\).`)],
      solution: L('Halbe Breite ', 'Half-width ') + halfText + L(', also SE = ', ', so SE = ') + seText + '.',
      mistakes: [
        { value: half, message: L('Das ist die halbe Breite. Teile noch durch 1,96.', 'That is the half-width. Now divide by 1.96.') },
        { value: (b - a) / Z95, message: L('Nimm die halbe Breite, nicht die ganze.', 'Use the half-width, not the full width.') },
        { value: s, message: L('Das ist s. Der Standardfehler ist s/√n.', 'That is s. The standard error is s/√n.') }
      ]
    };
  }

  SL.registerPractice(AREA, 8, [
    { difficulty: 1, gen: seMeanTask },
    { difficulty: 1, gen: countShareTask },
    { difficulty: 1, gen: percentileTask },
    { difficulty: 1, gen: shrinkTask },
    { difficulty: 2, gen: ciEndTask },
    { difficulty: 2, gen: widthTask },
    { difficulty: 2, gen: dilutionTask },
    { difficulty: 2, gen: fillCITask },
    { difficulty: 3, gen: nEffTask },
    { difficulty: 3, gen: losingTask },
    { difficulty: 3, gen: survivorTask },
    { difficulty: 3, gen: ciBackTask }
  ]);

  // ---------- Market-making link ----------

  // Diagnosed mistakes are only useful if they differ clearly from the answer.
  const bridgeDistinct = (answer, list) => list.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.015 * Math.abs(answer) + 1e-9);
  // An interval in TeX: [a; b] in German, [a, b] in English.
  const bridgeInterval = (a, b, d) => '[' + tex(a, d) + L(';\\ ', ',\\ ') + tex(b, d) + ']';

  // Task 1: the standard error of the mean profit per trade in a backtest.
  function bridgeStandardError(rng) {
    const sd = rng.pick([0.5, 1, 1.5, 2]);
    const n = rng.pick([100, 400, 625, 900, 1600, 2500]);
    const root = Math.round(Math.sqrt(n));
    const answer = sd / root;
    const rel = Math.abs(answer * 1e4 - Math.round(answer * 1e4)) < 1e-6 ? '=' : T`\approx`;
    return {
      prompt: L(`<p>Dein Backtest umfasst ${int(n)} Trades, im Modell unabhängig voneinander. Der Gewinn pro Trade hat die Standardabweichung ${num(sd)} €. Wie groß ist die Standardabweichung des durchschnittlichen Gewinns pro Trade, also sein <strong>Standardfehler</strong>?</p>`,
        `<p>Your backtest covers ${int(n)} trades, independent of each other in the model. The profit per trade has a standard deviation of €${num(sd)}. What is the standard deviation of the average profit per trade, that is its <strong>standard error</strong>?</p>`),
      answer,
      unit: '€',
      percentHint: false,
      hints: [L(T`Der Mittelwert von \(n\) unabhängigen Werten hat die Standardabweichung \(\sigma / \sqrt n\).`, T`The mean of \(n\) independent values has standard deviation \(\sigma / \sqrt n\).`)],
      solution: L(T`\(\tfrac{${tex(sd)}}{\sqrt{${n}}} = \tfrac{${tex(sd)}}{${root}} ${rel} ${tex(answer, 4)}\) €. Ein Vorteil pro Trade, der deutlich kleiner ist, geht im Zufall unter.`,
        T`\(\tfrac{${tex(sd)}}{\sqrt{${n}}} = \tfrac{${tex(sd)}}{${root}} ${rel} ${tex(answer, 4)}\) euros. An edge per trade that is clearly smaller drowns in the noise.`),
      mistakes: bridgeDistinct(answer, [
        { value: sd / n, message: L(T`Geteilt wird durch \(\sqrt n\), nicht durch \(n\).`, T`Divide by \(\sqrt n\), not by \(n\).`) },
        { value: sd * root, message: L(T`\(\sigma\sqrt n\) ist die Standardabweichung der Summe. Gefragt ist der Durchschnitt.`, T`\(\sigma\sqrt n\) is the standard deviation of the sum. The question asks about the average.`) },
        { value: sd, message: L('Das ist die Streuung eines einzelnen Trades. Der Durchschnitt schwankt weniger.', 'That is the spread of a single trade. The average varies less.') }
      ])
    };
  }

  // Task 2: lower end of a 95 % confidence interval for the fill rate.
  function bridgeFillRateCi(rng) {
    const n = rng.pick([400, 900, 1600, 2500]);
    const p = rng.pick([0.1, 0.2, 0.25, 0.3, 0.4]);
    const k = Math.round(p * n);
    const se = Math.sqrt((p * (1 - p)) / n);
    const answer = p - 1.96 * se;
    return {
      prompt: L(`<p>Von ${int(n)} deiner Quotes wurden ${int(k)} gefüllt. Wo liegt das <strong>untere Ende</strong> des 95-%-Konfidenzintervalls für die Fill-Rate?</p>`,
        `<p>Of ${int(n)} of your quotes, ${int(k)} were filled. Where is the <strong>lower end</strong> of the 95% confidence interval for the fill rate?</p>`),
      answer,
      hints: [
        L(T`Geschätzte Fill-Rate: \(\hat p = \tfrac{${k}}{${n}}\). Eine einzelne Quote (1 = gefüllt, 0 = nicht) hat die Standardabweichung \(\sqrt{\hat p(1-\hat p)}\).`,
          T`Estimated fill rate: \(\hat p = \tfrac{${k}}{${n}}\). A single quote (1 = filled, 0 = not) has standard deviation \(\sqrt{\hat p(1-\hat p)}\).`),
        L(T`Untere Grenze: \(\hat p - 1{,}96 \cdot \text{SE}\) mit \(\text{SE} = \sqrt{\hat p(1-\hat p)/n}\).`, T`Lower end: \(\hat p - 1.96 \cdot \text{SE}\) with \(\text{SE} = \sqrt{\hat p(1-\hat p)/n}\).`)
      ],
      solution: L(T`\(\hat p = ${tex(p)}\), \(\text{SE} = \sqrt{${tex(p)} \cdot ${tex(1 - p)} / ${n}} \approx ${tex(se, 4)}\). Untere Grenze: \(${tex(p)} - 1{,}96 \cdot ${tex(se, 4)} \approx ${tex(answer, 4)}\). Das Intervall ist etwa \(${bridgeInterval(answer, p + 1.96 * se, 3)}\).`,
        T`\(\hat p = ${tex(p)}\), \(\text{SE} = \sqrt{${tex(p)} \cdot ${tex(1 - p)} / ${n}} \approx ${tex(se, 4)}\). Lower end: \(${tex(p)} - 1.96 \cdot ${tex(se, 4)} \approx ${tex(answer, 4)}\). The interval is about \(${bridgeInterval(answer, p + 1.96 * se, 3)}\).`),
      mistakes: bridgeDistinct(answer, [
        { value: p - se, message: L('Für 95 % brauchst du den Faktor 1,96 vor dem Standardfehler.', 'For 95% you need the factor 1.96 in front of the standard error.') },
        { value: p + 1.96 * se, message: L('Das ist das obere Ende.', 'That is the upper end.') },
        { value: p - (1.96 * Math.sqrt(p * (1 - p))) / n, message: L(T`Geteilt wird durch \(\sqrt n\), nicht durch \(n\).`, T`Divide by \(\sqrt n\), not by \(n\).`) }
      ])
    };
  }

  // Task 3 (decision): does the confidence interval support a real edge?
  function bridgeEdgeDecision(rng) {
    let m;
    let sd;
    let n;
    let se;
    do {
      m = rng.pick([0.02, 0.03, 0.05, 0.08, 0.1]);
      sd = rng.pick([0.5, 1, 2]);
      n = rng.pick([100, 400, 900, 1600, 2500]);
      se = sd / Math.sqrt(n);
    } while (Math.abs(m / se - 1.96) < 0.4);
    const lo = m - 1.96 * se;
    const hi = m + 1.96 * se;
    const answer = lo > 0 ? 'real' : 'luck';
    const ci = L(T`Intervall: \(${tex(m)} \pm 1{,}96 \cdot ${tex(se, 4)} \approx ${bridgeInterval(lo, hi, 3)}\).`,
      T`Interval: \(${tex(m)} \pm 1.96 \cdot ${tex(se, 4)} \approx ${bridgeInterval(lo, hi, 3)}\).`);
    const options = [
      { value: 'real', label: L('Ja: Das Intervall liegt ganz über 0.', 'Yes: the interval lies entirely above 0.') },
      { value: 'luck', label: L('Noch nicht: Das Intervall enthält die 0 – Glück ist nicht ausgeschlossen.', 'Not yet: the interval contains 0 – luck is not ruled out.') },
      { value: 'mean', label: L('Ja: Der Durchschnitt ist positiv, das genügt.', 'Yes: the average is positive, that is enough.'),
        why: L('Ein positiver Durchschnitt kann Zufall sein. Entscheidend ist, ob das Intervall die 0 ausschließt.', 'A positive average can be chance. What matters is whether the interval excludes 0.') }
    ].map((o) => (o.value === answer || o.why ? o : Object.assign(o, { why: ci })));
    return {
      type: 'choice',
      prompt: L(`<p>Dein Backtest über ${int(n)} Trades zeigt im Mittel +${num(m)} € pro Trade, bei einer Standardabweichung von ${num(sd)} € pro Trade. Die Trades seien unabhängig, und du hast nur diese eine Strategie getestet. Spricht das 95-%-Konfidenzintervall für einen <strong>echten Vorteil</strong>?</p>`,
        `<p>Your backtest over ${int(n)} trades shows +€${num(m)} per trade on average, with a standard deviation of €${num(sd)} per trade. Assume the trades are independent and you tested only this one strategy. Does the 95% confidence interval support a <strong>real edge</strong>?</p>`),
      options,
      answer,
      hints: [L(T`Standardfehler \(\sigma / \sqrt n\), dann \(\bar x \pm 1{,}96 \cdot \text{SE}\).`, T`Standard error \(\sigma / \sqrt n\), then \(\bar x \pm 1.96 \cdot \text{SE}\).`)],
      solution: L(T`\(\text{SE} = \tfrac{${tex(sd)}}{\sqrt{${n}}} \approx ${tex(se, 4)}\). `, T`\(\text{SE} = \tfrac{${tex(sd)}}{\sqrt{${n}}} \approx ${tex(se, 4)}\). `) + ci + ' ' +
        (answer === 'real'
          ? L('Die 0 liegt außerhalb: Der Vorteil ist kaum durch Glück zu erklären – solange Unabhängigkeit und „nur eine Strategie“ stimmen.', 'Zero lies outside: the edge is hard to explain by luck – as long as independence and “only one strategy” hold.')
          : L('Die 0 liegt drin: Mit diesen Daten kannst du Glück nicht ausschließen. Mehr Trades machen das Intervall schmaler.', 'Zero lies inside: with these data you cannot rule out luck. More trades make the interval narrower.'))
    };
  }

  SL.registerBridge(AREA, 8, {
    title: L('Echter Vorteil oder Glück?', 'Real edge or luck?'),
    summary: L('Gesetz der großen Zahlen, zentraler Grenzwertsatz und Konfidenzintervalle sagen dir, ob ein Backtest-Gewinn echt ist – Abhängigkeit und Auswahl, wann du ihm misstrauen musst.',
      'The law of large numbers, the central limit theorem and confidence intervals tell you whether a backtest profit is real – and dependence and selection when to distrust it.'),
    situation: L('<p>Dein Backtest über 400 Trades zeigt im Mittel +0,05 € pro Trade, bei einer Standardabweichung von 1 € pro Trade. Lohnt es sich, die Strategie live zu handeln – oder war es Glück?</p>',
      '<p>Your backtest over 400 trades shows +€0.05 per trade on average, with a standard deviation of €1 per trade. Is it worth trading the strategy live – or was it luck?</p>'),
    contributes: L(T`<p>Nach dem zentralen Grenzwertsatz ist der Mittelwert ungefähr normalverteilt, mit Standardfehler \(\tfrac{1}{\sqrt{400}} = 0{,}05\) €. Das 95-%-Konfidenzintervall</p>\[0{,}05 \pm 1{,}96 \cdot 0{,}05 \approx [-0{,}048;\ 0{,}148]\]<p>enthält die 0: Glück ist nicht ausgeschlossen. Ehrlich ist das Intervall nur, wenn die Trades unabhängig sind und du nicht den besten von vielen Backtests ausgewählt hast.</p>`,
      T`<p>By the central limit theorem, the mean is roughly normal, with standard error \(\tfrac{1}{\sqrt{400}} = 0.05\) euros. The 95% confidence interval</p>\[0.05 \pm 1.96 \cdot 0.05 \approx [-0.048,\ 0.148]\]<p>contains 0: luck is not ruled out. The interval is only honest if the trades are independent and you did not pick the best of many backtests.</p>`),
    later: L(T`<p>In Prozesse 3 schätzt du so die Orderrate \(\lambda\) mit Intervall und prüfst, ob der Orderflow wirklich Poisson ist. In Prozesse 8 trennst du Diskretisierungs- von Modellfehlern: Auch Avellaneda–Stoikov ist nur so gut wie seine geschätzten Parameter und Annahmen.</p>`,
      T`<p>In Processes 3 you estimate the order rate \(\lambda\) with an interval in the same way and check whether the order flow is really Poisson. In Processes 8 you separate discretisation error from model error: Avellaneda–Stoikov, too, is only as good as its estimated parameters and assumptions.</p>`),
    tasks: [bridgeStandardError, bridgeFillRateCi, bridgeEdgeDecision]
  });
})(window.SL = window.SL || {});
