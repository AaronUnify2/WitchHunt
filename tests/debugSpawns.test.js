// Nov 24 (Aaron: "make sure that I'm able to summon every enemy from the debug list"): the Enemies > Zombies
// tab has every kind of the dead, the Screamer, the mutant, and now the mega night's Hollow and Hanged.
import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/Game.js';
import { config } from '../src/config.js';
import { SiegeDead } from '../src/ai/SiegeDead.js';
import { EventBus } from '../src/core/EventBus.js';

function harness() {
  const items = [];
  const spawned = [];
  const toasts = [];
  const self = {
    cfg: config,
    player: { position: { x: 0, z: 0 }, yaw: 0 },
    combat: { enemies: { spawnZombie: (x, z, o) => (spawned.push({ x, z, o }), { health: 100 }) } },
    screamers: { spawn: () => ({ z: { health: 800 } }) },
    toast: { show: (t) => toasts.push(t) },
  };
  // Dec 22: the mega night's dead, the real module, out in the open.
  const bus = new EventBus();
  bus.init();
  self.siegeDead = new SiegeDead(config, bus);
  const enemies = { spawnZombie: (x, z, o) => (spawned.push({ x, z, o }), { x, z, walked: 0, alive: true, mode: o.mode }) };
  self.siegeDead.init({ enemies, player: self.player, combat: self.combat, station: null, ground: { heightAt: () => 0 } });
  const menu = { tab: () => ({ addItem: (label, fn) => items.push({ label, fn }) }) };
  Game.prototype.addSpawnItems.call(self, menu);
  return { items, spawned, toasts };
}

describe('the debug menu spawns every enemy kind (Nov 24)', () => {
  it('lists the Screamer, the mutant, the Hollow, the Hanged and every kind of the dead', () => {
    const { items } = harness();
    const labels = items.map((i) => i.label).join('\n');
    for (const want of [/Screamer/, /a mutant/, /the riot dead/, /a thrower/, /a Hollow/, /a Hanged/]) expect(labels).toMatch(want);
    for (const v of Object.keys(config.zombies.variants).filter((v) => !['screamer', 'riot', 'thrower'].includes(v))) expect(labels).toContain(`Spawn 3 ${v} dead`);
  });

  it('the Hollow comes ahead of Tom, big and slow, after him; six riot dead; the Hanged lands beside him', () => {
    const { items, spawned } = harness();
    items.find((i) => /Hollow/.test(i.label)).fn();
    items.find((i) => /Hanged/.test(i.label)).fn();
    items.find((i) => /riot dead/.test(i.label)).fn();
    const [hollow, hanged, ...riot] = spawned;
    expect(hollow.o).toMatchObject({ kind: 'mutant', mode: 'chase', body: config.siegeDead.hollow.body });
    expect(hollow.z).toBeLessThan(-20); // (he's facing -z)
    expect(riot.length).toBe(6);
    expect(riot.every((r) => r.o.variant === 'riot' && r.o.mode === 'chase' && r.z < -10)).toBe(true);
    expect(hanged.o).toMatchObject({ authored: 'hanged', mode: 'chase' });
    expect(Math.hypot(hanged.x, hanged.z)).toBeLessThan(2);
  });
});
