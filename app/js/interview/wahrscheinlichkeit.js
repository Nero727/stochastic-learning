/* Interview problems for the area Wahrscheinlichkeit / Probability: four open problems per level, rising in difficulty (schema: docs/AUTHORING.md, "Interview problems"). */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { tex, num, pct, fixed } = SL.fmt;
  const AREA = 'wahrscheinlichkeit';

  // ---------- Helpers ----------

  // Inside TeX: "=" when the decimal shown is exact, "\approx" when it is rounded.
  const eq = (x, digits) => (Math.abs(Number(x.toFixed(digits)) - x) < 1e-9 ? '=' : T`\approx`);
  // A value for TeX with the sign in front: "= 0.75" or "\approx 0.417".
  const is = (x, digits) => eq(x, digits) + ' ' + tex(x, digits);
  // A fraction and its value: \tfrac{5}{12} \approx 0.417.
  const fr = (a, b, digits) => T`\tfrac{${a}}{${b}} ` + is(a / b, digits === undefined ? 3 : digits);
  // Inline TeX, e.g. for answerText.
  const m = (s) => T`\(` + s + T`\)`;
  const sum = (list) => list.reduce((s, x) => s + x, 0);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // Money in running text: "4,30 €" / "€4.30".
  const eur = (x) => L(fixed(x, 2) + ' €', '€' + fixed(x, 2));
  // A rate as a factor in TeX: e^{-t} rather than e^{-1t}.
  const rateTex = (r) => (r === 1 ? '' : String(r));
  // Registers a level's problems; numeric answers lose floating-point dust (80.00000000000001 becomes 80).
  const register = (n, problems) => SL.registerInterview(AREA, n, problems.map((p) =>
    (typeof p.answer === 'number' ? Object.assign(p, { answer: Number(p.answer.toPrecision(15)) }) : p)));

  // Coin sequences of length n without k heads in a row. ends[j] counts the sequences
  // that end in exactly j heads; a tail resets the count, a head moves it up by one.
  function withoutRun(n, k) {
    let ends = [1].concat(new Array(k - 1).fill(0));
    for (let i = 0; i < n; i++) ends = [sum(ends)].concat(ends.slice(0, k - 1));
    return sum(ends);
  }

  // ---------- Level 1: Zufall und Ereignisse ----------

  // Red against blue: 36 outcomes, 6 of them ties; swapping the colours pairs up the rest.
  const ties = 6;
  const redHigher = (36 - ties) / 2;                                   // 15
  const redTop3 = sum(range(1, 6).map((k) => (k - 1) * (k - 1)));     // red above two blue dice: 55 of 216

  // Highest of three dice exactly 5: all at most 5, but not all at most 4.
  const atMost5 = Math.pow(5, 3);                                      // 125
  const atMost4 = Math.pow(4, 3);                                      // 64
  const max5 = atMost5 - atMost4;                                      // 61
  const max6 = 216 - atMost5;                                          // 91

  // A 1 and a 6 among three dice: lose = "no 1" or "no 6".
  const lose3 = 2 * atMost5 - atMost4;                                 // 186
  const oneAndSix = 216 - lose3;                                       // 30
  const oneAndSix4 = Math.pow(6, 4) - 2 * Math.pow(5, 4) + Math.pow(4, 4);   // 302 of 1296

  // Two heads in a row in five tosses.
  const free = range(1, 10).map((n) => withoutRun(n, 2));            // 2, 3, 5, 8, 13, …, 144
  const hh5 = 32 - free[4];                                            // 19
  const hhh5 = 32 - withoutRun(5, 3);                                  // 8

  register(1, [
    {
      id: 'w1-i1',
      title: L('Rot schlägt Blau', 'Red beats blue'),
      difficulty: 1,
      tags: ['symmetry', 'counting'],
      prompt: L('<p>Ich werfe einen roten und einen blauen Würfel. Du gewinnst, wenn der rote Würfel eine <em>echt höhere</em> Augenzahl zeigt als der blaue. Wie wahrscheinlich gewinnst du?</p>',
        '<p>I roll a red and a blue die. You win if the red die shows a <em>strictly higher</em> number than the blue one. How likely is it that you win?</p>'),
      answer: redHigher / 36,
      answerText: m(fr(5, 12)),
      mistakes: [
        { value: 0.5, message: L('Die Unentschieden fehlen: Bei 6 der 36 Ergebnisse zeigen beide Würfel dieselbe Zahl, dann ist keiner höher.', 'The ties are missing: in 6 of the 36 outcomes both dice show the same number, and then neither is higher.') },
        { value: (redHigher + ties) / 36, message: L('Das zählt die Unentschieden als Gewinn („mindestens so hoch“). Gefragt ist „echt höher“.', 'That counts the ties as wins (“at least as high”). The question asks for “strictly higher”.') },
        { value: (36 - ties) / 36, message: L('Das ist „die Würfel zeigen Verschiedenes“. Rot ist davon nur in der Hälfte der Fälle höher.', 'That is “the dice differ”. Red is higher in only half of those cases.') }
      ],
      hints: [
        L('Bevor du zählst: In welchen Ergebnissen ist keiner der beiden Würfel höher?', 'Before you count: in which outcomes is neither die higher?'),
        L('Vertausche in Gedanken die Farben. Was wird dann aus einem Ergebnis, in dem Rot höher ist?', 'Swap the colours in your mind. What becomes of an outcome in which red is higher?'),
        L('Nimm die Unentschieden aus den 36 Ergebnissen heraus. Wie verteilt sich der Rest auf Rot und Blau?', 'Take the ties out of the 36 outcomes. How does the rest split between red and blue?')
      ],
      steps: [
        L('Es gibt 36 gleich wahrscheinliche Ergebnisse (rot, blau).', 'There are 36 equally likely outcomes (red, blue).'),
        L('In 6 davon, den Paschen, zeigen beide Würfel dieselbe Zahl.', 'In 6 of them, the doubles, both dice show the same number.'),
        L('Symmetrie: „Rot höher“ und „Blau höher“ kommen gleich oft vor, je (36 − 6)/2 = 15-mal.', 'Symmetry: “red higher” and “blue higher” are equally frequent, (36 − 6)/2 = 15 times each.'),
        L(T`Also \(P = \tfrac{15}{36} = \tfrac{5}{12}\); Kontrolle durch Zählen Zeile für Zeile: 0 + 1 + 2 + 3 + 4 + 5 = 15.`, T`So \(P = \tfrac{15}{36} = \tfrac{5}{12}\); check by counting row by row: 0 + 1 + 2 + 3 + 4 + 5 = 15.`)
      ],
      solution: L(T`<p>Es gibt 36 gleich wahrscheinliche Ergebnisse (rot, blau). In ${ties} davon, den Paschen, zeigen beide Würfel dieselbe Zahl. Vertauscht man die Farben, wird aus jedem Ergebnis mit „Rot höher“ eines mit „Blau höher“ und umgekehrt. Die übrigen ${36 - ties} Ergebnisse teilen sich also gleichmäßig auf: ${redHigher} mit Rot höher.</p>\[\begin{aligned}P(\text{Rot höher}) &= \frac{${redHigher}}{36} \\ &= ${fr(5, 12)}.\end{aligned}\]<p>Kontrolle durch direktes Zählen: Zeigt Rot die Zahl k, muss Blau eine der k − 1 kleineren Zahlen zeigen: 0 + 1 + 2 + 3 + 4 + 5 = ${redHigher}. Plausibel: Das Ergebnis liegt etwas unter ½, weil Unentschieden nicht zählen.</p>`,
        T`<p>There are 36 equally likely outcomes (red, blue). In ${ties} of them, the doubles, both dice show the same number. Swapping the colours turns every outcome with “red higher” into one with “blue higher” and back. So the remaining ${36 - ties} outcomes split evenly: ${redHigher} with red higher.</p>\[\begin{aligned}P(\text{red higher}) &= \frac{${redHigher}}{36} \\ &= ${fr(5, 12)}.\end{aligned}\]<p>Check by counting directly: if red shows k, blue must show one of the k − 1 smaller numbers: 0 + 1 + 2 + 3 + 4 + 5 = ${redHigher}. Sanity check: the result is a little below ½, because ties do not count.</p>`),
      followUps: [
        { q: L('Jetzt ein roter und zwei blaue Würfel. Wie wahrscheinlich zeigt Rot echt mehr als jeder der beiden blauen?', 'Now one red and two blue dice. How likely is it that red shows strictly more than each of the two blue dice?'),
          a: L(T`Zeigt Rot die Zahl k, müssen beide blauen Würfel darunter liegen: \((k-1)^2\) der 36 blauen Ergebnisse. Summiert über k: 0 + 1 + 4 + 9 + 16 + 25 = ${redTop3} von 216, also \(${fr(redTop3, 216)}\) – weniger als ⅓, weil Gleichstände wieder verlieren.`,
            T`If red shows k, both blue dice must be below it: \((k-1)^2\) of the 36 blue outcomes. Summed over k: 0 + 1 + 4 + 9 + 16 + 25 = ${redTop3} of 216, so \(${fr(redTop3, 216)}\) – less than ⅓, because ties lose again.`) },
        { q: L('Wir vereinbaren: Bei Gleichstand wird so lange neu gewürfelt, bis einer höher ist. Wie wahrscheinlich gewinnst du jetzt?', 'We agree to roll again after a tie, until one die is higher. How likely are you to win now?'),
          a: L(T`½. Jede Runde endet mit Rot höher, Blau höher oder einem Gleichstand, der wiederholt wird; Rot höher und Blau höher sind nach der Symmetrie gleich wahrscheinlich. Mit Zahlen: \(\tfrac{15/36}{30/36} = \tfrac12\).`,
            T`½. Every round ends with red higher, blue higher or a tie, which is replayed; by symmetry red higher and blue higher are equally likely. In numbers: \(\tfrac{15/36}{30/36} = \tfrac12\).`) }
      ]
    },
    {
      id: 'w1-i2',
      title: L('Die höchste von drei Augenzahlen', 'The highest of three dice'),
      difficulty: 2,
      tags: ['counting'],
      prompt: L('<p>Du wirfst drei Würfel. Wie wahrscheinlich ist die höchste der drei Augenzahlen genau 5?</p>',
        '<p>You roll three dice. How likely is it that the highest of the three numbers is exactly 5?</p>'),
      answer: max5 / 216,
      answerText: m(fr(max5, 216)),
      mistakes: [
        { value: atMost5 / 216, message: L('Das ist „die höchste Zahl ist höchstens 5“. Darin stecken auch die Würfe, deren höchste Zahl 4 oder kleiner ist.', 'That is “the highest number is at most 5”. It also contains the rolls whose highest number is 4 or less.') },
        { value: max6 / 216, message: L('Das ist „mindestens eine 5“. Liegt neben der 5 aber eine 6, ist die 6 die höchste Zahl.', 'That is “at least one 5”. But if a 6 lies next to the 5, the 6 is the highest number.') },
        { value: 3 * 16 / 216, message: L('Das zählt nur Würfe mit genau einer 5. Auch mit zwei oder drei Fünfen ist die höchste Zahl 5.', 'That counts only rolls with exactly one 5. With two or three 5s the highest number is 5 as well.') }
      ],
      hints: [
        L('„Die höchste Zahl ist genau 5“ direkt zu zählen ist mühsam. Gibt es ein Ereignis, das sich leichter zählen lässt?', 'Counting “the highest number is exactly 5” directly is fiddly. Is there an event that is easier to count?'),
        L('„Die höchste Zahl ist höchstens 5“ heißt: Jeder Würfel zeigt höchstens 5 – wie „keine 6“ beim Gegenereignis.', '“The highest number is at most 5” means: every die shows at most 5 – like “no 6” with the complement.'),
        L('„Genau 5“ ist „höchstens 5“, aber nicht „höchstens 4“.', '“Exactly 5” is “at most 5”, but not “at most 4”.')
      ],
      steps: [
        L('Umschreiben: Die höchste Zahl ist genau 5, wenn sie höchstens 5, aber nicht höchstens 4 ist.', 'Rewrite: the highest number is exactly 5 if it is at most 5 but not at most 4.'),
        L(T`Höchstens 5 auf allen drei Würfeln: \(5^3 = 125\) der 216 Ergebnisse.`, T`At most 5 on all three dice: \(5^3 = 125\) of the 216 outcomes.`),
        L(T`Höchstens 4 auf allen drei Würfeln: \(4^3 = 64\).`, T`At most 4 on all three dice: \(4^3 = 64\).`),
        L(T`Also \(P = \tfrac{125 - 64}{216} = ${fr(max5, 216)}\).`, T`So \(P = \tfrac{125 - 64}{216} = ${fr(max5, 216)}\).`)
      ],
      solution: L(T`<p>Zähle die Ergebnisse, bei denen kein Würfel mehr als 5 zeigt: Jeder Würfel hat 5 Möglichkeiten, also \(5^3 = ${atMost5}\) der \(6^3 = 216\) Ergebnisse. Darunter sind die, bei denen kein Würfel mehr als 4 zeigt: \(4^3 = ${atMost4}\). Bei allen übrigen ist die höchste Zahl genau 5:</p>\[\begin{aligned}&P(\text{höchste Zahl} = 5) \\ &\quad = \frac{${atMost5} - ${atMost4}}{216} \\ &\quad = ${fr(max5, 216)}.\end{aligned}\]<p>Kontrolle durch direktes Zählen: genau eine 5 und zwei Würfel mit höchstens 4: \(3 \cdot 16 = 48\); genau zwei Fünfen: \(3 \cdot 4 = 12\); drei Fünfen: 1. Zusammen 48 + 12 + 1 = ${max5}.</p>`,
        T`<p>Count the outcomes in which no die shows more than 5: each die has 5 options, so \(5^3 = ${atMost5}\) of the \(6^3 = 216\) outcomes. Among them are the ones in which no die shows more than 4: \(4^3 = ${atMost4}\). In all the others the highest number is exactly 5:</p>\[\begin{aligned}&P(\text{highest} = 5) \\ &\quad = \frac{${atMost5} - ${atMost4}}{216} \\ &\quad = ${fr(max5, 216)}.\end{aligned}\]<p>Check by counting directly: exactly one 5 and two dice with at most 4: \(3 \cdot 16 = 48\); exactly two 5s: \(3 \cdot 4 = 12\); three 5s: 1. Together 48 + 12 + 1 = ${max5}.</p>`),
      followUps: [
        { q: L('Welcher Wert der höchsten Zahl ist am wahrscheinlichsten, und wie wahrscheinlich ist er?', 'Which value of the highest number is the most likely, and how likely is it?'),
          a: L(T`Allgemein ist \(P(\text{höchste Zahl} = k) = \tfrac{k^3 - (k-1)^3}{216}\), und das wächst mit k. Am wahrscheinlichsten ist also die 6: \(\tfrac{216 - 125}{216} = ${fr(max6, 216)}\) – dasselbe wie „mindestens eine 6“.`,
            T`In general \(P(\text{highest} = k) = \tfrac{k^3 - (k-1)^3}{216}\), which grows with k. So 6 is the most likely: \(\tfrac{216 - 125}{216} = ${fr(max6, 216)}\) – the same as “at least one 6”.`) },
        { q: L('Wie wahrscheinlich ist die kleinste der drei Augenzahlen genau 2?', 'How likely is it that the lowest of the three numbers is exactly 2?'),
          a: L(T`Derselbe Trick von unten: alle mindestens 2 (\(5^3 = 125\)) minus alle mindestens 3 (\(4^3 = 64\)), also wieder \(${fr(max5, 216)}\). Das ist kein Zufall: Ersetzt man jede Zahl x durch 7 − x, wird aus „kleinste Zahl 2“ genau „höchste Zahl 5“.`,
            T`The same trick from below: all at least 2 (\(5^3 = 125\)) minus all at least 3 (\(4^3 = 64\)), so again \(${fr(max5, 216)}\). That is no coincidence: replacing every number x by 7 − x turns “lowest is 2” into “highest is 5”.`) }
      ]
    },
    {
      id: 'w1-i3',
      title: L('Eine Eins und eine Sechs', 'A one and a six'),
      difficulty: 2,
      tags: ['counting'],
      prompt: L('<p>Du wirfst drei Würfel. Du gewinnst, wenn mindestens ein Würfel eine 1 <em>und</em> mindestens ein Würfel eine 6 zeigt. Wie wahrscheinlich ist das?</p>',
        '<p>You roll three dice. You win if at least one die shows a 1 <em>and</em> at least one die shows a 6. How likely is that?</p>'),
      answer: oneAndSix / 216,
      answerText: m(fr(5, 36)),
      mistakes: [
        { value: Math.pow(max6 / 216, 2), message: L('Du hast P(mindestens eine 1) mit P(mindestens eine 6) malgenommen. Das geht hier nicht: Die beiden Ereignisse beeinflussen sich – ein Würfel, der eine 1 zeigt, kann keine 6 zeigen.', 'You multiplied P(at least one 1) by P(at least one 6). That does not work here: the two events influence each other – a die that shows a 1 cannot show a 6.') },
        { value: 24 / 216, message: L('Das zählt nur Würfe mit drei verschiedenen Zahlen. Es fehlen 1, 1, 6 und 1, 6, 6.', 'That counts only rolls with three different numbers. 1, 1, 6 and 1, 6, 6 are missing.') },
        { value: (216 - atMost4) / 216, message: L('Das ist „eine 1 oder eine 6“. Du brauchst beides.', 'That is “a 1 or a 6”. You need both.') }
      ],
      hints: [
        L('Schau auf das Gegenereignis: Wann verlierst du?', 'Look at the complement: when do you lose?'),
        L('Du verlierst, wenn keine 1 oder keine 6 fällt. Diese beiden Ereignisse überlappen sich – denk an die Additionsregel.', 'You lose if there is no 1 or no 6. These two events overlap – think of the addition rule.'),
        L('Zähle: gar keine 6, gar keine 1, und weder 1 noch 6.', 'Count: no 6 at all, no 1 at all, and neither 1 nor 6.')
      ],
      steps: [
        L('Gegenereignis: Du verlierst bei „keine 1“ oder „keine 6“.', 'Complement: you lose with “no 1” or “no 6”.'),
        L(T`„Keine 1“ und „keine 6“ haben je \(5^3 = 125\) Ergebnisse, „weder 1 noch 6“ hat \(4^3 = 64\).`, T`“No 1” and “no 6” have \(5^3 = 125\) outcomes each, “neither 1 nor 6” has \(4^3 = 64\).`),
        L('Additionsregel: Verlieren hat 125 + 125 − 64 = 186 Ergebnisse.', 'Addition rule: losing has 125 + 125 − 64 = 186 outcomes.'),
        L(T`Gewinnen: \(\tfrac{216 - 186}{216} = \tfrac{30}{216} = ${fr(5, 36)}\).`, T`Winning: \(\tfrac{216 - 186}{216} = \tfrac{30}{216} = ${fr(5, 36)}\).`)
      ],
      solution: L(T`<p>Direkt zu zählen ist unübersichtlich, also das Gegenereignis: Du verlierst, wenn keine 1 fällt oder keine 6 fällt. „Keine 1“ hat \(5^3 = ${atMost5}\) der 216 Ergebnisse, „keine 6“ ebenso. Beide zusammen, „weder 1 noch 6“, hat \(4^3 = ${atMost4}\); diese Ergebnisse sind in beiden Zählungen enthalten. Nach der Additionsregel verlierst du in \(${atMost5} + ${atMost5} - ${atMost4} = ${lose3}\) Ergebnissen.</p>\[\begin{aligned}P(\text{Gewinn}) &= \frac{216 - ${lose3}}{216} \\ &= \frac{${oneAndSix}}{216} \\ &= ${fr(5, 36)}.\end{aligned}\]<p>Kontrolle direkt: 1, 6 und eine dritte Zahl von 2 bis 5 (4 Möglichkeiten, je 6 Reihenfolgen): 24; dazu 1, 1, 6 und 1, 6, 6 mit je 3 Reihenfolgen. 24 + 3 + 3 = ${oneAndSix}.</p>`,
        T`<p>Counting directly is messy, so use the complement: you lose if no 1 comes up or no 6 comes up. “No 1” has \(5^3 = ${atMost5}\) of the 216 outcomes, and so has “no 6”. Both together, “neither 1 nor 6”, has \(4^3 = ${atMost4}\); these outcomes are in both counts. By the addition rule you lose in \(${atMost5} + ${atMost5} - ${atMost4} = ${lose3}\) outcomes.</p>\[\begin{aligned}P(\text{win}) &= \frac{216 - ${lose3}}{216} \\ &= \frac{${oneAndSix}}{216} \\ &= ${fr(5, 36)}.\end{aligned}\]<p>Direct check: 1, 6 and a third number from 2 to 5 (4 choices, 6 orders each): 24; plus 1, 1, 6 and 1, 6, 6 with 3 orders each. 24 + 3 + 3 = ${oneAndSix}.</p>`),
      followUps: [
        { q: L('Und mit vier Würfeln?', 'And with four dice?'),
          a: L(T`Dieselbe Rechnung: \(6^4 - 2 \cdot 5^4 + 4^4 = 1296 - 1250 + 256 = ${oneAndSix4}\), also \(${fr(oneAndSix4, 1296)}\).`,
            T`The same calculation: \(6^4 - 2 \cdot 5^4 + 4^4 = 1296 - 1250 + 256 = ${oneAndSix4}\), so \(${fr(oneAndSix4, 1296)}\).`) },
        { q: L('Wie wahrscheinlich ist bei drei Würfeln „eine 1 oder eine 6“, also mindestens eine der beiden Zahlen?', 'With three dice, how likely is “a 1 or a 6”, that is, at least one of the two numbers?'),
          a: L(T`Gegenereignis von „weder 1 noch 6“: \(1 - \tfrac{64}{216} = ${fr(216 - atMost4, 216)}\).`, T`The complement of “neither 1 nor 6”: \(1 - \tfrac{64}{216} = ${fr(216 - atMost4, 216)}\).`) }
      ]
    },
    {
      id: 'w1-i4',
      title: L('Zweimal Kopf hintereinander', 'Two heads in a row'),
      difficulty: 3,
      tags: ['counting', 'recursion'],
      prompt: L('<p>Eine faire Münze wird fünfmal geworfen. Wie wahrscheinlich kommt irgendwo in der Folge zweimal Kopf direkt hintereinander vor?</p>',
        '<p>A fair coin is tossed five times. How likely is it that two heads appear directly one after the other somewhere in the sequence?</p>'),
      answer: hh5 / 32,
      answerText: m(fr(hh5, 32)),
      mistakes: [
        { value: free[4] / 32, message: L('Das ist der Anteil der Folgen <em>ohne</em> zweimal Kopf hintereinander. Nimm noch das Gegenereignis.', 'That is the share of sequences <em>without</em> two heads in a row. Now take the complement.') },
        { value: 1 - Math.pow(3 / 4, 4), message: L('Du hast die vier Paare benachbarter Würfe behandelt, als hätten sie nichts miteinander zu tun. Sie überlappen sich aber: Das 1./2. und das 2./3. Paar teilen sich den zweiten Wurf.', 'You treated the four pairs of neighbouring tosses as if they had nothing to do with each other. But they overlap: the 1st/2nd and the 2nd/3rd pair share the second toss.') },
        { value: 0.5, message: L('Das gilt für vier Würfe (8 von 16 Folgen). Bei fünf Würfen kommen weitere Folgen mit KK hinzu.', 'That holds for four tosses (8 of 16 sequences). With five tosses more sequences with HH come in.') }
      ],
      hints: [
        L('Zähle die Folgen, die zweimal Kopf hintereinander <em>vermeiden</em>, und nimm dann das Gegenereignis.', 'Count the sequences that <em>avoid</em> two heads in a row, then take the complement.'),
        L('Fang klein an: Wie viele solche Folgen gibt es bei 1, 2 und 3 Würfen? Siehst du ein Muster?', 'Start small: how many such sequences are there with 1, 2 and 3 tosses? Do you see a pattern?'),
        L('Eine Folge ohne KK endet entweder auf Z oder auf ZK. Was darf jeweils davor stehen?', 'A sequence without HH ends either in T or in TH. What may stand before each ending?')
      ],
      steps: [
        L(T`Gegenereignis: Zähle unter den \(2^5 = 32\) Folgen die ohne KK.`, T`Complement: among the \(2^5 = 32\) sequences, count those without HH.`),
        L('Kleine Fälle: Bei 1, 2, 3 Würfen gibt es 2, 3, 5 solche Folgen.', 'Small cases: with 1, 2, 3 tosses there are 2, 3, 5 such sequences.'),
        L(T`Rekursion: \(a_n = a_{n-1} + a_{n-2}\) (Ende Z oder ZK), also \(a_4 = 8\) und \(a_5 = 13\).`, T`Recursion: \(a_n = a_{n-1} + a_{n-2}\) (ending T or TH), so \(a_4 = 8\) and \(a_5 = 13\).`),
        L(T`\(P(\text{KK irgendwo}) = 1 - \tfrac{13}{32} = ${fr(hh5, 32)}\).`, T`\(P(\text{HH somewhere}) = 1 - \tfrac{13}{32} = ${fr(hh5, 32)}\).`)
      ],
      solution: L(T`<p>Leichter ist es, die Folgen <em>ohne</em> zweimal Kopf hintereinander zu zählen. Sei \(a_n\) ihre Anzahl bei n Würfen. Kleine Fälle: \(a_1 = ${free[0]}\) (K, Z), \(a_2 = ${free[1]}\) (KZ, ZK, ZZ), \(a_3 = ${free[2]}\).</p><p>Warum es so weitergeht: Eine Folge ohne KK endet entweder auf Z – davor steht dann irgendeine solche Folge der Länge n − 1 – oder auf K. Dann muss der Wurf davor Z sein, und davor steht irgendeine solche Folge der Länge n − 2. Also \(a_n = a_{n-1} + a_{n-2}\): \(a_4 = ${free[3]}\), \(a_5 = ${free[4]}\).</p>\[\begin{aligned}&P(\text{KK irgendwo}) \\ &\quad = 1 - \frac{${free[4]}}{32} \\ &\quad = ${fr(hh5, 32)}.\end{aligned}\]<p>Plausibel: Bei vier Würfen vermeiden ${free[3]} von 16 Folgen KK, die Wahrscheinlichkeit ist dort ½. Mit einem Wurf mehr steigt sie, wie es sein muss.</p>`,
        T`<p>It is easier to count the sequences <em>without</em> two heads in a row. Let \(a_n\) be their number for n tosses. Small cases: \(a_1 = ${free[0]}\) (H, T), \(a_2 = ${free[1]}\) (HT, TH, TT), \(a_3 = ${free[2]}\).</p><p>Why it goes on like this: a sequence without HH either ends in T – before it stands any such sequence of length n − 1 – or ends in H. Then the toss before must be T, and before that stands any such sequence of length n − 2. So \(a_n = a_{n-1} + a_{n-2}\): \(a_4 = ${free[3]}\), \(a_5 = ${free[4]}\).</p>\[\begin{aligned}&P(\text{HH somewhere}) \\ &\quad = 1 - \frac{${free[4]}}{32} \\ &\quad = ${fr(hh5, 32)}.\end{aligned}\]<p>Sanity check: with four tosses ${free[3]} of 16 sequences avoid HH, so the probability there is ½. With one more toss it rises, as it must.</p>`),
      followUps: [
        { q: L('Und bei zehn Würfen?', 'And with ten tosses?'),
          a: L(T`Die Rekursion weiterführen: ${free.join(', ')}. Also \(1 - \tfrac{${free[9]}}{1024} = ${fr(1024 - free[9], 1024)}\).`,
            T`Continue the recursion: ${free.join(', ')}. So \(1 - \tfrac{${free[9]}}{1024} = ${fr(1024 - free[9], 1024)}\).`) },
        { q: L('Wie wahrscheinlich kommt bei fünf Würfen dreimal Kopf hintereinander vor?', 'How likely are three heads in a row somewhere in five tosses?'),
          a: L(T`Folgen ohne KKK enden auf Z, ZK oder ZKK, also \(b_n = b_{n-1} + b_{n-2} + b_{n-3}\) mit \(b_1 = 2\), \(b_2 = 4\), \(b_3 = 7\): \(b_4 = 13\), \(b_5 = ${32 - hhh5}\). Also \(1 - \tfrac{${32 - hhh5}}{32} = ${fr(hhh5, 32)}\).`,
            T`Sequences without HHH end in T, TH or THH, so \(b_n = b_{n-1} + b_{n-2} + b_{n-3}\) with \(b_1 = 2\), \(b_2 = 4\), \(b_3 = 7\): \(b_4 = 13\), \(b_5 = ${32 - hhh5}\). So \(1 - \tfrac{${32 - hhh5}}{32} = ${fr(hhh5, 32)}\).`) }
      ]
    }
  ]);

  // ---------- Level 2: Bedingte Wahrscheinlichkeit und Unabhängigkeit ----------

  // Two cards from 52 with 4 aces.
  const bothAces = (4 / 52) * (3 / 51);                     // 1/221
  const noAce = (48 / 52) * (47 / 51);                      // 188/221
  const someAce = 1 - noAce;                                // 33/221

  // Bid and ask fills in the next minute, independent.
  const pBid = 0.3;
  const pAsk = 0.4;
  const bothFilled = pBid * pAsk;                           // 0.12
  const someFilled = 1 - (1 - pBid) * (1 - pAsk);           // 0.58
  const bidOnly = pBid * (1 - pAsk);                        // 0.18
  const askOnly = (1 - pBid) * pAsk;                        // 0.28

  // 5 green and 3 grey tokens, two drawn without replacement.
  const greenGreen = (5 / 8) * (4 / 7);                     // 20/56
  const greyGreen = (3 / 8) * (5 / 7);                      // 15/56
  const secondGreen = greenGreen + greyGreen;               // 35/56 = 5/8

  register(2, [
    {
      id: 'w2-i1',
      title: L('Drei Chips mit zwei Seiten', 'Three two-sided chips'),
      difficulty: 1,
      tags: ['conditional', 'counting'],
      prompt: L('<p>In einem Beutel liegen drei Chips: einer ist auf beiden Seiten blau, einer auf beiden Seiten weiß, und einer ist auf einer Seite blau und auf der anderen weiß. Ich ziehe zufällig einen Chip und lege ihn mit einer zufälligen Seite nach oben auf den Tisch. Du siehst eine blaue Seite. Wie wahrscheinlich ist auch die Rückseite blau?</p>',
        '<p>A bag holds three chips: one is blue on both sides, one is white on both sides, and one is blue on one side and white on the other. I draw a chip at random and put it on the table with a random side up. You see a blue side. How likely is it that the other side is blue as well?</p>'),
      answer: 2 / 3,
      answerText: m(fr(2, 3)),
      mistakes: [
        { value: 0.5, message: L('Zwei Chips kommen noch in Frage, aber nicht gleich wahrscheinlich: Der blau-blaue Chip zeigt immer Blau, der gemischte nur in der Hälfte der Fälle.', 'Two chips are still possible, but not equally likely: the blue–blue chip always shows blue, the mixed one only half of the time.') },
        { value: 1 / 3, message: L('Das ist die Wahrscheinlichkeit für den blau-blauen Chip, bevor du etwas gesehen hast. Die blaue Seite ist eine Information.', 'That is the probability of the blue–blue chip before you have seen anything. The blue side is information.') }
      ],
      hints: [
        L('Zähle nicht Chips, sondern Seiten: Welche Seiten könnten die sein, die du gerade siehst?', 'Do not count chips, count sides: which sides could be the one you are looking at?'),
        L('Alle sechs Seiten liegen gleich wahrscheinlich oben. Wie viele davon sind blau?', 'All six sides are equally likely to be on top. How many of them are blue?'),
        L('Was ist bei jeder blauen Seite auf der Rückseite?', 'For each blue side: what is on its back?')
      ],
      steps: [
        L('Jede der sechs Seiten liegt mit derselben Wahrscheinlichkeit oben.', 'Each of the six sides is equally likely to be on top.'),
        L('Die Bedingung schränkt auf die drei blauen Seiten ein.', 'The condition narrows this to the three blue sides.'),
        L('Zwei der drei gehören zum blau-blauen Chip, nur bei einer ist die Rückseite weiß.', 'Two of the three belong to the blue–blue chip; only one has a white back.'),
        L(T`Also \(P(\text{Rückseite blau} \mid \text{oben blau}) = \tfrac23\).`, T`So \(P(\text{back blue} \mid \text{top blue}) = \tfrac23\).`)
      ],
      solution: L(T`<p>Jede der sechs Seiten liegt mit derselben Wahrscheinlichkeit oben. Dass oben Blau liegt, schränkt auf die drei blauen Seiten ein: zwei auf dem blau-blauen Chip, eine auf dem gemischten. Nur bei der blauen Seite des gemischten Chips ist die Rückseite weiß. Also</p>\[\begin{aligned}&P(\text{Rückseite blau} \mid \text{oben blau}) \\ &\quad = ${fr(2, 3)}.\end{aligned}\]<p>Dasselbe mit der Formel: \(P(\text{oben blau}) = \tfrac36\) und \(P(\text{blau-blauer Chip und oben blau}) = \tfrac13\), also \(\tfrac{1/3}{1/2} = \tfrac23\).</p><p>Die verlockende Antwort ½ behandelt die zwei möglichen Chips als gleich wahrscheinlich. Der blau-blaue Chip macht „oben blau“ aber doppelt so wahrscheinlich wie der gemischte.</p>`,
        T`<p>Each of the six sides is equally likely to be on top. Knowing that blue is on top narrows this to the three blue sides: two on the blue–blue chip, one on the mixed chip. Only for the blue side of the mixed chip is the back white. So</p>\[\begin{aligned}&P(\text{back blue} \mid \text{top blue}) \\ &\quad = ${fr(2, 3)}.\end{aligned}\]<p>The same with the formula: \(P(\text{top blue}) = \tfrac36\) and \(P(\text{blue–blue chip and top blue}) = \tfrac13\), so \(\tfrac{1/3}{1/2} = \tfrac23\).</p><p>The tempting answer ½ treats the two possible chips as equally likely. But the blue–blue chip makes “top blue” twice as likely as the mixed chip does.</p>`),
      followUps: [
        { q: L('Ich lege einen zweiten gemischten Chip (blau/weiß) dazu. Du siehst wieder Blau. Wie wahrscheinlich ist die Rückseite blau?', 'I add a second mixed chip (blue/white). You see blue again. How likely is it that the back is blue?'),
          a: L(T`Jetzt gibt es vier blaue Seiten: zwei auf dem blau-blauen Chip, je eine auf den gemischten. Also \(\tfrac24 = \tfrac12\).`, T`Now there are four blue sides: two on the blue–blue chip, one on each mixed chip. So \(\tfrac24 = \tfrac12\).`) },
        { q: L('Zurück zu drei Chips. Diesmal lege ich den Chip nicht hin: Du fragst mich, ob er mindestens eine blaue Seite hat, ich schaue nach und sage „Ja“. Wie wahrscheinlich sind beide Seiten blau?', 'Back to three chips. This time I do not put the chip down: you ask me whether it has at least one blue side, I look and say “yes”. How likely is it that both sides are blue?'),
          a: L('½. Jetzt kommen der blau-blaue und der gemischte Chip gleich wahrscheinlich in Frage, denn bei beiden lautet die Antwort immer „Ja“. Wie eine Information zustande kommt, ändert die Antwort.', '½. Now the blue–blue chip and the mixed chip are equally likely, because for both the answer is always “yes”. How a piece of information comes about changes the answer.') }
      ]
    },
    {
      id: 'w2-i2',
      title: L('Zwei Karten, mindestens ein Ass', 'Two cards, at least one ace'),
      difficulty: 2,
      tags: ['conditional', 'counting'],
      prompt: L('<p>Aus einem gut gemischten Stapel von 52 Karten (darunter 4 Asse) ziehe ich zwei Karten. Du fragst mich: „Ist mindestens ein Ass dabei?“ Ich schaue nach und sage wahrheitsgemäß: „Ja.“ Wie wahrscheinlich sind beide Karten Asse?</p>',
        '<p>From a well-shuffled deck of 52 cards (4 of them aces) I draw two cards. You ask me: “Is there at least one ace?” I look and answer truthfully: “Yes.” How likely is it that both cards are aces?</p>'),
      answer: bothAces / someAce,
      answerText: m(fr(1, 33, 4)),
      mistakes: [
        { value: 3 / 51, message: L('So wäre es, wenn du wüsstest, dass die <em>erste</em> Karte ein Ass ist. „Mindestens eine“ ist eine schwächere Information: Sie umfasst auch die Hände, in denen nur die zweite Karte ein Ass ist.', 'That would be the answer if you knew that the <em>first</em> card is an ace. “At least one” is weaker information: it also covers the hands in which only the second card is an ace.') },
        { value: bothAces, message: L('Das ist P(zwei Asse), bevor du etwas gehört hast. Du musst noch durch P(mindestens ein Ass) teilen.', 'That is P(two aces) before you have heard anything. You still have to divide by P(at least one ace).') }
      ],
      hints: [
        L('Schreib die Frage als P(beide Asse | mindestens ein Ass) und nutze die Formel für die bedingte Wahrscheinlichkeit.', 'Write the question as P(both aces | at least one ace) and use the formula for conditional probability.'),
        L('„Beide Asse“ ist in „mindestens ein Ass“ enthalten. Was ist also der Schnitt der beiden Ereignisse?', '“Both aces” is contained in “at least one ace”. So what is the intersection of the two events?'),
        L('P(mindestens ein Ass) geht am leichtesten über das Gegenereignis: zweimal kein Ass, ohne Zurücklegen.', 'P(at least one ace) is easiest via the complement: no ace twice, without replacement.')
      ],
      steps: [
        L(T`\(P(\text{beide} \mid \ge 1) = P(\text{beide}) / P(\ge 1)\), denn „beide“ liegt in „mindestens eins“.`, T`\(P(\text{both} \mid \ge 1) = P(\text{both}) / P(\ge 1)\), because “both” lies inside “at least one”.`),
        L(T`\(P(\text{beide}) = \tfrac{4}{52} \cdot \tfrac{3}{51} = \tfrac{1}{221}\).`, T`\(P(\text{both}) = \tfrac{4}{52} \cdot \tfrac{3}{51} = \tfrac{1}{221}\).`),
        L(T`\(P(\ge 1) = 1 - \tfrac{48}{52} \cdot \tfrac{47}{51} = 1 - \tfrac{188}{221} = \tfrac{33}{221}\).`, T`\(P(\ge 1) = 1 - \tfrac{48}{52} \cdot \tfrac{47}{51} = 1 - \tfrac{188}{221} = \tfrac{33}{221}\).`),
        L(T`Quotient: \(\tfrac{1/221}{33/221} = ${fr(1, 33, 4)}\).`, T`Ratio: \(\tfrac{1/221}{33/221} = ${fr(1, 33, 4)}\).`)
      ],
      solution: L(T`<p>Gesucht ist \(P(\text{beide Asse} \mid \text{mindestens ein Ass})\). Da „beide Asse“ in „mindestens ein Ass“ enthalten ist, ist der Schnitt einfach „beide Asse“:</p>\[\begin{aligned}P(\text{beide}) &= \frac{4}{52} \cdot \frac{3}{51} \\ &= \frac{1}{221}, \\ P(\ge 1) &= 1 - \frac{48}{52} \cdot \frac{47}{51} \\ &= \frac{33}{221}.\end{aligned}\]\[\begin{aligned}P(\text{beide} \mid \ge 1) &= \frac{1/221}{33/221} \\ &= ${fr(1, 33, 4)}.\end{aligned}\]<p>Mit Anzahlen: Von den \(52 \cdot 51 = 2652\) geordneten Paaren enthalten \(2652 - 48 \cdot 47 = 396\) mindestens ein Ass, und \(4 \cdot 3 = 12\) davon bestehen aus zwei Assen: \(\tfrac{12}{396} = \tfrac{1}{33}\).</p><p>Plausibel: Die Antwort liegt zwischen \(\tfrac{1}{221}\) (ohne Information) und \(\tfrac{1}{17}\) (die erste Karte ist ein Ass). „Mindestens eins“ hilft, aber weniger als „die erste“.</p>`,
        T`<p>We want \(P(\text{both aces} \mid \text{at least one ace})\). Since “both aces” is contained in “at least one ace”, the intersection is simply “both aces”:</p>\[\begin{aligned}P(\text{both}) &= \frac{4}{52} \cdot \frac{3}{51} \\ &= \frac{1}{221}, \\ P(\ge 1) &= 1 - \frac{48}{52} \cdot \frac{47}{51} \\ &= \frac{33}{221}.\end{aligned}\]\[\begin{aligned}P(\text{both} \mid \ge 1) &= \frac{1/221}{33/221} \\ &= ${fr(1, 33, 4)}.\end{aligned}\]<p>With counts: of the \(52 \cdot 51 = 2652\) ordered pairs, \(2652 - 48 \cdot 47 = 396\) contain at least one ace, and \(4 \cdot 3 = 12\) of them consist of two aces: \(\tfrac{12}{396} = \tfrac{1}{33}\).</p><p>Sanity check: the answer lies between \(\tfrac{1}{221}\) (no information) and \(\tfrac{1}{17}\) (the first card is an ace). “At least one” helps, but less than “the first”.</p>`),
      followUps: [
        { q: L('Stattdessen fragst du, ob die <em>erste</em> Karte ein Ass ist, und ich sage „Ja“. Wie wahrscheinlich sind jetzt beide Asse?', 'Instead you ask whether the <em>first</em> card is an ace, and I say “yes”. How likely is it now that both are aces?'),
          a: L(T`Die zweite Karte ist eine der übrigen 51, darunter 3 Asse: \(\tfrac{3}{51} = ${fr(1, 17)}\) – fast doppelt so viel wie bei „mindestens eins“.`, T`The second card is one of the remaining 51, 3 of them aces: \(\tfrac{3}{51} = ${fr(1, 17)}\) – almost twice as much as with “at least one”.`) },
        { q: L('Und wenn du fragst, ob das Pik-Ass dabei ist, und ich „Ja“ sage?', 'And if you ask whether the ace of spades is among them, and I say “yes”?'),
          a: L(T`Dann ist die andere Karte mit gleicher Wahrscheinlichkeit jede der übrigen 51, also wieder \(\tfrac{3}{51} = \tfrac{1}{17}\). Ein bestimmtes Ass zu nennen verrät mehr als „mindestens ein Ass“.`, T`Then the other card is equally likely to be any of the other 51, so again \(\tfrac{3}{51} = \tfrac{1}{17}\). Naming a particular ace tells you more than “at least one ace”.`) }
      ]
    },
    {
      id: 'w2-i3',
      title: L('Wurden beide Seiten gefüllt?', 'Were both sides filled?'),
      difficulty: 2,
      tags: ['conditional', 'market-making'],
      prompt: L(T`<p>Du quotierst einen Bid und einen Ask. In der nächsten Minute wird der Bid mit Wahrscheinlichkeit ${num(pBid)} gefüllt und der Ask mit ${num(pAsk)}, unabhängig voneinander. Eine Minute später meldet dein System nur, dass es mindestens einen Fill gab, aber nicht, auf welcher Seite. Wie wahrscheinlich wurden beide gefüllt – du hast also den Spread verdient, ohne Inventar zu behalten?</p>`,
        T`<p>You quote a bid and an ask. In the next minute the bid is filled with probability ${num(pBid)} and the ask with ${num(pAsk)}, independently of each other. A minute later your system reports only that there was at least one fill, not on which side. How likely is it that both were filled – so you earned the spread without keeping inventory?</p>`),
      answer: bothFilled / someFilled,
      answerText: m(fr(6, 29)),
      mistakes: [
        { value: bothFilled, message: L('Das ist P(beide), bevor du etwas weißt. Bedinge noch auf „mindestens eine Seite“.', 'That is P(both) before you know anything. You still have to condition on “at least one side”.') },
        { value: bothFilled / (pBid + pAsk), message: L(T`Der Nenner P(mindestens eine) ist nicht \(${tex(pBid)} + ${tex(pAsk)}\): Dabei wird der Fall „beide“ doppelt gezählt.`, T`The denominator P(at least one) is not \(${tex(pBid)} + ${tex(pAsk)}\): that counts the case “both” twice.`) },
        { value: pAsk, message: L('Das ist P(Ask gefüllt | Bid gefüllt). Du weißt aber nur, dass mindestens eine Seite gefüllt wurde.', 'That is P(ask filled | bid filled). But you only know that at least one side was filled.') }
      ],
      hints: [
        L('Gesucht ist P(beide | mindestens eine). Welche Formel macht daraus zwei unbedingte Wahrscheinlichkeiten?', 'You want P(both | at least one). Which formula turns this into two unconditional probabilities?'),
        L('Die Unabhängigkeit liefert P(beide) sofort.', 'Independence gives P(both) at once.'),
        L('P(mindestens eine) geht am leichtesten als 1 − P(keine).', 'P(at least one) is easiest as 1 − P(none).')
      ],
      steps: [
        L(T`\(P(\text{beide} \mid \ge 1) = P(\text{beide}) / P(\ge 1)\), weil „beide“ in „mindestens eine“ liegt.`, T`\(P(\text{both} \mid \ge 1) = P(\text{both}) / P(\ge 1)\), because “both” lies inside “at least one”.`),
        L(T`Unabhängigkeit: \(P(\text{beide}) = ${tex(pBid)} \cdot ${tex(pAsk)} = ${tex(bothFilled)}\).`, T`Independence: \(P(\text{both}) = ${tex(pBid)} \cdot ${tex(pAsk)} = ${tex(bothFilled)}\).`),
        L(T`\(P(\ge 1) = 1 - ${tex(1 - pBid)} \cdot ${tex(1 - pAsk)} = ${tex(someFilled)}\).`, T`\(P(\ge 1) = 1 - ${tex(1 - pBid)} \cdot ${tex(1 - pAsk)} = ${tex(someFilled)}\).`),
        L(T`Quotient: \(\tfrac{${tex(bothFilled)}}{${tex(someFilled)}} = ${fr(6, 29)}\).`, T`Ratio: \(\tfrac{${tex(bothFilled)}}{${tex(someFilled)}} = ${fr(6, 29)}\).`)
      ],
      solution: L(T`<p>„Beide gefüllt“ ist in „mindestens eine gefüllt“ enthalten, also</p>\[P(\text{beide} \mid \ge 1) = \frac{P(\text{beide})}{P(\ge 1)}.\]<p>Wegen der Unabhängigkeit ist \(P(\text{beide}) = ${tex(pBid)} \cdot ${tex(pAsk)} = ${tex(bothFilled)}\). Keine Seite wird mit \(${tex(1 - pBid)} \cdot ${tex(1 - pAsk)} = ${tex((1 - pBid) * (1 - pAsk))}\) gefüllt, also \(P(\ge 1) = ${tex(someFilled)}\).</p>\[\begin{aligned}P(\text{beide} \mid \ge 1) &= \frac{${tex(bothFilled)}}{${tex(someFilled)}} \\ &= ${fr(6, 29)}.\end{aligned}\]<p>Plausibel: mehr als die unbedingten ${num(bothFilled)}, weil die Minuten ganz ohne Fill wegfallen. Trotzdem klein, denn einseitige Fills sind viel häufiger: \(${tex(bidOnly)} + ${tex(askOnly)} = ${tex(bidOnly + askOnly)}\). Meistens bleibt dir also Inventar.</p>`,
        T`<p>“Both filled” is contained in “at least one filled”, so</p>\[P(\text{both} \mid \ge 1) = \frac{P(\text{both})}{P(\ge 1)}.\]<p>By independence, \(P(\text{both}) = ${tex(pBid)} \cdot ${tex(pAsk)} = ${tex(bothFilled)}\). Neither side is filled with \(${tex(1 - pBid)} \cdot ${tex(1 - pAsk)} = ${tex((1 - pBid) * (1 - pAsk))}\), so \(P(\ge 1) = ${tex(someFilled)}\).</p>\[\begin{aligned}P(\text{both} \mid \ge 1) &= \frac{${tex(bothFilled)}}{${tex(someFilled)}} \\ &= ${fr(6, 29)}.\end{aligned}\]<p>Sanity check: more than the unconditional ${num(bothFilled)}, because the minutes without any fill drop out. Still small, since one-sided fills are much more common: \(${tex(bidOnly)} + ${tex(askOnly)} = ${tex(bidOnly + askOnly)}\). Most of the time you are left with inventory.</p>`),
      followUps: [
        { q: L('Du erfährst: Der Bid wurde gefüllt. Wie wahrscheinlich wurde auch der Ask gefüllt?', 'You learn that the bid was filled. How likely is it that the ask was filled too?'),
          a: L(T`\(${tex(pAsk)}\). Wegen der Unabhängigkeit sagt der Fill am Bid nichts über den Ask.`, T`\(${tex(pAsk)}\). By independence, the fill on the bid tells you nothing about the ask.`) },
        { q: L('Genau eine Seite wurde gefüllt. Wie wahrscheinlich war es der Bid?', 'Exactly one side was filled. How likely is it that it was the bid?'),
          a: L(T`Nur Bid: \(${tex(pBid)} \cdot ${tex(1 - pAsk)} = ${tex(bidOnly)}\), nur Ask: \(${tex(1 - pBid)} \cdot ${tex(pAsk)} = ${tex(askOnly)}\). Also \(\tfrac{${tex(bidOnly)}}{${tex(bidOnly + askOnly)}} = ${fr(9, 23)}\).`,
            T`Bid only: \(${tex(pBid)} \cdot ${tex(1 - pAsk)} = ${tex(bidOnly)}\), ask only: \(${tex(1 - pBid)} \cdot ${tex(pAsk)} = ${tex(askOnly)}\). So \(\tfrac{${tex(bidOnly)}}{${tex(bidOnly + askOnly)}} = ${fr(9, 23)}\).`) }
      ]
    },
    {
      id: 'w2-i4',
      title: L('Was der zweite Zug über den ersten verrät', 'What the second draw says about the first'),
      difficulty: 3,
      tags: ['conditional', 'symmetry'],
      prompt: L('<p>In einer Schachtel liegen 5 grüne und 3 graue Marken. Ich ziehe nacheinander zwei Marken ohne Zurücklegen und zeige dir nur die <em>zweite</em>: Sie ist grün. Wie wahrscheinlich war auch die erste grün?</p>',
        '<p>A box holds 5 green and 3 grey tokens. I draw two tokens one after the other without replacement and show you only the <em>second</em>: it is green. How likely is it that the first one was green as well?</p>'),
      answer: greenGreen / secondGreen,
      answerText: m(fr(4, 7)),
      mistakes: [
        { value: 5 / 8, message: L('Das übersieht, was du gesehen hast. Eine grüne zweite Marke lässt für den ersten Zug weniger grüne übrig – auch wenn der erste Zug früher war.', 'That ignores what you were shown. A green second token leaves fewer green ones for the first draw – even though the first draw came earlier.') },
        { value: greenGreen, message: L('Das ist P(beide grün). Teile noch durch P(zweite grün).', 'That is P(both green). You still have to divide by P(second green).') },
        { value: 5 / 7, message: L('Die zweite Marke ist grün, also bleiben für den ersten Platz nur 4 grüne unter 7 Marken.', 'The second token is green, so only 4 green ones are left among 7 tokens for the first place.') }
      ],
      hints: [
        L('Schreib es als P(erste grün | zweite grün) = P(beide grün) / P(zweite grün).', 'Write it as P(first green | second green) = P(both green) / P(second green).'),
        L('P(zweite grün): Addiere die beiden Pfade „grün, grün“ und „grau, grün“.', 'P(second green): add the two paths “green, green” and “grey, green”.'),
        L('Oder überlege: Bevor jemand etwas zeigt – unterscheidet sich der zweite Zug überhaupt vom ersten?', 'Or think: before anything is shown – is the second draw any different from the first?')
      ],
      steps: [
        L(T`Formel: \(P(G_1 \mid G_2) = P(G_1 \cap G_2) / P(G_2)\).`, T`Formula: \(P(G_1 \mid G_2) = P(G_1 \cap G_2) / P(G_2)\).`),
        L(T`\(P(G_1 \cap G_2) = \tfrac58 \cdot \tfrac47 = \tfrac{20}{56}\).`, T`\(P(G_1 \cap G_2) = \tfrac58 \cdot \tfrac47 = \tfrac{20}{56}\).`),
        L(T`\(P(G_2) = \tfrac{20}{56} + \tfrac38 \cdot \tfrac57 = \tfrac{35}{56} = \tfrac58\), genauso viel wie beim ersten Zug.`, T`\(P(G_2) = \tfrac{20}{56} + \tfrac38 \cdot \tfrac57 = \tfrac{35}{56} = \tfrac58\), just as for the first draw.`),
        L(T`Quotient \(\tfrac{20}{35} = \tfrac47\) – gleich \(P(G_2 \mid G_1)\), die Reihenfolge spielt keine Rolle.`, T`Ratio \(\tfrac{20}{35} = \tfrac47\) – equal to \(P(G_2 \mid G_1)\); the order does not matter.`)
      ],
      solution: L(T`<p>Mit \(G_1\), \(G_2\) für „erste grün“, „zweite grün“:</p>\[\begin{aligned}P(G_1 \cap G_2) &= \frac58 \cdot \frac47 \\ &= \frac{20}{56}, \\ P(G_2) &= \frac{20}{56} + \frac38 \cdot \frac57 \\ &= \frac{35}{56} \\ &= \frac58.\end{aligned}\]\[\begin{aligned}P(G_1 \mid G_2) &= \frac{20/56}{35/56} \\ &= ${fr(4, 7)}.\end{aligned}\]<p>Die Symmetrie erklärt, warum: Legt man die 8 Marken in zufälliger Reihenfolge aus, sind „erster“ und „zweiter Zug“ nur zwei Plätze. Weißt du, dass ein Platz grün ist, bleiben für jeden anderen Platz 4 grüne unter 7 Marken – egal, ob dieser Platz davor oder danach kommt. Deshalb ist \(P(G_1 \mid G_2) = P(G_2 \mid G_1) = \tfrac47\).</p><p>Plausibel: weniger als die ursprünglichen \(\tfrac58\), denn eine grüne Marke ist schon „verbraucht“.</p>`,
        T`<p>With \(G_1\), \(G_2\) for “first green”, “second green”:</p>\[\begin{aligned}P(G_1 \cap G_2) &= \frac58 \cdot \frac47 \\ &= \frac{20}{56}, \\ P(G_2) &= \frac{20}{56} + \frac38 \cdot \frac57 \\ &= \frac{35}{56} \\ &= \frac58.\end{aligned}\]\[\begin{aligned}P(G_1 \mid G_2) &= \frac{20/56}{35/56} \\ &= ${fr(4, 7)}.\end{aligned}\]<p>Symmetry explains why: lay the 8 tokens out in random order, and “first” and “second draw” are just two places. Knowing that one place is green leaves 4 green among 7 tokens for any other place – whether that place comes before or after. That is why \(P(G_1 \mid G_2) = P(G_2 \mid G_1) = \tfrac47\).</p><p>Sanity check: less than the original \(\tfrac58\), because one green token is already used up.</p>`),
      followUps: [
        { q: L('Ich ziehe alle 8 Marken nacheinander. Wie wahrscheinlich ist die letzte grün?', 'I draw all 8 tokens one after the other. How likely is it that the last one is green?'),
          a: L(T`\(\tfrac58\): Nach derselben Symmetrie hat jeder Platz in der Reihenfolge dieselbe Verteilung wie der erste.`, T`\(\tfrac58\): by the same symmetry, every place in the order has the same distribution as the first.`) },
        { q: L('Ich ziehe drei Marken und zeige dir: Die zweite und die dritte sind grün. Wie wahrscheinlich ist die erste grün?', 'I draw three tokens and show you that the second and the third are green. How likely is it that the first one is green?'),
          a: L(T`Zwei grüne Marken sind bekanntermaßen vergeben; für den ersten Platz bleiben 6 Marken, 3 davon grün: \(\tfrac36 = \tfrac12\).`, T`Two green tokens are known to be taken; 6 tokens remain for the first place, 3 of them green: \(\tfrac36 = \tfrac12\).`) }
      ]
    }
  ]);

  // ---------- Level 3: Bayes und Baumdiagramme ----------

  // 9 fair coins and one with two heads; three heads in three tosses.
  const pTwoHeaded = 1 / 10;
  const hhhFair = Math.pow(1 / 2, 3);
  const postCoin = pTwoHeaded / (pTwoHeaded + (1 - pTwoHeaded) * hhhFair);        // 8/17
  const nextHead = postCoin + (1 - postCoin) / 2;                                 // 25/34
  const postCoin4 = pTwoHeaded / (pTwoHeaded + (1 - pTwoHeaded) * Math.pow(1 / 2, 4));   // 16/25

  // First to roll a 6, alternating; you start.
  const firstSix = (1 / 6) / (1 - (5 / 6) * (5 / 6));                             // 6/11
  const firstSix3 = (1 / 6) / (1 - Math.pow(5 / 6, 3));                           // 36/91
  const sixAgainstFive = (1 / 6) / (1 - (5 / 6) * (4 / 6));                       // 3/8

  // Toxic flow and two alerts.
  const toxic = 0.01;
  const hitRate = 0.9;
  const falseRate = 0.05;
  const bothToxic = toxic * hitRate * hitRate;                                    // 0.0081
  const bothHarmless = (1 - toxic) * falseRate * falseRate;                       // 0.002475
  const postTwo = bothToxic / (bothToxic + bothHarmless);                         // 36/47
  const postOne = toxic * hitRate / (toxic * hitRate + (1 - toxic) * falseRate);  // 2/13
  const postMixed = toxic * hitRate * (1 - hitRate) / (toxic * hitRate * (1 - hitRate) + (1 - toxic) * falseRate * (1 - falseRate));
  const orders = 400000;                                                          // natural frequencies with whole counts
  const nToxic = Math.round(orders * toxic);                                      // 4000
  const nBothToxic = Math.round(orders * bothToxic);                              // 3240
  const nBothHarmless = Math.round(orders * bothHarmless);                        // 990

  // A binary contract paying 100 or 0, one third of traders informed.
  const informed = 1 / 3;
  const buyIfHigh = informed + (1 - informed) / 2;                                // 2/3
  const buyIfLow = (1 - informed) / 2;                                            // 1/3
  const afterBuy = 0.5 * buyIfHigh / (0.5 * buyIfHigh + 0.5 * buyIfLow);          // 2/3
  const afterTwoBuys = afterBuy * buyIfHigh / (afterBuy * buyIfHigh + (1 - afterBuy) * buyIfLow);   // 4/5
  const afterBuySell = afterBuy * buyIfLow / (afterBuy * buyIfLow + (1 - afterBuy) * buyIfHigh);    // 1/2

  register(3, [
    {
      id: 'w3-i1',
      title: L('Eine Münze mit zwei Köpfen im Beutel', 'A two-headed coin in the bag'),
      difficulty: 1,
      tags: ['bayes'],
      prompt: L('<p>In einem Beutel liegen 10 Münzen: 9 faire und eine mit Kopf auf beiden Seiten. Du nimmst zufällig eine Münze, wirfst sie dreimal und bekommst dreimal Kopf. Wie wahrscheinlich hältst du die Münze mit den zwei Köpfen in der Hand?</p>',
        '<p>A bag holds 10 coins: 9 fair ones and one with heads on both sides. You take a coin at random, toss it three times and get heads three times. How likely is it that you are holding the two-headed coin?</p>'),
      answer: postCoin,
      answerText: m(fr(8, 17)),
      mistakes: [
        { value: pTwoHeaded, message: L('Das ist die Wahrscheinlichkeit vor dem Werfen. Die drei Köpfe sind ein Hinweis, der sie verändert.', 'That is the probability before tossing. The three heads are evidence that changes it.') },
        { value: 1 - hhhFair, message: L('Das ist 1 − P(dreimal Kopf | fair). Gesucht ist aber P(zwei Köpfe | dreimal Kopf) – dafür brauchst du die Anteile der Münzen.', 'That is 1 − P(three heads | fair). But the question asks for P(two-headed | three heads) – for that you need the shares of the coins.') },
        { value: pTwoHeaded / (pTwoHeaded + (1 - pTwoHeaded) / 2), message: L('Das wäre die Antwort nach einem einzigen Kopf. Jeder der drei Würfe zählt.', 'That would be the answer after a single head. Each of the three tosses counts.') }
      ],
      hints: [
        L('Zeichne einen Baum: zuerst die Art der Münze, dann die drei Würfe.', 'Draw a tree: first the type of coin, then the three tosses.'),
        L('Wie wahrscheinlich ist dreimal Kopf mit einer fairen Münze, wie wahrscheinlich mit der Münze mit zwei Köpfen?', 'How likely are three heads with a fair coin, and with the two-headed coin?'),
        L('Bayes: Welcher Anteil der Wahrscheinlichkeit für „dreimal Kopf“ stammt von der Münze mit zwei Köpfen?', 'Bayes: what share of the probability of “three heads” comes from the two-headed coin?')
      ],
      steps: [
        L(T`Vorher: \(\tfrac{1}{10}\) zwei Köpfe, \(\tfrac{9}{10}\) fair.`, T`Before: \(\tfrac{1}{10}\) two-headed, \(\tfrac{9}{10}\) fair.`),
        L(T`Dreimal Kopf hat Wahrscheinlichkeit 1 mit der besonderen Münze und \(\tfrac18\) mit einer fairen.`, T`Three heads have probability 1 with the special coin and \(\tfrac18\) with a fair one.`),
        L(T`Totale Wahrscheinlichkeit: \(\tfrac{1}{10} + \tfrac{9}{10} \cdot \tfrac18 = \tfrac{17}{80}\).`, T`Total probability: \(\tfrac{1}{10} + \tfrac{9}{10} \cdot \tfrac18 = \tfrac{17}{80}\).`),
        L(T`Bayes: \(\tfrac{8/80}{17/80} = ${fr(8, 17)}\).`, T`Bayes: \(\tfrac{8/80}{17/80} = ${fr(8, 17)}\).`)
      ],
      solution: L(T`<p>Mit natürlichen Häufigkeiten: Stell dir 80 Durchgänge vor. In 8 davon ziehst du die Münze mit zwei Köpfen, und alle 8 zeigen dreimal Kopf. In 72 ziehst du eine faire Münze; dreimal Kopf kommt dort mit \(\tfrac18\) vor, also in 9 Durchgängen. Von den 17 Durchgängen mit dreimal Kopf stammen 8 von der besonderen Münze.</p>\[\begin{aligned}&P(\text{zwei Köpfe} \mid \text{KKK}) \\ &\quad = \frac{\tfrac{1}{10} \cdot 1}{\tfrac{1}{10} \cdot 1 + \tfrac{9}{10} \cdot \tfrac18} \\ &\quad = ${fr(8, 17)}.\end{aligned}\]<p>Plausibel: Aus 10 % werden fast 50 %. Drei Köpfe sind ein starker Hinweis, aber die vielen fairen Münzen halten die Antwort knapp unter ½.</p>`,
        T`<p>With natural frequencies: imagine 80 rounds. In 8 of them you take the two-headed coin, and all 8 show three heads. In 72 you take a fair coin; three heads happen there with \(\tfrac18\), so in 9 rounds. Of the 17 rounds with three heads, 8 come from the special coin.</p>\[\begin{aligned}&P(\text{two-headed} \mid \text{HHH}) \\ &\quad = \frac{\tfrac{1}{10} \cdot 1}{\tfrac{1}{10} \cdot 1 + \tfrac{9}{10} \cdot \tfrac18} \\ &\quad = ${fr(8, 17)}.\end{aligned}\]<p>Sanity check: 10% become almost 50%. Three heads are strong evidence, but the many fair coins keep the answer just below ½.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich zeigt der vierte Wurf Kopf?', 'How likely is it that the fourth toss shows heads?'),
          a: L(T`Totale Wahrscheinlichkeit über die zwei Münzarten: \(\tfrac{8}{17} \cdot 1 + \tfrac{9}{17} \cdot \tfrac12 = \tfrac{25}{34} ${is(nextHead, 3)}\).`, T`Total probability over the two kinds of coin: \(\tfrac{8}{17} \cdot 1 + \tfrac{9}{17} \cdot \tfrac12 = \tfrac{25}{34} ${is(nextHead, 3)}\).`) },
        { q: L('Wie viele Köpfe hintereinander brauchst du, bis die Münze mit zwei Köpfen wahrscheinlicher ist als eine faire?', 'How many heads in a row do you need before the two-headed coin is more likely than a fair one?'),
          a: L(T`Nach k Köpfen stehen sich \(\tfrac{1}{10} \cdot 1\) und \(\tfrac{9}{10} \cdot (\tfrac12)^k\) gegenüber. Die besondere Münze liegt vorn, sobald \(2^k > 9\), also ab k = 4: Dann ist ihre Wahrscheinlichkeit \(\tfrac{16}{25} ${is(postCoin4, 2)}\).`,
            T`After k heads, \(\tfrac{1}{10} \cdot 1\) stands against \(\tfrac{9}{10} \cdot (\tfrac12)^k\). The special coin is ahead once \(2^k > 9\), so from k = 4 on: then its probability is \(\tfrac{16}{25} ${is(postCoin4, 2)}\).`) },
        { q: L('Der vierte Wurf zeigt Zahl. Was nun?', 'The fourth toss shows tails. What now?'),
          a: L('Die Wahrscheinlichkeit für die Münze mit zwei Köpfen fällt auf 0: Sie kann keine Zahl zeigen. Ein einziger Gegenbeweis schlägt jede Menge Indizien.', 'The probability of the two-headed coin drops to 0: it cannot show tails. A single piece of contrary proof beats any amount of evidence.') }
      ]
    },
    {
      id: 'w3-i2',
      title: L('Wer würfelt zuerst eine Sechs?', 'Who rolls the first six?'),
      difficulty: 2,
      tags: ['recursion', 'conditional'],
      prompt: L('<p>Wir würfeln abwechselnd mit einem Würfel, du fängst an. Wer zuerst eine 6 würfelt, gewinnt. Wie wahrscheinlich gewinnst du?</p>',
        '<p>You and I take turns rolling one die, and you start. Whoever rolls the first 6 wins. How likely is it that you win?</p>'),
      answer: firstSix,
      answerText: m(fr(6, 11)),
      mistakes: [
        { value: 0.5, message: L('Anfangen ist ein Vorteil: Du hast in jeder Runde die erste Chance.', 'Starting is an advantage: you get the first chance in every round.') },
        { value: 1 / 6, message: L('Das ist nur dein erster Wurf. Wenn niemand eine 6 würfelt, geht das Spiel weiter.', 'That is only your first roll. If nobody rolls a 6, the game goes on.') },
        { value: 1 - firstSix, message: L('Das ist meine Gewinnwahrscheinlichkeit, nicht deine.', 'That is my probability of winning, not yours.') }
      ],
      hints: [
        L('Bedinge auf das, was in der ersten Runde passiert: dein Wurf, dann eventuell meiner.', 'Condition on what happens in the first round: your roll, then possibly mine.'),
        L('Würfelt in der ersten Runde keiner von uns eine 6, steht das Spiel genau wie am Anfang.', 'If neither of us rolls a 6 in the first round, the game stands exactly as at the start.'),
        L('Nenn deine Gewinnwahrscheinlichkeit p und stell eine Gleichung für p auf.', 'Call your probability of winning p and set up an equation for p.')
      ],
      steps: [
        L('Sei p die Wahrscheinlichkeit, dass du gewinnst.', 'Let p be the probability that you win.'),
        L(T`Erste Runde: Mit \(\tfrac16\) gewinnst du sofort; mit \(\tfrac56 \cdot \tfrac56\) würfelt keiner eine 6, und alles beginnt von vorn.`, T`First round: with \(\tfrac16\) you win at once; with \(\tfrac56 \cdot \tfrac56\) nobody rolls a 6 and everything starts again.`),
        L(T`Gleichung: \(p = \tfrac16 + \tfrac{25}{36}\, p\).`, T`Equation: \(p = \tfrac16 + \tfrac{25}{36}\, p\).`),
        L(T`Lösung: \(p = \tfrac{1/6}{11/36} = ${fr(6, 11)}\).`, T`Solution: \(p = \tfrac{1/6}{11/36} = ${fr(6, 11)}\).`)
      ],
      solution: L(T`<p>Sei p deine Gewinnwahrscheinlichkeit. Schau auf die erste Runde: Du würfelst mit \(\tfrac16\) sofort eine 6. Sonst würfle ich und treffe mit \(\tfrac16\). Würfeln wir beide keine 6 – Wahrscheinlichkeit \(\tfrac56 \cdot \tfrac56 = \tfrac{25}{36}\) –, stehen wir wieder am Anfang, und du gewinnst von dort mit p:</p>\[\begin{aligned}p &= \frac16 + \frac{25}{36}\, p \\ \Rightarrow\; p &= \frac{1/6}{11/36} \\ &= ${fr(6, 11)}.\end{aligned}\]<p>Kontrolle über die Anteile: In jeder Runde gewinnst du mit \(\tfrac16 = \tfrac{6}{36}\), ich mit \(\tfrac56 \cdot \tfrac16 = \tfrac{5}{36}\). Das Spiel endet in der ersten Runde mit einem Sieger, also gewinnst du im Verhältnis 6 : 5. Plausibel: über ½, weil du anfängst, aber nur knapp.</p>`,
        T`<p>Let p be your probability of winning. Look at the first round: with \(\tfrac16\) you roll a 6 at once. Otherwise I roll and hit with \(\tfrac16\). If neither of us rolls a 6 – probability \(\tfrac56 \cdot \tfrac56 = \tfrac{25}{36}\) – we are back at the start, and from there you win with p:</p>\[\begin{aligned}p &= \frac16 + \frac{25}{36}\, p \\ \Rightarrow\; p &= \frac{1/6}{11/36} \\ &= ${fr(6, 11)}.\end{aligned}\]<p>Check with the shares: in each round you win with \(\tfrac16 = \tfrac{6}{36}\), I win with \(\tfrac56 \cdot \tfrac16 = \tfrac{5}{36}\). The game ends in the first round that has a winner, so you win in the ratio 6 : 5. Sanity check: above ½ because you start, but only just.</p>`),
      followUps: [
        { q: L('Drei Spieler würfeln reihum, du zuerst. Wie wahrscheinlich gewinnst du?', 'Three players take turns, and you go first. How likely are you to win?'),
          a: L(T`Dieselbe Gleichung, nur kommt das Spiel erst nach drei Fehlwürfen zurück: \(p = \tfrac16 + (\tfrac56)^3 p\), also \(p = \tfrac{1/6}{1 - 125/216} = \tfrac{36}{91} ${is(firstSix3, 3)}\).`, T`The same equation, except that the game returns only after three misses: \(p = \tfrac16 + (\tfrac56)^3 p\), so \(p = \tfrac{1/6}{1 - 125/216} = \tfrac{36}{91} ${is(firstSix3, 3)}\).`) },
        { q: L('Wieder zu zweit: Du brauchst eine 6, mir reicht aber schon eine 5 oder 6. Wie wahrscheinlich gewinnst du jetzt?', 'Two players again: you need a 6, but a 5 or a 6 is enough for me. How likely are you to win now?'),
          a: L(T`\(p = \tfrac16 + \tfrac56 \cdot \tfrac46\, p\), also \(p = \tfrac{1/6}{1 - 20/36} = \tfrac38 ${is(sixAgainstFive, 3)}\). Der Vorteil des Anfangens gleicht meine besseren Chancen nicht mehr aus.`, T`\(p = \tfrac16 + \tfrac56 \cdot \tfrac46\, p\), so \(p = \tfrac{1/6}{1 - 20/36} = \tfrac38 ${is(sixAgainstFive, 3)}\). Starting first no longer makes up for my better odds.`) }
      ]
    },
    {
      id: 'w3-i3',
      title: L('Zwei Alarme bei derselben Order', 'Two alerts on the same order'),
      difficulty: 2,
      tags: ['bayes', 'market-making'],
      prompt: L(T`<p>Auf deinem Handelsplatz ist ${pct(toxic, 0)} des Orderflusses toxisch (informiert). Ein Alarm schlägt bei ${pct(hitRate, 0)} der toxischen Orders an, aber auch bei ${pct(falseRate, 0)} der harmlosen. Ein zweiter Alarm arbeitet genauso; bei einer toxischen wie bei einer harmlosen Order schlagen die beiden unabhängig voneinander an. Eine Order kommt herein, und <em>beide</em> Alarme schlagen an. Wie wahrscheinlich ist sie toxisch?</p>`,
        T`<p>On your venue ${pct(toxic, 0)} of the order flow is toxic (informed). An alert fires on ${pct(hitRate, 0)} of toxic orders, but also on ${pct(falseRate, 0)} of harmless ones. A second alert works the same way; for a toxic order as for a harmless one, the two fire independently of each other. An order comes in, and <em>both</em> alerts fire. How likely is it to be toxic?</p>`),
      answer: postTwo,
      answerText: m(fr(36, 47)),
      mistakes: [
        { value: postOne, message: L('Das ist das Ergebnis für einen einzigen Alarm. Der zweite, unabhängige Alarm ist ein weiterer Hinweis.', 'That is the result for a single alert. The second, independent alert is further evidence.') },
        { value: hitRate * hitRate, message: L(T`Das ist P(beide Alarme | toxisch). Es fehlt die Basisrate von ${pct(toxic, 0)}.`, T`That is P(both alerts | toxic). The base rate of ${pct(toxic, 0)} is missing.`) },
        { value: 1 - falseRate * falseRate, message: L('Das ist die Wahrscheinlichkeit, dass eine harmlose Order nicht beide Alarme auslöst – nicht die gesuchte Größe.', 'That is the probability that a harmless order does not set off both alerts – not what is asked.') }
      ],
      hints: [
        L(T`Natürliche Häufigkeiten helfen: Stell dir ${num(orders)} Orders vor.`, T`Natural frequencies help: imagine ${num(orders)} orders.`),
        L('Wie wahrscheinlich schlagen beide Alarme bei einer toxischen Order an, wie wahrscheinlich bei einer harmlosen?', 'How likely is it that both alerts fire on a toxic order, and on a harmless one?'),
        L('Bayes: Welcher Anteil der Orders mit zwei Alarmen ist toxisch?', 'Bayes: what share of the orders with two alerts is toxic?')
      ],
      steps: [
        L(T`\(P(\text{beide} \mid \text{toxisch}) = ${tex(hitRate)}^2 = ${tex(hitRate * hitRate)}\), \(P(\text{beide} \mid \text{harmlos}) = ${tex(falseRate)}^2 = ${tex(falseRate * falseRate)}\).`, T`\(P(\text{both} \mid \text{toxic}) = ${tex(hitRate)}^2 = ${tex(hitRate * hitRate)}\), \(P(\text{both} \mid \text{harmless}) = ${tex(falseRate)}^2 = ${tex(falseRate * falseRate)}\).`),
        L(T`Mit der Basisrate gewichten: \(${tex(toxic)} \cdot ${tex(hitRate * hitRate)} = ${tex(bothToxic, 6)}\) und \(${tex(1 - toxic)} \cdot ${tex(falseRate * falseRate)} = ${tex(bothHarmless, 6)}\).`, T`Weight by the base rate: \(${tex(toxic)} \cdot ${tex(hitRate * hitRate)} = ${tex(bothToxic, 6)}\) and \(${tex(1 - toxic)} \cdot ${tex(falseRate * falseRate)} = ${tex(bothHarmless, 6)}\).`),
        L(T`Bayes: \(\tfrac{${tex(bothToxic, 6)}}{${tex(bothToxic, 6)} + ${tex(bothHarmless, 6)}} = ${fr(36, 47)}\).`, T`Bayes: \(\tfrac{${tex(bothToxic, 6)}}{${tex(bothToxic, 6)} + ${tex(bothHarmless, 6)}} = ${fr(36, 47)}\).`),
        L(T`Vergleich: Ein Alarm allein ergibt nur \(${tex(postOne, 3)}\).`, T`Comparison: one alert alone gives only \(${tex(postOne, 3)}\).`)
      ],
      solution: L(T`<p>Stell dir ${num(orders)} Orders vor: ${num(nToxic)} toxische und ${num(orders - nToxic)} harmlose. Bei einer toxischen Order schlagen beide Alarme mit \(${tex(hitRate)} \cdot ${tex(hitRate)} = ${tex(hitRate * hitRate)}\) an, das sind ${num(nBothToxic)} Orders. Bei einer harmlosen mit \(${tex(falseRate)} \cdot ${tex(falseRate)} = ${tex(falseRate * falseRate)}\), das sind ${num(nBothHarmless)} Orders.</p>\[\begin{aligned}&P(\text{toxisch} \mid \text{zwei Alarme}) \\ &\quad = \frac{${nBothToxic}}{${nBothToxic} + ${nBothHarmless}} \\ &\quad = ${fr(36, 47)}.\end{aligned}\]<p>Zum Vergleich: Mit nur einem Alarm wären es \(\tfrac{${tex(toxic * hitRate, 4)}}{${tex(toxic * hitRate, 4)} + ${tex((1 - toxic) * falseRate, 4)}} = ${fr(2, 13)}\). Der erste Alarm hebt die Basisrate von ${pct(toxic, 0)} auf etwa ${pct(postOne, 0)}, der zweite von dort auf etwa ${pct(postTwo, 0)}. Bei seltenen Ereignissen braucht es mehrere unabhängige Hinweise.</p>`,
        T`<p>Imagine ${num(orders)} orders: ${num(nToxic)} toxic and ${num(orders - nToxic)} harmless. On a toxic order both alerts fire with \(${tex(hitRate)} \cdot ${tex(hitRate)} = ${tex(hitRate * hitRate)}\), that is ${num(nBothToxic)} orders. On a harmless one with \(${tex(falseRate)} \cdot ${tex(falseRate)} = ${tex(falseRate * falseRate)}\), that is ${num(nBothHarmless)} orders.</p>\[\begin{aligned}&P(\text{toxic} \mid \text{two alerts}) \\ &\quad = \frac{${nBothToxic}}{${nBothToxic} + ${nBothHarmless}} \\ &\quad = ${fr(36, 47)}.\end{aligned}\]<p>For comparison: with one alert only it would be \(\tfrac{${tex(toxic * hitRate, 4)}}{${tex(toxic * hitRate, 4)} + ${tex((1 - toxic) * falseRate, 4)}} = ${fr(2, 13)}\). The first alert lifts the base rate of ${pct(toxic, 0)} to about ${pct(postOne, 0)}, the second from there to about ${pct(postTwo, 0)}. With rare events you need several independent pieces of evidence.</p>`),
      followUps: [
        { q: L('Nur der erste Alarm schlägt an, der zweite bleibt still. Wie wahrscheinlich ist die Order toxisch?', 'Only the first alert fires; the second stays silent. How likely is it that the order is toxic?'),
          a: L(T`Toxisch: \(${tex(hitRate)} \cdot ${tex(1 - hitRate)} = ${tex(hitRate * (1 - hitRate))}\), harmlos: \(${tex(falseRate)} \cdot ${tex(1 - falseRate)} = ${tex(falseRate * (1 - falseRate))}\). Also \(\tfrac{${tex(toxic)} \cdot ${tex(hitRate * (1 - hitRate))}}{${tex(toxic)} \cdot ${tex(hitRate * (1 - hitRate))} + ${tex(1 - toxic)} \cdot ${tex(falseRate * (1 - falseRate))}} ${is(postMixed, 3)}\) – der stille Alarm hebt den anschlagenden fast auf.`,
            T`Toxic: \(${tex(hitRate)} \cdot ${tex(1 - hitRate)} = ${tex(hitRate * (1 - hitRate))}\), harmless: \(${tex(falseRate)} \cdot ${tex(1 - falseRate)} = ${tex(falseRate * (1 - falseRate))}\). So \(\tfrac{${tex(toxic)} \cdot ${tex(hitRate * (1 - hitRate))}}{${tex(toxic)} \cdot ${tex(hitRate * (1 - hitRate))} + ${tex(1 - toxic)} \cdot ${tex(falseRate * (1 - falseRate))}} ${is(postMixed, 3)}\) – the silent alert almost cancels the one that fired.`) },
        { q: L('Warum sind zwei Alarme in der Praxis oft nicht unabhängig, und was würde das ändern?', 'Why are two alerts often not independent in practice, and what would that change?'),
          a: L(T`Schauen beide auf ähnliche Merkmale (etwa die Ordergröße), löst eine große harmlose Order oft beide zugleich aus: \(P(\text{beide} \mid \text{harmlos})\) ist dann viel größer als \(${tex(falseRate)}^2\). Der zweite Alarm bringt weniger neue Information, und die Wahrscheinlichkeit liegt meist deutlich unter \(${tex(postTwo, 3)}\). Im Extremfall schlägt der zweite Alarm genau dann an, wenn der erste anschlägt; dann bringt er gar nichts, und es bleibt bei \(${fr(2, 13)}\). In der Praxis schätzt man \(P(\text{beide} \mid \text{harmlos})\) aus Daten, statt die Einzelraten zu multiplizieren.`,
            T`If both look at similar features (such as order size), a large harmless order often sets off both at once: \(P(\text{both} \mid \text{harmless})\) is then much larger than \(${tex(falseRate)}^2\). The second alert adds less new information, and the probability is usually well below \(${tex(postTwo, 3)}\). In the extreme case the second alert fires exactly when the first does; then it adds nothing, and the answer stays at \(${fr(2, 13)}\). In practice you estimate \(P(\text{both} \mid \text{harmless})\) from data instead of multiplying the single rates.`) }
      ]
    },
    {
      id: 'w3-i4',
      title: L('Dein Ask nach einem Kauf', 'Your ask after a buy'),
      difficulty: 3,
      tags: ['bayes', 'market-making'],
      prompt: L('<p>Ein Kontrakt zahlt 100 €, wenn ein bestimmtes Ereignis eintritt, sonst 0 €; du und der Markt halten beides für gleich wahrscheinlich. Ein Drittel der Händler kennt den Ausgang: Sie kaufen, wenn der Kontrakt 100 € zahlt, und verkaufen, wenn er 0 € zahlt. Die anderen kaufen oder verkaufen zufällig, je zur Hälfte. Eine Kauforder ist schon gekommen. Wie tief darfst du deinen Ask für die <em>nächste</em> Order setzen, ohne an Käufern im Mittel Geld zu verlieren?</p>',
        '<p>A contract pays €100 if a certain event happens and €0 otherwise; you and the market think both are equally likely. A third of the traders know the outcome: they buy if the contract pays €100 and sell if it pays €0. The others buy or sell at random, half and half. One buy order has already come in. What is the lowest ask you can quote for the <em>next</em> order without losing money to buyers on average?</p>'),
      answer: 100 * afterTwoBuys,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: '€',
      answerText: L(num(100 * afterTwoBuys) + ' €', '€' + num(100 * afterTwoBuys)),
      mistakes: [
        { value: 100 * afterBuy, message: L('Das ist der Wert nach der ersten Kauforder. Dein Ask wird aber nur von einem Käufer getroffen – und dieser zweite Kauf ist ein weiterer Hinweis auf 100 €. Bedinge auch darauf.', 'That is the value after the first buy. But only a buyer trades at your ask – and that second buy is further evidence for €100. Condition on it as well.') },
        { value: 50, message: L('Das ist der Wert vor jeder Order. Die erste Kauforder hat schon etwas verraten.', 'That is the value before any order. The first buy has already told you something.') }
      ],
      hints: [
        L('Zuerst: Wie wahrscheinlich ist eine Kauforder, wenn der Kontrakt 100 € zahlt, und wie wahrscheinlich, wenn er 0 € zahlt?', 'First: how likely is a buy order if the contract pays €100, and how likely if it pays €0?'),
        L('Aktualisiere das 50 : 50 mit der ersten Kauforder nach Bayes.', 'Update the 50 : 50 with the first buy, using Bayes.'),
        L('Dein Ask handelt nur, wenn die nächste Order ein Kauf ist. Bedinge also auch auf diesen Kauf.', 'Your ask trades only if the next order is a buy. So condition on that buy as well.')
      ],
      steps: [
        L(T`\(P(\text{Kauf} \mid 100) = \tfrac13 + \tfrac23 \cdot \tfrac12 = \tfrac23\), \(P(\text{Kauf} \mid 0) = \tfrac13\).`, T`\(P(\text{buy} \mid 100) = \tfrac13 + \tfrac23 \cdot \tfrac12 = \tfrac23\), \(P(\text{buy} \mid 0) = \tfrac13\).`),
        L(T`Nach dem ersten Kauf: \(P(100) = \tfrac{1/2 \cdot 2/3}{1/2 \cdot 2/3 + 1/2 \cdot 1/3} = \tfrac23\).`, T`After the first buy: \(P(100) = \tfrac{1/2 \cdot 2/3}{1/2 \cdot 2/3 + 1/2 \cdot 1/3} = \tfrac23\).`),
        L(T`Bedingt auf einen zweiten Kauf: \(P(100) = \tfrac{2/3 \cdot 2/3}{2/3 \cdot 2/3 + 1/3 \cdot 1/3} = \tfrac45\).`, T`Given a second buy: \(P(100) = \tfrac{2/3 \cdot 2/3}{2/3 \cdot 2/3 + 1/3 \cdot 1/3} = \tfrac45\).`),
        L(T`Ask, bei dem du im Mittel nicht verlierst: \(\tfrac45 \cdot 100 = ${tex(100 * afterTwoBuys)}\) €; ein Ask bei ${num(100 * afterBuy, 2)} € verlöre im Mittel ${num(100 * (afterTwoBuys - afterBuy), 2)} € pro Käufer.`, T`Break-even ask: \(\tfrac45 \cdot 100 = ${tex(100 * afterTwoBuys)}\) euros; an ask at €${num(100 * afterBuy, 2)} would lose €${num(100 * (afterTwoBuys - afterBuy), 2)} per buyer on average.`)
      ],
      solution: L(T`<p>Ein Kauf kommt bei „zahlt 100 €“ von allen Informierten und der Hälfte der übrigen: \(P(\text{Kauf} \mid 100) = \tfrac13 + \tfrac23 \cdot \tfrac12 = \tfrac23\). Bei „zahlt 0 €“ nur von der Hälfte der Uninformierten: \(P(\text{Kauf} \mid 0) = \tfrac13\).</p><p>Nach der ersten Kauforder ist \(P(100) = \tfrac{1/2 \cdot 2/3}{1/2 \cdot 2/3 + 1/2 \cdot 1/3} = ${fr(2, 3)}\), der Kontrakt also \(${tex(100 * afterBuy, 2)}\) € wert. Das ist aber noch nicht dein Ask: Dein Ask wird nur gehandelt, wenn die nächste Order ein Kauf ist, und dieser Kauf ist ein weiterer Hinweis auf 100 €:</p>\[\begin{aligned}&P(100 \mid \text{zwei Käufe}) \\ &\quad = \frac{\tfrac23 \cdot \tfrac23}{\tfrac23 \cdot \tfrac23 + \tfrac13 \cdot \tfrac13} \\ &\quad = ${fr(4, 5, 2)}.\end{aligned}\]<p>Der Ask, bei dem du an Käufern im Mittel nicht verlierst, ist der erwartete Wert unter der Bedingung dieses Kaufs: \(${tex(afterTwoBuys, 2)} \cdot 100 = ${tex(100 * afterTwoBuys)}\) €. Das ist adverse Selektion: Wer an deinem Ask kauft, weiß im Schnitt mehr als du. Plausibel: Gäbe es keine Informierten, verriete der Kauf nichts, und der Ask läge beim aktuellen Wert.</p>`,
        T`<p>If the contract pays €100, a buy comes from all informed traders and half of the others: \(P(\text{buy} \mid 100) = \tfrac13 + \tfrac23 \cdot \tfrac12 = \tfrac23\). If it pays €0, only from half of the uninformed: \(P(\text{buy} \mid 0) = \tfrac13\).</p><p>After the first buy, \(P(100) = \tfrac{1/2 \cdot 2/3}{1/2 \cdot 2/3 + 1/2 \cdot 1/3} = ${fr(2, 3)}\), so the contract is worth €${num(100 * afterBuy, 2)}. But that is not yet your ask: your ask trades only if the next order is a buy, and that buy is further evidence for €100:</p>\[\begin{aligned}&P(100 \mid \text{two buys}) \\ &\quad = \frac{\tfrac23 \cdot \tfrac23}{\tfrac23 \cdot \tfrac23 + \tfrac13 \cdot \tfrac13} \\ &\quad = ${fr(4, 5, 2)}.\end{aligned}\]<p>The break-even ask is the expected value given this buy: \(${tex(afterTwoBuys, 2)} \cdot 100 = ${tex(100 * afterTwoBuys)}\) euros. That is adverse selection: whoever buys at your ask knows more than you on average. Sanity check: without informed traders a buy would reveal nothing, and the ask would sit at the current value.</p>`),
      followUps: [
        { q: L('Und dein Bid für die nächste Order, nach dem einen Kauf bisher?', 'And your bid for the next order, after the one buy so far?'),
          a: L(T`Ein Verkauf ist ein Hinweis auf 0 €: \(P(100 \mid \text{Kauf, dann Verkauf}) = \tfrac{2/3 \cdot 1/3}{2/3 \cdot 1/3 + 1/3 \cdot 2/3} = ${fr(1, 2, 2)}\), also Bid ${num(100 * afterBuySell)} €. Dein Markt für die nächste Order ist ${num(100 * afterBuySell)} zu ${num(100 * afterTwoBuys)}: breit, weil ein Drittel der Händler mehr weiß.`,
            T`A sell is evidence for €0: \(P(100 \mid \text{buy, then sell}) = \tfrac{2/3 \cdot 1/3}{2/3 \cdot 1/3 + 1/3 \cdot 2/3} = ${fr(1, 2, 2)}\), so the bid is €${num(100 * afterBuySell)}. Your market for the next order is ${num(100 * afterBuySell)} at ${num(100 * afterTwoBuys)}: wide, because a third of the traders know more.`) },
        { q: L('Was passiert mit deinen Quotes, wenn niemand informiert ist?', 'What happens to your quotes if nobody is informed?'),
          a: L('Dann verrät keine Order etwas: Bid und Ask liegen beide beim aktuellen Wert von 50 €, und der Spread, der nur vor Informierten schützt, verschwindet. Je größer der Anteil der Informierten, desto breiter der Markt.', 'Then no order reveals anything: bid and ask both sit at the current value of €50, and the spread that only protects against informed traders disappears. The larger the share of informed traders, the wider the market.') }
      ]
    }
  ]);

  // ---------- Level 4: Zufallsvariablen und Erwartungswert ----------

  // Gap between two dice: P(D = k) = 2(6 − k)/36 for k ≥ 1.
  const gapCount = (k) => (k === 0 ? 6 : 2 * (6 - k));
  const gapMean = sum(range(0, 5).map((k) => k * gapCount(k))) / 36;            // 70/36
  const gapSquare = sum(range(0, 5).map((k) => k * k * gapCount(k))) / 36;      // 210/36
  const redGapMean = sum(range(1, 5).map((k) => k * (6 - k))) / 36;              // red − blue if red is higher: 35/36

  // A die with one reroll: keep 4, 5, 6.
  const dieMean = 3.5;
  const oneReroll = sum([4, 5, 6]) / 6 + (3 / 6) * dieMean;                      // 4.25
  const twoRerolls = sum([5, 6]) / 6 + (4 / 6) * oneReroll;                      // 14/3
  const paidReroll = sum([3, 4, 5, 6]) / 6 + (2 / 6) * (dieMean - 1);            // 23/6
  const badThreshold = sum([3, 4, 5, 6]) / 6 + (2 / 6) * dieMean;                // 25/6: keeping 3 as well

  // Different faces in six rolls: indicators.
  const seen = (n) => 6 * (1 - Math.pow(5 / 6, n));
  const allSix = 720 / Math.pow(6, 6);

  // Market 3 – 4 on one die; half of the traders saw it.
  const buyWeight = (f) => 0.5 * (f >= 5 ? 1 : 0) + 0.5 * 0.5;                   // P(buy | f)
  const sellWeight = (f) => 0.5 * (f <= 2 ? 1 : 0) + 0.5 * 0.5;                  // P(sell | f)
  const valueGivenBuy = sum(range(1, 6).map((f) => f * buyWeight(f))) / sum(range(1, 6).map(buyWeight));     // 4.3
  const valueGivenSell = sum(range(1, 6).map((f) => f * sellWeight(f))) / sum(range(1, 6).map(sellWeight));  // 2.7
  const informedGivenBuy = (0.5 * (2 / 6)) / (0.5 * (2 / 6) + 0.5 * 0.5);       // 2/5
  const informedValue = (5 + 6) / 2;                                             // what an informed buy says

  register(4, [
    {
      id: 'w4-i1',
      title: L('Der Abstand zweier Würfel', 'The gap between two dice'),
      difficulty: 1,
      tags: ['expectation', 'distribution'],
      prompt: L('<p>Ich werfe zwei Würfel und zahle dir den Unterschied zwischen der höheren und der niedrigeren Augenzahl in Euro, bei einem Pasch also nichts. Was ist ein fairer Preis für dieses Spiel?</p>',
        '<p>I roll two dice and pay you the difference between the higher and the lower number in euros, so nothing for doubles. What is a fair price for this game?</p>'),
      answer: gapMean,
      percentHint: false,
      unit: '€',
      answerText: L(m(T`\tfrac{35}{18} ` + is(gapMean, 2)) + ' €', m(T`\tfrac{35}{18} ` + is(gapMean, 2)) + ' euros'),
      mistakes: [
        { value: 2.5, message: L('Die Unterschiede 0 bis 5 sind nicht gleich wahrscheinlich: kleine Unterschiede kommen viel öfter vor.', 'The differences 0 to 5 are not equally likely: small differences are far more common.') },
        { value: 0, message: L('Das ist E[Rot − Blau]: Dort heben sich positive und negative Unterschiede auf. Bezahlt wird aber der Betrag des Unterschieds.', 'That is E[red − blue], where positive and negative differences cancel. But you are paid the size of the difference.') },
        { value: 70 / 30, message: L('Die 6 Pasche zahlen 0, zählen aber trotzdem zu den 36 Ergebnissen.', 'The 6 doubles pay 0, but they still count among the 36 outcomes.') }
      ],
      hints: [
        L('Bestimme zuerst die Verteilung des Unterschieds D: Welche Werte kann er annehmen?', 'First find the distribution of the difference D: which values can it take?'),
        L('Im 6×6-Raster liegen die Ergebnisse mit demselben Unterschied auf Diagonalen.', 'On the 6×6 grid, the outcomes with the same difference lie on diagonals.'),
        L('Wie viele Felder haben den Unterschied 1, wie viele den Unterschied 5?', 'How many cells have difference 1, and how many have difference 5?')
      ],
      steps: [
        L('D nimmt die Werte 0, 1, …, 5 an.', 'D takes the values 0, 1, …, 5.'),
        L(T`\(P(D = 0) = \tfrac{6}{36}\) und \(P(D = k) = \tfrac{2(6 - k)}{36}\) für k = 1, …, 5: 10, 8, 6, 4, 2 Felder.`, T`\(P(D = 0) = \tfrac{6}{36}\) and \(P(D = k) = \tfrac{2(6 - k)}{36}\) for k = 1, …, 5: 10, 8, 6, 4, 2 cells.`),
        L(T`\(E[D] = \tfrac{1 \cdot 10 + 2 \cdot 8 + 3 \cdot 6 + 4 \cdot 4 + 5 \cdot 2}{36} = \tfrac{70}{36}\).`, T`\(E[D] = \tfrac{1 \cdot 10 + 2 \cdot 8 + 3 \cdot 6 + 4 \cdot 4 + 5 \cdot 2}{36} = \tfrac{70}{36}\).`),
        L('Fairer Preis: etwa ' + num(gapMean, 2) + ' €.', 'Fair price: about €' + num(gapMean, 2) + '.')
      ],
      solution: L(T`<p>Im 6×6-Raster liegen die Felder mit demselben Unterschied auf Diagonalen: Unterschied 0 auf 6 Feldern (die Pasche), Unterschied k ≥ 1 auf \(2(6 - k)\) Feldern, also 10, 8, 6, 4 und 2.</p>\[\begin{aligned}E[D] &= \tfrac{1}{36}\,(0 \cdot 6 + 1 \cdot 10 + 2 \cdot 8 \\ &\qquad + 3 \cdot 6 + 4 \cdot 4 + 5 \cdot 2) \\ &= \frac{70}{36} = \frac{35}{18} \\ &${is(gapMean, 2)}.\end{aligned}\]<p>Ein fairer Preis ist also etwa ${num(gapMean, 2)} €. Kontrolle mit der Linearität: D ist das Maximum minus das Minimum der beiden Würfel, also \(E[D] = E[\max] - E[\min]\). Das Maximum ist k auf \(2k - 1\) Feldern, also \(E[\max] = \tfrac{1 \cdot 1 + 2 \cdot 3 + \dots + 6 \cdot 11}{36} = \tfrac{161}{36}\); nach der Symmetrie x ↦ 7 − x ist \(E[\min] = 7 - \tfrac{161}{36} = \tfrac{91}{36}\). Die Differenz ist wieder \(\tfrac{70}{36}\).</p>`,
        T`<p>On the 6×6 grid, the cells with the same difference lie on diagonals: difference 0 on 6 cells (the doubles), difference k ≥ 1 on \(2(6 - k)\) cells, that is 10, 8, 6, 4 and 2.</p>\[\begin{aligned}E[D] &= \tfrac{1}{36}\,(0 \cdot 6 + 1 \cdot 10 + 2 \cdot 8 \\ &\qquad + 3 \cdot 6 + 4 \cdot 4 + 5 \cdot 2) \\ &= \frac{70}{36} = \frac{35}{18} \\ &${is(gapMean, 2)}.\end{aligned}\]<p>So a fair price is about €${num(gapMean, 2)}. Check with linearity: D is the maximum minus the minimum of the two dice, so \(E[D] = E[\max] - E[\min]\). The maximum is k on \(2k - 1\) cells, so \(E[\max] = \tfrac{1 \cdot 1 + 2 \cdot 3 + \dots + 6 \cdot 11}{36} = \tfrac{161}{36}\); by the symmetry x ↦ 7 − x, \(E[\min] = 7 - \tfrac{161}{36} = \tfrac{91}{36}\). The difference is \(\tfrac{70}{36}\) again.</p>`),
      followUps: [
        { q: L('Ich ändere die Regel: Du bekommst Rot − Blau in Euro, wenn der rote Würfel höher ist, sonst nichts. Fairer Preis?', 'I change the rule: you get red − blue in euros if the red die is higher, and nothing otherwise. Fair price?'),
          a: L(T`Die Hälfte des alten Preises: Vertauscht man die Farben, wird jedes Ergebnis mit „Rot höher“ zu einem mit „Blau höher“ und demselben Unterschied, also stammt genau die Hälfte von E[D] aus „Rot höher“: \(\tfrac{35}{36} ${is(redGapMean, 2)}\) €. Direkt: \(\tfrac{1 \cdot 5 + 2 \cdot 4 + 3 \cdot 3 + 4 \cdot 2 + 5 \cdot 1}{36} = \tfrac{35}{36}\). Du bekommst nur den positiven Teil von Rot − Blau, wie bei einer Call-Option (Märkte 7).`,
            T`Half the old price: swapping the colours turns every outcome with “red higher” into one with “blue higher” and the same difference, so exactly half of E[D] comes from “red higher”: \(\tfrac{35}{36} ${is(redGapMean, 2)}\) euros. Directly: \(\tfrac{1 \cdot 5 + 2 \cdot 4 + 3 \cdot 3 + 4 \cdot 2 + 5 \cdot 1}{36} = \tfrac{35}{36}\). You get only the positive part of red − blue, as with a call option (Markets 7).`) },
        { q: L('Ich zahle dir stattdessen das Quadrat des Unterschieds. Fairer Preis?', 'Instead I pay you the square of the difference. Fair price?'),
          a: L(T`\(E[D^2] = \tfrac{1 \cdot 10 + 4 \cdot 8 + 9 \cdot 6 + 16 \cdot 4 + 25 \cdot 2}{36} = \tfrac{210}{36} ${is(gapSquare, 2)}\) €. Das ist mehr als \(E[D]^2 ${is(gapMean * gapMean, 2)}\): Das Quadrat gewichtet große Unterschiede stärker.`,
            T`\(E[D^2] = \tfrac{1 \cdot 10 + 4 \cdot 8 + 9 \cdot 6 + 16 \cdot 4 + 25 \cdot 2}{36} = \tfrac{210}{36} ${is(gapSquare, 2)}\) euros. That is more than \(E[D]^2 ${is(gapMean * gapMean, 2)}\): squaring weights large differences more.`) }
      ]
    },
    {
      id: 'w4-i2',
      title: L('Ein Würfel mit einem Neuwurf', 'A die with one reroll'),
      difficulty: 2,
      tags: ['expectation', 'conditional'],
      prompt: L('<p>Ich werfe einen Würfel und zahle dir die Augenzahl in Euro. Nach dem ersten Wurf darfst du ihn einmal verwerfen und neu würfeln; dann zählt der zweite Wurf, egal was er zeigt. Wie spielst du am besten, was ist das Spiel dann wert, und wie viel würdest du höchstens dafür bieten?</p>',
        '<p>I roll a die and pay you the number shown in euros. After the first roll you may reject it once and roll again; then the second roll counts, whatever it shows. How do you play best, what is the game then worth, and how much would you bid for it at most?</p>'),
      answer: oneReroll,
      percentHint: false,
      unit: '€',
      answerText: eur(oneReroll),
      mistakes: [
        { value: dieMean, message: L('Das ist der Wert ohne die Möglichkeit, neu zu würfeln. Die Option ist etwas wert.', 'That is the value without the option to reroll. The option is worth something.') },
        { value: 5, message: L('Das ist der mittlere Wert eines <em>behaltenen</em> ersten Wurfs. In der Hälfte der Fälle würfelst du neu und bekommst im Mittel nur ' + num(dieMean) + '.', 'That is the average value of a <em>kept</em> first roll. Half of the time you reroll and get only ' + num(dieMean) + ' on average.') },
        { value: badThreshold, message: L('Die Schwelle stimmt nicht: Eine 3 solltest du verwerfen (ein Neuwurf bringt ' + num(dieMean) + '), eine 4 behalten.', 'The threshold is off: reject a 3 (a reroll brings ' + num(dieMean) + '), keep a 4.') }
      ],
      hints: [
        L('Arbeite rückwärts: Was ist der zweite Wurf im Mittel wert, falls du neu würfelst?', 'Work backwards: what is the second roll worth on average if you reroll?'),
        L('Behalte den ersten Wurf genau dann, wenn er mehr bringt als ein Neuwurf.', 'Keep the first roll exactly when it brings more than a reroll.'),
        L('Dann mittle über den ersten Wurf: Behaltene Zahlen zählen mit ihrem Wert, verworfene mit dem Wert eines Neuwurfs.', 'Then average over the first roll: kept numbers count with their value, rejected ones with the value of a reroll.')
      ],
      steps: [
        L('Ein Neuwurf ist im Mittel ' + fixed(dieMean, 2) + ' € wert.', 'A reroll is worth €' + fixed(dieMean, 2) + ' on average.'),
        L('Behalte 4, 5 und 6, würfle bei 1, 2 und 3 neu.', 'Keep 4, 5 and 6; reroll 1, 2 and 3.'),
        L(T`Wert: \(\tfrac{4 + 5 + 6}{6} + \tfrac36 \cdot ${tex(dieMean)} = ${tex(sum([4, 5, 6]) / 6)} + ${tex(0.5 * dieMean)} = ${tex(oneReroll)}\) €.`, T`Value: \(\tfrac{4 + 5 + 6}{6} + \tfrac36 \cdot ${tex(dieMean)} = ${tex(sum([4, 5, 6]) / 6)} + ${tex(0.5 * dieMean)} = ${tex(oneReroll)}\) euros.`),
        L('Bieten: höchstens ' + num(oneReroll, 2) + ' €, in der Praxis etwas weniger, etwa 4 €, damit dir ein Vorteil bleibt.', 'Bid: at most €' + num(oneReroll, 2) + ', in practice a little less, around €4, so that you keep an edge.')
      ],
      solution: L(T`<p>Rückwärts: Würfelst du neu, bekommst du im Mittel \(${tex(dieMean)}\) €. Einen ersten Wurf behältst du also genau dann, wenn er mehr zeigt: 4, 5 oder 6. Bei 1, 2 oder 3 würfelst du neu.</p>\[\begin{aligned}\text{Wert} &= \frac{4 + 5 + 6}{6} + \frac36 \cdot ${tex(dieMean)} \\ &= ${tex(sum([4, 5, 6]) / 6)} + ${tex(0.5 * dieMean)} \\ &= ${tex(oneReroll)}.\end{aligned}\]<p>Anders gerechnet: Mit Wahrscheinlichkeit ½ behältst du, und dann ist \(E[X \mid X \ge 4] = 5\); sonst bekommst du ${num(dieMean)}. Also \(\tfrac12 \cdot 5 + \tfrac12 \cdot ${tex(dieMean)} = ${tex(oneReroll)}\).</p><p>Bieten würdest du höchstens ${num(oneReroll, 2)} €, besser etwas weniger, etwa 4 €, damit dir ein Vorteil für das Risiko bleibt. Plausibel: Der Wert liegt zwischen ${num(dieMean)} (ohne Option) und 6.</p>`,
        T`<p>Backwards: if you reroll, you get \(${tex(dieMean)}\) euros on average. So you keep a first roll exactly when it shows more: 4, 5 or 6. With 1, 2 or 3 you reroll.</p>\[\begin{aligned}\text{value} &= \frac{4 + 5 + 6}{6} + \frac36 \cdot ${tex(dieMean)} \\ &= ${tex(sum([4, 5, 6]) / 6)} + ${tex(0.5 * dieMean)} \\ &= ${tex(oneReroll)}.\end{aligned}\]<p>Another way: with probability ½ you keep, and then \(E[X \mid X \ge 4] = 5\); otherwise you get ${num(dieMean)}. So \(\tfrac12 \cdot 5 + \tfrac12 \cdot ${tex(dieMean)} = ${tex(oneReroll)}\).</p><p>You would bid at most €${num(oneReroll, 2)}, better a little less, around €4, so that you keep an edge for the risk. Sanity check: the value lies between ${num(dieMean)} (no option) and 6.</p>`),
      followUps: [
        { q: L('Jetzt darfst du bis zu zweimal neu würfeln. Was ist das Spiel wert?', 'Now you may reroll up to twice. What is the game worth?'),
          a: L(T`Rückwärts: Nach dem ersten Neuwurf stehst du vor dem alten Spiel mit einem Neuwurf, Wert ${num(oneReroll, 2)}. Beim ersten Wurf behältst du also nur 5 und 6 (4 < ${num(oneReroll, 2)}): \(\tfrac{5 + 6}{6} + \tfrac46 \cdot ${tex(oneReroll)} = \tfrac{14}{3} ${is(twoRerolls, 2)}\) €.`,
            T`Backwards: after the first reroll you face the old game with one reroll, worth ${num(oneReroll, 2)}. So on the first roll you keep only 5 and 6 (4 < ${num(oneReroll, 2)}): \(\tfrac{5 + 6}{6} + \tfrac46 \cdot ${tex(oneReroll)} = \tfrac{14}{3} ${is(twoRerolls, 2)}\) euros.`) },
        { q: L('Der Neuwurf kostet 1 €. Was ist das Spiel mit einem Neuwurf jetzt wert?', 'The reroll costs €1. What is the game with one reroll worth now?'),
          a: L(T`Ein Neuwurf bringt jetzt nur noch ${num(dieMean)} − 1 = ${num(dieMean - 1)}. Behalte also 3 bis 6 und würfle nur bei 1 oder 2 neu: \(\tfrac{3 + 4 + 5 + 6}{6} + \tfrac26 \cdot ${tex(dieMean - 1)} = \tfrac{23}{6} ${is(paidReroll, 2)}\) €.`,
            T`A reroll now brings only ${num(dieMean)} − 1 = ${num(dieMean - 1)}. So keep 3 to 6 and reroll only a 1 or a 2: \(\tfrac{3 + 4 + 5 + 6}{6} + \tfrac26 \cdot ${tex(dieMean - 1)} = \tfrac{23}{6} ${is(paidReroll, 2)}\) euros.`) },
        { q: L('Angenommen, du hast (bei der besten Strategie) den ersten Wurf behalten: Welchen Wert hat er im Mittel?', 'Given that you kept the first roll (with the best strategy): what is its value on average?'),
          a: L(T`\(E[X \mid X \ge 4] = \tfrac{4 + 5 + 6}{3} = 5\): Unter der Bedingung sind 4, 5 und 6 gleich wahrscheinlich.`, T`\(E[X \mid X \ge 4] = \tfrac{4 + 5 + 6}{3} = 5\): given the condition, 4, 5 and 6 are equally likely.`) }
      ]
    },
    {
      id: 'w4-i3',
      title: L('Wie viele verschiedene Augenzahlen?', 'How many different numbers?'),
      difficulty: 2,
      tags: ['linearity', 'expectation'],
      prompt: L('<p>Du wirfst einen Würfel sechsmal. Wie viele verschiedene Augenzahlen erwartest du zu sehen?</p>',
        '<p>You roll a die six times. How many different numbers do you expect to see?</p>'),
      answer: seen(6),
      percentHint: false,
      answerText: m(T`6\left(1 - (\tfrac56)^6\right) ` + is(seen(6), 2)),
      mistakes: [
        { value: 6, message: L(T`Sechs Würfe zeigen selten sechs verschiedene Zahlen: nur mit Wahrscheinlichkeit \(\tfrac{720}{6^6}\), etwa ${pct(allSix, 1)}.`, T`Six rolls rarely show six different numbers: only with probability \(\tfrac{720}{6^6}\), about ${pct(allSix, 1)}.`) },
        { value: 6 - seen(6), message: L('Das ist die erwartete Anzahl der Augenzahlen, die du <em>nicht</em> siehst.', 'That is the expected number of faces you do <em>not</em> see.') },
        { value: 1 - Math.pow(5 / 6, 6), message: L('Das ist die Wahrscheinlichkeit, dass eine bestimmte Augenzahl vorkommt. Es gibt sechs Augenzahlen.', 'That is the probability that one particular face appears. There are six faces.') }
      ],
      hints: [
        L('Die Verteilung der Anzahl direkt zu bestimmen ist mühsam. Schreib sie als Summe von sechs einfachen Zufallsvariablen.', 'Finding the distribution of the count directly is hard. Write it as a sum of six simple random variables.'),
        L(T`Setze \(I_k = 1\), wenn die Augenzahl k in den sechs Würfen mindestens einmal vorkommt, sonst 0.`, T`Set \(I_k = 1\) if the face k appears at least once in the six rolls, and 0 otherwise.`),
        L(T`\(E[I_k]\) ist eine Wahrscheinlichkeit – nimm das Gegenereignis.`, T`\(E[I_k]\) is a probability – use the complement.`)
      ],
      steps: [
        L(T`Anzahl \(N = I_1 + \dots + I_6\) mit Indikatoren für jede Augenzahl.`, T`Count \(N = I_1 + \dots + I_6\) with an indicator for each face.`),
        L(T`\(E[I_k] = P(k \text{ kommt vor}) = 1 - (\tfrac56)^6 ${is(1 - Math.pow(5 / 6, 6), 3)}\).`, T`\(E[I_k] = P(k \text{ appears}) = 1 - (\tfrac56)^6 ${is(1 - Math.pow(5 / 6, 6), 3)}\).`),
        L(T`Linearität: \(E[N] = 6\left(1 - (\tfrac56)^6\right) ${is(seen(6), 2)}\), obwohl die \(I_k\) voneinander abhängen.`, T`Linearity: \(E[N] = 6\left(1 - (\tfrac56)^6\right) ${is(seen(6), 2)}\), even though the \(I_k\) depend on each other.`)
      ],
      solution: L(T`<p>Setze für jede Augenzahl k einen Indikator \(I_k\): 1, wenn k mindestens einmal fällt, sonst 0. Die Anzahl verschiedener Augenzahlen ist \(N = I_1 + \dots + I_6\).</p><p>k fehlt in allen sechs Würfen mit Wahrscheinlichkeit \((\tfrac56)^6 ${is(Math.pow(5 / 6, 6), 3)}\), also \(E[I_k] = 1 - (\tfrac56)^6 ${is(1 - Math.pow(5 / 6, 6), 3)}\). Die Linearität gilt auch für abhängige Summanden:</p>\[\begin{aligned}E[N] &= 6\left(1 - \left(\tfrac56\right)^6\right) \\ &${is(seen(6), 3)}.\end{aligned}\]<p>Plausibel: zwischen 1 und 6, und deutlich unter 6, weil sich bei sechs Würfen fast immer etwas wiederholt.</p>`,
        T`<p>For each face k set an indicator \(I_k\): 1 if k comes up at least once, 0 otherwise. The number of different faces is \(N = I_1 + \dots + I_6\).</p><p>k is missing from all six rolls with probability \((\tfrac56)^6 ${is(Math.pow(5 / 6, 6), 3)}\), so \(E[I_k] = 1 - (\tfrac56)^6 ${is(1 - Math.pow(5 / 6, 6), 3)}\). Linearity holds for dependent terms too:</p>\[\begin{aligned}E[N] &= 6\left(1 - \left(\tfrac56\right)^6\right) \\ &${is(seen(6), 3)}.\end{aligned}\]<p>Sanity check: between 1 and 6, and well below 6, because six rolls almost always repeat something.</p>`),
      followUps: [
        { q: L('Und bei zehn Würfen?', 'And with ten rolls?'),
          a: L(T`\(6\left(1 - (\tfrac56)^{10}\right) ${is(seen(10), 2)}\).`, T`\(6\left(1 - (\tfrac56)^{10}\right) ${is(seen(10), 2)}\).`) },
        { q: L('Wie wahrscheinlich zeigen die sechs Würfe alle sechs Augenzahlen?', 'How likely is it that the six rolls show all six faces?'),
          a: L(T`Alle verschieden: Der erste Wurf ist frei, der zweite hat 5 von 6 Möglichkeiten, der dritte 4 und so weiter: \(\tfrac{6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}{6^6} = \tfrac{720}{46656} ${is(allSix, 4)}\).`, T`All different: the first roll is free, the second has 5 of 6 options, the third 4, and so on: \(\tfrac{6 \cdot 5 \cdot 4 \cdot 3 \cdot 2 \cdot 1}{6^6} = \tfrac{720}{46656} ${is(allSix, 4)}\).`) }
      ]
    },
    {
      id: 'w4-i4',
      title: L('Gekauft von jemandem, der den Würfel sah', 'Lifted by someone who saw the die'),
      difficulty: 3,
      tags: ['conditional', 'expectation', 'market-making'],
      prompt: L('<p>Du stellst einen Markt auf einen Kontrakt, der die Augenzahl eines Würfels in Euro auszahlt: Bid 3, Ask 4. Der Würfel ist schon gefallen, aber du siehst ihn nicht. Jeder Händler, der kommt, hat ihn mit Wahrscheinlichkeit ½ gesehen: Dann kauft er an deinem Ask, wenn die Zahl über 4 liegt, verkauft an deinem Bid, wenn sie unter 3 liegt, und tut sonst nichts. Die übrigen Händler kaufen oder verkaufen zufällig, je zur Hälfte. Ein Händler kauft an deinem Ask. Was ist der Kontrakt wert, wenn du diesen Kauf berücksichtigst?</p>',
        '<p>You make a market on a contract that pays the number on one die in euros: bid 3, ask 4. The die has already been rolled, but you cannot see it. Each trader who comes along has seen it with probability ½. Such a trader buys at your ask if the number is above 4, sells at your bid if it is below 3, and otherwise does nothing. The other traders buy or sell at random, half and half. A trader buys at your ask. What is the contract worth, given this buy?</p>'),
      answer: valueGivenBuy,
      percentHint: false,
      unit: '€',
      answerText: eur(valueGivenBuy),
      mistakes: [
        { value: dieMean, message: L('Das ist der Wert vor dem Handel. Der Kauf ist eine Information: Unter den Käufern sind Händler, die eine 5 oder 6 gesehen haben, überrepräsentiert.', 'That is the value before the trade. The buy is information: traders who saw a 5 or a 6 are over-represented among the buyers.') },
        { value: informedValue, message: L('So wäre es, wenn jeder Käufer informiert wäre. Ein Teil der Käufer handelt aber zufällig.', 'That would be the case if every buyer were informed. But some buyers trade at random.') },
        { value: 0.5 * informedValue + 0.5 * dieMean, message: L(T`Informierte und zufällige Käufer sind unter den Käufern nicht je zur Hälfte vertreten: Informierte kaufen nur bei 5 oder 6, also mit \(\tfrac13\), zufällige mit \(\tfrac12\).`, T`Informed and random traders are not half and half among the buyers: informed ones buy only on a 5 or 6, so with \(\tfrac13\), random ones with \(\tfrac12\).`) }
      ],
      hints: [
        L('Wie wahrscheinlich ist ein Kauf für jede mögliche Augenzahl?', 'How likely is a buy for each possible number on the die?'),
        L('Bayes: Die Wahrscheinlichkeit jeder Augenzahl unter der Bedingung „Kauf“ ist proportional zu P(Zahl) · P(Kauf | Zahl).', 'Bayes: the probability of each number, given a buy, is proportional to P(number) · P(buy | number).'),
        L('Oder zuerst: Wie wahrscheinlich war der Käufer informiert?', 'Or first: how likely is it that the buyer was informed?')
      ],
      steps: [
        L(T`\(P(\text{Kauf} \mid f) = \tfrac12 \cdot \tfrac12 = \tfrac14\) für f = 1, …, 4 und \(\tfrac14 + \tfrac12 = \tfrac34\) für f = 5, 6.`, T`\(P(\text{buy} \mid f) = \tfrac12 \cdot \tfrac12 = \tfrac14\) for f = 1, …, 4, and \(\tfrac14 + \tfrac12 = \tfrac34\) for f = 5, 6.`),
        L(T`Bedingt auf einen Kauf: Gewichte \(\tfrac14 : \tfrac34\), also \(P(f \mid \text{Kauf}) = \tfrac{1}{10}\) für f ≤ 4 und \(\tfrac{3}{10}\) für f = 5, 6.`, T`Given a buy: weights \(\tfrac14 : \tfrac34\), so \(P(f \mid \text{buy}) = \tfrac{1}{10}\) for f ≤ 4 and \(\tfrac{3}{10}\) for f = 5, 6.`),
        L(T`\(E[V \mid \text{Kauf}] = \tfrac{1 + 2 + 3 + 4}{10} + \tfrac{3 \cdot (5 + 6)}{10} = ${tex(valueGivenBuy)}\).`, T`\(E[V \mid \text{buy}] = \tfrac{1 + 2 + 3 + 4}{10} + \tfrac{3 \cdot (5 + 6)}{10} = ${tex(valueGivenBuy)}\).`),
        L('Verkaufen bei 4 verliert im Mittel ' + fixed(valueGivenBuy - 4, 2) + ' € pro Käufer: adverse Selektion.', 'Selling at 4 loses €' + fixed(valueGivenBuy - 4, 2) + ' per buyer on average: adverse selection.')
      ],
      solution: L(T`<p>Für jede Augenzahl f: Ein zufälliger Händler (Wahrscheinlichkeit ½) kauft mit ½, ein informierter (½) kauft nur bei f = 5 oder 6. Also \(P(\text{Kauf} \mid f) = \tfrac14\) für f = 1, …, 4 und \(\tfrac34\) für f = 5, 6. Unter der Bedingung „Kauf“ sind die Augenzahlen nach Bayes proportional zu diesen Gewichten (vorher waren alle gleich wahrscheinlich):</p>\[\begin{aligned}&E[V \mid \text{Kauf}] \\ &\; = \frac{\tfrac14 (1 + 2 + 3 + 4) + \tfrac34 (5 + 6)}{4 \cdot \tfrac14 + 2 \cdot \tfrac34} \\ &\; = \frac{${tex(0.25 * 10)} + ${tex(0.75 * 11)}}{${tex(2.5)}} \\ &\; = ${tex(valueGivenBuy)}.\end{aligned}\]<p>Zweiter Weg: Ein Käufer ist mit \(\tfrac{1/2 \cdot 1/3}{1/2 \cdot 1/3 + 1/2 \cdot 1/2} = ${fr(2, 5, 1)}\) informiert; dann ist der Wert im Mittel ${num(informedValue)}, sonst ${num(dieMean)}: \(${tex(informedGivenBuy)} \cdot ${tex(informedValue)} + ${tex(1 - informedGivenBuy)} \cdot ${tex(dieMean)} = ${tex(valueGivenBuy)}\).</p><p>Du verkaufst bei 4 etwas, das unter der Bedingung des Kaufs ${fixed(valueGivenBuy, 2)} € wert ist: im Mittel ${fixed(valueGivenBuy - 4, 2)} € Verlust pro Käufer. Das ist adverse Selektion – unter der Bedingung, dass du gefüllt wurdest, ist der Wert für dich schlechter als vorher.</p>`,
        T`<p>For each number f: a random trader (probability ½) buys with ½, an informed one (½) buys only for f = 5 or 6. So \(P(\text{buy} \mid f) = \tfrac14\) for f = 1, …, 4 and \(\tfrac34\) for f = 5, 6. Given a buy, the numbers are by Bayes proportional to these weights (before, all were equally likely):</p>\[\begin{aligned}&E[V \mid \text{buy}] \\ &\; = \frac{\tfrac14 (1 + 2 + 3 + 4) + \tfrac34 (5 + 6)}{4 \cdot \tfrac14 + 2 \cdot \tfrac34} \\ &\; = \frac{${tex(0.25 * 10)} + ${tex(0.75 * 11)}}{${tex(2.5)}} \\ &\; = ${tex(valueGivenBuy)}.\end{aligned}\]<p>A second way: a buyer is informed with \(\tfrac{1/2 \cdot 1/3}{1/2 \cdot 1/3 + 1/2 \cdot 1/2} = ${fr(2, 5, 1)}\); then the value is ${num(informedValue)} on average, otherwise ${num(dieMean)}: \(${tex(informedGivenBuy)} \cdot ${tex(informedValue)} + ${tex(1 - informedGivenBuy)} \cdot ${tex(dieMean)} = ${tex(valueGivenBuy)}\).</p><p>At 4 you sell something that, given the buy, is worth €${fixed(valueGivenBuy, 2)}: a loss of €${fixed(valueGivenBuy - 4, 2)} per buyer on average. That is adverse selection – the value given that you were filled is worse than the value before.</p>`),
      followUps: [
        { q: L('Was ist der Kontrakt wert, wenn stattdessen dein Bid getroffen wird (ein Verkauf)?', 'What is the contract worth if your bid is hit instead (a sell)?'),
          a: L(T`Spiegelbildlich: \(P(\text{Verkauf} \mid f) = \tfrac34\) für f = 1, 2 und \(\tfrac14\) sonst, also \(E[V \mid \text{Verkauf}] = \tfrac{3 (1 + 2) + (3 + 4 + 5 + 6)}{10} = ${tex(valueGivenSell)}\). Auch dein Bid bei 3 verliert ${fixed(3 - valueGivenSell, 2)} € pro Verkäufer: Der Markt 3 zu 4 ist zu eng.`,
            T`The mirror image: \(P(\text{sell} \mid f) = \tfrac34\) for f = 1, 2 and \(\tfrac14\) otherwise, so \(E[V \mid \text{sell}] = \tfrac{3 (1 + 2) + (3 + 4 + 5 + 6)}{10} = ${tex(valueGivenSell)}\). Your bid at 3 also loses €${fixed(3 - valueGivenSell, 2)} per seller: the market 3 at 4 is too narrow.`) },
        { q: L('Und ohne informierte Händler?', 'And without informed traders?'),
          a: L('Dann verrät der Kauf nichts, der Wert bleibt ' + num(dieMean) + ', und der Markt 3 zu 4 verdient an jeder Seite im Mittel ' + fixed(4 - dieMean, 2) + ' €.', 'Then the buy reveals nothing, the value stays ' + num(dieMean) + ', and the market 3 at 4 earns €' + fixed(4 - dieMean, 2) + ' on average on either side.') }
      ]
    }
  ]);

  // ---------- Level 5: Varianz und diskrete Verteilungen ----------

  // One die: E[X²] − E[X]².
  const dieSquare = sum(range(1, 6).map((k) => k * k)) / 6;                     // 91/6
  const dieVar = dieSquare - dieMean * dieMean;                                  // 35/12
  const dieSd = Math.sqrt(dieVar);

  // The die with one reroll (keep the numbers in `keep`, otherwise roll again): the payout k comes
  // straight away (1/6 if kept) or from the reroll (share of rerolled first rolls times 1/6).
  const payoutProb = (keep) => (k) => (keep.includes(k) ? 1 / 6 : 0) + ((6 - keep.length) / 6) * (1 / 6);
  const payoutMoments = (keep) => {
    const prob = payoutProb(keep);
    const mean = sum(range(1, 6).map((k) => k * prob(k)));
    const square = sum(range(1, 6).map((k) => k * k * prob(k)));
    return { mean, square, variance: square - mean * mean };
  };
  const reroll = payoutMoments([4, 5, 6]);                                       // mean 4.25, E[X²] = 245/12, Var = 113/48
  const rerollSd = Math.sqrt(reroll.variance);
  const keep3 = payoutMoments([3, 4, 5, 6]);                                     // mean 25/6, Var = 73/36
  const rerollLow = payoutProb([4, 5, 6])(1);                                    // 1/12 for each of 1, 2, 3
  const rerollHigh = payoutProb([4, 5, 6])(6);                                   // 1/4 for each of 4, 5, 6
  const devLow = sum([1, 2, 3].map((k) => Math.pow(k - reroll.mean, 2))) * rerollLow;
  const devHigh = sum([4, 5, 6].map((k) => Math.pow(k - reroll.mean, 2))) * rerollHigh;
  const keptVar = sum([4, 5, 6].map((k) => k * k)) / 3 - 25;                     // 4, 5, 6 equally likely: 2/3
  const casesVar = 0.5 * keptVar + 0.5 * dieVar;                                 // averaging the two cases' variances: 43/24

  // 100 trades; K informed ones, each costs 7 ticks instead of earning 3: G = 300 − 10K.
  const nTrades = 100;
  const pInf = 0.2;
  const earn = 3;
  const lossInf = 7;
  const slope = earn + lossInf;                                                  // 10
  const kMean = nTrades * pInf;                                                  // 20
  const kVar = nTrades * pInf * (1 - pInf);                                      // 16
  const gMean = earn * nTrades - slope * kMean;                                  // 100
  const gVar = slope * slope * kVar;                                             // 1600
  const gSd = Math.sqrt(gVar);                                                   // 40
  const breakEvenInf = earn / slope;                                             // 0.3
  const tradeSd = slope * Math.sqrt(pInf * (1 - pInf));                          // 4

  // Waiting for runs of heads with a fair coin: a = 1 + b/2 + a/2 and b = 1 + a/2 give a = 6, b = 4.
  const untilHH = (1 + 0.5) / (0.5 * 0.5);                                       // 6
  const afterH = 1 + untilHH / 2;                                                // 4
  const untilHHH = 1 / 0.5 + 1 / 0.25 + 1 / 0.125;                               // 14
  const untilHT = 2 + 2;                                                         // 4

  // Every face once: stages with 6, 5, …, 1 new faces left.
  const collect = sum(range(1, 6).map((k) => 6 / k));                            // 14.7
  const collect123 = 6 / 3 + 6 / 2 + 6 / 1;                                      // 11

  register(5, [
    {
      id: 'w5-i1',
      title: L('Wie riskant ist der Neuwurf?', 'How risky is the reroll?'),
      difficulty: 1,
      tags: ['variance', 'distribution'],
      prompt: L(T`<p>Zum Aufwärmen: Ich werfe einen Würfel und zahle dir die Augenzahl in Euro. Zeigt der erste Wurf 1, 2 oder 3, würfelst du noch einmal, und der zweite Wurf zählt; eine 4, 5 oder 6 behältst du. Im Mittel zahlt das Spiel ${eur(reroll.mean)}. Wie groß ist die Varianz deiner Auszahlung? Ist das Spiel riskanter oder weniger riskant als ein einfacher Wurf, dessen Varianz \(\tfrac{35}{12} ${is(dieVar, 2)}\) ist?</p>`,
        T`<p>A warm-up: I roll a die and pay you the number shown in euros. If the first roll shows 1, 2 or 3, you roll again and the second roll counts; a 4, 5 or 6 you keep. On average the game pays ${eur(reroll.mean)}. What is the variance of your payout? Is the game more or less risky than a single roll, whose variance is \(\tfrac{35}{12} ${is(dieVar, 2)}\)?</p>`),
      answer: reroll.variance,
      percentHint: false,
      answerText: m(T`\tfrac{113}{48} ` + is(reroll.variance, 2)),
      mistakes: [
        { value: dieVar, message: L('Das ist die Varianz eines einfachen Wurfs. Der Neuwurf ändert aber die Verteilung der Auszahlung: Die kleinen Zahlen werden seltener.', 'That is the variance of a single roll. But the reroll changes the distribution of the payout: the small numbers become rarer.') },
        { value: reroll.square, message: L(T`Das ist \(E[X^2]\). Zieh noch \(E[X]^2 = ${tex(reroll.mean)}^2\) ab.`, T`That is \(E[X^2]\). Now subtract \(E[X]^2 = ${tex(reroll.mean)}^2\).`) },
        { value: rerollSd, message: L('Das ist die Standardabweichung. Gefragt ist die Varianz, ihr Quadrat.', 'That is the standard deviation. The question asks for the variance, its square.') },
        { value: casesVar, message: L(T`Du hast die Varianzen der beiden Fälle gemittelt (behalten: \(\tfrac23\), neu gewürfelt: \(\tfrac{35}{12}\)). Die beiden Fälle haben aber verschiedene Mittelwerte, 5 und ${num(dieMean)}, und auch dieser Unterschied ist Streuung. Rechne mit der Verteilung der Auszahlung.`, T`You averaged the variances of the two cases (kept: \(\tfrac23\), rerolled: \(\tfrac{35}{12}\)). But the two cases have different means, 5 and ${num(dieMean)}, and that difference is spread as well. Work with the distribution of the payout.`) }
      ],
      hints: [
        L('Bestimme zuerst die Verteilung der Auszahlung X: Wie wahrscheinlich steht am Ende jede Zahl von 1 bis 6?', 'First find the distribution of the payout X: how likely is each number from 1 to 6 at the end?'),
        L('Eine 1, 2 oder 3 am Ende kann nur aus dem Neuwurf stammen, eine 4, 5 oder 6 aus dem ersten oder aus dem zweiten Wurf.', 'A 1, 2 or 3 at the end can only come from the reroll; a 4, 5 or 6 from the first or from the second roll.'),
        L(T`Dann wie gewohnt auf dem kürzeren Weg: \(\operatorname{Var}(X) = E[X^2] - E[X]^2\).`, T`Then as usual by the shorter route: \(\operatorname{Var}(X) = E[X^2] - E[X]^2\).`)
      ],
      steps: [
        L(T`\(P(X = k) = \tfrac12 \cdot \tfrac16 = \tfrac{1}{12}\) für k = 1, 2, 3 und \(\tfrac16 + \tfrac{1}{12} = \tfrac14\) für k = 4, 5, 6.`, T`\(P(X = k) = \tfrac12 \cdot \tfrac16 = \tfrac{1}{12}\) for k = 1, 2, 3 and \(\tfrac16 + \tfrac{1}{12} = \tfrac14\) for k = 4, 5, 6.`),
        L(T`Kontrolle: \(E[X] = \tfrac{1 + 2 + 3}{12} + \tfrac{4 + 5 + 6}{4} = ${tex(reroll.mean)}\).`, T`Check: \(E[X] = \tfrac{1 + 2 + 3}{12} + \tfrac{4 + 5 + 6}{4} = ${tex(reroll.mean)}\).`),
        L(T`\(E[X^2] = \tfrac{1 + 4 + 9}{12} + \tfrac{16 + 25 + 36}{4} = \tfrac{245}{12}\).`, T`\(E[X^2] = \tfrac{1 + 4 + 9}{12} + \tfrac{16 + 25 + 36}{4} = \tfrac{245}{12}\).`),
        L(T`\(\operatorname{Var}(X) = \tfrac{245}{12} - ${tex(reroll.mean)}^2 = \tfrac{113}{48} ${is(reroll.variance, 2)}\): weniger als die \(${tex(dieVar, 2)}\) eines einfachen Wurfs.`, T`\(\operatorname{Var}(X) = \tfrac{245}{12} - ${tex(reroll.mean)}^2 = \tfrac{113}{48} ${is(reroll.variance, 2)}\): less than the \(${tex(dieVar, 2)}\) of a single roll.`)
      ],
      solution: L(T`<p>Zuerst die Verteilung der Auszahlung X. Eine 1, 2 oder 3 steht am Ende nur, wenn der erste Wurf klein war (½) und der Neuwurf genau diese Zahl zeigt (⅙): \(P(X = k) = \tfrac{1}{12}\) für k = 1, 2, 3. Eine 4, 5 oder 6 kommt gleich im ersten Wurf (⅙) oder über den Neuwurf (\(\tfrac{1}{12}\)): \(P(X = k) = \tfrac14\) für k = 4, 5, 6. Zusammen ist das \(3 \cdot \tfrac{1}{12} + 3 \cdot \tfrac14 = ${tex(3 * rerollLow + 3 * rerollHigh)}\), und \(E[X] = \tfrac{1 + 2 + 3}{12} + \tfrac{4 + 5 + 6}{4} = ${tex(reroll.mean)}\), wie angegeben.</p>\[\begin{aligned}E[X^2] &= \frac{1 + 4 + 9}{12} + \frac{16 + 25 + 36}{4} \\ &= \frac{245}{12}, \\ \operatorname{Var}(X) &= \frac{245}{12} - ${tex(reroll.mean)}^2 \\ &= \frac{113}{48} \\ &${is(reroll.variance, 3)}.\end{aligned}\]<p>Kontrolle über die Abweichungen von ${num(reroll.mean)}: \(\tfrac{1}{12}\,(${tex(reroll.mean - 1)}^2 + ${tex(reroll.mean - 2)}^2 + ${tex(reroll.mean - 3)}^2) + \tfrac14\,(${tex(Math.abs(4 - reroll.mean))}^2 + ${tex(5 - reroll.mean)}^2 + ${tex(6 - reroll.mean)}^2) ${is(devLow, 3)} + ${tex(devHigh, 3)} ${is(devLow + devHigh, 3)}\).</p><p>Das Spiel ist also <em>weniger</em> riskant als ein einfacher Wurf (Standardabweichung \(${tex(rerollSd, 2)}\) statt \(${tex(dieSd, 2)}\)), obwohl es im Mittel mehr zahlt: Die Option ersetzt die kleinen Zahlen, die weit unter dem Mittelwert liegen, durch einen neuen Wurf. Plausibel: Die Varianz liegt unter der eines einfachen Wurfs, aber über \(\tfrac23\), der Varianz von „4, 5 oder 6, gleich wahrscheinlich“ – ganz verschwinden die kleinen Zahlen nicht.</p>`,
        T`<p>First the distribution of the payout X. A 1, 2 or 3 stands at the end only if the first roll was small (½) and the reroll shows exactly that number (⅙): \(P(X = k) = \tfrac{1}{12}\) for k = 1, 2, 3. A 4, 5 or 6 comes straight from the first roll (⅙) or via the reroll (\(\tfrac{1}{12}\)): \(P(X = k) = \tfrac14\) for k = 4, 5, 6. Together that is \(3 \cdot \tfrac{1}{12} + 3 \cdot \tfrac14 = ${tex(3 * rerollLow + 3 * rerollHigh)}\), and \(E[X] = \tfrac{1 + 2 + 3}{12} + \tfrac{4 + 5 + 6}{4} = ${tex(reroll.mean)}\), as stated.</p>\[\begin{aligned}E[X^2] &= \frac{1 + 4 + 9}{12} + \frac{16 + 25 + 36}{4} \\ &= \frac{245}{12}, \\ \operatorname{Var}(X) &= \frac{245}{12} - ${tex(reroll.mean)}^2 \\ &= \frac{113}{48} \\ &${is(reroll.variance, 3)}.\end{aligned}\]<p>Check with the deviations from ${num(reroll.mean)}: \(\tfrac{1}{12}\,(${tex(reroll.mean - 1)}^2 + ${tex(reroll.mean - 2)}^2 + ${tex(reroll.mean - 3)}^2) + \tfrac14\,(${tex(Math.abs(4 - reroll.mean))}^2 + ${tex(5 - reroll.mean)}^2 + ${tex(6 - reroll.mean)}^2) ${is(devLow, 3)} + ${tex(devHigh, 3)} ${is(devLow + devHigh, 3)}\).</p><p>So the game is <em>less</em> risky than a single roll (standard deviation \(${tex(rerollSd, 2)}\) instead of \(${tex(dieSd, 2)}\)), even though it pays more on average: the option replaces the small numbers, which lie far below the mean, by a new roll. Sanity check: the variance lies below that of a single roll, but above \(\tfrac23\), the variance of “4, 5 or 6, equally likely” – the small numbers do not disappear completely.</p>`),
      followUps: [
        { q: L('Du behältst stattdessen auch eine 3 und würfelst nur bei 1 oder 2 neu. Was wird aus Mittelwert und Varianz?', 'Instead you keep a 3 as well and reroll only a 1 or a 2. What happens to the mean and the variance?'),
          a: L(T`Jetzt ist \(P(X = k) = \tfrac13 \cdot \tfrac16 = \tfrac{1}{18}\) für k = 1, 2 und \(\tfrac16 + \tfrac{1}{18} = \tfrac29\) für k = 3, …, 6. Das gibt \(E[X] = \tfrac{25}{6} ${is(keep3.mean, 2)}\) und \(\operatorname{Var}(X) = \tfrac{73}{36} ${is(keep3.variance, 2)}\): weniger Risiko, aber auch weniger Ertrag. Die Strategie mit dem höchsten Mittelwert ist nicht die mit dem kleinsten Risiko.`,
            T`Now \(P(X = k) = \tfrac13 \cdot \tfrac16 = \tfrac{1}{18}\) for k = 1, 2 and \(\tfrac16 + \tfrac{1}{18} = \tfrac29\) for k = 3, …, 6. This gives \(E[X] = \tfrac{25}{6} ${is(keep3.mean, 2)}\) and \(\operatorname{Var}(X) = \tfrac{73}{36} ${is(keep3.variance, 2)}\): less risk, but also less return. The strategy with the highest mean is not the one with the least risk.`) },
        { q: L('Ich zahle dir das Doppelte, also 2X Euro. Varianz und Standardabweichung?', 'I pay you double, that is 2X euros. Variance and standard deviation?'),
          a: L(T`\(\operatorname{Var}(2X) = 4 \operatorname{Var}(X) = \tfrac{113}{12} ${is(4 * reroll.variance, 2)}\); die Standardabweichung verdoppelt sich: \(2\sqrt{\tfrac{113}{48}} ${is(2 * rerollSd, 2)}\).`,
            T`\(\operatorname{Var}(2X) = 4 \operatorname{Var}(X) = \tfrac{113}{12} ${is(4 * reroll.variance, 2)}\); the standard deviation doubles: \(2\sqrt{\tfrac{113}{48}} ${is(2 * rerollSd, 2)}\).`) },
        { q: L('Wie wahrscheinlich zahlt das Spiel mindestens 4 €?', 'How likely is it that the game pays at least €4?'),
          a: L(T`\(3 \cdot \tfrac14 = ${tex(3 * rerollHigh)}\) – gegenüber \(\tfrac12\) bei einem einfachen Wurf.`, T`\(3 \cdot \tfrac14 = ${tex(3 * rerollHigh)}\) – against \(\tfrac12\) for a single roll.`) }
      ]
    },
    {
      id: 'w5-i2',
      title: L('Der Gewinn aus 100 Trades', 'The profit from 100 trades'),
      difficulty: 2,
      tags: ['variance', 'distribution', 'market-making'],
      prompt: L(T`<p>An einem Tag handelst du ${nTrades}-mal. Jeder Trade kommt unabhängig mit Wahrscheinlichkeit ${num(1 - pInf)} von einem uninformierten Händler (du verdienst ${earn} Ticks) oder mit ${num(pInf)} von einem informierten (du verlierst ${lossInf} Ticks). Wie groß sind Erwartungswert und Standardabweichung deines Tagesgewinns? Gib die Standardabweichung ein.</p>`,
        T`<p>Over a day you trade ${nTrades} times. Each trade independently comes from an uninformed trader with probability ${num(1 - pInf)} (you earn ${earn} ticks) or from an informed one with ${num(pInf)} (you lose ${lossInf} ticks). What are the expected value and the standard deviation of your profit for the day? Enter the standard deviation.</p>`),
      answer: gSd,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Ticks', 'ticks'),
      answerText: L(num(gSd) + ' Ticks', num(gSd) + ' ticks'),
      mistakes: [
        { value: Math.sqrt(kVar), message: L(T`Das ist die Standardabweichung der Anzahl K informierter Trades (oder eines einzelnen Trades). Jeder informierte Trade verschiebt den Tagesgewinn um ${slope} Ticks.`, T`That is the standard deviation of the number K of informed trades (or of a single trade). Each informed trade shifts the day's profit by ${slope} ticks.`) },
        { value: gVar, message: L('Das ist die Varianz. Zieh noch die Wurzel.', 'That is the variance. Now take the square root.') },
        { value: slope * kVar, message: L(T`\(\operatorname{Var}(aK + b) = a^2 \operatorname{Var}(K)\), nicht \(a \operatorname{Var}(K)\).`, T`\(\operatorname{Var}(aK + b) = a^2 \operatorname{Var}(K)\), not \(a \operatorname{Var}(K)\).`) },
        { value: gMean, message: L('Das ist der erwartete Gewinn. Gefragt ist die Standardabweichung.', 'That is the expected profit. The question asks for the standard deviation.') },
        { value: nTrades * tradeSd, message: L(T`Du hast die Standardabweichung eines Trades (${tradeSd} Ticks) mit ${nTrades} malgenommen. Rechne lieber über K: Der Gewinn ist eine lineare Funktion einer binomialverteilten Anzahl.`, T`You multiplied the standard deviation of one trade (${tradeSd} ticks) by ${nTrades}. Work with K instead: the profit is a linear function of a binomial count.`) }
      ],
      hints: [
        L('Schreib den Tagesgewinn als Funktion einer einzigen Anzahl: K, die Zahl der Trades gegen informierte Händler.', 'Write the day’s profit as a function of a single count: K, the number of trades against informed traders.'),
        L('K ist binomialverteilt. Wie groß sind Erwartungswert und Varianz von K?', 'K is binomial. What are its mean and variance?'),
        L(T`Für Konstanten a und b gilt \(\operatorname{Var}(aK + b) = a^2 \operatorname{Var}(K)\).`, T`For constants a and b, \(\operatorname{Var}(aK + b) = a^2 \operatorname{Var}(K)\).`)
      ],
      steps: [
        L(T`\(G = ${earn}(${nTrades} - K) - ${lossInf}K = ${earn * nTrades} - ${slope}K\).`, T`\(G = ${earn}(${nTrades} - K) - ${lossInf}K = ${earn * nTrades} - ${slope}K\).`),
        L(T`\(K \sim \text{Bin}(${nTrades}; ${tex(pInf)})\): \(E[K] = ${tex(kMean)}\), \(\operatorname{Var}(K) = ${nTrades} \cdot ${tex(pInf)} \cdot ${tex(1 - pInf)} = ${tex(kVar)}\).`, T`\(K \sim \text{Bin}(${nTrades}, ${tex(pInf)})\): \(E[K] = ${tex(kMean)}\), \(\operatorname{Var}(K) = ${nTrades} \cdot ${tex(pInf)} \cdot ${tex(1 - pInf)} = ${tex(kVar)}\).`),
        L(T`\(E[G] = ${earn * nTrades} - ${slope} \cdot ${tex(kMean)} = ${tex(gMean)}\) Ticks.`, T`\(E[G] = ${earn * nTrades} - ${slope} \cdot ${tex(kMean)} = ${tex(gMean)}\) ticks.`),
        L(T`\(\operatorname{Var}(G) = ${slope}^2 \cdot ${tex(kVar)} = ${tex(gVar)}\), also Standardabweichung ${num(gSd)} Ticks.`, T`\(\operatorname{Var}(G) = ${slope}^2 \cdot ${tex(kVar)} = ${tex(gVar)}\), so the standard deviation is ${num(gSd)} ticks.`)
      ],
      solution: L(T`<p>Sei K die Zahl der Trades gegen informierte Händler. Dann gilt \(G = ${earn}(${nTrades} - K) - ${lossInf}K = ${earn * nTrades} - ${slope}K\): Jeder informierte Trade kostet dich ${earn} + ${lossInf} = ${slope} Ticks gegenüber einem uninformierten.</p><p>K ist binomialverteilt mit n = ${nTrades} und p = ${num(pInf)}: \(E[K] = ${tex(kMean)}\), \(\operatorname{Var}(K) = ${tex(kVar)}\). Also</p>\[\begin{aligned}E[G] &= ${earn * nTrades} - ${slope} \cdot ${tex(kMean)} \\ &= ${tex(gMean)}, \\ \operatorname{Var}(G) &= ${slope}^2 \cdot ${tex(kVar)} \\ &= ${tex(gVar)}, \\ \sigma_G &= ${tex(gSd)}.\end{aligned}\]<p>Kontrolle: Pro Trade erwartest du \(${tex(1 - pInf)} \cdot ${earn} - ${tex(pInf)} \cdot ${lossInf} = ${tex((1 - pInf) * earn - pInf * lossInf)}\) Tick, über ${nTrades} Trades also ${num(gMean)}. Der Tag bringt im Mittel ${num(gMean)} Ticks, schwankt aber um etwa ${num(gSd)} – ein Verlusttag ist selten, aber nicht ausgeschlossen.</p>`,
        T`<p>Let K be the number of trades against informed traders. Then \(G = ${earn}(${nTrades} - K) - ${lossInf}K = ${earn * nTrades} - ${slope}K\): each informed trade costs you ${earn} + ${lossInf} = ${slope} ticks compared with an uninformed one.</p><p>K is binomial with n = ${nTrades} and p = ${num(pInf)}: \(E[K] = ${tex(kMean)}\), \(\operatorname{Var}(K) = ${tex(kVar)}\). So</p>\[\begin{aligned}E[G] &= ${earn * nTrades} - ${slope} \cdot ${tex(kMean)} \\ &= ${tex(gMean)}, \\ \operatorname{Var}(G) &= ${slope}^2 \cdot ${tex(kVar)} \\ &= ${tex(gVar)}, \\ \sigma_G &= ${tex(gSd)}.\end{aligned}\]<p>Check: per trade you expect \(${tex(1 - pInf)} \cdot ${earn} - ${tex(pInf)} \cdot ${lossInf} = ${tex((1 - pInf) * earn - pInf * lossInf)}\) tick, so ${num(gMean)} over ${nTrades} trades. The day brings ${num(gMean)} ticks on average but swings by about ${num(gSd)} – a losing day is rare, but not ruled out.</p>`),
      followUps: [
        { q: L('Bei welchem Anteil p informierter Händler fällt dein erwarteter Gewinn auf null?', 'At what share p of informed traders does your expected profit drop to zero?'),
          a: L(T`\(${earn}(1 - p) = ${lossInf}p\), also \(p = \tfrac{${earn}}{${slope}} = ${tex(breakEvenInf)}\).`, T`\(${earn}(1 - p) = ${lossInf}p\), so \(p = \tfrac{${earn}}{${slope}} = ${tex(breakEvenInf)}\).`) },
        { q: L('Wie groß ist die Standardabweichung eines einzelnen Trades?', 'What is the standard deviation of a single trade?'),
          a: L(T`Ein Trade bringt \(${earn} - ${slope} I\) mit \(I \sim \text{Bernoulli}(${tex(pInf)})\): Standardabweichung \(${slope} \sqrt{${tex(pInf)} \cdot ${tex(1 - pInf)}} = ${tex(tradeSd)}\) Ticks. Über ${nTrades} Trades sind es ${num(gSd)} = ${num(tradeSd)} · √${nTrades}, nicht ${num(tradeSd)} · ${nTrades}: Die Schwankung wächst mit der Wurzel der Anzahl (mehr dazu in Wahrscheinlichkeit 7).`,
            T`A trade brings \(${earn} - ${slope} I\) with \(I \sim \text{Bernoulli}(${tex(pInf)})\): standard deviation \(${slope} \sqrt{${tex(pInf)} \cdot ${tex(1 - pInf)}} = ${tex(tradeSd)}\) ticks. Over ${nTrades} trades it is ${num(gSd)} = ${num(tradeSd)} · √${nTrades}, not ${num(tradeSd)} · ${nTrades}: the spread grows with the square root of the count (more on this in Probability 7).`) }
      ]
    },
    {
      id: 'w5-i3',
      title: L('Warten auf zweimal Kopf hintereinander', 'Waiting for two heads in a row'),
      difficulty: 3,
      tags: ['recursion', 'expectation'],
      prompt: L('<p>Du wirfst eine faire Münze so lange, bis zweimal Kopf direkt hintereinander fällt. Wie viele Würfe brauchst du im Mittel, den letzten mitgezählt?</p>',
        '<p>You toss a fair coin until two heads come up directly one after the other. How many tosses do you need on average, counting the last one?</p>'),
      answer: untilHH,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Würfe', 'tosses'),
      answerText: L(num(untilHH) + ' Würfe', num(untilHH) + ' tosses'),
      mistakes: [
        { value: 4, message: L(T`Das behandelt „KK“ wie einen einzelnen Erfolg mit Wahrscheinlichkeit \(\tfrac14\), wie bei der geometrischen Verteilung. Aufeinanderfolgende Versuche überlappen sich aber und hängen voneinander ab; \(1/p\) gilt hier nicht.`, T`That treats “HH” as a single success with probability \(\tfrac14\) per try, as for the geometric distribution. But consecutive tries overlap and depend on each other; \(1/p\) does not apply here.`) },
        { value: 8, message: L(T`Du hast die Würfe in getrennte Paare (1–2, 3–4, …) geteilt, jedes mit \(\tfrac14\) ein KK: 4 Paare, also 8 Würfe. KK kann aber auch über zwei Paare reichen (Wurf 2 und 3) und kommt deshalb früher.`, T`You split the tosses into separate pairs (1–2, 3–4, …), each HH with \(\tfrac14\): 4 pairs, so 8 tosses. But HH can also straddle two pairs (tosses 2 and 3), so it comes sooner.`) }
      ],
      hints: [
        L('Beschreibe, wo du stehst, durch einen Zustand: „noch nichts Brauchbares“ und „der letzte Wurf war Kopf“.', 'Describe where you stand by a state: “nothing useful yet” and “the last toss was heads”.'),
        L('Sei a die erwartete Zahl noch nötiger Würfe vom Start aus und b die nach einem Kopf. Bedinge auf den nächsten Wurf.', 'Let a be the expected number of tosses still needed from the start and b the number after a head. Condition on the next toss.'),
        L('Vom Start: ein Wurf, dann bist du im Zustand „Kopf“ oder wieder am Start. Von „Kopf“: ein Wurf, dann fertig oder wieder am Start.', 'From the start: one toss, then you are in the state “head” or back at the start. From “head”: one toss, then done or back at the start.')
      ],
      steps: [
        L('Zustände: S (Start oder letzter Wurf Zahl) und K (letzter Wurf Kopf).', 'States: S (start, or last toss tails) and H (last toss heads).'),
        L(T`Vom Start: \(a = 1 + \tfrac12 b + \tfrac12 a\).`, T`From the start: \(a = 1 + \tfrac12 b + \tfrac12 a\).`),
        L(T`Von K: \(b = 1 + \tfrac12 \cdot 0 + \tfrac12 a\).`, T`From H: \(b = 1 + \tfrac12 \cdot 0 + \tfrac12 a\).`),
        L(T`Lösen: \(a = ${tex(untilHH)}\), \(b = ${tex(afterH)}\).`, T`Solve: \(a = ${tex(untilHH)}\), \(b = ${tex(afterH)}\).`)
      ],
      solution: L(T`<p>Sei a die erwartete Zahl noch nötiger Würfe vom Start aus (oder nach einer Zahl, das ist dasselbe) und b die nach einem Kopf. Bedinge auf den nächsten Wurf: Er zählt mit, und je nach Ergebnis landest du in einem Zustand:</p>\[\begin{aligned}a &= 1 + \tfrac12\, b + \tfrac12\, a, \\ b &= 1 + \tfrac12 \cdot 0 + \tfrac12\, a.\end{aligned}\]<p>Warum darf man so mitteln? Der Mittelwert über alle Spiele ist der Durchschnitt der Mittelwerte in den beiden Fällen des nächsten Wurfs, jeder mit seiner Wahrscheinlichkeit ½ gewichtet – wie bei der totalen Wahrscheinlichkeit (Wahrscheinlichkeit 7 nennt das den Satz vom totalen Erwartungswert).</p><p>Aus der ersten Gleichung folgt \(a = 2 + b\), mit der zweiten \(a = 3 + \tfrac12 a\), also \(a = ${tex(untilHH)}\) und \(b = ${tex(afterH)}\).</p><p>Kontrolle auf einem zweiten Weg: Ein „Versuch“ wartet auf einen Kopf (im Mittel 2 Würfe) und wirft dann noch einmal (1 Wurf); er gelingt mit ½. Im Mittel brauchst du 2 Versuche zu je 3 Würfen: wieder ${num(untilHH)}. Plausibel: länger als die 4 Würfe für „Kopf, dann Zahl“, weil ein Fehlschlag hier alles Erreichte zunichtemacht.</p>`,
        T`<p>Let a be the expected number of tosses still needed from the start (or after a tail, which is the same) and b the number after a head. Condition on the next toss: it counts, and depending on its result you land in a state:</p>\[\begin{aligned}a &= 1 + \tfrac12\, b + \tfrac12\, a, \\ b &= 1 + \tfrac12 \cdot 0 + \tfrac12\, a.\end{aligned}\]<p>Why may you average like this? The mean over all games is the average of the means in the two cases of the next toss, each weighted with its probability ½ – as with the law of total probability (Probability 7 calls it the law of total expectation).</p><p>The first equation gives \(a = 2 + b\), and with the second \(a = 3 + \tfrac12 a\), so \(a = ${tex(untilHH)}\) and \(b = ${tex(afterH)}\).</p><p>A check by a second route: an “attempt” waits for a head (2 tosses on average) and then tosses once more (1 toss); it succeeds with ½. On average you need 2 attempts of 3 tosses each: ${num(untilHH)} again. Sanity check: longer than the 4 tosses for “heads, then tails”, because a failure here destroys all progress.</p>`),
      followUps: [
        { q: L('Wie lange dauert es im Mittel bis „Kopf, direkt danach Zahl“ (KZ)?', 'How long does it take on average until “heads, directly followed by tails” (HT)?'),
          a: L(T`${num(untilHT)} Würfe: Warte auf den ersten Kopf (im Mittel 2). Danach beendet jede Zahl das Spiel, und jeder weitere Kopf lässt dich im selben Zustand – noch einmal im Mittel 2 Würfe. Bei KK wirft dich ein Fehlschlag dagegen zurück an den Start.`, T`${num(untilHT)} tosses: wait for the first head (2 on average). After that every tail ends the game, and every further head keeps you in the same state – another 2 tosses on average. With HH, by contrast, a failure throws you back to the start.`) },
        { q: L('Und bis dreimal Kopf hintereinander?', 'And until three heads in a row?'),
          a: L(T`Dieselbe Methode mit den Zuständen 0, 1 und 2 Köpfe am Ende ergibt ${num(untilHHH)} Würfe. Allgemein für k Köpfe: \(2^{k+1} - 2\).`, T`The same method with the states 0, 1 and 2 heads at the end gives ${num(untilHHH)} tosses. In general for k heads: \(2^{k+1} - 2\).`) },
        { q: L('Was ändert sich bei einer Münze, die mit Wahrscheinlichkeit p Kopf zeigt?', 'What changes for a coin that shows heads with probability p?'),
          a: L(T`Die Gleichungen werden \(a = 1 + p\,b + (1-p)\,a\) und \(b = 1 + (1-p)\,a\). Daraus \(a = \tfrac{1 + p}{p^2}\); für p = ½ wieder ${num(untilHH)}.`, T`The equations become \(a = 1 + p\,b + (1-p)\,a\) and \(b = 1 + (1-p)\,a\). This gives \(a = \tfrac{1 + p}{p^2}\); for p = ½ again ${num(untilHH)}.`) }
      ]
    },
    {
      id: 'w5-i4',
      title: L('Jede Augenzahl einmal sehen', 'Seeing every face'),
      difficulty: 3,
      tags: ['expectation', 'linearity', 'distribution'],
      prompt: L('<p>Du würfelst so lange, bis jede Zahl von 1 bis 6 mindestens einmal gefallen ist. Wie viele Würfe brauchst du im Mittel?</p>',
        '<p>You roll a die until every number from 1 to 6 has come up at least once. How many rolls do you need on average?</p>'),
      answer: collect,
      percentHint: false,
      unit: L('Würfe', 'rolls'),
      answerText: L(num(collect) + ' Würfe', num(collect) + ' rolls'),
      mistakes: [
        { value: 6, message: L('Sechs Würfe reichen nur, wenn sich keine Zahl wiederholt – das ist sehr unwahrscheinlich.', 'Six rolls are enough only if no number repeats – that is very unlikely.') },
        { value: 36, message: L('Das sind sechs Wartezeiten von je 6 Würfen. Die frühen Wartezeiten sind aber kurz: Die erste neue Zahl kommt sofort.', 'That is six waits of 6 rolls each. But the early waits are short: the first new number comes at once.') }
      ],
      hints: [
        L('Teile das Warten in Abschnitte: von k verschiedenen gesehenen Zahlen bis k + 1.', 'Split the waiting into stages: from k different numbers seen to k + 1.'),
        L('Wenn k Zahlen schon gesehen sind, zeigt jeder Wurf mit Wahrscheinlichkeit (6 − k)/6 eine neue. Wie lange dauert dieser Abschnitt im Mittel?', 'When k numbers have been seen, each roll shows a new one with probability (6 − k)/6. How long does this stage last on average?'),
        L('Die Gesamtzahl ist die Summe der Abschnitte; die Linearität erledigt den Rest.', 'The total is the sum of the stages; linearity does the rest.')
      ],
      steps: [
        L('Abschnitt k (k Zahlen schon gesehen, k = 0, …, 5): geometrisch mit p = (6 − k)/6.', 'Stage k (k numbers already seen, k = 0, …, 5): geometric with p = (6 − k)/6.'),
        L('Seine mittlere Länge ist 1/p = 6/(6 − k).', 'Its mean length is 1/p = 6/(6 − k).'),
        L(T`Summe: \(6\left(1 + \tfrac12 + \tfrac13 + \tfrac14 + \tfrac15 + \tfrac16\right) = ${tex(collect)}\).`, T`Sum: \(6\left(1 + \tfrac12 + \tfrac13 + \tfrac14 + \tfrac15 + \tfrac16\right) = ${tex(collect)}\).`),
        L('Plausibel: Allein die letzte fehlende Zahl kostet im Mittel 6 Würfe.', 'Sanity check: the last missing number alone takes 6 rolls on average.')
      ],
      solution: L(T`<p>Teile die Wartezeit in sechs Abschnitte. Im Abschnitt k sind schon k verschiedene Zahlen gefallen (k = 0, …, 5), und jeder Wurf zeigt mit Wahrscheinlichkeit \(\tfrac{6 - k}{6}\) eine neue. Die Länge des Abschnitts ist geometrisch verteilt mit Mittelwert \(\tfrac{6}{6 - k}\). Mit der Linearität:</p>\[\begin{aligned}&E[T] \\ &\quad = \frac66 + \frac65 + \frac64 + \frac63 + \frac62 + \frac61 \\ &\quad = ${range(1, 6).reverse().map((k) => tex(6 / k)).join(' + ')} \\ &\quad = ${tex(collect)}.\end{aligned}\]<p>Plausibel: Mehr als die Hälfte der Zeit (${num(6 / 2 + 6 / 1)} Würfe) geht für die letzten beiden fehlenden Zahlen drauf – die erste neue Zahl kommt dagegen sofort.</p>`,
        T`<p>Split the waiting time into six stages. In stage k, k different numbers have already come up (k = 0, …, 5), and each roll shows a new one with probability \(\tfrac{6 - k}{6}\). The length of the stage is geometric with mean \(\tfrac{6}{6 - k}\). By linearity:</p>\[\begin{aligned}&E[T] \\ &\quad = \frac66 + \frac65 + \frac64 + \frac63 + \frac62 + \frac61 \\ &\quad = ${range(1, 6).reverse().map((k) => tex(6 / k)).join(' + ')} \\ &\quad = ${tex(collect)}.\end{aligned}\]<p>Sanity check: more than half of the time (${num(6 / 2 + 6 / 1)} rolls) goes into the last two missing numbers – the first new number, by contrast, comes at once.</p>`),
      followUps: [
        { q: L('Wie viele Würfe dauert es, bis 1, 2 und 3 gefallen sind (die anderen Zahlen sind egal)?', 'How many rolls does it take until 1, 2 and 3 have come up (the other numbers do not matter)?'),
          a: L(T`Abschnitte mit 3, 2 und 1 fehlenden Zielzahlen: \(\tfrac63 + \tfrac62 + \tfrac61 = ${tex(collect123)}\) – der größte Teil steckt in der letzten fehlenden Zahl.`, T`Stages with 3, 2 and 1 target numbers missing: \(\tfrac63 + \tfrac62 + \tfrac61 = ${tex(collect123)}\) – most of it is in the last missing number.`) },
        { q: L('Und bei einer Münze, bis beide Seiten gefallen sind?', 'And for a coin, until both sides have come up?'),
          a: L(T`\(\tfrac22 + \tfrac21 = 3\) Würfe: Der erste Wurf ist immer neu, danach wartest du im Mittel 2 Würfe auf die andere Seite.`, T`\(\tfrac22 + \tfrac21 = 3\) tosses: the first toss is always new, and then you wait 2 tosses on average for the other side.`) }
      ]
    }
  ]);

  // ---------- Level 6: Stetige Verteilungen ----------

  // A 1 m rod cut at a uniform point: the longer piece is uniform on [1/2, 1].
  const longer = (0.5 + 1) / 2;                                                  // 0.75

  // Three orders uniform in a minute: P(last ≤ t) = (t/60)³.
  const minute = 60;
  const lastMedian = minute * Math.pow(0.5, 1 / 3);                              // 47.6 s
  const firstMedian = minute * (1 - Math.pow(0.5, 1 / 3));                       // 12.4 s
  const lastMedian10 = minute * Math.pow(0.5, 1 / 10);                           // 56.0 s

  // A uniform payoff on [0, 100] with one redraw: keep above the value of a redraw.
  const redrawValue = 50;
  const withRedraw = 0.5 * (redrawValue + 100) / 2 + 0.5 * redrawValue;          // 62.5
  const redrawAt = (t) => (1 - t / 100) * (t + 100) / 2 + (t / 100) * redrawValue;
  const twoRedraws = (1 - withRedraw / 100) * (withRedraw + 100) / 2 + (withRedraw / 100) * withRedraw;   // 69.5
  const bestOfTwo = 200 / 3;                                                     // seeing both draws

  // Bid filled at rate 2, ask at rate 1 per minute; times in seconds.
  const rateBid = 2;
  const rateAsk = 1;
  const meanBid = minute / rateBid;                                              // 30
  const meanAsk = minute / rateAsk;                                              // 60
  const meanFirst = minute / (rateBid + rateAsk);                                // 20
  const meanBoth = meanBid + meanAsk - meanFirst;                                // 70
  const bidFirst = rateBid / (rateBid + rateAsk);                                // 2/3
  const bothInMinute = (1 - Math.exp(-rateBid)) * (1 - Math.exp(-rateAsk));      // 0.547

  register(6, [
    {
      id: 'w6-i1',
      title: L('Das längere Stück', 'The longer piece'),
      difficulty: 1,
      tags: ['distribution', 'symmetry'],
      prompt: L('<p>Ein 1 m langer Stab wird an einer gleichverteilt zufälligen Stelle durchgeschnitten. Wie lang ist das längere Stück im Mittel?</p>',
        '<p>A rod 1 m long is cut at a point chosen uniformly at random. What is the expected length of the longer piece?</p>'),
      answer: longer,
      percentHint: false,
      unit: 'm',
      answerText: num(longer) + ' m',
      mistakes: [
        { value: 0.5, message: L('Das ist die mittlere Länge eines beliebigen Stücks. Das längere ist immer mindestens 0,5 m lang.', 'That is the average length of either piece. The longer one is always at least 0.5 m long.') },
        { value: 1 - longer, message: L('Das ist das kürzere Stück.', 'That is the shorter piece.') },
        { value: 2 / 3, message: L('Das ist der Mittelwert des größeren von zwei unabhängigen zufälligen Punkten – eine andere Frage. Hier bestimmt ein einziger Schnitt beide Stücke.', 'That is the mean of the larger of two independent random points – a different question. Here a single cut determines both pieces.') }
      ],
      hints: [
        L('Nenne die Schnittstelle U, gleichverteilt zwischen 0 und 1. Drück das längere Stück L durch U aus.', 'Call the cut point U, uniform between 0 and 1. Express the longer piece L through U.'),
        L('Bestimme die Verteilungsfunktion von L: Wann ist L ≤ x, für x zwischen ½ und 1?', 'Find the distribution function of L: when is L ≤ x, for x between ½ and 1?'),
        L('L ≤ x heißt: Beide Stücke sind höchstens x lang, also 1 − x ≤ U ≤ x.', 'L ≤ x means: both pieces are at most x long, so 1 − x ≤ U ≤ x.')
      ],
      steps: [
        L(T`\(L = \max(U, 1 - U)\) liegt zwischen ½ und 1.`, T`\(L = \max(U, 1 - U)\) lies between ½ and 1.`),
        L(T`\(P(L \le x) = P(1 - x \le U \le x) = 2x - 1\) für \(\tfrac12 \le x \le 1\).`, T`\(P(L \le x) = P(1 - x \le U \le x) = 2x - 1\) for \(\tfrac12 \le x \le 1\).`),
        L('Diese Verteilungsfunktion steigt geradlinig von 0 auf 1: L ist gleichverteilt auf [½, 1].', 'This distribution function rises in a straight line from 0 to 1: L is uniform on [½, 1].'),
        L(T`\(E[L] = ${tex(longer)}\) m; das kürzere Stück ist im Mittel \(${tex(1 - longer)}\) m lang.`, T`\(E[L] = ${tex(longer)}\) m; the shorter piece is \(${tex(1 - longer)}\) m long on average.`)
      ],
      solution: L(T`<p>Sei U die Schnittstelle, gleichverteilt auf [0, 1]; das längere Stück ist \(L = \max(U, 1 - U)\). Für \(\tfrac12 \le x \le 1\) ist L höchstens x, wenn beide Stücke höchstens x lang sind:</p>\[\begin{aligned}P(L \le x) &= P(1 - x \le U \le x) \\ &= x - (1 - x) \\ &= 2x - 1.\end{aligned}\]<p>Das steigt geradlinig von 0 (bei x = ½) auf 1 (bei x = 1): L ist gleichverteilt auf [½, 1], also \(E[L] = \tfrac{1/2 + 1}{2} = ${tex(longer)}\) m.</p><p>Mit Symmetrie geht es noch schneller: Mit Wahrscheinlichkeit ½ liegt der Schnitt in der rechten Hälfte; dann ist U gleichverteilt auf [½, 1] und selbst das längere Stück. Die linke Hälfte ist das Spiegelbild. Plausibel: Kürzeres und längeres Stück ergeben zusammen 1 m, im Mittel \(${tex(1 - longer)} + ${tex(longer)}\).</p>`,
        T`<p>Let U be the cut point, uniform on [0, 1]; the longer piece is \(L = \max(U, 1 - U)\). For \(\tfrac12 \le x \le 1\), L is at most x when both pieces are at most x long:</p>\[\begin{aligned}P(L \le x) &= P(1 - x \le U \le x) \\ &= x - (1 - x) \\ &= 2x - 1.\end{aligned}\]<p>This rises in a straight line from 0 (at x = ½) to 1 (at x = 1): L is uniform on [½, 1], so \(E[L] = \tfrac{1/2 + 1}{2} = ${tex(longer)}\) m.</p><p>Symmetry is even quicker: with probability ½ the cut lies in the right half; then U is uniform on [½, 1] and is itself the longer piece. The left half is the mirror image. Sanity check: the shorter and the longer piece add up to 1 m, on average \(${tex(1 - longer)} + ${tex(longer)}\).</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich ist das längere Stück mindestens dreimal so lang wie das kürzere?', 'How likely is it that the longer piece is at least three times as long as the shorter one?'),
          a: L(T`Das heißt: Das kürzere Stück ist höchstens ¼ m, also \(U \le \tfrac14\) oder \(U \ge \tfrac34\). Wahrscheinlichkeit \(\tfrac14 + \tfrac14 = \tfrac12\).`, T`That means the shorter piece is at most ¼ m, so \(U \le \tfrac14\) or \(U \ge \tfrac34\). Probability \(\tfrac14 + \tfrac14 = \tfrac12\).`) },
        { q: L('Welche Länge überschreitet das längere Stück in der Hälfte der Fälle (der Median)?', 'Which length does the longer piece exceed half of the time (the median)?'),
          a: L(T`\(2m - 1 = \tfrac12\) ergibt \(m = ${tex(longer)}\) m: Bei einer Gleichverteilung fallen Median und Mittelwert zusammen.`, T`\(2m - 1 = \tfrac12\) gives \(m = ${tex(longer)}\) m: for a uniform distribution the median and the mean coincide.`) }
      ]
    },
    {
      id: 'w6-i2',
      title: L('Wann ist die letzte von drei Orders da?', 'When has the last of three orders arrived?'),
      difficulty: 2,
      tags: ['distribution'],
      prompt: L('<p>In der nächsten Minute treffen drei Orders ein, jede zu einem gleichverteilt zufälligen Zeitpunkt und unabhängig von den anderen. Nach wie vielen Sekunden sind mit Wahrscheinlichkeit ½ alle drei da? (Das ist der Median der letzten Ankunftszeit.)</p>',
        '<p>Three orders will arrive in the next minute, each at a uniformly random moment and independently of the others. After how many seconds have all three arrived with probability ½? (That is the median of the last arrival time.)</p>'),
      answer: lastMedian,
      percentHint: false,
      unit: 's',
      answerText: m(T`60 \cdot (\tfrac12)^{1/3} ` + is(lastMedian, 1)) + ' s',
      mistakes: [
        { value: 30, message: L('Das ist der Median einer einzelnen Ankunft. Die letzte von dreien kommt später.', 'That is the median of a single arrival. The last of three comes later.') },
        { value: 45, message: L('Das ist der Mittelwert der letzten Ankunft (drei Viertel der Minute), nicht ihr Median.', 'That is the mean of the last arrival (three quarters of the minute), not its median.') },
        { value: minute * Math.pow(0.5, 3), message: L(T`Du hast ½ hoch 3 genommen. Aus \((t/60)^3 = \tfrac12\) folgt aber \(t/60 = (\tfrac12)^{1/3}\), die dritte Wurzel.`, T`You took ½ to the power of 3. But \((t/60)^3 = \tfrac12\) gives \(t/60 = (\tfrac12)^{1/3}\), the cube root.`) }
      ],
      hints: [
        L('Alle drei sind bis zur Zeit t da, genau wenn die letzte bis t da ist. Schreib das als Ereignis über jede einzelne Order.', 'All three have arrived by time t exactly when the last one has. Write that as an event about each single order.'),
        L('Eine Order ist bis t mit Wahrscheinlichkeit t/60 da; die drei sind unabhängig.', 'One order has arrived by t with probability t/60; the three are independent.'),
        L('Setze P(alle drei bis t) = ½ und löse nach t auf.', 'Set P(all three by t) = ½ and solve for t.')
      ],
      steps: [
        L('{letzte ≤ t} = {jede der drei ≤ t}.', '{last ≤ t} = {each of the three ≤ t}.'),
        L(T`Unabhängigkeit: \(F(t) = (t/60)^3\) für \(0 \le t \le 60\).`, T`Independence: \(F(t) = (t/60)^3\) for \(0 \le t \le 60\).`),
        L(T`\((t/60)^3 = \tfrac12\) ergibt \(t = 60 \cdot (\tfrac12)^{1/3}\).`, T`\((t/60)^3 = \tfrac12\) gives \(t = 60 \cdot (\tfrac12)^{1/3}\).`),
        L(T`\(t ${is(lastMedian, 1)}\) s, später als die 30 s einer einzelnen Order, wie es sein muss.`, T`\(t ${is(lastMedian, 1)}\) s, later than the 30 s of a single order, as it must be.`)
      ],
      solution: L(T`<p>Die letzte Order ist bis t da, genau wenn jede der drei bis t da ist. Jede einzelne ist bis t mit Wahrscheinlichkeit \(\tfrac{t}{60}\) da, und die drei sind unabhängig. Also ist die Verteilungsfunktion der letzten Ankunft</p>\[F(t) = \left(\frac{t}{60}\right)^3, \qquad 0 \le t \le 60.\]<p>Den Median liefert \(F(t) = \tfrac12\):</p>\[\begin{aligned}t &= 60 \cdot \left(\tfrac12\right)^{1/3} \\ &${is(minute * Math.pow(0.5, 1 / 3), 2)} \text{ s}, \\ (\tfrac12)^{1/3} &${is(Math.pow(0.5, 1 / 3), 4)}.\end{aligned}\]<p>Plausibel: später als der Median einer einzelnen Order (30 s), aber vor dem Ende der Minute. Dass er über dem Mittelwert 45 s liegt, passt zur Form der Dichte \(3t^2/60^3\), die nach rechts ansteigt.</p>`,
        T`<p>The last order has arrived by t exactly when each of the three has arrived by t. Each single one has arrived by t with probability \(\tfrac{t}{60}\), and the three are independent. So the distribution function of the last arrival is</p>\[F(t) = \left(\frac{t}{60}\right)^3, \qquad 0 \le t \le 60.\]<p>The median comes from \(F(t) = \tfrac12\):</p>\[\begin{aligned}t &= 60 \cdot \left(\tfrac12\right)^{1/3} \\ &${is(minute * Math.pow(0.5, 1 / 3), 2)} \text{ s}, \\ (\tfrac12)^{1/3} &${is(Math.pow(0.5, 1 / 3), 4)}.\end{aligned}\]<p>Sanity check: later than the median of a single order (30 s), but before the end of the minute. That it lies above the mean of 45 s fits the shape of the density \(3t^2/60^3\), which rises to the right.</p>`),
      followUps: [
        { q: L('Und die erste der drei: Wann ist mit Wahrscheinlichkeit ½ mindestens eine da?', 'And the first of the three: when has at least one arrived with probability ½?'),
          a: L(T`Keine bis t: \((1 - t/60)^3 = \tfrac12\), also \(t = 60\left(1 - (\tfrac12)^{1/3}\right) ${is(firstMedian, 1)}\) s.`, T`None by t: \((1 - t/60)^3 = \tfrac12\), so \(t = 60\left(1 - (\tfrac12)^{1/3}\right) ${is(firstMedian, 1)}\) s.`) },
        { q: L('Was passiert mit dem Median der letzten Ankunft, wenn es n Orders sind und n wächst?', 'What happens to the median of the last arrival with n orders, as n grows?'),
          a: L(T`\(60 \cdot (\tfrac12)^{1/n} \to 60\): Bei vielen Orders kommt fast sicher eine kurz vor Schluss. Für n = 10 sind es schon \(${is(lastMedian10, 1)}\) s.`, T`\(60 \cdot (\tfrac12)^{1/n} \to 60\): with many orders, one almost surely arrives close to the end. For n = 10 it is already \(${is(lastMedian10, 1)}\) s.`) }
      ]
    },
    {
      id: 'w6-i3',
      title: L('Eine Zufallszahl mit einer neuen Ziehung', 'A random number with one redraw'),
      difficulty: 2,
      tags: ['expectation', 'distribution'],
      prompt: L('<p>Ein Kontrakt zahlt X Euro, wobei X gleichverteilt zwischen 0 und 100 ist. Du siehst X und darfst es einmal verwerfen und ein neues X ziehen, das dann zählt. Was ist der Kontrakt mit der besten Strategie wert, und wie viel würdest du höchstens dafür bieten?</p>',
        '<p>A contract pays X euros, where X is uniform between 0 and 100. You see X and may throw it away once and draw a new X, which then counts. What is the contract worth with the best strategy, and what is the most you would bid for it?</p>'),
      answer: withRedraw,
      percentHint: false,
      unit: '€',
      answerText: eur(withRedraw),
      mistakes: [
        { value: redrawValue, message: L('Das ist der Wert ohne die neue Ziehung. Die Option ist etwas wert.', 'That is the value without the redraw. The option is worth something.') },
        { value: (redrawValue + 100) / 2, message: L('Das ist der mittlere Wert eines <em>behaltenen</em> X. In der Hälfte der Fälle ziehst du neu und bekommst im Mittel nur 50.', 'That is the average value of a <em>kept</em> X. Half of the time you redraw and get only 50 on average.') },
        { value: bestOfTwo, message: L('Das wäre der Wert, wenn du beide Ziehungen sehen und die bessere wählen dürftest. Du musst aber entscheiden, bevor du die zweite siehst.', 'That would be the value if you could see both draws and pick the better one. But you must decide before you see the second.') }
      ],
      hints: [
        L('Arbeite rückwärts: Was ist eine neue Ziehung im Mittel wert?', 'Work backwards: what is a redraw worth on average?'),
        L('Behalte X genau dann, wenn es mehr bringt als eine neue Ziehung.', 'Keep X exactly when it brings more than a redraw.'),
        L('Wenn du behältst, ist X gleichverteilt auf (50, 100). Mittle die beiden Fälle.', 'Given that you keep, X is uniform on (50, 100). Average the two cases.')
      ],
      steps: [
        L(T`Eine neue Ziehung ist \(E[X] = ${redrawValue}\) wert.`, T`A redraw is worth \(E[X] = ${redrawValue}\).`),
        L(T`Behalte X über ${redrawValue} (Wahrscheinlichkeit ½), sonst ziehe neu.`, T`Keep X above ${redrawValue} (probability ½); otherwise redraw.`),
        L(T`Wenn du behältst, ist X gleichverteilt auf (${redrawValue}, 100), Mittelwert ${num((redrawValue + 100) / 2)}.`, T`Given that you keep, X is uniform on (${redrawValue}, 100) with mean ${num((redrawValue + 100) / 2)}.`),
        L(T`Wert \(\tfrac12 \cdot ${tex((redrawValue + 100) / 2)} + \tfrac12 \cdot ${redrawValue} = ${tex(withRedraw)}\); bieten etwas darunter, etwa 60.`, T`Value \(\tfrac12 \cdot ${tex((redrawValue + 100) / 2)} + \tfrac12 \cdot ${redrawValue} = ${tex(withRedraw)}\); bid somewhat below, around 60.`)
      ],
      solution: L(T`<p>Rückwärts: Eine neue Ziehung ist im Mittel ${redrawValue} € wert. Ein X über ${redrawValue} behältst du also, eines darunter verwirfst du. Mit Wahrscheinlichkeit ½ behältst du, und dann ist X gleichverteilt auf (${redrawValue}, 100), im Mittel ${num((redrawValue + 100) / 2)}:</p>\[\begin{aligned}\text{Wert} &= \tfrac12 \cdot ${tex((redrawValue + 100) / 2)} + \tfrac12 \cdot ${redrawValue} \\ &= ${tex(withRedraw)}.\end{aligned}\]<p>Dass die Schwelle ${redrawValue} die beste ist, zeigt eine Probe: Mit Schwelle t ist der Wert \((1 - \tfrac{t}{100}) \cdot \tfrac{t + 100}{2} + \tfrac{t}{100} \cdot ${redrawValue}\); das ergibt ${num(redrawAt(40))} bei t = 40 und ${num(redrawAt(60))} bei t = 60, aber ${num(redrawAt(50))} bei t = 50.</p><p>Bieten würdest du höchstens ${fixed(withRedraw, 2)} €, in der Praxis etwas weniger, etwa 60 €. Es ist dieselbe Logik wie beim Interviewproblem „Ein Würfel mit einem Neuwurf“ (Wahrscheinlichkeit 4).</p>`,
        T`<p>Backwards: a redraw is worth €${redrawValue} on average. So you keep an X above ${redrawValue} and throw away one below. With probability ½ you keep, and then X is uniform on (${redrawValue}, 100), with mean ${num((redrawValue + 100) / 2)}:</p>\[\begin{aligned}\text{value} &= \tfrac12 \cdot ${tex((redrawValue + 100) / 2)} + \tfrac12 \cdot ${redrawValue} \\ &= ${tex(withRedraw)}.\end{aligned}\]<p>A quick test shows that the threshold ${redrawValue} is best: with threshold t the value is \((1 - \tfrac{t}{100}) \cdot \tfrac{t + 100}{2} + \tfrac{t}{100} \cdot ${redrawValue}\); that gives ${num(redrawAt(40))} at t = 40 and ${num(redrawAt(60))} at t = 60, but ${num(redrawAt(50))} at t = 50.</p><p>You would bid at most €${fixed(withRedraw, 2)}, in practice a little less, around €60. It is the same logic as in the interview problem “A die with one reroll” (Probability 4).</p>`),
      followUps: [
        { q: L('Du darfst bis zu zweimal neu ziehen. Was ist der Kontrakt wert?', 'You may redraw up to twice. What is the contract worth?'),
          a: L(T`Nach der ersten neuen Ziehung stehst du vor dem Spiel mit einer Ziehung, Wert ${num(withRedraw)}. Behalte das erste X also nur über ${num(withRedraw)}: \(${tex(1 - withRedraw / 100)} \cdot \tfrac{${tex(withRedraw)} + 100}{2} + ${tex(withRedraw / 100)} \cdot ${tex(withRedraw)} ${is(twoRedraws, 2)}\).`, T`After the first redraw you face the game with one redraw, worth ${num(withRedraw)}. So keep the first X only above ${num(withRedraw)}: \(${tex(1 - withRedraw / 100)} \cdot \tfrac{${tex(withRedraw)} + 100}{2} + ${tex(withRedraw / 100)} \cdot ${tex(withRedraw)} ${is(twoRedraws, 2)}\).`) },
        { q: L('Was wäre es wert, wenn du beide Ziehungen sehen und die bessere nehmen dürftest?', 'What would it be worth if you could see both draws and take the better one?'),
          a: L(T`Der Erwartungswert des Maximums zweier Gleichverteilungen: Zwei zufällige Punkte teilen die Strecke von 0 bis 100 nach der Symmetrie in drei Stücke mit gleicher mittlerer Länge \(\tfrac{100}{3}\), der obere Punkt liegt also im Mittel bei \(\tfrac{200}{3} ${is(bestOfTwo, 1)}\). Mehr als ${num(withRedraw)}: Die zweite Ziehung vor der Entscheidung zu sehen, ist etwas wert.`, T`The expected maximum of two uniforms: by symmetry, two random points cut the range from 0 to 100 into three pieces of the same average length \(\tfrac{100}{3}\), so the upper point lies at \(\tfrac{200}{3} ${is(bestOfTwo, 1)}\) on average. More than ${num(withRedraw)}: seeing the second draw before deciding is worth something.`) }
      ]
    },
    {
      id: 'w6-i4',
      title: L('Warten, bis beide Seiten gefüllt sind', 'Waiting until both sides are filled'),
      difficulty: 3,
      tags: ['distribution', 'linearity', 'market-making'],
      prompt: L(T`<p>Du stellst einen Bid und einen Ask ins Orderbuch. Die Wartezeit bis zum Fill des Bids ist exponentialverteilt mit Rate ${rateBid} pro Minute, die des Asks mit Rate ${rateAsk} pro Minute; die beiden sind unabhängig. Wie viele Sekunden wartest du im Mittel, bis <em>beide</em> Seiten gefüllt sind?</p>`,
        T`<p>You post a bid and an ask in the order book. The waiting time until the bid is filled is exponential with rate ${rateBid} per minute, that of the ask with rate ${rateAsk} per minute; the two are independent. How many seconds do you wait on average until <em>both</em> sides are filled?</p>`),
      answer: meanBoth,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: 's',
      answerText: num(meanBoth) + ' s',
      mistakes: [
        { value: meanAsk, message: L('Das ist die mittlere Wartezeit des Asks allein. Auf beide zu warten dauert länger: Wenn der Ask zuerst kommt, wartest du noch auf den Bid.', 'That is the average wait for the ask alone. Waiting for both takes longer: when the ask comes first, you still wait for the bid.') },
        { value: meanBid + meanAsk, message: L('Das ist die Summe der beiden Wartezeiten. Du wartest aber gleichzeitig auf beide, nicht nacheinander.', 'That is the sum of the two waiting times. But you wait for both at the same time, not one after the other.') },
        { value: meanFirst, message: L('Das ist die Wartezeit bis zum <em>ersten</em> Fill.', 'That is the wait until the <em>first</em> fill.') }
      ],
      hints: [
        L(T`Schreib \(T_B\) und \(T_A\) für die beiden Wartezeiten. Auf beide wartest du \(\max(T_B, T_A)\), auf den ersten Fill \(\min(T_B, T_A)\).`, T`Write \(T_B\) and \(T_A\) for the two waiting times. You wait \(\max(T_B, T_A)\) for both and \(\min(T_B, T_A)\) for the first fill.`),
        L(T`Es gilt \(\max + \min = T_B + T_A\). Du brauchst also nur noch \(E[\min]\).`, T`\(\max + \min = T_B + T_A\). So all you still need is \(E[\min]\).`),
        L(T`\(P(\min > t) = P(T_B > t) \cdot P(T_A > t)\). Welche Verteilung ist das?`, T`\(P(\min > t) = P(T_B > t) \cdot P(T_A > t)\). Which distribution is that?`)
      ],
      steps: [
        L(T`Mittelwerte \(1/\lambda\): \(E[T_B] = ${meanBid}\) s, \(E[T_A] = ${meanAsk}\) s.`, T`Means \(1/\lambda\): \(E[T_B] = ${meanBid}\) s, \(E[T_A] = ${meanAsk}\) s.`),
        L(T`\(P(\min > t) = e^{-${rateBid}t} e^{-${rateTex(rateAsk)}t} = e^{-${rateBid + rateAsk}t}\): Das Minimum ist exponentialverteilt mit Rate ${rateBid + rateAsk}, Mittelwert ${meanFirst} s.`, T`\(P(\min > t) = e^{-${rateBid}t} e^{-${rateTex(rateAsk)}t} = e^{-${rateBid + rateAsk}t}\): the minimum is exponential with rate ${rateBid + rateAsk}, mean ${meanFirst} s.`),
        L(T`\(\max = T_B + T_A - \min\), also \(E[\max] = ${meanBid} + ${meanAsk} - ${meanFirst} = ${meanBoth}\) s (Linearität).`, T`\(\max = T_B + T_A - \min\), so \(E[\max] = ${meanBid} + ${meanAsk} - ${meanFirst} = ${meanBoth}\) s (linearity).`),
        L(T`Plausibel: zwischen ${meanAsk} s (die langsamere Seite allein) und ${meanBid + meanAsk} s (die Summe).`, T`Sanity check: between ${meanAsk} s (the slower side alone) and ${meanBid + meanAsk} s (the sum).`)
      ],
      solution: L(T`<p>Seien \(T_B\) und \(T_A\) die Wartezeiten, mit \(E[T_B] = ${tex(1 / rateBid)}\) min \(= ${meanBid}\) s und \(E[T_A] = ${tex(1 / rateAsk)}\) min \(= ${meanAsk}\) s. Gesucht ist \(E[\max(T_B, T_A)]\).</p><p>Das Minimum ist leicht: Es ist größer als t, wenn beide größer als t sind,</p>\[\begin{aligned}P(\min > t) &= e^{-${rateBid}t} \cdot e^{-${rateTex(rateAsk)}t} \\ &= e^{-${rateBid + rateAsk}t},\end{aligned}\]<p>also exponentialverteilt mit Rate ${rateBid + rateAsk} pro Minute, Mittelwert ${meanFirst} s. Da Maximum und Minimum zusammen \(T_B + T_A\) ergeben, liefert die Linearität</p>\[\begin{aligned}&E[\max] \\ &\quad = E[T_B] + E[T_A] - E[\min] \\ &\quad = ${meanBid} + ${meanAsk} - ${meanFirst} \\ &\quad = ${meanBoth} \text{ s}.\end{aligned}\]<p>Zweiter Weg mit der Gedächtnislosigkeit: Nach dem ersten Fill (im Mittel ${meanFirst} s) beginnt die Wartezeit der anderen Seite neu. Mit Wahrscheinlichkeit \(\tfrac{${rateBid}}{${rateBid + rateAsk}}\) kam der Bid zuerst, dann folgen im Mittel ${meanAsk} s für den Ask; sonst ${meanBid} s für den Bid: \(${meanFirst} + \tfrac23 \cdot ${meanAsk} + \tfrac13 \cdot ${meanBid} = ${tex(meanFirst + bidFirst * meanAsk + (1 - bidFirst) * meanBid)}\).</p>`,
        T`<p>Let \(T_B\) and \(T_A\) be the waiting times, with \(E[T_B] = ${tex(1 / rateBid)}\) min \(= ${meanBid}\) s and \(E[T_A] = ${tex(1 / rateAsk)}\) min \(= ${meanAsk}\) s. We want \(E[\max(T_B, T_A)]\).</p><p>The minimum is easy: it exceeds t when both exceed t,</p>\[\begin{aligned}P(\min > t) &= e^{-${rateBid}t} \cdot e^{-${rateTex(rateAsk)}t} \\ &= e^{-${rateBid + rateAsk}t},\end{aligned}\]<p>so it is exponential with rate ${rateBid + rateAsk} per minute, mean ${meanFirst} s. Since the maximum and the minimum add up to \(T_B + T_A\), linearity gives</p>\[\begin{aligned}&E[\max] \\ &\quad = E[T_B] + E[T_A] - E[\min] \\ &\quad = ${meanBid} + ${meanAsk} - ${meanFirst} \\ &\quad = ${meanBoth} \text{ s}.\end{aligned}\]<p>A second route with memorylessness: after the first fill (${meanFirst} s on average) the waiting time of the other side starts afresh. With probability \(\tfrac{${rateBid}}{${rateBid + rateAsk}}\) the bid came first, and then ${meanAsk} s follow on average for the ask; otherwise ${meanBid} s for the bid: \(${meanFirst} + \tfrac23 \cdot ${meanAsk} + \tfrac13 \cdot ${meanBid} = ${tex(meanFirst + bidFirst * meanAsk + (1 - bidFirst) * meanBid)}\).</p>`),
      followUps: [
        { q: L('Beide Seiten haben dieselbe Rate λ. Wie lange wartest du im Mittel auf beide?', 'Both sides have the same rate λ. How long do you wait for both on average?'),
          a: L(T`\(\tfrac1\lambda + \tfrac1\lambda - \tfrac{1}{2\lambda} = \tfrac{3}{2\lambda}\): anderthalbmal so lange wie auf eine Seite.`, T`\(\tfrac1\lambda + \tfrac1\lambda - \tfrac{1}{2\lambda} = \tfrac{3}{2\lambda}\): one and a half times the wait for one side.`) },
        { q: L('Wie wahrscheinlich wird der Bid zuerst gefüllt?', 'How likely is it that the bid is filled first?'),
          a: L(T`Integriere \(P(T_A > t)\) gegen die Dichte von \(T_B\): \(\int_0^\infty ${rateBid} e^{-${rateBid}t} e^{-${rateTex(rateAsk)}t}\,dt = \tfrac{${rateBid}}{${rateBid + rateAsk}} ${is(bidFirst, 3)}\). Allgemein \(\tfrac{\lambda_B}{\lambda_B + \lambda_A}\).`, T`Integrate \(P(T_A > t)\) against the density of \(T_B\): \(\int_0^\infty ${rateBid} e^{-${rateBid}t} e^{-${rateTex(rateAsk)}t}\,dt = \tfrac{${rateBid}}{${rateBid + rateAsk}} ${is(bidFirst, 3)}\). In general \(\tfrac{\lambda_B}{\lambda_B + \lambda_A}\).`) },
        { q: L('Wie wahrscheinlich sind beide Seiten innerhalb einer Minute gefüllt?', 'How likely is it that both sides are filled within one minute?'),
          a: L(T`Unabhängig: \((1 - e^{-${rateBid}})(1 - e^{-${rateAsk}}) ${is(bothInMinute, 3)}\).`, T`Independent: \((1 - e^{-${rateBid}})(1 - e^{-${rateAsk}}) ${is(bothInMinute, 3)}\).`) }
      ]
    }
  ]);

  // ---------- Level 7: Mehrere Zufallsvariablen ----------

  // The sum of 100 dice.
  const nDice = 100;
  const sumVar = nDice * dieVar;                                                 // 291.7
  const sumSd = Math.sqrt(sumVar);                                               // 17.1
  const diffSd = Math.sqrt(2 * sumVar);                                          // 24.2

  // The sum of two dice given at least one 6: 11 equally likely outcomes.
  const sixRow = sum(range(1, 6).map((b) => 6 + b));                             // red 6: 57
  const sixCol = sum(range(1, 5).map((r) => r + 6));                             // blue 6, red 1–5: 45
  const sumGivenSix = (sixRow + sixCol) / 11;                                    // 102/11
  const otherGivenSix = (sum(range(1, 5)) * 2 + 6) / 11;                         // 36/11
  const sumGivenOne = 14 - sumGivenSix;                                          // 52/11

  // Correlation of one die with the sum: Cov = Var(R), Var(S) = 2 Var(R).
  const corrDieSum = dieVar / Math.sqrt(dieVar * 2 * dieVar);                    // 1/√2
  const corrDieSum5 = dieVar / Math.sqrt(dieVar * 5 * dieVar);                   // 1/√5

  // A contract uniform on [0, 100], ask 60; a buyer is informed (buys only above 60) or buys at random.
  const askU = 60;
  const valueAfterBuy = (share, a) => {
    const informedBuy = share * (1 - a / 100);
    const randomBuy = (1 - share) * 0.5;
    const pi = informedBuy / (informedBuy + randomBuy);
    return { pi, value: pi * (a + 100) / 2 + (1 - pi) * 50 };
  };
  const half = valueAfterBuy(0.5, askU);                                         // pi 4/9, value 190/3
  const most = valueAfterBuy(0.8, askU);                                         // pi 16/21, value 1530/21
  const breakEvenHalf = 50 * (3 - Math.sqrt(3));                                 // root of x² − 3x + 1.5 = 0, in % of 100
  const breakEvenMost = 75;                                                      // root of 1.6x² − 3.6x + 1.8 = 0

  register(7, [
    {
      id: 'w7-i1',
      title: L('Die Summe von 100 Würfen', 'The sum of 100 rolls'),
      difficulty: 1,
      tags: ['variance', 'market-making'],
      prompt: L(T`<p>Jemand bittet dich, einen Markt auf die Summe von ${nDice} Würfen eines fairen Würfels zu stellen. Bevor du quotierst, willst du Mitte und Streuung kennen. Wie groß ist die Standardabweichung der Summe?</p>`,
        T`<p>Someone asks you to make a market on the sum of ${nDice} rolls of a fair die. Before you quote, you want to know its centre and its spread. What is the standard deviation of the sum?</p>`),
      answer: sumSd,
      percentHint: false,
      answerText: m(T`\sqrt{${nDice} \cdot \tfrac{35}{12}} ` + is(sumSd, 2)),
      mistakes: [
        { value: nDice * dieSd, message: L(T`Standardabweichungen addieren sich nicht. Bei unabhängigen Würfen addieren sich die Varianzen; die Standardabweichung wächst nur mit \(\sqrt{${nDice}}\).`, T`Standard deviations do not add up. For independent rolls the variances add; the standard deviation grows only with \(\sqrt{${nDice}}\).`) },
        { value: sumVar, message: L('Das ist die Varianz der Summe. Zieh noch die Wurzel.', 'That is the variance of the sum. Now take the square root.') },
        { value: dieSd, message: L('Das ist die Standardabweichung eines einzelnen Wurfs.', 'That is the standard deviation of a single roll.') }
      ],
      hints: [
        L('Fang mit einem einzelnen Wurf an: Wie groß ist seine Varianz?', 'Start with a single roll: what is its variance?'),
        L('Bei unabhängigen Würfen addieren sich die Varianzen.', 'For independent rolls the variances add.')
      ],
      steps: [
        L(T`Ein Wurf: \(\operatorname{Var} = \tfrac{35}{12} ${is(dieVar, 2)}\).`, T`One roll: \(\operatorname{Var} = \tfrac{35}{12} ${is(dieVar, 2)}\).`),
        L(T`Unabhängig: \(\operatorname{Var}(\text{Summe}) = ${nDice} \cdot \tfrac{35}{12} ${is(sumVar, 1)}\).`, T`Independent: \(\operatorname{Var}(\text{sum}) = ${nDice} \cdot \tfrac{35}{12} ${is(sumVar, 1)}\).`),
        L(T`Standardabweichung \(${is(sumSd, 1)}\), um die Mitte \(${nDice} \cdot ${tex(dieMean)} = ${tex(nDice * dieMean)}\).`, T`Standard deviation \(${is(sumSd, 1)}\), around the centre \(${nDice} \cdot ${tex(dieMean)} = ${tex(nDice * dieMean)}\).`)
      ],
      solution: L(T`<p>Ein Wurf hat \(\operatorname{Var} = \tfrac{35}{12} ${is(dieVar, 3)}\) (Wahrscheinlichkeit 5). Die ${nDice} Würfe sind unabhängig, also addieren sich ihre Varianzen:</p>\[\begin{aligned}\operatorname{Var}(S) &= ${nDice} \cdot \frac{35}{12} \\ &${is(sumVar, 2)}, \\ \sigma_S &= \sqrt{${tex(sumVar, 2)}} \\ &${is(sumSd, 2)}.\end{aligned}\]<p>Die Summe liegt also bei ${num(nDice * dieMean)}, plus oder minus etwa ${num(sumSd, 0)}. Plausibel: Die Standardabweichung ist \(\sqrt{${nDice}} = ${Math.sqrt(nDice)}\)-mal die eines Wurfs (${num(dieSd, 2)}), nicht ${nDice}-mal – große und kleine Würfe gleichen sich teilweise aus.</p>`,
        T`<p>One roll has \(\operatorname{Var} = \tfrac{35}{12} ${is(dieVar, 3)}\) (Probability 5). The ${nDice} rolls are independent, so their variances add:</p>\[\begin{aligned}\operatorname{Var}(S) &= ${nDice} \cdot \frac{35}{12} \\ &${is(sumVar, 2)}, \\ \sigma_S &= \sqrt{${tex(sumVar, 2)}} \\ &${is(sumSd, 2)}.\end{aligned}\]<p>So the sum lies at ${num(nDice * dieMean)}, give or take about ${num(sumSd, 0)}. Sanity check: the standard deviation is \(\sqrt{${nDice}} = ${Math.sqrt(nDice)}\) times that of one roll (${num(dieSd, 2)}), not ${nDice} times – high and low rolls partly cancel.</p>`),
      followUps: [
        { q: L(T`Und der Mittelwert der ${nDice} Würfe?`, T`And the average of the ${nDice} rolls?`),
          a: L(T`Die Summe geteilt durch ${nDice}: Standardabweichung \(\tfrac{${tex(sumSd, 2)}}{${nDice}} ${is(sumSd / nDice, 3)}\), also \(\tfrac{${tex(dieSd, 2)}}{\sqrt{${nDice}}}\).`, T`The sum divided by ${nDice}: standard deviation \(\tfrac{${tex(sumSd, 2)}}{${nDice}} ${is(sumSd / nDice, 3)}\), that is \(\tfrac{${tex(dieSd, 2)}}{\sqrt{${nDice}}}\).`) },
        { q: L('Du sollst einen Bereich nennen, in dem die Summe meistens landet. Was sagst du?', 'You are asked for a range in which the sum usually lands. What do you say?'),
          a: L(T`Etwa ${num(nDice * dieMean)} ± ${num(2 * sumSd, 0)} (zwei Standardabweichungen), also ungefähr ${num(nDice * dieMean - 2 * sumSd, 0)} bis ${num(nDice * dieMean + 2 * sumSd, 0)}. Wahrscheinlichkeit 8 zeigt, warum dort etwa 95 % der Summen liegen.`, T`About ${num(nDice * dieMean)} ± ${num(2 * sumSd, 0)} (two standard deviations), so roughly ${num(nDice * dieMean - 2 * sumSd, 0)} to ${num(nDice * dieMean + 2 * sumSd, 0)}. Probability 8 shows why about 95% of the sums land there.`) },
        { q: L(T`Zwei Spieler würfeln je ${nDice}-mal. Standardabweichung der Differenz ihrer Summen?`, T`Two players roll ${nDice} times each. Standard deviation of the difference of their sums?`),
          a: L(T`Auch bei einer Differenz addieren sich die Varianzen unabhängiger Größen: \(\sqrt{2 \cdot ${tex(sumVar, 1)}} ${is(diffSd, 1)}\).`, T`For a difference, too, the variances of independent quantities add: \(\sqrt{2 \cdot ${tex(sumVar, 1)}} ${is(diffSd, 1)}\).`) }
      ]
    },
    {
      id: 'w7-i2',
      title: L('Die Augensumme, wenn eine Sechs dabei ist', 'The sum, given a six'),
      difficulty: 2,
      tags: ['conditional', 'expectation'],
      prompt: L('<p>Ich werfe zwei Würfel, ohne dass du sie siehst. Du fragst: „Zeigt mindestens einer eine 6?“ Ich sage: „Ja.“ Welche Augensumme erwartest du jetzt?</p>',
        '<p>I roll two dice where you cannot see them. You ask: “Does at least one of them show a 6?” I say: “Yes.” What sum of the dice do you expect now?</p>'),
      answer: sumGivenSix,
      percentHint: false,
      answerText: m(T`\tfrac{102}{11} ` + is(sumGivenSix, 2)),
      mistakes: [
        { value: 6 + dieMean, message: L('So wäre es, wenn du wüsstest, <em>welcher</em> Würfel die 6 zeigt. „Mindestens eine 6“ umfasst 11 Ergebnisse, und nur in einem davon (der Doppelsechs) zeigt der andere Würfel ebenfalls 6.', 'That would be right if you knew <em>which</em> die shows the 6. “At least one 6” covers 11 outcomes, and in only one of them (double six) does the other die show a 6 as well.') },
        { value: 7, message: L('Das ist die Augensumme ohne Information. Die 6 hebt sie deutlich an.', 'That is the sum without any information. The 6 raises it considerably.') }
      ],
      hints: [
        L('Welche der 36 Ergebnisse sind noch möglich? Schreib sie auf.', 'Which of the 36 outcomes are still possible? List them.'),
        L('Sie sind gleich wahrscheinlich; ihre mittlere Augensumme ist der bedingte Erwartungswert.', 'They are equally likely; their average sum is the conditional expectation.'),
        L('In allen außer einem zeigt der andere Würfel eine Zahl von 1 bis 5.', 'In all but one of them the other die shows a number from 1 to 5.')
      ],
      steps: [
        L('11 Ergebnisse: (6, b) für b = 1, …, 6 und (r, 6) für r = 1, …, 5.', '11 outcomes: (6, b) for b = 1, …, 6 and (r, 6) for r = 1, …, 5.'),
        L(T`Ihre Summen: 7 bis 12 und 7 bis 11, zusammen ${sixRow} + ${sixCol} = ${sixRow + sixCol}.`, T`Their sums: 7 to 12 and 7 to 11, together ${sixRow} + ${sixCol} = ${sixRow + sixCol}.`),
        L(T`\(E[S \mid \text{mindestens eine 6}] = \tfrac{${sixRow + sixCol}}{11} ${is(sumGivenSix, 2)}\).`, T`\(E[S \mid \text{at least one 6}] = \tfrac{${sixRow + sixCol}}{11} ${is(sumGivenSix, 2)}\).`),
        L(T`Weniger als ${num(6 + dieMean)}, weil die Doppelsechs nur einmal zählt.`, T`Less than ${num(6 + dieMean)}, because the double six counts only once.`)
      ],
      solution: L(T`<p>Noch möglich sind 11 gleich wahrscheinliche Ergebnisse: Rot zeigt 6 und Blau 1 bis 6 (Summen 7 bis 12) oder Blau zeigt 6 und Rot 1 bis 5 (Summen 7 bis 11).</p>\[\begin{aligned}&E[S \mid \text{mindestens eine 6}] \\ &\quad = \tfrac{1}{11}\,[(7 + \dots + 12) \\ &\qquad + (7 + \dots + 11)] \\ &\quad = \frac{${sixRow} + ${sixCol}}{11} \\ &\quad = \frac{${sixRow + sixCol}}{11} \\ &\quad${is(sumGivenSix, 3)}.\end{aligned}\]<p>Zweiter Weg: S ist 6 plus „der andere Würfel“. Der andere zeigt in 10 von 11 Fällen eine Zahl von 1 bis 5 (gleich wahrscheinlich, im Mittel 3) und in einem Fall 6: \(E = \tfrac{10 \cdot 3 + 6}{11} = \tfrac{36}{11} ${is(otherGivenSix, 2)}\), also \(6 + \tfrac{36}{11} = \tfrac{102}{11}\).</p><p>Die verlockende Antwort ${num(6 + dieMean)} gilt nur, wenn du weißt, welcher Würfel die 6 zeigt. „Mindestens eine“ verrät weniger – wie bei „mindestens eine 6“ und der Doppelsechs in Wahrscheinlichkeit 2.</p>`,
        T`<p>Still possible are 11 equally likely outcomes: red shows 6 and blue 1 to 6 (sums 7 to 12), or blue shows 6 and red 1 to 5 (sums 7 to 11).</p>\[\begin{aligned}&E[S \mid \text{at least one 6}] \\ &\quad = \tfrac{1}{11}\,[(7 + \dots + 12) \\ &\qquad + (7 + \dots + 11)] \\ &\quad = \frac{${sixRow} + ${sixCol}}{11} \\ &\quad = \frac{${sixRow + sixCol}}{11} \\ &\quad${is(sumGivenSix, 3)}.\end{aligned}\]<p>A second way: S is 6 plus “the other die”. The other one shows a number from 1 to 5 in 10 of the 11 cases (equally likely, 3 on average) and a 6 in one case: \(E = \tfrac{10 \cdot 3 + 6}{11} = \tfrac{36}{11} ${is(otherGivenSix, 2)}\), so \(6 + \tfrac{36}{11} = \tfrac{102}{11}\).</p><p>The tempting answer ${num(6 + dieMean)} holds only if you know which die shows the 6. “At least one” tells you less – as with “at least one 6” and the double six in Probability 2.</p>`),
      followUps: [
        { q: L('Stattdessen fragst du, ob der <em>rote</em> Würfel eine 6 zeigt, und ich sage „Ja“. Welche Summe erwartest du?', 'Instead you ask whether the <em>red</em> die shows a 6, and I say “yes”. What sum do you expect?'),
          a: L(T`\(6 + ${tex(dieMean)} = ${tex(6 + dieMean)}\): Der blaue Würfel ist davon unberührt.`, T`\(6 + ${tex(dieMean)} = ${tex(6 + dieMean)}\): the blue die is unaffected.`) },
        { q: L('Und wenn du fragst, ob mindestens einer eine 1 zeigt, und ich „Ja“ sage?', 'And if you ask whether at least one shows a 1, and I say “yes”?'),
          a: L(T`Mit der Symmetrie x ↦ 7 − x: \(14 - \tfrac{102}{11} = \tfrac{52}{11} ${is(sumGivenOne, 2)}\).`, T`With the symmetry x ↦ 7 − x: \(14 - \tfrac{102}{11} = \tfrac{52}{11} ${is(sumGivenOne, 2)}\).`) }
      ]
    },
    {
      id: 'w7-i3',
      title: L('Wie stark hängt die Summe an einem Würfel?', 'How much does the sum depend on one die?'),
      difficulty: 2,
      tags: ['variance'],
      prompt: L('<p>Zwei Würfel werden geworfen; R ist der rote Würfel und S = R + B die Augensumme. Wie groß ist die Korrelation zwischen R und S?</p>',
        '<p>Two dice are rolled; R is the red die and S = R + B the sum. What is the correlation between R and S?</p>'),
      answer: corrDieSum,
      percentHint: false,
      answerText: m(T`\tfrac{1}{\sqrt2} ` + is(corrDieSum, 3)),
      mistakes: [
        { value: 0.5, message: L(T`Das ist der Anteil der Varianz von S, der von R stammt: \(\rho^2 = \tfrac12\). Die Korrelation ist die Wurzel daraus.`, T`That is the share of the variance of S that comes from R: \(\rho^2 = \tfrac12\). The correlation is its square root.`) },
        { value: 1, message: L('R legt S nicht fest: Der blaue Würfel bringt eigenes Rauschen dazu.', 'R does not determine S: the blue die adds noise of its own.') },
        { value: dieVar, message: L(T`Das ist die Kovarianz. Teile noch durch \(\sigma_R \sigma_S\).`, T`That is the covariance. Now divide by \(\sigma_R \sigma_S\).`) }
      ],
      hints: [
        L('Berechne zuerst Cov(R, S) und schreibe dazu S = R + B.', 'First compute Cov(R, S), writing S = R + B.'),
        L(T`\(\operatorname{Cov}(R, S) = E[RS] - E[R]E[S]\) mit \(E[RS] = E[R^2] + E[RB]\). Für unabhängige Würfel ist \(E[RB] = E[R]E[B]\).`, T`\(\operatorname{Cov}(R, S) = E[RS] - E[R]E[S]\) with \(E[RS] = E[R^2] + E[RB]\). For independent dice \(E[RB] = E[R]E[B]\).`),
        L(T`Dann durch \(\sigma_R\) und \(\sigma_S\) teilen; \(\operatorname{Var}(S) = \operatorname{Var}(R) + \operatorname{Var}(B)\).`, T`Then divide by \(\sigma_R\) and \(\sigma_S\); \(\operatorname{Var}(S) = \operatorname{Var}(R) + \operatorname{Var}(B)\).`)
      ],
      steps: [
        L(T`\(\operatorname{Cov}(R, S) = E[R^2] + E[R]E[B] - E[R](E[R] + E[B]) = \operatorname{Var}(R) = \tfrac{35}{12}\).`, T`\(\operatorname{Cov}(R, S) = E[R^2] + E[R]E[B] - E[R](E[R] + E[B]) = \operatorname{Var}(R) = \tfrac{35}{12}\).`),
        L(T`\(\operatorname{Var}(S) = 2 \cdot \tfrac{35}{12} = \tfrac{35}{6}\).`, T`\(\operatorname{Var}(S) = 2 \cdot \tfrac{35}{12} = \tfrac{35}{6}\).`),
        L(T`\(\rho = \tfrac{35/12}{\sqrt{35/12 \cdot 35/6}} = \tfrac{1}{\sqrt2} ${is(corrDieSum, 3)}\).`, T`\(\rho = \tfrac{35/12}{\sqrt{35/12 \cdot 35/6}} = \tfrac{1}{\sqrt2} ${is(corrDieSum, 3)}\).`)
      ],
      solution: L(T`<p>Mit S = R + B und der Rechenformel für die Kovarianz:</p>\[\begin{aligned}&\operatorname{Cov}(R, S) \\ &\quad = E[R^2] + E[RB] \\ &\qquad - E[R]\,(E[R] + E[B]) \\ &\quad = E[R^2] - E[R]^2 \\ &\quad = \operatorname{Var}(R) = \tfrac{35}{12},\end{aligned}\]<p>denn für unabhängige Würfel ist \(E[RB] = E[R]E[B]\). Die Varianzen der unabhängigen Würfel addieren sich: \(\operatorname{Var}(S) = \tfrac{35}{6}\). Also</p>\[\begin{aligned}\rho &= \frac{\operatorname{Cov}(R, S)}{\sigma_R\, \sigma_S} \\ &= \frac{35/12}{\sqrt{35/12} \cdot \sqrt{35/6}} \\ &= \sqrt{\tfrac12} \\ &${is(corrDieSum, 3)}.\end{aligned}\]<p>Plausibel: \(\rho^2 = \tfrac12\) – die Hälfte der Varianz von S kommt von R, die andere Hälfte von B. Die Zahlen des Würfels (35/12) kürzen sich heraus; für zwei beliebige unabhängige, gleich verteilte Summanden gilt dasselbe.</p>`,
        T`<p>With S = R + B and the shortcut formula for the covariance:</p>\[\begin{aligned}&\operatorname{Cov}(R, S) \\ &\quad = E[R^2] + E[RB] \\ &\qquad - E[R]\,(E[R] + E[B]) \\ &\quad = E[R^2] - E[R]^2 \\ &\quad = \operatorname{Var}(R) = \tfrac{35}{12},\end{aligned}\]<p>because \(E[RB] = E[R]E[B]\) for independent dice. The variances of the independent dice add: \(\operatorname{Var}(S) = \tfrac{35}{6}\). So</p>\[\begin{aligned}\rho &= \frac{\operatorname{Cov}(R, S)}{\sigma_R\, \sigma_S} \\ &= \frac{35/12}{\sqrt{35/12} \cdot \sqrt{35/6}} \\ &= \sqrt{\tfrac12} \\ &${is(corrDieSum, 3)}.\end{aligned}\]<p>Sanity check: \(\rho^2 = \tfrac12\) – half of the variance of S comes from R, the other half from B. The die's numbers (35/12) cancel; the same holds for any two independent terms with the same distribution.</p>`),
      followUps: [
        { q: L('Wie groß ist die Korrelation zwischen der Summe S = R + B und der Differenz D = R − B?', 'What is the correlation between the sum S = R + B and the difference D = R − B?'),
          a: L(T`\(\operatorname{Cov}(S, D) = \operatorname{Var}(R) - \operatorname{Var}(B) = 0\): unkorreliert. Aber nicht unabhängig – bei S = 12 muss D = 0 sein. Unkorreliert heißt nicht unabhängig.`, T`\(\operatorname{Cov}(S, D) = \operatorname{Var}(R) - \operatorname{Var}(B) = 0\): uncorrelated. But not independent – S = 12 forces D = 0. Uncorrelated does not mean independent.`) },
        { q: L('Und die Korrelation zwischen R und der Summe aus R und vier weiteren Würfeln?', 'And the correlation between R and the sum of R and four further dice?'),
          a: L(T`Die Kovarianz bleibt \(\operatorname{Var}(R)\), die Varianz der Summe ist fünfmal so groß: \(\rho = \tfrac{1}{\sqrt5} ${is(corrDieSum5, 3)}\). Allgemein \(\tfrac{1}{\sqrt n}\) – ein einzelner Summand erklärt einen immer kleineren Teil.`, T`The covariance stays \(\operatorname{Var}(R)\), the variance of the sum is five times as large: \(\rho = \tfrac{1}{\sqrt5} ${is(corrDieSum5, 3)}\). In general \(\tfrac{1}{\sqrt n}\) – a single term explains an ever smaller part.`) }
      ]
    },
    {
      id: 'w7-i4',
      title: L('Gleichverteilter Wert, ein Kauf an deinem Ask', 'Uniform payoff, a buy at your ask'),
      difficulty: 3,
      tags: ['conditional', 'expectation', 'market-making'],
      prompt: L(T`<p>Ein Kontrakt zahlt einen Wert V in Euro, der gleichverteilt zwischen 0 und 100 ist; du kennst V nicht. Dein Ask steht bei ${askU}. Jeder Händler, der kommt, kennt V mit Wahrscheinlichkeit ½ und kauft dann genau, wenn V über ${askU} liegt. Sonst kennt er V nicht und kauft mit Wahrscheinlichkeit ½, egal wie groß V ist. Ein Händler kauft an deinem Ask. Was ist der Kontrakt wert, wenn du diesen Kauf berücksichtigst?</p>`,
        T`<p>A contract pays a value V in euros that is uniform between 0 and 100; you do not know V. Your ask is at ${askU}. Each trader who comes along knows V with probability ½ and then buys exactly when V is above ${askU}. Otherwise the trader does not know V and buys with probability ½, whatever V is. A trader buys at your ask. What is the contract worth, given this buy?</p>`),
      answer: half.value,
      percentHint: false,
      unit: '€',
      answerText: L(m(T`\tfrac{190}{3} ` + is(half.value, 2)) + ' €', m(T`\tfrac{190}{3} ` + is(half.value, 2)) + ' euros'),
      mistakes: [
        { value: 50, message: L('Das ist der Wert vor dem Handel. Der Kauf ist eine Information.', 'That is the value before the trade. The buy is information.') },
        { value: (askU + 100) / 2, message: L(T`Das verrät ein <em>informierter</em> Kauf. Aber nicht jeder Käufer ist informiert: \(\tfrac59\) der Käufer kaufen zufällig.`, T`That is what an <em>informed</em> buy tells you. But not every buyer is informed: \(\tfrac59\) of the buyers buy at random.`) },
        { value: 0.5 * (askU + 100) / 2 + 0.5 * 50, message: L(T`Unter den Käufern sind Informierte und Zufällige nicht je zur Hälfte: Ein Informierter kauft nur, wenn V über ${askU} liegt (mit ${num(1 - askU / 100)}), ein Zufälliger mit ½.`, T`Among the buyers, informed and random traders are not half and half: an informed one buys only when V is above ${askU} (with ${num(1 - askU / 100)}), a random one with ½.`) },
        { value: askU, message: L('Das ist dein Ask, nicht der Wert unter der Bedingung des Kaufs. Ob der Ask gut gewählt ist, zeigt erst der Vergleich mit diesem Wert.', 'That is your ask, not the value given the buy. Whether the ask is well chosen only shows when you compare it with this value.') }
      ],
      hints: [
        L('Zuerst: Wenn ein Kauf kam – wie wahrscheinlich war der Käufer informiert?', 'First: given that a buy came, how likely is it that the buyer was informed?'),
        L(T`Bei einem informierten Käufer ist V gleichverteilt zwischen ${askU} und 100, bei einem zufälligen zwischen 0 und 100.`, T`For an informed buyer, V is uniform between ${askU} and 100; for a random one, between 0 and 100.`),
        L('Der Satz vom totalen Erwartungswert setzt die beiden Fälle zusammen.', 'The law of total expectation combines the two cases.')
      ],
      steps: [
        L(T`P(informiert und Kauf) = \(\tfrac12 \cdot ${tex(1 - askU / 100)} = ${tex(0.5 * (1 - askU / 100))}\); P(zufällig und Kauf) = \(\tfrac12 \cdot \tfrac12 = ${tex(0.25)}\).`, T`P(informed and buy) = \(\tfrac12 \cdot ${tex(1 - askU / 100)} = ${tex(0.5 * (1 - askU / 100))}\); P(random and buy) = \(\tfrac12 \cdot \tfrac12 = ${tex(0.25)}\).`),
        L(T`\(P(\text{informiert} \mid \text{Kauf}) = \tfrac{${tex(0.5 * (1 - askU / 100))}}{${tex(0.5 * (1 - askU / 100) + 0.25)}} = \tfrac49\).`, T`\(P(\text{informed} \mid \text{buy}) = \tfrac{${tex(0.5 * (1 - askU / 100))}}{${tex(0.5 * (1 - askU / 100) + 0.25)}} = \tfrac49\).`),
        L(T`\(E[V \mid \text{informierter Kauf}] = ${tex((askU + 100) / 2)}\), \(E[V \mid \text{zufälliger Kauf}] = 50\).`, T`\(E[V \mid \text{informed buy}] = ${tex((askU + 100) / 2)}\), \(E[V \mid \text{random buy}] = 50\).`),
        L(T`\(E[V \mid \text{Kauf}] = \tfrac49 \cdot ${tex((askU + 100) / 2)} + \tfrac59 \cdot 50 ${is(half.value, 2)}\): Verkaufen bei ${askU} verliert im Mittel ${num(half.value - askU, 2)} pro Käufer.`, T`\(E[V \mid \text{buy}] = \tfrac49 \cdot ${tex((askU + 100) / 2)} + \tfrac59 \cdot 50 ${is(half.value, 2)}\): selling at ${askU} loses ${num(half.value - askU, 2)} per buyer on average.`)
      ],
      solution: L(T`<p>Ein informierter Händler (½) kauft, wenn V über ${askU} liegt, also mit \(${tex(1 - askU / 100)}\); ein zufälliger (½) kauft mit ½. Damit ist P(informiert und Kauf) = \(${tex(0.5 * (1 - askU / 100))}\) und P(zufällig und Kauf) = \(${tex(0.25)}\), und nach Bayes</p>\[\begin{aligned}&P(\text{informiert} \mid \text{Kauf}) \\ &\quad = \frac{${tex(0.5 * (1 - askU / 100))}}{${tex(0.5 * (1 - askU / 100))} + ${tex(0.25)}} \\ &\quad = ${fr(4, 9)}.\end{aligned}\]<p>Kauft ein Informierter, ist V gleichverteilt zwischen ${askU} und 100, im Mittel ${num((askU + 100) / 2)}; kauft ein Zufälliger, verrät das nichts, im Mittel 50. Der Satz vom totalen Erwartungswert:</p>\[\begin{aligned}&E[V \mid \text{Kauf}] \\ &\quad = \tfrac49 \cdot ${tex((askU + 100) / 2)} + \tfrac59 \cdot 50 \\ &\quad = \tfrac{570}{9} \\ &\quad = \tfrac{190}{3} \\ &\quad${is(half.value, 2)}.\end{aligned}\]<p>Du verkaufst bei ${askU} € etwas, das unter der Bedingung des Kaufs ${num(half.value, 2)} € wert ist: im Mittel ${num(half.value - askU, 2)} € Verlust pro Käufer. Plausibel: zwischen 50 (nur Zufällige) und ${num((askU + 100) / 2)} (nur Informierte).</p>`,
        T`<p>An informed trader (½) buys when V is above ${askU}, so with \(${tex(1 - askU / 100)}\); a random one (½) buys with ½. So P(informed and buy) = \(${tex(0.5 * (1 - askU / 100))}\) and P(random and buy) = \(${tex(0.25)}\), and by Bayes</p>\[\begin{aligned}&P(\text{informed} \mid \text{buy}) \\ &\quad = \frac{${tex(0.5 * (1 - askU / 100))}}{${tex(0.5 * (1 - askU / 100))} + ${tex(0.25)}} \\ &\quad = ${fr(4, 9)}.\end{aligned}\]<p>If an informed trader buys, V is uniform between ${askU} and 100, ${num((askU + 100) / 2)} on average; a random buy reveals nothing, 50 on average. The law of total expectation:</p>\[\begin{aligned}&E[V \mid \text{buy}] \\ &\quad = \tfrac49 \cdot ${tex((askU + 100) / 2)} + \tfrac59 \cdot 50 \\ &\quad = \tfrac{570}{9} \\ &\quad = \tfrac{190}{3} \\ &\quad${is(half.value, 2)}.\end{aligned}\]<p>At €${askU} you sell something that, given the buy, is worth €${num(half.value, 2)}: a loss of €${num(half.value - askU, 2)} per buyer on average. Sanity check: between 50 (random buyers only) and ${num((askU + 100) / 2)} (informed buyers only).</p>`),
      followUps: [
        { q: L('Wie tief darfst du den Ask setzen, ohne an Käufern im Mittel Geld zu verlieren?', 'What is the lowest ask at which you do not lose money to buyers on average?'),
          a: L(T`An der Grenze ist der Ask gleich dem Wert unter der Bedingung eines Kaufs zu diesem Ask: \(a = E[V \mid \text{Kauf bei } a]\). Mit \(x = a/100\) ergibt dieselbe Rechnung \(E[V \mid \text{Kauf}] = 100 \cdot \tfrac{1{,}5 - x^2}{3 - 2x}\); gleichgesetzt mit 100x folgt \(x^2 - 3x + 1{,}5 = 0\), also \(x = \tfrac{3 - \sqrt3}{2}\) und \(a ${is(breakEvenHalf, 1)}\) – knapp über ${num(half.value, 1)}: Bei einem höheren Ask deutet ein informierter Kauf auf einen noch höheren Wert, und das wiegt den kleineren Anteil informierter Käufer auf.`,
            T`At the limit the ask equals the value given a buy: \(a = E[V \mid \text{buy at } a]\). With \(x = a/100\) the same calculation gives \(E[V \mid \text{buy}] = 100 \cdot \tfrac{1.5 - x^2}{3 - 2x}\); setting this equal to 100x gives \(x^2 - 3x + 1.5 = 0\), so \(x = \tfrac{3 - \sqrt3}{2}\) and \(a ${is(breakEvenHalf, 1)}\) – just above ${num(half.value, 1)}: at a higher ask an informed buy points to an even higher value, which outweighs the smaller share of informed buyers.`) },
        { q: L(T`Und wenn ${pct(0.8, 0)} der Händler informiert sind?`, T`And if ${pct(0.8, 0)} of the traders are informed?`),
          a: L(T`Beim Ask ${askU}: \(P(\text{informiert} \mid \text{Kauf}) = \tfrac{${tex(0.8 * 0.4)}}{${tex(0.8 * 0.4)} + ${tex(0.2 * 0.5)}} = \tfrac{16}{21}\), also \(E[V \mid \text{Kauf}] = \tfrac{16}{21} \cdot ${tex((askU + 100) / 2)} + \tfrac{5}{21} \cdot 50 ${is(most.value, 2)}\). Der Ask, bei dem du nicht verlierst, steigt auf ${breakEvenMost}: Je mehr Informierte, desto weiter muss der Ask weg.`,
            T`At the ask ${askU}: \(P(\text{informed} \mid \text{buy}) = \tfrac{${tex(0.8 * 0.4)}}{${tex(0.8 * 0.4)} + ${tex(0.2 * 0.5)}} = \tfrac{16}{21}\), so \(E[V \mid \text{buy}] = \tfrac{16}{21} \cdot ${tex((askU + 100) / 2)} + \tfrac{5}{21} \cdot 50 ${is(most.value, 2)}\). The break-even ask rises to ${breakEvenMost}: the more informed traders, the further away the ask must be.`) }
      ]
    }
  ]);

  // ---------- Level 8: Grenzwertsätze und Bootstrap ----------

  // At least 60 % heads in 10 and in 100 tosses, exactly from the binomial distribution.
  function binom(n, k) {
    let c = 1;
    for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
    return c;
  }
  const tailHeads = (n, k) => sum(range(k, n).map((j) => binom(n, j))) / Math.pow(2, n);
  const share10 = tailHeads(10, 6);                                              // 386/1024
  const share100 = tailHeads(100, 60);                                           // about 0.028
  const sdShare = (n) => 0.5 / Math.sqrt(n);
  const lossTail = (1 - 0.95) / 2;                                               // below −2 SD, from the 95 % rule

  // A small edge per trade: mean 0.02, standard deviation 1; a loss is 2 standard deviations away.
  const edge = 0.02;
  const sdTrade = 1;
  const zLoss = 2;
  const tradesNeeded = Math.pow((zLoss * sdTrade) / edge, 2);                    // 10000
  const tradesWith196 = Math.pow((1.96 * sdTrade) / edge, 2);                    // 9604
  const fewTrades = 2500;
  const ratioFew = (edge * fewTrades) / (sdTrade * Math.sqrt(fewTrades));        // 1
  const lossOneSd = (1 - 0.68) / 2;                                              // 68 % rule
  const edgeFew = (zLoss * sdTrade) / Math.sqrt(fewTrades);                      // 0.04

  // Twenty backtests without edge.
  const strategies = 20;
  const pLucky = 0.025;
  const noneLucky = Math.pow(1 - pLucky, strategies);
  const someLucky = 1 - noneLucky;                                               // 0.397
  const expectedLucky = strategies * pLucky;                                     // 0.5
  const evenOdds = Math.log(2) / -Math.log(1 - pLucky);                          // 27.4

  // The 100 trades of one day, every two of them correlated through the day's market move:
  // Var(mean) = σ²/n · (1 + (n − 1)ρ).
  const nDay = 100;
  const rhoDay = 0.05;
  const pairs = nDay * (nDay - 1) / 2;                                           // 4950
  const inflation = 1 + (nDay - 1) * rhoDay;                                     // 5.95, the factor on the variance
  const seFactor = Math.sqrt(inflation);                                         // 2.44
  const nEff = nDay / inflation;                                                 // 16.8 independent trades
  const sdMean = (n) => Math.sqrt((1 + (n - 1) * rhoDay) / n);                   // in units of σ
  const nBig = 10000;
  const rhoTen = (nDay / 10 - 1) / (nDay - 1);                                   // worth only 10 independent trades: 1/11

  register(8, [
    {
      id: 'w8-i1',
      title: L('Sechzig Prozent Kopf', 'Sixty per cent heads'),
      difficulty: 1,
      tags: ['statistics', 'distribution'],
      prompt: L('<p>Was ist bei einer fairen Münze wahrscheinlicher: mindestens 60 % Kopf bei 10 Würfen oder mindestens 60 % Kopf bei 100 Würfen?</p>',
        '<p>Which is more likely with a fair coin: at least 60% heads in 10 tosses, or at least 60% heads in 100 tosses?</p>'),
      type: 'choice',
      options: [
        { value: 'ten', label: L('Bei 10 Würfen', 'In 10 tosses') },
        { value: 'hundred', label: L('Bei 100 Würfen', 'In 100 tosses'),
          why: L('Mit mehr Würfen pendelt sich der Anteil näher bei 50 % ein (Gesetz der großen Zahlen). Eine Abweichung von 10 Prozentpunkten wird also seltener, nicht häufiger.', 'With more tosses the share settles closer to 50% (law of large numbers). So a deviation of 10 percentage points becomes rarer, not more common.') },
        { value: 'same', label: L('Gleich wahrscheinlich – es ist derselbe Anteil', 'Equally likely – it is the same share'),
          why: L(T`Derselbe Anteil ist bei großem n eine viel größere Abweichung, gemessen in Standardabweichungen: Die Standardabweichung des Anteils ist \(0{,}5/\sqrt n\).`, T`The same share is a much larger deviation for large n, measured in standard deviations: the standard deviation of the share is \(0.5/\sqrt n\).`) }
      ],
      answer: 'ten',
      hints: [
        L('Wie ändert sich die Streuung des Kopf-Anteils mit der Zahl der Würfe?', 'How does the spread of the share of heads change with the number of tosses?'),
        L(T`Die Standardabweichung des Anteils ist \(0{,}5/\sqrt n\). Wie viele Standardabweichungen über 50 % liegen 60 % bei n = 10 und bei n = 100?`, T`The standard deviation of the share is \(0.5/\sqrt n\). How many standard deviations above 50% is 60% for n = 10 and for n = 100?`)
      ],
      steps: [
        L(T`Standardabweichung des Anteils \(0{,}5/\sqrt n\): \(${tex(sdShare(10), 3)}\) bei n = 10, \(${tex(sdShare(100), 3)}\) bei n = 100.`, T`Standard deviation of the share \(0.5/\sqrt n\): \(${tex(sdShare(10), 3)}\) at n = 10, \(${tex(sdShare(100), 3)}\) at n = 100.`),
        L(T`60 % liegen bei n = 10 nur \(${tex(0.1 / sdShare(10), 2)}\) Standardabweichungen über der Mitte, bei n = 100 aber \(${tex(0.1 / sdShare(100), 2)}\).`, T`60% is only \(${tex(0.1 / sdShare(10), 2)}\) standard deviations above the centre at n = 10, but \(${tex(0.1 / sdShare(100), 2)}\) at n = 100.`),
        L(T`Also bei 10 Würfen viel wahrscheinlicher: exakt \(${tex(share10, 3)}\) gegen \(${tex(share100, 3)}\).`, T`So far more likely with 10 tosses: exactly \(${tex(share10, 3)}\) against \(${tex(share100, 3)}\).`)
      ],
      solution: L(T`<p>Der Anteil der Köpfe hat die Standardabweichung \(\sqrt{p(1-p)/n} = 0{,}5/\sqrt n\). Bei 10 Würfen sind das \(${tex(sdShare(10), 3)}\), und 60 % liegen nur \(${tex(0.1 / sdShare(10), 2)}\) Standardabweichungen über 50 % – das passiert oft. Bei 100 Würfen ist die Standardabweichung \(${tex(sdShare(100), 3)}\), und 60 % sind \(${tex(0.1 / sdShare(100), 2)}\) Standardabweichungen entfernt – selten.</p><p>Exakt mit der Binomialverteilung: Bei 10 Würfen mindestens 6 Köpfe mit \(\tfrac{${Math.round(share10 * 1024)}}{1024} ${is(share10, 3)}\), bei 100 Würfen mindestens 60 Köpfe mit \(${is(share100, 3)}\).</p><p>Das ist das Gesetz der großen Zahlen in Zahlen: Kleine Stichproben schwanken stark, große kaum.</p>`,
        T`<p>The share of heads has standard deviation \(\sqrt{p(1-p)/n} = 0.5/\sqrt n\). With 10 tosses that is \(${tex(sdShare(10), 3)}\), and 60% is only \(${tex(0.1 / sdShare(10), 2)}\) standard deviations above 50% – that happens often. With 100 tosses the standard deviation is \(${tex(sdShare(100), 3)}\), and 60% is \(${tex(0.1 / sdShare(100), 2)}\) standard deviations away – rare.</p><p>Exactly, from the binomial distribution: at least 6 heads in 10 tosses with \(\tfrac{${Math.round(share10 * 1024)}}{1024} ${is(share10, 3)}\), at least 60 heads in 100 tosses with \(${is(share100, 3)}\).</p><p>That is the law of large numbers in numbers: small samples swing a lot, large ones hardly at all.</p>`),
      followUps: [
        { q: L('Schätze die Wahrscheinlichkeit für 100 Würfe mit der Näherung durch die Normalverteilung.', 'Estimate the probability for 100 tosses with the normal approximation.'),
          a: L(T`Anzahl Köpfe: Mittelwert 50, Standardabweichung 5. 60 Köpfe liegen 2 Standardabweichungen über der Mitte, also etwa ${pct(lossTail, 1)} (aus der 95-%-Regel); exakt sind es ${pct(share100, 1)}.`, T`Number of heads: mean 50, standard deviation 5. 60 heads are 2 standard deviations above the centre, so about ${pct(lossTail, 1)} (from the 95% rule); exactly it is ${pct(share100, 1)}.`) },
        { q: L('An manchen Tagen sind über 60 % der Orders einer Aktie Käufe. Wo erwartest du mehr solche Tage: bei einer ruhigen Aktie mit 10 Orders am Tag oder einer lebhaften mit 100?', 'On some days more than 60% of a stock’s orders are buys. Where do you expect more such days: a quiet stock with 10 orders a day or a busy one with 100?'),
          a: L('Bei der ruhigen: Kleine Stichproben schwanken stärker. Extreme Anteile bei wenig Handel sind meist Zufall und keine Information.', 'The quiet one: small samples swing more. Extreme shares with little trading are mostly chance, not information.') }
      ]
    },
    {
      id: 'w8-i2',
      title: L('Wie viele Trades, bis ein Verlusttag selten ist?', 'How many trades until a losing day is rare?'),
      difficulty: 2,
      tags: ['statistics', 'market-making'],
      prompt: L(T`<p>Dein Vorteil ist klein: Jeder Trade bringt im Mittel ${num(edge)} Ticks bei einer Standardabweichung von ${sdTrade} Tick, unabhängig von den anderen Trades. Wie viele Trades am Tag brauchst du, damit ein Verlusttag nur noch eine Wahrscheinlichkeit von etwa ${pct(lossTail, 1)} hat? Nutze: Ein normalverteilter Wert liegt mit etwa ${pct(lossTail, 1)} mehr als 2 Standardabweichungen unter seinem Mittelwert.</p>`,
        T`<p>Your edge is small: each trade earns ${num(edge)} ticks on average with a standard deviation of ${sdTrade} tick, independently of the other trades. How many trades a day do you need so that a losing day has a probability of only about ${pct(lossTail, 1)}? Use: a normally distributed value lies more than 2 standard deviations below its mean with probability about ${pct(lossTail, 1)}.</p>`),
      answer: tradesNeeded,
      tol: { rel: 0.05, abs: 0 },
      percentHint: false,
      unit: L('Trades', 'trades'),
      answerText: L(num(tradesNeeded) + ' Trades', num(tradesNeeded) + ' trades'),
      mistakes: [
        { value: Math.sqrt(tradesNeeded), message: L(T`Das ist \(\sqrt n\). Die Anzahl der Trades ist das Quadrat davon.`, T`That is \(\sqrt n\). The number of trades is its square.`) },
        { value: fewTrades, message: L(T`Bei ${num(fewTrades)} Trades liegt der Mittelwert nur 1 Standardabweichung über null: Ein Verlusttag hätte etwa ${pct(lossOneSd, 0)}.`, T`With ${num(fewTrades)} trades the mean is only 1 standard deviation above zero: a losing day would have about ${pct(lossOneSd, 0)}.`) }
      ],
      hints: [
        L('Wie groß sind Erwartungswert und Standardabweichung des Tagesgewinns bei n Trades?', 'With n trades, what are the expected value and the standard deviation of the day’s profit?'),
        L('Nach dem zentralen Grenzwertsatz ist der Tagesgewinn ungefähr normalverteilt. Ein Verlust heißt: mehr als (Mittelwert ÷ Standardabweichung) Standardabweichungen unter dem Mittelwert.', 'By the central limit theorem the day’s profit is roughly normal. A loss means falling more than (mean ÷ standard deviation) standard deviations below the mean.'),
        L('Setze Mittelwert ÷ Standardabweichung = 2 und löse nach n auf.', 'Set mean ÷ standard deviation = 2 and solve for n.')
      ],
      steps: [
        L(T`Tagesgewinn: Mittelwert \(${tex(edge)}\,n\), Standardabweichung \(\sqrt n\).`, T`Day's profit: mean \(${tex(edge)}\,n\), standard deviation \(\sqrt n\).`),
        L(T`ZGS: \(P(\text{Verlust}) \approx P\!\left(Z < -\tfrac{${tex(edge)}\,n}{\sqrt n}\right) = P(Z < -${tex(edge)}\sqrt n)\).`, T`CLT: \(P(\text{loss}) \approx P\!\left(Z < -\tfrac{${tex(edge)}\,n}{\sqrt n}\right) = P(Z < -${tex(edge)}\sqrt n)\).`),
        L(T`${pct(lossTail, 1)} gehören zu 2 Standardabweichungen: \(${tex(edge)}\sqrt n = 2\), also \(\sqrt n = ${tex(Math.sqrt(tradesNeeded))}\).`, T`${pct(lossTail, 1)} belongs to 2 standard deviations: \(${tex(edge)}\sqrt n = 2\), so \(\sqrt n = ${tex(Math.sqrt(tradesNeeded))}\).`),
        L(T`\(n = ${tex(tradesNeeded)}\) Trades.`, T`\(n = ${tex(tradesNeeded)}\) trades.`)
      ],
      solution: L(T`<p>Bei n unabhängigen Trades hat der Tagesgewinn den Mittelwert \(${tex(edge)}\,n\) und die Standardabweichung \(${sdTrade} \cdot \sqrt n\). Nach dem zentralen Grenzwertsatz ist er ungefähr normalverteilt, und ein Verlusttag heißt: \(\tfrac{${tex(edge)}\,n}{\sqrt n} = ${tex(edge)}\sqrt n\) Standardabweichungen unter dem Mittelwert. Für etwa ${pct(lossTail, 1)} muss das 2 sein:</p>\[\begin{aligned}${tex(edge)}\sqrt n &= 2 \\ \Rightarrow\; \sqrt n &= ${tex(Math.sqrt(tradesNeeded))} \\ \Rightarrow\; n &= ${tex(tradesNeeded)}.\end{aligned}\]<p>Mit dem genaueren Wert 1,96 statt 2 kommen \(${tex(tradesWith196)}\) Trades heraus – dieselbe Größenordnung. Plausibel: Der Mittelwert wächst mit n, die Standardabweichung nur mit \(\sqrt n\); ihr Verhältnis wächst also mit \(\sqrt n\). Viermal so viele Trades verdoppeln es: Bei ${num(fewTrades)} Trades ist das Verhältnis ${num(ratioFew)}, bei ${num(tradesNeeded)} ist es 2.</p>`,
        T`<p>With n independent trades the day's profit has mean \(${tex(edge)}\,n\) and standard deviation \(${sdTrade} \cdot \sqrt n\). By the central limit theorem it is roughly normal, and a losing day means falling \(\tfrac{${tex(edge)}\,n}{\sqrt n} = ${tex(edge)}\sqrt n\) standard deviations below the mean. For about ${pct(lossTail, 1)} that must be 2:</p>\[\begin{aligned}${tex(edge)}\sqrt n &= 2 \\ \Rightarrow\; \sqrt n &= ${tex(Math.sqrt(tradesNeeded))} \\ \Rightarrow\; n &= ${tex(tradesNeeded)}.\end{aligned}\]<p>With the more precise 1.96 instead of 2 you get \(${tex(tradesWith196)}\) trades – the same order of magnitude. Sanity check: the mean grows with n, the standard deviation only with \(\sqrt n\); so their ratio grows with \(\sqrt n\). Four times as many trades double it: with ${num(fewTrades)} trades the ratio is ${num(ratioFew)}, with ${num(tradesNeeded)} it is 2.</p>`),
      followUps: [
        { q: L(T`Du schaffst nur ${num(fewTrades)} Trades am Tag. Wie wahrscheinlich ist ein Verlusttag?`, T`You can only do ${num(fewTrades)} trades a day. How likely is a losing day?`),
          a: L(T`Mittelwert \(${tex(edge * fewTrades)}\), Standardabweichung \(\sqrt{${fewTrades}} = ${tex(Math.sqrt(fewTrades))}\): Ein Verlust liegt 1 Standardabweichung unter der Mitte, nach der 68-%-Regel etwa ${pct(lossOneSd, 0)}.`, T`Mean \(${tex(edge * fewTrades)}\), standard deviation \(\sqrt{${fewTrades}} = ${tex(Math.sqrt(fewTrades))}\): a loss lies 1 standard deviation below the centre, about ${pct(lossOneSd, 0)} by the 68% rule.`) },
        { q: L(T`Wie groß müsste der Vorteil pro Trade sein, um mit ${num(fewTrades)} Trades auf die ${pct(lossTail, 1)} zu kommen?`, T`How large would the edge per trade have to be to reach the ${pct(lossTail, 1)} with ${num(fewTrades)} trades?`),
          a: L(T`\(\text{Vorteil} \cdot \sqrt{${fewTrades}} = 2\), also \(${tex(edgeFew)}\) Ticks: Den Vorteil zu verdoppeln wirkt wie viermal so viele Trades.`, T`\(\text{edge} \cdot \sqrt{${fewTrades}} = 2\), so \(${tex(edgeFew)}\) ticks: doubling the edge works like four times as many trades.`) },
        { q: L('Warum könnte die echte Verlustwahrscheinlichkeit höher sein als diese Rechnung?', 'Why might the real probability of a loss be higher than this calculation says?'),
          a: L('Trades sind nicht unabhängig (Inventar, gemeinsame Kursbewegungen, informierter Fluss in Schüben), und Gewinne haben dicke Ränder. Beides macht die Rechnung mit √n und Normalverteilung zu optimistisch (Wahrscheinlichkeit 8, Abhängigkeit).', 'Trades are not independent (inventory, shared price moves, informed flow in bursts), and profits have fat tails. Both make the calculation with √n and the normal distribution too optimistic (Probability 8, dependence).') }
      ]
    },
    {
      id: 'w8-i3',
      title: L('Der beste von zwanzig Backtests', 'The best of twenty backtests'),
      difficulty: 2,
      tags: ['statistics'],
      prompt: L(T`<p>Eine Kollegin testet ${strategies} Strategien im Backtest, von denen keine einen echten Vorteil hat. Bei jeder liegt das Ergebnis mit Wahrscheinlichkeit ${pct(pLucky, 1)} rein zufällig mehr als 2 Standardabweichungen über null („signifikant“), unabhängig von den anderen. Wie wahrscheinlich sieht mindestens eine Strategie signifikant aus?</p>`,
        T`<p>A colleague backtests ${strategies} strategies, none of which has any real edge. For each, the result lies more than 2 standard deviations above zero (“significant”) by pure chance with probability ${pct(pLucky, 1)}, independently of the others. How likely is it that at least one strategy looks significant?</p>`),
      answer: someLucky,
      answerText: m(T`1 - ${tex(1 - pLucky)}^{${strategies}} ` + is(someLucky, 3)),
      mistakes: [
        { value: pLucky, message: L('Das ist eine einzelne Strategie. Es sind zwanzig Versuche.', 'That is a single strategy. There are twenty tries.') },
        { value: expectedLucky, message: L(T`Das ist die erwartete <em>Anzahl</em> zufälliger Treffer, \(${strategies} \cdot ${tex(pLucky)}\). Die Wahrscheinlichkeit für mindestens einen ist kleiner, weil manchmal mehrere zugleich Glück haben.`, T`That is the expected <em>number</em> of lucky hits, \(${strategies} \cdot ${tex(pLucky)}\). The probability of at least one is smaller, because sometimes several are lucky at once.`) },
        { value: noneLucky, message: L('Das ist die Wahrscheinlichkeit, dass <em>keine</em> signifikant aussieht. Nimm das Gegenereignis.', 'That is the probability that <em>none</em> looks significant. Take the complement.') }
      ],
      hints: [
        L('„Mindestens eine“ – denk an das Gegenereignis.', '“At least one” – think of the complement.'),
        L('Wie wahrscheinlich sieht eine einzelne Strategie <em>nicht</em> signifikant aus, und wie wahrscheinlich alle zwanzig nicht?', 'How likely is it that a single strategy does <em>not</em> look significant, and that none of the twenty does?')
      ],
      steps: [
        L(T`Eine Strategie sieht mit \(${tex(1 - pLucky)}\) nicht signifikant aus.`, T`One strategy fails to look significant with \(${tex(1 - pLucky)}\).`),
        L(T`Alle ${strategies} unabhängig: \(${tex(1 - pLucky)}^{${strategies}} ${is(noneLucky, 3)}\).`, T`All ${strategies}, independently: \(${tex(1 - pLucky)}^{${strategies}} ${is(noneLucky, 3)}\).`),
        L(T`Mindestens eine: \(1 - ${tex(noneLucky, 3)} ${is(someLucky, 3)}\) – ein „Gewinner“ ist wahrscheinlich, auch ohne jeden Vorteil.`, T`At least one: \(1 - ${tex(noneLucky, 3)} ${is(someLucky, 3)}\) – a “winner” is likely even without any edge.`)
      ],
      solution: L(T`<p>Das Gegenereignis ist „keine sieht signifikant aus“. Jede Strategie entgeht dem Zufallstreffer mit \(${tex(1 - pLucky)}\), alle ${strategies} unabhängig mit \(${tex(1 - pLucky)}^{${strategies}} ${is(noneLucky, 3)}\). Also</p>\[\begin{aligned}&P(\text{mindestens eine signifikant}) \\ &\quad = 1 - ${tex(1 - pLucky)}^{${strategies}} \\ &\quad${is(someLucky, 3)}.\end{aligned}\]<p>Zum Vergleich die erwartete Anzahl der Zufallstreffer: \(${strategies} \cdot ${tex(pLucky)} = ${tex(expectedLucky)}\) (Linearität). Die Wahrscheinlichkeit liegt darunter, weil manchmal zwei oder mehr Strategien zugleich Glück haben.</p><p>Die Lehre: Wer viele Strategien testet und die beste zeigt, zeigt oft nur den größten Zufall. Das ist Selektionsverzerrung.</p>`,
        T`<p>The complement is “none looks significant”. Each strategy escapes a lucky hit with \(${tex(1 - pLucky)}\), all ${strategies} independently with \(${tex(1 - pLucky)}^{${strategies}} ${is(noneLucky, 3)}\). So</p>\[\begin{aligned}&P(\text{at least one significant}) \\ &\quad = 1 - ${tex(1 - pLucky)}^{${strategies}} \\ &\quad${is(someLucky, 3)}.\end{aligned}\]<p>For comparison, the expected number of lucky hits: \(${strategies} \cdot ${tex(pLucky)} = ${tex(expectedLucky)}\) (linearity). The probability is below it, because sometimes two or more strategies are lucky at once.</p><p>The lesson: whoever tests many strategies and shows the best one often shows only the biggest fluke. That is selection bias.</p>`),
      followUps: [
        { q: L('Ab wie vielen Strategien ist ein Zufallsgewinner wahrscheinlicher als keiner?', 'From how many strategies on is a lucky winner more likely than none?'),
          a: L(T`\(${tex(1 - pLucky)}^n < \tfrac12\) heißt \(n > \tfrac{\ln 2}{-\ln ${tex(1 - pLucky)}} ${is(evenOdds, 1)}\), also ab ${Math.ceil(evenOdds)} Strategien.`, T`\(${tex(1 - pLucky)}^n < \tfrac12\) means \(n > \tfrac{\ln 2}{-\ln ${tex(1 - pLucky)}} ${is(evenOdds, 1)}\), so from ${Math.ceil(evenOdds)} strategies on.`) },
        { q: L('Die beste Strategie zeigte 2,1 Standardabweichungen. Wie würdest du prüfen, ob sie echt ist?', 'The best strategy showed 2.1 standard deviations. How would you check whether it is real?'),
          a: L(T`Auf neuen Daten testen, nach denen sie nicht ausgewählt wurde (out of sample). Oder eine strengere Schwelle verlangen, die die ${strategies} Versuche berücksichtigt, etwa \(${tex(pLucky)}/${strategies}\) pro Strategie (Märkte 2 nennt das Bonferroni).`, T`Test it on fresh data it was not selected on (out of sample). Or demand a stricter threshold that accounts for the ${strategies} tries, such as \(${tex(pLucky)}/${strategies}\) per strategy (Markets 2 calls this Bonferroni).`) }
      ]
    },
    {
      id: 'w8-i4',
      title: L('Hundert Trades, eine Marktbewegung', 'A hundred trades, one market move'),
      difficulty: 3,
      tags: ['variance', 'statistics'],
      prompt: L(T`<p>Du willst deinen mittleren Gewinn pro Trade aus den ${nDay} Trades eines Tages schätzen. Jeder Trade hat dieselbe Standardabweichung \(\sigma\), aber alle hängen von der Marktbewegung desselben Tages ab: Je zwei verschiedene Trades haben die Korrelation \(\rho = ${tex(rhoDay)}\). Als Standardfehler des Mittelwerts gibst du \(\sigma/\sqrt{${nDay}} = \sigma/${Math.sqrt(nDay)}\) an, als wären die Trades unabhängig. Um welchen Faktor ist die wahre Standardabweichung des Mittelwerts größer?</p>`,
        T`<p>You want to estimate your average profit per trade from the ${nDay} trades of one day. Every trade has the same standard deviation \(\sigma\), but all of them depend on the same day's market move: any two different trades have correlation \(\rho = ${tex(rhoDay)}\). You report the standard error of the mean as \(\sigma/\sqrt{${nDay}} = \sigma/${Math.sqrt(nDay)}\), as if the trades were independent. By what factor is the true standard deviation of the mean larger?</p>`),
      answer: seFactor,
      tol: { rel: 0.002 },
      percentHint: false,
      answerText: m(T`\sqrt{1 + ${nDay - 1} \cdot ${tex(rhoDay)}} ` + is(seFactor, 2)),
      mistakes: [
        { value: inflation, message: L('Das ist der Faktor für die Varianz. Die Standardabweichung wächst nur mit seiner Wurzel.', 'That is the factor for the variance. The standard deviation grows only with its square root.') },
        { value: Math.sqrt(1 + nDay * rhoDay), message: L(T`Du hast mit \(1 + n\rho\) gerechnet. Jeder Trade ist aber nur mit den ${nDay - 1} <em>anderen</em> korreliert; seine Kovarianz mit sich selbst ist schon die Varianz \(\sigma^2\).`, T`You worked with \(1 + n\rho\). But each trade is correlated only with the ${nDay - 1} <em>others</em>; its covariance with itself is already the variance \(\sigma^2\).`) },
        { value: Math.sqrt(1 + 2 * (nDay - 1) * rhoDay), message: L(T`Hier ist jedes Paar doppelt gezählt. Es gibt ${num(pairs)} Paare verschiedener Trades, jedes trägt \(2\operatorname{Cov} = 2\rho\sigma^2\) bei – das sind zusammen \(${nDay} \cdot ${nDay - 1} \cdot \rho\sigma^2\), nicht doppelt so viel.`, T`This counts every pair twice. There are ${num(pairs)} pairs of different trades, each contributing \(2\operatorname{Cov} = 2\rho\sigma^2\) – together \(${nDay} \cdot ${nDay - 1} \cdot \rho\sigma^2\), not twice that.`) },
        { value: 1, message: L(T`Eine Korrelation von ${num(rhoDay)} wirkt harmlos, aber sie gilt für jedes der ${num(pairs)} Paare. Zusammen sind die Kovarianzen viel größer als die ${nDay} Varianzen.`, T`A correlation of ${num(rhoDay)} looks harmless, but it holds for every one of the ${num(pairs)} pairs. Together the covariances are much larger than the ${nDay} variances.`) },
        { value: nEff, message: L(T`Das ist die effektive Stichprobengröße \(${nDay}/${tex(inflation)}\). Gefragt ist der Faktor, um den der Standardfehler wächst.`, T`That is the effective sample size \(${nDay}/${tex(inflation)}\). The question asks for the factor by which the standard error grows.`) }
      ],
      hints: [
        L(T`Schreib den Mittelwert als \(\bar X = \tfrac{1}{${nDay}}\,(X_1 + \dots + X_{${nDay}})\) und bestimme zuerst die Varianz der Summe.`, T`Write the mean as \(\bar X = \tfrac{1}{${nDay}}\,(X_1 + \dots + X_{${nDay}})\) and find the variance of the sum first.`),
        L(T`\(\operatorname{Var}(X + Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) + 2\operatorname{Cov}(X, Y)\) gilt sinngemäß für viele Summanden: jede Varianz einmal, dazu für jedes Paar verschiedener Trades zweimal die Kovarianz. Wie viele Paare gibt es?`, T`\(\operatorname{Var}(X + Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) + 2\operatorname{Cov}(X, Y)\) carries over to many terms: every variance once, plus twice the covariance of every pair of different trades. How many pairs are there?`),
        L(T`Jede dieser Kovarianzen ist \(\rho\sigma^2\). Vergleiche das Ergebnis mit dem unabhängigen Fall, \(${nDay}\sigma^2\).`, T`Each of these covariances is \(\rho\sigma^2\). Compare the result with the independent case, \(${nDay}\sigma^2\).`)
      ],
      steps: [
        L(T`Varianz der Summe: ${nDay} Varianzen \(\sigma^2\) plus zweimal die Kovarianzen der \(\tfrac{${nDay} \cdot ${nDay - 1}}{2} = ${tex(pairs)}\) Paare.`, T`Variance of the sum: ${nDay} variances \(\sigma^2\) plus twice the covariances of the \(\tfrac{${nDay} \cdot ${nDay - 1}}{2} = ${tex(pairs)}\) pairs.`),
        L(T`\(${nDay}\sigma^2 + 2 \cdot ${tex(pairs)} \cdot ${tex(rhoDay)}\,\sigma^2 = ${nDay}\sigma^2\,(1 + ${nDay - 1} \cdot ${tex(rhoDay)}) = ${tex(nDay * inflation)}\,\sigma^2\).`, T`\(${nDay}\sigma^2 + 2 \cdot ${tex(pairs)} \cdot ${tex(rhoDay)}\,\sigma^2 = ${nDay}\sigma^2\,(1 + ${nDay - 1} \cdot ${tex(rhoDay)}) = ${tex(nDay * inflation)}\,\sigma^2\).`),
        L(T`Mittelwert: \(\operatorname{Var}(\bar X) = ${tex(inflation)} \cdot \tfrac{\sigma^2}{${nDay}}\), also das \(${tex(inflation)}\)-Fache des unabhängigen Falls.`, T`Mean: \(\operatorname{Var}(\bar X) = ${tex(inflation)} \cdot \tfrac{\sigma^2}{${nDay}}\), so \(${tex(inflation)}\) times the independent case.`),
        L(T`Faktor für die Standardabweichung: \(\sqrt{${tex(inflation)}} ${is(seFactor, 2)}\); die ${nDay} Trades sind nur so viel wert wie etwa ${num(nEff, 0)} unabhängige.`, T`Factor for the standard deviation: \(\sqrt{${tex(inflation)}} ${is(seFactor, 2)}\); the ${nDay} trades are worth only about ${num(nEff, 0)} independent ones.`)
      ],
      solution: L(T`<p>Schreib \(\bar X = \tfrac{1}{n}\,(X_1 + \dots + X_n)\) mit n = ${nDay}. Die Regel \(\operatorname{Var}(X + Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) + 2\operatorname{Cov}(X, Y)\) aus Wahrscheinlichkeit 7 gilt für viele Summanden genauso: jede Varianz einmal und für jedes Paar verschiedener Trades zweimal die Kovarianz. Es gibt \(\tfrac{${nDay} \cdot ${nDay - 1}}{2} = ${tex(pairs)}\) Paare, jedes mit \(\operatorname{Cov} = \rho\sigma^2\):</p>\[\begin{aligned}\operatorname{Var}\Big(\sum X_i\Big) &= ${nDay}\,\sigma^2 + 2 \cdot ${pairs} \cdot ${tex(rhoDay)}\,\sigma^2 \\ &= ${nDay}\,\sigma^2\,(1 + ${nDay - 1} \cdot ${tex(rhoDay)}) \\ &= ${tex(nDay * inflation)}\,\sigma^2, \\ \operatorname{Var}(\bar X) &= \frac{${tex(nDay * inflation)}\,\sigma^2}{${nDay}^2} \\ &= ${tex(inflation)} \cdot \frac{\sigma^2}{${nDay}}.\end{aligned}\]<p>Die Standardabweichung des Mittelwerts ist also \(\sqrt{${tex(inflation)}} ${is(seFactor, 3)}\)-mal so groß wie \(\sigma/${Math.sqrt(nDay)}\). Anders gesagt: Die ${nDay} Trades sind so viel wert wie \(n_{\text{eff}} = \tfrac{${nDay}}{${tex(inflation)}} ${is(nEff, 1)}\) unabhängige, und ein Konfidenzintervall mit \(\sigma/\sqrt{${nDay}}\) wäre ${num(seFactor, 1)}-mal zu schmal.</p><p>Allgemein ist \(\operatorname{Var}(\bar X) = \tfrac{\sigma^2}{n}\,\big(1 + (n-1)\rho\big)\). Plausibel: Bei \(\rho = 0\) ist der Faktor 1. Bei \(\rho = 1\) sind alle Trades Kopien voneinander; dann ist der Faktor \(\sqrt{${nDay}} = ${Math.sqrt(nDay)}\), und der Mittelwert schwankt so stark wie ein einzelner Trade.</p>`,
        T`<p>Write \(\bar X = \tfrac{1}{n}\,(X_1 + \dots + X_n)\) with n = ${nDay}. The rule \(\operatorname{Var}(X + Y) = \operatorname{Var}(X) + \operatorname{Var}(Y) + 2\operatorname{Cov}(X, Y)\) from Probability 7 works the same way for many terms: every variance once, and twice the covariance of every pair of different trades. There are \(\tfrac{${nDay} \cdot ${nDay - 1}}{2} = ${tex(pairs)}\) pairs, each with \(\operatorname{Cov} = \rho\sigma^2\):</p>\[\begin{aligned}\operatorname{Var}\Big(\sum X_i\Big) &= ${nDay}\,\sigma^2 + 2 \cdot ${pairs} \cdot ${tex(rhoDay)}\,\sigma^2 \\ &= ${nDay}\,\sigma^2\,(1 + ${nDay - 1} \cdot ${tex(rhoDay)}) \\ &= ${tex(nDay * inflation)}\,\sigma^2, \\ \operatorname{Var}(\bar X) &= \frac{${tex(nDay * inflation)}\,\sigma^2}{${nDay}^2} \\ &= ${tex(inflation)} \cdot \frac{\sigma^2}{${nDay}}.\end{aligned}\]<p>So the standard deviation of the mean is \(\sqrt{${tex(inflation)}} ${is(seFactor, 3)}\) times \(\sigma/${Math.sqrt(nDay)}\). Put differently: the ${nDay} trades are worth \(n_{\text{eff}} = \tfrac{${nDay}}{${tex(inflation)}} ${is(nEff, 1)}\) independent ones, and a confidence interval built with \(\sigma/\sqrt{${nDay}}\) would be ${num(seFactor, 1)} times too narrow.</p><p>In general \(\operatorname{Var}(\bar X) = \tfrac{\sigma^2}{n}\,\big(1 + (n-1)\rho\big)\). Sanity check: with \(\rho = 0\) the factor is 1. With \(\rho = 1\) all trades are copies of each other; then the factor is \(\sqrt{${nDay}} = ${Math.sqrt(nDay)}\), and the mean swings as much as a single trade.</p>`),
      followUps: [
        { q: L(T`Du machst stattdessen ${num(nBig)} Trades am Tag, bei derselben Korrelation. Wie klein wird die Standardabweichung des Mittelwerts?`, T`Instead you do ${num(nBig)} trades a day, with the same correlation. How small does the standard deviation of the mean get?`),
          a: L(T`\(\operatorname{Var}(\bar X) = \sigma^2\,\big(\tfrac1n + \tfrac{n-1}{n}\,\rho\big)\) fällt nie unter \(\rho\sigma^2\). Bei n = ${num(nBig)} ist die Standardabweichung \(${is(sdMean(nBig), 4)}\,\sigma\), kaum weniger als die Grenze \(\sigma\sqrt{\rho} ${is(Math.sqrt(rhoDay), 4)}\,\sigma\) (bei ${nDay} Trades: \(${is(sdMean(nDay), 4)}\,\sigma\)). Mehr Trades desselben Tages helfen kaum, denn die gemeinsame Marktbewegung mittelt sich nicht weg. Helfen würden mehr Tage, wenn verschiedene Tage unabhängig sind.`,
            T`\(\operatorname{Var}(\bar X) = \sigma^2\,\big(\tfrac1n + \tfrac{n-1}{n}\,\rho\big)\) never falls below \(\rho\sigma^2\). With n = ${num(nBig)} the standard deviation is \(${is(sdMean(nBig), 4)}\,\sigma\), hardly less than the limit \(\sigma\sqrt{\rho} ${is(Math.sqrt(rhoDay), 4)}\,\sigma\) (with ${nDay} trades: \(${is(sdMean(nDay), 4)}\,\sigma\)). More trades on the same day hardly help, because the shared market move does not average out. More days would help, if different days are independent.`) },
        { q: L(T`Bei welcher Korrelation wären die ${nDay} Trades nur so viel wert wie 10 unabhängige?`, T`At what correlation would the ${nDay} trades be worth only 10 independent ones?`),
          a: L(T`\(\tfrac{${nDay}}{1 + ${nDay - 1}\rho} = 10\) heißt \(1 + ${nDay - 1}\rho = 10\), also \(\rho = \tfrac{9}{${nDay - 1}} = \tfrac{1}{11} ${is(rhoTen, 3)}\). Schon eine kleine Korrelation frisst den größten Teil der Stichprobe.`,
            T`\(\tfrac{${nDay}}{1 + ${nDay - 1}\rho} = 10\) means \(1 + ${nDay - 1}\rho = 10\), so \(\rho = \tfrac{9}{${nDay - 1}} = \tfrac{1}{11} ${is(rhoTen, 3)}\). Even a small correlation eats up most of the sample.`) },
        { q: L('Wie bestimmst du den Standardfehler aus deinen Daten, ohne ρ zu kennen?', 'How do you get the standard error from your data without knowing ρ?'),
          a: L('Nimm die Tage als unabhängige Einheiten: Berechne für jeden Tag den mittleren Gewinn pro Trade und miss die Streuung dieser Tagesmittel über viele Tage. Ein Bootstrap muss entsprechend ganze Tage mit Zurücklegen ziehen, nicht einzelne Trades (Wahrscheinlichkeit 8): Einzelne Trades neu zu ziehen zerstört die Korrelation und liefert wieder das zu kleine σ/√n.',
            'Treat the days as the independent units: compute the average profit per trade for each day and measure the spread of these daily averages over many days. A bootstrap must accordingly resample whole days with replacement, not single trades (Probability 8): resampling single trades destroys the correlation and gives the too small σ/√n again.') }
      ]
    }
  ]);
})(window.SL = window.SL || {});
