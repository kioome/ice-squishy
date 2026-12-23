// Improve the subject only; keep its transparency and the surrounding ice intact.
export function enhanceSubject(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const frame = context.getImageData(0, 0, width, height);
  const data = frame.data;
  const histogram = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const light = Math.round(.2126 * data[i] + .7152 * data[i + 1] + .0722 * data[i + 2]);
    histogram[light]++;
    count++;
  }
  if (!count) return;
  let cumulative = 0;
  let median = 0;
  for (; median < 255; median++) {
    cumulative += histogram[median];
    if (cumulative >= count / 2) break;
  }
  // Lift darker subjects gently without washing out highlights or darkening
  // subjects which are already bright. Cap the change for unusual images.
  const safeMedian = Math.max(.04, median / 255);
  const gamma = Math.max(.72, Math.min(1, Math.log(.53) / Math.log(safeMedian)));
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i++) table[i] = Math.round(255 * Math.pow(i / 255, gamma));
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = table[data[i]], g = table[data[i + 1]], b = table[data[i + 2]];
    const light = .2126 * r + .7152 * g + .0722 * b;
    data[i] = light + (r - light) * 1.04;
    data[i + 1] = light + (g - light) * 1.04;
    data[i + 2] = light + (b - light) * 1.04;
  }
  context.putImageData(frame, 0, 0);

  // A modest unsharp mask works only inside opaque regions, avoiding halos
  // around the manually cut edges and preserving the original alpha channel.
  const blur = document.createElement("canvas");
  blur.width = width;
  blur.height = height;
  const blurContext = blur.getContext("2d", { willReadFrequently: true });
  blurContext.filter = "blur(1px)";
  blurContext.drawImage(canvas, 0, 0);
  const blurred = blurContext.getImageData(0, 0, width, height).data;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 245 || blurred[i + 3] < 245) continue;
      for (let c = 0; c < 3; c++) data[i + c] += (data[i + c] - blurred[i + c]) * .28;
    }
  }
  context.putImageData(frame, 0, 0);
}
