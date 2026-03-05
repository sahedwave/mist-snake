import {
  DIRECTIONS,
  advanceState,
  createInitialState,
  getTickMs,
  normalizeHead,
  placeFood,
  posKey,
  queueDirection,
  togglePause,
} from "./snake-logic.js";

const WEAPON_LABELS = ["Ct", "Mid", "Term final", "Lab Test", "Lab Mid"];

const stateConfig = { rows: 20, cols: 20, foodNumberStart: 9 };
const HIGH_SCORE_KEY = "snake.highScore";
const LEADERBOARD_KEY = "snake.leaderboard";
const MISSION_TARGET = 5;
const MIN_USER_ID = 202228001;
const MAX_USER_ID = 209928050;
const COMPLIMENTS = [
  "Excellent focus. You are mission-ready.",
  "Sharp mindset. Your strategy looks strong.",
  "Outstanding discipline. Keep leading the run.",
  "Great energy. You play with confidence.",
  "Impressive precision. Strong control so far.",
  "Brilliant start. You are built for this challenge.",
  "Consistent and calm. That is elite gameplay behavior.",
  "Fantastic presence. Your timing instincts are excellent.",
];

const boardEl = document.getElementById("board");
const boardWrapEl = document.getElementById("boardWrap");
const effectsLayer = document.getElementById("effectsLayer");
const weaponRackEl = document.getElementById("weaponRack");
const startOverlay = document.getElementById("startOverlay");
const startBtn = document.getElementById("startBtn");
const userIdInput = document.getElementById("userIdInput");
const entryError = document.getElementById("entryError");
const entryCompliment = document.getElementById("entryCompliment");
const playerIdBadge = document.getElementById("playerIdBadge");
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const speedEl = document.getElementById("speed");
const comboEl = document.getElementById("combo");
const missionEl = document.getElementById("mission");
const timeLeftEl = document.getElementById("timeLeft");
const statusEl = document.getElementById("status");
const leaderboardListEl = document.getElementById("leaderboardList");
const restartBtn = document.getElementById("restartBtn");
const pauseBtn = document.getElementById("pauseBtn");
const ctrlButtons = document.querySelectorAll(".ctrl");
const themeSelect = document.getElementById("themeSelect");
const snakeStyleSelect = document.getElementById("snakeStyleSelect");
const timeLimitInput = document.getElementById("timeLimitInput");
const soundToggle = document.getElementById("soundToggle");
const gameOverModal = document.getElementById("gameOverModal");
const modalTitle = document.getElementById("modalTitle");
const modalSummary = document.getElementById("modalSummary");
const modalRestartBtn = document.getElementById("modalRestartBtn");
const moodBox = document.getElementById("moodBox");
const soldierAvatar = document.getElementById("soldierAvatar");
const moodTitle = document.getElementById("moodTitle");
const moodHint = document.getElementById("moodHint");

const cells = [];
for (let y = 0; y < stateConfig.rows; y += 1) {
  for (let x = 0; x < stateConfig.cols; x += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    boardEl.appendChild(cell);
    cells.push(cell);
  }
}

let state = createInitialState(stateConfig);
let highScore = Number(localStorage.getItem(HIGH_SCORE_KEY) || 0);
let leaderboard = loadLeaderboard();
let loopHandle = null;
let modalVisible = false;
let isAttractMode = true;
let lastScore = state.score;
let ticksSinceEat = 0;
let missionProgress = 0;
let combo = 1;
let lastEatAt = 0;
let splitFoods = [];
let mirrorUntil = 0;
let lastMirrorAtScore = 0;
let bossActiveUntil = 0;
let nextBossAt = performance.now() + 30000;
let selectedTimeSec = 60;
let timeLeftMs = selectedTimeSec * 1000;
let audioCtx = null;
let currentUserId = null;
const gameOverTrack = new Audio("./faaah.mp3");
gameOverTrack.preload = "auto";

function loadLeaderboard() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LEADERBOARD_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLeaderboard(score) {
  if (score <= 0 || isAttractMode) {
    return;
  }
  leaderboard = [...leaderboard, score]
    .sort((a, b) => b - a)
    .slice(0, 5);
  localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(leaderboard));
}

function renderLeaderboard() {
  leaderboardListEl.innerHTML = "";
  if (leaderboard.length === 0) {
    const li = document.createElement("li");
    li.textContent = "No scores yet";
    leaderboardListEl.appendChild(li);
    return;
  }

  leaderboard.forEach((value) => {
    const li = document.createElement("li");
    li.textContent = String(value);
    leaderboardListEl.appendChild(li);
  });
}

function cellIndex(x, y) {
  return y * state.cols + x;
}

function setBoardDangerTint() {
  const intensity = Math.min(1, state.score / 25);
  boardWrapEl.style.setProperty("--danger", String(intensity));
}

function getFoodLabel() {
  return `NE${state.foodNumber}`;
}

function getEyeDirection(head, food) {
  if (!head || !food) {
    return "right";
  }

  const dx = food.x - head.x;
  const dy = food.y - head.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? "right" : "left";
  }
  return dy >= 0 ? "down" : "up";
}

function occupiedSet(includeFood = true) {
  const taken = new Set(state.snake.map((s) => posKey(s)));
  splitFoods.forEach((f) => taken.add(posKey(f)));
  if (includeFood && state.food) {
    taken.add(posKey(state.food));
  }
  return taken;
}

function applySelectedTime() {
  const raw = Number(timeLimitInput.value);
  const safe = Number.isFinite(raw) ? raw : 60;
  selectedTimeSec = Math.max(15, Math.min(600, Math.floor(safe)));
  timeLimitInput.value = String(selectedTimeSec);
}

function validateUserId(value) {
  if (!/^\d+$/.test(value)) {
    return false;
  }

  const numeric = Number(value);
  return Number.isInteger(numeric) && numeric >= MIN_USER_ID && numeric <= MAX_USER_ID;
}

function setPlayerIdBadge() {
  if (!currentUserId) {
    playerIdBadge.textContent = "ID: --";
    playerIdBadge.classList.remove("visible");
    return;
  }

  playerIdBadge.textContent = `ID: ${currentUserId}`;
  playerIdBadge.classList.add("visible");
}

function getComplimentForId(idText) {
  const numeric = Number(idText);
  const index = Math.abs(numeric) % COMPLIMENTS.length;
  return COMPLIMENTS[index];
}

function updateStatus() {
  if (isAttractMode) {
    statusEl.textContent = "Demo";
    return;
  }
  if (state.won) {
    statusEl.textContent = "MIST won";
    return;
  }
  if (state.gameOver) {
    statusEl.textContent = "Game over";
    return;
  }
  if (mirrorUntil > performance.now()) {
    statusEl.textContent = "Mirror controls";
    return;
  }
  statusEl.textContent = state.paused ? "Paused" : "Running";
}

function syncHighScore() {
  if (state.score > highScore) {
    highScore = state.score;
    localStorage.setItem(HIGH_SCORE_KEY, String(highScore));
  }
}

function openGameOverModal() {
  if (isAttractMode) {
    return;
  }

  modalTitle.textContent = state.won ? "MIST Wins" : "Game Over";
  modalSummary.textContent = `Score: ${state.score} | High score: ${highScore}`;

  if (typeof gameOverModal.showModal === "function") {
    gameOverModal.showModal();
  } else {
    gameOverModal.setAttribute("open", "open");
  }
  modalVisible = true;
}

function closeGameOverModal() {
  if (!modalVisible) {
    return;
  }
  if (typeof gameOverModal.close === "function") {
    gameOverModal.close();
  } else {
    gameOverModal.removeAttribute("open");
  }
  modalVisible = false;
}

function ensureAudio() {
  if (!soundToggle.checked) {
    return null;
  }
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

function beep(freq, duration = 0.08, type = "sine", gain = 0.05) {
  const ctx = ensureAudio();
  if (!ctx) {
    return;
  }
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.value = gain;
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function playGameOverTrack() {
  if (!soundToggle.checked) {
    return;
  }
  gameOverTrack.currentTime = 0;
  gameOverTrack.play().catch(() => {});
}

function stopGameOverTrack() {
  gameOverTrack.pause();
  gameOverTrack.currentTime = 0;
}

function spawnEatParticles(atPoint) {
  if (!atPoint) {
    return;
  }

  const size = boardEl.clientWidth / state.cols;
  const cx = (atPoint.x + 0.5) * size;
  const cy = (atPoint.y + 0.5) * size;

  for (let i = 0; i < 8; i += 1) {
    const particle = document.createElement("span");
    particle.className = "particle";
    particle.style.left = `${cx}px`;
    particle.style.top = `${cy}px`;

    const angle = (Math.PI * 2 * i) / 8;
    const dist = 10 + Math.random() * 8;
    particle.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);

    effectsLayer.appendChild(particle);
    window.setTimeout(() => particle.remove(), 480);
  }
}

function maybeSpawnBoss(now) {
  if (now < nextBossAt || state.gameOver || state.paused || isAttractMode) {
    return;
  }
  bossActiveUntil = now + 5000;
  nextBossAt = now + 30000;
  beep(680, 0.12, "triangle", 0.06);
}

function maybeMoveFood(nowTick) {
  if (!state.food || nowTick % 6 !== 0) {
    return;
  }
  const dirs = Object.values(DIRECTIONS).sort(() => Math.random() - 0.5);
  for (const d of dirs) {
    let next = { x: state.food.x + d.x, y: state.food.y + d.y };
    next = normalizeHead(next, state.rows, state.cols);
    const blocked = occupiedSet(false);
    if (!blocked.has(posKey(next))) {
      state = { ...state, food: next };
      return;
    }
  }
}

function maybeTriggerMirror(now) {
  if (state.score < 8 || state.score - lastMirrorAtScore < 8 || isAttractMode) {
    return;
  }
  if (Math.random() < 0.2) {
    mirrorUntil = now + 6000;
    lastMirrorAtScore = state.score;
    beep(300, 0.16, "sawtooth", 0.04);
  }
}

function spawnSplitFoods() {
  splitFoods = [];
  if (Math.random() > 0.33 || !state.food) {
    return;
  }

  const base = state.food;
  const candidates = [
    { x: base.x + 1, y: base.y, points: 2 },
    { x: base.x, y: base.y + 1, points: 1 },
  ].map((p) => ({ ...normalizeHead(p, state.rows, state.cols), points: p.points }));

  const blocked = occupiedSet(true);
  splitFoods = candidates.filter((p) => {
    if (p.x < 0 || p.y < 0 || p.x >= state.cols || p.y >= state.rows) {
      return false;
    }
    return !blocked.has(posKey(p));
  });
}

function maybeCollectSplitFood() {
  if (splitFoods.length === 0) {
    return;
  }
  const head = state.snake[0];
  const kept = [];
  splitFoods.forEach((f) => {
    if (f.x === head.x && f.y === head.y) {
      state = { ...state, score: state.score + f.points };
      beep(520 + f.points * 70, 0.05, "triangle", 0.05);
    } else {
      kept.push(f);
    }
  });
  splitFoods = kept;
}

function updateMissionAndCombo(now, atePrimaryFood) {
  if (!atePrimaryFood) {
    return;
  }

  combo = now - lastEatAt < 2200 ? combo + 1 : 1;
  lastEatAt = now;
  missionProgress += 1;

  const comboBonus = Math.max(0, combo - 1);
  if (comboBonus > 0) {
    state = { ...state, score: state.score + comboBonus };
  }

  if (missionProgress >= MISSION_TARGET) {
    state = { ...state, score: state.score + 5 };
    missionProgress = 0;
    beep(880, 0.12, "square", 0.06);
  }
}

function render() {
  const now = performance.now();
  const bossActive = now < bossActiveUntil;

  for (const cell of cells) {
    cell.className = "cell";
    cell.textContent = "";
    cell.removeAttribute("data-eye");
  }

  splitFoods.forEach((f) => {
    const cell = cells[cellIndex(f.x, f.y)];
    cell.classList.add("split-food");
    cell.textContent = `+${f.points}`;
  });

  state.snake.forEach((segment, index) => {
    const cell = cells[cellIndex(segment.x, segment.y)];
    cell.classList.add("snake");
    if (index === 0) {
      cell.classList.add("head");
      cell.textContent = "NSE";
      cell.dataset.eye = getEyeDirection(segment, state.food);
    }
    if (index === 1) {
      cell.classList.add("neck");
    }
  });

  if (state.food) {
    const foodCell = cells[cellIndex(state.food.x, state.food.y)];
    foodCell.classList.add("food");
    if (bossActive) {
      foodCell.classList.add("boss-food");
    }
    foodCell.textContent = getFoodLabel();
  }

  scoreEl.textContent = String(state.score);
  highScoreEl.textContent = String(highScore);
  speedEl.textContent = `${getTickMs(state.score)}ms`;
  comboEl.textContent = `x${combo}`;
  missionEl.textContent = `${missionProgress}/${MISSION_TARGET}`;
  timeLeftEl.textContent = `${Math.max(0, Math.ceil(timeLeftMs / 1000))}s`;
  pauseBtn.textContent = state.paused ? "Resume" : "Pause";

  boardWrapEl.dataset.flow = state.direction;
  setBoardDangerTint();
  updateStatus();
  renderMood();

  if (state.gameOver && !modalVisible) {
    openGameOverModal();
  }
  if (!state.gameOver && modalVisible) {
    closeGameOverModal();
  }
}

function renderMood() {
  if (isAttractMode) {
    moodBox.classList.remove("happy", "sad");
    soldierAvatar.textContent = "🪖 ⏳";
    moodTitle.textContent = "Soldier mood: Waiting";
    moodHint.textContent = "Enter a valid ID to start mission.";
    return;
  }

  if (state.gameOver) {
    moodBox.classList.remove("happy");
    moodBox.classList.add("sad");
    soldierAvatar.textContent = "🪖 😢";
    moodTitle.textContent = "Soldier mood: Sad";
    moodHint.textContent = "Mission ended. Restart and feed NE foods again.";
    return;
  }

  if (state.paused) {
    moodBox.classList.remove("happy", "sad");
    soldierAvatar.textContent = "🪖 😐";
    moodTitle.textContent = "Soldier mood: Waiting";
    moodHint.textContent = "Paused. Resume to continue.";
    return;
  }

  const isHappy = ticksSinceEat <= 10;
  moodBox.classList.toggle("happy", isHappy);
  moodBox.classList.toggle("sad", !isHappy);
  soldierAvatar.textContent = isHappy ? "🪖 😄" : "🪖 😟";
  moodTitle.textContent = `Soldier mood: ${isHappy ? "Happy" : "Sad"}`;
  moodHint.textContent = isHappy
    ? "Great job. Keep collecting NE foods."
    : "Morale dropping. Find food soon.";
}

function applyInputDirection(input) {
  const mirrored = performance.now() < mirrorUntil;
  const inverse = { up: "down", down: "up", left: "right", right: "left" };
  const actual = mirrored ? inverse[input] : input;
  state = queueDirection(state, actual);
}

function spawnFreshFood() {
  state = {
    ...state,
    food: placeFood(state.rows, state.cols, state.snake, Math.random),
  };
}

function resetRound() {
  applySelectedTime();
  state = createInitialState(stateConfig);
  combo = 1;
  missionProgress = 0;
  ticksSinceEat = 0;
  lastScore = state.score;
  lastEatAt = 0;
  splitFoods = [];
  mirrorUntil = 0;
  bossActiveUntil = 0;
  nextBossAt = performance.now() + 30000;
  timeLeftMs = selectedTimeSec * 1000;

  spawnFreshFood();
}

function restartGame(fromStart = false) {
  stopGameOverTrack();
  if (!fromStart) {
    saveLeaderboard(state.score);
    renderLeaderboard();
  }
  resetRound();
  closeGameOverModal();
  render();
}

function selectAutoDirection() {
  if (!state.food) {
    return;
  }
  const head = state.snake[0];
  const desired = [];
  if (state.food.x > head.x) desired.push("right");
  if (state.food.x < head.x) desired.push("left");
  if (state.food.y > head.y) desired.push("down");
  if (state.food.y < head.y) desired.push("up");

  const fallback = ["up", "right", "down", "left"];
  [...desired, ...fallback].forEach((d) => {
    state = queueDirection(state, d);
  });
}

function stepGame(now) {
  if (!state.paused && !state.gameOver) {
    ticksSinceEat += 1;
  }

  maybeSpawnBoss(now);
  maybeMoveFood(Math.floor(now / 100));

  const prevFood = state.food ? { ...state.food } : null;
  const prevScore = state.score;

  state = advanceState(state, Math.random, {
    wrap: true,
    blockedCells: new Set(),
    ignoreSelfCollision: true,
    noWin: true,
  });

  if (state.score > prevScore && prevFood) {
    ticksSinceEat = 0;
    spawnEatParticles(prevFood);
    updateMissionAndCombo(now, true);
    maybeTriggerMirror(now);
    spawnSplitFoods();

    if (now < bossActiveUntil) {
      state = { ...state, score: state.score + 4 };
      bossActiveUntil = 0;
      beep(960, 0.12, "square", 0.07);
    } else {
      beep(520, 0.07, "triangle", 0.05);
    }
  }

  maybeCollectSplitFood();

  if (!state.gameOver) {
    timeLeftMs -= getTickMs(state.score);
    if (timeLeftMs <= 0) {
      state = { ...state, gameOver: true };
    }
  }

  if (state.gameOver && !isAttractMode) {
    saveLeaderboard(state.score);
    renderLeaderboard();
    playGameOverTrack();
    beep(220, 0.2, "sawtooth", 0.05);
  }

  lastScore = state.score;
  syncHighScore();
  render();
}

function gameTick() {
  if (isAttractMode) {
    loopHandle = window.setTimeout(gameTick, getTickMs(state.score));
    return;
  } else if (!state.gameOver) {
    stepGame(performance.now());
  }

  const delay = getTickMs(state.score);
  loopHandle = window.setTimeout(gameTick, delay);
}

function startLoop() {
  if (loopHandle !== null) {
    window.clearTimeout(loopHandle);
  }
  loopHandle = window.setTimeout(gameTick, getTickMs(state.score));
}

function handlePauseToggle() {
  state = togglePause(state);
  if (state.paused) {
    missionProgress = 0;
    combo = 1;
  }
  render();
}

function handleStart() {
  const entered = userIdInput.value.trim();
  if (!validateUserId(entered)) {
    entryError.textContent = `Only IDs from ${MIN_USER_ID} to ${MAX_USER_ID} are allowed.`;
    entryCompliment.textContent = "";
    userIdInput.focus();
    return;
  }

  currentUserId = entered;
  const compliment = getComplimentForId(entered);
  setPlayerIdBadge();
  entryError.textContent = "";
  entryCompliment.textContent = compliment;
  userIdInput.blur();
  isAttractMode = false;
  startOverlay.classList.add("hidden");
  restartGame(true);
  beep(640, 0.08, "sine", 0.06);
}

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (isAttractMode) {
    if (key === "enter") {
      event.preventDefault();
      handleStart();
    }
    return;
  }

  if (key === "arrowup" || key === "w") applyInputDirection("up");
  if (key === "arrowdown" || key === "s") applyInputDirection("down");
  if (key === "arrowleft" || key === "a") applyInputDirection("left");
  if (key === "arrowright" || key === "d") applyInputDirection("right");

  if (key === " ") {
    event.preventDefault();
    handlePauseToggle();
  }

  if (key === "r") {
    restartGame();
  }
});

startBtn.addEventListener("click", handleStart);
userIdInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handleStart();
  }
});
restartBtn.addEventListener("click", () => restartGame());
pauseBtn.addEventListener("click", handlePauseToggle);
modalRestartBtn.addEventListener("click", () => restartGame());

themeSelect.addEventListener("change", () => {
  document.body.dataset.theme = themeSelect.value;
});

snakeStyleSelect.addEventListener("change", () => {
  document.body.dataset.snakeStyle = snakeStyleSelect.value;
});

timeLimitInput.addEventListener("change", () => {
  applySelectedTime();
  if (!isAttractMode) {
    restartGame(true);
  } else {
    render();
  }
});

for (const button of ctrlButtons) {
  button.addEventListener("click", () => {
    applyInputDirection(button.dataset.dir);
  });
}

soundToggle.addEventListener("change", () => {
  if (soundToggle.checked) {
    beep(700, 0.04, "sine", 0.04);
  }
});

renderLeaderboard();
weaponRackEl.textContent = `Weapons: ${WEAPON_LABELS.join(" • ")}`;
setPlayerIdBadge();
syncHighScore();
render();
startLoop();
