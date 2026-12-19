// beUI's sound engine (see LICENSE), trimmed to what is used here and baked to
// buffers: hundreds of squares knock at once, and a buffer costs one node where
// the live recipe costs a dozen.
//
// A sound is built the way a real tap sounds: a contact click (a millisecond of
// filtered noise), a body that rings at a few inharmonic partials of its
// material and settles in pitch, and a little of a small room behind it.

type Tone = {
  type?: OscillatorType;
  /** Start frequency in Hz. */
  freq: number;
  /** End frequency in Hz; glides from `freq` over `glide`. */
  to?: number;
  glide?: number;
  /** Starts this many times higher and settles in about 15 ms, like a struck object. */
  bend?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
};

type Noise = {
  filter?: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
  at?: number;
  attack?: number;
  decay: number;
  gain: number;
};

// Partials as [frequency ratio, level], and how fast the high ones die. The
// ratios follow small struck objects: a free bar for wood and metal, a cup for
// glass, a tuned bar for the mallet.
const MATERIALS = {
  wood: {
    partials: [
      [1, 1],
      [2.76, 0.3],
      [5.4, 0.08],
    ],
    damping: 1.3,
  },
  plastic: {
    partials: [
      [1, 1],
      [2.43, 0.4],
      [4.86, 0.14],
    ],
    damping: 0.9,
  },
  glass: {
    partials: [
      [1, 1],
      [2.32, 0.42],
      [4.25, 0.2],
      [6.63, 0.08],
    ],
    damping: 0.55,
  },
  mallet: {
    partials: [
      [1, 1],
      [3.99, 0.2],
      [9.14, 0.05],
    ],
    damping: 0.8,
  },
  bell: {
    partials: [
      [1, 1],
      [2, 0.34],
      [2.76, 0.2],
      [5.4, 0.07],
    ],
    damping: 0.5,
  },
};

type Strike = {
  freq: number;
  material: keyof typeof MATERIALS;
  bend?: number;
  at?: number;
  decay: number;
  gain: number;
};

export type Voice = {
  tone(spec: Tone): void;
  noise(spec: Noise): void;
  /** The contact of a tap: 1-2 kHz is a soft knock, 3-5 kHz a crisp click. */
  click(spec: Omit<Noise, "decay"> & { decay?: number }): void;
  strike(spec: Strike): void;
};

const SILENT = 0.0001;
const SETTLE = 0.015;

export function whiteNoise(context: BaseAudioContext, seconds = 1) {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * seconds,
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A soft room: a few early reflections, then a tail that darkens as it fades. */
function roomOf(context: BaseAudioContext, seconds: number) {
  const rate = context.sampleRate;
  const length = Math.ceil(seconds * rate);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let smooth = 0;
    for (let i = Math.floor(0.004 * rate); i < length; i++) {
      const t = i / rate;
      const brightness = 0.7 * Math.exp(-t / (seconds * 0.27)) + 0.08;
      smooth += brightness * (Math.random() * 2 - 1 - smooth);
      samples[i] = smooth * Math.exp(-t / (seconds * 0.143));
    }
    for (let r = 0; r < 8; r++) {
      const at = Math.floor((0.005 + Math.random() * 0.022) * rate);
      samples[at] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - r * 0.05);
    }
  }
  return buffer;
}

function voiceIn(context: BaseAudioContext, output: AudioNode): Voice {
  // Partials above this only add hiss on small speakers, or alias near Nyquist
  const ceiling = Math.min(12000, context.sampleRate * 0.45);
  const white = whiteNoise(context);

  const envelope = (
    param: AudioParam,
    start: number,
    attack: number,
    decay: number,
    peak: number,
  ) => {
    param.setValueAtTime(0, start);
    param.linearRampToValueAtTime(Math.max(peak, SILENT), start + attack);
    param.exponentialRampToValueAtTime(SILENT, start + attack + decay);
  };

  const tone: Voice["tone"] = ({
    type = "sine",
    freq,
    to,
    glide,
    bend,
    at = 0,
    attack = 0.002,
    decay,
    gain,
  }) => {
    const oscillator = context.createOscillator();
    const level = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq * (bend ?? 1), at);
    if (bend !== undefined)
      oscillator.frequency.exponentialRampToValueAtTime(freq, at + SETTLE);
    if (to !== undefined)
      oscillator.frequency.exponentialRampToValueAtTime(
        to,
        at + Math.max(glide ?? attack + decay, SETTLE),
      );
    envelope(level.gain, at, attack, decay, gain);
    oscillator.connect(level).connect(output);
    oscillator.start(at);
    oscillator.stop(at + attack + decay + 0.02);
  };

  const noise: Voice["noise"] = ({
    filter = "bandpass",
    freq,
    to,
    q = 1,
    at = 0,
    attack = 0.002,
    decay,
    gain,
  }) => {
    const source = context.createBufferSource();
    const shape = context.createBiquadFilter();
    const level = context.createGain();
    source.buffer = white;
    source.loop = true;
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(freq, at);
    if (to !== undefined)
      shape.frequency.exponentialRampToValueAtTime(to, at + attack + decay);
    envelope(level.gain, at, attack, decay, gain);
    source.connect(shape).connect(level).connect(output);
    source.start(at, Math.random() * 0.5);
    source.stop(at + attack + decay + 0.02);
  };

  return {
    tone,
    noise,
    click: ({ q = 2, decay = 0.005, ...spec }) =>
      noise({ ...spec, q, decay, attack: 0.0005 }),
    strike({ freq, material, bend = 1.01, at = 0, decay, gain }) {
      const { partials, damping } = MATERIALS[material];
      for (const [ratio, level] of partials) {
        if (freq * ratio * bend > ceiling) continue;
        tone({
          // Real objects are never perfectly tuned
          freq: freq * ratio * (1 + (Math.random() * 2 - 1) * 0.003),
          bend,
          at,
          attack: 0.001,
          decay: decay / ratio ** damping,
          gain: gain * level,
        });
      }
    },
  };
}

/** Plays a recipe into a buffer. `room` is how much of it is heard, 0 (dry) to
 *  1, and `tail` how long that room rings. */
export async function bake(
  seconds: number,
  room: number,
  tail: number,
  build: (voice: Voice) => void,
): Promise<AudioBuffer> {
  const rate = 44100;
  const context = new OfflineAudioContext(
    2,
    Math.ceil((seconds + (room ? tail : 0)) * rate),
    rate,
  );
  const dry = context.createGain();
  dry.connect(context.destination);
  if (room) {
    const send = context.createGain();
    const walls = context.createConvolver();
    send.gain.value = room * 6; // the convolver comes out about 15 dB under
    walls.buffer = roomOf(context, tail);
    dry.connect(send).connect(walls).connect(context.destination);
  }
  build(voiceIn(context, dry));
  return context.startRendering();
}
