# Prüfauftrag: Inhalte der Lern-App „Stochastic Learning“, Bereich {{AREA_TITLE}}

Du bekommst eine Momentaufnahme eines Lernprojekts im aktuellen Arbeitsverzeichnis. **Nur lesen: keine Dateien ändern, nichts installieren.** Du darfst Node-Skripte ausführen, um nachzurechnen oder mehr Beispielaufgaben zu erzeugen (Node 20 ist installiert). Antworte auf **Deutsch** als Markdown.

## Kontext

Ein Student bereitet sich allein auf eine Uni-Vorlesung „Stochastische Prozesse“ vor und will das später für Market-Making-Forschung nutzen. Die App ist nach Brilliant.org aufgebaut: 3 Bereiche × 8 Level, jede Lektion besteht aus etwa 12 kurzen Karten mit je einer Idee und einer Interaktion. Reihenfolge und Inhalte jedes Levels legt `docs/SYLLABUS.md` fest, die Autorenregeln stehen in `docs/AUTHORING.md`. Die App ist zweisprachig; geprüft wird die deutsche Fassung (die englische ist eine Übersetzung derselben Karten).

## Feststehende Prämisse (nicht diskutieren)

Kursstruktur, Kartenformat, Levelaufteilung und Brilliant als Vorbild stehen fest und sind schon begutachtet. **Bewerte ausschließlich die Inhalte**: ob jede Karte fachlich stimmt und ob sie für einen Lernenden auf diesem Stand verständlich ist.

## Was du prüfst

Dein Bereich ist **{{AREA_TITLE}}**, Level 1–8. Für jedes Level gibt es eine lesbare Fassung aller Karten und Beispielaufgaben:

{{FILES}}

Jede Datei enthält alle Lektionen des Levels Karte für Karte (Fragetext, Antwortoptionen mit ✔ für die richtige, die Rückmeldung „why“ zu falschen Optionen, die Lösung bei Zahlenkarten samt Toleranz, diagnostizierte Fehlerwerte, Zwischenfragen, Erklärungen) und am Ende je zwei Beispiele jedes Aufgabengenerators für Übung und Test. TeX steht in `\( \)` bzw. `\[ \]`, `{,}` ist ein deutsches Dezimalkomma. Widgets (Simulationen, interaktive Grafiken) sind nur als „[Widget …]“ vermerkt; ihren Code findest du in der genannten Quelldatei unter `app/js/content/`, falls ein Kartentext sich auf Zahlen aus einem Widget stützt. Mit `node review-tasks.js <area> <level> <seeds>` erzeugst du weitere Beispiele eines Levels (z. B. `node review-tasks.js {{AREA_ID}} 3 1,2,3,4,5`).

Prüfe nach diesen Achsen, in dieser Rangfolge:

1. **Fachliche Fehler**: falsche Lösung, falsch markierte Option, falsche Zahl oder Formel in einer Erklärung, eine „why“-Rückmeldung, die etwas Falsches behauptet, ein Fehlerwert, der in Wahrheit richtig ist, eine Toleranz, die eine falsche Antwort durchlässt oder eine richtige ablehnt, ein Generator, der für manche Seeds falsche oder unsinnige Aufgaben erzeugt.
2. **Irreführend oder mehrdeutig**: eine Frage, die mehrere vertretbare Antworten zulässt; ungenaue Begriffe, die später zu Fehlvorstellungen führen (etwa „Wahrscheinlichkeit“ und „Anteil“ vermischt, Dichte und Wahrscheinlichkeit verwechselt).
3. **Didaktik**: Begriffe oder Notation, die benutzt werden, bevor sie (laut SYLLABUS oder früheren Karten) eingeführt sind; Sprünge, die für diesen Stand zu groß sind; Karten ohne erkennbaren Lernzweck.
4. **Sprache**: nur Fehler, die das Verständnis stören (falsche Begriffe, sinnentstellende Grammatik). Stilfragen ignorieren.

**Melde nur, was du nachgerechnet bzw. konkret begründet hast.** Lieber wenige belastbare Befunde als viele Vermutungen. Kein Lob einzelner Karten, keine Stilvorlieben.

## Ausgabeformat

1. **Befunde**, nach Level gruppiert, innerhalb des Levels nach Schwere sortiert. Pro Befund eine Zeile Kopf und zwei bis vier Zeilen Inhalt:
   - Kopf: `**[Fehler | Irreführend | Didaktik | Sprache]** <Lektions-ID> Karte <n>` bzw. `<Level> Generator <n>`
   - was falsch ist, mit deiner Rechnung oder Begründung,
   - konkreter Korrekturvorschlag (neue Zahl, neuer Satz, neue Option).
2. **Kurzurteil je Level**: eine Zeile mit Note 1–5 (5 = fachlich einwandfrei und gut verständlich) und einem Satz.
3. **Übergreifend** (höchstens 5 Punkte): Muster, die in mehreren Leveln auftauchen, und Widersprüche zwischen Leveln (z. B. unterschiedliche Notation für dasselbe).
