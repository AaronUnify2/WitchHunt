// The brood (Dec 25, docs/OUTPOST_PLAN.md; Aaron: "cocoons that are hatching. This makes a steady stream of moths and puts
// the idea of destroying them all before they hatch into the players head"). C-9 at the outpost: "BROOD, LIVE" on the
// army's manifest, "NO NOISE NEAR C-9". The Mothman's young, two dozen, hung in the open container and heaped over the
// crates that came out of it, each with a dull glow in it.
//
//  - asleep: till there's a noise (the machine gun blowing up; a shot or a blast near them; one of them hit).
//  - awake: one tears every few seconds, and quicker as it goes; what climbs out comes for Tom (ai/Moths.js). The next
//    one's shaking and bright, the one after stirring: that's the whole explanation. Never more than `most` in the air.
//  - A light draws most of them off him (the barricade's floodlights, once the generator's going), all the more with his
//    torch off.
//  - A shot or a swing bursts one. A blast in the heap takes the lot, and any in the air come down with it.
//  - done: none left to hatch, and none left flying.
//
// The hatching is pure of the scene (tested); drawn by render/BroodRenderer.js. Events: 'brood:woke', 'brood:hatched'
// { left }, 'brood:burst' { left }, 'brood:burned', 'brood:done' { burned }.

const GROUP = 'brood';

// Seconds from the nth to the next (n: how many have hatched): from every[0] down to every[1] over `over` of them.
export function hatchGap(n, bc) {
  const k = Math.min(1, n / bc.over);
  return bc.every[0] + (bc.every[1] - bc.every[0]) * k;
}

// Does moth number i leave him for the lamps? lit: the floodlights are on. torch: Tom's is.
export function goesToLamp(i, lit, torch, lc) {
  if (!lit) return false;
  return (i * 0.618034) % 1 < (torch ? lc.torchShare : lc.share);
}

export class Brood {
  // bc: config.outpost.brood.
  constructor(bc, bus) {
    this.bc = bc;
    this.bus = bus;
  }

  // spots: [{ x, y, z (its middle, in the world), out ({ x, z }: the way a moth leaves it), exit (or null) }].
  // ctx: { moths, player, flashlight(), lamps() ([{ x, y, z }] lit, or []), sfx, combat, renderer }.
  init(spots, ctx) {
    this.spots = spots;
    Object.assign(this, ctx);
    let x = 0;
    let z = 0;
    let y = 0;
    for (const s of spots) {
      x += s.x / spots.length;
      z += s.z / spots.length;
      y += s.y / spots.length;
    }
    this.middle = { x, y, z };
    const r = this.bc.hitRadius;
    this.cocoons = spots.map((s, i) => {
      const c = { i, state: 'whole', health: 0, stir: 0, t: 0 };
      c.target = {
        x: s.x,
        y: s.y - r * 1.4,
        z: s.z,
        targetable: false,
        alive: true,
        hitRadius: r,
        height: r * 2.8,
        headBottom: r * 2.8,
        headRadius: r,
        headshotMultiplier: 1,
        noAssist: true,
        takeHit: (amount) => this.hit(c, amount),
      };
      return c;
    });
    this.group = { group: this.cocoons.map((c) => c.target) };
    this.combat?.weapons?.extraTargets?.push(this.group);
    this.off = [
      this.bus.on('weapon:fired', ({ id } = {}) => this.heard(this.player.position, this.noiseOf?.(id) ?? 0)),
      this.bus.on('explosion', (e) => this.onBlast(e)),
    ];
    this.reset();
  }

  reset() {
    this.state = 'asleep'; // asleep | awake | done
    this.wakeIn = -1; // seconds till the first tears, once something's woken them
    this.hatched = 0;
    this.timer = 0;
    this.burned = false;
    this.burning = 0; // seconds since the heap went up
    this.rolls = 0;
    for (const c of this.cocoons ?? []) {
      c.state = 'whole';
      c.health = this.bc.health;
      c.stir = 0;
      c.t = 0;
      c.target.targetable = true;
    }
    this.next = [];
    this.renderer?.reset();
  }

  get whole() {
    return this.cocoons.reduce((n, c) => n + (c.state === 'whole' ? 1 : 0), 0);
  }

  get flying() {
    return this.moths?.of(GROUP).length ?? 0;
  }

  get done() {
    return this.state === 'done';
  }

  // Is (x, z) by the heap: near enough to set a charge in it?
  near(x, z) {
    return !this.done && this.whole > 0 && this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < this.bc.plantRange);
  }

  // ---- what wakes them --------------------------------------------------------------------------

  // A noise at `at` that carries `radius` metres.
  heard(at, radius) {
    if (this.state !== 'asleep' || radius <= 0) return;
    if (Math.hypot(at.x - this.middle.x, at.z - this.middle.z) < Math.min(radius, this.bc.wakeWithin)) this.wake(this.bc.quiet * 0.4);
  }

  // The first tears in `seconds`. (Already waking: whichever's sooner.)
  wake(seconds = this.bc.quiet) {
    if (this.state !== 'asleep') return;
    this.wakeIn = this.wakeIn < 0 ? seconds : Math.min(this.wakeIn, seconds);
  }

  start() {
    this.state = 'awake';
    this.wakeIn = -1;
    this.timer = 0;
    this.bus.emit('brood:woke');
  }

  // ---- each frame ---------------------------------------------------------------------------------

  // busy: something else has the stage (a cutscene, the witch): nothing more hatches meanwhile.
  update(dt, busy = false) {
    if (this.burned) this.burning += dt;
    if (this.done) {
      this.renderer?.update(dt, this);
      return;
    }
    const p = this.player.position;
    const away = Math.hypot(p.x - this.middle.x, p.z - this.middle.z) > this.bc.holdBeyond;
    if (this.wakeIn >= 0 && !busy && !away) {
      this.wakeIn -= dt;
      if (this.wakeIn < 0) this.start();
    }
    if (this.state === 'awake') {
      this.pickNext();
      const [first, second] = this.next;
      const ease = Math.min(1, dt * 2.5);
      const want = (c) => (c === first ? 0.35 + 0.65 * Math.min(1, Math.max(0, 1 - this.timer / this.bc.shake)) : c === second ? 0.3 : 0);
      for (const c of this.cocoons) if (c.state === 'whole') c.stir += (want(c) - c.stir) * ease;
      const room = this.flying < this.bc.most;
      if (!busy && !away && (room || this.timer > 0.4)) this.timer -= dt;
      if (first && this.timer <= 0 && room && !busy && !away) this.tear(first);
      if (this.moths) {
        this.moths.pace = this.bc.pace;
        this.moths.setLamps((m) => this.lampOf(m));
      }
      if (this.whole === 0 && this.flying === 0) this.finish();
    }
    for (const c of this.cocoons) if (c.state !== 'whole') c.t += dt;
    this.renderer?.update(dt, this);
  }

  // The next two to go: the ones he can see best first (nearest the front of the heap, a bit of chance in it).
  pickNext() {
    this.next = this.next.filter((c) => c.state === 'whole');
    while (this.next.length < 2) {
      let best = null;
      let bestScore = Infinity;
      for (const c of this.cocoons) {
        if (c.state !== 'whole' || this.next.includes(c)) continue;
        const score = c.i * 0.35 + (((c.i + 1) * 7 + this.rolls * 5) % 11);
        if (score < bestScore) {
          bestScore = score;
          best = c;
        }
      }
      if (!best) return;
      this.rolls++;
      this.next.push(best);
    }
  }

  // One tears, and what's in it climbs out.
  tear(c) {
    const s = this.spots[c.i];
    this.open(c);
    this.hatched++;
    this.timer = hatchGap(this.hatched, this.bc);
    this.sfx?.play('cocoonTear', s);
    this.moths?.hatch({ x: s.x, y: s.y, z: s.z, facing: Math.atan2(s.out.x, s.out.z), exit: s.exit }, GROUP);
    this.bus.emit('brood:hatched', { left: this.whole });
  }

  open(c, state = 'torn') {
    c.state = state;
    c.t = 0;
    c.stir = 0;
    c.target.targetable = false;
  }

  // Shot, or hit with something: it bursts, and nothing comes out of it. The rest know about it.
  hit(c, amount) {
    if (c.state !== 'whole') return false;
    c.health -= amount;
    c.stir = 1;
    if (this.state === 'asleep') this.wake(this.bc.quiet * 0.4);
    if (c.health > 0) return false;
    this.open(c, 'burst');
    this.sfx?.play('cocoonBurst', this.spots[c.i]);
    this.renderer?.splash(this.spots[c.i]);
    this.bus.emit('brood:burst', { left: this.whole });
    return true;
  }

  // Where moth m goes instead of Tom: the nearest lit lamp, or null.
  lampOf(m) {
    if (m.group !== GROUP) return null;
    const lamps = this.lamps?.() ?? [];
    if (!goesToLamp(m.i, lamps.length > 0, Boolean(this.flashlight?.()), this.bc.lamps)) return null;
    let best = null;
    let bestD = Infinity;
    for (const l of lamps) {
      const d = Math.hypot(l.x - this.middle.x, l.z - this.middle.z);
      if (d < bestD) {
        bestD = d;
        best = l;
      }
    }
    return best;
  }

  // ---- the end of them ------------------------------------------------------------------------------

  onBlast({ x, z, radius = 6 }) {
    if (this.done) return;
    const d = Math.hypot(x - this.middle.x, z - this.middle.z);
    if (this.whole > 0 && d < radius + this.bc.heapRadius * 0.4) this.burn();
    else if (d < this.bc.blastWakes) this.wake(this.bc.quiet);
  }

  // The lot goes up, and the ones in the air come down with it.
  burn() {
    for (const c of this.cocoons) if (c.state === 'whole') this.open(c, 'burnt');
    this.burned = true;
    this.burning = 0;
    this.sfx?.play('broodBurn', this.middle);
    this.renderer?.burn(this.middle);
    for (const m of this.moths?.of(GROUP) ?? []) m.target.takeHit(1e6);
    this.bus.emit('brood:burned');
    this.finish();
  }

  finish() {
    if (this.done) return;
    this.state = 'done';
    this.next = [];
    if (this.moths) {
      this.moths.pace = null;
      this.moths.setLamps(null);
    }
    this.bus.emit('brood:done', { burned: this.burned });
  }

  // Done already (a save, or a debug start): what's left of it.
  setDone(burned = true) {
    this.state = 'done';
    this.burned = burned;
    this.burning = 1e3;
    for (const c of this.cocoons) this.open(c, burned ? 'burnt' : c.state === 'whole' ? 'torn' : c.state);
    for (const c of this.cocoons) c.t = 1e3;
    if (burned) this.renderer?.burn(this.middle, true);
  }

  // ---- saving ------------------------------------------------------------------------------------------

  // The ones in the air aren't saved: they've gone.
  saveState() {
    return { state: this.state === 'asleep' && this.wakeIn >= 0 ? 'awake' : this.state, burned: this.burned, hatched: this.hatched, cocoons: this.cocoons.map((c) => ({ whole: 0, torn: 1, burst: 2, burnt: 3 })[c.state]).join('') };
  }

  loadState(d) {
    this.reset();
    if (!d) return;
    if (d.state === 'done') {
      this.readCocoons(d.cocoons);
      this.setDone(Boolean(d.burned));
      return;
    }
    this.readCocoons(d.cocoons);
    this.hatched = Math.max(0, d.hatched | 0);
    if (d.state === 'awake') this.wake(this.bc.quiet);
  }

  readCocoons(s) {
    [...String(s ?? '')].forEach((ch, i) => {
      const state = [null, 'torn', 'burst', 'burnt'][Number(ch)];
      if (state && this.cocoons[i]) {
        this.open(this.cocoons[i], state);
        this.cocoons[i].t = 1e3;
      }
    });
  }

  dispose() {
    for (const off of this.off ?? []) off();
    const list = this.combat?.weapons?.extraTargets;
    const i = list?.indexOf(this.group) ?? -1;
    if (i >= 0) list.splice(i, 1);
    this.renderer?.dispose();
  }
}
