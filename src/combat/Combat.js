// Combat: owns everything M2 adds and wires it together through the event
// bus: the zombie pool and its renderers, the player's weapons and view
// model, health, armour, first aid kits, hit effects, placeholder sounds,
// the placeholder HUD and the death screen. M4 adds mutants (their own 3D
// renderer), loot drops and pickups, and feeds the zombies what they need
// to notice the player (light, torch, stance, noise). Game creates one,
// calls update() each frame and asks it whether the player is alive.
//
// Events: 'player:hurt' { damage, taken }, 'player:died', 'player:respawned',
// 'pickup:taken' { item, amount }.

import * as THREE from 'three';
import { Health } from '../player/Health.js';
import { Armour } from '../player/Armour.js';
import { Inventory } from '../player/Inventory.js';
import { Weapons } from '../player/Weapons.js';
import { eyeState } from './stealth.js';
import { Flares } from './Flares.js';
import { ViewModel } from '../player/ViewModel.js';
import { ScopeOverlay } from '../ui/ScopeOverlay.js';
import { EnemyManager } from '../ai/EnemyManager.js';
import { ZombieRenderer } from '../render/ZombieRenderer.js';
import { MutantRenderer } from '../render/MutantRenderer.js';
import { WormRenderer } from '../render/WormRenderer.js';
import { FlyingPrickles } from './FlyingPrickles.js';
import { CombatFx } from '../render/CombatFx.js';
import { PickupRenderer } from '../render/PickupRenderer.js';
import { Pickups } from '../world/Pickups.js';
import { rollLoot, lootTableFor, pickupLabel } from './loot.js';
import { Hud } from '../ui/Hud.js';
import { Sfx } from '../audio/Sfx.js';
import lootData from '../data/loot.json';
import { DEBUG, ENEMY_TABS } from '../debug/DebugMenu.js';
import { surfaceAt } from '../player/footing.js';

const SPARK = new THREE.Color(2.2, 1.7, 0.9); // Dec 22: off a riot shield

export class Combat {
  constructor(cfg, rng, bus) {
    this.cfg = cfg;
    this.rng = rng;
    this.bus = bus;
  }

  // lights: { sky, flashlight }, so the in-hand weapon can follow the light
  // and zombies can tell whether the torch is on. world: { map, ground,
  // variantMixAt(x, z) } (heights, undergrowth, bounds, pathways).
  init(root, scene, player, colliders, lights, world) {
    const c = this.cfg;
    const ground = world.ground;
    this.player = player;
    this.flashlight = lights?.flashlight ?? null;
    this.drawDistance = Infinity; // M6: set by Game from the quality preset
    this.armour = new Armour(c.armour);
    this.armour.init();
    this.health = new Health(c.health, this.armour);
    this.health.init();
    this.inventory = new Inventory(c.inventory);
    this.inventory.init();

    this.enemies = new EnemyManager(c, this.rng.fork('zombies'), this.bus, world);
    this.enemies.init(colliders);
    this.zombieRenderer = new ZombieRenderer(c.zombies);
    this.zombieRenderer.init(scene, c.zombies.lod.renderCap);
    this.mutantRenderer = new MutantRenderer(c.mutant, c.zombies);
    this.mutantRenderer.init(scene);
    this.wormRenderer = new WormRenderer(c.wormPeople); // Dec 26: what her sigils raise
    this.wormRenderer.init(scene, (x, z) => ground.heightAt(x, z));
    this.wormBits = new THREE.Color(c.wormPeople.bits.color);
    // Dec 23: the prickle zombie's prickles, thrown or shot off it.
    this.tomNow = { x: 0, y: 0, z: 0, eyeY: 0, up: false };
    this.prickles = new FlyingPrickles({ ...c.mutant.prickles, throw: c.mutant.moves.throw }, {
      colliders, ground,
      tom: () => {
        const p = this.player;
        return Object.assign(this.tomNow, { x: p.position.x, y: p.position.y, z: p.position.z, eyeY: p.camera.position.y, up: this.alive && !this.inside });
      },
      onHit: (damage, from) => this.hurtPlayer(damage * (this.player.riding?.strikeScale?.() ?? 1), 0.8, from),
      onStick: (p) => this.sfx.play('prickleStick', p),
    });
    this.prickQuiet = 0;

    this.weapons = new Weapons(c.weapons, c.aiming, c.aimAssist, c.player, this.rng.fork('weapons'), this.bus);
    this.weapons.init(player, this.enemies, colliders, ground);
    this.weapons.stealth = c.stealth;
    scene.add(player.camera); // the view model hangs off the camera
    this.viewModel = new ViewModel(c.viewModel, c.weapons);
    this.viewModel.init(player.camera, lights?.sky, lights?.flashlight);

    this.ground = ground;
    this.items = lootData.items;
    this.lootTables = lootData.tables;
    this.lootRng = this.rng.fork('loot');
    this.drops = [];
    this.pickups = new Pickups(c.pickups);
    this.pickups.init();
    this.pickupRenderer = new PickupRenderer(c.pickups);
    this.pickupRenderer.init(scene, c.pickups.poolSize, this.items);
    this.take = (item, amount) => this.takePickup(item, amount);

    // M9.1: the flare gun (Dec 23: a gun in the rotation).
    this.flares = new Flares(c, this.bus);
    this.flares.init(scene, { player, weapons: this.weapons, enemies: this.enemies, inventory: this.inventory, colliders, ground, sfx: null });

    this.fx = new CombatFx(c.feedback, this.rng.fork('fx'));
    this.fx.init(scene, ground);
    this.hud = new Hud(c.hud);
    this.hud.init(root);
    this.scope = new ScopeOverlay(); // Session 10b: the hunting rifle's scope view
    this.scope.init(root);
    this.sfx = new Sfx(c.sfx);
    this.sfx.init();
    this.flares.sfx = this.sfx;

    this.groanRng = this.rng.fork('groans');
    this.groanTimers = new Map();
    this.glareCircles = [];
    this.senses = { x: 0, z: 0, eyeY: 0, daylight: 0, torchOn: false, crouched: false, sprinting: false, speed: 0, undergrowth: 0 };
    this.promptSources = []; // { prompt, progress } objects (sigil digging, the station); the first with a prompt shows
    this.noPrompt = { prompt: '', progress: 0 };
    this.godMode = false;
    this.kills = 0;
    this.alive = true;
    this.swingQuiet = 0; // seconds until another wind-up may be heard
    this.wasLocked = false;
    this.wirePlayer();
    this.wireEvents();
  }

  // Dec 22: Tom's own noises: his footsteps (on what he's walking on), landings, out of breath.
  // footing: { layout, roads } (player/footing.js), set by Game once the station's there.
  wirePlayer() {
    const st = this.cfg.sfx.steps;
    this.footing = {};
    this.player.onStep = (p) => {
      const gain = p.crouched ? st.crouch : p.sprinting ? st.sprint : st.walk;
      this.sfx.play(st.recipes[surfaceAt(p, this.footing)], null, { gain });
    };
    this.player.onLand = (p, fall) => this.sfx.play('land', null, { gain: st.land[0] + (st.land[1] - st.land[0]) * Math.min(1, fall / st.landFull) });
  }

  updateBreath(dt) {
    this.breathQuiet = Math.max(0, (this.breathQuiet ?? 0) - dt);
    const empty = this.player.stamina.empty;
    if (empty && !this.wasEmpty && this.breathQuiet === 0) {
      this.sfx.play('winded');
      this.breathQuiet = this.cfg.sfx.steps.breathGap;
    }
    this.wasEmpty = empty;
    this.updateHeart(dt);
  }

  // Dec 22: his heart in his ears while he's badly hurt: quicker the nearer he is to dying, and dying down to
  // something he can hear past once nothing new has hit him for a while.
  updateHeart(dt) {
    const h = this.cfg.sfx.heart;
    const low = this.cfg.hud.lowHealth;
    const v = this.health.value;
    if (v < (this.heartWas ?? v)) this.heartCalm = 0;
    this.heartWas = v;
    if (v > low || v <= 0) {
      this.heartNext = 0;
      return;
    }
    this.heartCalm = (this.heartCalm ?? 0) + dt;
    this.heartNext = (this.heartNext ?? 0) - dt;
    if (this.heartNext > 0) return;
    this.heartNext = h.fast + (h.slow - h.fast) * (v / low);
    this.sfx.play('heartbeat', null, { gain: h.quiet + (h.loud - h.quiet) * Math.max(0, 1 - this.heartCalm / h.settle) });
  }

  wireEvents() {
    const { bus } = this;
    const muzzle = new THREE.Vector3();
    this.unsubscribers = [
      bus.on('enemy:strike', ({ zombie, damage, hit }) => this.onStrike(zombie, damage, hit)),
      // Nov 16: the mutant's moves: a roar before it leaps, the air as it spins, the ground jumping as it lands.
      bus.on('mutant:move', ({ zombie, kind }) => {
        if (kind === 'leap') this.sfx.play('mutantGroan', zombie);
        else if (kind === 'throw') this.sfx.play('prickleRattle', zombie, { seconds: zombie.move?.windup });
        else if (kind === 'spin') this.sfx.play('mutantWhirl', zombie);
        else this.sfx.play('mutantWindup', zombie, { seconds: zombie.move?.windup }); // Dec 22: its slam and its backhand
      }),
      bus.on('mutant:throw', (volley) => {
        this.prickles.throw(volley.zombie, volley);
        this.sfx.play('prickleThrow', volley.zombie);
      }),
      bus.on('mutant:landed', ({ zombie }) => {
        this.sfx.play('mutantSlam', zombie);
        const d = Math.hypot(zombie.x - this.player.position.x, zombie.z - this.player.position.z);
        if (d < 22) this.player.shake(2.2 * (1 - d / 22));
      }),
      bus.on('enemy:hit', ({ x, y, z, part, killed, zombie }) => {
        if (part === 'body' && zombie?.prickles) this.sfx.play('prickleSnap', { x, z }); // Dec 23
        const critical = part === 'head' || part === 'weak';
        // Session 17: a helmet rings (no blood off it).
        const bits = zombie?.worm ? this.cfg.wormPeople.bits : null; // Dec 26: no blood in a worm person
        if (part === 'helmet') this.sfx.play('helmetPing', { x, z });
        else if (bits) this.fx.emit?.(x, y, z, killed ? bits.fall : critical ? bits.head : bits.hit, this.wormBits, killed ? bits.speed * 0.4 : bits.speed);
        else this.fx.blood(x, y, z, critical);
        if (part !== 'helmet') this.sfx.play(critical ? 'headshot' : 'flesh', { x, z });
        if (killed) this.sfx.play(bits ? 'wormsCollapse' : 'kill', { x, z });
      }),
      // Dec 22 (the text audit): a hit on the witch that does nothing: dust and a dull knock, no blood, no hit marker.
      bus.on('witch:shrugged', ({ x, y, z }) => {
        this.fx.dust(x, y, z);
        this.sfx.play('shovelClank', { x, z }, { surface: 'wood' });
      }),
      bus.on('enemy:killed', ({ zombie }) => {
        this.kills++;
        this.dropLoot(zombie);
      }),
      // Dec 22: a round off a riot shield (a dull knock and a spark; no blood), or the thing knocked away.
      bus.on('enemy:shield', ({ what, x, y, z }) => {
        this.fx.emit?.(x, y, z, what === 'stopped' ? 5 : 14, SPARK, 4);
        this.sfx.play(what === 'stopped' ? 'shieldKnock' : 'helmetOff', { x, z });
      }),
      bus.on('enemy:charge', ({ zombie }) => this.sfx.play('charge', zombie)),
      bus.on('enemy:helmetOff', ({ x, z }) => this.sfx.play('helmetOff', { x, z })), // Session 17
      bus.on('weapon:hit', ({ killed, part, melee, id, x, z, first, target }) => {
        // Dec 23: hit it by hand from the front, and its prickles go into him. Its sore back's bare.
        const touch = this.cfg.mutant.prickles.touch;
        if (melee && target?.prickles && part === 'body' && this.prickQuiet <= 0) {
          this.prickQuiet = touch.gap;
          this.hurtPlayer(touch.damage, touch.shake, target);
        }
        this.hud.hitMarker(killed, part === 'head' || part === 'weak', part === 'helmet' || part === 'shield');
        // Session 27: the maul's own crunch (once per swing, however many it cleaves through).
        if (melee && id === 'spikeMaul') {
          if (first !== false) this.sfx.play(killed ? 'maulKill' : 'maulHit');
          if (x !== undefined) this.fx.dust(x, this.player.position.y + 1.0, z);
        } else if (melee && id === 'chainsaw') {
          // Session 28: the chain in something (one sound per bite, however many it's in); blood off the bar.
          if (first !== false) this.sfx.play(killed ? 'chainsawKill' : 'chainsawBite');
          if (x !== undefined) this.fx.blood?.(x, this.player.position.y + 1.1, z);
        } else if (melee && part !== 'shield') this.sfx.play('shovelHit');
      }),
      // Dec 22: the shovel into a trunk, a wall or the ground.
      bus.on('weapon:clank', ({ x, y, z, surface }) => {
        this.fx.dust(x, y, z);
        this.sfx.play('shovelClank', { x, z }, { surface });
      }),
      // Dec 22: the swipe can be heard coming: close by, and never more than one at a time.
      bus.on('enemy:swing', ({ zombie }) => {
        const w = this.cfg.sfx.windup;
        if (this.swingQuiet > 0 || Math.hypot(zombie.x - this.player.position.x, zombie.z - this.player.position.z) > w.range) return;
        this.swingQuiet = w.gap;
        this.sfx.play(zombie.kind === 'mutant' ? 'mutantWindup' : 'zombieSwing', zombie);
      }),
      // Dec 22 (stealth): one's stopped to look: a low, asking growl (config.sfx.minGap: never a chorus).
      bus.on('enemy:suspicious', ({ zombie }) => {
        if (Math.hypot(zombie.x - this.player.position.x, zombie.z - this.player.position.z) < this.cfg.sfx.hearingDistance) this.sfx.play('zombieWonder', zombie);
      }),
      bus.on('weapon:thud', ({ x, z }) => {
        this.fx.dust(x, this.ground?.heightAt?.(x, z) ?? this.player.position.y, z);
        this.sfx.play('maulThud');
      }),
      bus.on('weapon:fired', ({ id }) => {
        const cam = this.player.camera;
        cam.getWorldDirection(muzzle);
        this.fx.muzzleFlash(muzzle.multiplyScalar(0.7).add(cam.position));
        this.sfx.play(id);
        if (id === 'shotgun') this.sfx.play('pump');
      }),
      bus.on('weapon:impact', ({ x, y, z }) => {
        this.fx.dust(x, y, z);
        this.sfx.play('impact', { x, z });
      }),
      bus.on('weapon:swing', ({ id } = {}) => this.sfx.play(id === 'spikeMaul' ? 'maulSwing' : 'swing')),
      bus.on('weapon:reload', () => this.sfx.play('reload')),
      bus.on('weapon:loaded', () => this.sfx.play('loaded')),
      bus.on('weapon:empty', () => this.sfx.play('empty')),
      bus.on('weapon:switched', () => this.sfx.play('switch')),
    ];
  }

  // Called from the tap that starts the game (audio needs a user gesture).
  start() {
    this.sfx.unlock();
    this.hud.show(true);
    this.weapons.holdFire();
  }

  onStrike(zombie, damage, hit = null) {
    if (this.shielded) return; // Session 21 (Aaron): nothing lands on Tom while a cutscene plays
    // Up the lookout tower, out of reach (M5). Session 30: not in an interior it's in with him (the mine).
    if (this.player.platform && !(zombie.space && zombie.space === this.player.space)) return;
    this.sfx.play('swipe', zombie); // Dec 22: only when it can reach him (it sounded like a hit, up the tower)
    const scale = this.player.riding?.strikeScale?.() ?? 1; // the experimental ute: the cab's door, the tray's height
    if (scale <= 0) return;
    this.hurtPlayer(damage * scale, hit?.shake ?? (zombie.kind === 'mutant' ? 2 : 1), zombie);
    // Nov 16: a mutant's backhand, spin or leap throws him (Player.push).
    if (hit?.push && this.alive) this.player.push(hit.push.x, hit.push.z, hit.hop ?? 0);
  }

  // Damage the player (armour first). shake: x the usual hurt shake.
  // Also used by the witch's swipes and hexes (M7).
  // M9.2: the health floor (Day 1 can't be failed): the hit can't take
  // health below it. Session 20: a general switch (setHealthFloor).
  // from (Dec 22, optional): { x, z }, where it came from (the red arc points there).
  hurtPlayer(damage, shake = 1, from = null) {
    if (!this.alive || this.godMode) return;
    // Session 21 (Aaron: rode the quad into the shelter's horde as its sweep began, and died before it
    // ended): while a cutscene plays the world moves on, but nothing can hurt Tom (Game sets this).
    if (this.shielded) return;
    // Dec 22: the alien shield takes it first (combat/AlienShield.js). It still breaks off whatever he was holding X at.
    if (this.alienShield?.absorb(damage, from)) {
      this.player.shake(this.cfg.alienShield.shield.hitShake * shake);
      this.bus.emit('player:hurt', { damage, taken: 0 });
      return;
    }
    const before = this.health.value;
    const { taken, absorbed = 0 } = this.health.takeDamage(damage);
    const floor = this.healthFloor;
    if (floor.value > 0 && this.health.value < floor.value) {
      this.health.value = Math.min(before, floor.value);
      if (floor.owner) {
        this.bus.emit('player:floorHit', { owner: floor.owner });
        floor.onHit?.();
      }
    }
    this.hud.hurt({ share: damage / this.health.cfg.max, armoured: absorbed > taken, from });
    this.player.shake(this.cfg.feedback.hurtShake * shake);
    this.sfx.play('hurt');
    this.bus.emit('player:hurt', { damage, taken });
    if (this.health.dead) this.die();
  }

  // ---- the health floor (Session 20) ----------------------------------------------------------

  // A floor `owner` holds (a story beat): health can't drop below `fraction`
  // of full. onHit (optional): called each time a hit is stopped at it, and
  // 'player:floorHit' { owner } goes out (the crash site's blackout answers
  // it). fraction 0 (or clearHealthFloor) lets go. The highest floor wins.
  setHealthFloor(owner, fraction, onHit = null) {
    this.floors ??= new Map();
    if (fraction > 0) this.floors.set(owner, { fraction, onHit });
    else this.floors.delete(owner);
  }

  clearHealthFloor(owner) {
    this.floors?.delete(owner);
  }

  // { value, owner, onHit }: the floor in health points (0: none).
  get healthFloor() {
    let best = { value: 0, owner: null, onHit: null };
    if (!this.floors) return best;
    for (const [owner, f] of this.floors) {
      const value = f.fraction * this.health.cfg.max;
      if (value > best.value) best = { value, owner, onHit: f.onHit };
    }
    return best;
  }

  // The run ends: M7's run-end screen (ui/RunEndScreen.js) takes over
  // from here ('player:died', 'player:overrun', and Game's victory).
  die() {
    this.alive = false;
    this.player.moveMultiplier = 1;
    this.player.clearShoves?.();
    this.player.fovMultiplier = 1;
    this.sfx.play('death');
    this.bus.emit('player:died');
  }

  // M5: a zombie got into the comms room. The run ends like a death.
  overrun(reason = 'The dead broke into the comms room.') {
    if (!this.alive) return;
    this.alive = false;
    this.player.moveMultiplier = 1;
    this.player.clearShoves?.();
    this.player.fovMultiplier = 1;
    this.sfx.play('overrun');
    this.bus.emit('player:overrun', { reason });
  }

  // M7: the witch is dead and the run is won (the ending plays next).
  victory() {
    if (!this.alive) return;
    this.alive = false;
    this.player.moveMultiplier = 1;
    this.player.clearShoves?.();
    this.player.fovMultiplier = 1;
  }

  // Session 10b: a gun found in the world (the hunting rifle). Any of its
  // rounds picked up before it (kept in the inventory) load into it.
  // Session 25 (Aaron): Tom carries every gun: it goes straight to him (into
  // his hands). Returns where it went ('carried').
  giveWeapon(id, rounds = 0) {
    const w = this.weapons;
    const where = w.take(id);
    const type = w.ammoType(id);
    w.addAmmo(type, rounds);
    // Rounds kept in the pack until there was a gun for them (Session 20: alien shells too).
    for (const t of [type, ...(w.cfg[id].altAmmo ?? [])]) {
      const stored = this.inventory.ammo[t] ?? 0;
      if (stored > 0 && w.addAmmo(t, stored)) delete this.inventory.ammo[t];
    }
    if (where === 'carried') w.select(w.order.indexOf(id));
    return where;
  }

  // "Try again": fresh health, kit, ammo, no zombies, back to the start.
  respawn() {
    this.health.init();
    this.armour.init();
    this.inventory.init();
    this.weapons.reset();
    this.enemies.clear();
    this.prickles.clear();
    this.pickups.clear();
    this.fx.clear();
    this.groanTimers.clear();
    this.kills = 0;
    this.alive = true;
    this.player.reset();
    this.hud.hideDeath();
    this.bus.emit('player:respawned');
  }

  // ---- loot ------------------------------------------------------------------

  dropLoot(zombie) {
    const c = this.cfg.pickups;
    for (const { item, amount } of rollLoot(lootTableFor(zombie, this.lootTables), this.lootRng, this.drops)) {
      const a = this.lootRng.range(0, Math.PI * 2);
      const r = this.lootRng.range(0, c.scatter);
      if (zombie.space) {
        this.pickups.drop(item, amount, zombie.x, zombie.y, zombie.z, a); // Session 30: in an interior: where it fell
        continue;
      }
      const pos = this.ground.clamp({ x: zombie.x + Math.sin(a) * r, z: zombie.z + Math.cos(a) * r });
      this.pickups.drop(item, amount, pos.x, this.ground.heightAt(pos.x, pos.z), pos.z, a);
    }
  }

  // Walking over a pickup. False leaves it lying (nothing to gain).
  takePickup(item, amount) {
    const def = this.items[item];
    if (!def) return false;
    if (def.armour) {
      if (this.armour.add(def.armour, def.amount) <= 0) return false;
    } else if (def.firstAid) {
      // Session 20 (Aaron): into the healing pool; what doesn't fit goes to the comms room's box.
      const kind = def.kit ?? 'firstAid';
      const kept = this.inventory.addKits(kind, amount);
      if (kept < amount) {
        if (!this.stashKits) return false;
        this.stashKits(kind, amount - kept);
        this.hud.pickup(`+ ${def.name} (sent to the comms room's first aid box)`);
        this.sfx.play('pickup');
        this.bus.emit('pickup:taken', { item, amount });
        return true;
      }
    } else if (def.ammo) {
      // Into the pool of the guns that fire it, or the pack until you have one.
      if (!this.weapons.addAmmo(def.ammo, amount)) this.inventory.addAmmo(def.ammo, amount);
    } else if (def.inventory === 'scrap') {
      this.inventory.addScrap(amount);
    } else if (def.inventory === 'flares') {
      if (this.inventory.addFlares(amount) <= 0) return false; // full: it stays where it is
    } else {
      return false;
    }
    this.hud.pickup(pickupLabel(def, amount));
    this.sfx.play('pickup');
    this.bus.emit('pickup:taken', { item, amount });
    return true;
  }

  // ---- each frame --------------------------------------------------------------

  // What the zombies need to notice the player this frame.
  updateSenses(daylight) {
    const p = this.player;
    const s = this.senses;
    s.x = p.position.x;
    s.z = p.position.z;
    s.eyeY = p.camera.position.y;
    s.daylight = daylight;
    s.torchOn = (this.flashlight?.on ?? false) || Boolean(this.alienShield?.up); // Dec 22: the alien shield glows
    s.crouched = p.crouched;
    s.sprinting = p.sprinting;
    s.speed = p.speed;
    s.undergrowth = p.undergrowth;
    s.vx = (p.velocity?.x ?? 0) + (p.shoveV?.x ?? 0); // Nov 16: where he's going (the mutant aims ahead of him)
    s.vz = (p.velocity?.z ?? 0) + (p.shoveV?.z ?? 0);
    s.unseen = Boolean(this.unseen || this.inside); // Session 19: an "unseen" cutscene playing; Session 21: or Tom's inside an interior
    s.aloft = Boolean(p.platform && !p.platform.room && !p.platform.outpost); // Dec 22: up the station's tower: they give up on him for the family
    s.space = this.inside ?? null; // Session 21: the interior he's in (EnemyManager: everything outside it goes abstract)
    return s;
  }

  // playing: false while the debug menu or map is open or the game isn't
  // running. daylight: 0 at night, 1 by day (for the zombies' eyes).
  // locked: the player's controls are busy elsewhere (the ledger is open;
  // the world carries on).
  update(dt, input, playing, daylight = 0, locked = false) {
    const player = this.player;
    // Dec 22: the gun's put by as the controls go elsewhere (the quad, the ledger): out of its zoom.
    if (locked && !this.wasLocked) this.weapons.holster();
    this.wasLocked = locked;
    if (playing) {
      this.swingQuiet = Math.max(0, this.swingQuiet - dt);
      this.prickQuiet = Math.max(0, this.prickQuiet - dt);
      this.prickles.update(dt);
      if (this.alive && !locked) {
        this.weapons.update(dt, input, player.camera);
        this.flares.update(dt);
        if (input.wasPressed('firstAid')) this.useKit(); // Session 20: the healing pool
        this.updateBreath(dt);
        this.health.update(dt);
      }
      else this.flares.update(dt); // burning on while you're down or locked
      if (this.alive) this.pickups.update(dt, player.position.x, player.position.z, this.take);
      // Permadeath (Aaron, M6): the run-end screen (M7) starts a new run.
      // The debug menu's "try again" keeps the old in-place reset.
      this.enemies.update(dt, this.updateSenses(daylight));
      this.updateGroans(dt);
    }
    this.wormRenderer.update(this.enemies.pool, dt, player.position, this.drawDistance + this.cfg.zombies.lod.drawMargin); // (first: it says which are its own)
    this.zombieRenderer.update(this.enemies.pool, player.position, this.drawDistance + this.cfg.zombies.lod.drawMargin, this.enemies.showTiers);
    this.mutantRenderer.update(this.enemies.pool, dt, this.prickles);
    this.pickupRenderer.update(dt, this.pickups.pool);
    this.viewModel.update(dt, this.weapons, player);
    this.scope.update(this.alive ? this.weapons.scoped : 0, !!this.weapons.weapon.thermal);
    this.fx.update(dt);
    this.sfx.setListener(player.position.x, player.position.z, player.yaw);
    this.hud.update(dt, {
      health: this.health,
      armour: this.armour,
      weapons: this.weapons,
      inventory: this.inventory,
      device: input.activeDevice,
      dig: this.alive && !locked ? this.activePrompt() : null,
      eye: this.alive ? this.updateEye(playing ? dt : 0) : null,
      throwEye: this.alive && !locked && !player.riding ? this.throwEye?.(this.watched(), dt) : undefined, // Dec 25: set by Hatchets
      chargesPlaced: this.chargesPlaced ?? 0, // M7: set by Explosives
      saw: this.chainsaw?.gauges ?? null, // Session 28: set by Game (combat/Chainsaw.js)
      stamina: player.stamina,
      shield: this.alienShield?.view ?? null, // Dec 22: the alien shield's battery, and the shield round him
      view: { x: player.position.x, z: player.position.z, yaw: player.yaw, fov: player.camera.fov, onFoot: !player.riding },
    });
  }

  // Is any of them after him, or wondering?
  watched() {
    const w = this.enemies.watching;
    return Object.assign(this.watchedNow ??= {}, { chasing: w.chasing > 0, wary: w.wary > 0 });
  }

  // Dec 22 (stealth): what the HUD's eye shows (combat/stealth.js eyeState).
  updateEye(dt) {
    const w = this.enemies.watching;
    const chasing = w.chasing > 0;
    if (chasing && !this.wasChased) this.eyeOpen = this.cfg.stealth.eyeHold;
    this.wasChased = chasing;
    this.eyeOpen = Math.max(0, (this.eyeOpen ?? 0) - dt);
    return eyeState({ hidden: this.enemies.senses.hidden, crouched: this.player.crouched, chasing, wary: w.wary > 0, justSeen: this.eyeOpen > 0 });
  }

  // Dec 22: and it says so when it can't.
  useKit() {
    if (this.inventory.heal(this.health)) {
      this.sfx.play('heal');
      return;
    }
    this.hud.pickup(this.inventory.healing > 0 ? 'Health is full' : 'Nothing to heal with');
    this.sfx.play('denied');
  }

  activePrompt() {
    for (const p of this.promptSources) if (p.prompt) return p;
    return this.noPrompt;
  }

  // Each living zombie within earshot groans now and then (positional).
  updateGroans(dt) {
    const z = this.cfg.zombies;
    const p = this.player.position;
    const hearing = this.cfg.sfx.hearingDistance;
    for (const zombie of this.enemies.living) {
      let t = this.groanTimers.get(zombie);
      if (t === undefined) t = this.groanRng.range(0, z.groanIntervalMax);
      t -= dt;
      if (t <= 0) {
        // Nov 23 (Aaron): not while it's rising, nor dormant (the gas station's mutant, folded up and waiting).
        if (zombie.state !== 'rise' && zombie.state !== 'dormant' && Math.hypot(zombie.x - p.x, zombie.z - p.z) < hearing) {
          this.sfx.play(zombie.kind === 'mutant' ? 'mutantGroan' : zombie.worm ? 'wormsStir' : 'groan', zombie);
        }
        t = this.groanRng.range(z.groanIntervalMin, z.groanIntervalMax);
      }
      this.groanTimers.set(zombie, t);
    }
  }

  // M6: zombie sprites past the draw distance aren't drawn (Game passes
  // the quality preset's).
  setDrawDistance(metres) {
    this.drawDistance = metres;
  }

  // Close zombies and pickups, for the torch's glare check.
  glareExtras(origin) {
    this.enemies.glareCircles(origin, this.cfg.zombies.glareRange, this.glareCircles);
    return this.pickups.glareCircles(origin, this.cfg.pickups.glareRange, this.glareCircles);
  }

  // ---- debug tools ----------------------------------------------------------

  addDebugItems(menu) {
    const d = this.cfg.debug;
    const zombies = menu.tab(DEBUG.enemies, ENEMY_TABS.zombies); // Session 25: the Enemies menu
    const player = menu.category(DEBUG.player);
    zombies.addItem(() => `Spawn ${this.cfg.zombies.spawnCount} zombies near me (${this.enemies.activeCount} on the map)`, () =>
      this.enemies.spawnAround(this.player.position),
    );
    zombies.addItem('Kill all zombies', () => this.enemies.clear());
    // Session 16 (Aaron): try a jetpack: hold A (jump) in the air to climb, 10 s of fuel, refilled on landing.
    player.addItem(
      () => `Jetpack: ${this.player.jetpack ? `on (fuel ${this.player.jetFuel.toFixed(1)} s)` : 'off'} (hold A in the air to climb)`,
      () => {
        this.player.jetpack = !this.player.jetpack;
        this.player.jetFuel = this.player.jetpack ? this.cfg.player.jetpack.seconds : 0;
      },
    );
    menu.category(DEBUG.run).addItem('Try again here (after a death: same map, same night)', () => {
      if (!this.alive) this.respawn();
    });
    // M6: the simulation tiers.
    zombies.addItem(`Populate the map (+${d.populateCount} on the pathways)`, () =>
      this.enemies.populate(this.player.position, d.populateCount, this.cfg.zombies.lod.activeRadius),
    );
    zombies.addItem(() => `Tier colours ${this.enemies.showTiers ? 'on' : 'off'}`, () => (this.enemies.showTiers = !this.enemies.showTiers));
    player.addItem(() => `God mode: ${this.godMode ? 'on' : 'off'}`, () => (this.godMode = !this.godMode));
    player.addItem(() => `Aim assist: ${this.cfg.aimAssist.enabled ? 'on' : 'off'}`, () =>
      (this.cfg.aimAssist.enabled = !this.cfg.aimAssist.enabled),
    );
    player.addItem(`Give ammo (+${d.giveAmmoRounds} each gun)`, () => this.weapons.giveAmmo(d.giveAmmoRounds));
    // Session 20: until the crashed plane's grey (Session 25).
    player.addItem(`Give alien shells (+${d.giveAlienShells})`, () => {
      if (!this.weapons.addAmmo('alienShells', d.giveAlienShells)) this.inventory.addAmmo('alienShells', d.giveAlienShells);
    });
    player.addItem('Refill flares (M9.1)', () => this.flares.refill());
    // Session 10b: the hunting rifle comes from an encounter later (Aaron).
    player.addItem(`Give the hunting rifle (+${this.cfg.weapons.sniper.debugRounds} rounds)`, () => this.giveWeapon('sniper', this.cfg.weapons.sniper.debugRounds));
    // Session 10b: guns for Aaron to experiment with.
    for (const id of ['pistol', 'smg', 'thermal', 'autoShotgun']) {
      const w = this.cfg.weapons[id];
      player.addItem(`Give the ${w.name.toLowerCase()} (+${w.debugRounds} rounds)`, () => this.giveWeapon(id, w.debugRounds));
    }
    player.addItem('Give the railroad spike maul (Session 27)', () => this.giveWeapon('spikeMaul'));
    player.addItem(`Give armour (+${d.giveArmour} ballistic)`, () => this.armour.add('ballistic', d.giveArmour));
    // Session 20: kits that don't fit go to the comms room's box, as a pickup's would.
    const giveKits = (kind, n) => {
      const kept = this.inventory.addKits(kind, n);
      if (kept < n) this.stashKits?.(kind, n - kept);
    };
    player.addItem(`Give first aid kits (+${d.giveFirstAid})`, () => giveKits('firstAid', d.giveFirstAid));
    player.addItem(`Give an alien med kit (+${d.giveAlienMed}; Session 20)`, () => giveKits('alienMed', d.giveAlienMed));
    // Session 20: try the crash site's 10% floor (Session 25's blackout answers it).
    player.addItem(() => `Health floor 10%, as at the crash site (${this.floors?.has('debug') ? 'on' : 'off'})`, () => {
      if (this.floors?.has('debug')) this.clearHealthFloor('debug');
      else this.setHealthFloor('debug', d.crashFloor, () => this.hud.pickup('The floor held: the crash site would black out here'));
    });
    // Session 20: through hurtPlayer, so the health floor holds (not in god mode).
    player.addItem('Hurt me (-25)', () => this.hurtPlayer(25));
  }

  overlayLine() {
    const w = this.weapons;
    const s = w.state;
    const ammo = s.usesAmmo ? `${s.mag}/${s.reserve}${s.reloading ? ' reloading' : ''}` : '';
    const a = this.armour;
    const inv = this.inventory;
    return `hp ${this.health.value} armour ${a.get('ballistic')}/${a.get('energy')}/${a.get('nature')}  ${w.id} ${ammo}  scrap ${inv.scrap} pistol ${inv.ammo.pistol ?? 0}  pickups ${this.pickups.activeCount}  assist x${this.player.lookScale.toFixed(2)}  kills ${this.kills}${this.godMode ? '  GOD' : ''}`;
  }

  // Zombies by variant and by what they're doing, and how far the player
  // can be seen and heard from right now.
  zombieOverlayLine() {
    const e = this.enemies;
    const t = e.tally();
    const s = e.senses;
    const sight = Number.isFinite(s.sight) ? s.sight.toFixed(0) : '-';
    const hear = Number.isFinite(s.hearing) ? s.hearing.toFixed(0) : '-';
    return `L${e.level}  ${e.livingCount} alive / ${e.activeCount} active  citizen ${t.citizen} police ${t.police} army ${t.army} mutant ${t.mutant}  horde ${t.horde}  chase ${t.chase} search ${t.search} wander ${t.wander} lured ${t.lured} rising ${t.rise}  stragglers ${t.stragglers}  seen from ${sight}m heard ${hear}m  ${this.flares.overlayLine()}`;
  }

  dispose() {
    for (const off of this.unsubscribers ?? []) off();
    this.hud.dispose();
    this.fx.dispose();
    this.viewModel.dispose();
    this.scope.dispose();
    this.weapons.dispose();
    this.flares.dispose();
    this.pickupRenderer.dispose();
    this.pickups.dispose();
    this.mutantRenderer.dispose();
    this.wormRenderer.dispose();
    this.zombieRenderer.dispose();
    this.enemies.dispose();
    this.sfx.dispose();
  }
}
