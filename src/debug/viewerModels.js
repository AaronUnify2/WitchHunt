// The model viewer's catalogue (Session 13): every character model the
// debug model viewer can show, in every pose. Each entry builds its own
// copy of the model with the game's own renderer, so what you see is what
// the game draws, lit by the same world.
//
// An entry: { id, name, note, height(cfg, variant) (metres, for framing),
// startDistance(cfg, variant) (optional: metres out the camera starts, or
// null for the usual), variants: [names] or null, poses: [{ id, name }],
// create(ctx) }.
// ctx: { scene, cfg, rng (the game's), station }.
// create returns { objects: [Object3D] (for the triangle count),
// update(dt, s), setThermal(on, t), dispose(), reroll() (optional: new
// random looks) }, where s is
// { x, y, z (the feet), facing (radians; the model faces +z at 0), pose
// (an id), poseTime (seconds since the pose was picked, slowed or paused
// with the viewer), variant (an index), camera }. dt is the viewer's
// (0 while paused).
//
// New models add an entry here as they're built, so they can be judged
// in the viewer before they go into the game.

import * as THREE from 'three';
import { ZombieRenderer } from '../render/ZombieRenderer.js';
import { MutantRenderer } from '../render/MutantRenderer.js';
import { WormRenderer } from '../render/WormRenderer.js';
import { WitchRenderer } from '../render/WitchRenderer.js';
import { FamilyRenderer } from '../render/FamilyRenderer.js';
import { AlienRenderer } from '../render/AlienRenderer.js';
import { KIT_STAGES } from '../render/alienModel.js';
import { BeetleRenderer } from '../render/BeetleRenderer.js';
import { MothmanRenderer, FLYING } from '../render/MothmanRenderer.js';
import { MothRenderer } from '../render/MothRenderer.js';
import { PosedFigure } from '../render/PosedFigure.js';
import { eliteSpec, elitePose } from '../render/eliteModel.js';
import { wearElite } from '../render/EliteRenderer.js';
import { bigfootSpec, bigfootPose, buildCocoon } from '../render/bigfootModel.js';
import { miloSpec, miloPose, MILO_LOOKS } from '../render/miloModel.js';
import { ANIMALS, BARN_ANIMALS } from '../render/barnAnimals.js';
import { MibRenderer } from '../render/MibRenderer.js';
import { VehicleRenderer } from '../render/VehicleRenderer.js';
import { HutRenderer } from '../render/HutRenderer.js';
import { buildUte } from '../render/uteModel.js';
import { buildAlienQuad } from '../render/alienQuadModel.js';
import { buildDozer } from '../render/dozerModel.js';
import { buildCrashedPlane } from '../render/crashedPlaneModel.js';
import { weatherFor } from '../render/propKit.js';
import { Rng } from '../core/Rng.js';
import vehicleData from '../data/vehicles.json';
import { ZOMBIE_FRAMES } from '../ai/Zombie.js';
import { hash01 } from '../render/zombieLook.js';
import { buildActor } from '../story/Cutscenes.js';
import { loopTime, wrapAngle } from './viewerOrbit.js';

const TITLES = { mib: 'Men in Black', earl: 'Earl Pruitt' };
const title = (s) => TITLES[s] ?? s.charAt(0).toUpperCase() + s.slice(1);

export const VIEWER_MODELS = [
  {
    id: 'zombie',
    name: 'Zombie',
    note: 'Sprites drawn in code, each coloured in with its own look (#144). Menu / R: new looks.',
    height: (cfg) => cfg.zombies.height,
    // The crowd is seen from further out.
    startDistance: (cfg, variant) => (variant > cfg.zombies.texture.variantOrder.length ? cfg.modelViewer.crowd.distance : null),
    variants: (cfg) => [...cfg.zombies.texture.variantOrder.map(title), 'Army (helmet lost)', `Crowd of ${cfg.modelViewer.crowd.size * cfg.modelViewer.crowd.size}`],
    poses: [
      { id: 'walk', name: 'Walk' },
      { id: 'idle', name: 'Stand' },
      { id: 'attack', name: 'Attack (wind-up and strike)' },
      { id: 'hit', name: 'Hit (flash and stagger)' },
      { id: 'stagger', name: 'Stagger' },
      { id: 'rise', name: 'Rise from the ground' },
      { id: 'dying', name: 'Dying' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: zombieModel,
  },
  {
    id: 'mutant',
    name: 'Mutant',
    note: 'A skinned giant built in code (Session 13; Nov 26: rebuilt after Aaron\'s concept art): one draw call each. The weak spot is the glowing sac on its back.',
    height: (cfg) => cfg.mutant.height,
    variants: null,
    poses: [
      { id: 'walk', name: 'Walk' },
      { id: 'charge', name: 'Charge' },
      { id: 'idle', name: 'Stand' },
      { id: 'attack', name: 'Attack (wind-up and slam)' },
      { id: 'throw', name: 'Bristling, then throwing its prickles' },
      { id: 'hit', name: 'Hit (flash)' },
      { id: 'stagger', name: 'Stagger' },
      { id: 'rise', name: 'Rise from the ground' },
      { id: 'dying', name: 'Dying' },
      { id: 'corpse', name: 'Corpse' },
      { id: 'dormant', name: 'Dormant (the gas station)' },
      { id: 'wake', name: 'Waking (unfolds to full height)' },
    ],
    create: mutantModel,
  },
  {
    id: 'worm',
    name: 'Worm people (what her sigils raise)',
    note: "Dec 26 (Aaron: worms in people's clothing): the clothes are made ahead of time (tools/people/worms.py), the worms drawn by the card (render/wormBody.js). Menu / R: the next one's clothes.",
    height: (cfg) => cfg.wormPeople.height,
    variants: () => ['Trench coat and hat', 'Suit', 'Checked shirt and cap', 'All three'],
    poses: [
      { id: 'walk', name: 'Walk' },
      { id: 'idle', name: 'Stand' },
      { id: 'attack', name: 'Attack (wind-up and strike)' },
      { id: 'stagger', name: 'Stagger' },
      { id: 'rise', name: 'Rise from the ground' },
      { id: 'dying', name: 'Shot: the clothes drop, the worms go to ground' },
      { id: 'corpse', name: 'The clothes left' },
    ],
    create: wormModel,
  },
  {
    id: 'witch',
    name: 'The witch',
    note: 'A silhouette, in twisted wood (Dec 26: made ahead of time, tools/people/witch.py; docs/WITCH_PLAN.md): a thin line of light on her edges, her face lit only by her eyes. Her strips stream behind her (render/witchStrips.js).',
    height: (cfg) => cfg.witch.look.height,
    variants: null,
    poses: [
      { id: 'still', name: 'Hovering still' },
      { id: 'glide', name: 'Gliding' },
      { id: 'flee', name: 'Fleeing' },
      { id: 'plant', name: 'Planting (contorted, the ritual)' },
      { id: 'ready', name: 'Facing you, claws out' },
      { id: 'hex', name: 'Throwing a hex' },
      { id: 'swipe', name: 'Swipe' },
      { id: 'summon', name: 'Summoning' },
      { id: 'flinch', name: 'Hit (flinch)' },
      { id: 'rising', name: 'Rising from the wreck' },
      { id: 'dying', name: 'Dying (writhing, then bursting apart)' },
    ],
    create: witchModel,
  },
  {
    id: 'family',
    name: 'The family',
    note: 'Built in code (Session 13, #148): one draw call each. Their heads turn to look at you.',
    height: () => 1.7,
    variants: () => ['Ellen', 'Wyatt', 'Junie', 'All three'],
    poses: [
      { id: 'stand', name: 'Stand (their own idle; they look at you)' },
      { id: 'talk', name: 'Talking' },
      { id: 'walk', name: 'Walk (cutscenes)' },
      { id: 'kneel', name: 'Kneel (cutscenes)' },
      { id: 'down', name: 'Down (cutscenes)' },
    ],
    create: familyModel,
  },
  {
    id: 'grey',
    name: 'Grey alien',
    note: 'The crashed plane\'s survivor and every Martian\'s body, made again on Dec 23 to Aaron\'s concept art. Y: what they wear (the last is the Car Armory\'s Sheriff). One draw call. Faint and cold in the heat scope.',
    height: (cfg) => cfg.aliens.grey.height,
    variants: () => KIT_STAGES.map((k) => k.name), // the cowboy drift
    poses: [
      { id: 'idle', name: 'Idle (head tilting, curious)' },
      { id: 'examine', name: 'Examining (the wreck)' },
      { id: 'sneak', name: 'Sneaking' },
      { id: 'walk', name: 'Walk' },
      { id: 'ambush', name: 'Ambush (springs up)' },
      { id: 'aim', name: 'Aiming the shotgun' },
      { id: 'fire', name: 'Firing' },
      { id: 'hit', name: 'Hit (flash and flinch)' },
      { id: 'dying', name: 'Dying' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: greyModel,
  },
  {
    id: 'elite',
    name: 'The Marshal (the armoured elite)',
    note: 'The mothership\'s last guard, made again on Dec 23. Y: its shield up (the seams lit) or down (dark). One draw call.',
    height: (cfg) => cfg.mothership.elite.height,
    variants: () => ['Shield up', 'Shield down'],
    poses: [
      { id: 'idle', name: 'Stand' },
      { id: 'go', name: 'Running' },
      { id: 'crouch', name: 'Down behind something' },
      { id: 'aim', name: 'Aiming the carbine' },
      { id: 'burst', name: 'The burst' },
      { id: 'wind', name: 'Winding up to flit' },
      { id: 'flit', name: 'Flit' },
      { id: 'open', name: 'Skidding out of it, open' },
      { id: 'stagger', name: 'Staggered' },
      { id: 'drop', name: 'Dropping in' },
      { id: 'land', name: 'Landed' },
      { id: 'rise', name: 'Rising' },
      { id: 'dying', name: 'Dying on its feet' },
      { id: 'fall', name: 'Falling' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: eliteModel,
  },
  {
    id: 'beetle',
    name: 'Giant beetle',
    note: "The Mothman's brood (Session 13): one draw call. Its weak spot is the glowing membrane between its mandibles.",
    height: () => 0.7,
    startDistance: () => 3,
    variants: null,
    poses: [
      { id: 'idle', name: 'Idle' },
      { id: 'walk', name: 'Walk (three legs at a time)' },
      { id: 'charge', name: 'Charge' },
      { id: 'attack', name: 'Attack (rears, lunges, snaps)' },
      { id: 'threat', name: 'Threat (wing cases flared)' },
      { id: 'hit', name: 'Hit in the face (flash, flinch)' },
      { id: 'emerge', name: 'Emerging (a crate, the ground)' },
      { id: 'dying', name: 'Dying (flips over)' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: beetleModel,
  },
  {
    id: 'mothman',
    name: 'The Mothman',
    note: 'Session 24: one draw call, no lights. The eyes glow through the fog. His head turns to watch you. AI: Session 25 on (the flyer spike wears him).',
    height: (cfg) => cfg.mothman.height,
    startDistance: (cfg) => cfg.modelViewer.mothman.distance,
    variants: null,
    poses: [
      { id: 'stand', name: 'Standing (wings closed, watching you)' },
      { id: 'mantle', name: 'Mantling (wings wide, the screech)' },
      { id: 'perch', name: 'Landed (crouched)' },
      { id: 'cling', name: 'Clinging (to a wall or trunk, looking back)' },
      { id: 'glide', name: 'Gliding (circling)' },
      { id: 'fly', name: 'Flying' },
      { id: 'dive', name: 'Diving' },
      { id: 'strike', name: 'Strike (the dive lands)' },
      { id: 'hit', name: 'Hit (flash and flinch)' },
      { id: 'wounded', name: 'Wounded (the cave)' },
      { id: 'dying', name: 'Dying' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: mothmanModel,
  },
  {
    id: 'moth',
    name: 'Giant moth',
    note: "Session 24: the Mothman's kin, dog sized, in swarms. The whole swarm is one draw call. Y: one, or a swarm. Behaviour: still to design.",
    height: (cfg) => cfg.modelViewer.moths.height * 1.6,
    startDistance: (cfg, variant) => (variant === 1 ? cfg.modelViewer.moths.swarmDistance : cfg.modelViewer.moths.distance),
    variants: (cfg) => ['One', `A swarm of ${cfg.modelViewer.moths.swarm}`],
    poses: [
      { id: 'fly', name: 'Flying' },
      { id: 'hover', name: 'Hovering (nose up)' },
      { id: 'dart', name: 'Darting (the lunge)' },
      { id: 'rest', name: 'Settled (wings folded)' },
      { id: 'hit', name: 'Hit (flash, knocked askew)' },
      { id: 'dying', name: 'Dying (falls)' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: mothModel,
  },
  {
    id: 'bigfoot',
    name: 'Bigfoot',
    note: 'Session 24: friendly, he can\'t be harmed. One draw call (the cocoon is its own). He wears what he\'s made: beads, a woven band. His cave is M12.',
    height: (cfg) => cfg.bigfoot.height,
    startDistance: (cfg) => cfg.modelViewer.bigfoot.distance,
    variants: null,
    poses: [
      { id: 'stand', name: 'Standing (he looks at you)' },
      { id: 'bound', name: 'In the cocoon (as Tom finds him)' },
      { id: 'slump', name: 'Cut free (on his hands and knees)' },
      { id: 'kneel', name: 'Kneeling (getting his breath)' },
      { id: 'walk', name: 'Walking' },
      { id: 'give', name: 'Giving the Blessing (both hands held out)' },
      { id: 'thanks', name: 'Thanks (a hand to his chest)' },
      { id: 'sit', name: 'Sitting, working at something (at home)' },
    ],
    create: bigfootModel,
  },
  {
    id: 'milo',
    name: 'Milo',
    note: "Session 24: the knife thrower from The Lone Clown (Nov 26: the clown as Aaron's concept art has him). Y: the clown, or the man the morning after. One draw call. He can't be hurt. His barn: Session 28.",
    height: (cfg) => cfg.milo.height,
    startDistance: (cfg) => cfg.modelViewer.milo.distance,
    variants: () => ['The clown', 'The man (the morning after)'],
    poses: [
      { id: 'idle', name: 'At rest (the clown: bouncing; the man: standing with his mug)' },
      { id: 'dance', name: 'Dancing (the clown)' },
      { id: 'bow', name: 'A bow' },
      { id: 'beckon', name: 'Beckoning you in' },
      { id: 'throw', name: 'Throwing a knife' },
      { id: 'push', name: 'The car gates (one hand)' },
      { id: 'indignant', name: '"I was in character!"' },
      { id: 'offer', name: 'Offering the mug (the man)' },
      { id: 'walk', name: 'Walking' },
    ],
    create: miloModel,
  },
  ...BARN_ANIMALS.map((kind) => ({
    id: kind,
    name: `Milo's ${kind}`,
    note: "Session 24: one of the animals in Milo's barn. One draw call. Harmless. It watches you.",
    height: () => ANIMALS[kind].height,
    startDistance: () => ANIMALS[kind].height * 1.6 + 2,
    variants: null,
    poses: ANIMALS[kind].states,
    create: (ctx) => animalModel(ctx, kind),
  })),
  {
    id: 'mib',
    name: 'Man in Black',
    note: 'Dec 22: made ahead of time (tools/people/agents.py), three of them (Y). In the cutscenes, and armed at the Car Armory.',
    height: (cfg) => cfg.people.mib.height,
    variants: () => ['Square-jawed', 'Gaunt', 'Older, going grey'],
    poses: [
      { id: 'stand', name: 'Stand (hands clasped; looks at you)' },
      { id: 'walk', name: 'Walk' },
      { id: 'kneel', name: 'Kneel' },
      { id: 'down', name: 'Down' },
    ],
    create: (ctx) => personModel(ctx, ctx.cfg.mibAgents.men),
  },
  {
    id: 'agent',
    name: 'Man in Black, armed',
    note: 'Session 13: the first of them, with his weapon (Y). Two draw calls; the arms reach for the weapon wherever it is held. AI: M11.',
    height: (cfg) => cfg.people.mib.height,
    variants: () => ['Pistol', 'SMG', 'Sniper rifle'],
    poses: [
      { id: 'idle', name: 'Unaware, standing his post' },
      { id: 'patrol', name: 'Unaware, patrolling' },
      { id: 'alert', name: 'Alert (at the ready)' },
      { id: 'walk', name: 'Advancing (at the ready)' },
      { id: 'run', name: 'Running' },
      { id: 'aim', name: 'Aiming' },
      { id: 'fire', name: 'Firing' },
      { id: 'cover', name: 'Crouched at cover' },
      { id: 'coverAim', name: 'Aiming over cover' },
      { id: 'coverFire', name: 'Firing over cover' },
      { id: 'hit', name: 'Hit (flash and flinch)' },
      { id: 'dying', name: 'Dying' },
      { id: 'corpse', name: 'Corpse' },
    ],
    create: agentModel,
  },
  {
    id: 'vehicle',
    name: 'Vehicles',
    note: 'Session 13 (#145): the real models replace the boxes type by type. New look (R) re-rolls the paint and the flat tyre.',
    height: () => 1.0,
    startDistance: () => 7,
    variants: () => Object.values(vehicleData.types).map((t) => title(t.name)),
    poses: [
      { id: 'shut', name: 'Shut' },
      { id: 'searched', name: 'Searched (doors and boot open a crack)' },
      { id: 'bonnet', name: 'Bonnet up, the battery in' },
      { id: 'wide', name: 'Everything wide open (to check the hinges)' },
      { id: 'alarm', name: 'Alarm (lamps flashing)' },
    ],
    create: vehicleModel,
  },
  {
    id: 'hut',
    name: "The witch's hut",
    note: "Session 13 (#146): a taken settler's cabin. Come within the rocking range and the porch's chair rocks by itself.",
    height: () => 2.2,
    startDistance: () => 12,
    variants: () => ['Intact', 'Destroyed (burning)'],
    poses: [{ id: 'still', name: 'As it stands' }],
    create: hutModel,
  },
  {
    id: 'ute',
    name: 'Ute with a turret (experimental)',
    note: 'A right-hand-drive farm ute, bull bar and snorkel, a heavy machine gun behind a shield in the tray. Drive it from the debug menu: Experimental vehicles.',
    height: () => 1.6,
    startDistance: () => 9,
    poses: [
      { id: 'parked', name: 'Parked' },
      { id: 'driving', name: 'Driving (wheels rolling, steering, on its springs)' },
      { id: 'firing', name: 'The gun firing (traversing, the barrel heating)' },
      { id: 'lights', name: 'Lights: headlamps, driving lights, brake, reverse' },
    ],
    create: uteModel,
  },
  {
    id: 'alienQuad',
    name: 'Alien quad (experimental)',
    note: "The quad as the greys rebuilt it: neon veins, glowing hubs, twin plasma emitters, a boost. Ride it from the debug menu: Experimental vehicles.",
    height: () => 1.1,
    startDistance: () => 4.2,
    poses: [
      { id: 'parked', name: 'Parked (the neon idling)' },
      { id: 'riding', name: 'Ridden (wheels rolling, the holo ring on)' },
      { id: 'boost', name: 'Boosting (flame, the neon blazing)' },
      { id: 'charge', name: 'Charging an orb (the cores swelling)' },
    ],
    create: alienQuadModel,
  },
  {
    id: 'dozer',
    name: 'Forestry dozer (experimental)',
    note: "Earl's old crawler dozer: tracks round an idler and a sprocket, a semi-U blade on push arms and rams, a ROPS cage, a winch. Drive it from the debug menu: Experimental vehicles.",
    height: () => 2.0,
    startDistance: () => 9,
    poses: [
      { id: 'parked', name: 'Parked (the blade carried)' },
      { id: 'driving', name: 'Driving (the tracks running)' },
      { id: 'pivot', name: 'Pivoting (the tracks running opposite ways)' },
      { id: 'blade', name: 'The blade: up and down through its range' },
      { id: 'lights', name: 'Work lights' },
    ],
    create: dozerModel,
  },
  {
    id: 'crashedPlane',
    name: "The crashed plane's set",
    note: 'Session 24: one draw call, no lights. In the world too: debug menu, Teleport, next story place. The encounter is Session 25.',
    height: (cfg) => cfg.modelViewer.crashedPlane.height / cfg.modelViewer.start.heightScale,
    startDistance: (cfg) => cfg.modelViewer.crashedPlane.distance,
    variants: null,
    poses: [{ id: 'still', name: 'As Tom finds it' }],
    create: crashedPlaneModel,
  },
  {
    id: 'standIns',
    name: 'Cutscene stand-ins',
    note: 'The old box figures (M8). Cutscenes now use the real models; only the camper is still a box.',
    height: (cfg, variant) => Object.values(cfg.cutscenes.figures)[variant]?.height ?? 1.8,
    variants: (cfg) => Object.keys(cfg.cutscenes.figures).map(title),
    poses: [
      { id: 'stand', name: 'Stand' },
      { id: 'kneel', name: 'Kneel' },
      { id: 'down', name: 'Down (fallen)' },
    ],
    create: standInModel,
  },
];

// The variant names for an entry (it may have none: []).
export function variantNames(entry, cfg) {
  return entry.variants ? entry.variants(cfg) : [];
}

// ---- the zombie: its own copy of the billboard renderer ------------------------------------------

// One zombie of each variant, or a crowd (config.modelViewer.crowd) of
// mixed looks to judge the variety by. Every look is re-rolled with
// "new look" (the viewer's reroll).
function zombieModel(ctx) {
  const zc = ctx.cfg.zombies;
  const vc = ctx.cfg.modelViewer;
  const crowd = vc.crowd;
  const order = zc.texture.variantOrder;
  const renderer = new ZombieRenderer(zc);
  renderer.init(ctx.scene, crowd.size * crowd.size);
  const F = ZOMBIE_FRAMES;
  const zombies = Array.from({ length: crowd.size * crowd.size }, (_, i) => ({ active: true, kind: 'zombie', tier: 'active', x: 0, y: 0, z: 0, sink: 0, frame: 0, facing: 0, flash: 0, lit: 0, variant: 'citizen', lookSeed: i + 1, offset: hash01(i, 1) }));
  let seedBase = 1;
  let walked = 0;
  // A crowd member's variant, by the crowd's mix.
  const crowdVariant = (i) => {
    let u = hash01(seedBase + i, 2);
    for (const v of order) {
      u -= crowd.mix[v] ?? 0;
      if (u < 0) return v;
    }
    return order[0];
  };
  return {
    objects: [renderer.mesh],
    renderer, // for debugging its uniforms
    update(dt, s) {
      const isCrowd = s.variant > order.length;
      const helmetLost = s.variant === order.length; // the army, bare-headed
      const shown = isCrowd ? zombies : zombies.slice(0, 1);
      walked += dt * vc.zombieWalkSpeed;
      const half = (crowd.size - 1) / 2;
      const cos = Math.cos(s.facing);
      const sin = Math.sin(s.facing);
      shown.forEach((z, i) => {
        // A grid round the spot, turned with the model's facing.
        const gx = isCrowd ? ((i % crowd.size) - half) * crowd.spacing : 0;
        const gz = isCrowd ? (Math.floor(i / crowd.size) - half) * crowd.spacing : 0;
        z.x = s.x + gx * cos + gz * sin;
        z.z = s.z - gx * sin + gz * cos;
        z.y = s.y;
        z.facing = s.facing + (isCrowd ? (z.offset - 0.5) * crowd.turn : 0);
        z.variant = isCrowd ? crowdVariant(i) : helmetLost ? 'army' : order[s.variant];
        z.helmetOff = helmetLost;
        z.lookSeed = seedBase + i;
        poseZombie(z, s.pose, s.poseTime + (isCrowd ? z.offset * 2 : 0), walked + (isCrowd ? z.offset : 0), zc, vc, F);
      });
      renderer.update(shown, s.camera.position, Infinity);
    },
    reroll() {
      seedBase += zombies.length;
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// One zombie's frame and sink for a pose, t seconds in, `walked` metres along.
function poseZombie(z, pose, t, walked, zc, vc, F) {
  z.sink = 0;
  z.flash = 0;
  switch (pose) {
    case 'walk':
      z.frame = F.walk[Math.floor(walked * zc.walkFrameRate * F.walk.length) % F.walk.length];
      break;
    case 'attack': {
      const k = loopTime(t, zc.attackWindup + zc.attackRecover);
      z.frame = k < zc.attackWindup ? F.attackWindup : F.attackStrike;
      break;
    }
    case 'hit': {
      const k = loopTime(t, vc.hitLoopSeconds);
      z.flash = Math.max(0, zc.hitFlashSeconds - k);
      z.frame = k < vc.staggerSeconds ? F.stagger : F.walk[0];
      break;
    }
    case 'stagger':
      z.frame = F.stagger;
      break;
    case 'rise': {
      const k = loopTime(t, zc.riseSeconds + vc.holdSeconds);
      z.sink = Math.max(0, 1 - k / zc.riseSeconds);
      z.frame = F.walk[0];
      break;
    }
    case 'dying': {
      const k = loopTime(t, zc.deathSeconds + vc.holdSeconds);
      z.frame = F.dying[Math.min(F.dying.length - 1, Math.floor((k / zc.deathSeconds) * F.dying.length))];
      break;
    }
    case 'corpse':
      z.frame = F.corpse;
      break;
    default:
      z.frame = F.walk[0];
      break;
  }
}

// ---- the mutant: its own copy of the instanced renderer ---------------------------------------

function wormModel(ctx) {
  const zc = ctx.cfg.zombies;
  const vc = ctx.cfg.modelViewer;
  const renderer = new WormRenderer(ctx.cfg.wormPeople);
  const group = new THREE.Group();
  ctx.scene.add(group);
  renderer.init(group);
  const all = [0, 1, 2].map((i) => ({ active: true, worm: true, kind: 'zombie', tier: 'active', lookSeed: i, life: i + 1, walked: i * 0.4, sink: 0, timer: 0, struck: false, attackWindup: zc.attackWindup }));
  let last = 0;
  return {
    objects: [group],
    update(dt, s) {
      const t = s.poseTime;
      const loop = zc.deathSeconds + 5 + vc.holdSeconds;
      if (s.pose === 'dying' && Math.floor(t / loop) !== last) for (const z of all) z.life += 3; // (again)
      last = Math.floor(t / loop);
      const three = s.variant === 3;
      all.forEach((z, i) => {
        const side = three ? (i - 1) * 1.1 : 0;
        Object.assign(z, { active: three || i === (s.variant ?? 0), state: 'walk', x: s.x + Math.cos(s.facing) * side, y: s.y, z: s.z - Math.sin(s.facing) * side, facing: s.facing, sink: 0, timer: 0, struck: false });
        if (s.pose === 'walk') z.walked += dt * vc.zombieWalkSpeed;
        else if (s.pose === 'attack') {
          z.state = 'attack';
          z.timer = loopTime(t, zc.attackWindup + zc.attackRecover);
          z.struck = z.timer >= zc.attackWindup;
        } else if (s.pose === 'stagger') Object.assign(z, { state: 'stagger', timer: Math.max(0, 0.6 - loopTime(t, 1.4)) });
        else if (s.pose === 'rise') Object.assign(z, { state: 'rise', sink: 1 - Math.min(1, loopTime(t, zc.riseSeconds + vc.holdSeconds) / zc.riseSeconds) });
        else if (s.pose === 'corpse') z.state = 'corpse';
        else if (s.pose === 'dying') Object.assign(z, loopTime(t, loop) < zc.deathSeconds ? { state: 'dying', timer: loopTime(t, loop) } : { state: 'corpse' });
      });
      renderer.update(all, dt, s);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose() {
      renderer.dispose();
      group.removeFromParent();
    },
  };
}

function mutantModel(ctx) {
  const mc = ctx.cfg.mutant;
  const zc = ctx.cfg.zombies;
  const vc = ctx.cfg.modelViewer;
  const renderer = new MutantRenderer(mc, zc);
  renderer.init(ctx.scene);
  const z = { active: true, kind: 'mutant', tier: 'active', state: 'walk', x: 0, y: 0, z: 0, facing: 0, walked: 0, charging: false, struck: false, timer: 0, attackWindup: mc.attackWindup, sink: 0, height: mc.height, flash: 0, life: 1, prickles: { grown: 1, snapped: 0, hitAt: null } };
  return {
    objects: [...renderer.meshes, renderer.prickles.mesh],
    update(dt, s) {
      Object.assign(z, { x: s.x, y: s.y, z: s.z, facing: s.facing, sink: 0, flash: 0, charging: false, struck: false, timer: 0, move: null });
      z.prickles.grown = 1;
      const t = s.poseTime;
      switch (s.pose) {
        case 'walk':
        case 'charge':
          z.state = 'walk';
          z.charging = s.pose === 'charge';
          z.walked += dt * vc.zombieWalkSpeed * (z.charging ? 2 : 1);
          break;
        case 'attack':
          z.state = 'attack';
          z.timer = loopTime(t, mc.attackWindup + mc.attackRecover);
          z.struck = z.timer >= mc.attackWindup;
          break;
        case 'throw': {
          const th = mc.moves.throw;
          const at = loopTime(t, th.windup + th.follow + th.recover + vc.holdSeconds);
          const phase = at < th.windup ? 'windup' : at < th.windup + th.follow ? 'strike' : 'recover';
          z.state = 'move';
          z.move = { kind: 'throw', phase, t: at - (phase === 'windup' ? 0 : phase === 'strike' ? th.windup : th.windup + th.follow), windup: th.windup };
          z.prickles.grown = phase === 'windup' ? 1 : 0;
          break;
        }
        case 'hit':
          z.state = 'idle';
          z.flash = Math.max(0, zc.hitFlashSeconds - loopTime(t, vc.hitLoopSeconds));
          break;
        case 'stagger':
          z.state = 'stagger';
          break;
        case 'dormant':
          z.state = 'dormant';
          break;
        case 'wake':
          z.state = 'wake';
          z.timer = Math.min(mc.look.wakeSeconds, loopTime(t, mc.look.wakeSeconds + vc.holdSeconds * 2));
          break;
        case 'rise': {
          const k = loopTime(t, zc.riseSeconds + vc.holdSeconds);
          z.state = 'rise';
          z.sink = Math.max(0, 1 - k / zc.riseSeconds);
          break;
        }
        case 'dying':
          z.state = 'dying';
          z.timer = Math.min(zc.deathSeconds, loopTime(t, zc.deathSeconds + vc.holdSeconds));
          break;
        case 'corpse':
          z.state = 'corpse';
          break;
        default:
          z.state = 'idle';
          break;
      }
      renderer.update([z], dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- the witch: her own copy of the jointed figure ---------------------------------------------

function witchModel(ctx) {
  const wc = ctx.cfg.witch;
  const vc = ctx.cfg.modelViewer;
  // The same fork as the witch's, so she's built the same.
  const renderer = new WitchRenderer(wc.look, ctx.rng.fork('witch').fork('witch-look'));
  renderer.init(ctx.scene);
  const w = { x: 0, y: 0, z: 0, facing: 0, state: 'roaming', tier: 'near', moved: 0, action: null, actionProgress: 0, struck: false, flinch: 0, wc, deathTimer: 0, spot: null, plantProgress: 0, riseProgress: 1 };
  let thermal = null;
  let lastDeath = 0;
  return {
    objects: [renderer.root],
    update(dt, s) {
      Object.assign(w, { x: s.x, y: s.y, z: s.z, facing: s.facing, moved: 0, action: null, actionProgress: 0, struck: false, flinch: 0, riseProgress: 1 });
      const t = s.poseTime;
      switch (s.pose) {
        case 'glide':
          w.state = 'roaming';
          w.moved = wc.look.glide.fullSpeed * vc.witchGlideShare * dt;
          break;
        case 'flee':
          w.state = 'fleeing';
          break;
        case 'plant':
          w.state = 'planting';
          w.plantProgress = loopTime(t, vc.witch.plantSeconds) / vc.witch.plantSeconds;
          break;
        case 'ready':
          w.state = 'attacking';
          break;
        case 'hex':
          w.state = 'attacking';
          w.action = 'hex';
          w.actionProgress = loopTime(t, vc.witch.hexSeconds) / vc.witch.hexSeconds;
          break;
        case 'swipe': {
          const up = vc.witch.swipeUpSeconds;
          const k = loopTime(t, up + vc.witch.swipeDownSeconds);
          w.state = 'attacking';
          w.action = 'swipe';
          w.struck = k >= up;
          w.actionProgress = w.struck ? (k - up) / vc.witch.swipeDownSeconds : k / up;
          break;
        }
        case 'summon':
          w.state = 'attacking';
          w.action = 'summon';
          w.actionProgress = loopTime(t, vc.witch.summonSeconds) / vc.witch.summonSeconds;
          break;
        case 'flinch':
          w.state = 'attacking';
          w.flinch = Math.max(0, wc.flinchSeconds - loopTime(t, vc.hitLoopSeconds));
          break;
        case 'rising':
          w.state = 'rising';
          w.riseProgress = Math.min(1, loopTime(t, vc.witch.riseSeconds + vc.holdSeconds) / vc.witch.riseSeconds);
          break;
        case 'dying': {
          w.state = 'dead';
          w.deathTimer = loopTime(t, wc.deathSeconds + vc.holdSeconds);
          // Each time round, the burst starts again.
          if (w.deathTimer < lastDeath) {
            renderer.burstAge = -1;
            renderer.shards.count = 0;
          }
          lastDeath = w.deathTimer;
          break;
        }
        default:
          w.state = 'roaming';
          break;
      }
      renderer.update(w, dt, s.camera.position, Infinity);
      // Through the heat scope her glow fades up close, as in the game.
      if (thermal) {
        const p = s.camera.position;
        const d = Math.hypot(w.x - p.x, w.z - p.z);
        const k = Math.max(0, Math.min(1, (d - thermal.nearMetres) / (thermal.farMetres - thermal.nearMetres)));
        renderer.setThermal(true, thermal.witchNearGlow + (1 - thermal.witchNearGlow) * k * k * (3 - 2 * k));
      }
    },
    setThermal(on, t) {
      thermal = on ? t : null;
      if (!on) renderer.setThermal(false);
    },
    dispose: () => renderer.dispose(),
  };
}

// ---- the family: their own copy of the family's figures ------------------------------------

function familyModel(ctx) {
  const group = new THREE.Group();
  ctx.scene.add(group);
  const renderer = new FamilyRenderer(ctx.cfg.family, ctx.cfg.story.family);
  renderer.init(group, ctx.cfg.story.family.map(() => ({ x: 0, z: 0 })), 0, 0);
  const figures = renderer.meshes;
  return {
    objects: [group],
    update(dt, s) {
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.facing;
      const all = s.variant >= figures.length;
      const gap = ctx.cfg.modelViewer.familyGap;
      const pose = s.pose === 'talk' ? 'stand' : s.pose;
      figures.forEach((f, i) => {
        f.visible = all || i === s.variant;
        f.position.x = all ? (i - 1) * gap : 0;
        renderer.setPose(i, pose);
        renderer.setTalking(i, s.pose === 'talk');
        // Their facing, for turning their heads: the group's.
        renderer.people[i].facing = s.facing;
      });
      renderer.update(dt, s.camera.position);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => {
      renderer.dispose();
      group.removeFromParent();
    },
  };
}

// ---- the grey alien: its own renderer ---------------------------------------------------------------

function greyModel(ctx) {
  const gc = ctx.cfg.aliens.grey;
  const vc = ctx.cfg.modelViewer;
  const renderer = new AlienRenderer(gc);
  renderer.init(ctx.scene, 1);
  const a = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, flash: 0 };
  return {
    objects: renderer.meshes,
    update(dt, s) {
      Object.assign(a, { x: s.x, y: s.y, z: s.z, facing: s.facing, flash: 0, state: s.pose, timer: s.poseTime, stage: s.variant });
      const t = s.poseTime;
      switch (s.pose) {
        case 'walk':
        case 'sneak':
          a.walked += dt * vc.zombieWalkSpeed;
          break;
        case 'ambush':
          a.timer = loopTime(t, gc.ambushSeconds + vc.holdSeconds);
          break;
        case 'fire':
          a.timer = loopTime(t, 0.9); // a shot every 0.9 s
          break;
        case 'hit': {
          const k = loopTime(t, vc.hitLoopSeconds);
          a.flash = Math.max(0, gc.hitFlashSeconds - k);
          a.state = k < vc.staggerSeconds ? 'flinch' : 'idle';
          break;
        }
        case 'dying':
          a.timer = Math.min(gc.deathSeconds, loopTime(t, gc.deathSeconds + vc.holdSeconds));
          break;
        default:
          break;
      }
      renderer.update([a], dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- the elite: the shared posed figure, in its sculpted body ----------------------------------------

function eliteModel(ctx) {
  const ec = ctx.cfg.mothership.elite;
  const vc = ctx.cfg.modelViewer;
  const figure = new PosedFigure({ spec: eliteSpec(ec), pose: elitePose, albedo: ec.albedo, poseRate: 14 });
  figure.init(ctx.scene);
  const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, kick: 0, wind: ec.run.wind };
  let worn = null;
  return {
    objects: [figure.mesh],
    update(dt, s) {
      worn ??= wearElite(figure, ec);
      figure.uniforms.uGlow.value = s.variant ? 0.1 : 1.2;
      Object.assign(m, { x: s.x, y: s.y, z: s.z, facing: s.facing, state: s.pose, timer: s.poseTime, kick: 0 });
      if (s.pose === 'go') m.walked += dt * ec.speed;
      if (s.pose === 'burst') m.kick = Math.max(0, 1 - loopTime(s.poseTime, 0.4) * 7);
      if (['wind', 'open', 'stagger', 'rise', 'dying', 'fall'].includes(s.pose)) m.timer = loopTime(s.poseTime, 2 + vc.holdSeconds);
      figure.update(m, dt);
    },
    setThermal: (on, t) => figure.setThermal(on, t),
    dispose: () => figure.dispose(),
  };
}

// ---- the giant beetle: its own renderer --------------------------------------------------------------

function beetleModel(ctx) {
  const bc = ctx.cfg.beetles.giant;
  const vc = ctx.cfg.modelViewer;
  const renderer = new BeetleRenderer(bc);
  renderer.init(ctx.scene, 1);
  const b = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, flash: 0, sink: 0 };
  return {
    objects: renderer.meshes,
    update(dt, s) {
      Object.assign(b, { x: s.x, y: s.y, z: s.z, facing: s.facing, flash: 0, sink: 0, state: s.pose, timer: s.poseTime });
      const t = s.poseTime;
      switch (s.pose) {
        case 'walk':
        case 'charge':
          b.walked += dt * vc.zombieWalkSpeed * (s.pose === 'charge' ? 2.5 : 1);
          break;
        case 'attack':
          b.timer = loopTime(t, bc.attackWindup + bc.strikeSeconds + vc.holdSeconds);
          break;
        case 'hit': {
          const k = loopTime(t, vc.hitLoopSeconds);
          b.flash = Math.max(0, bc.hitFlashSeconds - k);
          b.state = k < vc.staggerSeconds ? 'flinch' : 'idle';
          break;
        }
        case 'emerge': {
          const k = loopTime(t, 2 + vc.holdSeconds);
          b.sink = Math.max(0, 1 - k / 2);
          if (b.sink === 0) b.state = 'idle';
          break;
        }
        case 'dying':
          b.timer = Math.min(bc.deathSeconds, loopTime(t, bc.deathSeconds + vc.holdSeconds));
          break;
        default:
          break;
      }
      renderer.update([b], dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- Bigfoot, and his cocoon ----------------------------------------------------------------------

function bigfootModel(ctx) {
  const bc = ctx.cfg.bigfoot;
  const vb = ctx.cfg.modelViewer.bigfoot;
  const figure = new PosedFigure({ spec: bigfootSpec(bc), pose: bigfootPose, albedo: bc.albedo, poseRate: bc.poseRate, thermalGlow: bc.thermalGlow });
  figure.init(ctx.scene);
  const cocoons = [buildCocoon(bc.cocoon, 0), buildCocoon(bc.cocoon, 1)];
  for (const c of cocoons) ctx.scene.add(c.group);
  const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'stand', timer: 0, walked: 0, look: 0 };
  let last = null;
  return {
    objects: [figure.mesh, ...cocoons.map((c) => c.group)],
    update(dt, s) {
      Object.assign(m, { x: s.x, y: s.y, z: s.z, facing: s.facing, state: s.pose, timer: s.poseTime, look: 0 });
      if (s.camera) m.look = wrapAngle(Math.atan2(s.camera.position.x - s.x, s.camera.position.z - s.z) - s.facing);
      if (s.pose === 'walk') m.walked += dt * vb.walkSpeed;
      const fx = Math.sin(s.facing);
      const fz = Math.cos(s.facing);
      // The cocoon: sealed round him, or cut open behind him.
      cocoons[0].group.visible = s.pose === 'bound';
      cocoons[1].group.visible = s.pose === 'slump';
      for (const c of cocoons) {
        c.group.position.set(s.x - fx * vb.cocoonBack, s.y, s.z - fz * vb.cocoonBack);
        c.group.rotation.y = s.facing;
      }
      if (s.pose === 'slump') {
        m.x += fx * vb.slumpAhead;
        m.z += fz * vb.slumpAhead;
      }
      figure.update(m, dt, last !== null && last !== s.pose && (s.pose === 'bound' || last === 'bound'));
      last = s.pose;
    },
    setThermal: (on, t) => figure.setThermal(on, t),
    dispose() {
      figure.dispose();
      for (const c of cocoons) c.dispose();
    },
  };
}

// ---- Milo, and his animals --------------------------------------------------------------------------

function lookAt(s) {
  return s.camera ? wrapAngle(Math.atan2(s.camera.position.x - s.x, s.camera.position.z - s.z) - s.facing) : 0;
}

function miloModel(ctx) {
  const mc = ctx.cfg.milo;
  const vm = ctx.cfg.modelViewer.milo;
  const figures = MILO_LOOKS.map((look) => {
    const f = new PosedFigure({ spec: miloSpec(mc, look), pose: miloPose, albedo: mc.albedo, poseRate: mc.poseRate });
    f.init(ctx.scene);
    return f;
  });
  const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, look: 0 };
  return {
    objects: figures.map((f) => f.mesh),
    update(dt, s) {
      const man = s.variant === 1;
      Object.assign(m, { x: s.x, y: s.y, z: s.z, facing: s.facing, state: s.pose, timer: s.poseTime, look: lookAt(s) });
      if (s.pose === 'idle' && man) m.state = 'stand';
      if (s.pose === 'walk') m.walked += dt * vm.walkSpeed;
      if (s.pose === 'throw') m.timer = loopTime(s.poseTime, mc.throwSeconds + ctx.cfg.modelViewer.holdSeconds);
      if (s.pose === 'bow') m.timer = Math.min(loopTime(s.poseTime, vm.bowSeconds * 2), vm.bowSeconds * 2 - loopTime(s.poseTime, vm.bowSeconds * 2));
      figures.forEach((f, i) => f.update({ ...m, active: i === s.variant }, dt));
    },
    setThermal: (on, t) => figures.forEach((f) => f.setThermal(on, t)),
    dispose: () => figures.forEach((f) => f.dispose()),
  };
}

function animalModel(ctx, kind) {
  const ac = ctx.cfg.barnAnimals;
  const figure = new PosedFigure({ spec: ANIMALS[kind].spec(ac[kind]), pose: ANIMALS[kind].pose, albedo: ac.albedo, poseRate: ac.poseRate });
  figure.init(ctx.scene);
  const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'stand', timer: 0, walked: 0, look: 0 };
  return {
    objects: [figure.mesh],
    update(dt, s) {
      Object.assign(m, { x: s.x, y: s.y, z: s.z, facing: s.facing, state: s.pose, timer: s.poseTime, look: lookAt(s) });
      if (s.pose === 'walk') m.walked += dt * ctx.cfg.modelViewer.barnAnimals.walkSpeed;
      figure.update(m, dt);
    },
    setThermal: (on, t) => figure.setThermal(on, t),
    dispose: () => figure.dispose(),
  };
}

// ---- giant moths: one instanced mesh ----------------------------------------------------------------

function mothModel(ctx) {
  const mc = ctx.cfg.moths.giant;
  const vc = ctx.cfg.modelViewer;
  const vm = vc.moths;
  const renderer = new MothRenderer(mc);
  renderer.init(ctx.scene, vm.swarm);
  const moths = Array.from({ length: vm.swarm }, (_, i) => ({ active: false, x: 0, y: 0, z: 0, facing: 0, pitch: 0, roll: 0, state: 'fly', timer: 0, flash: 0, seed: i }));
  return {
    objects: renderer.meshes,
    update(dt, s) {
      const swarm = s.variant === 1;
      const t = s.poseTime;
      moths.forEach((m, i) => {
        m.active = swarm || i === 0;
        if (!m.active) return;
        Object.assign(m, { x: s.x, y: s.y + vm.height, z: s.z, facing: s.facing, pitch: 0, roll: 0, flash: 0, state: s.pose, timer: t });
        const moving = s.pose === 'fly' || s.pose === 'dart';
        if (swarm) {
          // Milling about: each on its own loop round the middle (or hanging where it is).
          const a = i * 2.399;
          const speed = moving ? (s.pose === 'dart' ? 1.6 : 0.8) : 0;
          const u = a + t * speed * (0.7 + (i % 5) * 0.12) * (i % 2 ? 1 : -1);
          const r = vm.swarmRadius * (0.35 + 0.65 * ((i * 0.618) % 1));
          m.x += Math.cos(u) * r;
          m.z += Math.sin(u) * r * 0.8;
          m.y += Math.sin(u * 1.7 + a) * 0.7 + ((i * 0.37) % 1) * 0.8;
          if (moving) {
            const dir = i % 2 ? 1 : -1;
            m.facing = Math.atan2(-Math.sin(u) * dir, Math.cos(u) * 0.8 * dir);
            m.roll = -0.35 * dir;
          } else {
            m.facing = s.facing + Math.sin(a) * 0.8;
          }
        }
        switch (s.pose) {
          case 'rest':
            // As if on a wall behind it: head up, its back to you.
            m.pitch = -Math.PI / 2;
            m.facing += Math.PI;
            break;
          case 'hit': {
            const k = loopTime(t + i * 0.13, vc.hitLoopSeconds);
            m.flash = Math.max(0, mc.hitFlashSeconds - k);
            m.state = k < vc.staggerSeconds ? 'flinch' : 'hover';
            break;
          }
          case 'dying': {
            const k = Math.min(mc.deathSeconds, loopTime(t + i * 0.11, mc.deathSeconds + vc.holdSeconds));
            m.timer = k;
            m.y = s.y + 0.12 + (m.y - s.y - 0.12) * (1 - (k / mc.deathSeconds) ** 2);
            break;
          }
          case 'corpse':
            m.y = s.y + 0.12;
            break;
          default:
            break;
        }
      });
      renderer.update(moths, dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- the Mothman: his own renderer ---------------------------------------------------------------

function mothmanModel(ctx) {
  const mc = ctx.cfg.mothman;
  const vc = ctx.cfg.modelViewer;
  const renderer = new MothmanRenderer(mc);
  renderer.init(ctx.scene, 1);
  const m = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'stand', timer: 0, flash: 0, look: 0 };
  return {
    objects: renderer.meshes,
    update(dt, s) {
      Object.assign(m, { x: s.x, y: s.y, z: s.z, facing: s.facing, flash: 0, state: s.pose, timer: s.poseTime, look: 0 });
      const t = s.poseTime;
      // His head turns to the camera.
      if (s.camera) m.look = wrapAngle(Math.atan2(s.camera.position.x - s.x, s.camera.position.z - s.z) - s.facing);
      switch (s.pose) {
        case 'cling':
          // Up a wall, his back to you.
          m.y += vc.mothman.clingHeight;
          m.facing += Math.PI;
          break;
        case 'strike': {
          const k = loopTime(t, vc.mothman.diveSeconds + mc.strikeSeconds + vc.holdSeconds);
          m.state = k < vc.mothman.diveSeconds ? 'dive' : 'strike';
          m.timer = k - vc.mothman.diveSeconds;
          break;
        }
        case 'hit': {
          const k = loopTime(t, vc.hitLoopSeconds);
          m.flash = Math.max(0, mc.hitFlashSeconds - k);
          m.state = k < vc.staggerSeconds ? 'flinch' : 'stand';
          break;
        }
        case 'dying':
          m.timer = Math.min(mc.deathSeconds, loopTime(t, mc.deathSeconds + vc.holdSeconds));
          break;
        default:
          break;
      }
      // Flying, he's placed by his middle: hung in the air in front of you.
      if (FLYING.has(m.state)) m.y += vc.mothman.flyHeight;
      renderer.update([m], dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- one person the figure kit builds (a Man in Black) ---------------------------------------

// ids: one of them, or several to pick from (Y).
function personModel(ctx, ids) {
  const group = new THREE.Group();
  ctx.scene.add(group);
  const renderer = new FamilyRenderer({ ...ctx.cfg.family, people: { ...ctx.cfg.family.people, ...ctx.cfg.people } }, [ids].flat());
  renderer.init(group, [{ x: 0, z: 0 }], 0, 0);
  return {
    objects: [group],
    update(dt, s) {
      group.position.set(s.x, s.y, s.z);
      group.rotation.y = s.facing;
      renderer.people.forEach((p, i) => {
        p.mesh.visible = renderer.people.length < 2 || i === (s.variant ?? 0);
        p.facing = s.facing;
        renderer.setPose(i, s.pose);
      });
      renderer.update(dt, s.camera.position);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => {
      renderer.dispose();
      group.removeFromParent();
    },
  };
}

// ---- the Men in Black, armed ------------------------------------------------------------------

const AGENT_WEAPONS = ['pistol', 'smg', 'sniper'];

function agentModel(ctx) {
  const ac = ctx.cfg.mibAgents;
  const vc = ctx.cfg.modelViewer;
  const renderer = new MibRenderer(ac, ctx.cfg.people);
  renderer.init(ctx.scene, 1);
  const a = { active: true, x: 0, y: 0, z: 0, facing: 0, state: 'idle', timer: 0, walked: 0, flash: 0, weapon: 'pistol', aimPitch: 0 };
  return {
    objects: renderer.meshes,
    update(dt, s) {
      Object.assign(a, { x: s.x, y: s.y, z: s.z, facing: s.facing, flash: 0, state: s.pose, timer: s.poseTime, weapon: AGENT_WEAPONS[s.variant] ?? 'pistol', firing: false });
      const t = s.poseTime;
      switch (s.pose) {
        case 'patrol':
        case 'walk':
          a.walked += dt * vc.zombieWalkSpeed;
          break;
        case 'run':
          a.walked += dt * vc.zombieWalkSpeed * 3;
          break;
        case 'fire':
          a.timer = loopTime(t, a.weapon === 'smg' ? 0.12 : a.weapon === 'sniper' ? 1.6 : 0.6);
          break;
        case 'coverFire':
          a.state = 'coverAim';
          a.firing = true;
          a.timer = loopTime(t, a.weapon === 'smg' ? 0.12 : a.weapon === 'sniper' ? 1.6 : 0.6);
          break;
        case 'hit': {
          const k = loopTime(t, vc.hitLoopSeconds);
          a.flash = Math.max(0, ac.hitFlashSeconds - k);
          a.state = k < vc.staggerSeconds ? 'flinch' : 'alert';
          break;
        }
        case 'dying':
          a.timer = Math.min(ac.deathSeconds, loopTime(t, ac.deathSeconds + vc.holdSeconds));
          break;
        default:
          break;
      }
      renderer.update([a], dt);
    },
    setThermal: (on, t) => renderer.setThermal(on, t),
    dispose: () => renderer.dispose(),
  };
}

// ---- the vehicles: one at a time, rebuilt when the type or look changes -------------------------

function vehicleModel(ctx) {
  const vcfg = ctx.cfg.vehicles;
  const types = Object.keys(vehicleData.types);
  let renderer = null;
  let built = '';
  let seed = 1;
  const v = { type: types[0], x: 0, z: 0, yaw: 0, open: {}, hasBattery: true, def: null };
  const ground = { y: 0, heightAt: () => ground.y };
  return {
    get objects() {
      return renderer ? [renderer.group] : [];
    },
    update(dt, s) {
      const type = types[s.variant] ?? types[0];
      const key = `${type}:${seed}:${s.x}:${s.y}:${s.z}:${s.facing}`;
      if (key !== built) {
        renderer?.dispose();
        Object.assign(v, { type, x: s.x, z: s.z, yaw: s.facing, open: {}, def: vehicleData.types[type] });
        ground.y = s.y;
        renderer = new VehicleRenderer(vcfg, vehicleData, new Rng(seed));
        renderer.init(ctx.scene, [v], ground);
        built = key;
      }
      const wide = s.pose === 'wide';
      const crack = s.pose === 'searched';
      v.open = {
        bonnet: wide || s.pose === 'bonnet' ? 1 : 0,
        boot: wide ? 2.5 : crack ? 1 : 0,
        door: wide ? 2.5 : crack ? 1 : 0,
        door2: wide ? 2.5 : crack ? 1 : 0,
      };
      renderer.refresh(v);
      renderer.setLamps(v, s.pose === 'alarm' && Math.floor(s.poseTime * 3) % 2 === 0);
      renderer.update(dt, { x: s.x, y: s.y, z: s.z });
    },
    reroll() {
      seed++;
    },
    setThermal() {}, // cold metal: nothing to show
    dispose: () => renderer?.dispose(),
  };
}

// ---- the witch's hut --------------------------------------------------------------------------

function hutModel(ctx) {
  const renderer = new HutRenderer(ctx.cfg.hut);
  renderer.init(ctx.scene, { x: 0, y: 0, z: 0, facing: 0 });
  return {
    objects: [renderer.group],
    update(dt, s) {
      renderer.group.position.set(s.x, s.y, s.z);
      renderer.group.rotation.y = s.facing;
      const wrecked = s.variant === 1;
      renderer.intact.visible = !wrecked;
      renderer.wreckGroup.visible = wrecked;
      renderer.update(dt, s.camera.position, Infinity);
    },
    setThermal() {}, // cold wood and stone
    dispose: () => renderer.dispose(),
  };
}

// ---- the crashed plane's set: one baked mesh ------------------------------------------------------------

function crashedPlaneModel(ctx) {
  const pc = ctx.cfg.crashedPlane;
  const model = buildCrashedPlane(pc.look, { weather: weatherFor(ctx.cfg.props.weather, pc.look.weather) });
  ctx.scene.add(model.group);
  return {
    objects: [model.group],
    update(dt, s) {
      // The wreck itself in the middle of the view (the model's origin is back in its gouge).
      model.group.position.set(s.x, s.y, s.z);
      model.group.rotation.y = s.facing + Math.PI * 0.75;
      model.group.translateZ(-7);
    },
    setThermal() {}, // cold metal and wood
    dispose: () => model.dispose(),
  };
}

// ---- the cutscene stand-ins: the box figures cutscenes are built from ---------------------

function standInModel(ctx) {
  const looks = Object.keys(ctx.cfg.cutscenes.figures);
  let mesh = null;
  let built = -1;
  const holder = new THREE.Group();
  ctx.scene.add(holder);
  const free = () => {
    if (!mesh) return;
    mesh.removeFromParent();
    mesh.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    mesh = null;
  };
  return {
    objects: [holder],
    update(dt, s) {
      if (built !== s.variant) {
        free();
        mesh = buildActor({ kind: 'figure', look: looks[s.variant] }, ctx.cfg.cutscenes);
        holder.add(mesh);
        built = s.variant;
      }
      holder.position.set(s.x, s.y, s.z);
      holder.rotation.y = s.facing;
      mesh.scale.y = s.pose === 'kneel' ? 0.6 : 1;
      mesh.rotation.x = s.pose === 'down' ? -(Math.PI / 2) * 0.95 : 0;
    },
    setThermal() {},
    dispose: () => {
      free();
      holder.removeFromParent();
    },
  };
}

// ---- the experimental vehicles: the ute and the alien quad ------------------------------------------

function uteModel(ctx) {
  const uc = ctx.cfg.ute;
  const m = buildUte(uc);
  ctx.scene.add(m.root);
  const lit = uc.look.lit;
  const glow = (mat, hex, gain) => mat.emissive.setHex(hex || 0).multiplyScalar(hex ? gain : 0);
  let spin = 0;
  let heat = 0;
  let flash = 0;
  return {
    objects: [m.root],
    update(dt, s) {
      m.root.position.set(s.x, s.y, s.z);
      m.root.rotation.set(0, s.facing + Math.PI, 0);
      const driving = s.pose === 'driving';
      const firing = s.pose === 'firing';
      const lights = s.pose === 'lights';
      const steer = driving ? Math.sin(s.poseTime * 0.8) * 0.5 : 0;
      spin -= driving ? dt * 12 : 0;
      for (const w of m.wheels) {
        w.spin.rotation.x = spin;
        w.group.rotation.y = w.front ? -steer : 0;
      }
      m.body.rotation.set(driving ? Math.sin(s.poseTime * 2.1) * 0.015 : 0, 0, driving ? steer * 0.06 : 0);
      m.turret.yaw.rotation.y = firing ? Math.sin(s.poseTime * 0.6) * 1.2 : 0;
      m.turret.pitch.rotation.x = firing ? 0.1 + Math.sin(s.poseTime * 1.3) * 0.08 : 0;
      heat = firing ? Math.min(1, heat + dt * 0.25) : Math.max(0, heat - dt * 0.5);
      if (firing && dt > 0) {
        flash -= dt;
        if (flash <= -0.07) flash = 0.04;
      } else flash = 0;
      m.turret.flash.visible = flash > 0;
      m.turret.flash.rotation.z = s.poseTime * 37;
      const k = Math.max(0, (heat - 0.35) / 0.65);
      m.turret.barrel.emissive.setHex(uc.look.heatGlow).multiplyScalar(k * k * 2.2);
      glow(m.lamps.head, lights ? lit.head : 0, 3);
      glow(m.lamps.spot, lights ? lit.spot : 0, 3);
      glow(m.lamps.tail, lights ? lit.tail : 0, 1.5);
      glow(m.lamps.brake, lights && Math.floor(s.poseTime) % 2 === 0 ? lit.brake : 0, 2.5);
      glow(m.lamps.reverse, lights && Math.floor(s.poseTime) % 4 === 3 ? lit.reverse : 0, 2);
    },
    setThermal() {}, // a cold engine
    dispose: () => m.dispose(),
  };
}

function alienQuadModel(ctx) {
  const ac = ctx.cfg.alienQuad;
  const m = buildAlienQuad(ac);
  ctx.scene.add(m.root);
  let spin = 0;
  let t = 0;
  return {
    objects: [m.root],
    update(dt, s) {
      t += dt;
      m.root.position.set(s.x, s.y, s.z);
      m.root.rotation.set(0, s.facing + Math.PI, 0);
      const riding = s.pose !== 'parked';
      const boost = s.pose === 'boost' ? 1 : 0;
      spin -= riding ? dt * (boost ? 40 : 14) : 0;
      for (const w of m.wheels) w.spin.rotation.x = spin;
      const charge = s.pose === 'charge' ? (s.poseTime % 1.6) / 1.1 : 0;
      m.lens.material.emissive.setHex(riding ? ac.look.vein : 0).multiplyScalar(riding ? 3 : 0);
      m.setGlow(t, { riding, boost, charge: Math.min(1, charge), cells: riding ? ac.plasma.cells * (0.5 + 0.5 * Math.sin(t)) : ac.plasma.cells, boostMeter: boost ? 1 - (s.poseTime % 3) / 3 : 1, firing: 0 });
    },
    setThermal() {},
    dispose: () => m.dispose(),
  };
}

function dozerModel(ctx) {
  const m = buildDozer(ctx.cfg.dozer);
  ctx.scene.add(m.root);
  let left = 0;
  let right = 0;
  return {
    objects: [m.root],
    update(dt, s) {
      m.root.position.set(s.x, s.y, s.z);
      m.root.rotation.set(0, s.facing + Math.PI, 0);
      if (s.pose === 'driving') {
        left += dt * 2.5;
        right += dt * 2.5;
      } else if (s.pose === 'pivot') {
        left -= dt * 1.5;
        right += dt * 1.5;
      }
      m.setTracks(left, right);
      m.setBlade(s.pose === 'blade' ? Math.sin(s.poseTime * 0.8) : 0);
      m.lamps.work.emissive.setHex(s.pose === 'lights' ? 0xfff0d0 : 0).multiplyScalar(s.pose === 'lights' ? 3 : 0);
    },
    setThermal() {},
    dispose: () => m.dispose(),
  };
}
