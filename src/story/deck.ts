import * as THREE from "three";
import {
  back,
  CARD,
  front,
  GRID,
  STAND,
  type Sticker,
  WINDOW,
} from "@/share/sticker";
import { FRONT } from "./physics";
import type { Box } from "./shapes";
import { createAnimal, cut, type Finger, holographic } from "./sheet";

// The trading cards of the year, in a hand: one in front and the others fanned
// out behind it. Each is a slab with a page printed on it and an animal that
// stands in its window, and what is on it is placed in the page's pixels.

const THICK = 22;
const FACE = THICK / 2 + 1;

const AXES = ["x", "y", "z", "yaw", "pitch", "roll", "scale"] as const;
type Pose = Record<(typeof AXES)[number], number>;
const still = (): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  scale: 0,
});

export function createDeck(
  scene: THREE.Scene,
  days: THREE.InstancedMesh<THREE.BufferGeometry, THREE.Material>,
  stickers: Sticker[],
  calm: boolean,
  on: { land: () => void; turn: (way: number) => void },
) {
  const stock = cut(CARD.w, CARD.h, CARD.round, THICK);
  const edge = new THREE.MeshStandardMaterial({ roughness: 0.4 });
  const reverse = holographic(
    back(),
    { value: new THREE.Vector2() },
    {
      window: { x: 0, y: 0, w: CARD.w, h: CARD.h },
      grid: CARD.w / 10,
      most: 0.4,
      rest: "vec3(0.0)",
    },
  );
  const hand = stickers.map((sticker) => {
    const uLean = { value: new THREE.Vector2() };
    const group = new THREE.Group();
    const slab = new THREE.Mesh(stock.slab, edge);
    slab.castShadow = true;
    const head = new THREE.Mesh(
      stock.face,
      holographic(front(sticker), uLean, {
        window: WINDOW,
        grid: GRID,
        most: sticker.shiny ? 0.8 : 0.2,
        rest: "diffuseColor.rgb * 0.16",
      }),
    );
    head.position.z = FACE;
    head.receiveShadow = true;
    const tail = new THREE.Mesh(stock.face, reverse);
    tail.position.z = -FACE;
    tail.rotation.y = Math.PI;
    const animal = createAnimal(days, sticker.cells);
    animal.mesh.position.set(STAND.x - CARD.w / 2, CARD.h / 2 - STAND.y, FACE);
    animal.mesh.scale.setScalar(STAND.cell);
    animal.look(false);
    animal.pose();
    group.add(slab, head, tail, animal.mesh);
    group.visible = false;
    scene.add(group);
    return {
      group,
      head,
      uLean,
      animal,
      now: still(),
      speed: still(),
      dealt: Number.POSITIVE_INFINITY, // when it left the pack
      up: calm, // whether its animal is up already
      shut: false,
    };
  });

  let rest = { x: 0, y: 0, z: 0, scale: 1, room: 1, near: 1 };
  let time = 0;
  let first = 0; // the one in front
  /** Where the finger took the one in front, where that one was and how far they
   *  went, all in widths of a card. */
  let grab: { at: number; from: number; gone: number } | null = null;
  let held = false;
  let left = 0; // when another scene began

  /** How many places from the front, to the right or to the left. */
  const away = (i: number) => {
    const half = Math.floor(hand.length / 2);
    const ahead = i - first + hand.length + half;
    return (ahead % hand.length) - half;
  };

  /** Where a card of the hand belongs. */
  function place(i: number): Pose {
    const at = away(i);
    const far = Math.abs(at);
    const side = Math.sign(at);
    const wide = CARD.w * rest.scale;
    return {
      x: rest.x + side * rest.room * (far > 1 ? 1 : 0.58),
      y: rest.y - wide * 0.05 * far,
      z: rest.z - far * 1.3,
      yaw: side * -0.28,
      pitch: 0,
      roll: -side * (0.05 + 0.05 * far),
      scale: rest.scale * (1 - 0.1 * far),
    };
  }

  function show(i: number) {
    const { group, now, uLean } = hand[i];
    group.position.set(now.x, now.y, now.z);
    group.rotation.set(now.pitch, now.yaw, now.roll);
    group.scale.setScalar(now.scale);
    uLean.value.set(Math.sin(now.yaw), Math.sin(now.pitch));
  }

  /** The hand as it ends, with nothing on its way. */
  function lay() {
    hand.forEach((card, i) => {
      Object.assign(card.now, place(i));
      card.group.visible = true;
      show(i);
    });
  }

  /** The next one to the front, or the one before. Says which one it is. */
  function turn(way: number) {
    first = (first + way + hand.length) % hand.length;
    on.turn(way);
    if (calm) lay();
    else hand[first].speed.z += 14;
    return first;
  }

  return {
    turn,
    maps: hand.map(({ head }) => head.material.map),
    groups: hand.map(({ group }) => group),

    /** A box of the stage for the one in front, as it will be seen. */
    rest(box: Box, wide: number, eye: number) {
      const size = Math.min(box.h / CARD.h, (wide * 0.7) / CARD.w);
      const z = FRONT + 1.6;
      const near = 1 - z / eye;
      const card = CARD.w * size;
      const reach = wide / 2 - Math.abs(box.x); // to the nearest side
      rest = {
        x: box.x * near,
        y: box.y * near,
        z,
        scale: size * near,
        near,
        // the others show beside it, and go off a narrow screen
        room:
          Math.min(card * 1.16, Math.max(card * 0.5, reach - card * 0.4)) *
          near,
      };
      if (calm) lay();
    },

    /** Out of the pack, with its back to the visitor, to the front of the hand. */
    deal(i: number, from: { x: number; y: number }) {
      const card = hand[i];
      first = i;
      if (calm) return lay();
      card.dealt = time;
      card.group.visible = true;
      Object.assign(card.now, still(), {
        x: from.x,
        y: from.y,
        z: rest.z - 1,
        yaw: Math.PI,
        roll: (i % 2 ? 1 : -1) * 0.5,
        scale: rest.scale * 0.35,
      });
      Object.assign(card.speed, still(), { z: 26, y: 12 });
    },

    /** Another scene begins: they drop out of the screen. */
    leave() {
      left = time;
      hand.forEach(({ speed }, i) => {
        Object.assign(speed, still(), { x: away(i) * 4, y: 8, roll: away(i) });
      });
    },

    /** One step of their life. True when they are gone for good. */
    step(dt: number, finger: Finger) {
      if (calm) return false;
      time += dt;
      if (left) {
        hand.forEach(({ now, speed }, i) => {
          speed.y -= 60 * dt;
          for (const axis of AXES) now[axis] += speed[axis] * dt;
          show(i);
        });
        return time - left > 1.1;
      }
      const { x, y, scale, near } = rest;
      const wide = CARD.w * scale;
      const at = finger && {
        x: (finger.x * near - x) / wide,
        y: (finger.y * near - y) / scale / CARD.h,
      };
      const inside = at && Math.abs(at.x) < 0.5 && Math.abs(at.y) < 0.5;
      const out = time - hand[0].dealt > 0.8; // the best one, and the last
      if (out && finger?.down && !held && at && inside)
        grab = { at: at.x, from: (hand[first].now.x - x) / wide, gone: 0 };
      if (grab && !finger?.down) {
        // where it was going counts, and not only where it got
        const { now, speed } = hand[first];
        const going = (now.x + speed.x * 0.12 - x) / wide;
        // a tap that went nowhere asks for the next one too
        if (Math.abs(grab.gone) < 0.04 || going < -0.3) turn(1);
        else if (going > 0.3) turn(-1);
        grab = null;
      }
      held = finger?.down ?? false;
      if (grab && at) grab.gone = at.x - grab.at;

      hand.forEach((card, i) => {
        if (!card.group.visible) return;
        const { now, speed, animal } = card;
        const to = place(i);
        const age = time - card.dealt;
        let stiff = 110;
        if (i === first) {
          // it turns over once it is out
          if (age < 0.16) to.yaw = Math.PI;
          else if (grab) {
            // under the finger and nowhere else, at the speed the finger has
            const gone = grab.from + grab.gone;
            to.x += gone * wide;
            speed.x += ((to.x - now.x) / dt - speed.x) * 0.4;
            now.x = to.x;
            to.roll = gone * -0.3;
            to.yaw = gone * 0.5;
            to.scale *= 0.97;
            stiff = 500;
          } else {
            to.yaw = inside ? at.x * 0.7 : Math.sin(time * 0.9) * 0.16;
            to.pitch = inside ? at.y * -0.5 : Math.sin(time * 1.25) * 0.06;
          }
          to.y += Math.sin(time * 1.6) * CARD.h * scale * 0.006;
        }
        for (const axis of AXES) {
          if (axis === "x" && grab && i === first) continue;
          const brake = 2 * 0.62 * Math.sqrt(stiff) * speed[axis];
          speed[axis] += ((to[axis] - now[axis]) * stiff - brake) * dt;
          now[axis] += speed[axis] * dt;
        }
        show(i);

        // the animal pops out of its window as the card faces the visitor
        const out = THREE.MathUtils.clamp((age - 0.42) / 0.3, 0, 1);
        if (out > 0 && !card.up) {
          card.up = true;
          on.land();
        }
        const pop = 1 - (1 - out) ** 3;
        const bounce = 1 + Math.sin(out * Math.PI) * 0.16;
        animal.mesh.scale.setScalar(STAND.cell * Math.max(0.001, pop));
        const shut = (time * 0.32 + i * 0.37) % 1 < 0.042;
        if (shut !== card.shut) animal.look(shut);
        card.shut = shut;
        const gaze =
          at && i === first
            ? THREE.MathUtils.clamp(at.x * 2, -1, 1)
            : Math.sin(time * 0.9 + i) * 0.4;
        animal.pose({
          lean: gaze * 0.8,
          glance: gaze * 0.5,
          stretch: bounce + Math.sin(time * 2.4 + i) * 0.012,
        });
      });
      return false;
    },

    destroy() {
      for (const { group, head, animal } of hand) {
        scene.remove(group);
        animal.mesh.dispose(); // its shape and its material are the days'
        head.material.map?.dispose();
        head.material.dispose();
      }
      reverse.map?.dispose();
      reverse.dispose();
      edge.dispose();
      stock.face.dispose();
      stock.slab.dispose();
    },
  };
}

export type Deck = ReturnType<typeof createDeck>;
