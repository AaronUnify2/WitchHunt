// What the family say when Tom's badly hurt (Dec 22; Aaron: the lines as drafted). Nobody did.
//  - Out in the woods, under `radioBelow` of his health for `holdSeconds`: Junie, over the radio, once a run.
//  - Coming in to them under `homeBelow`: Ellen, once a day.
// Saved: whether Junie's has been said (dialogue's own heard list) and the day of Ellen's last.

export class HurtLines {
  constructor(cfg) {
    this.hc = cfg.hurtLines;
    this.low = 0;
    this.day = 0;
  }

  // ctx: { combat, dialogue, clock, withFamily() }.
  init(ctx) {
    Object.assign(this, ctx);
  }

  // playing: the world's running and nothing else has the screen.
  update(dt, playing) {
    if (!playing || !this.combat.alive) return;
    const share = this.combat.health.value / this.combat.health.cfg.max;
    const home = this.withFamily();
    if (home) {
      this.low = 0;
      if (share < this.hc.homeBelow && this.day !== this.clock.day && this.dialogue.say('hurt.home.ellen')) this.day = this.clock.day;
      return;
    }
    this.low = share < this.hc.radioBelow ? this.low + dt : 0;
    if (this.low >= this.hc.holdSeconds && !this.dialogue.heard.has('hurt.radio.junie')) {
      this.low = 0;
      this.dialogue.say('hurt.radio.junie');
    }
  }

  saveState() {
    return { day: this.day };
  }

  loadState(d) {
    this.day = d?.day ?? 0;
    this.low = 0;
  }
}
