// A short message at the top of the screen (controller connected, etc.).

// Seconds to read `text` (pure): base + perWord a word, capped at max.
export function readSeconds(text, r) {
  if (!r) return 0;
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(r.max, r.base + r.perWord * words);
}

export class Toast {
  // words(text) (Dec 22): the text in the device's own buttons (ui/buttonWords.js), or null.
  constructor(uiConfig, words = null) {
    this.cfg = uiConfig;
    this.words = words;
  }

  init(root) {
    this.el = document.createElement('div');
    this.el.className = 'toast hidden';
    root.appendChild(this.el);
    this.remaining = 0;
  }

  // seconds: how long it stays (default config.ui.toastSeconds).
  // Round 2 (Aaron: the information at the top of the screen fades before it can be read): never
  // shorter than the time to read it (config.ui.toastRead: a base plus so long a word, capped).
  // Nov 15 (the toasts and cards pass, Aaron approved): one already showing isn't replaced: the new one waits its
  // turn (a short queue; the same text twice isn't queued again).
  // done() (Dec 22, the text audit): he's done what it says: it goes at once, or never shows.
  show(text, seconds = this.cfg.toastSeconds, done = null) {
    if (done?.()) return;
    if (this.remaining > 0 && this.shown !== String(text)) {
      this.queue ??= [];
      if (!this.queue.some((q) => q.text === text) && this.queue.length < (this.cfg.toastQueue ?? 3)) this.queue.push({ text, seconds, done });
      return;
    }
    this.el.textContent = this.words ? this.words(text) : text;
    this.shown = String(text);
    this.done = done;
    this.el.classList.remove('hidden');
    this.remaining = Math.max(seconds, readSeconds(text, this.cfg.toastRead));
  }

  // held: a card, a paper or a cutscene is up (Nov 15): it waits rather than running out unseen.
  update(dt, held = false) {
    if (this.remaining <= 0) return;
    if (held) return;
    this.remaining = this.done?.() ? 0 : this.remaining - dt;
    if (this.remaining > 0) return;
    this.el.classList.add('hidden');
    let next = this.queue?.shift();
    while (next?.done?.()) next = this.queue.shift();
    if (next) this.show(next.text, next.seconds, next.done);
  }

  // Nov 17: nothing showing and nothing waiting (the menu's Part Two: its set-up's pickups aren't news).
  clear() {
    this.remaining = 0;
    this.queue = [];
    this.el.classList.add('hidden');
  }

  dispose() {
    this.el.remove();
  }
}
