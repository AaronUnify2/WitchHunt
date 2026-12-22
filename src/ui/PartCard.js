// The card as each part of the game begins (Part Two, Aaron: "the game is four parts"): PART TWO, up over the world
// for a few seconds and gone. Nothing stops for it. It waits out a cutscene.

export class PartCard {
  constructor(cfg) {
    this.cfg = cfg;
    this.left = 0;
    this.next = null;
  }

  init(root) {
    this.el = document.createElement('div');
    this.el.className = 'part-card';
    root.appendChild(this.el);
  }

  show(title) {
    this.next = { title, wait: this.cfg.after };
  }

  update(dt, held) {
    if (held) {
      this.el.classList.remove('on');
      return;
    }
    if (this.next && (this.next.wait -= dt) <= 0) {
      this.el.textContent = this.next.title;
      this.next = null;
      this.left = this.cfg.seconds;
    }
    this.left = Math.max(0, this.left - dt);
    this.el.classList.toggle('on', this.left > 0);
  }

  clear() {
    this.next = null;
    this.left = 0;
    this.el?.classList.remove('on');
  }
}
