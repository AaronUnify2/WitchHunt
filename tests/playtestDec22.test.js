// Dec 22: the first notes from Aaron's big play-test (PLAYTEST round 131).
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import cutscenes from '../src/data/cutscenes.json';
import { config } from '../src/config.js';
import { buildAlienQuad } from '../src/render/alienQuadModel.js';
import { GENERATOR } from '../src/render/siteGZ.js';
import { Quad } from '../src/world/Quad.js';
import { Flashlight } from '../src/player/Flashlight.js';
import { GroundCover } from '../src/render/GroundCover.js';
import { RoadNorth } from '../src/world/RoadNorth.js';
import { ambienceState } from '../src/audio/Ambience.js';
import { FINALE } from '../src/story/NewsReports.js';
import { roadDistance } from '../src/world/road.js';
import { inBrush } from '../src/world/roadNorth.js';
import { makeMap } from './mapFixture.js';

const by = Object.fromEntries(cutscenes.cutscenes.map((c) => [c.id, c]));
const casting = (root) => {
  let n = 0;
  root.traverse((o) => o.isMesh && o.castShadow && n++);
  return n;
};

describe('the first notes of the play-test (Dec 22)', () => {
  it('the man at the breaker faces its box', () => {
    const man = by['opening.coldOpen'].actors.find((a) => a.id === 'gen');
    expect(Math.sign(Math.sin((man.yaw * Math.PI) / 180))).toBe(Math.sign(GENERATOR.x - man.pos[0]));
  });

  it("neither quad casts a shadow (the torch threw the handlebars' ahead of him)", () => {
    const q = Object.create(Quad.prototype);
    Object.assign(q, { cfg: config, qc: config.quad, scene: new THREE.Scene(), x: 0, y: 0, z: 0, heading: 0 });
    q.buildMesh();
    let meshes = 0;
    q.mesh.traverse((o) => o.isMesh && meshes++);
    expect(meshes).toBeGreaterThan(0);
    expect(casting(q.mesh)).toBe(0);
    expect(casting(buildAlienQuad(config.alienQuad).root)).toBe(0);
  });

  it("the Screamer's reveal is lit from its first moment, by a brighter torch held from the camera", () => {
    const lit = by['day2.screamer'].tracks.find((t) => t.event === 'sweep:torch');
    expect(lit.at).toBeLessThan(0.2);
    expect(lit.payload.bright).toBeGreaterThan(1);
    const f = Object.create(Flashlight.prototype);
    Object.assign(f, { light: { intensity: 100 }, spill: { intensity: 10 } });
    f.brighten(lit.payload.bright);
    expect(f.light.intensity).toBeCloseTo(100 * lit.payload.bright);
    expect(f.spill.intensity).toBeCloseTo(10 * lit.payload.bright);
  });

  it('boards and road are half as loud underfoot; dirt and grass as they were', () => {
    const g = config.sfx.recipeGain;
    expect([g.stepWood, g.stepRoad, g.stepDirt, g.stepGrass]).toEqual([0.5, 0.5, 1, 1]);
  });
});

describe('the second notes (Dec 22)', () => {
  it("the night's music and sounds stop under the aliens' Western", () => {
    const state = ambienceState({ running: true, clock: null, quietStyles: config.ambience.quietStyles, cutscene: { data: by[FINALE] } });
    expect(state.quiet).toBe(true);
  });

  it('the forest floor keeps up with the ute at 30 frames a second, the nearest squares first', () => {
    const c = config.groundCover;
    const reach = config.quality.presets.medium.groundCoverReach;
    expect(reach * c.fade.nearest - c.fade.over).toBeGreaterThan(13); // nothing starts growing in nearer than it used to end
    const g = Object.create(GroundCover.prototype);
    let filled = 0;
    Object.assign(g, {
      cfg: c, across: 6, reach, enabled: true, hidden: false, tiles: new Map(), free: [], wanted: [], maskVersion: 0,
      mesh: {}, terrain: { maskVersion: 0 }, ground: { heightAt: () => 0 }, pack: () => {}, fillTile: () => (filled++, { data: null, count: 0 }),
    });
    const cam = { x: 0, y: 1.7, z: 0 };
    g.update(cam);
    const size = c.tile;
    for (let i = 0; i < 240; i++) {
      cam.x += (config.ute.maxSpeed / 30) * 0.8;
      cam.z -= (config.ute.maxSpeed / 30) * 0.6;
      g.update(cam);
      // Every square within the reach is there.
      const k = Math.ceil(reach / size);
      for (let tj = -k; tj <= k; tj++) {
        for (let ti = -k; ti <= k; ti++) {
          const a = Math.floor(cam.x / size) + ti;
          const b = Math.floor(cam.z / size) + tj;
          const d = Math.hypot(Math.max(a * size - cam.x, 0, cam.x - (a + 1) * size), Math.max(b * size - cam.z, 0, cam.z - (b + 1) * size));
          if (d < reach - 2) expect(g.tiles.has(b * 65536 + a)).toBe(true);
        }
      }
    }
    expect(filled).toBeGreaterThan(400);
  });

  describe("the army's ammo crates at the tunnel", () => {
    const map = makeMap(7);
    const l = map.roadNorth;
    const make = (guns = ['rifle', 'shotgun']) => {
      const taken = [];
      const open = new Set();
      const player = { position: { x: 0, z: 0 }, riding: null };
      const rn = new RoadNorth(config, { emit: () => {} });
      rn.init({
        world: { map, ground: { heightAt: () => 0 }, roadNorthProps: { setCrateOpen: (i, on) => (on ? open.add(i) : open.delete(i)) } },
        player,
        combat: { items: { rifleAmmo: { ammo: 'rifle' }, shotgunAmmo: { ammo: 'shotgun' } }, weapons: { has: (id) => guns.includes(id) }, takePickup: (item, n) => (taken.push([item, n]), true) },
      });
      const hold = (s, down = true, free = true) => {
        for (let t = 0; t < s; t += 0.05) rn.update(0.05, true, { isDown: () => down, activeDevice: 'gamepad' }, free);
      };
      return { rn, taken, open, player, hold };
    };

    it('are spread wide, clear of each other, the brush and the middle of the road', () => {
      expect(l.crates.length).toBe(10);
      const xs = l.crates.map((c) => c.x - l.barrier.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(20);
      l.crates.forEach((c, i) => {
        expect(roadDistance(map.road.north, c.x, c.z).distance).toBeGreaterThan(3);
        expect(inBrush(l, c.x, c.z)).toBe(false);
        l.crates.forEach((d, j) => j > i && expect(Math.hypot(c.x - d.x, c.z - d.z)).toBeGreaterThan(2));
      });
    });

    it('hold X: the lid comes off and the rounds are his, once each', () => {
      const { taken, open, player, hold, rn } = make();
      l.crates.forEach((c, i) => {
        Object.assign(player.position, { x: c.x, z: c.z });
        hold(0.1, false);
        expect(rn.hud.prompt).toMatch(/Hold X: open the ammo crate/);
        hold(1);
        expect(open.has(i)).toBe(true);
        hold(0.1, false);
        hold(1);
        expect(taken.length).toBe(i + 1);
      });
      const total = (item) => taken.filter((t) => t[0] === item).reduce((n, t) => n + t[1], 0);
      expect(total('rifleAmmo')).toBe(40);
      expect(total('shotgunAmmo')).toBe(25);
    });

    it('rifle rounds if he has no shotgun; nothing while something else wants the button; saved', () => {
      const { taken, player, hold, rn } = make(['rifle']);
      const i = l.crates.findIndex((c) => c.item === 'shotgunAmmo');
      Object.assign(player.position, { x: l.crates[i].x, z: l.crates[i].z });
      hold(1, true, false);
      expect(taken).toEqual([]);
      hold(0.1, false);
      hold(1);
      expect(taken).toEqual([['rifleAmmo', 8]]);
      const again = make();
      again.rn.loadState(JSON.parse(JSON.stringify(rn.saveState())));
      expect([...again.open]).toEqual([i]);
      expect(again.rn.crateNear(l.crates[i].x, l.crates[i].z)).toBe(-1);
      again.rn.loadState({ popped: [] }); // a save from before them
      expect(again.open.size).toBe(0);
    });
  });
});
