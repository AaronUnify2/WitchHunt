// The Hanged (Nov 24, Aaron: at the Pruitts' family plot, "one of those hanged mutants. To give the player something
// novel to fight"; Nov 25: four, the campers off the camcorder's tape; 3D bodies).
//
// Dec 9 (the Act One rework): the tree is the enemy: each swings on a rope from its own limb, and fights from there.
// Dec 22 (Aaron: "probably the least engaging of all of them thus far"; his pick): shoot the rope and it drops; finish
// it on the ground before it climbs back up. The tree's bare and tall now (render/familyCemeteryModel.js), so the ropes
// are in plain sight. (Before: shots sent it up to a heart in a willow's crown, which only opened to be shot while it
// healed, and only from under the fronds.)
//
// One body's life (config.familyPlot.hanged):
//   hang   - limp on its rope, turning slowly. A shot to it or its rope, or Tom within wakeAt of the tree, wakes them
//            all, one by one (dropEvery apart, the one hit first).
//   wake   - its head snaps up, its arms and legs draw up (snapSeconds); the rope creaks.
//   reel   - up its rope (rope.reel m/s) to its perch, rope.perch m under its limb.
//   perch  - waits there (perch [min, max] s). Tom within its rope's reach: it swoops. Out of every rope's reach: it
//            throws debris down at him (debris).
//   swoop  - out and down on its rope at him (swoop.seconds, an arc dipping swoop.sag m), stopping stopShort of him; a
//            hit if he's within hitRange as it arrives.
//   dangle - hangs there by him (dangle.seconds), following him (dangle.follow m/s) as far as its rope lets it, and
//            claws (windup, damage, recover). He backs off past the rope's reach (dangle.snap m more): yanked back up.
//   drop   - its rope shot through (rope.hp): it falls, with what way it had on it.
//   stun   - down in the dirt (ground.stun s). A new rope starts down out of the tree for it.
//   crawl  - drags itself to under its limb (ground.crawl m/s), where the new noose hangs; Tom in its way is raked.
//   tie    - up on its knees, the noose going over its head (ground.tie s); then reel, whole rope again.
//   dead   - down for good: only on the ground can it be hurt (ground.hp, kept from one fall to the next). All four
//            dead: 'hanged:allDead'.
// On its rope a body takes nothing: it shrugs a shot off (no hit marker, dust: as the witch's shield does) and swings,
// and a pulse of her green runs up the rope: that's what's holding it. Enough of them fray the rope through anyway
// (rope.bodyShare of each).
// The ropes are targets (h.rope: a run of short upright pieces down it, wider than it looks: rope.hitRadius).
//
// Pure of three.js: the bodies are the renderer's (a FamilyRenderer per body, given by `makeBody`), so it runs headless
// in tests with makeBody null. FamilyPlot draws the ropes and the debris from h.end, h.knot, h.noose, this.debris.
//
// Events: 'hanged:woke', 'hanged:hit' { body, killed, at }, 'hanged:shrugged' { body, x, y, z }, 'hanged:swoop' { body },
// 'hanged:frayed' { body, x, y, z }, 'hanged:cut' { body, x, y, z }, 'hanged:landed' { body }, 'hanged:retied' { body },
// 'hanged:throw' { body }, 'hanged:killed' { body }, 'hanged:allDead'.

const GRAVITY = 14;
const NECK = 0.865; // the neck's height up a body (where the rope's tied), as a fraction of its height; Dec 23: or the body's own (body.neck)
const GROUNDED = new Set(['stun', 'crawl', 'tie']); // where it can be hurt
const ROPELESS = new Set(['drop', 'stun', 'crawl', 'tie', 'dead']); // its rope cut (a new one coming down, or none)

export class Hanged {
  // cfg: config.familyPlot.hanged. ctx: { player, combat, colliders, ground, bus, rng, makeBody(look) => { mesh,
  // pose(name, rate), update(dt), dispose(), and, Dec 23, neck, eyes(shut, lit, now), tieTo(knot) } | null, sfx(name, at) }.
  constructor(cfg, ctx) {
    this.cfg = cfg;
    Object.assign(this, ctx);
    this.list = [];
    this.ropes = [];
    this.debris = [];
    this.woken = false;
    this.target = { group: this.list };
    this.ropeTarget = { group: this.ropes };
    this.combat?.weapons?.extraTargets?.push(this.target, this.ropeTarget);
  }

  rand() {
    return this.rng?.next?.() ?? Math.random();
  }

  // Hang one under each knot ({ x, y, z } world: where its rope's tied on its limb) in `knots`; tree: { x, z } (the
  // trunk). dead: indices already killed (from a save): left out.
  hang(knots, tree, looks, dead = []) {
    this.clear();
    this.tree = tree;
    this.woken = false;
    knots.slice(0, this.cfg.count).forEach((k, i) => {
      if (dead.includes(i)) return;
      const look = looks[i % looks.length];
      const body = this.makeBody?.(look) ?? null;
      const ground = this.ground.heightAt(k.x, k.z);
      const height = body?.height ?? 1.8;
      const feet = ground + this.cfg.feetUp;
      const h = {
        i,
        look,
        body,
        knot: k,
        state: 'hang',
        t: 0,
        wakeIn: -1,
        x: k.x,
        z: k.z,
        y: feet,
        neck: height * (body?.neck ?? NECK), // metres up it to where the rope's tied
        end: { x: k.x, y: feet + height * (body?.neck ?? NECK), z: k.z }, // the rope's end (its neck)
        noose: 0, // the new rope, coming down for it: 0 (none) .. 1 (down to its reach)
        pulse: -1, // her green running up the rope (seconds since it was shot; -1: none)
        facing: (i * 2.1) % (Math.PI * 2),
        sway: i * 1.7,
        hp: this.cfg.ground.hp,
        ropeHp: this.cfg.rope.hp,
        kick: { x: 0, z: 0 }, // a shot's push on it as it hangs
        alive: true,
        targetable: true,
        shrugs: true, // (on its rope: Weapons gives no hit marker)
        hitRadius: 0.28,
        height,
        headBottom: height - 0.3,
        headRadius: 0.13,
        fullHeight: height,
        takeHit: (amount, part, weapon, at, from) => this.hit(h, amount, part, at, from),
      };
      h.rope = Array.from({ length: this.cfg.rope.pieces }, () => ({
        owner: h,
        x: k.x,
        y: k.y,
        z: k.z,
        hitRadius: this.cfg.rope.hitRadius,
        height: 0.5,
        headBottom: 0.5,
        headRadius: 0,
        facing: 0,
        alive: true,
        targetable: true,
        takeHit: (amount, part, weapon, at) => this.hitRope(h, amount, at),
      }));
      this.list.push(h);
      this.ropes.push(...h.rope);
      body?.pose('hang');
      body?.eyes?.(1, 0, true);
      body?.tieTo?.(k);
    });
    this.placePieces();
    this.place();
  }

  clear() {
    for (const h of this.list) h.body?.dispose();
    this.list.length = 0;
    this.ropes.length = 0;
    this.debris.length = 0;
  }

  // How many are down at him on their ropes now.
  get busy() {
    return this.list.filter((h) => h.state === 'swoop' || h.state === 'dangle').length;
  }

  get alive() {
    return this.list.filter((h) => h.alive).length;
  }

  // Up on its rope (not cut down, not dead)?
  onRope(h) {
    return h.alive && !ROPELESS.has(h.state);
  }

  // How far out across the ground h's rope reaches from under its limb, for a body hanging by its neck at the
  // ground: the rope's length against the drop from the knot to the neck.
  reachOf(h) {
    const neck = this.ground.heightAt(h.knot.x, h.knot.z) + h.neck;
    const drop = Math.max(0, h.knot.y - neck);
    return Math.sqrt(Math.max(0, this.cfg.rope.max ** 2 - drop ** 2));
  }

  // Is Tom within h's swoop? (Its rope's reach plus its claw.)
  inReach(h) {
    const p = this.player.position;
    return Math.hypot(p.x - h.knot.x, p.z - h.knot.z) <= this.reachOf(h) + this.cfg.reach;
  }

  // Wake them all: the first now (or the one that was hit), the rest dropEvery apart.
  wake(first = null) {
    if (this.woken) return;
    this.woken = true;
    const order = [...this.list].filter((h) => h.alive && h.state === 'hang').sort((a, b) => (a === first ? -1 : b === first ? 1 : a.i - b.i));
    order.forEach((h, k) => {
      h.wakeIn = k * this.cfg.dropEvery;
    });
    this.bus?.emit('hanged:woke', {});
  }

  // Its head jerks up as if it's seen you, and drops again (sweep.plot); it doesn't come down.
  twitch(i, seconds = 0.45) {
    const h = this.list.find((x) => x.i === i);
    if (!h || h.state !== 'hang') return;
    h.twitchT = seconds;
    h.body?.pose('wake', 25);
    this.sfx?.('ropeCreak', h);
  }

  // A shot (or a blow) to its body. On the ground it's hurt. On its rope it isn't: it swings, and the rope takes a share.
  hit(h, amount, part, at = null, from = null) {
    if (!h.alive || !h.targetable) return false;
    if (GROUNDED.has(h.state)) {
      h.hp -= amount; // (a head's worth is the weapon's own)
      const killed = h.hp <= 0;
      if (killed) this.kill(h);
      this.bus?.emit('hanged:hit', { body: h, killed, x: at?.x ?? h.x, y: at?.y ?? h.y + 0.3, z: at?.z ?? h.z });
      return killed;
    }
    if (h.state === 'hang') this.wake(h);
    const p = from ?? this.player.position;
    const n = Math.hypot(h.end.x - p.x, h.end.z - p.z) || 1;
    const push = Math.min(1, amount / 50) * this.cfg.rope.kick;
    h.kick.x += ((h.end.x - p.x) / n) * push;
    h.kick.z += ((h.end.z - p.z) / n) * push;
    h.pulse = 0;
    this.bus?.emit('hanged:shrugged', { body: h, x: at?.x ?? h.end.x, y: at?.y ?? h.end.y, z: at?.z ?? h.end.z });
    if (this.onRope(h)) this.wearRope(h, amount * this.cfg.rope.bodyShare, at);
    return false;
  }

  // A shot into its rope.
  hitRope(h, amount, at = null) {
    if (!this.onRope(h)) return false;
    if (h.state === 'hang') this.wake(h);
    h.pulse = 0;
    this.wearRope(h, amount, at);
    return false;
  }

  wearRope(h, amount, at) {
    h.ropeHp -= amount;
    const where = { x: at?.x ?? h.end.x, y: at?.y ?? h.end.y + 0.6, z: at?.z ?? h.end.z };
    if (h.ropeHp > 0) {
      if (amount >= 1) this.sfx?.('ropeCreak', h);
      this.bus?.emit('hanged:frayed', { body: h, ...where });
      return;
    }
    this.cut(h, where);
  }

  // Its rope goes: it drops, carrying on the way it was swinging.
  cut(h, where) {
    const v = this.cfg.ground.carry;
    const sw = h.state === 'swoop' ? { x: (h.to.x - h.from.x) / this.cfg.swoop.seconds, z: (h.to.z - h.from.z) / this.cfg.swoop.seconds } : { x: 0, z: 0 };
    h.state = 'drop';
    h.t = 0;
    h.wakeIn = -1;
    h.vx = sw.x * v + h.kick.x;
    h.vz = sw.z * v + h.kick.z;
    h.vy = 0;
    h.kick.x = h.kick.z = 0;
    h.noose = 0;
    h.pulse = -1;
    h.cutAt = where;
    h.body?.pose('flail', 20);
    this.sfx?.('ropeSnap', h);
    this.sfx?.('hangedSnarl', h);
    this.bus?.emit('hanged:cut', { body: h, ...where });
  }

  kill(h) {
    h.alive = false;
    h.targetable = false;
    h.state = 'dead';
    h.t = 0;
    h.body?.pose('down');
    this.sfx?.('bodyThud', h);
    this.bus?.emit('hanged:killed', { body: h });
    if (this.alive === 0) this.bus?.emit('hanged:allDead', {});
  }

  update(dt) {
    if (!this.list.length) return;
    const p = this.player.position;
    const c = this.cfg;
    if (!this.woken && this.tree && Math.hypot(p.x - this.tree.x, p.z - this.tree.z) < c.wakeAt) this.wake();
    const outOfAll = this.woken && this.list.every((h) => !this.onRope(h) || !this.inReach(h));
    for (const h of this.list) {
      h.t += dt;
      if (h.pulse >= 0 && (h.pulse += dt) > c.rope.pulse) h.pulse = -1;
      // A shot's push on it dies away as it swings.
      const calm = Math.exp(-3 * dt);
      h.kick.x *= calm;
      h.kick.z *= calm;
      if (this.onRope(h) && h.state !== 'hang' && h.state !== 'wake') {
        h.end.x += h.kick.x * dt;
        h.end.z += h.kick.z * dt;
      }
      switch (h.state) {
        case 'hang':
          if (h.twitchT > 0) {
            h.twitchT -= dt;
            if (h.twitchT <= 0) h.body?.pose('hang', 4);
          }
          h.sway += dt * c.sway.rate * (0.7 + 0.22 * h.i); // (each turns at its own pace)
          h.facing += Math.sin(h.sway) * c.sway.amount * dt * 4;
          if (h.wakeIn >= 0) {
            h.wakeIn -= dt;
            if (h.wakeIn <= 0) {
              h.state = 'wake';
              h.t = 0;
              h.body?.pose('wake');
              this.sfx?.('ropeCreak', h);
            }
          }
          break;
        case 'wake':
          if (h.t >= c.snapSeconds) this.toPerch(h);
          break;
        case 'reel':
          if (this.moveEnd(h, this.perchSpot(h), c.rope.reel * (h.yanked ? 1.6 : 1), dt)) {
            h.state = 'perch';
            h.t = 0;
            h.yanked = false;
            h.body?.pose('perch', 10);
            h.waitFor = c.perch[0] + this.rand() * (c.perch[1] - c.perch[0]);
          }
          break;
        case 'perch':
          this.moveEnd(h, this.perchSpot(h), c.rope.reel, dt);
          this.face(h, dt);
          if (h.t < h.waitFor) break;
          if (this.inReach(h) && this.busy < c.atOnce) this.startSwoop(h);
          else if (outOfAll) this.throwDebris(h);
          else h.t = h.waitFor - 0.3; // (others have him: look again shortly)
          break;
        case 'swoop': {
          const S = c.swoop;
          const k = Math.min(1, h.t / S.seconds);
          const e = k * k * (3 - 2 * k);
          const a = h.from;
          const b = h.to;
          h.end.x = a.x + (b.x - a.x) * e;
          h.end.z = a.z + (b.z - a.z) * e;
          h.end.y = a.y + (b.y - a.y) * e - Math.sin(Math.PI * e) * S.sag;
          this.face(h, dt);
          if (k >= 1) {
            if (Math.hypot(p.x - h.end.x, p.z - h.end.z) <= S.hitRange) this.combat?.hurtPlayer?.(S.damage, 1.2);
            h.state = 'dangle';
            h.t = 0;
            h.clawT = 0;
            h.body?.pose('dangle', 20);
            this.sfx?.('hangedSnarl', h);
          }
          break;
        }
        case 'dangle': {
          const D = c.dangle;
          const want = this.byTom(h);
          // He's backed off past where the rope can follow: yanked back up (it gets him nothing).
          if (Math.hypot(want.x - h.knot.x, want.y - h.knot.y, want.z - h.knot.z) > c.rope.max + D.snap) {
            this.toPerch(h, true);
            break;
          }
          this.moveEnd(h, this.taut(h, want), D.follow, dt);
          this.face(h, dt);
          // The claw: windup, a hit if he's still in reach, recover.
          h.clawT += dt;
          if (h.clawT >= c.windup && !h.struck) {
            h.struck = true;
            if (Math.hypot(p.x - h.end.x, p.z - h.end.z) <= c.reach + 0.35) this.combat?.hurtPlayer?.(c.damage, 1.2);
          }
          if (h.clawT >= c.windup + c.recover) {
            h.struck = false;
            h.clawT = 0;
          }
          if (h.t >= D.seconds) this.toPerch(h);
          break;
        }
        case 'drop': {
          h.vy -= GRAVITY * dt;
          h.end.y += h.vy * dt;
          h.end.x += h.vx * dt;
          h.end.z += h.vz * dt;
          this.clearOfTree(h.end);
          const g = this.ground.heightAt(h.end.x, h.end.z);
          if (h.end.y - h.neck <= g) {
            h.state = 'stun';
            h.t = 0;
            h.end.y = g + h.neck;
            h.body?.pose('down', 20);
            this.sfx?.('bodyThud', h);
            this.bus?.emit('hanged:landed', { body: h });
          }
          break;
        }
        case 'stun':
          h.noose = Math.min(0.5, (h.t / c.ground.stun) * 0.5);
          if (h.t >= c.ground.stun) {
            h.state = 'crawl';
            h.t = 0;
            h.clawT = 0;
            h.body?.pose('crawl', 8);
            this.sfx?.('hangedSnarl', h);
          }
          break;
        case 'crawl': {
          // Along the ground to under its limb, where the new noose is coming down for it.
          h.noose = Math.min(1, h.noose + dt / c.ground.lower);
          const dx = h.knot.x - h.end.x;
          const dz = h.knot.z - h.end.z;
          const d = Math.hypot(dx, dz);
          h.facing = turnToward(h.facing, Math.atan2(dx, dz), c.turnRate * dt);
          // Tom in its way: raked at as it drags itself past.
          h.clawT += dt;
          if (h.clawT >= c.recover && Math.hypot(p.x - h.end.x, p.z - h.end.z) < c.ground.rake) {
            h.clawT = 0;
            this.combat?.hurtPlayer?.(c.damage, 1);
          }
          if (d < 0.25) {
            if (h.noose >= 1) {
              h.state = 'tie';
              h.t = 0;
              h.body?.pose('climb', 8);
              this.sfx?.('ropeCreak', h);
            }
            break;
          }
          const step = Math.min(d, c.ground.crawl * dt);
          h.end.x += (dx / d) * step;
          h.end.z += (dz / d) * step;
          this.clearOfTree(h.end);
          h.end.y = this.ground.heightAt(h.end.x, h.end.z) + h.neck;
          break;
        }
        case 'tie':
          if (h.t >= c.ground.tie) {
            h.ropeHp = c.rope.hp;
            h.noose = 0;
            this.bus?.emit('hanged:retied', { body: h });
            this.toPerch(h);
          }
          break;
        default:
          break;
      }
      // Where its body is: hanging by its neck from the rope's end; on the ground, lying, crawling or up on its feet.
      const grounded = GROUNDED.has(h.state) || h.state === 'dead';
      if (h.state !== 'hang' && h.state !== 'wake') {
        h.x = h.end.x;
        h.z = h.end.z;
        h.y = grounded ? this.ground.heightAt(h.x, h.z) : h.end.y - h.neck;
      }
      h.shrugs = !GROUNDED.has(h.state);
      const low = h.state === 'dead' ? 0.4 : h.state === 'stun' ? c.ground.lying[0] : h.state === 'crawl' ? c.ground.lying[1] : h.fullHeight * (h.state === 'dangle' ? 0.85 : 1);
      h.height = low;
      h.headBottom = Math.max(low * 0.6, low - 0.3);
      h.hitRadius = h.state === 'stun' || h.state === 'crawl' ? c.ground.wide : 0.28;
      h.headAt = c.ground.headAt[h.state] ?? null;
      h.headRadius = h.headAt ? c.ground.headWide : 0.13;
    }
    this.placePieces();
    this.updateDebris(dt);
    this.place();
    for (const h of this.list) {
      h.body?.eyes?.(...this.eyesOf(h));
      h.body?.update(dt);
    }
  }

  // The rope's pieces to be shot: strung from its knot down to its neck (or off, with no rope on it).
  placePieces() {
    for (const h of this.list) {
      const on = this.onRope(h);
      const n = h.rope.length;
      const len = (h.knot.y - h.end.y - 0.35) / n;
      h.rope.forEach((q, j) => {
        q.targetable = on && len > 0.02;
        if (!q.targetable) return;
        const k = (j + 0.5) / n;
        q.height = q.headBottom = len + 0.1;
        q.x = h.knot.x + (h.end.x - h.knot.x) * k;
        q.z = h.knot.z + (h.end.z - h.knot.z) * k;
        q.y = h.knot.y - (j + 1) * len;
      });
    }
  }

  // Kept out of the trunk (a fall or a crawl across the plot goes round it).
  clearOfTree(q) {
    const r = this.cfg.ground.trunk;
    const dx = q.x - this.tree.x;
    const dz = q.z - this.tree.z;
    const d = Math.hypot(dx, dz);
    if (d >= r) return;
    const a = Math.atan2(dx, dz) + 0.05; // (and a little round it, never stuck dead behind)
    q.x = this.tree.x + Math.sin(a) * r;
    q.z = this.tree.z + Math.cos(a) * r;
  }

  // Up its rope to its perch (yanked: faster, Tom having backed off past the rope's reach).
  toPerch(h, yanked = false) {
    h.state = 'reel';
    h.t = 0;
    h.yanked = yanked;
    h.struck = false;
    h.body?.pose('haul', yanked ? 30 : 12);
    if (yanked) this.sfx?.('ropeSnap', h);
    else this.sfx?.('ropeCreak', h);
  }

  // Its perch: reeled up short under its limb, swaying a little.
  perchSpot(h) {
    const s = Math.sin(h.t * 1.3 + h.i) * 0.25;
    return { x: h.knot.x + s, y: h.knot.y - this.cfg.rope.perch, z: h.knot.z + Math.cos(h.t * 0.9 + h.i) * 0.2 };
  }

  // Where it wants to hang to claw him: stopShort of him, its feet just off the ground.
  byTom(h) {
    const p = this.player.position;
    const dx = p.x - h.knot.x;
    const dz = p.z - h.knot.z;
    const n = Math.hypot(dx, dz) || 1;
    const back = Math.min(this.cfg.swoop.stopShort, n);
    // (Kept off any other that's at him already: round him a way.)
    let a = Math.atan2(dx, dz);
    const other = this.list.find((o) => o !== h && (o.state === 'swoop' || o.state === 'dangle'));
    if (other) {
      const b = Math.atan2(p.x - other.end.x, p.z - other.end.z);
      const off = Math.atan2(Math.sin(a - b), Math.cos(a - b));
      if (Math.abs(off) < this.cfg.apart) a = b + (off < 0 || (off === 0 && h.i < other.i) ? -1 : 1) * this.cfg.apart;
    }
    const x = p.x - Math.sin(a) * back;
    const z = p.z - Math.cos(a) * back;
    return { x, y: this.ground.heightAt(x, z) + 0.25 + h.neck, z };
  }

  // A point pulled back onto the rope's reach if it's past it.
  taut(h, q) {
    const k = h.knot;
    const d = Math.hypot(q.x - k.x, q.y - k.y, q.z - k.z);
    const max = this.cfg.rope.max;
    if (d <= max) return q;
    const s = max / d;
    return { x: k.x + (q.x - k.x) * s, y: k.y + (q.y - k.y) * s, z: k.z + (q.z - k.z) * s };
  }

  startSwoop(h) {
    h.state = 'swoop';
    h.t = 0;
    h.from = { ...h.end };
    h.to = this.taut(h, this.byTom(h));
    h.body?.pose('swing', 20);
    this.sfx?.('branchThrash', h);
    this.bus?.emit('hanged:swoop', { body: h });
  }

  // Debris thrown down at him from its perch (he's out of every rope's reach).
  throwDebris(h) {
    const D = this.cfg.debris;
    const p = this.player.position;
    const v = this.player.velocity ?? { x: 0, z: 0 };
    const tx = p.x + (v.x ?? 0) * D.lead;
    const tz = p.z + (v.z ?? 0) * D.lead;
    const y1 = this.ground.heightAt(tx, tz);
    const f = D.flight;
    this.debris.push({ x: h.end.x, y: h.end.y, z: h.end.z, vx: (tx - h.end.x) / f, vz: (tz - h.end.z) / f, vy: (y1 - h.end.y + 0.5 * GRAVITY * f * f) / f, t: 0, flight: f, tx, tz, spin: this.rand() * 6 });
    h.t = 0;
    h.waitFor = D.every[0] + this.rand() * (D.every[1] - D.every[0]);
    this.sfx?.('branchThrash', h);
    this.bus?.emit('hanged:throw', { body: h });
  }

  updateDebris(dt) {
    const D = this.cfg.debris;
    const p = this.player.position;
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.t += dt;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      d.y += d.vy * dt;
      d.vy -= GRAVITY * dt;
      if (d.t < d.flight) continue;
      this.debris.splice(i, 1);
      this.sfx?.('bodyThud', { x: d.tx, z: d.tz });
      if (Math.hypot(p.x - d.tx, p.z - d.tz) <= D.reach) this.combat?.hurtPlayer?.(D.damage, 1);
    }
  }

  // The rope's end toward q at up to `speed` m/s, never past the rope's length. True once it's there.
  moveEnd(h, q, speed, dt) {
    const t = this.taut(h, q);
    const e = h.end;
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const dz = t.z - e.z;
    const d = Math.hypot(dx, dy, dz);
    const step = speed * dt;
    if (d <= step) {
      e.x = t.x;
      e.y = t.y;
      e.z = t.z;
      return true;
    }
    e.x += (dx / d) * step;
    e.y += (dy / d) * step;
    e.z += (dz / d) * step;
    return false;
  }

  face(h, dt) {
    const p = this.player.position;
    h.facing = turnToward(h.facing, Math.atan2(p.x - h.end.x, p.z - h.end.z), this.cfg.turnRate * dt);
  }

  // Dec 23 (docs/HANGED_PLAN.md): its eyes, [how far shut, how much of her green's in them]: shut as it hangs dead; open and
  // lit while a rope has it (nothing hurts it then); open and out with its rope cut (now it can be hurt); half shut, killed.
  eyesOf(h) {
    if (!h.alive) return [0.55, 0];
    if (h.state === 'hang' && !(h.twitchT > 0)) return [1, 0];
    return [0, this.onRope(h) ? 1 : 0];
  }

  // How far it leans (radians, forward toward Tom) as it hangs from its neck: into its swoop, swaying as it dangles
  // (pass 2).
  leanOf(h) {
    if (h.state === 'swoop') return 0.75 * Math.sin(Math.PI * Math.min(1, h.t / this.cfg.swoop.seconds));
    if (h.state === 'dangle') return 0.18 + Math.sin(h.t * 3.1 + h.i) * 0.14;
    if (h.state === 'perch' || h.state === 'reel') return Math.sin(h.t * 1.7 + h.i) * 0.08;
    return 0;
  }

  // Each body's mesh where it is: hanging, swinging a little under its limb; else hung by its neck from its rope's
  // end, leaning (Dec 9, pass 2: turned about the neck, so the rope stays tied there); or on the ground.
  place() {
    for (const h of this.list) {
      if (!h.body) continue;
      const m = h.body.mesh;
      m.rotation.order = 'YXZ';
      m.rotation.y = h.facing;
      m.rotation.x = 0;
      if (h.state === 'hang' || h.state === 'wake') {
        const swing = Math.sin(h.sway * 1.3) * 0.05;
        m.position.set(h.knot.x + swing, h.y, h.knot.z + Math.cos(h.sway) * 0.03);
      } else if (h.alive && !GROUNDED.has(h.state)) {
        const a = this.leanOf(h);
        const neck = h.neck;
        m.rotation.x = a;
        m.position.set(h.end.x - Math.sin(h.facing) * Math.sin(a) * neck, h.end.y - Math.cos(a) * neck, h.end.z - Math.cos(h.facing) * Math.sin(a) * neck);
      } else m.position.set(h.x, h.y, h.z);
    }
  }

  // Those near the torch, for its glare check (player/Flashlight.js): pale and close, they blazed in it.
  glareCircles(origin, range, out) {
    for (const h of this.list) {
      if (Math.hypot(h.x - origin.x, h.z - origin.z) > range) continue;
      out.push((h.glare ??= { x: 0, z: 0, r: 0.3, base: 0, top: 0 }));
      Object.assign(h.glare, { x: h.x, z: h.z, base: h.y, top: h.y + h.height });
    }
    return out;
  }

  // Where they are, for a save: which are dead.
  deadIndices() {
    const alive = new Set(this.list.filter((h) => h.alive).map((h) => h.i));
    const all = this.list.map((h) => h.i);
    return all.filter((i) => !alive.has(i));
  }

  dispose() {
    this.clear();
    const xs = this.combat?.weapons?.extraTargets;
    if (xs) for (const t of [this.target, this.ropeTarget]) {
      const i = xs.indexOf(t);
      if (i >= 0) xs.splice(i, 1);
    }
  }
}

export function turnToward(a, b, max) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-max, Math.min(max, d));
}
