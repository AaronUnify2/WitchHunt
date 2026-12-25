// The film countdown (Dec 25; Aaron's pick for the loading screen): the strip at the head of a reel, 8 down to 2, its hand sweeping
// round. The hand is the download: a turn of it's a seventh of what's wanted, in real bytes (core/downloads.js), and with nothing
// coming it stops where it is while the film runs on. No words. It's shown as the page opens (main.js) and before any film whose
// files aren't here yet (story/Cutscenes.js), in the film's own place on the screen, so it runs straight into it.

export const FROM = 8;
export const TO = 2;
const TURNS = FROM - TO + 1;
const RUN_OUT = 0.9; // seconds the whole of it takes at the quickest, once everything's in
const W = 480;
const H = 360;
const FPS = 20;

// share (0..1) -> { number, turn (0..1 of the hand) }. Pure.
export function leaderAt(share) {
  const at = Math.min(Math.max(share, 0), 1) * TURNS;
  const i = Math.min(TURNS - 1, Math.floor(at));
  return { number: FROM - i, turn: at - i };
}

export class FilmLeader {
  constructor() {
    this.on = false;
    this.shown = 0;
    this.t = 0;
    this.drawn = -1;
  }

  mount(root) {
    this.el = document.createElement('div');
    this.el.className = 'film-leader hidden';
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.el.appendChild(this.canvas);
    root.appendChild(this.el);
    return this;
  }

  show() {
    if (this.on) return;
    this.on = true;
    this.shown = 0;
    this.drawn = -1;
    this.el?.classList.remove('hidden');
  }

  hide() {
    this.on = false;
    this.el?.classList.add('hidden');
  }

  // Each frame: share, how much is here. True once the hand's been all the way round.
  update(dt, share) {
    this.t += dt;
    this.shown = Math.min(1, Math.max(this.shown, Math.min(share, this.shown + dt / RUN_OUT)));
    const frame = Math.floor(this.t * FPS);
    if (this.on && this.canvas && frame !== this.drawn) {
      this.drawn = frame;
      this.draw(this.canvas.getContext('2d'));
    }
    return this.shown >= 1;
  }

  draw(c) {
    if (!c) return;
    const { number, turn } = leaderAt(this.shown);
    const rnd = Math.random; // cosmetic: dust
    const cx = W / 2;
    const cy = H / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0b0a09';
    c.fillRect(0, 0, W, H);
    c.setTransform(1, 0, 0.004 * (rnd() - 0.5), 1, (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 3); // (it weaves in the gate)
    const lit = 0.93 + 0.07 * rnd();
    const g = c.createRadialGradient(cx, cy, 40, cx, cy, 300);
    g.addColorStop(0, `rgb(${176 * lit}, ${170 * lit}, ${152 * lit})`);
    g.addColorStop(1, `rgb(${112 * lit}, ${106 * lit}, ${92 * lit})`);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(5, 5, W - 10, H - 10, 16);
    c.fill();
    c.save();
    c.clip();
    // Where the hand's been.
    const a = -Math.PI / 2 + turn * Math.PI * 2;
    c.fillStyle = 'rgba(40, 36, 30, 0.42)';
    c.beginPath();
    c.moveTo(cx, cy);
    c.arc(cx, cy, 420, -Math.PI / 2, a);
    c.fill();
    c.strokeStyle = 'rgba(20, 18, 15, 0.85)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, cy);
    c.lineTo(W, cy);
    c.moveTo(cx, 0);
    c.lineTo(cx, H);
    c.stroke();
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420);
    c.stroke();
    c.strokeStyle = 'rgba(238, 232, 214, 0.92)';
    c.lineWidth = 5;
    for (const r of [146, 128]) {
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.font = '700 206px "Helvetica Neue", Arial, "Liberation Sans", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = 'rgba(16, 14, 12, 0.94)';
    c.fillText(String(number), cx, cy + 74);
    // Dust, hairs, a scratch that stays a while.
    for (let i = 0; i < 9; i++) {
      c.fillStyle = rnd() < 0.6 ? `rgba(10, 8, 6, ${0.3 + rnd() * 0.5})` : `rgba(250, 246, 232, ${0.3 + rnd() * 0.5})`;
      c.beginPath();
      c.ellipse(rnd() * W, rnd() * H, 0.6 + rnd() * 2.2, 0.6 + rnd() * 1.6, rnd() * 3, 0, 7);
      c.fill();
    }
    if (rnd() < 0.22) {
      c.strokeStyle = 'rgba(12, 10, 8, 0.6)';
      c.lineWidth = 1.2;
      const [x, y] = [rnd() * W, rnd() * H];
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 30 * (rnd() - 0.5), y + 24, x + 46 * (rnd() - 0.5), y + 30 + 20 * rnd());
      c.stroke();
    }
    const s = Math.floor(this.t / 1.7);
    c.strokeStyle = 'rgba(245, 240, 225, 0.28)';
    c.lineWidth = 1;
    c.beginPath();
    const sx = ((s * 137) % W) + rnd() * 2;
    c.moveTo(sx, 0);
    c.lineTo(sx + 2, H);
    c.stroke();
    c.restore();
  }
}
