const size = 6;
const presets = [
  { name: "草莓", image: "./assets/strawberry-frost-v2.webp" },
  { name: "青提", image: "./assets/frozen-grape.webp" },
  { name: "苹果", image: "./assets/frozen-apple.webp" },
  { name: "蓝莓", image: "./assets/match-blueberry.webp" },
  { name: "柠檬", image: "./assets/match-lemon.webp" },
  { name: "樱桃", image: "./assets/match-cherry.webp" },
];
let pieces = [...presets];
let uploadVersion = 0;
const files = document.querySelector("#match-files");
const restore = document.querySelector("#match-default");
const board = document.querySelector("#match-board");
const scoreLabel = document.querySelector("#match-score");
const message = document.querySelector("#match-message");
const levels = [
  { target: 240, moves: 12 }, { target: 320, moves: 12 },
  { target: 400, moves: 13 }, { target: 480, moves: 13 },
  { target: 550, moves: 14 }, { target: 640, moves: 14 },
  { target: 720, moves: 15 }, { target: 800, moves: 15 },
];
const progressKey = "ice-workshop-match-level";
const levelLabel = document.querySelector("#match-level");
const targetLabel = document.querySelector("#match-target");
const movesLabel = document.querySelector("#match-moves");
const nextButton = document.querySelector("#match-next");
const hintButton = document.querySelector("#match-hint");
let level = 0;
try {
  const saved = Number(localStorage.getItem(progressKey));
  if (Number.isInteger(saved) && levels[saved]) level = saved;
} catch {}
let moves;
let outcome;
const randomPiece = () => Math.floor(Math.random() * pieces.length);
const pause = () => new Promise(resolve => setTimeout(resolve, 170));
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let gesture;
let skipClick = false;

function matches(grid) {
  const result = new Set();
  for (const step of [1, size]) {
    for (let line = 0; line < size; line++) {
      const start = step === 1 ? line * size : line;
      for (let offset = 0; offset < size - 2; offset++) {
        const i = start + offset * step;
        if (grid[i] === grid[i + step] && grid[i] === grid[i + step * 2]) {
          [i, i + step, i + step * 2].forEach(index => result.add(index));
        }
      }
    }
  }
  return result;
}

function swap(grid, a, b) {
  [grid[a], grid[b]] = [grid[b], grid[a]];
}

function findMove(grid) {
  for (let i = 0; i < grid.length; i++) {
    const neighbors = [];
    if (i % size < size - 1) neighbors.push(i + 1);
    if (i < grid.length - size) neighbors.push(i + size);
    for (const j of neighbors) {
      if (grid[i] === grid[j]) continue;
      swap(grid, i, j);
      const valid = matches(grid).size > 0;
      swap(grid, i, j);
      if (valid) return [i, j];
    }
  }
  return null;
}

function newGrid() {
  let grid;
  do {
    grid = [];
    for (let i = 0; i < size ** 2; i++) {
      let piece;
      do {
        piece = randomPiece();
      } while ((i % size >= 2 && piece === grid[i - 1] && piece === grid[i - 2])
        || (i >= size * 2 && piece === grid[i - size] && piece === grid[i - size * 2]));
      grid.push(piece);
    }
  } while (!findMove(grid));
  return grid;
}

function refill(grid, removed) {
  const drops = [];
  for (let col = 0; col < size; col++) {
    let destination = (size - 1) * size + col;
    for (let i = destination; i >= 0; i -= size) {
      if (removed.has(i)) continue;
      grid[destination] = grid[i];
      if (destination !== i) drops.push([destination, (destination - i) / size]);
      destination -= size;
    }
    const newRows = Math.floor(destination / size) + 1;
    for (; destination >= 0; destination -= size) {
      grid[destination] = randomPiece();
      drops.push([destination, newRows]);
    }
  }
  return drops;
}

let grid;
let selected = -1;
let hinted = [];
let score = 0;
let busy = false;
let round = 0;
const tiles = Array.from({ length: size ** 2 }, (_, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "match-tile";
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  button.append(image);
  button.addEventListener("pointerdown", event => {
    if (event.button !== 0 || busy || outcome || gesture) return;
    skipClick = false;
    gesture = { id: event.pointerId, index, x: event.clientX, y: event.clientY };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
    skipClick = true;
    const col = index % size + (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0);
    const row = Math.floor(index / size) + (Math.abs(dx) < Math.abs(dy) ? Math.sign(dy) : 0);
    if (col < 0 || col >= size || row < 0 || row >= size) return;
    selected = index;
    void select(row * size + col);
  });
  button.addEventListener("lostpointercapture", event => {
    if (gesture?.id === event.pointerId) gesture = null;
  });
  button.addEventListener("click", event => {
    if (event.detail && skipClick) return;
    void select(index);
  });
  board.append(button);
  return button;
});

function render() {
  tiles.forEach((tile, index) => {
    const { name, image } = pieces[grid[index]];
    tile.classList.remove("clearing");
    tile.classList.toggle("is-hinted", hinted.includes(index));
    tile.setAttribute("aria-pressed", String(index === selected));
    tile.setAttribute("aria-label", name + "，第" + (Math.floor(index / size) + 1) + "行第" + (index % size + 1) + "列");
    tile.firstElementChild.src = image;
  });
  scoreLabel.textContent = score;
  levelLabel.textContent = "第 " + (level + 1) + " 关";
  targetLabel.textContent = levels[level].target;
  movesLabel.textContent = moves;
  hintButton.disabled = Boolean(outcome);
  nextButton.hidden = !outcome;
  if (outcome) nextButton.textContent = outcome === "lost" ? "重试本关"
    : level === levels.length - 1 ? "从第一关再玩" : "下一关";
}

async function slide(a, b) {
  if (reducedMotion.matches) return;
  const first = tiles[a].getBoundingClientRect();
  const second = tiles[b].getBoundingClientRect();
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  await Promise.allSettled([[a, dx, dy], [b, -dx, -dy]].map(([index, x, y]) =>
    tiles[index].animate([
      { transform: "translate(0, 0)", zIndex: 1 },
      { transform: `translate(${x}px, ${y}px)`, zIndex: 1 },
    ], { duration: 170, easing: "ease-in-out" }).finished));
}

async function select(index) {
  if (busy || outcome) return;
  if (hinted.length) message.textContent = "";
  hinted = [];
  const previous = selected;
  const adjacent = previous >= 0
    && Math.abs(Math.floor(previous / size) - Math.floor(index / size)) + Math.abs(previous % size - index % size) === 1;
  if (!adjacent) {
    selected = previous === index ? -1 : index;
    render();
    return;
  }
  const turn = round;
  selected = -1;
  busy = true;
  message.textContent = "";
  await slide(previous, index);
  if (turn !== round) return;
  swap(grid, previous, index);
  render();
  let removed = matches(grid);
  if (!removed.size) {
    await slide(previous, index);
    if (turn !== round) return;
    swap(grid, previous, index);
    message.textContent = "这次没有连成三个";
  } else {
    moves--;
    let combo = 0;
    while (removed.size) {
      combo++;
      removed.forEach(i => tiles[i].classList.add("clearing"));
      await pause();
      if (turn !== round) return;
      score += removed.size * 10 * combo;
      const drops = refill(grid, removed);
      render();
      if (!reducedMotion.matches) {
        await Promise.allSettled(drops.map(([i, rows]) => tiles[i].animate([
          { transform: `translateY(calc(-${rows * 100}% - ${rows * 4}px))`, opacity: .35 },
          { transform: "translateY(0)", opacity: 1 },
        ], { duration: 200, easing: "ease-out" }).finished));
        if (turn !== round) return;
      }
      removed = matches(grid);
    }
    if (score >= levels[level].target) {
      outcome = "won";
      message.textContent = level === levels.length - 1 ? "全部关卡通关！" : "达成目标，通关！";
      if (level + 1 < levels.length) saveLevel(level + 1);
    } else if (moves === 0) {
      outcome = "lost";
      message.textContent = "步数用完，还差 " + (levels[level].target - score) + " 分";
    } else if (!findMove(grid)) {
      grid = newGrid();
      message.textContent = "棋盘已重新排列";
    } else if (combo > 1) {
      message.textContent = combo + " 连消";
    }
  }
  busy = false;
  render();
}

function reset() {
  round++;
  outcome = null;
  moves = levels[level].moves;
  gesture = null;
  skipClick = false;
  hinted = [];
  for (const tile of tiles) for (const animation of tile.getAnimations()) animation.cancel();
  grid = newGrid();
  selected = -1;
  score = 0;
  busy = false;
  message.textContent = "";
  render();
}

const piecePicker = document.querySelector("#match-piece");
for (const [index, piece] of presets.entries()) {
  piecePicker.add(new Option(piece.name, index));
}

function updatePicker() {
  for (const [index, piece] of pieces.entries()) {
    piecePicker.options[index].textContent = piece === presets[index]
      ? piece.name : presets[index].name + " → " + piece.name;
  }
  restore.hidden = pieces.every((piece, index) => piece === presets[index]);
}

files.addEventListener("change", async () => {
  const file = files.files[0];
  files.value = "";
  if (!file) return;
  const index = Number(piecePicker.value);
  const version = ++uploadVersion;
  const image = URL.createObjectURL(file);
  const preview = new Image();
  preview.src = image;
  try {
    await preview.decode();
  } catch {
    URL.revokeObjectURL(image);
    if (version === uploadVersion) message.textContent = "图片打不开，请换一张再试";
    return;
  }
  if (version !== uploadVersion) {
    URL.revokeObjectURL(image);
    return;
  }
  if (pieces[index] !== presets[index]) URL.revokeObjectURL(pieces[index].image);
  pieces[index] = { name: "自定义棋子 " + (index + 1), image };
  updatePicker();
  render();
  message.textContent = "已替换" + presets[index].name + "棋子";
});

restore.addEventListener("click", () => {
  uploadVersion++;
  for (const [index, piece] of pieces.entries()) {
    if (piece !== presets[index]) URL.revokeObjectURL(piece.image);
  }
  pieces = [...presets];
  updatePicker();
  render();
  message.textContent = "已恢复默认棋子";
});
hintButton.addEventListener("click", () => {
  if (busy || outcome) return;
  hinted = findMove(grid) ?? [];
  selected = -1;
  message.textContent = hinted.length ? "交换亮起的两块冰" : "当前没有可消除的组合";
  render();
});
function saveLevel(index) {
  try { localStorage.setItem(progressKey, String(index)); } catch {}
}

nextButton.addEventListener("click", () => {
  if (outcome === "won") {
    level = (level + 1) % levels.length;
    saveLevel(level);
  }
  reset();
  tiles[0].focus({ preventScroll: true });
});

document.querySelector("#match-reset").addEventListener("click", reset);
reset();

const matchMode = document.querySelector("#match-mode");
const matchZone = document.querySelector("#match-zone");
const icePlay = document.querySelector("#ice-play");
const stageReset = document.querySelector("#stage-reset");
function showMatch(enabled) {
  matchZone.hidden = !enabled;
  icePlay.hidden = enabled;
  stageReset.hidden = enabled;
  matchMode.setAttribute("aria-pressed", String(enabled));
  const activeMode = document.querySelector("#arena").dataset.mode;
  for (const button of document.querySelectorAll(".mode-switch [data-mode]")) {
    const active = !enabled && button.dataset.mode === activeMode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}
matchMode.addEventListener("click", () => showMatch(true));
for (const button of document.querySelectorAll(".mode-switch [data-mode]")) {
  button.addEventListener("click", () => showMatch(false));
}
if (location.hash === "#match-zone") showMatch(true);
