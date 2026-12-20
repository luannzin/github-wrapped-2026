import * as THREE from "three";
import type { Stage } from "@/story/stage";
import {
  createCoat,
  flat,
  lightOf,
  matter,
  over,
  PLACE,
  raw,
  SCREEN,
  WRITTEN,
} from "./coat";
import { BEST, type Finish } from "./finish";
import {
  blank,
  type Card,
  free,
  HEIGHT,
  layers,
  named,
  stick,
  typeset,
  WIDTH,
} from "./picture";

// Posters in a material, on this side: the one in the hand of the panel, with
// the light moving, and the picture of a single screen.

/** A poster apart: its paper, its squares, its words and its stickers. */
export type Parts = (HTMLCanvasElement | ImageBitmap)[];

const PASTED = /* glsl */ `
  uniform sampler2D uPage;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uPage, vUv);
  }
`;
const SAID = /* glsl */ `
  ${WRITTEN}
  uniform sampler2D uWords;
  uniform vec3 uGround;
  uniform vec3 uColour;
  varying vec2 vUv;
  void main() {
    gl_FragColor = written(texture2D(uWords, vUv), texture2D(uSquares, vUv),
      uGround, uColour, ${PLACE});
  }
`;

function createPress() {
  const renderer = new THREE.WebGLRenderer();
  renderer.autoClear = false;
  const coat = createCoat(renderer);
  const uColour = { value: new THREE.Color() };
  const { uGround } = coat.own;
  const said = flat(
    over(
      matter(SAID, { ...coat.shared, uWords: coat.uWords, uGround, uColour }),
    ),
  );
  const uPage = { value: null as THREE.Texture | null };
  const pasted = flat(over(matter(PASTED, { uPage })));
  const pages = [coat.own.uPaper, coat.shared.uSquares, coat.uWords, uPage];
  let laid: ImageBitmap[] = [];
  let turn = 0;
  return {
    canvas: renderer.domElement,
    /** Puts a poster in it. False if another one came right after. */
    async lay(parts: Parts, { ground, ink }: Card): Promise<boolean> {
      const mine = ++turn;
      const turned = await Promise.all(
        // WebGL reads a picture from the bottom up, and can't turn one of these
        parts.map((part) =>
          createImageBitmap(part, {
            imageOrientation: "flipY",
            premultiplyAlpha: "premultiply",
          }),
        ),
      );
      free(parts);
      if (mine !== turn) {
        for (const one of turned) one.close();
        return false;
      }
      pages.forEach((page, i) => {
        page.value?.dispose();
        laid[i]?.close();
        page.value = new THREE.Texture(turned[i]);
        page.value.needsUpdate = true;
      });
      laid = turned;
      uGround.value.copy(raw(ground));
      coat.own.uBare.value = [raw(ground), raw(ground)];
      coat.own.uInk.value = lightOf(ink);
      uColour.value.copy(raw(ink));
      return true;
    },
    draw(finish: Finish, light = BEST[finish], wide = WIDTH) {
      if (renderer.domElement.width !== Math.round(wide))
        renderer.setSize(Math.round(wide), (wide / WIDTH) * HEIGHT, false);
      coat.wear(finish);
      coat.shared.uLight.value.set(...light);
      coat.draw();
      renderer.render(said, SCREEN);
      renderer.render(pasted, SCREEN);
    },
  };
}
export type Press = ReturnType<typeof createPress>;

// One for the hand and one for the pictures, made once: a browser has few of
// these to give, and the first picture of each takes a tenth of a second.
let hand: Press | undefined;
let printer: Press | undefined;
export const inHand = () => {
  hand ??= createPress();
  return hand;
};

/** The parts of a screen's poster, out of the stage. */
export async function peel(card: Card, stage: Stage | null): Promise<Parts> {
  await typeset(card);
  const { ground, poses, over, stickers = [] } = layers(card, stage);
  const page = (draw: (pen: CanvasRenderingContext2D) => void) => {
    const [canvas, pen] = blank();
    draw(pen);
    return canvas;
  };
  const parts = [
    ground,
    page((pen) => stage?.picture(pen, card.ground, poses)),
    page((pen) => {
      for (const layer of over) pen.drawImage(layer, 0, 0);
    }),
    page((pen) => stick(pen, stickers)),
  ];
  free([...over, ...stickers.map(({ page }) => page)]);
  return parts;
}

let line: Promise<unknown> = Promise.resolve(); // the posters waiting for the printer

/** `picture`, in a material. */
export async function pressed(
  card: Card,
  stage: Stage | null,
  finish: Finish,
): Promise<File> {
  const parts = await peel(card, stage); // now, before the squares move on
  const print = async () => {
    printer ??= createPress();
    await printer.lay(parts, card);
    printer.draw(finish);
    const { canvas } = printer;
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/png"),
    );
    if (!blob) throw new Error("The browser could not draw the picture");
    return named(blob, card);
  };
  // one at a time: another poster laid halfway would be printed in its place
  const made = line.then(print, print);
  line = made.catch(() => {});
  return made;
}
