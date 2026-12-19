// beUI's Confetti (see LICENSE): a burst on one canvas that exists only while
// pieces are in the air. Square pieces here, the same shape as the story's own.

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  flip: number;
  flipSpeed: number;
  sway: number;
  swaySpeed: number;
  size: number;
  color: string;
  born: number;
  life: number;
};

// Paper physics, tuned per frame at 60 fps and scaled by real frame time.
// Strong air drag turns the launch into a quick pop; with gravity it also caps
// the fall at a gentle speed, so pieces drift down instead of dropping.
const GRAVITY = 0.22;
const DRAG = 0.945;
const STAGGER_MS = 90;
const FADE_MS = 600;

let canvas: HTMLCanvasElement | null = null;
let pieces: Piece[] = [];
let last = 0;

function tick(now: number) {
  const context = canvas?.getContext("2d");
  if (!canvas || !context) return;
  const step = Math.min(Math.max(0, (now - last) / (1000 / 60)), 3);
  last = now;
  const drag = DRAG ** step;
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  pieces = pieces.filter((piece) => {
    const age = now - piece.born;
    if (age < 0) return true;
    if (age > piece.life || piece.y > window.innerHeight + 40) return false;
    piece.vx *= drag;
    piece.vy = piece.vy * drag + GRAVITY * step;
    piece.sway += piece.swaySpeed * step;
    piece.x += (piece.vx + Math.sin(piece.sway) * 0.8) * step;
    piece.y += piece.vy * step;
    piece.rotation += piece.spin * step;
    piece.flip += piece.flipSpeed * step;
    context.save();
    context.globalAlpha = Math.min(1, (piece.life - age) / FADE_MS);
    context.translate(piece.x, piece.y);
    context.rotate(piece.rotation);
    context.scale(1, Math.cos(piece.flip));
    context.fillStyle = piece.color;
    context.beginPath();
    context.roundRect(
      -piece.size / 2,
      -piece.size / 2,
      piece.size,
      piece.size,
      piece.size * 0.15,
    );
    context.fill();
    context.restore();
    return true;
  });
  if (pieces.length) return requestAnimationFrame(tick);
  canvas.remove();
  canvas = null;
}

/** Throws a burst straight up from a point of the page. */
export function confetti(x: number, y: number, colors: string[], count = 130) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const now = performance.now();
  for (let i = 0; i < count; i++) {
    const direction = ((90 + (Math.random() - 0.5) * 100) * Math.PI) / 180;
    const speed = 14 + Math.random() * 20;
    pieces.push({
      x,
      y,
      vx: Math.cos(direction) * speed,
      vy: -Math.sin(direction) * speed,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.24,
      flip: Math.random() * Math.PI,
      flipSpeed: 0.06 + Math.random() * 0.1,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.05 + Math.random() * 0.06,
      size: 8 + Math.random() * 10,
      color: colors[i % colors.length],
      born: now + Math.random() * STAGGER_MS,
      life: 2600 + Math.random() * 1200,
    });
  }
  if (canvas) return;
  canvas = document.createElement("canvas");
  canvas.ariaHidden = "true";
  canvas.className = "pointer-events-none fixed inset-0 z-30 size-full";
  document.body.append(canvas);
  const ratio = Math.min(window.devicePixelRatio, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.getContext("2d")?.scale(ratio, ratio);
  last = now;
  requestAnimationFrame(tick);
}
