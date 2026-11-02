# Prüfauftrag: Wie bekommt eine Karte die Werte früherer Karten?

Du bekommst eine Momentaufnahme im aktuellen Arbeitsverzeichnis. **Nur lesen: keine Dateien ändern, nichts installieren.** Antworte auf **Deutsch** als Markdown.

## Kontext

Die Lern-App „Stochastic Learning“ ist nach Brilliant.org aufgebaut: Lektionen aus 9–12 Karten, **immer nur eine Karte auf dem Bildschirm**. Zusätzlich gibt es „Fehler wiederholen“: Dort erscheint eine einzelne Karte **ganz ohne die Karten davor**. Der Lernende (ein Student, der sich allein auf „Stochastische Prozesse“ vorbereitet) hat sich beschwert: Die Karte „Wie viel Koffein ist nach 8 Stunden noch übrig?“ (Bild `problem-vorher.png`) setzt voraus, dass er sich die Werte von zwei Karten vorher gemerkt hat (100 mg Espresso um 20 Uhr, 13 % Abbau pro Stunde).

## Feststehende Prämisse (nicht diskutieren)

Karten, die sich auf eine frühere Karte beziehen, müssen künftig ohne Gedächtnis beantwortbar sein. Karten, die schon für sich stehen, bleiben unverändert. **Offen ist nur, was eingeblendet wird.**

## Die Varianten

- **A – Gegeben-Kasten mit allen Kennzahlen**, auch mit Zwischenergebnissen früherer Karten, auf denen die Frage aufbaut (aktueller Stand, Bild `variante-a-kaffee.png`: „Um 20 Uhr 100 mg Koffein im Blut; pro Stunde werden 13 % des Rests abgebaut, also Faktor 0,87 pro Stunde.“).
- **B – Gegeben-Kasten nur mit den Ausgangsdaten** des Szenarios, ohne Zwischenergebnisse (beim Kaffee also ohne „Faktor 0,87“, beim Papier ohne „\(0{,}1 \cdot 2^{10}\)“, bei der Zahlenmaschine ohne die Regel).
- **C – Die Ausgangsfrage einblenden**: der Text der Karte, auf der die Kette aufbaut (beim Kaffee Karte 1), wörtlich als Kasten über der Frage. Der Lernende hält das für ausreichend: „Ich glaube, einfach die Frage, auf der alles aufgebaut ist, sollte reichen.“
- **D – Die direkt vorherige Frage einblenden.**

Mischformen sind erlaubt, wenn du sie begründest.

## Material

- `review/karten-mit-gegeben.txt`: alle bisher betroffenen Karten aus 6 Leveln (Werkzeuge 1–6), jeweils mit **allen früheren Karten der Lektion** (Fragetext, Typ, Optionen, richtige Antwort) und dem Gegeben-Kasten nach Variante A. TeX steht in `\( \)`, `{,}` ist ein deutsches Dezimalkomma. Damit kannst du jede Variante an echten Fällen durchspielen.
- `AUTHORING.md`: die didaktischen Regeln der App (Abschnitt „Didactic rules“ und der neue Absatz „Every card must be answerable on its own“).

## Wonach du bewertest (in dieser Rangfolge)

1. **Nichts merken müssen**: Ist die Karte mit der Variante beantwortbar, auch in „Fehler wiederholen“, wo die Karten davor fehlen? Prüfe das an den Fällen in der Datei; nenne Fälle, in denen eine Variante nicht reicht.
2. **Kein Denkschritt wird weggenommen**: Verrät die Einblendung die Antwort dieser Karte oder nimmt sie den Schritt vorweg, den die Karte üben soll?
3. **Kürze und Lesbarkeit** auf dem Handy.
4. **Pflegbarkeit**: Lässt sich die Regel für Autoren über 24 Level (rund 1400 Karten) einfach und einheitlich anwenden?

**Begründe jedes Urteil konkret an Karten aus der Datei.** Keine allgemeinen Lernpsychologie-Ausführungen ohne Bezug zu den Fällen.

## Ausgabeformat

1. **Empfehlung** (eine Variante oder Mischform) in 3–5 Sätzen.
2. **Vergleich**: kurze Tabelle Varianten × Kriterien mit je einem Stichwort.
3. **Autorenregel**: die Regel in höchstens 6 Punkten, so formuliert, dass ein Autor sie Karte für Karte anwenden kann (was in die Einblendung gehört, was nicht, insbesondere zu Zwischenergebnissen früherer Karten).
4. **Fälle, die nach deiner Regel anders aussehen müssen** als der jetzige Gegeben-Kasten: Lektion + Karte, was zu viel oder zu wenig ist, und der korrigierte Text (deutsch). Nur Abweichungen, keine Bestätigungen.
