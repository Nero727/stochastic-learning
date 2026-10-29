Alle acht Lesefassungen wurden geprüft, zusätzlich 100 Seeds je Generator auf widersprüchliche Fehlerwerte und problematische Toleranzen. Die folgenden Befunde sind durch Nachrechnung oder konkrete Gegenbeispiele belegt. Keine Dateien wurden geändert.

**1. Befunde**

**Level 1**

**[Fehler] Level 1 Generator 1**  
Bei Seed 7 werden zwei Münzwürfe erzeugt: Für KZ ist \(1/2^2=0{,}25\) richtig. Derselbe Wert steht als vermeintlicher Fehler \(1/(2n)=0{,}25\) in der Fehlerliste.  
Korrektur: Diesen Fehlerwert nur für \(n>2\) aufnehmen. Die Antwortprüfung akzeptiert die richtige Zahl bereits; fehlerhaft ist die hinterlegte Diagnose.

**[Fehler] Level 1 Generator 6**  
Seed 8: \(P(A)=P(B)=0{,}3\), \(P(A\cap B)=0{,}1\). Damit sind sowohl \(P(A\cup B)\) als auch „weder A noch B“ gleich \(0{,}5\). Trotzdem wird \(0{,}5\) als Fehlerwert geführt.  
Korrektur: Den Wert der Vereinigung nur als Fehlerwert aufnehmen, wenn er sich von der gesuchten Gegenwahrscheinlichkeit unterscheidet.

**[Irreführend] w1-zufall Karte 2**  
„Fair“ wird zugleich als Gleichwahrscheinlichkeit und Unabhängigkeit definiert. Gleichwahrscheinlichkeit allein garantiert jedoch keine Unabhängigkeit: Zwei Ergebnisse können jeweils zu 50 % Kopf zeigen und trotzdem stets übereinstimmen.  
Korrektur: „Fair heißt: Kopf und Zahl haben jeweils Wahrscheinlichkeit \(1/2\). Zusätzlich nehmen wir an, dass die Würfe unabhängig voneinander sind.“

**[Irreführend] w1-zufall Karte 10**  
Wahrscheinlichkeit wird mit dem beobachteten Anteil bei „sehr vielen Wiederholungen“ gleichgesetzt; außerdem wird 0 mit „nie“ erklärt. Endliche Häufigkeiten schwanken, und Wahrscheinlichkeit 0 bedeutet allgemein nicht Unmöglichkeit – gerade einzelne stetige Werte in Level 6 haben Wahrscheinlichkeit 0.  
Korrektur: „Bei vielen unabhängigen Wiederholungen nähert sich die relative Häufigkeit der Wahrscheinlichkeit. Wahrscheinlichkeit 0 bedeutet nicht in jedem Modell, dass ein Ereignis unmöglich ist.“

**Level 2**

**[Fehler] Level 2 Generator 8**  
Seed 30 ergibt \(P(\text{informiert}\mid\text{groß})=0{,}2\cdot0{,}7/0{,}25=0{,}56\). Die Lösung behauptet anschließend trotzdem, die meisten großen Orders stammten von Uninformierten.  
Korrektur: Den Schlusssatz vom berechneten Anteil abhängig machen; hier: „56 % der großen Orders stammen von informierten Händlern.“ Auch die pauschale Aussage in **w2-umkehren Karte 9** benötigt eine Einschränkung: Seltenheit allein garantiert keine Minderheit unter großen Orders.

**Level 3**

**[Fehler] Level 3 Generator 4 — ebenso Generator 5 und 9**  
Generator 4, Seed 3: \(0{,}12/(0{,}12+0{,}08)=0{,}6\); zugleich wird \(0{,}6\) als vertauschte Bedingung diagnostiziert. Generator 5, Seed 5: Lösung und Fehlerwert sind beide \(0{,}2\). Generator 9, Seed 20: Lösung und als Fehler hinterlegte Basisrate sind beide \(0{,}1\).  
Korrektur: Zahlen, die mit der Lösung übereinstimmen, aus den Fehlerlisten entfernen. Aus einer identischen Zahl lässt sich kein falscher Rechenweg diagnostizieren.

**[Fehler] Level 3 Generator 6 — ebenso Generator 9**  
Generator 6, Seed 44: Richtig ist \(4000/(4000+950)=0{,}808080\ldots\). Die ausdrücklich als Fehler hinterlegte Trefferquote \(0{,}8\) wird wegen der relativen Toleranz von 1 % dennoch akzeptiert. Generator 9, Seed 48 akzeptiert entsprechend den ungewichteten Mittelwert \(0{,}43333\ldots\) statt \(0{,}43\).  
Korrektur: Für diese Aufgaben beispielsweise `tol: { abs: 0.0005, rel: 0 }` setzen oder Parameter wählen, bei denen typische Fehlrechnungen deutlich außerhalb der Rundungstoleranz liegen.

**[Fehler] w3-bayes Karte 7**  
Die Aufforderung, beide bedingten Größenwahrscheinlichkeiten auf denselben Wert zu stellen, erlaubt im Widget auch zweimal 0. Dann ist \(P(\text{groß})=0\), und \(P(\text{Kauf}\mid\text{groß})\) ist nicht definiert; die markierte Antwort „gleich \(P(\text{Kauf})\)“ gilt dort nicht.  
Korrektur: „Stelle beide Wahrscheinlichkeiten auf denselben **positiven** Wert.“ Die Voraussetzung \(P(B)>0\) außerdem bereits bei der Formel in **w2-formel Karte 5** ergänzen.

**[Irreführend] w3-alarme Karte 7**  
Die Rechnung benötigt Tests, die **bei gegebenem Gesundheitszustand** unabhängig sind. Ihre Ergebnisse sind insgesamt gerade abhängig: Im verwendeten Modell gilt \(P(++ )=0{,}018\), aber \(P(+)^2=0{,}108^2=0{,}011664\).  
Korrektur: „Bei Kranken und bei Gesunden beeinflusst das erste Testergebnis das zweite jeweils nicht; die Treffer- und Fehlalarmquoten bleiben innerhalb beider Gruppen unverändert.“ Unter dieser Annahme stimmen die 45 %.

**Level 4**

**[Fehler] w4-typisch Karte 8**  
Für den Anteil unterhalb des Erwartungswerts ist \(0{,}999\) richtig. Die tatsächliche Antwortprüfung akzeptiert aber sowohl \(1\) als auch \(1{,}005\), also sogar 100,5 %. Das folgt aus der Standardtoleranz \(0{,}01\cdot0{,}999=0{,}00999\).  
Korrektur: Hier beispielsweise `tol: { abs: 0.0001, rel: 0 }` verwenden; Wahrscheinlichkeitseingaben zusätzlich auf \([0,1]\) begrenzen.

**[Fehler] Level 4 Generator 5**  
Seed 1 erlaubt ausdrücklich abhängige Fills. Trotzdem erklärt die Rückmeldung \(1-0{,}75^8\approx0{,}899887\) als „Wahrscheinlichkeit für mindestens einen Treffer“. Dieser Wert setzt Unabhängigkeit voraus; bei vollständig gleichlaufenden Fills wäre die Wahrscheinlichkeit nur \(0{,}25\).  
Korrektur: „Das wäre bei unabhängigen Fills die Wahrscheinlichkeit für mindestens einen Treffer. Hier ist nach der erwarteten Anzahl gefragt.“

**Level 5**

**[Fehler] Level 5 Generator 9**  
Bei Seed 1 wird nach mindestens einem Fill gefragt. Für die Fehlrechnung \(1-P(X=1)\) lautet die Rückmeldung: „Zum Gegenereignis gehören hier mehrere Werte.“ Tatsächlich besteht das Gegenereignis ausschließlich aus \(X=0\).  
Korrektur für diesen Aufgabenzweig: „Das Gegenereignis ist kein Fill, also \(X=0\). Ziehe \(P(X=0)\) ab, nicht \(P(X=1)\).“

**[Irreführend] w5-welche Karte 4 — ebenso Level 5 Generator 10**  
„Viele seltene Gelegenheiten“ beziehungsweise „Anzahl pro Zeitfenster“ genügt nicht zur Auswahl einer Poisson-Verteilung. Beispielsweise können Orders ausschließlich paarweise eintreffen; dann ist jede ungerade Anzahl unmöglich, bei einer Poisson-Verteilung mit positivem Parameter jedoch möglich.  
Korrektur: Die Modellannahmen nennen: einzelne, nicht gebündelte Ankünfte bei konstanter Rate und unabhängigen Anzahlen in getrennten Zeitfenstern. Entsprechend auch die Faustregel in Karte 1 einschränken.

**Level 6**

**[Fehler] Level 6 Generator 4**  
Seed 7 fragt nach dem Bereich von drei Standardabweichungen und erwartet \(0{,}997\). Wegen der Standardtoleranz werden auch \(1\) und \(1{,}005\) akzeptiert. Damit lässt sich die wichtige Unterscheidung zwischen „fast alle“ und „alle“ umgehen.  
Korrektur: Beispielsweise `tol: { abs: 0.0005, rel: 0 }` verwenden und Eingaben außerhalb \([0,1]\) ablehnen.

**[Irreführend] w6-dichte Karte 4**  
„Eine Zufallsvariable, die jeden Wert eines Intervalls annehmen kann, heißt stetig“ ist kein ausreichendes Kriterium. Eine Variable kann mit Wahrscheinlichkeit \(1/2\) genau 0 sein und sonst gleichverteilt auf \([0,1]\): Sie kann alle Intervallwerte annehmen, hat aber eine Punktwahrscheinlichkeit von \(1/2\).  
Korrektur: „Wir betrachten jetzt Zufallsvariablen mit einer Dichte. Bei ihnen hat jeder einzelne Wert Wahrscheinlichkeit 0; Wahrscheinlichkeiten berechnen wir als Flächen.“

**[Irreführend] w6-dichte Karte 12 — ebenso Level 6 Generator 3**  
Aus \(f(0)=0{,}4\) allein folgt nicht, dass die Dichte auf \([-0{,}05;0{,}05]\) nahezu konstant ist. Beispielsweise ergibt \(f(x)=0{,}4+100|x|\) auf diesem Intervall die Wahrscheinlichkeit \(0{,}29\) statt \(0{,}04\); die restliche Masse \(0{,}71\) lässt sich außerhalb verteilen.  
Korrektur: Ergänzen: „Die Dichte ist im angegebenen Intervall näherungsweise konstant.“ Die kurze Intervallbreite allein begründet die Näherung nicht.

**[Irreführend] w6-exponential Karte 6**  
Die 63,2 % werden aus der mittleren Rate von zwei Fills pro Minute hergeleitet, ohne die Exponentialannahme ausdrücklich einzuführen. Auch unabhängige Wartezeiten \(U(0,1)\) Minuten haben Mittelwert \(0{,}5\) Minuten; dort kommen innerhalb von 30 Sekunden aber nur 50 % der nächsten Fills.  
Korrektur: Vor der Simulation ausdrücklich festlegen: „Wir modellieren die Wartezeiten als exponentialverteilt.“ Dazu erklären, dass diese Modellwahl zusätzliche Annahmen enthält und nicht allein aus der mittleren Rate folgt.

**Level 7**

**[Fehler] w7-kovarianz Karte 5**  
Die markierte Antwort „Du verlierst im Mittel“ folgt nicht aus der positiven Kovarianz der beiden Indikatoren. Die Tabelle liefert \(P(\text{Anstieg}\mid\text{Kauf})=0{,}7\), aber weder Bewegungshöhen noch Spread. Bei Bewegungen von jeweils ±1 Cent und Verkauf 1 Cent über dem bisherigen Mittelkurs wäre der erwartete Gewinn \(1-(0{,}7-0{,}3)=0{,}6\) Cent.  
Korrektur: „Nach einem Kauf ist ein Kursanstieg wahrscheinlicher. Ob du insgesamt im Mittel verlierst, hängt zusätzlich von Bewegungshöhen und Spread ab.“

**Level 8**

**[Fehler] w8-abhaengigkeit Karte 5 — ebenso Karte 12 und Generator 8**  
\(n_{\mathrm{eff}}\approx n(1-\rho)/(1+\rho)\) folgt nicht allein aus der Nachbarkorrelation und schwächeren Fernkorrelationen. Bei \(X_t=(Z_t+Z_{t-1})/\sqrt2\) mit unabhängigen standardisierten \(Z_t\) beträgt die Nachbarkorrelation \(0{,}5\), alle weiteren sind 0: Für \(n=600\) ergibt sich \(n_{\mathrm{eff}}\approx300\), nicht 200.  
Korrektur: Die zusätzliche Annahme nennen, dass die Korrelation bei Abstand \(k\) gleich \(\rho^k\) ist und die Formel für große Stichproben näherungsweise gilt. Genau dieses Abhängigkeitsmodell verwendet das Widget.

**[Irreführend] w8-lln Karte 12**  
500 003 Köpfe sind ebenfalls ein plausibles Ergebnis. Dieser konkrete Wert ist sogar wahrscheinlicher als die akzeptierten 500 412 Köpfe: Das Verhältnis der Binomialwahrscheinlichkeiten beträgt ungefähr \(1{,}404\). Die geringe Wahrscheinlichkeit des engen Bereichs ±3 macht dessen einzelne Werte nicht unplausibel.  
Korrektur: Nach der **typischen Größenordnung der Abweichung** fragen. Die falsche Option beispielsweise formulieren: „In fast allen Serien liegt die Anzahl höchstens 3 neben 500 000.“

**[Irreführend] w8-zgs Karte 10 — ebenso Karte 11 und Generator 9**  
Mittelwert \(0{,}05\), Standardabweichung 1 und Unabhängigkeit garantieren bei 400 Trades keine brauchbare Normalnäherung. Gegenbeispiel: \(X=0{,}05+1/\sqrt{9999}\) mit Wahrscheinlichkeit \(0{,}9999\), sonst \(X=0{,}05-\sqrt{9999}\); diese Verteilung erfüllt beide Momente exakt.  
Hier beträgt die Verlustwahrscheinlichkeit nach 400 Trades \(1-0{,}9999^{400}\approx3{,}92\,\%\), nach 1600 Trades etwa \(14{,}79\,\%\) – statt 16 % beziehungsweise 2,5 %.  
Korrektur: „Nimm an, dass die Normalnäherung für diese Anzahl Trades ausreichend genau ist.“ Ergänzen, dass seltene große Gewinne oder Verluste erheblich größere Stichproben erfordern können.

**[Irreführend] Level 8 Generator 4**  
Seed 2 verlangt „das“ 95-%-Konfidenzintervall bei \(n=25\), \(\bar x=3{,}5\), \(s=1\), ohne das Näherungsverfahren zu nennen. Schon bei normalverteilten Gewinnen liefert das exakte t-Intervall als untere Grenze \(3{,}5-2{,}063899/5\approx3{,}08722\); diese sachlich richtige Antwort wird gegenüber \(3{,}108\pm0{,}01\) abgewiesen.  
Korrektur: „Berechne das untere Ende des **näherungsweisen** 95-%-Intervalls mit \(\bar x\pm1{,}96s/\sqrt n\).“ Die Einschränkung aus der Simulation sollte bereits bei der Formeleinführung in **w8-konfidenz Karte 5** stehen.

**2. Kurzurteil je Level**

| Level | Note | Kurzurteil |
|---|---:|---|
| 1 | 4/5 | Zwei widersprüchliche Generator-Diagnosen und unscharfe Grundbegriffe müssen korrigiert werden. |
| 2 | 4/5 | Eine Generator-Erklärung widerspricht dem eigenen Ergebnis; die Verallgemeinerung zur Seltenheit ist zu stark. |
| 3 | 3/5 | Fehlerdiagnosen, Toleranzen und fehlende Bedingungen beeinträchtigen zentrale Bayes-Lernziele. |
| 4 | 4/5 | Eine falsche Rückmeldung zur Abhängigkeit und eine zu großzügige Wahrscheinlichkeitstoleranz bleiben. |
| 5 | 4/5 | Die Auswahl des Poisson-Modells wird zu schematisch vermittelt; eine Gegenereignis-Rückmeldung ist falsch. |
| 6 | 3/5 | Definition, Modellannahmen und Näherungsvoraussetzungen benötigen Präzisierungen; eine Toleranz lässt unmögliche Antworten durch. |
| 7 | 4/5 | Die Schlussfolgerung vom Zusammenhang zum erwarteten Handelsverlust ist fachlich nicht gedeckt. |
| 8 | 3/5 | Mehrere Anwendungen stellen Näherungen und Abhängigkeitsannahmen zu allgemein dar. |

**3. Übergreifend**

- **Modellannahmen verschwinden beim Übergang zur Anwendung:** besonders bei Poisson-Zählungen, exponentiellen Wartezeiten, Normalnäherungen und effektiver Stichprobengröße.
- **Fehlerdiagnosen müssen mit den erzeugten Zahlen geprüft werden:** In Level 1 und 3 fallen vermeintliche Fehlrechnungen teilweise exakt mit der richtigen Lösung zusammen.
- **Eine pauschale relative Toleranz eignet sich schlecht für Wahrscheinlichkeiten nahe 1:** Level 4 und 6 akzeptieren dadurch sogar Werte über 100 %.
- **Allgemeine Aussagen sind stärker als ihre Beispiele:** Seltenheit garantiert keine niedrige bedingte Wahrscheinlichkeit; positive Kovarianz garantiert keinen erwarteten Verlust.
- **Die Einführung von Wahrscheinlichkeit sollte zu Level 6 passen:** „0 heißt nie“ und die Gleichsetzung mit endlichen Häufigkeiten müssen später sonst wieder zurückgenommen werden.