import { enhanceSubject } from "./image-enhance.js?v=14";

const $ = (id) => document.getElementById(id);
const makeCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
const modelSize = 320;
let worker;
let requestID = 0;
const requests = new Map();

function predict(pixels) {
  if (!worker) {
    worker = new Worker(new URL("./cutout-worker.js", import.meta.url), { type: "module" });
    worker.addEventListener("message", ({ data }) => {
      const request = requests.get(data.id);
      if (!request) return;
      requests.delete(data.id);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.alpha);
    });
    worker.addEventListener("error", (event) => {
      event.preventDefault();
      for (const request of requests.values()) request.reject(new Error("Cutout worker unavailable"));
      requests.clear();
      worker?.terminate();
      worker = undefined;
    });
  }
  return new Promise((resolve, reject) => {
    const id = ++requestID;
    requests.set(id, { resolve, reject });
    worker.postMessage({ id, pixels }, [pixels.buffer]);
  });
}

function modelInput(source) {
  const canvas = makeCanvas(modelSize, modelSize);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.fillStyle = "#fff";
  context.fillRect(0, 0, modelSize, modelSize);
  context.drawImage(source, 0, 0, modelSize, modelSize);
  return context.getImageData(0, 0, modelSize, modelSize).data;
}

function removeBorder(pixels) {
  const size = modelSize;
  const area = size * size;
  const alpha = new Uint8ClampedArray(area).fill(255);
  const queue = new Int32Array(area);
  const visited = new Uint8Array(area);
  const corners = [0, size - 1, area - size, area - 1];
  let next = 0;
  let total = 0;

  function enqueue(pixel) {
    if (visited[pixel]) return;
    visited[pixel] = 1;
    const i = pixel * 4;
    const matches = corners.some((corner) => {
      const c = corner * 4;
      return Math.hypot(pixels[i] - pixels[c], pixels[i + 1] - pixels[c + 1], pixels[i + 2] - pixels[c + 2]) < 49;
    });
    if (matches) {
      alpha[pixel] = 0;
      queue[total++] = pixel;
    }
  }

  for (let i = 0; i < size; i++) {
    enqueue(i);
    enqueue(area - size + i);
    enqueue(i * size);
    enqueue(i * size + size - 1);
  }
  while (next < total) {
    const i = queue[next++];
    if (i % size > 0) enqueue(i - 1);
    if (i % size < size - 1) enqueue(i + 1);
    if (i >= size) enqueue(i - size);
    if (i < area - size) enqueue(i + size);
  }
  if (total < area * .03 || total > area * .96) throw new Error("Background not found");
  return alpha;
}

export function connectCutout(onCommit) {
  const dialog = $("cutout-dialog");
  const canvas = $("cutout-canvas");
  const preview = canvas.getContext("2d", { willReadFrequently: true });
  const mask = makeCanvas(1, 1);
  const maskContext = mask.getContext("2d", { willReadFrequently: true });
  const fileInput = $("file");
  const upload = $("upload");
  const brush = $("brush-size");
  const status = $("editor-status");
  const autoButton = $("auto-cut");
  const history = [];
  let source;
  let editingId;
  let brushMode = "erase";
  let activePointer;
  let previousPoint;
  let revision = 0;
  let fileRevision = 0;
  let autoRevision = 0;
  let renderRequest = 0;

  function render() {
    renderRequest = 0;
    preview.clearRect(0, 0, canvas.width, canvas.height);
    preview.globalCompositeOperation = "source-over";
    preview.drawImage(source, 0, 0);
    preview.globalCompositeOperation = "destination-in";
    preview.drawImage(mask, 0, 0);
    preview.globalCompositeOperation = "source-over";
  }

  function scheduleRender() {
    if (!renderRequest) renderRequest = requestAnimationFrame(render);
  }

  function getMask() {
    return maskContext.getImageData(0, 0, mask.width, mask.height);
  }

  function remember() {
    if (history.length === 10) history.shift();
    history.push(getMask());
    $("undo-cut").disabled = false;
    revision++;
  }

  function fillMask() {
    maskContext.globalCompositeOperation = "source-over";
    maskContext.fillStyle = "#fff";
    maskContext.fillRect(0, 0, mask.width, mask.height);
  }

  function open(original, savedMask) {
    source = original;
    canvas.width = mask.width = source.width;
    canvas.height = mask.height = source.height;
    canvas.style.aspectRatio = source.width + " / " + source.height;
    history.length = 0;
    $("undo-cut").disabled = true;
    autoButton.disabled = false;
    revision++;
    autoRevision++;
    if (savedMask) maskContext.putImageData(savedMask, 0, 0);
    else fillMask();
    status.textContent = "";
    render();
    if (!dialog.open) dialog.showModal();
  }

  function applyAlpha(alpha) {
    const small = makeCanvas(modelSize, modelSize);
    const context = small.getContext("2d");
    const pixels = context.createImageData(modelSize, modelSize);
    for (let i = 0; i < alpha.length; i++) {
      const index = i * 4;
      pixels.data[index] = pixels.data[index + 1] = pixels.data[index + 2] = 255;
      pixels.data[index + 3] = alpha[i];
    }
    context.putImageData(pixels, 0, 0);
    maskContext.globalCompositeOperation = "source-over";
    maskContext.clearRect(0, 0, mask.width, mask.height);
    maskContext.imageSmoothingQuality = "high";
    maskContext.drawImage(small, 0, 0, mask.width, mask.height);
  }

  async function autoCut() {
    const editing = revision;
    const token = ++autoRevision;
    const original = source;
    autoButton.disabled = true;
    status.textContent = "正在识别主体，首次处理可能需要几秒…";
    let fallback = false;
    try {
      let alpha;
      try {
        alpha = await predict(modelInput(original));
      } catch {
        alpha = removeBorder(modelInput(original));
        fallback = true;
      }
      if (token !== autoRevision || !dialog.open || source !== original) return;
      if (editing !== revision) {
        if (status.textContent.startsWith("正在")) status.textContent = "已保留你刚才的画笔修改。";
        return;
      }
      remember();
      applyAlpha(alpha);
      render();
      status.textContent = fallback ? "已去除边缘背景，可以继续手动修边。" : "抠图完成，可以用画笔修边。";
    } catch {
      if (token === autoRevision && dialog.open) status.textContent = "没找到清晰的主体，可以用画笔擦除背景。";
    } finally {
      if (token === autoRevision) autoButton.disabled = false;
    }
  }

  async function load(file) {
    editingId = undefined;
    const currentFile = ++fileRevision;
    if (!file || (file.type && !file.type.startsWith("image/"))) {
      if (file) reportFileError("请选择一张图片。");
      return;
    }
    $("upload-error").hidden = true;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (currentFile !== fileRevision) return;
      const scale = Math.min(1, 880 / Math.max(image.naturalWidth, image.naturalHeight));
      const width = Math.max(1, Math.round(image.naturalWidth * scale));
      const height = Math.max(1, Math.round(image.naturalHeight * scale));
      const original = makeCanvas(width, height);
      const context = original.getContext("2d", { willReadFrequently: true });
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      let transparent = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 32) transparent++;
      }
      open(original);
      if (transparent / (width * height) > .025) status.textContent = "已保留图片的透明背景，可以继续修边。";
      else void autoCut();
    } catch {
      if (currentFile === fileRevision) reportFileError("这张图片无法打开，可以试试 JPG、PNG 或 WebP。");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function reportFileError(message) {
    $("upload-error").textContent = message;
    $("upload-error").hidden = false;
  }

  function paint(event, start = false) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * canvas.width;
    const y = (event.clientY - rect.top) / rect.height * canvas.height;
    const diameter = Math.max(2, Number(brush.value) / 100 * Math.min(canvas.width, canvas.height));
    maskContext.globalCompositeOperation = brushMode === "erase" ? "destination-out" : "source-over";
    maskContext.fillStyle = maskContext.strokeStyle = "#fff";
    if (start) {
      maskContext.beginPath();
      maskContext.arc(x, y, diameter / 2, 0, Math.PI * 2);
      maskContext.fill();
    } else {
      maskContext.lineWidth = diameter;
      maskContext.lineCap = "round";
      maskContext.beginPath();
      maskContext.moveTo(previousPoint.x, previousPoint.y);
      maskContext.lineTo(x, y);
      maskContext.stroke();
    }
    previousPoint = { x, y };
    scheduleRender();
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || activePointer !== undefined) return;
    event.preventDefault();
    activePointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    remember();
    status.textContent = "可以随时撤销，或切换画笔恢复边缘。";
    paint(event, true);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === activePointer) paint(event);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === activePointer) activePointer = undefined;
    });
  }

  async function useImage() {
    if ($("use-cutout").disabled) return;
    render();
    const { width, height } = canvas;
    const pixels = preview.getImageData(0, 0, width, height).data;
    let xMin = width;
    let yMin = height;
    let xMax = -1;
    let yMax = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4 + 3] < 12) continue;
        xMin = Math.min(xMin, x);
        xMax = Math.max(xMax, x);
        yMin = Math.min(yMin, y);
        yMax = Math.max(yMax, y);
      }
    }
    if (xMax < 0) {
      status.textContent = "画面被擦空了，恢复一些内容再试试。";
      return;
    }
    const output = makeCanvas(xMax - xMin + 1, yMax - yMin + 1);
    output.getContext("2d").drawImage(canvas, -xMin, -yMin);
    enhanceSubject(output);
    const button = $("use-cutout");
    const token = autoRevision;
    button.disabled = true;
    try {
      const blob = await new Promise((resolve) => output.toBlob(resolve, "image/png"));
      if (token !== autoRevision || !dialog.open) return;
      if (!blob) {
        status.textContent = "暂时无法保存这张抠图，请重试。";
        return;
      }
      const originalBlob = await new Promise((resolve) => source.toBlob(resolve, "image/png"));
      const maskBlob = await new Promise((resolve) => mask.toBlob(resolve, "image/png"));
      if (!originalBlob || !maskBlob) throw new Error("暂时无法保存这张抠图，请重试。");
      if (token !== autoRevision || !dialog.open) return;
      status.textContent = "正在保存到捏捏库…";
      await onCommit({ id: editingId, image: blob, original: originalBlob, mask: maskBlob });
      dialog.close();
    } catch (error) {
      status.textContent = error.message || "保存失败，请重试。";
    } finally {
      button.disabled = false;
    }
  }

  autoButton.addEventListener("click", autoCut);
  $("undo-cut").addEventListener("click", () => {
    const snapshot = history.pop();
    if (!snapshot) return;
    revision++;
    maskContext.putImageData(snapshot, 0, 0);
    $("undo-cut").disabled = !history.length;
    status.textContent = "已撤销上一步。";
    render();
  });
  $("original").addEventListener("click", () => {
    remember();
    fillMask();
    render();
    status.textContent = "已恢复原图。";
  });
  document.querySelectorAll("[data-brush]").forEach((button) => {
    button.addEventListener("click", () => {
      brushMode = button.dataset.brush;
      document.querySelectorAll("[data-brush]").forEach((tool) => tool.setAttribute("aria-pressed", String(tool === button)));
    });
  });
  brush.addEventListener("input", () => { $("brush-value").textContent = brush.value + "%"; });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    fileInput.value = "";
    void load(file);
  });
  upload.addEventListener("click", () => fileInput.click());
  for (const type of ["dragover", "dragleave", "drop"]) {
    upload.addEventListener(type, (event) => {
      event.preventDefault();
      upload.classList.toggle("is-dragging", type === "dragover");
      if (type === "drop") void load(event.dataTransfer.files[0]);
    });
  }
  $("close-editor").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    autoRevision++;
    activePointer = undefined;
  });
  $("use-cutout").addEventListener("click", useImage);

  return {
    async edit(item) {
      const loadImage = async (blob) => {
        const url = URL.createObjectURL(blob);
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          return image;
        } finally {
          URL.revokeObjectURL(url);
        }
      };
      const [original, savedMask] = await Promise.all([loadImage(item.original), loadImage(item.mask)]);
      const originalCanvas = makeCanvas(original.naturalWidth, original.naturalHeight);
      originalCanvas.getContext("2d").drawImage(original, 0, 0);
      const maskCanvas = makeCanvas(original.naturalWidth, original.naturalHeight);
      const context = maskCanvas.getContext("2d");
      context.drawImage(savedMask, 0, 0);
      editingId = item.id;
      open(originalCanvas, context.getImageData(0, 0, maskCanvas.width, maskCanvas.height));
    },
  };
}
