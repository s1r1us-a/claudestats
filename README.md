# Claude Stats 📊

Ein lokales Statistik-Dashboard für deinen **Claude-Datenexport** — im Apple-Design mit warmer Claude-Palette, komplett offline, ohne Abhängigkeiten.

Ziehe die `conversations.json` Datei deines Exports in den Browser und erhalte über 40 Kennzahlen, interaktive Charts und einen durchsuchbaren Chat-Reader.

> 🔒 **Privatsphäre:** Alles läuft zu 100 % lokal in deinem Browser. Es gibt keinen Server, kein Tracking, keine externen Bibliotheken — deine Daten verlassen niemals deinen Rechner.

## Features

### 📈 Statistik-Dashboard
- **Überblick** — Gespräche, Nachrichten, Wörter, geschätzte Tokens, aktive Tage, allererste & letzte Nachricht
- **Aktivität** — Tagesverlauf, Wochentags- & Stunden-Verteilung, Wochentag×Uhrzeit-Heatmap, GitHub-Style-Kalender, Streaks, Nachteulen-Quote
- **Artefakte** — von Claude erzeugte Artefakte (Code, React, HTML, SVG, Markdown, Diagramme): Anzahl, Typ-Verteilung, Top-Sprachen, Verlauf über Zeit
- **Extended Thinking** — Anteil der Antworten mit sichtbaren Gedanken, Umfang der mitlesbaren Überlegungen, Verteilung nach Wortzahl
- **Gespräche** — Top 10, Themen-Wortwolke, One-Shot-Chats, wieder aufgegriffene & markierte Gespräche
- **Medien & Tools** — angehängte Dokumente nach Typ, aus Anhängen gelesene Wörter, hochgeladene Dateien, Code-Blöcke, Tool-Nutzung (Websuche, Code-Analyse)
- **Text-Insights** — Top-Wörter deiner Prompts (Stoppwort-gefiltert DE/EN), Fragen-Quote, längste Nachrichten
- **Fun Facts** — Buchseiten-Äquivalent, Kino-Vergleich, längste Session, nächtlichste Nachricht, Emoji-Zähler u. v. m.
- **Umweltbilanz** — grobe Schätzung von Energie, Wasser & CO₂ (mangels Messwerten im Export)

### 💬 Chat-Reader
Alle Gespräche als lesbarer Chatverlauf mit Markdown-Rendering (Tabellen, Listen, Code-Blöcke):
- Volltextsuche über alle Nachrichten mit **Treffer-Highlighting**
- Sortierung (Neueste / Längste / A–Z) + permanenter Gesprächszähler
- **„Gedanken"-Toggle**: Extended Thinking von Claude einblenden
- Anhänge, hochgeladene Dateien und Artefakte werden als Chips angezeigt
- Sprungmarken aus Top-10-Liste und Themen-Wolke direkt in den Reader

### 🎨 Design
- Apple-inspiriertes UI mit Glassmorphism, animierten Verläufen und Count-Up-Zahlen
- Warme, auf Claude abgestimmte Coral/Clay-Palette
- **Light & Dark Mode** mit Umschalter (Light ist Standard)
- Eigene, leichtgewichtige SVG-Chart-Bibliothek mit Tooltips und Animationen
- Responsive bis Mobile

### 🎲 Demo-Modus
Keine Export-Dateien zur Hand? Ein Klick auf **„Mit Demo-Daten ausprobieren"** generiert 120 realistische Beispiel-Gespräche (deterministisch, im Claude-Exportschema) und zeigt das komplette Dashboard.

## Verwendung

1. **Claude-Export anfordern:** Claude → *Settings → Privacy → Export data*. Du erhältst einen Download-Link per E-Mail.
2. **ZIP entpacken** — darin liegt `conversations.json`.
3. **`index.html` öffnen** (Doppelklick genügt — kein Server nötig).
4. Die `conversations.json` **in die Dropzone ziehen** und auf **Auswerten** klicken.

## Projektstruktur

```
├── index.html          Struktur: Landing, Dashboard-Sektionen, Chat-Reader
├── css/
│   ├── style.css       Design-Tokens (Dark/Light), Glass-Karten, Charts, Reader
│   └── wrapped.css     Vollbild-„Wrapped"-Story
└── js/
    ├── parser.js       Claude-Export einlesen & normalisieren (ISO-Zeit → Sekunden)
    ├── stats.js        Alle Kennzahlen (reine Berechnung, kein DOM)
    ├── charts.js       SVG-Charts: Area, Balken, Donut, Heatmap, Kalender, …
    ├── markdown.js     Minimaler Markdown-Renderer für den Chat-Reader
    ├── demo.js         Generator für Demo-Daten im Claude-Exportschema
    ├── wrapped.js      „Wrapped"-Rückblick nach Jahr/Monat
    └── app.js          Orchestrierung: Dropzone, Rendering, Reader, Theme
```

Kein Build-Schritt, keine Dependencies — einfach klonen und `index.html` öffnen.

## Hinweise

- Der Claude-Export enthält **keine Modellangabe** pro Nachricht (Opus/Sonnet/Haiku) und **keine Denkzeiten** — Kennzahlen dazu gibt es daher nicht. Statt der Denk*zeit* misst „Extended Thinking" den *Umfang* der mitlesbaren Gedanken in Wörtern.
- **Artefakte**, **Extended Thinking** und **Tool-Nutzung** werden aus den `content`-Blöcken gelesen, sofern der Export sie enthält. Fehlen sie, blenden sich die betroffenen Kacheln aus.
- Die **Umweltbilanz** ist nur eine grobe Größenordnung — der Export liefert keine echten Energie-/Tokenwerte.

## Lizenz

MIT
