// Session 21 (M10.2): the road north, its ROAD CLOSED barrier at the old
// tunnel, and Bigfoot's cave behind brush on the spur of rock just south
// of the barrier (world/roadNorth.js, world/RoadNorth.js).
import { describe, it, expect } from 'vitest';
import { roadFrame, roadDistance, roadProps } from '../src/world/road.js';
import { roadNorthLayout, inBrush, roadNorthColliders } from '../src/world/roadNorth.js';
import { RoadNorth } from '../src/world/RoadNorth.js';
import { gateLayout } from '../src/world/gates.js';
import { resolveCircles } from '../src/world/collision.js';
import { cliffZ } from '../src/world/mapGeometry.js';
import { EventBus } from '../src/core/EventBus.js';
import { makeMap, makeGround, config, MAP_DATA } from './mapFixture.js';

const rc = config.map.road;
const nc = config.map.roadNorth;
const SEEDS = [1, 7, 1234];
const maps = SEEDS.map((s) => makeMap(s));
const byKey = (map, key) => map.clearings.find((c) => c.key === key);

describe('the road north', () => {
  it('is the same on every seed', () => {
    for (const map of maps) {
      expect(map.road.north.points).toEqual(maps[0].road.north.points);
      expect(map.roadNorth).toEqual(maps[0].roadNorth);
    }
  });

  it('forks off the main road west of the gas station and runs north to the foot of the cliff', () => {
    const map = maps[0];
    const n = map.road.north;
    const fork = n.points[0];
    expect(roadDistance(map.road, fork.x, fork.z).distance).toBeLessThan(0.01);
    const gas = byKey(map, 'gasStation');
    expect(fork.x).toBeLessThan(gas.x - gas.radius);
    const end = n.points[n.points.length - 1];
    expect(end.z).toBeLessThan(byKey(map, 'campsite').z);
    expect(end.z - cliffZ(map.geometry, end.x)).toBeLessThan(10);
    // North all the way (never doubling back south).
    for (let i = 8; i < n.points.length; i++) expect(n.points[i].z).toBeLessThan(n.points[i - 8].z + 0.5);
  });

  it('keeps clear of the cluster\'s other places', () => {
    const map = maps[0];
    for (const c of map.clearings) {
      if (['gasStation', 'bigfootCave'].includes(c.key) || !c.cluster) continue;
      expect(roadDistance(map.road.north, c.x, c.z).distance).toBeGreaterThan(c.radius + rc.width);
    }
  });

  it('is open ground its whole length, shoulders included', () => {
    const ground = makeGround(SEEDS[0]);
    const n = maps[0].road.north;
    for (let d = 0; d < n.length; d += 5) {
      const f = roadFrame(n, d);
      for (const side of [-1, 0, 1]) {
        const off = side * (rc.width / 2 + rc.shoulder * 0.5);
        expect(ground.openAt(f.x + f.rx * off, f.z + f.rz * off)).toBeGreaterThan(0.9);
      }
    }
  });

  it("is the gas station's pathway to the cave: along the main road to the fork, then up the road north", () => {
    const map = maps[0];
    const path = map.paths.find((p) => p.roadNorth);
    expect([map.clearings[path.a].key, map.clearings[path.b].key]).toEqual(['gasStation', 'bigfootCave']);
    for (const p of path.points.slice(1, -1)) {
      const d = Math.min(roadDistance(map.road, p.x, p.z).distance, roadDistance(map.road.north, p.x, p.z).distance);
      expect(d).toBeLessThan(0.01);
    }
  });

  it('has its own poles beside it, and none of the main road\'s standing on it', () => {
    const map = maps[0];
    const props = roadProps(map.road, rc);
    expect(props.northPoles.length).toBeGreaterThan(3);
    for (const p of props.northPoles) expect(roadDistance(map.road.north, p.x, p.z).distance).toBeCloseTo(rc.poles.offset, 0);
    for (const p of props.poles) expect(roadDistance(map.road.north, p.x, p.z).distance).toBeGreaterThan(rc.width / 2 + 1);
  });

  it('is shut by a fallen oak near the fork till Ellen sends Tom up it (Dec 22: it opened on day2, and gave the tunnel away)', () => {
    const map = maps[0];
    const gates = gateLayout(map, MAP_DATA.cluster.gates, config.map.gates);
    const g = gates.find((x) => x.id === 'roadNorth');
    expect(g.kind).toBe('fallenTree');
    expect(g.opensOn).toBe('tunnelCall');
    expect(roadDistance(map.road.north, g.x, g.z).distance).toBeLessThan(0.01);
    expect(roadDistance(map.road.north, g.x, g.z).along).toBeLessThan(80);
  });
});

describe('the end of the road north', () => {
  const map = maps[0];
  const l = map.roadNorth;

  it('has the tunnel in the cliff at the road\'s end, its face where Tom can walk up to it', () => {
    const end = map.road.north.points[map.road.north.points.length - 1];
    expect(l.portal.x).toBeCloseTo(end.x);
    const line = cliffZ(map.geometry, l.portal.x);
    expect(l.portal.face).toBeGreaterThan(line);
    expect(l.portal.face).toBeLessThan(line + config.map.cliff.walkMargin);
    expect(l.portal.back).toBeLessThan(line);
  });

  it('closes the road with a barrier across it, in front of the tunnel', () => {
    expect(l.barrier.z).toBeGreaterThan(l.portal.face);
    expect(l.barrier.half * 2).toBeGreaterThan(rc.width + rc.shoulder * 2);
    expect(l.barrier.jersey).toBeLessThan(l.barrier.z);
    expect(l.barrier.jersey).toBeGreaterThan(l.portal.face);
  });

  it('puts the cave just south of the barrier, east of the road, in a spur of rock out from the cliff', () => {
    expect(l.mouth.z).toBeGreaterThan(l.barrier.z);
    expect(l.mouth.z - l.barrier.z).toBeLessThan(25);
    expect(roadDistance(map.road.north, l.mouth.x, l.mouth.z).distance).toBeGreaterThan(rc.width / 2 + rc.shoulder);
    expect(l.mouth.x).toBeGreaterThan(l.portal.x);
    expect(l.outcrop.x0).toBeGreaterThan(l.portal.x + rc.width / 2 + rc.shoulder);
    expect(l.mouth.x).toBeGreaterThan(l.outcrop.x0);
    expect(l.mouth.x).toBeLessThan(l.outcrop.x1);
    // In the cave's clearing.
    const cave = byKey(map, 'bigfootCave');
    expect(Math.hypot(l.mouth.x - cave.x, l.mouth.z - cave.z)).toBeLessThan(cave.radius + 5);
  });

  it('hides the mouth behind brush, packed against it', () => {
    expect(l.brush.z - l.brush.hz).toBeGreaterThanOrEqual(l.mouth.z);
    expect(l.brush.z - l.brush.hz).toBeLessThan(l.mouth.z + 1);
    expect(l.brush.hx * 2).toBeGreaterThan(l.mouth.width);
    expect(inBrush(l, l.mouth.x, l.mouth.z + 1)).toBe(true);
    // In pieces (Session 21, Aaron): Dec 27: rock and trees, every one in front of the mouth's line; what's blocking the way
    // in is rock, and none of it's left there after.
    expect(l.brush.pieces.length).toBeGreaterThan(12);
    for (const p of l.brush.pieces) {
      expect(inBrush(l, p.x, p.z, 0.6)).toBe(true);
      expect(Math.abs(p.rest.x - l.mouth.x) - p.r).toBeGreaterThan(l.mouth.width / 2 - 0.1);
      expect(p.rest.z).toBeGreaterThan(l.mouth.z);
    }
    for (let x = l.mouth.x - 1.9; x <= l.mouth.x + 1.9; x += 0.1) expect(l.brush.pieces.some((p) => p.kind !== 'boughs' && !p.up && Math.abs(p.x - x) < p.r)).toBe(true);
  });

  it("has the army's dozer stood off it with room to drive, clear of the barrier, its nose at the mouth (Dec 27)", () => {
    const d = l.dozer;
    const ground = makeGround(SEEDS[0]);
    expect(ground.openAt(d.x, d.z)).toBeGreaterThan(0.9);
    expect(d.z - (l.brush.z + l.brush.hz)).toBeGreaterThan(5);
    expect(Math.hypot(d.x - l.barrier.x, d.z - l.barrier.z)).toBeGreaterThan(12);
    // Straight ahead of its blade (heading 0: north).
    const off = d.x - Math.sin(d.yaw) * (d.z - l.brush.z) - l.brush.x;
    expect(Math.abs(off)).toBeLessThan(2.5);
    expect(d.z - 3).toBeGreaterThan(l.brush.z + l.brush.hz + 2);
  });

  it('keeps the ground open (no trees) at the road\'s end, on the spur and in the brush', () => {
    const ground = makeGround(SEEDS[0]);
    expect(ground.openAt(l.brush.x, l.brush.z)).toBeGreaterThan(0.9);
    expect(ground.openAt((l.outcrop.x0 + l.outcrop.x1) / 2, l.outcrop.line + 6)).toBeGreaterThan(0.9);
    expect(ground.openAt(l.barrier.x, l.barrier.z)).toBeGreaterThan(0.9);
  });

  it('lays out the same from its parts (pure)', () => {
    expect(roadNorthLayout(map.geometry, map.road.north, nc)).toEqual(l);
  });

  it('stops everyone at the barrier, Tom (not the dozer) at the brush', () => {
    const cols = roadNorthColliders(l, nc);
    const bar = cols.filter((c) => c.what === 'barrier');
    expect(bar).toHaveLength(1);
    const p = { x: l.barrier.x, z: l.barrier.z + 0.2 };
    resolveCircles(p, 0.4, bar, false);
    expect(Math.abs(p.z - (l.barrier.z + l.barrier.jersey) / 2)).toBeGreaterThan(0.3);
    const brush = cols.filter((c) => c.what === 'brush');
    expect(brush.length).toBeGreaterThan(4);
    for (const c of brush) expect(c.playerOnly).toBe(true);
    const q = { x: l.brush.x, z: l.brush.z };
    const before = { ...q };
    resolveCircles(q, 0.4, brush, false);
    expect(q).toEqual(before); // a vehicle goes through
    resolveCircles(q, 0.4, brush, true);
    expect(q).not.toEqual(before); // Tom doesn't
  });
});

// A RoadNorth with stand-ins for the game around it.
function makeRoadNorth(map) {
  const bus = new EventBus();
  bus.init();
  const flags = new Set();
  const notes = [];
  const inserted = [];
  const player = { position: { x: 0, z: 0 }, riding: null, teleport(x, z) { this.position.x = x; this.position.z = z; } };
  const dozer = { riding: false, speed: 0, qc: { bladeFront: -3 }, x: 0, z: 0, toWorld(lx, lz) { return { x: this.x + lx, z: this.z + lz }; }, toLocal(x, z) { return { lx: x - this.x, lz: z - this.z }; } };
  const rn = new RoadNorth(config, bus);
  rn.init({
    world: { map, ground: { heightAt: () => 0 }, roadNorthProps: null },
    colliders: { insert: (c) => inserted.push(c) },
    player,
    progress: { setFlag: (f) => flags.add(f), has: (f) => flags.has(f) },
    notify: (t) => notes.push(t),
    dozer,
  });
  return { rn, flags, notes, inserted, player, dozer, bus };
}

describe('the brush and the cave (in play)', () => {
  const map = maps[0];
  const l = map.roadNorth;

  it('says nothing when Tom walks into it, nor at the barrier (Dec 27: the dozer stands there with its nose at it)', () => {
    const { rn, notes, player } = makeRoadNorth(map);
    player.position.x = l.brush.x;
    player.position.z = l.brush.z + l.brush.hz + 0.5;
    rn.update(0.1, true);
    player.position.x = l.barrier.x;
    player.position.z = l.barrier.z + 0.6;
    rn.update(0.1, true);
    expect(notes).toEqual([]);
    expect(rn.brushCleared).toBe(false);
    expect(rn.hud.prompt).toBe('');
  });

  it('is knocked away a piece at a time by the dozer\'s blade (Aaron), then the rest: the colliders go, caveFound, the mouth\'s prompt', () => {
    const { rn, flags, inserted, player, dozer, bus } = makeRoadNorth(map);
    const pieces = [];
    const cleared = [];
    bus.on('roadNorth:brushPiece', (e) => pieces.push(e.index));
    bus.on('roadNorth:brushCleared', (e) => cleared.push(e.by));
    dozer.riding = true;
    dozer.speed = 1;
    // Driving north (blade ahead) into the brush's middle: only the pieces the blade reaches go.
    dozer.x = l.brush.x;
    dozer.z = l.brush.z + l.brush.hz + 10;
    rn.update(0.1, true);
    expect(pieces).toHaveLength(0);
    dozer.z = l.brush.z + l.brush.hz + 2.4;
    rn.update(0.1, true);
    const first = pieces.length;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(l.brush.pieces.length / 2);
    expect(rn.brushCleared).toBe(false);
    expect(flags.has('caveFound')).toBe(false);
    for (const i of pieces) expect(inserted.find((c) => c.what === 'brush' && c.piece === i).off).toBe(true);
    // Sweeping across and in, lane by lane: the rest goes.
    for (const lane of [-3, 0, 3]) {
      dozer.x = l.brush.x + lane;
      for (let z = l.brush.z + l.brush.hz + 4; z > l.brush.z - l.brush.hz; z -= 0.5) {
        dozer.z = z + 3;
        rn.update(0.1, true);
      }
    }
    expect(rn.brushCleared).toBe(true);
    expect(cleared).toEqual(['dozer']);
    expect(flags.has('caveFound')).toBe(true);
    for (const c of inserted.filter((x) => x.what === 'brush')) expect(c.off).toBe(true);
    expect(inserted.filter((x) => x.what === 'barrier' && x.off)).toHaveLength(0);
    dozer.riding = false;
    // They're lying either side of the way in, solid to him, and it's open.
    const lying = inserted.filter((x) => x.what === 'rubble' && !x.off);
    expect(lying.length).toBeGreaterThan(8);
    for (const c of lying) expect(c.playerOnly).toBe(true);
    const way = { x: l.mouth.x, z: l.mouth.z + 1 };
    resolveCircles(way, 0.4, lying, true);
    expect(way).toEqual({ x: l.mouth.x, z: l.mouth.z + 1 });
  });

  it('what it left can be shoved again, out of the way of the machine and never back over the mouth (Dec 27)', () => {
    const { rn, dozer } = makeRoadNorth(map);
    rn.clearBrush('debug');
    const [i, s] = [...rn.settled].find(([, q]) => q.x > l.mouth.x + 4 && q.z > l.mouth.z + 3);
    dozer.riding = true;
    dozer.speed = 2;
    dozer.x = s.x + 0.2;
    dozer.z = s.z + 3;
    const from = { x: s.x, z: s.z };
    rn.update(0.1, true);
    const to = rn.settled.get(i);
    expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeGreaterThan(0.2);
    expect(to.collider.x).toBe(to.x);
    // Every one of them, wherever it's driven: the way in stays clear.
    for (const [, q] of rn.settled) {
      dozer.x = q.x + 1;
      dozer.z = q.z + 2.5;
      rn.update(0.1, true);
    }
    for (const [n, q] of rn.settled) {
      const p = l.brush.pieces[n];
      if (p.kind !== 'tree' && q.z < l.mouth.z + 4) expect(Math.abs(q.x - l.mouth.x) - p.r * 0.75).toBeGreaterThan(l.mouth.width / 2);
    }
  });

  it('a save from when bushes stood there loads (Dec 27)', () => {
    const { rn } = makeRoadNorth(map);
    rn.loadState({ brushCleared: false, popped: [2, 19, 21], crates: [] });
    expect([...rn.popped]).toEqual([2]);
    expect(rn.brushCleared).toBe(false);
  });

  it('saves which pieces are down, and puts them back down quietly on loading', () => {
    const a = makeRoadNorth(map);
    a.rn.popPiece(0, 0, -1);
    a.rn.popPiece(3, 0, -1);
    const saved = JSON.parse(JSON.stringify(a.rn.saveState()));
    expect(saved.popped.sort()).toEqual([0, 3]);
    const b = makeRoadNorth(map);
    b.rn.loadState(saved);
    expect([...b.rn.popped].sort()).toEqual([0, 3]);
    expect(b.rn.brushCleared).toBe(false);
    expect(b.inserted.find((c) => c.piece === 0).off).toBe(true);
    expect(b.inserted.find((c) => c.piece === 1).off).toBeFalsy();
  });

  it('does nothing with the dozer parked or idling', () => {
    const { rn, dozer } = makeRoadNorth(map);
    dozer.x = l.brush.x;
    dozer.z = l.brush.z + l.brush.hz + 3.4;
    rn.update(0.1, true);
    dozer.riding = true;
    dozer.speed = 0;
    rn.update(0.1, true);
    expect(rn.brushCleared).toBe(false);
  });

  it('saves and loads whether it\'s cleared', () => {
    const a = makeRoadNorth(map);
    a.rn.clearBrush('debug');
    const saved = JSON.parse(JSON.stringify(a.rn.saveState()));
    const b = makeRoadNorth(map);
    b.rn.loadState(saved);
    expect(b.rn.brushCleared).toBe(true);
    expect(b.flags.has('caveFound')).toBe(true);
    expect(b.notes).toEqual([]); // quietly, on loading
    const c = makeRoadNorth(map);
    c.rn.loadState(null);
    expect(c.rn.brushCleared).toBe(false);
  });
});
