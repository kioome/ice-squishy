import { playSound, stopSounds } from "./audio.js?v=48";
import { connectCutout } from "./editor.js?v=14";
import { libraryLimit, listItems, saveItem, deleteItem } from "./library.js?v=7";
import { createFrozenImage } from "./freeze-image.js?v=21";

const icons = {
  snow: '<path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3m-6 16 3-3 3 3M4 10l4-1-1-4m13 9-4 1 1 4M4 14l4 1-1 4m13-9-4-1 1-4"/>',
  sparkle: '<path d="M12 1.7c.8 6.3 3.9 9.3 10.3 10.3-6.4.8-9.5 3.9-10.3 10.3C11.1 15.9 8.1 12.8 1.7 12 8.1 11 11.1 8 12 1.7Z"/>',
  volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4V5Zm5 5 5 5m0-5-5 5"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6"/>',
  undo: '<path d="M8 4 3 9l5 5M3 9h10a6 6 0 1 1 0 12h-2"/>',
  hand: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v5-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v6a7 7 0 0 1-7 7h-.5c-2.3 0-4.1-1.2-5.5-3.1l-3.3-4.5a1.6 1.6 0 0 1 2.5-2l1.8 2"/>',
  hammer: '<path d="m15 12-8.3 8.3a2 2 0 0 1-2.8-2.8l8.3-8.3m0 0-2.7-2.7a1 1 0 0 1 0-1.4l3.2-3.2a1 1 0 0 1 1.4 0l2.7 2.7 1 .1 3.2 3.2a1 1 0 0 1 0 1.4l-3.2 3.2a1 1 0 0 1-1.4 0l-3.2-3.2-1-.1Z"/>',
  bag: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M5 8h14M9 12l-1 4m7-5 1 2m-5 4 2-1"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  upload: '<path d="M12 15V3m-4 4 4-4 4 4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  headphones: '<path d="M3 13v-1a9 9 0 0 1 18 0v1"/><rect x="3" y="11" width="4" height="8" rx="2"/><rect x="17" y="11" width="4" height="8" rx="2"/>',
  eraser: '<path d="m7 20-4-4a2 2 0 0 1 0-2.8l9-9a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8l-8 8H7Zm2-11 8 8m-6 3h10"/>',
  brush: '<path d="M13 15c2.2-.1 6.9-5.3 8.8-10.8C16.3 6.1 11.1 10.8 11 13m2 2-2-2m2 2c0 3-1.6 5-4.5 5H3c1.8-.8 2.2-1.7 2.5-3.4.4-2 1.6-3.6 5.5-3.6"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};

const $ = (id) => document.getElementById(id);

function setIcon(element, icon) {
  element.dataset.icon = icon;
  element.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[icon] + "</svg>";
}

document.querySelectorAll("[data-icon]").forEach((element) => setIcon(element, element.dataset.icon));

const arena = $("arena");
const target = $("ice-target");
const iceBody = $("ice-body");
const iceContent = $("ice-content");
const bagImage = document.querySelector(".bag-image");
const effects = $("effects");
const hammerTool = $("hammer-tool");
const hint = $("stage-hint");
const materials = {
  ice: { name: "冰块" },
  strawberry: { name: "草莓冰块", image: "./assets/strawberry.webp", frozenImage: "./assets/strawberry-frost-v2.webp" },
  grape: { name: "青提冰块", image: "./assets/grape.webp", frozenImage: "./assets/frozen-grape.webp" },
  apple: { name: "苹果冰块", image: "./assets/red-apple.webp", frozenImage: "./assets/frozen-apple.webp" },
  cake: { name: "小蛋糕冰块", image: "./assets/cake.webp?v=17", frozenImage: "./assets/frozen-cake.webp?v=17" },
  tanghulu: { name: "水果糖葫芦冰块", image: "./assets/tanghulu.webp?v=15", frozenImage: "./assets/frozen-tanghulu.webp?v=15", touchScale: .58 },
  "milk-frog": { name: "奶蛙冰块", image: "./assets/milk-frog.webp", frozenImage: "./assets/frozen-milk-frog.webp" },
  "plush-frog": { name: "奶蛋冰块", image: "./assets/plush-frog.webp", frozenImage: "./assets/frozen-plush-frog.webp" },
  "flower-gel": { name: "花片捏捏", image: "./assets/flower-gel-clear.webp", frozenImage: "./assets/flower-gel-clear.webp" },
  "crisp-gel": { name: "桂花汤圆", image: "./assets/crisp-osmanthus-selected.webp", frozenImage: "./assets/crisp-osmanthus-waves.webp" },
};

function materialSize(item, material) {
  if (!material.frozenImage) return material.image ? "78%" : "100%";
  if (item === "tanghulu") return "112%";
  if (item.startsWith("custom-")) return "100%";
  return "88%";
}

let selection = "ice";
let frozen = "ice";
let mode = "squeeze";
let bagged = true;
let muted = false;
let hits = 0;
let hitsToShatter;
let damage = 0;
let shattered = false;
let impactPoints = [];
let freezeTimer;
let refreezeTimer;
let holdTimer;
let lastSqueeze = 0;
let feel = "slow";
const libraryURLs = new Map();
const frozenCache = new Map();
let freezeWorker;
let freezeRequestId = 0;
const freezeRequests = new Map();

function createFrozenOffThread(image) {
  if (!window.Worker || !window.OffscreenCanvas) return createFrozenImage(image, { includeMetrics: true });
  if (!freezeWorker) {
    try {
      freezeWorker = new Worker(new URL("./freeze-image-worker.js?v=21", import.meta.url), { type: "module" });
    } catch {
      return createFrozenImage(image, { includeMetrics: true });
    }
    freezeWorker.addEventListener("message", ({ data }) => {
      const request = freezeRequests.get(data.id);
      if (!request) return;
      freezeRequests.delete(data.id);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.result);
    });
    freezeWorker.addEventListener("error", () => {
      freezeWorker?.terminate();
      freezeWorker = null;
      for (const request of freezeRequests.values()) request.reject(new Error("后台处理不可用"));
      freezeRequests.clear();
    });
  }
  return new Promise((resolve, reject) => {
    const id = ++freezeRequestId;
    freezeRequests.set(id, { resolve, reject });
    freezeWorker.postMessage({ id, image });
  }).catch(() => createFrozenImage(image, { includeMetrics: true }));
}

// Decode preset artwork in idle time so the first switch does not wait for it.
const preloadedImages = [];
function preloadMaterials() {
  for (const material of Object.values(materials)) {
    if (!material.frozenImage) continue;
    const image = new Image();
    preloadedImages.push(image);
    image.src = material.frozenImage;
    image.decode().catch(() => {});
  }
}
if ("requestIdleCallback" in window) requestIdleCallback(preloadMaterials, { timeout: 1800 });
else setTimeout(preloadMaterials, 300);
let libraryRefreshVersion = 0;
const touches = new Map();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
try { muted = localStorage.getItem("ice-lab-muted") === "true"; } catch {}

function sound(type) {
  if (!muted) playSound(type);
}

function updateSound() {
  $("sound").setAttribute("aria-pressed", String(!muted));
  $("sound-text").textContent = muted ? "音效关" : "音效开";
  setIcon($("sound").firstElementChild, muted ? "mute" : "volume");
}

function updateArena() {
  arena.dataset.mode = mode;
  arena.dataset.hits = hits;
  arena.classList.toggle("is-bagged", bagged && mode === "squeeze");
  arena.classList.toggle("is-shattered", shattered);
  $("bag-controls").hidden = mode !== "squeeze";
  $("feel-panel").hidden = mode !== "squeeze";
  arena.dataset.feel = feel;
  $("hammer-controls").hidden = mode !== "hammer";
  $("refreeze").hidden = !shattered;
  $("bag-toggle").setAttribute("aria-checked", String(bagged));

  const label = mode === "squeeze"
    ? frozen === "crisp-gel"
      ? "按住或拖动整袋，双指往里捏"
      : (bagged ? "按住袋子捏一捏，听听沙沙声" : "长按或拖动冰块，试试手感")
    : (shattered ? "冰块已经碎啦" : "点敲不同的位置，让冰块慢慢裂开");
  hint.lastElementChild.textContent = label;
  setIcon(hint.firstElementChild, mode === "squeeze" ? (bagged ? "bag" : "hand") : "hammer");
  target.setAttribute("aria-label", mode === "squeeze"
    ? (frozen === "crisp-gel" ? "按住或拖动桂花汤圆" : "按住或拖动冰块")
    : "敲击冰块");

  $("hammer-progress").textContent = shattered
    ? "冰块敲碎了，可以重新冻一块"
    : hits === 0 ? "敲击冰块，听听冰裂的声音" : damage < .55 ? "冰块开始裂开了" : "裂纹越来越多了";
  Array.from($("progress-steps").children).forEach((step, index) => step.classList.toggle("is-filled", damage >= (index + 1) / 3));

}

function selectMaterial(item) {
  selection = item;
  document.querySelectorAll(".material[data-item], .library-select[data-item]").forEach((element) => {
    const selected = element.dataset.item === item;
    element.classList.toggle("is-selected", selected);
    if (element.classList.contains("library-select")) element.parentElement.classList.toggle("is-selected", selected);
    element.setAttribute("aria-pressed", String(selected));
  });
}

function showMaterial(item) {
  selectMaterial(item);
  freeze(item);
  if (window.matchMedia("(max-width: 830px)").matches) {
    arena.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth", block: "center" });
  }
}

const displacementCanvas = document.createElement("canvas");
displacementCanvas.width = displacementCanvas.height = 64;
const displacementContext = displacementCanvas.getContext("2d");
function repairDisplacement(red, green, width) {
  const step = 1.7 / width;
  const size = width * width;
  const marked = new Uint8Array(size);
  const nextRed = new Float32Array(size);
  const nextGreen = new Float32Array(size);
  for (let pass = 0; pass < 20; pass++) {
    marked.fill(0);
    for (let y = 1; y < width - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        const dxRed = (red[index + 1] - red[index - 1]) / (2 * step);
        const dyRed = (red[index + width] - red[index - width]) / (2 * step);
        const dxGreen = (green[index + 1] - green[index - 1]) / (2 * step);
        const dyGreen = (green[index + width] - green[index - width]) / (2 * step);
        if ((1 + dxRed) * (1 + dyGreen) - dyRed * dxGreen >= .18) continue;
        for (let yy = y - 2; yy <= y + 2; yy++) {
          if (yy < 1 || yy >= width - 1) continue;
          for (let xx = x - 2; xx <= x + 2; xx++) {
            if (xx > 0 && xx < width - 1) marked[yy * width + xx] = 1;
          }
        }
      }
    }
    if (!marked.some(Boolean)) break;
    nextRed.set(red);
    nextGreen.set(green);
    for (let y = 1; y < width - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const index = y * width + x;
        if (!marked[index]) continue;
        let sumRed = 0;
        let sumGreen = 0;
        for (let yy = y - 1; yy <= y + 1; yy++) {
          for (let xx = x - 1; xx <= x + 1; xx++) {
            const nearby = yy * width + xx;
            sumRed += red[nearby];
            sumGreen += green[nearby];
          }
        }
        nextRed[index] = red[index] * .35 + sumRed / 9 * .65;
        nextGreen[index] = green[index] * .35 + sumGreen / 9 * .65;
      }
    }
    red.set(nextRed);
    green.set(nextGreen);
  }
}
let deformationFrame;
let recoveryFrame;
let recoveringPresses = [];
let keyboardReleaseTimer;
let currentPress = [];
let initialPinchDistance = 0;
let pressStartedAt = 0;
let pressureIntensity = 1;
const crispBalls = [...document.querySelectorAll(".crisp-ball")];
const crispBallPositions = [[.28, .50], [.64, .31], [.58, .70]];

function popCrispBall(index) {
  const ball = crispBalls[index];
  if (ball.classList.contains("is-flattened")) return false;
  ball.classList.add("is-flattened");
  sound("crisp-pop");
  const remaining = crispBalls.filter(ball => !ball.classList.contains("is-flattened")).length;
  $("play-announcement").textContent = remaining ? `压扁一颗，还剩 ${remaining} 颗` : "三颗汤圆都压扁啦，重新冻一块可以再玩";
  return true;
}

function sampleCrispPress(touch, point, now, pinch) {
  let ballIndex = -1;
  let distance = .30;
  for (const [index, [x, y]] of crispBallPositions.entries()) {
    const gap = Math.hypot(point.x - x, point.y - y);
    if (!crispBalls[index].classList.contains("is-flattened") && gap < distance) {
      distance = gap;
      ballIndex = index;
    }
  }
  if (touch.ballIndex !== ballIndex) {
    touch.ballIndex = ballIndex;
    touch.ballSince = now;
  }
  const duration = now - touch.startedAt;
  const travel = Math.hypot(point.dragX, point.dragY);
  const force = Math.min(1.32, duration / 220 + travel * 2.4 + pinch * 3.6);
  const threshold = 1 + Math.max(0, distance - .12) * 1.45;
  // Keep the first push firm, then let the whole pouch give as the shell cracks.
  const movedOn = !touch.lastPop || Math.hypot(point.x - touch.lastPop[0], point.y - touch.lastPop[1]) >= .105;
  if (ballIndex >= 0 && movedOn && duration >= 70 && force >= threshold && now - touch.ballSince >= 75) {
    if (popCrispBall(ballIndex)) {
      touch.yieldedAt = now;
      touch.lastPop = [point.x, point.y];
    }
  }
  const rebound = Math.max(0, 1 - (now - (touch.yieldedAt ?? -Infinity)) / 205);
  const soft = touch.yieldedAt || ballIndex < 0;
  point.intensity = soft
    ? .21 + .79 * Math.min(1, force) + .36 * rebound
    : .17 + .36 * Math.min(1, force / threshold);
  point.pinch = pinch;
}

function moveCrispBalls(points) {
  crispBalls.forEach((ball, index) => {
    const [x, y] = crispBallPositions[index];
    let tx = 0;
    let ty = 0;
    for (const point of points) {
      const dx = x - point.x;
      const dy = y - point.y;
      const weight = Math.exp(-(dx * dx + dy * dy) / .19) * point.intensity;
      tx += weight * (dx * .23 + (point.dragX ?? 0) * .13);
      ty += weight * (dy * .23 + (point.dragY ?? 0) * .13);
    }
    // Translate independently of the existing flatten animation.
    ball.style.translate = points.length
      ? `${Math.max(-49, Math.min(49, tx * 500))}% ${Math.max(-49, Math.min(49, ty * 500))}%`
      : "";
  });
}

function drawCrispPouch(points) {
  moveCrispBalls(points);
  if (!points.length) {
    iceBody.style.removeProperty("--crisp-pouch");
    iceBody.style.removeProperty("--crisp-folds");
    return;
  }

  let total = 0;
  let shiftX = 0;
  let shiftY = 0;
  let axisXX = 0;
  let axisXY = 0;
  let axisYY = 0;
  let pinch = 0;
  const folds = [];
  for (const point of points) {
    const pressure = point.intensity * point.strength;
    const dx = point.x - .5;
    const dy = point.y - .5;
    const dragX = point.dragX ?? 0;
    const dragY = point.dragY ?? 0;
    const length = Math.hypot(dx, dy);
    const [nx, ny] = point.axis ?? (length > .07 ? [dx / length, dy / length] : [0, 1]);
    axisXX += nx * nx * pressure;
    axisXY += nx * ny * pressure;
    axisYY += ny * ny * pressure;
    shiftX += (-dx * .22 + dragX * .40) * pressure;
    shiftY += (-dy * .22 + dragY * .40) * pressure;
    total += pressure;
    pinch = Math.max(pinch, (point.pinch ?? 0) * point.intensity);
    const shadow = Math.min(.51, pressure * .32);
    const light = Math.min(.75, pressure * .42);
    folds.push(`radial-gradient(ellipse 29% 16% at ${point.x * 100}% ${point.y * 100}%, rgba(111,64,13,${shadow}), rgba(156,101,22,${shadow * .5}) 32%, transparent 55%, rgba(255,245,195,${light}) 62%, transparent 75%)`);
  }
  const compression = Math.min(.36, total * .185 + pinch * .31);
  const bulge = compression * .64;
  const spread = compression + bulge;
  const alongX = 1 + bulge - spread * axisXX / total;
  const alongY = 1 + bulge - spread * axisYY / total;
  const shear = -spread * axisXY / total;
  const tx = 100 * Math.max(-.21, Math.min(.21, shiftX));
  const ty = 100 * Math.max(-.21, Math.min(.21, shiftY));
  iceBody.style.setProperty("--crisp-pouch", `translate(${tx}%, ${ty}%) matrix(${alongX},${shear},${shear},${alongY},0,0)`);
  iceBody.style.setProperty("--crisp-folds", folds.join(","));
}

function drawDeformation(points) {
  const crisp = frozen === "crisp-gel";
  if (crisp) drawCrispPouch(points);
  if (!points.length) {
    iceContent.style.filter = "";
    iceBody.style.filter = "";
    bagImage.style.filter = "";
    $("bag-wrinkles").style.background = "";
    return;
  }
  const touchScale = materials[frozen]?.touchScale ?? 1;
  $("bag-wrinkles").style.background = points.map(point => {
    const x = (point.x + .18) / 1.36 * 100;
    const y = (point.y + .18) / 1.36 * 100;
    const alpha = Math.min(.55, .4 * point.intensity * point.strength);
    const tint = crisp ? "255,232,168" : "220,240,255";
    return `radial-gradient(ellipse ${21 * touchScale}% ${12 * touchScale}% at ${x}% ${y}%, transparent 35%, rgba(255,255,255,${alpha}) 38%, transparent 43%, rgba(${tint},${alpha * .55}) 56%, transparent 60%)`;
  }).join(",");
  const width = displacementCanvas.width;
  const map = displacementContext.createImageData(width, width);
  const redOffsets = new Float32Array(width * width);
  const greenOffsets = new Float32Array(width * width);
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      let red = 128;
      let green = 128;
      for (const point of points) {
        const { intensity } = point;
        const dx = x / width * 1.7 - .35 - point.x;
        const dy = y / width * 1.7 - .35 - point.y;
        const distance = dx * dx + dy * dy;
        const influence = Math.exp(-distance / ((crisp ? .025 : .018) * touchScale * touchScale)) * intensity * point.strength;
        // Sampling away from the fingertip pulls the surface into a local dimple.
        red += dx * influence * (crisp ? 245 : 210);
        green += dy * influence * (crisp ? 245 : 210);
        // A soft downward press and a broader, outward cushion around it give
        // the surface depth without drawing an opaque fingerprint over ice.
        const radius = Math.sqrt(distance);
        const ringWidth = (crisp ? .20 : .075) * touchScale;
        const bulgeRadius = (crisp ? .32 : .19) * touchScale;
        const bulge = Math.exp(-(((radius - bulgeRadius) / ringWidth) ** 2)) * intensity * point.strength;
        red -= dx * bulge * (crisp ? 96 : 55);
        green -= dy * bulge * (crisp ? 86 : 35);
        green -= influence * 24 * touchScale;
        // Move the nearby edge inward and let the surface around it bulge.
        const horizontal = Math.abs(point.x - .5) >= Math.abs(point.y - .5);
        const edgePressure = Math.max(0, Math.min(1, (Math.max(Math.abs(point.x - .5), Math.abs(point.y - .5)) - .12) / .25));
        if (horizontal) red += Math.sign(point.x - .5) * influence * 32 * edgePressure;
        else green += Math.sign(point.y - .5) * influence * 32 * edgePressure;
        if (point.dragX || point.dragY) {
          const nearX = x / width * 1.7 - .35 - (point.startX + point.dragX * .55);
          const nearY = y / width * 1.7 - .35 - (point.startY + point.dragY * .55);
          // The grabbed corner follows the finger, while the pull falls away
          // quickly across the rest of the object.
          const grip = Math.exp(-(nearX * nearX + nearY * nearY) / ((crisp ? .16 : .07) * touchScale * touchScale));
          red -= point.dragX * 255 * .48 * touchScale * grip * intensity;
          green -= point.dragY * 255 * .48 * touchScale * grip * intensity;
        }
      }
      const index = y * width + x;
      redOffsets[index] = (red - 128) / 255;
      greenOffsets[index] = (green - 128) / 255;
    }
  }
  function writeMap() {
    for (let index = 0; index < width * width; index++) {
      const pixel = index * 4;
      map.data[pixel] = 128 + redOffsets[index] * 255;
      map.data[pixel + 1] = 128 + greenOffsets[index] * 255;
      map.data[pixel + 2] = 128;
      map.data[pixel + 3] = 255;
    }
    displacementContext.putImageData(map, 0, 0);
    return displacementCanvas.toDataURL();
  }
  if (crisp) {
    repairDisplacement(redOffsets, greenOffsets, width);
    $("squish-map").setAttribute("href", writeMap());
    // Use one warp for the outer film and all its contents.
    iceBody.style.filter = "url(#squish-filter)";
    return;
  }
  const bagMapURL = writeMap();
  const dragging = points.some(point => Math.abs(point.dragX) + Math.abs(point.dragY) > .01);
  if (dragging) repairDisplacement(redOffsets, greenOffsets, width);
  const mapURL = dragging ? writeMap() : bagMapURL;
  $("squish-map").setAttribute("href", mapURL);
  $("bag-squish-map").setAttribute("href", bagMapURL);
  iceContent.style.filter = "url(#squish-filter)";
  if (bagged) bagImage.style.filter = "url(#bag-squish-filter) drop-shadow(0 1px 1px #397ab77a) drop-shadow(0 5px 6px #3272c438)";
}

function moveDeformation() {
  const rect = target.getBoundingClientRect();
  currentPress = [...touches].map(([id, point]) => ({
    id,
    x: Math.max(0, Math.min(1, (point.x - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (point.y - rect.top) / rect.height)),
    startX: Math.max(0, Math.min(1, (point.startX - rect.left) / rect.width)),
    startY: Math.max(0, Math.min(1, (point.startY - rect.top) / rect.height)),
    dragX: Math.max(bagged ? -.23 : -.46, Math.min(bagged ? .23 : .46, (point.x - point.startX) / rect.width)),
    dragY: Math.max(bagged ? -.23 : -.46, Math.min(bagged ? .23 : .46, (point.y - point.startY) / rect.height)),
    strength: { soft: 1, slow: 1.15, springy: .78 }[feel]
      * Math.min(1.3, 1 + Math.hypot(point.x - point.startX, point.y - point.startY) / 240),
  }));
  const now = performance.now();
  let compression = 0;
  let pinchAxis;
  if (touches.size === 2 && initialPinchDistance) {
    const [first, second] = touches.values();
    const dx = first.x - second.x;
    const dy = first.y - second.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 1) pinchAxis = [dx / distance, dy / distance];
    const pinchScale = frozen === "crisp-gel" ? .94 : .7;
    compression = Math.max(0, Math.min(.3, (initialPinchDistance - distance) / rect.width * pinchScale)) * (materials[frozen]?.touchScale ?? 1);
  }
  if (frozen === "crisp-gel") {
    for (const point of currentPress) {
      point.axis = pinchAxis;
      sampleCrispPress(touches.get(point.id), point, now, compression);
    }
  }
  renderPresses(now);
  if (frozen !== "crisp-gel" && touches.size === 2 && initialPinchDistance) {
    iceBody.style.setProperty("--stretch", String(1 - compression));
    iceBody.style.setProperty("--squash", String(1 + compression * .5));
  }
}

function renderPresses(now = performance.now()) {
  const points = currentPress.map(point => ({ ...point, intensity: point.intensity ?? pressureIntensity }));
  recoveringPresses = recoveringPresses.filter(recovery => {
    if (recovery.playBagRelease && now >= recovery.start) {
      recovery.playBagRelease = false;
      sound("bag-slow-release");
    }
    const progress = recovery.duration
      ? Math.max(0, Math.min(1, (now - recovery.start) / recovery.duration)) : 1;
    if (progress >= 1) return false;
    for (const point of recovery.points) {
      const intensity = (point.intensity ?? recovery.pressure) * (1 - progress) ** recovery.exponent;
      if (intensity > .002) points.push({ ...point, intensity });
    }
    return true;
  });
  drawDeformation(points);
  if (recoveringPresses.length && !recoveryFrame) {
    recoveryFrame = requestAnimationFrame(time => {
      recoveryFrame = undefined;
      renderPresses(time);
    });
  }
}

function startRecovery(points) {
  if (!points.length) return;
  const now = performance.now();
  const slow = feel === "slow";
  const crisp = frozen === "crisp-gel";
  const hold = slow && !reduceMotion.matches
    ? (crisp ? 85 : Math.max(0, 1000 - Math.max(0, now - pressStartedAt - 320))) : 0;
  const duration = crisp ? { soft: 660, slow: 1440, springy: 380 }[feel]
    : { soft: 550, slow: 2600, springy: 340 }[feel];
  recoveringPresses.push({
    points,
    start: now + hold,
    duration: reduceMotion.matches ? 0 : duration,
    pressure: pressureIntensity,
    exponent: slow ? 1.2 : 2,
    playBagRelease: slow && bagged && !muted,
  });
}

function release(holdAtBottom = false) {
  clearInterval(holdTimer);
  clearTimeout(keyboardReleaseTimer);
  touches.clear();
  initialPinchDistance = 0;
  target.classList.remove("is-pressed");
  iceBody.style.removeProperty("--stretch");
  iceBody.style.removeProperty("--squash");
  cancelAnimationFrame(deformationFrame);
  if (holdAtBottom === true) startRecovery(currentPress);
  else if (holdAtBottom !== "cancel") {
    recoveringPresses = [];
    cancelAnimationFrame(recoveryFrame);
    recoveryFrame = undefined;
  }
  currentPress = [];
  renderPresses();
}

function freeze(item, announce = true) {
  release();
  clearTimeout(refreezeTimer);
  $("refreeze").disabled = false;
  frozen = item;
  crispBalls.forEach(ball => ball.classList.remove("is-flattened"));
  hits = 0;
  hitsToShatter = Math.random() < .5 ? 14 : 15;
  damage = 0;
  shattered = false;
  impactPoints = [];
  $("cracks").replaceChildren();
  const material = materials[item];
  arena.dataset.material = item.startsWith("custom-") ? "custom" : item;
  const filling = $("frozen-filling");
  const crackMask = material.frozenImage || material.image || "./assets/ice.webp";
  $("cracks").style.setProperty("--crack-mask", 'url("' + crackMask + '")');
  $("cracks").style.setProperty("--crack-size", materialSize(item, material));
  $("cracks").style.setProperty("--crack-offset", material.image ? "4%" : "0%");
  $("frozen-object").hidden = !material.image;
  arena.classList.toggle("has-frozen-object", Boolean(material.image));
  arena.classList.toggle("has-frozen-image", Boolean(material.frozenImage));
  arena.classList.toggle("has-custom-frozen", item.startsWith("custom-") && Boolean(material.frozenImage));
  if (material.image) {
    filling.src = material.frozenImage || material.image;
    $("frozen-object").style.setProperty("--frozen-mask", 'url("' + material.image + '")');
    $("filling-glints").style.setProperty("--frozen-mask", 'url("' + (material.frozenImage || material.image) + '")');
  }
  else filling.removeAttribute("src");
  $("specimen").textContent = material.name;
  effects.replaceChildren();
  hammerTool.classList.remove("is-striking");
  hammerTool.removeAttribute("style");
  updateArena();
  arena.classList.remove("is-freezing");
  clearTimeout(freezeTimer);

  if (announce) {
    void arena.offsetWidth;
    arena.classList.add("is-freezing");
    freezeTimer = window.setTimeout(() => arena.classList.remove("is-freezing"), 680);
    const area = arena.getBoundingClientRect();
    particles(area.left + area.width / 2, area.top + area.height * 0.48, 17, 115);
    $("play-announcement").textContent = material.name + "冻好啦";
    sound("freeze");
  }
}

function changeMode(nextMode) {
  if (mode === nextMode) return;
  mode = nextMode;
  release();
  if (mode === "squeeze" && hits > 0) freeze(frozen, false);
  document.querySelectorAll(".mode").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  updateArena();
}

function particles(x, y, quantity, range) {
  if (reduceMotion.matches) return;
  const area = arena.getBoundingClientRect();
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < quantity; i++) {
    const flake = document.createElement("i");
    const angle = Math.random() * Math.PI * 2;
    const distance = range * (0.3 + Math.random() * 0.7);
    flake.className = "particle";
    flake.style.setProperty("--x", (x - area.left) + "px");
    flake.style.setProperty("--y", (y - area.top) + "px");
    flake.style.setProperty("--dx", (Math.cos(angle) * distance) + "px");
    flake.style.setProperty("--dy", (Math.sin(angle) * distance) + "px");
    flake.style.setProperty("--size", (3 + Math.random() * 12) + "px");
    flake.style.setProperty("--spin", Math.round(Math.random() * 380 - 190) + "deg");
    flake.addEventListener("animationend", () => flake.remove(), { once: true });
    fragment.append(flake);
  }
  effects.append(fragment);
}

function addCracks(x, y) {
  const rect = target.getBoundingClientRect();
  const centerX = Math.max(12, Math.min(308, (x - rect.left) / rect.width * 320));
  const centerY = Math.max(12, Math.min(308, (y - rect.top) / rect.height * 320));
  impactPoints.push({ x: centerX / 320, y: centerY / 320 });
  const cracks = $("cracks");
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.classList.add("impact-cracks");
  const rayCount = 3 + Math.floor(Math.random() * 2);
  const startAngle = Math.random() * Math.PI * 2;
  for (let i = 0; i < rayCount; i++) {
    let angle = startAngle + i * Math.PI * 2 / rayCount + (Math.random() - .5) * .5;
    let px = centerX;
    let py = centerY;
    let path = `M ${px.toFixed(1)} ${py.toFixed(1)}`;
    const segments = 3 + Math.floor(Math.random() * 3);
    const forks = [];
    for (let j = 0; j < segments; j++) {
      angle += (Math.random() - .5) * .65;
      const length = 7 + Math.random() * 11;
      px = Math.max(2, Math.min(318, px + Math.cos(angle) * length));
      py = Math.max(2, Math.min(318, py + Math.sin(angle) * length));
      path += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
      if (j > 0 && j < segments - 1 && Math.random() < .55) {
        forks.push({ x: px, y: py, angle: angle + (Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .5) });
      }
    }
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    line.classList.add("crack-main");
    line.setAttribute("d", path);
    group.append(line);
    for (const fork of forks) {
      const length = 9 + Math.random() * 13;
      const endX = Math.max(2, Math.min(318, fork.x + Math.cos(fork.angle) * length));
      const endY = Math.max(2, Math.min(318, fork.y + Math.sin(fork.angle) * length));
      const branch = document.createElementNS("http://www.w3.org/2000/svg", "path");
      branch.classList.add("crack-branch");
      branch.setAttribute("d", `M ${fork.x.toFixed(1)} ${fork.y.toFixed(1)} L ${endX.toFixed(1)} ${endY.toFixed(1)}`);
      group.append(branch);
    }
  }
  cracks.append(group);
}

function clipCell(polygon, point, other) {
  const a = 2 * (other.x - point.x);
  const b = 2 * (other.y - point.y);
  const c = other.x ** 2 + other.y ** 2 - point.x ** 2 - point.y ** 2;
  const output = [];
  for (let i = 0; i < polygon.length; i++) {
    const current = polygon[i];
    const next = polygon[(i + 1) % polygon.length];
    const currentDistance = a * current.x + b * current.y - c;
    const nextDistance = a * next.x + b * next.y - c;
    if (currentDistance <= 0) output.push(current);
    if ((currentDistance < 0 && nextDistance > 0) || (currentDistance > 0 && nextDistance < 0)) {
      const ratio = currentDistance / (currentDistance - nextDistance);
      output.push({ x: current.x + ratio * (next.x - current.x), y: current.y + ratio * (next.y - current.y) });
    }
  }
  return output;
}

function scatterIce() {
  if (reduceMotion.matches) return;
  const points = impactPoints.map((point) => ({
    x: Math.max(0, Math.min(1, point.x + (Math.random() - .5) * .16)),
    y: Math.max(0, Math.min(1, point.y + (Math.random() - .5) * .16)),
  }));
  while (points.length < 11) points.push({ x: Math.random(), y: Math.random() });
  const fragment = document.createDocumentFragment();
  for (const point of points) {
    let polygon = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    for (const other of points) {
      if (other !== point && polygon.length) polygon = clipCell(polygon, point, other);
    }
    if (polygon.length < 3) continue;
    const shard = document.createElement("i");
    shard.className = "shard";
    shard.style.clipPath = "polygon(" + polygon.map(vertex => (vertex.x * 100).toFixed(2) + "% " + (vertex.y * 100).toFixed(2) + "%").join(", ") + ")";
    shard.style.setProperty("--dx", ((point.x - .5) * (140 + Math.random() * 80)).toFixed(1) + "px");
    shard.style.setProperty("--dy", ((point.y - .5) * (140 + Math.random() * 80)).toFixed(1) + "px");
    shard.style.setProperty("--spin", ((Math.random() - .5) * 20).toFixed(1) + "deg");
    const image = materials[frozen].frozenImage || materials[frozen].image;
    if (image) {
      const size = materialSize(frozen, materials[frozen]);
      shard.style.background = 'url("' + image + '") 50% 58% / ' + size + ' ' + size + ' no-repeat';
      shard.style.maskImage = 'url("' + image + '")';
      shard.style.maskSize = size + " " + size;
      shard.style.maskPosition = "50% 58%";
      shard.style.maskRepeat = "no-repeat";
    }
    shard.addEventListener("animationend", () => shard.remove(), { once: true });
    fragment.append(shard);
  }
  effects.append(fragment);
}

function strike(x, y, fromKeyboard = false) {
  if (shattered) return;
  arena.classList.remove("is-freezing");
  hits++;
  damage = hits / hitsToShatter;
  shattered = hits >= hitsToShatter;
  addCracks(x, y);
  const area = arena.getBoundingClientRect();
  hammerTool.style.left = Math.min(area.width - 66, Math.max(7, x - area.left + 5)) + "px";
  hammerTool.style.top = Math.min(area.height - 78, Math.max(7, y - area.top - 33)) + "px";
  hammerTool.classList.remove("is-striking");
  void hammerTool.offsetWidth;
  hammerTool.classList.add("is-striking");
  particles(x, y, shattered ? 27 : 11, shattered ? 155 : 65);

  if (shattered) scatterIce();
  else if (!reduceMotion.matches) {
    iceBody.animate([
      { transform: "rotate(0deg)" },
      { transform: "rotate(-3deg) scale(.975, 1.02)" },
      { transform: "rotate(2deg)" },
      { transform: "rotate(0deg)" },
    ], { duration: 240, easing: "ease-out" });
  }
  if (shattered) {
    $("refreeze").disabled = true;
    refreezeTimer = window.setTimeout(() => {
      $("refreeze").disabled = false;
      if (fromKeyboard && shattered) $("refreeze").focus();
    }, 350);
  }
  updateArena();
  sound("hammer");
  sound(shattered ? "shatter" : "crack");
}

function squeezeSound() {
  const now = performance.now();
  if (now - lastSqueeze < 650) return;
  lastSqueeze = now;
  sound(!bagged ? "squeeze" : feel === "slow" ? "bag-slow-press" : "bag");
}

function squeeze() {
  cancelAnimationFrame(deformationFrame);
  deformationFrame = undefined;
  const progress = reduceMotion.matches ? 1 : Math.min(1, (performance.now() - pressStartedAt) / 320);
  pressureIntensity = .28 + .72 * (1 - (1 - progress) ** 2);
  moveDeformation();
  const crispSettling = frozen === "crisp-gel" && [...touches.values()].some(touch =>
    performance.now() - Math.max(touch.startedAt, touch.ballSince ?? 0, touch.yieldedAt ?? 0) < 350);
  if (touches.size && (progress < 1 || crispSettling)) deformationFrame = requestAnimationFrame(squeeze);
}

target.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || shattered) return;
  if (mode === "hammer") {
    strike(event.clientX, event.clientY);
    return;
  }
  arena.classList.remove("is-freezing");
  if (frozen === "crisp-gel" && touches.size >= 2) return;
  if (!touches.size && currentPress.length) release(true);
  target.setPointerCapture(event.pointerId);
  touches.set(event.pointerId, {
    x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY,
    startedAt: performance.now(),
  });
  if (touches.size === 1) {
    pressStartedAt = performance.now();
    target.classList.add("is-pressed");
    squeeze();
    lastSqueeze = -Infinity;
    squeezeSound();
    if (!bagged || feel !== "slow") holdTimer = window.setInterval(() => {
      const primary = touches.values().next().value;
      if (!primary) return;
      squeezeSound();
    }, 720);
    particles(event.clientX, event.clientY, bagged ? 3 : 6, 42);
  } else if (touches.size === 2) {
    const [first, second] = touches.values();
    initialPinchDistance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
    squeeze();
  }
});

target.addEventListener("pointermove", (event) => {
  const point = touches.get(event.pointerId);
  if (!point) return;
  point.x = event.clientX;
  point.y = event.clientY;
  if (!deformationFrame) deformationFrame = requestAnimationFrame(squeeze);
  if (Math.hypot(point.x - point.startX, point.y - point.startY) > 7) squeezeSound();
});

target.addEventListener("contextmenu", event => event.preventDefault());

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  target.addEventListener(type, (event) => {
    if (!touches.delete(event.pointerId)) return;
    if (!touches.size) release(type === "pointerup" ? true : "cancel");
    else if (touches.size === 1) {
      if (type === "pointerup") startRecovery(currentPress.filter(point => point.id === event.pointerId));
      const remaining = touches.values().next().value;
      remaining.startX = remaining.x;
      remaining.startY = remaining.y;
      initialPinchDistance = 0;
      iceBody.style.removeProperty("--stretch");
      iceBody.style.removeProperty("--squash");
      squeeze();
    }
  });
}

target.addEventListener("click", (event) => {
  if (event.detail !== 0) return;
  const rect = target.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  if (mode === "hammer") strike(x, y, true);
  else {
    if (touches.size) return;
    if (currentPress.length) release(true);
    const crispIndex = frozen === "crisp-gel"
      ? crispBalls.findIndex(ball => !ball.classList.contains("is-flattened")) : -1;
    if (crispIndex >= 0) popCrispBall(crispIndex);
    const [pressX, pressY] = crispBallPositions[crispIndex] ?? [.5, .5];
    target.classList.add("is-pressed");
    pressStartedAt = performance.now() - 320;
    pressureIntensity = 1;
    currentPress = [{
      x: pressX, y: pressY, startX: pressX, startY: pressY, dragX: 0, dragY: 0,
      strength: { soft: 1, slow: 1.15, springy: .78 }[feel],
    }];
    renderPresses();
    sound(!bagged ? "squeeze" : feel === "slow" ? "bag-slow-press" : "bag");
    keyboardReleaseTimer = window.setTimeout(() => release(true), 160);
  }
});

hammerTool.addEventListener("animationend", () => hammerTool.classList.remove("is-striking"));
window.addEventListener("blur", release);
$("sound").addEventListener("click", () => {
  muted = !muted;
  if (muted) stopSounds();
  try { localStorage.setItem("ice-lab-muted", String(muted)); } catch {}
  updateSound();
  sound("freeze");
});
$("bag-toggle").addEventListener("click", () => {
  release();
  bagged = !bagged;
  updateArena();
  if (bagged) sound("bag");
});
for (const button of document.querySelectorAll(".mode")) {
  button.addEventListener("click", () => changeMode(button.dataset.mode));
}
for (const button of document.querySelectorAll(".material[data-item]")) {
  button.addEventListener("click", () => showMaterial(button.dataset.item));
}
for (const id of ["stage-reset", "refreeze"]) {
  $(id).addEventListener("click", () => {
    freeze(frozen);
    if (id === "refreeze") target.focus({ preventScroll: true });
  });
}
$("freeze").addEventListener("click", () => {
  freeze(selection);
  if (window.matchMedia("(max-width: 830px)").matches) {
    arena.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth", block: "center" });
  }
});

const feelDescriptions = { soft: "轻轻一捏，柔软回弹", slow: "松手后，慢慢恢复形状", springy: "捏下去，弹回来" };
for (const button of document.querySelectorAll("[data-feel]")) {
  button.addEventListener("click", () => {
    release();
    feel = button.dataset.feel;
    $("feel-description").textContent = feelDescriptions[feel];
    document.querySelectorAll(".feel-option").forEach(option => {
      const selected = option === button;
      option.classList.toggle("is-active", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    updateArena();
  });
}

function libraryError(message) {
  $("library-error").textContent = message;
  $("library-error").hidden = !message;
}

async function refreshLibrary() {
  const refreshVersion = ++libraryRefreshVersion;
  try {
    const items = await listItems();
    const rendered = await Promise.all(items.map(async item => {
      const key = item.id + ":" + (item.iceRevision || "original");
      if (!frozenCache.has(key)) {
        const result = createFrozenOffThread(item.image).catch(() => {
          frozenCache.delete(key);
          return null;
        });
        frozenCache.set(key, result);
      }
      return frozenCache.get(key);
    }));
    if (refreshVersion !== libraryRefreshVersion) return false;
    const activeKeys = new Set(items.map(item => item.id + ":" + (item.iceRevision || "original")));
    for (const key of frozenCache.keys()) {
      if (!activeKeys.has(key)) frozenCache.delete(key);
    }
    const oldURLs = [...libraryURLs.values()].flat();
    libraryURLs.clear();
    for (const key of Object.keys(materials)) {
      if (key.startsWith("custom-")) delete materials[key];
    }
    const container = $("library-items");
    container.replaceChildren();
    items.forEach((item, index) => {
      const key = "custom-" + item.id;
      const url = URL.createObjectURL(item.image);
      const frozenURL = rendered[index] ? URL.createObjectURL(rendered[index].image) : null;
      libraryURLs.set(item.id, [url, ...(frozenURL ? [frozenURL] : [])]);
      materials[key] = { name: "我的捏捏 " + (index + 1), image: url, frozenImage: frozenURL, touchScale: rendered[index]?.touchScale ?? 1 };
      const entry = document.createElement("div");
      entry.className = "library-entry";
      const choose = document.createElement("button");
      choose.type = "button";
      choose.className = "library-select";
      choose.dataset.item = key;
      choose.setAttribute("aria-label", "选择我的捏捏 " + (index + 1));
      const image = document.createElement("img");
      image.src = url;
      image.alt = "";
      const label = document.createElement("span");
      label.textContent = "我的捏捏 " + (index + 1);
      choose.append(image, label);
      choose.addEventListener("click", () => showMaterial(key));
      const actions = document.createElement("div");
      actions.className = "library-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "编辑";
      edit.setAttribute("aria-label", "编辑我的捏捏 " + (index + 1));
      edit.addEventListener("click", async () => {
        try { await editor.edit(item); }
        catch { libraryError("图片无法打开，请重新上传。"); }
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "删除";
      remove.setAttribute("aria-label", "删除我的捏捏 " + (index + 1));
      remove.addEventListener("click", async () => {
        if (!window.confirm("确定删除这张捏捏素材吗？")) return;
        try {
          await deleteItem(item.id);
          await refreshLibrary();
          channel?.postMessage("updated");
        } catch { libraryError("删除失败，请重试。"); }
      });
      actions.append(edit, remove);
      entry.append(choose, actions);
      container.append(entry);
    });
    $("library-count").textContent = items.length + " / " + libraryLimit;
    $("library-empty").hidden = items.length > 0;
    if (!materials[selection]) selection = "ice";
    if (!materials[frozen]) freeze("ice", false);
    else if (frozen.startsWith("custom-")) {
      const current = materials[frozen];
      const frozenImage = current.frozenImage || current.image;
      $("frozen-filling").src = frozenImage;
      arena.classList.toggle("has-frozen-image", Boolean(current.frozenImage));
      arena.classList.toggle("has-custom-frozen", Boolean(current.frozenImage));
      $("cracks").style.setProperty("--crack-mask", 'url("' + frozenImage + '")');
      $("cracks").style.setProperty("--crack-size", materialSize(frozen, current));
      $("frozen-object").style.setProperty("--frozen-mask", 'url("' + materials[frozen].image + '")');
      $("filling-glints").style.setProperty("--frozen-mask", 'url("' + frozenImage + '")');
    }
    selectMaterial(selection);
    oldURLs.forEach(url => URL.revokeObjectURL(url));
    libraryError(rendered.includes(null) ? "部分素材的精细冰层加载失败，已显示基础冰层。可以刷新页面重试。" : "");
    return true;
  } catch {
    libraryError("捏捏库暂时不可用，请检查浏览器存储权限。");
    return false;
  }
}

const channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("ice-lab-library") : null;
channel?.addEventListener("message", () => { void refreshLibrary(); });
const editor = connectCutout(async (item) => {
  const saved = await saveItem(item);
  if (!await refreshLibrary()) await refreshLibrary();
  const key = "custom-" + saved.id;
  selectMaterial(key);
  freeze(key);
  if (window.matchMedia("(max-width: 830px)").matches) {
    $("cutout-dialog").addEventListener("close", () => {
      arena.scrollIntoView({ behavior: reduceMotion.matches ? "instant" : "smooth", block: "center" });
    }, { once: true });
  }
  channel?.postMessage("updated");
});
void refreshLibrary();

updateSound();
freeze("ice", false);
