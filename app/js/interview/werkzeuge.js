/* Interview problems for the area Mathematische Werkzeuge / Mathematical Toolkit: four open problems per level, rising in difficulty (schema: docs/AUTHORING.md, "Interview problems"). */
(function (SL) {
  'use strict';

  const T = String.raw;
  const L = SL.L;
  const { tex, num, fixed } = SL.fmt;
  const AREA = 'werkzeuge';

  // ---------- Helpers ----------

  // Inside TeX: "=" when the decimal shown is exact, "\approx" when it is rounded.
  const eq = (x, digits) => (Math.abs(Number(x.toFixed(digits)) - x) < 1e-9 ? '=' : T`\approx`);
  // A value for TeX with the sign in front: "= 0.75" or "\approx 0.328".
  const is = (x, digits) => eq(x, digits) + ' ' + tex(x, digits);
  // Inline TeX, e.g. for answerText.
  const m = (s) => T`\(` + s + T`\)`;
  // A whole number for TeX with thin spaces between groups of three digits: 1\,048\,576.
  const big = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, T`\,`);
  // A decimal for TeX with a fixed number of places, trailing zeros kept: 0.3010 / 0{,}3010.
  const texFixed = (x, d) => L(x.toFixed(d).replace('.', '{,}'), x.toFixed(d));
  const sum = (list) => list.reduce((s, x) => s + x, 0);
  // Binomial coefficient, multiplied up step by step (no huge factorials for 52 cards).
  const choose = (n, k) => {
    if (k < 0 || k > n) return 0;
    let r = 1;
    for (let i = 1; i <= k; i += 1) r = r * (n - k + i) / i;
    return Math.round(r);
  };
  // German separates vector entries with semicolons so they cannot be mixed up with decimal commas.
  const SEP = L(T`;\ `, T`,\ `);
  const vec = (v, d) => '(' + v.map((x) => tex(x, d)).join(SEP) + ')';
  const mat = (M) => T`\begin{pmatrix}` + M.map((r) => r.map((x) => tex(x)).join(' & ')).join(T` \\ `) + T`\end{pmatrix}`;
  // Money in running text: "9.900,49 €" / "€9,900.49".
  const eur = (x, d) => L(fixed(x, d === undefined ? 2 : d) + ' €', '€' + fixed(x, d === undefined ? 2 : d));
  // Registers a level's problems; numeric answers lose floating-point dust (0.32768000000000006 becomes 0.32768).
  const register = (n, problems) => SL.registerInterview(AREA, n, problems.map((p) =>
    (typeof p.answer === 'number' ? Object.assign(p, { answer: Number(p.answer.toPrecision(15)) }) : p)));

  // ---------- Level 1: Funktionen und Exponentialfunktion ----------

  // A rumour doubles every ten minutes in a chat of 4096 members: ten-minute steps until all know it.
  const CHAT = 4096;
  const stepsFrom = (start) => { let k = 0; for (let n = start; n < CHAT; n *= 2) k += 1; return k; };
  const kOne = stepsFrom(1);                                           // 12
  const kEight = stepsFrom(8);                                         // 9
  const kThree = stepsFrom(3);                                         // 11
  const clock = (min) => (9 + Math.floor(min / 60)) + ':' + String(min % 60).padStart(2, '0');

  // Quiet spells: P(no order for 20 s) = 0.64, so the 10-second factor is 0.8.
  const Q20 = 0.64;
  const Q10 = Math.sqrt(Q20);                                          // 0.8
  const Q50 = Math.pow(Q10, 5);                                        // 0.32768
  const quietHalf = 10 * Math.log(2) / -Math.log(Q10);                 // 31.06 s

  // Venue X grows by 20 % a month, venue Y shrinks by 40 %: the ratio X/Y doubles every month.
  const VX = 1000;
  const VY = 40000;
  const overtake = (gx, gy) => { let n = 0; while (!(VX * Math.pow(gx, n) > VY * Math.pow(gy, n))) n += 1; return n; };
  const nOver = overtake(1.2, 0.6);                                    // 6
  const nOverSlow = overtake(1.2, 0.9);                                // 13
  const nAdded = (() => { let n = 0; while (!(Math.pow(1.6, n) > VY / VX)) n += 1; return n; })();   // 8: rates added by mistake
  const vol = (g, n, start) => start * Math.pow(g, n);                 // daily volume after n months

  // One percent up on 100 days and down on 100 days.
  const CAP = 10000;
  const pairFactor = 1.01 * 0.99;                                      // 0.9999
  const capEnd = CAP * Math.pow(pairFactor, 100);                      // 9900.49
  const capTen = CAP * Math.pow(1.1 * 0.9, 100);                       // 3660.32
  const offsetUp = 1 / 0.99 - 1;                                       // 1.0101 %

  register(1, [
    {
      id: 'wz1-i1',
      title: L('Ein Gerücht mit acht Startern', 'A rumour with eight starters'),
      difficulty: 1,
      tags: ['calculus'],
      prompt: L(`<p>Ein Chat für Händler hat ${num(CHAT)} Mitglieder. Um 9:00 Uhr hört <em>eine</em> Person ein Gerücht, und alle zehn Minuten verdoppelt sich die Zahl derer, die es kennen. Um 11:00 Uhr kennen es alle ${num(CHAT)}.</p><p>Am nächsten Tag hören um 9:00 Uhr gleich <em>acht</em> Personen ein neues Gerücht, das sich genauso verbreitet. Wie viele Minuten nach 9:00 Uhr kennen es alle?</p>`,
        `<p>A chat for traders has ${num(CHAT)} members. At 9:00 <em>one</em> person hears a rumour, and every ten minutes the number of people who know it doubles. At 11:00 all ${num(CHAT)} know it.</p><p>The next day <em>eight</em> people hear a new rumour at 9:00, and it spreads in the same way. How many minutes after 9:00 does everyone know it?</p>`),
      answer: 10 * kEight,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      answerText: L(`${10 * kEight} Minuten, also um ${clock(10 * kEight)} Uhr`, `${10 * kEight} minutes, so at ${clock(10 * kEight)}`),
      mistakes: [
        { value: 10 * kOne / 8, message: L(`Du hast die ${10 * kOne} Minuten durch 8 geteilt. Achtmal so viele Starter machen das Gerücht nicht achtmal so schnell: Sie sparen nur die Verdopplungen von 1 auf 8.`, `You divided the ${10 * kOne} minutes by 8. Eight times as many starters do not make the rumour eight times as fast: they only save the doublings from 1 to 8.`) },
        { value: 10 * (kOne - 1), message: L('Das spart nur eine Verdopplung. Von 1 auf 8 sind es drei: 1 → 2 → 4 → 8.', 'That saves only one doubling. From 1 to 8 there are three: 1 → 2 → 4 → 8.') }
      ],
      hints: [
        L('Rechne nicht vorwärts, sondern vergleiche die beiden Tage: Wann kannten am ersten Tag genau acht Personen das Gerücht?', 'Do not compute forwards; compare the two days instead: when did exactly eight people know the rumour on the first day?'),
        L('Wie viele Verdopplungen führen von einer Person zu acht Personen?', 'How many doublings take you from one person to eight?'),
        L('Ab dem Moment, in dem acht Personen Bescheid wissen, laufen beide Tage gleich ab.', 'From the moment eight people know, both days run in exactly the same way.')
      ],
      steps: [
        L(T`Erster Tag: \(${CHAT} = 2^{${kOne}}\), also ${kOne} Verdopplungen in ${10 * kOne} Minuten.`, T`Day one: \(${CHAT} = 2^{${kOne}}\), so ${kOne} doublings in ${10 * kOne} minutes.`),
        L(T`Acht Starter sind \(2^3\): Der zweite Tag beginnt dort, wo der erste nach 3 Verdopplungen (9:30 Uhr) stand.`, T`Eight starters are \(2^3\): day two starts where day one stood after 3 doublings (9:30).`),
        L(`Es bleiben ${kOne} − 3 = ${kEight} Verdopplungen, also ${10 * kEight} Minuten: um ${clock(10 * kEight)} Uhr.`, `That leaves ${kOne} − 3 = ${kEight} doublings, so ${10 * kEight} minutes: at ${clock(10 * kEight)}.`)
      ],
      solution: L(T`<p>Am ersten Tag startet das Gerücht bei einer Person und braucht bis \(${CHAT} = 2^{${kOne}}\) genau ${kOne} Verdopplungen, also ${10 * kOne} Minuten. Am zweiten Tag starten acht Personen. Acht ist \(2^3\): So weit war das Gerücht am ersten Tag nach drei Verdopplungen, um 9:30 Uhr. Der zweite Tag ist also der erste Tag mit 30 Minuten Vorsprung:</p>\[\begin{aligned} 8 \cdot 2^{k} &= 2^{${kOne}} \\ 2^{3 + k} &= 2^{${kOne}} \\ k &= ${kEight}. \end{aligned}\]<p>${kEight} Verdopplungen dauern ${10 * kEight} Minuten: Um ${clock(10 * kEight)} Uhr kennen es alle.</p><p>Kontrolle durch Abzählen: 8 → 16 → 32 → 64 → 128 → 256 → 512 → 1024 → 2048 → 4096 sind ${kEight} Schritte. Plausibel ist der kleine Vorsprung, weil die letzten Verdopplungen die meisten neuen Leute erreichen: Am ersten Tag erfahren es zwischen 10:50 und 11:00 Uhr allein ${num(CHAT / 2)} Personen, zwischen 9:00 und 9:30 Uhr nur 7.</p>`,
        T`<p>On day one the rumour starts with one person and needs exactly ${kOne} doublings to reach \(${CHAT} = 2^{${kOne}}\), so ${10 * kOne} minutes. On day two eight people start. Eight is \(2^3\): that is where the rumour stood on day one after three doublings, at 9:30. So day two is day one with a head start of 30 minutes:</p>\[\begin{aligned} 8 \cdot 2^{k} &= 2^{${kOne}} \\ 2^{3 + k} &= 2^{${kOne}} \\ k &= ${kEight}. \end{aligned}\]<p>${kEight} doublings take ${10 * kEight} minutes: at ${clock(10 * kEight)} everyone knows it.</p><p>Check by counting: 8 → 16 → 32 → 64 → 128 → 256 → 512 → 1024 → 2048 → 4096 are ${kEight} steps. The small head start makes sense because the last doublings reach the most new people: on day one ${num(CHAT / 2)} people hear it between 10:50 and 11:00 alone, but only 7 between 9:00 and 9:30.</p>`),
      followUps: [
        { q: L('Am ersten Tag: Wann kannte genau die Hälfte des Chats das Gerücht?', 'On day one: when did exactly half of the chat know the rumour?'),
          a: L(`Um 10:50 Uhr, eine Verdopplung vor dem Ende: ${num(CHAT / 2)} ist die Hälfte von ${num(CHAT)}. Bei Verdopplung ist „halb fertig“ immer nur einen Schritt vor „fertig“.`, `At 10:50, one doubling before the end: ${num(CHAT / 2)} is half of ${num(CHAT)}. With doubling, “half done” is always just one step before “done”.`) },
        { q: L('Und wenn um 9:00 Uhr drei Personen starten?', 'And if three people start at 9:00?'),
          a: L(T`Drei ist keine Zweierpotenz: \(3 \cdot 2^{10} = 3072 < ${CHAT}\), aber \(3 \cdot 2^{11} = 6144\) wäre mehr als der ganze Chat. Im Modell kennen es also nach ${kThree} Verdopplungen alle, um ${clock(10 * kThree)} Uhr. Drei Starter sparen nur eine volle Verdopplung, weil 3 kleiner als 4 ist.`,
            T`Three is not a power of two: \(3 \cdot 2^{10} = 3072 < ${CHAT}\), but \(3 \cdot 2^{11} = 6144\) would exceed the whole chat. So in the model everyone knows after ${kThree} doublings, at ${clock(10 * kThree)}. Three starters save only one full doubling, because 3 is less than 4.`) }
      ]
    },
    {
      id: 'wz1-i2',
      title: L('Ruhige Phasen im Orderbuch', 'Quiet spells in the order book'),
      difficulty: 2,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Deine Quote steht im Orderbuch. Im Modell ist die Wahrscheinlichkeit, dass \(t\) Sekunden lang keine Order kommt, gleich \(e^{-\lambda t}\) – mit einer festen Rate \(\lambda\), die du nicht kennst. Du weißt nur: 20 Sekunden ohne Order kommen mit Wahrscheinlichkeit \(${tex(Q20)}\) vor.</p><p>Wie wahrscheinlich sind 50 Sekunden ohne Order?</p>`,
        T`<p>Your quote rests in the order book. In the model, the probability that no order arrives for \(t\) seconds is \(e^{-\lambda t}\) – with a fixed rate \(\lambda\) that you do not know. All you know is that 20 seconds without an order happen with probability \(${tex(Q20)}\).</p><p>How likely are 50 seconds without an order?</p>`),
      answer: Q50,
      answerText: m(T`${tex(Q10)}^5 = ${tex(Q50, 5)}`),
      mistakes: [
        { value: Math.pow(Q20, 5), message: L('50 Sekunden sind nicht fünf Blöcke zu 20 Sekunden, sondern zweieinhalb. Fünf Blöcke wären 100 Sekunden.', '50 seconds are not five blocks of 20 seconds but two and a half. Five blocks would be 100 seconds.') },
        { value: Q20 * Q20, message: L('Das sind 40 Sekunden, zwei Blöcke zu 20. Es fehlen noch 10 Sekunden.', 'That is 40 seconds, two blocks of 20. Ten more seconds are missing.') },
        { value: 1 - 2.5 * (1 - Q20), message: L('Die Wahrscheinlichkeit fällt nicht linear mit der Zeit, sondern um denselben Faktor pro gleich lange Zeitspanne.', 'The probability does not fall linearly with time but by the same factor per time span of equal length.') }
      ],
      hints: [
        L(T`Du brauchst \(\lambda\) gar nicht. Welche Zeitspanne passt sowohl in 20 als auch in 50 Sekunden ganz hinein?`, T`You do not need \(\lambda\) at all. Which time span fits a whole number of times into both 20 and 50 seconds?`),
        L(T`Es gilt \(\left(e^{-10\lambda}\right)^2 = e^{-20\lambda}\). Welche Zahl ergibt mit sich selbst malgenommen \(${tex(Q20)}\)?`, T`You have \(\left(e^{-10\lambda}\right)^2 = e^{-20\lambda}\). Which number multiplied by itself gives \(${tex(Q20)}\)?`),
        L('Kennst du den Faktor für 10 Sekunden, setzt du 50 Sekunden aus fünf solchen Stücken zusammen.', 'Once you know the factor for 10 seconds, build 50 seconds out of five such pieces.')
      ],
      steps: [
        L(T`Der 10-Sekunden-Faktor \(e^{-10\lambda}\) ist die Zahl, deren Quadrat \(${tex(Q20)}\) ist: \(${tex(Q10)}\).`, T`The 10-second factor \(e^{-10\lambda}\) is the number whose square is \(${tex(Q20)}\): \(${tex(Q10)}\).`),
        L(T`50 Sekunden sind fünf Stücke zu 10 Sekunden: \(e^{-50\lambda} = \left(e^{-10\lambda}\right)^5\).`, T`50 seconds are five pieces of 10 seconds: \(e^{-50\lambda} = \left(e^{-10\lambda}\right)^5\).`),
        L(T`\(${tex(Q10)}^5 ${is(Q50, 5)} \approx ${tex(Q50, 3)}\).`, T`\(${tex(Q10)}^5 ${is(Q50, 5)} \approx ${tex(Q50, 3)}\).`)
      ],
      solution: L(T`<p>Die Rate \(\lambda\) ist unbekannt, aber das macht nichts: Mit der Regel \((a^x)^y = a^{xy}\) lassen sich verschiedene Zeitspannen ineinander umrechnen. Die 20 Sekunden bestehen aus zwei Stücken zu 10 Sekunden:</p>\[\begin{aligned} \left(e^{-10\lambda}\right)^2 &= e^{-20\lambda} = ${tex(Q20)} \\ e^{-10\lambda} &= ${tex(Q10)}, \end{aligned}\]<p>denn \(${tex(Q10)} \cdot ${tex(Q10)} = ${tex(Q20)}\). Die 50 Sekunden bestehen aus fünf solchen Stücken:</p>\[\begin{aligned} e^{-50\lambda} &= \left(e^{-10\lambda}\right)^5 \\ &= ${tex(Q10)}^5 ${is(Q50, 5)}. \end{aligned}\]<p>Plausibilität: Alle 10 Sekunden schrumpft die Wahrscheinlichkeit um den Faktor ${num(Q10)}: 1 nach 0 s, 0,8 nach 10 s, 0,64 nach 20 s, 0,512 nach 30 s, 0,41 nach 40 s, 0,33 nach 50 s. Der Wert für 20 Sekunden aus der Aufgabe passt in diese Reihe.</p>`,
        T`<p>The rate \(\lambda\) is unknown, but that does not matter: with the rule \((a^x)^y = a^{xy}\) you can convert one time span into another. The 20 seconds consist of two pieces of 10 seconds:</p>\[\begin{aligned} \left(e^{-10\lambda}\right)^2 &= e^{-20\lambda} = ${tex(Q20)} \\ e^{-10\lambda} &= ${tex(Q10)}, \end{aligned}\]<p>because \(${tex(Q10)} \cdot ${tex(Q10)} = ${tex(Q20)}\). The 50 seconds consist of five such pieces:</p>\[\begin{aligned} e^{-50\lambda} &= \left(e^{-10\lambda}\right)^5 \\ &= ${tex(Q10)}^5 ${is(Q50, 5)}. \end{aligned}\]<p>Sanity check: every 10 seconds the probability shrinks by the factor ${num(Q10)}: 1 after 0 s, 0.8 after 10 s, 0.64 after 20 s, 0.512 after 30 s, 0.41 after 40 s, 0.33 after 50 s. The value for 20 seconds from the question fits into this sequence.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich kommt die erste Order zwischen Sekunde 20 und Sekunde 50?', 'How likely is it that the first order arrives between second 20 and second 50?'),
          a: L(T`Bis Sekunde 20 ruhig, aber nicht bis Sekunde 50: Von den Fällen „20 s ruhig“ ziehst du die Fälle „50 s ruhig“ ab, \(${tex(Q20)} - ${tex(Q50, 3)} \approx ${tex(Q20 - Q50, 3)}\).`,
            T`Quiet until second 20 but not until second 50: from the cases “quiet for 20 s” remove the cases “quiet for 50 s”, \(${tex(Q20)} - ${tex(Q50, 3)} \approx ${tex(Q20 - Q50, 3)}\).`) },
        { q: L('Ab welcher Dauer ist eine ruhige Phase unwahrscheinlicher als ½?', 'From which length on is a quiet spell less likely than ½?'),
          a: L(T`Zwischen 30 und 40 Sekunden: \(${tex(Q10)}^3 = ${tex(Math.pow(Q10, 3), 3)}\) liegt noch über ½, \(${tex(Q10)}^4 ${is(Math.pow(Q10, 4), 3)}\) schon darunter. Mit dem Logarithmus aus Werkzeuge 2 geht es genau: \(t = \tfrac{10 \ln 2}{-\ln ${tex(Q10)}} \approx ${tex(quietHalf, 1)}\) Sekunden.`,
            T`Between 30 and 40 seconds: \(${tex(Q10)}^3 = ${tex(Math.pow(Q10, 3), 3)}\) is still above ½, \(${tex(Q10)}^4 ${is(Math.pow(Q10, 4), 3)}\) is already below. With the logarithm of Toolkit 2 you get it exactly: \(t = \tfrac{10 \ln 2}{-\ln ${tex(Q10)}} \approx ${tex(quietHalf, 1)}\) seconds.`) }
      ]
    },
    {
      id: 'wz1-i3',
      title: L('Ein Handelsplatz überholt den anderen', 'One venue overtakes the other'),
      difficulty: 2,
      tags: ['calculus'],
      prompt: L(`<p>Zwei Handelsplätze: Auf X werden heute ${num(VX)} Aktien pro Tag gehandelt, und das Volumen wächst jeden Monat um 20 %. Auf Y sind es heute ${num(VY)} pro Tag, aber das Volumen schrumpft jeden Monat um 40 %.</p><p>Nach wie vielen Monaten ist das Tagesvolumen von X zum ersten Mal größer als das von Y?</p>`,
        `<p>Two trading venues: on X, ${num(VX)} shares a day are traded today, and the volume grows by 20% every month. On Y it is ${num(VY)} a day today, but the volume shrinks by 40% every month.</p><p>After how many months is the daily volume of X larger than that of Y for the first time?</p>`),
      answer: nOver,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Monate', 'months'),
      mistakes: [
        { value: nAdded, message: L('Du hast die Raten addiert: 20 % + 40 % = 60 %, also Faktor 1,6 pro Monat. Das Verhältnis ändert sich aber mit dem Quotienten der Faktoren, 1,2 / 0,6 = 2.', 'You added the rates: 20% + 40% = 60%, so a factor of 1.6 a month. But the ratio changes with the quotient of the factors, 1.2 / 0.6 = 2.') },
        { value: nOver - 1, message: L(T`Nach ${nOver - 1} Monaten ist das Verhältnis um \(2^{${nOver - 1}} = ${Math.pow(2, nOver - 1)}\) gewachsen – noch nicht um ${VY / VX}. Y liegt noch vorn.`, T`After ${nOver - 1} months the ratio has grown by \(2^{${nOver - 1}} = ${Math.pow(2, nOver - 1)}\) – not yet by ${VY / VX}. Y is still ahead.`) }
      ],
      hints: [
        L('Verfolge nicht beide Volumen einzeln, sondern ihr Verhältnis X/Y. Wie ändert es sich in einem Monat?', 'Do not follow the two volumes separately but their ratio X/Y. How does it change in one month?'),
        L('In einem Monat wird X mit 1,2 und Y mit 0,6 malgenommen. Womit also das Verhältnis?', 'In one month X is multiplied by 1.2 and Y by 0.6. So what is the ratio multiplied by?'),
        L(`Am Anfang ist X/Y = 1/${VY / VX}. Wie oft musst du verdoppeln, um über 1 zu kommen?`, `At the start X/Y = 1/${VY / VX}. How often must you double to get above 1?`)
      ],
      steps: [
        L(T`Verhältnis statt Einzelwerte: \(\tfrac{X_n}{Y_n} = \tfrac{${VX}}{${VY}} \cdot \left(\tfrac{1{,}2}{0{,}6}\right)^n = \tfrac{2^n}{${VY / VX}}\).`, T`Ratio instead of single values: \(\tfrac{X_n}{Y_n} = \tfrac{${VX}}{${VY}} \cdot \left(\tfrac{1.2}{0.6}\right)^n = \tfrac{2^n}{${VY / VX}}\).`),
        L(T`X liegt vorn, sobald \(2^n > ${VY / VX}\).`, T`X is ahead as soon as \(2^n > ${VY / VX}\).`),
        L(T`\(2^5 = 32 < ${VY / VX} < 64 = 2^6\): nach ${nOver} Monaten.`, T`\(2^5 = 32 < ${VY / VX} < 64 = 2^6\): after ${nOver} months.`)
      ],
      solution: L(T`<p>Beide Volumen einzeln auszurechnen geht, aber der Kern ist ihr Verhältnis. In jedem Monat wird X mit 1,2 und Y mit 0,6 malgenommen, das Verhältnis also mit</p>\[\frac{1{,}2}{0{,}6} = 2.\]<p>Es startet bei \(\tfrac{${VX}}{${VY}} = \tfrac{1}{${VY / VX}}\), nach \(n\) Monaten ist es \(\tfrac{2^n}{${VY / VX}}\). X liegt vorn, sobald das Verhältnis über 1 liegt, also sobald \(2^n > ${VY / VX}\). Wegen \(2^5 = 32\) und \(2^6 = 64\) ist das zum ersten Mal nach <strong>${nOver} Monaten</strong> der Fall.</p><p>Kontrolle mit den Volumen selbst: Nach 5 Monaten handelt X ${num(vol(1.2, 5, VX), 0)} und Y ${num(vol(0.6, 5, VY), 0)} Aktien pro Tag, nach 6 Monaten X ${num(vol(1.2, 6, VX), 0)} und Y ${num(vol(0.6, 6, VY), 0)}.</p>`,
        T`<p>You can compute both volumes separately, but the core is their ratio. Every month X is multiplied by 1.2 and Y by 0.6, so the ratio is multiplied by</p>\[\frac{1.2}{0.6} = 2.\]<p>It starts at \(\tfrac{${VX}}{${VY}} = \tfrac{1}{${VY / VX}}\); after \(n\) months it is \(\tfrac{2^n}{${VY / VX}}\). X is ahead as soon as the ratio is above 1, that is as soon as \(2^n > ${VY / VX}\). Since \(2^5 = 32\) and \(2^6 = 64\), this happens for the first time after <strong>${nOver} months</strong>.</p><p>Check with the volumes themselves: after 5 months X trades ${num(vol(1.2, 5, VX), 0)} and Y ${num(vol(0.6, 5, VY), 0)} shares a day; after 6 months X trades ${num(vol(1.2, 6, VX), 0)} and Y ${num(vol(0.6, 6, VY), 0)}.</p>`),
      followUps: [
        { q: L('Und wenn Y nur um 10 % pro Monat schrumpft?', 'And if Y shrinks by only 10% a month?'),
          a: L(T`Dann wächst das Verhältnis pro Monat um \(\tfrac{1{,}2}{0{,}9} = \tfrac43\). Es gilt \(\left(\tfrac43\right)^{12} \approx ${tex(Math.pow(4 / 3, 12), 1)}\) und \(\left(\tfrac43\right)^{13} \approx ${tex(Math.pow(4 / 3, 13), 1)}\), also überholt X nach ${nOverSlow} Monaten.`,
            T`Then the ratio grows by \(\tfrac{1.2}{0.9} = \tfrac43\) a month. You have \(\left(\tfrac43\right)^{12} \approx ${tex(Math.pow(4 / 3, 12), 1)}\) and \(\left(\tfrac43\right)^{13} \approx ${tex(Math.pow(4 / 3, 13), 1)}\), so X overtakes after ${nOverSlow} months.`) },
        { q: L('Und wenn beide um 20 % pro Monat wachsen?', 'And if both grow by 20% a month?'),
          a: L(`Dann bleibt das Verhältnis für immer 1/${VY / VX}: X überholt nie. Gleiche Wachstumsfaktoren ändern das Verhältnis nicht, auch wenn der absolute Abstand wächst.`, `Then the ratio stays at 1/${VY / VX} for ever: X never overtakes. Equal growth factors leave the ratio unchanged, even though the absolute gap grows.`) }
      ]
    },
    {
      id: 'wz1-i4',
      title: L('Ein Prozent hoch, ein Prozent runter', 'One per cent up, one per cent down'),
      difficulty: 3,
      tags: ['calculus', 'market-making'],
      prompt: L(`<p>Eine Strategie startet mit ${eur(CAP, 0)}. An 100 Tagen gewinnt sie 1 % ihres aktuellen Kapitals, an 100 anderen Tagen verliert sie 1 % – in irgendeiner Reihenfolge.</p><p>Wie viel Kapital hat sie nach diesen 200 Tagen?</p>`,
        `<p>A strategy starts with ${eur(CAP, 0)}. On 100 days it gains 1% of its current capital, on 100 other days it loses 1% – in some order.</p><p>How much capital does it have after these 200 days?</p>`),
      answer: capEnd,
      tol: { abs: 1, rel: 0 },
      percentHint: false,
      unit: '€',
      answerText: L('rund ' + eur(capEnd), 'about ' + eur(capEnd)),
      mistakes: [
        { value: CAP, message: L('Gewinne und Verluste heben sich nicht auf: Ein Gewinntag und ein Verlusttag zusammen ergeben den Faktor 1,01 · 0,99 = 0,9999, nicht 1.', 'Gains and losses do not cancel: a winning day and a losing day together give the factor 1.01 · 0.99 = 0.9999, not 1.') },
        { value: CAP * Math.pow(0.99, 100), message: L('Das sind nur die 100 Verlusttage. Die Gewinntage fehlen.', 'That is only the 100 losing days. The winning days are missing.') },
        { value: CAP * Math.pow(1.01, 100), message: L('Das sind nur die 100 Gewinntage. Die Verlusttage fehlen.', 'That is only the 100 winning days. The losing days are missing.') }
      ],
      hints: [
        L('Spielt die Reihenfolge der Tage eine Rolle? Jeder Tag multipliziert das Kapital mit einem Faktor.', 'Does the order of the days matter? Each day multiplies the capital by a factor.'),
        L('Fasse je einen Gewinn- und einen Verlusttag zu einem Paar zusammen. Welcher Faktor gehört zu einem Paar?', 'Group one winning and one losing day into a pair. Which factor belongs to a pair?'),
        L(T`Für eine Abschätzung im Kopf: \(\left(1 - \tfrac1n\right)^n\) liegt für großes n nahe bei \(e^{-1}\).`, T`For a mental estimate: \(\left(1 - \tfrac1n\right)^n\) is close to \(e^{-1}\) for large n.`)
      ],
      steps: [
        L('Jeder Tag multipliziert mit 1,01 oder 0,99; beim Malnehmen ist die Reihenfolge egal.', 'Each day multiplies by 1.01 or 0.99; when multiplying, the order does not matter.'),
        L(T`Ein Paar aus Gewinn- und Verlusttag ergibt \(1{,}01 \cdot 0{,}99 = ${tex(pairFactor)}\).`, T`A pair of a winning and a losing day gives \(1.01 \cdot 0.99 = ${tex(pairFactor)}\).`),
        L(T`100 Paare: \(${CAP} \cdot ${tex(pairFactor)}^{100} \approx ${tex(capEnd, 2)}\) €, ein Verlust von rund ${eur(CAP - capEnd)}.`, T`100 pairs: \(${CAP} \cdot ${tex(pairFactor)}^{100} \approx ${tex(capEnd, 2)}\) euros, a loss of about ${eur(CAP - capEnd)}.`),
        L(T`Kopfkontrolle: \(${tex(pairFactor)}^{100} \approx e^{-0{,}01} \approx 0{,}99\).`, T`Mental check: \(${tex(pairFactor)}^{100} \approx e^{-0.01} \approx 0.99\).`)
      ],
      solution: L(T`<p>Jeder Tag multipliziert das Kapital mit einem Faktor: 1,01 an einem Gewinntag, 0,99 an einem Verlusttag. Beim Malnehmen ist die Reihenfolge egal, also darfst du die Tage zu 100 Paaren aus je einem Gewinn- und einem Verlusttag ordnen. Ein Paar ergibt</p>\[1{,}01 \cdot 0{,}99 = 1 - 0{,}01^2 = ${tex(pairFactor)},\]<p>also</p>\[\begin{aligned} K &= ${CAP} \cdot ${tex(pairFactor)}^{100} \\ &\approx ${tex(capEnd, 2)} \text{ €}. \end{aligned}\]<p>Im Kopf geht es mit Werkzeuge 1: \(\left(1 - \tfrac{1}{10\,000}\right)^{10\,000} \approx e^{-1}\), und mit \((a^x)^y = a^{xy}\) ist</p>\[${tex(pairFactor)}^{100} = \left(${tex(pairFactor)}^{10\,000}\right)^{1/100} \approx e^{-0{,}01} \approx 0{,}990.\]<p>Gleich große prozentuale Gewinne und Verluste heben sich also nicht auf; der Verlust von knapp 1 % ist klein, weil die Schwankung klein ist. Kontrolle am Extrem: +100 % und −100 % – nach einem einzigen Paar ist alles weg.</p>`,
        T`<p>Each day multiplies the capital by a factor: 1.01 on a winning day, 0.99 on a losing day. When multiplying, the order does not matter, so you may arrange the days into 100 pairs of one winning and one losing day. A pair gives</p>\[1.01 \cdot 0.99 = 1 - 0.01^2 = ${tex(pairFactor)},\]<p>so</p>\[\begin{aligned} K &= ${CAP} \cdot ${tex(pairFactor)}^{100} \\ &\approx ${tex(capEnd, 2)} \text{ euros}. \end{aligned}\]<p>In your head it works with Toolkit 1: \(\left(1 - \tfrac{1}{10\,000}\right)^{10\,000} \approx e^{-1}\), and with \((a^x)^y = a^{xy}\)</p>\[${tex(pairFactor)}^{100} = \left(${tex(pairFactor)}^{10\,000}\right)^{1/100} \approx e^{-0.01} \approx 0.990.\]<p>So equal percentage gains and losses do not cancel; the loss of almost 1% is small because the swings are small. Check at the extreme: +100% and −100% – after a single pair everything is gone.</p>`),
      followUps: [
        { q: L('Dasselbe mit +10 % und −10 % an je 100 Tagen?', 'The same with +10% and −10% on 100 days each?'),
          a: L(T`Ein Paar ergibt \(1{,}1 \cdot 0{,}9 = 0{,}99\), und \(0{,}99^{100} \approx e^{-1} \approx 0{,}37\): Es bleiben nur rund ${eur(capTen, 0)}. Größere Schwankungen kosten bei gleichem Durchschnitt überproportional viel.`,
            T`A pair gives \(1.1 \cdot 0.9 = 0.99\), and \(0.99^{100} \approx e^{-1} \approx 0.37\): only about ${eur(capTen, 0)} is left. With the same average, larger swings cost disproportionately more.`) },
        { q: L('Welcher Gewinn an einem guten Tag gleicht einen Verlust von 1 % genau aus?', 'Which gain on a good day exactly makes up for a loss of 1%?'),
          a: L(T`\((1 + g) \cdot 0{,}99 = 1\) ergibt \(g = \tfrac{1}{0{,}99} - 1 \approx ${tex(100 * offsetUp, 4)}\,\%\) – etwas mehr als 1 %.`,
            T`\((1 + g) \cdot 0.99 = 1\) gives \(g = \tfrac{1}{0.99} - 1 \approx ${tex(100 * offsetUp, 4)}\%\) – a little more than 1%.`) }
      ]
    }
  ]);

  // ---------- Level 2: Logarithmen ----------

  // Yes/no questions: the smallest k with 2^k ≥ N (k answers give at most 2^k patterns).
  const questions = (N, base) => { let k = 0; for (let c = 1; c < N; c *= base) k += 1; return k; };
  const GUESS = 1000000;
  const qMillion = questions(GUESS, 2);                                // 20
  const qBillion = questions(1e9, 2);                                  // 30
  const qThree = questions(GUESS, 3);                                  // 13

  // 2^1000 against 3^630, with logarithms rounded to four places as given in the question.
  const LG2 = 0.3010;
  const LG3 = 0.4771;
  const logA = 1000 * Math.log10(2);                                   // 301.03
  const logB = 630 * Math.log10(3);                                    // 300.59
  const roundA = 1000 * LG2;                                           // 301
  const roundB = 630 * LG3;                                            // 300.573
  const roundErr = (1000 + 630) * 0.00005;                             // at most 0.08
  const powRatio = Math.pow(10, logA - logB);                          // 2.78
  const mant = (lg) => Math.pow(10, lg - Math.floor(lg));              // leading digits
  const maxThree = Math.floor(1000 * Math.log(2) / Math.log(3));       // 630

  // Half of the orders are filled within 20 s: time until 99 % are filled.
  const HALF = 20;
  const halfLives99 = Math.log(100) / Math.log(2);                     // 6.64
  const t99 = HALF * halfLives99;                                      // 132.9 s
  const t999 = HALF * Math.log(1000) / Math.log(2);                    // 199.3 s

  // +50 % and −40 % in turns, starting with the rise: first period below half.
  const firstBelowHalf = (factors) => { let v = 1; let k = 0; while (v >= 0.5) { v *= factors[k % 2]; k += 1; } return k; };
  const nHalf = firstBelowHalf([1.5, 0.6]);                            // 14
  const nHalfReversed = firstBelowHalf([0.6, 1.5]);                    // 5
  const pairsRaw = Math.log(0.5) / Math.log(0.9);                      // 6.58

  register(2, [
    {
      id: 'wz2-i1',
      title: L('Zahlenraten mit Ja und Nein', 'Guessing a number with yes and no'),
      difficulty: 1,
      tags: ['counting'],
      prompt: L(`<p>Ich denke mir eine ganze Zahl von 1 bis ${num(GUESS)}. Du darfst Fragen stellen, die ich nur mit Ja oder Nein beantworte. Wie viele Fragen brauchst du mit der besten Strategie, um die Zahl in jedem Fall sicher zu kennen?</p>`,
        `<p>I am thinking of a whole number from 1 to ${num(GUESS)}. You may ask questions that I answer only with yes or no. How many questions do you need with the best strategy to know the number for certain in every case?</p>`),
      answer: qMillion,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Fragen', 'questions'),
      mistakes: [
        { value: qMillion - 1, message: L(T`\(2^{${qMillion - 1}} = ${big(Math.pow(2, qMillion - 1))}\) Antwortfolgen reichen nicht für ${num(GUESS)} Zahlen: Zwei Zahlen hätten dieselbe Folge, und du könntest sie nicht unterscheiden.`, T`\(2^{${qMillion - 1}} = ${big(Math.pow(2, qMillion - 1))}\) answer sequences are not enough for ${num(GUESS)} numbers: two numbers would share a sequence and you could not tell them apart.`) },
        { value: 6, message: L(T`Das ist \(\log_{10}\) von einer Million. Eine Ja/Nein-Frage teilt die Möglichkeiten nicht durch 10, sondern höchstens durch 2.`, T`That is \(\log_{10}\) of a million. A yes/no question does not divide the possibilities by 10 but by 2 at most.`) }
      ],
      hints: [
        L('Mit welcher Frage kannst du die Zahl der möglichen Zahlen auf einen Schlag möglichst stark verkleinern?', 'Which question shrinks the set of possible numbers as much as possible in one go?'),
        L('Wie viele verschiedene Antwortfolgen gibt es bei k Ja/Nein-Fragen? Jede Zahl braucht ihre eigene.', 'How many different answer sequences are there for k yes/no questions? Every number needs its own.'),
        L(T`Gesucht ist das kleinste k mit \(2^k \ge ${big(GUESS)}\). Hilfe: \(\log_2 10 \approx 3{,}32\).`, T`You need the smallest k with \(2^k \ge ${big(GUESS)}\). Help: \(\log_2 10 \approx 3.32\).`)
      ],
      steps: [
        L('Strategie: Jede Frage halbiert die verbleibenden Zahlen („Ist die Zahl größer als …?“).', 'Strategy: every question halves the remaining numbers (“Is the number larger than …?”).'),
        L(T`Untere Schranke: k Fragen liefern höchstens \(2^k\) Antwortfolgen, also unterscheiden sie höchstens \(2^k\) Zahlen.`, T`Lower bound: k questions produce at most \(2^k\) answer sequences, so they tell at most \(2^k\) numbers apart.`),
        L(T`\(\log_2 10^6 = 6 \log_2 10 \approx ${tex(Math.log2(GUESS), 2)}\): 19 Fragen reichen nicht, ${qMillion} reichen (\(2^{20} = ${big(Math.pow(2, 20))}\)).`, T`\(\log_2 10^6 = 6 \log_2 10 \approx ${tex(Math.log2(GUESS), 2)}\): 19 questions are not enough, ${qMillion} are (\(2^{20} = ${big(Math.pow(2, 20))}\)).`)
      ],
      solution: L(T`<p><strong>Es geht mit ${qMillion}.</strong> Frage immer nach der Mitte der verbleibenden Zahlen („Ist die Zahl größer als ${num(GUESS / 2)}?“). Jede Antwort halbiert die Menge der Kandidaten (aufgerundet). Nach k Fragen sind höchstens \(\lceil 10^6 / 2^k \rceil\) übrig, und wegen \(2^{20} = ${big(Math.pow(2, 20))} \ge 10^6\) ist das nach 20 Fragen eine einzige Zahl.</p><p><strong>Weniger geht nicht.</strong> Nach k Fragen hast du eine Folge von k Antworten, und davon gibt es nur \(2^k\) verschiedene. Jede Zahl muss zu einer eigenen Folge führen, also brauchst du \(2^k \ge 10^6\):</p>\[k \ge \log_2 10^6 = 6 \log_2 10 \approx ${tex(Math.log2(GUESS), 2)}.\]<p>Die kleinste ganze Zahl darüber ist ${qMillion}. Kontrolle mit \(2^{10} = 1024 \approx 10^3\): Eine Million ist etwa \(\left(2^{10}\right)^2 = 2^{20}\).</p>`,
        T`<p><strong>It works with ${qMillion}.</strong> Always ask about the middle of the remaining numbers (“Is the number larger than ${num(GUESS / 2)}?”). Every answer halves the set of candidates (rounded up). After k questions at most \(\lceil 10^6 / 2^k \rceil\) are left, and since \(2^{20} = ${big(Math.pow(2, 20))} \ge 10^6\), after 20 questions that is a single number.</p><p><strong>Fewer is impossible.</strong> After k questions you hold a sequence of k answers, and there are only \(2^k\) different ones. Every number must lead to its own sequence, so you need \(2^k \ge 10^6\):</p>\[k \ge \log_2 10^6 = 6 \log_2 10 \approx ${tex(Math.log2(GUESS), 2)}.\]<p>The smallest whole number above it is ${qMillion}. Check with \(2^{10} = 1024 \approx 10^3\): a million is about \(\left(2^{10}\right)^2 = 2^{20}\).</p>`),
      followUps: [
        { q: L('Und für Zahlen bis zu einer Milliarde?', 'And for numbers up to a billion?'),
          a: L(T`${qBillion} Fragen: \(\log_2 10^9 = 9 \log_2 10 \approx ${tex(Math.log2(1e9), 1)}\), und \(2^{30} = ${big(Math.pow(2, 30))}\) reicht gerade. Tausendmal so viele Zahlen kosten nur 10 Fragen mehr.`,
            T`${qBillion} questions: \(\log_2 10^9 = 9 \log_2 10 \approx ${tex(Math.log2(1e9), 1)}\), and \(2^{30} = ${big(Math.pow(2, 30))}\) is just enough. A thousand times as many numbers cost only 10 more questions.`) },
        { q: L('Jetzt hat jede Antwort drei mögliche Werte, etwa „im unteren, mittleren oder oberen Drittel“. Wie viele Fragen brauchst du?', 'Now every answer has three possible values, say “in the lower, middle or upper third”. How many questions do you need?'),
          a: L(T`${qThree}: Gesucht ist \(3^k \ge 10^6\), also \(k \ge \log_3 10^6 = \tfrac{6}{\log_{10} 3} \approx ${tex(Math.log(GUESS) / Math.log(3), 2)}\). Kontrolle: \(3^{12} = ${big(Math.pow(3, 12))}\) ist zu wenig, \(3^{13} = ${big(Math.pow(3, 13))}\) reicht.`,
            T`${qThree}: you need \(3^k \ge 10^6\), so \(k \ge \log_3 10^6 = \tfrac{6}{\log_{10} 3} \approx ${tex(Math.log(GUESS) / Math.log(3), 2)}\). Check: \(3^{12} = ${big(Math.pow(3, 12))}\) is too few, \(3^{13} = ${big(Math.pow(3, 13))}\) is enough.`) }
      ]
    },
    {
      id: 'wz2-i2',
      title: L('Welche Potenz ist größer?', 'Which power is larger?'),
      difficulty: 2,
      tags: ['calculus'],
      type: 'choice',
      prompt: L(T`<p>Welche Zahl ist größer: \(2^{1000}\) oder \(3^{630}\)? Ein Taschenrechner hilft nicht weiter, beide Zahlen haben rund 300 Stellen. Du darfst \(\log_{10} 2 \approx ${texFixed(LG2, 4)}\) und \(\log_{10} 3 \approx ${texFixed(LG3, 4)}\) benutzen (beide auf vier Stellen gerundet).</p>`,
        T`<p>Which number is larger: \(2^{1000}\) or \(3^{630}\)? A calculator will not help, both numbers have about 300 digits. You may use \(\log_{10} 2 \approx ${texFixed(LG2, 4)}\) and \(\log_{10} 3 \approx ${texFixed(LG3, 4)}\) (both rounded to four places).</p>`),
      options: [
        { value: 'three', label: L(T`\(3^{630}\) ist größer.`, T`\(3^{630}\) is larger.`),
          why: L(T`Vergleiche die Logarithmen: \(1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)}\) ist größer als \(630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}\).`, T`Compare the logarithms: \(1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)}\) is larger than \(630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}\).`) },
        { value: 'two', label: L(T`\(2^{1000}\) ist größer.`, T`\(2^{1000}\) is larger.`) },
        { value: 'equal', label: L('Beide sind gleich.', 'They are equal.'),
          why: L('Eine Potenz von 2 ist gerade, eine Potenz von 3 ungerade – gleich können sie nie sein.', 'A power of 2 is even, a power of 3 is odd – they can never be equal.') },
        { value: 'open', label: L('Mit gerundeten Logarithmen lässt sich das nicht entscheiden.', 'With rounded logarithms this cannot be decided.'),
          why: L(T`Doch: Die Rundung auf vier Stellen verschiebt die beiden Logarithmen zusammen höchstens um \(1630 \cdot 0{,}00005 \approx ${tex(roundErr, 2)}\). Der Abstand ist rund \(${tex(roundA - roundB, 2)}\) – das reicht sicher.`, T`It can: rounding to four places shifts the two logarithms together by at most \(1630 \cdot 0.00005 \approx ${tex(roundErr, 2)}\). The gap is about \(${tex(roundA - roundB, 2)}\) – that is safely enough.`) }
      ],
      answer: 'two',
      hints: [
        L('Riesige Potenzen vergleichst du über ihre Logarithmen: Der Logarithmus ist wachsend, er erhält die Reihenfolge.', 'Compare huge powers through their logarithms: the logarithm is increasing, so it keeps the order.'),
        L(T`\(\log_{10}\left(a^k\right) = k \cdot \log_{10} a\).`, T`\(\log_{10}\left(a^k\right) = k \cdot \log_{10} a\).`),
        L('Prüfe am Ende, ob der Abstand größer ist als der Fehler, den die gerundeten Logarithmen verursachen können.', 'Check at the end whether the gap is larger than the error the rounded logarithms can cause.')
      ],
      steps: [
        L(T`\(\log_{10} 2^{1000} = 1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)}\).`, T`\(\log_{10} 2^{1000} = 1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)}\).`),
        L(T`\(\log_{10} 3^{630} = 630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}\).`, T`\(\log_{10} 3^{630} = 630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}\).`),
        L(T`Abstand \(\approx ${tex(roundA - roundB, 2)}\), Rundungsfehler höchstens \(\approx ${tex(roundErr, 2)}\): \(2^{1000}\) ist größer, etwa um den Faktor \(10^{${tex(logA - logB, 2)}} \approx ${tex(powRatio, 1)}\).`, T`Gap \(\approx ${tex(roundA - roundB, 2)}\), rounding error at most \(\approx ${tex(roundErr, 2)}\): \(2^{1000}\) is larger, by a factor of about \(10^{${tex(logA - logB, 2)}} \approx ${tex(powRatio, 1)}\).`)
      ],
      solution: L(T`<p>Der Logarithmus ist wachsend: Die größere Zahl hat den größeren Logarithmus. Mit \(\log_{10}(a^k) = k \log_{10} a\) werden aus den Potenzen einfache Produkte:</p>\[\begin{aligned} \log_{10} 2^{1000} &= 1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)} \\ \log_{10} 3^{630} &= 630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}. \end{aligned}\]<p>Der Abstand beträgt etwa ${num(roundA - roundB, 2)}. Reicht die Genauigkeit? Auf vier Stellen gerundet liegt jeder Logarithmus höchstens 0,00005 daneben, die beiden Produkte zusammen also höchstens \(1630 \cdot 0{,}00005 \approx ${tex(roundErr, 2)}\) – viel weniger als der Abstand. Also ist <strong>\(2^{1000}\) größer</strong>.</p><p>Genauer: \(2^{1000} \approx ${tex(mant(logA), 2)} \cdot 10^{${Math.floor(logA)}}\) und \(3^{630} \approx ${tex(mant(logB), 2)} \cdot 10^{${Math.floor(logB)}}\), der Faktor zwischen beiden ist rund ${num(powRatio, 1)}. Knapp ist es trotzdem: Schon \(3^{631}\) wäre größer als \(2^{1000}\).</p>`,
        T`<p>The logarithm is increasing: the larger number has the larger logarithm. With \(\log_{10}(a^k) = k \log_{10} a\) the powers turn into simple products:</p>\[\begin{aligned} \log_{10} 2^{1000} &= 1000 \cdot ${texFixed(LG2, 4)} = ${tex(roundA, 1)} \\ \log_{10} 3^{630} &= 630 \cdot ${texFixed(LG3, 4)} \approx ${tex(roundB, 2)}. \end{aligned}\]<p>The gap is about ${num(roundA - roundB, 2)}. Is the precision good enough? Rounded to four places, each logarithm is off by at most 0.00005, so the two products together by at most \(1630 \cdot 0.00005 \approx ${tex(roundErr, 2)}\) – much less than the gap. So <strong>\(2^{1000}\) is larger</strong>.</p><p>More precisely: \(2^{1000} \approx ${tex(mant(logA), 2)} \cdot 10^{${Math.floor(logA)}}\) and \(3^{630} \approx ${tex(mant(logB), 2)} \cdot 10^{${Math.floor(logB)}}\); the factor between them is about ${num(powRatio, 1)}. It is close all the same: \(3^{631}\) would already be larger than \(2^{1000}\).</p>`),
      followUps: [
        { q: L('Wie viele Stellen haben die beiden Zahlen?', 'How many digits do the two numbers have?'),
          a: L(T`Liegt \(\log_{10} x\) zwischen ${Math.floor(logA)} und ${Math.floor(logA) + 1}, dann liegt \(x\) zwischen \(10^{${Math.floor(logA)}}\) und \(10^{${Math.floor(logA) + 1}}\) und hat ${Math.floor(logA) + 1} Stellen. Also hat \(2^{1000}\) (Logarithmus ${num(logA, 2)}) ${Math.floor(logA) + 1} Stellen und \(3^{630}\) (Logarithmus ${num(logB, 2)}) ${Math.floor(logB) + 1}.`,
            T`If \(\log_{10} x\) lies between ${Math.floor(logA)} and ${Math.floor(logA) + 1}, then \(x\) lies between \(10^{${Math.floor(logA)}}\) and \(10^{${Math.floor(logA) + 1}}\) and has ${Math.floor(logA) + 1} digits. So \(2^{1000}\) (logarithm ${num(logA, 2)}) has ${Math.floor(logA) + 1} digits and \(3^{630}\) (logarithm ${num(logB, 2)}) has ${Math.floor(logB) + 1}.`) },
        { q: L(T`Welches ist die größte Potenz von 3 unterhalb von \(2^{1000}\)?`, T`Which is the largest power of 3 below \(2^{1000}\)?`),
          a: L(T`Aus \(3^n < 2^{1000}\) folgt \(n < 1000 \cdot \tfrac{\ln 2}{\ln 3} \approx ${tex(1000 * Math.log(2) / Math.log(3), 2)}\), also \(n = ${maxThree}\): Die Aufgabe hat genau die knappste Potenz gewählt. \(3^{${maxThree + 1}} = 3 \cdot 3^{${maxThree}}\) ist rund \(${tex(3 / powRatio, 2)}\)-mal so groß wie \(2^{1000}\).`,
            T`From \(3^n < 2^{1000}\) you get \(n < 1000 \cdot \tfrac{\ln 2}{\ln 3} \approx ${tex(1000 * Math.log(2) / Math.log(3), 2)}\), so \(n = ${maxThree}\): the question picked exactly the closest power. \(3^{${maxThree + 1}} = 3 \cdot 3^{${maxThree}}\) is about \(${tex(3 / powRatio, 2)}\) times \(2^{1000}\).`) }
      ]
    },
    {
      id: 'wz2-i3',
      title: L('Wann sind 99 % ausgeführt?', 'When are 99% filled?'),
      difficulty: 2,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Du legst viele gleichartige Limit-Orders ins Buch. Im Modell ist jede nach \(t\) Sekunden mit Wahrscheinlichkeit \(e^{-\lambda t}\) noch nicht ausgeführt. Aus Erfahrung weißt du: Die Hälfte ist nach ${HALF} Sekunden ausgeführt.</p><p>Nach wie vielen Sekunden sind 99 % ausgeführt?</p>`,
        T`<p>You place many identical limit orders in the book. In the model each one is still unfilled after \(t\) seconds with probability \(e^{-\lambda t}\). From experience you know that half of them are filled after ${HALF} seconds.</p><p>After how many seconds are 99% filled?</p>`),
      answer: t99,
      percentHint: false,
      unit: L('Sekunden', 'seconds'),
      mistakes: [
        { value: HALF * 99 / 50, message: L(`Die ausgeführte Menge wächst nicht linear mit der Zeit: Alle weiteren ${HALF} Sekunden halbieren nur den noch offenen Rest.`, `The filled share does not grow linearly with time: every further ${HALF} seconds only halve what is still open.`) },
        { value: 7 * HALF, message: L('Sieben Halbwertszeiten reichen sicher (Rest 1/128, weniger als 1 %), sind aber mehr als nötig. Gesucht ist der Zeitpunkt, an dem der Rest genau 1 % ist.', 'Seven half-lives are certainly enough (1/128 left, less than 1%), but more than needed. The question asks for the moment when exactly 1% is left.') },
        { value: 2 * HALF, message: L('Nach zwei Halbwertszeiten sind erst 75 % ausgeführt.', 'After two half-lives only 75% are filled.') }
      ],
      hints: [
        L(`Schau auf den Rest, nicht auf die ausgeführten Orders: Wie viel ist nach ${HALF}, ${2 * HALF}, ${3 * HALF} Sekunden noch offen?`, `Look at what is left, not at the filled orders: how much is still open after ${HALF}, ${2 * HALF}, ${3 * HALF} seconds?`),
        L('99 % ausgeführt heißt 1 % offen. Wie oft musst du halbieren, um von 1 auf 0,01 zu kommen?', '99% filled means 1% open. How often must you halve to get from 1 to 0.01?'),
        L(T`Gesucht ist \(k\) mit \(\left(\tfrac12\right)^k = \tfrac{1}{100}\), also \(k = \log_2 100\).`, T`You need \(k\) with \(\left(\tfrac12\right)^k = \tfrac{1}{100}\), that is \(k = \log_2 100\).`)
      ],
      steps: [
        L(`Der offene Rest halbiert sich alle ${HALF} Sekunden: Halbwertszeit ${HALF} s.`, `The open remainder halves every ${HALF} seconds: half-life ${HALF} s.`),
        L(T`1 % Rest heißt \(\left(\tfrac12\right)^k = \tfrac{1}{100}\), also \(k = \log_2 100 = \tfrac{\ln 100}{\ln 2} \approx ${tex(halfLives99, 2)}\) Halbwertszeiten.`, T`1% left means \(\left(\tfrac12\right)^k = \tfrac{1}{100}\), so \(k = \log_2 100 = \tfrac{\ln 100}{\ln 2} \approx ${tex(halfLives99, 2)}\) half-lives.`),
        L(T`\(t = ${HALF} \cdot ${tex(halfLives99, 2)} \approx ${tex(t99, 1)}\) Sekunden.`, T`\(t = ${HALF} \cdot ${tex(halfLives99, 2)} \approx ${tex(t99, 1)}\) seconds.`)
      ],
      solution: L(T`<p>Die Hälfte nach ${HALF} Sekunden heißt \(e^{-${HALF}\lambda} = \tfrac12\): Der offene Rest hat die Halbwertszeit ${HALF} s. Nach \(k\) Halbwertszeiten ist noch \(\left(\tfrac12\right)^k\) offen. 99 % ausgeführt heißt 1 % offen:</p>\[\begin{aligned} \left(\tfrac12\right)^k &= \tfrac{1}{100} \\ k &= \log_2 100 = \tfrac{\ln 100}{\ln 2} \approx ${tex(halfLives99, 2)} \\ t &= ${HALF} \cdot ${tex(halfLives99, 2)} \approx ${tex(t99, 1)} \text{ s}. \end{aligned}\]<p>Ebenso über die Rate: \(\lambda = \tfrac{\ln 2}{${HALF}} \approx ${tex(Math.log(2) / HALF, 4)}\) pro Sekunde, und \(e^{-\lambda t} = 0{,}01\) ergibt \(t = \tfrac{\ln 100}{\lambda}\), dasselbe Ergebnis.</p><p>Kontrolle: Nach 6 Halbwertszeiten (120 s) ist noch \(\tfrac{1}{64} \approx 1{,}6\,\%\) offen, nach 7 (140 s) noch \(\tfrac{1}{128} \approx 0{,}8\,\%\). Die 1 % liegen dazwischen, bei rund ${num(t99, 0)} s.</p>`,
        T`<p>Half after ${HALF} seconds means \(e^{-${HALF}\lambda} = \tfrac12\): the open remainder has a half-life of ${HALF} s. After \(k\) half-lives \(\left(\tfrac12\right)^k\) is still open. 99% filled means 1% open:</p>\[\begin{aligned} \left(\tfrac12\right)^k &= \tfrac{1}{100} \\ k &= \log_2 100 = \tfrac{\ln 100}{\ln 2} \approx ${tex(halfLives99, 2)} \\ t &= ${HALF} \cdot ${tex(halfLives99, 2)} \approx ${tex(t99, 1)} \text{ s}. \end{aligned}\]<p>The same through the rate: \(\lambda = \tfrac{\ln 2}{${HALF}} \approx ${tex(Math.log(2) / HALF, 4)}\) per second, and \(e^{-\lambda t} = 0.01\) gives \(t = \tfrac{\ln 100}{\lambda}\), the same result.</p><p>Check: after 6 half-lives (120 s) \(\tfrac{1}{64} \approx 1.6\%\) is still open, after 7 (140 s) \(\tfrac{1}{128} \approx 0.8\%\). The 1% lies in between, at about ${num(t99, 0)} s.</p>`),
      followUps: [
        { q: L('Wann sind 99,9 % ausgeführt?', 'When are 99.9% filled?'),
          a: L(T`Nach \(${HALF} \cdot \log_2 1000 \approx ${tex(t999, 1)}\) Sekunden, knapp 10 Halbwertszeiten – wegen \(2^{10} = 1024 \approx 1000\). Jede weitere „9“ kostet rund 3,3 Halbwertszeiten.`,
            T`After \(${HALF} \cdot \log_2 1000 \approx ${tex(t999, 1)}\) seconds, just under 10 half-lives – because \(2^{10} = 1024 \approx 1000\). Every further “9” costs about 3.3 half-lives.`) },
        { q: L('Welcher Anteil ist nach einer Minute ausgeführt?', 'Which share is filled after one minute?'),
          a: L(T`Eine Minute sind 3 Halbwertszeiten: offen bleibt \(\tfrac18\), ausgeführt sind \(\tfrac78 = 87{,}5\,\%\).`, T`One minute is 3 half-lives: \(\tfrac18\) stays open, \(\tfrac78 = 87.5\%\) are filled.`) }
      ]
    },
    {
      id: 'wz2-i4',
      title: L('Plus 50 %, minus 40 %', 'Plus 50%, minus 40%'),
      difficulty: 3,
      tags: ['calculus'],
      prompt: L('<p>Eine Anlage steigt und fällt im Wechsel: erst um 50 %, dann um 40 %, dann wieder um 50 % und so weiter. Im Durchschnitt sind das +5 % pro Periode.</p><p>Nach wie vielen Perioden ist zum ersten Mal weniger als die Hälfte des Startkapitals übrig?</p>',
        '<p>An investment rises and falls in turn: first by 50%, then by 40%, then by 50% again, and so on. On average that is +5% per period.</p><p>After how many periods is less than half of the starting capital left for the first time?</p>'),
      answer: nHalf,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Perioden', 'periods'),
      mistakes: [
        { value: nHalf / 2, message: L('Das ist die Zahl der Paare aus Anstieg und Fall. Gefragt sind einzelne Perioden.', 'That is the number of pairs of a rise and a fall. The question asks for single periods.') },
        { value: nHalf - 2, message: L(T`Nach ${nHalf - 2} Perioden ist noch \(0{,}9^{${(nHalf - 2) / 2}} \approx ${tex(Math.pow(0.9, (nHalf - 2) / 2), 3)}\) übrig – knapp über der Hälfte.`, T`After ${nHalf - 2} periods \(0.9^{${(nHalf - 2) / 2}} \approx ${tex(Math.pow(0.9, (nHalf - 2) / 2), 3)}\) is still left – just above half.`) },
        { value: pairsRaw, message: L(T`\(\tfrac{\ln 0{,}5}{\ln 0{,}9} \approx ${tex(pairsRaw, 2)}\) zählt Paare, nicht Perioden, und ist noch nicht auf eine ganze Zahl gebracht.`, T`\(\tfrac{\ln 0.5}{\ln 0.9} \approx ${tex(pairsRaw, 2)}\) counts pairs, not periods, and is not yet turned into a whole number.`) }
      ],
      hints: [
        L('Fasse einen Anstieg und den folgenden Fall zu einem Paar zusammen. Mit welchem Faktor ändert sich das Kapital pro Paar?', 'Group a rise and the following fall into a pair. By which factor does the capital change per pair?'),
        L(T`Wie oft musst du mit dem Faktor eines Paares malnehmen, um unter \(\tfrac12\) zu kommen? Logarithmieren hilft.`, T`How often must you multiply by the factor of a pair to get below \(\tfrac12\)? Taking logarithms helps.`),
        L('Kann das Kapital auch mitten in einem Paar, direkt nach dem Anstieg, unter die Hälfte fallen?', 'Can the capital also drop below half in the middle of a pair, right after the rise?')
      ],
      steps: [
        L(T`Ein Paar aus +50 % und −40 % ergibt den Faktor \(1{,}5 \cdot 0{,}6 = 0{,}9\): 10 % Verlust trotz +5 % im Durchschnitt.`, T`A pair of +50% and −40% gives the factor \(1.5 \cdot 0.6 = 0.9\): a 10% loss despite +5% on average.`),
        L(T`\(0{,}9^k < \tfrac12 \iff k > \tfrac{\ln 0{,}5}{\ln 0{,}9} \approx ${tex(pairsRaw, 2)}\), also nach ${nHalf / 2} Paaren.`, T`\(0.9^k < \tfrac12 \iff k > \tfrac{\ln 0.5}{\ln 0.9} \approx ${tex(pairsRaw, 2)}\), so after ${nHalf / 2} pairs.`),
        L(`Mitten im Paar, nach dem Anstieg, liegt das Kapital höher als am Ende des Paares davor; es zählt nur das Ende eines Paares: Periode ${nHalf}.`, `In the middle of a pair, after the rise, the capital is higher than at the end of the pair before; only the end of a pair counts: period ${nHalf}.`),
        L(T`Kontrolle: nach ${nHalf - 2} Perioden \(0{,}9^{${(nHalf - 2) / 2}} \approx ${tex(Math.pow(0.9, (nHalf - 2) / 2), 3)}\), nach ${nHalf} Perioden \(0{,}9^{${nHalf / 2}} \approx ${tex(Math.pow(0.9, nHalf / 2), 3)}\).`, T`Check: after ${nHalf - 2} periods \(0.9^{${(nHalf - 2) / 2}} \approx ${tex(Math.pow(0.9, (nHalf - 2) / 2), 3)}\), after ${nHalf} periods \(0.9^{${nHalf / 2}} \approx ${tex(Math.pow(0.9, nHalf / 2), 3)}\).`)
      ],
      solution: L(T`<p>Der Durchschnitt der Prozente täuscht. Beim Verzinsen zählt das Produkt der Faktoren: Ein Paar aus Anstieg und Fall ergibt</p>\[1{,}5 \cdot 0{,}6 = 0{,}9.\]<p>Nach \(k\) Paaren ist \(0{,}9^k\) des Kapitals übrig. Unter die Hälfte:</p>\[\begin{aligned} 0{,}9^k &< 0{,}5 \\ k \ln 0{,}9 &< \ln 0{,}5 \\ k &> \frac{\ln 0{,}5}{\ln 0{,}9} \approx ${tex(pairsRaw, 2)}. \end{aligned}\]<p>(Beim Teilen durch die negative Zahl \(\ln 0{,}9\) dreht sich das Zeichen um.) Also nach 7 Paaren. Dazwischen, direkt nach einem Anstieg, steht das Kapital bei \(1{,}5 \cdot 0{,}9^{k}\) und damit über dem Stand am Ende des vorigen Paares – unter die Hälfte fällt es erst am Ende eines Paares, in Periode <strong>${nHalf}</strong>.</p><p>Mit Log-Renditen aus Werkzeuge 2 sieht man es sofort: \(\ln 1{,}5 + \ln 0{,}6 = \ln 0{,}9 \approx ${tex(Math.log(0.9), 3)}\) pro Paar, die Log-Renditen addieren sich zu einem Verlust. Kontrolle am Extrem: +100 % und −100 % haben den Durchschnitt 0, aber nach einem Paar ist alles weg.</p>`,
        T`<p>The average of the percentages is misleading. With compounding, the product of the factors counts: a pair of a rise and a fall gives</p>\[1.5 \cdot 0.6 = 0.9.\]<p>After \(k\) pairs \(0.9^k\) of the capital is left. Below half:</p>\[\begin{aligned} 0.9^k &< 0.5 \\ k \ln 0.9 &< \ln 0.5 \\ k &> \frac{\ln 0.5}{\ln 0.9} \approx ${tex(pairsRaw, 2)}. \end{aligned}\]<p>(Dividing by the negative number \(\ln 0.9\) flips the inequality.) So after 7 pairs. In between, right after a rise, the capital stands at \(1.5 \cdot 0.9^{k}\), which is above its level at the end of the previous pair – it drops below half only at the end of a pair, in period <strong>${nHalf}</strong>.</p><p>With the log returns of Toolkit 2 you see it at once: \(\ln 1.5 + \ln 0.6 = \ln 0.9 \approx ${tex(Math.log(0.9), 3)}\) per pair; the log returns add up to a loss. Check at the extreme: +100% and −100% average 0, but after one pair everything is gone.</p>`),
      followUps: [
        { q: L('Was ändert sich, wenn die Anlage zuerst um 40 % fällt?', 'What changes if the investment falls by 40% first?'),
          a: L(T`Am Ende jedes Paares steht wieder \(0{,}9^k\), aber zwischendurch liegt das Kapital tiefer: nach Periode 1 bei 0,6, nach Periode 3 bei 0,54 und nach Periode ${nHalfReversed} bei \(0{,}6 \cdot 0{,}9^2 \approx ${tex(0.6 * 0.81, 3)}\). Die Hälfte wird schon in Periode ${nHalfReversed} unterschritten. Der Endstand hängt nicht von der Reihenfolge ab, das erste Unterschreiten schon.`,
            T`At the end of each pair you again have \(0.9^k\), but in between the capital is lower: 0.6 after period 1, 0.54 after period 3 and \(0.6 \cdot 0.9^2 \approx ${tex(0.6 * 0.81, 3)}\) after period ${nHalfReversed}. It is below half already in period ${nHalfReversed}. The final level does not depend on the order, but the first crossing does.`) },
        { q: L('Wie groß müsste der Anstieg sein, damit ein Paar mit −40 % genau ausgeglichen ist?', 'How large would the rise have to be for a pair with −40% to break even exactly?'),
          a: L(T`\((1 + g) \cdot 0{,}6 = 1\) ergibt \(g = \tfrac{1}{0{,}6} - 1 \approx 66{,}7\,\%\). Nach einem Verlust von 40 % brauchst du zwei Drittel Gewinn, um wieder am Start zu sein.`,
            T`\((1 + g) \cdot 0.6 = 1\) gives \(g = \tfrac{1}{0.6} - 1 \approx 66.7\%\). After a 40% loss you need a two-thirds gain to be back at the start.`) },
        { q: L('Welcher feste Zinssatz pro Periode führt auf lange Sicht zum selben Ergebnis?', 'Which fixed rate per period gives the same result in the long run?'),
          a: L(T`Gesucht ist \(r\) mit \((1 + r)^2 = 0{,}9\), also \(r = \sqrt{0{,}9} - 1 \approx ${tex(100 * (Math.sqrt(0.9) - 1), 1)}\,\%\) pro Periode – trotz der „+5 %“ im Durchschnitt.`,
            T`You need \(r\) with \((1 + r)^2 = 0.9\), so \(r = \sqrt{0.9} - 1 \approx ${tex(100 * (Math.sqrt(0.9) - 1), 1)}\%\) per period – despite the “+5%” on average.`) }
      ]
    }
  ]);

  // ---------- Level 3: Summen und Reihen ----------

  const gauss = (n) => n * (n + 1) / 2;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // 1 to 100 without the multiples of 3 (3 · 1, …, 3 · 33).
  const sumAll = gauss(100);                                           // 5050
  const sum3 = 3 * gauss(33);                                          // 1683
  const not3 = sumAll - sum3;                                          // 3367
  const pairSums = sum(range(1, 33).map((k) => 6 * k - 3));            // (1, 2) + (4, 5) + … + (97, 98) = 3267
  const sum5 = 5 * gauss(20);                                          // 1050
  const sum15 = 15 * gauss(6);                                         // 315
  const not35 = sumAll - sum3 - sum5 + sum15;                          // 2632

  // A ball dropped from 10 m that bounces back to 60 % of its height.
  const DROP = 10;
  const BOUNCE = 0.6;
  const upSum = DROP * BOUNCE / (1 - BOUNCE);                          // 6 + 3.6 + … = 15
  const ballTotal = DROP + 2 * upSum;                                  // 40
  const bounces1cm = Math.ceil(Math.log(0.01 / DROP) / Math.log(BOUNCE));   // 14
  const ratioFor = (total) => (total - DROP) / (total + DROP);         // 10 + 20r/(1 − r) = total
  const ratio60 = ratioFor(60);                                        // 5/7

  // Telescoping: 1/(1·2) + … + 1/(99·100).
  const TERMS = 99;
  const tele = 1 - 1 / (TERMS + 1);                                    // 0.99
  const teleTwo = 0.5 * (1 + 0.5);                                     // sum of 1/(k(k+2)) = 3/4

  // Payments 1, 2, 3, … euros at the end of years 1, 2, 3, …, discounted with 0.9^k.
  const DISC = 0.9;
  const bond = DISC / Math.pow(1 - DISC, 2);                           // 90
  const flat = DISC / (1 - DISC);                                      // 9
  const bondTen = sum(range(1, 10).map((k) => k * Math.pow(DISC, k))); // first ten years only
  const bond95 = 0.95 / Math.pow(0.05, 2);                             // 380

  register(3, [
    {
      id: 'wz3-i1',
      title: L('Ohne die Vielfachen von 3', 'Leaving out the multiples of 3'),
      difficulty: 1,
      tags: ['symmetry', 'counting'],
      prompt: L('<p>Wie groß ist die Summe aller ganzen Zahlen von 1 bis 100, die <em>nicht</em> durch 3 teilbar sind? Rechne im Kopf.</p>',
        '<p>What is the sum of all whole numbers from 1 to 100 that are <em>not</em> divisible by 3? Work it out in your head.</p>'),
      answer: not3,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      mistakes: [
        { value: sum3, message: L('Das ist die Summe der Vielfachen von 3 – genau der Teil, der wegfällt.', 'That is the sum of the multiples of 3 – exactly the part that is left out.') },
        { value: sumAll - 3 * gauss(34), message: L('Zwischen 1 und 100 liegen 33 Vielfache von 3 (3 bis 99), nicht 34.', 'There are 33 multiples of 3 between 1 and 100 (3 to 99), not 34.') },
        { value: 67 * 50.5, message: L('Du hast 67 Zahlen mal 50,5 gerechnet. Die weggelassenen Vielfachen 3, 6, …, 99 haben aber den Durchschnitt 51, also liegt der Durchschnitt des Rests etwas unter 50,5.', 'You took 67 numbers times 50.5. But the multiples left out, 3, 6, …, 99, average 51, so the rest averages a little below 50.5.') }
      ],
      hints: [
        L('Direkt zu addieren ist mühsam. Was lässt sich leichter summieren – die Zahlen, die bleiben, oder die, die wegfallen?', 'Adding them directly is tedious. What is easier to sum – the numbers that stay or the ones that are left out?'),
        L(T`Die Vielfachen von 3 sind \(3 \cdot 1, 3 \cdot 2, \dots, 3 \cdot 33\). Klammere die 3 aus.`, T`The multiples of 3 are \(3 \cdot 1, 3 \cdot 2, \dots, 3 \cdot 33\). Take out the factor 3.`),
        L(T`Gauß: \(1 + 2 + \dots + n = \tfrac{n(n+1)}{2}\).`, T`Gauss: \(1 + 2 + \dots + n = \tfrac{n(n+1)}{2}\).`)
      ],
      steps: [
        L(T`Alle Zahlen: \(1 + \dots + 100 = ${sumAll}\).`, T`All numbers: \(1 + \dots + 100 = ${sumAll}\).`),
        L(T`Vielfache von 3: \(3\,(1 + \dots + 33) = 3 \cdot ${gauss(33)} = ${sum3}\).`, T`Multiples of 3: \(3\,(1 + \dots + 33) = 3 \cdot ${gauss(33)} = ${sum3}\).`),
        L(T`Differenz: \(${sumAll} - ${sum3} = ${not3}\).`, T`Difference: \(${sumAll} - ${sum3} = ${not3}\).`)
      ],
      solution: L(T`<p>Direkt zu addieren ist mühsam, leichter ist das Gegenteil. Alle Zahlen zusammen ergeben nach Gauß \(\tfrac{100 \cdot 101}{2} = ${sumAll}\). Die Vielfachen von 3 sind \(3 \cdot 1, \dots, 3 \cdot 33\), denn \(3 \cdot 33 = 99\):</p>\[\begin{aligned} 3 + 6 + \dots + 99 &= 3\,(1 + \dots + 33) \\ &= 3 \cdot \tfrac{33 \cdot 34}{2} = ${sum3}. \end{aligned}\]<p>Übrig bleiben \(${sumAll} - ${sum3} = ${not3}\).</p><p>Kontrolle auf einem zweiten Weg: Die übrigen Zahlen kommen in Paaren \((1, 2), (4, 5), \dots, (97, 98)\) mit den Summen \(3, 9, 15, \dots, 195\), dazu die 100. Das sind 33 Paarsummen mit dem Durchschnitt 99, also \(33 \cdot 99 + 100 = ${pairSums} + 100 = ${not3}\). Plausibel: Es fällt etwa ein Drittel der Zahlen weg, und \(\tfrac23 \cdot ${sumAll} \approx 3367\).</p>`,
        T`<p>Adding them directly is tedious; the opposite is easier. All numbers together give \(\tfrac{100 \cdot 101}{2} = ${sumAll}\) by Gauss. The multiples of 3 are \(3 \cdot 1, \dots, 3 \cdot 33\), because \(3 \cdot 33 = 99\):</p>\[\begin{aligned} 3 + 6 + \dots + 99 &= 3\,(1 + \dots + 33) \\ &= 3 \cdot \tfrac{33 \cdot 34}{2} = ${sum3}. \end{aligned}\]<p>That leaves \(${sumAll} - ${sum3} = ${not3}\).</p><p>Check a second way: the remaining numbers come in pairs \((1, 2), (4, 5), \dots, (97, 98)\) with the sums \(3, 9, 15, \dots, 195\), plus the 100. These are 33 pair sums averaging 99, so \(33 \cdot 99 + 100 = ${pairSums} + 100 = ${not3}\). Sanity check: about a third of the numbers drop out, and \(\tfrac23 \cdot ${sumAll} \approx 3367\).</p>`),
      followUps: [
        { q: L('Und die Summe der Zahlen von 1 bis 100, die weder durch 3 noch durch 5 teilbar sind?', 'And the sum of the numbers from 1 to 100 that are divisible neither by 3 nor by 5?'),
          a: L(T`Vielfache von 5: \(5\,(1 + \dots + 20) = ${sum5}\). Die Vielfachen von 15 stecken in beiden abgezogenen Summen, also einmal zurückaddieren: \(15\,(1 + \dots + 6) = ${sum15}\). Ergebnis: \(${sumAll} - ${sum3} - ${sum5} + ${sum15} = ${not35}\).`,
            T`Multiples of 5: \(5\,(1 + \dots + 20) = ${sum5}\). The multiples of 15 are in both sums you subtracted, so add them back once: \(15\,(1 + \dots + 6) = ${sum15}\). Result: \(${sumAll} - ${sum3} - ${sum5} + ${sum15} = ${not35}\).`) },
        { q: L('Wie groß ist der Durchschnitt der Zahlen, die nicht durch 3 teilbar sind?', 'What is the average of the numbers that are not divisible by 3?'),
          a: L(T`\(\tfrac{${not3}}{67} = ${tex(not3 / 67, 2)}\) – etwas weniger als 50,5, weil die weggelassenen Vielfachen \(3, \dots, 99\) im Schnitt bei 51 liegen, also eher bei den großen Zahlen.`,
            T`\(\tfrac{${not3}}{67} = ${tex(not3 / 67, 2)}\) – a little less than 50.5, because the multiples left out, \(3, \dots, 99\), average 51 and so sit slightly towards the large numbers.`) }
      ]
    },
    {
      id: 'wz3-i2',
      title: L('Der springende Ball', 'The bouncing ball'),
      difficulty: 2,
      tags: ['recursion'],
      prompt: L(`<p>Ein Ball fällt aus ${DROP} m Höhe auf den Boden und springt jedes Mal auf ${num(100 * BOUNCE)} % der vorherigen Höhe zurück – im Modell unendlich oft.</p><p>Welche Strecke legt er insgesamt zurück, nach unten und nach oben zusammen?</p>`,
        `<p>A ball falls from a height of ${DROP} m to the ground and each time bounces back to ${num(100 * BOUNCE)}% of its previous height – infinitely often, in the model.</p><p>What distance does it travel in total, down and up together?</p>`),
      answer: ballTotal,
      percentHint: false,
      unit: 'm',
      mistakes: [
        { value: DROP / (1 - BOUNCE), message: L(T`\(\tfrac{${DROP}}{1 - ${tex(BOUNCE)}}\) zählt jede Höhe nur einmal. Außer beim ersten Fall legt der Ball jede Höhe zweimal zurück: hoch und wieder runter.`, T`\(\tfrac{${DROP}}{1 - ${tex(BOUNCE)}}\) counts every height only once. Apart from the first fall the ball covers every height twice: up and down again.`) },
        { value: 2 * DROP / (1 - BOUNCE), message: L(`Du hast alles doppelt gezählt, auch den ersten Fall aus ${DROP} m. Den legt der Ball nur einmal zurück, nach unten.`, `You counted everything twice, including the first fall from ${DROP} m. The ball covers that only once, downwards.`) },
        { value: 2 * upSum, message: L(`Das sind nur die Sprünge nach dem ersten Aufprall. Der erste Fall aus ${DROP} m fehlt.`, `That is only the bounces after the first impact. The first fall from ${DROP} m is missing.`) }
      ],
      hints: [
        L(`Schreib die ersten Wegstücke auf: ${DROP} m nach unten, dann hoch und wieder runter, … Was fällt dir auf?`, `Write down the first pieces of the path: ${DROP} m down, then up and down again, … What do you notice?`),
        L('Nach dem ersten Fall kommt jede Sprunghöhe zweimal vor.', 'After the first fall every bounce height appears twice.'),
        L(T`Die Sprunghöhen \(6 + 3{,}6 + 2{,}16 + \dots\) bilden eine unendliche geometrische Reihe.`, T`The bounce heights \(6 + 3.6 + 2.16 + \dots\) form an infinite geometric series.`)
      ],
      steps: [
        L(`Erster Fall: ${DROP} m, nur nach unten.`, `First fall: ${DROP} m, downwards only.`),
        L(T`Sprunghöhen \(6, 3{,}6, 2{,}16, \dots\): geometrisch mit \(q = ${tex(BOUNCE)}\), Summe \(\tfrac{6}{1 - ${tex(BOUNCE)}} = ${tex(upSum)}\).`, T`Bounce heights \(6, 3.6, 2.16, \dots\): geometric with \(q = ${tex(BOUNCE)}\), sum \(\tfrac{6}{1 - ${tex(BOUNCE)}} = ${tex(upSum)}\).`),
        L(T`Jede Sprunghöhe zweimal: \(${DROP} + 2 \cdot ${tex(upSum)} = ${tex(ballTotal)}\) m.`, T`Every bounce height twice: \(${DROP} + 2 \cdot ${tex(upSum)} = ${tex(ballTotal)}\) m.`)
      ],
      solution: L(T`<p>Der Weg besteht aus dem ersten Fall und danach aus Paaren „hoch und wieder runter“:</p>\[${DROP} + 2 \cdot 6 + 2 \cdot 3{,}6 + 2 \cdot 2{,}16 + \dots\]<p>Die Sprunghöhen \(6, 3{,}6, 2{,}16, \dots\) bilden eine geometrische Reihe mit dem Faktor \(q = ${tex(BOUNCE)}\), die mit 6 beginnt:</p>\[\begin{aligned} 6 + 3{,}6 + 2{,}16 + \dots &= \frac{6}{1 - ${tex(BOUNCE)}} = ${tex(upSum)} \\ \text{Gesamtweg} &= ${DROP} + 2 \cdot ${tex(upSum)} = ${tex(ballTotal)} \text{ m}. \end{aligned}\]<p>Kontrolle auf einem zweiten Weg: Alle Wege nach unten zusammen sind \(\tfrac{${DROP}}{1 - ${tex(BOUNCE)}} = ${tex(DROP / (1 - BOUNCE))}\) m, alle nach oben sind ${num(100 * BOUNCE)} % davon, also ${num(upSum)} m – zusammen ${num(ballTotal)} m. Kontrolle an den Extremen: Springt der Ball gar nicht zurück (\(q = 0\)), sind es nur ${DROP} m; für \(q\) nahe 1 wird die Strecke beliebig lang.</p>`,
        T`<p>The path consists of the first fall and then of pairs “up and down again”:</p>\[${DROP} + 2 \cdot 6 + 2 \cdot 3.6 + 2 \cdot 2.16 + \dots\]<p>The bounce heights \(6, 3.6, 2.16, \dots\) form a geometric series with the factor \(q = ${tex(BOUNCE)}\), starting at 6:</p>\[\begin{aligned} 6 + 3.6 + 2.16 + \dots &= \frac{6}{1 - ${tex(BOUNCE)}} = ${tex(upSum)} \\ \text{total} &= ${DROP} + 2 \cdot ${tex(upSum)} = ${tex(ballTotal)} \text{ m}. \end{aligned}\]<p>Check a second way: all the downward paths together are \(\tfrac{${DROP}}{1 - ${tex(BOUNCE)}} = ${tex(DROP / (1 - BOUNCE))}\) m, all the upward ones are ${num(100 * BOUNCE)}% of that, so ${num(upSum)} m – together ${num(ballTotal)} m. Check at the extremes: if the ball does not bounce at all (\(q = 0\)), it is just ${DROP} m; for \(q\) close to 1 the distance becomes as long as you like.</p>`),
      followUps: [
        { q: L('Nach wie vielen Aufprallen springt der Ball zum ersten Mal weniger als 1 cm hoch?', 'After how many impacts does the ball bounce less than 1 cm high for the first time?'),
          a: L(T`Gesucht ist \(${DROP} \cdot ${tex(BOUNCE)}^k < 0{,}01\), also \(k > \tfrac{\ln 0{,}001}{\ln ${tex(BOUNCE)}} \approx ${tex(Math.log(0.001) / Math.log(BOUNCE), 2)}\): nach dem ${bounces1cm}. Aufprall. Unendlich viele Sprünge, aber schon bald winzige.`,
            T`You need \(${DROP} \cdot ${tex(BOUNCE)}^k < 0.01\), so \(k > \tfrac{\ln 0.001}{\ln ${tex(BOUNCE)}} \approx ${tex(Math.log(0.001) / Math.log(BOUNCE), 2)}\): after impact number ${bounces1cm}. Infinitely many bounces, but tiny ones soon.`) },
        { q: L('Bei welchem Rücksprung-Anteil wären es insgesamt 60 m?', 'At which bounce ratio would the total be 60 m?'),
          a: L(T`\(${DROP} + \tfrac{2 \cdot ${DROP}\,q}{1 - q} = 60\) ergibt \(20q = 50(1 - q)\), also \(q = \tfrac57 \approx ${tex(ratio60, 3)}\).`,
            T`\(${DROP} + \tfrac{2 \cdot ${DROP}\,q}{1 - q} = 60\) gives \(20q = 50(1 - q)\), so \(q = \tfrac57 \approx ${tex(ratio60, 3)}\).`) }
      ]
    },
    {
      id: 'wz3-i3',
      title: L('Eine Summe, die sich selbst aufhebt', 'A sum that cancels itself'),
      difficulty: 2,
      tags: ['calculus'],
      prompt: L(T`<p>Berechne ohne Taschenrechner</p>\[\frac{1}{1 \cdot 2} + \frac{1}{2 \cdot 3} + \frac{1}{3 \cdot 4} + \dots + \frac{1}{99 \cdot 100}.\]`,
        T`<p>Work out without a calculator</p>\[\frac{1}{1 \cdot 2} + \frac{1}{2 \cdot 3} + \frac{1}{3 \cdot 4} + \dots + \frac{1}{99 \cdot 100}.\]`),
      answer: tele,
      percentHint: false,
      answerText: m(T`\tfrac{99}{100} = ${tex(tele)}`),
      mistakes: [
        { value: 1, message: L(T`Das ist der Wert der unendlichen Summe. Hier hörst du bei \(\tfrac{1}{99 \cdot 100}\) auf, es fehlt also noch ein kleines Stück bis 1.`, T`That is the value of the infinite sum. Here you stop at \(\tfrac{1}{99 \cdot 100}\), so a small piece up to 1 is still missing.`) },
        { value: tele / 2, message: L(T`Die Zerlegung hat keinen Faktor ½: \(\tfrac1k - \tfrac1{k+1} = \tfrac{1}{k(k+1)}\) – prüfe es für k = 1.`, T`The split has no factor ½: \(\tfrac1k - \tfrac1{k+1} = \tfrac{1}{k(k+1)}\) – check it for k = 1.`) }
      ],
      hints: [
        L('Probiere kleine Fälle: Wie groß ist die Summe mit einem, zwei, drei Summanden? Siehst du ein Muster?', 'Try small cases: what is the sum with one, two, three terms? Do you see a pattern?'),
        L(T`Schreib einen Summanden als Differenz zweier einfacher Brüche: \(\tfrac{1}{k(k+1)} = \tfrac1k - \,?\)`, T`Write a term as the difference of two simple fractions: \(\tfrac{1}{k(k+1)} = \tfrac1k - \,?\)`),
        L('Schreib die Differenzen untereinander: Was bleibt übrig, wenn du sie addierst?', 'Write the differences one below the other: what is left when you add them up?')
      ],
      steps: [
        L(T`Kleine Fälle: \(\tfrac12, \tfrac23, \tfrac34\) – Vermutung \(\tfrac{n}{n+1}\).`, T`Small cases: \(\tfrac12, \tfrac23, \tfrac34\) – guess \(\tfrac{n}{n+1}\).`),
        L(T`Zerlegung: \(\tfrac{1}{k(k+1)} = \tfrac1k - \tfrac1{k+1}\) (auf den gemeinsamen Nenner bringen).`, T`Split: \(\tfrac{1}{k(k+1)} = \tfrac1k - \tfrac1{k+1}\) (bring it to a common denominator).`),
        L(T`Beim Addieren hebt sich jedes \(-\tfrac{1}{k+1}\) mit dem folgenden \(+\tfrac{1}{k+1}\) auf; übrig bleibt \(1 - \tfrac{1}{100} = ${tex(tele)}\).`, T`When you add, each \(-\tfrac{1}{k+1}\) cancels with the following \(+\tfrac{1}{k+1}\); what is left is \(1 - \tfrac{1}{100} = ${tex(tele)}\).`)
      ],
      solution: L(T`<p>Kleine Fälle zuerst: \(\tfrac12 = \tfrac12\), \(\tfrac12 + \tfrac16 = \tfrac23\), \(\tfrac23 + \tfrac1{12} = \tfrac34\). Das Muster \(\tfrac{n}{n+1}\) hat einen Grund. Jeder Summand ist eine Differenz:</p>\[\frac1k - \frac1{k+1} = \frac{(k+1) - k}{k(k+1)} = \frac{1}{k(k+1)}.\]<p>Untereinander geschrieben hebt sich fast alles auf (eine <em>Teleskopsumme</em>):</p>\[\begin{aligned} &\left(1 - \tfrac12\right) + \left(\tfrac12 - \tfrac13\right) + \dots + \left(\tfrac1{99} - \tfrac1{100}\right) \\ &\quad = 1 - \tfrac{1}{100} = ${tex(tele)}. \end{aligned}\]<p>Kontrolle: Das passt zu \(\tfrac{n}{n+1}\) mit \(n = 99\). Plausibel ist auch die Größe: Der erste Summand ist schon ½, die weiteren werden schnell klein, und die Summe bleibt unter 1.</p>`,
        T`<p>Small cases first: \(\tfrac12 = \tfrac12\), \(\tfrac12 + \tfrac16 = \tfrac23\), \(\tfrac23 + \tfrac1{12} = \tfrac34\). The pattern \(\tfrac{n}{n+1}\) has a reason. Every term is a difference:</p>\[\frac1k - \frac1{k+1} = \frac{(k+1) - k}{k(k+1)} = \frac{1}{k(k+1)}.\]<p>Written one below the other, almost everything cancels (a <em>telescoping sum</em>):</p>\[\begin{aligned} &\left(1 - \tfrac12\right) + \left(\tfrac12 - \tfrac13\right) + \dots + \left(\tfrac1{99} - \tfrac1{100}\right) \\ &\quad = 1 - \tfrac{1}{100} = ${tex(tele)}. \end{aligned}\]<p>Check: this matches \(\tfrac{n}{n+1}\) with \(n = 99\). The size makes sense too: the first term alone is ½, the others quickly get small, and the sum stays below 1.</p>`),
      followUps: [
        { q: L('Was ergibt die Summe, wenn sie unendlich weiterläuft?', 'What does the sum give if it goes on for ever?'),
          a: L(T`Nach \(n\) Summanden steht \(1 - \tfrac{1}{n+1}\), und das strebt gegen 1. Die unendliche Summe ist also genau 1.`, T`After \(n\) terms you have \(1 - \tfrac{1}{n+1}\), which tends to 1. So the infinite sum is exactly 1.`) },
        { q: L(T`Und \(\tfrac{1}{1 \cdot 3} + \tfrac{1}{2 \cdot 4} + \tfrac{1}{3 \cdot 5} + \dots\) (unendlich)?`, T`And \(\tfrac{1}{1 \cdot 3} + \tfrac{1}{2 \cdot 4} + \tfrac{1}{3 \cdot 5} + \dots\) (for ever)?`),
          a: L(T`\(\tfrac{1}{k(k+2)} = \tfrac12\left(\tfrac1k - \tfrac1{k+2}\right)\). Jetzt heben sich Brüche im Abstand zwei auf, und übrig bleiben die ersten beiden: \(\tfrac12\left(1 + \tfrac12\right) = ${tex(teleTwo)}\).`,
            T`\(\tfrac{1}{k(k+2)} = \tfrac12\left(\tfrac1k - \tfrac1{k+2}\right)\). Now fractions two apart cancel, and the first two survive: \(\tfrac12\left(1 + \tfrac12\right) = ${tex(teleTwo)}\).`) }
      ]
    },
    {
      id: 'wz3-i4',
      title: L('Ein Papier mit wachsenden Zahlungen', 'A security with growing payments'),
      difficulty: 3,
      tags: ['calculus', 'recursion'],
      prompt: L(T`<p>Ein Wertpapier zahlt am Ende von Jahr 1 einen Euro, am Ende von Jahr 2 zwei Euro, am Ende von Jahr 3 drei Euro und so weiter, für immer. Ein Euro in \(k\) Jahren ist dir heute \(${tex(DISC)}^k\) Euro wert.</p><p>Was ist das Papier heute wert?</p>`,
        T`<p>A security pays one euro at the end of year 1, two euros at the end of year 2, three euros at the end of year 3 and so on, for ever. One euro in \(k\) years is worth \(${tex(DISC)}^k\) euros to you today.</p><p>What is the security worth today?</p>`),
      answer: bond,
      percentHint: false,
      unit: '€',
      mistakes: [
        { value: flat, message: L(T`Das wäre ein Papier, das jedes Jahr einen Euro zahlt: \(\tfrac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)}\). Hier wachsen die Zahlungen.`, T`That would be a security paying one euro every year: \(\tfrac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)}\). Here the payments grow.`) },
        { value: 1 / Math.pow(1 - DISC, 2), message: L(T`Das ist \(\sum_{k \ge 0} (k+1)\,q^k = \tfrac{1}{(1-q)^2}\): Die Zahlungen beginnen dort ein Jahr zu früh. Die erste kommt erst am Ende von Jahr 1.`, T`That is \(\sum_{k \ge 0} (k+1)\,q^k = \tfrac{1}{(1-q)^2}\): there the payments start one year too early. The first one only comes at the end of year 1.`) },
        { value: 1 / (1 - DISC), message: L('Das gehört zu festen Zahlungen von einem Euro, beginnend heute. Hier wachsen die Zahlungen, und die erste kommt in einem Jahr.', 'That belongs to fixed payments of one euro starting today. Here the payments grow, and the first one comes in a year.') }
      ],
      hints: [
        L(T`Schreib den Wert als Summe: \(S = 1 \cdot ${tex(DISC)} + 2 \cdot ${tex(DISC)}^2 + 3 \cdot ${tex(DISC)}^3 + \dots\)`, T`Write the value as a sum: \(S = 1 \cdot ${tex(DISC)} + 2 \cdot ${tex(DISC)}^2 + 3 \cdot ${tex(DISC)}^3 + \dots\)`),
        L(T`Derselbe Trick wie bei der geometrischen Summe: Berechne \(S - ${tex(DISC)}\,S\) und schreib beide Summen versetzt untereinander.`, T`The same trick as for the geometric sum: compute \(S - ${tex(DISC)}\,S\) and write the two sums one below the other, shifted.`),
        L(T`In \(S - ${tex(DISC)}\,S\) bleibt eine gewöhnliche unendliche geometrische Reihe übrig.`, T`In \(S - ${tex(DISC)}\,S\) an ordinary infinite geometric series is left.`)
      ],
      steps: [
        L(T`Wert: \(S = \sum_{k \ge 1} k \cdot ${tex(DISC)}^k\).`, T`Value: \(S = \sum_{k \ge 1} k \cdot ${tex(DISC)}^k\).`),
        L(T`Verschieben: \(S - ${tex(DISC)}\,S = ${tex(DISC)} + ${tex(DISC)}^2 + ${tex(DISC)}^3 + \dots = \tfrac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)}\).`, T`Shift: \(S - ${tex(DISC)}\,S = ${tex(DISC)} + ${tex(DISC)}^2 + ${tex(DISC)}^3 + \dots = \tfrac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)}\).`),
        L(T`\(${tex(1 - DISC)}\,S = ${tex(flat)}\), also \(S = ${tex(bond)}\) €.`, T`\(${tex(1 - DISC)}\,S = ${tex(flat)}\), so \(S = ${tex(bond)}\) euros.`)
      ],
      solution: L(T`<p>Der Wert heute ist die Summe der heutigen Werte aller Zahlungen:</p>\[S = 1 \cdot ${tex(DISC)} + 2 \cdot ${tex(DISC)}^2 + 3 \cdot ${tex(DISC)}^3 + \dots\]<p>Wie bei der geometrischen Summe hilft Verschieben. Mit \(${tex(DISC)}\) malgenommen ist</p>\[${tex(DISC)}\,S = 1 \cdot ${tex(DISC)}^2 + 2 \cdot ${tex(DISC)}^3 + \dots\]<p>Zieht man das ab, bleibt zu jeder Potenz genau ein Exemplar übrig:</p>\[\begin{aligned} S - ${tex(DISC)}\,S &= ${tex(DISC)} + ${tex(DISC)}^2 + ${tex(DISC)}^3 + \dots \\ ${tex(1 - DISC)}\,S &= \frac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)} \\ S &= ${tex(bond)}. \end{aligned}\]<p>Allgemein ist \(\sum_{k \ge 1} k q^k = \tfrac{q}{(1-q)^2}\). Kontrolle: Die Summe konvergiert, weil \(${tex(DISC)}^k\) schneller fällt, als \(k\) wächst (Exponentialfunktionen schlagen Potenzen, Werkzeuge 1). Die ersten zehn Jahre sind nur rund ${eur(bondTen)} wert – der Großteil des Werts steckt in den späten, großen Zahlungen.</p>`,
        T`<p>The value today is the sum of today’s values of all the payments:</p>\[S = 1 \cdot ${tex(DISC)} + 2 \cdot ${tex(DISC)}^2 + 3 \cdot ${tex(DISC)}^3 + \dots\]<p>As with the geometric sum, shifting helps. Multiplied by \(${tex(DISC)}\):</p>\[${tex(DISC)}\,S = 1 \cdot ${tex(DISC)}^2 + 2 \cdot ${tex(DISC)}^3 + \dots\]<p>Subtracting leaves exactly one copy of each power:</p>\[\begin{aligned} S - ${tex(DISC)}\,S &= ${tex(DISC)} + ${tex(DISC)}^2 + ${tex(DISC)}^3 + \dots \\ ${tex(1 - DISC)}\,S &= \frac{${tex(DISC)}}{1 - ${tex(DISC)}} = ${tex(flat)} \\ S &= ${tex(bond)}. \end{aligned}\]<p>In general \(\sum_{k \ge 1} k q^k = \tfrac{q}{(1-q)^2}\). Check: the sum converges because \(${tex(DISC)}^k\) falls faster than \(k\) grows (exponentials beat powers, Toolkit 1). The first ten years are worth only about ${eur(bondTen)} – most of the value sits in the late, large payments.</p>`),
      followUps: [
        { q: L(T`Was ist das Papier wert, wenn ein Euro in \(k\) Jahren heute \(0{,}95^k\) Euro wert ist?`, T`What is the security worth if one euro in \(k\) years is worth \(0.95^k\) euros today?`),
          a: L(T`\(\tfrac{0{,}95}{0{,}05^2} = ${tex(bond95)}\) € – mehr als viermal so viel. Bei wachsenden Zahlungen reagiert der Wert sehr stark auf den Abzinsungsfaktor.`,
            T`\(\tfrac{0.95}{0.05^2} = ${tex(bond95)}\) euros – more than four times as much. With growing payments the value reacts very strongly to the discount factor.`) },
        { q: L(T`Dasselbe Verschieben für die Reihe von e: Was ergibt \(\tfrac{1}{1!} + \tfrac{2}{2!} + \tfrac{3}{3!} + \dots\)?`, T`The same shifting for the series of e: what is \(\tfrac{1}{1!} + \tfrac{2}{2!} + \tfrac{3}{3!} + \dots\)?`),
          a: L(T`Es ist \(\tfrac{k}{k!} = \tfrac{1}{(k-1)!}\). Mit \(j = k - 1\) wird daraus \(\sum_{j \ge 0} \tfrac{1}{j!} = e \approx ${tex(Math.E, 3)}\).`,
            T`You have \(\tfrac{k}{k!} = \tfrac{1}{(k-1)!}\). With \(j = k - 1\) this becomes \(\sum_{j \ge 0} \tfrac{1}{j!} = e \approx ${tex(Math.E, 3)}\).`) }
      ]
    }
  ]);

  // ---------- Level 4: Ableitungen ----------

  // Fills per minute 20 − 4δ, fee 0.5 cents per fill: G(δ) = (δ − fee)(20 − 4δ).
  const FA = 20;
  const FB = 4;
  const FEE = 0.5;
  const profitAt = (d) => (d - FEE) * (FA - FB * d);
  const dBest = (FA + FB * FEE) / (2 * FB);                            // 2.75
  const dNoFee = FA / (2 * FB);                                        // 2.5
  const KAPPA = 0.4;
  const dExp = FEE + 1 / KAPPA;                                        // 3: exponential fills pass the whole fee on

  // Splitting an order: C(n) = 2n + 800/n.
  const FIX = 2;
  const IMPACT = 800;
  const costOf = (n, fix) => fix * n + IMPACT / n;
  const nBest = Math.sqrt(IMPACT / FIX);                               // 20
  const nBest4 = [Math.floor(Math.sqrt(IMPACT / 4)), Math.ceil(Math.sqrt(IMPACT / 4))]
    .reduce((a, b) => (costOf(b, 4) < costOf(a, 4) ? b : a));          // 14

  // 100 bets at even money, 60 won and 40 lost: final capital (1 + f)^60 (1 − f)^40.
  const WINS = 60;
  const LOSSES = 40;
  const growth = (f) => Math.pow(1 + f, WINS) * Math.pow(1 - f, LOSSES);
  const fBest = (WINS - LOSSES) / (WINS + LOSSES);                     // 0.2
  const fTwoToOne = (2 * 40 - 60) / (2 * 100);                         // 2:1 payout, 40 wins: 0.1

  register(4, [
    {
      id: 'wz4-i1',
      title: L('Wie viel der Gebühr gibst du weiter?', 'How much of the fee do you pass on?'),
      difficulty: 1,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Du quotierst \(\delta\) Cent vom Mittelkurs entfernt. Im Modell bekommst du dann \(${FA} - ${FB}\delta\) Fills pro Minute (für \(0 \le \delta \le ${FA / FB}\)) und verdienst pro Fill \(\delta\) Cent – abzüglich einer Börsengebühr von \(${tex(FEE)}\) Cent pro Fill.</p><p>Bei welchem Abstand \(\delta\) ist dein Gewinn pro Minute am größten?</p>`,
        T`<p>You quote \(\delta\) cents away from the mid-price. In the model you then get \(${FA} - ${FB}\delta\) fills per minute (for \(0 \le \delta \le ${FA / FB}\)) and earn \(\delta\) cents per fill – minus an exchange fee of \(${tex(FEE)}\) cents per fill.</p><p>At which distance \(\delta\) is your profit per minute largest?</p>`),
      answer: dBest,
      percentHint: false,
      unit: L('Cent', 'cents'),
      mistakes: [
        { value: dNoFee, message: L('Das ist das Optimum ohne Gebühr. Die Gebühr verschiebt es.', 'That is the optimum without the fee. The fee shifts it.') },
        { value: dNoFee + FEE, message: L('Die Gebühr wird nicht voll weitergegeben: Jeder weitere Cent Abstand kostet dich auch Fills. Leite den Gewinn mit Gebühr ab.', 'The fee is not passed on in full: every further cent of distance also costs you fills. Differentiate the profit including the fee.') }
      ],
      hints: [
        L('Gewinn pro Minute = (Verdienst pro Fill) · (Fills pro Minute). Schreib das als Funktion von δ.', 'Profit per minute = (earnings per fill) · (fills per minute). Write that as a function of δ.'),
        L('Multipliziere aus: Dann ist es ein Polynom, das du mit der Potenzregel ableiten kannst.', 'Multiply out: then it is a polynomial you can differentiate with the power rule.'),
        L(T`Wo ist der Gewinn null? Eine nach unten offene Parabel hat ihren Gipfel genau in der Mitte zwischen ihren Nullstellen.`, T`Where is the profit zero? A parabola that opens downwards has its peak exactly halfway between its zeros.`)
      ],
      steps: [
        L(T`\(G(\delta) = (\delta - ${tex(FEE)})(${FA} - ${FB}\delta) = -${FB}\delta^2 + ${tex(FA + FB * FEE)}\delta - ${tex(FA * FEE)}\).`, T`\(G(\delta) = (\delta - ${tex(FEE)})(${FA} - ${FB}\delta) = -${FB}\delta^2 + ${tex(FA + FB * FEE)}\delta - ${tex(FA * FEE)}\).`),
        L(T`\(G'(\delta) = -${2 * FB}\delta + ${tex(FA + FB * FEE)} = 0 \Rightarrow \delta = ${tex(dBest)}\) Cent.`, T`\(G'(\delta) = -${2 * FB}\delta + ${tex(FA + FB * FEE)} = 0 \Rightarrow \delta = ${tex(dBest)}\) cents.`),
        L(T`\(G'\) wechselt von + nach −: Maximum mit \(G(${tex(dBest)}) = ${tex(dBest - FEE)} \cdot ${tex(FA - FB * dBest)} = ${tex(profitAt(dBest))}\) Cent pro Minute.`, T`\(G'\) changes from + to −: a maximum with \(G(${tex(dBest)}) = ${tex(dBest - FEE)} \cdot ${tex(FA - FB * dBest)} = ${tex(profitAt(dBest))}\) cents per minute.`),
        L(T`Ohne Gebühr wäre \(\delta = ${tex(dNoFee)}\): Von ${num(FEE)} Cent Gebühr gibst du nur die Hälfte an die Kunden weiter.`, T`Without the fee \(\delta = ${tex(dNoFee)}\): of the ${num(FEE)} cent fee you pass only half on to customers.`)
      ],
      solution: L(T`<p>Gewinn pro Minute ist Verdienst pro Fill mal Zahl der Fills:</p>\[\begin{aligned} G(\delta) &= (\delta - ${tex(FEE)})(${FA} - ${FB}\delta) \\ &= -${FB}\delta^2 + ${tex(FA + FB * FEE)}\delta - ${tex(FA * FEE)} \\ G'(\delta) &= -${2 * FB}\delta + ${tex(FA + FB * FEE)}. \end{aligned}\]<p>\(G'(\delta) = 0\) ergibt \(\delta = \tfrac{${tex(FA + FB * FEE)}}{${2 * FB}} = ${tex(dBest)}\) Cent. Links davon ist \(G'\) positiv, rechts negativ: ein Maximum, mit \(G(${tex(dBest)}) = ${tex(profitAt(dBest))}\) Cent pro Minute.</p><p>Kontrolle ohne Ableitung: Der Gewinn ist null bei \(\delta = ${tex(FEE)}\) (die Marge deckt nur die Gebühr) und bei \(\delta = ${FA / FB}\) (keine Fills mehr). Die Parabel hat ihren Gipfel genau dazwischen, bei \(\tfrac{${tex(FEE)} + ${FA / FB}}{2} = ${tex(dBest)}\). Ohne Gebühr läge er bei \(${tex(dNoFee)}\): Die Gebühr von ${num(FEE)} Cent verschiebt die Quote nur um ${num(dBest - dNoFee, 2)} Cent – die andere Hälfte trägst du selbst, weil ein weiterer Abstand Fills kostet.</p>`,
        T`<p>Profit per minute is earnings per fill times the number of fills:</p>\[\begin{aligned} G(\delta) &= (\delta - ${tex(FEE)})(${FA} - ${FB}\delta) \\ &= -${FB}\delta^2 + ${tex(FA + FB * FEE)}\delta - ${tex(FA * FEE)} \\ G'(\delta) &= -${2 * FB}\delta + ${tex(FA + FB * FEE)}. \end{aligned}\]<p>\(G'(\delta) = 0\) gives \(\delta = \tfrac{${tex(FA + FB * FEE)}}{${2 * FB}} = ${tex(dBest)}\) cents. To the left \(G'\) is positive, to the right negative: a maximum, with \(G(${tex(dBest)}) = ${tex(profitAt(dBest))}\) cents per minute.</p><p>Check without derivatives: the profit is zero at \(\delta = ${tex(FEE)}\) (the margin only covers the fee) and at \(\delta = ${FA / FB}\) (no fills left). The parabola peaks exactly in between, at \(\tfrac{${tex(FEE)} + ${FA / FB}}{2} = ${tex(dBest)}\). Without the fee the peak would be at \(${tex(dNoFee)}\): the ${num(FEE)} cent fee moves the quote by only ${num(dBest - dNoFee, 2)} cents – you bear the other half yourself, because more distance costs fills.</p>`),
      followUps: [
        { q: L('Allgemein: Die Gebühr ist c Cent. Wo liegt das Optimum?', 'In general: the fee is c cents. Where is the optimum?'),
          a: L(T`Nullstellen bei \(c\) und ${FA / FB}, Gipfel in der Mitte: \(\delta^* = \tfrac{${FA / FB} + c}{2}\). Jeder Cent Gebühr verschiebt die Quote um einen halben Cent.`, T`Zeros at \(c\) and ${FA / FB}, peak in the middle: \(\delta^* = \tfrac{${FA / FB} + c}{2}\). Every cent of fee moves the quote by half a cent.`) },
        { q: L(T`Und wenn die Fills exponentiell abnehmen, \(10\,e^{-${tex(KAPPA)}\delta}\) pro Minute?`, T`And if the fills fall off exponentially, \(10\,e^{-${tex(KAPPA)}\delta}\) per minute?`),
          a: L(T`\(G = 10(\delta - ${tex(FEE)})e^{-${tex(KAPPA)}\delta}\). Logarithmieren: \(\ln G = \ln 10 + \ln(\delta - ${tex(FEE)}) - ${tex(KAPPA)}\delta\), abgeleitet \(\tfrac{1}{\delta - ${tex(FEE)}} = ${tex(KAPPA)}\), also \(\delta = ${tex(FEE)} + \tfrac{1}{${tex(KAPPA)}} = ${tex(dExp)}\). Hier wird die Gebühr voll weitergegeben – wie stark, hängt von der Form der Fill-Kurve ab.`,
            T`\(G = 10(\delta - ${tex(FEE)})e^{-${tex(KAPPA)}\delta}\). Take logs: \(\ln G = \ln 10 + \ln(\delta - ${tex(FEE)}) - ${tex(KAPPA)}\delta\); differentiating gives \(\tfrac{1}{\delta - ${tex(FEE)}} = ${tex(KAPPA)}\), so \(\delta = ${tex(FEE)} + \tfrac{1}{${tex(KAPPA)}} = ${tex(dExp)}\). Here the fee is passed on in full – how much is passed on depends on the shape of the fill curve.`) }
      ]
    },
    {
      id: 'wz4-i2',
      title: L('Eine große Order aufteilen', 'Splitting a large order'),
      difficulty: 2,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Du sollst eine große Order ausführen und teilst sie in \(n\) gleich große Teilorders. Jede Teilorder kostet ${FIX} € Gebühr. Der Einfluss auf den Kurs kostet insgesamt \(\tfrac{${IMPACT}}{n}\) € – je kleiner die Stücke, desto weniger bewegst du den Kurs.</p><p>In wie viele Teilorders solltest du aufteilen, damit die Gesamtkosten am kleinsten sind?</p>`,
        T`<p>You have to execute a large order and split it into \(n\) child orders of equal size. Each child order costs a fee of €${FIX}. The impact on the price costs \(\tfrac{${IMPACT}}{n}\) euros in total – the smaller the pieces, the less you move the price.</p><p>Into how many child orders should you split it so that the total cost is smallest?</p>`),
      answer: nBest,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Teilorders', 'child orders'),
      mistakes: [
        { value: IMPACT / FIX, message: L(T`Die Ableitung von \(\tfrac{${IMPACT}}{n}\) ist nicht \(\tfrac{${IMPACT}}{n}\), sondern \(-\tfrac{${IMPACT}}{n^2}\): Schreib den Bruch als \(${IMPACT}\,n^{-1}\).`, T`The derivative of \(\tfrac{${IMPACT}}{n}\) is not \(\tfrac{${IMPACT}}{n}\) but \(-\tfrac{${IMPACT}}{n^2}\): write the fraction as \(${IMPACT}\,n^{-1}\).`) },
        { value: Math.sqrt(IMPACT), message: L(`Du hast mit 1 € statt ${FIX} € Gebühr pro Teilorder gerechnet.`, `You used a fee of €1 instead of €${FIX} per child order.`) }
      ],
      hints: [
        L(T`Schreib die Gesamtkosten \(C(n)\) auf und tu so, als dürfte \(n\) jede positive Zahl sein.`, T`Write down the total cost \(C(n)\) and pretend that \(n\) may be any positive number.`),
        L(T`\(\tfrac{${IMPACT}}{n} = ${IMPACT}\,n^{-1}\) – die Potenzregel gilt auch für negative Exponenten.`, T`\(\tfrac{${IMPACT}}{n} = ${IMPACT}\,n^{-1}\) – the power rule also works for negative exponents.`),
        L('Prüfe am Ende die ganzen Zahlen neben deinem Ergebnis – und vergleiche die beiden Kostenteile im Optimum.', 'At the end check the whole numbers next to your result – and compare the two parts of the cost at the optimum.')
      ],
      steps: [
        L(T`\(C(n) = ${FIX}n + ${IMPACT}\,n^{-1}\).`, T`\(C(n) = ${FIX}n + ${IMPACT}\,n^{-1}\).`),
        L(T`\(C'(n) = ${FIX} - \tfrac{${IMPACT}}{n^2} = 0 \Rightarrow n^2 = ${IMPACT / FIX} \Rightarrow n = ${nBest}\).`, T`\(C'(n) = ${FIX} - \tfrac{${IMPACT}}{n^2} = 0 \Rightarrow n^2 = ${IMPACT / FIX} \Rightarrow n = ${nBest}\).`),
        L(T`Minimum: \(C'\) wechselt von − nach +; \(C(${nBest}) = ${FIX * nBest} + ${IMPACT / nBest} = ${costOf(nBest, FIX)}\) €.`, T`Minimum: \(C'\) changes from − to +; \(C(${nBest}) = ${FIX * nBest} + ${IMPACT / nBest} = ${costOf(nBest, FIX)}\) euros.`),
        L('Im Optimum sind Gebühren und Kurseinfluss gleich groß.', 'At the optimum the fees and the price impact are equal.')
      ],
      solution: L(T`<p>Die Gesamtkosten sind</p>\[C(n) = ${FIX}n + \frac{${IMPACT}}{n} = ${FIX}n + ${IMPACT}\,n^{-1}.\]<p>Mehr Teilorders kosten mehr Gebühren, aber weniger Kurseinfluss. Wir behandeln \(n\) zunächst wie eine beliebige positive Zahl und leiten ab:</p>\[\begin{aligned} C'(n) &= ${FIX} - \frac{${IMPACT}}{n^2} = 0 \\ n^2 &= ${IMPACT / FIX}, \quad n = ${nBest}. \end{aligned}\]<p>Für kleinere \(n\) ist \(C'\) negativ (z. B. \(C'(10) = ${FIX - IMPACT / 100}\)), für größere positiv: ein Minimum. Die Kosten sind \(C(${nBest}) = ${FIX * nBest} + ${IMPACT / nBest} = ${costOf(nBest, FIX)}\) €. Die Nachbarn sind teurer: \(C(${nBest - 1}) \approx ${tex(costOf(nBest - 1, FIX), 3)}\) und \(C(${nBest + 1}) \approx ${tex(costOf(nBest + 1, FIX), 3)}\).</p><p>Merkenswert: Im Optimum sind beide Kostenteile gleich groß (je ${FIX * nBest} €). Das ist kein Zufall, denn \(C'(n) = 0\) heißt \(${FIX} = \tfrac{${IMPACT}}{n^2}\), also \(${FIX}n = \tfrac{${IMPACT}}{n}\).</p>`,
        T`<p>The total cost is</p>\[C(n) = ${FIX}n + \frac{${IMPACT}}{n} = ${FIX}n + ${IMPACT}\,n^{-1}.\]<p>More child orders cost more fees but less price impact. Treat \(n\) for now as any positive number and differentiate:</p>\[\begin{aligned} C'(n) &= ${FIX} - \frac{${IMPACT}}{n^2} = 0 \\ n^2 &= ${IMPACT / FIX}, \quad n = ${nBest}. \end{aligned}\]<p>For smaller \(n\), \(C'\) is negative (e.g. \(C'(10) = ${FIX - IMPACT / 100}\)), for larger \(n\) positive: a minimum. The cost is \(C(${nBest}) = ${FIX * nBest} + ${IMPACT / nBest} = ${costOf(nBest, FIX)}\) euros. The neighbours are dearer: \(C(${nBest - 1}) \approx ${tex(costOf(nBest - 1, FIX), 3)}\) and \(C(${nBest + 1}) \approx ${tex(costOf(nBest + 1, FIX), 3)}\).</p><p>Worth remembering: at the optimum both parts of the cost are equal (€${FIX * nBest} each). That is no coincidence, since \(C'(n) = 0\) means \(${FIX} = \tfrac{${IMPACT}}{n^2}\), that is \(${FIX}n = \tfrac{${IMPACT}}{n}\).</p>`),
      followUps: [
        { q: L('Die Gebühr verdoppelt sich auf 4 € pro Teilorder. Wie viele Teilorders jetzt, und was kostet es?', 'The fee doubles to €4 per child order. How many child orders now, and what does it cost?'),
          a: L(T`\(n = \sqrt{${IMPACT / 4}} \approx ${tex(Math.sqrt(IMPACT / 4), 2)}\); ganzzahlig ist ${nBest4} am günstigsten (\(C(14) \approx ${tex(costOf(14, 4), 2)}\), \(C(15) \approx ${tex(costOf(15, 4), 2)}\)). Die Kosten steigen von ${costOf(nBest, FIX)} € auf rund ${num(costOf(nBest4, 4), 0)} € – um den Faktor \(\sqrt2\), nicht 2.`,
            T`\(n = \sqrt{${IMPACT / 4}} \approx ${tex(Math.sqrt(IMPACT / 4), 2)}\); among whole numbers ${nBest4} is cheapest (\(C(14) \approx ${tex(costOf(14, 4), 2)}\), \(C(15) \approx ${tex(costOf(15, 4), 2)}\)). The cost rises from €${costOf(nBest, FIX)} to about €${num(costOf(nBest4, 4), 0)} – by a factor of \(\sqrt2\), not 2.`) },
        { q: L(T`Allgemein: \(C(n) = a\,n + \tfrac{b}{n}\). Wo liegt das Optimum, und was kostet es?`, T`In general: \(C(n) = a\,n + \tfrac{b}{n}\). Where is the optimum, and what does it cost?`),
          a: L(T`\(C'(n) = a - \tfrac{b}{n^2} = 0\) ergibt \(n = \sqrt{b/a}\) und \(C = 2\sqrt{ab}\). Die Kosten wachsen also nur mit der Wurzel aus Gebühr und Kurseinfluss.`, T`\(C'(n) = a - \tfrac{b}{n^2} = 0\) gives \(n = \sqrt{b/a}\) and \(C = 2\sqrt{ab}\). So the cost grows only with the square root of the fee and the impact.`) }
      ]
    },
    {
      id: 'wz4-i3',
      title: L('Wie viel setzen?', 'How much to bet?'),
      difficulty: 2,
      tags: ['calculus'],
      prompt: L(T`<p>Du spielst ${WINS + LOSSES} Runden einer Wette mit Quote 1:1: In jeder Runde setzt du den Anteil \(f\) deines <em>aktuellen</em> Kapitals. Gewinnst du, bekommst du den Einsatz dazu, verlierst du, ist er weg. Du weißt vorher, dass du genau ${WINS} Runden gewinnst und ${LOSSES} verlierst – nur nicht, in welcher Reihenfolge.</p><p>Welcher Anteil \(f\) macht dein Endkapital am größten?</p>`,
        T`<p>You play ${WINS + LOSSES} rounds of a bet at even money: in every round you stake the fraction \(f\) of your <em>current</em> capital. If you win, you gain the stake; if you lose, it is gone. You know in advance that you will win exactly ${WINS} rounds and lose ${LOSSES} – just not in which order.</p><p>Which fraction \(f\) makes your final capital largest?</p>`),
      answer: fBest,
      answerText: L(T`\(f = ${tex(fBest)}\), also 20 % des Kapitals`, T`\(f = ${tex(fBest)}\), that is 20% of the capital`),
      mistakes: [
        { value: WINS / (WINS + LOSSES), message: L(T`Das ist die Gewinnquote. Mit \(f = ${tex(WINS / (WINS + LOSSES))}\) bleibt nur das \(${tex(growth(0.6), 4)}\)-fache übrig: Die Verluste fressen fast alles auf.`, T`That is the share of wins. With \(f = ${tex(WINS / (WINS + LOSSES))}\) only \(${tex(growth(0.6), 4)}\) times the capital is left: the losses eat up almost everything.`) },
        { value: 1, message: L('Alles setzen heißt: Der erste Verlust vernichtet das ganze Kapital.', 'Staking everything means the first loss wipes out the whole capital.') }
      ],
      hints: [
        L('Spielt die Reihenfolge der Gewinne und Verluste für das Endkapital eine Rolle?', 'Does the order of wins and losses matter for the final capital?'),
        L(T`Endkapital \(= K_0 (1+f)^{${WINS}} (1-f)^{${LOSSES}}\). Ein Produkt maximierst du am bequemsten über seinen Logarithmus.`, T`Final capital \(= K_0 (1+f)^{${WINS}} (1-f)^{${LOSSES}}\). A product is most easily maximised through its logarithm.`),
        L(T`Leite \(${WINS}\ln(1+f) + ${LOSSES}\ln(1-f)\) nach \(f\) ab – Kettenregel für \(\ln(1-f)\).`, T`Differentiate \(${WINS}\ln(1+f) + ${LOSSES}\ln(1-f)\) with respect to \(f\) – chain rule for \(\ln(1-f)\).`)
      ],
      steps: [
        L(T`Endkapital \(K_0 (1+f)^{${WINS}}(1-f)^{${LOSSES}}\), unabhängig von der Reihenfolge.`, T`Final capital \(K_0 (1+f)^{${WINS}}(1-f)^{${LOSSES}}\), whatever the order.`),
        L(T`Logarithmus: \(g(f) = ${WINS}\ln(1+f) + ${LOSSES}\ln(1-f)\).`, T`Logarithm: \(g(f) = ${WINS}\ln(1+f) + ${LOSSES}\ln(1-f)\).`),
        L(T`\(g'(f) = \tfrac{${WINS}}{1+f} - \tfrac{${LOSSES}}{1-f} = 0 \Rightarrow ${WINS}(1-f) = ${LOSSES}(1+f) \Rightarrow f = ${tex(fBest)}\).`, T`\(g'(f) = \tfrac{${WINS}}{1+f} - \tfrac{${LOSSES}}{1-f} = 0 \Rightarrow ${WINS}(1-f) = ${LOSSES}(1+f) \Rightarrow f = ${tex(fBest)}\).`),
        L(T`Mit \(f = ${tex(fBest)}\) wächst das Kapital auf das \(${tex(growth(fBest), 2)}\)-fache; mit \(f = 0{,}4\) schrumpft es auf das \(${tex(growth(0.4), 2)}\)-fache.`, T`With \(f = ${tex(fBest)}\) the capital grows to \(${tex(growth(fBest), 2)}\) times; with \(f = 0.4\) it shrinks to \(${tex(growth(0.4), 2)}\) times.`)
      ],
      solution: L(T`<p>Jede gewonnene Runde multipliziert das Kapital mit \(1 + f\), jede verlorene mit \(1 - f\). Die Reihenfolge ist beim Malnehmen egal:</p>\[K = K_0\,(1+f)^{${WINS}}\,(1-f)^{${LOSSES}}.\]<p>Der Logarithmus ist wachsend, also hat \(\ln K\) sein Maximum an derselben Stelle:</p>\[\begin{aligned} g(f) &= ${WINS}\ln(1+f) + ${LOSSES}\ln(1-f) \\ g'(f) &= \frac{${WINS}}{1+f} - \frac{${LOSSES}}{1-f} = 0 \\ ${WINS}(1 - f) &= ${LOSSES}(1 + f) \\ f &= \tfrac{${WINS - LOSSES}}{${WINS + LOSSES}} = ${tex(fBest)}. \end{aligned}\]<p>\(g'\) ist links davon positiv und rechts negativ: ein Maximum. Das ist die <em>Kelly-Regel</em>: Bei Quote 1:1 setzt man den Vorsprung, Gewinnquote minus Verlustquote, \(0{,}6 - 0{,}4 = ${tex(fBest)}\).</p><p>Kontrolle mit Zahlen – das Endkapital als Vielfaches des Starts: \(f = 0{,}1\): \(${tex(growth(0.1), 1)}\); \(f = ${tex(fBest)}\): \(${tex(growth(fBest), 1)}\); \(f = 0{,}3\): \(${tex(growth(0.3), 1)}\); \(f = 0{,}4\): \(${tex(growth(0.4), 2)}\). An den Rändern: \(f = 0\) lässt alles, wie es ist, \(f = 1\) endet im Ruin.</p>`,
        T`<p>Every round won multiplies the capital by \(1 + f\), every round lost by \(1 - f\). When multiplying, the order does not matter:</p>\[K = K_0\,(1+f)^{${WINS}}\,(1-f)^{${LOSSES}}.\]<p>The logarithm is increasing, so \(\ln K\) has its maximum at the same place:</p>\[\begin{aligned} g(f) &= ${WINS}\ln(1+f) + ${LOSSES}\ln(1-f) \\ g'(f) &= \frac{${WINS}}{1+f} - \frac{${LOSSES}}{1-f} = 0 \\ ${WINS}(1 - f) &= ${LOSSES}(1 + f) \\ f &= \tfrac{${WINS - LOSSES}}{${WINS + LOSSES}} = ${tex(fBest)}. \end{aligned}\]<p>\(g'\) is positive to the left and negative to the right: a maximum. This is the <em>Kelly rule</em>: at even money you stake your edge, the share of wins minus the share of losses, \(0.6 - 0.4 = ${tex(fBest)}\).</p><p>Check with numbers – the final capital as a multiple of the start: \(f = 0.1\): \(${tex(growth(0.1), 1)}\); \(f = ${tex(fBest)}\): \(${tex(growth(fBest), 1)}\); \(f = 0.3\): \(${tex(growth(0.3), 1)}\); \(f = 0.4\): \(${tex(growth(0.4), 2)}\). At the edges: \(f = 0\) leaves everything as it is, \(f = 1\) ends in ruin.</p>`),
      followUps: [
        { q: L('Jetzt zahlt ein Gewinn das Doppelte des Einsatzes (Quote 2:1), und du gewinnst 40 von 100 Runden. Welches f?', 'Now a win pays twice the stake (odds of 2 to 1), and you win 40 of 100 rounds. Which f?'),
          a: L(T`\(K = K_0 (1 + 2f)^{40}(1-f)^{60}\). Ableiten: \(\tfrac{80}{1+2f} = \tfrac{60}{1-f}\), also \(80 - 80f = 60 + 120f\) und \(f = ${tex(fTwoToOne)}\). Allgemein: \(f = p - \tfrac{1-p}{b}\) bei Quote b:1 und Gewinnquote p.`,
            T`\(K = K_0 (1 + 2f)^{40}(1-f)^{60}\). Differentiate: \(\tfrac{80}{1+2f} = \tfrac{60}{1-f}\), so \(80 - 80f = 60 + 120f\) and \(f = ${tex(fTwoToOne)}\). In general: \(f = p - \tfrac{1-p}{b}\) at odds of b to 1 and a share of wins p.`) },
        { q: L('Was passiert, wenn du doppelt so viel setzt wie optimal?', 'What happens if you stake twice the optimum?'),
          a: L(T`Mit \(f = 0{,}4\) endest du beim \(${tex(growth(0.4), 2)}\)-fachen – trotz des Vorsprungs ein Verlust. Unterhalb des Optimums verschenkt man nur etwas Wachstum, oberhalb wird es schnell gefährlich.`,
            T`With \(f = 0.4\) you end at \(${tex(growth(0.4), 2)}\) times your capital – a loss despite the edge. Below the optimum you only give up some growth; above it things get dangerous fast.`) }
      ]
    },
    {
      id: 'wz4-i4',
      title: L('e hoch π oder π hoch e?', 'e to the π or π to the e?'),
      difficulty: 3,
      tags: ['calculus'],
      type: 'choice',
      prompt: L(T`<p>Welche Zahl ist größer: \(e^\pi\) oder \(\pi^e\)? Begründe es ohne Taschenrechner. Du darfst \(e \approx 2{,}718\) und \(\pi \approx 3{,}142\) benutzen, aber keine Potenzen dieser Zahlen ausrechnen.</p>`,
        T`<p>Which number is larger: \(e^\pi\) or \(\pi^e\)? Argue without a calculator. You may use \(e \approx 2.718\) and \(\pi \approx 3.142\), but you may not evaluate powers of these numbers.</p>`),
      options: [
        { value: 'pie', label: L(T`\(\pi^e\) ist größer.`, T`\(\pi^e\) is larger.`),
          why: L(T`Die größere Basis allein entscheidet nicht. Aus \(e^x > 1 + x\) mit \(x = \tfrac{\pi}{e} - 1\) folgt \(e^{\pi/e} > \pi\), also \(e^\pi > \pi^e\).`, T`The larger base alone does not decide it. From \(e^x > 1 + x\) with \(x = \tfrac{\pi}{e} - 1\) you get \(e^{\pi/e} > \pi\), so \(e^\pi > \pi^e\).`) },
        { value: 'epi', label: L(T`\(e^\pi\) ist größer.`, T`\(e^\pi\) is larger.`) },
        { value: 'equal', label: L('Beide sind gleich.', 'They are equal.'),
          why: L(T`Dann müsste \(e^{\pi/e} = \pi\) gelten, also \(e^x = 1 + x\) mit \(x = \tfrac{\pi}{e} - 1 \ne 0\). Gleichheit gibt es dort aber nur bei \(x = 0\).`, T`Then \(e^{\pi/e} = \pi\) would hold, so \(e^x = 1 + x\) with \(x = \tfrac{\pi}{e} - 1 \ne 0\). But equality holds there only at \(x = 0\).`) }
      ],
      answer: 'epi',
      hints: [
        L(T`Untersuche die Funktion \(h(x) = e^x - 1 - x\): Wo ist sie am kleinsten, und welchen Wert hat sie dort?`, T`Look at the function \(h(x) = e^x - 1 - x\): where is it smallest, and what is its value there?`),
        L(T`Aus \(h(x) \ge 0\) folgt \(e^x \ge 1 + x\), mit Gleichheit nur bei \(x = 0\). Setze ein geschicktes \(x\) ein, etwa \(x = \tfrac{\pi}{e} - 1\).`, T`From \(h(x) \ge 0\) you get \(e^x \ge 1 + x\), with equality only at \(x = 0\). Plug in a clever \(x\), such as \(x = \tfrac{\pi}{e} - 1\).`),
        L(T`Nimm am Ende beide Seiten hoch \(e\).`, T`At the end raise both sides to the power \(e\).`)
      ],
      steps: [
        L(T`\(h(x) = e^x - 1 - x\) hat \(h'(x) = e^x - 1\), null nur bei \(x = 0\); dort ist das Minimum \(h(0) = 0\). Also \(e^x > 1 + x\) für \(x \ne 0\).`, T`\(h(x) = e^x - 1 - x\) has \(h'(x) = e^x - 1\), zero only at \(x = 0\); there is the minimum \(h(0) = 0\). So \(e^x > 1 + x\) for \(x \ne 0\).`),
        L(T`Mit \(x = \tfrac{\pi}{e} - 1 \ne 0\): \(e^{\pi/e - 1} > \tfrac{\pi}{e}\), also \(e^{\pi/e} > \pi\).`, T`With \(x = \tfrac{\pi}{e} - 1 \ne 0\): \(e^{\pi/e - 1} > \tfrac{\pi}{e}\), so \(e^{\pi/e} > \pi\).`),
        L(T`Beide Seiten hoch \(e\): \(e^\pi > \pi^e\).`, T`Both sides to the power \(e\): \(e^\pi > \pi^e\).`),
        L(T`Kontrolle: \(e^\pi \approx ${tex(Math.exp(Math.PI), 2)}\), \(\pi^e \approx ${tex(Math.pow(Math.PI, Math.E), 2)}\).`, T`Check: \(e^\pi \approx ${tex(Math.exp(Math.PI), 2)}\), \(\pi^e \approx ${tex(Math.pow(Math.PI, Math.E), 2)}\).`)
      ],
      solution: L(T`<p><strong>Schritt 1: eine Ungleichung für \(e^x\).</strong> Die Funktion \(h(x) = e^x - 1 - x\) hat die Ableitung \(h'(x) = e^x - 1\). Sie ist negativ für \(x < 0\), null bei \(x = 0\) und positiv für \(x > 0\): Bei 0 liegt das Minimum, und \(h(0) = 0\). Also ist</p>\[e^x > 1 + x \quad \text{für alle } x \ne 0.\]<p>(Die Gerade \(1 + x\) ist die Tangente an \(e^x\) bei 0, und die Kurve liegt überall darüber.)</p><p><strong>Schritt 2: geschickt einsetzen.</strong> Mit \(x = \tfrac{\pi}{e} - 1\), das nicht null ist, wird daraus</p>\[\begin{aligned} e^{\pi/e - 1} &> \frac{\pi}{e} \\ e^{\pi/e} &> \pi \\ e^{\pi} &> \pi^e. \end{aligned}\]<p>(Zuerst beide Seiten mal \(e\), dann beide positiven Seiten hoch \(e\) – das erhält die Reihenfolge.) Also ist <strong>\(e^\pi\) größer</strong>. Zahlen zur Kontrolle: \(e^\pi \approx ${tex(Math.exp(Math.PI), 2)}\) und \(\pi^e \approx ${tex(Math.pow(Math.PI, Math.E), 2)}\) – knapp, aber eindeutig.</p>`,
        T`<p><strong>Step 1: an inequality for \(e^x\).</strong> The function \(h(x) = e^x - 1 - x\) has the derivative \(h'(x) = e^x - 1\). It is negative for \(x < 0\), zero at \(x = 0\) and positive for \(x > 0\): the minimum is at 0, and \(h(0) = 0\). So</p>\[e^x > 1 + x \quad \text{for all } x \ne 0.\]<p>(The line \(1 + x\) is the tangent to \(e^x\) at 0, and the curve lies above it everywhere.)</p><p><strong>Step 2: plug in cleverly.</strong> With \(x = \tfrac{\pi}{e} - 1\), which is not zero, this becomes</p>\[\begin{aligned} e^{\pi/e - 1} &> \frac{\pi}{e} \\ e^{\pi/e} &> \pi \\ e^{\pi} &> \pi^e. \end{aligned}\]<p>(First multiply both sides by \(e\), then raise both positive sides to the power \(e\) – that keeps the order.) So <strong>\(e^\pi\) is larger</strong>. Numbers to check: \(e^\pi \approx ${tex(Math.exp(Math.PI), 2)}\) and \(\pi^e \approx ${tex(Math.pow(Math.PI, Math.E), 2)}\) – close, but clear.</p>`),
      followUps: [
        { q: L(T`Für welche positiven \(x\) gilt \(e^x > x^e\)?`, T`For which positive \(x\) does \(e^x > x^e\) hold?`),
          a: L(T`Für alle \(x \ne e\): Dasselbe Argument mit \(\tfrac{x}{e} - 1\) statt \(\tfrac{\pi}{e} - 1\) liefert \(e^{x/e} > x\). Nur bei \(x = e\) sind beide gleich.`, T`For all \(x \ne e\): the same argument with \(\tfrac{x}{e} - 1\) instead of \(\tfrac{\pi}{e} - 1\) gives \(e^{x/e} > x\). Only at \(x = e\) are the two equal.`) },
        { q: L(T`Für welche ganze Zahl \(n \ge 1\) ist \(n^{1/n}\) am größten?`, T`For which whole number \(n \ge 1\) is \(n^{1/n}\) largest?`),
          a: L(T`Aus \(e^{x/e} \ge x\) folgt \(x^{1/x} \le e^{1/e}\), das Maximum liegt bei \(x = e\). Unter den ganzen Zahlen kommen 2 und 3 in Frage: \(\left(2^{1/2}\right)^6 = 8 < 9 = \left(3^{1/3}\right)^6\), und \(4^{1/4} = 2^{1/2}\). Also \(n = 3\).`,
            T`From \(e^{x/e} \ge x\) you get \(x^{1/x} \le e^{1/e}\), with the maximum at \(x = e\). Among whole numbers, 2 and 3 are the candidates: \(\left(2^{1/2}\right)^6 = 8 < 9 = \left(3^{1/3}\right)^6\), and \(4^{1/4} = 2^{1/2}\). So \(n = 3\).`) }
      ]
    }
  ]);

  // ---------- Level 5: Integrale ----------

  // Inventory: from 0 to 600 shares in 30 minutes, held 30 minutes, back to 0 in 60 minutes.
  const POS = 600;
  const UP = 30;
  const HOLD = 30;
  const DOWN = 60;
  const WINDOW = UP + HOLD + DOWN;                                     // 120 minutes
  const areaUp = POS * UP / 2;                                         // 9000 share-minutes
  const areaHold = POS * HOLD;                                         // 18000
  const areaDown = POS * DOWN / 2;                                     // 18000
  const avgInv = (areaUp + areaHold + areaDown) / WINDOW;              // 375
  const avgFast = (areaUp + areaHold + POS * 30 / 2) / WINDOW;         // selling in 30 minutes, then flat: 300
  const HOLD_CENTS = 0.1;                                              // holding cost per share and minute

  // Price change with the density c·e^{-2|x|}: c = 1, P(|X| > 1) = e^{-2}.
  const RATE = 2;
  const cLap = RATE / 2;                                               // the area 2c/RATE must be 1
  const tailOne = 2 * cLap * Math.exp(-RATE) / RATE;                   // e^{-2} ≈ 0.135
  const upHalf = cLap * Math.exp(-RATE * 0.5) / RATE;                  // P(X > 0.5) = e^{-1}/2
  const medAbs = Math.log(2) / RATE;                                   // P(|X| > m) = 1/2

  // Buying at the rate 6t while the price rises as 100 + 0.1t, for 10 minutes.
  const BUY_T = 10;
  const BUY_K = 6;
  const DRIFT = 0.1;
  const sharesBought = BUY_K * BUY_T * BUY_T / 2;                      // 300
  const extraPaid = DRIFT * BUY_K * Math.pow(BUY_T, 3) / 3;            // 200 euros above €100 a share
  const avgCents = 100 * extraPaid / sharesBought;                     // 66.7 cents
  const avgConst = 100 * DRIFT * BUY_T / 2;                            // constant rate: 50 cents
  const avgFalling = 100 * DRIFT * BUY_K * (BUY_T * BUY_T * BUY_T / 2 - Math.pow(BUY_T, 3) / 3) / sharesBought;   // rate 6(10 − t): 33.3 cents

  // Stop quoting after news: order rate 10 e^{-0.2t} per minute, 1 cent per order, 2 cents per minute cost.
  const LAM0 = 10;
  const DECAY = 0.2;
  const COST = 2;
  const profitUntil = (T, cost) => LAM0 / DECAY * (1 - Math.exp(-DECAY * T)) - cost * T;
  const tStop = Math.log(LAM0 / COST) / DECAY;                         // 5 ln 5 ≈ 8.05 minutes
  const tStop4 = Math.log(LAM0 / 4) / DECAY;                           // cost 4: 5 ln 2.5 ≈ 4.58
  const tZero = (() => {                                               // the profit is back to zero (bisection)
    let lo = tStop;
    let hi = 100;
    for (let i = 0; i < 100; i += 1) { const mid = (lo + hi) / 2; if (profitUntil(mid, COST) > 0) lo = mid; else hi = mid; }
    return lo;
  })();

  register(5, [
    {
      id: 'wz5-i1',
      title: L('Das mittlere Inventar', 'The average inventory'),
      difficulty: 1,
      tags: ['calculus', 'market-making'],
      prompt: L(`<p>Ein Market Maker baut ${UP} Minuten lang gleichmäßig eine Position von 0 auf ${POS} Aktien auf, hält sie ${HOLD} Minuten und baut sie dann in ${DOWN} Minuten gleichmäßig wieder auf 0 ab.</p><p>Wie groß ist sein mittleres Inventar über diese ${WINDOW} Minuten – also die feste Position, die über dieselbe Zeit dieselbe Fläche unter der Kurve hätte?</p>`,
        `<p>A market maker builds up a position steadily from 0 to ${POS} shares over ${UP} minutes, holds it for ${HOLD} minutes and then reduces it steadily back to 0 over ${DOWN} minutes.</p><p>What is the average inventory over these ${WINDOW} minutes – that is, the fixed position that would have the same area under the curve over the same time?</p>`),
      answer: avgInv,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Aktien', 'shares'),
      mistakes: [
        { value: POS / 2, message: L(`Das ist der Mittelwert aus 0 und ${POS}. Die Position bleibt aber unterschiedlich lange auf den verschiedenen Höhen – du musst nach der Zeit gewichten.`, `That is the average of 0 and ${POS}. But the position stays at the different levels for different lengths of time – you must weight by time.`) },
        { value: (POS / 2 + POS + POS / 2) / 3, message: L('Du hast die drei Abschnitte gleich gewichtet. Der Abbau dauert aber doppelt so lang wie der Aufbau oder das Halten.', 'You weighted the three phases equally. But the reduction takes twice as long as the build-up or the holding.') }
      ],
      hints: [
        L('Zeichne das Inventar über der Zeit. Welche Form hat die Fläche darunter?', 'Sketch the inventory over time. What shape is the area under it?'),
        L('Die Fläche zerfällt in zwei Dreiecke und ein Rechteck.', 'The area splits into two triangles and a rectangle.'),
        L('Mittleres Inventar = Fläche geteilt durch die Dauer.', 'Average inventory = area divided by the length of time.')
      ],
      steps: [
        L(T`Aufbau: Dreieck \(\tfrac12 \cdot ${UP} \cdot ${POS} = ${big(areaUp)}\) Aktien·Minuten.`, T`Build-up: triangle \(\tfrac12 \cdot ${UP} \cdot ${POS} = ${big(areaUp)}\) share-minutes.`),
        L(T`Halten: Rechteck \(${HOLD} \cdot ${POS} = ${big(areaHold)}\); Abbau: Dreieck \(\tfrac12 \cdot ${DOWN} \cdot ${POS} = ${big(areaDown)}\).`, T`Holding: rectangle \(${HOLD} \cdot ${POS} = ${big(areaHold)}\); reduction: triangle \(\tfrac12 \cdot ${DOWN} \cdot ${POS} = ${big(areaDown)}\).`),
        L(T`Zusammen ${num(areaUp + areaHold + areaDown)} Aktien·Minuten, geteilt durch ${WINDOW} Minuten: ${avgInv} Aktien.`, T`Together ${num(areaUp + areaHold + areaDown)} share-minutes, divided by ${WINDOW} minutes: ${avgInv} shares.`)
      ],
      solution: L(T`<p>Das mittlere Inventar ist die Fläche unter der Inventarkurve geteilt durch die Dauer – das Integral \(\tfrac{1}{${WINDOW}}\int_0^{${WINDOW}} I(t)\,dt\). Die Kurve steigt linear, bleibt waagrecht und fällt linear, die Fläche besteht also aus zwei Dreiecken und einem Rechteck:</p>\[\begin{aligned} \text{Fläche} &= \tfrac12 \cdot ${UP} \cdot ${POS} + ${HOLD} \cdot ${POS} + \tfrac12 \cdot ${DOWN} \cdot ${POS} \\ &= ${big(areaUp)} + ${big(areaHold)} + ${big(areaDown)} = ${big(areaUp + areaHold + areaDown)} \\ \text{Mittel} &= \tfrac{${big(areaUp + areaHold + areaDown)}}{${WINDOW}} = ${avgInv}. \end{aligned}\]<p>Kontrolle: Das Ergebnis liegt zwischen 0 und ${POS}. Es liegt über ${POS / 2}, weil die Position eine halbe Stunde lang voll gehalten wird; und jedes Dreieck zählt so viel wie ein Rechteck halber Höhe – der Abbau entspricht also 60 Minuten bei ${POS / 2} Aktien.</p>`,
        T`<p>The average inventory is the area under the inventory curve divided by the length of time – the integral \(\tfrac{1}{${WINDOW}}\int_0^{${WINDOW}} I(t)\,dt\). The curve rises linearly, stays flat and falls linearly, so the area consists of two triangles and a rectangle:</p>\[\begin{aligned} \text{area} &= \tfrac12 \cdot ${UP} \cdot ${POS} + ${HOLD} \cdot ${POS} + \tfrac12 \cdot ${DOWN} \cdot ${POS} \\ &= ${big(areaUp)} + ${big(areaHold)} + ${big(areaDown)} = ${big(areaUp + areaHold + areaDown)} \\ \text{average} &= \tfrac{${big(areaUp + areaHold + areaDown)}}{${WINDOW}} = ${avgInv}. \end{aligned}\]<p>Check: the result lies between 0 and ${POS}. It is above ${POS / 2} because the full position is held for half an hour; and each triangle counts as much as a rectangle of half the height – the reduction is worth 60 minutes at ${POS / 2} shares.</p>`),
      followUps: [
        { q: L(`Das Halten kostet ${num(HOLD_CENTS)} Cent pro Aktie und Minute. Was kostet die ganze Aktion?`, `Holding costs ${num(HOLD_CENTS)} cents per share and minute. What does the whole operation cost?`),
          a: L(`Es zählt nur die Fläche: ${num(areaUp + areaHold + areaDown)} Aktien·Minuten mal ${num(HOLD_CENTS)} Cent sind ${num((areaUp + areaHold + areaDown) * HOLD_CENTS)} Cent, also ${eur((areaUp + areaHold + areaDown) * HOLD_CENTS / 100, 0)} – genauso viel wie ${avgInv} Aktien über ${WINDOW} Minuten.`, `Only the area counts: ${num(areaUp + areaHold + areaDown)} share-minutes times ${num(HOLD_CENTS)} cents is ${num((areaUp + areaHold + areaDown) * HOLD_CENTS)} cents, so ${eur((areaUp + areaHold + areaDown) * HOLD_CENTS / 100, 0)} – exactly as much as ${avgInv} shares over ${WINDOW} minutes.`) },
        { q: L('Und wenn du in 30 statt 60 Minuten abbaust und danach 30 Minuten flach bist?', 'And if you reduce over 30 instead of 60 minutes and then stay flat for 30 minutes?'),
          a: L(T`Das Abbau-Dreieck halbiert sich auf ${num(POS * 30 / 2)}: Fläche ${num(areaUp + areaHold + POS * 30 / 2)}, Mittel über ${WINDOW} Minuten \(${avgFast}\) Aktien. Schneller Abbau senkt das mittlere Inventar und damit Haltekosten und Risiko.`, T`The reduction triangle halves to ${num(POS * 30 / 2)}: area ${num(areaUp + areaHold + POS * 30 / 2)}, average over ${WINDOW} minutes \(${avgFast}\) shares. Reducing faster lowers the average inventory and with it the holding cost and the risk.`) }
      ]
    },
    {
      id: 'wz5-i2',
      title: L('Kurssprünge in Ticks', 'Price moves in ticks'),
      difficulty: 2,
      tags: ['calculus', 'distribution'],
      prompt: L(T`<p>Im Modell hat die Kursänderung \(X\) einer Aktie in einer Sekunde, gemessen in Ticks (nach oben positiv, nach unten negativ), die Dichte</p>\[f(x) = c \cdot e^{-${RATE}|x|} \quad \text{für alle reellen } x.\]<p>Bestimme \(c\) und dann die Wahrscheinlichkeit, dass sich der Kurs um mehr als einen Tick bewegt, also \(P(|X| > 1)\).</p>`,
        T`<p>In the model the price change \(X\) of a share in one second, measured in ticks (up positive, down negative), has the density</p>\[f(x) = c \cdot e^{-${RATE}|x|} \quad \text{for all real } x.\]<p>Find \(c\) and then the probability that the price moves by more than one tick, that is \(P(|X| > 1)\).</p>`),
      answer: tailOne,
      answerText: m(T`e^{-2} ${is(tailOne, 3)}`),
      mistakes: [
        { value: tailOne / 2, message: L(T`Das ist nur eine Seite, \(P(X > 1)\). Auch eine Bewegung um mehr als einen Tick nach unten zählt.`, T`That is only one side, \(P(X > 1)\). A move of more than one tick downwards counts as well.`) },
        { value: 2 * tailOne, message: L(T`Du hast \(c = 2\) benutzt – als läge die ganze Fläche rechts der Null. Die Dichte lebt auf beiden Seiten, deshalb ist \(c\) nur halb so groß.`, T`You used \(c = 2\) – as if all the area lay to the right of zero. The density lives on both sides, so \(c\) is only half as large.`) },
        { value: 1 - tailOne, message: L(T`Das ist \(P(|X| \le 1)\), das Gegenereignis.`, T`That is \(P(|X| \le 1)\), the complement.`) }
      ],
      hints: [
        L('Die Dichte ist symmetrisch um 0. Wie hängt die Fläche über der ganzen Zahlengeraden mit der Fläche rechts der Null zusammen?', 'The density is symmetric about 0. How is the area over the whole number line related to the area to the right of zero?'),
        L(T`Für \(x \ge 0\) ist \(|x| = x\). Eine Stammfunktion von \(e^{-${RATE}x}\) ist \(-\tfrac{1}{${RATE}}e^{-${RATE}x}\).`, T`For \(x \ge 0\), \(|x| = x\). An antiderivative of \(e^{-${RATE}x}\) is \(-\tfrac{1}{${RATE}}e^{-${RATE}x}\).`),
        L(T`\(P(|X| > 1)\) ist die Fläche unter \(f\) links von −1 und rechts von 1.`, T`\(P(|X| > 1)\) is the area under \(f\) to the left of −1 and to the right of 1.`)
      ],
      steps: [
        L(T`Gesamtfläche: \(2\int_0^\infty c\,e^{-${RATE}x}\,dx = 2 \cdot \tfrac{c}{${RATE}} = c\); sie muss 1 sein, also \(c = ${cLap}\).`, T`Total area: \(2\int_0^\infty c\,e^{-${RATE}x}\,dx = 2 \cdot \tfrac{c}{${RATE}} = c\); it must be 1, so \(c = ${cLap}\).`),
        L(T`Rechter Rand: \(\int_1^\infty e^{-${RATE}x}\,dx = \tfrac12 e^{-2}\).`, T`Right tail: \(\int_1^\infty e^{-${RATE}x}\,dx = \tfrac12 e^{-2}\).`),
        L(T`Beide Ränder: \(P(|X| > 1) = e^{-2} ${is(tailOne, 3)}\).`, T`Both tails: \(P(|X| > 1) = e^{-2} ${is(tailOne, 3)}\).`)
      ],
      solution: L(T`<p><strong>Die Konstante.</strong> Die Dichte ist symmetrisch, die Fläche links der Null ist so groß wie rechts davon. Rechts ist \(|x| = x\):</p>\[\begin{aligned} \int_0^T c\,e^{-${RATE}x}\,dx &= \tfrac{c}{${RATE}}\left(1 - e^{-${RATE}T}\right) \to \tfrac{c}{${RATE}} \\ \text{Gesamtfläche} &= 2 \cdot \tfrac{c}{${RATE}} = c = 1. \end{aligned}\]<p><strong>Die Wahrscheinlichkeit.</strong> Rechts von 1 liegt die Fläche</p>\[\int_1^\infty e^{-${RATE}x}\,dx = \lim_{T \to \infty} \tfrac12\left(e^{-2} - e^{-${RATE}T}\right) = \tfrac12 e^{-2},\]<p>links von −1 noch einmal so viel. Zusammen</p>\[P(|X| > 1) = e^{-2} ${is(tailOne, 3)}.\]<p>Kontrolle: Allgemein ist \(P(|X| > a) = e^{-2a}\). Für \(a = 0\) ergibt das 1, wie es sein muss, und jeder weitere Tick multipliziert die Wahrscheinlichkeit mit \(e^{-2} \approx ${tex(tailOne, 3)}\): Große Sprünge sind selten, aber nicht unmöglich.</p>`,
        T`<p><strong>The constant.</strong> The density is symmetric, so the area to the left of zero equals the area to the right. On the right \(|x| = x\):</p>\[\begin{aligned} \int_0^T c\,e^{-${RATE}x}\,dx &= \tfrac{c}{${RATE}}\left(1 - e^{-${RATE}T}\right) \to \tfrac{c}{${RATE}} \\ \text{total area} &= 2 \cdot \tfrac{c}{${RATE}} = c = 1. \end{aligned}\]<p><strong>The probability.</strong> To the right of 1 the area is</p>\[\int_1^\infty e^{-${RATE}x}\,dx = \lim_{T \to \infty} \tfrac12\left(e^{-2} - e^{-${RATE}T}\right) = \tfrac12 e^{-2},\]<p>and to the left of −1 the same again. Together</p>\[P(|X| > 1) = e^{-2} ${is(tailOne, 3)}.\]<p>Check: in general \(P(|X| > a) = e^{-2a}\). For \(a = 0\) that gives 1, as it must, and every further tick multiplies the probability by \(e^{-2} \approx ${tex(tailOne, 3)}\): large moves are rare but not impossible.</p>`),
      followUps: [
        { q: L('Wie wahrscheinlich steigt der Kurs um mehr als einen halben Tick?', 'How likely is it that the price rises by more than half a tick?'),
          a: L(T`Nur der rechte Rand zählt: \(\int_{0{,}5}^\infty e^{-2x}\,dx = \tfrac12 e^{-1} \approx ${tex(upHalf, 3)}\).`, T`Only the right tail counts: \(\int_{0.5}^\infty e^{-2x}\,dx = \tfrac12 e^{-1} \approx ${tex(upHalf, 3)}\).`) },
        { q: L(T`Unter welcher Grenze \(m\) liegt \(|X|\) mit Wahrscheinlichkeit ½?`, T`Below which bound \(m\) does \(|X|\) lie with probability ½?`),
          a: L(T`\(P(|X| > m) = e^{-2m} = \tfrac12\) ergibt \(m = \tfrac{\ln 2}{2} \approx ${tex(medAbs, 3)}\) Ticks: In der Hälfte der Sekunden bewegt sich der Kurs um weniger als etwa ${num(medAbs, 2)} Ticks – etwas mehr als ein Drittel Tick.`, T`\(P(|X| > m) = e^{-2m} = \tfrac12\) gives \(m = \tfrac{\ln 2}{2} \approx ${tex(medAbs, 3)}\) ticks: in half of the seconds the price moves by less than about ${num(medAbs, 2)} ticks – a little more than a third of a tick.`) }
      ]
    },
    {
      id: 'wz5-i3',
      title: L('Kaufen, während der Kurs steigt', 'Buying while the price rises'),
      difficulty: 2,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Du kaufst ${BUY_T} Minuten lang Aktien, und zwar immer schneller: \(r(t) = ${BUY_K}t\) Aktien pro Minute (\(t\) in Minuten). Gleichzeitig steigt der Kurs gleichmäßig von 100,00 € auf 101,00 €, also \(p(t) = 100 + ${tex(DRIFT)}\,t\) Euro.</p><p>Um wie viele Cent liegt dein durchschnittlicher Kaufpreis pro Aktie über 100 €?</p>`,
        T`<p>You buy shares for ${BUY_T} minutes, faster and faster: \(r(t) = ${BUY_K}t\) shares per minute (\(t\) in minutes). At the same time the price rises steadily from €100.00 to €101.00, that is \(p(t) = 100 + ${tex(DRIFT)}\,t\) euros.</p><p>By how many cents is your average purchase price per share above €100?</p>`),
      answer: avgCents,
      percentHint: false,
      unit: L('Cent', 'cents'),
      mistakes: [
        { value: avgConst, message: L('Das ist der zeitliche Durchschnitt des Kurses. Du kaufst aber am Ende mehr als am Anfang – die späten, teuren Minuten zählen stärker.', 'That is the average price over time. But you buy more at the end than at the start – the late, expensive minutes count for more.') },
        { value: avgFalling, message: L('Das wäre richtig, wenn du am Anfang am meisten kaufen würdest. Hier wächst dein Tempo.', 'That would be right if you bought most at the start. Here your pace grows.') }
      ],
      hints: [
        L('Durchschnittspreis = gesamter bezahlter Betrag geteilt durch die Zahl der gekauften Aktien.', 'Average price = total amount paid divided by the number of shares bought.'),
        L(T`In einer kurzen Zeit \(dt\) kaufst du \(r(t)\,dt\) Aktien zum Preis \(p(t)\). Wie addierst du das über ${BUY_T} Minuten?`, T`In a short time \(dt\) you buy \(r(t)\,dt\) shares at the price \(p(t)\). How do you add that up over ${BUY_T} minutes?`),
        L(T`Es genügt, den Aufpreis über 100 € zu integrieren: \(\int_0^{${BUY_T}} ${tex(DRIFT)}\,t \cdot ${BUY_K}t\,dt\).`, T`It is enough to integrate the premium above €100: \(\int_0^{${BUY_T}} ${tex(DRIFT)}\,t \cdot ${BUY_K}t\,dt\).`)
      ],
      steps: [
        L(T`Aktien: \(\int_0^{${BUY_T}} ${BUY_K}t\,dt = ${sharesBought}\).`, T`Shares: \(\int_0^{${BUY_T}} ${BUY_K}t\,dt = ${sharesBought}\).`),
        L(T`Aufpreis über 100 €: \(\int_0^{${BUY_T}} ${tex(DRIFT)}t \cdot ${BUY_K}t\,dt = ${tex(DRIFT * BUY_K)} \cdot \tfrac{${BUY_T}^3}{3} = ${tex(extraPaid)}\) €.`, T`Premium above €100: \(\int_0^{${BUY_T}} ${tex(DRIFT)}t \cdot ${BUY_K}t\,dt = ${tex(DRIFT * BUY_K)} \cdot \tfrac{${BUY_T}^3}{3} = ${tex(extraPaid)}\) euros.`),
        L(T`Pro Aktie \(\tfrac{${tex(extraPaid)}}{${sharesBought}} \approx ${tex(extraPaid / sharesBought, 3)}\) €, also rund ${num(avgCents, 1)} Cent über 100 €.`, T`Per share \(\tfrac{${tex(extraPaid)}}{${sharesBought}} \approx ${tex(extraPaid / sharesBought, 3)}\) euros, so about ${num(avgCents, 1)} cents above €100.`)
      ],
      solution: L(T`<p>Der Durchschnittspreis ist der bezahlte Betrag geteilt durch die Zahl der Aktien. In der kurzen Zeit \(dt\) kaufst du \(r(t)\,dt\) Aktien zum Preis \(p(t)\); aufsummiert werden daraus Integrale. Den festen Teil von 100 € pro Aktie kannst du beiseitelassen und nur den Aufpreis \(${tex(DRIFT)}\,t\) betrachten:</p>\[\begin{aligned} \text{Aktien} &= \int_0^{${BUY_T}} ${BUY_K}t\,dt = ${BUY_K / 2}t^2\Big|_0^{${BUY_T}} = ${sharesBought} \\ \text{Aufpreis} &= \int_0^{${BUY_T}} ${tex(DRIFT * BUY_K)}\,t^2\,dt = ${tex(DRIFT * BUY_K / 3)}\,t^3\Big|_0^{${BUY_T}} = ${tex(extraPaid)} \text{ €} \\ \text{pro Aktie} &= \tfrac{${tex(extraPaid)}}{${sharesBought}} ${is(extraPaid / sharesBought, 4)} \text{ €}. \end{aligned}\]<p>Dein Durchschnittspreis liegt also rund <strong>${num(avgCents, 1)} Cent</strong> über 100 €. Das ist ein gewichteter Durchschnitt des Kurses, mit Gewichten proportional zu deinem Kauftempo. Weil das Tempo linear wächst, liegt der „mittlere Kaufzeitpunkt“ bei zwei Dritteln der Zeit, bei \(t \approx 6{,}7\) Minuten, und dort steht der Kurs bei 100,67 €.</p><p>Kontrolle: Das Ergebnis liegt zwischen 0 und 100 Cent und über dem einfachen Mittel von 50 Cent, weil du mehr kaufst, wenn es teurer ist.</p>`,
        T`<p>The average price is the amount paid divided by the number of shares. In the short time \(dt\) you buy \(r(t)\,dt\) shares at the price \(p(t)\); added up, these become integrals. You can set aside the fixed €100 per share and look only at the premium \(${tex(DRIFT)}\,t\):</p>\[\begin{aligned} \text{shares} &= \int_0^{${BUY_T}} ${BUY_K}t\,dt = ${BUY_K / 2}t^2\Big|_0^{${BUY_T}} = ${sharesBought} \\ \text{premium} &= \int_0^{${BUY_T}} ${tex(DRIFT * BUY_K)}\,t^2\,dt = ${tex(DRIFT * BUY_K / 3)}\,t^3\Big|_0^{${BUY_T}} = ${tex(extraPaid)} \text{ euros} \\ \text{per share} &= \tfrac{${tex(extraPaid)}}{${sharesBought}} ${is(extraPaid / sharesBought, 4)} \text{ euros}. \end{aligned}\]<p>So your average price is about <strong>${num(avgCents, 1)} cents</strong> above €100. It is a weighted average of the price, with weights proportional to your buying pace. Because the pace grows linearly, the “average time of purchase” is two thirds of the way through, at \(t \approx 6.7\) minutes, and there the price stands at €100.67.</p><p>Check: the result lies between 0 and 100 cents and above the simple average of 50 cents, because you buy more when it is more expensive.</p>`),
      followUps: [
        { q: L(T`Und mit festem Tempo, ${BUY_K * BUY_T / 2} Aktien pro Minute?`, T`And at a fixed pace, ${BUY_K * BUY_T / 2} shares per minute?`),
          a: L(`Dann sind alle Minuten gleich gewichtet, und der Durchschnitt ist der Kurs in der Mitte: ${num(avgConst)} Cent über 100 €.`, `Then all minutes carry the same weight, and the average is the price in the middle: ${num(avgConst)} cents above €100.`) },
        { q: L(T`Und wenn dein Tempo von ${BUY_K * BUY_T} auf 0 fällt, \(r(t) = ${BUY_K}(${BUY_T} - t)\)?`, T`And if your pace falls from ${BUY_K * BUY_T} to 0, \(r(t) = ${BUY_K}(${BUY_T} - t)\)?`),
          a: L(T`Wieder ${sharesBought} Aktien, aber der Aufpreis ist \(\int_0^{${BUY_T}} ${tex(DRIFT)}t \cdot ${BUY_K}(${BUY_T} - t)\,dt = ${tex(avgFalling * sharesBought / 100)}\) €, also rund ${num(avgFalling, 1)} Cent pro Aktie – das Spiegelbild: Wer früh kauft, kauft billiger.`,
            T`Again ${sharesBought} shares, but the premium is \(\int_0^{${BUY_T}} ${tex(DRIFT)}t \cdot ${BUY_K}(${BUY_T} - t)\,dt = ${tex(avgFalling * sharesBought / 100)}\) euros, so about ${num(avgFalling, 1)} cents a share – the mirror image: buying early is buying cheaper.`) }
      ]
    },
    {
      id: 'wz5-i4',
      title: L('Wann hörst du auf zu quotieren?', 'When do you stop quoting?'),
      difficulty: 3,
      tags: ['calculus', 'market-making'],
      prompt: L(T`<p>Nach einer Nachricht kommen viele Orders, dann immer weniger: Im Modell treffen \(\lambda(t) = ${LAM0}\,e^{-${tex(DECAY)}t}\) Orders pro Minute auf deine Quotes (\(t\) in Minuten seit der Nachricht). Jede bringt dir 1 Cent Gewinn. Das Quotieren kostet dich ${COST} Cent pro Minute (Risiko, Technik).</p><p>Du quotierst von \(t = 0\) bis \(t = T\). Welches \(T\) bringt den größten erwarteten Gesamtgewinn?</p>`,
        T`<p>After a news item many orders arrive, then fewer and fewer: in the model \(\lambda(t) = ${LAM0}\,e^{-${tex(DECAY)}t}\) orders per minute hit your quotes (\(t\) in minutes since the news). Each one earns you 1 cent. Quoting costs you ${COST} cents per minute (risk, technology).</p><p>You quote from \(t = 0\) to \(t = T\). Which \(T\) gives the largest expected total profit?</p>`),
      answer: tStop,
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      answerText: L(T`\(T = 5 \ln 5 \approx ${tex(tStop, 2)}\) Minuten`, T`\(T = 5 \ln 5 \approx ${tex(tStop, 2)}\) minutes`),
      mistakes: [
        { value: 1 / DECAY, message: L(T`\(\tfrac{1}{${tex(DECAY)}} = 5\) Minuten ist nur die Zeitskala des Abklingens. Wann es sich lohnt aufzuhören, hängt auch von Gewinn und Kosten ab.`, T`\(\tfrac{1}{${tex(DECAY)}} = 5\) minutes is only the time scale of the decay. When it pays to stop also depends on profit and cost.`) },
        { value: tZero, message: L('Bis dahin ist der Gesamtgewinn wieder auf null gefallen. Gesucht ist der größte Gesamtgewinn, nicht der letzte Moment, in dem er noch positiv ist.', 'By then the total profit has fallen back to zero. The question asks for the largest total profit, not the last moment at which it is still positive.') },
        { value: -tStop, message: L(T`Achte auf das Vorzeichen: Aus \(e^{-${tex(DECAY)}T} = \tfrac{${COST}}{${LAM0}}\) folgt \(T = -\tfrac{1}{${tex(DECAY)}}\ln\tfrac{${COST}}{${LAM0}} = \tfrac{1}{${tex(DECAY)}}\ln ${LAM0 / COST} > 0\).`, T`Watch the sign: \(e^{-${tex(DECAY)}T} = \tfrac{${COST}}{${LAM0}}\) gives \(T = -\tfrac{1}{${tex(DECAY)}}\ln\tfrac{${COST}}{${LAM0}} = \tfrac{1}{${tex(DECAY)}}\ln ${LAM0 / COST} > 0\).`) }
      ],
      hints: [
        L('Schreib den Gesamtgewinn bis T als Integral: Gewinnrate minus Kostenrate, von 0 bis T.', 'Write the total profit up to T as an integral: profit rate minus cost rate, from 0 to T.'),
        L(T`Wie ändert sich \(\int_0^T g(t)\,dt\), wenn du die obere Grenze \(T\) ein wenig verschiebst? Denk an den Hauptsatz.`, T`How does \(\int_0^T g(t)\,dt\) change when you move the upper limit \(T\) a little? Think of the fundamental theorem.`),
        L('Hör auf, sobald eine weitere Minute nichts mehr einbringt: wenn die Gewinnrate auf die Kostenrate gefallen ist.', 'Stop as soon as a further minute no longer pays: when the profit rate has fallen to the cost rate.')
      ],
      steps: [
        L(T`\(G(T) = \int_0^T \left(${LAM0}e^{-${tex(DECAY)}t} - ${COST}\right)dt = ${LAM0 / DECAY}\left(1 - e^{-${tex(DECAY)}T}\right) - ${COST}T\).`, T`\(G(T) = \int_0^T \left(${LAM0}e^{-${tex(DECAY)}t} - ${COST}\right)dt = ${LAM0 / DECAY}\left(1 - e^{-${tex(DECAY)}T}\right) - ${COST}T\).`),
        L(T`\(G'(T) = ${LAM0}e^{-${tex(DECAY)}T} - ${COST}\): der Integrand an der Stelle \(T\).`, T`\(G'(T) = ${LAM0}e^{-${tex(DECAY)}T} - ${COST}\): the integrand at the point \(T\).`),
        L(T`\(G'(T) = 0 \iff e^{-${tex(DECAY)}T} = ${tex(COST / LAM0)} \iff T = 5\ln 5 \approx ${tex(tStop, 2)}\) Minuten; danach ist \(G'\) negativ.`, T`\(G'(T) = 0 \iff e^{-${tex(DECAY)}T} = ${tex(COST / LAM0)} \iff T = 5\ln 5 \approx ${tex(tStop, 2)}\) minutes; after that \(G'\) is negative.`),
        L(T`Gewinn im Optimum: \(${LAM0 / DECAY} \cdot ${tex(1 - COST / LAM0)} - ${COST} \cdot ${tex(tStop, 2)} \approx ${tex(profitUntil(tStop, COST), 1)}\) Cent.`, T`Profit at the optimum: \(${LAM0 / DECAY} \cdot ${tex(1 - COST / LAM0)} - ${COST} \cdot ${tex(tStop, 2)} \approx ${tex(profitUntil(tStop, COST), 1)}\) cents.`)
      ],
      solution: L(T`<p>Pro Minute verdienst du \(\lambda(t) \cdot 1\) Cent und zahlst ${COST} Cent. Der Gesamtgewinn bis \(T\) ist die Fläche unter der Differenz:</p>\[\begin{aligned} G(T) &= \int_0^T \left(${LAM0}e^{-${tex(DECAY)}t} - ${COST}\right)dt \\ &= ${LAM0 / DECAY}\left(1 - e^{-${tex(DECAY)}T}\right) - ${COST}T. \end{aligned}\]<p>Nach dem Hauptsatz ist die Ableitung eines Integrals nach seiner oberen Grenze der Integrand an dieser Stelle:</p>\[G'(T) = ${LAM0}e^{-${tex(DECAY)}T} - ${COST}.\]<p>Am Anfang ist \(G'\) positiv: Jede weitere Minute lohnt sich. \(G'\) wird null, wenn die Orderrate auf ${COST} pro Minute gefallen ist:</p>\[\begin{aligned} e^{-${tex(DECAY)}T} &= \tfrac{${COST}}{${LAM0}} \\ T &= \tfrac{1}{${tex(DECAY)}}\ln ${LAM0 / COST} = 5\ln 5 \approx ${tex(tStop, 2)}. \end{aligned}\]<p>Danach ist \(G'\) negativ, es ist also das Maximum. Der Gewinn dort: \(${LAM0 / DECAY} \cdot ${tex(1 - COST / LAM0)} - ${COST} \cdot ${tex(tStop, 2)} \approx ${tex(profitUntil(tStop, COST), 1)}\) Cent.</p><p>Kontrolle: Bei \(T = 5\) ist \(G \approx ${tex(profitUntil(5, COST), 1)}\), bei \(T = 12\) etwa \(${tex(profitUntil(12, COST), 1)}\) – beide kleiner. Die Regel dahinter: Hör auf, wenn der Ertrag der nächsten Minute ihre Kosten nicht mehr deckt.</p>`,
        T`<p>Per minute you earn \(\lambda(t) \cdot 1\) cents and pay ${COST} cents. The total profit up to \(T\) is the area under the difference:</p>\[\begin{aligned} G(T) &= \int_0^T \left(${LAM0}e^{-${tex(DECAY)}t} - ${COST}\right)dt \\ &= ${LAM0 / DECAY}\left(1 - e^{-${tex(DECAY)}T}\right) - ${COST}T. \end{aligned}\]<p>By the fundamental theorem, the derivative of an integral with respect to its upper limit is the integrand at that point:</p>\[G'(T) = ${LAM0}e^{-${tex(DECAY)}T} - ${COST}.\]<p>At first \(G'\) is positive: every further minute pays. \(G'\) becomes zero when the order rate has fallen to ${COST} per minute:</p>\[\begin{aligned} e^{-${tex(DECAY)}T} &= \tfrac{${COST}}{${LAM0}} \\ T &= \tfrac{1}{${tex(DECAY)}}\ln ${LAM0 / COST} = 5\ln 5 \approx ${tex(tStop, 2)}. \end{aligned}\]<p>After that \(G'\) is negative, so this is the maximum. The profit there: \(${LAM0 / DECAY} \cdot ${tex(1 - COST / LAM0)} - ${COST} \cdot ${tex(tStop, 2)} \approx ${tex(profitUntil(tStop, COST), 1)}\) cents.</p><p>Check: at \(T = 5\), \(G \approx ${tex(profitUntil(5, COST), 1)}\); at \(T = 12\) about \(${tex(profitUntil(12, COST), 1)}\) – both smaller. The rule behind it: stop when the next minute no longer earns its cost.</p>`),
      followUps: [
        { q: L('Die Kosten steigen auf 4 Cent pro Minute. Wann hörst du jetzt auf?', 'The cost rises to 4 cents per minute. When do you stop now?'),
          a: L(T`Wenn die Rate auf 4 gefallen ist: \(T = 5\ln\tfrac{${LAM0}}{4} = 5 \ln 2{,}5 \approx ${tex(tStop4, 2)}\) Minuten – doppelte Kosten halbieren die Zeit nicht, sie kürzen sie um \(5\ln 2 \approx ${tex(5 * Math.log(2), 2)}\) Minuten.`,
            T`When the rate has fallen to 4: \(T = 5\ln\tfrac{${LAM0}}{4} = 5 \ln 2.5 \approx ${tex(tStop4, 2)}\) minutes – doubling the cost does not halve the time, it cuts it by \(5\ln 2 \approx ${tex(5 * Math.log(2), 2)}\) minutes.`) },
        { q: L(T`Allgemein: Rate \(A e^{-kt}\), Gewinn \(g\) pro Order, Kosten \(c\) pro Minute?`, T`In general: rate \(A e^{-kt}\), profit \(g\) per order, cost \(c\) per minute?`),
          a: L(T`Aufhören bei \(A g\, e^{-kT} = c\), also \(T = \tfrac1k \ln\tfrac{Ag}{c}\). Ist schon am Anfang \(Ag \le c\), lohnt sich das Quotieren gar nicht (\(T = 0\)).`, T`Stop when \(A g\, e^{-kT} = c\), so \(T = \tfrac1k \ln\tfrac{Ag}{c}\). If \(Ag \le c\) right at the start, quoting does not pay at all (\(T = 0\)).`) }
      ]
    }
  ]);

  // ---------- Level 6: Kombinatorik ----------

  // Price paths: 10 one-tick steps ending 4 ticks up, so 7 up and 3 down.
  const STEPS = 10;
  const NET = 4;
  const DOWNS = (STEPS - NET) / 2;                                     // 3
  const paths = choose(STEPS, DOWNS);                                  // 120
  const viaTwo = choose(4, 1) * choose(6, 2);                          // at +2 after 4 seconds: 60
  const touching = choose(STEPS, DOWNS - 1);                           // reflected: paths from −2 to +4, 45
  const neverBelow = paths - touching;                                 // 75
  const strictlyAbove = choose(STEPS - 1, DOWNS) - choose(STEPS - 1, DOWNS - 1);   // first step up, then never back to 0: 48
  // The same count with the Pascal rule: paths that reach each level without touching −1, second by second.
  const notFilled = (() => {
    let row = { 0: 1 };
    const rows = [row];
    for (let t = 1; t <= STEPS; t += 1) {
      const next = {};
      Object.keys(row).forEach((k) => [1, -1].forEach((d) => {
        const g = Number(k) + d;
        if (g >= 0) next[g] = (next[g] || 0) + row[k];
      }));
      rows.push(next);
      row = next;
    }
    return rows;
  })();
  const fromBelow = notFilled[STEPS - 1][NET - 1];                     // at +3 after 9 seconds: 48
  const fromAbove = notFilled[STEPS - 1][NET + 1];                     // at +5 after 9 seconds: 27

  // A team of 4 from 6 traders and 4 quants with at least one quant.
  const TRADERS = 6;
  const QUANTS = 4;
  const TEAM = 4;
  const teamsAll = choose(TRADERS + QUANTS, TEAM);                     // 210
  const teamsNoQuant = choose(TRADERS, TEAM);                          // 15
  const teamsQuant = teamsAll - teamsNoQuant;                          // 195
  const exactly = (q) => choose(QUANTS, q) * choose(TRADERS, TEAM - q);   // 80, 90, 24, 1
  const overcount = QUANTS * choose(TRADERS + QUANTS - 1, TEAM - 1);   // 336
  const apart = teamsAll - choose(TRADERS + QUANTS - 2, TEAM - 2);     // two people never together: 182

  // Five-card hands with two pairs.
  const pairRanks = choose(13, 2);                                     // 78
  const pairSuits = choose(4, 2) * choose(4, 2);                       // 36
  const fifthCard = 52 - 8;                                            // 44
  const twoPair = pairRanks * pairSuits * fifthCard;                   // 123552
  const hands = choose(52, 5);                                         // 2598960
  const fullHouse = 13 * choose(4, 3) * 12 * choose(4, 2);             // 3744
  const onePair = 13 * choose(4, 2) * choose(12, 3) * Math.pow(4, 3);  // 1098240

  register(6, [
    {
      id: 'wz6-i1',
      title: L('Wege eines Kurses', 'Paths of a price'),
      difficulty: 1,
      tags: ['counting'],
      prompt: L(`<p>Ein Kurs bewegt sich jede Sekunde um genau einen Tick nach oben oder nach unten. Nach ${STEPS} Sekunden steht er ${NET} Ticks höher als am Anfang.</p><p>Wie viele verschiedene Kurswege sind dafür möglich?</p>`,
        `<p>A price moves by exactly one tick up or down every second. After ${STEPS} seconds it stands ${NET} ticks higher than at the start.</p><p>How many different price paths are possible for that?</p>`),
      answer: paths,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Wege', 'paths'),
      mistakes: [
        { value: choose(STEPS, NET), message: L(T`\(\binom{${STEPS}}{${NET}}\) wählt ${NET} Aufwärtsschritte. Für ${NET} Ticks netto brauchst du aber ${STEPS - DOWNS} nach oben und ${DOWNS} nach unten.`, T`\(\binom{${STEPS}}{${NET}}\) chooses ${NET} up-steps. But for ${NET} ticks net you need ${STEPS - DOWNS} up and ${DOWNS} down.`) },
        { value: STEPS * (STEPS - 1) * (STEPS - 2), message: L(T`\(${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}\) wählt die drei Abwärts-Sekunden in einer Reihenfolge. Welche zuerst gewählt wird, ist egal – teile durch \(3! = 6\).`, T`\(${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}\) chooses the three down-seconds in an order. Which one is chosen first does not matter – divide by \(3! = 6\).`) },
        { value: Math.pow(2, STEPS), message: L('Das sind alle Wege, egal wo sie enden.', 'That is all paths, wherever they end.') }
      ],
      hints: [
        L('Wie viele Schritte gehen nach oben, wie viele nach unten?', 'How many steps go up, and how many go down?'),
        L('Ein Weg ist festgelegt, sobald du weißt, in welchen Sekunden der Kurs fällt.', 'A path is fixed as soon as you know in which seconds the price falls.'),
        L(`Wähle die Sekunden der Abwärtsschritte aus den ${STEPS} Sekunden aus – ohne Reihenfolge.`, `Choose the seconds of the down-steps out of the ${STEPS} seconds – without order.`)
      ],
      steps: [
        L(`Oben + unten = ${STEPS}, oben − unten = ${NET}: ${STEPS - DOWNS} nach oben, ${DOWNS} nach unten.`, `Up + down = ${STEPS}, up − down = ${NET}: ${STEPS - DOWNS} up, ${DOWNS} down.`),
        L(`Ein Weg entspricht der Wahl der ${DOWNS} Abwärts-Sekunden unter ${STEPS}.`, `A path corresponds to choosing the ${DOWNS} down-seconds out of ${STEPS}.`),
        L(T`\(\binom{${STEPS}}{${DOWNS}} = \tfrac{${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}}{3!} = ${paths}\).`, T`\(\binom{${STEPS}}{${DOWNS}} = \tfrac{${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}}{3!} = ${paths}\).`)
      ],
      solution: L(T`<p>Sind \(u\) Schritte nach oben und \(d\) nach unten, dann gilt \(u + d = ${STEPS}\) und \(u - d = ${NET}\), also \(u = ${STEPS - DOWNS}\) und \(d = ${DOWNS}\). Ein Kursweg ist damit festgelegt, sobald feststeht, in welchen ${DOWNS} der ${STEPS} Sekunden der Kurs fällt. Die Reihenfolge, in der du diese Sekunden auswählst, spielt keine Rolle:</p>\[\binom{${STEPS}}{${DOWNS}} = \frac{${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}}{3 \cdot 2 \cdot 1} = ${paths}.\]<p>Kontrolle: Wählt man stattdessen die ${STEPS - DOWNS} Aufwärts-Sekunden, kommt dasselbe heraus, denn \(\binom{${STEPS}}{${STEPS - DOWNS}} = \binom{${STEPS}}{${DOWNS}}\). Und ${paths} ist ein kleiner Teil aller \(2^{${STEPS}} = ${Math.pow(2, STEPS)}\) Wege – ein Endstand von +${NET} ist schon recht weit vom Start.</p>`,
        T`<p>If \(u\) steps go up and \(d\) go down, then \(u + d = ${STEPS}\) and \(u - d = ${NET}\), so \(u = ${STEPS - DOWNS}\) and \(d = ${DOWNS}\). A price path is therefore fixed once you know in which ${DOWNS} of the ${STEPS} seconds the price falls. The order in which you pick these seconds does not matter:</p>\[\binom{${STEPS}}{${DOWNS}} = \frac{${STEPS} \cdot ${STEPS - 1} \cdot ${STEPS - 2}}{3 \cdot 2 \cdot 1} = ${paths}.\]<p>Check: choosing the ${STEPS - DOWNS} up-seconds instead gives the same, since \(\binom{${STEPS}}{${STEPS - DOWNS}} = \binom{${STEPS}}{${DOWNS}}\). And ${paths} is a small part of all \(2^{${STEPS}} = ${Math.pow(2, STEPS)}\) paths – ending at +${NET} is already fairly far from the start.</p>`),
      followUps: [
        { q: L('Wie viele dieser Wege stehen nach 4 Sekunden bei +2?', 'How many of these paths stand at +2 after 4 seconds?'),
          a: L(T`Bis Sekunde 4: 3 hoch, 1 runter, \(\binom41 = 4\) Wege. Von +2 nach +${NET} in 6 Sekunden: 4 hoch, 2 runter, \(\binom62 = 15\) Wege. Nach dem Multiplikationsprinzip \(4 \cdot 15 = ${viaTwo}\) – die Hälfte aller ${paths} Wege.`,
            T`Up to second 4: 3 up, 1 down, \(\binom41 = 4\) paths. From +2 to +${NET} in 6 seconds: 4 up, 2 down, \(\binom62 = 15\) paths. By the multiplication principle \(4 \cdot 15 = ${viaTwo}\) – half of all ${paths} paths.`) },
        { q: L(`Wie viele Wege enden nach ${STEPS} Sekunden bei +3?`, `How many paths end at +3 after ${STEPS} seconds?`),
          a: L(`Keiner: Der Endstand ist oben − unten = ${STEPS} − 2 · unten und damit nach ${STEPS} Schritten immer gerade.`, `None: the final level is up − down = ${STEPS} − 2 · down, so after ${STEPS} steps it is always even.`) }
      ]
    },
    {
      id: 'wz6-i2',
      title: L('Mindestens ein Quant im Team', 'At least one quant on the team'),
      difficulty: 2,
      tags: ['counting'],
      prompt: L(`<p>Für ein neues Desk soll ein Team aus ${TEAM} Personen gebildet werden. Zur Auswahl stehen ${TRADERS} Trader und ${QUANTS} Quants. Im Team soll mindestens ein Quant sein.</p><p>Wie viele Teams sind möglich?</p>`,
        `<p>A team of ${TEAM} people is to be formed for a new desk. There are ${TRADERS} traders and ${QUANTS} quants to choose from. The team must include at least one quant.</p><p>How many teams are possible?</p>`),
      answer: teamsQuant,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Teams', 'teams'),
      mistakes: [
        { value: overcount, message: L(T`Erst einen Quant wählen (${QUANTS} Möglichkeiten), dann ${TEAM - 1} beliebige aus den übrigen ${TRADERS + QUANTS - 1} (\(\binom{${TRADERS + QUANTS - 1}}{${TEAM - 1}}\)) zählt Teams mehrfach: Ein Team mit zwei Quants entsteht auf zwei Wegen, je nachdem, welcher der „erste“ war.`, T`First choosing a quant (${QUANTS} ways) and then any ${TEAM - 1} of the remaining ${TRADERS + QUANTS - 1} (\(\binom{${TRADERS + QUANTS - 1}}{${TEAM - 1}}\)) counts teams several times: a team with two quants arises in two ways, depending on which one was “first”.`) },
        { value: exactly(1), message: L('Das sind die Teams mit genau einem Quant. Zwei, drei oder vier Quants sind auch erlaubt.', 'Those are the teams with exactly one quant. Two, three or four quants are allowed too.') },
        { value: teamsAll, message: L('Das sind alle Teams, auch die ohne Quant.', 'That is all teams, including those without a quant.') }
      ],
      hints: [
        L('„Mindestens ein“ direkt zu zählen ist fehleranfällig. Was ist das Gegenteil?', 'Counting “at least one” directly is error-prone. What is the opposite?'),
        L('Zähle alle Teams und ziehe die ab, die nur aus Tradern bestehen.', 'Count all teams and subtract those made up only of traders.'),
        L('Zur Kontrolle: Zähle getrennt die Teams mit genau 1, 2, 3 und 4 Quants.', 'As a check: count the teams with exactly 1, 2, 3 and 4 quants separately.')
      ],
      steps: [
        L(T`Alle Teams: \(\binom{${TRADERS + QUANTS}}{${TEAM}} = ${teamsAll}\).`, T`All teams: \(\binom{${TRADERS + QUANTS}}{${TEAM}} = ${teamsAll}\).`),
        L(T`Ohne Quant: \(\binom{${TRADERS}}{${TEAM}} = ${teamsNoQuant}\).`, T`Without a quant: \(\binom{${TRADERS}}{${TEAM}} = ${teamsNoQuant}\).`),
        L(`${teamsAll} − ${teamsNoQuant} = ${teamsQuant}; Kontrolle: ${exactly(1)} + ${exactly(2)} + ${exactly(3)} + ${exactly(4)} = ${teamsQuant}.`, `${teamsAll} − ${teamsNoQuant} = ${teamsQuant}; check: ${exactly(1)} + ${exactly(2)} + ${exactly(3)} + ${exactly(4)} = ${teamsQuant}.`)
      ],
      solution: L(T`<p>Das Gegenteil von „mindestens ein Quant“ ist „nur Trader“. Also:</p>\[\binom{${TRADERS + QUANTS}}{${TEAM}} - \binom{${TRADERS}}{${TEAM}} = ${teamsAll} - ${teamsNoQuant} = ${teamsQuant}.\]<p>Kontrolle über die Fälle, \(\binom{${QUANTS}}{q}\binom{${TRADERS}}{${TEAM} - q}\) Teams mit genau \(q\) Quants: \(4 \cdot 20 = ${exactly(1)}\), \(6 \cdot 15 = ${exactly(2)}\), \(4 \cdot 6 = ${exactly(3)}\) und \(1 \cdot 1 = ${exactly(4)}\), zusammen ${teamsQuant}.</p><p>Die typische Falle ist „erst einen Quant festlegen, dann den Rest frei wählen“: \(${QUANTS} \cdot \binom{${TRADERS + QUANTS - 1}}{${TEAM - 1}} = ${overcount}\). Damit wird jedes Team so oft gezählt, wie es Quants hat: \(${exactly(1)} + 2 \cdot ${exactly(2)} + 3 \cdot ${exactly(3)} + 4 \cdot ${exactly(4)} = ${overcount}\).</p>`,
        T`<p>The opposite of “at least one quant” is “traders only”. So:</p>\[\binom{${TRADERS + QUANTS}}{${TEAM}} - \binom{${TRADERS}}{${TEAM}} = ${teamsAll} - ${teamsNoQuant} = ${teamsQuant}.\]<p>Check through the cases, \(\binom{${QUANTS}}{q}\binom{${TRADERS}}{${TEAM} - q}\) teams with exactly \(q\) quants: \(4 \cdot 20 = ${exactly(1)}\), \(6 \cdot 15 = ${exactly(2)}\), \(4 \cdot 6 = ${exactly(3)}\) and \(1 \cdot 1 = ${exactly(4)}\), together ${teamsQuant}.</p><p>The typical trap is “fix one quant first, then choose the rest freely”: \(${QUANTS} \cdot \binom{${TRADERS + QUANTS - 1}}{${TEAM - 1}} = ${overcount}\). That counts every team as often as it has quants: \(${exactly(1)} + 2 \cdot ${exactly(2)} + 3 \cdot ${exactly(3)} + 4 \cdot ${exactly(4)} = ${overcount}\).</p>`),
      followUps: [
        { q: L('Wie viele Teams haben genau zwei Quants?', 'How many teams have exactly two quants?'),
          a: L(T`\(\binom42 \cdot \binom62 = 6 \cdot 15 = ${exactly(2)}\): zwei der vier Quants und zwei der sechs Trader.`, T`\(\binom42 \cdot \binom62 = 6 \cdot 15 = ${exactly(2)}\): two of the four quants and two of the six traders.`) },
        { q: L('Ohne die Quant-Bedingung: Zwei bestimmte Personen wollen nicht zusammen ins Team. Wie viele Teams gibt es dann?', 'Without the quant condition: two particular people refuse to be on the team together. How many teams are there then?'),
          a: L(T`Teams mit beiden: Die anderen 2 Plätze kommen aus 8 Personen, \(\binom82 = 28\). Also \(${teamsAll} - 28 = ${apart}\).`, T`Teams with both: the other 2 places come from 8 people, \(\binom82 = 28\). So \(${teamsAll} - 28 = ${apart}\).`) }
      ]
    },
    {
      id: 'wz6-i3',
      title: L('Zwei Paare', 'Two pairs'),
      difficulty: 2,
      tags: ['counting'],
      prompt: L(`<p>Ein Kartenspiel hat 52 Karten: 13 Werte (2 bis Ass) in je 4 Farben. Wie viele verschiedene Blätter aus 5 Karten (ohne Reihenfolge) sind „zwei Paare“ – zwei Karten eines Werts, zwei Karten eines anderen Werts und eine fünfte Karte eines dritten Werts?</p>`,
        `<p>A pack has 52 cards: 13 ranks (2 to ace) in 4 suits each. How many different 5-card hands (without order) are “two pairs” – two cards of one rank, two cards of another rank and a fifth card of a third rank?</p>`),
      answer: twoPair,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Blätter', 'hands'),
      mistakes: [
        { value: 2 * twoPair, message: L(T`\(13 \cdot 12\) zählt jedes Paar von Werten doppelt: „Könige und Siebenen“ ist dasselbe Blatt wie „Siebenen und Könige“. Die beiden Paare haben dieselbe Rolle – nimm \(\binom{13}{2}\).`, T`\(13 \cdot 12\) counts each pair of ranks twice: “kings and sevens” is the same hand as “sevens and kings”. The two pairs play the same role – use \(\binom{13}{2}\).`) },
        { value: pairRanks * pairSuits * 48, message: L('Für die fünfte Karte bleiben nicht 48, sondern 44 Karten: Eine Karte eines der beiden Paar-Werte ergäbe ein Full House.', 'For the fifth card there are not 48 but 44 cards left: a card of one of the two pair ranks would make a full house.') },
        { value: choose(13, 3) * pairSuits * 4, message: L(T`\(\binom{13}{3}\) wählt drei Werte, legt aber nicht fest, welcher davon die Einzelkarte ist. Dafür gibt es noch 3 Möglichkeiten.`, T`\(\binom{13}{3}\) chooses three ranks but does not fix which of them is the single card. There are 3 ways for that.`) }
      ],
      hints: [
        L('Baue das Blatt in Schritten: zuerst die Werte, dann die Farben.', 'Build the hand in steps: first the ranks, then the suits.'),
        L('Die beiden Paar-Werte sind gleichberechtigt. Spielt ihre Reihenfolge eine Rolle?', 'The two pair ranks play the same role. Does their order matter?'),
        L('Für die fünfte Karte: Welche Werte sind verboten?', 'For the fifth card: which ranks are forbidden?')
      ],
      steps: [
        L(T`Paar-Werte: \(\binom{13}{2} = ${pairRanks}\), ohne Reihenfolge.`, T`Pair ranks: \(\binom{13}{2} = ${pairRanks}\), without order.`),
        L(T`Farben je Paar: \(\binom42 = 6\), zusammen \(6^2 = ${pairSuits}\).`, T`Suits for each pair: \(\binom42 = 6\), together \(6^2 = ${pairSuits}\).`),
        L(`Fünfte Karte: 52 − 8 = ${fifthCard} Karten der übrigen 11 Werte.`, `Fifth card: 52 − 8 = ${fifthCard} cards of the other 11 ranks.`),
        L(T`\(${pairRanks} \cdot ${pairSuits} \cdot ${fifthCard} = ${big(twoPair)}\).`, T`\(${pairRanks} \cdot ${pairSuits} \cdot ${fifthCard} = ${big(twoPair)}\).`)
      ],
      solution: L(T`<p>Baue das Blatt Schritt für Schritt und multipliziere:</p><ul><li>Die beiden Paar-Werte: \(\binom{13}{2} = ${pairRanks}\). Ohne Reihenfolge, denn die zwei Paare haben dieselbe Rolle.</li><li>Die Farben jedes Paares: \(\binom42 = 6\), für beide \(6 \cdot 6 = ${pairSuits}\).</li><li>Die fünfte Karte: Sie darf keinen der beiden Paar-Werte haben (sonst Full House), also eine der \(52 - 8 = ${fifthCard}\) übrigen Karten.</li></ul>\[${pairRanks} \cdot ${pairSuits} \cdot ${fifthCard} = ${big(twoPair)}.\]<p>Kontrolle auf einem zweiten Weg: Wähle drei Werte, \(\binom{13}{3} = 286\), dann, welcher davon die Einzelkarte ist (3), dann die Farben: \(286 \cdot 3 \cdot 36 \cdot 4 = ${big(choose(13, 3) * 3 * 36 * 4)}\). Von allen \(\binom{52}{5} = ${big(hands)}\) Blättern sind das rund ${num(100 * twoPair / hands, 2)} %.</p>`,
        T`<p>Build the hand step by step and multiply:</p><ul><li>The two pair ranks: \(\binom{13}{2} = ${pairRanks}\). Without order, since the two pairs play the same role.</li><li>The suits of each pair: \(\binom42 = 6\), for both \(6 \cdot 6 = ${pairSuits}\).</li><li>The fifth card: it must not have either pair rank (that would be a full house), so it is one of the \(52 - 8 = ${fifthCard}\) other cards.</li></ul>\[${pairRanks} \cdot ${pairSuits} \cdot ${fifthCard} = ${big(twoPair)}.\]<p>Check a second way: choose three ranks, \(\binom{13}{3} = 286\), then which of them is the single card (3), then the suits: \(286 \cdot 3 \cdot 36 \cdot 4 = ${big(choose(13, 3) * 3 * 36 * 4)}\). Out of all \(\binom{52}{5} = ${big(hands)}\) hands that is about ${num(100 * twoPair / hands, 2)}%.</p>`),
      followUps: [
        { q: L('Wie viele Full Houses gibt es (drei Karten eines Werts und zwei eines anderen)?', 'How many full houses are there (three cards of one rank and two of another)?'),
          a: L(T`\(13 \cdot \binom43 \cdot 12 \cdot \binom42 = 13 \cdot 4 \cdot 12 \cdot 6 = ${fullHouse}\). Hier ist \(13 \cdot 12\) richtig: Drilling und Paar haben verschiedene Rollen, „drei Könige und zwei Siebenen“ ist etwas anderes als „drei Siebenen und zwei Könige“.`,
            T`\(13 \cdot \binom43 \cdot 12 \cdot \binom42 = 13 \cdot 4 \cdot 12 \cdot 6 = ${fullHouse}\). Here \(13 \cdot 12\) is right: the three of a kind and the pair play different roles, “three kings and two sevens” differs from “three sevens and two kings”.`) },
        { q: L('Und wie viele Blätter mit genau einem Paar?', 'And how many hands with exactly one pair?'),
          a: L(T`Paar-Wert 13, Farben \(\binom42 = 6\), drei weitere verschiedene Werte \(\binom{12}{3} = 220\), deren Farben \(4^3 = 64\): \(13 \cdot 6 \cdot 220 \cdot 64 = ${big(onePair)}\), rund ${num(100 * onePair / hands, 0)} % aller Blätter.`,
            T`Pair rank 13, suits \(\binom42 = 6\), three more different ranks \(\binom{12}{3} = 220\), their suits \(4^3 = 64\): \(13 \cdot 6 \cdot 220 \cdot 64 = ${big(onePair)}\), about ${num(100 * onePair / hands, 0)}% of all hands.`) }
      ]
    },
    {
      id: 'wz6-i4',
      title: L('Nie unter dem Startkurs', 'Never below the start'),
      difficulty: 3,
      tags: ['counting', 'symmetry'],
      prompt: L(`<p>Wieder bewegt sich ein Kurs jede Sekunde um einen Tick nach oben oder unten und steht nach ${STEPS} Sekunden ${NET} Ticks über dem Start. Deine Kauforder liegt einen Tick unter dem Startkurs; sie wird ausgeführt, sobald der Kurs sie erreicht.</p><p>Bei wie vielen der möglichen Kurswege wird deine Order <em>nie</em> ausgeführt?</p>`,
        `<p>Again a price moves by one tick up or down every second and stands ${NET} ticks above the start after ${STEPS} seconds. Your buy order sits one tick below the starting price; it is filled as soon as the price reaches it.</p><p>For how many of the possible price paths is your order <em>never</em> filled?</p>`),
      answer: neverBelow,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Wege', 'paths'),
      mistakes: [
        { value: paths, message: L(`Das sind alle Wege von 0 nach +${NET}. Ein Teil davon taucht unterwegs bis −1 ab und füllt deine Order.`, `That is all paths from 0 to +${NET}. Some of them dip to −1 on the way and fill your order.`) },
        { value: touching, message: L('Das sind die Wege, die −1 erreichen – also die, bei denen deine Order ausgeführt wird.', 'Those are the paths that reach −1 – the ones on which your order is filled.') },
        { value: strictlyAbove, message: L('Das zählt die Wege, die nach dem Start immer echt über dem Startkurs bleiben. Den Startkurs wieder zu berühren ist hier erlaubt; nur −1 füllt die Order.', 'That counts the paths that stay strictly above the starting price after the start. Touching the starting price again is allowed here; only −1 fills the order.') }
      ],
      hints: [
        L(`Zähle das Gegenteil: Wege von 0 nach +${NET}, die irgendwann −1 berühren.`, `Count the opposite: paths from 0 to +${NET} that touch −1 at some point.`),
        L('Spiegle bei einem solchen Weg das Stück bis zur ersten Berührung von −1 an der Linie −1. Wo beginnt der gespiegelte Weg?', 'For such a path, reflect the piece up to the first touch of −1 in the line −1. Where does the reflected path start?'),
        L(`Jeder Weg von −2 nach +${NET} muss die Linie −1 überqueren – und die Spiegelung lässt sich rückgängig machen.`, `Every path from −2 to +${NET} must cross the line −1 – and the reflection can be undone.`)
      ],
      steps: [
        L(T`Alle Wege von 0 nach +${NET}: \(\binom{${STEPS}}{${DOWNS}} = ${paths}\).`, T`All paths from 0 to +${NET}: \(\binom{${STEPS}}{${DOWNS}} = ${paths}\).`),
        L(`Spiegelungsprinzip: Die Wege, die −1 berühren, entsprechen eins zu eins den Wegen von −2 nach +${NET}.`, `Reflection principle: the paths that touch −1 correspond one to one to the paths from −2 to +${NET}.`),
        L(T`Von −2 nach +${NET}: ${STEPS - DOWNS + 1} hoch, ${DOWNS - 1} runter, also \(\binom{${STEPS}}{${DOWNS - 1}} = ${touching}\).`, T`From −2 to +${NET}: ${STEPS - DOWNS + 1} up, ${DOWNS - 1} down, so \(\binom{${STEPS}}{${DOWNS - 1}} = ${touching}\).`),
        L(`${paths} − ${touching} = ${neverBelow}.`, `${paths} − ${touching} = ${neverBelow}.`)
      ],
      solution: L(T`<p>Alle Wege von 0 nach +${NET} in ${STEPS} Sekunden: ${STEPS - DOWNS} hoch, ${DOWNS} runter, \(\binom{${STEPS}}{${DOWNS}} = ${paths}\). Davon ziehen wir die „schlechten“ Wege ab, die −1 berühren.</p><p><strong>Spiegeln.</strong> Nimm einen schlechten Weg und spiegle das Stück vom Start bis zur ersten Berührung von −1 an der Linie −1; den Rest lässt du, wie er ist. Aus dem Start 0 wird −2, das Ende bleibt +${NET}. Umgekehrt muss jeder Weg von −2 nach +${NET} die Linie −1 irgendwann treffen; spiegelst du das Stück bis dahin zurück, erhältst du einen schlechten Weg. Das ist eine Eins-zu-eins-Zuordnung, also gibt es genauso viele schlechte Wege wie Wege von −2 nach +${NET}. Die brauchen netto +${NET + 2} in ${STEPS} Schritten: ${STEPS - DOWNS + 1} hoch, ${DOWNS - 1} runter:</p>\[\binom{${STEPS}}{${DOWNS - 1}} = ${touching}, \qquad ${paths} - ${touching} = ${neverBelow}.\]<p>Kontrolle an einem kleinen Fall: 2 Schritte von 0 nach 0. Die Wege sind hoch-runter und runter-hoch, nur der erste bleibt über −1. Die Formel liefert \(\binom21 - \binom20 = 2 - 1 = 1\).</p><p>Kontrolle ganz ohne Spiegeln, mit dem Pascal-Prinzip aus Werkzeuge 6: Schreib Sekunde für Sekunde auf, wie viele Wege jede Höhe erreichen, ohne −1 zu berühren. Jede Zahl ist die Summe ihrer beiden Nachbarn eine Sekunde davor, und auf −1 steht immer 0. Nach ${STEPS - 1} Sekunden stehen so ${fromBelow} Wege bei +${NET - 1} und ${fromAbove} bei +${NET + 1}; von dort enden \(${fromBelow} + ${fromAbove} = ${fromBelow + fromAbove}\) Wege bei +${NET}.</p>`,
        T`<p>All paths from 0 to +${NET} in ${STEPS} seconds: ${STEPS - DOWNS} up, ${DOWNS} down, \(\binom{${STEPS}}{${DOWNS}} = ${paths}\). From these we subtract the “bad” paths that touch −1.</p><p><strong>Reflect.</strong> Take a bad path and reflect the piece from the start to the first touch of −1 in the line −1; leave the rest as it is. The start 0 becomes −2, the end stays +${NET}. Conversely, every path from −2 to +${NET} must hit the line −1 at some point; reflecting the piece up to there back gives a bad path. This is a one-to-one correspondence, so there are as many bad paths as paths from −2 to +${NET}. Those need +${NET + 2} net in ${STEPS} steps: ${STEPS - DOWNS + 1} up, ${DOWNS - 1} down:</p>\[\binom{${STEPS}}{${DOWNS - 1}} = ${touching}, \qquad ${paths} - ${touching} = ${neverBelow}.\]<p>Check on a small case: 2 steps from 0 to 0. The paths are up-down and down-up; only the first stays above −1. The formula gives \(\binom21 - \binom20 = 2 - 1 = 1\).</p><p>A check without any reflecting, using the Pascal rule of Toolkit 6: write down second by second how many paths reach each level without touching −1. Each number is the sum of its two neighbours one second earlier, and −1 always gets 0. After ${STEPS - 1} seconds this gives ${fromBelow} paths at +${NET - 1} and ${fromAbove} at +${NET + 1}; from there \(${fromBelow} + ${fromAbove} = ${fromBelow + fromAbove}\) paths end at +${NET}.</p>`),
      followUps: [
        { q: L('Wie viele der Wege bleiben nach dem Start sogar immer echt über dem Startkurs?', 'How many of the paths even stay strictly above the starting price after the start?'),
          a: L(T`Der erste Schritt muss nach oben gehen; danach darf der Weg von +1 nach +${NET} in ${STEPS - 1} Schritten die 0 nicht berühren. Wieder spiegeln: \(\binom{${STEPS - 1}}{${DOWNS}} - \binom{${STEPS - 1}}{${DOWNS - 1}} = ${choose(STEPS - 1, DOWNS)} - ${choose(STEPS - 1, DOWNS - 1)} = ${strictlyAbove}\). Das ist genau der Anteil \(\tfrac{${NET}}{${STEPS}}\) aller ${paths} Wege (Ballot-Formel).`,
            T`The first step must go up; after that the path from +1 to +${NET} in ${STEPS - 1} steps must not touch 0. Reflect again: \(\binom{${STEPS - 1}}{${DOWNS}} - \binom{${STEPS - 1}}{${DOWNS - 1}} = ${choose(STEPS - 1, DOWNS)} - ${choose(STEPS - 1, DOWNS - 1)} = ${strictlyAbove}\). That is exactly the share \(\tfrac{${NET}}{${STEPS}}\) of all ${paths} paths (the ballot formula).`) },
        { q: L('Allgemein: n Schritte, Endstand +k mit k ≥ 0. Wie viele Wege berühren −1 nie?', 'In general: n steps, final level +k with k ≥ 0. How many paths never touch −1?'),
          a: L(T`Mit \(d = \tfrac{n-k}{2}\) Abwärtsschritten: \(\binom{n}{d} - \binom{n}{d-1}\). Die Spiegelung an −1 verschiebt den Start auf −2 und kostet genau einen Abwärtsschritt.`, T`With \(d = \tfrac{n-k}{2}\) down-steps: \(\binom{n}{d} - \binom{n}{d-1}\). Reflecting in −1 moves the start to −2 and costs exactly one down-step.`) }
      ]
    }
  ]);

  // ---------- Level 7: Vektoren und Matrizen ----------

  // Baskets A = X + Y, B = Y + Z, C = X + Z; the client wants X + 2Y + 3Z.
  const PA = 30;
  const PB = 50;
  const PC = 40;
  const allThree = (PA + PB + PC) / 2;                                 // x + y + z = 60
  const px = allThree - PB;                                            // 10
  const py = allThree - PC;                                            // 20
  const pz = allThree - PA;                                            // 30
  const client = px + 2 * py + 3 * pz;                                 // 140
  const hedge = 2 * PB + PC;                                           // 2B + C replicates the client's basket

  // 2P − Q need not be stochastic: P = I and Q the cyclic shift.
  const ID3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const SHIFT = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  const twoPminusQ = ID3.map((row, i) => row.map((x, j) => 2 * x - SHIFT[i][j]));

  // Trades only at the bid 99 and the ask 101: 80 lots, cash +1080.
  const BID = 99;
  const ASK = 101;
  const LOTS = 80;
  const CASH = 1080;
  const sold = (CASH + BID * LOTS) / (ASK + BID);                      // 101y − 99(80 − y) = 1080: 45
  const bought = LOTS - sold;                                          // 35
  const position = bought - sold;                                      // −10
  const MID = (BID + ASK) / 2;                                         // 100
  const pnlMid = CASH + position * MID;                                // 80 = 80 lots · €1
  const cashFlat = LOTS * (ASK - MID);                                 // the cash if bought = sold: 80

  // Calm/hectic with P = [[1 − a, a], [0.4, 0.6]]; +3 cents per calm, −5 cents per hectic minute.
  const BACK = 0.4;
  const GAIN = 3;
  const LOSS = 5;
  const longRun = (a) => [BACK / (a + BACK), a / (a + BACK)];
  const pnlLong = (a) => GAIN * longRun(a)[0] - LOSS * longRun(a)[1];
  const A_NOW = 0.1;
  const aBreak = BACK * GAIN / LOSS;                                   // 3 π1 = 5 π2 ⇔ 3 · 0.4 = 5a: 0.24
  const lossMax = GAIN * longRun(A_NOW)[0] / longRun(A_NOW)[1];        // largest bearable loss at a = 0.1: 12

  register(7, [
    {
      id: 'wz7-i1',
      title: L('Ein Korb, den niemand quotiert', 'A basket nobody quotes'),
      difficulty: 1,
      tags: ['linearity', 'market-making'],
      prompt: L(`<p>Drei Aktien X, Y und Z. Am Markt werden drei Körbe gehandelt: Korb A (je eine X und eine Y) kostet ${PA} €, Korb B (je eine Y und eine Z) kostet ${PB} €, Korb C (je eine X und eine Z) kostet ${PC} €. Ein Kunde fragt dich nach einem Preis für einen Korb aus einer X, zwei Y und drei Z.</p><p>Was ist dieser Korb fair wert?</p>`,
        `<p>Three shares X, Y and Z. Three baskets trade in the market: basket A (one X and one Y) costs €${PA}, basket B (one Y and one Z) costs €${PB}, basket C (one X and one Z) costs €${PC}. A client asks you for a price on a basket of one X, two Y and three Z.</p><p>What is this basket fairly worth?</p>`),
      answer: client,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: '€',
      mistakes: [
        { value: 6 * allThree / 3, message: L(`Das wäre richtig, wenn alle drei Aktien gleich viel kosteten (je ${allThree / 3} €). Bestimme die Einzelpreise aus dem Gleichungssystem.`, `That would be right if all three shares cost the same (€${allThree / 3} each). Find the single prices from the system of equations.`) },
        { value: allThree, message: L('Das ist der Preis von je einer X, Y und Z. Der Kunde will eine X, zwei Y und drei Z.', 'That is the price of one X, one Y and one Z. The client wants one X, two Y and three Z.') }
      ],
      hints: [
        L(T`Drei Preise, drei Gleichungen: \(x + y = ${PA}\), \(y + z = ${PB}\), \(x + z = ${PC}\).`, T`Three prices, three equations: \(x + y = ${PA}\), \(y + z = ${PB}\), \(x + z = ${PC}\).`),
        L('Ein Trick für dieses symmetrische System: Addiere alle drei Gleichungen.', 'A trick for this symmetric system: add all three equations.'),
        L('Oder ganz ohne Einzelpreise: Lässt sich der Kundenkorb aus den Körben A, B und C zusammensetzen?', 'Or without any single prices: can the client’s basket be put together from the baskets A, B and C?')
      ],
      steps: [
        L(T`Summe der Gleichungen: \(2(x + y + z) = ${PA + PB + PC}\), also \(x + y + z = ${allThree}\).`, T`Sum of the equations: \(2(x + y + z) = ${PA + PB + PC}\), so \(x + y + z = ${allThree}\).`),
        L(T`Einzelpreise: \(z = ${allThree} - ${PA} = ${pz}\), \(x = ${allThree} - ${PB} = ${px}\), \(y = ${allThree} - ${PC} = ${py}\).`, T`Single prices: \(z = ${allThree} - ${PA} = ${pz}\), \(x = ${allThree} - ${PB} = ${px}\), \(y = ${allThree} - ${PC} = ${py}\).`),
        L(T`Kundenkorb: \(${px} + 2 \cdot ${py} + 3 \cdot ${pz} = ${client}\) €.`, T`Client’s basket: \(${px} + 2 \cdot ${py} + 3 \cdot ${pz} = ${client}\) euros.`),
        L(T`Kontrolle: Der Kundenkorb ist \(2B + C\), und das kostet \(2 \cdot ${PB} + ${PC} = ${hedge}\) €.`, T`Check: the client’s basket is \(2B + C\), which costs \(2 \cdot ${PB} + ${PC} = ${hedge}\) euros.`)
      ],
      solution: L(T`<p>Mit den Preisen \(x, y, z\) der drei Aktien gilt</p>\[x + y = ${PA}, \quad y + z = ${PB}, \quad x + z = ${PC}.\]<p>Das System ist symmetrisch, also lohnt es sich, alle drei Gleichungen zu addieren: \(2(x + y + z) = ${PA + PB + PC}\), also \(x + y + z = ${allThree}\). Zieht man davon je eine Gleichung ab, folgen</p>\[z = ${pz}, \quad x = ${px}, \quad y = ${py}.\]<p>Der Kundenkorb kostet \(x + 2y + 3z = ${px} + ${2 * py} + ${3 * pz} = ${client}\) €.</p><p>Für einen Händler noch wichtiger: Der Kundenkorb lässt sich aus gehandelten Körben nachbauen. \(2B + C\) enthält \(2(Y + Z) + (X + Z) = X + 2Y + 3Z\) und kostet \(2 \cdot ${PB} + ${PC} = ${hedge}\) €. Das bestätigt das Ergebnis, und es ist zugleich die Absicherung: Jeder andere Preis würde einer Seite einen Gewinn ohne Risiko schenken.</p>`,
        T`<p>With the prices \(x, y, z\) of the three shares,</p>\[x + y = ${PA}, \quad y + z = ${PB}, \quad x + z = ${PC}.\]<p>The system is symmetric, so it pays to add all three equations: \(2(x + y + z) = ${PA + PB + PC}\), so \(x + y + z = ${allThree}\). Subtracting one equation at a time gives</p>\[z = ${pz}, \quad x = ${px}, \quad y = ${py}.\]<p>The client’s basket costs \(x + 2y + 3z = ${px} + ${2 * py} + ${3 * pz} = ${client}\) euros.</p><p>Even more important for a trader: the client’s basket can be rebuilt from baskets that trade. \(2B + C\) contains \(2(Y + Z) + (X + Z) = X + 2Y + 3Z\) and costs \(2 \cdot ${PB} + ${PC} = ${hedge}\) euros. That confirms the result, and it is also the hedge: any other price would hand one side a profit without risk.</p>`),
      followUps: [
        { q: L(`Du verkaufst dem Kunden den Korb für ${client} € plus einen kleinen Aufschlag. Wie sicherst du dich ab?`, `You sell the client the basket for €${client} plus a small mark-up. How do you hedge?`),
          a: L(`Kaufe zwei Körbe B und einen Korb C für zusammen ${hedge} €. Sie enthalten genau eine X, zwei Y und drei Z; dein Risiko ist weg, und der Aufschlag ist dein Gewinn.`, `Buy two baskets B and one basket C for €${hedge} in total. They contain exactly one X, two Y and three Z; your risk is gone, and the mark-up is your profit.`) },
        { q: L('Jemand will dir Körbe aus je einer X, Y und Z abkaufen und bietet 65 € pro Korb. Was tust du?', 'Someone wants to buy baskets of one X, one Y and one Z from you and offers €65 a basket. What do you do?'),
          a: L(`Fair sind ${allThree} €, denn A + B + C enthält jede Aktie genau zweimal. Verkaufe ihm zwei solche Körbe für 130 € und kaufe A, B und C für zusammen ${PA + PB + PC} €: Du lieferst genau, was du gekauft hast, und behältst 10 € ohne Risiko.`, `The fair price is €${allThree}, since A + B + C contains each share exactly twice. Sell this buyer two such baskets for €130 and buy A, B and C for €${PA + PB + PC} in total: you deliver exactly what you bought and keep €10 without risk.`) }
      ]
    },
    {
      id: 'wz7-i2',
      title: L('Was bleibt stochastisch?', 'What stays stochastic?'),
      difficulty: 2,
      tags: ['markov'],
      type: 'choice',
      prompt: L(T`<p>\(P\) und \(Q\) sind stochastische 3×3-Matrizen: Alle Einträge sind \(\ge 0\), und jede Zeile summiert sich zu 1. Welche der folgenden Matrizen ist <em>nicht</em> in jedem Fall stochastisch?</p>`,
        T`<p>\(P\) and \(Q\) are stochastic 3×3 matrices: all entries are \(\ge 0\), and every row sums to 1. Which of the following matrices is <em>not</em> stochastic in every case?</p>`),
      options: [
        { value: 'pq', label: m('PQ'),
          why: L('Ein Eintrag von PQ ist eine Summe von Produkten nicht-negativer Zahlen. Und jede Zeile von PQ ist eine Mischung der Zeilen von Q mit den Gewichten einer Zeile von P – ihre Summe ist 1.', 'An entry of PQ is a sum of products of non-negative numbers. And every row of PQ is a mixture of the rows of Q with the weights of one row of P – its sum is 1.') },
        { value: 'avg', label: m(T`\tfrac12(P + Q)`),
          why: L(T`Die Einträge sind Mittelwerte nicht-negativer Zahlen, die Zeilensummen \(\tfrac12(1 + 1) = 1\).`, T`The entries are averages of non-negative numbers, the row sums \(\tfrac12(1 + 1) = 1\).`) },
        { value: 'cube', label: m('P^3'),
          why: L(T`\(P^3 = (PP)P\) ist ein Produkt stochastischer Matrizen und damit stochastisch, wie PQ.`, T`\(P^3 = (PP)P\) is a product of stochastic matrices and so stochastic, like PQ.`) },
        { value: 'comb', label: m('2P - Q') }
      ],
      answer: 'comb',
      hints: [
        L('Prüfe für jede Matrix beide Bedingungen getrennt: Einträge nicht negativ und Zeilensummen gleich 1.', 'Check both conditions separately for each matrix: entries not negative and row sums equal to 1.'),
        L(T`Die Zeilensummen einer Matrix \(M\) stehen im Spaltenvektor \(M \cdot (1, 1, 1)^T\). Was ergibt \(P \cdot (1, 1, 1)^T\)?`, T`The row sums of a matrix \(M\) are the column vector \(M \cdot (1, 1, 1)^T\). What is \(P \cdot (1, 1, 1)^T\)?`),
        L('Eine Bedingung kann erfüllt sein und die andere nicht. Probiere einfache Beispiele wie die Einheitsmatrix.', 'One condition can hold while the other fails. Try simple examples such as the identity matrix.')
      ],
      steps: [
        L(T`Zeilensummen: Mit \(\mathbf 1 = (1, 1, 1)^T\) ist \(P\mathbf 1 = Q\mathbf 1 = \mathbf 1\); daraus folgt \(PQ\mathbf 1 = \mathbf 1\), \(\tfrac12(P + Q)\mathbf 1 = \mathbf 1\) und sogar \((2P - Q)\mathbf 1 = \mathbf 1\).`, T`Row sums: with \(\mathbf 1 = (1, 1, 1)^T\), \(P\mathbf 1 = Q\mathbf 1 = \mathbf 1\); hence \(PQ\mathbf 1 = \mathbf 1\), \(\tfrac12(P + Q)\mathbf 1 = \mathbf 1\) and even \((2P - Q)\mathbf 1 = \mathbf 1\).`),
        L('Nicht-Negativität: Produkte, Summen und Mittelwerte nicht-negativer Zahlen sind nicht negativ, eine Differenz kann negativ sein.', 'Non-negativity: products, sums and averages of non-negative numbers are not negative, a difference can be.'),
        L(T`Gegenbeispiel: \(P = I\) und \(Q\) die zyklische Verschiebung ergeben in \(2P - Q\) Einträge \(-1\).`, T`Counterexample: \(P = I\) and \(Q\) the cyclic shift give entries \(-1\) in \(2P - Q\).`)
      ],
      solution: L(T`<p>Eine Matrix ist stochastisch, wenn <em>beide</em> Bedingungen gelten: keine negativen Einträge, und jede Zeile summiert sich zu 1.</p><p><strong>Zeilensummen.</strong> Die Zeilensummen von \(M\) bilden den Spaltenvektor \(M\mathbf 1\) mit \(\mathbf 1 = (1, 1, 1)^T\). Für stochastische Matrizen ist \(P\mathbf 1 = Q\mathbf 1 = \mathbf 1\). Also \(PQ\mathbf 1 = P(Q\mathbf 1) = P\mathbf 1 = \mathbf 1\), ebenso für \(P^3\), \(\tfrac12(P+Q)\mathbf 1 = \mathbf 1\) – und auch \((2P - Q)\mathbf 1 = 2\cdot\mathbf 1 - \mathbf 1 = \mathbf 1\). Die Zeilensummen verraten den Kandidaten also nicht.</p><p><strong>Vorzeichen.</strong> In \(PQ\), \(P^3\) und \(\tfrac12(P+Q)\) entstehen Einträge nur durch Malnehmen und Addieren nicht-negativer Zahlen. In \(2P - Q\) wird subtrahiert. Gegenbeispiel mit \(P = I\) und der zyklischen Verschiebung \(Q\):</p>\[2I - ${mat(SHIFT)} = ${mat(twoPminusQ)}.\]<p>Die Zeilensummen sind 1, aber die Einträge \(-1\) sind keine Wahrscheinlichkeiten. Also ist <strong>\(2P - Q\)</strong> nicht in jedem Fall stochastisch.</p>`,
        T`<p>A matrix is stochastic if <em>both</em> conditions hold: no negative entries, and every row sums to 1.</p><p><strong>Row sums.</strong> The row sums of \(M\) form the column vector \(M\mathbf 1\) with \(\mathbf 1 = (1, 1, 1)^T\). For stochastic matrices \(P\mathbf 1 = Q\mathbf 1 = \mathbf 1\). So \(PQ\mathbf 1 = P(Q\mathbf 1) = P\mathbf 1 = \mathbf 1\), likewise for \(P^3\), \(\tfrac12(P+Q)\mathbf 1 = \mathbf 1\) – and also \((2P - Q)\mathbf 1 = 2\cdot\mathbf 1 - \mathbf 1 = \mathbf 1\). So the row sums do not give the candidate away.</p><p><strong>Signs.</strong> In \(PQ\), \(P^3\) and \(\tfrac12(P+Q)\), entries arise only by multiplying and adding non-negative numbers. In \(2P - Q\) you subtract. A counterexample with \(P = I\) and the cyclic shift \(Q\):</p>\[2I - ${mat(SHIFT)} = ${mat(twoPminusQ)}.\]<p>The row sums are 1, but the entries \(-1\) are not probabilities. So <strong>\(2P - Q\)</strong> is not stochastic in every case.</p>`),
      followUps: [
        { q: L(T`Für welche Zahlen \(t\) ist \(tP + (1 - t)Q\) für alle stochastischen \(P, Q\) stochastisch?`, T`For which numbers \(t\) is \(tP + (1 - t)Q\) stochastic for all stochastic \(P, Q\)?`),
          a: L(T`Genau für \(0 \le t \le 1\): Dann ist es eine Mischung mit nicht-negativen Gewichten. Für \(t > 1\) liefert \(P = I\), \(Q\) = Verschiebung negative Einträge \(1 - t\), für \(t < 0\) entsprechend \(t\) selbst.`, T`Exactly for \(0 \le t \le 1\): then it is a mixture with non-negative weights. For \(t > 1\), \(P = I\) and \(Q\) = shift give negative entries \(1 - t\); for \(t < 0\), the entry \(t\) itself is negative.`) },
        { q: L('Eine Matrix hat nicht-negative Einträge, und jede Spalte summiert sich zu 1. Ist sie stochastisch?', 'A matrix has non-negative entries, and every column sums to 1. Is it stochastic?'),
          a: L(T`Nicht unbedingt: \(\begin{pmatrix}1 & 1 \\ 0 & 0\end{pmatrix}\) hat Spaltensummen 1, aber Zeilensummen 2 und 0. In der Konvention \(p_{n+1} = p_n P\) mit Zeilenvektoren zählen die Zeilen.`, T`Not necessarily: \(\begin{pmatrix}1 & 1 \\ 0 & 0\end{pmatrix}\) has column sums 1 but row sums 2 and 0. In the convention \(p_{n+1} = p_n P\) with row vectors, the rows count.`) }
      ]
    },
    {
      id: 'wz7-i3',
      title: L('Die Position aus der Kasse', 'The position from the cash'),
      difficulty: 2,
      tags: ['linearity', 'market-making'],
      prompt: L(`<p>Du hast heute als Market Maker nur zu zwei Preisen gehandelt: Du hast zu ${BID} € gekauft (dein Bid) und zu ${ASK} € verkauft (dein Ask), zusammen ${LOTS} Lots. Dein Kassenbestand aus diesen Geschäften ist +${num(CASH)} € (Einnahmen minus Ausgaben). Du hast den Tag ohne Position begonnen.</p><p>Wie groß ist deine Position am Ende des Tages? (Long positiv, short negativ.)</p>`,
        `<p>As a market maker you traded at only two prices today: you bought at €${BID} (your bid) and sold at €${ASK} (your ask), ${LOTS} lots in total. Your cash from these trades is +€${num(CASH)} (receipts minus payments). You started the day with no position.</p><p>What is your position at the end of the day? (Long positive, short negative.)</p>`),
      answer: position,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: 'Lots',
      answerText: L(`${num(position)}, also ${-position} Lots short`, `${num(position)}, that is ${-position} lots short`),
      mistakes: [
        { value: -position, message: L('Die Größe stimmt, das Vorzeichen nicht: Du hast mehr verkauft als gekauft, also bist du short.', 'The size is right, the sign is not: you sold more than you bought, so you are short.') },
        { value: sold, message: L('Das ist die Zahl der verkauften Lots. Gefragt ist gekauft minus verkauft.', 'That is the number of lots sold. The question asks for bought minus sold.') },
        { value: bought, message: L('Das ist die Zahl der gekauften Lots. Gefragt ist gekauft minus verkauft.', 'That is the number of lots bought. The question asks for bought minus sold.') }
      ],
      hints: [
        L('Nenne die gekauften Lots x und die verkauften y. Welche zwei Gleichungen kennst du?', 'Call the lots bought x and the lots sold y. Which two equations do you know?'),
        L(`Kasse: Jeder Verkauf bringt ${ASK} €, jeder Kauf kostet ${BID} €.`, `Cash: every sale brings in €${ASK}, every purchase costs €${BID}.`),
        L(`Oder geschickter: Schreib ${ASK} = ${MID} + 1 und ${BID} = ${MID} − 1.`, `Or more cleverly: write ${ASK} = ${MID} + 1 and ${BID} = ${MID} − 1.`)
      ],
      steps: [
        L(T`\(x + y = ${LOTS}\) und \(${ASK}y - ${BID}x = ${CASH}\).`, T`\(x + y = ${LOTS}\) and \(${ASK}y - ${BID}x = ${CASH}\).`),
        L(T`Einsetzen: \(${ASK}y - ${BID}(${LOTS} - y) = ${ASK + BID}y - ${BID * LOTS} = ${CASH}\), also \(y = ${sold}\), \(x = ${bought}\).`, T`Substitute: \(${ASK}y - ${BID}(${LOTS} - y) = ${ASK + BID}y - ${BID * LOTS} = ${CASH}\), so \(y = ${sold}\), \(x = ${bought}\).`),
        L(T`Position \(x - y = ${position}\): ${-position} Lots short.`, T`Position \(x - y = ${position}\): ${-position} lots short.`),
        L(T`Kontrolle: \(${sold} \cdot ${ASK} - ${bought} \cdot ${BID} = ${sold * ASK} - ${bought * BID} = ${CASH}\).`, T`Check: \(${sold} \cdot ${ASK} - ${bought} \cdot ${BID} = ${sold * ASK} - ${bought * BID} = ${CASH}\).`)
      ],
      solution: L(T`<p>Mit \(x\) gekauften und \(y\) verkauften Lots:</p>\[\begin{aligned} x + y &= ${LOTS} \\ ${ASK}y - ${BID}x &= ${CASH}. \end{aligned}\]<p>Setzt man \(x = ${LOTS} - y\) ein, wird daraus \(${ASK + BID}y - ${BID * LOTS} = ${CASH}\), also \(y = ${sold}\) und \(x = ${bought}\). Die Position ist \(x - y = ${position}\): Du bist <strong>${-position} Lots short</strong>.</p><p>Eleganter mit dem Mittelkurs ${MID} €: Jeder Verkauf bringt \(${MID} + 1\), jeder Kauf kostet \(${MID} - 1\). Damit ist</p>\[\text{Kasse} = ${MID}(y - x) + 1 \cdot (x + y) = -${MID} \cdot \text{Position} + ${LOTS},\]<p>also Position \(= \tfrac{${LOTS} - ${CASH}}{${MID}} = ${position}\). Kontrolle: \(${sold} \cdot ${ASK} - ${bought} \cdot ${BID} = ${sold * ASK} - ${bought * BID} = ${CASH}\).</p>`,
        T`<p>With \(x\) lots bought and \(y\) lots sold:</p>\[\begin{aligned} x + y &= ${LOTS} \\ ${ASK}y - ${BID}x &= ${CASH}. \end{aligned}\]<p>Substituting \(x = ${LOTS} - y\) gives \(${ASK + BID}y - ${BID * LOTS} = ${CASH}\), so \(y = ${sold}\) and \(x = ${bought}\). The position is \(x - y = ${position}\): you are <strong>${-position} lots short</strong>.</p><p>More elegantly with the mid-price of €${MID}: every sale brings in \(${MID} + 1\), every purchase costs \(${MID} - 1\). So</p>\[\text{cash} = ${MID}(y - x) + 1 \cdot (x + y) = -${MID} \cdot \text{position} + ${LOTS},\]<p>and the position is \(\tfrac{${LOTS} - ${CASH}}{${MID}} = ${position}\). Check: \(${sold} \cdot ${ASK} - ${bought} \cdot ${BID} = ${sold * ASK} - ${bought * BID} = ${CASH}\).</p>`),
      followUps: [
        { q: L(`Wie hoch ist dein Gewinn, wenn du die Position zum Mittelkurs ${MID} € bewertest?`, `What is your profit if you value the position at the mid-price of €${MID}?`),
          a: L(T`Kasse plus Wert der Position: \(${CASH} + (${position}) \cdot ${MID} = ${pnlMid}\) € – genau ${LOTS} Lots mal 1 € halber Spread. Jedes Geschäft zu Bid oder Ask verdient gegenüber dem Mittelkurs den halben Spread, egal in welche Richtung.`,
            T`Cash plus the value of the position: \(${CASH} + (${position}) \cdot ${MID} = ${pnlMid}\) euros – exactly ${LOTS} lots times €1 of half-spread. Every trade at the bid or the ask earns half the spread against the mid, whichever the direction.`) },
        { q: L('Welcher Kassenbestand hätte bedeutet, dass du am Abend flach bist?', 'Which cash balance would have meant that you are flat in the evening?'),
          a: L(T`Position 0 heißt \(x = y = ${LOTS / 2}\), also Kasse \(${LOTS / 2} \cdot ${ASK} - ${LOTS / 2} \cdot ${BID} = ${cashFlat}\) € – der reine Spread-Ertrag. Jeder Euro Kasse darüber hinaus steht für \(\tfrac{1}{${MID}}\) Lot short.`,
            T`Position 0 means \(x = y = ${LOTS / 2}\), so cash \(${LOTS / 2} \cdot ${ASK} - ${LOTS / 2} \cdot ${BID} = ${cashFlat}\) euros – the pure spread income. Every euro of cash beyond that stands for \(\tfrac{1}{${MID}}\) lot short.`) }
      ]
    },
    {
      id: 'wz7-i4',
      title: L('Wann kippt die Strategie?', 'When does the strategy turn?'),
      difficulty: 3,
      tags: ['markov', 'market-making'],
      prompt: L(T`<p>Ein Markt ist jede Minute ruhig oder hektisch, mit der Übergangsmatrix (Reihenfolge: ruhig, hektisch)</p>\[P = \begin{pmatrix} 1 - a & a \\ ${tex(BACK)} & ${tex(1 - BACK)} \end{pmatrix}.\]<p>Deine Strategie verdient in einer ruhigen Minute ${GAIN} Cent und verliert in einer hektischen ${LOSS} Cent. Heute ist \(a = ${tex(A_NOW)}\), und auf lange Sicht verdienst du ${num(pnlLong(A_NOW))} Cent pro Minute.</p><p>Wie groß darf \(a\) höchstens werden, bevor die Strategie auf lange Sicht Geld verliert?</p>`,
        T`<p>Each minute a market is calm or hectic, with the transition matrix (order: calm, hectic)</p>\[P = \begin{pmatrix} 1 - a & a \\ ${tex(BACK)} & ${tex(1 - BACK)} \end{pmatrix}.\]<p>Your strategy earns ${GAIN} cents in a calm minute and loses ${LOSS} cents in a hectic one. Today \(a = ${tex(A_NOW)}\), and in the long run you earn ${num(pnlLong(A_NOW))} cents per minute.</p><p>How large may \(a\) become at most before the strategy loses money in the long run?</p>`),
      answer: aBreak,
      mistakes: [
        { value: GAIN / (GAIN + LOSS), message: L(T`\(\tfrac38\) ist der Anteil hektischer Minuten, bei dem sich Gewinn und Verlust ausgleichen – oder das Ergebnis eines einzigen Schritts ab „ruhig“. Auf lange Sicht zählt der Fixvektor, und der hängt auch von ${num(BACK)} ab.`, T`\(\tfrac38\) is the share of hectic minutes at which profit and loss balance – or the result of a single step from “calm”. In the long run the fixed vector counts, and it also depends on ${num(BACK)}.`) },
        { value: BACK * LOSS / GAIN, message: L(T`Du hast die Rollen vertauscht: Für Gleichstand müssen \(\tfrac58\) der Minuten ruhig sein, nicht \(\tfrac38\).`, T`You swapped the roles: for break-even \(\tfrac58\) of the minutes must be calm, not \(\tfrac38\).`) }
      ],
      hints: [
        L(T`Wie hängt der langfristige Anteil ruhiger Minuten von \(a\) ab? Löse \(\pi P = \pi\) mit \(\pi_1 + \pi_2 = 1\).`, T`How does the long-run share of calm minutes depend on \(a\)? Solve \(\pi P = \pi\) with \(\pi_1 + \pi_2 = 1\).`),
        L(T`Gewinn pro Minute auf lange Sicht: \(${GAIN}\pi_1 - ${LOSS}\pi_2\). Wann ist das null?`, T`Profit per minute in the long run: \(${GAIN}\pi_1 - ${LOSS}\pi_2\). When is that zero?`),
        L(T`Bestimme zuerst den nötigen Anteil ruhiger Minuten, dann \(a\) daraus.`, T`First find the share of calm minutes you need, then \(a\) from it.`)
      ],
      steps: [
        L(T`Fixvektor: \(a\,\pi_1 = ${tex(BACK)}\,\pi_2\), also \(\pi = \left(\tfrac{${tex(BACK)}}{a + ${tex(BACK)}}${SEP}\tfrac{a}{a + ${tex(BACK)}}\right)\).`, T`Fixed vector: \(a\,\pi_1 = ${tex(BACK)}\,\pi_2\), so \(\pi = \left(\tfrac{${tex(BACK)}}{a + ${tex(BACK)}}${SEP}\tfrac{a}{a + ${tex(BACK)}}\right)\).`),
        L(T`Kontrolle für \(a = ${tex(A_NOW)}\): \(\pi = ${vec(longRun(A_NOW))}\), Gewinn \(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} - ${LOSS} \cdot ${tex(longRun(A_NOW)[1])} = ${tex(pnlLong(A_NOW))}\) Cent.`, T`Check for \(a = ${tex(A_NOW)}\): \(\pi = ${vec(longRun(A_NOW))}\), profit \(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} - ${LOSS} \cdot ${tex(longRun(A_NOW)[1])} = ${tex(pnlLong(A_NOW))}\) cents.`),
        L(T`Gleichstand: \(${GAIN}\pi_1 = ${LOSS}\pi_2\), also \(\pi_2 = \tfrac38\) und \(\pi_1 = \tfrac58\).`, T`Break-even: \(${GAIN}\pi_1 = ${LOSS}\pi_2\), so \(\pi_2 = \tfrac38\) and \(\pi_1 = \tfrac58\).`),
        L(T`\(\tfrac{a}{a + ${tex(BACK)}} = \tfrac38 \Rightarrow 8a = 3a + ${tex(3 * BACK)} \Rightarrow a = ${tex(aBreak)}\).`, T`\(\tfrac{a}{a + ${tex(BACK)}} = \tfrac38 \Rightarrow 8a = 3a + ${tex(3 * BACK)} \Rightarrow a = ${tex(aBreak)}\).`)
      ],
      solution: L(T`<p><strong>Der Fixvektor in Abhängigkeit von a.</strong> Die erste Gleichung von \(\pi P = \pi\) lautet \(\pi_1 = (1 - a)\pi_1 + ${tex(BACK)}\pi_2\), also</p>\[a\,\pi_1 = ${tex(BACK)}\,\pi_2.\]<p>(Auf lange Sicht wechselt der Markt gleich oft von ruhig nach hektisch wie zurück.) Mit \(\pi_1 + \pi_2 = 1\):</p>\[\pi = \left(\frac{${tex(BACK)}}{a + ${tex(BACK)}}${SEP}\frac{a}{a + ${tex(BACK)}}\right).\]<p>Für \(a = ${tex(A_NOW)}\) ist \(\pi = ${vec(longRun(A_NOW))}\) und der Gewinn \(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} - ${LOSS} \cdot ${tex(longRun(A_NOW)[1])} = ${tex(pnlLong(A_NOW))}\) Cent pro Minute, wie angegeben.</p><p><strong>Gleichstand.</strong> \(${GAIN}\pi_1 - ${LOSS}\pi_2 = 0\) mit \(\pi_1 + \pi_2 = 1\) ergibt \(\pi_2 = \tfrac38\). Also</p>\[\begin{aligned} \frac{a}{a + ${tex(BACK)}} &= \frac38 \\ 8a &= 3a + ${tex(3 * BACK)} \\ a &= ${tex(aBreak)}. \end{aligned}\]<p>Bis \(a = ${tex(aBreak)}\) verdient die Strategie auf lange Sicht, darüber verliert sie. Kontrolle: \(a = ${tex(aBreak)}\) ergibt \(\pi = ${vec(longRun(aBreak), 3)}\) und \(${GAIN} \cdot ${tex(longRun(aBreak)[0], 3)} - ${LOSS} \cdot ${tex(longRun(aBreak)[1], 3)} = 0\). Der Spielraum ist begrenzt: Steigt die Wahrscheinlichkeit für den Wechsel ruhig → hektisch auf das \(${tex(aBreak / A_NOW, 1)}\)-Fache, ist der ganze Gewinn weg.</p>`,
        T`<p><strong>The fixed vector as a function of a.</strong> The first equation of \(\pi P = \pi\) reads \(\pi_1 = (1 - a)\pi_1 + ${tex(BACK)}\pi_2\), so</p>\[a\,\pi_1 = ${tex(BACK)}\,\pi_2.\]<p>(In the long run the market switches from calm to hectic as often as back.) With \(\pi_1 + \pi_2 = 1\):</p>\[\pi = \left(\frac{${tex(BACK)}}{a + ${tex(BACK)}}${SEP}\frac{a}{a + ${tex(BACK)}}\right).\]<p>For \(a = ${tex(A_NOW)}\), \(\pi = ${vec(longRun(A_NOW))}\) and the profit is \(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} - ${LOSS} \cdot ${tex(longRun(A_NOW)[1])} = ${tex(pnlLong(A_NOW))}\) cents per minute, as stated.</p><p><strong>Break-even.</strong> \(${GAIN}\pi_1 - ${LOSS}\pi_2 = 0\) with \(\pi_1 + \pi_2 = 1\) gives \(\pi_2 = \tfrac38\). So</p>\[\begin{aligned} \frac{a}{a + ${tex(BACK)}} &= \frac38 \\ 8a &= 3a + ${tex(3 * BACK)} \\ a &= ${tex(aBreak)}. \end{aligned}\]<p>Up to \(a = ${tex(aBreak)}\) the strategy earns in the long run; above it, it loses. Check: \(a = ${tex(aBreak)}\) gives \(\pi = ${vec(longRun(aBreak), 3)}\) and \(${GAIN} \cdot ${tex(longRun(aBreak)[0], 3)} - ${LOSS} \cdot ${tex(longRun(aBreak)[1], 3)} = 0\). The margin is limited: if the probability of switching from calm to hectic rises to \(${tex(aBreak / A_NOW, 1)}\) times its value, the whole profit is gone.</p>`),
      followUps: [
        { q: L('Spielt es für die Antwort eine Rolle, ob der Markt heute ruhig oder hektisch ist?', 'Does it matter for the answer whether the market is calm or hectic today?'),
          a: L(T`Nein. Der Fixvektor hängt nur von \(P\) ab, nicht vom Start: Von „ruhig“ wie von „hektisch“ aus pendelt sich die Verteilung bei \(\pi\) ein, wie beim schrittweisen Rechnen in Werkzeuge 7. Der Start ändert nur die ersten Minuten. Wie schnell er vergessen ist, zeigt Werkzeuge 8: Der Abstand zu \(\pi\) schrumpft pro Minute um den Faktor \(1 - a - ${tex(BACK)}\), bei \(a = ${tex(A_NOW)}\) also um ${num(1 - A_NOW - BACK)}.`, T`No. The fixed vector depends only on \(P\), not on the start: from “calm” as from “hectic” the distribution settles at \(\pi\), as stepping through the minutes in Toolkit 7 showed. The start only changes the first few minutes. How fast it is forgotten comes in Toolkit 8: the gap to \(\pi\) shrinks by the factor \(1 - a - ${tex(BACK)}\) per minute, so by ${num(1 - A_NOW - BACK)} at \(a = ${tex(A_NOW)}\).`) },
        { q: L(T`Bei \(a = ${tex(A_NOW)}\): Wie viel Verlust in einer hektischen Minute verträgt die Strategie höchstens?`, T`At \(a = ${tex(A_NOW)}\): how large a loss in a hectic minute can the strategy bear at most?`),
          a: L(T`\(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} = V \cdot ${tex(longRun(A_NOW)[1])}\) ergibt \(V = ${tex(lossMax)}\) Cent – mehr als doppelt so viel wie heute.`, T`\(${GAIN} \cdot ${tex(longRun(A_NOW)[0])} = V \cdot ${tex(longRun(A_NOW)[1])}\) gives \(V = ${tex(lossMax)}\) cents – more than twice today’s loss.`) }
      ]
    }
  ]);

  // ---------- Level 8: Matrizen in Aktion ----------

  // A symmetric two-state chain: stay 0.7, switch 0.3; the gap to 1/2 shrinks by 0.4 per step.
  const STAY = 0.7;
  const SHRINK = 2 * STAY - 1;                                         // 0.4 = sum of the diagonal minus 1
  const narrowAfter = (n, f) => 0.5 + 0.5 * Math.pow(f, n);
  const p5 = narrowAfter(5, SHRINK);                                   // 0.50512
  const p2 = STAY * STAY + (1 - STAY) * (1 - STAY);                    // 0.58, by hand

  // An order book whose columns also sum to 1.
  const BOOK = [[0.5, 0.3, 0.2], [0.2, 0.5, 0.3], [0.3, 0.2, 0.5]];
  const colSum = [0, 1, 2].map((j) => sum(BOOK.map((row) => row[j])));
  const MINUTES = 900;
  const deep = MINUTES / 3;                                            // 300
  const BOOK2 = [[0.6, 0.2, 0.2], [0.2, 0.5, 0.3], [0.3, 0.2, 0.5]];  // first row changed
  const book2Thin = 19 / 49;                                           // solved by hand: π = (19, 14, 16)/49

  // A two-state chain from its fixed vector (0.75, 0.25) and the shrink factor 0.5.
  const PI_1 = 0.75;
  const HALVE = 0.5;
  const aRec = (1 - PI_1) * (1 - HALVE);                               // P12 = π2 (a + b) = 0.125
  const bRec = PI_1 * (1 - HALVE);                                     // P21 = 0.375

  // Inventory between −2 and +2: the bid is hit with 0.4 (+1), the ask lifted with 0.2 (−1).
  const HIT = 0.4;
  const LIFT = 0.2;
  const invWeights = [0, 1, 2, 3, 4].map((i) => Math.pow(HIT / LIFT, i));   // 1, 2, 4, 8, 16
  const invTotal = sum(invWeights);                                    // 31
  const invShare = invWeights.map((w) => w / invTotal);
  const atTop = invShare[4];                                           // 16/31
  const invMean = sum(invShare.map((p, i) => p * (i - 2)));            // 36/31

  register(8, [
    {
      id: 'wz8-i1',
      title: L('Fünf Schritte ohne fünf Multiplikationen', 'Five steps without five multiplications'),
      difficulty: 1,
      tags: ['markov', 'symmetry'],
      prompt: L(T`<p>Ein Spread ist jede Sekunde eng oder weit. Er bleibt mit Wahrscheinlichkeit ${num(STAY)}, wie er ist, und wechselt mit ${num(1 - STAY)} (Reihenfolge: eng, weit):</p>\[P = ${mat([[STAY, 1 - STAY], [1 - STAY, STAY]])}.\]<p>Gerade ist er eng. Wie wahrscheinlich ist er in 5 Sekunden eng? Gesucht ist ein Weg ohne fünf Matrixmultiplikationen.</p>`,
        T`<p>Each second a spread is narrow or wide. It stays as it is with probability ${num(STAY)} and switches with ${num(1 - STAY)} (order: narrow, wide):</p>\[P = ${mat([[STAY, 1 - STAY], [1 - STAY, STAY]])}.\]<p>Right now it is narrow. How likely is it to be narrow in 5 seconds? Find a way without five matrix multiplications.</p>`),
      answer: p5,
      tol: { abs: 0.0005, rel: 0 },
      answerText: m(T`\tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5 = ${tex(p5, 5)}`),
      mistakes: [
        { value: 0.5, message: L('Das ist der Grenzwert. Nach 5 Schritten ist noch ein kleiner Rest des Starts übrig.', 'That is the limit. After 5 steps a small trace of the start is still left.') },
        { value: 0.5 + Math.pow(SHRINK, 5), message: L(T`Der Abstand zum Fixwert ½ ist am Start 0,5, nicht 1: \(\tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5\).`, T`The gap to the fixed value ½ is 0.5 at the start, not 1: \(\tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5\).`) },
        { value: Math.pow(STAY, 5), message: L(T`\(${tex(STAY)}^5\) ist die Wahrscheinlichkeit, fünfmal hintereinander eng zu bleiben. Der Spread kann aber auch weit werden und zurückkommen.`, T`\(${tex(STAY)}^5\) is the probability of staying narrow five times in a row. But the spread can also turn wide and come back.`) },
        { value: narrowAfter(4, SHRINK), message: L('Das ist der Stand nach 4 Schritten.', 'That is the value after 4 steps.') }
      ],
      hints: [
        L('Rechne zwei Schritte von Hand. Wie weit liegt die Wahrscheinlichkeit für „eng“ jeweils über ½?', 'Work out two steps by hand. How far above ½ is the probability of “narrow” each time?'),
        L(T`Aus Symmetrie ist der Fixvektor \(\left(\tfrac12, \tfrac12\right)\). Mit welchem Faktor schrumpft der Abstand dazu pro Schritt?`, T`By symmetry the fixed vector is \(\left(\tfrac12, \tfrac12\right)\). By which factor does the gap to it shrink per step?`),
        L('Der Faktor ist die Summe der Diagonaleinträge minus 1.', 'The factor is the sum of the diagonal entries minus 1.')
      ],
      steps: [
        L(T`Fixvektor aus Symmetrie: \(\left(\tfrac12${SEP}\tfrac12\right)\).`, T`Fixed vector by symmetry: \(\left(\tfrac12${SEP}\tfrac12\right)\).`),
        L(T`Kleine Fälle: \(p_0 = 1\), \(p_1 = ${tex(STAY)}\), \(p_2 = ${tex(p2)}\); Abstände zu ½: 0,5; 0,2; 0,08 – Faktor \(${tex(SHRINK)} = ${tex(STAY)} + ${tex(STAY)} - 1\).`, T`Small cases: \(p_0 = 1\), \(p_1 = ${tex(STAY)}\), \(p_2 = ${tex(p2)}\); gaps to ½: 0.5; 0.2; 0.08 – factor \(${tex(SHRINK)} = ${tex(STAY)} + ${tex(STAY)} - 1\).`),
        L(T`\(p_5 = \tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5 = ${tex(p5, 5)}\).`, T`\(p_5 = \tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5 = ${tex(p5, 5)}\).`)
      ],
      solution: L(T`<p>Die Matrix ist symmetrisch, kein Zustand ist bevorzugt: Der Fixvektor ist \(\left(\tfrac12${SEP}\tfrac12\right)\). Sei \(p_n\) die Wahrscheinlichkeit für „eng“ nach \(n\) Sekunden. Ein Schritt ergibt</p>\[\begin{aligned} p_{n+1} &= ${tex(STAY)}\,p_n + ${tex(1 - STAY)}\,(1 - p_n) \\ p_{n+1} - \tfrac12 &= ${tex(SHRINK)}\left(p_n - \tfrac12\right). \end{aligned}\]<p>Der Abstand zu ½ schrumpft also bei jedem Schritt um den Faktor \(${tex(SHRINK)}\) – die Summe der Diagonaleinträge minus 1, der zweite Eigenwert. Kleine Fälle bestätigen das: \(p_1 = ${tex(STAY)}\), \(p_2 = ${tex(p2)}\), Abstände 0,5; 0,2; 0,08. Am Start ist der Abstand ½, also</p>\[p_5 = \tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5 = \tfrac12 + \tfrac12 \cdot ${tex(Math.pow(SHRINK, 5), 5)} = ${tex(p5, 5)}.\]<p>Kontrolle: Der Wert liegt knapp über ½ und unter \(p_2\) – nach fünf Sekunden hat die Kette ihren Start fast vergessen.</p>`,
        T`<p>The matrix is symmetric, neither state is favoured: the fixed vector is \(\left(\tfrac12${SEP}\tfrac12\right)\). Let \(p_n\) be the probability of “narrow” after \(n\) seconds. One step gives</p>\[\begin{aligned} p_{n+1} &= ${tex(STAY)}\,p_n + ${tex(1 - STAY)}\,(1 - p_n) \\ p_{n+1} - \tfrac12 &= ${tex(SHRINK)}\left(p_n - \tfrac12\right). \end{aligned}\]<p>So the gap to ½ shrinks by the factor \(${tex(SHRINK)}\) at every step – the sum of the diagonal entries minus 1, the second eigenvalue. Small cases confirm it: \(p_1 = ${tex(STAY)}\), \(p_2 = ${tex(p2)}\), gaps 0.5; 0.2; 0.08. At the start the gap is ½, so</p>\[p_5 = \tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^5 = \tfrac12 + \tfrac12 \cdot ${tex(Math.pow(SHRINK, 5), 5)} = ${tex(p5, 5)}.\]<p>Check: the value lies just above ½ and below \(p_2\) – after five seconds the chain has almost forgotten its start.</p>`),
      followUps: [
        { q: L('Und nach 10 Sekunden?', 'And after 10 seconds?'),
          a: L(T`\(\tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^{10} \approx ${tex(narrowAfter(10, SHRINK), 6)}\): Der Start ist praktisch vergessen.`, T`\(\tfrac12 + \tfrac12 \cdot ${tex(SHRINK)}^{10} \approx ${tex(narrowAfter(10, SHRINK), 6)}\): the start is practically forgotten.`) },
        { q: L(T`Was ändert sich, wenn der Spread mit ${num(STAY)} wechselt und mit ${num(1 - STAY)} bleibt?`, T`What changes if the spread switches with ${num(STAY)} and stays with ${num(1 - STAY)}?`),
          a: L(T`Der Faktor wird \(${tex(1 - STAY)} + ${tex(1 - STAY)} - 1 = ${tex(-SHRINK)}\): Der Abstand wechselt bei jedem Schritt das Vorzeichen und schrumpft genauso schnell. Nach 5 Sekunden ist \(p_5 = \tfrac12 - \tfrac12 \cdot ${tex(SHRINK)}^5 = ${tex(narrowAfter(5, -SHRINK), 5)}\), knapp unter ½.`, T`The factor becomes \(${tex(1 - STAY)} + ${tex(1 - STAY)} - 1 = ${tex(-SHRINK)}\): the gap changes sign at every step and shrinks just as fast. After 5 seconds \(p_5 = \tfrac12 - \tfrac12 \cdot ${tex(SHRINK)}^5 = ${tex(narrowAfter(5, -SHRINK), 5)}\), just below ½.`) }
      ]
    },
    {
      id: 'wz8-i2',
      title: L('Ein Orderbuch ohne Lieblingszustand', 'An order book without a favourite state'),
      difficulty: 2,
      tags: ['markov', 'symmetry'],
      prompt: L(T`<p>Ein Orderbuch ist jede Minute dünn, normal oder tief (in dieser Reihenfolge), mit</p>\[P = ${mat(BOOK)}.\]<p>In wie vielen von ${MINUTES} Minuten ist das Buch auf lange Sicht tief? Es geht ohne Gleichungssystem.</p>`,
        T`<p>Each minute an order book is thin, normal or deep (in this order), with</p>\[P = ${mat(BOOK)}.\]<p>In how many of ${MINUTES} minutes is the book deep in the long run? You can do it without a system of equations.</p>`),
      answer: deep,
      tol: { abs: 0.01, rel: 0 },
      percentHint: false,
      unit: L('Minuten', 'minutes'),
      mistakes: [
        { value: MINUTES * BOOK[2][2], message: L(T`\(${tex(BOOK[2][2])}\) ist die Wahrscheinlichkeit, tief zu bleiben, wenn das Buch schon tief ist – nicht der langfristige Anteil.`, T`\(${tex(BOOK[2][2])}\) is the probability of staying deep when the book is already deep – not the long-run share.`) },
        { value: MINUTES * BOOK[0][2], message: L(T`\(${tex(BOOK[0][2])}\) ist nur der Übergang dünn → tief in einem Schritt.`, T`\(${tex(BOOK[0][2])}\) is only the transition thin → deep in one step.`) }
      ],
      hints: [
        L('Schau dir neben den Zeilensummen auch die Spaltensummen an. Was fällt auf?', 'Look at the column sums as well as the row sums. What do you notice?'),
        L(T`Probiere, ob die Gleichverteilung \(\left(\tfrac13, \tfrac13, \tfrac13\right)\) die Gleichung \(\pi P = \pi\) erfüllt.`, T`Try whether the uniform distribution \(\left(\tfrac13, \tfrac13, \tfrac13\right)\) satisfies \(\pi P = \pi\).`),
        L(T`Ein Eintrag von \(\pi P\) ist \(\tfrac13\) mal eine Spaltensumme.`, T`An entry of \(\pi P\) is \(\tfrac13\) times a column sum.`)
      ],
      steps: [
        L(`Auch jede Spalte summiert sich zu 1 (${colSum.map((s) => num(s)).join('; ')}).`, `Every column sums to 1 as well (${colSum.map((s) => num(s)).join(', ')}).`),
        L(T`Für \(\pi = \left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)\) ist jeder Eintrag von \(\pi P\) gleich \(\tfrac13 \cdot \text{Spaltensumme} = \tfrac13\): ein Fixvektor.`, T`For \(\pi = \left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)\) every entry of \(\pi P\) equals \(\tfrac13 \cdot \text{column sum} = \tfrac13\): a fixed vector.`),
        L(T`Alle Einträge von \(P\) sind positiv: Die Kette vergisst ihren Start und pendelt sich bei diesem Fixvektor ein, \(${MINUTES} \cdot \tfrac13 = ${deep}\) Minuten.`, T`All entries of \(P\) are positive: the chain forgets its start and settles at this fixed vector, \(${MINUTES} \cdot \tfrac13 = ${deep}\) minutes.`)
      ],
      solution: L(T`<p>Die Zeilen summieren sich zu 1, wie bei jeder stochastischen Matrix. Hier summieren sich aber auch die Spalten zu 1: \(0{,}5 + 0{,}2 + 0{,}3 = 1\) und so weiter. Für die Gleichverteilung ist der \(j\)-te Eintrag von \(\pi P\)</p>\[\left(\pi P\right)_j = \tfrac13\left(P_{1j} + P_{2j} + P_{3j}\right) = \tfrac13 \cdot 1 = \tfrac13.\]<p>Also ist \(\pi = \left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)\) ein Fixvektor. Weil alle Einträge von \(P\) positiv sind, vergisst die Kette ihren Start und nähert sich diesem Fixvektor von jedem Start aus; einen anderen gibt es nicht (den Beweis bringt Prozesse 5). Auf lange Sicht ist das Buch in einem Drittel der Minuten tief: \(${MINUTES} \cdot \tfrac13 = ${deep}\).</p><p>Kontrolle: Die Matrix behandelt die drei Zustände reihum gleich (jede Zeile ist die vorige, um eine Stelle verschoben) – kein Zustand kann bevorzugt sein.</p>`,
        T`<p>The rows sum to 1, as for every stochastic matrix. Here the columns sum to 1 as well: \(0.5 + 0.2 + 0.3 = 1\) and so on. For the uniform distribution the \(j\)-th entry of \(\pi P\) is</p>\[\left(\pi P\right)_j = \tfrac13\left(P_{1j} + P_{2j} + P_{3j}\right) = \tfrac13 \cdot 1 = \tfrac13.\]<p>So \(\pi = \left(\tfrac13${SEP}\tfrac13${SEP}\tfrac13\right)\) is a fixed vector. Because all entries of \(P\) are positive, the chain forgets its start and approaches this fixed vector from every start; there is no other (the proof comes in Processes 5). In the long run the book is deep in a third of the minutes: \(${MINUTES} \cdot \tfrac13 = ${deep}\).</p><p>Check: the matrix treats the three states the same way in turn (each row is the previous one shifted by one place) – no state can be favoured.</p>`),
      followUps: [
        { q: L(T`Ändere die erste Zeile zu \(${vec(BOOK2[0])}\). Bleibt der Fixvektor gleichverteilt?`, T`Change the first row to \(${vec(BOOK2[0])}\). Does the fixed vector stay uniform?`),
          a: L(T`Nein: Die erste Spalte summiert sich jetzt zu ${num(sum(BOOK2.map((r) => r[0])))}, die zweite zu ${num(sum(BOOK2.map((r) => r[1])))}. Löst man \(\pi P = \pi\), kommt \(\pi = \left(\tfrac{19}{49}${SEP}\tfrac{14}{49}${SEP}\tfrac{16}{49}\right)\) heraus: Das Buch ist jetzt in rund ${num(100 * book2Thin, 0)} % der Minuten dünn.`,
            T`No: the first column now sums to ${num(sum(BOOK2.map((r) => r[0])))}, the second to ${num(sum(BOOK2.map((r) => r[1])))}. Solving \(\pi P = \pi\) gives \(\pi = \left(\tfrac{19}{49}${SEP}\tfrac{14}{49}${SEP}\tfrac{16}{49}\right)\): the book is now thin in about ${num(100 * book2Thin, 0)}% of the minutes.`) },
        { q: L('Welche Bedingung an eine stochastische Matrix garantiert die Gleichverteilung als Fixvektor?', 'Which condition on a stochastic matrix guarantees the uniform distribution as a fixed vector?'),
          a: L(T`Genau die Spaltensummen 1 („doppelt stochastisch“): \(\left(\tfrac1n, \dots, \tfrac1n\right)P\) hat die Einträge \(\tfrac1n \cdot \text{Spaltensumme}\), und die sind genau dann alle \(\tfrac1n\), wenn jede Spalte die Summe 1 hat.`, T`Exactly column sums of 1 (“doubly stochastic”): \(\left(\tfrac1n, \dots, \tfrac1n\right)P\) has the entries \(\tfrac1n \cdot \text{column sum}\), and these are all \(\tfrac1n\) exactly when every column sums to 1.`) }
      ]
    },
    {
      id: 'wz8-i3',
      title: L('Die Matrix aus Fixvektor und Tempo', 'The matrix from its fixed vector and pace'),
      difficulty: 2,
      tags: ['markov'],
      prompt: L(T`<p>Eine Kette mit zwei Zuständen hat den Fixvektor \(\pi = ${vec([PI_1, 1 - PI_1])}\). Außerdem weißt du: Der Abstand der Verteilung \(p_n\) zum Fixvektor halbiert sich mit jedem Schritt.</p><p>Wie groß ist die Übergangswahrscheinlichkeit \(P_{12}\) von Zustand 1 nach Zustand 2?</p>`,
        T`<p>A chain with two states has the fixed vector \(\pi = ${vec([PI_1, 1 - PI_1])}\). You also know that the gap between the distribution \(p_n\) and the fixed vector halves at every step.</p><p>What is the transition probability \(P_{12}\) from state 1 to state 2?</p>`),
      answer: aRec,
      mistakes: [
        { value: 1 - PI_1, message: L(T`Das ist \(\pi_2\), der langfristige Anteil von Zustand 2 – nicht die Wahrscheinlichkeit eines einzelnen Schritts.`, T`That is \(\pi_2\), the long-run share of state 2 – not the probability of a single step.`) },
        { value: bRec, message: L(T`Das ist \(P_{21}\), der Übergang von Zustand 2 nach Zustand 1.`, T`That is \(P_{21}\), the transition from state 2 to state 1.`) },
        { value: HALVE, message: L(T`Der Faktor ${num(HALVE)} ist \(1 - P_{12} - P_{21}\), nicht \(P_{12}\) selbst.`, T`The factor ${num(HALVE)} is \(1 - P_{12} - P_{21}\), not \(P_{12}\) itself.`) }
      ],
      hints: [
        L(T`Nenne \(a = P_{12}\) und \(b = P_{21}\). Wie sehen Fixvektor und Schrumpffaktor in \(a\) und \(b\) aus?`, T`Call \(a = P_{12}\) and \(b = P_{21}\). What do the fixed vector and the shrink factor look like in terms of \(a\) and \(b\)?`),
        L(T`Fixvektor \(\left(\tfrac{b}{a+b}, \tfrac{a}{a+b}\right)\); Faktor \(1 - a - b\), die Summe der Diagonaleinträge minus 1.`, T`Fixed vector \(\left(\tfrac{b}{a+b}, \tfrac{a}{a+b}\right)\); factor \(1 - a - b\), the sum of the diagonal entries minus 1.`),
        L('Zwei Gleichungen, zwei Unbekannte.', 'Two equations, two unknowns.')
      ],
      steps: [
        L(T`Faktor: \(1 - a - b = ${tex(HALVE)}\), also \(a + b = ${tex(1 - HALVE)}\).`, T`Factor: \(1 - a - b = ${tex(HALVE)}\), so \(a + b = ${tex(1 - HALVE)}\).`),
        L(T`Fixvektor: \(\tfrac{a}{a+b} = ${tex(1 - PI_1)}\), also \(a = ${tex(1 - PI_1)} \cdot ${tex(1 - HALVE)} = ${tex(aRec)}\) und \(b = ${tex(bRec)}\).`, T`Fixed vector: \(\tfrac{a}{a+b} = ${tex(1 - PI_1)}\), so \(a = ${tex(1 - PI_1)} \cdot ${tex(1 - HALVE)} = ${tex(aRec)}\) and \(b = ${tex(bRec)}\).`),
        L(T`Kontrolle: \(P = ${mat([[1 - aRec, aRec], [bRec, 1 - bRec]])}\), \(\pi P = \pi\) und \(${tex(1 - aRec)} + ${tex(1 - bRec)} - 1 = ${tex(HALVE)}\).`, T`Check: \(P = ${mat([[1 - aRec, aRec], [bRec, 1 - bRec]])}\), \(\pi P = \pi\) and \(${tex(1 - aRec)} + ${tex(1 - bRec)} - 1 = ${tex(HALVE)}\).`)
      ],
      solution: L(T`<p>Eine Kette mit zwei Zuständen ist durch \(a = P_{12}\) und \(b = P_{21}\) festgelegt:</p>\[P = \begin{pmatrix} 1 - a & a \\ b & 1 - b \end{pmatrix}.\]<p>Aus Werkzeuge 8 kennst du zwei Dinge über sie. Der Fixvektor ist \(\left(\tfrac{b}{a+b}${SEP}\tfrac{a}{a+b}\right)\), und der Abstand zum Fixvektor wird pro Schritt mit \(1 - a - b\) malgenommen (der Eigenwert zum Vektor \(${vec([1, -1])}\)). Die Angaben liefern zwei Gleichungen:</p>\[\begin{aligned} 1 - a - b &= ${tex(HALVE)} &&\Rightarrow\ a + b = ${tex(1 - HALVE)} \\ \tfrac{a}{a + b} &= ${tex(1 - PI_1)} &&\Rightarrow\ a = ${tex(1 - PI_1)} \cdot ${tex(1 - HALVE)} = ${tex(aRec)}. \end{aligned}\]<p>Also \(P_{12} = ${tex(aRec)}\) und \(P_{21} = ${tex(bRec)}\). Kontrolle: \(${tex(PI_1)} \cdot ${tex(1 - aRec)} + ${tex(1 - PI_1)} \cdot ${tex(bRec)} = ${tex(PI_1 * (1 - aRec) + (1 - PI_1) * bRec)}\), der erste Eintrag von \(\pi P\) ist wieder \(${tex(PI_1)}\); und \(${tex(1 - aRec)} + ${tex(1 - bRec)} - 1 = ${tex(HALVE)}\).</p>`,
        T`<p>A chain with two states is fixed by \(a = P_{12}\) and \(b = P_{21}\):</p>\[P = \begin{pmatrix} 1 - a & a \\ b & 1 - b \end{pmatrix}.\]<p>From Toolkit 8 you know two things about it. The fixed vector is \(\left(\tfrac{b}{a+b}${SEP}\tfrac{a}{a+b}\right)\), and the gap to the fixed vector is multiplied by \(1 - a - b\) per step (the eigenvalue of the vector \(${vec([1, -1])}\)). The information gives two equations:</p>\[\begin{aligned} 1 - a - b &= ${tex(HALVE)} &&\Rightarrow\ a + b = ${tex(1 - HALVE)} \\ \tfrac{a}{a + b} &= ${tex(1 - PI_1)} &&\Rightarrow\ a = ${tex(1 - PI_1)} \cdot ${tex(1 - HALVE)} = ${tex(aRec)}. \end{aligned}\]<p>So \(P_{12} = ${tex(aRec)}\) and \(P_{21} = ${tex(bRec)}\). Check: \(${tex(PI_1)} \cdot ${tex(1 - aRec)} + ${tex(1 - PI_1)} \cdot ${tex(bRec)} = ${tex(PI_1 * (1 - aRec) + (1 - PI_1) * bRec)}\), so the first entry of \(\pi P\) is \(${tex(PI_1)}\) again; and \(${tex(1 - aRec)} + ${tex(1 - bRec)} - 1 = ${tex(HALVE)}\).</p>`),
      followUps: [
        { q: L('Und wenn der Abstand bei jedem Schritt sein Vorzeichen wechselt und sich halbiert (Faktor −0,5)?', 'And if the gap changes sign and halves at every step (factor −0.5)?'),
          a: L(T`Dann wäre \(a + b = 1{,}5\) und \(a = 0{,}25 \cdot 1{,}5 = 0{,}375\), \(b = 1{,}125\) – keine Wahrscheinlichkeit. Mit diesem Fixvektor ist \(b = 3a \le 1\), also \(a + b \le \tfrac43\) und der Faktor mindestens \(-\tfrac13\). Faktor −0,5 ist unmöglich.`, T`Then \(a + b = 1.5\) and \(a = 0.25 \cdot 1.5 = 0.375\), \(b = 1.125\) – not a probability. With this fixed vector \(b = 3a \le 1\), so \(a + b \le \tfrac43\) and the factor is at least \(-\tfrac13\). A factor of −0.5 is impossible.`) },
        { q: L('Welche Kette mit diesem Fixvektor vergisst ihren Start am schnellsten?', 'Which chain with this fixed vector forgets its start fastest?'),
          a: L(T`Die mit Faktor 0: \(a + b = 1\), also \(a = 0{,}25\), \(b = 0{,}75\). Beide Zeilen sind dann \(${vec([PI_1, 1 - PI_1])}\) – schon nach einem Schritt ist die Verteilung der Fixvektor, egal wo die Kette startet.`, T`The one with factor 0: \(a + b = 1\), so \(a = 0.25\), \(b = 0.75\). Both rows are then \(${vec([PI_1, 1 - PI_1])}\) – after a single step the distribution is the fixed vector, wherever the chain starts.`) }
      ]
    },
    {
      id: 'wz8-i4',
      title: L('Inventar an der Grenze', 'Inventory at the limit'),
      difficulty: 3,
      tags: ['markov', 'market-making'],
      prompt: L(T`<p>Ein Market Maker hält zwischen −2 und +2 Lots. Jede Minute wird sein Bid mit Wahrscheinlichkeit ${num(HIT)} getroffen (Inventar +1) oder sein Ask mit Wahrscheinlichkeit ${num(LIFT)} (Inventar −1); sonst passiert nichts. An der Grenze +2 nimmt er sein Bid aus dem Markt, an der Grenze −2 sein Ask.</p><p>Welchen Anteil der Zeit verbringt er auf lange Sicht an der Grenze +2?</p>`,
        T`<p>A market maker holds between −2 and +2 lots. Each minute its bid is hit with probability ${num(HIT)} (inventory +1) or its ask is lifted with probability ${num(LIFT)} (inventory −1); otherwise nothing happens. At the limit +2 it takes its bid out of the market, at the limit −2 its ask.</p><p>What share of the time does it spend at the limit +2 in the long run?</p>`),
      answer: atTop,
      answerText: m(T`\tfrac{16}{31} ${is(atTop, 3)}`),
      mistakes: [
        { value: 1 / 5, message: L('Die fünf Zustände sind nicht gleich häufig: Der Fluss nach oben ist doppelt so stark wie der nach unten.', 'The five states are not equally frequent: the flow upwards is twice as strong as the flow downwards.') },
        { value: 8 / 15, message: L('Du hast nur über vier Zustände normiert. Es sind fünf: −2, −1, 0, +1, +2.', 'You normalised over only four states. There are five: −2, −1, 0, +1, +2.') },
        { value: HIT / (HIT + LIFT), message: L(T`\(\tfrac23\) ist der Anteil der Bewegungen nach oben, nicht der Anteil der Zeit an der Grenze.`, T`\(\tfrac23\) is the share of moves upwards, not the share of time at the limit.`) }
      ],
      hints: [
        L('Fang klein an: Zwischen zwei Nachbarzuständen k und k + 1 gibt es nur eine Verbindung. Wie oft geht es auf lange Sicht darüber nach oben, wie oft nach unten?', 'Start small: between two neighbouring states k and k + 1 there is only one link. In the long run, how often is it crossed upwards, and how often downwards?'),
        L(T`Im Gleichgewicht gleichen sich die beiden Flüsse über jede Verbindung aus: \(${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}\).`, T`In equilibrium the two flows across each link balance: \(${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}\).`),
        L('Damit ist jeder Anteil doppelt so groß wie der links daneben. Normieren nicht vergessen.', 'So every share is twice the one to its left. Do not forget to normalise.')
      ],
      steps: [
        L(T`Über jede Verbindung gilt im Gleichgewicht \(${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}\) (das folgt Zeile für Zeile aus \(\pi P = \pi\)).`, T`Across each link, in equilibrium \(${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}\) (this follows row by row from \(\pi P = \pi\)).`),
        L(T`Also \(\pi\) proportional zu \((1, 2, 4, 8, 16)\) für \(-2, \dots, +2\).`, T`So \(\pi\) is proportional to \((1, 2, 4, 8, 16)\) for \(-2, \dots, +2\).`),
        L(T`Normiert: \(\pi_{+2} = \tfrac{16}{31} ${is(atTop, 3)}\).`, T`Normalised: \(\pi_{+2} = \tfrac{16}{31} ${is(atTop, 3)}\).`)
      ],
      solution: L(T`<p>Die Kette hat fünf Zustände, aber jeder Schritt geht höchstens zum Nachbarn. Das erlaubt eine Abkürzung. Die Gleichung von \(\pi P = \pi\) für den Zustand −2 lautet</p>\[\pi_{-2} = ${tex(1 - HIT)}\,\pi_{-2} + ${tex(LIFT)}\,\pi_{-1} \quad\Rightarrow\quad ${tex(HIT)}\,\pi_{-2} = ${tex(LIFT)}\,\pi_{-1}.\]<p>Das ist eine Flussbilanz: Auf lange Sicht geht es über die Verbindung zwischen −2 und −1 genauso oft nach oben wie nach unten. Setzt man das in die Gleichung für −1 ein, folgt dieselbe Bilanz für die nächste Verbindung, und so weiter:</p>\[${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}, \qquad \pi_{k+1} = 2\,\pi_k.\]<p>Also ist \(\pi\) proportional zu \((1, 2, 4, 8, 16)\), mit der Summe 31:</p>\[\pi = \tfrac{1}{31}(1${SEP}2${SEP}4${SEP}8${SEP}16), \qquad \pi_{+2} = \tfrac{16}{31} ${is(atTop, 3)}.\]<p>Kontrolle mit der Gleichung für +2: \(\pi_{+2} = ${tex(HIT)}\,\pi_{+1} + ${tex(1 - LIFT)}\,\pi_{+2}\), also \(${tex(LIFT)} \cdot 16 = ${tex(HIT)} \cdot 8\). Stimmt.</p><p>Für den Market Maker heißt das: Bei doppelt so starkem Fluss auf das Bid steht er mehr als die Hälfte der Zeit an seiner Long-Grenze, mit abgeschaltetem Bid und vollem Risiko. Die Abhilfe ist, die Quotes zu verschieben (das Bid weniger attraktiv, das Ask attraktiver), bis die Flüsse ausgeglichen sind.</p>`,
        T`<p>The chain has five states, but every step goes at most to a neighbour. That allows a shortcut. The equation of \(\pi P = \pi\) for the state −2 reads</p>\[\pi_{-2} = ${tex(1 - HIT)}\,\pi_{-2} + ${tex(LIFT)}\,\pi_{-1} \quad\Rightarrow\quad ${tex(HIT)}\,\pi_{-2} = ${tex(LIFT)}\,\pi_{-1}.\]<p>That is a flow balance: in the long run the link between −2 and −1 is crossed upwards as often as downwards. Substituting it into the equation for −1 gives the same balance for the next link, and so on:</p>\[${tex(HIT)}\,\pi_k = ${tex(LIFT)}\,\pi_{k+1}, \qquad \pi_{k+1} = 2\,\pi_k.\]<p>So \(\pi\) is proportional to \((1, 2, 4, 8, 16)\), whose sum is 31:</p>\[\pi = \tfrac{1}{31}(1${SEP}2${SEP}4${SEP}8${SEP}16), \qquad \pi_{+2} = \tfrac{16}{31} ${is(atTop, 3)}.\]<p>Check with the equation for +2: \(\pi_{+2} = ${tex(HIT)}\,\pi_{+1} + ${tex(1 - LIFT)}\,\pi_{+2}\), so \(${tex(LIFT)} \cdot 16 = ${tex(HIT)} \cdot 8\). Correct.</p><p>For the market maker this means: with twice as much flow onto the bid, it sits at its long limit more than half of the time, with the bid switched off and full risk. The remedy is to shift the quotes (the bid less attractive, the ask more attractive) until the flows balance.</p>`),
      followUps: [
        { q: L('Wie oft steht er an der Grenze −2?', 'How often is it at the limit −2?'),
          a: L(T`\(\tfrac{1}{31} \approx ${tex(invShare[0], 3)}\): nur in etwa jeder dreißigsten Minute.`, T`\(\tfrac{1}{31} \approx ${tex(invShare[0], 3)}\): only in about one minute in thirty.`) },
        { q: L('Wie müsste er quotieren, damit alle fünf Positionen gleich häufig sind?', 'How would it have to quote for all five positions to be equally frequent?'),
          a: L(T`Bid und Ask müssten gleich oft gefüllt werden, etwa beide mit ${num(LIFT)} pro Minute. Dann ist \(\pi_{k+1} = \pi_k\) und jede Position hat den Anteil \(\tfrac15\).`, T`Bid and ask would have to be filled equally often, say both with ${num(LIFT)} per minute. Then \(\pi_{k+1} = \pi_k\) and every position has the share \(\tfrac15\).`) },
        { q: L('Wie groß ist sein Inventar im Zeitmittel?', 'What is its inventory on average over time?'),
          a: L(T`\(\tfrac{1}{31}\left(-2 \cdot 1 - 1 \cdot 2 + 0 \cdot 4 + 1 \cdot 8 + 2 \cdot 16\right) = \tfrac{36}{31} \approx ${tex(invMean, 2)}\) Lots long.`, T`\(\tfrac{1}{31}\left(-2 \cdot 1 - 1 \cdot 2 + 0 \cdot 4 + 1 \cdot 8 + 2 \cdot 16\right) = \tfrac{36}{31} \approx ${tex(invMean, 2)}\) lots long.`) }
      ]
    }
  ]);
})(window.SL = window.SL || {});
