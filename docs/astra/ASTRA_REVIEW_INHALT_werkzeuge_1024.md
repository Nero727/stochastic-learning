## 1. Befunde

Geprüft wurden die 476 Karten und 104 Generatoren anhand der deutschen Fassungen, des Lehrplans und ausgewählter Quellstellen. Zusätzlich wurden je Generator 200 Seeds auf Kollisionen zwischen Lösung und diagnostizierten Fehlerwerten geprüft. Es wurden keine Dateien verändert.

### Level 1

**[Fehler]** Level 1 Generator 11  
Bei Seed 186 behauptet die Lösung nach sechs Monaten „A liegt vorn“, obwohl beide Konten gleichauf liegen: \(200+6\cdot20=320\) und \(5\cdot2^6=320\). Die gesuchte Antwort sieben Monate stimmt.  
**Korrektur:** Bei Gleichstand „Beide Konten sind gleichauf“ ausgeben; „A liegt vorn“ nur bei tatsächlich größerem Kontostand.

**[Irreführend]** wz1-e Karte 7  
Die Aussage, \(e\) sei der Wachstumsfaktor pro Zeiteinheit, „wenn etwas stetig wächst“, lässt die Rate weg. Beispielsweise wächst \(e^{0{,}05t}\) stetig, hat aber den Faktor \(e^{0{,}05}\approx1{,}05127\). Dieselbe Verallgemeinerung steht für den Zerfallsfaktor \(e^{-1}\) in **wz1-zerfall Karte 5**.  
**Korrektur:** „Bei der hier betrachteten stetigen Verzinsung mit nominal 100 % pro Zeiteinheit ist \(e\) der Wachstumsfaktor.“ Beim Zerfall ergänzen: „Im gerade betrachteten Modell mit Rate \(\lambda=1\) …“.

**[Irreführend]** Level 1 Generator 5  
Seed 7 fragt nach der Nutzerzahl einer Plattform und verlangt \(400\cdot1{,}2^4=829{,}44\) Nutzer. Eine tatsächliche Personenzahl ist ganzzahlig; die Aufgabe kennzeichnet das Ergebnis weder als Modellwert noch als Näherung.  
**Korrektur:** Eine kontinuierliche Größe verwenden, beispielsweise ein Handelsvolumen, oder ausdrücklich nach einer Modellprognose fragen und auf ganze Nutzer runden lassen: ungefähr 829.

### Level 2

**[Irreführend]** wz2-regeln Karte 7  
„Zahlen zwischen 0 und 1 haben negative Logarithmen“ gilt nur für Basen \(a>1\). Gegenbeispiel: \(\log_{1/2}(1/2)=1\). Die zuvor eingeführte allgemeine Schreibweise \(\log_a\) wird nicht entsprechend eingeschränkt.  
**Korrektur:** „Für eine Basis \(a>1\) haben Zahlen zwischen 0 und 1 negative Logarithmen.“ Bei Einführung der allgemeinen Basis zusätzlich \(a>0,\ a\ne1\) angeben.

### Level 3

**[Fehler]** wz3-arithmetisch Karte 7  
Der Durchschnitt der Zahlen 1 bis 100 ist \(50{,}5\). Die App akzeptiert jedoch auch den ausdrücklich diagnostizierten Fehlerwert \(50\): Neben `abs: 0.01` bleibt die relative Standardtoleranz von 1 % aktiv, also eine Abweichung bis \(0{,}505\).  
**Korrektur:** Die Toleranz auf `{abs: 0.01, rel: 0}` setzen.

**[Fehler]** wz3-exp-reihe Karte 5  
Die ersten fünf Summanden ergeben \(1+1+\frac12+\frac16+\frac1{24}=\frac{65}{24}\approx2{,}708333\). Trotzdem wird auch \(e\approx2{,}718282\) akzeptiert, obwohl dieser Wert ausdrücklich als Fehler hinterlegt ist: Die Abweichung \(0{,}009948\) liegt innerhalb der weiterhin aktiven relativen Toleranz von etwa \(0{,}027083\).  
**Korrektur:** `{abs: 0.002, rel: 0}` verwenden, damit die endliche Teilsumme vom Grenzwert unterschieden wird.

**[Fehler]** wz3-unendlich Karte 4  
Die Karte fordert ausdrücklich zum Ausprobieren negativer \(q\) auf, erklärt anschließend aber: „Die Teilsummen steigen, aber immer langsamer“. Für \(q=-0{,}5\) lauten sie \(1;\ 0{,}5;\ 0{,}75;\ 0{,}625;\ldots\) und wechseln um den Grenzwert \(2/3\). Das Widget erlaubt diesen Fall tatsächlich.  
**Korrektur:** „Für \(0<q<1\) steigen die Teilsummen zum Grenzwert. Für \(-1<q<0\) nähern sie sich ihm abwechselnd von oben und unten.“

### Level 4

Keine belastbaren Befunde.

### Level 5

**[Irreführend]** Level 5 Generator 11  
Seed 1 nennt eine feste Ankunftsrate und eine mittlere Wartezeit von 20 Sekunden, verlangt aber ohne ausdrückliche Verteilungsannahme \(1-e^{-30/20}\approx0{,}77687\). Eine mittlere Rate allein bestimmt diese Wahrscheinlichkeit nicht: Bei regelmäßigen Fills alle 20 Sekunden beträgt sie für die nächsten 30 Sekunden beispielsweise 1.  
**Korrektur:** „Die Wartezeit bis zum nächsten Fill ist exponentialverteilt und beträgt im Mittel 20 Sekunden.“ Auch **wz5-uneigentlich Karte 9** sollte die Zuordnung von Rate und Wartezeit ausdrücklich auf das Exponentialmodell beziehen.

### Level 6

**[Fehler]** Level 6 Generator 6  
Bei Seed 1 gibt es exakt \(10^4-9^4=3439\) PINs mit mindestens einer Null. Die Toleranz `{abs: 1.01, rel: 0}` akzeptiert jedoch auch 3438. Dieselbe Toleranzberechnung akzeptiert in **wz6-permutationen Karte 8** etwa 3 628 799 statt \(10!=3\,628\,800\) und in **wz6-kombinationen Karte 9** 13 983 815 statt 13 983 816.  
**Korrektur:** Für exakte Anzahlen `{abs: 0.01, rel: 0}` verwenden. Falls gerundete Ergebnisse gewünscht sind, die Rundung ausdrücklich verlangen und den gerundeten Zielwert prüfen.

### Level 7

**[Irreführend]** wz7-matrix-vektor Karte 2  
Aus einer Übergangswahrscheinlichkeit von 10 % folgt, dass von 500 ruhigen Märkten **im Mittel** 50 hektisch werden. Die Frage und Erklärung stellen 50 als tatsächliche Anzahl dar. Karte 3 setzt dies mit exakt \(500\cdot0{,}1+500\cdot0{,}6=350\) hektischen Märkten fort; tatsächliche Anzahlen können abweichen.  
**Korrektur:** Beide Fragen mit „Wie viele … erwartest du im Mittel?“ formulieren und die Zahlen auch in Rückmeldungen und Erklärungen als erwartete Anzahlen bezeichnen.

### Level 8

**[Irreführend]** wz8-ausblick Karte 7  
Aus dem langfristigen Anteil \(0{,}2\) werden ohne Kennzeichnung 96 dünne Minuten eines Handelstags mit 480 Minuten. Das ist weder eine feststehende Anzahl noch für jeden Start die exakte erwartete Anzahl: Beim zuvor verwendeten Start „dünn“ gilt \(p_n(\text{dünn})=0{,}2+0{,}8\cdot0{,}5^n\); über die Minuten 1 bis 480 ergibt das im Mittel ungefähr \(96{,}8\).  
**Korrektur:** „Die Kette startet in ihrer stationären Verteilung. In wie vielen der nächsten 480 Minuten ist das Buch im Mittel dünn?“ Dann ist 96 exakt richtig. Die entsprechende Formulierung in Karte 11 ebenfalls präzisieren.

**[Irreführend]** wz8-ausblick Karte 9  
„Der Fixvektor sagt, wohin die Kette läuft – der zweitgrößte Eigenwert, wie schnell“ verallgemeinert zwei Eigenschaften des Beispiels ohne Einschränkung. Ein Fixvektor garantiert keine Konvergenz: Bei \(P=\begin{pmatrix}0&1\\1&0\end{pmatrix}\) ist \((1/2;1/2)\) stationär, aber der Start \((1;0)\) führt zu dauerhaftem Wechsel.  
Auch die gewöhnliche Größenordnung der Eigenwerte genügt nicht: \(P=\begin{pmatrix}0&0{,}8&0{,}2\\0{,}8&0&0{,}2\\0{,}2&0{,}2&0{,}6\end{pmatrix}\) hat Eigenwerte \(1,\ 0{,}4,\ -0{,}8\); die langsam abklingende Abweichung hat den Faktorbetrag \(0{,}8\), nicht \(0{,}4\).  
**Korrektur:** Die Zusammenfassung ausdrücklich auf die untersuchten Beispiele beschränken. Für die allgemeine Aussage ergänzen: Konvergenz benötigt zusätzliche Voraussetzungen; beim Vergleich der übrigen Eigenwerte sind ihre **Beträge** entscheidend.

## 2. Kurzurteil je Level

| Level | Note | Urteil |
|---|---:|---|
| 1 | 4/5 | Ein reproduzierbarer Fehler im Lösungstext und unzureichend eingeschränkte Aussagen zu Wachstum und Modellwerten. |
| 2 | 4/5 | Die Aussage über negative Logarithmen benötigt eine Einschränkung der Basis. |
| 3 | 3/5 | Zwei Bewertungsfehler akzeptieren ausdrücklich vorgesehene Fehlantworten; eine Simulationserklärung widerspricht den möglichen Beobachtungen. |
| 4 | 5/5 | Keine konkret belegten fachlichen oder verständnisrelevanten Probleme festgestellt. |
| 5 | 4/5 | Die Berechnungen setzen an einer wichtigen Stelle ein nicht ausdrücklich genanntes Exponentialmodell voraus. |
| 6 | 4/5 | Die Toleranzen lassen bei exakten Zählaufgaben nachweislich falsche ganzzahlige Antworten durch. |
| 7 | 4/5 | Erwartete Anzahlen werden beim Einstieg in die Matrixrechnung als tatsächliche Anzahlen dargestellt. |
| 8 | 4/5 | Langfristige Anteile, endliche Beobachtungszeiträume und Voraussetzungen der Konvergenz müssen deutlicher getrennt werden. |

## 3. Übergreifend

- **Toleranzen verändern den Lerninhalt:** In Level 3 verschwimmt die Unterscheidung zwischen Fehler und Lösung, in Level 6 zwischen exakter Anzahl und Näherung. Maßgeblich ist die tatsächlich wirksame Gesamt­toleranz.
- **Modellwerte brauchen eine Kennzeichnung:** Nutzerzahlen in Level 1, erwartete Marktanzahlen in Level 7 und Aufenthaltszeiten in Level 8 werden teilweise wie exakte Beobachtungen behandelt.
- **Spezialfälle werden zu allgemein zusammengefasst:** Das betrifft den Faktor \(e\), das Vorzeichen von Logarithmen, exponentielle Wartezeiten und die Konvergenz stochastischer Matrizen. Meist genügt eine kurze Einschränkung direkt im betreffenden Satz.
- **Erklärungen müssen alle angebotenen Fälle abdecken:** Der negative Quotient in Level 3 und der Gleichstand im Kontogenerator von Level 1 erzeugen korrekte Zahlen, denen der anschließende Erklärungstext widerspricht.