import RAPIER from "@dimforge/rapier3d-simd";
import { BACK, FRONT } from "./studio";

// The squares while nobody holds them: real boxes in a shallow tray the size
// of the screen. Poses live in the stage's arrays; this reads and writes them.

type Poses = {
  position: Float32Array; // x, y, z
  velocity: Float32Array;
  rotation: Float32Array; // x, y, z, w
  spin: Float32Array;
  size: Float32Array;
};

type Hit = (square: number, force: number) => void;

const GRAVITY = -44;
const JOLT = 2.2; // the change of speed, in one step, that is heard

export function createPhysics(poses: Poses) {
  const { position, velocity, rotation, spin, size } = poses;
  const count = size.length;
  const world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  const events = new RAPIER.EventQueue(true);

  const bodies: RAPIER.RigidBody[] = [];
  const colliders: RAPIER.Collider[] = [];
  const squareOf = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setEnabled(false)
        .setLinearDamping(0.1)
        .setAngularDamping(0.4),
    );
    const collider = world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5)
        .setFriction(0.55)
        .setRestitution(0.28)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(260),
      body,
    );
    bodies.push(body);
    colliders.push(collider);
    squareOf.set(collider.handle, i);
  }

  let tray: RAPIER.RigidBody | undefined;
  let pillar: RAPIER.RigidBody | undefined;
  const finger = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased(),
  );
  world.createCollider(RAPIER.ColliderDesc.ball(1.5).setFriction(0.2), finger);
  // only now: a collider given to a body that is already off stays on, and
  // squares came to rest on an invisible ball in the middle of the screen
  finger.setEnabled(false);

  return {
    /** A floor, two sides, a back and a glass front, with no lid. */
    resize(width: number, height: number) {
      if (tray) world.removeRigidBody(tray);
      tray = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
      const wall = (
        x: number,
        y: number,
        z: number,
        hx: number,
        hy: number,
        hz: number,
      ) =>
        world.createCollider(
          RAPIER.ColliderDesc.cuboid(hx, hy, hz)
            .setTranslation(x, y, z)
            .setFriction(0.5),
          tray,
        );
      const tall = height * 4;
      wall(0, -height / 2 - 5, 0, width * 2, 5, 20);
      wall(-width / 2 - 5, 0, 0, 5, tall, 20);
      wall(width / 2 + 5, 0, 0, 5, tall, 20);
      wall(0, 0, BACK - 5, width * 2, tall, 5);
      wall(0, 0, FRONT + 5, width * 2, tall, 5);
    },

    /** Lets a square go with the speed it already has. */
    release(i: number) {
      const body = bodies[i];
      const p = i * 3;
      const r = i * 4;
      body.setEnabled(true);
      body.setTranslation(
        { x: position[p], y: position[p + 1], z: position[p + 2] },
        true,
      );
      body.setRotation(
        {
          x: rotation[r],
          y: rotation[r + 1],
          z: rotation[r + 2],
          w: rotation[r + 3],
        },
        true,
      );
      body.setLinvel(
        { x: velocity[p], y: velocity[p + 1], z: velocity[p + 2] },
        true,
      );
      body.setAngvel({ x: spin[p], y: spin[p + 1], z: spin[p + 2] }, true);
      this.resizeSquare(i);
    },

    resizeSquare(i: number) {
      const half = size[i] / 2;
      colliders[i].setHalfExtents({ x: half, y: half, z: half });
    },

    hold(i: number) {
      bodies[i].setEnabled(false);
    },

    kick(i: number, x: number, y: number, z: number) {
      const body = bodies[i];
      const v = body.linvel();
      body.setLinvel({ x: v.x + x, y: v.y + y, z: v.z + z }, true);
    },

    /** Something solid that held squares are standing in for. It can move and
     *  grow, and pushes whoever is in the way. `null` removes it. */
    obstacle(box: { x: number; y: number; w: number; h: number } | null) {
      if (!box) {
        if (pillar) world.removeRigidBody(pillar);
        pillar = undefined;
        return;
      }
      const half = { x: box.w / 2, y: box.h / 2, z: 20 };
      if (pillar) {
        pillar.setNextKinematicTranslation({ x: box.x, y: box.y, z: 0 });
        return pillar.collider(0).setHalfExtents(half);
      }
      pillar = world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
          box.x,
          box.y,
          0,
        ),
      );
      world.createCollider(
        RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z),
        pillar,
      );
    },

    /** The visitor's finger is a ball in the tray. `null` takes it away. */
    touch(at: { x: number; y: number } | null) {
      if (!at) return finger.setEnabled(false);
      if (finger.isEnabled())
        return finger.setNextKinematicTranslation({ ...at, z: 0 });
      finger.setTranslation({ ...at, z: 0 }, true);
      finger.setEnabled(true);
    },

    // ponytail: the step follows the screen's own rate, so a run never repeats
    // exactly. A fixed step with interpolation, if one ever has to.
    step(dt: number, free: Uint8Array, hit: Hit) {
      world.timestep = dt;
      world.step(events);
      events.drainContactForceEvents((event) => {
        const square =
          squareOf.get(event.collider1()) ?? squareOf.get(event.collider2());
        if (square === undefined) return;
        // What only leans on it pushes as hard, on every step, for as long as it
        // is there. A knock is what changes how it was moving.
        const { x, y, z } = bodies[square].linvel();
        const [vx, vy, vz] = velocity.subarray(square * 3, square * 3 + 3);
        if (Math.hypot(x - vx, y - vy, z - vz) > JOLT)
          hit(square, event.maxForceMagnitude());
      });
      for (let i = 0; i < count; i++) {
        if (!free[i] || bodies[i].isSleeping()) continue;
        const p = i * 3;
        const r = i * 4;
        const at = bodies[i].translation();
        const turn = bodies[i].rotation();
        const speed = bodies[i].linvel();
        const spinning = bodies[i].angvel();
        position[p] = at.x;
        position[p + 1] = at.y;
        position[p + 2] = at.z;
        rotation[r] = turn.x;
        rotation[r + 1] = turn.y;
        rotation[r + 2] = turn.z;
        rotation[r + 3] = turn.w;
        velocity[p] = speed.x;
        velocity[p + 1] = speed.y;
        velocity[p + 2] = speed.z;
        spin[p] = spinning.x;
        spin[p + 1] = spinning.y;
        spin[p + 2] = spinning.z;
      }
    },

    destroy() {
      events.free();
      world.free();
    },
  };
}
