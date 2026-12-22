import * as ort from "./assets/cutout/ort.wasm.min.mjs";

// U²-Netp weights distributed by rembg. Inference runs in this worker.
ort.env.wasm.numThreads = 1;

let model;
const size = 320;

self.addEventListener("message", async ({ data }) => {
  const { id, pixels } = data;
  try {
    model ??= ort.InferenceSession.create(
      new URL("./assets/cutout/u2netp.onnx", import.meta.url).href,
      { executionProviders: ["wasm"], graphOptimizationLevel: "all" },
    ).catch((error) => {
      model = undefined;
      throw error;
    });
    const session = await model;
    const input = new Float32Array(3 * size * size);
    const means = [0.485, 0.456, 0.406];
    const deviations = [0.229, 0.224, 0.225];
    const area = size * size;
    let brightest = 1;
    for (let i = 0; i < pixels.length; i += 4) {
      brightest = Math.max(brightest, pixels[i], pixels[i + 1], pixels[i + 2]);
    }
    for (let channel = 0; channel < 3; channel++) {
      for (let i = 0; i < area; i++) {
        input[channel * area + i] = (pixels[i * 4 + channel] / brightest - means[channel]) / deviations[channel];
      }
    }
    const results = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, size, size]) });
    const prediction = results[session.outputNames[0]].data;
    let min = 1;
    let max = 0;
    for (const value of prediction) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    if (max - min < 0.15) throw new Error("No distinct foreground predicted");

    const alpha = new Uint8ClampedArray(area);
    for (let i = 0; i < area; i++) {
      const value = (prediction[i] - min) / (max - min);
      alpha[i] = ((value - 0.14) / 0.72) * 255;
    }
    self.postMessage({ id, alpha }, [alpha.buffer]);
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
});
