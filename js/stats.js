/* ═══════════════════════════════════════════════════════════
   stats.js — Alle Kennzahlen aus dem normalisierten Datenmodell.
   Reine Berechnung, keine DOM-Zugriffe.
   ═══════════════════════════════════════════════════════════ */

const Stats = (() => {
  "use strict";

  /* ── Stoppwörter (DE + EN) für Top-Wörter & Wortwolke ── */
  const STOPWORDS = new Set((
    "der die das und oder aber ich du er sie es wir ihr nicht ein eine einen einem einer eines " +
    "ist sind war waren sein seine seinem seinen seiner bin bist habe hast hat hatte hatten haben " +
    "mit für von auf aus bei nach über unter vor zwischen durch gegen ohne um an in im am zum zur " +
    "den dem des was wer wie wo wann warum wieso weshalb welche welcher welches dass daß wenn dann " +
    "noch nur auch schon so sehr mehr kann kannst können könnte könnten muss musst müssen soll " +
    "sollte sollten will willst wollen wollte würde würden wird werden werde mal mir mich dir dich " +
    "ihm ihn ihnen uns euch man ja nein doch hier da dort jetzt heute morgen gestern immer nie oft " +
    "gibt geht gehen machen macht gemacht mache gut beste besten mein meine meinen meinem meiner " +
    "dein deine deinen deinem deiner sich ob als aber alle allem allen aller alles andere anderen " +
    "etwas nichts viel viele vielen wieder dazu dabei damit dafür davon darauf darüber deshalb " +
    "denn weil bis seit beim vom ins ans aufs zwei drei etc usw bzw ca zb sowie bzw. z.b. " +
    "the a an and or but if then else for of to in on at by with from as is are was were be been " +
    "being have has had do does did will would can could should shall may might must i you he she " +
    "it we they me him her us them my your his its our their this that these those there here what " +
    "which who whom when where why how not no yes all any some none one two also just than too " +
    "very s t don dont im ive about into over under again further once because while during before " +
    "after above below between out off up down more most other such own same each few both new " +
    "use using get got make made like need want really thing things"
  ).split(/\s+/));

  const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

  function dateKey(t) {
    const d = new Date(t * 1000);
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }

  // JS getDay(): 0 = So → Mo-basierter Index (0 = Mo)
  const mondayIdx = (t) => (new Date(t * 1000).getDay() + 6) % 7;

  function median(arr) {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  // Math.min(...arr) sprengt bei sehr großen Exporten den Call-Stack
  function arrMin(arr) { let m = Infinity; for (const v of arr) if (v < m) m = v; return m; }
  function arrMax(arr) { let m = -Infinity; for (const v of arr) if (v > m) m = v; return m; }

  function topEntries(map, n) {
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
      .map(([key, value]) => ({ key, value }));
  }

  function countTopWords(texts, n, extraStop) {
    const freq = new Map();
    for (const text of texts) {
      const words = text.toLowerCase().match(/[a-zA-Zäöüß][a-zA-Zäöüß\-]{2,}/g);
      if (!words) continue;
      for (const w of words) {
        if (STOPWORDS.has(w) || (extraStop && extraStop.has(w))) continue;
        freq.set(w, (freq.get(w) || 0) + 1);
      }
    }
    return topEntries(freq, n);
  }

  /* ═════════════ Hauptberechnung ═════════════ */
  function compute(model) {
    const convs = model.conversations;
    const all = [];
    for (const c of convs) for (const m of c.msgs) all.push({ m, c });

    const visible = all.filter(x => x.m.isVisible && x.m.t);
    const userMsgs = visible.filter(x => x.m.role === "user");
    const aiMsgs = visible.filter(x => x.m.role === "assistant");

    /* ── Überblick ─────────────────────────────────────── */
    const userWords = userMsgs.reduce((s, x) => s + x.m.words, 0);
    const aiWords = aiMsgs.reduce((s, x) => s + x.m.words, 0);
    const totalChars = visible.reduce((s, x) => s + x.m.chars, 0);

    const times = visible.map(x => x.m.t);
    const firstT = arrMin(times);
    const lastT = arrMax(times);

    // Allererste & allerletzte eigene Nachricht
    let firstUser = null, lastUser = null;
    for (const x of userMsgs) {
      if (!firstUser || x.m.t < firstUser.m.t) firstUser = x;
      if (!lastUser || x.m.t > lastUser.m.t) lastUser = x;
    }
    const msgInfo = (x) => x ? { t: x.m.t, text: x.m.text, title: x.c.title } : null;

    const activeDaySet = new Set(visible.map(x => dateKey(x.m.t)));
    const spanDays = Math.max(1, Math.round((lastT - firstT) / 86400) + 1);
    const thinkingMsgCount = aiMsgs.filter(x => x.m.thoughtsWords > 0).length;

    const overview = {
      convCount: convs.length,
      msgCount: visible.length,
      userCount: userMsgs.length,
      aiCount: aiMsgs.length,
      userWords, aiWords,
      totalWords: userWords + aiWords,
      estTokens: Math.round(totalChars / 4),
      firstT, lastT, spanDays,
      activeDays: activeDaySet.size,
      avgMsgsPerActiveDay: visible.length / Math.max(1, activeDaySet.size),
      avgConvsPerActiveDay: convs.length / Math.max(1, activeDaySet.size),
      avgMsgsPerConv: visible.length / Math.max(1, convs.length),
      thinkingMsgs: thinkingMsgCount,
      firstMsg: msgInfo(firstUser),
      lastMsg: msgInfo(lastUser),
    };

    /* ── Aktivität ─────────────────────────────────────── */
    const perDayMap = new Map();      // dateKey → {msgs, convs}
    for (const x of visible) {
      const k = dateKey(x.m.t);
      if (!perDayMap.has(k)) perDayMap.set(k, { msgs: 0, convs: 0 });
      perDayMap.get(k).msgs++;
    }
    for (const c of convs) {
      if (!c.createTime) continue;
      const k = dateKey(c.createTime);
      if (!perDayMap.has(k)) perDayMap.set(k, { msgs: 0, convs: 0 });
      perDayMap.get(k).convs++;
    }
    // Lückenlose Tagesreihe von first bis last
    const perDay = [];
    for (let d = new Date(firstT * 1000); ; d.setDate(d.getDate() + 1)) {
      const k = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
                String(d.getDate()).padStart(2, "0");
      const e = perDayMap.get(k) || { msgs: 0, convs: 0 };
      perDay.push({ date: k, msgs: e.msgs, convs: e.convs });
      if (k === dateKey(lastT)) break;
      if (perDay.length > 5000) break; // Sicherheitsnetz
    }

    const perHour = new Array(24).fill(0);
    const perWeekday = new Array(7).fill(0);
    const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
    const hourMap = new Map();   // "dateKey|hour" → Nachrichten in dieser Stunde
    for (const x of visible) {
      const d = new Date(x.m.t * 1000);
      perHour[d.getHours()]++;
      const wd = mondayIdx(x.m.t);
      perWeekday[wd]++;
      heat[wd][d.getHours()]++;
      const hk = dateKey(x.m.t) + "|" + d.getHours();
      hourMap.set(hk, (hourMap.get(hk) || 0) + 1);
    }

    // Rekord-Stunde: die meisten Nachrichten innerhalb einer Uhr-Stunde
    let recordHour = { date: null, hour: 0, count: 0 };
    for (const [k, v] of hourMap) {
      if (v > recordHour.count) {
        const sep = k.lastIndexOf("|");
        recordHour = { date: k.slice(0, sep), hour: +k.slice(sep + 1), count: v };
      }
    }
    // Rekord-Tag für neu gestartete Gespräche
    let recordConvsDay = { date: null, count: 0 };
    for (const [k, e] of perDayMap) {
      if (e.convs > recordConvsDay.count) recordConvsDay = { date: k, count: e.convs };
    }

    let busiestDay = perDay[0];
    for (const d of perDay) if (d.msgs > busiestDay.msgs) busiestDay = d;

    // Streaks über aktive Tage
    const sortedDays = [...activeDaySet].sort();
    let longestStreak = 0, curStreak = 0, streakEnd = null, run = 0, prev = null;
    for (const k of sortedDays) {
      const t = new Date(k + "T12:00:00").getTime();
      run = (prev !== null && t - prev === 86400e3) ? run + 1 : 1;
      if (run > longestStreak) { longestStreak = run; streakEnd = k; }
      prev = t;
    }
    // Streak bis zum letzten aktiven Tag
    {
      let r = 1;
      for (let i = sortedDays.length - 1; i > 0; i--) {
        const a = new Date(sortedDays[i] + "T12:00:00").getTime();
        const b = new Date(sortedDays[i - 1] + "T12:00:00").getTime();
        if (a - b === 86400e3) r++; else break;
      }
      curStreak = sortedDays.length ? r : 0;
    }

    const nightMsgs = visible.filter(x => new Date(x.m.t * 1000).getHours() < 6).length;
    const weekendMsgs = visible.filter(x => mondayIdx(x.m.t) >= 5).length;

    // Ø erste/letzte Nachricht des Tages (Uhrzeit in Minuten)
    const firstOfDay = new Map(), lastOfDay = new Map();
    for (const x of visible) {
      const k = dateKey(x.m.t);
      const d = new Date(x.m.t * 1000);
      const mins = d.getHours() * 60 + d.getMinutes();
      if (!firstOfDay.has(k) || mins < firstOfDay.get(k)) firstOfDay.set(k, mins);
      if (!lastOfDay.has(k) || mins > lastOfDay.get(k)) lastOfDay.set(k, mins);
    }
    const avg = (arr) => arr.reduce((s, v) => s + v, 0) / Math.max(1, arr.length);
    const avgFirstMins = avg([...firstOfDay.values()]);
    const avgLastMins = avg([...lastOfDay.values()]);

    const activity = {
      perDay, perHour, perWeekday, heat,
      weekdayLabels: WEEKDAYS,
      busiestDay, longestStreak, streakEnd, curStreak,
      recordHour, recordConvsDay,
      nightPct: nightMsgs / Math.max(1, visible.length) * 100,
      weekendPct: weekendMsgs / Math.max(1, visible.length) * 100,
      avgFirstMins, avgLastMins,
      peakHour: perHour.indexOf(arrMax(perHour)),
      peakWeekday: WEEKDAYS[perWeekday.indexOf(arrMax(perWeekday))],
    };

    /* ── Artefakte ─────────────────────────────────────────
       Claude-spezifisch: von der KI erzeugte Artefakte
       (Code, React, HTML, SVG, Markdown, Diagramme).          */
    const artList = [];
    for (const x of aiMsgs) for (const a of x.m.artifacts) artList.push({ a, x });
    const catMap = new Map();
    const langMap = new Map();
    let largestArt = { title: "—", chars: 0 };
    for (const { a } of artList) {
      catMap.set(a.category, (catMap.get(a.category) || 0) + 1);
      if (a.language) langMap.set(a.language, (langMap.get(a.language) || 0) + 1);
      if (a.chars > largestArt.chars) largestArt = { title: a.title || "Ohne Titel", chars: a.chars };
    }
    // Artefakte pro Tag (für Zeitreihe)
    const artPerDayMap = new Map();
    for (const { x } of artList) {
      const k = dateKey(x.m.t);
      artPerDayMap.set(k, (artPerDayMap.get(k) || 0) + 1);
    }
    const artPerDay = perDay.map(d => ({ date: d.date, count: artPerDayMap.get(d.date) || 0 }));
    const convsWithArt = new Set(artList.map(({ x }) => x.c.id));

    const artifacts = {
      total: artList.length,
      categories: topEntries(catMap, 8).map(e => ({ label: e.key, count: e.value })),
      topLanguages: topEntries(langMap, 10).map(e => ({ label: e.key, count: e.value })),
      perDay: artPerDay,
      largest: largestArt,
      convsWith: convsWithArt.size,
      totalChars: artList.reduce((s, { a }) => s + a.chars, 0),
      avgPerActiveDay: artList.length / Math.max(1, activeDaySet.size),
    };

    /* ── Denken (Extended Thinking) ────────────────────────
       Claude-Export enthält keine Denkzeiten — wir messen den
       Umfang der mitlesbaren Gedanken (in Wörtern).           */
    const thinkMsgs = aiMsgs.filter(x => x.m.thoughtsWords > 0);
    const thoughtWords = thinkMsgs.map(x => x.m.thoughtsWords);
    const totalThoughtWords = thoughtWords.reduce((s, v) => s + v, 0);
    let maxThink = { words: 0, title: "—" };
    for (const x of thinkMsgs) {
      if (x.m.thoughtsWords > maxThink.words) maxThink = { words: x.m.thoughtsWords, title: x.c.title };
    }
    const wordBuckets = [
      { label: "≤ 50", min: 0, max: 50 }, { label: "51–150", min: 51, max: 150 },
      { label: "151–300", min: 151, max: 300 }, { label: "301–600", min: 301, max: 600 },
      { label: "601–1000", min: 601, max: 1000 }, { label: "> 1000", min: 1001, max: Infinity },
    ].map(b => ({ ...b, count: thoughtWords.filter(w => w >= b.min && w <= b.max).length }));

    const thinking = {
      msgCount: thinkMsgs.length,
      sharePct: thinkMsgs.length / Math.max(1, aiMsgs.length) * 100,
      totalWords: totalThoughtWords,
      avgWords: totalThoughtWords / Math.max(1, thinkMsgs.length),
      medianWords: median(thoughtWords),
      maxThink,
      buckets: wordBuckets,
    };

    /* ── Gespräche ─────────────────────────────────────── */
    const convStats = convs.map(c => {
      const vis = c.msgs.filter(m => m.isVisible);
      return {
        id: c.id, title: c.title,
        msgs: vis.length,
        words: vis.reduce((s, m) => s + m.words, 0),
        durationDays: c.updateTime && c.createTime ? (c.updateTime - c.createTime) / 86400 : 0,
        userMsgs: vis.filter(m => m.role === "user").length,
      };
    });

    const topByMsgs = [...convStats].sort((a, b) => b.msgs - a.msgs).slice(0, 10);
    let longestDur = convStats[0] || { title: "—", durationDays: 0 };
    for (const c of convStats) if (c.durationDays > longestDur.durationDays) longestDur = c;

    const titleWords = countTopWords(convs.map(c => c.title), 40,
      new Set(["ohne", "titel", "chat", "neue", "neuer", "frage", "fragen"]));

    const conversations = {
      topByMsgs,
      medianMsgs: median(convStats.map(c => c.msgs)),
      longestDur,
      revisited: convStats.filter(c => c.durationDays > 1).length,
      starredCount: convs.filter(c => c.isStarred).length,
      oneShot: convStats.filter(c => c.userMsgs <= 1).length,
      titleWords,
      avgAiWordsPerReply: aiWords / Math.max(1, aiMsgs.length),
      avgUserWordsPerMsg: userWords / Math.max(1, userMsgs.length),
    };

    /* ── Medien & Tools ────────────────────────────────── */
    const attList = [];
    let extractedWords = 0;
    let fileCount = 0;
    let codeMsgs = 0, codeBlocksTotal = 0;
    const convsWithCode = new Set();
    const toolMap = new Map();

    for (const x of all) {
      for (const a of x.m.attachments) { attList.push(a); extractedWords += a.extractedWords; }
      fileCount += x.m.files.length;
      for (const name of x.m.toolUses) toolMap.set(name, (toolMap.get(name) || 0) + 1);
      if (x.m.codeBlocks > 0) { codeMsgs++; codeBlocksTotal += x.m.codeBlocks; convsWithCode.add(x.c.id); }
    }

    const attTypes = new Map();
    let largestAtt = { name: "—", size: 0 };
    for (const a of attList) {
      attTypes.set(a.mimeLabel, (attTypes.get(a.mimeLabel) || 0) + 1);
      if (a.size > largestAtt.size) largestAtt = a;
    }

    const toolLabels = { web_search: "Websuche", repl: "Analyse (Code)", artifacts: "Artefakte" };
    const tools = topEntries(toolMap, 8).map(e => ({ label: toolLabels[e.key] || e.key, count: e.value }));

    const media = {
      attCount: attList.length,
      attBytes: attList.reduce((s, a) => s + a.size, 0),
      attTypes: topEntries(attTypes, 8),
      largestAtt,
      extractedWords,
      fileCount,
      codeMsgs, codeBlocksTotal,
      convsWithCode: convsWithCode.size,
      tools,
      toolTotal: [...toolMap.values()].reduce((s, v) => s + v, 0),
    };

    /* ── Text-Insights ─────────────────────────────────── */
    const topWords = countTopWords(userMsgs.map(x => x.m.text), 20);

    let longestUser = { words: 0, title: "—" }, longestAi = { words: 0, title: "—" };
    for (const x of userMsgs) if (x.m.words > longestUser.words) longestUser = { words: x.m.words, title: x.c.title };
    for (const x of aiMsgs) if (x.m.words > longestAi.words) longestAi = { words: x.m.words, title: x.c.title };

    const countMatches = (msgs, re) => msgs.filter(x => re.test(x.m.text)).length;

    const texts = {
      topWords,
      medianPromptWords: median(userMsgs.map(x => x.m.words)),
      longestUser, longestAi,
      questionPct: countMatches(userMsgs, /\?/) / Math.max(1, userMsgs.length) * 100,
      thanksCount: countMatches(userMsgs, /\b(danke|thanks|thank you|thx|merci)\b/i),
      pleaseCount: countMatches(userMsgs, /\bbitte\b|\bplease\b/i),
    };

    /* ── Fun-Facts ─────────────────────────────────────── */

    // Emojis in deinen Nachrichten
    let emojiCount = 0;
    const emojiMap = new Map();
    for (const x of userMsgs) {
      const found = x.m.text.match(/\p{Extended_Pictographic}/gu);
      if (!found) continue;
      emojiCount += found.length;
      for (const e of found) emojiMap.set(e, (emojiMap.get(e) || 0) + 1);
    }
    const topEmoji = topEntries(emojiMap, 1)[0] || null;

    // Antwort-Latenz: deine Nachricht → direkt folgende KI-Antwort (< 1 h)
    const latencies = [];
    for (const c of convs) {
      const vis = c.msgs.filter(m => m.isVisible && m.t);
      for (let i = 0; i < vis.length - 1; i++) {
        if (vis[i].role === "user" && vis[i + 1].role === "assistant") {
          const dt = vis[i + 1].t - vis[i].t;
          if (dt > 0 && dt < 3600) latencies.push(dt);
        }
      }
    }

    // Längste Session: Nachrichtenkette ohne Pause > 30 min
    const sortedT = times.slice().sort((a, b) => a - b);
    let longestSession = { durationSec: 0, msgs: 0, t: null };
    let sessStart = 0;
    for (let i = 0; i <= sortedT.length; i++) {
      const gap = i === sortedT.length || (i > 0 && sortedT[i] - sortedT[i - 1] > 1800);
      if (gap) {
        const dur = sortedT[i - 1] - sortedT[sessStart];
        if (dur > longestSession.durationSec) {
          longestSession = { durationSec: dur, msgs: i - sessStart, t: sortedT[sessStart] };
        }
        sessStart = i;
      }
    }

    // Nachricht am tiefsten in der Nacht (nächste an 3:30 Uhr)
    let latestNight = { t: null, dist: Infinity };
    for (const x of visible) {
      const d = new Date(x.m.t * 1000);
      const h = d.getHours() + d.getMinutes() / 60;
      const dist = Math.min(Math.abs(h - 3.5), 24 - Math.abs(h - 3.5));
      if (dist < latestNight.dist) latestNight = { t: x.m.t, dist };
    }

    // Längste Pause zwischen zwei aktiven Tagen
    let longestBreak = { days: 0, from: null, to: null };
    for (let i = 1; i < sortedDays.length; i++) {
      const a = new Date(sortedDays[i - 1] + "T12:00:00").getTime();
      const b = new Date(sortedDays[i] + "T12:00:00").getTime();
      const free = Math.round((b - a) / 86400e3) - 1;
      if (free > longestBreak.days) longestBreak = { days: free, from: sortedDays[i - 1], to: sortedDays[i] };
    }

    // Aktivste Kalenderwoche
    const weekMap = new Map();
    for (const x of visible) {
      const d = new Date(x.m.t * 1000);
      // ISO-Woche (Donnerstags-Trick)
      const th = new Date(d); th.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
      const jan1 = new Date(th.getFullYear(), 0, 1);
      const kw = Math.ceil(((th - jan1) / 86400e3 + 1) / 7);
      const key = "KW " + kw;
      weekMap.set(key, (weekMap.get(key) || 0) + 1);
    }
    const busiestWeek = topEntries(weekMap, 1)[0] || null;

    const fun = {
      emojiCount, topEmoji,
      medianReplyLatency: median(latencies),
      longestSession, latestNight, longestBreak, busiestWeek,
    };

    /* ── Ökobilanz (Umwelt-Fußabdruck) ─────────────────────
       Der Claude-Export enthält KEINE echten Token-/Energiewerte
       und KEINE Modellangabe. Wir schätzen daher über die Kette:
       geschätzte Output-Tokens → Energie → (Wasser & CO₂).
       Nachrichten mit Extended Thinking wiegen schwerer.       */
    const IMPACT = {
      // Grobe Näherung ~0,7 Wh je 1000 Output-Tokens (Größenordnung
      // aus veröffentlichten LLM-Inferenz-Schätzungen, arXiv 2505.09598).
      ENERGY_WH_PER_1K_TOKENS: 0.7,
      // Antworten mit sichtbarem Extended Thinking verbrauchen mehr.
      THINKING_MULTIPLIER: 4,
      // Kühlung on-site + Wasser der Stromerzeugung (UC Riverside 2023
      // „Making AI Less Thirsty"). ~20 ml je Wh.
      WATER_ML_PER_WH: 20,
      // Ø Netz-Kohlenstoffintensität ~450 g CO₂/kWh.
      CO2_G_PER_WH: 0.45,
      // Virtuelles Wasser von Lebensmitteln (Water Footprint Network,
      // Mekonnen & Hoekstra 2012), in Litern:
      WATER_L_STEAK: 3080,      // 200 g Rind à 15.400 L/kg
      WATER_L_AVOCADO: 320,     // 170 g à ~1.980 L/kg
      WATER_L_COFFEE_CUP: 132,  // pro Tasse
    };

    let energyWh = 0, thinkingEnergyWh = 0;
    for (const x of aiMsgs) {
      const outTokens = x.m.chars / 4;
      const thinks = x.m.thoughtsWords > 0;
      const wh = (outTokens / 1000) * IMPACT.ENERGY_WH_PER_1K_TOKENS *
        (thinks ? IMPACT.THINKING_MULTIPLIER : 1);
      energyWh += wh;
      if (thinks) thinkingEnergyWh += wh;
    }
    const energySplit = [
      { label: "Extended Thinking", wh: thinkingEnergyWh },
      { label: "Direkte Antworten", wh: Math.max(0, energyWh - thinkingEnergyWh) },
    ];

    const waterMl = energyWh * IMPACT.WATER_ML_PER_WH;
    const co2g = energyWh * IMPACT.CO2_G_PER_WH;
    const waterL = waterMl / 1000;

    const impact = {
      energyWh, waterMl, co2g,
      energySplit,
      thinkingEnergyPct: energyWh > 0 ? thinkingEnergyWh / energyWh * 100 : 0,
      // greifbare Vergleiche
      bottles: waterMl / 500,                        // 0,5-L-Flaschen
      steaks: waterL / IMPACT.WATER_L_STEAK,
      avocados: waterL / IMPACT.WATER_L_AVOCADO,
      coffeeCups: waterL / IMPACT.WATER_L_COFFEE_CUP,
      phoneCharges: energyWh / 12,                   // ~12 Wh je Smartphone-Ladung
      ledHours: energyWh / 10,                       // 10-W-LED-Lampe
      evKm: energyWh / 160,                          // ~160 Wh/km E-Auto
      carKm: co2g / 120,                             // ~120 g CO₂/km Verbrenner
    };

    return { overview, activity, artifacts, thinking, conversations, media, texts, fun, impact };
  }

  return { compute, dateKey };
})();
