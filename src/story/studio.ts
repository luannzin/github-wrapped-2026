import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// How the squares look, wherever they are drawn: the camera, the light, the
// paper behind them and the squares themselves. The stage plays with it on the
// page, the film in a worker, so nothing here knows about the document.

const FIELD_OF_VIEW = 30;
const AREA = 269; // squares' worth of screen: how big one looks
/** The tray the squares are in, from the back wall to the glass. */
export const FRONT = 1.3;
export const BACK = -2.8;

/** Pixels per stage unit, on a picture of this size. */
export const unitOf = (w: number, h: number) => Math.sqrt((w * h) / AREA);

/** For a stage that nobody looks at: it only knows where everything is. */
const BLIND = {
  setPixelRatio() {},
  setSize() {},
  setAnimationLoop() {},
  render() {},
  compile() {},
  initTexture() {},
  dispose() {},
} as unknown as THREE.WebGLRenderer;

export function createStudio(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  count: number,
  blind = false,
) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 200);
  const renderer = blind
    ? BLIND
    : new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  if (!blind) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const blur = new THREE.PMREMGenerator(renderer);
    scene.environment = blur.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.26;
    blur.dispose();
  }

  // Together the lights add up to one on a square seen from the front, so
  // GitHub's greens come out as GitHub's greens
  const sun = new THREE.DirectionalLight("#ffffff", 1.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  // What the sun doesn't reach. On a poster the half of it behind the squares is
  // the colour of the ground: a side that stands on orange isn't grey
  const bounce = new THREE.HemisphereLight("#ffffff", "#ffffff", 0.45);
  bounce.position.set(0, 0, 1);
  scene.add(sun, sun.target, bounce);

  // The page itself catches the shadows, words included
  const paper = new THREE.ShadowMaterial({ opacity: 0.2 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), paper);
  wall.position.z = BACK;
  wall.receiveShadow = true;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 40), paper);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(wall, floor);

  const square = new RoundedBoxGeometry(1, 1, 1, 3, 0.11);
  // the same, for a picture: there one can be as wide as the poster
  const round = new RoundedBoxGeometry(1, 1, 1, 7, 0.11);
  const squares = new THREE.InstancedMesh(
    square,
    new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    count,
  );
  squares.castShadow = true;
  squares.receiveShadow = true;
  squares.frustumCulled = false;
  squares.instanceColor = new THREE.InstancedBufferAttribute(
    new Float32Array(count * 3),
    3,
  );
  scene.add(squares);

  return {
    renderer,
    scene,
    camera,
    squares,
    floor,

    /** The camera and the light for a frame of this size, in stage units. Gives
     *  back how far the camera is from the middle of the tray. */
    fit(width: number, height: number) {
      camera.aspect = width / height;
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
      return height / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    },

    /** Ready for a picture on this ground, or for the page again. Not all of
     *  them have a square that is worth being that `fine`. */
    print(ground: THREE.ColorRepresentation = "#ffffff", fine = true) {
      bounce.groundColor.set(ground);
      squares.geometry = fine ? round : square;
    },

    destroy() {
      square.dispose();
      round.dispose();
      squares.material.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
