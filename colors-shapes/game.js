"use strict";
// Colors & Shapes for the web: the Intuition Games mini-game (same card, shapes, palette, flip and sounds)
// with a guess before each reveal. <div id="cs" data-mode="color|shape">. Stats last for this browser session.
(() => {
  const root = document.getElementById("cs");
  if (!root) return;
  const MODE = root.dataset.mode === "shape" ? "shape" : "color";

  // ---------- Shapes & colors (same as the app) ----------
  const SHAPES = ["Circle", "Square", "Triangle", "Moon", "Star", "Diamond"];
  const COLORS = {
    Red: "#e11d26", Orange: "#f97316", Yellow: "#ffee00", Green: "#16a34a", Blue: "#2563eb", Purple: "#7c3aed",
    Pink: "#ec4899", Black: "#111111", White: "#ffffff", Brown: "#8b5a2b",
  };
  const COLOR_NAMES = Object.keys(COLORS);
  const OUTLINE = "#334155";
  const STAR = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 46 : 19, a = -Math.PI / 2 + (i * Math.PI) / 5;
    return (50 + r * Math.cos(a)).toFixed(1) + "," + (53 + r * Math.sin(a)).toFixed(1);
  }).join(" ");
  const MOON = "M61.1,9.5 A42,42 0 1,0 86.4,70.9 A34,34 0 1,1 61.1,9.5 Z";
  function shapeSvg(shape, color, size) {
    const f = 'fill="' + color + '" stroke="' + OUTLINE + '" stroke-width="3" stroke-linejoin="round"';
    const body = {
      Circle: '<circle cx="50" cy="50" r="42" ' + f + "/>",
      Square: '<rect x="10" y="10" width="80" height="80" rx="4" ' + f + "/>",
      Triangle: '<polygon points="50,8 94,88 6,88" ' + f + "/>",
      Diamond: '<polygon points="50,4 88,50 50,96 12,50" ' + f + "/>",
      Star: '<polygon points="' + STAR + '" ' + f + "/>",
      Moon: '<path d="' + MOON + '" ' + f + "/>",
    }[shape];
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true">' + body + "</svg>";
  }

  const OPTIONS = MODE === "color" ? COLOR_NAMES : SHAPES;
  const ODDS = OPTIONS.length;   // 1 in 10 for colors, 1 in 6 for shapes
  const pctText = n => +(100 / n).toFixed(1) + "%";

  // ---------- Sound (the app's flip, tap and chime, at the app's level) ----------
  let ctx = null;
  const buffers = {};
  const SOUNDS = { flip: ["flip1", "flip2", "flip3"], tap: ["tap"], chime: ["chime"] };
  function unlockAudio() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    for (const files of Object.values(SOUNDS)) for (const f of files) {
      fetch("/intuition-test/sounds/" + f + ".m4a").then(r => r.arrayBuffer())
        .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)))
        .then(buf => { buffers[f] = buf; }).catch(() => {});
    }
  }
  function playSfx(name) {
    if (!ctx) return;
    const files = SOUNDS[name], buf = buffers[files[Math.floor(Math.random() * files.length)]];
    if (!buf) return;
    try {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      gain.gain.value = 0.098;
      src.buffer = buf; src.connect(gain).connect(ctx.destination); src.start();
    } catch (e) { /* never let a sound break the game */ }
  }
  ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, unlockAudio, { passive: true }));

  const randomIndex = n => {
    if (window.crypto && crypto.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }
    return Math.floor(Math.random() * n);
  };

  // ---------- Stats (this browser session) ----------
  const KEY = "magisym-cs-" + MODE;
  const ZERO = { plays: 0, wins: 0, streak: 0, best: 0 };
  let stats = { ...ZERO };
  try { stats = { ...ZERO, ...JSON.parse(sessionStorage.getItem(KEY) || "{}") }; } catch (e) { /* private mode */ }
  const $ = sel => root.querySelector(sel);
  const statEl = name => root.querySelector('[data-stat="' + name + '"]');
  function renderStats() {
    statEl("plays").textContent = stats.plays;
    statEl("wins").textContent = stats.wins;
    statEl("pct").textContent = stats.plays ? Math.round(stats.wins / stats.plays * 100) + "%" : "—";
    statEl("streak").textContent = stats.streak;
    statEl("best").textContent = stats.best;
  }
  const saveStats = s => { stats = s; try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } renderStats(); };
  $(".cs-baseline").textContent = "Random guessing scores about " + pctText(ODDS) + " (1 in " + ODDS + ")";

  // ---------- Card and choices ----------
  const cardEl = $(".cs-card"), frontEl = $(".cs-front"), msgEl = $(".cs-message"), answerEl = $(".cs-answer");
  const nextBtn = $(".cs-next"), revealBtn = $(".cs-reveal"), choicesEl = $(".cs-choices");
  const buttons = OPTIONS.map(name => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cs-choice";
    b.dataset.name = name;
    b.innerHTML = (MODE === "color"
      ? '<span class="cs-swatch" style="background:' + COLORS[name] + '"></span>'
      : shapeSvg(name, "#cbd5e1", 44)) + "<span>" + name + "</span>";
    b.addEventListener("click", () => guess(name));
    choicesEl.appendChild(b);
    return b;
  });

  let state = "ready";   // ready | busy | shown
  let card = null, chosen = null;
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  async function flipTo(up) {
    cardEl.classList.add("is-turning");
    await wait(225);
    cardEl.classList.toggle("is-up", up);
    cardEl.classList.remove("is-turning");
    await wait(225);
  }

  function render() {
    const right = card && (MODE === "color" ? card.color : card.shape);
    msgEl.textContent =
      state === "shown" ? (chosen === null ? "Practice reveal (not counted)" : chosen === right ? "✨ You felt it!" : "Not this time") :
      state === "busy" ? " " :
      MODE === "color" ? "Which color do you feel?" : "Which shape do you feel?";
    msgEl.classList.toggle("is-hit", state === "shown" && chosen !== null && chosen === right);
    answerEl.textContent = state === "shown" ? card.color + " " + card.shape : " ";
    buttons.forEach(b => {
      b.disabled = state !== "ready";
      b.classList.toggle("is-chosen", state !== "ready" && b.dataset.name === chosen);
      b.classList.toggle("is-right", state === "shown" && b.dataset.name === right);
    });
    nextBtn.hidden = state !== "shown";
    revealBtn.hidden = state !== "ready";
    cardEl.setAttribute("aria-label", state === "shown" ? card.color + " " + card.shape + ". Next card" : "Face-down card");
  }

  async function reveal(name) {
    if (state !== "ready") return;
    state = "busy";
    chosen = name;
    // a new random shape and color for every card
    card = { shape: SHAPES[randomIndex(SHAPES.length)], color: COLOR_NAMES[randomIndex(COLOR_NAMES.length)] };
    frontEl.innerHTML = shapeSvg(card.shape, COLORS[card.color], 200);
    render();
    if (name !== null) playSfx("tap");
    playSfx("flip");
    await flipTo(true);
    if (name !== null) {
      const won = name === (MODE === "color" ? card.color : card.shape);
      const streak = won ? stats.streak + 1 : 0;
      saveStats({ plays: stats.plays + 1, wins: stats.wins + (won ? 1 : 0), streak, best: Math.max(stats.best, streak) });
      if (won) { playSfx("chime"); cardEl.classList.remove("glow"); void cardEl.offsetWidth; cardEl.classList.add("glow"); }
    }
    state = "shown";
    render();
    nextBtn.focus({ preventScroll: true });
  }
  const guess = name => reveal(name);

  async function next() {
    if (state !== "shown") return;
    state = "busy";
    chosen = null;
    render();
    await flipTo(false);
    state = "ready";
    render();
  }

  cardEl.addEventListener("click", () => { if (state === "shown") next(); });
  nextBtn.addEventListener("click", next);
  revealBtn.addEventListener("click", () => reveal(null));
  $(".cs-reset").addEventListener("click", () => { if (window.confirm("Reset this session's stats?")) saveStats({ ...ZERO }); });

  // the "all shapes & colors" guide
  const guide = $(".cs-guide");
  guide.querySelector(".cs-guide-shapes").innerHTML = SHAPES.map(s => "<div>" + shapeSvg(s, "#cbd5e1", 56) + "<span>" + s + "</span></div>").join("");
  guide.querySelector(".cs-guide-colors").innerHTML = COLOR_NAMES.map(n => '<div><span class="cs-swatch big" style="background:' + COLORS[n] + '"></span><span>' + n + "</span></div>").join("");
  guide.querySelector(".cs-guide-odds").innerHTML = [["Color correct", COLOR_NAMES.length], ["Shape correct", SHAPES.length], ["Both correct", SHAPES.length * COLOR_NAMES.length]]
    .map(([l, n]) => "<div><span>" + l + "</span><b>1 in " + n + " · " + pctText(n) + "</b></div>").join("");
  $(".cs-guide-open").addEventListener("click", () => { guide.hidden = false; guide.querySelector(".cs-guide-close").focus(); });
  guide.querySelector(".cs-guide-close").addEventListener("click", () => { guide.hidden = true; });
  guide.addEventListener("click", e => { if (e.target === guide) guide.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") guide.hidden = true; });

  renderStats();
  render();
})();
