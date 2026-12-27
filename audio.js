let context;
let noise;
const sampleFiles = { hammer: "ice-tap-real", crack: "ice-crack-real", shatter: "ice-shatter-real", "crisp-pop": "crisp-pop", bag: "bag", "bag-slow-press": "bag-slow-press", "bag-slow-release": "bag-slow-release", squeeze: "squeeze" };
const sampleData = new Map();
const decodedSamples = new Map();
const playingSamples = new Set();
let soundGeneration = 0;

// Fetch in advance; decoding begins on the first user gesture, after the
// browser has allowed audio playback.
for (const name of new Set(Object.values(sampleFiles))) {
  sampleData.set(name, fetch(new URL(`./assets/sounds/${name}.mp3`, import.meta.url))
    .then(response => { if (!response.ok) throw new Error("音效加载失败"); return response.arrayBuffer(); })
    .catch(() => null));
}

export function stopSounds() {
  soundGeneration++;
  for (const source of playingSamples) {
    try { source.stop(); } catch {}
  }
  playingSamples.clear();
}

function playSample(type) {
  const name = sampleFiles[type];
  if (!name) return false;
  if (!decodedSamples.has(name)) {
    decodedSamples.set(name, sampleData.get(name).then(data => data ? context.decodeAudioData(data.slice(0)) : null).catch(() => null));
  }
  const generation = soundGeneration;
  const requestedAt = performance.now();
  decodedSamples.get(name).then(buffer => {
    if (!buffer || generation !== soundGeneration || performance.now() - requestedAt > 600) return;
    const start = context.currentTime + .005;
    const play = (delay, volume) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      source.playbackRate.value = .97 + Math.random() * .06;
      gain.gain.value = volume;
      source.connect(gain).connect(context.destination);
      playingSamples.add(source);
      source.onended = () => { playingSamples.delete(source); source.disconnect(); gain.disconnect(); };
      source.start(start + delay);
    };
    play(0, 1);
  });
  return true;
}

export function playSound(type) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  context ??= new AudioContext();
  if (context.state === "suspended") context.resume().catch(() => {});
  if (playSample(type)) return;
  if (!noise) {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }

  const now = context.currentTime + 0.012;

  function burst(delay, length, frequency, volume, filterType = "bandpass", sharpness = 1) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = now + delay;
    source.buffer = noise;
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = sharpness;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(start, Math.random() * 0.65, length);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  function tone(delay, length, frequency, endFrequency, volume, wave = "sine") {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = now + delay;
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + length);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }

  switch (type) {
    case "bag":
      for (let i = 0; i < 7; i++) {
        burst(i * 0.019, 0.029 + Math.random() * 0.034, 1450 + Math.random() * 3000, 0.035 + Math.random() * 0.073, "highpass");
      }
      burst(0.015, 0.13, 780, 0.06);
      break;
    case "crack":
    case "shatter": {
      const shatter = type === "shatter";
      burst(.045, .025, 2600, shatter ? .17 : .085, "bandpass", .8);
      burst(.062, .04, 1450, shatter ? .09 : .035);
      if (shatter) {
        for (let i = 0; i < 7; i++) {
          const delay = .085 + i * .032 + Math.random() * .02;
          const frequency = 1700 + Math.random() * 2800;
          burst(delay, .028 + Math.random() * .037, frequency, .12 / (1 + i * .28));
        }
      }
      break;
    }
    case "freeze":
      tone(0, 0.21, 750, 710, 0.055);
      tone(0.035, 0.27, 1122, 1050, 0.045);
      tone(0.073, 0.25, 1500, 1450, 0.026);
      burst(0.01, 0.18, 3940, 0.058, "highpass");
      break;
    default:
      burst(0, 0.062, 840, 0.13);
      burst(0.012, 0.063, 2150, 0.075);
      burst(0.049, 0.045, 2840, 0.053);
      tone(0, 0.097, 223, 115, 0.068);
  }
}
