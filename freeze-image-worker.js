import { createFrozenImage } from "./freeze-image.js?v=21";

self.addEventListener("message", async ({ data }) => {
  try {
    const result = await createFrozenImage(data.image, { includeMetrics: true });
    self.postMessage({ id: data.id, result });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error) });
  }
});
