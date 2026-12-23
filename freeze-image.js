const size = 512;
const shellWidth = 48;
let texturePromise;

function canvas() {
  const element = typeof document === "undefined" ? new OffscreenCanvas(size, size) : document.createElement("canvas");
  element.width = element.height = size;
  return element;
}

async function loadBlob(blob) {
  if (typeof document === "undefined") return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function getTexture() {
  if (typeof document === "undefined") {
    texturePromise ??= fetch(new URL("./assets/ice-clear-texture.webp", import.meta.url))
      .then(response => { if (!response.ok) throw new Error("冰层素材加载失败"); return response.blob(); })
      .then(blob => createImageBitmap(blob));
    return texturePromise;
  }
  texturePromise ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      texturePromise = undefined;
      reject(new Error("冰层素材加载失败"));
    };
    image.src = new URL("./assets/ice-clear-texture.webp", import.meta.url).href;
  });
  return texturePromise;
}

function makeIceMask(subject, texture) {
  const source = subject.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, size, size);
  const distance = new Float32Array(size * size);
  const diagonal = Math.SQRT2;
  for (let i = 0; i < distance.length; i++) {
    distance[i] = source.data[i * 4 + 3] > 24 ? 0 : size * 2;
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      let d = distance[i];
      if (x > 0) d = Math.min(d, distance[i - 1] + 1);
      if (y > 0) {
        d = Math.min(d, distance[i - size] + 1);
        if (x > 0) d = Math.min(d, distance[i - size - 1] + diagonal);
        if (x < size - 1) d = Math.min(d, distance[i - size + 1] + diagonal);
      }
      distance[i] = d;
    }
  }
  for (let y = size - 1; y >= 0; y--) {
    for (let x = size - 1; x >= 0; x--) {
      const i = y * size + x;
      let d = distance[i];
      if (x < size - 1) d = Math.min(d, distance[i + 1] + 1);
      if (y < size - 1) {
        d = Math.min(d, distance[i + size] + 1);
        if (x > 0) d = Math.min(d, distance[i + size - 1] + diagonal);
        if (x < size - 1) d = Math.min(d, distance[i + size + 1] + diagonal);
      }
      distance[i] = d;
    }
  }

  const mask = canvas();
  const context = mask.getContext("2d");
  const pixels = context.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const d = distance[i];
      const alpha = Math.max(0, Math.min(1, shellWidth + .7 - d));
      const j = i * 4;
      pixels.data[j] = pixels.data[j + 1] = pixels.data[j + 2] = 255;
      pixels.data[j + 3] = alpha * 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  const softened = canvas();
  const softenedContext = softened.getContext("2d", { willReadFrequently: true });
  softenedContext.filter = "blur(7px)";
  softenedContext.drawImage(mask, 0, 0);
  softenedContext.filter = "none";
  const smoothPixels = softenedContext.getImageData(0, 0, size, size);
  for (let i = 3; i < smoothPixels.data.length; i += 4) {
    smoothPixels.data[i] = Math.max(0, Math.min(255, (smoothPixels.data[i] - 65) * 2.1));
  }
  context.putImageData(smoothPixels, 0, 0);

  const softenedSubject = canvas();
  const subjectContext = softenedSubject.getContext("2d", { willReadFrequently: true });
  subjectContext.filter = "blur(12px)";
  subjectContext.drawImage(subject, 0, 0);
  subjectContext.filter = "none";
  const softSubjectPixels = subjectContext.getImageData(0, 0, size, size).data;

  // A softly varying grain makes frost accumulate unevenly around the ice edge.
  const grainSource = canvas();
  grainSource.width = grainSource.height = 64;
  const grainContext = grainSource.getContext("2d");
  const grainPixels = grainContext.createImageData(64, 64);
  for (let i = 0; i < 64 * 64; i++) {
    const x = i % 64;
    const y = Math.floor(i / 64);
    const value = ((x * 374761393 + y * 668265263) ^ ((x + y * 64) * 1274126177)) >>> 0;
    grainPixels.data[i * 4] = grainPixels.data[i * 4 + 1] = grainPixels.data[i * 4 + 2] = value % 256;
    grainPixels.data[i * 4 + 3] = 255;
  }
  grainContext.putImageData(grainPixels, 0, 0);
  const grain = canvas();
  const grainSurface = grain.getContext("2d", { willReadFrequently: true });
  grainSurface.filter = "blur(3px)";
  grainSurface.drawImage(grainSource, 0, 0, size, size);
  grainSurface.filter = "none";
  const grainValues = grainSurface.getImageData(0, 0, size, size).data;

  const rim = canvas();
  const rimContext = rim.getContext("2d");
  const rimPixels = rimContext.createImageData(size, size);
  const crystal = canvas();
  const crystalContext = crystal.getContext("2d", { willReadFrequently: true });
  crystalContext.drawImage(texture, 0, 0, size, size);
  const crystalPixels = crystalContext.getImageData(0, 0, size, size);
  for (let i = 3; i < crystalPixels.data.length; i += 4) crystalPixels.data[i] = 0;
  const frost = canvas();
  const frostContext = frost.getContext("2d");
  const frostPixels = frostContext.createImageData(size, size);
  for (let y = 6; y < size - 6; y++) {
    for (let x = 6; x < size - 6; x++) {
      const i = (y * size + x) * 4;
      const pixelIndex = y * size + x;
      const alpha = smoothPixels.data[i + 3] / 255;
      const aboveLeft = smoothPixels.data[((y - 5) * size + x - 5) * 4 + 3] / 255;
      const belowRight = smoothPixels.data[((y + 5) * size + x + 5) * 4 + 3] / 255;
      const edge = Math.abs(aboveLeft - belowRight) * alpha;
      const light = Math.max(0, belowRight - aboveLeft);
      const edgeDepth = shellWidth - distance[pixelIndex];
      const onIce = distance[pixelIndex] > 1 && edgeDepth > 0;
      const thickness = Math.max(0, Math.min(1, distance[pixelIndex] / shellWidth));
      const transition = Math.max(0, Math.min(1, (distance[pixelIndex] - 1) / 9));
      // The high-contrast caustics stay in the transparent ice surrounding
      // the subject; the subject itself remains clearly visible through it.
      crystalPixels.data[i + 3] = alpha * transition * (.29 + .34 * thickness) * 255;
      const grainValue = grainValues[i] / 255;
      const variation = .68 + .32 * Math.sin(x * .071 + y * .039);
      const bandOffset = (grainValue - .5) * 4 + Math.sin(x * .036 - y * .021) * 2;
      const darkBand = onIce
        ? (Math.exp(-(((edgeDepth - 2 - bandOffset) / 3) ** 2)) * .2
          + Math.exp(-(((edgeDepth - 11 - bandOffset) / 5) ** 2)) * .13) * alpha * variation
        : 0;
      const lightBand = onIce
        ? Math.exp(-(((edgeDepth - 5 - bandOffset) / 3) ** 2)) * .32 * alpha * (.55 + .45 * grainValue)
        : 0;
      const shine = Math.min(.7, lightBand + light * alpha * .13 + edge * .08);
      const total = Math.min(.86, darkBand + shine);
      const whiteMix = total > 0 ? shine / (darkBand + shine) : 0;
      rimPixels.data[i] = 79 + whiteMix * 176;
      rimPixels.data[i + 1] = 112 + whiteMix * 143;
      rimPixels.data[i + 2] = 130 + whiteMix * 125;
      rimPixels.data[i + 3] = total * 255;

      const sourceAlpha = source.data[i + 3] / 255;
      const softAlpha = softSubjectPixels[i + 3] / 255;
      const aroundSubject = sourceAlpha * Math.max(0, 1 - softAlpha);
      const outerIce = Math.max(0, Math.min(1, (distance[pixelIndex] - 2) / 24));
      const topLeft = Math.exp(-((x - 100) ** 2 + (y - 105) ** 2) / 44000);
      const bottomRight = Math.exp(-((x - 405) ** 2 + (y - 410) ** 2) / 44000);
      const region = .08 + .92 * Math.max(topLeft, bottomRight);
      const texture = .35 + .65 * grainValues[i] / 255;
      const coverage = Math.min(.3, (outerIce * .34 + aroundSubject * .36) * region * texture);
      frostPixels.data[i] = 237;
      frostPixels.data[i + 1] = 249;
      frostPixels.data[i + 2] = 255;
      frostPixels.data[i + 3] = coverage * alpha * 255;
    }
  }
  rimContext.putImageData(rimPixels, 0, 0);
  frostContext.putImageData(frostPixels, 0, 0);
  crystalContext.putImageData(crystalPixels, 0, 0);
  return { mask, rim, frost, crystal };
}

function maskLayer(layer, mask) {
  const context = layer.getContext("2d");
  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0);
  context.globalCompositeOperation = "source-over";
}

export async function createFrozenImage(blob, { includeMetrics = false } = {}) {
  const [image, texture] = await Promise.all([loadBlob(blob), getTexture()]);
  const imageWidth = image.naturalWidth || image.width;
  const imageHeight = image.naturalHeight || image.height;
  const subject = canvas();
  const subjectContext = subject.getContext("2d");
  // Fit the visible subject rather than the source canvas, so transparent
  // margins in uploads do not make the finished squishy unexpectedly tiny.
  const sampleScale = Math.min(1, 768 / Math.max(imageWidth, imageHeight));
  const sample = canvas();
  sample.width = Math.max(1, Math.round(imageWidth * sampleScale));
  sample.height = Math.max(1, Math.round(imageHeight * sampleScale));
  const sampleContext = sample.getContext("2d", { willReadFrequently: true });
  sampleContext.drawImage(image, 0, 0, sample.width, sample.height);
  const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
  let minX = sample.width, minY = sample.height, maxX = -1, maxY = -1;
  for (let y = 0; y < sample.height; y++) {
    for (let x = 0; x < sample.width; x++) {
      if (pixels[(y * sample.width + x) * 4 + 3] <= 12) continue;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  if (maxX < 0) throw new Error("图片没有可见的主体");
  minX = Math.max(0, minX - 2); minY = Math.max(0, minY - 2);
  maxX = Math.min(sample.width - 1, maxX + 2); maxY = Math.min(sample.height - 1, maxY + 2);
  const sourceX = minX / sample.width * imageWidth;
  const sourceY = minY / sample.height * imageHeight;
  const sourceWidth = (maxX - minX + 1) / sample.width * imageWidth;
  const sourceHeight = (maxY - minY + 1) / sample.height * imageHeight;
  const aspect = Math.min(sourceWidth, sourceHeight) / Math.max(sourceWidth, sourceHeight);
  const touchScale = Math.max(.55, Math.min(1, .5 + aspect * .6));
  const scale = Math.min(360 / sourceWidth, 360 / sourceHeight);
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  subjectContext.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, (size - width) / 2, (size - height) / 2, width, height);

  const { mask, rim, frost, crystal } = makeIceMask(subject, texture);
  const ice = canvas();
  const iceContext = ice.getContext("2d");
  iceContext.fillStyle = "rgba(205, 231, 239, .12)";
  iceContext.fillRect(0, 0, size, size);
  // A softened, enlarged echo of the subject gives the surrounding ice a
  // little of the refraction visible at a thick transparent edge.
  iceContext.save();
  iceContext.globalAlpha = .16;
  iceContext.filter = "blur(5px)";
  iceContext.translate(size / 2, size / 2);
  iceContext.scale(1.16, 1.16);
  iceContext.drawImage(subject, -size / 2, -size / 2);
  iceContext.restore();
  iceContext.globalAlpha = 1;
  maskLayer(ice, mask);

  const surface = canvas();
  const surfaceContext = surface.getContext("2d");
  surfaceContext.globalAlpha = .045;
  surfaceContext.drawImage(texture, 0, 0, size, size);
  surfaceContext.globalAlpha = 1;
  const reflection = surfaceContext.createLinearGradient(0, 0, size, size);
  reflection.addColorStop(0, "rgba(255, 255, 255, .03)");
  reflection.addColorStop(.28, "rgba(255, 255, 255, .04)");
  reflection.addColorStop(.34, "rgba(255, 255, 255, .2)");
  reflection.addColorStop(.38, "rgba(255, 255, 255, .04)");
  reflection.addColorStop(1, "rgba(255, 255, 255, .02)");
  surfaceContext.fillStyle = reflection;
  surfaceContext.fillRect(0, 0, size, size);
  // Small translucent air bubbles add depth without hiding the subject.
  for (let i = 0; i < 16; i++) {
    const x = 48 + ((i * 137 + 21) % 416);
    const y = 48 + ((i * 191 + 67) % 416);
    const radius = 1.5 + (i % 4);
    surfaceContext.beginPath();
    surfaceContext.arc(x, y, radius, 0, Math.PI * 2);
    surfaceContext.strokeStyle = "rgba(255, 255, 255, .48)";
    surfaceContext.lineWidth = .8;
    surfaceContext.stroke();
  }
  maskLayer(surface, mask);

  const output = canvas();
  const context = output.getContext("2d");
  context.drawImage(ice, 0, 0);
  context.drawImage(crystal, 0, 0);
  context.drawImage(subject, 0, 0);
  context.drawImage(surface, 0, 0);
  context.drawImage(frost, 0, 0);
  context.drawImage(rim, 0, 0);
  if (typeof output.convertToBlob === "function") {
    const result = await output.convertToBlob({ type: "image/png" });
    image.close?.();
    return includeMetrics ? { image: result, touchScale } : result;
  }
  return new Promise((resolve, reject) => {
    output.toBlob(result => result ? resolve(includeMetrics ? { image: result, touchScale } : result) : reject(new Error("冰层生成失败")), "image/png");
  });
}
