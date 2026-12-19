import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Eyes for whatever the squares build. They blink, fall asleep, and look at the
// finger when there is nothing better to look at.

type Point = { x: number; y: number };
/** The middle of a front, how far it comes and how wide it is. One square alone
 *  also turns, around its own middle. */
export type Front = Point & { z: number; s: number; turn?: THREE.Quaternion };

export type Face = {
  /** Asked on every frame. Null while there is nothing for it to be on. */
  on: () => Front | null;
  ink: string;
  awake: boolean;
  /** What has its attention. */
  to?: () => Point | null;
};

const MOST = 7; // a weekday each
const SHUT = 0.22; // how tall a closed eye is, next to an open one

export function createFaces(scene: THREE.Scene) {
  const eyes = new THREE.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 2, 0.16),
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    MOST * 2,
  );
  eyes.frustumCulled = false;
  eyes.instanceMatrix.array.fill(0); // nobody yet
  const ink = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const straight = new THREE.Quaternion();
  const heads = Array.from({ length: MOST }, () => ({
    face: null as Face | null,
    last: { x: 0, y: 0, z: 0, s: 1 } as Front, // to leave from where it was seen
    grown: 0,
    open: 0,
    x: 0,
    y: 0,
  }));
  for (let eye = 0; eye < MOST * 2; eye++) eyes.setColorAt(eye, ink);
  scene.add(eyes);

  return {
    eyes,

    /** A picture can be of something that has no face. */
    show(shown: boolean) {
      eyes.visible = shown;
    },

    /** Nobody, for an empty list: the ones there were close up and go. */
    wear(faces: Face[]) {
      heads.forEach((head, i) => {
        head.face = faces[i] ?? null;
      });
    },

    step(dt: number, time: number, finger: (Point & { down: boolean }) | null) {
      const ease = (speed: number) => 1 - Math.exp(-speed * dt);
      heads.forEach((head, i) => {
        const { face } = head;
        let front = face?.on();
        // Eyes never jump from one head to another: they close there first. Unless
        // all of it happens at once, for a picture or with less motion
        const { last } = head;
        if (front && head.grown > 0.05 && dt < 1) {
          const away = Math.hypot(front.x - last.x, front.y - last.y);
          if (away > last.s) front = null;
        }
        if (front) head.last = front;
        head.grown += ((front ? 1 : 0) - head.grown) * ease(front ? 14 : 30);
        const { x, y, z, s, turn = straight } = head.last;
        const awake = face?.awake ?? false;
        const blinks = (time + i * 1.37) % 3.3 < 0.13;
        head.open += ((awake && !blinks ? 1 : SHUT) - head.open) * ease(26);
        // a finger that presses has everybody's attention
        const seen = finger?.down ? finger : (face?.to?.() ?? finger);
        const glance = (to = 0, from = 0) =>
          awake && seen ? Math.tanh((to - from) / (s * 1.5)) * 0.1 : 0;
        head.x += (glance(seen?.x, x) - head.x) * ease(9);
        head.y += (glance(seen?.y, y) - head.y) * ease(9);
        const size = s * 0.24 * head.grown;
        scale.set(size, size * 1.1 * head.open, size * 0.3);
        for (const side of [0, 1]) {
          spot
            .set(
              head.x + (side ? 0.22 : -0.22),
              head.y - (1 - head.open) * 0.05,
              0.5,
            )
            .multiplyScalar(s)
            .applyQuaternion(turn);
          spot.set(spot.x + x, spot.y + y, spot.z + z - s / 2);
          eyes.setMatrixAt(i * 2 + side, matrix.compose(spot, turn, scale));
          if (face) eyes.setColorAt(i * 2 + side, ink.set(face.ink));
        }
      });
      eyes.instanceMatrix.needsUpdate = true;
      if (eyes.instanceColor) eyes.instanceColor.needsUpdate = true;
    },

    destroy() {
      eyes.geometry.dispose();
      eyes.material.dispose();
    },
  };
}
