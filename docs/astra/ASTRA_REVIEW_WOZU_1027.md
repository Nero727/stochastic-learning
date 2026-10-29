Geprüft wurden alle 24 Texte und 72 Aufgabengeneratoren. Für jeden Generator habe ich die Seeds 1–100 nachgerechnet: **7.200 Varianten ohne Abweichung bei Antwortwert oder markierter Option und ohne richtigen Wert unter den diagnostizierten Fehlerwerten.** Die folgenden Befunde betreffen die Bedeutung der Rechnungen und Modellannahmen. Dateien wurden nicht verändert; nichts wurde installiert.

## 1. Befunde

**[Fehler] Werkzeuge 2 – Text („Wo es wiederkommt“)**

Die OU-Halbwertszeit wird als Zeit dargestellt, nach der sich „eine Kurslücke halbiert“. Bei einem Ornstein–Uhlenbeck-Prozess gilt das für den **erwarteten Abstand**:
\[
E[X_t-\mu\mid X_0=x]=(x-\mu)e^{-\theta t}.
\]
Der tatsächlich beobachtete Abstand enthält weiterhin Zufallsschwankungen; seine Halbierung erfolgt nicht nach einer festen Zeit. Die Lesefassung von Prozesse 8 unterscheidet das ausdrücklich.

**Korrektur:** „… nach welcher Zeit sich der erwartete Abstand zum Mittel halbiert: \(t_{1/2}=\ln 2/\theta\).“

---

**[Market Making] Werkzeuge 3 – Text und Aufgabe 1**

Einzelne Fills erhalten eine Inventaränderung von null. Bereits der Text enthält \(+2,-1,+3,0,-2\); Aufgabe 1 erzeugt beispielsweise bei **Seed 1** \(x_2=0\), bei **Seed 2** zwei Nullwerte. Ein einzelner ausgeführter Kauf oder Verkauf einer positiven Menge verändert das Inventar dieser Aktie. Null kann die Nettoänderung mehrerer gegenläufiger Fills sein, aber nicht die Änderung durch einen einzelnen Fill.

Die Summen selbst sind korrekt.

**Korrektur:** Im Generator ausschließlich aus \(\{-3,-2,-1,1,2,3\}\) ziehen und den Nullwert im Text samt Gesamtsumme ersetzen.

---

**[Fehler] Wahrscheinlichkeit 6 – Text (Kernsatz und Situation)**

Der Kernsatz verspricht, die Normalverteilung beschreibe, wie weit der Kurs **bis zum nächsten Fill** läuft. Gerechnet wird anschließend jedoch für **eine feste Minute**. Das sind unterschiedliche Zufallsgrößen.

Schon im einfachen Modell mit Brownschem Kurs und davon unabhängiger exponentieller Fill-Wartezeit \(T\) gilt
\[
\Delta S\mid T=t\sim N(0,\sigma^2t).
\]
Ohne Bedingung auf \(T\) entsteht eine Mischung mit zufälliger Varianz, im Allgemeinen keine Normalverteilung. Die berechnete Grenze von ungefähr ±5,9 Cent beantwortet daher die Minutenfrage, nicht die Frage nach dem nächsten Fill.

**Korrektur:** Kernsatz und Situation auf zwei getrennte Fragen ausrichten: Wartezeit bis zum Fill und Kursänderung innerhalb einer festen Minute. Die Aufgaben können unverändert bleiben.

---

**[Market Making] Prozesse 1 – Text sowie Aufgaben 2 und 3**

Der Text beginnt mit gleichzeitig gestelltem Bid und Ask. Anschließend wird die Zahl der **Bid-Fills** als gesamte Inventarzunahme behandelt. Bei beidseitigem Handel gilt aber
\[
\Delta q=N_{\mathrm{Bid}}-N_{\mathrm{Ask}}.
\]

Beispielsweise berechnet Aufgabe 2 bei **Seed 1**
\[
P(N_{\mathrm{Bid}}\ge2)=1-e^{-0{,}6}(1+0{,}6)\approx0{,}1219.
\]
Zwei Bid-Fills und ein Ask-Fill gehören zu diesem Ereignis, erhöhen das Inventar jedoch nur um ein Stück. Ohne Annahme über die Ask-Seite ist die gefragte Wahrscheinlichkeit für die Nettozunahme nicht bestimmt.

**Korrektur:** Explizit festlegen, dass im betrachteten Fenster ausschließlich die Bid-Seite aktiv ist und genügend Quote-Volumen bereitsteht. Alternativ konsequent nach der Anzahl der Bid-Fills fragen; in Aufgabe 3 dann auch das Risikolimit entsprechend benennen.

---

**[Market Making] Prozesse 2 – Text („Wo es wiederkommt“)**

„Im Avellaneda–Stoikov-Modell … ist die Wartezeit auf den nächsten Fill exponentialverteilt“ gilt nicht uneingeschränkt. Die Intensität hängt von den Quote-Abständen ab, die durch die Strategie verändert werden. Bereits bei einem deterministisch zeitabhängigen Abstand gilt
\[
P(T>u)=\exp\!\left(-\int_0^u A e^{-\kappa\delta(v)}\,dv\right),
\]
also im Allgemeinen keine Exponentialverteilung mit konstantem Parameter. Das Originalmodell verwendet zeit- und zustandsabhängige Quote-Steuerung. [Avellaneda–Stoikov, Abschnitte 2.4 und 3.1](https://math.nyu.edu/~avellane/HighFrequencyTrading.pdf)

**Korrektur:** „Bei konstant gehaltenem Quote-Abstand ist die Wartezeit im vereinfachten Fill-Modell exponentialverteilt. Verändert die Strategie den Abstand, verändert sich auch die Intensität.“ Die drei Aufgaben setzen bereits konstante Raten voraus und benötigen deshalb keine Änderung.

---

**[Market Making] Werkzeuge 7 – Text („Wo es wiederkommt“)**

Die Aussage, bei Avellaneda–Stoikov blieben „Volatilität und Fill-Raten fest“, verwechselt feste Modellparameter mit den daraus berechneten Intensitäten. Selbst bei konstantem \(A\) und \(\kappa\) verändert ein anderer Abstand die Fill-Rate:
\[
A=1,\ \kappa=0{,}5:\qquad
\lambda(1)\approx0{,}6065,\quad \lambda(2)\approx0{,}3679.
\]
Gerade diese Veränderung ermöglicht später die Inventarsteuerung.

**Korrektur:** „Im Grundmodell bleiben die Parameter \(\sigma,A,\kappa\) konstant; die Fill-Intensitäten hängen von deinen Quote-Abständen ab. Zustandsabhängige Parameter wären eine Erweiterung.“

---

**[Market Making] Werkzeuge 8 – Text („Wo es wiederkommt“)**

Hier wird derselbe Fehler wiederholt: „Volatilität und Fill-Raten“ blieben fest. Das widerspricht der abstandsabhängigen Intensität und der später beschriebenen Wirkung der Quote-Verschiebung.

**Korrektur:** Auch hier ausdrücklich zwischen konstanten Parametern \(\sigma,A,\kappa\) und veränderlichen Fill-Intensitäten unterscheiden.

---

**[Fehler] Prozesse 6 – Text („Was dieses Level beiträgt“)**

„Ist der Mittelkurs ein Martingal, bringt keine Stopp-Regel im Mittel Gewinn“ lässt die Voraussetzungen des optionalen Stoppens weg. Das Level selbst behandelt ausdrücklich das Gegenbeispiel: Eine faire Irrfahrt ab null erreicht \(+1\) irgendwann mit Wahrscheinlichkeit eins. Für diese unbeschränkte Treffzeit gilt \(S_\tau=1\), während \(E[\tau]=\infty\).

Damit widerspricht der Block der zuvor vermittelten Einschränkung. Auch Wahrscheinlichkeit 4 formuliert den Rückverweis korrekt mit einer **begrenzten** Stoppregel.

**Korrektur:** „Bei einem Martingal erzeugt eine Stoppregel mit fester zeitlicher Obergrenze keinen positiven erwarteten Kursgewinn.“ Die Aussage auf Kursgewinne beziehen, nicht auf sämtliche möglichen Einnahmequellen eines Market Makers.

---

**[Market Making] Prozesse 8 – Text („Was dieses Level beiträgt“)**

„Mit Rückstellkraft wird Inventar zum Ornstein–Uhlenbeck-Prozess“ ist eine falsche Gleichsetzung. Im dargestellten Fill-Modell springt das Inventar bei Ausführungen:
\[
q_t=q_0+N_t^{\mathrm{Bid}}-N_t^{\mathrm{Ask}}.
\]
Ein OU-Prozess hat dagegen stetige Pfade und eine linear rückstellende Drift. Eine rückstellende Quote-Steuerung macht den Sprungprozess nicht automatisch zu einem OU-Prozess. Das Originalmodell beschreibt Inventar ausdrücklich über die beiden Zählprozesse. [Avellaneda–Stoikov, Abschnitt 2.4](https://math.nyu.edu/~avellane/HighFrequencyTrading.pdf)

**Korrektur:** „Der OU-Prozess modelliert eine kontinuierliche Rückkehr zum Mittel. Die Inventarsteuerung bei Avellaneda–Stoikov wirkt ähnlich rückstellend; das Inventar bleibt jedoch ein Sprungprozess.“ Eine OU-Näherung müsste gesondert begründet werden.

## 2. Kurzurteil je Block

| Block | Note | Kurzurteil |
|---|---:|---|
| Werkzeuge 1 | 5 | Wendet exponentiellen Zerfall auf das Warten auf Fills an. |
| Werkzeuge 2 | 4 | Der OU-Verweis muss die Halbierung des erwarteten Abstands benennen. |
| Werkzeuge 3 | 4 | Die Summen stimmen, aber einzelne Fills mit Inventaränderung null passen nicht zum Szenario. |
| Werkzeuge 4 | 5 | Verwendet Ableitungen für Fill-Sensitivität, Inventarkosten und Quote-Abstände. |
| Werkzeuge 5 | 5 | Verknüpft Integrale mit erwarteten Orderzahlen und Wartewahrscheinlichkeiten. |
| Werkzeuge 6 | 5 | Zählt Orderfolgen und bestimmt ein Limit für das Endinventar. |
| Wahrscheinlichkeit 1 | 5 | Verwendet Ereignisvereinigung und Gegenereignis für Ordermerkmale und Fills. |
| Wahrscheinlichkeit 2 | 5 | Überträgt bedingte Wahrscheinlichkeit auf Ordermerkmale und aufeinanderfolgende Orderrichtungen. |
| Wahrscheinlichkeit 3 | 5 | Berechnet Informationswahrscheinlichkeiten und daraus kostendeckende Quotes im vorgegebenen Modell. |
| Wahrscheinlichkeit 4 | 5 | Verknüpft erwarteten Trade-Gewinn, Gebühren und erforderlichen Spread. |
| Wahrscheinlichkeit 5 | 5 | Unterscheidet erwarteten Gewinn und Streuung anhand von Fill-Zahlen und Gewinnverteilungen. |
| Wahrscheinlichkeit 6 | 4 | Die Aufgaben behandeln feste Zeithorizonte; der Text verspricht zusätzlich Risiko bis zum zufälligen Fill. |
| Wahrscheinlichkeit 7 | 5 | Verwendet Varianzaddition und Kovarianz für Inventar und Order-Kurs-Zusammenhänge. |
| Wahrscheinlichkeit 8 | 5 | Überträgt Standardfehler und Konfidenzintervalle auf Backtest-Ergebnisse und Fill-Anteile. |
| Prozesse 1 | 4 | Die Inventaraussagen benötigen eine ausdrücklich ausgeschaltete Ask-Seite. |
| Prozesse 2 | 4 | Der Rückverweis überträgt exponentielle Wartezeiten zu pauschal auf die adaptive Quote-Steuerung. |
| Prozesse 3 | 5 | Verwendet Ausdünnung, Ratenschätzung und Mindest-Fill-Raten für Quote-Entscheidungen. |
| Werkzeuge 7 | 4 | Der Avellaneda–Stoikov-Verweis bezeichnet veränderliche Fill-Intensitäten fälschlich als fest. |
| Werkzeuge 8 | 4 | Wiederholt die Verwechslung fester Parameter mit festen Fill-Intensitäten. |
| Prozesse 4 | 5 | Berechnet Zustandsdauer, erwarteten Spread und Übergänge über mehrere Minuten. |
| Prozesse 5 | 5 | Unterscheidet langfristige Zeitanteile von Erwartungen nach einem bekannten Startzustand. |
| Prozesse 6 | 3 | Der Text verliert die im Level gelehrte Voraussetzung des optionalen Stoppens. |
| Prozesse 7 | 5 | Berechnet Kursschwankungen und Berührungswahrscheinlichkeiten für feste Horizonte. |
| Prozesse 8 | 3 | Die Zusammenführung setzt rückstellendes Inventar fälschlich mit einem OU-Prozess gleich. |

## 3. Gesamturteil

- **Überwiegend erfüllen die Blöcke ihren Zweck:** Die Werkzeuge werden mit konkreten Fragen zu Fills, Quotes und Inventarrisiko verbunden.
- Die geprüften Aufgabenwerte und Entscheidungen sind rechnerisch konsistent; die Korrekturen liegen hauptsächlich in den erklärenden Aussagen.
- Dem roten Faden fehlen an einigen Übergängen klare Unterscheidungen: feste Zeit versus zufällige Wartezeit, Bid-Fills versus Nettoinventar sowie Modellparameter versus Fill-Intensität.
- Besonders die Schlussblöcke müssen Voraussetzungen und Modellgrenzen bewahren: beschränktes Stoppen und rückstellende Sprünge dürfen nicht zu uneingeschränkten Aussagen verkürzt werden.
- Zusätzliche belastbare Befunde zu überfordernden Voraussetzungen oder verständnisstörender Sprache habe ich nicht festgestellt.