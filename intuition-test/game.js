"use strict";
// Gold Card Practice for the web: a copy of the Intuition Games app's practice game
// (same board, timings, shuffle, flips, sounds and messages). Stats stay in this browser.
(() => {
  // ---------- Settings (same as the app) ----------
  const ROUNDS = 2, SWAPS_PER_ROUND = 4, SWAP_MS = 85, WIN_PAUSE_MS = 2000;
  const W = 120, H = 170, GAP = 20;
  const SLOTS = [{ x: 0, y: 0 }, { x: W + GAP, y: 0 }, { x: 0, y: H + GAP }, { x: W + GAP, y: H + GAP }];
  const CENTER = { x: (W + GAP) / 2, y: (H + GAP) / 2 };
  const EASE = "cubic-bezier(0.455,0.03,0.515,0.955)";   // ease in-out quad, like the app
  const STATS_KEY = "magisym-gold-practice";
  const SFX_VOLUME = 0.098;   // the app's sound level

  const root = document.getElementById("gc");
  if (!root) return;
  const board = root.querySelector(".gc-board");
  const msgEl = root.querySelector(".gc-message");
  const footer = root.querySelector(".gc-footer");
  const playBtn = root.querySelector(".gc-play");
  const resetBtn = root.querySelector(".gc-reset");
  const flash = document.querySelector(".gc-flash");
  const pop = document.querySelector(".gc-pop");
  const statEls = {};
  root.querySelectorAll("[data-stat]").forEach(el => { statEls[el.dataset.stat] = el; });

  // ---------- Sound ----------
  let ctx = null;
  const buffers = {};
  const SOUNDS = { flip: ["flip1", "flip2", "flip3"], shuffle: ["shuffle1", "shuffle2", "shuffle3"], goldFound: ["gold-found"], tap: ["tap"] };
  const shufflePlaying = [];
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
    const files = SOUNDS[name];
    const buf = buffers[files[Math.floor(Math.random() * files.length)]];
    if (!buf) return;
    try {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      gain.gain.value = SFX_VOLUME;
      src.buffer = buf; src.connect(gain).connect(ctx.destination); src.start();
      if (name === "shuffle") { shufflePlaying.push(src); src.onended = () => shufflePlaying.splice(shufflePlaying.indexOf(src), 1); }
    } catch (e) { /* never let a sound break the game */ }
  }
  ["pointerdown", "keydown"].forEach(ev => window.addEventListener(ev, unlockAudio, { passive: true }));

  // ---------- Stats (saved in this browser) ----------
  const ZERO = { wins: 0, plays: 0, streak: 0, best: 0 };
  let stats = { ...ZERO };
  try { stats = { ...ZERO, ...JSON.parse(localStorage.getItem(STATS_KEY) || "{}") }; } catch (e) { /* private mode */ }
  const saveStats = s => { stats = s; try { localStorage.setItem(STATS_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } renderStats(); };
  function renderStats() {
    statEls.wins.textContent = stats.wins;
    statEls.plays.textContent = stats.plays;
    statEls.pct.textContent = (stats.plays ? Math.round(stats.wins / stats.plays * 100) : 0) + "%";
    statEls.streak.textContent = stats.streak;
    statEls.best.textContent = stats.best;
  }

  // ---------- Cards ----------
  const cards = [0, 1, 2, 3].map(i => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "gc-card";
    el.setAttribute("aria-label", "Card");
    el.innerHTML = '<span class="gc-face gc-plain"></span>' +
      '<span class="gc-face gc-gold"><span class="gc-shine"></span><span class="gc-star">★</span></span>' +
      '<span class="gc-face gc-back">?</span>';
    board.appendChild(el);
    el.addEventListener("click", () => pick(i));
    return { el, x: SLOTS[i].x, y: SLOTS[i].y, sx: 1, up: false };
  });
  const place = (c, ms, ease) => {
    c.el.style.transition = ms ? "transform " + ms + "ms " + (ease || EASE) : "none";
    c.el.style.transform = "translate(" + c.x + "px," + c.y + "px) scaleX(" + c.sx + ")";
  };
  cards.forEach(c => place(c, 0));

  let gold = 0, phase = "busy", picked = null, settled = true;
  let slotOf = [0, 1, 2, 3];
  let timers = [];
  const later = (fn, ms) => { timers.push(setTimeout(fn, ms)); };
  const wait = ms => new Promise(ok => later(ok, ms));
  const cancelTimers = () => { timers.forEach(clearTimeout); timers = []; };

  function showFace(c, up) {
    c.up = up;
    const i = cards.indexOf(c);
    c.el.classList.toggle("is-up", up);
    c.el.classList.toggle("is-goldcard", i === gold);
  }
  // a flip squeezes the card to nothing, swaps the side, and opens it again (300 ms, like the app)
  async function flipCard(c, up) {
    if (c.up === up) return;
    c.sx = 0; place(c, 150, "ease-in");
    await wait(150);
    showFace(c, up);
    c.sx = 1; place(c, 150, "ease-out");
    await wait(150);
  }
  const flipAll = up => Promise.all(cards.map(c => flipCard(c, up)));
  async function moveAll(targets, ms) {
    cards.forEach((c, i) => { c.x = targets[i].x; c.y = targets[i].y; place(c, ms); });
    await wait(ms);
  }
  const shuffled = arr => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const randomCard = () => {
    if (window.crypto && crypto.getRandomValues) { const n = new Uint32Array(1); crypto.getRandomValues(n); return n[0] % 4; }
    return Math.floor(Math.random() * 4);
  };

  // ---------- Screen ----------
  function render() {
    msgEl.textContent =
      phase === "show" ? "Remember the gold card!" :
      phase === "pick" ? "Pick a card!" :
      phase === "result" ? (picked === gold ? "Gold! +1" : "Not this time!") : " ";
    cards.forEach((c, i) => {
      c.el.classList.toggle("is-picked", phase === "result" && i === picked);
      c.el.disabled = phase !== "pick";
      c.el.setAttribute("aria-label", phase === "pick" ? "Card " + (i + 1) : (c.up ? (i === gold ? "Gold card" : "Plain card") : "Face-down card"));
    });
    playBtn.hidden = !(phase === "result" && settled);
  }
  const setPhase = p => { phase = p; render(); };

  async function startRound() {
    picked = null;
    setPhase("busy");
    await flipAll(false);
    gold = randomCard();
    cards.forEach(c => c.el.classList.toggle("is-goldcard", cards.indexOf(c) === gold));
    await flipAll(true);
    setPhase("show");
    later(hideAndShuffle, 1500);
  }

  async function playAgain() {
    cancelTimers();
    playSfx("tap");
    settled = true;
    picked = null;
    setPhase("busy");
    await flipAll(false);
    gold = randomCard();
    cards.forEach(c => c.el.classList.toggle("is-goldcard", cards.indexOf(c) === gold));
    hideAndShuffle();
  }

  async function hideAndShuffle() {
    setPhase("busy");
    const deal = () => { const perm = shuffled([0, 1, 2, 3]); slotOf = perm; return perm.map(k => SLOTS[k]); };
    await flipAll(false);
    await wait(250);
    playSfx("shuffle");
    for (let r = 0; r < ROUNDS; r++) {
      for (let i = 0; i < SWAPS_PER_ROUND; i++) await moveAll(deal(), SWAP_MS);
      // stack every card on top of each other, then deal them out
      await moveAll(SLOTS.map(() => CENTER), 160);
      await wait(150);
      await moveAll(deal(), 180);
    }
    setPhase("pick");
  }

  function celebrate() {
    // two gold flashes and the "You Got It!" pop
    flash.classList.remove("go"); pop.classList.remove("go");
    void flash.offsetWidth;
    flash.classList.add("go"); pop.classList.add("go");
  }

  async function pick(i) {
    if (phase !== "pick") return;
    picked = i;
    setPhase("busy");
    // like the app, where the server decides: each pick is a fresh 1-in-4 chance, not a tracking test
    gold = randomCard();
    cards.forEach((c, k) => c.el.classList.toggle("is-goldcard", k === gold));
    const won = i === gold;
    playSfx("flip");
    await flipCard(cards[i], true);
    const streak = won ? stats.streak + 1 : 0;
    saveStats({ wins: stats.wins + (won ? 1 : 0), plays: stats.plays + 1, streak, best: Math.max(stats.best, streak) });
    if (won) {
      playSfx("goldFound");
      celebrate();
      settled = false;
      later(() => { settled = true; render(); }, WIN_PAUSE_MS);
    }
    setPhase("result");
    later(() => flipAll(true), won ? 1200 : 500);   // then show all the cards
  }

  playBtn.addEventListener("click", playAgain);
  resetBtn.addEventListener("click", () => {
    if (window.confirm("Are you sure you want to reset stats?")) saveStats({ ...ZERO });
  });
  // the board scales down on narrow phones
  const fit = () => { const s = Math.min(1, (root.clientWidth - 16) / (2 * W + GAP)); board.style.setProperty("--fit", s); };
  window.addEventListener("resize", fit);
  fit();
  renderStats();
  render();
  startRound();
})();
