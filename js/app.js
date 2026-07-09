/* ═══════════════════════════════════════════════════════════
   app.js — Orchestrierung: Dateien laden, Sektionen rendern,
   Animationen, Theme-Umschalter.
   ═══════════════════════════════════════════════════════════ */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat("de-DE");
  const nf1 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

  /* ── Format-Helfer ────────────────────────────────────── */

  const fmtInt = (n) => nf.format(Math.round(n));
  const fmt1 = (n) => nf1.format(n);
  const fmtPct = (n) => nf1.format(n) + " %";

  function fmtBytes(b) {
    if (b >= 1e9) return nf1.format(b / 1e9) + " GB";
    if (b >= 1e6) return nf1.format(b / 1e6) + " MB";
    if (b >= 1e3) return nf1.format(b / 1e3) + " KB";
    return fmtInt(b) + " B";
  }

  const nf2 = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });

  function fmtWater(ml) {
    if (ml >= 1e6) return nf1.format(ml / 1e6) + " m³";
    if (ml >= 1000) return nf1.format(ml / 1000) + " L";
    return fmtInt(ml) + " ml";
  }

  function fmtEnergy(wh) {
    if (wh >= 1000) return nf1.format(wh / 1000) + " kWh";
    return nf1.format(wh) + " Wh";
  }

  function fmtCo2(g) {
    if (g >= 1000) return nf1.format(g / 1000) + " kg";
    return nf1.format(g) + " g";
  }

  // Vergleichszahl möglichst gut lesbar: große Werte ganzzahlig,
  // kleine mit ein bis zwei Nachkommastellen.
  function fmtCompare(n) {
    if (n >= 10) return fmtInt(n);
    if (n >= 1) return nf1.format(n);
    return nf2.format(n);
  }

  function fmtDur(sec) {
    sec = Math.round(sec);
    if (sec >= 3600) return Math.floor(sec / 3600) + " h " + Math.round((sec % 3600) / 60) + " min";
    if (sec >= 60) return Math.floor(sec / 60) + " min " + (sec % 60) + " s";
    return sec + " s";
  }

  const fmtClock = (mins) =>
    String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(Math.round(mins % 60)).padStart(2, "0");

  function fmtDate(ts) {
    return new Date(ts * 1000).toLocaleDateString("de-DE", { day: "numeric", month: "long", year: "numeric" });
  }

  function fmtDateTime(ts) {
    return new Date(ts * 1000).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  }

  function fmtDateKey(key, long) {
    const d = new Date(key + "T12:00:00");
    return long
      ? d.toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long" })
      : d.getDate() + "." + (d.getMonth() + 1) + ".";
  }

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const gespraeche = (n) => n === 1 ? "Gespräch" : "Gespräche";

  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  /* ── Count-Up-Animation ───────────────────────────────── */

  const countUps = [];
  const countObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      countObserver.unobserve(e.target);
      const { num, fmt } = countUps[+e.target.dataset.countIdx];
      const dur = 1400, start = performance.now();
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 4);
        e.target.innerHTML = fmt(num * eased);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.4 });

  function countUpEl(el, num, fmt) {
    el.dataset.countIdx = countUps.length;
    countUps.push({ num, fmt });
    // Endwert sofort setzen — die Animation ist nur Kosmetik und darf
    // bei nicht feuerndem Observer keinen falschen Wert hinterlassen.
    el.innerHTML = fmt(num);
    countObserver.observe(el);
  }

  /* ── Karten-Bausteine ─────────────────────────────────── */

  const ACCENTS = ["blue", "indigo", "purple", "pink", "orange", "green", "teal", "yellow"];

  /* Stat-Kachel: {num, fmt} animiert oder {val} statisch */
  function statCard(grid, i, opts) {
    const card = document.createElement("div");
    card.className = "stat-card accent-" + (opts.accent || ACCENTS[i % ACCENTS.length]) + (opts.wide ? " wide" : "");
    const val = document.createElement("div");
    val.className = "val";
    if (opts.num !== undefined) countUpEl(val, opts.num, opts.fmt || fmtInt);
    else val.innerHTML = opts.val;
    card.appendChild(val);
    card.insertAdjacentHTML("beforeend", `<div class="lbl">${opts.lbl}</div>`);
    if (opts.sub) card.insertAdjacentHTML("beforeend", `<div class="sub">${opts.sub}</div>`);
    grid.appendChild(card);
  }

  function fillGrid(gridId, cards) {
    const grid = $(gridId);
    grid.innerHTML = "";
    cards.forEach((c, i) => statCard(grid, i, c));
  }

  /* Chart-Karte mit Titel; gibt Body-Container zurück */
  function chartCard(containerId, title, sub, span2) {
    const card = document.createElement("div");
    card.className = "chart-card" + (span2 ? " span-2" : "");
    card.innerHTML = `<h3>${title}</h3>` + (sub ? `<div class="chart-sub">${sub}</div>` : "");
    const body = document.createElement("div");
    body.className = "chart-body";
    card.appendChild(body);
    $(containerId).appendChild(card);
    return body;
  }

  /* ── Sektionen rendern ────────────────────────────────── */

  function renderAll(S) {
    document.querySelectorAll(".chart-grid").forEach(el => el.innerHTML = "");
    Charts.reset();

    renderHero(S);
    renderActivity(S);
    renderArtifacts(S);
    renderThinking(S);
    renderConversations(S);
    renderMedia(S);
    renderTexts(S);
    renderImpact(S);
  }

  function renderHero(S) {
    const o = S.overview;
    $("heroHeadline").textContent = fmtInt(o.convCount) + " " + gespraeche(o.convCount) + ".";
    $("heroSub").textContent =
      `${fmtDate(o.firstT)} – ${fmtDate(o.lastT)} · aktiv an ${o.activeDays} von ${o.spanDays} Tagen`;

    const hn = $("heroNumbers");
    hn.innerHTML = "";
    [
      { num: o.msgCount, lbl: "Nachrichten" },
      { num: o.totalWords, lbl: "Wörter gewechselt" },
      { num: o.estTokens, lbl: "≈ Tokens" },
      { num: o.avgMsgsPerActiveDay, lbl: "Nachrichten pro Tag", fmt: fmt1 },
    ].forEach((h) => {
      const div = document.createElement("div");
      div.className = "hero-num";
      const val = document.createElement("div");
      val.className = "val";
      countUpEl(val, h.num, h.fmt || fmtInt);
      div.appendChild(val);
      div.insertAdjacentHTML("beforeend", `<div class="lbl">${h.lbl}</div>`);
      hn.appendChild(div);
    });

    const snippet = (s, n) => {
      const clean = (s || "").replace(/\s+/g, " ").trim();
      return clean.length > n ? clean.slice(0, n - 1).trimEnd() + "…" : (clean || "(ohne Text)");
    };
    const msgTime = (m) => new Date(m.t * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

    const cards = [
      { num: o.userCount, lbl: "Deine Nachrichten" },
      { num: o.aiCount, lbl: "KI-Antworten" },
      { num: o.userWords, lbl: "Deine Wörter" },
      { num: o.aiWords, lbl: "KI-Wörter", sub: `das ${fmt1(o.aiWords / Math.max(1, o.userWords))}-fache deiner Wörter` },
      { num: o.avgConvsPerActiveDay, fmt: fmt1, lbl: "Neue Gespräche pro Tag" },
      { num: o.avgMsgsPerConv, fmt: fmt1, lbl: "Ø Nachrichten pro Gespräch" },
      { num: o.thinkingMsgs, lbl: "Extended Thinking", sub: "Antworten mit sichtbaren Gedanken" },
      { num: o.spanDays, lbl: "Tage Zeitraum", sub: `davon ${o.activeDays} aktiv (${fmtPct(o.activeDays / o.spanDays * 100)})` },
    ];
    if (o.firstMsg) cards.push({
      val: fmtDate(o.firstMsg.t), lbl: "Deine allererste Nachricht",
      sub: `„${esc(snippet(o.firstMsg.text, 130))}“ — um ${msgTime(o.firstMsg)} Uhr`,
      accent: "green", wide: true,
    });
    if (o.lastMsg) cards.push({
      val: fmtDate(o.lastMsg.t), lbl: "Deine letzte Nachricht",
      sub: `„${esc(snippet(o.lastMsg.text, 130))}“ — um ${msgTime(o.lastMsg)} Uhr`,
      accent: "pink", wide: true,
    });
    fillGrid("grid-uebersicht", cards);
  }

  function renderActivity(S) {
    const a = S.activity;
    fillGrid("grid-aktivitaet", [
      { val: fmtDateKey(a.busiestDay.date, true), lbl: "Aktivster Tag", sub: fmtInt(a.busiestDay.msgs) + " Nachrichten", accent: "orange" },
      { num: a.longestStreak, fmt: (n) => fmtInt(n) + '<span class="unit">Tage</span>', lbl: "Längste Serie", sub: "tägliche Nutzung am Stück", accent: "pink" },
      { val: a.peakWeekday + ", " + a.peakHour + "–" + (a.peakHour + 1) + " Uhr", lbl: "Deine Prime-Time", accent: "purple" },
      { num: a.nightPct, fmt: fmtPct, lbl: "Nachteulen-Quote", sub: "Nachrichten zwischen 0 und 6 Uhr", accent: "indigo" },
      { num: a.weekendPct, fmt: fmtPct, lbl: "Wochenend-Anteil", accent: "teal" },
      { val: fmtClock(a.avgFirstMins), lbl: "Ø erste Nachricht", sub: "Tagesstart mit Claude", accent: "green" },
      { val: fmtClock(a.avgLastMins), lbl: "Ø letzte Nachricht", sub: "so endet dein Claude-Tag", accent: "blue" },
      { num: a.curStreak, fmt: (n) => fmtInt(n) + '<span class="unit">Tage</span>', lbl: "Serie am Ende des Exports", accent: "yellow" },
      { num: a.recordHour.count, fmt: (n) => fmtInt(n) + '<span class="unit">Nachr.</span>', lbl: "Rekord-Stunde",
        sub: a.recordHour.date ? `am ${fmtDateKey(a.recordHour.date, true)}, ${a.recordHour.hour}–${a.recordHour.hour + 1} Uhr` : "", accent: "pink" },
      { num: a.recordConvsDay.count, lbl: "Meiste neue Gespräche an einem Tag",
        sub: a.recordConvsDay.date ? "am " + fmtDateKey(a.recordConvsDay.date, true) : "", accent: "blue" },
    ]);

    const c = "charts-aktivitaet";
    Charts.area(chartCard(c, "Verlauf", "Nachrichten & neue Gespräche pro Tag", true), {
      labels: a.perDay.map(d => fmtDateKey(d.date)),
      tipLabel: (i) => fmtDateKey(a.perDay[i].date, true),
      series: [
        { name: "Nachrichten", color: Charts.PALETTE[0], values: a.perDay.map(d => d.msgs) },
        { name: "Neue Gespräche", color: Charts.PALETTE[2], values: a.perDay.map(d => d.convs) },
      ],
      aria: `Liniendiagramm: Nachrichten und neue Gespräche pro Tag, Spitzenwert ${fmtInt(a.busiestDay.msgs)} Nachrichten am ${fmtDateKey(a.busiestDay.date, true)}`,
    });
    Charts.bars(chartCard(c, "Wochentage", "Nachrichten je Wochentag"), {
      labels: a.weekdayLabels, values: a.perWeekday, color: Charts.PALETTE[1], height: 210,
      aria: `Balkendiagramm: Nachrichten je Wochentag, am meisten am ${a.peakWeekday}`,
    });
    Charts.bars(chartCard(c, "Uhrzeiten", "Nachrichten je Stunde"), {
      labels: [...Array(24).keys()].map(String), values: a.perHour, color: Charts.PALETTE[4], height: 210,
      tipLabel: (i) => i + "–" + (i + 1) + " Uhr",
      aria: `Balkendiagramm: Nachrichten je Stunde, am meisten zwischen ${a.peakHour} und ${a.peakHour + 1} Uhr`,
    });
    Charts.heatmap(chartCard(c, "Aktivitäts-Heatmap", "Wochentag × Uhrzeit — wann du am meisten schreibst", true), {
      heat: a.heat, rowLabels: a.weekdayLabels,
      aria: `Heatmap Wochentag mal Uhrzeit: aktivste Zeit ${a.peakWeekday} zwischen ${a.peakHour} und ${a.peakHour + 1} Uhr`,
    });
    Charts.calendar(chartCard(c, "Kalender", "jeder Tag ein Kästchen — je grüner, desto mehr Nachrichten", true), {
      perDay: a.perDay,
      aria: `Aktivitätskalender: aktiv an ${fmtInt(S.overview.activeDays)} von ${fmtInt(S.overview.spanDays)} Tagen, aktivster Tag ${fmtDateKey(a.busiestDay.date, true)} mit ${fmtInt(a.busiestDay.msgs)} Nachrichten`,
    });
  }

  function renderArtifacts(S) {
    const ar = S.artifacts;
    if (!ar.total) {
      fillGrid("grid-artefakte", [
        { val: "—", lbl: "Keine Artefakte im Export", sub: "dieser Export enthält keine Artefakt-Daten", accent: "orange", wide: true },
      ]);
      return;
    }
    const topCat = ar.categories[0];
    fillGrid("grid-artefakte", [
      { num: ar.total, lbl: "Artefakte erstellt", sub: "Code, Dokumente, Visuals von Claude", accent: "orange" },
      { val: topCat ? topCat.label : "—", lbl: "Häufigste Art", sub: topCat ? fmtInt(topCat.count) + " Stück" : "", accent: "pink" },
      { num: ar.convsWith, lbl: "Gespräche mit Artefakt", accent: "purple" },
      { num: ar.avgPerActiveDay, fmt: fmt1, lbl: "Ø Artefakte pro aktivem Tag", accent: "teal" },
      { val: esc(ar.largest.title.length > 22 ? ar.largest.title.slice(0, 20) + "…" : (ar.largest.title || "—")), lbl: "Größtes Artefakt", sub: fmtInt(ar.largest.chars) + " Zeichen", accent: "blue" },
      { num: ar.topLanguages[0] ? ar.topLanguages.length : 0, lbl: "Programmiersprachen", sub: ar.topLanguages[0] ? "Top: " + ar.topLanguages[0].label : "", accent: "green" },
    ]);

    const c = "charts-artefakte";
    Charts.donut(chartCard(c, "Artefakt-Typen", "was Claude für dich gebaut hat"), {
      items: ar.categories.map(t => ({ label: t.label, value: t.count })),
      centerLabel: "Artefakte",
      aria: "Ringdiagramm: Artefakte nach Typ" + (topCat ? `, am häufigsten ${topCat.label}` : ""),
    });
    if (ar.topLanguages.length) {
      Charts.hbars(chartCard(c, "Top-Sprachen", "Programmiersprachen deiner Code-Artefakte"), {
        items: ar.topLanguages.map(l => ({ label: l.label, value: l.count })),
        palette: true,
        aria: "Ranking: häufigste Programmiersprachen in Artefakten",
      });
    }
    Charts.area(chartCard(c, "Artefakte über Zeit", "erzeugte Artefakte pro Tag", true), {
      labels: ar.perDay.map(d => fmtDateKey(d.date)),
      tipLabel: (i) => fmtDateKey(ar.perDay[i].date, true),
      series: [{ name: "Artefakte", color: Charts.PALETTE[4], values: ar.perDay.map(d => d.count) }],
      aria: "Liniendiagramm: erzeugte Artefakte pro Tag",
    });
  }

  function renderThinking(S) {
    const r = S.thinking;
    if (!r.msgCount) {
      fillGrid("grid-denken", [
        { val: "—", lbl: "Kein Extended Thinking im Export", sub: "dieser Export enthält keine Gedanken-Daten", accent: "purple", wide: true },
      ]);
      return;
    }
    fillGrid("grid-denken", [
      { num: r.msgCount, lbl: "Antworten mit Denken", sub: fmtPct(r.sharePct) + " aller Claude-Antworten", accent: "purple" },
      { num: r.totalWords, lbl: "Gedanken-Wörter gesamt", sub: "Umfang der mitlesbaren Überlegungen", accent: "indigo" },
      { num: r.avgWords, fmt: fmt1, lbl: "Ø Wörter pro Denkprozess", sub: "Median: " + fmt1(r.medianWords), accent: "blue" },
      { num: r.maxThink.words, lbl: "Längster Denkprozess", sub: "in „" + esc(r.maxThink.title) + "“", accent: "pink" },
    ]);

    Charts.bars(chartCard("charts-denken", "Umfang der Gedanken", "Wortzahl je sichtbarem Denkprozess", true), {
      labels: r.buckets.map(b => b.label),
      values: r.buckets.map(b => b.count),
      colors: [Charts.PALETTE[6], Charts.PALETTE[0], Charts.PALETTE[1], Charts.PALETTE[2], Charts.PALETTE[3], Charts.PALETTE[4]],
      height: 230,
      tipLabel: (i) => r.buckets[i].label + " Wörter",
      aria: `Balkendiagramm: Wortumfang der Denkprozesse über ${fmtInt(r.msgCount)} Antworten, Median ${fmt1(r.medianWords)} Wörter`,
    });
  }

  function renderConversations(S) {
    const g = S.conversations;
    const o = S.overview;
    fillGrid("grid-gespraeche", [
      { num: o.avgMsgsPerConv, fmt: fmt1, lbl: "Ø Nachrichten pro Gespräch", sub: "Median: " + fmt1(g.medianMsgs), accent: "blue" },
      { num: g.revisited, lbl: "Wieder aufgegriffen", sub: "Gespräche, die länger als 1 Tag liefen", accent: "green" },
      { val: fmt1(g.longestDur.durationDays) + '<span class="unit">Tage</span>', lbl: "Langläufer", sub: "„" + esc(g.longestDur.title) + "“", accent: "orange" },
      { num: g.oneShot, lbl: "One-Shot-Gespräche", sub: "nur eine einzige Frage", accent: "teal" },
      { num: S.artifacts.convsWith, lbl: "Gespräche mit Artefakt", accent: "purple" },
      { num: g.starredCount, lbl: "Markierte Gespräche", accent: "pink" },
      { num: g.avgUserWordsPerMsg, fmt: fmt1, lbl: "Ø Wörter pro Prompt", accent: "yellow" },
      { num: g.avgAiWordsPerReply, fmt: fmt1, lbl: "Ø Wörter pro KI-Antwort", accent: "indigo" },
    ]);

    const c = "charts-gespraeche";
    const top = chartCard(c, "Top 10 Gespräche", "nach Anzahl Nachrichten", true);
    const list = document.createElement("div");
    list.className = "toplist";
    g.topByMsgs.forEach((conv, i) => {
      const row = document.createElement("div");
      row.className = "toplist-row";
      row.style.cursor = "pointer";
      row.title = "Im Chat-Reader öffnen";
      row.innerHTML =
        `<span class="tl-rank">${i + 1}</span>` +
        `<span class="tl-title">${esc(conv.title)}</span>` +
        `<span class="tl-meta">${fmtInt(conv.msgs)} Nachrichten · ${fmtInt(conv.words)} Wörter</span>`;
      row.addEventListener("click", () => {
        showView("reader");
        openConversation(conv.id);
      });
      list.appendChild(row);
    });
    top.appendChild(list);

    Charts.wordcloud(chartCard(c, "Themen-Wolke", "häufigste Wörter deiner Gesprächstitel — Klick öffnet die Suche im Chat-Reader", true), {
      words: g.titleWords,
      aria: "Wortwolke: häufigste Wörter deiner Gesprächstitel",
      onClick: (word) => {
        $("convSearch").value = word;
        showView("reader");
        renderConvList();
        reader.listStale = false;
      },
    });
  }

  function renderMedia(S) {
    const m = S.media;
    const cards = [
      { num: m.attCount, lbl: "Dokumente angehängt", sub: m.attBytes ? fmtBytes(m.attBytes) + " gesamt" : "", accent: "orange" },
      { num: m.extractedWords, lbl: "Wörter aus Dokumenten", sub: "Text, den Claude aus deinen Anhängen gelesen hat", accent: "blue" },
      { num: m.fileCount, lbl: "Dateien hochgeladen", sub: "Bilder & sonstige Uploads", accent: "indigo" },
      { num: m.codeBlocksTotal, lbl: "Code-Blöcke", sub: `in ${fmtInt(m.codeMsgs)} Antworten · ${fmtInt(m.convsWithCode)} Gesprächen`, accent: "green" },
      { num: m.toolTotal, lbl: "Tool-Aufrufe", sub: m.tools[0] ? "meist " + m.tools[0].label : "Websuche, Analyse …", accent: "teal" },
    ];
    if (m.largestAtt.size) cards.push({
      val: esc(m.largestAtt.name.length > 22 ? m.largestAtt.name.slice(0, 20) + "…" : m.largestAtt.name),
      lbl: "Größter Anhang", sub: fmtBytes(m.largestAtt.size), accent: "purple",
    });
    fillGrid("grid-medien", cards);

    const c = "charts-medien";
    if (m.attTypes.length) {
      Charts.donut(chartCard(c, "Anhang-Typen", "Dateiformate deiner Dokument-Uploads"), {
        items: m.attTypes.map(t => ({ label: t.key, value: t.value })),
        centerLabel: "Dateien",
        aria: "Ringdiagramm: Dateiformate deiner Anhänge",
      });
    }
    if (m.tools.length) {
      Charts.hbars(chartCard(c, "Genutzte Tools", "wie oft Claude Werkzeuge wie Websuche oder Code-Analyse eingesetzt hat"), {
        items: m.tools.map(t => ({ label: t.label, value: t.count })),
        palette: true,
        aria: "Ranking: von Claude genutzte Tools" + (m.tools[0] ? `, am häufigsten ${m.tools[0].label}` : ""),
      });
    }
  }

  function renderTexts(S) {
    const t = S.texts;
    fillGrid("grid-texte", [
      { num: t.medianPromptWords, lbl: "Median Prompt-Länge", sub: "Wörter pro Frage", accent: "blue" },
      { num: t.longestUser.words, lbl: "Längster Prompt", sub: "in „" + esc(t.longestUser.title) + "“", accent: "purple" },
      { num: t.longestAi.words, lbl: "Längste KI-Antwort", sub: "in „" + esc(t.longestAi.title) + "“", accent: "pink" },
      { num: t.questionPct, fmt: fmtPct, lbl: "Fragen-Quote", sub: "deiner Nachrichten enthalten ein „?“", accent: "orange" },
      { num: t.thanksCount, lbl: "Mal „Danke“ gesagt", accent: "green" },
      { num: t.pleaseCount, lbl: "Mal „Bitte“ geschrieben", accent: "teal" },
    ]);

    Charts.hbars(chartCard("charts-texte", "Deine Top-Wörter", "häufigste Wörter in deinen Prompts (ohne Füllwörter)", true), {
      items: t.topWords.map(w => ({ label: w.key, value: w.value })),
      color: Charts.PALETTE[2],
      aria: "Ranking: häufigste Wörter in deinen Prompts" + (t.topWords[0] ? `, Platz 1: ${t.topWords[0].key}` : ""),
    });

    renderFunFacts(S);
  }

  function renderFunFacts(S) {
    const o = S.overview, a = S.activity, r = S.thinking, ar = S.artifacts, t = S.texts, m = S.media, f = S.fun;
    const readingHours = o.aiWords / 220 / 60;
    const nightTime = f.latestNight.t
      ? new Date(f.latestNight.t * 1000).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) : null;

    const facts = [
      { e: "📚", h: `Die KI hat dir <strong>≈ ${fmtInt(o.aiWords / 300)} Buchseiten</strong> geschrieben — das ist ${fmt1(o.aiWords / 76944)}× „Harry Potter und der Stein der Weisen“.` },
      { e: "🍿", h: `Alles zu lesen dauert <strong>≈ ${fmt1(readingHours)} Stunden</strong> — so lange wie ${fmt1(readingHours / 2)} Kinofilme.` },
      { e: "⌨️", h: `Du hast <strong>≈ ${fmt1(o.userWords / 40 / 60)} Stunden</strong> getippt (bei 40 Wörtern/Minute).` },
      { e: "🧠", h: `Claude hat <strong>${fmtInt(r.totalWords)} Wörter</strong> mitlesbar gedacht — über ${fmtInt(r.msgCount)} Antworten hinweg.` },
      { e: "🔥", h: `Deine längste Serie: <strong>${fmtInt(a.longestStreak)} Tage</strong> Claude am Stück.` },
      { e: "🌙", h: `<strong>${fmtPct(a.nightPct)}</strong> deiner Nachrichten entstanden zwischen 0 und 6 Uhr.` },
    ];
    // Nur zeigen, wenn aussagekräftig: der Export stempelt KI-Antworten oft
    // fast zeitgleich zur Frage — ein Median von 1–2 s wäre irreführend.
    if (f.medianReplyLatency >= 5) facts.splice(4, 0, {
      e: "⚡", h: `Die KI antwortet dir im Median nach <strong>${fmtDur(f.medianReplyLatency)}</strong>.`,
    });
    if (f.longestSession.msgs > 1) facts.push({
      e: "🚀", h: `Deine längste Session: <strong>${fmtInt(f.longestSession.msgs)} Nachrichten in ${fmtDur(f.longestSession.durationSec)}</strong> am ${fmtDate(f.longestSession.t)}.`,
    });
    if (nightTime) facts.push({
      e: "🌃", h: `Deine nächtlichste Nachricht: <strong>${nightTime} Uhr</strong> am ${fmtDate(f.latestNight.t)}.`,
    });
    facts.push(f.longestBreak.days > 0
      ? { e: "🏝️", h: `Deine längste Claude-Pause: <strong>${fmtInt(f.longestBreak.days)} Tag${f.longestBreak.days === 1 ? "" : "e"}</strong> (ab ${fmtDateKey(f.longestBreak.from, true)}).` }
      : { e: "🏝️", h: `Zwischen erstem und letztem aktiven Tag gab es <strong>keinen einzigen Tag Pause</strong>.` });
    if (f.busiestWeek) facts.push({
      e: "📅", h: `<strong>${esc(f.busiestWeek.key)}</strong> war deine aktivste Woche — ${fmtInt(f.busiestWeek.value)} Nachrichten.`,
    });
    if (f.emojiCount) facts.push({
      e: "😀", h: f.emojiCount === 1
        ? `Du hast genau <strong>1 Emoji</strong> getippt: ${f.topEmoji.key} — Understatement pur.`
        : `Du hast <strong>${fmtInt(f.emojiCount)} Emojis</strong> getippt — am liebsten ${f.topEmoji.key} (${fmtInt(f.topEmoji.value)}×).`,
    });
    if (ar.total) facts.push({
      e: "🎨", h: `Claude hat <strong>${fmtInt(ar.total)} Artefakte</strong> für dich gebaut${ar.categories[0] ? ` — am liebsten ${ar.categories[0].label}` : ""}.`,
    });
    if (m.extractedWords) facts.push({
      e: "📄", h: `Aus deinen Anhängen hat Claude <strong>${fmtInt(m.extractedWords)} Wörter</strong> gelesen.`,
    });
    if (t.thanksCount) facts.push({
      e: "🙏", h: `Du hast dich <strong>${fmtInt(t.thanksCount)}-mal</strong> bedankt. Die KI merkt sich das bestimmt.`,
    });

    const ff = $("funfacts");
    ff.innerHTML = facts.map(x =>
      `<div class="funfact"><span class="ff-emoji">${x.e}</span><span class="ff-text">${x.h}</span></div>`
    ).join("");
  }

  function renderImpact(S) {
    const I = S.impact;

    // Lebensmittel-Vergleich: Der KI-Wasserverbrauch ist meist winzig
    // gegenüber dem virtuellen Wasser eines Steaks (~3.080 L). Erreicht er
    // kein ganzes Steak, drehen wir die Aussage um ("passt N× in 1 Steak") —
    // das ist der eigentliche Aha-Effekt und vermeidet ein nichtssagendes „0".
    const perSteak = I.steaks > 0 ? 1 / I.steaks : 0;
    const foodCard = I.steaks >= 1
      ? { val: fmtCompare(I.steaks) + " 🥩", lbl: "Rindersteaks (Wasser-Fußabdruck)",
          sub: "≈ " + fmtCompare(I.avocados) + " Avocados · " + fmtCompare(I.coffeeCups) + " Tassen Kaffee", accent: "orange" }
      : { val: fmtCompare(perSteak) + "×", lbl: "so oft passt deine KI-Wassernutzung in <strong>1 Rindersteak 🥩</strong>",
          sub: "1 Steak (200 g) ≈ 3.080 L · 1 Avocado ≈ 320 L Wasser", accent: "orange" };

    fillGrid("grid-oeko", [
      { num: I.waterMl, fmt: fmtWater, lbl: "Wasser verbraucht", sub: "≈ " + fmtCompare(I.bottles) + " Flaschen (0,5 L)", accent: "teal" },
      { num: I.energyWh, fmt: fmtEnergy, lbl: "Strom verbraucht", sub: "≈ " + fmtCompare(I.phoneCharges) + " Handy-Ladungen", accent: "green" },
      { num: I.co2g, fmt: fmtCo2, lbl: "CO₂ ausgestoßen", sub: "≈ " + fmtCompare(I.carKm) + " km mit dem Auto", accent: "blue" },
      foodCard,
      { num: I.ledHours, fmt: fmt1, lbl: "Std. LED-Lampe (10 W)", sub: "mit dieser Energie", accent: "yellow" },
      { num: I.evKm, fmt: fmt1, lbl: "km im E-Auto", sub: "mit dieser Energie", accent: "purple" },
    ]);

    Charts.hbars(
      chartCard("charts-oeko", "Energie nach Antwort-Typ", "geschätzter Stromverbrauch — Antworten mit Extended Thinking wiegen schwerer", true),
      {
        items: I.energySplit.map(s => ({ label: s.label, value: s.wh })),
        palette: true,
        valueFmt: fmtEnergy,
        aria: "Ranking: geschätzter Energieverbrauch nach Antwort-Typ (mit/ohne Extended Thinking)",
      }
    );
  }

  /* ── Chat-Reader ──────────────────────────────────────── */

  let MODEL = null;
  const reader = { sort: "date", selected: null, listStale: true };

  function showView(view) {
    const stats = view === "stats";
    $("dashboard").hidden = !stats;
    $("reader").hidden = stats;
    $("navLinks").hidden = !stats;
    $("viewStatsBtn").classList.toggle("active", stats);
    $("viewReaderBtn").classList.toggle("active", !stats);
    if (!stats && reader.listStale) { renderConvList(); reader.listStale = false; }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const visCount = (c) => c.msgs.reduce((n, m) => n + (m.isVisible ? 1 : 0), 0);

  function renderConvList() {
    if (!MODEL) return;
    const q = $("convSearch").value.trim().toLowerCase();
    let list = MODEL.conversations;
    if (q) {
      list = list.filter(c =>
        c.title.toLowerCase().includes(q) ||
        c.msgs.some(m => m.text && m.text.toLowerCase().includes(q)));
    }
    const total = MODEL.conversations.length;
    $("convCount").textContent = q
      ? `${fmtInt(list.length)} von ${fmtInt(total)} Gesprächen`
      : `${fmtInt(total)} ${gespraeche(total)}`;
    list = [...list];
    if (reader.sort === "date") list.sort((a, b) => (b.updateTime || b.createTime || 0) - (a.updateTime || a.createTime || 0));
    else if (reader.sort === "len") list.sort((a, b) => visCount(b) - visCount(a));
    else list.sort((a, b) => a.title.localeCompare(b.title, "de"));

    const el = $("convList");
    el.innerHTML = "";
    for (const c of list) {
      const item = document.createElement("div");
      item.className = "c-item" + (reader.selected === c.id ? " active" : "");
      item.dataset.id = c.id;
      item.innerHTML =
        `<div class="c-title">${c.isStarred ? "★ " : ""}${esc(c.title)}</div>` +
        `<div class="c-meta"><span>${c.createTime ? fmtDate(c.createTime) : ""}</span><span>${fmtInt(visCount(c))} Nachrichten</span></div>`;
      item.addEventListener("click", () => openConversation(c.id));
      el.appendChild(item);
    }
    if (!list.length) el.innerHTML = '<div class="r-empty"><p>Keine Treffer.</p></div>';
  }

  function openConversation(id) {
    const c = MODEL.conversations.find(x => x.id === id);
    if (!c) return;
    reader.selected = id;
    document.querySelectorAll(".c-item").forEach(i => i.classList.toggle("active", i.dataset.id === id));
    $("convTitle").textContent = c.title;
    renderMessages(c);
    const item = document.querySelector(`.c-item[data-id="${id}"]`);
    if (item) item.scrollIntoView({ block: "nearest" });
  }

  function renderMessages(c) {
    const showThink = $("showThinking").checked;
    let html = "";
    for (const m of c.msgs) {
      if (!m.isVisible) continue;

      // Extended Thinking vor der eigentlichen Antwort einblenden
      if (showThink && m.thoughtsText) {
        html += msgHtml("thinking", "Gedanken", m, Markdown.render(m.thoughtsText), []);
      }

      const chips = [];
      for (const a of m.attachments) chips.push("📎 " + esc(a.name));
      for (const f of m.files) chips.push("🖼️ " + esc(f.name));
      for (const a of m.artifacts) chips.push("🎨 " + esc(a.title || a.category));
      if (!m.text.trim() && !chips.length) continue;

      const who = m.role === "user" ? "Du" : "Claude";
      html += msgHtml(m.role, who, m, Markdown.render(m.text), chips);
    }
    const body = $("convBody");
    body.innerHTML = html || '<div class="r-empty"><p>Dieses Gespräch enthält keine lesbaren Nachrichten.</p></div>';
    highlightSearch(body);
    body.scrollTop = 0;
  }

  /* Aktive Suchtreffer in den Bubbles markieren (nur Textknoten,
     daher kein Risiko, das gerenderte HTML zu beschädigen) */
  function highlightSearch(container) {
    const q = $("convSearch").value.trim();
    if (q.length < 2) return;
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const qLower = q.toLowerCase();
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      // kein re.test() hier: /g-Flag + test() verschiebt lastIndex
      acceptNode: (n) => n.nodeValue.toLowerCase().includes(qLower)
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const frag = document.createDocumentFragment();
      let last = 0;
      node.nodeValue.replace(re, (match, idx) => {
        frag.appendChild(document.createTextNode(node.nodeValue.slice(last, idx)));
        const mark = document.createElement("mark");
        mark.textContent = match;
        frag.appendChild(mark);
        last = idx + match.length;
      });
      frag.appendChild(document.createTextNode(node.nodeValue.slice(last)));
      node.parentNode.replaceChild(frag, node);
    }
  }

  function msgHtml(cls, who, m, rendered, chips) {
    const time = m.t ? `<span class="m-time">${fmtDateTime(m.t)}</span>` : "";
    const chipHtml = chips.length
      ? `<div class="m-chips">${chips.map(c => `<span class="m-chip">${c}</span>`).join("")}</div>` : "";
    return `<div class="msg ${cls}"><div class="m-who">${who} ${time}</div>` +
           `<div class="bubble">${rendered}${chipHtml}</div></div>`;
  }

  function initReader() {
    $("viewStatsBtn").addEventListener("click", () => showView("stats"));
    $("viewReaderBtn").addEventListener("click", () => showView("reader"));
    let searchTimer;
    $("convSearch").addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(renderConvList, 200);
    });
    document.querySelectorAll("#convSort button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("#convSort button").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      reader.sort = b.dataset.sort;
      renderConvList();
    }));
    $("showThinking").addEventListener("change", () => {
      if (reader.selected) openConversation(reader.selected);
    });
  }

  /* ── Scroll-Reveal ────────────────────────────────────── */

  function setupReveal() {
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); }
      }
    }, { threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(el => obs.observe(el));
  }

  /* ── Theme ────────────────────────────────────────────── */

  function initTheme() {
    // Standard: Light — Dark nur, wenn der Nutzer es per Toggle gewählt hat
    const saved = localStorage.getItem("cs-theme");
    document.documentElement.dataset.theme = saved || "light";

    $("themeToggle").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("cs-theme", next);
      Charts.rerenderAll();
    });
  }

  /* ── Daten laden ──────────────────────────────────────── */

  const collected = [];         // gesammelte {name, data} Payloads (nur bis zur Auswertung)
  let stagedIds = new Set();    // bereits gesehene Konversations-IDs für Chips & Button

  function addFileChip(name, ok, info) {
    const li = document.createElement("li");
    li.className = ok ? "ok" : "err";
    li.textContent = `${name} — ${info}`;
    $("fileList").appendChild(li);
  }

  async function handleFiles(fileList) {
    $("loadError").hidden = true;
    if (!fileList || !fileList.length) return;

    const { payloads, errors, skipped } = await Parser.readFiles(fileList);
    for (const e of errors) addFileChip(e.name, false, e.error);
    if (skipped) addFileChip(`${skipped} Datei(en)`, false, "keine .json — übersprungen");

    // Billige Vorschau für Chips & Button — die teure Normalisierung
    // (buildModel) läuft erst einmalig beim Auswerten
    const { report, ids } = Parser.preview(payloads, stagedIds);
    for (const rep of report) addFileChip(rep.name, rep.ok, rep.info);
    stagedIds = ids;

    collected.push(...payloads);
    if (stagedIds.size > 0) {
      const btn = $("analyzeBtn");
      btn.hidden = false;
      btn.textContent = `${nf.format(stagedIds.size)} ${gespraeche(stagedIds.size)} auswerten →`;
    } else if (payloads.length) {
      showError("Keine Konversationen gefunden — bitte die conversations.json Datei des Claude-Exports wählen.");
    }
  }

  function showError(msg) {
    const e = $("loadError");
    e.textContent = msg;
    e.hidden = false;
  }

  function analyze() {
    const model = Parser.buildModel(collected);
    if (!model.conversations.length) { showError("Keine Konversationen gefunden."); return; }

    const S = Stats.compute(model);
    MODEL = model;
    reader.listStale = true;
    reader.selected = null;

    $("landing").hidden = true;
    $("dashboard").hidden = false;
    $("navLinks").hidden = false;
    $("resetBtn").hidden = false;
    $("wrappedBtn").hidden = false;
    $("viewSwitch").hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });

    // Nach dem Einblenden ist das Layout synchron verfügbar (clientWidth
    // erzwingt Reflow) — kein rAF, das in Hintergrund-Tabs nie feuert.
    renderAll(S);
    setupReveal();

    // Roh-JSON freigeben: nach der Auswertung nimmt die UI keine Dateien
    // mehr an, das normalisierte MODEL reicht — halbiert den RAM-Bedarf
    collected.length = 0;
    stagedIds = new Set();
  }

  /* Programmatischer Einstieg (z. B. für Tests/Automatisierung):
     window.ChatStats.ingestParsed([{name, data}])
     Hinweis: nach einer erfolgreichen Auswertung startet jeder weitere
     Aufruf frisch — die Roh-Payloads der vorigen Runde sind freigegeben. */
  window.ChatStats = {
    ingestParsed(payloads) {
      collected.push(...payloads);
      analyze();
    },
  };

  /* ── Events ───────────────────────────────────────────── */

  function initDropzone() {
    const dz = $("dropzone");
    const input = $("fileInput");

    dz.addEventListener("click", () => input.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") input.click(); });
    input.addEventListener("change", () => { handleFiles(input.files); input.value = ""; });

    // Drag & Drop auf der ganzen Seite erlauben
    for (const evt of ["dragover", "dragenter"]) {
      document.addEventListener(evt, (e) => {
        e.preventDefault();
        if (!$("landing").hidden) dz.classList.add("dragover");
      });
    }
    document.addEventListener("dragleave", (e) => {
      if (!e.relatedTarget) dz.classList.remove("dragover");
    });
    document.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (!$("landing").hidden) handleFiles(e.dataTransfer.files);
    });

    $("analyzeBtn").addEventListener("click", analyze);
    $("resetBtn").addEventListener("click", () => location.reload());
    $("wrappedBtn").addEventListener("click", () => Wrapped.openPicker(MODEL));

    // Demo-Modus: synthetischer Export durchläuft die normale Pipeline
    $("demoBtn").addEventListener("click", () => {
      collected.length = 0;
      stagedIds = new Set();
      $("demoBadge").hidden = false;
      window.ChatStats.ingestParsed([{ name: "demo-daten", data: Demo.generate() }]);
    });
  }

  initTheme();
  initDropzone();
  initReader();
})();
