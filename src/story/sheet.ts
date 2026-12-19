import * as THREE from "three";
import { HEIGHT, type Print, type Spot, WIDTH } from "@/share/picture";
import type { Cell } from "./pets";
import { type Box, graph, type Slot } from "./shapes";
import { BACK, FRONT } from "./studio";

// The card the story ends on: a slab with the poster printed on it, the year's
// graph at its foot and the animal in its window. What is on it is placed in
// the poster's pixels, from the middle, y up.

const THICK = 30;
const ROUND = 72; // what its window has, and the frame around that
const FACE = THICK / 2 + 1; // where its front is
const TURN = Math.PI * 2;
/** How far it leans under a finger, in radians, from the middle to an edge. */
const LEAN = 0.36;

const COMING = 0.46; // seconds in the air
const STAMP = 0.12;
const FALL = 0.4;
const FLIGHT = 0.46; // of the animal's jump

/** The foil of a trading card: a band of light and a rainbow that slide as it
 *  leans, and little squares that each catch the light at an angle of its own. */
const FOIL = /* glsl */ `
  #include <emissivemap_fragment>
  {
    vec2 at = vMapUv * vec2(${WIDTH}.0, ${HEIGHT}.0);
    vec2 cell = floor(at / 45.0);
    vec2 inner = abs(fract(at / 45.0) - 0.5);
    float own = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float phase = dot(at, vec2(0.00055, 0.0008)) + dot(uLean, vec2(1.5, -1.1));
    vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (phase + vec3(0.0, 0.33, 0.67)));
    float across = dot(at / ${HEIGHT}.0 - vec2(0.28, 0.5), vec2(0.8, 0.6));
    float band = across + dot(uLean, vec2(1.15, -0.9)) + 0.25;
    float sheen = exp(-band * band * 14.0);
    float angle = cos(6.2832 * (own + dot(uLean, vec2(1.9, 1.4)) + at.y * 0.0004));
    float spark = pow(max(0.0, angle), 18.0) * step(max(inner.x, inner.y), 0.42);
    // what is written stays easy to read: only the window shines as it likes
    float shine = mix(0.1, 0.34, smoothstep(0.55, 0.61, vMapUv.y));
    totalEmissiveRadiance += rainbow * shine * (0.06 + sheen + spark * 0.6);
  }
`;

/** Where a pixel of the poster falls on the picture printed on it. */
function printed<T extends THREE.BufferGeometry>(geometry: T, x = 0, y = 0): T {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(
      i,
      (position.getX(i) + x) / WIDTH + 0.5,
      (position.getY(i) + y) / HEIGHT + 0.5,
    );
  return geometry;
}

function outline() {
  const [x, y] = [WIDTH / 2 - ROUND, HEIGHT / 2 - ROUND];
  const shape = new THREE.Shape();
  [
    [x, y],
    [-x, y],
    [-x, -y],
    [x, -y],
  ].forEach(([cx, cy], corner) => {
    const from = (corner * Math.PI) / 2;
    shape.absarc(cx, cy, ROUND, from, from + Math.PI / 2);
  });
  return shape;
}

const middleOf = ({ x, y, w, h }: Spot): Box => ({
  x: x + w / 2 - WIDTH / 2,
  y: HEIGHT / 2 - y - h / 2,
  w,
  h,
});

type Axis = "x" | "y" | "z" | "yaw" | "pitch" | "roll" | "scale";
const still = (): Record<Axis, number> => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  scale: 0,
});

export type Finger = { x: number; y: number; down: boolean } | null;

export function createSheet(
  scene: THREE.Scene,
  days: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>,
  { front, back, rows, lines, strip, stand }: Print,
  cells: Cell[],
  calm: boolean,
  /** What the stage does when something hits the card, and how hard. */
  on: {
    slam: () => void;
    stamp: (line: number) => void;
    land: (hard: number) => void;
    jump: () => void;
    tilt: (step: number) => void;
  },
) {
  const card = new THREE.Group();
  card.visible = calm;
  const uLean = { value: new THREE.Vector2() };
  const paper = (page: HTMLCanvasElement) => {
    const map = new THREE.CanvasTexture(page);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  };
  const holographic = (page: HTMLCanvasElement) => {
    const material = new THREE.MeshPhysicalMaterial({
      map: paper(page),
      roughness: 0.5,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.4, // head on, the whole room would wash the words out
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uLean = uLean;
      shader.fragmentShader = `uniform vec2 uLean;\n${shader.fragmentShader.replace("#include <emissivemap_fragment>", FOIL)}`;
    };
    return material;
  };

  const shape = outline();
  const flat = printed(new THREE.ShapeGeometry(shape, 10));
  const slab = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: THICK - 8,
      bevelThickness: 4,
      bevelSize: 4,
      bevelOffset: -4,
      curveSegments: 10,
    }),
    new THREE.MeshStandardMaterial({ roughness: 0.4 }),
  );
  slab.position.z = 4 - THICK / 2;
  slab.castShadow = true;
  const head = new THREE.Mesh(flat, holographic(front));
  head.position.z = FACE;
  head.receiveShadow = true;
  const tail = new THREE.Mesh(flat, holographic(back));
  tail.position.z = -FACE;
  tail.rotation.y = Math.PI;

  // every line of the table waits in the air for its beat
  const ink = new THREE.MeshStandardMaterial({
    map: paper(rows),
    transparent: true,
    roughness: 0.5,
    depthWrite: false,
  });
  const stamps = lines.map((line) => {
    const { x, y, w, h } = middleOf(line);
    const mesh = new THREE.Mesh(
      printed(new THREE.PlaneGeometry(w, h), x, y),
      ink,
    );
    mesh.position.set(x, y, FACE + 1);
    mesh.visible = calm;
    return { mesh, since: Number.POSITIVE_INFINITY, down: calm };
  });
  const paperwork = [slab, head, tail, ...stamps.map(({ mesh }) => mesh)];
  card.add(...paperwork);

  // ---- the animal: squares of its own, because the days are the graph

  const animal = new THREE.InstancedMesh(
    days.geometry,
    days.material,
    cells.length,
  );
  animal.castShadow = true;
  animal.receiveShadow = true;
  animal.frustumCulled = false;
  animal.visible = calm;
  const tall = cells[cells.length - 1].y + 1;
  const swatch = new THREE.Color();
  const look = (shut: boolean) => {
    cells.forEach(({ color, lid }, i) => {
      animal.setColorAt(i, swatch.set((shut && lid) || color));
    });
    if (animal.instanceColor) animal.instanceColor.needsUpdate = true;
  };
  look(!calm);
  const matrices = animal.instanceMatrix.array as Float32Array;
  /** Every square of it, in squares, from between its feet. */
  function pose({ lean = 0, stretch = 1, up = 0, glance = 0 } = {}) {
    cells.forEach((at, i) => {
      const high = (at.y + 0.5) / tall;
      const m = i * 16;
      matrices[m] = matrices[m + 5] = matrices[m + 10] = 0.98;
      matrices[m + 12] =
        at.x - 7.5 + lean * high ** 1.5 * 1.8 + (at.lid ? glance : 0);
      matrices[m + 13] = (at.y + 0.5) * stretch + up;
      matrices[m + 14] = at.lid ? 0.8 : 0.5;
      matrices[m + 15] = 1;
    });
    animal.instanceMatrix.needsUpdate = true;
  }
  pose();
  scene.add(card, animal);

  // ---- where everything is

  const rest = still();
  const now = still();
  const speed = still();
  let time = 0;
  let distance = 1;
  let phase: "away" | "coming" | "here" | "leaving" = calm ? "here" : "away";
  let since = 0;
  let home = 0; // the full turn it comes back to
  let grab: { x: number; y: number; yaw: number; pitch: number } | null = null;
  let held = false;
  let ripple = { x: 0, y: 0, since: 0, force: 0 };
  const pet = {
    phase: calm ? "here" : "away",
    since: 0,
    from: { x: 0, y: 0, cell: 1 },
    jumped: Number.NEGATIVE_INFINITY,
    flying: false,
    awake: calm,
    shut: !calm,
  };

  const pull = (
    axis: Axis,
    to: number,
    stiff: number,
    bounce: number,
    dt: number,
  ) => {
    const brake = speed[axis] * 2 * bounce * Math.sqrt(stiff);
    speed[axis] += ((to - now[axis]) * stiff - brake) * dt;
    now[axis] += speed[axis] * dt;
  };

  const tilt = new THREE.Quaternion();
  const euler = new THREE.Euler();
  function settle() {
    card.position.set(now.x, now.y, now.z);
    card.quaternion
      .setFromEuler(euler.set(now.pitch, 0, 0))
      .multiply(tilt.setFromEuler(euler.set(0, now.yaw, now.roll)));
    card.scale.setScalar(now.scale);
    card.updateMatrixWorld();
    uLean.value.set(Math.sin(now.yaw), Math.sin(now.pitch));
    if (pet.phase !== "here") return;
    animal.position.set(stand.x - WIDTH / 2, HEIGHT / 2 - stand.y, FACE);
    card.localToWorld(animal.position);
    animal.quaternion.copy(card.quaternion);
    animal.scale.setScalar(now.scale * stand.cell);
  }

  /** Something pushes the card at a point of it. */
  function push(x: number, y: number, force: number) {
    speed.yaw += (x / WIDTH) * force * 2;
    speed.pitch -= (y / HEIGHT) * force * 2;
    speed.z -= force * 1.6;
  }

  const point = new THREE.Vector3();
  const days3d = graph(days.count, middleOf(strip)).map(({ x, y, s }) => ({
    x,
    y,
    z: FACE + s / 2,
    s,
  }));

  function play(dt: number, finger: Finger) {
    const { x, y, scale } = rest;
    const near = 1 - rest.z / distance;
    const at = finger && {
      x: (finger.x * near - x) / scale,
      y: (finger.y * near - y) / scale,
    };
    const inside =
      at && Math.abs(at.x) < WIDTH / 2 && Math.abs(at.y) < HEIGHT / 2;
    if (finger?.down && !held && at && inside) {
      grab = { ...at, yaw: now.yaw, pitch: now.pitch };
      ripple = { ...at, since: time, force: 26 };
      const aside = at.x - (stand.x - WIDTH / 2);
      const up = at.y - (HEIGHT / 2 - stand.y);
      const { cell } = stand;
      if (Math.abs(aside) < cell * 8 && up > 0 && up < tall * cell) jump();
    }
    if (grab && !finger?.down) {
      // thrown: it comes to rest facing the viewer, after the turns it has left
      home = Math.round((now.yaw + speed.yaw * 0.3) / TURN) * TURN;
      grab = null;
    }
    held = finger?.down ?? false;

    const clamp = THREE.MathUtils.clamp;
    const across = at ? clamp((at.x / WIDTH) * 2, -1.3, 1.3) : 0;
    const high = at ? clamp((at.y / HEIGHT) * 2, -1.3, 1.3) : 0;
    const before = now.yaw;
    if (grab && at) {
      // the surface stays under the finger, and gives less and less up and down
      const drag = Math.tanh(((at.y - grab.y) / HEIGHT) * 2) * 0.7;
      const turned = ((at.x - grab.x) / WIDTH) * Math.PI;
      pull("yaw", grab.yaw + turned + across * LEAN * 0.4, 700, 0.9, dt);
      pull("pitch", grab.pitch - drag - high * LEAN * 0.4, 700, 0.9, dt);
    } else if (at) {
      pull("yaw", home + across * LEAN, 90, 0.55, dt);
      pull("pitch", -high * LEAN * 0.7, 90, 0.55, dt);
    } else {
      pull("yaw", home + Math.sin(time * 0.9) * 0.17, 42, 0.42, dt);
      pull("pitch", Math.sin(time * 1.25 + 1) * 0.07, 42, 0.42, dt);
    }
    if (grab && Math.floor(before / 0.16) !== Math.floor(now.yaw / 0.16))
      on.tilt(Math.abs(Math.floor(now.yaw / 0.16)) % 12);
    pull("roll", 0, 60, 0.5, dt);
    pull("x", x, 120, 0.7, dt);
    pull("y", y + Math.sin(time * 1.6) * scale * 9, 120, 0.7, dt);
    pull("z", rest.z, 150, 0.5, dt);
    pull("scale", scale, 120, 0.62, dt);
  }

  function jump() {
    if (pet.phase !== "here" || !pet.awake || pet.flying) return;
    pet.jumped = time;
    pet.flying = true;
    on.jump();
  }

  /** It breathes, blinks, looks at the finger and comes down from its jumps. */
  function live(finger: Finger) {
    const { cell } = stand;
    const age = time - pet.since;
    if (pet.phase === "leaping") {
      // out of the last scene and off the top of the screen
      const crouch = Math.sin(Math.min(1, age / 0.16) * Math.PI) * 0.22;
      const air = Math.max(0, age - 0.13);
      const { x, y, cell: size } = pet.from;
      animal.position.set(x, y + air * size * 130, FRONT);
      animal.scale.setScalar(size);
      pose({ stretch: 1 - crouch + Math.min(0.25, air * 2) });
      if (age > 0.9) {
        pet.phase = "away";
        animal.visible = false;
      }
      return;
    }
    if (pet.phase === "falling") {
      const left = 1 - Math.min(1, age / FALL) ** 2;
      const x = stand.x - WIDTH / 2;
      const y = HEIGHT / 2 - stand.y + left * HEIGHT;
      card.localToWorld(animal.position.set(x, y, FACE + left * 500));
      animal.quaternion.copy(card.quaternion);
      animal.scale.setScalar(now.scale * cell);
      pose({ stretch: 1 + left * 0.2 });
      if (left) return;
      pet.phase = "here";
      pet.jumped = time - FLIGHT; // lands like it lands from a jump, only harder
      ripple = { x, y, since: time, force: 60 };
      push(x, y - 400, 5);
      on.land(0.8);
    }
    if (pet.phase !== "here") return;
    const aloft = time - pet.jumped;
    if (pet.flying && aloft >= FLIGHT) {
      pet.flying = false;
      ripple = { x: 0, y: 0, since: time, force: 20 };
      push(0, -300, 1.6);
      on.land(0.3);
    }
    const blinks = !pet.awake || (time * 0.32) % 1 < 0.042;
    if (blinks !== pet.shut) look(blinks);
    pet.shut = blinks;
    const up = pet.flying ? 1 - ((aloft / FLIGHT) * 2 - 1) ** 2 : 0;
    const crouch = pet.flying ? 0 : Math.exp((FLIGHT - aloft) * 9) * 0.24;
    const gaze = finger
      ? THREE.MathUtils.clamp((finger.x - rest.x) / (WIDTH * rest.scale), -1, 1)
      : Math.sin(time * 0.9) * 0.4;
    pose({
      lean: gaze * 0.8,
      glance: gaze * 0.5,
      stretch: 1 + Math.sin(time * 2.4) * 0.012 + up * 0.06 - crouch,
      up: up * 2.6,
    });
  }

  return {
    group: card,
    animal,
    maps: [head, tail].map((face) => face.material.map).concat(ink.map),

    /** A box of the stage for it to fill, as it will be seen. */
    rest(box: Box, eye: number) {
      distance = eye;
      const size = Math.min(box.w / WIDTH, box.h / HEIGHT);
      // clear of the wall behind it even when it is seen from the side
      const z = Math.max(FRONT, (size * WIDTH) / 2 + BACK) + 0.4;
      const near = 1 - z / eye;
      Object.assign(rest, {
        x: box.x * near,
        y: box.y * near,
        z,
        scale: size * near,
      });
      if (!calm && phase === "here") return;
      Object.assign(now, rest);
      settle();
    },

    /** Comes in from the front, showing its back first, and slams. */
    enter() {
      phase = "coming";
      since = time;
      card.visible = true;
    },

    stamp(line: number) {
      stamps[line].since = time;
      stamps[line].mesh.visible = true;
    },

    /** The animal of the last scene goes off the top of the screen. */
    leap(from: typeof pet.from) {
      pet.from = from;
      pet.phase = "leaping";
      pet.since = time;
      animal.visible = true;
    },
    drop() {
      pet.phase = "falling";
      pet.since = time;
      animal.visible = true;
    },
    wake() {
      pet.awake = true;
      jump();
    },

    /** Where a day is on the stage, `lift` pixels over the card. */
    seat(i: number, lift = 0): Slot {
      const { x, y, z, s } = days3d[i];
      const age =
        time - ripple.since - Math.hypot(x - ripple.x, y - ripple.y) / 2400;
      const bump =
        age > 0 ? Math.exp(-age * 7) * Math.sin(age * 24) * ripple.force : 0;
      point
        .set(x, y, z + lift + Math.max(0, bump))
        .applyMatrix4(card.matrixWorld);
      return { x: point.x, y: point.y, z: point.z, s: s * card.scale.x };
    },

    /** One step of its life. True when it is gone for good. */
    step(dt: number, finger: Finger) {
      if (calm) return false;
      time += dt;
      const age = time - since;
      if (phase === "coming") {
        const done = Math.min(1, age / COMING);
        const left = 1 - done ** 2.2;
        now.x = rest.x;
        now.y = rest.y - left * 3;
        now.z = rest.z + left * (distance - rest.z) * 0.72;
        now.yaw = left * Math.PI;
        now.pitch = left * 0.9;
        now.roll = left * -0.5;
        now.scale = rest.scale;
        if (done === 1) {
          phase = "here";
          Object.assign(speed, still(), { z: -26, yaw: -3.2, pitch: -2.2 });
          on.slam();
        }
      } else if (phase === "here") play(dt, finger);
      else if (phase === "leaving") {
        speed.y -= 60 * dt;
        for (const axis of ["x", "y", "yaw", "pitch", "roll"] as const)
          now[axis] += speed[axis] * dt;
        if (age > 1.1) return true;
      }
      stamps.forEach((stamp, line) => {
        if (stamp.down || stamp.since > time) return;
        const left = 1 - Math.min(1, (time - stamp.since) / STAMP) ** 2;
        stamp.mesh.position.z = FACE + 1 + left * 620;
        if (left) return;
        stamp.down = true;
        push(stamp.mesh.position.x, stamp.mesh.position.y, 1.5);
        on.stamp(line);
      });
      live(phase === "leaving" ? null : finger);
      settle();
      return false;
    },

    /** Another scene begins: the card drops out of the screen. */
    leave() {
      phase = "leaving";
      since = time;
      Object.assign(speed, still(), { y: 9, yaw: 2.5, roll: 1.4 });
    },

    /** Lies on the wall with the poster's frame exactly around it and only what
     *  stands on it in sight. Gives back the way it was. */
    lie(width: number, eye: number) {
      const kept = { ...now };
      const jolt = ripple;
      const seen = paperwork.map((mesh) => mesh.visible);
      ripple = { ...ripple, force: 0 };
      const scale = (width / WIDTH) * (1 - BACK / eye);
      Object.assign(now, still(), { z: BACK - FACE * scale, scale });
      for (const mesh of paperwork) mesh.visible = false;
      settle();
      return () => {
        Object.assign(now, kept);
        ripple = jolt;
        paperwork.forEach((mesh, i) => {
          mesh.visible = seen[i];
        });
        settle();
      };
    },

    destroy() {
      scene.remove(card, animal);
      animal.dispose(); // its shape and its material are the days'
      for (const mesh of paperwork) mesh.geometry.dispose();
      for (const material of [head.material, tail.material, ink]) {
        material.map?.dispose();
        material.dispose();
      }
      slab.material.dispose();
    },
  };
}

export type Sheet = ReturnType<typeof createSheet>;
