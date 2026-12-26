// Dec 26: the worms in people's clothing her sigils raise (docs/WORM_PEOPLE_PLAN.md).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { config } from '../src/config.js';
import { Zombie } from '../src/ai/Zombie.js';
import { EnemyManager } from '../src/ai/EnemyManager.js';
import { ZombieDirector } from '../src/ai/ZombieDirector.js';
import { Rng } from '../src/core/Rng.js';
import { LATER, WORM_CLOTHES } from '../src/core/gameFiles.js';
import { addPerson, readPerson } from '../src/render/people.js';
import { WormRenderer } from '../src/render/WormRenderer.js';
import { PILE, PILE_SECONDS } from '../src/render/wormBody.js';

const look = config.wormPeople;
const file = (id) => {
  const b = readFileSync(new URL(`../public/people/${id}.bin`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const worm = (over = {}) => ({ active: true, worm: true, kind: 'zombie', tier: 'active', state: 'walk', x: 0, y: 0, z: 3, facing: 0, sink: 0, timer: 0, walked: 0, attackWindup: 0.5, struck: false, lookSeed: 0, life: 1, ...over });
const make = () => {
  const r = new WormRenderer(look);
  r.init(new THREE.Scene(), () => 0);
  return r;
};
let early;
const files = {};

beforeAll(() => {
  early = make();
  const z = worm();
  early.update([z], 1 / 60);
  early.first = z.wormShown; // (before any clothes have come)
  for (const id of WORM_CLOTHES) addPerson(id, (files[id] = readPerson(file(id))), new THREE.Texture());
});

describe('worm people', () => {
  it('what a sigil raises is worms, but never a mutant, and never by touching the march dice', () => {
    const enemies = { becomeWorm: (z) => (z.worm = true) };
    const d = { cfg: config, enemies, wormRng: new Rng(3) };
    const list = [{ kind: 'zombie' }, { kind: 'mutant' }, { kind: 'zombie' }];
    ZombieDirector.prototype.wormify.call(d, list);
    expect(list.map((z) => !!z.worm)).toEqual([true, false, true]);
    const none = [{ kind: 'zombie' }];
    ZombieDirector.prototype.wormify.call(d, none, 0);
    expect(none[0].worm).toBeUndefined();
    const src = readFileSync(new URL('../src/ai/ZombieDirector.js', import.meta.url), 'utf8');
    expect(src).toContain('if (!sigil.firstSigil) this.wormify(out);'); // (Night 1's own is about the dead)
  });

  it('has no helmet or armour that cannot be seen, and is one of the dead again when its place is used again', () => {
    const z = Object.assign(Object.create(null), { variant: 'army', helmet: 40, health: 400, maxHealth: 400 });
    EnemyManager.prototype.becomeWorm.call({ cfg: config.zombies, stats: { health: 1 } }, z);
    expect(z).toMatchObject({ worm: true, variant: 'citizen', helmet: 0 });
    expect(z.health).toBe(config.zombies.health * (config.zombies.variants.citizen?.health ?? 1));
    const src = Zombie.prototype.spawn.toString();
    expect(src).toMatch(/this\.worm = false/);
  });

  it('is drawn as one of the ordinary dead till the clothes are here, and for any there is no figure for', () => {
    expect(early.first).toBe(false);
    const r = make();
    const all = Array.from({ length: look.drawn + 3 }, (_, i) => worm({ z: 2 + i, life: i + 1, lookSeed: i }));
    r.update(all, 1 / 60, { x: 0, z: 0 });
    expect(all.filter((z) => z.wormShown)).toHaveLength(look.drawn);
    expect(all.slice(-3).every((z) => !z.wormShown)).toBe(true); // (the furthest)
    r.dispose();
  });

  it('three lots of clothes, light, on the bones it moves by, down with the later files', () => {
    expect(LATER.flatMap((l) => l.person ?? [])).toEqual(expect.arrayContaining(WORM_CLOTHES));
    for (const id of WORM_CLOTHES) {
      expect(files[id].index.length / 3, id).toBeLessThan(5000);
      const names = files[id].header.joints.map((j) => j[0]);
      for (const n of ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderR', 'wristL', 'kneeL', 'ankleR']) expect(names, id).toContain(n);
    }
  });

  it('bursts once when it is killed; the worms go to ground and the clothes stay', () => {
    const r = make();
    const z = worm({ state: 'dying', timer: 0.05 });
    r.update([z], 1 / 60);
    expect(r.piles).toHaveLength(1);
    const pile = r.piles[0];
    expect(pile.mesh.visible).toBe(true);
    expect(pile.geometry.instanceCount).toBe(PILE);
    const age = pile.age;
    r.update([z], 0.5);
    expect(pile.age).toBeGreaterThan(age);
    expect(r.piles).toHaveLength(1);
    expect(r.figures[0].worms.visible).toBe(false);
    expect(r.figures[0].clothes.visible).toBe(true);
    z.state = 'corpse';
    r.update([z], PILE_SECONDS);
    expect(pile.mesh.visible).toBe(false);
    expect(z.wormShown).toBe(true);
    // The last to set off is under before the pile's put away.
    for (let i = 0; i < PILE; i++) {
      const [when, far, long] = [pile.go.getX(i), pile.go.getY(i), pile.go.getZ(i)];
      expect(when + (far + long * 0.5 + 0.045) / 0.3).toBeLessThan(PILE_SECONDS + 0.45);
    }
    r.dispose();
  });

  it('no blood in one: none on the ground, bits of worm where it is hit', () => {
    const stains = readFileSync(new URL('../src/render/GroundStains.js', import.meta.url), 'utf8');
    expect(stains.match(/\.worm/g)).toHaveLength(2);
    const combat = readFileSync(new URL('../src/combat/Combat.js', import.meta.url), 'utf8');
    expect(combat).toContain("killed) this.sfx.play(bits ? 'wormsBurst' : 'kill'");
    expect(combat.indexOf('this.wormRenderer.update(')).toBeLessThan(combat.indexOf('this.zombieRenderer.update(')); // (it says which are its own)
  });
});
