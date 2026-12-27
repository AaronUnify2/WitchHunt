// Dec 27 (Aaron: "go with all your picks and build them"): the grey's shield cracks and heals, Ellen's one line on the
// children, and the first barricade, built with Wyatt.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../src/config.js';
import { crackExtent, crackGeometry, ShieldCracks } from '../src/render/shieldCracks.js';
import { GreyBoss, tears } from '../src/encounters/greyBoss.js';
import { ShipGuard } from '../src/encounters/shipGuard.js';
import { EliteMind } from '../src/encounters/shipElite.js';
import { PruittFarm } from '../src/encounters/PruittFarm.js';
import { WyattBarricade, inSight } from '../src/story/WyattBarricade.js';
import { stationLayout } from '../src/base/stationLayout.js';
import { StationState } from '../src/base/StationState.js';
import { makeMap, makeGround } from './mapFixture.js';
import dialogue from '../src/data/dialogue.json';
import progressData from '../src/data/progress.json';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const line = (id) => dialogue.lines.find((l) => l.id === id);
const boss = config.crashedPlane.encounter.boss;
const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe("the grey's shield shows its damage", () => {
  const n = boss.cracks.count;

  it('has none whole, one after another as it wears down, all of them run by the time it goes', () => {
    for (let k = 0; k < n; k++) {
      expect(crackExtent(k, n, 1)).toBe(0);
      expect(crackExtent(k, n, 0)).toBe(1);
    }
    expect(crackExtent(0, n, 0.9)).toBeGreaterThan(0);
    expect(crackExtent(n - 1, n, 0.5)).toBe(0);
  });

  it('cracks at one service rifle round', () => {
    expect(crackExtent(0, n, 1 - config.weapons.rifle.damage / boss.shield)).toBeGreaterThan(0.5);
  });

  it('starts them on the side he shot from, on the ball', () => {
    const c = new ShieldCracks(boss.cracks, boss.shieldRadius, boss.shieldColor, seeded());
    c.hit(0, 0, 5);
    c.update(0.5, 0, 1);
    const seen = c.list.filter((k) => k.mesh.visible);
    expect(seen.length).toBeGreaterThanOrEqual(2);
    for (const k of seen) {
      const middle = k.mesh.position.clone().set(0, 0, 1).applyQuaternion(k.mesh.quaternion);
      expect(middle.z).toBeGreaterThan(0.15);
    }
    const pos = crackGeometry(boss.cracks, seeded(3)).attributes.position;
    for (let i = 0; i < pos.count; i++) expect(Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i))).toBeCloseTo(1, 1);
  });

  it('draws them in again as it refills, till none are left', () => {
    const c = new ShieldCracks(boss.cracks, boss.shieldRadius, boss.shieldColor, seeded());
    c.hit(1, 0, 0);
    c.update(0.1, 0, 1);
    const drawn = () => c.list.reduce((a, k) => a + (k.mesh.visible ? k.mesh.geometry.drawRange.count : 0), 0);
    let last = drawn();
    expect(last).toBeGreaterThan(0);
    for (const share of [0.3, 0.6, 0.9]) {
      c.update(share, 1, 1);
      expect(drawn()).toBeLessThan(last);
      last = drawn();
    }
    c.update(1, 1, 1);
    expect(drawn()).toBe(0);
  });
});

describe("the shotgun and the aliens' shields (Aaron: bonus damage, and he isn't told before the first of them)", () => {
  const { tornBy } = config.alienShield;

  it('hits a shield half as hard again, and nothing else does', () => {
    for (const id of ['shotgun', 'autoShotgun']) {
      expect(config.weapons[id].pellets).toBeGreaterThan(1);
      expect(tears(48, id, tornBy)).toBe(72);
    }
    for (const id of ['rifle', 'sniper', 'pistol', 'flit', '', undefined]) expect(tears(48, id, tornBy)).toBe(48);
  });

  it("the grey's: through the shield half as much again, bare no more than ever", () => {
    const b = Object.create(GreyBoss.prototype);
    Object.assign(b, { bc: boss, tornBy, shield: 100, health: 450, flitT: 9, range: () => 1, crackFrom() {}, popFx() {} });
    b.hit(40, 'body', 2, 'shotgun');
    expect(b.shield).toBe(40);
    b.hit(40, 'body', 2, 'shotgun');
    expect([b.shield, b.health]).toEqual([0, 450]);
    b.hit(40, 'body', 2, 'shotgun');
    expect(b.health).toBe(410);
    b.shield = 100;
    b.hit(40, 'body', 2, 'rifle');
    expect(b.shield).toBe(60);
  });

  it("the ship's guard's and the Marshal's the same", () => {
    const g = Object.create(ShipGuard.prototype);
    Object.defineProperty(g, 'armed', { value: true });
    Object.defineProperty(g, 'g', { value: { x: 0, z: 0 } });
    Object.assign(g, { ship: { cfg: config }, shield: 100, burstFx() {} });
    expect(g.hit(30, { id: 'shotgun' })).toBe(0);
    expect(g.shield).toBe(55);
    const m = Object.create(EliteMind.prototype);
    Object.defineProperty(m, 'live', { value: true });
    Object.assign(m, { cfg: config.mothership.elite, tornBy, shield: 110, health: 620, bloom: 1, cue() {}, stagger() {} });
    m.hit(30, 'body', 'shotgun');
    expect(m.shield).toBe(65);
    m.hit(30, 'body', 'rifle');
    expect(m.shield).toBe(35);
  });

  it('is handed the gun that fired, all the way down', () => {
    expect(src('encounters/CrashedPlane.js')).toContain('takeHit: (amount, part, weapon) => this.hitGrey(amount, part, weapon)');
    expect(src('encounters/Mothership.js')).toContain('takeHit: (amount, part, weapon) => this.hitGrey(g, amount, weapon)');
    expect(src('encounters/shipElite.js')).toContain('this.mind.tornBy = ');
  });

  it("isn't said anywhere before the film", () => {
    for (const l of dialogue.lines) if (!l.id.startsWith('western.') && !l.cut) expect(/shotgun/i.test(l.text) && /shield/i.test(l.text), l.id).toBe(false);
  });
});

describe('the children (Ellen, once)', () => {
  function farm({ read = true, beds = false, inside = true, quiet = 10 } = {}) {
    const said = [];
    const f = Object.create(PruittFarm.prototype);
    const heard = new Set(read ? ['farm.journal.ellen'] : []);
    Object.assign(f, {
      fc: config.pruittFarm ?? config.farm,
      looked: new Set(beds ? ['beds'] : []),
      inHouse: () => inside,
      cutscenes: { active: false },
      dialogue: { heard, quietFor: quiet, play: (id) => { said.push(id); heard.add(id); } },
    });
    return { f, said };
  }

  it("comes a breath after he's stood at their beds, the journal read", () => {
    const { f, said } = farm({ beds: true });
    f.updateKids(5);
    f.updateKids(5);
    expect(said).toEqual(['farm.kids.ellen']);
  });

  it('or as he comes out of the house, if he never looked', () => {
    const inside = farm();
    inside.f.updateKids(5);
    expect(inside.said).toEqual([]);
    const out = farm({ inside: false });
    out.f.updateKids(5);
    expect(out.said).toEqual(['farm.kids.ellen']);
  });

  it('never before the journal, over someone talking, or from down the road', () => {
    for (const o of [{ read: false, beds: true }, { beds: true, quiet: 1 }]) {
      const r = farm(o);
      r.f.updateKids(5);
      expect(r.said).toEqual([]);
    }
    const far = farm({ inside: false });
    far.f.updateKids(500);
    expect(far.said).toEqual([]);
  });
});

describe('the first barricade, with Wyatt', () => {
  const map = makeMap(1234);
  const ground = makeGround(1234);
  const layout = stationLayout(map.clearings[map.homeIndex], ground, config.station.layout);

  function rig(flags = []) {
    const has = new Set(flags);
    const said = [];
    const placed = [];
    const state = new StationState(config.station, layout);
    state.init();
    const w = new WyattBarricade(config);
    w.init({
      station: { state, layout, renderer: null, placeFamily(i, s) { placed.push([i, s]); this.familyAway = { [i]: Boolean(s) }; } },
      player: { position: { x: layout.centre.x + 300, y: 0, z: layout.centre.z + 300 }, yaw: 0 },
      clock: { day: 1, phase: 'day' },
      progress: { has: (f) => has.has(f), setFlag: (f) => has.add(f) },
      dialogue: { heard: new Set(), play(id) { this.heard.add(id); said.push(id); } },
      subtitles: {}, cutscenes: { active: false }, ground,
    });
    return { w, state, has, said, placed };
  }

  it("is at the torn panel, and Wyatt's there by the time Tom has the campers' battery", () => {
    const r = rig();
    expect(r.state.segments[r.w.index].health).toBe(0);
    r.w.update(0.1, true);
    expect(r.placed).toEqual([]);
    r.has.add('campsiteBattery');
    r.w.update(0.1, true);
    expect(r.placed[0][0]).toBe(1);
    const s = r.placed[0][1];
    expect(Math.hypot(s.x - layout.centre.x, s.z - layout.centre.z)).toBeLessThan(layout.radius);
  });

  it("is the goal once the fence is whole and the battery's in, not before; up, he says what scrap's for", () => {
    const r = rig(['campsiteBattery', 'day1Home', 'day1Battery']);
    r.w.update(0.1, true);
    expect(r.w.due()).toBe(false);
    for (const s of r.state.segments) s.health = s.max;
    r.w.update(0.1, true);
    expect(r.w.due()).toBe(true);
    expect(r.w.station.freeBarricade).toBe(r.w.index);
    r.state.buildBarricade(r.w.index, Infinity);
    r.w.update(0.1, true);
    expect(r.has.has('day1Barricade')).toBe(true);
    expect(r.w.station.freeBarricade).toBe(null);
    expect(r.said).toEqual(['day1.barricade.done']);
    expect(line('day1.barricade.done').text).toMatch(/scrap/);
    r.w.update(0.1, true);
    expect(r.placed.at(-1)).toEqual([1, null]); // home, Tom being nowhere near
  });

  it("goes out again if something else sends him home (the tower's watch, a run's first tick)", () => {
    const r = rig(['campsiteBattery']);
    r.w.update(0.1, true);
    r.w.station.placeFamily(1, null);
    r.w.update(0.1, true);
    expect(r.placed.at(-1)[1]).not.toBe(null);
    r.w.update(0.1, true);
    expect(r.placed).toHaveLength(3);
  });

  it("never pops in front of him, and night doesn't wait on it", () => {
    const r = rig(['campsiteBattery']);
    const s = r.w.spot();
    r.w.update(0.1, true); // (a run just loaded: at once)
    r.w.player.position = { x: s.x, y: 0, z: s.z + 8 };
    r.has.add('day1Barricade');
    r.w.update(0.1, true);
    expect(r.placed).toHaveLength(1);
    r.w.player.yaw = Math.PI; // his back turned
    r.w.update(0.1, true);
    expect(r.placed.at(-1)).toEqual([1, null]);
    expect(inSight({ position: { x: 0, z: 0 }, yaw: 0 }, { x: 0, z: -10 }, 45)).toBe(true);
    const late = rig(['campsiteBattery', 'day1Battery']);
    late.w.update(0.1, true);
    late.w.clock.phase = 'dusk';
    late.w.update(0.1, true);
    expect(late.placed.at(-1)).toEqual([1, null]);
    expect(src('story/FirstDay.js')).not.toContain("has('day1Barricade')");
  });

  it('has its flag, its lines and its goal, and every start past Day 1 has it done', () => {
    expect(progressData.flags.some((f) => f.id === 'day1Barricade')).toBe(true);
    for (const id of ['day1.barricade.wyatt', 'day1.barricade.done', 'board.barricade', 'farm.kids.ellen']) expect(line(id)?.draft, id).toBe(true);
    expect(src('story/Objectives.js')).toContain("step('barricade', 'Help Wyatt with the barricade.'");
    for (const f of ['story/FirstDay.js', 'demo/DemoMode.js', 'debug/storyStart.js']) expect(src(f), f).toContain("'day1Battery', 'day1Barricade'");
  });
});
