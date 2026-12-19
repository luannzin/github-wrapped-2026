import { bake, type Voice, whiteNoise } from "@/beui/strike";

// Every sound is made here, from struck wood, marimba and glass: nothing to
// download, and everything pitched is in one scale, so any two notes agree.

const SCALE = [0, 2, 4, 7, 9]; // major pentatonic

/** How much faster the baked G4 plays to sound `step` steps up the scale. */
const pitch = (step: number) =>
  2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

// seconds, how much of the room, how long the room rings, the recipe
type Recipe = [number, number, number, (v: Voice) => void];

const RECIPES = {
  /** A square against a square. */
  wood: [
    0.12,
    0.1,
    0.3,
    (v) => {
      v.click({ freq: 2100, q: 0.9, decay: 0.004, gain: 0.35 });
      v.noise({ filter: "lowpass", freq: 900, decay: 0.02, gain: 0.25 });
      v.strike({
        freq: 330,
        material: "wood",
        bend: 1.3,
        decay: 0.085,
        gain: 0.9,
      });
    },
  ],
  /** The marimba: a G4 that everything pitched is played from. */
  bar: [
    0.65,
    0.16,
    0.6,
    (v) => {
      v.click({ freq: 2500, q: 1, decay: 0.004, gain: 0.14 });
      v.strike({ freq: 392, material: "mallet", decay: 0.55, gain: 0.7 });
      v.tone({ freq: 196, decay: 0.25, gain: 0.18 });
    },
  ],
  /** The same G, two octaves up, in glass. */
  glass: [
    1,
    0.3,
    1.4,
    (v) => {
      v.click({ freq: 5200, q: 2, decay: 0.003, gain: 0.1 });
      v.strike({ freq: 1568, material: "bell", decay: 0.8, gain: 0.35 });
      v.strike({
        freq: 1568,
        material: "glass",
        at: 0.012,
        decay: 0.3,
        gain: 0.15,
      });
    },
  ],
  /** Something big gives way. */
  boom: [
    0.95,
    0.28,
    1.5,
    (v) => {
      v.tone({ freq: 165, to: 36, glide: 0.3, decay: 0.85, gain: 1.1 });
      v.tone({
        type: "triangle",
        freq: 98,
        to: 49,
        glide: 0.2,
        decay: 0.4,
        gain: 0.35,
      });
      v.noise({
        filter: "lowpass",
        freq: 4200,
        to: 180,
        attack: 0.001,
        decay: 0.42,
        gain: 0.6,
      });
      for (const at of [0, 0.021, 0.047])
        v.strike({
          freq: 190 - at * 900,
          material: "wood",
          bend: 1.5,
          at,
          decay: 0.12,
          gain: 0.5,
        });
    },
  ],
  /** The next ground rolling in. */
  wave: [
    0.75,
    0.2,
    0.7,
    (v) => {
      v.noise({
        freq: 240,
        to: 1700,
        q: 0.7,
        attack: 0.2,
        decay: 0.42,
        gain: 0.6,
      });
      v.noise({
        filter: "lowpass",
        freq: 500,
        to: 120,
        attack: 0.09,
        decay: 0.5,
        gain: 0.5,
      });
    },
  ],
  /** A finger going down on a key, and coming up. */
  press: [
    0.1,
    0.1,
    0.3,
    (v) => {
      v.click({ freq: 2800, q: 1.8, decay: 0.005, gain: 0.5 });
      v.click({ freq: 4200, q: 2.5, at: 0.011, decay: 0.003, gain: 0.16 });
      v.strike({
        freq: 150,
        material: "wood",
        bend: 1.5,
        decay: 0.07,
        gain: 0.75,
      });
      v.strike({ freq: 1250, material: "plastic", decay: 0.022, gain: 0.14 });
    },
  ],
  lift: [
    0.06,
    0.1,
    0.3,
    (v) => {
      v.click({ freq: 4200, q: 2, decay: 0.003, gain: 0.4 });
      v.strike({ freq: 1200, material: "plastic", decay: 0.025, gain: 0.3 });
    },
  ],
} satisfies Record<string, Recipe>;

type Name = keyof typeof RECIPES;
const NAMES = Object.keys(RECIPES) as Name[];
const cook = (name: Name) => bake(...(RECIPES[name] as Recipe));

const LEVEL = 0.6;

/** Where everything that sounds goes through, so a crowd never distorts. */
function mixer(context: BaseAudioContext) {
  const out = context.createGain();
  const glue = context.createDynamicsCompressor();
  glue.threshold.value = -15;
  glue.knee.value = 12;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.16;
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -4;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  limit.release.value = 0.06;
  out.connect(glue).connect(limit).connect(context.destination);
  return out;
}

function strike(
  out: AudioNode,
  buffer: AudioBuffer,
  level: number,
  { at = 0, rate = 1, side = 0 },
) {
  const { context } = out;
  const source = context.createBufferSource();
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.value = level;
  pan.pan.value = Math.max(-1, Math.min(1, side)) * 0.6;
  source.connect(gain).connect(pan).connect(out);
  source.start(at);
}

/** A sound of a score. What has a pitch is told by its step of the scale, from
 *  G3, and the rest by how fast it goes. */
export type Note = {
  at: number; // seconds
  play: Name;
  step?: number;
  rate?: number;
  level: number;
  side?: number;
};

/** A whole score at once, in less time than it takes to hear it. */
export async function perform(score: Note[], seconds: number) {
  const context = new OfflineAudioContext(2, seconds * 48000, 48000);
  const out = mixer(context);
  const baked = await Promise.all(NAMES.map(cook));
  for (const { play, step, rate, level, ...how } of score)
    strike(out, baked[NAMES.indexOf(play)], level, {
      ...how,
      rate: step === undefined ? rate : pitch(step) / 2,
    });
  return context.startRendering();
}

export function createSound() {
  let context: AudioContext | undefined;
  let out: GainNode;
  let muted = false;
  let gone = false;
  const baked: Partial<Record<Name, AudioBuffer>> = {};
  // Cooked before the first tap, which is when browsers let a page be heard
  for (const name of NAMES)
    cook(name).then((buffer) => {
      baked[name] = buffer;
    }, console.error);

  function play(
    name: Name,
    level: number,
    { rate = 1, side = 0, late = 0 } = {},
  ) {
    const buffer = baked[name];
    if (!context || !buffer) return;
    strike(out, buffer, level, { rate, side, at: context.currentTime + late });
  }

  // The squares stop when the tab is hidden, and what they were playing would
  // hang in the air
  const hush = () =>
    void (document.hidden ? context?.suspend() : context?.resume());
  document.addEventListener("visibilitychange", hush);

  // Hundreds of squares land in the same second: each knock takes some room,
  // and what comes right after it is quieter or not heard at all
  let crowd = 0;
  let lastKnock = 0;
  let lastNote = 0;

  let riser:
    | {
        level: GainNode;
        tones: OscillatorNode[];
        air: AudioBufferSourceNode;
        body: BiquadFilterNode;
        breath: BiquadFilterNode;
        throb: OscillatorNode;
        depth: GainNode;
      }
    | undefined;

  return {
    /** Browsers only open the sound on a tap: call this from one. */
    wake() {
      if (gone) return;
      if (!context) {
        context = new AudioContext();
        out = mixer(context);
        out.gain.value = muted ? 0 : LEVEL;
      }
      if (context.state !== "running") void context.resume();
    },

    mute(value: boolean) {
      muted = value;
      if (context)
        out.gain.setTargetAtTime(muted ? 0 : LEVEL, context.currentTime, 0.02);
    },

    /** Wood on wood: big squares sound low. `side` is -1 (left) to 1. */
    knock(size: number, force: number, side: number) {
      const now = performance.now();
      const gap = now - lastKnock;
      if (gap < 14) return;
      lastKnock = now;
      crowd = crowd * Math.exp(-gap / 130) + 1;
      play("wood", (0.25 + 0.9 * force) / Math.sqrt(crowd), {
        rate: (1.05 / size ** 0.75) * (0.92 + Math.random() * 0.16),
        side,
      });
    },

    /** One bar of the marimba, `step` steps up the scale from G3. */
    note(step: number, level = 0.22, side = 0) {
      const now = performance.now();
      if (now - lastNote < 26) return;
      lastNote = now;
      play("bar", level, { rate: pitch(step) / 2, side });
    },

    /** Steps of the scale, rolled like a chord, with glass on top. */
    chord(steps: number[], level = 0.34) {
      steps.forEach((step, i) => {
        const late = i * 0.055;
        const side = (i / (steps.length - 1) - 0.5) * 1.2;
        play("bar", level, { rate: pitch(step) / 2, side, late });
        play("glass", level * 0.4, { rate: pitch(step) / 2, side, late });
      });
      play("bar", level, { rate: pitch(steps[0]) / 4 });
    },

    boom: (level = 0.85, rate = 1) => play("boom", level, { rate }),
    wave: () => play("wave", 0.3),
    press: () => play("press", 0.5),
    lift: () => play("lift", 0.35),
    /** A key of the keyboard, never twice the same. */
    type: () => play("lift", 0.3, { rate: 0.75 + Math.random() * 0.5 }),

    /** What builds up under a held finger, from 0 to 1. `null` ends it. */
    charge(progress: number | null) {
      if (!context) return;
      const now = context.currentTime;
      if (progress === null) {
        if (!riser) return;
        riser.level.gain.setTargetAtTime(0, now, 0.03);
        for (const node of [...riser.tones, riser.air, riser.throb])
          node.stop(now + 0.3);
        riser = undefined;
        return;
      }
      if (!riser) {
        const level = context.createGain();
        const body = context.createBiquadFilter();
        const breath = context.createBiquadFilter();
        const throb = context.createOscillator();
        const depth = context.createGain();
        const pulse = context.createGain();
        const air = context.createBufferSource();
        const thin = context.createGain();
        level.gain.value = 0;
        thin.gain.value = 0.35;
        body.type = "lowpass";
        breath.type = "bandpass";
        breath.Q.value = 1.4;
        pulse.gain.value = 1;
        air.buffer = whiteNoise(context);
        air.loop = true;
        const tones = [0, 1].map(() => {
          const tone = (context as AudioContext).createOscillator();
          tone.type = "triangle";
          tone.connect(body);
          tone.start();
          return tone;
        });
        air.connect(breath).connect(thin).connect(pulse);
        body.connect(pulse);
        throb.connect(depth).connect(pulse.gain);
        pulse.connect(level).connect(out);
        air.start();
        throb.start();
        riser = { level, tones, air, body, breath, throb, depth };
      }
      const set = (param: AudioParam, value: number) =>
        param.setTargetAtTime(value, now, 0.05);
      const base = 98 * 2 ** progress; // up an octave, from G2
      set(riser.tones[0].frequency, base);
      set(riser.tones[1].frequency, base * 1.503);
      set(riser.body.frequency, 240 + 1500 * progress ** 2);
      set(riser.breath.frequency, 400 + 3600 * progress ** 2);
      set(riser.throb.frequency, 4 + 5 * progress);
      set(riser.depth.gain, 0.1 + 0.2 * progress);
      set(riser.level.gain, 0.04 + 0.09 * progress);
    },

    destroy() {
      gone = true;
      document.removeEventListener("visibilitychange", hush);
      void context?.close();
      context = undefined;
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
