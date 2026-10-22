# Review-Auftrag: Lern-App „Stochastic Learning“ – wie nah ist sie an Brilliant?

Du bekommst eine Momentaufnahme eines Lernprojekts im aktuellen Arbeitsverzeichnis (nur lesen, **keine Dateien ändern**, nichts installieren). Antworte auf **Deutsch**, als Markdown, höchstens etwa 1500 Wörter.

## Kontext

- Ein Student bereitet sich allein auf eine Uni-Vorlesung „Stochastische Prozesse“ vor und will das Gelernte später für Market-Making-Forschung nutzen. Zeitbudget laut `00_Math_Fundamentals/README.md`: 8 Wochen à 5–7 Stunden, davon ein großer Teil Rechnen von Hand und Lesen der PDFs.
- `README.md` und `00_Math_Fundamentals/README.md` beschreiben Curriculum und Lernidee (Zyklus: vorhersagen → experimentieren → erklären → berechnen → selbstständig anwenden).
- `app/` ist Version 1 der Lern-App (statische Web-App, Vanilla JS, kein Build). Sie enthält fünf Lektionen zu Poisson-Prozessen (`app/js/lessons/`), jede als fünf lange Phasen-Seiten. `app/js/app.js` rendert die Phasen, `app/js/core/` enthält Simulation, Statistik, Diagramme und Antwortprüfung. Die angehängten Screenshots zeigen Startseite, Experiment- und Erklärphase, eine Vorhersage und die Handy-Ansicht.

## Feststehende Prämisse (nicht diskutieren)

Die App soll didaktisch und in der Bedienung **wie Brilliant.org** funktionieren – der Student findet, dass Brilliant das „wirklich sehr gut“ macht. Ob Brilliant das Vorbild ist, steht nicht zur Debatte. Bewerte ausschließlich, **wie nah Ist-Zustand und Plan an Brilliants Qualität herankommen** und was fehlt. Du darfst im Web nachsehen, wie Brilliant Kurse und Lektionen aufbaut.

## Beschlossener Umbau (Version 2, wird gerade gebaut)

- **3 Bereiche mit je 8 Leveln**, wie ein Brilliant-Kurs: Mathematische Werkzeuge (Exponentialfunktion, Logarithmus, Summen, Ableitungen, Integrale, Kombinatorik, Vektoren/Matrizen), Wahrscheinlichkeit (Ereignisse → Bedingen → Bayes → Zufallsvariablen → Varianz/diskrete Verteilungen → stetige Verteilungen → mehrere Zufallsvariablen → Grenzwertsätze/Bootstrap), Stochastische Prozesse (Poisson ×3 → Markov-Ketten ×2 → Irrfahrten/Martingale → Brownsche Bewegung → SDEs/Simulation). Pro Level 5–6 Lektionen, insgesamt rund 130 Lektionen.
- **Lektion = 8–12 Karten**, etwa 10–15 Minuten. Pro Karte eine Idee und eine Interaktion. Kartentypen: Info, Auswahlfrage, Zahleneingabe (versteht Ausdrücke wie `1-exp(-2)`), Felder im 6×6-Würfelgitter markieren, Schätzregler (jede Antwort wird akzeptiert, dann Auflösung), Simulation (Weiter erst nach dem Ausprobieren). Nach jeder Antwort eine kurze Erklärung; nach falscher Antwort gezielte Rückmeldung pro Antwortoption, erneuter Versuch oder „Lösung anzeigen“. Fortschrittsbalken aus Segmenten, Weiter-Knopf unten.
- **Level-Pfad** mit Freischaltung (Lektion für Lektion, Level für Level, „trotzdem starten“ möglich), **Level-Übung** mit drei Schwierigkeitsstufen (zwei richtige in Folge → Stufe hoch, zwei falsche → runter), **Level-Test** (6 Aufgaben, 2 je Stufe, ab 5 richtig bestanden – auch als Einstufungstest zum Überspringen), Tages-Serie (Streak).
- Die fünf vorhandenen Poisson-Lektionen bleiben vorerst im alten Format in Bereich „Stochastische Prozesse“, Level 1–3.

### Geplantes erstes Level: Wahrscheinlichkeit, Level 1 „Zufall und Ereignisse“

1. **Was ist Zufall?** (10 Karten) – Welche Münzfolge ist wahrscheinlicher, KKKKKKKKKK oder KZZKZKKZZK? · Münze 200-mal werfen, laufender Kopf-Anteil · Wo pendelt er sich ein? · Nach fünfmal Kopf: ist Zahl „überfällig“? · Info: Wahrscheinlichkeit als langfristiger Anteil, Skala 0–1 · 600 Würfelwürfe, wie viele Sechsen? · Schätzregler: Schwankungsbreite bei 100 Würfen · Simulation: 1000 Serien à 100 Würfe · 100 vs. 10 000 Würfe: Anteil vs. Anzahl · Zusammenfassung
2. **Ergebnisse und Ereignisse** (11) – Ergebnisraum Ω · zwei Münzwürfe: {KK, KZ, ZK, ZZ} · zwei Würfel: 36 Ergebnisse (Gitter) · Ereignis als Menge · Gitter: Summe 7 markieren · Laplace-Regel · P(Pasch) · Gitter: Summe ≥ 10 · P(Summe ≥ 10) · Falle: „11 mögliche Summen, also 1/11“ · Zusammenfassung
3. **Das Gegenereignis** (10) – Schätzregler: mindestens eine 6 in vier Würfen · Gitter: mindestens eine 6 bei zwei Würfen · Wie viele Ergebnisse ohne 6? · Info: P(nicht A) = 1 − P(A) · P(mindestens eine 6 in zwei Würfen) · 5⁴ von 6⁴ ohne 6 · P(mindestens eine 6 in vier Würfen) ≈ 0,518 · Simulation · Ab wie vielen Würfen > 50 %? · Zusammenfassung mit Brücke zu P(mindestens ein Fill)
4. **Und, oder: Schnitt und Vereinigung** (10) – Venn-Diagramme · Gitter: A ∩ B · Gitter: A ∪ B · Warum nicht 18 + 6? · Additionssatz · Orders: 40 Käufe, 30 groß, 12 große Käufe → P(Kauf oder groß) · disjunkte Ereignisse · P(A ∩ B) aus P(A ∪ B) · „weder A noch B“ · Zusammenfassung
5. **Wahrscheinlichkeiten im Orderbuch** (9) – 2×2-Tabelle mit 200 Orders (Kauf/Verkauf × klein/groß) · P(Kauf), P(groß), P(Kauf und groß), P(Kauf oder groß), P(weder noch) · disjunkte Paare · Ausblick: „Die Order ist groß – eher Kauf?“ (leitet Level 2 ein) · Zusammenfassung

## Was ich von dir wissen will

1. **Kurzurteil zum Projekt** (3–5 Sätze): Taugt das Gesamtkonzept für das Ziel des Studenten?
2. **Abgleich mit Brilliant**, je Kriterium eine Note 1–5 (5 = Brilliant-Niveau) für **Ist-Zustand** und für den **Plan**, plus ein bis zwei Sätze Begründung mit konkretem Beleg (Datei, Screenshot oder Planpunkt):
   Schrittgröße · Interaktivität pro Schritt · Intuition vor Formalismus und Einführung von Notation · Schwierigkeitskurve, besonders am Anfang · Feedback auf falsche Antworten · Visualisierungen und interaktive Elemente · Motivation und Fortschritt · Übung und Wiederholung · Umfang und Tempo · Bedienung auf dem Handy.
3. **Was Brilliant konkret anders oder besser macht**, das im Plan noch fehlt – die **10 wirkungsvollsten Änderungen**, sortiert nach Wirkung auf „fühlt sich an wie Brilliant“, jeweils mit Aufwand (S/M/L).
4. **Level-1-Plan**: Welche Karten sind zu schwer, zu leicht, überflüssig oder fehlen? Ist der Einstieg flach genug für jemanden, der Stochastik noch nicht sicher kann?
5. **Risiken** des Plans (höchstens 5), z. B. Umfang, Qualitätssicherung der Inhalte, Motivation.
6. Falls dir in den vorhandenen Lektionen fachliche oder didaktische Fehler auffallen: kurz auflisten.
