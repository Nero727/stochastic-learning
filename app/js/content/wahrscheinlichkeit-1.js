/* Wahrscheinlichkeit, Level 1: Zufall und Ereignisse. Five card lessons and the level's practice tasks. */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const W = SL.widgets;
  const { h } = SL.ui;
  const { tex } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // Sequences are stored as K/Z; the displayed letters follow the language (H/T in English).
  const coinHtml = (seq) => '<span class="coins coins-inline">' +
    seq.split('').map((c) => '<span class="coin coin-' + (c === 'K' ? 'k' : 'z') + '">' + W.coinLetter(c) + '</span>').join('') + '</span>';

  function tableHtml(rows, cols, data) {
    const rowTotals = data.map((r) => r[0] + r[1]);
    const colTotals = [data[0][0] + data[1][0], data[0][1] + data[1][1]];
    const total = rowTotals[0] + rowTotals[1];
    const word = L('gesamt', 'total');
    return '<table class="two-way"><thead><tr><th></th><th>' + cols[0] + '</th><th>' + cols[1] + '</th><th class="tw-total">' + word + '</th></tr></thead><tbody>' +
      data.map((r, i) => '<tr><th>' + rows[i] + '</th><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="tw-total">' + rowTotals[i] + '</td></tr>').join('') +
      '<tr class="tw-total"><th>' + word + '</th><td>' + colTotals[0] + '</td><td>' + colTotals[1] + '</td><td>' + total + '</td></tr></tbody></table>';
  }

  function compareSequences(el) {
    el.appendChild(h('div', { class: 'coin-compare' },
      h('div', { class: 'coin-line' }, h('span', { class: 'coin-tag' }, 'A'), W.coins('KKKKKKKKKK')),
      h('div', { class: 'coin-line' }, h('span', { class: 'coin-tag' }, 'B'), W.coins('KZZKZKKZZK'))));
  }

  const plainGrid = (el) => W.diceGrid(el, { mode: 'show', label: 'pair' });
  const BUY = L('Kauf', 'Buy');
  const SELL = L('Verkauf', 'Sell');
  const SMALL = L('klein', 'small');
  const LARGE = L('groß', 'large');
  const ORDERS = { rows: [BUY, SELL], cols: [SMALL, LARGE], data: [[70, 30], [80, 20]] };

  // ---------- Lesson 1 ----------

  SL.registerCardLesson({
    id: 'w1-zufall',
    area: AREA,
    level: 1,
    order: 1,
    title: L('Was ist Zufall?', 'What is chance?'),
    minutes: 10,
    cards: [
      {
        type: 'predict',
        body: L('<p>Du wirfst eine faire Münze zehnmal hintereinander und notierst jedes Mal Kopf (K) oder Zahl (Z). Welche dieser beiden Folgen ist wahrscheinlicher?</p>',
          '<p>You toss a fair coin ten times in a row and note heads (H) or tails (T) each time. Which of these two sequences is more likely?</p>'),
        widget: compareSequences,
        options: [
          { value: 'A', label: L('Folge A', 'Sequence A'), why: L('Spannend – die meisten tippen auf B.', 'Interesting – most people go for B.') },
          { value: 'B', label: L('Folge B', 'Sequence B'), why: L('So geht es den meisten: B sieht „zufälliger“ aus.', 'You’re in good company: B looks “more random”.') },
          { value: 'same', label: L('Beide gleich wahrscheinlich', 'Both equally likely'), why: L('Ein starker Tipp – aber kannst du ihn auch begründen?', 'A strong guess – but can you explain it?') }
        ],
        explain: L('Wir lösen das gleich auf. Zuerst mit zwei und drei Würfen – da kann man noch alles abzählen.',
          'We’ll resolve this shortly. First with two and three tosses – small enough to count everything.')
      },
      {
        type: 'choice',
        body: L('<p>„Fair“ heißt: Kopf und Zahl sind gleich wahrscheinlich. Außerdem nehmen wir an, dass jeder Wurf unabhängig von den vorherigen ist – die Münze erinnert sich an nichts.</p><p>Fangen wir klein an: Du wirfst die Münze <strong>zweimal</strong>. Wie viele verschiedene Folgen können herauskommen?</p>',
          '<p>“Fair” means: heads and tails are equally likely. We also assume that each toss is independent of the previous ones – the coin remembers nothing.</p><p>Let’s start small: you toss the coin <strong>twice</strong>. How many different sequences can come out?</p>'),
        options: [
          { value: 2, label: '2', why: L('Das sind die Ausgänge eines einzelnen Wurfs. Bei zwei Würfen kombinieren sie sich.', 'Those are the outcomes of a single toss. With two tosses they combine.') },
          { value: 3, label: '3', why: L('Fast! Hast du KZ und ZK als dasselbe gezählt? Erst Kopf, dann Zahl ist eine andere Folge als erst Zahl, dann Kopf.', 'Close! Did you count HT and TH as the same? First heads, then tails is a different sequence from first tails, then heads.') },
          { value: 4, label: '4' }
        ],
        answer: 4,
        layout: 'grid',
        scaffold: {
          body: L('<p>Schreib alle Folgen auf, die mit K beginnen. Wie viele sind es?</p>', '<p>Write down all sequences that start with H. How many are there?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }],
          answer: 2,
          explain: L('KK und KZ. Ebenso zwei, die mit Z beginnen.', 'HH and HT. Likewise two that start with T.')
        },
        explain: L('<p>Vier Folgen: ', '<p>Four sequences: ') + coinHtml('KK') + ' ' + coinHtml('KZ') + ' ' + coinHtml('ZK') + ' ' + coinHtml('ZZ') + '</p>'
      },
      {
        type: 'choice',
        given: L('Eine faire Münze (Kopf und Zahl gleich wahrscheinlich) wird zweimal geworfen; die Würfe sind unabhängig.', 'A fair coin (heads and tails equally likely) is tossed twice; the tosses are independent.'),
        body: L('<p>Welche der vier Folgen ist am wahrscheinlichsten?</p><p>', '<p>Which of the four sequences is the most likely?</p><p>') + coinHtml('KK') + ' ' + coinHtml('KZ') + ' ' + coinHtml('ZK') + ' ' + coinHtml('ZZ') + '</p>',
        options: [
          { value: 'KK', label: coinHtml('KK'), why: L('Nein – auch KK entsteht auf genau eine Weise: erst K, dann K.', 'No – HH also arises in exactly one way: first H, then H.') },
          { value: 'mixed', label: coinHtml('KZ') + L(' oder ', ' or ') + coinHtml('ZK'), why: L('Das Ergebnis „einmal Kopf, einmal Zahl“ ist tatsächlich häufiger – es umfasst ja zwei Folgen. Gefragt war aber nach einer einzelnen Folge.', 'The result “one heads, one tails” really is more frequent – it covers two sequences. But the question was about a single sequence.') },
          { value: 'same', label: L('Alle gleich wahrscheinlich', 'All equally likely') }
        ],
        answer: 'same',
        explain: L(T`<p>Jede Folge hat die Wahrscheinlichkeit \(\tfrac14\). „Einmal Kopf, einmal Zahl“ fasst dagegen zwei Folgen zusammen und hat \(\tfrac24 = \tfrac12\).</p>`,
          T`<p>Each sequence has probability \(\tfrac14\). “One heads, one tails”, on the other hand, combines two sequences and has \(\tfrac24 = \tfrac12\).</p>`)
      },
      {
        type: 'number',
        given: L('Eine Münze zeigt bei jedem Wurf Kopf (K) oder Zahl (Z); bei zwei Würfen gibt es 4 verschiedene Folgen.', 'Each toss of a coin shows heads (H) or tails (T); with two tosses there are 4 different sequences.'),
        body: L('<p>Jetzt <strong>drei</strong> Würfe. Wie viele verschiedene Folgen gibt es?</p>', '<p>Now <strong>three</strong> tosses. How many different sequences are there?</p>'),
        answer: 8,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Jede der 4 Zweierfolgen kann mit K oder mit Z weitergehen.', 'Each of the 4 two-toss sequences can continue with H or with T.'),
        mistakes: [{ value: 6, message: L('Mit jedem Wurf verdoppelt sich die Anzahl: Jede Folge bekommt zwei Fortsetzungen.', 'With every toss the number doubles: each sequence gets two continuations.') }],
        scaffold: {
          body: L('<p>Bei zwei Würfen gab es 4 Folgen. Wie viele Fortsetzungen hat jede davon beim dritten Wurf?</p>', '<p>With two tosses there were 4 sequences. How many continuations does each of them have on the third toss?</p>'),
          options: [{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }],
          answer: 2,
          explain: L('Zwei: K oder Z.', 'Two: H or T.')
        },
        explain: '<p>' + ['KKK', 'KKZ', 'KZK', 'KZZ', 'ZKK', 'ZKZ', 'ZZK', 'ZZZ'].map(coinHtml).join(' ') + '</p>' + L(T`<p>\(2 \cdot 2 \cdot 2 = 8\). Mit jedem Wurf verdoppelt sich die Anzahl der Folgen.</p>`,
          T`<p>\(2 \cdot 2 \cdot 2 = 8\). With every toss the number of sequences doubles.</p>`)
      },
      {
        type: 'number',
        given: L('Eine faire Münze (Kopf und Zahl gleich wahrscheinlich), unabhängige Würfe; bei drei Würfen gibt es 8 verschiedene Folgen.', 'A fair coin (heads and tails equally likely), independent tosses; with three tosses there are 8 different sequences.'),
        body: L('<p>Wie wahrscheinlich ist bei drei Würfen genau die Folge ', '<p>With three tosses, how likely is exactly the sequence ') + coinHtml('KZK') + '?</p>',
        answer: 1 / 8,
        answerText: L('1/8 = 0,125', '1/8 = 0.125'),
        hint: L('Alle 8 Folgen sind gleich wahrscheinlich.', 'All 8 sequences are equally likely.'),
        mistakes: [{ value: 1 / 3, message: L('Es gibt nicht drei, sondern acht gleich wahrscheinliche Folgen.', 'There are not three but eight equally likely sequences.') }],
        explain: L(T`<p>Eine von 8 gleich wahrscheinlichen Folgen: \(\tfrac18\).</p>`, T`<p>One of 8 equally likely sequences: \(\tfrac18\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Bei zehn Würfen verdoppelt sich die Anzahl zehnmal: \(2 \cdot 2 \cdots 2 = 2^{10}\). Wie viele Folgen sind das?</p>`,
          T`<p>With ten tosses the number doubles ten times: \(2 \cdot 2 \cdots 2 = 2^{10}\). How many sequences is that?</p>`),
        answer: 1024,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L(T`\(2^5 = 32\), und \(2^{10} = 32 \cdot 32\).`, T`\(2^5 = 32\), and \(2^{10} = 32 \cdot 32\).`),
        mistakes: [{ value: 20, message: L('Das wäre 2 + 2 + … + 2. Die Anzahl verdoppelt sich aber mit jedem Wurf.', 'That would be 2 + 2 + … + 2. But the number doubles with every toss.') }],
        explain: L(T`<p>\(2^{10} = 1024\) Folgen – und jede einzelne hat die Wahrscheinlichkeit \(\tfrac{1}{1024}\).</p>`,
          T`<p>\(2^{10} = 1024\) sequences – and each single one has probability \(\tfrac{1}{1024}\).</p>`)
      },
      {
        type: 'choice',
        given: L(T`Eine faire Münze (Kopf und Zahl gleich wahrscheinlich) wird zehnmal geworfen; die Würfe sind unabhängig; es gibt \(2^{10} = 1024\) mögliche Folgen.`,
          T`A fair coin (heads and tails equally likely) is tossed ten times; the tosses are independent; there are \(2^{10} = 1024\) possible sequences.`),
        body: L('<p>Zurück zur Frage vom Anfang: Welche Folge ist wahrscheinlicher?</p>', '<p>Back to the question from the start: which sequence is more likely?</p>'),
        widget: compareSequences,
        options: [
          { value: 'A', label: L('Folge A', 'Sequence A'), why: L('Beide sind eine von 1024 gleich wahrscheinlichen Folgen.', 'Both are one of 1024 equally likely sequences.') },
          { value: 'B', label: L('Folge B', 'Sequence B'), why: L('Beide sind eine von 1024 gleich wahrscheinlichen Folgen.', 'Both are one of 1024 equally likely sequences.') },
          { value: 'same', label: L('Beide gleich wahrscheinlich', 'Both equally likely') }
        ],
        answer: 'same',
        explain: L(T`<p>Beide haben die Wahrscheinlichkeit \(\tfrac{1}{1024}\).</p><p>Warum wirkt B trotzdem „normaler“? Es gibt sehr viele gemischte Folgen, aber nur eine mit zehnmal Kopf. „Irgendein gemischtes Muster“ ist also wahrscheinlich – jede <em>einzelne</em> gemischte Folge aber nicht.</p>`,
          T`<p>Both have probability \(\tfrac{1}{1024}\).</p><p>So why does B still look more “normal”? There are a great many mixed sequences, but only one with ten heads. “Some mixed pattern” is therefore likely – but each <em>single</em> mixed sequence is not.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Was passiert bei sehr vielen Würfen? Wirf die Münze mindestens 200-mal. Die blaue Kurve zeigt den Anteil von Kopf unter allen bisherigen Würfen.</p>',
          '<p>What happens with very many tosses? Toss the coin at least 200 times. The blue curve shows the share of heads among all tosses so far.</p>'),
        widget: (el, api) => W.coinFlipper(el, api, { target: 200 }),
        explain: L('Am Anfang springt der Anteil stark hin und her. Mit vielen Würfen wird er ruhiger.', 'At first the share jumps around wildly. With many tosses it settles down.')
      },
      {
        type: 'choice',
        replay: true,
        given: L('Eine faire Münze wird immer wieder geworfen; die Kurve zeigte den Anteil von Kopf unter allen bisherigen Würfen.', 'A fair coin is tossed again and again; the curve showed the share of heads among all tosses so far.'),
        body: L('<p>Wo pendelt sich der Anteil von Kopf ein, wenn du immer weiter wirfst?</p>', '<p>Where does the share of heads settle if you keep tossing?</p>'),
        options: [
          { value: 'half', label: L('In der Nähe von 50 %', 'Close to 50%') },
          { value: 'extreme', label: L('Bei 0 % oder 100 %, je nach Glück', 'At 0% or 100%, depending on luck'), why: L('Einzelne lange Serien kommen vor, aber über viele Würfe gleichen sie sich nicht in diese Richtung aus.', 'Long runs do happen, but over many tosses they don’t drive the share to an extreme.') },
          { value: 'never', label: L('Er beruhigt sich nie', 'It never settles'), why: L('Schau noch einmal auf die Kurve: Je mehr Würfe, desto kleiner werden die Ausschläge.', 'Look at the curve again: the more tosses, the smaller the swings.') }
        ],
        answer: 'half',
        explain: L(T`<p>Dieser langfristige Anteil ist genau das, was wir mit Wahrscheinlichkeit meinen: \(P(\text{Kopf}) = \tfrac12\).</p>`,
          T`<p>This long-run share is exactly what we mean by probability: \(P(\text{heads}) = \tfrac12\).</p>`)
      },
      {
        type: 'info',
        title: L('Wahrscheinlichkeit', 'Probability'),
        body: L(T`<p>Die <strong>Wahrscheinlichkeit</strong> eines Ereignisses ist der Wert, bei dem sich sein Anteil bei sehr vielen unabhängigen Wiederholungen einpendelt. Sie liegt immer zwischen 0 (praktisch nie) und 1 (praktisch sicher) und wird mit \(P\) abgekürzt.</p><p>Man schreibt sie als Bruch, Dezimalzahl oder Prozent: \(\tfrac12 = 0{,}5 = 50\,\%\).</p>`,
          T`<p>The <strong>probability</strong> of an event is the value its share settles at over very many independent repetitions. It always lies between 0 (practically never) and 1 (practically certain) and is written \(P\).</p><p>You can write it as a fraction, a decimal or a percentage: \(\tfrac12 = 0.5 = 50\%\).</p>`),
        widget: (el) => W.probabilityScale(el, [
          { x: 0, label: L('Würfel zeigt 7', 'Die shows 7') },
          { x: 1 / 6, label: L('Würfel zeigt 6', 'Die shows 6') },
          { x: 0.5, label: L('Münze zeigt Kopf', 'Coin shows heads') },
          { x: 1, label: L('Würfel zeigt 1–6', 'Die shows 1–6') }
        ])
      },
      {
        type: 'choice',
        given: L('Die Würfe der fairen Münze sind voneinander unabhängig.', 'The tosses of the fair coin are independent of each other.'),
        body: L('<p>Gerade kam fünfmal hintereinander Kopf. Was ist beim nächsten Wurf wahrscheinlicher?</p><p>', '<p>Heads has just come up five times in a row. What is more likely on the next toss?</p><p>') + coinHtml('KKKKK') + ' ?</p>',
        options: [
          { value: 'z', label: L('Zahl – sie ist jetzt „dran“', 'Tails – it’s “due” now'), why: L('Die Münze weiß nichts von den letzten Würfen. Unabhängig heißt: Die Vergangenheit ändert die Wahrscheinlichkeit nicht.', 'The coin knows nothing about the last tosses. Independent means: the past doesn’t change the probability.') },
          { value: 'k', label: L('Kopf – die Münze hat einen Lauf', 'Heads – the coin is on a streak'), why: L('Bei einer fairen Münze gibt es keinen Lauf – jeder Wurf ist unabhängig.', 'A fair coin has no streaks – every toss is independent.') },
          { value: 'same', label: L('Beides gleich wahrscheinlich', 'Both equally likely') }
        ],
        answer: 'same',
        explain: L('<p>Beides hat die Wahrscheinlichkeit ½. Der Glaube, Zahl sei „überfällig“, heißt <strong>Spielerfehlschluss</strong>. Der Anteil nähert sich 50 % nicht, weil die Münze etwas nachholt, sondern weil frühe Abweichungen in den vielen späteren Würfen untergehen.</p><p>Der Denkfehler begegnet dir später wieder – bei Fills, die „überfällig“ scheinen.</p>',
          '<p>Both have probability ½. The belief that tails is “due” is called the <strong>gambler’s fallacy</strong>. The share approaches 50% not because the coin catches up, but because early deviations get swamped by the many later tosses.</p><p>You’ll meet this mistake again later – with fills that seem “overdue”.</p>')
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Ein fairer Würfel wird 600-mal geworfen. Wie viele Sechsen erwartest du im Mittel?</p>', '<p>A fair die is rolled 600 times. How many sixes do you expect on average?</p>'),
        answer: 100,
        tol: { abs: 0.5 },
        percentHint: false,
        mistakes: [{ value: 1 / 6, message: L('Gefragt ist die Anzahl der Sechsen, nicht ihre Wahrscheinlichkeit.', 'The question asks for the number of sixes, not their probability.') }],
        explain: L(T`<p>\(600 \cdot \tfrac16 = 100\). „Im Mittel“ heißt: Über viele solcher Serien liegt der Durchschnitt bei 100. In einer einzelnen Serie sind es mal 93, mal 108.</p>`,
          T`<p>\(600 \cdot \tfrac16 = 100\). “On average” means: over many such series the mean is 100. A single series might give 93, or 108.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Vier Münzwürfe. Wie wahrscheinlich ist genau die Folge ', '<p>Four coin tosses. How likely is exactly the sequence ') + coinHtml('ZKKZ') + '?</p>',
        answer: 1 / 16,
        answerText: L('1/16 = 0,0625', '1/16 = 0.0625'),
        mistakes: [{ value: 1 / 4, message: L('Bei vier Würfen gibt es mehr als vier Folgen – die Anzahl verdoppelt sich mit jedem Wurf.', 'With four tosses there are more than four sequences – the number doubles with every toss.') }],
        explain: L(T`<p>\(2 \cdot 2 \cdot 2 \cdot 2 = 16\) gleich wahrscheinliche Folgen, also \(\tfrac{1}{16}\).</p>`,
          T`<p>\(2 \cdot 2 \cdot 2 \cdot 2 = 16\) equally likely sequences, so \(\tfrac{1}{16}\).</p>`)
      }
    ]
  });

  // ---------- Lesson 2 ----------

  SL.registerCardLesson({
    id: 'w1-ereignisse',
    area: AREA,
    level: 1,
    order: 2,
    title: L('Ergebnisse und Ereignisse', 'Outcomes and events'),
    minutes: 10,
    cards: [
      {
        type: 'number',
        body: L('<p>Du wirfst einen gewöhnlichen Würfel. Wie viele verschiedene Ergebnisse sind möglich?</p>', '<p>You roll an ordinary die. How many different outcomes are possible?</p>'),
        widget: (el) => el.appendChild(W.dice([1, 2, 3, 4, 5, 6])),
        answer: 6,
        tol: { abs: 0.01 },
        percentHint: false,
        explain: L(T`<p>Sechs. Die Menge aller möglichen Ergebnisse heißt <strong>Ergebnisraum</strong>, abgekürzt mit dem griechischen Buchstaben \(\Omega\) (Omega): \[\Omega = \{1, 2, 3, 4, 5, 6\}.\]</p>`,
          T`<p>Six. The set of all possible outcomes is called the <strong>sample space</strong>, written with the Greek letter \(\Omega\) (omega): \[\Omega = \{1, 2, 3, 4, 5, 6\}.\]</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Jetzt zwei Würfel: ein <span class="dg-red">roter</span> und ein <span class="dg-blue">blauer</span>. Ist „rot 2, blau 5“ dasselbe Ergebnis wie „rot 5, blau 2“?</p>',
          '<p>Now two dice: a <span class="dg-red">red</span> one and a <span class="dg-blue">blue</span> one. Is “red 2, blue 5” the same outcome as “red 5, blue 2”?</p>'),
        widget: (el) => el.appendChild(h('div', { class: 'dice-pairs' }, W.dice([2, 5], ['die-red', 'die-blue']), W.dice([5, 2], ['die-red', 'die-blue']))),
        options: [
          { value: 'same', label: L('Ja – beide Male eine 2 und eine 5', 'Yes – both times a 2 and a 5'), why: L('Die Augenzahlen sind dieselben, aber die Würfel sind unterscheidbar: Einmal zeigt der rote die 2, einmal die 5.', 'The numbers are the same, but the dice can be told apart: once the red one shows the 2, once the 5.') },
          { value: 'diff', label: L('Nein – zwei verschiedene Ergebnisse', 'No – two different outcomes') }
        ],
        answer: 'diff',
        explain: L(T`<p>Es sind zwei verschiedene Ergebnisse. Wir schreiben sie als Paare (rot, blau): \((2,5)\) und \((5,2)\).</p>`,
          T`<p>They are two different outcomes. We write them as pairs (red, blue): \((2,5)\) and \((5,2)\).</p>`)
      },
      {
        type: 'number',
        body: L(T`<p>Wie viele verschiedene Ergebnisse \((\text{rot}, \text{blau})\) gibt es mit zwei Würfeln?</p>`,
          T`<p>How many different outcomes \((\text{red}, \text{blue})\) are there with two dice?</p>`),
        answer: 36,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Für jede Augenzahl des roten Würfels gibt es 6 Möglichkeiten für den blauen.', 'For each number on the red die there are 6 possibilities for the blue one.'),
        mistakes: [
          { value: 12, message: L('6 + 6 zählt die Augenzahlen beider Würfel, aber nicht ihre Kombinationen.', '6 + 6 counts the numbers on both dice, but not their combinations.') },
          { value: 21, message: L('Hast du (2,5) und (5,2) als ein Ergebnis gezählt? Die Würfel sind unterscheidbar.', 'Did you count (2,5) and (5,2) as one outcome? The dice can be told apart.') }
        ],
        explain: L(T`<p>\(6 \cdot 6 = 36\) – dasselbe Prinzip wie bei den Münzen.</p>`, T`<p>\(6 \cdot 6 = 36\) – the same principle as with the coins.</p>`)
      },
      {
        type: 'select',
        body: L('<p>Hier sind alle 36 Ergebnisse: Zeile = roter Würfel, Spalte = blauer Würfel. Markiere alle, bei denen die <strong>Augensumme 7</strong> ist.</p>',
          '<p>Here are all 36 outcomes: row = red die, column = blue die. Mark all where the <strong>sum is 7</strong>.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => r + c === 7,
        hint: L('Beginne bei rot 1: Welcher blaue Wert ergibt 7?', 'Start with red 1: which blue value gives 7?'),
        explain: L(T`<p>Sechs Ergebnisse: \((1,6), (2,5), (3,4), (4,3), (5,2), (6,1)\) – eine Diagonale im Gitter.</p>`,
          T`<p>Six outcomes: \((1,6), (2,5), (3,4), (4,3), (5,2), (6,1)\) – a diagonal in the grid.</p>`)
      },
      {
        type: 'info',
        title: L('Ereignisse', 'Events'),
        body: L(T`<p>Eine Menge von Ergebnissen heißt <strong>Ereignis</strong>. Du hast gerade das Ereignis „Augensumme 7“ markiert:</p>\[\begin{aligned} A = \{&(1,6), (2,5), (3,4), \\ &(4,3), (5,2), (6,1)\}. \end{aligned}\]<p>Ein Ereignis <em>tritt ein</em>, wenn das Ergebnis des Wurfs in dieser Menge liegt.</p>`,
          T`<p>A set of outcomes is called an <strong>event</strong>. You have just marked the event “sum is 7”:</p>\[\begin{aligned} A = \{&(1,6), (2,5), (3,4), \\ &(4,3), (5,2), (6,1)\}. \end{aligned}\]<p>An event <em>occurs</em> if the outcome of the roll lies in this set.</p>`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'pair', highlight: (r, c) => r + c === 7 })
      },
      {
        type: 'choice',
        given: L(T`Die Augensumme 7 entsteht bei den sechs Paaren \((1,6)\), \((2,5)\), \((3,4)\), \((4,3)\), \((5,2)\) und \((6,1)\).`,
          T`The sum 7 arises from the six pairs \((1,6)\), \((2,5)\), \((3,4)\), \((4,3)\), \((5,2)\) and \((6,1)\).`),
        body: L('<p>Bei fairen Würfeln sind alle 36 Ergebnisse gleich wahrscheinlich. Wie wahrscheinlich ist dann die Augensumme 7?</p>',
          '<p>With fair dice, all 36 outcomes are equally likely. So how likely is a sum of 7?</p>'),
        options: [
          { value: 'right', label: T`\(\tfrac{6}{36} = \tfrac16\)` },
          { value: 'eleven', label: T`\(\tfrac{1}{11}\)`, why: L('Das zählt Summen statt Ergebnisse – dazu gleich mehr.', 'That counts sums instead of outcomes – more on that shortly.') },
          { value: 'seven', label: T`\(\tfrac{7}{36}\)`, why: L('Zähle noch einmal die markierten Felder.', 'Count the marked cells again.') }
        ],
        answer: 'right',
        explain: L(T`<p><strong>Laplace-Regel:</strong> Sind alle Ergebnisse gleich wahrscheinlich, dann gilt</p>\[P(A) = \frac{\text{Anzahl der Ergebnisse in } A}{\text{Anzahl aller Ergebnisse}}.\]<p>Hier: \(\tfrac{6}{36} = \tfrac16\).</p>`,
          T`<p><strong>Laplace rule:</strong> if all outcomes are equally likely, then</p>\[P(A) = \frac{\text{number of outcomes in } A}{\text{number of all outcomes}}.\]<p>Here: \(\tfrac{6}{36} = \tfrac16\).</p>`)
      },
      {
        type: 'select',
        body: L('<p>Markiere das Ereignis <strong>Pasch</strong>: Beide Würfel zeigen dieselbe Zahl.</p>', '<p>Mark the event <strong>doubles</strong>: both dice show the same number.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => r === c,
        explain: L('Sechs Felder auf der Diagonale von links oben nach rechts unten.', 'Six cells on the diagonal from top left to bottom right.')
      },
      {
        type: 'number',
        given: L('Zwei faire Würfel (rot und blau) mit 36 gleich wahrscheinlichen Ergebnissen (rot, blau); Pasch heißt: Beide Würfel zeigen dieselbe Zahl.',
          'Two fair dice (red and blue) with 36 equally likely outcomes (red, blue); doubles means: both dice show the same number.'),
        body: L('<p>Wie wahrscheinlich ist ein Pasch?</p>', '<p>How likely are doubles?</p>'),
        answer: 6 / 36,
        answerText: L('6/36 = 1/6 ≈ 0,167', '6/36 = 1/6 ≈ 0.167'),
        hint: L('Laplace-Regel: günstige Ergebnisse geteilt durch alle Ergebnisse.', 'Laplace rule: favourable outcomes divided by all outcomes.'),
        mistakes: [{ value: 1 / 36, message: L('Das ist die Wahrscheinlichkeit für einen bestimmten Pasch, etwa (6,6). Es gibt sechs Päsche.', 'That is the probability of one particular double, such as (6,6). There are six doubles.') }],
        explain: T`<p>\(\tfrac{6}{36} = \tfrac16\).</p>`
      },
      {
        type: 'choice',
        body: L(T`<p>Ein Freund argumentiert: „Die Augensumme kann 2, 3, …, 12 sein – das sind 11 Möglichkeiten. Also ist zum Beispiel \(P(\text{Summe } 2) = \tfrac{1}{11}\).“ Stimmt das?</p>`,
          T`<p>A friend argues: “The sum can be 2, 3, …, 12 – that’s 11 possibilities. So, for example, \(P(\text{sum } 2) = \tfrac{1}{11}\).” Is that right?</p>`),
        options: [
          { value: 'yes', label: L('Ja', 'Yes'), why: L('Summe 2 entsteht nur aus (1,1), Summe 7 aus sechs Ergebnissen – die Summen sind nicht gleich wahrscheinlich.', 'A sum of 2 arises only from (1,1), a sum of 7 from six outcomes – the sums are not equally likely.') },
          { value: 'no', label: L('Nein – die Summen sind nicht gleich wahrscheinlich', 'No – the sums are not equally likely') }
        ],
        answer: 'no',
        explain: L(T`<p>Die Laplace-Regel braucht <strong>gleich wahrscheinliche</strong> Ergebnisse. Die 36 Paare sind es, die 11 Summen nicht: \(P(\text{Summe } 2) = \tfrac{1}{36}\).</p>`,
          T`<p>The Laplace rule needs <strong>equally likely</strong> outcomes. The 36 pairs are, the 11 sums are not: \(P(\text{sum } 2) = \tfrac{1}{36}\).</p>`)
      },
      {
        type: 'info',
        body: L('<p>So verteilen sich die 36 Ergebnisse auf die Summen. Die 7 ist am häufigsten, die 2 und die 12 am seltensten.</p>',
          '<p>This is how the 36 outcomes spread over the sums. 7 is the most frequent, 2 and 12 the rarest.</p>'),
        widget: (el) => W.sumBars(el, { highlight: 7 })
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Wie wahrscheinlich ist eine Augensumme von <strong>mindestens 10</strong>?</p>', '<p>How likely is a sum of <strong>at least 10</strong>?</p>'),
        widget: plainGrid,
        answer: 6 / 36,
        answerText: L('6/36 = 1/6 ≈ 0,167', '6/36 = 1/6 ≈ 0.167'),
        explain: L(T`<p>Summe 10: drei Felder, Summe 11: zwei, Summe 12: eines. Zusammen \(\tfrac{6}{36} = \tfrac16\).</p>`,
          T`<p>Sum 10: three cells, sum 11: two, sum 12: one. Together \(\tfrac{6}{36} = \tfrac16\).</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Wie wahrscheinlich ist die Augensumme <strong>4</strong>?</p>', '<p>How likely is a sum of <strong>4</strong>?</p>'),
        widget: plainGrid,
        answer: 3 / 36,
        answerText: L('3/36 = 1/12 ≈ 0,083', '3/36 = 1/12 ≈ 0.083'),
        mistakes: [{ value: 2 / 36, message: L('Vergiss (2,2) nicht – und (1,3) und (3,1) sind verschiedene Ergebnisse.', 'Don’t forget (2,2) – and (1,3) and (3,1) are different outcomes.') }],
        explain: T`<p>\((1,3), (2,2), (3,1)\): \(\tfrac{3}{36} = \tfrac{1}{12}\).</p>`
      }
    ]
  });

  // ---------- Lesson 3 ----------

  const SIX_TRUTH = 1 - Math.pow(5 / 6, 4);

  SL.registerCardLesson({
    id: 'w1-gegenereignis',
    area: AREA,
    level: 1,
    order: 3,
    title: L('Das Gegenereignis', 'The complement'),
    minutes: 10,
    cards: [
      {
        type: 'estimate',
        body: L('<p>Du wirfst einen Würfel viermal. Wie wahrscheinlich ist es, dass dabei <strong>mindestens einmal</strong> eine 6 fällt? Schätze.</p>',
          '<p>You roll a die four times. How likely is it that a 6 comes up <strong>at least once</strong>? Estimate.</p>'),
        slider: { label: L('Deine Schätzung', 'Your estimate'), min: 0, max: 100, step: 1, value: 50, format: (v) => v + L(' %', '%') },
        feedback(v) {
          const tip = Math.abs(v - 67) <= 3
            ? L(' Falls du 4 · 1/6 ≈ 67 % gerechnet hast: Wir prüfen gleich, ob das stimmt.', ' If you calculated 4 · 1/6 ≈ 67%: we’ll check shortly whether that holds.')
            : '';
          return L('Deine Schätzung: <strong>' + v + ' %</strong>. Merk sie dir – am Ende der Lektion rechnest du die genaue Antwort aus.',
            'Your estimate: <strong>' + v + '%</strong>. Remember it – by the end of the lesson you’ll work out the exact answer.') + tip;
        }
      },
      {
        type: 'select',
        body: L('<p>Zuerst mit zwei Würfen (rot und blau). Markiere alle Ergebnisse mit <strong>mindestens einer 6</strong>.</p>',
          '<p>First with two rolls (red and blue). Mark all outcomes with <strong>at least one 6</strong>.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => r === 6 || c === 6,
        hint: L('„Mindestens eine 6“: Rot zeigt 6, Blau zeigt 6 – oder beide.', '“At least one 6”: red shows 6, blue shows 6 – or both.'),
        explain: L('Elf Felder: die letzte Zeile und die letzte Spalte. Das Feld (6,6) gehört zu beiden, zählt aber nur einmal.',
          'Eleven cells: the last row and the last column. The cell (6,6) belongs to both but counts only once.')
      },
      {
        type: 'number',
        body: L('<p>Wie viele der 36 Ergebnisse enthalten <strong>keine einzige</strong> 6?</p>', '<p>How many of the 36 outcomes contain <strong>no 6 at all</strong>?</p>'),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'pair', highlight: (r, c) => r === 6 || c === 6 }),
        answer: 25,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Ohne 6 zeigen beide Würfel 1 bis 5.', 'Without a 6, both dice show 1 to 5.'),
        mistakes: [
          { value: 11, message: L('Das ist die Anzahl mit mindestens einer 6. Gefragt sind die übrigen Felder.', 'That is the number with at least one 6. The question asks for the remaining cells.') },
          { value: 30, message: L('36 − 6 zieht nur eine Zeile ab. Es fehlen aber Zeile und Spalte.', '36 − 6 only removes one row – but both a row and a column have to go.') }
        ],
        explain: L(T`<p>\(5 \cdot 5 = 25\) Felder – das Quadrat oben links. Zusammen mit den 11 Feldern mit einer 6 sind es alle 36.</p>`,
          T`<p>\(5 \cdot 5 = 25\) cells – the square at the top left. Together with the 11 cells containing a 6, that makes all 36.</p>`)
      },
      {
        type: 'info',
        title: L('Das Gegenereignis', 'The complement'),
        body: L(T`<p>„Keine 6“ ist das genaue Gegenteil von „mindestens eine 6“: Jedes Ergebnis liegt in genau einem der beiden Ereignisse.</p><p>Zu einem Ereignis \(A\) heißt dieses Gegenteil <strong>Gegenereignis</strong> \(\bar A\), gelesen „nicht A“. Weil beide zusammen alles abdecken, gilt</p>\[P(\bar A) = 1 - P(A).\]`,
          T`<p>“No 6” is the exact opposite of “at least one 6”: every outcome lies in exactly one of the two events.</p><p>For an event \(A\) this opposite is called the <strong>complement</strong> \(\bar A\), read “not A”. Because the two together cover everything,</p>\[P(\bar A) = 1 - P(A).\]`),
        widget: (el) => W.diceGrid(el, { mode: 'show', label: 'none', classFor: (r, c) => (r === 6 || c === 6 ? 'is-a' : 'is-b') })
      },
      {
        type: 'number',
        given: L('Ein fairer Würfel wird zweimal geworfen (rot und blau): 36 gleich wahrscheinliche Ergebnisse, davon 25 ohne 6.', 'A fair die is rolled twice (red and blue): 36 equally likely outcomes, 25 of them without a 6.'),
        body: L('<p>Wie wahrscheinlich ist also <strong>mindestens eine 6</strong> bei zwei Würfen?</p>', '<p>So how likely is <strong>at least one 6</strong> with two rolls?</p>'),
        answer: 11 / 36,
        answerText: L('11/36 ≈ 0,306', '11/36 ≈ 0.306'),
        hint: L(T`Über das Gegenereignis: \(1 - P(\text{keine 6})\).`, T`Via the complement: \(1 - P(\text{no 6})\).`),
        mistakes: [
          { value: 2 / 6, message: L('1/6 + 1/6 zählt das Ergebnis (6,6) doppelt.', '1/6 + 1/6 counts the outcome (6,6) twice.') },
          { value: 25 / 36, message: L('Das ist die Wahrscheinlichkeit für keine 6.', 'That is the probability of no 6.') }
        ],
        scaffold: {
          body: L('<p>Wie wahrscheinlich ist „keine 6“?</p>', '<p>How likely is “no 6”?</p>'),
          options: [{ value: 'a', label: '25/36' }, { value: 'b', label: '11/36' }, { value: 'c', label: '5/6' }],
          answer: 'a',
          explain: L('Genau: 25 von 36 Ergebnissen.', 'Exactly: 25 of 36 outcomes.')
        },
        explain: L(T`<p>\(1 - \tfrac{25}{36} = \tfrac{11}{36} \approx 0{,}306\) – und das passt zu den 11 markierten Feldern.</p>`,
          T`<p>\(1 - \tfrac{25}{36} = \tfrac{11}{36} \approx 0.306\) – which matches the 11 marked cells.</p>`)
      },
      {
        type: 'choice',
        given: L('Ein Würfel zeigt bei jedem Wurf eine der Augenzahlen 1 bis 6; bei zwei Würfen gibt es 36 Ergebnisse.', 'Each roll of a die shows one of the numbers 1 to 6; with two rolls there are 36 outcomes.'),
        body: L('<p>Jetzt <strong>drei</strong> Würfe. Wie viele Ergebnisse gibt es?</p>', '<p>Now <strong>three</strong> rolls. How many outcomes are there?</p>'),
        options: [
          { value: 18, label: '18', why: L('6 + 6 + 6 addiert – aber die Würfe kombinieren sich.', '6 + 6 + 6 adds them up – but the rolls combine.') },
          { value: 108, label: '108', why: L('Für jedes der 36 Paare der ersten beiden Würfe gibt es nicht 3, sondern 6 Möglichkeiten für den dritten.', 'For each of the 36 pairs from the first two rolls there are not 3 but 6 possibilities for the third.') },
          { value: 216, label: '216' }
        ],
        answer: 216,
        layout: 'grid',
        explain: L(T`<p>Für jedes der 36 Paare der ersten beiden Würfe gibt es 6 Möglichkeiten für den dritten: \(36 \cdot 6 = 6^3 = 216\). Dasselbe Prinzip wie bei den Münzen.</p>`,
          T`<p>For each of the 36 pairs from the first two rolls there are 6 possibilities for the third: \(36 \cdot 6 = 6^3 = 216\). The same principle as with the coins.</p>`)
      },
      {
        type: 'number',
        given: L('Ein Würfel (Augenzahlen 1 bis 6) wird dreimal geworfen; bei zwei Würfen hatten 25 der 36 Ergebnisse keine 6.', 'A die (numbers 1 to 6) is rolled three times; with two rolls, 25 of the 36 outcomes had no 6.'),
        body: L('<p>Wie viele der 216 Ergebnisse enthalten <strong>keine</strong> 6?</p>', '<p>How many of the 216 outcomes contain <strong>no</strong> 6?</p>'),
        answer: 125,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Jeder der drei Würfe hat 5 Möglichkeiten ohne 6.', 'Each of the three rolls has 5 possibilities without a 6.'),
        mistakes: [{ value: 15, message: L('Die Möglichkeiten kombinieren sich: 5 · 5 · 5, nicht 5 + 5 + 5.', 'The possibilities combine: 5 · 5 · 5, not 5 + 5 + 5.') }],
        scaffold: {
          body: L(T`<p>Bei zwei Würfen waren es \(5 \cdot 5 = 25\). Was kommt beim dritten Wurf dazu?</p>`, T`<p>With two rolls it was \(5 \cdot 5 = 25\). What does the third roll add?</p>`),
          options: [{ value: 'times5', label: T`\(\cdot\, 5\)` }, { value: 'plus5', label: T`\(+\, 5\)` }, { value: 'times6', label: T`\(\cdot\, 6\)` }],
          answer: 'times5',
          explain: L('Für jede der 25 Möglichkeiten hat der dritte Wurf 5 Möglichkeiten ohne 6.', 'For each of the 25 possibilities the third roll has 5 possibilities without a 6.')
        },
        explain: T`<p>\(5 \cdot 5 \cdot 5 = 5^3 = 125\).</p>`
      },
      {
        type: 'number',
        given: L('Ein fairer Würfel wird dreimal geworfen: 216 gleich wahrscheinliche Ergebnisse, davon 125 ohne 6.', 'A fair die is rolled three times: 216 equally likely outcomes, 125 of them without a 6.'),
        body: L('<p>Wie wahrscheinlich ist <strong>mindestens eine 6</strong> bei drei Würfen?</p>', '<p>How likely is <strong>at least one 6</strong> with three rolls?</p>'),
        answer: 91 / 216,
        answerText: L('1 − 125/216 = 91/216 ≈ 0,421', '1 − 125/216 = 91/216 ≈ 0.421'),
        hint: L('Gegenereignis: 125 der 216 Ergebnisse haben keine 6.', 'Complement: 125 of the 216 outcomes have no 6.'),
        mistakes: [
          { value: 0.5, message: L('3 · 1/6 zählt Ergebnisse mit mehreren Sechsen mehrfach.', '3 · 1/6 counts outcomes with several sixes more than once.') },
          { value: 125 / 216, message: L('Das ist die Wahrscheinlichkeit für keine 6.', 'That is the probability of no 6.') }
        ],
        explain: L(T`<p>\(1 - \tfrac{125}{216} = \tfrac{91}{216} \approx 0{,}421\).</p>`, T`<p>\(1 - \tfrac{125}{216} = \tfrac{91}{216} \approx 0.421\).</p>`)
      },
      {
        type: 'number',
        given: L('Ein fairer Würfel wird viermal geworfen; alle Ergebnisse sind gleich wahrscheinlich; betrachtet wird das Ereignis „mindestens eine 6“.',
          'A fair die is rolled four times; all outcomes are equally likely; the event in question is “at least one 6”.'),
        body: L(T`<p>Und bei <strong>vier</strong> Würfen? Es gibt \(6^4 = 1296\) Ergebnisse, davon \(5^4 = 625\) ohne 6.</p>`,
          T`<p>And with <strong>four</strong> rolls? There are \(6^4 = 1296\) outcomes, \(5^4 = 625\) of them without a 6.</p>`),
        answer: SIX_TRUTH,
        answerText: L('1 − 625/1296 ≈ 0,518', '1 − 625/1296 ≈ 0.518'),
        mistakes: [
          { value: 4 / 6, message: L('4 · 1/6 ≈ 67 % ist zu hoch: Ergebnisse mit zwei oder mehr Sechsen würden mehrfach gezählt.', '4 · 1/6 ≈ 67% is too high: outcomes with two or more sixes would be counted more than once.') },
          { value: 625 / 1296, message: L('Das ist die Wahrscheinlichkeit für keine 6.', 'That is the probability of no 6.') }
        ],
        explain: L(T`<p>\(1 - \tfrac{625}{1296} \approx 0{,}518\) – knapp über 50 %. Vergleiche mit deiner Schätzung vom Anfang.</p><p>Auf genau diese Wette setzte im 17. Jahrhundert der Chevalier de Méré – und gewann auf Dauer.</p>`,
          T`<p>\(1 - \tfrac{625}{1296} \approx 0.518\) – just over 50%. Compare with your estimate from the start.</p><p>In the 17th century the Chevalier de Méré bet on exactly this – and won in the long run.</p>`)
      },
      {
        type: 'sim',
        body: L('<p>Prüfe es: Simuliere mindestens 500 Runden zu je vier Würfen. Der Strich in der Leiste markiert den berechneten Wert.</p>',
          '<p>Check it: simulate at least 500 rounds of four rolls each. The line in the bar marks the calculated value.</p>'),
        widget: (el, api) => W.repeatTrials(el, api, {
          target: 500,
          theory: SIX_TRUTH,
          label: L('mindestens eine 6', 'at least one 6'),
          missLabel: L('keine 6', 'no 6'),
          trial(rng) {
            const faces = [rng.int(1, 6), rng.int(1, 6), rng.int(1, 6), rng.int(1, 6)];
            return { hit: faces.includes(6), view: W.dice(faces, faces.map((f) => (f === 6 ? 'die-hit' : ''))) };
          }
        }),
        explain: L('Der Anteil landet bei etwa 52 % – wie berechnet.', 'The share lands at about 52% – as calculated.')
      },
      {
        type: 'choice',
        body: L('<p>Bei drei Würfen waren es 42 %, bei vier 52 %. Ab wie vielen Würfen ist „mindestens eine 6“ also wahrscheinlicher als „keine 6“?</p>',
          '<p>With three rolls it was 42%, with four 52%. From how many rolls on is “at least one 6” more likely than “no 6”?</p>'),
        options: [
          { value: 3, label: '3', why: L('Bei drei Würfen sind es erst 42 % – also weniger als die Hälfte.', 'With three rolls it is only 42% – less than half.') },
          { value: 4, label: '4' },
          { value: 6, label: '6', why: L('Bei sechs Würfen ist es erst recht wahrscheinlicher – aber schon vorher liegt es über 50 %.', 'With six rolls it is even more likely – but it is above 50% before that.') }
        ],
        answer: 4,
        layout: 'grid',
        explain: L(T`<p>Ab vier Würfen. Mit jedem weiteren Wurf wird „keine 6“ unwahrscheinlicher: \(\tfrac{5^n}{6^n}\) schrumpft mit jedem Wurf um den Faktor \(\tfrac56\).</p>`,
          T`<p>From four rolls on. With every further roll “no 6” becomes less likely: \(\tfrac{5^n}{6^n}\) shrinks by a factor of \(\tfrac56\) with each roll.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L('<p>Eine Münze wird dreimal geworfen. Wie wahrscheinlich ist <strong>mindestens einmal Kopf</strong>?</p>', '<p>A coin is tossed three times. How likely is <strong>at least one head</strong>?</p>'),
        answer: 7 / 8,
        answerText: L('7/8 = 0,875', '7/8 = 0.875'),
        mistakes: [
          { value: 1 / 8, message: L('Das ist die Wahrscheinlichkeit für dreimal Zahl – das Gegenereignis.', 'That is the probability of three tails – the complement.') },
          { value: 3 / 2, message: L('Eine Wahrscheinlichkeit ist nie größer als 1. Rechne über das Gegenereignis.', 'A probability is never greater than 1. Work via the complement.') }
        ],
        explain: L(T`<p>Gegenereignis „dreimal Zahl“: \(\tfrac18\). Also \(1 - \tfrac18 = \tfrac78\).</p><p>Dieses Muster – „mindestens einmal“ über „keinmal“ – brauchst du später ständig, etwa für \(P(\text{mindestens ein Fill}) = 1 - P(\text{kein Fill})\).</p>`,
          T`<p>Complement “three tails”: \(\tfrac18\). So \(1 - \tfrac18 = \tfrac78\).</p><p>You’ll need this pattern – “at least once” via “never” – all the time later, for example for \(P(\text{at least one fill}) = 1 - P(\text{no fill})\).</p>`)
      }
    ]
  });

  // ---------- Lesson 4 ----------

  const isA = (r) => r % 2 === 0;
  const isB = (r, c) => r + c >= 10;
  // The two events, restated on cards that build on them.
  const AB_GIVEN = L('Zwei Würfel, rot (Zeile) und blau (Spalte); A: „Der rote Würfel zeigt eine gerade Zahl“; B: „Die Augensumme ist mindestens 10“.',
    'Two dice, red (row) and blue (column); A: “The red die shows an even number”; B: “The sum is at least 10”.');

  SL.registerCardLesson({
    id: 'w1-und-oder',
    area: AREA,
    level: 1,
    order: 4,
    title: L('Und, oder: Schnitt und Vereinigung', 'And, or: intersection and union'),
    minutes: 10,
    cards: [
      {
        type: 'select',
        body: L('<p>Ereignis A: „Der <span class="dg-red">rote</span> Würfel zeigt eine gerade Zahl.“ Markiere A.</p>', '<p>Event A: “The <span class="dg-red">red</span> die shows an even number.” Mark A.</p>'),
        cellLabel: 'pair',
        answer: (r) => isA(r),
        hint: L('Der rote Würfel bestimmt die Zeile.', 'The red die determines the row.'),
        explain: L('18 Felder: die Zeilen 2, 4 und 6.', '18 cells: rows 2, 4 and 6.')
      },
      {
        type: 'select',
        body: L('<p>Ereignis B: „Die Augensumme ist mindestens 10.“ Markiere B.</p>', '<p>Event B: “The sum is at least 10.” Mark B.</p>'),
        cellLabel: 'pair',
        answer: isB,
        explain: L('Sechs Felder in der Ecke unten rechts.', 'Six cells in the bottom-right corner.')
      },
      {
        type: 'select',
        given: AB_GIVEN,
        body: L('<p>Markiere jetzt alle Ergebnisse, die zu A <strong>und</strong> zu B gehören.</p>', '<p>Now mark all outcomes that belong to A <strong>and</strong> to B.</p>'),
        cellLabel: 'pair',
        answer: (r, c) => isA(r) && isB(r, c),
        hint: L('Ein Feld muss in einer geraden Zeile liegen und eine Summe von mindestens 10 haben.', 'A cell must be in an even row and have a sum of at least 10.'),
        explain: L(T`<p>Vier Felder: \((4,6), (6,4), (6,5), (6,6)\). Diese Menge heißt <strong>Schnitt</strong> \(A \cap B\), gelesen „A und B“.</p>`,
          T`<p>Four cells: \((4,6), (6,4), (6,5), (6,6)\). This set is called the <strong>intersection</strong> \(A \cap B\), read “A and B”.</p>`)
      },
      {
        type: 'number',
        given: AB_GIVEN,
        body: L('<p>Wie viele Ergebnisse gehören zu A <strong>oder</strong> zu B – also zu mindestens einem der beiden, beide eingeschlossen?</p><p class="small"><span class="legend-chip is-a">nur A</span> <span class="legend-chip is-b">nur B</span> <span class="legend-chip is-both">A und B</span></p>',
          '<p>How many outcomes belong to A <strong>or</strong> to B – that is, to at least one of the two, both included?</p><p class="small"><span class="legend-chip is-a">only A</span> <span class="legend-chip is-b">only B</span> <span class="legend-chip is-both">A and B</span></p>'),
        widget: (el) => W.diceGrid(el, {
          mode: 'show',
          label: 'none',
          classFor: (r, c) => (isA(r) && isB(r, c) ? 'is-both' : isA(r) ? 'is-a' : isB(r, c) ? 'is-b' : '')
        }),
        answer: 20,
        tol: { abs: 0.01 },
        percentHint: false,
        mistakes: [
          { value: 24, message: L('Die vier Felder, die zu A und B gehören, hast du doppelt gezählt.', 'You counted the four cells that belong to both A and B twice.') },
          { value: 16, message: L('„Oder“ schließt die Felder ein, die zu beiden gehören.', '“Or” includes the cells that belong to both.') }
        ],
        explain: L(T`<p>\(18 + 6 - 4 = 20\). Diese Menge heißt <strong>Vereinigung</strong> \(A \cup B\), gelesen „A oder B“. „Oder“ heißt in der Mathematik immer: mindestens eines, beide eingeschlossen.</p>`,
          T`<p>\(18 + 6 - 4 = 20\). This set is called the <strong>union</strong> \(A \cup B\), read “A or B”. In mathematics “or” always means: at least one, both included.</p>`)
      },
      {
        type: 'choice',
        given: AB_GIVEN,
        body: L(T`<p>A hat 18 Felder, B hat 6. Warum hat \(A \cup B\) nicht \(18 + 6 = 24\) Felder?</p>`, T`<p>A has 18 cells, B has 6. Why does \(A \cup B\) not have \(18 + 6 = 24\) cells?</p>`),
        options: [
          { value: 'double', label: L(T`Weil die 4 Felder von \(A \cap B\) sonst doppelt gezählt würden`, T`Because the 4 cells of \(A \cap B\) would otherwise be counted twice`) },
          { value: 'smaller', label: L('Weil B kleiner ist als A', 'Because B is smaller than A'), why: L('Die Größe spielt keine Rolle – entscheidend ist die Überlappung.', 'Size doesn’t matter – what matters is the overlap.') },
          { value: 'exclude', label: L('„Oder“ schließt die gemeinsamen Felder aus', '“Or” excludes the shared cells'), why: L('Nein – „oder“ schließt sie ein. Sie dürfen nur nicht doppelt gezählt werden.', 'No – “or” includes them. They just must not be counted twice.') }
        ],
        answer: 'double',
        explain: L('Die gemeinsamen Felder stecken in den 18 und in den 6. Einmal zählen reicht.', 'The shared cells are inside the 18 and inside the 6. Counting them once is enough.')
      },
      {
        type: 'info',
        title: L('Der Additionssatz', 'The addition rule'),
        body: L(T`<p>Dasselbe als Bild: Die Kreise sind A und B, die Überlappung ist \(A \cap B\). Wer A und B addiert, zählt die Überlappung doppelt – also zieht man sie einmal ab:</p>\[P(A \cup B) = P(A) + P(B) - P(A \cap B).\]<p>Für die Würfel: \(\tfrac{18}{36} + \tfrac{6}{36} - \tfrac{4}{36} = \tfrac{20}{36}\).</p>`,
          T`<p>The same as a picture: the circles are A and B, the overlap is \(A \cap B\). Adding A and B counts the overlap twice – so you subtract it once:</p>\[P(A \cup B) = P(A) + P(B) - P(A \cap B).\]<p>For the dice: \(\tfrac{18}{36} + \tfrac{6}{36} - \tfrac{4}{36} = \tfrac{20}{36}\).</p>`),
        widget: (el) => {
          const row = h('div', { class: 'venn-row' });
          el.appendChild(row);
          W.venn(row, { shade: 'AandB', caption: L(T`Schnitt \(A \cap B\)`, T`Intersection \(A \cap B\)`) });
          W.venn(row, { shade: 'AorB', caption: L(T`Vereinigung \(A \cup B\)`, T`Union \(A \cup B\)`) });
        }
      },
      {
        type: 'number',
        body: L('<p>Von 100 beobachteten Marktorders sind 40 Käufe und 30 groß; 12 davon sind große Käufe. Du ziehst eine der 100 Orders zufällig. Wie wahrscheinlich ist sie ein Kauf <strong>oder</strong> groß?</p>',
          '<p>Of 100 observed market orders, 40 are buys and 30 are large; 12 of them are large buys. You draw one of the 100 orders at random. How likely is it to be a buy <strong>or</strong> large?</p>'),
        answer: 0.58,
        mistakes: [
          { value: 0.7, message: L('Die 12 großen Käufe stecken in den 40 Käufen und in den 30 großen Orders – sie wurden doppelt gezählt.', 'The 12 large buys are inside the 40 buys and inside the 30 large orders – they were counted twice.') },
          { value: 0.12, message: L('Das ist die Wahrscheinlichkeit für „Kauf und groß“.', 'That is the probability of “buy and large”.') }
        ],
        scaffold: {
          body: L('<p>Wie viele Orders zählst du doppelt, wenn du 40 + 30 rechnest?</p>', '<p>How many orders do you count twice when you calculate 40 + 30?</p>'),
          options: [{ value: 12, label: '12' }, { value: 30, label: '30' }, { value: 0, label: L('keine', 'none') }],
          answer: 12,
          explain: L('Die 12 großen Käufe.', 'The 12 large buys.')
        },
        explain: L(T`<p>\(0{,}40 + 0{,}30 - 0{,}12 = 0{,}58\).</p>`, T`<p>\(0.40 + 0.30 - 0.12 = 0.58\).</p>`)
      },
      {
        type: 'choice',
        body: L('<p>Zwei Ereignisse heißen <strong>disjunkt</strong>, wenn sie nie gleichzeitig eintreten – ihr Schnitt ist leer. Welches Paar ist disjunkt (ein Würfelwurf)?</p>',
          '<p>Two events are called <strong>disjoint</strong> if they never occur together – their intersection is empty. Which pair is disjoint (one roll of a die)?</p>'),
        options: [
          { value: 'odd', label: L('„gerade“ und „ungerade“', '“even” and “odd”') },
          { value: 'gt3', label: L('„gerade“ und „größer als 3“', '“even” and “greater than 3”'), why: L('4 und 6 sind gerade und größer als 3 – beide können gleichzeitig eintreten.', '4 and 6 are even and greater than 3 – both can occur together.') },
          { value: 'six', label: L('„eine 6“ und „gerade“', '“a 6” and “even”'), why: L('Die 6 ist gerade – beide können gleichzeitig eintreten.', 'A 6 is even – both can occur together.') }
        ],
        answer: 'odd',
        explain: L(T`<p>Bei disjunkten Ereignissen ist \(P(A \cap B) = 0\), und der Additionssatz wird einfach zu \(P(A \cup B) = P(A) + P(B)\).</p><p>Achtung: Disjunkt heißt nicht „unabhängig“ – was Unabhängigkeit genau bedeutet, klärt Level 2.</p>`,
          T`<p>For disjoint events \(P(A \cap B) = 0\), and the addition rule simply becomes \(P(A \cup B) = P(A) + P(B)\).</p><p>Careful: disjoint does not mean “independent” – what independence means exactly is the subject of level 2.</p>`)
      },
      {
        type: 'number',
        noHelp: true,
        body: L(T`<p>\(P(A) = 0{,}5\), \(P(B) = 0{,}3\) und \(P(A \cap B) = 0{,}1\). Wie groß ist \(P(A \cup B)\)?</p>`,
          T`<p>\(P(A) = 0.5\), \(P(B) = 0.3\) and \(P(A \cap B) = 0.1\). What is \(P(A \cup B)\)?</p>`),
        answer: 0.7,
        mistakes: [{ value: 0.8, message: L('Der Schnitt muss einmal abgezogen werden.', 'The intersection has to be subtracted once.') }],
        explain: L(T`<p>\(0{,}5 + 0{,}3 - 0{,}1 = 0{,}7\).</p>`, T`<p>\(0.5 + 0.3 - 0.1 = 0.7\).</p>`)
      },
      {
        type: 'number',
        given: L(T`Zuvor berechnet: \(P(A \cup B) = 0{,}7\).`, T`Computed before: \(P(A \cup B) = 0.7\).`),
        noHelp: true,
        body: L('<p>Mit denselben Zahlen: Wie wahrscheinlich ist „<strong>weder A noch B</strong>“?</p>', '<p>Same numbers: how likely is “<strong>neither A nor B</strong>”?</p>'),
        answer: 0.3,
        mistakes: [
          { value: 0.7, message: L('Das ist P(A oder B). Gefragt ist das Gegenteil.', 'That is P(A or B). The question asks for the opposite.') },
          { value: 0.2, message: L('Das ist 1 − P(A) − P(B) – dabei fehlt der Schnitt.', 'That is 1 − P(A) − P(B) – it leaves out the intersection.') }
        ],
        explain: L(T`<p>„Weder A noch B“ ist das Gegenereignis von „A oder B“: \(1 - 0{,}7 = 0{,}3\).</p>`,
          T`<p>“Neither A nor B” is the complement of “A or B”: \(1 - 0.7 = 0.3\).</p>`)
      }
    ]
  });

  // ---------- Lesson 5 ----------

  const table = (extra) => (el) => W.twoWayTable(el, Object.assign({}, ORDERS, extra));
  // The random draw, restated on every card that asks for a probability.
  const DRAW = L('Eine der 200 Orders aus der Tabelle wird zufällig gezogen, jede mit derselben Wahrscheinlichkeit.', 'One of the 200 orders in the table is drawn at random, each with the same probability.');

  SL.registerCardLesson({
    id: 'w1-orderbuch',
    area: AREA,
    level: 1,
    order: 5,
    title: L('Wahrscheinlichkeiten im Orderbuch', 'Probabilities in the order book'),
    minutes: 10,
    cards: [
      {
        type: 'choice',
        body: L('<p>Du hast 200 Marktorders beobachtet und nach Richtung (Kauf oder Verkauf) und Größe sortiert. Was bedeutet die Zahl <strong>30</strong>?</p>',
          '<p>You observed 200 market orders and sorted them by direction (buy or sell) and size. What does the number <strong>30</strong> mean?</p>'),
        widget: table({ totals: false, highlight: { cell: [0, 1] } }),
        options: [
          { value: 'cell', label: L('30 Orders waren große Käufe', '30 orders were large buys') },
          { value: 'row', label: L('30 Orders waren Käufe', '30 orders were buys'), why: L('Käufe gibt es auch unter den kleinen Orders. Die Zelle zählt nur Orders, die beides sind.', 'There are buys among the small orders too. The cell counts only orders that are both.') },
          { value: 'pct', label: L('30 % aller Orders waren groß', '30% of all orders were large'), why: L('Die Tabelle enthält Anzahlen, keine Prozente – und die Zelle gehört zur Zeile „Kauf“.', 'The table holds counts, not percentages – and the cell belongs to the “Buy” row.') }
        ],
        answer: 'cell',
        explain: L('Jede Zelle zählt die Orders, die beide Merkmale haben: Zeile „Kauf“ und Spalte „groß“.', 'Each cell counts the orders that have both features: row “Buy” and column “large”.')
      },
      {
        type: 'number',
        body: L('<p>Wie viele der 200 Orders waren <strong>Käufe</strong>?</p>', '<p>How many of the 200 orders were <strong>buys</strong>?</p>'),
        widget: table({ totals: false }),
        answer: 100,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Addiere die Zeile „Kauf“.', 'Add up the “Buy” row.'),
        explain: '70 + 30 = 100.'
      },
      {
        type: 'number',
        body: L('<p>Wie viele waren <strong>groß</strong>?</p>', '<p>How many were <strong>large</strong>?</p>'),
        widget: table({ totals: false }),
        answer: 50,
        tol: { abs: 0.01 },
        percentHint: false,
        hint: L('Addiere die Spalte „groß“.', 'Add up the “large” column.'),
        mistakes: [{ value: 30, message: L('Das sind nur die großen Käufe. Große Verkäufe gehören auch dazu.', 'Those are only the large buys. Large sells count too.') }],
        explain: '30 + 20 = 50.'
      },
      {
        type: 'info',
        body: L('<p>Mit allen Summen sieht die Tabelle so aus.</p><p>Ab jetzt ziehen wir eine der 200 Orders <strong>zufällig</strong> – jede mit derselben Wahrscheinlichkeit. Dann gilt wieder die Laplace-Regel: Anzahl passender Orders geteilt durch 200.</p>',
          '<p>With all totals the table looks like this.</p><p>From now on we draw one of the 200 orders <strong>at random</strong> – each with the same probability. Then the Laplace rule applies again: the number of matching orders divided by 200.</p>'),
        widget: table({})
      },
      {
        type: 'number',
        given: DRAW,
        body: L('<p>Wie wahrscheinlich ist eine <strong>große</strong> Order?</p>', '<p>How likely is a <strong>large</strong> order?</p>'),
        widget: table({}),
        answer: 0.25,
        answerText: L('50/200 = 0,25', '50/200 = 0.25'),
        mistakes: [{ value: 0.15, message: L('Das sind nur die großen Käufe.', 'Those are only the large buys.') }],
        explain: L(T`<p>\(\tfrac{50}{200} = 0{,}25\).</p>`, T`<p>\(\tfrac{50}{200} = 0.25\).</p>`)
      },
      {
        type: 'number',
        given: DRAW,
        body: L('<p>Wie wahrscheinlich ist ein <strong>großer Kauf</strong>?</p>', '<p>How likely is a <strong>large buy</strong>?</p>'),
        widget: table({}),
        answer: 0.15,
        answerText: L('30/200 = 0,15', '30/200 = 0.15'),
        mistakes: [{ value: 0.3, message: L('Teile durch alle 200 Orders, nicht durch die 100 Käufe.', 'Divide by all 200 orders, not by the 100 buys.') }],
        explain: L(T`<p>\(\tfrac{30}{200} = 0{,}15\) – das ist \(P(\text{Kauf} \cap \text{groß})\).</p>`, T`<p>\(\tfrac{30}{200} = 0.15\) – that is \(P(\text{buy} \cap \text{large})\).</p>`)
      },
      {
        type: 'choice',
        body: L(T`<p>Du kennst \(P(\text{Kauf}) = 0{,}5\) und \(P(\text{groß}) = 0{,}25\). Was brauchst du zusätzlich, um \(P(\text{Kauf oder groß})\) zu berechnen?</p>`,
          T`<p>You know \(P(\text{buy}) = 0.5\) and \(P(\text{large}) = 0.25\). What else do you need to calculate \(P(\text{buy or large})\)?</p>`),
        options: [
          { value: 'cap', label: L(T`\(P(\text{Kauf und groß})\)`, T`\(P(\text{buy and large})\)`) },
          { value: 'sell', label: L(T`\(P(\text{Verkauf})\)`, T`\(P(\text{sell})\)`), why: L('Die steckt schon in P(Kauf) = 0,5. Was fehlt, ist die Überlappung.', 'That is already contained in P(buy) = 0.5. What’s missing is the overlap.') },
          { value: 'none', label: L('Nichts – einfach addieren', 'Nothing – just add'), why: L('Kauf und groß sind nicht disjunkt: Die großen Käufe würden doppelt gezählt.', 'Buy and large are not disjoint: the large buys would be counted twice.') }
        ],
        answer: 'cap',
        explain: L('Den Schnitt – der Additionssatz zieht ihn einmal ab.', 'The intersection – the addition rule subtracts it once.')
      },
      {
        type: 'number',
        given: DRAW,
        body: L('<p>Wie wahrscheinlich ist ein Kauf <strong>oder</strong> eine große Order?</p>', '<p>How likely is a buy <strong>or</strong> a large order?</p>'),
        widget: table({}),
        answer: 0.6,
        mistakes: [{ value: 0.75, message: L('Die 30 großen Käufe wurden doppelt gezählt.', 'The 30 large buys were counted twice.') }],
        explain: L(T`<p>\(0{,}5 + 0{,}25 - 0{,}15 = 0{,}6\). Zum Nachzählen: 100 Käufe plus 20 große Verkäufe = 120 von 200.</p>`,
          T`<p>\(0.5 + 0.25 - 0.15 = 0.6\). To check by counting: 100 buys plus 20 large sells = 120 of 200.</p>`)
      },
      {
        type: 'number',
        given: DRAW,
        noHelp: true,
        body: L('<p>Wie wahrscheinlich ist eine Order, die <strong>weder</strong> ein Kauf <strong>noch</strong> groß ist?</p>', '<p>How likely is an order that is <strong>neither</strong> a buy <strong>nor</strong> large?</p>'),
        widget: table({}),
        answer: 0.4,
        mistakes: [{ value: 0.6, message: L('Das ist P(Kauf oder groß). Gefragt ist das Gegenteil.', 'That is P(buy or large). The question asks for the opposite.') }],
        explain: L(T`<p>Das sind die kleinen Verkäufe: \(\tfrac{80}{200} = 0{,}4\) – und tatsächlich \(1 - 0{,}6\).</p>`,
          T`<p>Those are the small sells: \(\tfrac{80}{200} = 0.4\) – and indeed \(1 - 0.6\).</p>`)
      },
      {
        type: 'choice',
        given: DRAW,
        body: L('<p>Jemand verrät dir: Die gezogene Order ist <strong>groß</strong>. Ist sie dann eher ein Kauf oder ein Verkauf?</p>',
          '<p>Someone tells you: the order drawn is <strong>large</strong>. Is it then more likely a buy or a sell?</p>'),
        widget: table({ highlight: { col: 1 } }),
        options: [
          { value: 'buy', label: L('Eher ein Kauf', 'More likely a buy') },
          { value: 'sell', label: L('Eher ein Verkauf', 'More likely a sell'), why: L('Schau nur auf die Spalte „groß“: Wie viele davon sind Käufe?', 'Look only at the “large” column: how many of those are buys?') },
          { value: 'same', label: L('Gleich wahrscheinlich – Käufe sind ja genau die Hälfte', 'Equally likely – buys are exactly half, after all'), why: L('Unter allen Orders sind Käufe die Hälfte – unter den großen aber nicht. Schau nur auf die Spalte „groß“.', 'Among all orders, buys are half – but not among the large ones. Look only at the “large” column.') }
        ],
        answer: 'buy',
        explain: L('<p>Unter den 50 großen Orders sind 30 Käufe: 60 %. Die Information „groß“ verändert die Wahrscheinlichkeit, weil du nur noch eine Spalte betrachtest.</p><p>Das ist <strong>bedingte Wahrscheinlichkeit</strong> – das Thema von Level 2. Für Market Maker ist sie zentral: Was verrät die Größe einer Order über ihre Richtung – oder darüber, ob ein informierter Händler dahintersteckt?</p>',
          '<p>Among the 50 large orders, 30 are buys: 60%. The information “large” changes the probability, because you now look at only one column.</p><p>That is <strong>conditional probability</strong> – the topic of level 2. It is central for market makers: what does the size of an order reveal about its direction – or about whether an informed trader is behind it?</p>')
      }
    ]
  });

  // ---------- Practice tasks (difficulty 1–3) ----------

  const DIE_EVENTS = [
    [L('eine gerade Zahl', 'an even number'), [2, 4, 6]],
    [L('eine Zahl größer als 4', 'a number greater than 4'), [5, 6]],
    [L('eine Augenzahl von höchstens 2', 'a score of at most 2'), [1, 2]],
    [L('eine Primzahl (2, 3 oder 5)', 'a prime number (2, 3 or 5)'), [2, 3, 5]],
    [L('eine durch 3 teilbare Zahl', 'a number divisible by 3'), [3, 6]],
    [L('keine 6', 'no 6'), [1, 2, 3, 4, 5]],
    [L('eine Augenzahl von mindestens 3', 'a score of at least 3'), [3, 4, 5, 6]]
  ];

  function singleDie(rng) {
    const [label, set] = rng.pick(DIE_EVENTS);
    return {
      prompt: L('<p>Ein fairer Würfel wird einmal geworfen. Wie wahrscheinlich ist <strong>' + label + '</strong>?</p>',
        '<p>A fair die is rolled once. How likely is <strong>' + label + '</strong>?</p>'),
      answer: set.length / 6,
      hints: [L('Zähle die passenden Augenzahlen und teile durch 6.', 'Count the matching numbers and divide by 6.')],
      solution: L(T`Passend sind \(${set.join(', ')}\): \(\tfrac{${set.length}}{6} \approx ${tex(set.length / 6, 3)}\).`,
        T`The matching numbers are \(${set.join(', ')}\): \(\tfrac{${set.length}}{6} \approx ${tex(set.length / 6, 3)}\).`)
    };
  }

  function coinSequence(rng) {
    const n = rng.int(3, 5); // from 3 tosses on: for 2, "2 more per toss" would also give 4 sequences
    let seq = '';
    for (let i = 0; i < n; i += 1) seq += rng.bernoulli(0.5) ? 'K' : 'Z';
    const total = Math.pow(2, n);
    return {
      prompt: L('<p>Eine faire Münze wird ' + n + '-mal geworfen. Wie wahrscheinlich ist genau die Folge ' + coinHtml(seq) + '?</p>',
        '<p>A fair coin is tossed ' + n + ' times. How likely is exactly the sequence ' + coinHtml(seq) + '?</p>'),
      answer: 1 / total,
      hints: [L('Mit jedem Wurf verdoppelt sich die Anzahl der gleich wahrscheinlichen Folgen.', 'With every toss the number of equally likely sequences doubles.')],
      solution: L(T`\(2^{${n}} = ${total}\) gleich wahrscheinliche Folgen, also \(\tfrac{1}{${total}}\).`,
        T`\(2^{${n}} = ${total}\) equally likely sequences, so \(\tfrac{1}{${total}}\).`),
      mistakes: [{ value: 1 / (2 * n), message: L('Die Anzahl der Folgen wächst nicht um 2 pro Wurf, sondern verdoppelt sich.', 'The number of sequences does not grow by 2 per toss – it doubles.') }]
    };
  }

  function countOutcomes(rng) {
    const cases = [
      [L('zwei Münzen geworfen', 'two coins are tossed'), 4, '2 · 2 = 4'],
      [L('drei Münzen geworfen', 'three coins are tossed'), 8, '2 · 2 · 2 = 8'],
      [L('fünf Münzen geworfen', 'five coins are tossed'), 32, '2^5 = 32'],
      [L('ein Würfel und eine Münze geworfen', 'a die is rolled and a coin is tossed'), 12, '6 · 2 = 12'],
      [L('zwei (unterscheidbare) Würfel geworfen', 'two (distinguishable) dice are rolled'), 36, '6 · 6 = 36'],
      [L('drei Würfel geworfen', 'three dice are rolled'), 216, '6 · 6 · 6 = 216']
    ];
    const [label, answer, why] = rng.pick(cases);
    return {
      prompt: L('<p>Es werden ' + label + '. Wie viele verschiedene Ergebnisse hat dieses Experiment?</p>',
        '<p>Suppose ' + label + '. How many different outcomes does this experiment have?</p>'),
      answer,
      tol: { abs: 0.01 },
      percentHint: false,
      hints: [L('Für jede Möglichkeit des ersten Teils gibt es alle Möglichkeiten des nächsten: multiplizieren.', 'For every possibility of the first part there are all possibilities of the next: multiply.')],
      solution: why + '.'
    };
  }

  function sumProbability(rng) {
    const kind = rng.pick(['eq', 'ge', 'le']);
    // "At least 2" and "at most 12" would be certain.
    const s = kind === 'ge' ? rng.int(3, 12) : kind === 'le' ? rng.int(2, 11) : rng.int(2, 12);
    let count = 0;
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 6; c += 1) {
        const sum = r + c;
        if ((kind === 'eq' && sum === s) || (kind === 'ge' && sum >= s) || (kind === 'le' && sum <= s)) count += 1;
      }
    }
    const words = { eq: L('genau ', 'exactly ') + s, ge: L('mindestens ', 'at least ') + s, le: L('höchstens ', 'at most ') + s };
    return {
      prompt: L('<p>Zwei faire Würfel werden geworfen. Wie wahrscheinlich ist eine Augensumme von <strong>' + words[kind] + '</strong>?</p>',
        '<p>Two fair dice are rolled. How likely is a sum of <strong>' + words[kind] + '</strong>?</p>'),
      answer: count / 36,
      hints: [L('Zähle die passenden Paare (rot, blau) im 6×6-Gitter und teile durch 36.', 'Count the matching pairs (red, blue) in the 6×6 grid and divide by 36.')],
      solution: L(T`${count} der 36 gleich wahrscheinlichen Paare passen: \(\tfrac{${count}}{36} \approx ${tex(count / 36, 3)}\).`,
        T`${count} of the 36 equally likely pairs match: \(\tfrac{${count}}{36} \approx ${tex(count / 36, 3)}\).`),
      mistakes: kind === 'eq' ? [{ value: 1 / 11, message: L('Die 11 Summen sind nicht gleich wahrscheinlich – zähle Paare.', 'The 11 sums are not equally likely – count pairs.') }] : []
    };
  }

  function atLeastOne(rng) {
    const dice = rng.bernoulli(0.5);
    const n = dice ? rng.int(2, 5) : rng.int(2, 6);
    const q = dice ? Math.pow(5 / 6, n) : Math.pow(0.5, n);
    const what = dice ? L('mindestens eine 6', 'at least one 6') : L('mindestens einmal Kopf', 'at least one head');
    return {
      prompt: L('<p>' + (dice ? 'Ein fairer Würfel' : 'Eine faire Münze') + ' wird ' + n + '-mal geworfen. Wie wahrscheinlich ist <strong>' + what + '</strong>?</p>',
        '<p>' + (dice ? 'A fair die is rolled ' : 'A fair coin is tossed ') + n + ' times. How likely is <strong>' + what + '</strong>?</p>'),
      answer: 1 - q,
      hints: [L('Rechne über das Gegenereignis „' + (dice ? 'keine 6' : 'nur Zahl') + '“.', 'Work via the complement “' + (dice ? 'no 6' : 'only tails') + '”.')],
      solution: dice
        ? L(T`\(P(\text{keine 6}) = \tfrac{5^{${n}}}{6^{${n}}} \approx ${tex(q, 4)}\), also \(1 - ${tex(q, 4)} \approx ${tex(1 - q, 4)}\).`,
          T`\(P(\text{no 6}) = \tfrac{5^{${n}}}{6^{${n}}} \approx ${tex(q, 4)}\), so \(1 - ${tex(q, 4)} \approx ${tex(1 - q, 4)}\).`)
        : L(T`\(P(\text{nur Zahl}) = \tfrac{1}{2^{${n}}} = ${tex(q, 4)}\), also \(1 - ${tex(q, 4)} = ${tex(1 - q, 4)}\).`,
          T`\(P(\text{only tails}) = \tfrac{1}{2^{${n}}} = ${tex(q, 4)}\), so \(1 - ${tex(q, 4)} = ${tex(1 - q, 4)}\).`),
      mistakes: [
        { value: dice ? n / 6 : n / 2, message: L('Einzelwahrscheinlichkeiten zu addieren zählt Ergebnisse mit mehreren Treffern mehrfach.', 'Adding single probabilities counts outcomes with several hits more than once.') },
        { value: q, message: L('Das ist die Wahrscheinlichkeit des Gegenereignisses.', 'That is the probability of the complement.') }
      ]
    };
  }

  function complementSimple(rng) {
    const cases = [
      [L('kein Pasch', 'no doubles'), 30 / 36, T`\(1 - \tfrac{6}{36} = \tfrac{30}{36}\)`],
      [L('keine Augensumme 7', 'no sum of 7'), 30 / 36, T`\(1 - \tfrac{6}{36} = \tfrac{30}{36}\)`],
      [L('keine Augensumme 12', 'no sum of 12'), 35 / 36, T`\(1 - \tfrac{1}{36} = \tfrac{35}{36}\)`],
      [L('nicht beide Würfel gerade', 'not both dice even'), 27 / 36, L(T`\(P(\text{beide gerade}) = \tfrac{9}{36}\), also \(1 - \tfrac{9}{36} = \tfrac{27}{36}\)`,
        T`\(P(\text{both even}) = \tfrac{9}{36}\), so \(1 - \tfrac{9}{36} = \tfrac{27}{36}\)`)]
    ];
    const [label, answer, solution] = rng.pick(cases);
    return {
      prompt: L('<p>Zwei faire Würfel werden geworfen. Wie wahrscheinlich ist <strong>' + label + '</strong>?</p>',
        '<p>Two fair dice are rolled. How likely is <strong>' + label + '</strong>?</p>'),
      answer,
      hints: [L('Berechne zuerst die Wahrscheinlichkeit des Gegenteils.', 'First calculate the probability of the opposite.')],
      solution: solution + T` \(\approx ${tex(answer, 3)}\).`,
      mistakes: [{ value: 1 - answer, message: L('Das ist die Wahrscheinlichkeit des Gegenereignisses.', 'That is the probability of the complement.') }]
    };
  }

  function additionRule(rng) {
    let pA, pB, pAB, union, kind;
    do { // drawn again when "neither" repeats a given value or equals P(A ∪ B) itself (both 0.5)
      pA = rng.pick([0.3, 0.4, 0.5, 0.6]);
      pB = rng.pick([0.2, 0.25, 0.3, 0.35]);
      pAB = Math.round(rng.between(0.05, Math.min(pA, pB) - 0.05) * 20) / 20;
      union = pA + pB - pAB;
      kind = rng.pick(['union', 'cap', 'neither']);
    } while (kind === 'neither' && [pA, pB, pAB, union].some((x) => SL.ui.isCorrect(x, { answer: 1 - union })));
    const given = kind === 'cap'
      ? L(T`\(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) und \(P(A \cup B) = ${tex(union)}\)`, T`\(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) and \(P(A \cup B) = ${tex(union)}\)`)
      : L(T`\(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) und \(P(A \cap B) = ${tex(pAB)}\)`, T`\(P(A) = ${tex(pA)}\), \(P(B) = ${tex(pB)}\) and \(P(A \cap B) = ${tex(pAB)}\)`);
    const ask = { union: T`\(P(A \cup B)\)`, cap: T`\(P(A \cap B)\)`, neither: L('„weder A noch B“', 'the probability of “neither A nor B”') }[kind];
    const answer = { union, cap: pAB, neither: 1 - union }[kind];
    const solution = {
      union: T`\(${tex(pA)} + ${tex(pB)} - ${tex(pAB)} = ${tex(union)}\).`,
      cap: L(T`Additionssatz umgestellt: \(P(A \cap B) = P(A) + P(B) - P(A \cup B) = ${tex(pA)} + ${tex(pB)} - ${tex(union)} = ${tex(pAB)}\).`,
        T`Addition rule rearranged: \(P(A \cap B) = P(A) + P(B) - P(A \cup B) = ${tex(pA)} + ${tex(pB)} - ${tex(union)} = ${tex(pAB)}\).`),
      neither: L(T`\(P(A \cup B) = ${tex(union)}\), und „weder noch“ ist das Gegenereignis: \(1 - ${tex(union)} = ${tex(1 - union)}\).`,
        T`\(P(A \cup B) = ${tex(union)}\), and “neither … nor” is its complement: \(1 - ${tex(union)} = ${tex(1 - union)}\).`)
    }[kind];
    return {
      prompt: L(T`<p>Es gilt ${given}. Wie groß ist ${ask}?</p>`, T`<p>Suppose ${given}. What is ${ask}?</p>`),
      answer,
      hints: [L(T`Additionssatz: \(P(A \cup B) = P(A) + P(B) - P(A \cap B)\).`, T`Addition rule: \(P(A \cup B) = P(A) + P(B) - P(A \cap B)\).`)],
      solution,
      mistakes: kind === 'union' ? [{ value: pA + pB, message: L('Der Schnitt muss einmal abgezogen werden.', 'The intersection has to be subtracted once.') }]
        : kind === 'neither' ? [{ value: union, message: L('Das ist P(A ∪ B) – gefragt ist das Gegenereignis.', 'That is P(A ∪ B) – the question asks for the complement.') }] : []
    };
  }

  function orderTable(rng) {
    const data = [[rng.int(30, 90), rng.int(10, 40)], [rng.int(30, 90), rng.int(10, 40)]];
    const total = data[0][0] + data[0][1] + data[1][0] + data[1][1];
    const buy = data[0][0] + data[0][1];
    const big = data[0][1] + data[1][1];
    const kind = rng.pick(['union', 'neither', 'buyBig', 'sellSmall']);
    const count = { union: buy + data[1][1], neither: data[1][0], buyBig: data[0][1], sellSmall: data[1][0] }[kind];
    const ask = {
      union: L('ein Kauf oder groß', 'a buy or large'),
      neither: L('weder ein Kauf noch groß', 'neither a buy nor large'),
      buyBig: L('ein großer Kauf', 'a large buy'),
      sellSmall: L('ein kleiner Verkauf', 'a small sell')
    }[kind];
    return {
      prompt: L('<p>Beobachtete Marktorders:</p>', '<p>Observed market orders:</p>') + tableHtml([BUY, SELL], [SMALL, LARGE], data) +
        L('<p>Eine der ' + total + ' Orders wird zufällig gezogen. Wie wahrscheinlich ist sie <strong>' + ask + '</strong>?</p>',
          '<p>One of the ' + total + ' orders is drawn at random. How likely is it to be <strong>' + ask + '</strong>?</p>'),
      answer: count / total,
      hints: [L('Zähle die passenden Orders in der Tabelle und teile durch die Gesamtzahl.', 'Count the matching orders in the table and divide by the total.')],
      solution: kind === 'union'
        ? L(T`Käufe ${buy} plus große Verkäufe ${data[1][1]}: \(\tfrac{${count}}{${total}} \approx ${tex(count / total, 4)}\).`,
          T`Buys ${buy} plus large sells ${data[1][1]}: \(\tfrac{${count}}{${total}} \approx ${tex(count / total, 4)}\).`)
        : T`\(\tfrac{${count}}{${total}} \approx ${tex(count / total, 4)}\).`,
      mistakes: kind === 'union' ? [{ value: (buy + big) / total, message: L('Die großen Käufe wurden doppelt gezählt.', 'The large buys were counted twice.') }] : []
    };
  }

  function diceUnion(rng) {
    const s = rng.pick([9, 10, 11]);
    const variant = rng.pick(['even', 'six']);
    const inA = variant === 'even' ? (r) => r % 2 === 0 : (r) => r === 6;
    const aLabel = variant === 'even'
      ? L('der rote Würfel zeigt eine gerade Zahl', 'the red die shows an even number')
      : L('der rote Würfel zeigt eine 6', 'the red die shows a 6');
    let a = 0;
    let b = 0;
    let both = 0;
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 6; c += 1) {
        const x = inA(r);
        const y = r + c >= s;
        if (x) a += 1;
        if (y) b += 1;
        if (x && y) both += 1;
      }
    }
    const union = a + b - both;
    return {
      prompt: L('<p>Zwei Würfel (rot, blau). A: „' + aLabel + '“. B: „die Augensumme ist mindestens ' + s + '“. Wie groß ist <strong>P(A oder B)</strong>?</p>',
        '<p>Two dice (red, blue). A: “' + aLabel + '”. B: “the sum is at least ' + s + '”. What is <strong>P(A or B)</strong>?</p>'),
      answer: union / 36,
      hints: [L('Zähle A, B und A ∩ B im Gitter und nutze den Additionssatz.', 'Count A, B and A ∩ B in the grid and use the addition rule.')],
      solution: T`\(|A| = ${a}\), \(|B| = ${b}\), \(|A \cap B| = ${both}\): \(\tfrac{${a} + ${b} - ${both}}{36} = \tfrac{${union}}{36} \approx ${tex(union / 36, 3)}\).`,
      mistakes: [{ value: (a + b) / 36, message: L('Die Ergebnisse in A ∩ B wurden doppelt gezählt.', 'The outcomes in A ∩ B were counted twice.') }]
    };
  }

  SL.registerPractice(AREA, 1, [
    { difficulty: 1, gen: singleDie },
    { difficulty: 1, gen: coinSequence },
    { difficulty: 1, gen: countOutcomes },
    { difficulty: 2, gen: sumProbability },
    { difficulty: 2, gen: atLeastOne },
    { difficulty: 2, gen: complementSimple },
    { difficulty: 3, gen: additionRule },
    { difficulty: 3, gen: orderTable },
    { difficulty: 3, gen: diceUnion }
  ]);

  // ---------- Market-making link ----------

  // Diagnosed mistakes are only useful if they differ clearly from the answer.
  const bridgeDistinct = (answer, list) => list.filter((m) => Number.isFinite(m.value) && Math.abs(m.value - answer) > 0.015 * Math.abs(answer) + 1e-9);

  // The per-minute fill model of the link: like a coin (½) or like a six on a die (1/6), minutes independent.
  function bridgeFillModel(rng) {
    const coin = rng.bernoulli(0.5);
    return coin
      ? { coin, p: 0.5, q: 0.5, de: 'mit Wahrscheinlichkeit ½ gefüllt (wie Kopf bei einem fairen Münzwurf)', en: 'filled with probability ½ (like heads on a fair coin)' }
      : { coin, p: 1 / 6, q: 5 / 6, de: 'mit Wahrscheinlichkeit ⅙ gefüllt (so selten wie eine 6 beim Würfeln)', en: 'filled with probability ⅙ (as rarely as a 6 on a die)' };
  }

  // Task 1: share of orders that are buys or large, from a table of observed orders.
  function bridgeOrderShare(rng) {
    const data = [[rng.int(40, 90), rng.int(10, 40)], [rng.int(40, 90), rng.int(10, 40)]];
    const total = data[0][0] + data[0][1] + data[1][0] + data[1][1];
    const buy = data[0][0] + data[0][1];
    const big = data[0][1] + data[1][1];
    const both = data[0][1];
    const union = buy + big - both;
    const answer = union / total;
    return {
      prompt: L('<p>Du quotierst eine Aktie und hast ' + total + ' Marktorders beobachtet:</p>', '<p>You quote a stock and have observed ' + total + ' market orders:</p>') +
        tableHtml([BUY, SELL], [SMALL, LARGE], data) +
        L('<p>Käufe treffen deinen Ask. Wie wahrscheinlich ist die nächste Order – als Anteil auf lange Sicht – <strong>ein Kauf oder groß</strong>?</p>',
          '<p>Buys hit your ask. How likely is the next order – as a long-run share – to be <strong>a buy or large</strong>?</p>'),
      answer,
      hints: [L(T`Additionssatz: \(P(\text{Kauf} \cup \text{groß}) = P(\text{Kauf}) + P(\text{groß}) - P(\text{Kauf} \cap \text{groß})\).`,
        T`Addition rule: \(P(\text{buy} \cup \text{large}) = P(\text{buy}) + P(\text{large}) - P(\text{buy} \cap \text{large})\).`)],
      solution: L(T`\(\tfrac{${buy}}{${total}} + \tfrac{${big}}{${total}} - \tfrac{${both}}{${total}} = \tfrac{${union}}{${total}} \approx ${tex(answer, 3)}\). Zum Nachzählen: alle ${buy} Käufe plus die ${data[1][1]} großen Verkäufe.`,
        T`\(\tfrac{${buy}}{${total}} + \tfrac{${big}}{${total}} - \tfrac{${both}}{${total}} = \tfrac{${union}}{${total}} \approx ${tex(answer, 3)}\). To check by counting: all ${buy} buys plus the ${data[1][1]} large sells.`),
      mistakes: bridgeDistinct(answer, [
        { value: (buy + big) / total, message: L('Die großen Käufe wurden doppelt gezählt – zieh den Schnitt einmal ab.', 'The large buys were counted twice – subtract the intersection once.') },
        { value: 1 - answer, message: L('Das ist „weder Kauf noch groß“, das Gegenereignis.', 'That is “neither a buy nor large”, the complement.') }
      ])
    };
  }

  // Task 2: at least one fill in n minutes, via the complement.
  function bridgeAtLeastOneFill(rng) {
    const m = bridgeFillModel(rng);
    const n = m.coin ? rng.int(2, 6) : rng.int(2, 5);
    const none = Math.pow(m.q, n);
    const answer = 1 - none;
    const noneTex = m.coin ? T`\tfrac{1}{2^{${n}}}` : T`\tfrac{5^{${n}}}{6^{${n}}}`;
    return {
      prompt: L('<p>Vereinfachtes Modell: In jeder Minute wird deine Quote ' + m.de + ', unabhängig von den anderen Minuten. Wie wahrscheinlich bekommst du in den nächsten ' + n + ' Minuten <strong>mindestens einen Fill</strong>?</p>',
        '<p>Simplified model: in each minute your quote is ' + m.en + ', independent of the other minutes. How likely are you to get <strong>at least one fill</strong> in the next ' + n + ' minutes?</p>'),
      answer,
      hints: [L('Rechne über das Gegenereignis „kein Fill in allen ' + n + ' Minuten“.', 'Work via the complement “no fill in all ' + n + ' minutes”.')],
      solution: L(T`\(P(\text{kein Fill}) = ${noneTex} \approx ${tex(none, 4)}\), also \(P(\text{mindestens ein Fill}) = 1 - ${tex(none, 4)} \approx ${tex(answer, 4)}\).`,
        T`\(P(\text{no fill}) = ${noneTex} \approx ${tex(none, 4)}\), so \(P(\text{at least one fill}) = 1 - ${tex(none, 4)} \approx ${tex(answer, 4)}\).`),
      mistakes: bridgeDistinct(answer, [
        { value: n * m.p, message: L('Die Minuten-Wahrscheinlichkeiten zu addieren zählt Verläufe mit mehreren Fills mehrfach.', 'Adding the per-minute probabilities counts histories with several fills more than once.') },
        { value: none, message: L('Das ist die Wahrscheinlichkeit für „kein Fill“, das Gegenereignis.', 'That is the probability of “no fill”, the complement.') }
      ])
    };
  }

  // Task 3 (decision): how many minutes must the quote stay so that a fill is likely enough?
  function bridgeMinutesNeeded(rng) {
    const m = bridgeFillModel(rng);
    const target = m.coin ? rng.pick([0.8, 0.9, 0.95, 0.99]) : rng.pick([0.5, 0.6, 0.7]);
    let n = 1;
    while (1 - Math.pow(m.q, n) < target) n += 1;
    const before = 1 - Math.pow(m.q, n - 1);
    const at = 1 - Math.pow(m.q, n);
    const added = Math.ceil(target / m.p - 1e-9);
    const pc = SL.fmt.pct(target, 0);
    const qTex = m.coin ? tex(0.5) : T`\left(\tfrac56\right)`;
    return {
      prompt: L('<p>Deine Regel: Du lässt eine Quote so lange stehen, dass sie mit mindestens ' + pc + ' Wahrscheinlichkeit wenigstens einmal gefüllt wird. Im Modell wird sie in jeder Minute ' + m.de + ', unabhängig von den anderen Minuten. Wie viele Minuten musst du sie <strong>mindestens</strong> stehen lassen?</p>',
        '<p>Your rule: you leave a quote in the book long enough that it is filled at least once with probability at least ' + pc + '. In the model it is ' + m.en + ' in each minute, independent of the other minutes. For how many minutes must you leave it <strong>at least</strong>?</p>'),
      answer: n,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      hints: [L(T`Nach \(n\) Minuten ist \(P(\text{mindestens ein Fill}) = 1 - P(\text{kein Fill})\). Probiere \(n = 1, 2, 3, \dots\)`,
        T`After \(n\) minutes, \(P(\text{at least one fill}) = 1 - P(\text{no fill})\). Try \(n = 1, 2, 3, \dots\)`)],
      solution: L(T`Nach ${n - 1} Minuten: \(1 - ${qTex}^{${n - 1}} \approx ${tex(before, 3)}\) – zu wenig. Nach ${n} Minuten: \(1 - ${qTex}^{${n}} \approx ${tex(at, 3)}\) – reicht. Also ${n} Minuten.`,
        T`After ${n - 1} minutes: \(1 - ${qTex}^{${n - 1}} \approx ${tex(before, 3)}\) – not enough. After ${n} minutes: \(1 - ${qTex}^{${n}} \approx ${tex(at, 3)}\) – enough. So ${n} minutes.`),
      mistakes: [
        { value: n - 1, message: L('Eine Minute zu wenig: Da liegt die Chance auf einen Fill noch unter ' + pc + '.', 'One minute too few: the chance of a fill is still below ' + pc + ' there.') },
        { value: added, message: L('Die Minuten-Wahrscheinlichkeiten darf man nicht addieren – rechne über „kein Fill“.', 'You cannot add the per-minute probabilities – work via “no fill”.') }
      ].filter((x, i, all) => x.value !== n && x.value > 0 && all.findIndex((y) => y.value === x.value) === i)
    };
  }

  SL.registerBridge(AREA, 1, {
    title: L('Kauf oder Verkauf – und kommt ein Fill?', 'Buy or sell – and will you get a fill?'),
    summary: L('Wahrscheinlichkeiten als Anteile auf lange Sicht und das Gegenereignis sind deine ersten Werkzeuge, um die nächste Order und deine Chance auf einen Fill einzuschätzen.',
      'Probabilities as long-run shares and the complement are your first tools for judging the next order and your chance of a fill.'),
    situation: L('<p>Du stellst als Market Maker eine Quote ins Orderbuch. Von 200 beobachteten Marktorders waren 100 Käufe. Wird die nächste Order ein Kauf? Und wie wahrscheinlich wird deine Quote in den nächsten drei Minuten wenigstens einmal gefüllt?</p>',
      '<p>As a market maker, you place a quote in the order book. Of 200 market orders you observed, 100 were buys. Will the next order be a buy? And how likely is your quote to be filled at least once in the next three minutes?</p>'),
    contributes: L(T`<p>Wahrscheinlichkeit ist ein Anteil auf lange Sicht: \(P(\text{Kauf}) = \tfrac{100}{200} = 0{,}5\). „Mindestens ein Fill“ rechnest du über das Gegenereignis „kein Fill“. Vereinfachtes Modell: Jede Minute ist wie ein Münzwurf – Fill mit Wahrscheinlichkeit ½, unabhängig von den anderen Minuten. Dann gibt es 8 gleich wahrscheinliche Verläufe, nur einer ohne Fill:</p>\[P(\text{mindestens ein Fill}) = 1 - \tfrac18 = \tfrac78.\]`,
      T`<p>Probability is a long-run share: \(P(\text{buy}) = \tfrac{100}{200} = 0.5\). You get “at least one fill” via the complement “no fill”. Simplified model: each minute is like a coin toss – a fill with probability ½, independent of the other minutes. Then there are 8 equally likely histories, only one without a fill:</p>\[P(\text{at least one fill}) = 1 - \tfrac18 = \tfrac78.\]`),
    later: L(T`<p>Das Gegenereignis begleitet dich durch den ganzen Kurs, etwa in Prozesse 1 als \(1 - e^{-\lambda t}\) für mindestens einen Fill. Und dass ein Fill nach langem Warten nicht „überfällig“ ist – so wenig wie Zahl nach fünfmal Kopf –, heißt in Prozesse 2 Gedächtnislosigkeit.</p>`,
      T`<p>The complement stays with you throughout the course, for example in Processes 1 as \(1 - e^{-\lambda t}\) for at least one fill. And a fill is never “overdue” after a long wait – no more than tails after five heads; Processes 2 calls this memorylessness.</p>`),
    tasks: [bridgeOrderShare, bridgeAtLeastOneFill, bridgeMinutesNeeded]
  });
})(window.SL = window.SL || {});
