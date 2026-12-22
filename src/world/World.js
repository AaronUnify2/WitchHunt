// The world (M3): generates the map from the run's seed and builds
// everything standing on it: the rolling ground, rocks, the northern
// cliff, the forest and undergrowth, and the placeholder signposts for
// encounters and sigil grounds. Other systems use `ground` (heights,
// undergrowth, bounds) and `map` (clearings and pathways).

import { generateMap } from './MapGenerator.js';
import { GroundField } from './GroundField.js';
import { Terrain } from './Terrain.js';
import { Cliff } from '../render/Cliff.js';
import { Forest } from '../render/Forest.js';
import { GroundCover } from '../render/GroundCover.js';
import { Landmarks } from '../render/Landmarks.js';
import { Road } from '../render/Road.js';
import { Cordon } from '../render/Cordon.js';
import { RoadNorthProps } from '../render/RoadNorthProps.js';
import { Railway } from '../render/Railway.js';
import { roadProps } from './road.js';
import { gateLayout } from './gates.js';
import { Rng } from '../core/Rng.js';
import encountersData from '../data/encounters.json';
import sigilGroundsData from '../data/sigilGrounds.json';
import clearingTypesData from '../data/clearingTypes.json';
import openingClusterData from '../data/openingCluster.json';
import storySpineData from '../data/storySpine.json';

export const MAP_DATA = {
  encounters: encountersData.encounters,
  sigilGrounds: sigilGroundsData.grounds,
  clearingTypes: clearingTypesData.types,
  cluster: openingClusterData,
  spine: storySpineData, // Session 21 (M10.2): the fixed story spine
};

// Clearings without a type (home, the hut) raise ordinary citizens.
const DEFAULT_VARIANTS = { citizen: 1 };

export class World {
  constructor(cfg, rng, seed) {
    this.cfg = cfg;
    this.rng = rng;
    this.seed = seed;
  }

  init(scene, colliders) {
    const cfg = this.cfg;
    const t0 = performance.now();
    this.map = generateMap(cfg.map, MAP_DATA, this.rng.fork('map'), this.seed);
    this.ground = new GroundField(this.map, cfg.map, cfg.terrain);
    this.typeNames = Object.fromEntries(MAP_DATA.clearingTypes.map((t) => [t.id, t.name]));
    this.typeColors = Object.fromEntries(MAP_DATA.clearingTypes.map((t) => [t.id, t.mapColor]));
    this.typeVariants = Object.fromEntries(MAP_DATA.clearingTypes.map((t) => [t.id, t.variants]));

    this.terrain = new Terrain(cfg.terrain, this.rng.fork('terrain'));
    this.terrain.init(scene, colliders, this.ground, this.map);
    this.cliff = new Cliff(cfg.map.cliff, cfg.terrain, this.rng.fork('cliff'));
    // Session 21: the face is smoothed flat behind the road north's tunnel headwall.
    const rn = this.map.roadNorth;
    const flats = rn ? [{ x0: rn.portal.x - rn.portal.width / 2 - cfg.map.roadNorth.portal.cliffFlat, x1: rn.portal.x + rn.portal.width / 2 + cfg.map.roadNorth.portal.cliffFlat, blend: 6 }] : [];
    this.cliff.init(scene, colliders, this.ground, flats);
    this.forest = new Forest(cfg.forest, this.rng.fork('forest'));
    this.forest.init(scene, colliders, this.ground);
    this.landmarks = new Landmarks(cfg.landmarks);
    this.landmarks.init(scene, colliders, this.map, this.ground, this.typeNames);
    // M9.1: the opening cluster's road, its poles and its sign.
    this.road = new Road(cfg.map.road, cfg.landmarks, cfg.map.cluster.seed);
    this.road.init(scene, colliders, this.map.road, this.ground);
    this.roadProps = roadProps(this.map.road, cfg.map.road);
    // Session 21: the end of the road north (the tunnel, the barrier, the spur of rock, the cave and its brush).
    if (rn) {
      this.roadNorthProps = new RoadNorthProps(cfg.map.roadNorth, cfg.props?.weather);
      this.roadNorthProps.init(scene, rn, this.ground, this.cliff.material);
    }
    // Session 21: the 1903 railway line (its bed and grade are in the ground).
    if (this.map.railway) {
      this.railway = new Railway(cfg.map.railway, cfg.props?.weather);
      this.railway.init(scene, colliders, this.map.railway, this.map.paths, this.ground, this.map.geometry);
    }
    // M9.1: the military cordon across the map, south of the outpost.
    this.cordon = new Cordon(cfg.map.cordon, cfg.landmarks);
    this.cordon.init(scene, colliders, this.map, this.ground);
    // M9.1: where the cluster's gates stand (built and run by Gates, in Game).
    this.gates = gateLayout(this.map, MAP_DATA.cluster.gates, cfg.map.gates);
    // Dec 22: the forest floor's grass, ferns and leaves round Tom (Game surveys the buildings once they're up).
    this.cover = new GroundCover(cfg.groundCover, cfg.quality.presets);
    this.cover.init(scene, { ground: this.ground, terrain: this.terrain, map: this.map, forest: this.forest, colliders }, new Rng(`${this.seed}:groundCover`));
    this.buildMs = performance.now() - t0;
  }

  get home() {
    return this.map.clearings[this.map.homeIndex];
  }

  get hut() {
    return this.map.clearings[this.map.hutIndex];
  }

  // Where a run starts: home, facing south (toward the rest of the map).
  get spawn() {
    const h = this.home;
    return { x: h.x, z: h.z, yaw: Math.PI };
  }

  // The clearing (x, z) is in, or null.
  clearingAt(x, z) {
    for (const c of this.map.clearings) if (Math.hypot(c.x - x, c.z - z) <= c.radius) return c;
    return null;
  }

  // The nearest clearing to (x, z), with its distance.
  nearestClearing(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const c of this.map.clearings) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return { clearing: best, distance: bestD };
  }

  // The zombie variant mix of a clearing's type ({ citizen: 0.7, ... }).
  variantMix(clearing) {
    return this.typeVariants[clearing.clearingType] ?? DEFAULT_VARIANTS;
  }

  // The variant mix where (x, z) is: that of the nearest clearing's type.
  variantMixAt(x, z) {
    return this.variantMix(this.nearestClearing(x, z).clearing);
  }

  // Short display name, e.g. "Gas station" or "Bog clearing". Session 21: a
  // secret place goes by its cover name until its flag is set (flagSet:
  // the story progress, wired by Game).
  clearingName(c) {
    if (c.hiddenAs && !(c.revealedBy && this.flagSet?.(c.revealedBy))) return c.hiddenAs;
    if (c.kind === 'wild') return `${this.typeNames[c.clearingType] ?? 'Plain'} clearing`;
    return c.name;
  }

  update(dt, cameraPosition) {
    this.terrain.update(dt, cameraPosition);
    this.cliff.update(dt, cameraPosition);
    this.forest.update(dt, cameraPosition);
    this.cover.update(cameraPosition);
    this.landmarks.update(dt, cameraPosition);
    this.road.update(dt, cameraPosition);
    this.roadNorthProps?.update(dt, cameraPosition);
    this.railway?.update(dt, cameraPosition);
  }

  setDrawDistance(distance) {
    this.terrain.setDrawDistance(distance);
    this.cliff.setDrawDistance(distance);
    this.forest.setDrawDistance(distance);
    this.landmarks.setDrawDistance(distance);
    this.road.setDrawDistance(distance);
    this.roadNorthProps?.setDrawDistance(distance);
    this.railway?.setDrawDistance(distance);
  }

  dispose() {
    this.landmarks.dispose();
    this.road.dispose();
    this.roadNorthProps?.dispose();
    this.railway?.dispose();
    this.cordon.dispose();
    this.cover.dispose();
    this.forest.dispose();
    this.cliff.dispose();
    this.terrain.dispose();
  }
}
