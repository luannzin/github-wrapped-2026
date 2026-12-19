import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BACK, createPhysics } from "./physics";
import {
  type Box,
  block,
  columnOf,
  graph,
  number,
  type Slot,
  towers,
} from "./shapes";
import type { Sound } from "./sound";

// The one actor of the story: a little square per day of the year. A square is
// either loose, and physics moves it, or held, and a spring pulls it to its
// slot. Every scene below is only a list of who lets go and who gets held.

const GREENS = ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"];
/** The same five shades, lit for the number's green ground. */
const PAPERS = ["#a9ebb8", "#c9f5d2", "#e6fbea", "#ffffff", "#ffffff"];
/** What rains on the door's bright lawn. */
const RAIN = ["#ffffff", "#c9f5d2", "#30a14e", "#216e39", "#0d4a22"];

const FIELD_OF_VIEW = 30;
const AREA = 269; // squares' worth of screen: how big one looks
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

export function createStage(
  canvas: HTMLCanvasElement,
  { count, calm, sound }: { count: number; calm: boolean; sound: Sound },
) {
  const position = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3);
  const rotation = new Float32Array(count * 4);
  const spin = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const sizeTo = new Float32Array(count);
  const sizeSpeed = new Float32Array(count);
  const color = new Float32Array(count * 3);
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

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 200);
  const room = new RoomEnvironment();
  const blur = new THREE.PMREMGenerator(renderer);
  scene.environment = blur.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.26;
  blur.dispose();

  // Together the lights add up to one on a square seen from the front, so
  // GitHub's greens come out as GitHub's greens
  const sun = new THREE.DirectionalLight("#ffffff", 1.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target, new THREE.AmbientLight("#ffffff", 0.45));

  // The page itself catches the shadows, words included
  const paper = new THREE.ShadowMaterial({ opacity: 0.2 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), paper);
  wall.position.z = BACK;
  wall.receiveShadow = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 40), paper);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(wall, floor);

  const squares = new THREE.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 3, 0.11),
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    count,
  );
  squares.castShadow = true;
  squares.receiveShadow = true;
  squares.frustumCulled = false;
  squares.instanceColor = new THREE.InstancedBufferAttribute(color, 3);
  scene.add(squares);
  const matrices = squares.instanceMatrix.array as Float32Array;

  let unit = 1; // pixels per stage unit
  let width = 1;
  let height = 1;
  let distance = 1; // from the camera to the middle of the tray
  let time = 0;
  let frozen = 0;
  let trauma = 0;
  let tasks: { at: number; run: () => void }[] = [];
  let levels: number[] = [];
  let counts: number[] = [];
  let teams: number[][] = [];
  let waiting = false; // the empty graph ripples until the days arrive
  let finger: { x: number; y: number } | null = null;
  let charge: {
    progress: number;
    joined: number;
    full: number;
    at: { x: number; y: number };
    turn: number;
    onDay: (day: number) => void;
    onFull: () => void;
    onBurst: () => void;
  } | null = null;
  // The shape being built fills `home`, an element of the page: where each held
  // square belongs, worked out again whenever that element changes size
  let home: Element | null = null;
  let shape: () => (Slot | undefined)[] = () => [];
  let slots: (Slot | undefined)[] = [];

  function build(next: typeof shape) {
    shape = next;
    slots = shape();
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
    position[p + 2] = clamp(position[p + 2], BACK + half, 1.3 - half);
    loose[i] = 1;
    physics.release(i);
  }

  /** For those who asked for less motion: the fall is over before it is seen. */
  function settle() {
    for (let i = 0; i < count; i++) {
      if (!loose[i]) continue;
      size[i] = sizeTo[i];
      physics.resizeSquare(i);
    }
    for (let step = 0; step < 240; step++)
      physics.step(1 / 60, loose, () => {});
  }

  /** Anywhere over the screen, to come down from. */
  const above = (s: number): Slot => ({
    x: (Math.random() - 0.5) * (width - 1.5),
    y: height / 2 + 1 + Math.random() * height * 1.5,
    z: BACK + 0.8 + Math.random() * 2.4,
    s,
  });

  const tumble = (i: number, amount: number) => {
    for (let a = 0; a < 3; a++)
      spin[i * 3 + a] += (Math.random() - 0.5) * amount;
  };

  /** The graph lies flat on the page: on the back wall, drawn to look as big
   *  as its box. */
  const flat = () =>
    graph(count, boxOf(home)).map(({ x, y, s }) => {
      const z = BACK + s / 2;
      const nearer = 1 - z / distance;
      return { x: x * nearer, y: y * nearer, z, s: s * nearer };
    });

  /** The size a day falls with: the busier, the bigger. */
  function weight(i: number) {
    const most = Math.max(...counts, 1);
    return 0.5 + 0.95 * Math.sqrt((counts[i] ?? 0) / most);
  }

  function begin() {
    tasks = [];
    waiting = false;
    charge = null;
    shape = () => [];
    slots = [];
    sound.charge(null);
    physics.obstacle(null);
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
      if (finger && !charge) {
        const fx = position[p] - finger.x;
        const fy = position[p + 1] - finger.y;
        const far = Math.hypot(fx, fy) || 0.01;
        const reach = 1.5 + size[i];
        if (far < reach) {
          const push = (1 - far / reach) * 260 * dt;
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
        sound.tick(tickOnLanding[i]);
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
      sound.tick(Math.floor(eager * 14), 0.05);
    }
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
        navigator.vibrate?.(25); // the finger is on the button, it can feel it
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
      let s = size[i];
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
    physics.touch(finger && !charge ? finger : null);
    physics.step(dt, loose, (i, force) => {
      const strength = Math.min(1, force / 3200);
      sound.knock((i % 7) + Math.round((1.3 - size[i]) * 6), strength);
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
      const steps = Math.ceil(real * 40);
      for (let step = 0; step < steps; step++) advance(real / steps);
      write(real);
    }
    look(real);
    renderer.render(scene, camera);
  });

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    unit = Math.sqrt((w * h) / AREA);
    width = w / unit;
    height = h / unit;
    distance =
      height / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    renderer.setPixelRatio(pixels);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    floor.position.y = -height / 2;
    sun.position.set(-width * 0.45, height * 0.65, 24);
    const { camera: eye } = sun.shadow;
    const reach = Math.max(width, height) * 0.62;
    eye.left = -reach;
    eye.right = reach;
    eye.top = reach;
    eye.bottom = -reach;
    eye.far = 80;
    eye.updateProjectionMatrix();
    physics.resize(width, height);
    arrange();
    look(0);
    renderer.render(scene, camera); // a resized canvas is blank until drawn
  }

  function arrange() {
    slots = shape();
    for (let i = 0; i < count; i++) if (!loose[i]) aim(i);
  }

  const observer = new ResizeObserver((entries) => {
    if (entries.some((entry) => entry.target === canvas)) resize();
    else if (home?.isConnected) arrange();
  });
  observer.observe(canvas);
  resize();

  // ---- the visitor's finger

  const at = (x: number, y: number) => ({
    x: (x - canvas.clientWidth / 2) / unit,
    y: (canvas.clientHeight / 2 - y) / unit,
  });
  const boxOf = (element: Element | null): Box => {
    const box = (element ?? canvas).getBoundingClientRect();
    return {
      ...at(box.left + box.width / 2, box.top + box.height / 2),
      w: box.width / unit,
      h: box.height / unit,
    };
  };
  const follow = (event: PointerEvent) => {
    if (event.pointerType === "mouse" || event.buttons)
      finger = at(event.clientX, event.clientY);
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || event.type === "pointerleave")
      finger = null;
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
      sound.tick(Math.floor(Math.random() * 10), 0.12);
    },

    /** The graph with no days in it yet, rippling while GitHub answers. From
     *  here on every shape is built inside `element`. */
    empty(element: Element) {
      begin();
      counts = [];
      if (home) observer.unobserve(home);
      home = element;
      observer.observe(home);
      build(flat);
      flat().forEach((slot, i) => {
        const entering = !loose[i] && size[i] < 0.01;
        if (entering) {
          place(i, { ...slot, s: 0.001 });
          paint(i, GREENS[0], true);
        }
        later(entering ? columnOf(i) * 0.012 : Math.random() * 0.45, () => {
          hold(i, 90 + Math.random() * 60, 0.62);
          paint(i, GREENS[0]);
        });
      });
      later(0.9, () => {
        waiting = !calm;
      });
    },

    /** The real days arrive, week by week, as the tune of the year. */
    fill(year: { days: number[]; levels: number[] }, onDone: () => void) {
      counts = year.days;
      levels = year.levels;
      const start = waiting || calm ? 0 : 0.9;
      const weeks = columnOf(count - 1);
      later(start, () => {
        waiting = false;
      });
      for (let i = 0; i < count; i++)
        later(start + columnOf(i) * 0.03, () => {
          paint(i, GREENS[levels[i]]);
          if (!calm && levels[i]) sizeSpeed[i] += sizeTo[i] * 14;
        });
      for (let week = 0; week <= weeks; week++)
        later(start + week * 0.03, () => {
          const shades = levels.filter((_, day) => columnOf(day) === week);
          const busy = shades.reduce((a, b) => a + b, 0) / shades.length;
          if (busy > 0.5) sound.tick(Math.round(busy * 3), 0.1);
        });
      later(start + weeks * 0.03 + 0.25, onDone);
    },

    /** The graph lets go, from the point that was hit outwards. */
    collapse(x: number, y: number) {
      begin();
      if (calm) {
        // straight to the pile it would have made
        for (let i = 0; i < count; i++) {
          place(i, above(weight(i)));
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
            (dy / far) * force * 0.5 + 4 + Math.random() * 16,
            Math.random() * 9,
          );
        });
        // each day takes its weight in the air, once there is room around it
        later(far * 0.035 + 0.35 + Math.random() * 0.25, () => {
          sizeTo[i] = weight(i);
        });
      }
    },

    /** Holding: the year gets counted, day by day, into a spinning ball. */
    charge(on: {
      onDay: (day: number) => void;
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
        navigator.vibrate?.(60);
      }
      for (let i = 0; i < count; i++) {
        paint(i, PAPERS[levels[i]]);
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
          hold(i, 170, 0.6, i % 6 ? -1 : Math.floor((i / count) * 12)),
        );
      }
      later(1.25, onLanded);
      later(1.65, () => {
        sound.chord([0, 2, 4, 7]);
        if (calm) return;
        // and a wave runs through it, left to right
        for (let i = 0; i < count; i++)
          later((position[i * 3] / width + 0.5) * 0.45, () => {
            velocity[i * 3 + 2] += 9;
            velocity[i * 3 + 1] += 5;
          });
      });
    },

    /** Towers rise together; the small ones stop first. */
    race(
      elements: Element[],
      parts: number[],
      colors: string[],
      onGrow: (tower: number, done: number) => void,
      onDone: () => void,
    ) {
      begin();
      const order = Array.from({ length: count }, (_, i) => i);
      let dealt = 0;
      teams = parts.map((part) => {
        const team = order.slice(dealt, dealt + part);
        dealt += part;
        return team;
      });
      build(() => towers(parts, elements.map(boxOf)).flat());
      const tallest = Math.max(...parts);
      // everyone to the floor first, so the towers grow out of the pile
      for (let i = 0; i < count; i++) {
        sizeTo[i] = 0.62;
        tumble(i, 12);
        if (!calm)
          release(i, (Math.random() - 0.5) * 8, 4 + Math.random() * 6, 0);
      }
      teams.forEach((team, tower) => {
        team.forEach((i, floor) => {
          // the last two climb slower and slower: that is the suspense
          later(0.8 + 4 * (floor / tallest) ** 1.35, () => {
            paint(i, colors[tower]);
            const tick = floor % 6 ? -1 : Math.floor((floor / tallest) * 16);
            hold(i, 210, 0.7, tick);
            onGrow(tower, (floor + 1) / team.length);
          });
        });
      });
      later(5.1, onDone);
    },

    /** The winner becomes one solid block; the others fall apart around it. */
    crown(winner: number, shade: string, ground: string) {
      begin();
      const won = teams[winner];
      const lost = teams.toSpliced(winner, 1).flat();
      build(() => {
        const places: (Slot | undefined)[] = Array(count);
        block(won.length, boxOf(home)).forEach((slot, place) => {
          places[won[place]] = slot;
        });
        return places;
      });
      trauma = 0.7;
      sound.boom();
      // still the graph, if one looks closely: quiet days take more of the ground
      const tones = [0.22, 0.14, 0.08, 0.03, 0].map((share) =>
        new THREE.Color(shade).lerp(swatch.set(ground), share).getStyle(),
      );
      won.forEach((i, place) => {
        paint(i, tones[levels[i]]);
        if (!calm) velocity[i * 3 + 1] += 14;
        const tick = place % 12 ? -1 : Math.floor((place / won.length) * 12);
        later(0.12 + (place / won.length) * 0.4, () =>
          hold(i, 190, 0.55, tick),
        );
      });
      const { x, y, w, h } = boxOf(home);
      for (const i of lost) {
        tumble(i, 14);
        const away = Math.sign(position[i * 3] - x) || 1;
        release(i, away * Math.random() * 16, Math.random() * 10, 0);
        sizeTo[i] = 0.55;
      }
      // by now the losers are on their way down, and it lands among them. The
      // block is solid all the way up: nobody gets to sit on the winner
      later(0.6, () => {
        physics.obstacle({ x, y: y + 50, w, h: h + 100 });
        sound.chord([0, 2, 4, 5, 7], 0.16);
        trauma = Math.max(trauma, 0.45);
      });
      if (calm) settle();
    },

    /** Draws the squares on a poster, with this camera and this light: the shape
     *  built again to fill `box`, and the loose ones at the foot, piled no
     *  higher than `brim`. All in the poster's pixels. Says where the shape
     *  went, or null when every square is loose. */
    picture(poster: CanvasRenderingContext2D, box: DOMRect, brim: number) {
      const { width: w, height: h } = poster.canvas;
      const { clientWidth, clientHeight } = canvas;
      const screen = { unit, width, height, distance, home };
      const poses = [position, rotation, size, color];
      const kept = poses.map((values) => values.slice());
      const frame = (shown: typeof screen, ratio: number) => {
        ({ unit, width, height, distance, home } = shown);
        renderer.setPixelRatio(ratio);
        renderer.setSize(
          Math.round(width * unit),
          Math.round(height * unit),
          false,
        );
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        floor.position.y = -height / 2;
      };

      const scale = Math.sqrt((w * h) / AREA);
      frame(
        {
          unit: scale,
          width: w / scale,
          height: h / scale,
          distance: (screen.distance * h) / scale / screen.height,
          // what the shape measures instead of the page
          home: {
            getBoundingClientRect: () =>
              new DOMRect(
                box.x + (clientWidth - w) / 2,
                box.y + (clientHeight - h) / 2,
                box.width,
                box.height,
              ),
          } as Element,
        },
        1,
      );

      // Some shapes stand on the page's lanes and not on `home`, so what comes
      // out is fitted to the box as it will be seen
      const places = shape();
      const nearer = (z: number) => 1 - z / distance;
      const edges = [Infinity, Infinity, -Infinity, -Infinity];
      const ground = -screen.height / 2;
      const grown = Math.max(1, width / screen.width);
      const tops: number[] = [];
      for (let i = 0; i < count; i++) {
        const slot = places[i];
        if (loose[i])
          tops.push(
            (position[i * 3 + 1] + size[i] / 2 - ground) * grown - height / 2,
          );
        else if (slot) {
          const half = slot.s / 2;
          const near = nearer(slot.z);
          edges[0] = Math.min(edges[0], (slot.x - half) / near);
          edges[1] = Math.min(edges[1], (slot.y - half) / near);
          edges[2] = Math.max(edges[2], (slot.x + half) / near);
          edges[3] = Math.max(edges[3], (slot.y + half) / near);
        }
      }
      const [left, bottom, right, top] = edges;
      const fit = Math.min(
        box.width / unit / (right - left),
        box.height / unit / (top - bottom),
      );
      const { x, y } = boxOf(home);
      // one square on its way down doesn't make the pile any higher
      tops.sort((a, b) => a - b);
      const highest = tops[Math.floor(tops.length * 0.95)] ?? -Infinity;
      const sunk = Math.max(0, highest - (height / 2 - brim / unit));
      floor.position.y -= sunk;

      for (let i = 0; i < count; i++) {
        const p = i * 3;
        const slot = places[i];
        if (!loose[i] && slot) {
          const near = nearer(slot.z);
          position[p] = slot.x * fit + (x - ((left + right) / 2) * fit) * near;
          position[p + 1] =
            slot.y * fit + (y - ((bottom + top) / 2) * fit) * near;
          position[p + 2] = slot.z;
          size[i] = slot.s * fit;
          rotation.set(goalTurn.subarray(i * 4, i * 4 + 4), i * 4);
        } else {
          position[p] *= grown;
          position[p + 1] =
            (position[p + 1] - ground) * grown - height / 2 - sunk;
          position[p + 2] *= grown;
          size[i] *= grown;
        }
      }
      camera.position.set(0, 0, distance);
      camera.rotation.set(0, 0, 0);
      write(9); // long enough for every colour to arrive
      renderer.render(scene, camera);
      poster.drawImage(canvas, 0, 0);
      const wide = (right - left) * fit * unit;
      const tall = (top - bottom) * fit * unit;

      // and the screen is as it was, before anybody sees it
      poses.forEach((values, i) => {
        values.set(kept[i]);
      });
      frame(screen, pixels);
      slots = shape(); // a shape may remember how big it came out
      write(0);
      look(0);
      renderer.render(scene, camera);
      if (left > right) return null;
      return new DOMRect(
        box.x + (box.width - wide) / 2,
        box.y + (box.height - tall) / 2,
        wide,
        tall,
      );
    },

    destroy() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      listening.abort();
      sound.charge(null);
      physics.destroy();
      squares.geometry.dispose();
      squares.material.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
