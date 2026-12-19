import * as THREE from "three";
import type { Pose } from "@/share/figures";
import { HEIGHT, type Print, type Spot, WIDTH } from "@/share/picture";
import type { Sticker } from "@/share/sticker";
import {
  FLAME,
  GRASS,
  INK,
  inkOn,
  LAWN,
  PAPER,
  shadesOn,
  sink,
} from "./colors";
import { createDeck, type Deck } from "./deck";
import { createFaces, type Face, type Front } from "./faces";
import type { Cell } from "./pets";
import { createPhysics } from "./physics";
import {
  around,
  type Box,
  bars,
  bubble,
  columnOf,
  deal,
  graph,
  number,
  rowOf,
  type Slot,
  tower,
  towers,
  word,
} from "./shapes";
import { createSheet, type Finger, type Sheet } from "./sheet";
import type { Sound } from "./sound";
import { BACK, createStudio, FRONT, unitOf } from "./studio";

// The one actor of the story: a little square per day of the year. A square is
// either loose, and physics moves it, or held, and a spring pulls it to its
// slot. Every scene below is only a list of who lets go and who gets held.

/** What rains on the door's bright lawn. */
const RAIN = ["#ffffff", "#c9f5d2", "#30a14e", "#216e39", "#0d4a22"];

/** The most room the pile takes, about a quarter of the screen: the words stand
 *  above it. */
const HEAP = 175;
const CHARGE_SECONDS = 3.4;
const PATIENCE = 2; // seconds fully charged before it bursts on its own

const ROTATIONS = symmetries();

/** The 24 ways a cube can sit and look the same. */
function symmetries(): THREE.Quaternion[] {
  const found: THREE.Quaternion[] = [];
  const quarter = Math.PI / 2;
  for (let x = 0; x < 4; x++)
    for (let y = 0; y < 4; y++)
      for (let z = 0; z < 4; z++) {
        const turn = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(x * quarter, y * quarter, z * quarter),
        );
        if (!found.some((known) => Math.abs(known.dot(turn)) > 0.999))
          found.push(turn);
      }
  return found;
}

/** Where some squares are in the world, how they turn, their three sides and
 *  their colour, one after the other. */
export type Crowd = {
  at: Float32Array;
  turn: Float32Array;
  size: Float32Array;
  color: Float32Array;
};

function crowdOf(mesh: THREE.InstancedMesh): Crowd {
  const { count, instanceColor } = mesh;
  const crowd = {
    at: new Float32Array(count * 3),
    turn: new Float32Array(count * 4),
    size: new Float32Array(count * 3),
    color: Float32Array.from(instanceColor?.array ?? []),
  };
  const matrix = new THREE.Matrix4();
  const [at, size] = [new THREE.Vector3(), new THREE.Vector3()];
  const turn = new THREE.Quaternion();
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < count; i++) {
    mesh.getMatrixAt(i, matrix);
    matrix.premultiply(mesh.matrixWorld).decompose(at, turn, size);
    // three gives a size of one to what has none
    if (!matrix.determinant()) size.setScalar(0);
    at.toArray(crowd.at, i * 3);
    turn.toArray(crowd.turn, i * 4);
    size.toArray(crowd.size, i * 3);
  }
  return crowd;
}

export function createStage(
  canvas: HTMLCanvasElement,
  {
    count,
    calm,
    sound,
    blind = false,
  }: {
    count: number;
    calm: boolean;
    sound: Sound;
    /** Nobody looks at it: it draws nothing and is asked for its shots. */
    blind?: boolean;
  },
) {
  const position = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3);
  const rotation = new Float32Array(count * 4);
  const spin = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const sizeTo = new Float32Array(count);
  const sizeSpeed = new Float32Array(count);
  const studio = createStudio(canvas, count, blind);
  const { renderer, scene, camera, squares, floor } = studio;
  const color = squares.instanceColor?.array as Float32Array;
  const matrices = squares.instanceMatrix.array as Float32Array;
  const faces = createFaces(scene);
  const colorTo = new Float32Array(count * 3);
  const goal = new Float32Array(count * 3);
  const goalTurn = new Float32Array(count * 4);
  const stiffness = new Float32Array(count);
  const damping = new Float32Array(count);
  const tickOnLanding = new Int16Array(count).fill(-1);
  const loose = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    rotation[i * 4 + 3] = 1;
    goalTurn[i * 4 + 3] = 1;
    stiffness[i] = 120;
    damping[i] = 16;
  }

  const physics = createPhysics({
    position,
    velocity,
    rotation,
    spin,
    size,
  });

  let unit = 1; // pixels per stage unit
  let width = 1;
  let height = 1;
  let distance = 1; // from the camera to the middle of the tray
  let time = 0;
  let haste = 1; // a tap makes a scene hurry
  let frozen = 0;
  let trauma = 0;
  let tasks: { at: number; run: () => void }[] = [];
  let levels: number[] = [];
  let counts: number[] = [];
  let heft = 1; // a year of busy days is made of smaller squares
  let teams: number[][] = [];
  let waiting = false; // the empty graph ripples until the days arrive
  let finger: Finger = null;
  let sheet: Sheet | null = null; // the card of the last screen
  let deck: Deck | null = null; // the ones that come in a pack
  let dropped: (Sheet | Deck)[] = []; // out of the screen, from a scene before
  let creature: Cell[] = []; // the animal the squares are being, if they are one
  let charge: {
    progress: number;
    joined: number;
    full: number;
    at: { x: number; y: number };
    turn: number;
    note: number; // when the next one sounds
    figure: number;
    onDay: (day: number) => void;
    onProgress: (progress: number) => void;
    onFull: () => void;
    onBurst: () => void;
  } | null = null;
  // The shape being built fills `home`, an element of the page: where each held
  // square belongs, worked out again whenever that element changes size
  let home: Element | null = null;
  let seen = new DOMRect(); // where that element was when the shape was built
  let shape: () => (Slot | undefined)[] = () => [];
  let slots: (Slot | undefined)[] = [];

  // What a scene does on every frame, besides its springs
  let script: ((dt: number) => void) | null = null;

  function build(next: typeof shape) {
    shape = next;
    seen = home?.getBoundingClientRect() ?? seen;
    slots = shape();
  }

  /** Who sits where: the first square of a group takes its first slot. */
  function seat(groups: number[][], seats: Slot[][]) {
    const places: (Slot | undefined)[] = Array(count);
    groups.forEach((group, g) => {
      group.forEach((i, place) => {
        places[i] = seats[g][place];
      });
    });
    return places;
  }

  // ---- what a square can do

  function later(seconds: number, run: () => void) {
    if (calm) run();
    else tasks.push({ at: time + seconds, run });
  }

  const swatch = new THREE.Color();
  function paint(i: number, shade: string, now = calm) {
    swatch.set(shade);
    swatch.toArray(colorTo, i * 3);
    if (now) swatch.toArray(color, i * 3);
  }

  /** Every square takes its day's shade on the ground of the scene. */
  function dress(ground: string) {
    const shades = shadesOn(ground);
    for (let i = 0; i < count; i++) paint(i, shades[levels[i] ?? 0]);
  }

  function aim(i: number) {
    const slot = slots[i];
    if (!slot) return;
    const p = i * 3;
    goal[p] = slot.x;
    goal[p + 1] = slot.y;
    goal[p + 2] = slot.z;
    sizeTo[i] = slot.s;
    if (calm) place(i, slot);
  }

  const turn = new THREE.Quaternion();
  /** Takes a square out of the physics and pulls it to its slot. */
  function hold(i: number, pull: number, bounce: number, tick = -1) {
    if (loose[i]) {
      loose[i] = 0;
      physics.hold(i);
    }
    const r = i * 4;
    stiffness[i] = pull;
    damping[i] = 2 * bounce * Math.sqrt(pull);
    tickOnLanding[i] = tick;
    turn.fromArray(rotation, r);
    let best = ROTATIONS[0];
    let closest = -1;
    for (const option of ROTATIONS) {
      const match = Math.abs(option.dot(turn));
      if (match > closest) {
        closest = match;
        best = option;
      }
    }
    best.toArray(goalTurn, r);
    aim(i);
  }

  function place(i: number, slot: Slot) {
    const p = i * 3;
    position[p] = slot.x;
    position[p + 1] = slot.y;
    position[p + 2] = slot.z;
    velocity.fill(0, p, p + 3);
    spin.fill(0, p, p + 3);
    rotation.set(goalTurn.subarray(i * 4, i * 4 + 4), i * 4);
    size[i] = slot.s;
    sizeTo[i] = slot.s;
    tickOnLanding[i] = -1;
  }

  function release(i: number, x = 0, y = 0, z = 0) {
    const p = i * 3;
    const half = size[i] / 2;
    velocity[p] += x;
    velocity[p + 1] += y;
    velocity[p + 2] += z;
    const clamp = THREE.MathUtils.clamp;
    position[p] = clamp(position[p], half - width / 2, width / 2 - half);
    position[p + 1] = Math.max(position[p + 1], half - height / 2);
    position[p + 2] = clamp(position[p + 2], BACK + half, FRONT - half);
    loose[i] = 1;
    physics.release(i);
  }

  let falling = 0; // steps still owed of a fall that nobody sees

  /** For those who asked for less motion: what is loose is only seen once it lies
   *  still. All at once it would hold back the screen they have just asked for. */
  function settle() {
    for (let i = 0; i < count; i++) {
      if (!loose[i]) continue;
      size[i] = sizeTo[i];
      physics.resizeSquare(i);
    }
    falling = 75;
  }

  /** As much of that fall as fits in some milliseconds. */
  function rush(milliseconds: number) {
    const until = performance.now() + milliseconds;
    for (; falling > 0 && performance.now() < until; falling--)
      physics.step(1 / 30, loose, () => {});
  }

  /** In the hand. Less motion is also this one. */
  const buzz = (milliseconds: number) =>
    !calm && navigator.vibrate?.(milliseconds);

  /** Anywhere over the screen, to come down from. */
  const above = (s: number): Slot => ({
    x: (Math.random() - 0.5) * (width - 1.5),
    y: height / 2 + 1 + Math.random() * height * 1.5,
    z: BACK + 0.8 + Math.random() * 2.4,
    s,
  });

  /** Where a square is heard, from -1 (left) to 1. */
  const side = (i: number) => (position[i * 3] / width) * 2;

  const tumble = (i: number, amount: number) => {
    for (let a = 0; a < 3; a++)
      spin[i * 3 + a] += (Math.random() - 0.5) * amount;
  };

  /** Everyone to the floor first, so that what comes next grows out of the pile. */
  function scatter(size = 0.62) {
    for (let i = 0; i < count; i++) {
      sizeTo[i] = size;
      tumble(i, 12);
      if (!calm) release(i, (Math.random() - 0.5) * 8, 4 + Math.random() * 6);
    }
  }

  /** The year's squares in as many groups, in the order of the days. */
  function split(parts: number[]) {
    let dealt = 0;
    return parts.map((part) => {
      const first = dealt;
      dealt += part;
      return Array.from({ length: part }, (_, i) => first + i);
    });
  }

  /** The ones that stand in a group jump towards the visitor. */
  function jump(group: number[], force: number) {
    if (calm) return;
    for (const i of group) if (!loose[i]) velocity[i * 3 + 2] += force;
  }

  /** Again until the next scene, so what is being read never looks switched off,
   *  but less and less often: no beat to sway to while reading. */
  function every(seconds: number, run: () => void) {
    if (calm) return;
    later(seconds, () => {
      run();
      every(seconds * 1.5, run);
    });
  }

  /** A wave runs through what stands, left to right. */
  function wave(force: number) {
    if (calm) return;
    for (let i = 0; i < count; i++)
      later((position[i * 3] / width + 0.5) * 0.45, () => {
        if (loose[i]) return;
        velocity[i * 3 + 2] += force;
        velocity[i * 3 + 1] += force / 2;
      });
  }

  /** The loose ones would bury a figure, or sit on it. A lid that began to fall at
   *  `since` sweeps them under its feet, and is as wide as the screen where only a
   *  thin wall of squares would fit beside it, or where the words are. */
  function press({ x, y, w, h }: Box, since: number) {
    const open = calm ? 0 : Math.max(0, 1 - (time - since) / 0.9);
    const beside = Math.abs(x) > 1; // on a phone lying down the words are there
    physics.obstacle({
      x,
      y: y - h / 2 + 50 + open * height,
      w: beside || width - w < 8 ? width * 2 : w,
      h: 100,
    });
  }

  /** Straight to where the lid would have swept it. */
  function tuck(i: number, under: number) {
    const y = Math.random() * (under + height / 2) - height / 2;
    place(i, { ...above(sizeTo[i]), y });
    release(i);
  }

  // ---- where a face goes

  /** At the top of a group, wherever its squares are on this frame. */
  const topOf = (group: number[]) => {
    const turned = new THREE.Quaternion();
    return (): Front | null => {
      const held = group.flatMap((i): Slot[] => {
        const [x, y, z] = position.subarray(i * 3, i * 3 + 3);
        return loose[i] ? [] : [{ x, y, z, s: size[i] }];
      });
      if (!held.length) return null;
      const { x, y, w, h } = around(held);
      const z = Math.max(...held.map((slot) => slot.z + slot.s / 2));
      // a push turns it away from how it stands, and the face goes with it
      const [first] = group;
      if (group.length === 1)
        turned
          .fromArray(goalTurn, first * 4)
          .conjugate()
          .premultiply(turn.fromArray(rotation, first * 4));
      return { x, y: y + (h - w) / 2, z, s: w, turn: turned };
    };
  };

  /** At the end of a tower, or of one lying down, that others still fly to or fall
   *  from: it goes by where they belong, and takes a moment to get there. */
  const tipOf = (group: number[], lying = false) => {
    let tip: number | null = null;
    let before = 0;
    return (): Front | null => {
      const held = group.flatMap((i) => (!loose[i] && slots[i]) || []);
      if (!held.length) return null;
      const { x, y, w, h } = around(held);
      // the last column of one lying down may not be whole
      const [long, s] = lying ? [w - held[0].s, h] : [h, w];
      if (long < s * (lying ? 1 : 0.5)) return null;
      const end = lying ? x - w / 2 + long : y + h / 2;
      tip = end + ((tip ?? end) - end) * Math.exp(-10 * (time - before));
      before = time;
      const z = Math.max(...held.map((slot) => slot.z + slot.s / 2));
      return lying
        ? { x: tip - s * 0.6, y, z, s }
        : { x, y: tip - s / 2, z, s };
    };
  };

  /** The graph lies flat on the page: on the back wall, drawn to look as big
   *  as its box. */
  const flat = (element = home) =>
    graph(count, boxOf(element)).map(({ x, y, s }) => {
      const z = BACK + s / 2;
      const nearer = 1 - z / distance;
      return { x: x * nearer, y: y * nearer, z, s: s * nearer };
    });

  /** The size a day falls with: the busier, the bigger. */
  function weight(i: number) {
    const most = Math.max(...counts, 1);
    return heft * (0.5 + 0.95 * Math.sqrt((counts[i] ?? 0) / most));
  }

  let made: ReturnType<typeof make> | null = null; // the last card, before its scene

  function make(print: Print, cells: Cell[]) {
    const card = createSheet(scene, squares, print, cells, calm, {
      slam() {
        sound.boom(0.9);
        trauma = 0.8;
        buzz(30);
        for (let i = 0; i < count; i++)
          if (loose[i]) physics.kick(i, 0, 4 + Math.random() * 10, 0);
      },
      stamp(line) {
        sound.boom(0.3, 1.9 - line * 0.05);
        sound.note(line + 2, 0.24, line % 2 ? 0.4 : -0.4);
        trauma = Math.max(trauma, 0.3);
        buzz(8);
      },
      land(hard) {
        sound.boom(hard, 1.9 - hard);
        trauma = Math.max(trauma, hard * 0.8);
      },
      jump() {
        sound.note(7, 0.26);
        later(0.09, () => sound.note(9, 0.26));
      },
      tilt: (step) => sound.note(step, 0.1),
    });
    renderer.compile(card.group, camera, scene);
    return { card, print };
  }

  /** Its pictures go to the graphics card one by one, or all would hang in the
   *  air. The ones that are already there cost nothing. */
  const load = (card: Sheet) =>
    card.maps.forEach((map, i) => {
      later(0.1 + i * 0.1, () => map && renderer.initTexture(map));
    });

  function begin() {
    made?.card.destroy();
    made = null;
    tasks = [];
    waiting = false;
    charge = null;
    script = null;
    creature = [];
    for (const cards of [sheet, deck]) {
      if (calm) cards?.destroy();
      else if (cards) {
        cards.leave();
        dropped.push(cards);
      }
    }
    sheet = deck = null;
    shape = () => [];
    slots = [];
    haste = 1;
    sound.charge(null);
    physics.obstacle(null);
    faces.wear([]);
  }

  // ---- the frame

  const error = new THREE.Quaternion();
  const target = new THREE.Quaternion();
  const current = new THREE.Quaternion();

  function springs(dt: number) {
    for (let i = 0; i < count; i++) {
      const p = i * 3;
      const r = i * 4;
      const growth = (sizeTo[i] - size[i]) * 260 - sizeSpeed[i] * 20;
      sizeSpeed[i] += growth * dt;
      const before = size[i];
      size[i] = Math.max(0.001, size[i] + sizeSpeed[i] * dt);
      if (loose[i]) {
        if (Math.abs(size[i] - before) > 0.0008) physics.resizeSquare(i);
        continue;
      }
      const k = stiffness[i];
      const c = damping[i];
      const x = goal[p] - position[p];
      const y = goal[p + 1] - position[p + 1];
      const z = goal[p + 2] - position[p + 2];
      velocity[p] += (x * k - velocity[p] * c) * dt;
      velocity[p + 1] += (y * k - velocity[p + 1] * c) * dt;
      velocity[p + 2] += (z * k - velocity[p + 2] * c) * dt;
      if (finger && !charge && !sheet) {
        const fx = position[p] - finger.x;
        const fy = position[p + 1] - finger.y;
        const far = Math.hypot(fx, fy) || 0.01;
        const reach = 1.5 + size[i];
        if (far < reach) {
          // a big one is heavy: a finger doesn't move it
          const push =
            ((1 - far / reach) * 260 * dt) / Math.max(1, size[i] ** 2);
          velocity[p] += (fx / far) * push;
          velocity[p + 1] += (fy / far) * push;
          velocity[p + 2] += push * 0.5;
          spin[p] -= (fy / far) * push * 0.8;
          spin[p + 1] += (fx / far) * push * 0.8;
        }
      }
      for (let a = 0; a < 3; a++) position[p + a] += velocity[p + a] * dt;

      current.fromArray(rotation, r);
      target.fromArray(goalTurn, r);
      error.copy(current).conjugate().premultiply(target);
      if (error.w < 0) error.set(-error.x, -error.y, -error.z, -error.w);
      const sine = Math.hypot(error.x, error.y, error.z);
      const pull =
        sine > 1e-5 ? (2 * Math.atan2(sine, error.w) * k * 0.8) / sine : 0;
      spin[p] += (error.x * pull - spin[p] * c) * dt;
      spin[p + 1] += (error.y * pull - spin[p + 1] * c) * dt;
      spin[p + 2] += (error.z * pull - spin[p + 2] * c) * dt;
      const half = dt / 2;
      const { x: qx, y: qy, z: qz, w: qw } = current;
      const sx = spin[p] * half;
      const sy = spin[p + 1] * half;
      const sz = spin[p + 2] * half;
      current
        .set(
          qx + sx * qw + sy * qz - sz * qy,
          qy + sy * qw + sz * qx - sx * qz,
          qz + sz * qw + sx * qy - sy * qx,
          qw - sx * qx - sy * qy - sz * qz,
        )
        .normalize()
        .toArray(rotation, r);

      if (tickOnLanding[i] >= 0 && Math.hypot(x, y, z) < size[i] * 0.6) {
        sound.note(tickOnLanding[i], 0.2, side(i));
        tickOnLanding[i] = -1;
      }
    }
  }

  /** Squares fly up one by one, in the order of the year, into a spinning ball. */
  function swirl(dt: number) {
    if (!charge) return;
    const was = charge.progress;
    charge.progress = Math.min(1, was + dt / CHARGE_SECONDS);
    const eager = charge.progress ** 1.7;
    const wanted = Math.ceil(eager * count);
    if (wanted > charge.joined) {
      for (let i = charge.joined; i < wanted; i++) {
        if (loose[i]) {
          loose[i] = 0;
          physics.hold(i);
        }
        stiffness[i] = 60 + Math.random() * 60;
        damping[i] = 1.15 * Math.sqrt(stiffness[i]);
        sizeTo[i] = 0.35 + 0.35 * weight(i);
      }
      charge.joined = wanted;
      charge.onDay(wanted - 1);
      // a little figure of three notes, climbing the scale faster and faster
      if (time > charge.note) {
        charge.note = time + 0.15 - eager * 0.09;
        charge.figure++;
        const step = Math.floor(eager * 11) + (charge.figure % 3) * 2;
        sound.note(step, 0.12 + eager * 0.12, Math.sin(charge.figure) * 0.7);
      }
    }
    charge.onProgress(charge.progress);
    charge.turn += calm ? 0 : dt * (1.5 + eager * 5);
    const tremble = calm ? 0 : charge.progress === 1 ? 0.26 : eager * 0.08;
    const { w, h } = boxOf(home);
    const radius =
      Math.min(3.3, w * 0.42, h * 0.38) *
      (0.3 + 0.7 * Math.cbrt(charge.joined / count));
    for (let i = 0; i < charge.joined; i++) {
      // Martin Roberts' R2 sequence: evenly spread over the sphere however many
      // have joined, so the ball is round from the first days on. Three shells.
      const up = 1 - 2 * ((i * 0.7548776662) % 1);
      const around =
        Math.PI * 2 * ((i * 0.569840291) % 1) +
        charge.turn * (1 + (i % 3) * 0.25);
      const ring = Math.sqrt(1 - up * up);
      const shell = radius * (1 - (i % 3) * 0.2);
      goal[i * 3] =
        charge.at.x +
        Math.cos(around) * ring * shell +
        (Math.random() - 0.5) * tremble;
      goal[i * 3 + 1] =
        charge.at.y + up * shell + (Math.random() - 0.5) * tremble;
      goal[i * 3 + 2] = Math.sin(around) * ring * shell;
    }
    sound.charge(eager);
    trauma = Math.max(trauma, eager * 0.28);
    if (charge.progress === 1) {
      if (was < 1) {
        buzz(25); // the finger is on the button, it can feel it
        charge.onFull();
      }
      charge.full += dt;
      if (charge.full > PATIENCE) charge.onBurst();
    }
  }

  function write(dt: number) {
    const blend = 1 - Math.exp(-11 * dt);
    for (let i = 0; i < count * 3; i++)
      color[i] += (colorTo[i] - color[i]) * blend;
    for (let i = 0; i < count; i++) {
      const r = i * 4;
      const p = i * 3;
      const m = i * 16;
      const x = rotation[r];
      const y = rotation[r + 1];
      const z = rotation[r + 2];
      const w = rotation[r + 3];
      let s = falling > 0 && loose[i] ? 0 : size[i];
      if (waiting)
        s *=
          1 + 0.5 * Math.max(0, Math.sin(time * 5 - columnOf(i) * 0.28)) ** 6;
      matrices[m] = (1 - 2 * (y * y + z * z)) * s;
      matrices[m + 1] = 2 * (x * y + z * w) * s;
      matrices[m + 2] = 2 * (x * z - y * w) * s;
      matrices[m + 4] = 2 * (x * y - z * w) * s;
      matrices[m + 5] = (1 - 2 * (x * x + z * z)) * s;
      matrices[m + 6] = 2 * (y * z + x * w) * s;
      matrices[m + 8] = 2 * (x * z + y * w) * s;
      matrices[m + 9] = 2 * (y * z - x * w) * s;
      matrices[m + 10] = (1 - 2 * (x * x + y * y)) * s;
      matrices[m + 12] = position[p];
      matrices[m + 13] = position[p + 1];
      matrices[m + 14] = position[p + 2];
      matrices[m + 15] = 1;
    }
    squares.instanceMatrix.needsUpdate = true;
    if (squares.instanceColor) squares.instanceColor.needsUpdate = true;
  }

  const sway = { x: 0, y: 0 };
  function look(dt: number) {
    const ease = 1 - Math.exp(-4 * dt);
    if (!calm) {
      sway.x += ((finger ? finger.x / width : 0) * 2.6 - sway.x) * ease;
      sway.y += ((finger ? finger.y / height : 0) * 1.8 - sway.y) * ease;
    }
    trauma = Math.max(0, trauma - dt * 1.7);
    const shake = calm ? 0 : trauma * trauma;
    camera.position.set(
      sway.x + Math.sin(time * 61) * shake * 0.5,
      sway.y + Math.sin(time * 47 + 2) * shake * 0.5,
      distance,
    );
    camera.lookAt(0, 0, 0);
    camera.rotateZ(Math.sin(time * 39) * shake * 0.02);
  }

  function advance(dt: number) {
    time += dt;
    const due = tasks.filter((task) => task.at <= time);
    if (due.length) {
      tasks = tasks.filter((task) => task.at > time);
      for (const task of due) task.run();
    }
    swirl(dt);
    sheet?.step(dt, finger);
    deck?.step(dt, finger);
    dropped = dropped.filter((cards) => {
      const gone = cards.step(dt, null);
      if (gone) cards.destroy();
      return !gone;
    });
    script?.(dt);
    physics.touch(finger && !charge && !sheet ? finger : null);
    if (falling > 0) rush(8);
    else
      physics.step(dt, loose, (i, force) => {
        const strength = Math.min(1, force / 3200);
        sound.knock(size[i], strength, side(i));
        if (size[i] > 1.5 && strength > 0.8)
          trauma = Math.min(0.8, trauma + 0.12);
      });
    springs(dt);
  }

  // A slow phone gets fewer pixels before it gets fewer frames
  let pixels = Math.min(window.devicePixelRatio, 2);
  let slow = 0;
  let last = 0;
  renderer.setAnimationLoop((now: number) => {
    // the page moves `home` without resizing it, and no observer tells
    const box = home?.getBoundingClientRect() ?? seen;
    if (
      home?.isConnected &&
      (box.x !== seen.x ||
        box.y !== seen.y ||
        box.width !== seen.width ||
        box.height !== seen.height)
    ) {
      seen = box;
      arrange();
    }
    const real = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    slow = real > 0.026 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && pixels > 1) {
      slow = 0;
      pixels = Math.max(1, pixels - 0.5);
      renderer.setPixelRatio(pixels);
    }
    if (frozen > 0) frozen -= real;
    else {
      // a late frame is made of small steps, so the springs never blow up
      const passed = real * haste;
      const steps = Math.ceil(passed * 40);
      for (let step = 0; step < steps; step++) advance(passed / steps);
      write(passed);
      // with less motion they are only open or shut
      if (calm) faces.step(9, 1, null);
      else faces.step(passed, time, finger);
    }
    look(real);
    renderer.render(scene, camera);
  });

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    unit = unitOf(w, h);
    width = w / unit;
    height = h / unit;
    distance = studio.fit(width, height);
    renderer.setPixelRatio(pixels);
    renderer.setSize(w, h, false);
    physics.resize(width, height);
    arrange();
    look(0);
    renderer.render(scene, camera); // a resized canvas is blank until drawn
  }

  function arrange() {
    slots = shape();
    for (let i = 0; i < count; i++) if (!loose[i]) aim(i);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // ---- the visitor's finger

  /** A point of the window, on the stage. The page scrolls when zoomed in. */
  const at = (x: number, y: number) => {
    const { left, top } = canvas.getBoundingClientRect();
    return {
      x: (x - left - canvas.clientWidth / 2) / unit,
      y: (top + canvas.clientHeight / 2 - y) / unit,
    };
  };
  const boxOf = (element: Element | null): Box => {
    const box = (element ?? canvas).getBoundingClientRect();
    return {
      ...at(box.left + box.width / 2, box.top + box.height / 2),
      w: box.width / unit,
      h: box.height / unit,
    };
  };
  /** Where each group stands. A poster has no page to measure: there they share
   *  its box, side by side, or one over the other with room for a name. */
  const lanesOf = (elements: Element[], down = false): Box[] => {
    if (home instanceof Element) return elements.map(boxOf);
    const { x, y, w, h } = boxOf(home);
    const of = elements.length;
    return elements.map((_, i) => {
      const along = (i + 0.5) / of - 0.5;
      return down
        ? { x, y: y - along * h, w, h: (h / of) * 0.56 }
        : { x: x + along * w, y, w: (w / of) * 0.84, h };
    });
  };
  let busy = false;
  const follow = (event: PointerEvent) => {
    if (!event.isPrimary) return; // a second finger would pull it out of the first
    // one that went down on a button is the button's until it leaves
    if (event.type === "pointerdown")
      busy = (event.target as Element).closest("button") !== null;
    if (event.pointerType === "mouse" || event.buttons)
      finger = {
        ...at(event.clientX, event.clientY),
        down: event.buttons > 0 && !busy,
      };
  };
  const lift = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    if (event.pointerType !== "mouse" || event.type === "pointerleave")
      finger = null;
    else if (finger) finger.down = false;
  };
  const listening = new AbortController();
  const { signal } = listening;
  window.addEventListener("pointermove", follow, { signal });
  window.addEventListener("pointerdown", follow, { signal });
  window.addEventListener("pointerup", lift, { signal });
  window.addEventListener("pointercancel", lift, { signal });
  document.documentElement.addEventListener("pointerleave", lift, { signal });

  // ---- the scenes

  return {
    count,
    /** GitHub's shade for each day, from 0 to 4. */
    get levels() {
      return levels;
    },

    /** The door: squares rain in behind the question. */
    rain() {
      begin();
      // a short screen gets a lower pile, or it would bury the question
      const scale = Math.cbrt(Math.min(1, canvas.clientHeight / 700));
      for (let i = 0; i < count; i++) {
        place(i, above((0.5 + Math.random() * 0.5) * scale));
        paint(i, RAIN[Math.floor(Math.random() * RAIN.length)], true);
        tumble(i, 8);
        release(i);
      }
      if (calm) settle();
    },

    /** A key was pressed: the pile jumps a little. */
    hop() {
      if (calm) return;
      for (let i = 0; i < count; i += 1 + Math.floor(Math.random() * 14))
        if (loose[i])
          physics.kick(i, (Math.random() - 0.5) * 4, 7 + Math.random() * 7, 0);
    },

    /** The graph with no days in it yet, rippling while GitHub answers. From
     *  here on every shape is built inside `element`. */
    empty(element: Element) {
      begin();
      counts = [];
      home = element;
      build(flat);
      const [blank] = shadesOn(PAPER);
      flat().forEach((slot, i) => {
        const entering = !loose[i] && size[i] < 0.01;
        if (entering) {
          place(i, { ...slot, s: 0.001 });
          paint(i, blank, true);
        }
        later(entering ? columnOf(i) * 0.012 : Math.random() * 0.45, () => {
          hold(i, 90 + Math.random() * 60, 0.62);
          paint(i, blank);
        });
      });
      later(0.9, () => {
        waiting = !calm;
      });
    },

    /** The real days arrive, week by week, as the tune of the year. */
    fill(year: { days: number[]; levels: number[] }, onDone: () => void) {
      // an answer kept since yesterday is a day short of the squares
      const fit = (values: number[]) =>
        Array.from({ length: count }, (_, i) => values[i] ?? 0);
      counts = fit(year.days);
      levels = fit(year.levels);
      heft = 1;
      const heap = counts.reduce((sum, _, i) => sum + weight(i) ** 3, 0);
      heft = Math.min(1, Math.cbrt(HEAP / heap));
      const start = waiting || calm ? 0 : 0.9;
      const weeks = columnOf(count - 1);
      const shades = shadesOn(PAPER);
      later(start, () => {
        waiting = false;
      });
      for (let i = 0; i < count; i++)
        later(start + columnOf(i) * 0.042, () => {
          paint(i, shades[levels[i]]);
          if (!calm && levels[i]) sizeSpeed[i] += sizeTo[i] * 14;
        });
      // two weeks to a note: the busier they were, the higher it is
      for (let week = 0; week <= weeks; week += 2)
        later(start + week * 0.042, () => {
          const both = levels.filter(
            (_, day) => columnOf(day) >> 1 === week >> 1,
          );
          const busy = both.reduce((a, b) => a + b, 0) / both.length;
          if (busy > 0.3)
            sound.note(Math.round(busy * 3), 0.24, (week / weeks) * 2 - 1);
        });
      later(start + weeks * 0.042 + 0.25, onDone);
    },

    /** How many times faster than life the scene goes, until the next one. */
    pace(times: number) {
      haste = times;
    },

    /** What was standing lets go, from the point that was hit outwards. With a
     *  small `scale` the pile it makes is a low one, and none of them flies over
     *  the question that is already up there. */
    collapse(x: number, y: number, ground = PAPER, scale = 1) {
      begin();
      dress(ground);
      if (calm) {
        // straight to the pile it would have made
        for (let i = 0; i < count; i++) {
          place(i, above(weight(i) * scale));
          tumble(i, 8);
          release(i);
        }
        return settle();
      }
      const from = at(x, y);
      trauma = 0.5;
      sound.boom();
      for (let i = 0; i < count; i++) {
        const dx = position[i * 3] - from.x;
        const dy = position[i * 3 + 1] - from.y;
        const far = Math.hypot(dx, dy) || 0.1;
        later(far * 0.035, () => {
          const force = 18 / (1 + far * 0.4);
          tumble(i, 30);
          // Each one heads for its own spot of the floor, or a whole week comes
          // down as a standing column
          const spot = (Math.random() - 0.5) * (width - 1.5);
          release(
            i,
            (dx / far) * force * 0.5 + (spot - position[i * 3]) * 1.2,
            (dy / far) * force * 0.5 + (4 + Math.random() * 16) * scale ** 2,
            Math.random() * 9,
          );
        });
        // each day takes its weight in the air, once there is room around it
        later(far * 0.035 + 0.35 + Math.random() * 0.25, () => {
          sizeTo[i] = weight(i) * scale;
        });
      }
    },

    /** Holding: the year gets counted, day by day, into a spinning ball. */
    charge(on: {
      onDay: (day: number) => void;
      onProgress: (progress: number) => void;
      onFull: () => void;
      onBurst: () => void;
    }) {
      // pressed while the graph was still coming down: the rest lets go now
      for (const task of tasks) task.run();
      tasks = [];
      charge = {
        progress: 0,
        joined: 0,
        full: 0,
        at: boxOf(home),
        turn: 0,
        note: 0,
        figure: 0,
        ...on,
      };
    },

    /** Let go too early: everything falls back. */
    drop() {
      const joined = charge?.joined ?? 0;
      begin();
      for (let i = 0; i < joined; i++) {
        sizeTo[i] = weight(i);
        release(i);
      }
      if (calm) settle();
    },

    /** Let go in time: the ball bursts and lands as the number. */
    burst(text: string, onLanded: () => void) {
      begin();
      build(() => number(text, count, boxOf(home)));
      const centre = boxOf(home);
      if (!calm) {
        frozen = 0.09;
        trauma = 1;
        sound.boom();
        buzz(60);
      }
      dress(GRASS);
      for (let i = 0; i < count; i++) {
        if (!calm) {
          const dx = position[i * 3] - centre.x;
          const dy = position[i * 3 + 1] - centre.y;
          const far = Math.hypot(dx, dy) || 0.1;
          const force = 20 + Math.random() * 26;
          tumble(i, 34);
          release(
            i,
            (dx / far) * force,
            (dy / far) * force + 6,
            (Math.random() - 0.5) * 20,
          );
        }
        later(0.42 + (i / count) * 0.75, () =>
          hold(i, 170, 0.6, i % 22 ? -1 : Math.floor((i / count) * 13)),
        );
      }
      later(1.25, onLanded);
      later(1.65, () => {
        sound.chord([0, 2, 4, 7]);
        wave(10);
        every(4.5, () => wave(6));
      });
    },

    /** Towers rise together; the small ones stop first. */
    race(
      elements: Element[],
      shares: number[],
      colors: string[],
      onGrow: (tower: number, done: number) => void,
      onDone: () => void,
    ) {
      begin();
      const parts = deal(shares, count);
      teams = split(parts);
      build(() => towers(parts, elements.map(boxOf)).flat());
      const tallest = Math.max(...parts);
      scatter();
      faces.wear(
        teams.map((team, tower) => ({
          on: tipOf(team),
          ink: inkOn(colors[tower]),
          awake: true,
        })),
      );
      teams.forEach((team, tower) => {
        team.forEach((i, floor) => {
          // the last two climb slower and slower: that is the suspense
          later(0.8 + 4 * (floor / tallest) ** 1.35, () => {
            paint(i, colors[tower]);
            const tick = floor % 8 ? -1 : Math.floor((floor / tallest) * 14);
            hold(i, 210, 0.7, tick);
            onGrow(tower, (floor + 1) / team.length);
          });
        });
      });
      later(5.1, onDone);
    },

    /** The winner becomes a speech bubble; the others fall apart around it. */
    crown(winner: number, ground: string) {
      begin();
      const won = teams[winner];
      const lost = teams.toSpliced(winner, 1).flat();
      build(() => seat([won], [bubble(won.length, boxOf(home))]));
      trauma = 0.7;
      sound.boom();
      const shades = shadesOn(ground, inkOn(ground));
      won.forEach((i, place) => {
        paint(i, shades[Math.max(2, levels[i])]); // words are written on it
        if (!calm) velocity[i * 3 + 1] += 14;
        const tick = place % 20 ? -1 : Math.floor((place / won.length) * 10);
        later(0.12 + (place / won.length) * 0.4, () =>
          hold(i, 190, 0.55, tick),
        );
      });
      const said = () => around(won.flatMap((i) => slots[i] ?? []));
      const { x, y, h } = said();
      for (const i of lost) {
        tumble(i, 14);
        const away = Math.sign(position[i * 3] - x) || 1;
        if (calm) tuck(i, y - h / 2);
        else release(i, away * Math.random() * 16, Math.random() * 10, 0);
        sizeTo[i] = 0.55;
      }
      const began = time;
      script = () => press(said(), began);
      // by now the losers are on their way down, and it lands among them
      later(0.6, () => {
        sound.chord([0, 2, 4, 5, 7]);
        trauma = Math.max(trauma, 0.45);
        every(4.5, () => wave(5));
      });
      if (calm) {
        script(0);
        settle();
      }
    },

    /** The graph again, stood on its side: a column per weekday, all the same
     *  height until the weaker ones shed their quiet days. */
    columns(
      elements: Element[],
      totals: number[],
      ground: string,
      onDone: () => void,
    ) {
      begin();
      dress(ground);
      const days = Array.from({ length: count }, (_, i) => i);
      const groups = totals.map((_, weekday) =>
        days
          .filter((i) => rowOf(i) === weekday)
          .sort((a, b) => counts[b] - counts[a]),
      );
      const parts = groups.map((group) => group.length);
      build(() => seat(groups, towers(parts, lanesOf(elements), 1)));
      for (let i = 0; i < count; i++)
        later((i / count) * 0.7 + Math.random() * 0.1, () =>
          hold(i, 130, 0.7, i % 24 ? -1 : Math.floor((i / count) * 8)),
        );
      const ranking = totals
        .map((_, weekday) => weekday)
        .sort((a, b) => totals[a] - totals[b]);
      const best = ranking.pop() ?? 0;
      // all of them up, watching whose turn it is, and each one that gives in
      // falls asleep
      const tops = groups.map((group) => tipOf(group));
      let turn: number | null = null;
      const week = tops.map(
        (on): Face => ({
          on,
          ink: INK,
          awake: true,
          to: () => (turn === null ? null : tops[turn]()),
        }),
      );
      later(0.9, () => faces.wear(week));
      let at = 1.5;
      ranking.forEach((weekday, place) => {
        const group = groups[weekday];
        const kept = Math.round(
          (group.length * totals[weekday]) / totals[best],
        );
        later(at, () => {
          turn = weekday;
          sound.note(place);
        });
        later(at + 0.2 + (group.length - kept) * 0.018, () => {
          week[weekday].awake = false;
        });
        group
          .slice(kept)
          .reverse()
          .forEach((i, drop) => {
            later(at + drop * 0.018, () => {
              tumble(i, 16);
              sizeTo[i] = weight(i) * 0.8;
              // each to its own spot, or they pile up on the letters under them
              const spot = (Math.random() - 0.5) * (width - 1.5);
              release(i, spot - position[i * 3], 3 + Math.random() * 6, 6);
            });
          });
        at += 0.26 + place * 0.07; // the last ones take longer to give in
      });
      later(at + 0.2, () => {
        const faded = sink(PAPER, ground, 0.6);
        jump(groups[best], 16);
        for (const i of groups.toSpliced(best, 1).flat())
          if (!loose[i]) paint(i, faded);
        week.forEach((face, weekday) => {
          if (weekday !== best) face.ink = ground;
        });
        turn = null;
        trauma = 0.5;
        sound.chord([0, 2, 4, 7]);
        every(3.6, () => jump(groups[best], 9));
        onDone();
      });
      if (calm) settle();
    },

    /** Bars that grow month by month, each one's squares landing in the month
     *  they belong to. `onMonth` hears who is in front. */
    months(
      elements: Element[],
      racers: number[][],
      ground: string,
      onMonth: (month: number, leader: number) => void,
      onDone: () => void,
    ) {
      begin();
      dress(ground);
      // how much each had by the end of each month
      const soFar = racers.map((months) => {
        let sum = 0;
        return months.map((month) => {
          sum += month;
          return sum;
        });
      });
      const totals = soFar.map((sums) => sums[sums.length - 1]);
      const parts = deal(totals, count);
      const groups = split(parts);
      build(() => bars(parts, lanesOf(elements, true)).flat());
      scatter(0.45); // a low pile: the bars start in front of it
      // who is in front at the end of each month; a tie is the winner's
      const winner = totals.indexOf(Math.max(...totals));
      const leaders = soFar[0].map((_, m) => {
        const now = soFar.map((sums) => sums[m]);
        const most = Math.max(...now);
        return now[winner] === most ? winner : now.indexOf(most);
      });
      // Nobody watches empty months: it starts on the first one with a commit. The
      // last change of leader takes twice as long.
      const first = soFar[0].findIndex((_, m) => soFar.some((sums) => sums[m]));
      const turn = leaders.findLastIndex((who) => who !== winner) + 1;
      const beats = leaders.map((_, m): number =>
        m < first ? 0 : m === turn ? 2 : 1,
      );
      const month = Math.min(0.7, 4 / beats.reduce((a, b) => a + b));
      let end = 0.8;
      const starts = beats.map((beat) => {
        end += beat * month;
        return end - beat * month;
      });
      groups.forEach((group, g) => {
        group.forEach((i, place) => {
          const needed = ((place + 1) / group.length) * totals[g];
          const m = soFar[g].findIndex((sum) => sum >= needed - 1e-6);
          const into = Math.random() * 0.8 * beats[m] * month;
          later(starts[m] + into, () =>
            hold(i, 200, 0.72, place % 9 ? -1 : Math.floor(m * 1.1)),
          );
        });
      });
      // whoever is in front wears the ink of the page
      const light = shadesOn(ground, PAPER);
      const dark = shadesOn(ground, INK);
      const racing = groups.map(
        (group): Face => ({ on: tipOf(group, true), ink: INK, awake: true }),
      );
      faces.wear(racing);
      const lead = (front: number) => {
        groups.forEach((group, g) => {
          racing[g].ink = g === front ? ground : INK;
          for (const i of group)
            paint(i, (g === front ? dark : light)[levels[i]]);
        });
      };
      lead(-1);
      leaders.forEach((front, m) => {
        if (m < first) return;
        const before = m > first ? leaders[m - 1] : -1;
        later(starts[m], () => {
          onMonth(m, before);
          sound.knock(1, 0.35, 0);
        });
        if (front === before) return;
        later(starts[m] + beats[m] * month * 0.6, () => {
          onMonth(m, front);
          lead(front);
          if (before < 0) return;
          sound.boom(0.4, 1.4);
          trauma = Math.max(trauma, 0.4);
          jump(groups[front], 12);
        });
      });
      later(end + 0.5, () => {
        trauma = 0.5;
        sound.chord([0, 2, 4, 7]);
        jump(groups[winner], 16);
        racing.forEach((face, g) => {
          face.awake = g === winner;
        });
        every(3.6, () => jump(groups[winner], 9));
        onDone();
      });
      if (calm) settle();
    },

    /** A clock made of squares runs through a night, and one square is the moon
     *  that crosses it. */
    clock(times: string[], moon: number, ground: string, onDone: () => void) {
      begin();
      const rest = Array.from({ length: count }, (_, i) => i).toSpliced(
        moon,
        1,
      );
      // an unlit day would leave a hole in the digits
      const shades = shadesOn(ground);
      for (const i of rest) paint(i, shades[Math.max(2, levels[i])]);
      paint(moon, "#fff3b8");
      let at = 0;
      build(() => {
        const { x, y, w, h } = boxOf(home);
        const s = Math.min(w, h) * 0.24;
        const along = (at / (times.length - 1)) * 1.6 - 0.8; // of half the sky
        const sky = y + h / 2 - s * 0.6;
        const digits = { x, y: y - s * 0.7, w, h: h - s * 1.4 };
        return seat(
          [rest, [moon]],
          [
            number(times[at], rest.length, digits),
            [
              {
                x: x + along * (w / 2 - s * 0.6),
                y: sky - along ** 2 * s * 0.35, // never down to the digits
                z: -s / 2,
                s,
              },
            ],
          ],
        );
      });
      rest.forEach((i, place) => {
        later(0.2 + (place / count) * 0.7, () =>
          hold(i, 170, 0.66, place % 30 ? -1 : Math.floor(place / 30)),
        );
      });
      later(0.5, () => hold(moon, 60, 0.8));
      // the moon reads the time too
      const to = () => boxOf(home);
      later(1, () =>
        faces.wear([{ on: topOf([moon]), ink: INK, awake: true, to }]),
      );
      times.forEach((_, tick) => {
        if (!tick) return;
        // the clock slows down as it gets late
        later(1.3 + tick * 0.26 + tick ** 2 * 0.022, () => {
          at = tick;
          arrange();
          sound.knock(0.6, 0.55, tick % 2 ? 0.5 : -0.5);
          if (!calm) for (const i of rest) velocity[i * 3 + 2] += 5;
        });
      });
      const last = times.length - 1;
      later(1.8 + last * 0.26 + last ** 2 * 0.022, () => {
        trauma = 0.4;
        sound.chord([0, 2, 4, 5]);
        onDone();
      });
    },

    /** A word is stamped on the page, first letter by letter and then whole, again
     *  and again. */
    stamp(letters: string, ground: string, onDone: () => void) {
      begin();
      dress(ground);
      build(() => word(letters, count, boxOf(home)).slots);
      scatter();
      const { times } = word(letters, count, boxOf(home));
      const beat = Math.min(0.28, 1.6 / letters.length);
      const once = 0.9 + letters.length * beat;
      /** Faster every time. */
      const when = (time: number) => once + (time - 1) ** 0.75 * 0.42;
      for (let i = 0; i < count; i++) {
        const read = (i / count) * times;
        later(
          (read < 1
            ? 0.9 + Math.floor(read * letters.length) * beat
            : when(Math.floor(read))) +
            Math.random() * 0.08,
          () => hold(i, 240, 0.62),
        );
      }
      for (let letter = 0; letter < letters.length; letter++)
        later(0.98 + letter * beat, () => {
          sound.boom(0.35, 1.5 + (letter % 2) * 0.15);
          sound.note(letter, 0.2);
          trauma = Math.max(trauma, 0.35);
        });
      for (let time = 1; time < times; time++)
        later(when(time) + 0.1, () => {
          sound.boom(0.6, 1.3 + time * 0.08);
          sound.note(letters.length + time, 0.24);
          trauma = Math.max(trauma, 0.55);
        });
      later(when(times) + 0.1, () => {
        sound.chord([0, 2, 4, 7]);
        trauma = 0.5;
        wave(12);
        every(4.5, () => wave(6));
        onDone();
      });
    },

    /** Two days grow to fill their squares of the page, open their eyes and dance.
     *  The second one only shows its `tint` when the answer comes. */
    duet(
      elements: Element[],
      tint: string,
      from: { x: number; y: number },
      ground: string,
      onDone: () => void,
    ) {
      // the others shrink to a low dance floor
      this.collapse(from.x, from.y, ground, 0.6);
      const pair = [0, 1];
      const [you, them] = pair;
      for (const i of pair) paint(i, PAPER);
      const beats = [0.35, 0.6, 1];
      let grown = 0;
      build(() => {
        const both = elements.map((element) => {
          const { x, y, w, h } = boxOf(element);
          const s = w * grown;
          return { x, y: y - h / 2 + s / 2, z: FRONT - s / 2, s };
        });
        return seat([pair], [both]);
      });
      beats.forEach((next, beat) => {
        later(1.4 + beat * 0.36, () => {
          grown = next;
          slots = shape();
          for (const i of pair) {
            if (beat) aim(i);
            else hold(i, 170, 0.6);
          }
          trauma = Math.max(trauma, 0.3);
          sound.boom(0.3 + beat * 0.15, 1.7 - beat * 0.2);
        });
      });
      const awake = 2.7;
      const meet = 4.6;
      const heads = pair.map((i) => topOf([i]));
      later(awake - 0.4, () =>
        faces.wear(
          heads.map((on, who) => ({
            on,
            ink: INK,
            awake: true,
            to: heads[1 - who], // each other
          })),
        ),
      );
      const began = time;
      let hops = 0;
      script = () => {
        if (!grown) return;
        const now = calm ? meet : time - began;
        const beat = (now - awake) / 0.42;
        pair.forEach((i, who) => {
          const slot = slots[i];
          if (!slot) return;
          // one hops while the other lands
          const dance = calm || beat < 0 ? 0 : Math.sin((beat + who) * Math.PI);
          goal[i * 3 + 1] = slot.y + Math.max(0, dance) * slot.s * 0.28;
        });
        if (beat > hops && !calm) {
          hops = Math.ceil(beat + 0.001);
          sound.knock(2, 0.5, hops % 2 ? 0.4 : -0.4);
          sound.note([0, 4, 2, 5][hops % 4], 0.14, hops % 2 ? 0.4 : -0.4);
          this.hop();
        }
        // solid all the way up, once the others are down: nobody sits on them. With
        // less motion these come down later, and would climb the walls beside it
        if (calm || now < awake - 0.4) return;
        const [a, b] = pair.map((i) => i * 3);
        physics.obstacle({
          x: (position[a] + position[b]) / 2,
          y: position[a + 1] + 50,
          w: position[b] - position[a] + (size[you] + size[them]) / 2,
          h: size[you] + 100,
        });
      };
      later(meet, () => {
        paint(them, tint);
        sound.chord([0, 2, 4, 5, 7]);
        sound.boom(0.7);
        trauma = 0.6;
        onDone();
      });
      if (calm) {
        script(0);
        settle();
      }
    },

    /** One day grows among the others, beat by beat, and shoves them aside. Then a
     *  normal one, that many `times` smaller, comes to stare at it. */
    swell(
      day: number,
      times: number,
      from: { x: number; y: number },
      ground: string,
      onGrow: (done: number) => void,
      onDone: () => void,
    ) {
      this.collapse(from.x, from.y, ground);
      let normal = day ? day - 1 : 1;
      const beats = [0.2, 0.3, 0.42, 0.57, 0.76, 1];
      let full = 1;
      let share = 0;
      build(() => {
        const { x, y, w, h } = boxOf(home);
        full = Math.min(w * 0.74, h * 0.8);
        const s = full * share;
        // too small a one would have no face
        const small = full * Math.max(0.2, 1 / Math.sqrt(times));
        return seat(
          [[day, normal]],
          [
            [
              // its face stays at the front of the tray however big it gets
              { x, y, z: FRONT - s / 2, s },
              {
                x: x + Math.min(full / 2 + small * 0.2, (w - small) / 2),
                y: y - full / 2 + small * 0.1,
                z: FRONT + small / 2,
                s: small,
              },
            ],
          ],
        );
      });
      beats.forEach((next, beat) => {
        later(1.4 + beat * 0.44, () => {
          share = next;
          slots = shape();
          if (!beat) hold(day, 130, 0.65);
          else aim(day);
          trauma = Math.max(trauma, 0.2 + beat * 0.1);
          sound.boom(0.2 + beat * 0.12, 1.9 - beat * 0.18);
          buzz(10 + beat * 5);
        });
      });
      script = () => {
        if (!share) return;
        const p = day * 3;
        // solid all the way up: whoever sat on it would cover the words
        physics.obstacle({
          x: position[p],
          y: position[p + 1] + 50,
          w: size[day],
          h: size[day] + 100,
        });
        onGrow(size[day] / full);
      };
      const end = 1.4 + beats.length * 0.44;
      later(end, () => {
        sound.chord([0, 2, 4, 5, 7]);
        onDone();
      });
      later(end + 0.35, () => {
        // whoever fell nearest: one from the other side would cross the number
        const { x = 0, y = 0 } = slots[normal] ?? {};
        const far = (i: number) =>
          Math.hypot(position[i * 3] - x, position[i * 3 + 1] - y);
        for (let i = 0; i < count; i++)
          if (i !== day && far(i) < far(normal)) normal = i;
        slots = shape();
        paint(normal, PAPER);
        hold(normal, 90, 0.6, 9);
        const to = topOf([day]);
        faces.wear([{ on: topOf([normal]), ink: INK, awake: true, to }]);
        every(2.8, () => {
          velocity[normal * 3 + 1] += 9; // to see it better
        });
      });
      if (calm) {
        script(0);
        settle();
      }
    },

    /** The days of a streak pile up into a tower. One that ended falls, and its
     *  last day is left there to look at what is left. */
    stack(
      element: Element,
      first: number,
      length: number,
      stands: boolean,
      ground: string,
      onDay: (days: number) => void,
      onDone: () => void,
    ) {
      begin();
      dress(ground);
      for (let i = 0; i < count; i++) {
        if (loose[i]) continue;
        const wait = size[i] > 2 ? 0.3 : 0; // too big to fall: it shrinks first
        later(wait, () => {
          tumble(i, 8);
          const spot = (Math.random() - 0.5) * (width - 1.5);
          release(i, spot - position[i * 3], Math.random() * 6);
        });
      }
      // a low pile, so the tower stands out and the number stays dry
      for (let i = 0; i < count; i++) sizeTo[i] = weight(i) * 0.75;
      const streak = Array.from({ length }, (_, day) => first + day);
      const alone = first + length - 1;
      let fell = false;
      build(() => {
        if (!fell) return seat([streak], [tower(length, boxOf(element))]);
        const { x, y, w, h } = boxOf(home);
        const s = Math.min(w * 0.3, h * 0.26);
        return seat([[alone]], [[{ x, y: y - h / 2 + s / 2, z: 0, s }]]);
      });
      const across = streak.filter(
        (i) => slots[i]?.y === slots[first]?.y,
      ).length;
      const heard = Math.ceil(length / 28); // one in so many
      const start = 0.8;
      const last = 2.8;
      streak.forEach((i, day) => {
        // the first ones one by one, then faster
        later(start + last * (day / length) ** 0.75, () => {
          const tick = day % heard ? -1 : Math.floor((day / length) * 14);
          hold(i, 230, 0.7, tick);
          onDay(day + 1);
        });
      });
      // the taller it gets, the more it sways
      const end = start + last + 0.4;
      // on its last two whole floors
      const whole = length - (length % across);
      const on = topOf(streak.slice(Math.max(0, whole - across * 2), whole));
      later(end - 0.3, () => faces.wear([{ on, ink: INK, awake: true }]));
      const began = time;
      const { y, h } = boxOf(home);
      const heightOf = (i: number) => (position[i * 3 + 1] - y) / h + 0.5;
      script = () => {
        const age = time - began;
        const built = Math.min(1, age / end);
        const over = stands ? 0 : Math.max(0, age - end);
        const lean = Math.sin(age * 2.3) * 0.4 * built ** 2 - over ** 2 * 9;
        for (const i of streak) {
          const slot = slots[i];
          if (loose[i] || !slot) continue;
          goal[i * 3] = slot.x + lean * ((slot.y - y) / h + 0.5) ** 2;
        }
      };
      if (stands)
        later(end, () => {
          sound.chord([0, 2, 4, 5, 7]);
          onDone();
        });
      else {
        later(end + 0.5, () => {
          script = null;
          for (const i of streak) {
            sizeTo[i] = weight(i) * 0.75;
            tumble(i, 14);
            release(i, heightOf(i) ** 2 * -1.1 * width, 1); // all along the floor
          }
        });
        // nobody says it fell before it hits the floor
        later(end + 1.05, () => {
          sound.boom(1);
          trauma = 0.9;
          buzz(40);
          this.hop();
          onDone();
        });
        later(end + 1.7, () => {
          fell = true;
          slots = shape();
          paint(alone, PAPER);
          hold(alone, 110, 0.6, 3);
          const { x, y, w, h } = boxOf(home);
          const { s = 1 } = slots[alone] ?? {};
          physics.obstacle({ x, y: y - h / 2 + 50, w: s, h: 100 });
          // to one side, to the other, and to you
          const to = () => {
            const side = [-1, 1, 0][Math.floor((time - began) / 1.3) % 3];
            return side ? { x: x + (side * w) / 2, y: y - h } : null;
          };
          faces.wear([{ on: topOf([alone]), ink: INK, awake: true, to }]);
        });
      }
      if (calm) settle();
    },

    /** Digits fill up from their feet, in bands of the colours they are made
     *  of, each as wide as its share. They are candles: each one gets lit. */
    candles(
      text: string,
      shares: number[],
      colors: string[],
      onDone: () => void,
    ) {
      begin();
      const digits = [...text];
      const wax = count - digits.length * 2;
      build(() => {
        const { x, y, w, h } = boxOf(home);
        const under = { x, y: y - h * 0.1, w, h: h * 0.8 };
        const made = number(text, wax, under);
        const { s } = made[0];
        // over the middle of what each digit has at the top
        const top = Math.max(...made.map((slot) => slot.y));
        const flames = digits.flatMap((_, digit) => {
          const from = x + (digit * 7 - (digits.length * 7 - 1) / 2) * s;
          const tips = made.filter(
            (slot) =>
              top - slot.y < s / 2 && slot.x > from && slot.x < from + s * 6.5,
          );
          const at = tips.reduce((sum, tip) => sum + tip.x, 0) / tips.length;
          return [
            { x: at, y: top + s * 1.7, z: 0, s: s * 1.4 },
            { x: at, y: top + s * 2.9, z: 0, s: s * 0.8 },
          ];
        });
        return [...made, ...flames];
      });
      // played again, they would stand there with the answer while it is asked
      scatter();
      const { y, h } = boxOf(home);
      split(deal(shares, wax)).forEach((band, b) => {
        for (const i of band) paint(i, colors[b]);
      });
      for (let i = 0; i < wax; i++) {
        const up = ((slots[i]?.y ?? y) - y) / h + 0.5;
        later(0.7 + up * 1.4 + Math.random() * 0.2, () =>
          hold(i, 170, 0.62, i % 18 ? -1 : Math.floor(up * 12)),
        );
      }
      for (let i = wax; i < count; i++) {
        sizeTo[i] = 0.001;
        later(2.4 + ((i - wax) >> 1) * 0.22, () => {
          paint(i, FLAME, true);
          hold(i, 120, 0.5, (i - wax) % 2 ? -1 : 8 + (i - wax));
          // an eighth of a turn, to stand on its corner
          const lean = Math.PI / 8;
          goalTurn.set([0, 0, Math.sin(lean), Math.cos(lean)], i * 4);
          aim(i);
        });
      }
      script = () => {
        if (calm) return;
        for (let i = wax; i < count; i++) {
          const slot = slots[i];
          if (loose[i] || !slot) continue;
          const high = (i - wax) % 2 ? 1 : 0.3;
          const flicker = Math.sin(time * 9 + i) * Math.sin(time * 5.3 + i * 2);
          goal[i * 3] = slot.x + flicker * slot.s * 0.35 * high;
          sizeTo[i] = slot.s * (1 + flicker * 0.14);
        }
      };
      later(2.6 + digits.length * 0.22, () => {
        trauma = 0.4;
        sound.chord([0, 2, 4, 7]);
        onDone();
      });
    },

    /** An animal is built from its feet up, on a lawn of the days left over. It
     *  opens its eyes, breathes, leans towards the finger and jumps if poked. */
    creature(cells: Cell[], onDone: () => void) {
      begin();
      const body = cells.slice(0, count);
      creature = body;
      const tall = body[body.length - 1].y + 1;
      const frame = () => {
        const { x, y, w, h } = boxOf(home);
        return { x, feet: y - h / 2, cell: Math.min(w / 16, h / tall) };
      };
      build(() => {
        const { x, feet, cell } = frame();
        return body.map((at) => ({
          x: x + (at.x - 7.5) * cell,
          y: feet + (at.y + 0.5) * cell,
          z: at.lid ? cell * 0.3 : 0,
          s: cell * 0.98,
        }));
      });
      scatter();
      for (let i = body.length; i < count; i++) {
        paint(i, RAIN[2 + (i % 3)]);
        sizeTo[i] = 0.75;
        if (calm) tuck(i, frame().feet);
        else {
          // each to its own spot, or it all grows where the last scene ended
          const spot = (Math.random() - 0.5) * (width - 1.5);
          physics.kick(i, (spot - position[i * 3]) * 1.6, 4, 0);
        }
      }
      body.forEach((at, i) => {
        const up = i / body.length;
        later(0.9 + up * 1.7 + Math.random() * 0.1, () => {
          paint(i, at.lid ?? at.color);
          hold(i, 200, 0.66, i % 12 ? -1 : Math.floor(up * 12));
        });
      });

      const eyes = body.flatMap(({ lid }, i) => (lid ? [i] : []));
      const look = (shut: boolean) => {
        for (const i of eyes)
          paint(i, (shut && body[i].lid) || body[i].color, true);
      };
      const awake = 2.9;
      const flight = 0.46; // seconds in the air
      const began = time;
      let jumped = Number.NEGATIVE_INFINITY;
      let flying = false;
      let poked = false;
      let shut = false;
      const jump = () => {
        if (time - jumped < flight) return;
        jumped = time;
        flying = true;
        sound.note(7, 0.26);
        later(0.09, () => sound.note(9, 0.26));
      };
      later(awake, () => {
        look(false);
        if (!calm) jump();
      });
      later(awake + 0.55, () => {
        sound.chord([0, 2, 4, 5, 7]);
        onDone();
      });
      script = () => {
        const now = time - began;
        const { x, feet, cell } = frame();
        press({ x, y: feet, w: cell * 16, h: 0 }, began);
        if (calm || now < awake) return;
        const inside =
          finger !== null &&
          Math.abs(finger.x - x) < cell * 8 &&
          Math.abs(finger.y - feet - (tall * cell) / 2) < (tall * cell) / 2;
        if ((inside && !poked) || time - jumped > 5) jump();
        poked = inside;
        const blinks = now % 3.1 < 0.13;
        if (blinks !== shut) look(blinks);
        shut = blinks;

        const since = time - jumped;
        if (flying && since >= flight) {
          flying = false;
          trauma = Math.max(trauma, 0.3);
          sound.knock(1.8, 0.6, 0);
          this.hop();
        }
        const up = flying ? 1 - ((since / flight) * 2 - 1) ** 2 : 0;
        const crouch = flying ? 0 : Math.exp((flight - since) * 9) * 0.16;
        const stretch = 1 + Math.sin(now * 2.4) * 0.012 + up * 0.06 - crouch;
        const lean = finger
          ? THREE.MathUtils.clamp((finger.x - x) / (width / 2), -1, 1)
          : Math.sin(now * 0.9) * 0.3;
        body.forEach((at, i) => {
          const slot = slots[i];
          if (!slot) return;
          const high = (slot.y - feet) / (tall * cell);
          const glance = at.lid ? 0.35 : 0;
          goal[i * 3] = slot.x + lean * cell * (high ** 1.5 * 1.8 + glance);
          goal[i * 3 + 1] = feet + (slot.y - feet) * stretch + up * cell * 3.2;
        });
      };
      if (calm) {
        script(0);
        settle();
      }
    },

    /** The days are a pack, and somebody inside wants to get out. It tears, and the
     *  cards come out one at a time, the best one last. A tap brings the next one.
     *  Then they are the visitor's, to lean and to go through. */
    unpack(
      element: Element,
      stickers: Sticker[],
      onTurn: (to: number) => void,
      onDone: () => void,
    ) {
      begin();
      const cards = createDeck(scene, squares, stickers, calm, {
        land() {
          sound.boom(0.35, 1.6);
          trauma = Math.max(trauma, 0.3);
          buzz(12);
        },
        turn(way, to) {
          sound.wave();
          sound.note(way > 0 ? 5 : 3, 0.2, way * 0.5);
          buzz(8);
          onTurn(to);
        },
      });
      deck = cards;
      for (const group of cards.groups) renderer.compile(group, camera, scene);
      cards.maps.forEach((map, i) => {
        later(0.15 + i * 0.12, () => map && renderer.initTexture(map));
      });
      const cols = Math.max(2, Math.round(Math.sqrt(count * 0.56)));
      const rows = Math.floor((count * 0.8) / cols);
      const pack = Array.from({ length: cols * rows }, (_, i) => i);
      const of = (i: number) => ({
        u: ((i % cols) + 0.5) / cols - 0.5,
        v: (Math.floor(i / cols) + 0.5) / rows - 0.5,
      });
      const lip = (i: number) => i >= cols * (rows - 1);
      build(() => {
        const box = boxOf(element);
        cards.rest(box, width, distance);
        // smaller than a card, because it needs room to squirm
        const s =
          Math.min(box.h / rows, Math.min(box.w, width * 0.66) / cols) * 0.86;
        return pack.map((i) => {
          const { u, v } = of(i);
          return {
            x: box.x + u * cols * s,
            y: box.y + v * rows * s,
            z: 0,
            s: s * (lip(i) || i < cols ? 0.8 : 0.98),
          };
        });
      });
      const middle = boxOf(element);
      scatter(0.55);
      for (let i = pack.length; i < count; i++) paint(i, RAIN[i % 3]);
      for (const i of pack) {
        const stripe = ((i % cols) + Math.floor(i / cols)) % 6 < 3;
        later(0.35 + (i / pack.length) * 0.75 + Math.random() * 0.08, () => {
          const end = lip(i) || i < cols;
          paint(i, end ? PAPER : stripe ? LAWN : "#2bb04c");
          hold(i, 200, 0.7, i % 24 ? -1 : Math.floor(i / 24));
        });
      }
      const body = pack.slice(cols, -cols);
      later(1.3, () =>
        faces.wear([{ on: topOf(body), ink: INK, awake: true }]),
      );

      // it squirms, harder and harder
      const began = time;
      const kicks = [1.55, 1.95, 2.3, 2.6];
      kicks.forEach((at, kick) => {
        later(at, () => {
          sound.knock(
            2.2 - kick * 0.2,
            0.5 + kick * 0.15,
            kick % 2 ? 0.5 : -0.5,
          );
          trauma = Math.max(trauma, 0.22 + kick * 0.08);
        });
      });
      script = () => {
        const now = time - began;
        const kick = kicks.findLastIndex((at) => now > at);
        const age = now - (kicks[kick] ?? now);
        const force =
          Math.sin(Math.min(1, age / 0.3) * Math.PI) * (0.5 + kick * 0.22);
        for (const i of pack) {
          const slot = slots[i];
          if (loose[i] || !slot) continue;
          const { u, v } = of(i);
          const bulge = Math.max(0, 1 - Math.hypot(u * 1.8, v * 1.8));
          const lean = (kick % 2 ? 1 : -1) * force * (v + 0.5);
          goal[i * 3] = slot.x + lean * 0.9 + u * bulge * force * 2;
          goal[i * 3 + 1] = slot.y + force * 0.4;
          goal[i * 3 + 2] = slot.z + bulge * force * 1.6;
        }
      };
      const tear = 3;
      for (const i of pack.slice(-cols))
        later(tear + (i % cols) * 0.028, () => {
          sound.type();
          tumble(i, 20);
          release(i, 5 + Math.random() * 4, 9 + Math.random() * 6, 6);
        });
      const open = tear + cols * 0.028 + 0.12;
      later(open, () => {
        script = null;
        faces.wear([]);
        sound.boom(0.9);
        trauma = 0.8;
        buzz(30);
        for (let i = 0; i < count; i++) {
          sizeTo[i] = weight(i) * 0.7;
          if (loose[i]) continue;
          const { u, v } = of(i);
          tumble(i, 24);
          release(i, u * 34, 4 + v * 16 + Math.random() * 8, Math.random() * 8);
        }
      });
      const beat = 1.4; // long enough to read one
      stickers.forEach((_, turn) => {
        const i = stickers.length - 1 - turn;
        later(open + turn * beat, () => {
          haste = 1;
          cards.deal(i, middle);
          sound.wave();
          later(0.35, () => {
            if (i) sound.note(turn * 2 + 2, 0.3);
            else sound.chord([0, 2, 4, 5, 7, 9]);
          });
        });
      });
      later(open + (stickers.length - 1) * beat + 1, onDone);
      if (calm) settle();
    },

    /** Through the cards that came in the pack. */
    flip(way: number) {
      deck?.turn(way);
    },

    /** Makes the card of the last scene a little after they begin to read the one
     *  before it, so that the tap that asks for it isn't late. */
    prepare(printed: () => Print, cells: Cell[]) {
      if (calm) return; // there it would be seen at once
      later(0.2, () => {
        const print = printed();
        later(0.1, () => {
          made = make(print, cells);
          load(made.card);
        });
      });
    },

    /** The whole year on one card, inside `element`: it slams in, the days fly
     *  back into the graph on it, its stickers are stuck one by one and the
     *  animal of the last scene lands on it, with the place it lives in coming up
     *  around it. Then it is the visitor's, to lean and to spin. */
    finale(
      element: Element,
      printed: () => Print,
      cells: Cell[],
      onDone: () => void,
    ) {
      const [leaving] = creature;
      const { card, print } = made ?? make(printed(), cells);
      made = null;
      begin();
      sheet = card;
      load(card);
      if (leaving && !calm) {
        // it was made of days, and those have somewhere to be: what jumps off
        // the screen is the animal alone
        const cell = size[0] / 0.98;
        card.leap({
          x: position[0] - (leaving.x - 7.5) * cell,
          y: position[1] - (leaving.y + 0.5) * cell,
          cell,
        });
      }
      const days = Array.from({ length: count }, (_, i) => i);
      build(() => {
        card.rest(boxOf(element), distance);
        return days.map((i) => card.seat(i));
      });
      for (const i of days) {
        sizeTo[i] = 0.42;
        if (calm) continue;
        tumble(i, 16);
        release(i, (Math.random() - 0.5) * 14, Math.random() * 9);
      }
      const called = new Float32Array(count).fill(Number.POSITIVE_INFINITY);
      const facing = new Float32Array(count * 4); // how each sits on the card
      for (const i of days)
        later(1.05 + (i / count) * 1.3 + Math.random() * 0.1, () => {
          paint(i, print.shades[levels[i]]);
          hold(i, 130, 0.8, i % 16 ? -1 : Math.floor((i / count) * 14));
          facing.set(goalTurn.subarray(i * 4, i * 4 + 4), i * 4);
          called[i] = time;
        });
      // the first sticker while the days are still coming: nobody watches a strip
      // fill on an empty card
      const first = 1.7;
      const beat = 0.2;
      const last = first + print.stickers.length * beat + 0.1;
      if (!calm) {
        script = () => {
          for (const i of days) {
            const age = time - called[i];
            if (age < 0) continue;
            // it comes from the front, over the edge of the card
            const slot = card.seat(i, Math.max(0, 1 - age / 0.4) ** 2 * 420);
            slots[i] = slot;
            turn
              .fromArray(facing, i * 4)
              .premultiply(card.group.quaternion)
              .toArray(goalTurn, i * 4);
            aim(i);
            // once there, wherever the card goes they go
            if (age > 0.6) place(i, slot);
          }
        };
        later(0.5, card.enter);
        print.stickers.forEach((_, i) => {
          later(first + i * beat, () => card.stamp(i));
        });
        later(last, card.drop);
        // its world comes up around it, a note for every few squares
        for (let i = 0; i < 7; i++)
          later(last + 0.48 + i * 0.07, () =>
            sound.note(i, 0.2, 0.6 - i * 0.2),
          );
        later(last + 1.1, card.wake);
      }
      later(last + 1.5, () => {
        sound.chord([0, 2, 4, 5, 7, 9]);
        onDone();
      });
    },

    /** Draws the squares on a poster, as `pose` puts them. The ground's colour
     *  gets into their shadows. */
    picture(
      poster: CanvasRenderingContext2D,
      ground: string,
      ...where: [box: Spot, brim: number, figure?: (Pose | undefined)[]]
    ) {
      this.pose(
        () => {
          studio.print(ground);
          renderer.render(scene, camera);
          poster.drawImage(canvas, 0, 0);
          studio.print();
        },
        ...where,
      );
    },

    /** The same, as where everything is and not as a picture: the film takes it
     *  from there. `floor` is where they stand. */
    shot(box: Spot, brim: number, figure?: (Pose | undefined)[]) {
      return this.pose(
        () => ({
          days: crowdOf(squares),
          eyes: figure ? null : crowdOf(faces.eyes),
          animal: sheet && !figure ? crowdOf(sheet.animal) : null,
          world: sheet && !figure ? crowdOf(sheet.world) : null,
          floor: floor.position.y,
        }),
        box,
        brim,
        figure,
      );
    },

    /** What a blind stage let go comes to rest, a little on every frame of
     *  whoever is being looked at. */
    async rest() {
      while (falling > 0) {
        await new Promise(requestAnimationFrame);
        rush(3);
      }
    },

    /** Puts the squares where a poster wants them, for as long as `take` takes,
     *  with this camera and this light: the shape built again to fill `box`, or
     *  the `figure` that says where each one goes, and the loose ones at the
     *  foot, piled no higher than `brim`. All in the poster's pixels, the
     *  figure's with y up. */
    pose<T>(
      take: () => T,
      box: Spot,
      brim: number,
      figure?: (Pose | undefined)[],
    ): T {
      const [w, h] = [WIDTH, HEIGHT];
      const { clientWidth, clientHeight } = canvas;
      const view = canvas.getBoundingClientRect();
      const screen = { unit, width, height, home };
      const poses = [position, rotation, size, color, colorTo];
      const kept = poses.map((values) => values.slice());
      const frame = (shown: typeof screen, ratio: number) => {
        ({ unit, width, height, home } = shown);
        distance = studio.fit(width, height);
        renderer.setPixelRatio(ratio);
        renderer.setSize(
          Math.round(width * unit),
          Math.round(height * unit),
          false,
        );
      };

      const scale = unitOf(w, h);
      frame(
        {
          unit: scale,
          width: w / scale,
          height: h / scale,
          // what the shape measures instead of the page
          home: {
            getBoundingClientRect: () =>
              new DOMRect(
                view.left + box.x + (clientWidth - w) / 2,
                view.top + box.y + (clientHeight - h) / 2,
                box.w,
                box.h,
              ),
          } as Element,
        },
        1,
      );

      const nearer = (z: number) => 1 - z / distance;
      /** A pose was measured on the picture: whatever its depth, behind the
       *  front of the tray, its face is seen there and as big as that. */
      const behind = ({ x, y, z, s }: Pose): Slot => {
        const front = (FRONT + z / scale) / (1 + z / scale / distance);
        const near = nearer(front) / scale;
        return {
          x: (x - w / 2) * near,
          y: (y + h / 2) * near,
          z: front - (s / 2) * near,
          s: s * near,
        };
      };
      // Some shapes stand on the page's lanes and not on `home`, so what comes
      // out is fitted to the box as it will be seen
      const fitted = (places: typeof slots) => {
        const held = places.filter((slot, i) => slot && !loose[i]) as Slot[];
        const edge = (side: "x" | "y", way: number) =>
          way *
          Math.max(
            ...held.map(
              (slot) => (way * slot[side] + slot.s / 2) / nearer(slot.z),
            ),
          );
        const [left, right] = [edge("x", -1), edge("x", 1)];
        const [bottom, top] = [edge("y", -1), edge("y", 1)];
        const fit = Math.min(
          box.w / unit / (right - left),
          box.h / unit / (top - bottom),
        );
        const { x, y } = boxOf(home);
        return places.map((slot, i): Slot | undefined => {
          if (!slot || loose[i]) return undefined;
          // It grows towards the back, with its front where it was: what stands
          // on a face still does. The wall stops it, unless it is too big to
          // fit between the two.
          const s = slot.s * fit;
          const z = Math.max(
            Math.min(BACK, FRONT - s) + s / 2,
            FRONT + (slot.z - FRONT) * fit,
          );
          const near = nearer(z);
          const grow = (fit * near) / nearer(slot.z);
          return {
            x: slot.x * grow + (x - ((left + right) / 2) * fit) * near,
            y: slot.y * grow + (y - ((bottom + top) / 2) * fit) * near,
            z,
            s,
          };
        });
      };
      const card = figure ? null : sheet;
      const unlie = card?.lie(width, distance);
      const cards = [...dropped, ...(deck ? [deck] : [])].flatMap(
        ({ groups }): THREE.Object3D[] => groups,
      );
      const shown = cards.map((group) => group.visible);
      for (const group of cards) group.visible = false;
      const places = figure
        ? figure.map((pose) => pose && behind(pose))
        : card
          ? slots.map((_, i) => card.seat(i))
          : fitted(shape());

      const bottom = -screen.height / 2;
      const grown = Math.max(1, width / screen.width);
      /** How high the corner of a loose square will be seen. */
      const crest = (i: number) =>
        ((position[i * 3 + 1] + size[i] * 0.7 - bottom) * grown - height / 2) /
        nearer(position[i * 3 + 2] * grown);
      const tops: number[] = [];
      for (let i = 0; i < count; i++)
        if (loose[i] && !places[i]) tops.push(crest(i));
      // The pile sinks until most of it is under the brim. The few still over it
      // aren't drawn: they were in the air, or on a shape that is elsewhere now
      const line = height / 2 - brim / unit;
      tops.sort((a, b) => a - b);
      const high = tops[Math.floor(tops.length * 0.75)] ?? -Infinity;
      const sunk = Math.max(0, high - line);
      floor.position.y -= sunk;

      for (let i = 0; i < count; i++) {
        const p = i * 3;
        const slot = places[i];
        if (slot) {
          position.set([slot.x, slot.y, slot.z], p);
          size[i] = slot.s;
          // an animal caught blinking has its eyes open in the picture
          const {
            turn: lean = 0,
            shade = figure ? undefined : creature[i]?.color,
          } = figure?.[i] ?? {};
          const r = i * 4;
          rotation.set(
            figure || card
              ? [0, 0, Math.sin(lean / 2), Math.cos(lean / 2)]
              : goalTurn.subarray(r, r + 4), // on the side it stands on: so do its eyes
            r,
          );
          if (shade) paint(i, shade);
        } else {
          if (!loose[i] || crest(i) - sunk > line) size[i] = 0;
          position[p] *= grown;
          position[p + 1] =
            (position[p + 1] - bottom) * grown - height / 2 - sunk;
          position[p + 2] *= grown;
          size[i] *= grown;
        }
      }
      camera.position.set(0, 0, distance);
      camera.rotation.set(0, 0, 0);
      write(9); // long enough for every colour to arrive
      // a figure has its own, drawn over it
      faces.show(!figure);
      faces.step(9, 1, null);
      const taken = take();

      // and the screen is as it was, before anybody sees it
      poses.forEach((values, i) => {
        values.set(kept[i]);
      });
      unlie?.();
      cards.forEach((group, i) => {
        group.visible = shown[i];
      });
      frame(screen, pixels);
      slots = shape(); // a shape may remember how big it came out
      faces.show(true);
      faces.step(9, time, calm ? null : finger);
      write(0);
      look(0);
      renderer.render(scene, camera);
      return taken;
    },

    destroy() {
      renderer.setAnimationLoop(null);
      for (const cards of [...dropped, sheet, deck, made?.card])
        cards?.destroy();
      faces.destroy();
      observer.disconnect();
      listening.abort();
      sound.charge(null);
      physics.destroy();
      studio.destroy();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
export type Shot = ReturnType<Stage["shot"]>;
