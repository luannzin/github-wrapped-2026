// Every sound is made here, from oscillators and noise: nothing to download,
// and the same year always sounds in the same scale.

const SCALE = [0, 2, 4, 7, 9]; // major pentatonic: any two notes agree
const ROOT = 196; // G3

const pitch = (step: number) =>
  ROOT * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

export function createSound() {
  let context: AudioContext | undefined;
  let out: GainNode;
  let noise: AudioBuffer;
  let muted = false;
  let voices = 0;
  let hum:
    | { gain: GainNode; low: OscillatorNode; high: OscillatorNode }
    | undefined;

  function note(
    frequency: number,
    loudness: number,
    length: number,
    type: OscillatorType = "sine",
    delay = 0,
  ) {
    if (!context) return;
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loudness, at + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + length);
    voices++;
    oscillator.onended = () => voices--;
    return oscillator;
  }

  function puff(loudness: number, length: number, cutoff: number) {
    if (!context) return;
    const at = context.currentTime;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = noise;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(cutoff / 8, at + length);
    gain.gain.setValueAtTime(loudness, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random() * 0.5, length);
  }

  return {
    /** Browsers only open the sound on a tap: call this from one. */
    wake() {
      if (!context) {
        context = new AudioContext();
        out = context.createGain();
        out.gain.value = muted ? 0 : 0.7;
        const limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.ratio.value = 8;
        out.connect(limiter).connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          samples[i] = Math.random() * 2 - 1;
      }
      if (context.state === "suspended") void context.resume();
    },

    mute(value: boolean) {
      muted = value;
      if (context)
        out.gain.setTargetAtTime(muted ? 0 : 0.7, context.currentTime, 0.02);
    },

    /** Wood on wood. Big squares sound low. */
    knock(step: number, force: number) {
      if (voices > 22) return;
      const loudness = Math.min(0.22, 0.03 + force * 0.19);
      note(pitch(step), loudness, 0.16 + force * 0.12);
      note(pitch(step) * 3.93, loudness * 0.35, 0.05);
    },

    /** A square clicking into its place. */
    tick(step: number, loudness = 0.09) {
      if (voices > 30) return;
      note(pitch(step), loudness, 0.11, "triangle");
    },

    /** The rising hum under a held finger, from 0 to 1. `null` ends it. */
    charge(progress: number | null) {
      if (!context) return;
      const now = context.currentTime;
      if (progress === null) {
        if (!hum) return;
        const { gain, low, high } = hum;
        gain.gain.setTargetAtTime(0, now, 0.04);
        low.stop(now + 0.3);
        high.stop(now + 0.3);
        hum = undefined;
        return;
      }
      if (!hum) {
        const gain = context.createGain();
        const filter = context.createBiquadFilter();
        const low = context.createOscillator();
        const high = context.createOscillator();
        gain.gain.value = 0;
        filter.type = "lowpass";
        filter.frequency.value = 900;
        low.type = "sawtooth";
        high.type = "sawtooth";
        low.connect(filter);
        high.connect(filter);
        filter.connect(gain).connect(out);
        low.start();
        high.start();
        hum = { gain, low, high };
      }
      const base = 55 * 2 ** (progress * 2);
      hum.low.frequency.setTargetAtTime(base, now, 0.05);
      hum.high.frequency.setTargetAtTime(base * 1.505, now, 0.05);
      hum.gain.gain.setTargetAtTime(0.04 + progress * 0.1, now, 0.05);
    },

    boom() {
      if (!context) return;
      const thump = note(150, 0.9, 0.7);
      thump?.frequency.exponentialRampToValueAtTime(
        34,
        context.currentTime + 0.35,
      );
      puff(0.5, 0.55, 5200);
    },

    /** Steps of the scale, rolled like a chord. */
    chord(steps: number[], loudness = 0.14) {
      steps.forEach((step, i) => {
        note(pitch(step), loudness, 1.1, "triangle", i * 0.045);
        note(pitch(step) * 2, loudness * 0.3, 0.5, "sine", i * 0.045);
      });
    },

    destroy() {
      void context?.close();
      context = undefined;
    },
  };
}

export type Sound = ReturnType<typeof createSound>;
