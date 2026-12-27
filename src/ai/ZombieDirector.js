// The night's zombies (M4): owns the sigils and everything round them.
//  - Planting: the witch (M7, ai/Witch.js) walks to a spot chosen by
//    chooseSpot() (ai/sigilPlanter.js: mostly empty sigil grounds) and
//    calls plant() when her ritual ends. The five-sigil cap holds.
//  - Raising: at night each sigil raises zombies round itself (a single,
//    a horde or a mutant, by level) up to its own cap; sigil grounds
//    raise faster. Zombies climb out of the ground and wander the
//    pathways until they notice the player.
//  - The zombie level = active sigils (1-5), map-wide, unless the debug
//    menu overrides it.
//  - Dawn: most zombies sink back into the ground; a few stragglers stay.
//  - Digging: hold interact beside a sigil to dig it up (damage
//    interrupts); the level drops at once.
//  - M6, night marches: each raising rolls whether it's a marching group
//    (odds set so about two thirds of the night's zombies march). A
//    group (4 at level 1 up to 10 at level 5; a mutant can lead one; a
//    horde marches as it is) climbs out together and sets off along the
//    pathways for the station at once. A sigil raises at most its night
//    quota.
//  - M6, revisits (Aaron): at night, coming back to an encounter you've
//    visited before turns up a few zombies hanging about there.
//  - M9.2: a sigil with `hold` (metres) keeps its dead round it: they
//    linger there and never march (Night 1's sigil at the storm shelter).
//    A sigil marked `known` shows on the map (the family saw it go in).
//
// Events: 'sigil:planted' { sigil }, 'sigil:dug' { sigil },
// 'sigil:raised' { sigil, type, count }, 'zombies:levelChanged' { level },
// 'march:departed' { sigil, count }, 'revisit:spawned' { clearing, count }.

import { Sigils } from './Sigils.js';
import { chooseSigilSpot } from './sigilPlanter.js';
import { levelForSigils, clampLevel, MAX_LEVEL } from './zombieLevels.js';
import { Digging } from '../player/Digging.js';
import { Revisits } from './revisits.js';
import { SigilRenderer } from '../render/SigilRenderer.js';
import { SigilGroundMarkers } from '../render/SigilGroundMarkers.js';
import { DEBUG, ENEMY_TABS } from '../debug/DebugMenu.js';

// The chance a raising is a marching group of `size`, so that `share`
// of the zombies raised march (the rest are single wanderers):
// p * size / (p * size + (1 - p)) = share.
export function marchChance(share, size) {
  if (share >= 1) return 1;
  if (share <= 0) return 0;
  return share / (size * (1 - share) + share);
}

export class ZombieDirector {
  constructor(cfg, rng, bus) {
    this.cfg = cfg;
    this.rng = rng;
    this.bus = bus;
  }

  // world: World. combat: Combat (enemies, sfx, hud, alive). notify(text): a toast.
  init(scene, world, combat, player, notify) {
    const cfg = this.cfg;
    this.world = world;
    this.combat = combat;
    this.enemies = combat.enemies;
    this.player = player;
    this.notify = notify;
    this.sigils = new Sigils(cfg.sigils, this.rng.fork('sigils'));
    this.sigils.init();
    this.plantRng = this.rng.fork('planter');
    this.digging = new Digging(cfg.digging);
    this.digging.init();
    this.renderer = new SigilRenderer(cfg.sigils.look, this.rng.fork('sigil-look'));
    this.renderer.init(scene, cfg.sigils.cap);
    this.markers = new SigilGroundMarkers(cfg.sigilGroundMarker, this.rng.fork('ground-markers'));
    this.markers.init(scene, world.map, world.ground);
    this.levelOverride = null; // debug: 1-5, or null for "count the sigils"
    this.level = 1;
    this.showOnMap = false;
    this.teleportIndex = -1;
    this.scrapeTimer = 0;
    this.due = [];
    this.hud = { prompt: '', progress: 0 }; // read by Combat's HUD each frame
    this.dawnSeconds = cfg.clock.phases.find((p) => p.name === 'dawn')?.seconds ?? 60;
    this.marchRng = this.rng.fork('marches');
    this.wormRng = this.rng.fork('worms'); // Dec 26: its own, so the rest of a seed's night is as it was
    this.spawned = []; // reused: the zombies one raising spawned
    this.marchesSent = 0; // groups sent tonight (overlay)
    this.revisits = new Revisits(cfg.revisits, world.map.clearings);
    this.revisits.init();
    this.revisitRng = this.rng.fork('revisits');
    this.revisitsTonight = 0;
    this.night = null; // the night number while it's night
    this.drawDistance = Infinity;
    this.wireEvents();
  }

  wireEvents() {
    const { bus } = this;
    this.unsubscribers = [
      bus.on('phase:night', ({ day }) => {
        this.night = day ?? 0;
        this.marchesSent = 0;
        this.revisitsTonight = 0;
        this.sigils.startNight();
        this.enemies.cancelThinning();
      }),
      bus.on('phase:dawn', () => {
        this.night = null;
        this.enemies.thinOut(this.dawnSeconds);
      }),
      bus.on('phase:day', () => (this.night = null)),
      bus.on('player:hurt', () => this.digging.interrupt()),
      bus.on('player:respawned', () => this.digging.init()),
      bus.on('weapon:fired', ({ id }) => this.onNoise(this.cfg.weapons[id]?.noise ?? 0)),
      // Dec 22 (stealth): a swing only turns the heads of those right by him (the body falling does, if it's a quiet kill).
      bus.on('weapon:swing', ({ id, quiet } = {}) => {
        const p = this.player.position;
        if (!quiet) this.enemies.startle(p.x, p.z, this.cfg.weapons[id]?.noise ?? this.cfg.weapons.shovel.noise ?? 0);
      }),
    ];
  }

  onNoise(radius) {
    if (radius <= 0) return;
    const p = this.player.position;
    this.enemies.alert(p.x, p.z, radius);
  }

  get effectiveLevel() {
    return this.levelOverride ?? levelForSigils(this.sigils.count);
  }

  // phase: the clock's phase. playing: false while a menu or the map is open.
  update(dt, input, playing, phase, cameraPosition, daylight) {
    const level = this.effectiveLevel;
    if (level !== this.level) {
      this.level = level;
      this.bus.emit('zombies:levelChanged', { level });
    }
    this.enemies.setLevel(level);
    if (playing) {
      const sc = this.cfg.sigils;
      const raising = sc.spawnPhases.includes(phase);
      const quota = sc.nightQuota[level - 1] ?? Infinity;
      for (const s of this.sigils.update(dt, raising, (sg) => this.enemies.ownedCount(sg), this.due, quota)) {
        // Session 18 (Aaron): the sigil Tom's digging up raises nothing more while the shovel's in it.
        if (this.digging.active && this.digging.target === s) continue;
        this.raise(s);
      }
      const p = this.player.position;
      for (const c of this.revisits.update(p.x, p.z, phase === 'night' ? this.night ?? 0 : null)) this.spawnRevisit(c);
      this.updateDigging(dt, input);
    } else {
      this.hud.prompt = '';
    }
    this.renderer.update(dt, daylight, cameraPosition, this.drawDistance);
    this.markers.update(cameraPosition);
  }

  // ---- raising -------------------------------------------------------------

  // One raising: a wanderer (counted toward the sigil's own cap), or a
  // marching group (a horde, or a group of the level's size) that sets
  // off for the station at once.
  raise(sigil) {
    const sc = this.cfg.sigils;
    const level = this.enemies.level;
    const quota = sc.nightQuota[level - 1] ?? Infinity;
    const size = Math.max(1, Math.min(sc.marchGroupSize[level - 1] ?? 1, quota - sigil.nightRaised));
    let plan = this.enemies.rollPlan();
    const out = this.spawned;
    out.length = 0;
    const opts = { ringMin: sc.spawnRadius[0], ringMax: sc.spawnRadius[1], mix: sigil.variants, rise: true, out };
    let spawned = 0;
    // M9.2: a sigil that holds its dead (Night 1's at the storm shelter):
    // they hang about it and never march on the station.
    if (sigil.hold > 0) {
      if (plan.type === 'horde') plan = { type: 'single', count: 1 };
      spawned = this.enemies.spawnPlanned(plan, sigil.x, sigil.z, { ...opts, mode: 'linger', owner: sigil, linger: { x: sigil.x, z: sigil.z, r: sigil.hold } });
    } else if (!this.marchRng.chance(marchChance(sc.marchShare, size))) {
      if (plan.type === 'horde') plan = { type: 'single', count: 1 }; // a horde always marches
      spawned = this.enemies.spawnPlanned(plan, sigil.x, sigil.z, { ...opts, mode: 'wander', owner: sigil });
    } else {
      opts.mode = 'march';
      if (plan.type === 'horde') {
        spawned = this.enemies.spawnPlanned(plan, sigil.x, sigil.z, opts);
      } else {
        // A mutant can lead a group; the rest are singles round the same spot.
        if (plan.type === 'mutant') spawned += this.enemies.spawnPlanned(plan, sigil.x, sigil.z, opts);
        while (spawned < size) {
          const n = this.enemies.spawnPlanned({ type: 'single', count: 1 }, sigil.x, sigil.z, opts);
          if (n === 0) break;
          spawned += n;
        }
      }
      if (spawned > 0) {
        this.enemies.formMarch(out, out[0].horde ?? { leader: null, radius: this.cfg.zombies.horde.radius });
        this.marchesSent++;
        this.bus.emit('march:departed', { sigil, count: spawned });
      }
    }
    if (spawned === 0) return;
    this.wormify(out);
    sigil.raised += spawned;
    sigil.nightRaised += spawned;
    this.combat.sfx.play('rise', sigil);
    this.bus.emit('sigil:raised', { sigil, type: plan.type, count: spawned });
  }

  // Dec 26 (Aaron: "The sigils she plants are essentially mini portals to the other dimension... instead of zombies that come up,
  // it's worms in people's clothing"): what a sigil raises is worms (config.wormPeople.share of it), never a mutant.
  // (Dec 27, Aaron: Night 1's own, at the storm shelter, the same; what stands round it: StormShelter.asWorms.)
  wormify(list, share = this.cfg.wormPeople?.share ?? 0) {
    for (const z of list) if (z.kind === 'zombie' && this.wormRng.chance(share)) this.enemies.becomeWorm(z);
  }

  // ---- night marches -------------------------------------------------------

  // Debug: raise a marching group at a sigil now (whatever the odds).
  raiseMarch(sigil) {
    const share = this.cfg.sigils.marchShare;
    this.cfg.sigils.marchShare = 1;
    this.raise(sigil);
    this.cfg.sigils.marchShare = share;
  }

  // Revisited at night: a few zombies hanging about the clearing.
  spawnRevisit(clearing) {
    const rc = this.cfg.revisits;
    const r = clearing.radius * rc.spread;
    const count = this.revisitRng.int(rc.count[0], rc.count[1]);
    const mix = this.world.variantMix(clearing);
    const linger = { x: clearing.x, z: clearing.z, r };
    let n = 0;
    for (let i = 0; i < count; i++) {
      n += this.enemies.spawnPlanned({ type: 'single', count: 1 }, clearing.x, clearing.z, { ringMin: 0, ringMax: r, mix, mode: 'linger', rise: false, linger });
    }
    if (n > 0) {
      this.revisitsTonight++;
      this.bus.emit('revisit:spawned', { clearing, count: n });
    }
    return n;
  }

  // ---- planting ------------------------------------------------------------

  // A spot for the witch's next sigil, by her rules (M7; M9.1: plantArea(),
  // if set, returns where she may plant now, or null for anywhere). planned: spots
  // she's already set out for tonight (kept apart like sigils). Not
  // checked against the player: she walks there, so a player staking out a
  // sigil ground can be waiting for her. Returns a spot or null.
  chooseSpot(planned = []) {
    const w = this.world;
    const taken = planned.length ? [...this.sigils.list, ...planned] : this.sigils.list;
    const plannedGrounds = new Set(planned.map((s) => s.groundId));
    // Plan #10: her first real planting (night 2, before the cordon) goes to the cluster's sigil ground,
    // under camera seven, the same on every run, as the rest of the opening is.
    const planter = this.forceGround?.() ? { ...this.cfg.planter, groundChance: 1 } : this.cfg.planter;
    return chooseSigilSpot(w.map, w.ground, taken, null, planter, this.plantRng, (id) => this.sigils.groundFree(id) && !plannedGrounds.has(id), this.plantArea?.() ?? null);
  }

  // Debug: one sigil by her rules, at once (no witch walking there).
  plantOne() {
    if (this.sigils.full) return null;
    const spot = this.chooseSpot();
    return spot ? this.plant(spot) : null;
  }

  // Debug: plant one right here, ignoring the rules (but not the cap).
  plantAt(x, z) {
    if (this.sigils.full) return null;
    const w = this.world;
    const pos = w.ground.clamp({ x, z });
    const inside = w.clearingAt(pos.x, pos.z);
    const ground = inside?.kind === 'sigilGround' && this.sigils.groundFree(inside.id) ? inside.id : -1;
    const near = w.nearestClearing(pos.x, pos.z).clearing;
    return this.plant({ x: pos.x, z: pos.z, y: w.ground.heightAt(pos.x, pos.z), groundId: ground, clearingId: near.id });
  }

  plant(spot) {
    const clearing = this.world.map.clearings[spot.clearingId];
    spot.variants = clearing ? this.world.variantMix(clearing) : null;
    const sigil = this.sigils.plant(spot);
    if (!sigil) return null;
    this.renderer.add(sigil, this.world.ground);
    this.bus.emit('sigil:planted', { sigil });
    return sigil;
  }

  // ---- digging -------------------------------------------------------------

  updateDigging(dt, input) {
    const p = this.player.position;
    // Session 16 (Aaron): FirstDay locks digging on Night 1 (no prompt at all).
    // Session 16: nor from a platform (up the tower, or down in the storm shelter's room under the sigil).
    const target = this.combat.alive && !this.digLocked && !this.player.platform ? this.sigils.nearest(p.x, p.z, this.cfg.digging.range) : null;
    // Session 15b (Aaron): digging takes the shovel (it waits by the cabin's front door).
    const shovel = this.combat.weapons.has('shovel');
    const done = this.digging.update(dt, shovel ? target : null, shovel && input.isDown('interact'));
    if (this.digging.active) {
      this.scrapeTimer -= dt;
      if (this.scrapeTimer <= 0) {
        this.combat.sfx.play('dig');
        this.scrapeTimer = this.cfg.digging.scrapeInterval;
      }
    } else {
      this.scrapeTimer = 0;
    }
    if (done) this.dig(done);
    const pad = input.activeDevice === 'gamepad';
    this.hud.prompt = target ? (!shovel ? 'A sigil. You need a shovel to dig it up' : this.digging.active ? 'Digging up the sigil…' : `Hold ${pad ? 'X' : 'E'}: dig up the sigil`) : '';
    this.hud.progress = this.digging.target ? this.digging.progress : 0;
  }

  // Dig a sigil up: it's gone, the level drops at once, and its zombies
  // carry on as strays.
  dig(sigil) {
    this.remove(sigil);
    this.combat.sfx.play('cleanse');
    // Dec 22 (the text audit): no words: the glow goes out of the ground, and the crickets start up again
    // (near a sigil standing the background's hushed: config.ambience.sigilHush).
    this.combat.sfx.play('crickets', sigil);
    this.bus.emit('sigil:dug', { sigil });
  }

  remove(sigil) {
    if (!this.sigils.remove(sigil)) return;
    this.enemies.disown(sigil);
    this.renderer.remove(sigil);
  }

  removeAll() {
    for (const s of [...this.sigils.list]) this.remove(s);
  }

  setDrawDistance(distance) {
    this.drawDistance = distance;
    this.markers.setDrawDistance(distance);
  }

  // ---- debug tools ----------------------------------------------------------

  addDebugItems(menu) {
    const d = this.cfg.debug;
    const zombies = menu.category(DEBUG.zombies);
    const teleport = menu.category(DEBUG.teleport);
    zombies.addItem(
      () => `Zombie level: ${this.levelOverride === null ? `auto (L${this.effectiveLevel} from ${this.sigils.count} sigils)` : `fixed L${this.levelOverride}`}`,
      () => {
        const next = this.levelOverride === null ? 1 : this.levelOverride + 1;
        this.levelOverride = next > MAX_LEVEL ? null : clampLevel(next);
      },
    );
    zombies.addItem(() => `Plant sigil now by her rules (${this.sigils.count}/${this.cfg.sigils.cap})`, () => {
      const s = this.plantOne();
      this.notify(s ? `Sigil planted ${this.describe(s)}` : this.sigils.full ? 'Five-sigil cap reached' : 'Nowhere left to plant');
    });
    zombies.addItem('Plant sigil right here', () => {
      const p = this.player.position;
      const yaw = this.player.yaw;
      // In front of you (the camera looks down -z at yaw 0).
      const s = this.plantAt(p.x - Math.sin(yaw) * d.plantAhead, p.z - Math.cos(yaw) * d.plantAhead);
      this.notify(s ? 'Sigil planted in front of you' : 'Five-sigil cap reached');
    });
    zombies.addItem('Raise now (every sigil: worm people)', () => this.sigils.raiseAllNow());
    // M6: night marches.
    zombies.addItem('Marches: raise a marching group at every sigil now', () => {
      const before = this.marchesSent;
      for (const s of this.sigils.list) this.raiseMarch(s);
      const n = this.marchesSent - before;
      this.notify(n > 0 ? `${n} group${n === 1 ? '' : 's'} set off for the station` : 'No sigils planted');
    });
    teleport.addItem('Teleport: behind the nearest marcher', () => {
      const p = this.player.position;
      let best = null;
      for (const z of this.enemies.living) if (z.mode === 'march' && (!best || Math.hypot(z.x - p.x, z.z - p.z) < Math.hypot(best.x - p.x, best.z - p.z))) best = z;
      if (!best) {
        this.notify('Nobody is marching');
        return;
      }
      const back = d.marchTeleportBehind;
      this.player.teleport(best.x - Math.sin(best.facing) * back, best.z - Math.cos(best.facing) * back, best.facing + Math.PI);
      this.notify(`Behind a marcher, ${Math.round(this.enemies.marches.remaining(best.x, best.z))}m from home`);
    });
    teleport.addItem(() => `Teleport: next sigil (${this.sigils.count} planted)`, () => {
      const list = this.sigils.list;
      if (list.length === 0) {
        this.notify('No sigils planted');
        return;
      }
      this.teleportIndex = (this.teleportIndex + 1) % list.length;
      const s = list[this.teleportIndex];
      this.player.teleport(s.x, s.z + d.sigilTeleportOffset, 0);
      this.notify(`Teleported to sigil ${this.teleportIndex + 1}/${list.length} ${this.describe(s)}`);
    });
    zombies.addItem('Remove all sigils', () => this.removeAll());
    zombies.addItem(() => `Sigils on the map: ${this.showOnMap ? 'on' : 'off'}`, () => (this.showOnMap = !this.showOnMap));
    const spawn = menu.tab(DEBUG.enemies, ENEMY_TABS.zombies); // Session 25: the Enemies menu
    spawn.addItem('Spawn a horde near me', () => this.enemies.spawnTypeNear(this.player.position, 'horde'));
    spawn.addItem(() => `Spawn a mutant near me (${this.enemies.mutantCount}/${this.cfg.mutant.poolSize})`, () => {
      if (this.enemies.spawnTypeNear(this.player.position, 'mutant') === 0) this.notify('Mutant cap reached');
    });
    // Session 25: one of each kind, 10 m in front of Tom, coming for him.
    for (const [variant, name] of [['citizen', 'a citizen'], ['police', 'a police officer'], ['army', 'a soldier (helmet)'], ['mib', 'a Man in Black']]) {
      spawn.addItem(`Spawn ${name} in front of me`, () => {
        const p = this.player.position;
        const yaw = this.player.yaw;
        const x = p.x - Math.sin(yaw) * 10;
        const z = p.z - Math.cos(yaw) * 10;
        if (!this.enemies.spawnZombie(x, z, { variant, mode: 'chase', rise: false, facing: Math.atan2(p.x - x, p.z - z) })) this.notify('Zombie cap reached');
      });
    }
  }

  // "at the Scarecrow field" or "in the woods near Bog clearing".
  describe(sigil) {
    const w = this.world;
    const c = w.map.clearings[sigil.groundId >= 0 ? sigil.groundId : sigil.clearingId];
    if (!c) return '';
    return sigil.groundId >= 0 ? `at the ${w.clearingName(c)}` : `in the woods near ${w.clearingName(c)}`;
  }

  overlayLines() {
    const s = this.sigils;
    const grounds = s.list.filter((g) => g.groundId >= 0).length;
    let next = Infinity;
    for (const g of s.list) next = Math.min(next, g.timer);
    const p = this.player.position;
    const near = s.nearest(p.x, p.z);
    const nearText = near ? `  nearest ${Math.round(Math.hypot(near.x - p.x, near.z - p.z))}m` : '';
    const override = this.levelOverride !== null ? ' (debug)' : '';
    const nextText = s.count > 0 && Number.isFinite(next) ? `  next raise ${Math.max(0, next).toFixed(0)}s` : '';
    return {
      sigils: `${s.count}/${this.cfg.sigils.cap} sigils (${grounds} on grounds)  level L${this.effectiveLevel}${override}${nextText}${nearText}  ${this.marchLine()}`,
    };
  }

  // Gathering, marching, groups sent and revisits tonight (overlay).
  marchLine() {
    let marching = 0;
    for (const z of this.enemies.living) if (z.mode === 'march') marching++;
    let raised = 0;
    for (const s of this.sigils.list) raised += s.nightRaised;
    return `tonight raised ${raised}  marching ${marching}  groups sent ${this.marchesSent}  revisits ${this.revisitsTonight}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.markers.dispose();
    this.renderer.dispose();
    this.sigils.dispose();
  }
}
