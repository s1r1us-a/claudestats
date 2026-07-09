/* ═══════════════════════════════════════════════════════════
   parser.js — Dateien einlesen & in ein flaches Datenmodell
   normalisieren. Keine DOM-Zugriffe außer FileReader.

   Erwartet das Schema des Claude-Datenexports (conversations.json):
   Array von Konversationen mit flachem chat_messages-Array.
   ═══════════════════════════════════════════════════════════ */

const Parser = (() => {
  "use strict";

  /* ── Textbereinigung ──────────────────────────────────
     Der Claude-Export liefert reinen Text ohne Sonder-Marker —
     wir normalisieren lediglich Zeilenenden.                   */
  function cleanText(raw) {
    if (!raw) return "";
    return String(raw).replace(/\r\n?/g, "\n");
  }

  function countWords(s) {
    if (!s) return 0;
    const m = s.trim().match(/\S+/g);
    return m ? m.length : 0;
  }

  /* ISO-8601-Zeitstempel ("2024-06-01T10:00:00.000000Z") →
     Unix-Sekunden. Hält den Rest der Pipeline (stats.js rechnet
     durchgehend mit Sekunden) unverändert kompatibel.          */
  function toEpoch(iso) {
    if (iso == null) return null;
    if (typeof iso === "number") return iso > 1e11 ? Math.floor(iso / 1000) : iso;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
  }

  /* Markdown-Codeblöcke (```-Fences) in einem Text zählen. */
  function countCodeBlocks(text) {
    if (!text) return 0;
    const fences = text.match(/```/g);
    return fences ? Math.floor(fences.length / 2) : 0;
  }

  /* file_type / MIME → lesbares Kürzel. Der Claude-Export nutzt
     bei attachments meist Endungen ("pdf", "docx"), bei files
     teils MIME-Typen — beides abdecken.                        */
  function mimeLabel(type) {
    if (!type) return "Sonstige";
    const t = String(type).toLowerCase();
    const map = {
      "pdf": "PDF", "application/pdf": "PDF",
      "txt": "Text", "text/plain": "Text", "md": "Markdown", "markdown": "Markdown",
      "csv": "CSV", "text/csv": "CSV",
      "json": "JSON", "application/json": "JSON",
      "zip": "ZIP", "application/zip": "ZIP",
      "doc": "Word", "docx": "Word",
      "application/msword": "Word",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word",
      "xls": "Excel", "xlsx": "Excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel",
      "ppt": "PowerPoint", "pptx": "PowerPoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PowerPoint",
      "py": "Python", "js": "JavaScript", "ts": "TypeScript", "html": "HTML", "css": "CSS",
    };
    if (map[t]) return map[t];
    if (t.startsWith("image/")) return t.slice(6).toUpperCase();
    if (t.startsWith("audio/")) return "Audio";
    if (t.startsWith("video/")) return "Video";
    if (t.startsWith("text/"))  return t.slice(5).toUpperCase();
    if (/^(jpe?g|png|webp|gif|svg|heic|bmp)$/.test(t)) return t.toUpperCase();
    if (t.includes("/")) {
      const tail = t.split("/").pop();
      return tail.length <= 6 ? tail.toUpperCase() : "Sonstige";
    }
    return t.length <= 6 ? t.toUpperCase() : "Sonstige";
  }

  /* Artefakt-Kategorie aus dem tool_use-Input ableiten.
     Claude-Artefakte tragen input.type wie
       application/vnd.ant.code   → Code
       text/markdown              → Markdown
       text/html                  → HTML
       application/vnd.ant.react  → React
       image/svg+xml              → SVG
     input.language ergänzt die Programmiersprache.             */
  function artifactCategory(atype, language) {
    const t = (atype || "").toLowerCase();
    if (t.includes("react") || (language || "").toLowerCase() === "jsx") return "React";
    if (t.includes("svg")) return "SVG";
    if (t.includes("html")) return "HTML";
    if (t.includes("markdown") || t === "text/md") return "Markdown";
    if (t.includes("mermaid")) return "Diagramm";
    if (t.includes("code")) return "Code";
    return "Sonstige";
  }

  /* ── Eine Nachricht normalisieren ─────────────────────── */
  function normalizeMessage(m) {
    const out = {
      role: m.sender === "human" ? "user" : "assistant",
      kind: null,             // "thinking" | "text" (grobe Klassifizierung)
      t: toEpoch(m.created_at),
      text: "",
      words: 0,
      chars: 0,
      thoughtsWords: 0,
      thoughtsText: "",       // mitlesbare Gedanken (Extended Thinking)
      artifacts: [],          // {category, language, title, chars}
      toolUses: [],           // Namen genutzter Tools (web_search, repl, …)
      attachments: [],        // {name, mime, mimeLabel, size, extractedWords}
      files: [],              // {name} — hochgeladene Bilder/Dateien
      codeBlocks: 0,
      isVisible: false,
    };

    const texts = [];
    const thoughts = [];

    if (Array.isArray(m.content)) {
      for (const b of m.content) {
        if (!b || typeof b !== "object") continue;
        const type = b.type;
        if (type === "text" && typeof b.text === "string") {
          texts.push(b.text);
        } else if (type === "thinking" && typeof b.thinking === "string") {
          thoughts.push(b.thinking);
        } else if (type === "tool_use") {
          if (b.name === "artifacts") {
            const inp = b.input || {};
            const content = typeof inp.content === "string" ? inp.content : "";
            out.artifacts.push({
              category: artifactCategory(inp.type, inp.language),
              language: inp.language || "",
              title: inp.title || "",
              chars: content.length,
            });
          } else if (b.name) {
            out.toolUses.push(b.name);
          }
        }
        // tool_result-Blöcke werden bewusst ignoriert (interne Rückgaben)
      }
    }

    // Fallback: manche Exporte tragen den reinen Text nur in m.text
    if (!texts.length && typeof m.text === "string" && m.text) texts.push(m.text);

    out.text = cleanText(texts.join("\n")).trim();
    out.thoughtsText = cleanText(thoughts.join("\n\n")).trim();
    out.thoughtsWords = countWords(out.thoughtsText);
    out.words = countWords(out.text);
    out.chars = out.text.length;
    out.codeBlocks = countCodeBlocks(out.text);
    out.kind = out.thoughtsWords > 0 ? "thinking" : "text";

    if (Array.isArray(m.attachments)) {
      for (const a of m.attachments) {
        if (!a) continue;
        out.attachments.push({
          name: a.file_name || "Unbenannt",
          mime: a.file_type || "",
          mimeLabel: mimeLabel(a.file_type || (a.file_name || "").split(".").pop()),
          size: a.file_size || 0,
          extractedWords: countWords(a.extracted_content || ""),
        });
      }
    }
    if (Array.isArray(m.files)) {
      for (const f of m.files) {
        if (!f) continue;
        out.files.push({ name: f.file_name || "Datei" });
      }
    }

    out.isVisible = !!(out.text || out.attachments.length || out.files.length || out.artifacts.length);
    return out;
  }

  /* ── Eine Konversation normalisieren ──────────────────── */
  function normalizeConversation(c) {
    const msgs = [];
    if (Array.isArray(c.chat_messages)) {
      for (const cm of c.chat_messages) {
        if (cm) msgs.push(normalizeMessage(cm));
      }
    }
    msgs.sort((a, b) => (a.t || 0) - (b.t || 0));
    return {
      id: c.uuid || c.conversation_id || c.id,
      title: c.name || "Ohne Titel",
      createTime: toEpoch(c.created_at),
      updateTime: toEpoch(c.updated_at),
      isStarred: !!c.is_starred,
      msgs,
    };
  }

  /* ── Payload-Klassifizierung & Merge ──────────────────── */

  // Ein geparstes JSON einordnen: Claude-Konversations-Array oder
  // eine andere Exportdatei (users.json, projects.json …)?
  function classify(data) {
    if (Array.isArray(data)) {
      if (data.length === 0) return "empty";
      const first = data[0];
      if (first && typeof first === "object" &&
          ("chat_messages" in first || ("uuid" in first && "name" in first))) {
        return "conversations";
      }
      return "unknown";
    }
    return "unknown";
  }

  const convId = (c) => c.uuid || c.conversation_id || c.id;

  /* Billige Vorschau für Datei-Chips & Zähler: dedupliziert nur die
     Konversations-IDs gegen die bereits bekannten (knownIds). */
  function preview(payloads, knownIds) {
    const ids = new Set(knownIds);
    const report = [];
    for (const { name, data } of payloads) {
      const kind = classify(data);
      if (kind === "conversations") {
        let added = 0;
        for (const c of data) {
          const id = convId(c);
          if (!ids.has(id)) { ids.add(id); added++; }
        }
        report.push({ name, ok: true, info: `${added} Konversationen` });
      } else if (kind === "empty") {
        report.push({ name, ok: true, info: "leer" });
      } else {
        report.push({ name, ok: false, info: "Format nicht erkannt" });
      }
    }
    return { report, ids };
  }

  /* payloads: [{name, data}] → {conversations:[…], report:[…]} */
  function buildModel(payloads) {
    const byId = new Map();
    const report = [];

    for (const { name, data } of payloads) {
      const kind = classify(data);
      if (kind === "conversations") {
        let added = 0;
        for (const c of data) {
          const conv = normalizeConversation(c);
          if (!byId.has(conv.id)) { byId.set(conv.id, conv); added++; }
        }
        report.push({ name, ok: true, info: `${added} Konversationen` });
      } else if (kind === "empty") {
        report.push({ name, ok: true, info: "leer" });
      } else {
        report.push({ name, ok: false, info: "Format nicht erkannt" });
      }
    }

    const conversations = [...byId.values()].sort((a, b) => (a.createTime || 0) - (b.createTime || 0));
    return { conversations, report };
  }

  /* ── Datei-Handling ───────────────────────────────────── */

  function readFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve({ name: file.name, data: JSON.parse(reader.result) });
        } catch (e) {
          resolve({ name: file.name, error: "Kein gültiges JSON" });
        }
      };
      reader.onerror = () => resolve({ name: file.name, error: "Lesefehler" });
      reader.readAsText(file);
    });
  }

  async function readFiles(fileList) {
    const files = [...fileList].filter(f => /\.json$/i.test(f.name) || f.type === "application/json");
    const results = await Promise.all(files.map(readFile));
    return {
      payloads: results.filter(r => !r.error),
      errors: results.filter(r => r.error),
      skipped: fileList.length - files.length,
    };
  }

  return { readFiles, preview, buildModel, cleanText, countWords, mimeLabel };
})();
