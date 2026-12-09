// The Hanged (Nov 24, Aaron: at the Pruitts' family plot, "one of those hanged mutants. To give the player something
// novel to fight"; Nov 25: four, the campers off the camcorder's tape; 3D bodies).
//
// Dec 9 (the Act One rework, Aaron's notes doc and picks; DESIGN.md "Act One enemy rework"): the tree is the enemy.
// They no longer drop and run at Tom (on the ground they were only fast zombies): each swings on a rope from its own
// heart, high in the willow (render/familyCemeteryModel.js), and fights from there, like a monkey on a tether.
//
// One body's life (config.familyPlot.hanged):
//   hang   - limp on its rope under its heart, turning slowly. A shot to it, or Tom within wakeAt of the tree, wakes
//            them all, one by one (dropEvery apart, the one hit first).
//   wake   - its head snaps up, its arms and legs draw up (snapSeconds); the rope creaks.
//   reel   - up its rope (rope.reel m/s) to its perch, rope.perch m under its heart, among the fronds.
//   perch  - waits there (perch [min, max] s). Tom within its rope's reach: it swoops. Out of every rope's reach: it
//            throws debris down at him (debris), and its wounds heal (regen a second).
//   swoop  - out and down on its rope at him (swoop.seconds, an arc dipping swoop.sag m), stopping stopShort of him; a
//            hit if he's within hitRange as it arrives.
//   dangle - hangs there by him (dangle.seconds), following him (dangle.follow m/s) as far as its rope lets it, and
//            claws (windup, damage, recover). He backs off past the rope's reach (dangle.snap m more): yanked back up
//            (Aaron's Dec 4 rope note: backing off gets him nothing).
//   heal   - once it's taken woundAt damage (shots alone never kill it): up its rope to its heart; the heart opens while
//            it heals (heal.seconds), then shuts, and it's whole again.
//   fall   - its heart burst: it drops dead off its rope to the ground.
//   dead   - down on its back. All four dead: 'hanged:allDead'.
// The hearts (h.heart): shut until their Hanged ties on to heal; only Tom under the canopy (within hearts.canopy of
// the trunk) can hurt one (the fronds hide them). An open heart shot through (hearts.hp): its Hanged dies. The second
// way to win: heavy fire on a shut heart from under the canopy (hearts.shell) cracks it open for good.
// The ropes can't be cut (bullets pass through: they aren't targets). Each runs from a Hanged up to its own heart.
//
// Pure of three.js: the bodies are the renderer's (a FamilyRenderer per body, given by `makeBody`), so it runs headless
// in tests with makeBody null. FamilyPlot draws the ropes, the hearts and the debris from h.end, h.heart, this.debris.
//
// Events: 'hanged:woke', 'hanged:hit' { body, killed }, 'hanged:swoop' { body }, 'hanged:heal' { body },
// 'hanged:heartOpen' { body, forced }, 'hanged:throw' { body }, 'hanged:killed' { body }, 'hanged:allDead'.

const GRAVITY = 14;
const NECK = 0.865; // the neck's height up a body (where the rope's tied), as a fraction of its height

export class Hanged {
  // cfg: config.familyPlot.hanged. ctx: { player, combat, colliders, ground, bus, rng, makeBody(look) => { mesh,
  // pose(name, rate), update(dt), dispose() } | null, sfx(name, at) }.
  constructor(cfg, ctx) {
    this.cfg = cfg;
    Object.assign(this, ctx);
    this.list = [];
    this.hearts = [];
    this.debris = [];
    this.woken = false;
    this.target = { group: this.list };
    this.heartTarget = { group: this.hearts };
    this.combat?.weapons?.extraTargets?.push(this.target, this.heartTarget);
  }

  rand() {
    return this.rng?.next?.() ?? Math.random();
  }

  // Hang one under each heart ({ x, y, z } world) in `hearts`; tree: { x, z } (the trunk). dead: indices already
  // killed (from a save): left out (their hearts dead too).
  hang(hearts, tree, looks, dead = []) {
    this.clear();
    this.tree = tree;
    this.woken = false;
    hearts.slice(0, this.cfg.count).forEach((k, i) => {
      if (dead.includes(i)) return;
      const look = looks[i % looks.length];
      const body = this.makeBody?.(look) ?? null;
      const ground = this.ground.heightAt(k.x, k.z);
      const height = body?.height ?? 1.8;
      const feet = ground + this.cfg.feetUp;
      const H = this.cfg.hearts;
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
        end: { x: k.x, y: feet + height * NECK, z: k.z }, // the rope's end (its neck)
        facing: (i * 2.1) % (Math.PI * 2),
        sway: i * 1.7,
        wound: 0,
        alive: true,
        targetable: true,
        hitRadius: 0.28,
        height,
        headBottom: height - 0.3,
        headRadius: 0.13,
        fullHeight: height,
        takeHit: (amount, part) => this.hit(h, amount, part),
      };
      h.heart = {
        owner: h,
        x: k.x,
        y: k.y - H.hitRadius, // (a target's y is its foot)
        z: k.z,
        hitRadius: H.hitRadius,
        height: H.hitRadius * 2,
        headBottom: 99,
        headRadius: 0,
        facing: 0,
        alive: true,
        targetable: false,
        noAssist: true,
        open: false,
        forced: false,
        shell: H.shell,
        hp: H.hp,
        takeHit: (amount) => this.hitHeart(h, amount),
      };
      this.list.push(h);
      this.hearts.push(h.heart);
      body?.pose('hang');
    });
    this.place();
  }

  clear() {
    for (const h of this.list) h.body?.dispose();
    this.list.length = 0;
    this.hearts.length = 0;
    this.debris.length = 0;
  }

  get alive() {
    return this.list.filter((h) => h.alive).length;
  }

  // Is Tom under the willow's canopy (where the hearts can be seen and hurt)?
  underCanopy() {
    const p = this.player.position;
    return Boolean(this.tree) && Math.hypot(p.x - this.tree.x, p.z - this.tree.z) <= this.cfg.hearts.canopy;
  }

  // How far out across the ground h's rope reaches from under its heart, for a body hanging by its neck at the
  // ground: the rope's length against the drop from the heart to the neck.
  reachOf(h) {
    const neck = this.ground.heightAt(h.knot.x, h.knot.z) + h.fullHeight * NECK;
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

  hit(h, amount, part) {
    if (!h.alive || !h.targetable) return false;
    const mult = part === 'head' ? 1.6 : 1;
    if (h.state === 'hang') this.wake(h);
    h.wound += amount * mult;
    this.bus?.emit('hanged:hit', { body: h, killed: false });
    if (h.wound >= this.cfg.woundAt && h.state !== 'heal') this.startHeal(h);
    return false;
  }

  // A shot into its heart: only from under the canopy. Open: its Hanged dies once it's through. Shut: it cracks open
  // (for good) once enough has gone into it.
  hitHeart(h, amount) {
    const H = h.heart;
    if (!H.alive || !h.alive || !this.underCanopy()) return false;
    if (!this.woken) this.wake(h);
    if (H.open) {
      H.hp -= amount;
      if (H.hp <= 0) {
        this.kill(h);
        this.bus?.emit('hanged:hit', { body: h, killed: true });
        return true;
      }
      return false;
    }
    H.shell -= amount;
    if (H.shell <= 0) {
      H.open = true;
      H.forced = true;
      this.sfx?.('branchThrash', H);
      this.bus?.emit('hanged:heartOpen', { body: h, forced: true });
    }
    return false;
  }

  startHeal(h) {
    h.state = 'heal';
    h.t = 0;
    h.healing = false;
    h.targetable = false;
    h.body?.pose('haul', 14);
    this.sfx?.('branchThrash', h);
    this.bus?.emit('hanged:heal', { body: h });
  }

  kill(h) {
    h.alive = false;
    h.targetable = false;
    h.heart.alive = false;
    h.heart.targetable = false;
    h.heart.open = false;
    h.state = 'fall';
    h.t = 0;
    h.vy = 0;
    h.body?.pose('down');
    this.sfx?.('ropeSnap', h);
    this.bus?.emit('hanged:killed', { body: h });
    if (this.alive === 0) this.bus?.emit('hanged:allDead', {});
  }

  update(dt) {
    if (!this.list.length) return;
    const p = this.player.position;
    const c = this.cfg;
    if (!this.woken && this.tree && Math.hypot(p.x - this.tree.x, p.z - this.tree.z) < c.wakeAt) this.wake();
    const under = this.underCanopy();
    const outOfAll = this.woken && this.list.every((h) => !h.alive || !this.inReach(h));
    for (const h of this.list) {
      h.t += dt;
      // Its heart: a target only from under the canopy; the wounds heal while he keeps out of every rope's reach.
      h.heart.targetable = h.heart.alive && under;
      h.heart.noAssist = !h.heart.open;
      if (h.alive && outOfAll && h.state !== 'heal') h.wound = Math.max(0, h.wound - c.regen * dt);
      switch (h.state) {
        case 'hang':
          if (h.twitchT > 0) {
            h.twitchT -= dt;
            if (h.twitchT <= 0) h.body?.pose('hang', 4);
          }
          h.sway += dt * c.sway.rate;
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
          if (this.inReach(h)) this.startSwoop(h);
          else if (outOfAll) this.throwDebris(h);
          else h.t = h.waitFor - 0.3; // (someone else has him: look again shortly)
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
        case 'heal': {
          const at = { x: h.knot.x, y: h.knot.y - 0.5, z: h.knot.z };
          if (!h.healing) {
            if (this.moveEnd(h, at, c.rope.reel, dt)) {
              h.healing = true;
              h.t = 0;
              h.healFrom = h.wound;
              if (!h.heart.open) {
                h.heart.open = true;
                h.heart.hp = c.hearts.hp;
                this.bus?.emit('hanged:heartOpen', { body: h, forced: false });
              }
            }
            break;
          }
          h.wound = Math.max(0, h.healFrom * (1 - h.t / c.heal.seconds));
          if (h.t >= c.heal.seconds) {
            h.wound = 0;
            if (!h.heart.forced) h.heart.open = false;
            h.heart.hp = c.hearts.hp;
            h.targetable = true;
            this.toPerch(h);
          }
          break;
        }
        case 'fall': {
          h.vy -= GRAVITY * dt;
          h.end.y += h.vy * dt;
          const g = this.ground.heightAt(h.end.x, h.end.z);
          if (h.end.y - h.fullHeight * NECK <= g) {
            h.state = 'dead';
            h.t = 0;
            h.end.y = g + h.fullHeight * NECK;
            this.sfx?.('bodyThud', h);
          }
          break;
        }
        default:
          break;
      }
      // Where its body is: hanging by its neck from the rope's end (on the ground once dead).
      if (h.state !== 'hang' && h.state !== 'wake') {
        h.x = h.end.x;
        h.z = h.end.z;
        h.y = h.state === 'dead' ? this.ground.heightAt(h.x, h.z) : h.end.y - h.fullHeight * NECK;
      }
      if (h.state === 'dead') h.height = 0.4;
      else if (h.alive) {
        const low = h.state === 'dangle' ? 0.85 : 1;
        h.height = h.fullHeight * low;
        h.headBottom = h.height - 0.3;
      }
    }
    this.updateDebris(dt);
    this.place();
    for (const h of this.list) h.body?.update(dt);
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

  // Its perch: reeled up short among the fronds, under its heart, swaying a little.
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
    const x = p.x - (dx / n) * back;
    const z = p.z - (dz / n) * back;
    return { x, y: this.ground.heightAt(x, z) + 0.25 + h.fullHeight * NECK, z };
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

  // How far it leans (radians, forward toward Tom) as it hangs from its neck: into its swoop, swaying as it dangles
  // (pass 2).
  leanOf(h) {
    if (h.state === 'swoop') return 0.75 * Math.sin(Math.PI * Math.min(1, h.t / this.cfg.swoop.seconds));
    if (h.state === 'dangle') return 0.18 + Math.sin(h.t * 3.1 + h.i) * 0.14;
    if (h.state === 'perch' || h.state === 'reel' || h.state === 'heal') return Math.sin(h.t * 1.7 + h.i) * 0.08;
    return 0;
  }

  // Each body's mesh where it is: hanging, swinging a little under its heart; else hung by its neck from its rope's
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
      } else if (h.alive) {
        const a = this.leanOf(h);
        const neck = h.fullHeight * NECK;
        m.rotation.x = a;
        m.position.set(h.end.x - Math.sin(h.facing) * Math.sin(a) * neck, h.end.y - Math.cos(a) * neck, h.end.z - Math.cos(h.facing) * Math.sin(a) * neck);
      } else m.position.set(h.x, h.y, h.z);
    }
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
    if (xs) for (const t of [this.target, this.heartTarget]) {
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
