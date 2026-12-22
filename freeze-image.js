const size = 512;
const shellWidth = 42;
let texturePromise;

function canvas() {
  const element = document.createElement("canvas");
  element.width = element.height = size;
  return element;
}

async function loadBlob(blob) {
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
  texturePromise ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      texturePromise = undefined;
      reject(new Error("冰层素材加载失败"));
    };
    image.src = new URL("./assets/ice-texture.webp", import.meta.url).href;
  });
  return texturePromise;
}

function makeIceMask(subject) {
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

  const rim = canvas();
  const rimContext = rim.getContext("2d");
  const rimPixels = rimContext.createImageData(size, size);
  for (let y = 6; y < size - 6; y++) {
    for (let x = 6; x < size - 6; x++) {
      const i = (y * size + x) * 4;
      const alpha = smoothPixels.data[i + 3] / 255;
      const aboveLeft = smoothPixels.data[((y - 5) * size + x - 5) * 4 + 3] / 255;
      const belowRight = smoothPixels.data[((y + 5) * size + x + 5) * 4 + 3] / 255;
      const edge = Math.abs(aboveLeft - belowRight) * alpha;
      const light = Math.max(0, belowRight - aboveLeft);
      rimPixels.data[i] = 215 + light * 40;
      rimPixels.data[i + 1] = 240 + light * 15;
      rimPixels.data[i + 2] = 255;
      rimPixels.data[i + 3] = Math.min(230, edge * 140 + light * alpha * 90);
    }
  }
  rimContext.putImageData(rimPixels, 0, 0);
  return { mask, rim };
}

function maskLayer(layer, mask) {
  const context = layer.getContext("2d");
  context.globalCompositeOperation = "destination-in";
  context.drawImage(mask, 0, 0);
  context.globalCompositeOperation = "source-over";
}

export async function createFrozenImage(blob) {
  const [image, texture] = await Promise.all([loadBlob(blob), getTexture()]);
  const subject = canvas();
  const subjectContext = subject.getContext("2d");
  const scale = Math.min(340 / image.naturalWidth, 340 / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  subjectContext.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

  const { mask, rim } = makeIceMask(subject);
  const ice = canvas();
  const iceContext = ice.getContext("2d");
  iceContext.fillStyle = "rgba(172, 226, 245, .42)";
  iceContext.fillRect(0, 0, size, size);
  iceContext.globalAlpha = .34;
  iceContext.drawImage(texture, 0, 0, size, size);
  iceContext.globalAlpha = 1;
  maskLayer(ice, mask);

  const surface = canvas();
  const surfaceContext = surface.getContext("2d");
  surfaceContext.globalAlpha = .18;
  surfaceContext.drawImage(texture, 0, 0, size, size);
  surfaceContext.globalAlpha = 1;
  const frost = surfaceContext.createLinearGradient(0, 0, size, size);
  frost.addColorStop(0, "rgba(247, 253, 255, .38)");
  frost.addColorStop(.3, "rgba(247, 253, 255, 0)");
  frost.addColorStop(.7, "rgba(247, 253, 255, 0)");
  frost.addColorStop(1, "rgba(247, 253, 255, .33)");
  surfaceContext.fillStyle = frost;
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
  context.drawImage(subject, 0, 0);
  context.drawImage(surface, 0, 0);
  context.drawImage(rim, 0, 0);
  return new Promise((resolve, reject) => {
    output.toBlob(result => result ? resolve(result) : reject(new Error("冰层生成失败")), "image/png");
  });
}
