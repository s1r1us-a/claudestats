/* ═══════════════════════════════════════════════════════════
   demo.js — Erzeugt einen synthetischen Claude-Export im
   Original-Schema (Array von Konversationen mit flachem
   chat_messages-Array), damit die komplette Parser-Pipeline
   durchlaufen wird.
   Seeded RNG → bei jedem Aufruf identische Demo-Daten.
   ═══════════════════════════════════════════════════════════ */

const Demo = (() => {
  "use strict";

  /* Deterministischer Zufall (mulberry32) */
  function mulberry32(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── Inhalts-Bausteine ────────────────────────────────── */

  const TOPICS = ["Python Pandas", "Reiseplanung Japan", "Bewerbungsschreiben", "Docker Compose",
    "Ernährungsplan", "Excel Formeln", "React Hooks", "Steuererklärung", "Marathon Training",
    "Git Rebase", "Wohnung einrichten", "Linux Server", "Spanisch lernen", "SQL Joins",
    "Fotografie Tipps", "Kündigungsschreiben", "Home Office Setup", "REST API Design",
    "Gartenplanung", "Machine Learning Basics", "PowerPoint Präsentation", "Miete Nebenkosten",
    "CSS Grid Layout", "Kaufvertrag prüfen", "Meal Prep Ideen", "TypeScript Generics",
    "Urlaubsantrag", "Netzwerk Grundlagen", "Motivationsschreiben", "Raspberry Pi Projekt"];

  const TITLE_SUFFIX = ["Hilfe", "erklärt", "Tipps", "Übersicht", "Fragen", "Vergleich", "Anleitung", "Ideen", "Fehler beheben", "optimieren"];

  const USER_MSGS = [
    "Kannst du mir das Schritt für Schritt erklären?",
    "Wie funktioniert das genau? Ich verstehe den Unterschied nicht ganz.",
    "Mach mir bitte eine übersichtliche Tabelle daraus.",
    "Danke! 🙏 Und wie mache ich das am besten in der Praxis?",
    "Gibt es dafür Best Practices? Was empfiehlst du?",
    "Ich bekomme eine Fehlermeldung, wenn ich das ausprobiere. Woran kann das liegen?",
    "Fass mir das bitte kurz zusammen.",
    "Kannst du mir ein konkretes Beispiel zeigen?",
    "Welche Alternativen gibt es dazu und was sind die Vor- und Nachteile?",
    "Perfekt, das hat funktioniert! 🎉 Noch eine Frage: wie skaliert das?",
    "Schreib mir bitte einen Code-Entwurf dafür.",
    "Was sollte ich dabei unbedingt beachten?",
    "Kannst du das für einen Anfänger einfacher formulieren?",
    "Baust du mir dazu ein kleines interaktives Artefakt?",
    "Und wie sieht das rechtlich aus in Deutschland?",
    "Okay verstanden. Was wäre dein konkreter Vorschlag für mein Szenario?",
  ];

  const AI_PARAGRAPHS = [
    "Gerne! Das lässt sich am besten in drei Schritten erklären. Zunächst solltest du die Grundlagen verstehen, denn darauf baut alles Weitere auf. Der wichtigste Punkt dabei: fang klein an und erweitere schrittweise.",
    "Das ist eine sehr gute Frage. Der entscheidende Unterschied liegt im Detail — während die eine Variante auf Einfachheit setzt, bietet die andere deutlich mehr Flexibilität, ist dafür aber komplexer in der Wartung.",
    "In der Praxis hat sich folgendes Vorgehen bewährt:\n\n- **Vorbereitung**: Anforderungen sauber definieren\n- **Umsetzung**: iterativ arbeiten, früh testen\n- **Kontrolle**: Ergebnisse regelmäßig überprüfen\n- **Optimierung**: erst messen, dann verbessern",
    "Hier ein Vergleich der wichtigsten Optionen:\n\n| Option | Vorteil | Nachteil |\n|---|---|---|\n| Variante A | schnell einsatzbereit | wenig flexibel |\n| Variante B | sehr anpassbar | steile Lernkurve |\n| Variante C | guter Mittelweg | weniger verbreitet |",
    "Hier ist ein einfaches Beispiel, das du direkt ausprobieren kannst:\n\n```python\ndef verarbeite_daten(eintraege):\n    ergebnis = []\n    for e in eintraege:\n        if e.get(\"aktiv\"):\n            ergebnis.append(e[\"name\"].strip())\n    return sorted(ergebnis)\n```\n\nDie Funktion filtert aktive Einträge und gibt sie sortiert zurück.",
    "Kurz zusammengefasst: Es kommt auf deinen Anwendungsfall an. Für den Einstieg empfehle ich die einfachste Lösung — die deckt in den meisten Fällen bereits 90 % der Anforderungen ab.",
    "Die Fehlermeldung deutet in der Regel auf eines von zwei Problemen hin: entweder fehlt eine Berechtigung, oder die Konfiguration wird nicht gefunden. Prüfe zuerst die Pfade, das ist die häufigste Ursache.",
    "Dazu solltest du drei Dinge beachten:\n\n1. Plane genügend Puffer ein\n2. Dokumentiere deine Entscheidungen\n3. Hole dir früh Feedback\n\nGerade der letzte Punkt wird oft unterschätzt.",
  ];

  const THOUGHTS = [
    "Der Nutzer möchte eine praxisnahe Erklärung — ich sollte ein konkretes Beispiel einbauen und nicht zu abstrakt bleiben. Am besten strukturiere ich die Antwort: erst das Konzept, dann die Umsetzung, dann ein Beispiel.",
    "Hier ist eine Tabelle sinnvoll, um die Optionen gegenüberzustellen. Ich überlege, welche Kriterien am relevantesten sind: Einfachheit, Flexibilität und Verbreitung.",
    "Ich sollte auf den häufigsten Fehler hinweisen, bevor der Nutzer ihn selbst macht. Die Frage bezieht sich auf den vorherigen Kontext, also knüpfe ich an die letzte Antwort an und halte den Faden.",
    "Für diese Anfrage baue ich am besten ein interaktives Artefakt. Ich denke kurz die Struktur durch: Komponente, State, Rendering — und halte es bewusst minimal, damit es nachvollziehbar bleibt.",
  ];

  // Artefakt-Vorlagen (input.type / language / title / content)
  const ARTIFACTS = [
    { type: "application/vnd.ant.code", language: "python", title: "Datenverarbeitung",
      content: "def verarbeite(daten):\n    return sorted(d for d in daten if d)\n" },
    { type: "application/vnd.ant.react", language: "jsx", title: "Zähler-Komponente",
      content: "export default function Counter(){\n  const [n,setN]=React.useState(0);\n  return <button onClick={()=>setN(n+1)}>{n}</button>;\n}\n" },
    { type: "text/html", language: "html", title: "Landing-Page",
      content: "<!doctype html><html><body><h1>Hallo Welt</h1></body></html>\n" },
    { type: "text/markdown", language: "markdown", title: "Projekt-Notizen",
      content: "# Projekt\n\n- [ ] Recherche\n- [ ] Umsetzung\n- [ ] Review\n" },
    { type: "image/svg+xml", language: "svg", title: "Icon",
      content: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='10'/></svg>\n" },
    { type: "application/vnd.ant.mermaid", language: "mermaid", title: "Ablauf-Diagramm",
      content: "graph TD; A-->B; B-->C;\n" },
  ];

  const FILES = [
    { name: "Projektplan_2026.pdf", type: "pdf", size: 284000 },
    { name: "Lebenslauf_final.docx", type: "docx", size: 48000 },
    { name: "Auswertung_Q2.xlsx", type: "xlsx", size: 156000 },
    { name: "notizen.txt", type: "txt", size: 4200 },
    { name: "daten.csv", type: "csv", size: 22000 },
  ];

  const IMAGES = ["screenshot_fehler.png", "diagramm.jpg", "foto_2026.png", "skizze.webp"];

  const EXTRACTED = "Dies ist der aus dem Dokument extrahierte Textinhalt. " +
    "Er enthält mehrere Absätze mit Informationen, die Claude beim Beantworten der Frage berücksichtigt. ";

  /* ── Generator ────────────────────────────────────────── */

  function generate() {
    const rnd = mulberry32(20260702);
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const chance = (p) => rnd() < p;
    const uuid = (() => { let n = 0; return () => "demo-" + String(n++).padStart(6, "0"); })();
    const iso = (t) => new Date(t * 1000).toISOString();

    const DAY = 86400;
    const end = Math.floor(Date.now() / 1000) - DAY;
    const start = end - 75 * DAY;
    const convs = [];

    for (let ci = 0; ci < 120; ci++) {
      // Startzeitpunkt: Abende und Wochenenden leicht bevorzugt
      let t = start + rnd() * (end - start);
      const d = new Date(t * 1000);
      const hour = chance(0.55) ? int(17, 23) : (chance(0.15) ? int(0, 8) : int(9, 16));
      d.setHours(hour, int(0, 59), int(0, 59));
      t = Math.floor(d.getTime() / 1000);
      const createT = t;

      const messages = [];
      const turns = chance(0.35) ? 1 : int(2, 9);

      for (let turn = 0; turn < turns; turn++) {
        /* — User-Nachricht — */
        const userContent = [{ type: "text", text: pick(USER_MSGS) }];
        const attachments = [];
        const files = [];
        if (chance(0.08)) {
          const f = pick(FILES);
          attachments.push({
            file_name: f.name, file_type: f.type, file_size: f.size + int(-2000, 2000),
            extracted_content: EXTRACTED.repeat(int(3, 30)),
          });
        }
        if (chance(0.06)) files.push({ file_name: pick(IMAGES) });
        messages.push({
          uuid: uuid(), sender: "human", created_at: iso(t),
          text: userContent[0].text, content: userContent,
          attachments, files,
        });
        t += int(20, 300);

        /* — Claude-Antwort — */
        const content = [];
        // Extended Thinking (nicht bei jeder Antwort)
        if (chance(0.45)) content.push({ type: "thinking", thinking: [pick(THOUGHTS), chance(0.4) ? pick(THOUGHTS) : ""].filter(Boolean).join(" ") });
        // Gelegentlich ein Tool nutzen (Websuche / Code-Analyse)
        if (chance(0.15)) content.push({ type: "tool_use", name: chance(0.6) ? "web_search" : "repl", input: {} });
        // Artefakt erzeugen
        let text;
        if (chance(0.22)) {
          const art = pick(ARTIFACTS);
          content.push({ type: "text", text: "Hier ist das Artefakt, das du dir gewünscht hast:" });
          content.push({ type: "tool_use", name: "artifacts", input: {
            type: art.type, language: art.language, title: art.title,
            content: art.content.repeat(int(1, 6)),
          } });
          content.push({ type: "text", text: "Sag Bescheid, wenn ich etwas anpassen soll." });
          text = "Hier ist das Artefakt … Sag Bescheid, wenn ich etwas anpassen soll.";
        } else {
          const nParas = int(1, 3);
          text = Array.from({ length: nParas }, () => pick(AI_PARAGRAPHS)).join("\n\n");
          content.push({ type: "text", text });
        }
        messages.push({
          uuid: uuid(), sender: "assistant", created_at: iso(t),
          text, content, attachments: [], files: [],
        });
        t += int(30, 3600 * (chance(0.15) ? 8 : 1)); // gelegentlich später weiterchatten
      }

      convs.push({
        uuid: uuid(),
        name: pick(TOPICS) + " " + pick(TITLE_SUFFIX),
        created_at: iso(createT),
        updated_at: iso(t),
        account: { uuid: "demo-account" },
        is_starred: chance(0.08),
        chat_messages: messages,
      });
    }
    return convs;
  }

  return { generate };
})();
