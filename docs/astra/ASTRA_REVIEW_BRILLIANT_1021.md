**Kurzurteil.** Das Gesamtkonzept taugt für die Vorlesungsvorbereitung und den späteren Forschungseinsatz: Vorhersagen, Modellannahmen prüfen, selbst rechnen und Ergebnisse erklären passen sehr gut zusammen. V1 bietet dafür bereits gehaltvolle Experimente, fühlt sich aber überwiegend wie ein interaktives Skript an. V2 nähert sich Brilliant deutlich; entscheidend sind jetzt die konkreten Fragefolgen, visuellen Erklärungen und Hilfen innerhalb jeder Lektion. Der größte Zielkonflikt ist der Umfang: 130 Lektionen beanspruchen schon ohne Wiederholung etwa **22–33 der verfügbaren 40–56 Stunden**.

Grundlage: Projektdateien, alle fünf Poisson-Lektionen und Screenshots; keine Änderungen oder Installationen. Die vorhandenen **22 Tests bestehen**, prüfen aber keinen vollständigen Bedienablauf. Die Brilliant-Einschätzung beruht auf öffentlich zugänglichen Kurs- und Produktseiten, nicht auf einem vollständigen eingeloggten Durchlauf.

**Abgleich mit Brilliant**

Brilliant beschreibt typischerweise **5–10 Minuten pro Lektion**, interaktive Aufgaben mit anschließendem *Skills Check* und **10–15 Aufgaben pro Level-Wiederholung**. Der V2-Aufbau ist also grundsätzlich passend, seine Lektionen sind etwas länger und seine Tests kürzer. [Brilliants Lernstruktur](https://brilliant.org/help/schools-and-educators/how-brilliant-fits-into-a-math-lesson/)

Noten: **1 = großer Abstand, 5 = Brilliant-Niveau**. Planwerte bewerten das beschriebene Design, keine bereits nachgewiesene Umsetzung. P1–P5 bezeichnen die Dateien `app/js/lessons/poisson-1-zaehlen.js` bis `poisson-5-pruefen.js`.

| Kriterium | Ist | Plan | Begründung |
|---|---:|---:|---|
| Schrittgröße | 2 | 4 | P2 bündelt drei Experimente auf einer Seite, P1 eine ganze Herleitung (Screenshots 3/4). Einzelkarten helfen stark; die alten Poisson-Seiten bleiben ein Bruch. |
| Interaktivität pro Schritt | 3 | 4 | V1 bietet echte Parameterexperimente, aber lange passive Abschnitte. V2 erhöht die Antwortdichte; „Simulation gestartet“ prüft noch keine Beobachtung. |
| Intuition und Notation | 3 | 3 | Vorhersagen funktionieren gut. P1 springt anschließend zu Binomialkoeffizient und Grenzwert; im Plan erscheinen Ω und Mengen ebenfalls früh. |
| Schwierigkeitskurve | 2 | 3 | V1 beginnt beim Stoff der fünften Woche. V2 startet grundlegender, verlangt aber schon in Lektion 1 Verständnis von Folgenwahrscheinlichkeiten und Schwankungsbreiten. |
| Fehlerfeedback | 3 | 4 | `core/ui.js` und die Aufgabengeneratoren erkennen konkrete Fehler, etwa falsche Zeiteinheiten. V2 plant optionenspezifisches Feedback; zusätzliche Hilfsschritte fehlen. |
| Visualisierungen | 3 | 4 | Histogramme, Zeitachsen und Modellvergleiche sind gehaltvoll (Screenshots 2/4/6). Das Würfelgitter verbessert direkte Manipulation; die Verbindung Bild → Rechnung bleibt auszuarbeiten. |
| Motivation und Fortschritt | 3 | 4 | Fortsetzen, Phasenstatus und Checkpoints existieren. Pfad und Streak geben V2 mehr Richtung; fachlich aussagekräftige Erfolgsmomente sind noch wenig beschrieben. |
| Übung und Wiederholung | 2 | 3 | V1 hat Varianten und Modul-Check, aber drei gelöste Aufgaben reichen trotz fünf bis sechs Aufgabentypen. V2 ergänzt Übung, jedoch keine geplante Wiederholung über mehrere Level. |
| Umfang und Tempo | 2 | 2 | V1 überlädt einzelne Lektionen; V2 überlädt potenziell den Gesamtplan. Eine Auswahl für das Acht-Wochen-Ziel fehlt. |
| Handybedienung | 3 | 3 | Screenshot 6 zeigt brauchbare Regler und Umbruch, aber viel Scrollen und kleine Diagrammbeschriftung. Karten helfen; Tastatur, Gitter und erreichbarer Weiter-Knopf sind noch nicht spezifiziert. |

**Die zehn wirkungsvollsten Ergänzungen – nach Wirkung auf das Brilliant-Gefühl**

Brilliants eigener Qualitätsmaßstab ist: konkrete Handlung vor Symbolik, sorgfältig aufeinander aufbauende Fragen, unmittelbare Unterstützung und anschließend selbstständige Anwendung. Die folgenden Punkte übertragen das auf dieses Projekt; sie sind keine Behauptung, dass Brilliant jede vorgeschlagene Einzelheit genauso implementiert. [Brilliants Lehrprinzipien](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/)

Aufwand: **S** = lokal, **M** = mehrere Karten/Komponenten, **L** = systematisch über den Kurs.

1. **Entdeckungsfolgen schreiben, statt Text nur zu portionieren — L.** Beispiel Gegenereignis: Ergebnisse markieren → übrige zählen → beide Anteile verbinden → Regel selbst vervollständigen. Jede Antwort schafft die Voraussetzung für die nächste Frage.
2. **Ein visuelles Modell über mehrere Karten weiterentwickeln — M.** Dasselbe Würfelgitter zeigt erst Ergebnisse, dann Überlappung, dann die passenden Formelterme. Farben und Gegenstände behalten ihre Bedeutung.
3. **Nach Fehlern einen kleineren Denkschritt anbieten — M.** Bei Doppelzählung gezielt die Schnittmenge markieren lassen, bevor erneut gerechnet wird. Ergänzt das bereits geplante Antwortfeedback um einen konkreten Ausweg.
4. **Notation aus Handlung entstehen lassen — S.** Erst „beide Bedingungen“, dann \(A\cap B\); anschließend zwischen Alltagssatz, Bild und Symbol übersetzen. Neue Symbole müssen unmittelbar gebraucht werden.
5. **Jede Lektion mit zwei bis drei Aufgaben ohne Hilfen abschließen — M.** Dafür Zusammenfassungskarten ersetzen. Neue Zahlen und ein veränderter Kontext prüfen, ob der Student selbst weiterkommt.
6. **Wiederholung über Sitzungen und Level hinweg einbauen — M.** Frühere Fehler und verwandte Aufgabentypen später gemischt erneut anbieten. Eine lokale Schwierigkeitsstufe allein organisiert noch keine nachhaltige Wiederholung.
7. **Fortschritt nach Teilkompetenzen unterscheiden — M.** „Gesehen“, „mit Hilfe gelöst“ und „selbstständig gelöst“ getrennt erfassen. Der Einstufungstest sollte wichtige Voraussetzungen abdecken und bei einer Lücke gezielt nachprüfen.
8. **Die Karten ausdrücklich fürs Handy gestalten — M.** Aufgabe, Interaktion und Feedback zusammenhalten; Weiter erreichbar lassen, ohne Inhalte zu verdecken. Gitterfelder brauchen klare Auswahlzustände; Formeleingaben eine passende Tastaturhilfe.
9. **Poisson früh ins Kartenformat überführen — L.** Gerade im Zielgebiet darf der Lernfluss nicht plötzlich wieder aus langen Phasenseiten bestehen. Gute bestehende Simulationen weiterverwenden, ihre Aufgabenführung neu schreiben.
10. **Ein vollständiges Level mit Anfängern erproben, bevor der Katalog wächst — M.** Beobachten, wo geraten, zurückgescrollt oder Hilfe gesucht wird. Fragefolgen daran überarbeiten; dieses redaktionelle Feintuning entscheidet über die gefühlte Qualität.

**Level 1: guter Stoff, aber der Einstieg ist noch nicht flach genug**

Brilliants öffentlicher Wahrscheinlichkeitskurs trennt zunächst Schätzen, Simulieren und den Zusammenhang zwischen Vergangenheit und Zukunft in eigene Lektionen. Euer erster Durchgang bündelt mehrere dieser Ideen. [Kursaufbau „Probability in Data“](https://brilliant.org/courses/probability-fundamentals/)

- **1. Was ist Zufall?** Die Zehnerfolgen sind als erste bewertete Aufgabe zu anspruchsvoll: Sie vermischen Einzelwahrscheinlichkeit und „typisch aussehen“. Als unbewertete Überraschung behalten, anschließend mit zwei oder drei Würfen vollständig auflösen; faire Münze und unabhängige Würfe ausdrücklich nennen. „1000 Serien à 100 Würfe“ führt zusätzlich eine Verteilung von Häufigkeiten ein: besser später. „Schwankungsbreite“ braucht eine genaue Bedeutung, sonst gibt es keine eindeutige Auflösung. Bei 600 Würfen werden **im Mittel** 100 Sechsen erwartet, nicht garantiert. Anteil gegenüber absoluter Abweichung erst nach mehreren sichtbaren Wiederholungen vergleichen.

- **2. Ergebnisse und Ereignisse.** Sehr passend. Vor Ω zunächst Ergebnisse sammeln; erst danach den Namen einführen. Im Würfelgitter zwei verschiedenfarbige Würfel verwenden und ausdrücklich klären, warum \((2,5)\) und \((5,2)\) verschiedene Ergebnisse sind. Die Laplace-Regel benötigt **gleich wahrscheinliche** Ergebnisse. Summe 7, Pasch und Summe ≥10 bieten sinnvolle Variation.

- **3. Gegenereignis.** Gute Entdeckungsfolge, aber \(5^4/6^4\) setzt Multiplikation bei unabhängigen Würfen voraus. Eine Brückenkarte von zwei zu drei Würfen fehlt. „Ab wie vielen Würfen >50 %?“ nach dem Vier-Würfe-Ergebnis ist als direkte Wiederholung schwach: Drei und vier Würfe vergleichen lassen, ohne Logarithmen vorauszusetzen.

- **4. Schnitt und Vereinigung.** Der Sprung Gitter → Venn → Formel → Orderdaten ist dicht. Zuerst dieselben Ereignisse in allen Darstellungen zeigen. „Warum nicht 18+6?“ muss auf zuvor sichtbar gezählte Mengen verweisen. Die umgestellte Additionsformel eignet sich eher als schwierigere Übung. Es fehlen ausdrücklich „oder einschließlich beider“ sowie die Abgrenzung disjunkt/unabhängig.

- **5. Orderbuch.** Eine gute Transferlektion. Vor den Rechnungen eine Zelle interpretieren und die Randsummen ergänzen lassen; festlegen, dass eine der 200 Orders gleichwahrscheinlich ausgewählt wird. Fünf ähnliche Rechnungen können sonst mechanisch werden: eine durch „Welche Information fehlt?“ ersetzen. Die bedingte Wahrscheinlichkeit am Ende als neugierig machenden Ausblick behandeln.

Die einfachen Markier- und Zählkarten sind dabei **nicht zu leicht**: Sie schaffen frühe Sicherheit. Entbehrlich sind eher fünf rein passive Zusammenfassungen; besser jeweils eine kurze Abrufaufgabe.

**Die fünf größten Risiken**

- **Zeitbudget:** App, Handrechnen, PDFs und Python konkurrieren. Ein verbindlicher Kernpfad muss innerhalb der acht Wochen erreichbar sein.
- **Produktionsumfang:** Rund 1.040–1.560 Karten brauchen geprüfte Lösungen, plausible Fehlantworten und verständliche Übergänge.
- **Scheinsicherheit:** Zwei richtige Antworten oder 5/6 Testpunkte können wichtige Wissenslücken verdecken.
- **Verlust des ursprünglichen Lernziels:** Auswahlfragen dürfen Selbsterklärung, eigenständiges Rechnen und Modellkritik nicht verdrängen.
- **Motivation:** Streak und Freischaltungen können Abarbeiten belohnen; die langen Altlektionen unterbrechen zusätzlich den neuen Rhythmus.

**Konkrete Fehler und problematische Aussagen in V1**

- **Blockierender Bedienfehler:** In [`core/ui.js`, Auswahlzweig](C:/Users/walte/AppData/Local/Temp/claude/c--Users-walte-OneDrive-Dokumente-Project-Stochastic-Learning/833069d9-ff50-4791-88e0-f7306ab11946/scratchpad/astra/snapshot/app/js/core/ui.js:228) gibt es weder einen Prüfen-Knopf noch einen Auswahlhandler, der `check()` aufruft. Damit lässt sich P5s abschließende Modellauswahl nicht als gelöst verbuchen.
- **P5, Modellerkennung:** „Am wahrscheinlichsten erzeugt“ wird gegen den tatsächlich verwendeten Generator bewertet. Bei zufälligen Stichproben können andere Modelle plausibel sein. Auch Screenshot 5 suggeriert eine eindeutig erkennbare Herkunft; besser begründete Evidenz bewerten.
- **P5, Überdispersion:** Die Aussage, sie wachse allgemein mit der Fensterlänge, überträgt eine spezielle Mischratenformel unzulässig auf Tagesmuster und Hawkes-Prozesse. Bei periodischer deterministischer Rate können Fenster über ganze Perioden wieder identisch Poisson-verteilte Zählungen liefern.
- **P5, „zu gleichmäßig für Zufall“:** Falsch formuliert. Gamma-Erneuerungsprozesse sind ebenfalls zufällig; gemeint ist „regelmäßiger als ein homogener Poisson-Prozess“.
- **P2, Queue-Erklärung:** „Die Fill-Chance steigt mit der Wartezeit“ ist keine allgemeine Folgerung. Queue-Position und Marktzustand sind entscheidend; vergangene Zeit allein garantiert keine steigende Ausführungswahrscheinlichkeit.
- **Fortschrittslogik:** `curriculum.js` wertet bereits einen Simulationslauf beziehungsweise das Aufdecken der Erklärung als abgeschlossene Phase. Das dokumentiert eine Handlung, aber noch kein Verständnis.