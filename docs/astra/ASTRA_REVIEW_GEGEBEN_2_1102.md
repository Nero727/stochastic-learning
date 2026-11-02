## 1. Korrekturen

### werkzeuge-7.js

**wz7-matrix-vektor Karte 2** – [Zu lang] – Für die ruhigen Märkte wird ausschließlich die Übergangswahrscheinlichkeit nach hektisch benötigt.
> Nach einer ruhigen Minute folgt mit Wahrscheinlichkeit 10 % eine hektische Minute.

**wz7-matrix-vektor Karte 3** – [Zu lang] – Neben dem bereits berechneten Zustrom aus ruhig werden nur die Anzahl hektischer Märkte und deren Bleibewahrscheinlichkeit benötigt.
> Von den ruhigen Märkten werden im Mittel 50 hektisch. Von den derzeit 500 hektischen Märkten bleiben 60 % hektisch.

**wz7-matrix-vektor Karte 9** – [Fehlt] – Die Beschreibung der Iteration ersetzt nicht die festen Verläufe, deren Annäherung verglichen werden soll.
> Berechneter Anteil ruhiger Märkte nach \(n\) Minuten, gerundet; der Anteil hektischer Märkte ergänzt jeweils auf 1:
>
> | \(n\) | Start ruhig | Start 50 : 50 | Start hektisch |
> |---:|---:|---:|---:|
> | 1 | 0,9 | 0,65 | 0,4 |
> | 4 | 0,8125 | 0,78125 | 0,75 |
> | 8 | 0,8008 | 0,7988 | 0,7969 |

**wz7-stochastisch Karte 9** – [Zu lang] – Die Schrittzahl und die rückblickende Ablaufbeschreibung werden für den Vergleich zwischen Tabelle und Matrix nicht benötigt.
> Zustandsreihenfolge: dünn, normal, tief; Zeile = jetzt, Spalte = nächste Minute: \(P=\begin{pmatrix}0{,}5&0{,}4&0{,}1\\0{,}2&0{,}6&0{,}2\\0{,}1&0{,}3&0{,}6\end{pmatrix}\). Die Tabelle zeigt die beobachteten Übergangsanteile nach „dünn“.

**wz7-stochastisch Karte 10** – [Zu lang] – Die konkrete Orderbuchmatrix ist für die bereits vollständig formulierte Frage nach der allgemeinen Eigenschaft stochastischer Matrizen entbehrlich.
> (Kasten entfernen)

### werkzeuge-8.js

**wz8-potenzen Karte 7** – [Fehlt] – Es fehlen die festen Iterationswerte, an denen die Annäherung erkannt werden soll.
> Der Markt startet hektisch; berechnete Anteile ruhiger Märkte nach \(n\) Minuten, gerundet:
>
> | \(n\) | Anteil ruhig |
> |---:|---:|
> | 0 | 0 |
> | 1 | 0,5 |
> | 2 | 0,7 |
> | 4 | 0,812 |
> | 8 | 0,832787 |
> | 12 | 0,833319 |

**wz8-fixvektoren Karte 3** – [Zu lang] – Gesamtzahl und Wechselquote aus B wiederholen die Herleitung des bereits angegebenen Zustroms von 180 Händlern.
> Heute sind 600 Händler bei A; davon wechseln morgen 10 % nach B. Aus B kommen morgen 180 Händler hinzu.

**wz8-fix-berechnen Karte 9** – [Zu lang] – Für das Einsetzen in die Normierungsbedingung wird nur die zuvor berechnete Beziehung zwischen \(\pi_2\) und \(\pi_1\) benötigt.
> Aus dem vorherigen Schritt gilt \(\pi_2=0{,}6\,\pi_1\).

**wz8-ausblick Karte 5** – [Fehlt] – Matrix und Klickanweisung liefern keine sichtbaren Verlaufswerte für die verlangte Beobachtung.
> Berechnete Verteilungen nach \(n\) Minuten in der Reihenfolge dünn, normal, tief, gerundet:
>
> | \(n\) | Start dünn | Start tief |
> |---:|---|---|
> | 1 | \((0{,}6;\ 0{,}3;\ 0{,}1)\) | \((0{,}1;\ 0{,}3;\ 0{,}6)\) |
> | 4 | \((0{,}25;\ 0{,}4872;\ 0{,}2628)\) | \((0{,}1875;\ 0{,}4872;\ 0{,}3253)\) |
> | 8 | \((0{,}2031;\ 0{,}4997;\ 0{,}2972)\) | \((0{,}1992;\ 0{,}4997;\ 0{,}3011)\) |

### wahrscheinlichkeit-1.js

**w1-zufall Karte 11** – [Fehlt] – Die zuvor ausdrücklich eingeführte Unabhängigkeit fehlt, obwohl gerade die Bedeutung der bisherigen Würfe beurteilt werden soll.
> Die Würfe der fairen Münze sind voneinander unabhängig.

**w1-ereignisse Karte 6** – [Fehlt] – Ohne die zuvor bestimmte Ereignismenge muss der Lernende das Abzählen wiederholen, bevor er die Wahrscheinlichkeit bilden kann.
> Die Augensumme 7 entsteht bei den sechs Paaren \((1;6)\), \((2;5)\), \((3;4)\), \((4;3)\), \((5;2)\) und \((6;1)\).

**w1-und-oder Karte 10** – [Fehlt] – Das Ergebnis aus Karte 9 fehlt als Eingabe für den jetzt verlangten Übergang zum Gegenereignis.
> Zuvor berechnet: \(P(A\cup B)=0{,}7\).

### wahrscheinlichkeit-2.js

**w2-formel Karte 4** – [Zu lang] – Prozentsätze und daraus berechnete Anzahlen enthalten dieselbe Information doppelt.
> Von 1000 Orders sind 400 groß; darunter sind 100 Käufe.

**w2-umkehren Karte 5** – [Zu lang] – Die Ausgangswerte zur Berechnung der Schnittwahrscheinlichkeit sind nach deren Übernahme entbehrlich.
> \(P(\text{groß})=0{,}2\); zuvor berechnet: \(P(\text{Kauf}\cap\text{groß})=0{,}12\).

**w2-unabhaengig Karte 4** – [Fehlt] – Für den Vergleich mit der Definition fehlen die beiden zuvor berechneten bedingten Wahrscheinlichkeiten.
> Ohne Zusatzinformation gilt \(P(\text{Summe }7)=P(\text{Summe}\ge10)=\tfrac16\). Zuvor berechnet: \(P(\text{Summe }7\mid\text{Rot gerade})=\tfrac16\) und \(P(\text{Summe}\ge10\mid\text{Rot }6)=\tfrac12\).

### wahrscheinlichkeit-4.js

**w4-schwerpunkt Karte 6** – [Zu lang] – Die Auszahlungsverteilung wiederholt die bereits abgeschlossene Berechnung der Gesamtauszahlung.
> In den betrachteten 100 Runden beträgt die Gesamtauszahlung 250 €.

**w4-linearitaet Karte 3** – [Zu lang] – Würfelszenario und ausgeschriebene Spielregel sind neben dem Gewinnterm und seinem berechneten Erwartungswert doppelt.
> Der Gewinn im neuen Spiel ist \(2X-3\) Euro; sein zuvor berechneter Erwartungswert beträgt 4 €.

**w4-typisch Karte 4** – [Zu lang] – Für die Umrechnung auf einen Tagesdurchschnitt reicht das zuvor berechnete Gesamtergebnis.
> Für 100 Tage wurde ein erwarteter Gesamtgewinn von −51 € berechnet.

### wahrscheinlichkeit-5.js

**w5-welche Karte 8** – [Zu lang] – Händlerzahl und Einzelwahrscheinlichkeit wiederholen die Herleitung des bereits bestimmten Näherungsparameters.
> Die Anzahl der Orders pro Sekunde wird durch eine Poisson-Verteilung mit \(\lambda=2\) angenähert.

### wahrscheinlichkeit-6.js

**w6-verteilungsfunktion Karte 5** – [Fehlt] – Die Dichtebeschreibung ersetzt die beobachtete Steilheit der Verteilungsfunktion durch eine zusätzliche Herleitung.
> Für die Dreiecksdichte auf \([0;2]\) ergeben sich diese Werte von \(F\) an den Grenzen gleich breiter Ausschnitte:
>
> | Ausschnitt | \(F\) am linken Rand | \(F\) am rechten Rand |
> |---|---:|---:|
> | 0 bis 0,1 | 0 | 0,005 |
> | 0,95 bis 1,05 | 0,45125 | 0,54875 |
> | 1,9 bis 2 | 0,995 | 1 |

**w6-verteilungsfunktion Karte 9** – [Zu lang] – Die vollständige Dichtebeschreibung wird für den Schritt zum Gegenereignis nicht mehr benötigt.
> Zuvor berechnet: \(F(1{,}5)=P(X\le1{,}5)=0{,}875\).

### wahrscheinlichkeit-8.js

**w8-bootstrap Karte 6** – [Zu lang] – Einzelne Ausgangswerte und Simulationsanzahl werden für die Interpretation der Histogrammbreite nicht benötigt.
> Das Histogramm zeigt Mittelwerte von Bootstrap-Stichproben mit jeweils acht Trades.

### prozesse-1.js

**sp1-grenzwert Karte 6** – [Fehlt] – Die Verteilungsnamen allein zeigen nicht die feste Veränderung der Balkenhöhen beim Verfeinern.
> Balken: \(\operatorname{Binomial}(n,3/n)\); orange Punkte: \(\operatorname{Poisson}(3)\). Berechnete Wahrscheinlichkeiten an drei Vergleichsstellen, gerundet:
>
> | Darstellung | \(k=0\) | \(k=3\) | \(k=6\) |
> |---|---:|---:|---:|
> | Balken, \(n=5\) | 0,0102 | 0,3456 | 0 |
> | Balken, \(n=20\) | 0,0388 | 0,2428 | 0,0454 |
> | Balken, \(n=80\) | 0,0470 | 0,2284 | 0,0494 |
> | Orange Punkte | 0,0498 | 0,2240 | 0,0504 |

### prozesse-2.js

**sp2-erlang Karte 5** – [Zu lang] – Neben dem berechneten Gegenereignis genügen die Bedeutung der Zählvariable und die Bedingung für den Positionsabbau.
> Die Position ist beim dritten Fill abgebaut; \(N(3)\) zählt die Fills in drei Minuten. Zuvor berechnet: \(P(N(3)\le2)\approx0{,}4232\).

### prozesse-3.js

**sp3-ausduennen Karte 7** – [Zu lang] – Der lange Rückblick lässt sich auf das Modell und die Bedeutung der Balken beschränken.
> Pro Minute kommen im Mittel 10 Poisson-verteilte Orders; jede trifft unabhängig mit 30 % deine Quote. Die Balken zeigen die mittlere Zahl vorbeigegangener Orders, gruppiert nach der Zahl der Fills.

**sp3-ausduennen Karte 8** – [Zu lang] – Das frühere Ergebnis der Poisson-Welt wird für den Zusammenhang bei genau zehn Orders nicht benötigt.
> Orders, die deine Quote treffen, heißen Fills; die übrigen gehen vorbei. Verglichen werden Minuten mit unterschiedlich vielen Fills.

**sp3-gruende Karte 4** – [Zu lang] – Tageslänge, mittlere Rate und Simulationsumfang sind für die Folgerung aus den bereits beobachteten Dispersionsindizes entbehrlich.
> Die Handelstage haben ein U-förmiges Ankunftsmuster. Der Dispersionsindex \(D\) lag bei 30-Minuten- und 2-Stunden-Fenstern deutlich über 1, bei ganzen Tagen nahe 1.

### prozesse-4.js

**sp4-orderbuch Karte 4** – [Zu lang] – Für das Ablesen der gemessenen Phasendauer werden die Übergangsquoten und die Mindestlaufzeit nicht benötigt.
> Eine dünne Phase umfasst aufeinanderfolgende Minuten im Zustand „dünn“. Die Darstellung zeigt die gemessenen Phasendauern in Minuten.

### prozesse-5.js

**sp5-klassen Karte 8** – [Zu lang] – Für die Kommunikationsklassen werden die möglichen Verbindungen benötigt, nicht ihre Wahrscheinlichkeiten und Zeiteinheiten.
> Verbindungen: Orderbuch dünn ↔ normal ↔ tief; Inventar short ↔ flach ↔ long, zusätzlich short → Stopp und long → Stopp; Limit-Order wartet → ausgeführt oder storniert. Aus Stopp, ausgeführt und storniert führt kein Weg zurück.

**sp5-rekurrenz Karte 4** – [Fehlt] – Die zuvor ermittelten Rückkehrwahrscheinlichkeiten fehlen als Eingaben für die jetzt verlangte Klassifikation.
> Die Rückkehrwahrscheinlichkeit beträgt für „hektisch“ im Markt \(f=1\) und für „wartet“ bei der Limit-Order \(f=0{,}7\).

**sp5-stationaer Karte 3** – [Zu lang] – Der bereits im Fragetext genannte Abfluss muss nicht nochmals durch Bestandszahlen und Übergangsquoten beschrieben werden.
> Etwa 500 Bücher sind normal; davon werden pro Minute im Mittel 20 % dünn. Aus tief gibt es keinen direkten Übergang nach dünn.

**sp5-konvergenz Karte 8** – [Fehlt] – Es fehlen die festen Werte der beiden angezeigten Größen, deren unterschiedliches Verhalten beurteilt werden soll.
> Start flach, genau ein Fill pro Minute; berechnete Werte, gerundet, wobei der Zeitanteil die Minuten 1 bis \(n\) umfasst:
>
> | \(n\) | \(P(\text{flach in Minute }n)\) | Anteil flacher Minuten |
> |---:|---:|---:|
> | 1 | 0 | 0 |
> | 2 | 1 | 0,5 |
> | 3 | 0 | 0,3333 |
> | 4 | 1 | 0,5 |
> | 7 | 0 | 0,4286 |
> | 8 | 1 | 0,5 |

**sp5-zeitpunkt Karte 7** – [Zu lang] – Der Kasten wiederholt den hektischen Startanteil und führt Übergangsquoten auf, die für die Beobachtung des gezeigten Verlaufs nicht benötigt werden.
> 1000 Märkte starten unabhängig nach \(\pi=(\tfrac23;\tfrac13)\), in der Reihenfolge ruhig, hektisch. Die Darstellung zeigt den Anteil hektischer Märkte und die Zustandswechsel einzelner Märkte im Zeitverlauf.

### prozesse-6.js

**sp6-irrfahrt Karte 9** – [Fehlt] – „Typischer Abstand“ legt die zuvor ausdrücklich gegebene Breitenregel des Bandes nicht eindeutig fest.
> Das Band reicht nach \(n\) Schritten von \(-\sqrt n\) bis \(+\sqrt n\).

**sp6-stoppzeiten Karte 4** – [Zu lang] – Die ausführliche Wiederholung des Spiels und drei erlaubte Beispiele sind für die gemeinsame Eigenschaft der Regeln nicht nötig.
> Erlaubt: bei 3 € Gewinn oder nach genau zehn Runden aufhören. Verboten: eine Runde vor dem ersten Verlust aufhören.

**sp6-stoppzeiten Karte 9** – [Fehlt] – Der bloße Name des Satzes liefert weder seine Aussage noch die Voraussetzung, mit der die aktuelle Strategie verglichen werden soll.
> Im fairen Münzspiel startet der Gewinn bei \(S_0=0\). Der hier verwendete Satz vom optionalen Stoppen besagt: Für eine Stoppzeit \(\tau\) mit fester endlicher Obergrenze gilt \(E[S_\tau]=0\).

**sp6-stoppzeiten Karte 12** – [Zu lang] – Fairness, Stopp beim ersten Gewinn und Kapitalbegrenzung sind im ausdrücklich betrachteten Fall von sechs Verlusten entbehrlich.
> Du verlierst sechs Runden hintereinander. Der erste Einsatz beträgt 1 € und wird nach jedem Verlust verdoppelt.

### prozesse-7.js

**sp7-grenzwert Karte 10** – [Fehlt] – Die Beschreibung des Zoomkastens enthält keine Achsenmaße, aus denen sein Höhenverhältnis abgelesen werden kann.
> Normierte Vergleichswerte einer passenden Zoom-Skalierung:
>
> | Zoomstufe | Zeitfensterbreite | Höhe des Ausschnitts |
> |---:|---:|---:|
> | 0 | 1 | 1 |
> | 1 | 0,25 | 0,5 |
> | 2 | 0,0625 | 0,25 |
> | 3 | 0,015625 | 0,125 |

### prozesse-8.js

**sp8-drift-diffusion Karte 9** – [Zu lang] – Modellformel und Parameter wiederholen die Herleitung der bereits angegebenen Eingaben für die Intervallbildung.
> Nach 25 Tagen beträgt der Erwartungswert 110 und die Standardabweichung 10.

**sp8-gitter Karte 4** – [Fehlt] – Die Aussage „nie größer“ benötigt ausdrücklich ineinander enthaltene Gitterpunkte.
> Beide Gitter zeigen denselben Brownschen Pfad auf \([0;1]\). Das grobe Gitter verwendet jeden 64., 16. oder 4. Punkt des feinen Gitters mit 256 gleich langen Schritten.

**sp8-ou Karte 8** – [Fehlt] – Die Prozessgleichung ersetzt weder die beobachtete Rückkehrgeschwindigkeit noch die sichtbare Änderung der Bandbreite.
> Feste Vergleichswerte für \(\mu=0\), \(\sigma=1\) und Start bei 3; nur \(\theta\) wird verändert:
>
> | \(\theta\) | Mittelwert bei \(t=1\) | Halbe Breite des langfristigen 95-%-Bandes |
> |---:|---:|---:|
> | 0,5 | 1,8196 | 1,9600 |
> | 1 | 1,1036 | 1,3859 |
> | 2 | 0,4060 | 0,9800 |

**sp8-avellaneda Karte 9** – [Zu lang] – Die vollständige Preis- und Intensitätsparametrisierung wird für den Vergleich der beobachteten Inventarverläufe nicht benötigt.
> Verglichen werden Inventarverläufe \(q(t)\) über 60 Sekunden bei \(\gamma=0\) und \(\gamma>0\), mit sonst gleichen Einstellungen. Ein Bid-Fill erhöht \(q\) um 1, ein Ask-Fill senkt \(q\) um 1.

## 2. Beobachtungskarten

- **wz7-stochastisch Karte 9** – beobachtete Übergangshäufigkeiten aus „dünn“ neben der Matrix.
- **w1-zufall Karte 9** – Verlauf des Kopfanteils über die simulierten Würfe.
- **w3-baum Karte 10** – Anzahl großer Orders und Gesamtzahl der simulierten Orders.
- **w4-verteilung Karte 10** – relative Häufigkeiten der Maxima bei mehreren Stichprobengrößen neben den theoretischen Wahrscheinlichkeiten.
- **w4-schwerpunkt Karte 4** – Verlauf der durchschnittlichen Auszahlung über die Spielrunden.
- **w4-typisch Karte 7** – mehrere simulierte Jahresverläufe des aufgelaufenen Gewinns.
- **w5-geometrisch Karte 9** – Verlauf der mittleren Wartezeit über die simulierten Runden.
- **w5-poisson Karte 9** – Stichprobenmittelwert und Stichprobenvarianz der simulierten Minutenzählungen.
- **w6-dichte Karte 6** – beobachtete Klassenanteile um 1 s für die verschiedenen Klassenbreiten.
- **w6-dichte Karte 7** – beobachtete Klassenanteile und Klassenbreiten um 1 s zur Bildung ihrer Quotienten.
- **w6-gleich Karte 8** – Verlauf des Stichprobenmittelwerts der Wartezeiten.
- **w6-exponential Karte 4** – Histogramm der Wartezeiten mit vergleichbaren Klassenbreiten.
- **w6-normal Karte 3** – Stichprobenhistogramm mit Grenzen bei −2 und 2 Cent und ablesbaren Häufigkeiten.
- **w6-simulieren Karte 5** – Histogramm der erzeugten Wartezeiten neben der verwendeten Verteilungsfunktion.
- **w7-gemeinsam Karte 10** – simulierte Zellanteile neben den jeweiligen Modellwahrscheinlichkeiten.
- **w7-kovarianz Karte 8** – beschriftete Punktwolke für \(\rho=-0{,}9\).
- **w8-lln Karte 4** – Verlauf des laufenden Würfelmittelwerts.
- **w8-lln Karte 7** – Kopfanteil und Anzahlabweichung über dieselben 10 000 Würfe.
- **w8-zgs Karte 4** – Histogramme der Mittelwerte für verschiedene \(n\) mit gemeinsamer horizontaler Skala.
- **w8-zgs Karte 8** – Histogramm der Mittelwerte aus jeweils 30 exponentiellen Wartezeiten.
- **w8-abhaengigkeit Karte 4** – Streuung der simulierten Reihenmittelwerte bei \(\rho=0{,}9\) neben dem naiven Vergleichsbereich.
- **w8-abhaengigkeit Karte 10** – Backtest- und Live-Ergebnisse der wiederholt ausgewählten Strategien.
- **sp1-zaehlprozess Karte 9** – mehrere simulierte Ankunftsfolgen auf einer gemeinsamen Zeitachse.
- **sp1-fenster Karte 5** – empirische Häufigkeitsbalken neben den Poisson-Wahrscheinlichkeiten.
- **sp1-zuwaechse Karte 5** – mittlere Zuwächse zwischen Minute 1 und 3, gruppiert nach \(N(1)\).
- **sp2-erste Karte 6** – Anzahl erster Ankünfte innerhalb von 30 Sekunden und Gesamtzahl der Runden.
- **sp2-abstaende Karte 8** – Histogramm der gemessenen Abstände zwischen Orders.
- **sp2-gedaechtnislos Karte 6** – vergleichbar normierte Histogramme aller Wartezeiten und der Restwartezeiten für ein angegebenes \(s\).
- **sp2-paradoxon Karte 7** – gemessene Restwartezeiten der zufällig eintreffenden Beobachter.
- **sp2-paradoxon Karte 8** – gemessene Gesamtlängen der von Beobachtern getroffenen Lücken.
- **sp3-mischen Karte 5** – Histogramm der Abstände im zusammengeführten Strom mit den eingestellten Raten und passenden Vergleichskurven.
- **sp3-ausduennen Karte 4** – Häufigkeitsverteilung, Mittelwert und Varianz der Fills für das eingestellte \(p\).
- **sp3-ausduennen Karte 7** – mittlere Zahl vorbeigegangener Orders, gruppiert nach der beobachteten Fillzahl.
- **sp3-schaetzen Karte 5** – Verteilung der wiederholten Ratenschätzungen auf einer ablesbaren Skala.
- **sp3-schaetzen Karte 8** – Anzahl überdeckender Intervalle und Gesamtzahl der simulierten Intervalle.
- **sp3-pruefen Karte 6** – beobachtete Dispersionsindizes aller drei Modelle neben dem Poisson-Vergleichsbereich.
- **sp3-pruefen Karte 7** – beobachteter Dispersionsindex des regelmäßigen Modells mit Vergleichsmarke bei 1.
- **sp4-verteilung Karte 9** – simulierte Punkte und berechnete Balken für dieselben Zeitpunkte und Zustände.
- **sp4-orderbuch Karte 4** – gemessene Dauern dünner Phasen beziehungsweise deren Häufigkeitstabelle.
- **sp5-rekurrenz Karte 9** – Verteilung der Besuchszahlen aus den simulierten Runden.
- **sp5-konvergenz Karte 3** – laufende Zeitanteile für verschiedene Startzustände neben \(\pi\).
- **sp5-zeitpunkt Karte 7** – Verlauf des hektischen Anteils sowie sichtbare Zustandswechsel einzelner Märkte.
- **sp6-martingal Karte 9** – empirische mittlere Zuwächse der drei Prozesse, getrennt nach aktueller Lage.
- **sp6-stoppzeiten Karte 8** – Gewinne und Verluste vieler Spiele für mehrere Obergrenzen \(N\).
- **sp7-grenzwert Karte 5** – Pfade für alle drei Schrittgrößen bei mehreren Verfeinerungsstufen und vergleichbaren Achsen.
- **sp7-zuwaechse Karte 4** – Histogramme bei \(t=1\) und \(t=4\) mit gemeinsamer horizontaler Skala.
- **sp7-quadvar Karte 7** – tatsächlich berechnete Quadrat- und Betragssummen desselben simulierten Pfades für mehrere Gitter.
- **sp7-spiegelung Karte 7** – beobachtete Treffer- und Endpunktanteile für jede der drei Höhen.
- **sp7-treffzeiten Karte 5** – empirische Treffzeitkurve samt theoretischer Vergleichskurve und 50-%-Markierung.
- **sp8-gitter Karte 7** – beobachtete Trefferanteile derselben Pfadstichprobe auf den verschiedenen Gittern.
- **sp8-avellaneda Karte 9** – vergleichbare Inventarverläufe bei \(\gamma=0\) und \(\gamma>0\).

## 3. Zahl der Befunde

Verrät: **0** · Fehlt in Teil 1: **16** · Zu lang: **26** · Beobachtungskarten in Teil 2: **51**; insgesamt **88 unterschiedliche Karten**, davon **5** in beiden Teilen.