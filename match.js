const size = 6;
const presets = [
  { name: "草莓", image: "./assets/strawberry-frost-v2.webp" },
  { name: "青提", image: "./assets/frozen-grape.webp" },
  { name: "苹果", image: "./assets/frozen-apple.webp" },
  { name: "蓝莓", emoji: "🫐" },
  { name: "柠檬", emoji: "🍋" },
  { name: "樱桃", emoji: "🍒" },
];
let pieces = [...presets];
let uploadVersion = 0;
const files = document.querySelector("#match-files");
const restore = document.querySelector("#match-default");
const board = document.querySelector("#match-board");
const scoreLabel = document.querySelector("#match-score");
const message = document.querySelector("#match-message");
const randomPiece = () => Math.floor(Math.random() * pieces.length);
const pause = () => new Promise(resolve => setTimeout(resolve, 170));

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

function hasMove(grid) {
  return grid.some((piece, i) => {
    const neighbors = [];
    if (i % size < size - 1) neighbors.push(i + 1);
    if (i < grid.length - size) neighbors.push(i + size);
    return neighbors.some(j => {
      if (piece === grid[j]) return false;
      swap(grid, i, j);
      const valid = matches(grid).size > 0;
      swap(grid, i, j);
      return valid;
    });
  });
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
  } while (!hasMove(grid));
  return grid;
}

function refill(grid, removed) {
  for (let col = 0; col < size; col++) {
    let destination = (size - 1) * size + col;
    for (let i = destination; i >= 0; i -= size) {
      if (removed.has(i)) continue;
      grid[destination] = grid[i];
      destination -= size;
    }
    for (; destination >= 0; destination -= size) grid[destination] = randomPiece();
  }
}

let grid;
let selected = -1;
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
  const glyph = document.createElement("span");
  glyph.setAttribute("aria-hidden", "true");
  button.append(image, glyph);
  button.addEventListener("click", () => select(index));
  board.append(button);
  return button;
});

function render() {
  tiles.forEach((tile, index) => {
    const { name, image, emoji } = pieces[grid[index]];
    tile.classList.remove("clearing");
    tile.setAttribute("aria-pressed", String(index === selected));
    tile.setAttribute("aria-label", name + "，第" + (Math.floor(index / size) + 1) + "行第" + (index % size + 1) + "列");
    const [picture, glyph] = tile.children;
    picture.hidden = !image;
    glyph.hidden = !emoji;
    if (image) picture.src = image;
    else picture.removeAttribute("src");
    glyph.textContent = emoji ?? "";
  });
  scoreLabel.textContent = score;
}

async function select(index) {
  if (busy) return;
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
  swap(grid, previous, index);
  render();
  let removed = matches(grid);
  if (!removed.size) {
    await pause();
    if (turn !== round) return;
    swap(grid, previous, index);
    message.textContent = "这次没有连成三个";
  } else {
    let combo = 0;
    while (removed.size) {
      combo++;
      removed.forEach(i => tiles[i].classList.add("clearing"));
      await pause();
      if (turn !== round) return;
      score += removed.size * 10 * combo;
      refill(grid, removed);
      render();
      removed = matches(grid);
    }
    if (!hasMove(grid)) {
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
document.querySelector("#match-reset").addEventListener("click", reset);
reset();
