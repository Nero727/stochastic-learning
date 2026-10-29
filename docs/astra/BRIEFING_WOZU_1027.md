# Prüfauftrag: Market-Making-Bezüge der Lern-App „Stochastic Learning“

Du bekommst eine Momentaufnahme eines Lernprojekts im aktuellen Arbeitsverzeichnis. **Nur lesen: keine Dateien ändern, nichts installieren.** Du darfst Node-Skripte ausführen, um nachzurechnen oder mehr Aufgabenvarianten zu erzeugen (Node 20 ist installiert). Antworte auf **Deutsch** als Markdown.

## Kontext

Ein Student bereitet sich allein auf eine Uni-Vorlesung „Stochastische Prozesse“ vor und will das Gelernte später für Market-Making-Forschung nutzen. Die App ist nach Brilliant.org aufgebaut: 3 Bereiche × 8 Level. Du hast die Inhalte der Level bereits geprüft; die Befunde sind eingearbeitet.

Neu ist am Ende jedes Levels ein Block **„Wozu?“**: ein kurzer Lesetext (Kernsatz, Situation, was das Level beiträgt, wo es wiederkommt) und darunter **2–3 Aufgaben aus dem Market Making** mit zufälligen Zahlen („Neue Zahlen“ würfelt neu). Der Student wollte damit verstehen, wofür er jedes Kapitel lernt. Die vorgegebene Erzähllinie steht in `docs/MARKET_MAKING.md`, das Format in `docs/AUTHORING.md` (Abschnitt „Market-making link“).

## Feststehende Prämisse (nicht diskutieren)

Dass es diese Blöcke gibt, ihr Format und die Erzähllinie (Market Maker für eine Aktie; zufällige Fills, Inventarrisiko, adverse Selektion; am Ende das Avellaneda–Stoikov-Modell) stehen fest. **Bewerte ausschließlich die 24 Blöcke selbst.**

## Was du prüfst

Alle 24 Blöcke stehen in Lernreihenfolge in `review/bridges.txt`: Texte und je drei Varianten jeder Aufgabe (Fragetext, Antwort mit Toleranz bzw. Optionen mit ✔, Tipps, Lösungsweg, diagnostizierte Fehlerwerte). TeX steht in `\( \)` bzw. `\[ \]`, `{,}` ist ein deutsches Dezimalkomma. Die Quelldatei jedes Blocks ist genannt (`SL.registerBridge` am Ende der Datei). Mit `node review-bridge-tasks.js <area> <level> <seeds>` erzeugst du weitere Varianten (z. B. `node review-bridge-tasks.js prozesse 8 1,2,3,4,5,6,7,8`). Die Lesefassungen der Level-Inhalte aus deiner letzten Prüfung liegen in `review/<area>-<n>.txt`, falls du nachsehen willst, was ein Level tatsächlich lehrt.

Prüfe nach diesen Achsen, in dieser Rangfolge:

1. **Fachliche Fehler**: falsche Rechnung, falsche Lösung oder markierte Option, ein Fehlerwert, der in Wahrheit richtig ist, ein Generator, der für manche Zufallszahlen falsche oder unsinnige Aufgaben erzeugt (prüfe dafür mehrere Seeds).
2. **Market Making falsch dargestellt**: Aussagen über Market Making, Orderbücher oder das Avellaneda–Stoikov-Modell, die nicht stimmen oder mehr behaupten, als das vereinfachte Modell hergibt; fehlende Modellannahmen, wo eine Rechnung sie braucht.
3. **Passung zum Level**: Der Block benutzt Begriffe oder Werkzeuge, die das Level (laut `docs/SYLLABUS.md` bzw. den früheren Leveln) noch nicht eingeführt hat; die Aufgaben sind deutlich schwerer als das Level oder haben mit seinem Werkzeug wenig zu tun.
4. **Roter Faden**: Widersprüche zwischen Blöcken (unterschiedliche Zahlen oder Begriffe für dasselbe, falsche Verweise auf andere Level), Brüche in der Erzähllinie.
5. **Sprache**: nur Fehler, die das Verständnis stören.

**Melde nur, was du nachgerechnet bzw. konkret begründet hast.** Lieber wenige belastbare Befunde als viele Vermutungen. Kein Lob einzelner Blöcke, keine Stilvorlieben.

## Ausgabeformat

1. **Befunde**, nach Level in Lernreihenfolge gruppiert, innerhalb des Levels nach Schwere sortiert. Pro Befund:
   - Kopf: `**[Fehler | Market Making | Passung | Roter Faden | Sprache]** <Bereich> <Level> – Text bzw. Aufgabe <n>`
   - was falsch ist, mit deiner Rechnung oder Begründung (bei Generatoren mit Seed),
   - konkreter Korrekturvorschlag.
2. **Kurzurteil je Block**: eine Zeile mit Note 1–5 (5 = fachlich einwandfrei, motivierend und passend zum Level) und einem Satz.
3. **Gesamturteil** (höchstens 5 Punkte): Erfüllen die Blöcke ihren Zweck – versteht ein Lernender danach, wofür er das Kapitel gelernt hat? Was fehlt am roten Faden?
