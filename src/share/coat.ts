import * as THREE from "three";
import { FINISHES, type Finish } from "./finish";
import { HEIGHT, WIDTH } from "./picture";

// What a poster is made of: paper, or a material that answers to the light. The
// one in the panel, the picture that goes out and the film are all drawn with
// this, so what they see is what they post.

/** Gold is always on black, whatever the poster was on. */
const BLACK = raw("#0d0a08");

/** How it all answers to the light, on colours as the page has them. */
const COAT = /* glsl */ `
  uniform int uKind;
  uniform vec2 uLight;
  uniform sampler2D uSquares;
  const vec3 NIGHT = vec3(${BLACK.toArray().join(", ")});

  float bright(vec3 c) { return dot(pow(c, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722)); }

  /** A lamp on something polished: one side of it is sharp, the other fades. */
  float lamp(float v, float from, float to) {
    return smoothstep(from - 0.005, from + 0.005, v) * (1.0 - smoothstep(from, to, v));
  }
  /** What something polished has in front of it, from dark to light with 1 for
   *  as it is. The card isn't quite flat, so it bends. */
  float room(vec2 at) {
    float v = at.y * 0.5 + at.x * 0.42
      + 0.07 * sin(at.x * 2.6 - at.y * 2.1 + uLight.x * 2.0)
      + 0.02 * sin(at.x * 7.0 + at.y * 3.0 - uLight.y * 3.0)
      - dot(uLight, vec2(0.4, 0.45));
    v = fract(v + 1.0);
    return 0.9
      + 0.9 * lamp(v, 0.1, 0.3) - 0.42 * lamp(1.0 - v, 0.9, 1.06)
      + 0.5 * lamp(v, 0.36, 0.4)
      + 1.0 * lamp(1.0 - v, 0.3, 0.56) - 0.44 * lamp(v, 0.7, 0.92);
  }

  /** Gold, from the shadow to the light. */
  vec3 gild(float v) {
    vec3 c = mix(vec3(0.2, 0.11, 0.02), vec3(0.66, 0.43, 0.1), smoothstep(0.0, 0.4, v));
    c = mix(c, vec3(0.95, 0.73, 0.29), smoothstep(0.35, 0.75, v));
    return mix(c, vec3(1.0, 0.95, 0.76), smoothstep(0.75, 1.15, v));
  }
`;

/** For what is written, which is easy to read in all of them. */
export const WRITTEN = /* glsl */ `
  ${COAT}
  /** 'ink' comes multiplied by how much of it there is. It was this 'colour' on
   *  this 'ground'. */
  vec4 written(vec4 ink, vec4 squares, vec3 ground, vec3 colour, vec2 at) {
    if (uKind != 3 || ink.a < 0.004) return ink;
    vec3 own = ink.rgb / ink.a;
    vec3 way = colour - ground;
    float inked = clamp(dot(own - ground, way) / dot(way, way), 0.0, 1.0);
    float lit = clamp(room(at) - 0.6, 0.0, 1.0);
    vec3 c = mix(NIGHT, gild(mix(0.74, 1.12, lit)), inked);
    // on the squares it is whatever they aren't, shadows aside
    if (squares.a > 0.9)
      c = bright(own) < bright(squares.rgb / squares.a) + 0.1 ? NIGHT : gild(1.15);
    return vec4(c * ink.a, ink.a);
  }
`;

/** Where a pixel is, in widths of the poster and with y down. */
export const PLACE = /* glsl */ `vec2(vUv.x, (1.0 - vUv.y) * ${HEIGHT / WIDTH})`;

const LIT = /* glsl */ `
  ${COAT}
  uniform sampler2D uPaper;
  uniform sampler2D uQuiet;
  uniform vec3 uBare[2]; // the paper where nothing is printed, of two on the way
  uniform vec3 uGround; // and what the poster was on
  uniform float uInk; // how light what is written on it is
  varying vec2 vUv;

  /** A picture in gold: as light or as dark as it was, with the ink of one side
   *  far from the paper of the other. */
  vec3 gilt(vec3 c, float lit) {
    float b = bright(c);
    float tone = 0.12 + 0.42 * smoothstep(0.2, 0.4, b) + 0.5 * b;
    return mix(NIGHT, gild(tone * lit), smoothstep(0.0, 0.06, b));
  }

  vec3 coat(vec3 paper, vec4 squares, vec3 own, vec2 at) {
    float there = squares.a;
    vec3 plain = paper * (1.0 - there) + squares.rgb;
    vec2 cell = floor(at * 24.0);
    vec2 inner = abs(fract(at * 24.0) - 0.5);
    float luck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float spark = pow(max(0.0, cos(6.2832 * (luck + dot(uLight, vec2(0.9, 0.7)) + at.y * 0.3))), 18.0)
      * step(max(inner.x, inner.y), 0.42);
    float band = dot(at - vec2(0.5, 0.89), vec2(0.8, 0.6)) - dot(uLight, vec2(0.7, 0.6));
    float sheen = exp(-band * band * 7.0);

    if (uKind == 1) {
      // as much light as there was, in other colours, and more under the lamp
      float phase = dot(at, vec2(0.62, 0.86)) + dot(uLight, vec2(0.8, -0.6)) + luck * 0.05;
      vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (phase + vec3(0.0, 0.33, 0.67)));
      float much = mix(0.34, 0.2, smoothstep(0.9, 1.0, there));
      vec3 lit = mix(plain, plain * (0.55 + rainbow * 0.95), much + sheen * 0.3);
      return lit + (1.0 - lit) * rainbow * (sheen * 0.26 + spark * 0.4);
    }

    float seen = room(at);
    if (uKind == 2) {
      // under light words the lamp is in the colour it falls on, or it goes grey
      float white = uInk > 0.4 ? mix(0.16, 0.8, smoothstep(0.5, 0.9, there)) : 0.8;
      vec3 lit = plain * mix(min(seen, 1.0), 1.0, there * 0.4);
      float glare = max(0.0, seen - 1.0);
      lit = min(vec3(1.0), lit * (1.0 + glare * (0.8 - white)));
      return lit + (1.0 - lit) * glare * white;
    }

    // gold: whatever stands out of the ground
    float lit = mix(0.82, 1.14, clamp(seen - 0.5, 0.0, 1.0));
    float off = min(distance(paper, uBare[0]), distance(paper, uBare[1]));
    float printed = smoothstep(0.08, 0.5, off);
    vec3 under = mix(
      NIGHT + gild(0.8) * (sheen * 0.09 + spark * 0.12), gilt(paper, lit), printed);
    // but what is nearly black, which are the eyes
    float far = smoothstep(0.08, 0.8, distance(own, uGround))
      * mix(0.1, 1.0, smoothstep(0.03, 0.12, bright(own)));
    vec3 piece = gild((0.22 + far * (0.26 + 0.6 * sqrt(bright(own)))) * lit);
    piece = mix(piece, gilt(own, lit), printed);
    // and a shadow is only a shadow
    return under * (1.0 - there) + piece * smoothstep(0.5, 1.0, there) * there;
  }

  /** The same colour, as light as it can be between these two. */
  vec3 held(vec3 c, float least, float most) {
    float light = max(bright(c), 0.0001);
    return min(vec3(1.0), c * pow(clamp(light, least, most) / light, 1.0 / 2.2));
  }

  void main() {
    vec2 at = ${PLACE};
    vec3 paper = texture2D(uPaper, vUv).rgb;
    vec4 squares = texture2D(uSquares, vUv);
    vec3 own = squares.rgb / max(squares.a, 0.001);
    vec3 c = coat(paper, squares, own, at);
    if (uKind < 3) {
      vec2 quiet = texture2D(uQuiet, vUv).rg;
      // how far from the ink the ground has to be: what is big reads at 3 to 1
      float far = mix(3.0, 4.75, quiet.r);
      vec3 ground = uInk > 0.4
        ? held(c, 0.0, (uInk + 0.05) / far - 0.05)
        : held(c, (uInk + 0.05) * far - 0.05, 1.0);
      // what is printed on it has no ink of the poster
      ground = mix(ground, c, smoothstep(0.4, 0.6, distance(paper, uGround)));
      float light = bright(own);
      vec3 face = mix(c, held(c, light * 0.85, light * 1.3 + 0.02), quiet.g);
      c = mix(ground, face, smoothstep(0.5, 0.9, squares.a));
    }
    gl_FragColor = vec4(c, 1.0);
  }
`;

/** Which rows of the poster are written, on the ground and on the squares. The
 *  light goes down on all of a text at once, from side to side, and comes back
 *  little by little far from it: around a line it would be a smudge. */
const ROWS = 96;
const REACH = 24; // rows
const QUIET = /* glsl */ `
  uniform sampler2D uSquares;
  uniform sampler2D uWords;
  varying vec2 vUv;
  void main() {
    vec2 near = vec2(1.0);
    vec2 over = vec2(0.0);
    vec2 under = vec2(0.0);
    for (int y = -${REACH}; y <= ${REACH}; y++) {
      vec2 said = vec2(0.0);
      for (int x = 0; x < 24; x++) {
        vec2 at = vec2((float(x) + 0.5) / 24.0, vUv.y + float(y) / ${ROWS}.0);
        float on = step(0.9, texture2D(uSquares, at).a);
        said = max(said, step(0.2, texture2D(uWords, at).a) * vec2(1.0 - on, on));
      }
      near = min(near, mix(vec2(1.0), vec2(abs(float(y)) / ${REACH}.0), said));
      if (y <= 0) under = max(under, said);
      if (y >= 0) over = max(over, said);
    }
    // between two lines it is as on them
    vec2 quiet = max(over * under, 1.0 - smoothstep(0.12, 0.8, near));
    gl_FragColor = vec4(quiet, 0.0, 1.0);
  }
`;

export const matter = (
  fragmentShader: string,
  uniforms: THREE.ShaderMaterial["uniforms"],
) =>
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });

/** What comes multiplied by its alpha, over whatever is there. */
export function over(material: THREE.ShaderMaterial) {
  material.blending = THREE.CustomBlending;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  return material;
}

/** The whole picture, for the camera of `SCREEN`. */
export const flat = (material: THREE.ShaderMaterial) =>
  new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
export const SCREEN = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -1, 1);

/** A colour as the page has it: what is flat isn't lit. */
export function raw(hex: string) {
  return new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);
}

/** How light a colour is for the eye, from 0 to 1. */
export function lightOf(hex: string) {
  const { r, g, b } = raw(hex);
  return 0.2126 * r ** 2.2 + 0.7152 * g ** 2.2 + 0.0722 * b ** 2.2;
}

/** Puts a poster under the light, all of it but what is written. */
export function createCoat(renderer: THREE.WebGLRenderer) {
  const near = new THREE.WebGLRenderTarget(1, ROWS, { depthBuffer: false });
  /** For everything that answers to the same light. */
  const shared = {
    uKind: { value: 0 },
    uLight: { value: new THREE.Vector2() },
    uSquares: { value: null as THREE.Texture | null },
  };
  const uWords = { value: null as THREE.Texture | null };
  const own = {
    uPaper: { value: null as THREE.Texture | null },
    uBare: { value: [new THREE.Color(), new THREE.Color()] },
    uGround: { value: new THREE.Color() },
    uInk: { value: 1 },
  };
  const quiet = flat(matter(QUIET, { ...shared, uWords }));
  const lit = flat(
    matter(LIT, { ...shared, ...own, uQuiet: { value: near.texture } }),
  );
  return {
    shared,
    own,
    uWords,
    parts: [quiet, lit],
    wear(finish: Finish) {
      shared.uKind.value = FINISHES.indexOf(finish);
    },
    draw() {
      const target = renderer.getRenderTarget();
      renderer.setRenderTarget(near);
      renderer.render(quiet, SCREEN);
      renderer.setRenderTarget(target);
      renderer.render(lit, SCREEN);
    },
  };
}
