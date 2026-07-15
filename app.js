/* 美樂蒂闖關 · 會考社會科 */
"use strict";

const SUBJECTS = [
  { key: "geo",  name: "地理", emoji: "🌏" },
  { key: "hist", name: "歷史", emoji: "📜" },
  { key: "civ",  name: "公民", emoji: "⚖️" },
];
const SUBJ_NAME = Object.fromEntries(SUBJECTS.map(s => [s.key, s.name]));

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

/* ---------- state ---------- */
const SKEY = "melodyquiz-v1";
let state = { levels: {}, wrong: {} };
try { state = Object.assign(state, JSON.parse(localStorage.getItem(SKEY) || "{}")); } catch (e) {}
function save() { localStorage.setItem(SKEY, JSON.stringify(state)); }

/* ---------- data ---------- */
const QINDEX = {};
for (const s of SUBJECTS) for (const q of BANK[s.key]) { q.subj = s.key; QINDEX[q.id] = q; }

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
  <ellipse cx="160" cy="296" rx="130" ry="20" fill="#ffffff" opacity="0.55"/>
  <!-- ears -->
  <g stroke="#d94f8c" stroke-width="3">
    <ellipse cx="112" cy="86" rx="26" ry="54" fill="${t.hood}" transform="rotate(-24 112 86)"/>
    <ellipse cx="208" cy="86" rx="26" ry="54" fill="${t.hood}" transform="rotate(24 208 86)"/>
  </g>
  <!-- body -->
  <path d="M118 216 Q160 196 202 216 L216 274 Q160 292 104 274 Z" fill="#fff" stroke="#d94f8c" stroke-width="3"/>
  <path d="M126 224 Q160 208 194 224 L200 252 Q160 264 120 252 Z" fill="${t.hood}" opacity="0.5"/>
  <!-- arms -->
  <ellipse cx="112" cy="238" rx="15" ry="22" fill="#fff" stroke="#d94f8c" stroke-width="3" transform="rotate(18 112 238)"/>
  <ellipse cx="208" cy="238" rx="15" ry="22" fill="#fff" stroke="#d94f8c" stroke-width="3" transform="rotate(-18 208 238)"/>
  <!-- hood -->
  <circle cx="160" cy="152" r="64" fill="${t.hood}" stroke="#d94f8c" stroke-width="3"/>
  <!-- face -->
  <ellipse cx="160" cy="160" rx="47" ry="42" fill="#fff"/>
  <!-- eyes / nose / mouth / blush -->
  <ellipse cx="141" cy="158" rx="4.6" ry="6.4" fill="#3a2733"/>
  <ellipse cx="179" cy="158" rx="4.6" ry="6.4" fill="#3a2733"/>
  <circle cx="142.6" cy="155.6" r="1.5" fill="#fff"/>
  <circle cx="180.6" cy="155.6" r="1.5" fill="#fff"/>
  <ellipse cx="160" cy="171" rx="4.6" ry="3.4" fill="#f7c948"/>
  <path d="M153 179 Q160 185 167 179" fill="none" stroke="#3a2733" stroke-width="2.4" stroke-linecap="round"/>
  <circle cx="128" cy="172" r="6.5" fill="#ffb0c8" opacity="0.75"/>
  <circle cx="192" cy="172" r="6.5" fill="#ffb0c8" opacity="0.75"/>
  <!-- flower on left ear -->
  <g>
    ${[0,72,144,216,288].map(a => `<circle cx="${(104 + 11 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(58 + 11 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="7" fill="#ff5f8f" stroke="#d94f8c" stroke-width="1.5"/>`).join("")}
    <circle cx="104" cy="58" r="6" fill="#ffd23e" stroke="#d9a13c" stroke-width="1.5"/>
  </g>
  <!-- bow under chin -->
  <g stroke="#d94f8c" stroke-width="2">
    <path d="M160 205 L142 195 Q136 205 142 214 Z" fill="#ff5f8f"/>
    <path d="M160 205 L178 195 Q184 205 178 214 Z" fill="#ff5f8f"/>
    <circle cx="160" cy="205" r="5.5" fill="#ff7ba6"/>
  </g>
  <text x="160" y="311" font-size="13" text-anchor="middle" fill="#c94277" font-weight="bold">${t.name}</text>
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

function confettiBurst() {
  const icons = ["🎀", "💗", "⭐", "🌸", "✨"];
  for (let i = 0; i < 14; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    el.textContent = icons[Math.floor(Math.random() * icons.length)];
    el.style.left = Math.random() * 100 + "vw";
    el.style.animationDuration = (0.9 + Math.random() * 1.2) + "s";
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }
}

/* ---------- screens ---------- */
function showHome() {
  const wrongN = Object.keys(state.wrong).length;
  let doneN = 0;
  for (const s of SUBJECTS) for (let i = 0; i < 10; i++) if ((levelRec(s.key, i) || {}).done) doneN++;
  const cards = SUBJECTS.map(s => {
    let done = 0;
    for (let i = 0; i < 10; i++) if ((levelRec(s.key, i) || {}).done) done++;
    return `<div class="subject-card" data-subj="${s.key}">
      <div class="subject-emoji">${s.emoji}</div>
      <div class="subject-info">
        <div class="subject-name">${s.name}</div>
        <div class="subject-progress">完成 ${done} / 10 關 · 共 ${BANK[s.key].length} 題</div>
        <div class="bar"><i style="width:${done * 10}%"></i></div>
      </div>
      <div class="subject-arrow">›</div>
    </div>`;
  }).join("");
  h(`<div class="screen">
    <div class="home-head">
      <div class="mascot">${melodySVG(THEMES[6], 99).replace('viewBox="0 0 320 320"', 'viewBox="20 10 280 290"')}</div>
      <div class="home-title">美樂蒂闖關大冒險</div>
      <div class="home-sub">會考社會科 · 111–115 年歷屆試題</div>
    </div>
    ${cards}
    <div class="subject-card wrongbook-card" data-wrong="1">
      <div class="subject-emoji">📖</div>
      <div class="subject-info">
        <div class="subject-name">錯題本 ${wrongN ? `<span class="badge">${wrongN}</span>` : ""}</div>
        <div class="subject-progress">${wrongN ? "把答錯的題目再練一次，練會就消失囉" : "目前沒有錯題，太棒了！"}</div>
      </div>
      <div class="subject-arrow">›</div>
    </div>
    <div class="home-stats">已通過 ${doneN} / 30 關 ${doneN >= 30 ? "🎉 全部破關！" : ""}</div>
  </div>`);
  app.querySelectorAll("[data-subj]").forEach(el => el.onclick = () => showLevels(el.dataset.subj));
  const wb = app.querySelector("[data-wrong]");
  if (wb) wb.onclick = showWrongBook;
}

function showLevels(subj) {
  const lv = levelsOf(subj);
  const cells = lv.map((qs, i) => {
    const rec = levelRec(subj, i), unlocked = levelUnlocked(subj, i);
    const thumb = rec && rec.done
      ? melodySVG(THEMES[i], i + 1)
      : `<span>${unlocked ? "🧩" : "🔒"}</span>`;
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
      <div class="topbar-note">答對題目收集拼圖，拼出美樂蒂！</div></div>
    </div>
    <div class="level-grid">${cells}</div>
  </div>`);
  document.getElementById("back").onclick = showHome;
  app.querySelectorAll(".level-cell").forEach(el => {
    const i = +el.dataset.i;
    if (levelUnlocked(subj, i)) el.onclick = () => startQuiz(subj, i);
  });
}

/* ---------- quiz ---------- */
let quiz = null;

function startQuiz(subj, levelIdx) {
  const qs = levelsOf(subj)[levelIdx];
  quiz = {
    subj, levelIdx, mode: "level",
    queue: qs.slice(), retry: [], idx: 0,
    total: qs.length, gotPieces: 0, firstWrong: 0,
    answered: {},           // id -> "ok" | "ng" (first try)
    inRetry: false,
  };
  renderQuestion();
}

function startReview(qids) {
  quiz = {
    mode: "review",
    queue: qids.map(id => QINDEX[id]).filter(Boolean),
    retry: [], idx: 0, total: qids.length,
    gotPieces: 0, firstWrong: 0, answered: {}, inRetry: false, fixed: 0,
  };
  if (!quiz.queue.length) return showWrongBook();
  renderQuestion();
}

function currentQ() { return quiz.queue[quiz.idx]; }

function renderQuestion() {
  const q = currentQ();
  const theme = quiz.mode === "level" ? THEMES[quiz.levelIdx] : THEMES[6];
  const dots = quiz.mode === "level"
    ? quiz.queue.map((qq, i) => {
        const st = quiz.answered[qq.id];
        return `<span class="qdot ${i === quiz.idx ? "on" : st === "ok" ? "ok" : st === "ng" ? "ng" : ""}"></span>`;
      }).join("")
    : `<span style="font-size:13px;color:#a06b84">錯題複習 ${quiz.idx + 1} / ${quiz.queue.length}</span>`;

  let mini = "";
  if (quiz.mode === "level") {
    const [c, r] = GRID[quiz.total] || [3, 3];
    let tiles = "";
    for (let i = 0; i < quiz.total; i++) tiles += `<i class="${i < quiz.gotPieces ? "got" : ""}"></i>`;
    mini = `<div class="mini-puzzle" style="grid-template-columns:repeat(${c},1fr)">${tiles}</div>`;
  }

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
      <div class="qmeta">
        <span class="qtag">${SUBJ_NAME[q.subj]}</span>
        <span class="qtag">${q.year} 年會考 第 ${q.no} 題</span>
        ${quiz.inRetry ? '<span class="qtag" style="background:#fdeaea;color:#c0392b">再挑戰</span>' : ""}
      </div>
      ${group}
      <div class="qstem">${esc(q.stem)}</div>
      <div class="qfigs">${figs}</div>
      ${notes}
      <div class="opts">${opts}</div>
      <div class="feedback" id="fb"></div>
      <div id="next"></div>
    </div>
  </div>`);

  document.getElementById("back").onclick = () => {
    if (quiz.mode === "level") showLevels(quiz.subj); else showWrongBook();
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

  if (quiz.mode === "level") {
    if (!quiz.inRetry && !(q.id in quiz.answered)) {
      quiz.answered[q.id] = ok ? "ok" : "ng";
      if (!ok) {
        quiz.firstWrong++;
        state.wrong[q.id] = { t: Date.now(), n: ((state.wrong[q.id] || {}).n || 0) + 1 };
        save();
      }
    }
    if (ok) {
      quiz.gotPieces++;
      confettiBurst();
      fb.textContent = pick(["答對了！拿到一塊拼圖 🧩", "太棒了！🎀", "好厲害！💗", "美樂蒂為你歡呼 ✨"]);
      fb.className = "feedback ok";
    } else {
      quiz.retry.push(q);
      fb.textContent = `答錯了，正確答案是 (${q.answer})，等一下再挑戰一次！`;
      fb.className = "feedback ng";
    }
  } else { // review
    if (ok) {
      confettiBurst();
      delete state.wrong[q.id];
      quiz.fixed++;
      save();
      fb.textContent = "練會了！這題從錯題本消失囉 🎉";
      fb.className = "feedback ok";
    } else {
      state.wrong[q.id] = { t: Date.now(), n: ((state.wrong[q.id] || {}).n || 0) + 1 };
      save();
      fb.textContent = `還是錯了，正確答案是 (${q.answer})，記起來！`;
      fb.className = "feedback ng";
    }
  }

  const nextWrap = document.getElementById("next");
  const btn = document.createElement("button");
  btn.className = "btn-primary";
  btn.textContent = nextLabel();
  btn.onclick = goNext;
  nextWrap.appendChild(btn);
  btn.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function nextLabel() {
  if (quiz.idx + 1 < quiz.queue.length) return "下一題 ➜";
  if (quiz.mode === "level" && quiz.retry.length) return `再挑戰答錯的 ${quiz.retry.length} 題 ➜`;
  return quiz.mode === "level" ? "看拼圖成果 🧩" : "完成複習 🎉";
}

function goNext() {
  if (quiz.idx + 1 < quiz.queue.length) {
    quiz.idx++;
    renderQuestion();
    return;
  }
  if (quiz.mode === "level" && quiz.retry.length) {
    quiz.queue = quiz.retry;
    quiz.retry = [];
    quiz.idx = 0;
    quiz.inRetry = true;
    renderQuestion();
    return;
  }
  if (quiz.mode === "level") showLevelResult();
  else showReviewResult();
}

function showLevelResult() {
  const stars = quiz.firstWrong === 0 ? 3 : quiz.firstWrong <= 2 ? 2 : 1;
  const key = `${quiz.subj}-${quiz.levelIdx}`;
  const prev = state.levels[key] || {};
  state.levels[key] = { done: true, stars: Math.max(prev.stars || 0, stars) };
  save();

  const theme = THEMES[quiz.levelIdx];
  const [c, r] = GRID[quiz.total] || [3, 3];
  let tiles = "";
  for (let i = 0; i < quiz.total; i++) tiles += `<i>🧩</i>`;
  const isLast = quiz.levelIdx === 9;
  h(`<div class="screen">
    <div class="result-title">第 ${quiz.levelIdx + 1} 關完成！</div>
    <div class="result-stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
    <div class="puzzle-wrap">
      ${melodySVG(theme, quiz.levelIdx + 1)}
      <div class="puzzle-cover" style="grid-template-columns:repeat(${c},1fr);grid-template-rows:repeat(${r},1fr)">${tiles}</div>
    </div>
    <div class="result-note">「${theme.name}」美樂蒂拼好了！<br>${quiz.firstWrong === 0 ? "全部一次答對，完美！" : `有 ${quiz.firstWrong} 題答錯，已收進錯題本`}</div>
    ${isLast ? "" : `<button class="btn-primary" id="nextlv">下一關 ➜</button>`}
    <button class="btn-ghost" id="backlv">回關卡地圖</button>
  </div>`);

  const covers = app.querySelectorAll(".puzzle-cover i");
  covers.forEach((el, i) => setTimeout(() => el.classList.add("open"), 350 + i * 240));
  setTimeout(confettiBurst, 350 + covers.length * 240);

  const subj = quiz.subj, li = quiz.levelIdx;
  const nl = document.getElementById("nextlv");
  if (nl) nl.onclick = () => startQuiz(subj, li + 1);
  document.getElementById("backlv").onclick = () => showLevels(subj);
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
  confettiBurst();
  document.getElementById("backwb").onclick = showWrongBook;
  document.getElementById("home").onclick = showHome;
}

/* ---------- wrong book ---------- */
function showWrongBook() {
  const ids = Object.keys(state.wrong).sort((a, b) => state.wrong[b].t - state.wrong[a].t);
  const items = ids.map(id => {
    const q = QINDEX[id];
    if (!q) return "";
    return `<div class="wrong-item">
      <div class="wrong-meta">
        <span class="qtag">${SUBJ_NAME[q.subj]}</span>
        <span class="qtag">${q.year} 年 第 ${q.no} 題</span>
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
