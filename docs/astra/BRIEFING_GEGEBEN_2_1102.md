# Prüfauftrag 2: Gegeben-Kästen der übrigen 18 Level nach deiner Regel

Du bekommst eine Momentaufnahme im aktuellen Arbeitsverzeichnis. **Nur lesen: keine Dateien ändern, nichts installieren.** Antworte auf **Deutsch** als Markdown.

## Kontext

Deine erste Bewertung liegt in `deine-erste-bewertung.md`. Deine Empfehlung (B als Grundform plus gezielte Zwischenergebnisse) und deine **Autorenregel (Abschnitt 3)** gelten jetzt verbindlich. Deine Korrekturen für Werkzeuge 1–6 sind eingearbeitet; wo du eine Grafik verlangt hast, stehen vorerst die beobachteten Werte als Text im Kasten, sofern sie fest sind (nicht zufällig).

## Feststehende Prämisse (nicht diskutieren)

Der Gegeben-Kasten bleibt die Form der Einblendung, und deine Autorenregel ist der Maßstab. **Bewerte ausschließlich die 230 Kästen in `review/karten-mit-gegeben.txt`** (Werkzeuge 7–8, Wahrscheinlichkeit 1–8, Prozesse 1–8). Jeder Eintrag zeigt alle früheren Karten der Lektion, die Karte selbst (mit Optionen und richtiger Antwort) und den jetzigen Kasten.

## Was du prüfst (in dieser Rangfolge)

1. **Verrät der Kasten die Antwort** dieser Karte oder nimmt ihren Denkschritt vorweg (Regel 4)?
2. **Fehlt etwas**, ohne das die Karte isoliert nicht beantwortbar ist (Regel 2 und 3)?
3. **Zu lang oder doppelt** (Regel 6): mehr als ein bis zwei kurze Sätze, Wiederholungen aus dem Fragetext, Ablaufbeschreibungen, die zum Beantworten nicht nötig sind.

**Melde nur Abweichungen**, keine Bestätigungen. Lieber ein belastbarer Befund als drei Vermutungen.

## Ausgabeformat

1. **Korrekturen**, nach Datei in der Reihenfolge der Datei gruppiert. Pro Befund genau eine Zeile Kopf und ein Ersatztext:
   - Kopf: `**<Lektions-ID> Karte <n>** – [Verrät | Fehlt | Zu lang] – <Begründung in einem Satz>`
   - darunter `> <vollständiger neuer deutscher Kastentext>` oder `> (Kasten entfernen)`. TeX in `\( \)`, deutsches Dezimalkomma; in TeX `{,}`.
2. **Beobachtungskarten**: Karten, die nach einer Simulation fragen, was der Lernende gesehen hat, und die auch mit korrigiertem Kasten nur mit einer Grafik oder Stichprobe sauber beantwortbar wären (Regel 5). Nur Lektions-ID, Karte und ein Halbsatz, was gezeigt werden müsste. Feste (nicht zufällige) Werte, die als Text reichen, gehören stattdessen als Korrektur in Teil 1.
3. **Zahl der Befunde** je Kategorie in einer Zeile.
