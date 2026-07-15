/* 美樂蒂闖關 · 會考社會科 */
"use strict";

const SUBJECTS = [
  { key: "geo",  name: "地理", emoji: "🌏" },
  { key: "hist", name: "歷史", emoji: "📜" },
  { key: "civ",  name: "公民", emoji: "⚖️" },
];
const SUBJ_NAME = Object.fromEntries(SUBJECTS.map(s => [s.key, s.name]));
const STUDY = { hist: window.STUDY_HIST, geo: window.STUDY_GEO, civ: window.STUDY_CIV };

const THEMES = [
  { motif: "🍓", bg: ["#ffe3ea", "#ffc9d8"], hood: "#ff9cc7", name: "草莓樂園" },
  { motif: "🌷", bg: ["#ffeef7", "#ffd3ec"], hood: "#ff8fbf", name: "鬱金香花園" },
  { motif: "🌈", bg: ["#e8f4ff", "#d8ecff"], hood: "#ff9cc7", name: "彩虹天空" },
  { motif: "⭐", bg: ["#fff6da", "#ffedb8"], hood: "#ffb0d0", name: "星星原野" },
  { motif: "☁️", bg: ["#eaf6ff", "#dceeff"], hood: "#ff8fbf", name: "雲朵飄飄" },
  { motif: "🧁", bg: ["#fff0e4", "#ffe1cc"], hood: "#ff9cc7", name: "杯子蛋糕" },
  { motif: "🎀", bg: ["#ffe9f2", "#ffd6e8"], hood: "#f47fb4", name: "蝴蝶結派對" },
  { motif: "🎵", bg: ["#f0eaff", "#e3d8ff"], hood: "#ff9cc7", name: "音樂會" },
  { motif: "🌙", bg: ["#e9e9ff", "#d9dbff"], hood: "#ffb0d0", name: "月光晚安" },
  { motif: "👑", bg: ["#fff3d6", "#ffe7ae"], hood: "#ff8fbf", name: "小公主加冕" },
];
const GRID = { 8: [4, 2], 9: [3, 3], 10: [5, 2] };
const TITLES = [
  [0, "見習小兔 🐰"], [40, "拼圖新手 🧩"], [100, "闖關小能手 🎀"],
  [200, "美樂蒂好朋友 💗"], [350, "社會科高手 🌟"], [550, "拼圖大師 🏆"], [800, "會考大魔王剋星 👑"],
];

/* ---------- state ---------- */
const SKEY = "melodyquiz-v1";
let state = { levels: {}, wrong: {}, chapters: {}, points: {}, xp: 0, sound: true, daily: { last: "", streak: 0 } };
try { state = Object.assign(state, JSON.parse(localStorage.getItem(SKEY) || "{}")); } catch (e) {}
if (!state.chapters) state.chapters = {};
if (!state.points) state.points = {};
if (!state.daily) state.daily = { last: "", streak: 0 };
if (state.sound === undefined) state.sound = true;
function save() { localStorage.setItem(SKEY, JSON.stringify(state)); }

/* ---------- puzzle photos: bundled + user uploads (uploads stay on this device) ---------- */
const BUNDLED = ["images/p1.jpg", "images/p2.jpg", "images/p3.jpg", "images/p4.jpg", "images/p5.jpg", "images/p6.jpg", "images/p7.jpg"];
const PKEY = "melodyquiz-photos-v1";
let photos = [];
try { photos = JSON.parse(localStorage.getItem(PKEY) || "[]"); } catch (e) {}
if (!state.hiddenBundled) state.hiddenBundled = [];
function savePhotos() {
  try { localStorage.setItem(PKEY, JSON.stringify(photos)); return true; }
  catch (e) { alert("手機儲存空間不足，請先刪除幾張照片再試！"); return false; }
}
function photoPool() {
  return BUNDLED.filter(f => !state.hiddenBundled.includes(f)).concat(photos);
}
function photoFor(subj, levelIdx) {
  const pool = photoPool();
  if (!pool.length) return null;
  const si = SUBJECTS.findIndex(s => s.key === subj);
  return pool[(si * 10 + levelIdx) % pool.length];
}
function puzzleArtHTML(subj, levelIdx) {
  const p = photoFor(subj, levelIdx);
  return p ? `<img class="puzzle-img" src="${p}" alt="拼圖">` : melodySVG(THEMES[levelIdx], levelIdx + 1);
}

/* ---------- data indexes ---------- */
const QINDEX = {};
for (const s of SUBJECTS) for (const q of BANK[s.key]) { q.subj = s.key; q.src = "exam"; QINDEX[q.id] = q; }
const CHAPTERS = {};       // chId -> chapter object (with subj, bookTitle)
for (const s of SUBJECTS) {
  for (const b of STUDY[s.key].books) {
    for (const ch of b.chapters) {
      ch.subj = s.key; ch.bookNo = b.book; ch.bookTitle = b.title;
      CHAPTERS[ch.id] = ch;
      ch.questions.forEach((q, i) => {
        q.id = `${ch.id}-${i}`; q.subj = s.key; q.src = "study"; q.chId = ch.id;
        QINDEX[q.id] = q;
      });
    }
  }
}

function levelsOf(subj) {
  const list = BANK[subj];
  const n = list.length, L = 10, base = Math.floor(n / L), rem = n % L;
  const out = []; let p = 0;
  for (let i = 0; i < L; i++) {
    const size = base + (i < rem ? 1 : 0);
    out.push(list.slice(p, p + size));
    p += size;
  }
  return out;
}
function levelRec(subj, i) { return state.levels[`${subj}-${i}`] || null; }
function levelUnlocked(subj, i) { return i === 0 || !!(levelRec(subj, i - 1) || {}).done; }
function chapterRec(id) { return state.chapters[id] || null; }
function userTitle() {
  let t = TITLES[0][1];
  for (const [xp, name] of TITLES) if ((state.xp || 0) >= xp) t = name;
  return t;
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* ---------- sound & haptics ---------- */
let actx = null;
function beep(freqs, dur, type, vol) {
  if (!state.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    freqs.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, actx.currentTime + i * dur);
      g.gain.linearRampToValueAtTime(vol || 0.12, actx.currentTime + i * dur + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + (i + 1) * dur);
      o.connect(g); g.connect(actx.destination);
      o.start(actx.currentTime + i * dur); o.stop(actx.currentTime + (i + 1) * dur + 0.05);
    });
  } catch (e) {}
}
const sndOk = () => beep([660, 880], 0.12);
const sndCombo = () => beep([660, 880, 1100], 0.11);
const sndBad = () => beep([300, 220], 0.16, "triangle", 0.10);
const sndWin = () => beep([523, 659, 784, 1047], 0.15);
const buzz = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ---------- melody svg ---------- */
function melodySVG(theme, seed) {
  const t = theme, rnd = mulberry(seed || 7);
  let motifs = "";
  for (let i = 0; i < 9; i++) {
    const x = 18 + rnd() * 284, y = 14 + rnd() * 120, s = 13 + rnd() * 12;
    motifs += `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" font-size="${s.toFixed(0)}" opacity="${(0.5 + rnd() * 0.4).toFixed(2)}">${t.motif}</text>`;
  }
  return `<svg viewBox="0 0 320 320" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="bg${seed}" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/>
  </linearGradient></defs>
  <rect width="320" height="320" fill="url(#bg${seed})"/>
  ${motifs}
  <ellipse cx="160" cy="298" rx="130" ry="18" fill="#ffffff" opacity="0.55"/>
  <!-- hood: dome + long floppy ears drooping beside the face -->
  <g stroke="#b07845" stroke-width="3.5" stroke-linejoin="round">
    <ellipse cx="90" cy="158" rx="36" ry="62" fill="${t.hood}" transform="rotate(17 90 158)"/>
    <ellipse cx="230" cy="158" rx="36" ry="62" fill="${t.hood}" transform="rotate(-17 230 158)"/>
    <ellipse cx="160" cy="118" rx="83" ry="52" fill="${t.hood}"/>
  </g>
  <!-- body: small, white, stubby arms and feet -->
  <g fill="#fff" stroke="#b07845" stroke-width="3.5">
    <ellipse cx="113" cy="228" rx="13" ry="18" transform="rotate(18 113 228)"/>
    <ellipse cx="207" cy="228" rx="13" ry="18" transform="rotate(-18 207 228)"/>
    <path d="M128 204 Q160 196 192 204 L197 258 Q197 276 178 277 L142 277 Q123 276 123 258 Z"/>
    <path d="M160 236 L160 276" fill="none" stroke-width="2.5"/>
    <ellipse cx="143" cy="279" rx="15" ry="9"/>
    <ellipse cx="177" cy="279" rx="15" ry="9"/>
  </g>
  <!-- pink collar kerchief under the chin -->
  <g fill="${t.hood}" stroke="#b07845" stroke-width="3" stroke-linejoin="round">
    <path d="M158 196 L124 189 Q120 203 138 210 Z"/>
    <path d="M162 196 L196 189 Q200 203 182 210 Z"/>
  </g>
  <!-- white face: open at the chin, tucked under the hood -->
  <ellipse cx="160" cy="156" rx="54" ry="48" fill="#fff" stroke="#b07845" stroke-width="3.5"/>
  <!-- eyes / nose / small smile -->
  <ellipse cx="136" cy="157" rx="5.2" ry="7.6" fill="#2f2320"/>
  <ellipse cx="184" cy="157" rx="5.2" ry="7.6" fill="#2f2320"/>
  <circle cx="137.8" cy="154.2" r="1.7" fill="#fff"/>
  <circle cx="185.8" cy="154.2" r="1.7" fill="#fff"/>
  <ellipse cx="160" cy="172" rx="4.6" ry="3.6" fill="#f8c53f" stroke="#d9a13c" stroke-width="1.2"/>
  <path d="M153.5 181 Q160 186.5 166.5 181" fill="none" stroke="#b07845" stroke-width="2.4" stroke-linecap="round"/>
  <!-- white flower with yellow center, on her drooping ear -->
  <g>
    ${[270,342,54,126,198].map(a => `<circle cx="${(80 + 11.5 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(120 + 11.5 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="7.4" fill="#fff" stroke="#b07845" stroke-width="2"/>`).join("")}
    <circle cx="80" cy="120" r="6" fill="#ffd23e" stroke="#d9a13c" stroke-width="1.5"/>
  </g>
  <text x="160" y="313" font-size="13" text-anchor="middle" fill="#c94277" font-weight="bold">${t.name}</text>
</svg>`;
}
function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- rendering helpers ---------- */
const app = document.getElementById("app");
function h(html) { app.innerHTML = html; app.scrollTop = 0; window.scrollTo(0, 0); }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function confettiBurst(n) {
  const icons = ["🎀", "💗", "⭐", "🌸", "✨"];
  for (let i = 0; i < (n || 14); i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    el.textContent = icons[Math.floor(Math.random() * icons.length)];
    el.style.left = Math.random() * 100 + "vw";
    el.style.animationDuration = (0.9 + Math.random() * 1.2) + "s";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }
}

/* ---------- home ---------- */
function showHome() {
  const wrongN = Object.keys(state.wrong).length;
  let doneN = 0;
  for (const s of SUBJECTS) for (let i = 0; i < 10; i++) if ((levelRec(s.key, i) || {}).done) doneN++;
  let chDone = 0, chTotal = 0;
  for (const id in CHAPTERS) { chTotal++; if ((chapterRec(id) || {}).done) chDone++; }
  const today = todayStr();
  const dailyDone = state.daily.last === today;

  const examCards = SUBJECTS.map(s => {
    let done = 0;
    for (let i = 0; i < 10; i++) if ((levelRec(s.key, i) || {}).done) done++;
    return `<div class="subject-card" data-subj="${s.key}">
      <div class="subject-emoji">${s.emoji}</div>
      <div class="subject-info">
        <div class="subject-name">${s.name}</div>
        <div class="subject-progress">完成 ${done} / 10 關 · 歷屆 ${BANK[s.key].length} 題</div>
        <div class="bar"><i style="width:${done * 10}%"></i></div>
      </div>
      <div class="subject-arrow">›</div>
    </div>`;
  }).join("");

  const studyCards = SUBJECTS.map(s => {
    const books = STUDY[s.key].books;
    let done = 0, total = 0;
    for (const b of books) for (const ch of b.chapters) { total++; if ((chapterRec(ch.id) || {}).done) done++; }
    return `<div class="subject-card" data-study="${s.key}">
      <div class="subject-emoji">${s.emoji}</div>
      <div class="subject-info">
        <div class="subject-name">${s.name}重點</div>
        <div class="subject-progress">${done} / ${total} 單元 · 6 冊重點＋練習題</div>
        <div class="bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>
      </div>
      <div class="subject-arrow">›</div>
    </div>`;
  }).join("");

  h(`<div class="screen">
    <div class="home-head">
      <button class="sound-btn" id="sndbtn">${state.sound ? "🔊" : "🔇"}</button>
      <div class="mascot"><img src="images/mascot.jpg" alt="吉祥物" onerror="this.outerHTML=''"></div>
      <div class="home-title">美樂蒂闖關大冒險</div>
      <div class="title-chip">${userTitle()} · ${state.xp || 0} XP</div>
    </div>

    <div class="daily-card ${dailyDone ? "done" : ""}" id="daily">
      <div class="subject-emoji">${dailyDone ? "✅" : "🌞"}</div>
      <div class="subject-info">
        <div class="subject-name">每日挑戰</div>
        <div class="subject-progress">${dailyDone ? "今天完成了！明天再來 💗" : "今日 10 題等著你"}${state.daily.streak > 1 || (state.daily.streak === 1 && dailyDone) ? ` · 連續 ${state.daily.streak} 天 🔥` : ""}</div>
      </div>
      <div class="subject-arrow">›</div>
    </div>

    <div class="section-title">🧩 歷屆試題闖關</div>
    ${examCards}
    <div class="section-title">📚 課本重點複習</div>
    ${studyCards}

    <div class="row2">
      <div class="subject-card wrongbook-card" data-wrong="1">
        <div class="subject-emoji">📖</div>
        <div class="subject-info">
          <div class="subject-name">錯題本 ${wrongN ? `<span class="badge">${wrongN}</span>` : ""}</div>
          <div class="subject-progress">${wrongN ? "再練一次就會了" : "空空的，讚！"}</div>
        </div>
      </div>
      <div class="subject-card" data-gallery="1">
        <div class="subject-emoji">🖼️</div>
        <div class="subject-info">
          <div class="subject-name">美樂蒂圖鑑</div>
          <div class="subject-progress">收集 ${doneN} / 30 張</div>
        </div>
      </div>
    </div>
    <div class="subject-card" data-album="1">
      <div class="subject-emoji">📷</div>
      <div class="subject-info">
        <div class="subject-name">拼圖相簿</div>
        <div class="subject-progress">${photoPool().length ? `${photoPool().length} 張照片輪流當拼圖中` : "上傳照片，把拼圖換成自己喜歡的圖！"}</div>
      </div>
      <div class="subject-arrow">›</div>
    </div>
    <div class="home-stats">闖關 ${doneN}/30 · 單元 ${chDone}/${chTotal} ${doneN >= 30 && chDone >= chTotal ? "🎉 全制霸！" : ""}</div>
  </div>`);

  document.getElementById("sndbtn").onclick = () => { state.sound = !state.sound; save(); showHome(); };
  document.getElementById("daily").onclick = startDaily;
  app.querySelectorAll("[data-subj]").forEach(el => el.onclick = () => showLevels(el.dataset.subj));
  app.querySelectorAll("[data-study]").forEach(el => el.onclick = () => showStudy(el.dataset.study));
  const wb = app.querySelector("[data-wrong]"); if (wb) wb.onclick = showWrongBook;
  const ga = app.querySelector("[data-gallery]"); if (ga) ga.onclick = showGallery;
  const al = app.querySelector("[data-album]"); if (al) al.onclick = showAlbum;
}

/* ---------- puzzle photo album ---------- */
function addPhoto(file) {
  return new Promise(res => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const S = 640, c = document.createElement("canvas");
      c.width = S; c.height = S;
      const ctx = c.getContext("2d");
      const m = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      photos.push(c.toDataURL("image/jpeg", 0.82));
      if (!savePhotos()) photos.pop();
      URL.revokeObjectURL(url);
      res();
    };
    img.onerror = () => { URL.revokeObjectURL(url); res(); };
    img.src = url;
  });
}

function showAlbum() {
  const bundledCells = BUNDLED.filter(f => !state.hiddenBundled.includes(f)).map(f => `
    <div class="photo-cell"><img src="${f}" alt="內建拼圖照片"><button class="photo-del" data-b="${f}">✕</button></div>`).join("");
  const cells = bundledCells + photos.map((p, i) => `
    <div class="photo-cell"><img src="${p}" alt="拼圖照片 ${i + 1}"><button class="photo-del" data-i="${i}">✕</button></div>`).join("");
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">📷 拼圖相簿</div>
      <div class="topbar-note">照片只存在這支手機裡，不會上傳到網路</div></div>
    </div>
    <label class="btn-primary upload-label">＋ 新增照片（可一次選很多張）<input type="file" id="up" accept="image/*" multiple hidden></label>
    <div class="points-hint">上傳後每一關的拼圖會輪流使用這些照片；全部刪除就變回美樂蒂圖案。太多張存不下時會提醒你。</div>
    ${cells ? `<div class="photo-grid">${cells}</div>` : `<div class="empty-note">還沒有照片 📷<br>按上面的按鈕，選幾張喜歡的圖吧！</div>`}
  </div>`);
  document.getElementById("back").onclick = showHome;
  document.getElementById("up").onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    for (const f of files) await addPhoto(f);
    beep([880, 1100], 0.1);
    showAlbum();
  };
  app.querySelectorAll(".photo-del").forEach(btn => btn.onclick = () => {
    if (btn.dataset.b) {
      state.hiddenBundled.push(btn.dataset.b);
      save();
    } else {
      photos.splice(+btn.dataset.i, 1);
      savePhotos();
    }
    showAlbum();
  });
}

/* ---------- exam level map ---------- */
function showLevels(subj) {
  const lv = levelsOf(subj);
  const cells = lv.map((qs, i) => {
    const rec = levelRec(subj, i), unlocked = levelUnlocked(subj, i);
    const thumb = rec && rec.done ? puzzleArtHTML(subj, i) : `<span>${unlocked ? "🧩" : "🔒"}</span>`;
    const stars = rec && rec.done ? "⭐".repeat(rec.stars) + "☆".repeat(3 - rec.stars) : "";
    return `<div class="level-cell ${unlocked ? "" : "locked"}" data-i="${i}">
      <div class="level-thumb">${thumb}</div>
      <div class="level-name">第 ${i + 1} 關</div>
      <div class="level-stars">${stars || `${qs.length} 題`}</div>
    </div>`;
  }).join("");
  const s = SUBJECTS.find(x => x.key === subj);
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">${s.emoji} ${s.name}闖關</div>
      <div class="topbar-note">答對收集拼圖，拼出美樂蒂！</div></div>
    </div>
    <div class="level-grid">${cells}</div>
  </div>`);
  document.getElementById("back").onclick = showHome;
  app.querySelectorAll(".level-cell").forEach(el => {
    const i = +el.dataset.i;
    if (levelUnlocked(subj, i)) el.onclick = () => startQuiz(subj, i);
  });
}

/* ---------- study browser ---------- */
function showStudy(subj) {
  const st = STUDY[subj];
  const books = st.books.map(b => {
    const rows = b.chapters.map(ch => {
      const rec = chapterRec(ch.id);
      const known = Object.keys(state.points[ch.id] || {}).length;
      const stars = rec && rec.done ? "⭐".repeat(rec.stars) : "";
      return `<div class="chapter-row" data-ch="${ch.id}">
        <div class="chapter-badge">${rec && rec.done ? "🏅" : "📖"}</div>
        <div class="chapter-info">
          <div class="chapter-title">${esc(ch.title)}</div>
          <div class="chapter-sub">重點 ${known}/${ch.points.length} · 練習 ${ch.questions.length} 題 ${stars}</div>
        </div>
        <div class="subject-arrow">›</div>
      </div>`;
    }).join("");
    return `<div class="book-block">
      <div class="book-title">第 ${b.book} 冊 · ${esc(b.title)}</div>
      ${rows}
    </div>`;
  }).join("");
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">${st.emoji} ${st.name}重點複習</div>
      <div class="topbar-note">先讀重點，再做練習拿徽章（章節依課綱整理）</div></div>
    </div>
    ${books}
  </div>`);
  document.getElementById("back").onclick = showHome;
  app.querySelectorAll(".chapter-row").forEach(el => el.onclick = () => showChapter(el.dataset.ch));
}

function showChapter(chId) {
  const ch = CHAPTERS[chId];
  const knownMap = state.points[chId] || {};
  const rec = chapterRec(chId);
  const pts = ch.points.map((p, i) => `
    <div class="point-card ${knownMap[i] ? "known" : ""}" data-i="${i}">
      <span class="point-check">${knownMap[i] ? "💗" : "🤍"}</span>
      <span class="point-text">${esc(p)}</span>
    </div>`).join("");
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">${esc(ch.title)}</div>
      <div class="topbar-note">${SUBJ_NAME[ch.subj]} · 第 ${ch.bookNo} 冊 ${rec && rec.done ? " · 🏅 已通過" : ""}</div></div>
    </div>
    <div class="points-hint">背起來一條就點一下愛心 👇</div>
    ${pts}
    <button class="btn-primary" id="practice">開始練習（${ch.questions.length} 題）➜</button>
  </div>`);
  document.getElementById("back").onclick = () => showStudy(ch.subj);
  document.getElementById("practice").onclick = () => startChapterQuiz(chId);
  app.querySelectorAll(".point-card").forEach(el => el.onclick = () => {
    const i = el.dataset.i;
    state.points[chId] = state.points[chId] || {};
    if (state.points[chId][i]) delete state.points[chId][i];
    else { state.points[chId][i] = 1; beep([880], 0.08); }
    save();
    showChapter(chId);
    window.scrollTo(0, el.offsetTop - 120);
  });
}

/* ---------- quiz engine ---------- */
let quiz = null;

function startQuiz(subj, levelIdx) {
  const qs = levelsOf(subj)[levelIdx];
  quiz = { subj, levelIdx, mode: "level", queue: qs.slice(), retry: [], idx: 0,
    total: qs.length, gotPieces: 0, firstWrong: 0, answered: {}, inRetry: false, streak: 0 };
  renderQuestion();
}

function startChapterQuiz(chId) {
  const ch = CHAPTERS[chId];
  quiz = { mode: "chapter", chId, subj: ch.subj, queue: ch.questions.slice(), retry: [], idx: 0,
    total: ch.questions.length, gotPieces: 0, firstWrong: 0, answered: {}, inRetry: false, streak: 0 };
  renderQuestion();
}

function startReview(qids) {
  quiz = { mode: "review", queue: qids.map(id => QINDEX[id]).filter(Boolean), retry: [], idx: 0,
    total: qids.length, gotPieces: 0, firstWrong: 0, answered: {}, inRetry: false, fixed: 0, streak: 0 };
  if (!quiz.queue.length) return showWrongBook();
  renderQuestion();
}

function startDaily() {
  const today = todayStr();
  if (state.daily.last === today) { showDailyDone(); return; }
  const seed = parseInt(today.replace(/-/g, ""), 10) % 2147483647;
  const rnd = mulberry(seed);
  const pool = Object.values(QINDEX);
  const chosen = [];
  const used = new Set();
  while (chosen.length < 10 && used.size < pool.length) {
    const i = Math.floor(rnd() * pool.length);
    if (used.has(i)) continue;
    used.add(i);
    if (pool[i].src === "exam" && pool[i].figures && pool[i].figures.length > 1) continue;
    chosen.push(pool[i]);
  }
  quiz = { mode: "daily", queue: chosen, retry: [], idx: 0, total: chosen.length,
    gotPieces: 0, firstWrong: 0, answered: {}, inRetry: false, streak: 0, dailyCorrect: 0 };
  renderQuestion();
}

function currentQ() { return quiz.queue[quiz.idx]; }

function renderQuestion() {
  const q = currentQ();
  const dots = (quiz.mode === "level" || quiz.mode === "chapter" || quiz.mode === "daily")
    ? quiz.queue.map((qq, i) => {
        const st = quiz.answered[qq.id];
        return `<span class="qdot ${i === quiz.idx ? "on" : st === "ok" ? "ok" : st === "ng" ? "ng" : ""}"></span>`;
      }).join("")
    : `<span style="font-size:13px;color:#a06b84">錯題複習 ${quiz.idx + 1} / ${quiz.queue.length}</span>`;

  let mini = "";
  if (quiz.mode === "level") {
    const [c] = GRID[quiz.total] || [3, 3];
    let tiles = "";
    for (let i = 0; i < quiz.total; i++) tiles += `<i class="${i < quiz.gotPieces ? "got" : ""} ${i === quiz.gotPieces - 1 ? "pop" : ""}"></i>`;
    mini = `<div class="mini-puzzle" style="grid-template-columns:repeat(${c},1fr)">${tiles}</div>`;
  } else if (quiz.streak >= 2) {
    mini = `<div class="combo-chip">🔥${quiz.streak}</div>`;
  }
  if (quiz.mode === "level" && quiz.streak >= 2) {
    mini = `<div class="combo-chip">🔥${quiz.streak}</div>` + mini;
  }

  const isStudy = q.src === "study";
  const meta = isStudy
    ? `<span class="qtag">${SUBJ_NAME[q.subj]}</span><span class="qtag">${esc(CHAPTERS[q.chId].title)}</span>`
    : `<span class="qtag">${SUBJ_NAME[q.subj]}</span><span class="qtag">${q.year} 年會考 第 ${q.no} 題</span>`;
  const figs = (q.figures || []).map(f => `<img src="figures/${f}" alt="題目附圖" loading="lazy">`).join("");
  const group = q.group ? `<details class="qgroup" open><summary>📖 題組文章</summary>${esc(q.group)}</details>` : "";
  const notes = (q.notes || []).length ? `<div class="qnotes">${q.notes.map(n => "📎 " + esc(n)).join("<br>")}</div>` : "";
  const opts = ["A", "B", "C", "D"].map(k =>
    `<button class="opt" data-k="${k}"><b>(${k})</b><span>${esc(q.options[k])}</span></button>`).join("");

  h(`<div class="screen">
    <div class="quiz-head">
      <button class="btn-back" id="back">‹</button>
      <div class="quiz-progress">${dots}</div>
      ${mini}
    </div>
    <div class="qcard">
      <div class="qmeta">${meta}${quiz.inRetry ? '<span class="qtag" style="background:#fdeaea;color:#c0392b">再挑戰</span>' : ""}</div>
      ${group}
      <div class="qstem">${esc(q.stem)}</div>
      <div class="qfigs">${figs}</div>
      ${notes}
      <div class="opts">${opts}</div>
      <div class="feedback" id="fb"></div>
      <div id="explain"></div>
      <div id="next"></div>
    </div>
  </div>`);

  document.getElementById("back").onclick = () => {
    if (quiz.mode === "level") showLevels(quiz.subj);
    else if (quiz.mode === "chapter") showChapter(quiz.chId);
    else if (quiz.mode === "daily") showHome();
    else showWrongBook();
  };
  app.querySelectorAll(".opt").forEach(btn => btn.onclick = () => answer(btn.dataset.k));
}

function answer(k) {
  const q = currentQ();
  const ok = k === q.answer;
  app.querySelectorAll(".opt").forEach(btn => {
    btn.disabled = true;
    if (btn.dataset.k === q.answer) btn.classList.add("correct");
    else if (btn.dataset.k === k) btn.classList.add(ok ? "correct" : "wrong");
    else btn.classList.add("dim");
  });
  const fb = document.getElementById("fb");
  const firstTry = !quiz.inRetry && !(q.id in quiz.answered);

  if (ok) {
    quiz.streak++;
    state.xp = (state.xp || 0) + (firstTry ? 2 : 1);
    buzz(30);
    if (quiz.streak >= 3) { sndCombo(); confettiBurst(10 + quiz.streak * 2); }
    else { sndOk(); confettiBurst(); }
  } else {
    quiz.streak = 0;
    sndBad(); buzz([60, 40, 60]);
  }

  if (quiz.mode === "review") {
    if (ok) {
      delete state.wrong[q.id];
      quiz.fixed++;
      fb.textContent = "練會了！這題從錯題本消失囉 🎉";
      fb.className = "feedback ok";
    } else {
      state.wrong[q.id] = { t: Date.now(), n: ((state.wrong[q.id] || {}).n || 0) + 1 };
      fb.textContent = `還是錯了，正確答案是 (${q.answer})，記起來！`;
      fb.className = "feedback ng";
    }
  } else {
    if (firstTry) {
      quiz.answered[q.id] = ok ? "ok" : "ng";
      if (ok && quiz.mode === "daily") quiz.dailyCorrect++;
      if (!ok) {
        quiz.firstWrong++;
        state.wrong[q.id] = { t: Date.now(), n: ((state.wrong[q.id] || {}).n || 0) + 1 };
      }
    }
    if (ok) {
      quiz.gotPieces++;
      const cheers = quiz.streak >= 3
        ? [`連對 ${quiz.streak} 題！超級厲害 🔥`, `${quiz.streak} 連勝！美樂蒂跳起來了 🎀🔥`]
        : ["答對了！🧩", "太棒了！🎀", "好厲害！💗", "美樂蒂為你歡呼 ✨"];
      fb.textContent = pick(cheers);
      fb.className = "feedback ok";
    } else {
      if (quiz.mode !== "daily") quiz.retry.push(q);
      fb.textContent = `答錯了，正確答案是 (${q.answer})${quiz.mode !== "daily" ? "，等一下再挑戰一次！" : ""}`;
      fb.className = "feedback ng";
    }
  }
  save();

  if (q.explain) {
    document.getElementById("explain").innerHTML = `<div class="explain-box">💡 ${esc(q.explain)}</div>`;
  }

  const btn = document.createElement("button");
  btn.className = "btn-primary";
  btn.textContent = nextLabel();
  btn.onclick = goNext;
  document.getElementById("next").appendChild(btn);
  btn.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function nextLabel() {
  if (quiz.idx + 1 < quiz.queue.length) return "下一題 ➜";
  if ((quiz.mode === "level" || quiz.mode === "chapter") && quiz.retry.length) return `再挑戰答錯的 ${quiz.retry.length} 題 ➜`;
  if (quiz.mode === "level") return "看拼圖成果 🧩";
  if (quiz.mode === "chapter") return "看成績 🏅";
  if (quiz.mode === "daily") return "完成今日挑戰 🌞";
  return "完成複習 🎉";
}

function goNext() {
  if (quiz.idx + 1 < quiz.queue.length) { quiz.idx++; renderQuestion(); return; }
  if ((quiz.mode === "level" || quiz.mode === "chapter") && quiz.retry.length) {
    quiz.queue = quiz.retry; quiz.retry = []; quiz.idx = 0; quiz.inRetry = true;
    renderQuestion(); return;
  }
  if (quiz.mode === "level") showLevelResult();
  else if (quiz.mode === "chapter") showChapterResult();
  else if (quiz.mode === "daily") showDailyResult();
  else showReviewResult();
}

function starsOf() { return quiz.firstWrong === 0 ? 3 : quiz.firstWrong <= 2 ? 2 : 1; }

function showLevelResult() {
  const stars = starsOf();
  const key = `${quiz.subj}-${quiz.levelIdx}`;
  const prev = state.levels[key] || {};
  state.levels[key] = { done: true, stars: Math.max(prev.stars || 0, stars) };
  save();
  sndWin();

  const theme = THEMES[quiz.levelIdx];
  const [c, r] = GRID[quiz.total] || [3, 3];
  let tiles = "";
  for (let i = 0; i < quiz.total; i++) tiles += `<i>🧩</i>`;
  const isLast = quiz.levelIdx === 9;
  h(`<div class="screen">
    <div class="result-title">第 ${quiz.levelIdx + 1} 關完成！</div>
    <div class="result-stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
    <div class="puzzle-wrap">
      ${puzzleArtHTML(quiz.subj, quiz.levelIdx)}
      <div class="puzzle-cover" style="grid-template-columns:repeat(${c},1fr);grid-template-rows:repeat(${r},1fr)">${tiles}</div>
    </div>
    <div class="result-note">${photoFor(quiz.subj, quiz.levelIdx) ? "拼圖完成！" : `「${theme.name}」美樂蒂拼好了！`}<br>${quiz.firstWrong === 0 ? "全部一次答對，完美！" : `有 ${quiz.firstWrong} 題答錯，已收進錯題本`}</div>
    ${isLast ? "" : `<button class="btn-primary" id="nextlv">下一關 ➜</button>`}
    <button class="btn-ghost" id="backlv">回關卡地圖</button>
  </div>`);
  const covers = app.querySelectorAll(".puzzle-cover i");
  covers.forEach((el, i) => setTimeout(() => el.classList.add("open"), 350 + i * 240));
  setTimeout(() => confettiBurst(24), 350 + covers.length * 240);
  const subj = quiz.subj, li = quiz.levelIdx;
  const nl = document.getElementById("nextlv");
  if (nl) nl.onclick = () => startQuiz(subj, li + 1);
  document.getElementById("backlv").onclick = () => showLevels(subj);
}

function showChapterResult() {
  const stars = starsOf();
  const prev = state.chapters[quiz.chId] || {};
  state.chapters[quiz.chId] = { done: true, stars: Math.max(prev.stars || 0, stars) };
  save();
  sndWin(); confettiBurst(20);
  const ch = CHAPTERS[quiz.chId];
  h(`<div class="screen">
    <div class="result-title">單元通過！</div>
    <div class="result-stars">🏅 ${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
    <div class="stamp">${STUDY[ch.subj].emoji}</div>
    <div class="result-note">《${esc(ch.title)}》練習完成！<br>${quiz.firstWrong === 0 ? "一次全對，這單元穩了 💪" : `答錯 ${quiz.firstWrong} 題已收進錯題本，重點再看一次吧`}</div>
    <button class="btn-primary" id="backch">回重點頁</button>
    <button class="btn-ghost" id="backsub">回單元列表</button>
  </div>`);
  document.getElementById("backch").onclick = () => showChapter(quiz.chId);
  document.getElementById("backsub").onclick = () => showStudy(ch.subj);
}

function showDailyResult() {
  const today = todayStr();
  const yesterday = (() => { const d = new Date(); d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  if (state.daily.last !== today) {
    state.daily.streak = state.daily.last === yesterday ? (state.daily.streak || 0) + 1 : 1;
    state.daily.last = today;
    save();
  }
  sndWin(); confettiBurst(24);
  h(`<div class="screen">
    <div class="result-title">今日挑戰完成！</div>
    <div class="result-stars">🌞</div>
    <div class="stamp">🔥 ${state.daily.streak}</div>
    <div class="result-note">答對 ${quiz.dailyCorrect} / ${quiz.total} 題<br>已連續挑戰 ${state.daily.streak} 天，明天也要來喔！</div>
    <button class="btn-primary" id="home">回首頁</button>
  </div>`);
  document.getElementById("home").onclick = showHome;
}

function showDailyDone() {
  h(`<div class="screen">
    <div class="result-title">今天已經挑戰過囉</div>
    <div class="result-stars">✅</div>
    <div class="result-note">連續 ${state.daily.streak} 天 🔥<br>明天再來拿新的 10 題！</div>
    <button class="btn-primary" id="home">回首頁</button>
  </div>`);
  document.getElementById("home").onclick = showHome;
}

function showReviewResult() {
  const left = Object.keys(state.wrong).length;
  h(`<div class="screen">
    <div class="result-title">複習完成！</div>
    <div class="result-stars">💗</div>
    <div class="result-note">這次練會了 ${quiz.fixed} 題${left ? `，錯題本還剩 ${left} 題，繼續加油！` : "，錯題本清空了，超強！🎉"}</div>
    <button class="btn-primary" id="backwb">回錯題本</button>
    <button class="btn-ghost" id="home">回首頁</button>
  </div>`);
  sndWin(); confettiBurst();
  document.getElementById("backwb").onclick = showWrongBook;
  document.getElementById("home").onclick = showHome;
}

/* ---------- gallery ---------- */
function showGallery() {
  const cells = SUBJECTS.map(s => {
    const items = [];
    for (let i = 0; i < 10; i++) {
      const rec = levelRec(s.key, i);
      items.push(`<div class="gallery-cell">${rec && rec.done ? puzzleArtHTML(s.key, i) : `<div class="gallery-locked">？</div>`}</div>`);
    }
    return `<div class="section-title">${s.emoji} ${s.name}</div><div class="gallery-grid">${items.join("")}</div>`;
  }).join("");
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">🖼️ 美樂蒂圖鑑</div>
      <div class="topbar-note">通關就能收集，全部集滿 30 張！</div></div>
    </div>
    ${cells}
  </div>`);
  document.getElementById("back").onclick = showHome;
}

/* ---------- wrong book ---------- */
function showWrongBook() {
  const ids = Object.keys(state.wrong).sort((a, b) => state.wrong[b].t - state.wrong[a].t);
  const items = ids.map(id => {
    const q = QINDEX[id];
    if (!q) return "";
    const srcTag = q.src === "study"
      ? `<span class="qtag">${esc(CHAPTERS[q.chId].title)}</span>`
      : `<span class="qtag">${q.year} 年 第 ${q.no} 題</span>`;
    return `<div class="wrong-item">
      <div class="wrong-meta">
        <span class="qtag">${SUBJ_NAME[q.subj]}</span>${srcTag}
        ${state.wrong[id].n > 1 ? `<span class="qtag" style="background:#fdeaea;color:#c0392b">錯 ${state.wrong[id].n} 次</span>` : ""}
      </div>
      <div class="wrong-stem">${esc(q.stem.length > 64 ? q.stem.slice(0, 64) + "…" : q.stem)}</div>
    </div>`;
  }).join("");
  h(`<div class="screen">
    <div class="topbar">
      <button class="btn-back" id="back">‹</button>
      <div><div class="topbar-title">📖 錯題本</div>
      <div class="topbar-note">${ids.length ? `共 ${ids.length} 題，答對就會從這裡消失` : "目前沒有錯題"}</div></div>
    </div>
    ${ids.length ? `<button class="btn-primary" id="practice">開始複習 (${ids.length} 題) ➜</button>` : ""}
    ${items || `<div class="empty-note">錯題本空空的 🎀<br>去闖關吧！</div>`}
  </div>`);
  document.getElementById("back").onclick = showHome;
  const p = document.getElementById("practice");
  if (p) p.onclick = () => startReview(ids);
}

showHome();
