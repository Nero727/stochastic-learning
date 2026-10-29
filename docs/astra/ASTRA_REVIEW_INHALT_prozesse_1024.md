Geprüft wurden alle 470 Karten und die abgedruckten Generatorbeispiele. Zusätzlich habe ich je 100 Seeds der 110 Generatoren auf Antwortkonsistenz, Toleranzen und Fehlerwerte geprüft. Die Dateien wurden nicht verändert.

## 1. Befunde

### Level 1

**[Irreführend] sp1-mindestens Karte 5**  
Die Frage verlangt nicht ausdrücklich die *kleinste* Fensterlänge. Auch die als falsch behandelten Antworten 30 und 60 Sekunden erfüllen die Bedingung: \(P(N(t)\ge1)\) beträgt etwa \(0{,}777\) beziehungsweise \(0{,}950\), also jeweils mehr als \(1/2\). Die Schwelle liegt bei \(60\ln(2)/3\approx13{,}86\) Sekunden.  
**Korrektur:** „Welche ist die kleinste der angebotenen Fensterlängen, bei der mindestens eine Order wahrscheinlicher ist als keine?“

### Level 2

**[Irreführend] sp2-abstaende Karte 1**  
Die Rückmeldung zu „Lässt sich nicht sagen“ behauptet, ein Blick auf die Abstände verrate den Poisson-Prozess. Eine einzelne endliche Aufzeichnung erlaubt diese sichere Identifikation nicht: Auch Poisson-Ankünfte können annähernd regelmäßig aussehen. Dass B tatsächlich aus dem Poisson-Simulator stammt, ist zusätzliches Wissen über die Erzeugung.  
**Korrektur:** Fragen: „Welche Aufzeichnung sieht typischer für einen Poisson-Prozess aus?“ Auflösen mit: „Hier wurde B mit dem Poisson-Modell erzeugt; das Muster allein beweist das nicht.“

### Level 3

**[Irreführend] sp3-pruefen Karte 4**  
Die Erklärung „\(D>1\) heißt … mehr Schwankung, als Poisson erlaubt“ verwechselt den Stichprobenindex mit einer Eigenschaft der zugrunde liegenden Verteilung. Die Karte nennt selbst \(0{,}63\) bis \(1{,}37\) als typischen Poisson-Bereich; beispielsweise \(D=1{,}2\) ist damit ausdrücklich vereinbar. Auch größere Werte sind nicht unmöglich.  
**Korrektur:** „Ein deutlich über dem erwarteten Stichprobenbereich liegendes \(D\) spricht gegen das Modell mit konstanter Poisson-Rate. Kleine Abweichungen von 1 entstehen durch Stichprobenzufall.“

### Level 4

**[Fehler] sp4-verteilung Karte 2**  
Aus 1000 zufällig wechselnden Market Makern werden nicht zwingend genau 250 long. Bei unabhängigen Übergängen ist die Anzahl binomialverteilt mit Erwartungswert \(1000\cdot0{,}25=250\) und Standardabweichung \(\sqrt{1000\cdot0{,}25\cdot0{,}75}\approx13{,}69\). Karten 3 und 4 führen die Verwechslung fort: Tatsächliche Anzahlen geteilt durch 1000 ergeben empirische Anteile, nicht exakt die Modellwahrscheinlichkeiten.  
**Korrektur:** In Karten 2 und 3 nach der „im Mittel erwarteten Anzahl“ fragen; Karte 4 ausdrücklich aus den **erwarteten** Anzahlen den Wahrscheinlichkeitsvektor bilden lassen.

**[Fehler] sp4-orderbuch Karte 10**  
Die Rückmeldung zum Mittelwert \(P_{11}=0{,}6\) behauptet „zu viele kurze“ dünne Phasen. Für die kürzesten Phasen ergibt sich gerade das Gegenteil: Tatsächlich endet eine neu begonnene dünne Phase mit Wahrscheinlichkeit \(1-0{,}4=0{,}6\) nach einer Minute; das Ersatzmodell liefert nur \(1-0{,}6=0{,}4\).  
**Korrektur:** „Der konstante Wert 0,6 überschätzt die Bleibewahrscheinlichkeit direkt nach Eintritt (0,4) und unterschätzt sie nach fünf Minuten (0,8).“

### Level 5

**[Fehler] sp5-zeitpunkt Karte 3**  
Die richtige Rechnung lautet \(0{,}9^2+0{,}1\cdot0{,}05=0{,}815\). Der ausdrücklich diagnostizierte Fehlerwert \(0{,}81\) wird dennoch angenommen: Die Standardtoleranz von 1 % erlaubt eine Abweichung von \(0{,}00815\); hier beträgt sie nur \(0{,}005\). Der Aufruf der tatsächlichen Antwortprüfung bestätigt die Annahme als richtig.  
**Korrektur:** Drei Nachkommastellen verlangen und beispielsweise `tol: {abs: 0.0005, rel: 0}` setzen, damit der ausgelassene zweite Pfad erkannt wird.

**[Irreführend] sp5-stationaer Karte 3**  
„Weil im selben Moment 100 andere dünn werden“ und „nur die Anteile stehen still“ stellen stationäre Zufallsprozesse als exakt ausgeglichene tatsächliche Ströme dar. Schon die Abgänge aus 200 dünnen Büchern bei Wechselwahrscheinlichkeit \(0{,}5\) haben Standardabweichung \(\sqrt{200\cdot0{,}5\cdot0{,}5}\approx7{,}07\); sie sind nicht stets 100.  
**Korrektur:** „Weil im stationären Zustand **im Mittel** ebenso viele Bücher dünn werden, wie diesen Zustand verlassen. Die Modellwahrscheinlichkeiten bleiben gleich; beobachtete Anzahlen schwanken.“

**[Irreführend] sp5-zeitpunkt Karte 9**  
Die Erklärung behauptet allgemein, bei anderem Start könne die Verteilung zu einem festen Zeitpunkt höchstens näherungsweise \(\pi\) sein. Gegenbeispiel aus dem bereits behandelten Matrixtyp: Bei \(P=\begin{pmatrix}0{,}7&0{,}3\\0{,}7&0{,}3\end{pmatrix}\) und \(p_0=(1,0)\) gilt schon \(p_1=(0{,}7,0{,}3)=\pi\), obwohl \(p_0\ne\pi\).  
**Korrektur:** „Ein Start in \(\pi\) garantiert diese Verteilung zu allen Zeiten. Bei anderem Start muss \(p_n\) berechnet werden; es kann \(\pi\) bereits nach endlich vielen Schritten erreichen oder sich ihr annähern.“

### Level 6

**[Fehler] sp6-information Karte 11**  
Die Aufgabe setzt für die bei 0 gestartete ±1-Irrfahrt \(S_{10}=-3\) voraus. Das ist unmöglich: Bei \(K\) Aufwärtsschritten gilt \(S_{10}=K-(10-K)=2K-10\), also stets eine gerade Zahl. Die bedingte Erwartung wird damit anhand eines unmöglichen Zustands abgefragt.  
**Korrektur:** \(S_{10}=-4\) vorgeben und die Antwort sowie die Erklärung für \(E[S_{14}\mid\mathcal F_{10}]\) auf \(-4\) ändern; zugehörige Fehlerwerte entsprechend anpassen.

### Level 7

**[Fehler] sp7-grenzwert Karte 10**  
Die Rückmeldung zur falschen Höhenverkleinerung auf ein Viertel behauptet, der Pfad erscheine „flacher“. Bei einem Zeitfenster von einem Viertel sinkt die typische Schwankung jedoch nur auf die Hälfte. Wird der dargestellte Höhenbereich geviertelt, erscheint die Schwankung relativ zum Kasten um den Faktor \((1/2)/(1/4)=2\) größer.  
**Korrektur:** „Dann würden die Ausschläge nach dem Zoom doppelt so hoch erscheinen. Die Höhe muss auf die Hälfte schrumpfen.“

**[Fehler] sp7-zuwaechse Karte 11**  
Für \(2W_t\) wird „Standardabweichung … 2 Cent pro Minute“ angegeben. Der Koeffizient hat die Einheit Cent/\(\sqrt{\text{Minute}}\); die Standardabweichung über \(t\) Minuten beträgt \(2\sqrt t\) Cent. Die angegebene Einheit legt gerade die falsche lineare Zeitskalierung nahe. Derselbe Einheitenfehler steht in `sp8-drift-diffusion`, Karte 10.  
**Korrektur:** „Die Standardabweichung der Kursänderung über eine Minute beträgt 2 Cent“ oder ausdrücklich \(\sigma=2\,\text{Cent}/\sqrt{\text{Minute}}\).

**[Fehler] sp7-quadvar Karte 2**  
Die Verallgemeinerung „Bei einer glatten Kurve hängt dieser Weg nicht vom Gitter ab“ ist falsch. Für die glatte Kurve \(f(t)=4t(1-t)\) auf \([0,1]\) ergibt das Gitter \(\{0,1\}\) die Betragssumme 0, das Gitter \(\{0,\tfrac12,1\}\) dagegen 2. Die Beispielrechnung stimmt wegen des monotonen Verlaufs.  
**Korrektur:** „Bei dieser monotonen Geraden ist die Betragssumme für jedes Gitter 3. Bei einer allgemeinen glatten Kurve konvergiert sie beim Verfeinern gegen einen endlichen Wert.“

### Level 8

**[Fehler] sp8-gitter Karte 7**  
Die behauptete Schranke gilt für die theoretische Trefferwahrscheinlichkeit, nicht für den simulierten Anteil. Mit der Widget-Rechenlogik, RNG-Seed 2 und 600 Pfaden entstehen auf dem 256er-Gitter 196 Treffer: \(196/600=32{,}67\,\%\), also **mehr** als der exakte stetige Wert von etwa \(31{,}73\,\%\). Die als falsch behandelte Beobachtung ist somit tatsächlich möglich.  
**Korrektur:** „Auf denselben Pfaden steigt der Trefferanteil monoton mit der Gitterfeinheit. Durch Stichprobenzufall kann er oberhalb des theoretischen stetigen Werts liegen.“

**[Fehler] sp8-drift-diffusion Karte 10**  
Gefragt ist, wann \(\mu t\) **größer** als \(\sigma\sqrt t\) ist; als richtig gilt 400 Tage. Bei \(t=400\) sind beide Größen jedoch genau 40. Die strikte Ungleichung gilt erst für \(t>400\), bei ausschließlich ganzen Tagen erstmals am Tag 401.  
**Korrektur:** „Bei welcher positiven Zeit sind Driftbetrag und Standardabweichung gleich groß?“ Dann bleibt die Antwort 400 richtig.

**[Fehler] Level 8 Generator 10**  
Der Generator wiederholt die Verwechslung von Gleichheit und strikter Ungleichheit. Bei Seed 1 und 2 sind \(\mu=0{,}2\), \(\sigma=1\), Antwort 25. Dort gilt aber \(0{,}2\cdot25=\sqrt{25}=5\); größer ist die Drift erst für \(t>25\).  
**Korrektur:** Auch hier nach der positiven Zeit der **Gleichheit** fragen. Alternativ ausdrücklich nach dem ersten ganzen Tag mit größerer Drift fragen und \(\lfloor(\sigma/\mu)^2\rfloor+1\) verwenden.

## 2. Kurzurteil je Level

| Level | Note | Kurzurteil |
|---|---:|---|
| 1 | 4/5 | Eine Schwellenfrage benötigt eine eindeutige Formulierung; darüber hinaus kein belastbarer Befund. |
| 2 | 4/5 | Die Identifikation eines Zufallsmodells anhand einer einzelnen Aufzeichnung wird zu sicher dargestellt. |
| 3 | 4/5 | Die Interpretation des Stichproben-Dispersionsindex braucht eine klarere Trennung von Zufallsschwankung und Modelleigenschaft. |
| 4 | 3/5 | Die Verwechslung erwarteter und tatsächlicher Anzahlen betrifft die zentrale Einführung der Zustandsverteilung. |
| 5 | 3/5 | Ein Toleranzfehler und zwei unzutreffende Verallgemeinerungen beeinträchtigen das Verständnis von Übergängen und Stationarität. |
| 6 | 4/5 | Eine Aufgabe verwendet einen unmöglichen Irrfahrtzustand; darüber hinaus kein belastbarer Befund. |
| 7 | 4/5 | Drei lokal korrigierbare Aussagen zu Skalierung, Einheiten und Variation sind fachlich falsch. |
| 8 | 4/5 | Die Simulationsauswertung verwechselt empirische Anteile mit Wahrscheinlichkeiten; außerdem wird eine Gleichheit als strikte Überschreitung abgefragt. |

## 3. Übergreifend

- **Modellgrößen und Beobachtungen werden mehrfach gleichgesetzt:** Stichprobenindex in Level 3, tatsächliche Anzahlen in Level 4 und 5 sowie simulierte Trefferanteile in Level 8. Hier konsequent zwischen Wahrscheinlichkeit, Erwartungswert und beobachtetem Anteil unterscheiden.
- **Rückmeldungen benötigen eine eigene fachliche Prüfung:** In `sp4-orderbuch` und `sp7-grenzwert` ist die richtige Auswahl korrekt, aber die Begründung einer falschen Auswahl enthält einen Fehler.
- **Einheiten der Volatilität sind inkonsistent:** Level 7 und Teile von Level 8 verwenden „pro Zeiteinheit“, andere Karten korrekt „pro Wurzel der Zeiteinheit“. Diese Unterscheidung trägt das zentrale \(\sqrt t\)-Gesetz.
- **Antworttoleranzen müssen zu den diagnostizierten Fehlern passen:** Der Fall \(0{,}81\) gegenüber \(0{,}815\) zeigt, dass eine allgemeine Rundungstoleranz einen ausdrücklich behandelten Denkfehler verdecken kann.