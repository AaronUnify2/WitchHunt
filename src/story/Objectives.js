// What to do next (Session 16, Aaron): "from here on, every quest item is
// marked on the map". Worked out from the story's state every so often:
// the first step not yet done, as one sentence (on the map screen, D-pad
// up) and, where it has one, a spot in the world (a marker on the map, and
// on the minimap's rim when it's off the edge, so Tom knows which way to
// head). The steps follow the opening cluster's order: Day 1 (the tower,
// the campsite, the battery, the fence, Junie), Night 1, the gas station,
// the shovel, the storm shelter, the tapes home, the safe; Session 17: the
// outpost (the road, the watchtower, the barricade, the armoury, the report, the checkpoint).
//
// current: { id, text, at: { x, z } | null, ats: [{ x, z }] } (at null: nothing
// to point at). Session 19 round 3 (Aaron: the outpost's beats come in any
// order): a step can point at several places at once (ats; at is the first).
//
// Session 17 (Aaron: more breadcrumbs from the family): stuck on the same
// step a while (config.objectives.hintAfter, while playing), the family give
// a nudge: the line `hint.<step id>` if there is one, once.
//
// Events: 'objective:changed' { id, text }.

import { frameToWorld } from '../world/clearingFrame.js';

export class Objectives {
  // g: the Game (its story systems are read, never changed).
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.bus = bus;
    this.current = { id: 'none', text: '', at: null };
    this.timer = 0;
    this.stuck = 0; // seconds on this step, while playing
  }

  init(game) {
    this.g = game;
  }

  // playing: the world's running and Tom can act (the breadcrumbs' clock only runs then).
  update(dt, playing = true) {
    if (playing) this.stuck += dt;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.4;
    const next = this.work() ?? { id: 'none', text: '', at: null };
    // Round 2, step 6: while the fog funnel's on, the marker points at the next clearing on the way, not
    // straight through the fog (story/FogFunnel.js guide).
    if (next.at && (next.ats?.length ?? 1) <= 1) {
      const guided = this.g?.funnel?.guide?.(next.at);
      if (guided && guided !== next.at) {
        next.at = { x: guided.x, z: guided.z };
        next.ats = [next.at];
      }
    }
    const changed = next.id !== this.current.id;
    this.current = next;
    if (changed) {
      this.stuck = 0;
      this.bus?.emit('objective:changed', { id: next.id, text: next.text });
    }
    this.breadcrumb(playing);
  }

  // A nudge from the family, once per step, after a while stuck on it.
  breadcrumb(playing) {
    const d = this.g?.dialogue;
    const id = `hint.${this.current.id}`;
    if (!playing || !d?.byId?.has(id) || d.heard?.has(id)) return;
    const h = this.cfg.objectives?.hintAfter ?? {};
    if (this.stuck < (h[this.current.id] ?? h.default ?? 100)) return;
    if (this.g.witchEscape?.engaged || this.g.subtitles?.busy) return;
    d.play(id);
  }

  // The first step not done yet: { id, text, at }.
  work() {
    const g = this.g;
    if (!g?.progress) return null;
    const has = (f) => g.progress.has(f);
    const clock = g.clock;
    const st = g.station;
    const L = st.layout;
    const cs = g.campsite;
    const gas = g.gasStation;
    const sh = g.shelter;
    const clearing = (key) => g.world.map.clearings.find((c) => c.cluster && c.key === key);
    const step = (id, text, at = null) => ({ id, text, at: at ? { x: at.x, z: at.z } : null, ats: at ? [{ x: at.x, z: at.z }] : [] });
    // Several places at once (Session 19 round 3): any order.
    const steps = (id, text, list) => {
      const ats = list.filter(Boolean).map((p) => ({ x: p.x, z: p.z }));
      return { id, text, at: ats[0] ?? null, ats };
    };
    const day1 = clock.day === 1 && clock.phase === 'day';
    const watching = (id) => g.watch?.has(id);

    // ---- Day 1 ----
    if (day1 || (clock.day === 1 && !has('night1Planted') && clock.phase !== 'night')) {
      if (!has('towerClimbed')) return step('tower', 'Go outside and climb the lookout tower. Ellen needs eyes on the woods.', L.tower.ladder);
      // Round 2: the rifle comes down from the tower with him.
      if (st.rifleOnTower) return step('towerRifle', "Take the rifle from the tower's platform. You'll want it out there.", L.tower.ladder);
      if (!has('campsiteVisited')) return step('campsite', 'Check on the campers at the campground, west of home.', clearing('campsite'));
      // Nov 16: the dead round the fire first (the same step as the horde: Ellen's board says the same).
      if (cs.fireFight) return step('wave', 'Fight off the dead at the campground.', cs.nearestDead?.(g.player.position));
      if (watching('camcorder')) return step('camcorder', "Watch the campers' camcorder (D-pad down).");
      // Plan #7: the fight first, while it's on (the shotgun taken before the camcorder).
      if (cs.waveStarted && !cs.waveCleared) return step('wave', 'Fight off the dead at the campground.', cs.nearestDead?.(g.player.position));
      if (!cs.camcorderFound) return step('search', "Search the campers' shelters.", this.nearestTent());
      if (!has('campsiteBattery') && g.combat.inventory.batteries <= 0 && !has('day1Battery')) return step('battery', "Take the battery from the campers' car for the fence.", cs.car);
      if (!has('day1Battery')) return step('fit', 'Take the battery home and hook it up in the fence box, inside the gate.', L.fenceBox);
      const broken = st.state.segments.findIndex((s) => s.health <= 0);
      if (broken >= 0) {
        const s = L.segments[broken];
        return step('repair', 'Patch the torn fence (hold X at it, or at the station plan on the cabin wall).', L.at((s.a0 + s.a1) / 2, L.radius));
      }
      if (clock.phase === 'dusk') return step('night1', 'Night is falling. Get ready at the fence.', L.gate.mid); // Dec 22: (a retry from the start of Night 1)
      return step('junie', 'Go inside. Junie wants to talk to you.', L.cabin.frontDoor);
    }

    // ---- Night 1 ----
    if (clock.day === 1 && clock.phase === 'night' && !has('night1Planted')) {
      if (watching('camera6')) return step('camera6', "Watch Ellen's trail cam feed (D-pad down).");
      return step('night1', 'Hold the fence. The dead are coming from the woods.');
    }

    // ---- the news ---- Dec 22 (Aaron missed both reports): called in to a report, that's what's next (story/NewsReports.js).
    const news = g.news?.step?.();
    if (news) return step(news.id, news.text, news.at);

    // ---- the gas station ----
    if (!has('gasStationVisited')) return step('gasStation', 'Check on the Pruitts at the gas station, south of the campground.', clearing('gasStation'));
    if (gas.frame) {
      const at = (id) => {
        const s = gas.spots.find((x) => x.id === id);
        return s ? { x: s.x, z: s.z } : null;
      };
      const door = frameToWorld(gas.frame, gas.data.building.door.x, gas.data.building.z1);
      if (gas.mutantState !== 'down') return step('gasInside', 'Search the gas station for the Pruitts.', door);
      // Plan #4: the steps follow the gate (shelterCall: the witch seen and the note read). Until then:
      // phone, scanner (its battery errand takes Tom out onto the forecourt, where she's seen), note,
      // and last, if she's still not been seen, the forecourt out front. Once the gate's open, on to the shelter.
      if (!has('shelterCall')) {
        if (!gas.done.has('phone')) return step('phone', "Try the phone on the gas station's counter.", at('phone'));
        if (!gas.done.has('scanner')) {
          // Session 18 (Aaron): it runs off a car battery.
          if (gas.done.has('scannerTried') && g.combat.inventory.batteries <= 0) return step('scannerBattery', gas.sureCar?.gives ? "Earl's scanner needs a car battery. The sheriff's car is just up the road: take its, and look inside." : "Earl's scanner needs a car battery. Take one from a car on the forecourt.", gas.sureCar ?? at('scanner'));
          return step('scanner', gas.done.has('scannerTried') ? "Wire the battery into Earl's scanner in the stockroom." : "Try Earl's scanner in the stockroom, out back.", at('scanner'));
        }
        if (!gas.done.has('note')) return step('note', "Look around Earl's office. There's a note on the desk.", at('note'));
        if (!gas.witchSeen) {
          const fc = gas.data.forecourt;
          return step('gasLook', 'Check the forecourt out front before you go.', frameToWorld(gas.frame, 0, (fc.z0 + fc.z1) / 2));
        }
      }
    }

    // ---- the shovel and the storm shelter ----
    const shovel = g.combat.weapons.has('shovel');
    // (Round 2: no trip home for the shovel: Earl's own spade stands by the track into his shelter.)
    if (sh?.frame && has('shelterCall')) {
      if (!has('shelterVisited')) return step('shelter', "Go up the track behind Earl's store to his storm shelter.", sh.frame);
      if (!shovel && sh.spadeAt && !has('shelterSigilDug')) return step('spade', "Take Earl's spade, by the track in.", sh.spadeAt);
      const sig = sh.sigil();
      if (sig) return step('shelterSigil', "Dig up the sigil beside the shelter's hatch.", sig);
      // Plan #14: 'Put Earl down' (and his marker) once the family have seen him; before that the dead at the hatch.
      if (!sh.keysTaken) {
        if (sh.earlDown) return step('keys', "Take Earl's keys from where he fell.", sh.keysAt);
        if (sh.earlSeen || !sh.sc?.earl) return step('keys', 'Put Earl down. His keys have the combination.', sh.earl ?? sh.hatchAt);
        return step('keys', 'Clear the dead off the hatch.', sh.hatchAt);
      }
      if (sh.hatch !== 'open') return step('hatch', "Dig the shelter's hatch clear and open it.", sh.hatchAt);
      if (!sh.searched.has('diary') || !sh.searched.has('tapes')) return step('room', "Go down into the shelter. Find Earl's diary and the tape in his VCR.", sh.hatchAt);
    }

    // ---- home with the tapes; the safe ----
    // Session 17 (Aaron): tapes are watched on D-pad down; handing them in (for the monitors) isn't a step.
    if (watching('pruittTapes')) return step('tapes', "Watch Earl's tape (D-pad down).");
    if (has('earlCombination') && !has('rifleClaimed') && gas.frame) {
      const s = gas.spots.find((x) => x.id === 'safe');
      return step('safe', "Open the gas station's safe with Earl's combination. It's just past the store's back door.", s);
    }
    // ---- Round 2 (Aaron): Night 2 at the station (encounters/NightTwo.js) ----
    const n2 = g.nightTwo;
    if (n2 && has('rifleClaimed') && !has('night2Done')) {
      if (n2.state === 'night') {
        const sc = n2.screamerAt;
        if (sc) return step('night2Screamer', 'Something at the treeline is calling them in. Put it down.', sc);
        return step('night2', 'Hold the station.');
      }
      if (n2.state === 'after') return step('night2After', 'Hold the station.');
      // Aaron (Nov 14): the night falls when Wyatt has the lever gun: a battery first if he's carrying one.
      // Nov 15 (Aaron: "just have it ask you to speak to Wyatt"): the battery and the scrap are his to see to or not.
      if (n2.state === 'prep') return step('night2Prep', "Take Earl's lever-action up the lookout tower to Wyatt. Night falls when you do.", L.tower.ladder);
      return step('night2Home', "It's getting dark. Take Earl's lever-action home to Wyatt before night.", L.gate.mid);
    }
    // ---- Day 3: the tunnel (Nov 25, Aaron) ----
    const tn = g.tunnel;
    if (tn && has('night2Done') && !has('farmCall')) {
      if (has('tunnelCall') && !has('tunnelSeen')) return step('tunnel', 'Take the road north to the Laurel Gap tunnel. See if the way out is still open.', tn.barrier);
      if (has('tunnelSeen') && !has('tunnelCleared')) {
        if (tn.fighting) return step('tunnelFight', 'Shoot the army charges caught in the Pile. Cut its tendrils before it drags the dead back in.', tn.pile.alive ? { x: tn.pile.x, z: tn.pile.z } : tn.barrier);
        return step('tunnelBack', 'Something came out of the rubble at the tunnel. Go back and finish it.', tn.barrier);
      }
      if (has('tunnelSeen')) return step('tunnelHome', 'Head back home.', L.gate.mid);
    }
    // ---- the military outpost (Session 17, M9.4) ----
    const op = g.outpost;
    // Round 2 (Aaron): the main gate's shut; the way in is by the Pruitts' farm and the tear in the fence.
    const pf = g.farm;
    // Aaron (Nov 14): no trip to the chained main gate. The dawn after Night 2 they send him to the farm, to see
    // if Marcy's all right (farmCall); the outpost comes up once the Mothman's been seen there (outpostCall).
    if (pf?.frame && has('farmCall') && !has('outpostCleared') && !op?.approachStarted) {
      if (!has('farmVisited')) return step('farm', "Go to the Pruitts' farm, up the track east of home. See if Marcy's all right.", pf.frame);
      if (!has('farmMothsDone')) return steps('farmMoths', "The Pruitts' porch light is thick with moths. Kill them, or kill the light: Earl's generator is around the side of the house.", [pf.spot('steps'), pf.spot('generator')]);
      if (!has('mothmanGlimpsed')) return step('farmYard', "Step out into the Pruitts' yard.", pf.spot('yard'));
      if (!has('marcyJournal') || !has('farmShotgun')) return steps('farmHouse', "Search the Pruitts' house.", [has('marcyJournal') ? null : pf.spot('journal'), has('farmShotgun') ? null : pf.spot('shotgun')]); // Nov 24: farmShotgun, the farm's own
      if (has('outpostCall')) {
        const buried = pf.plotSigil();
        if (buried) return step('plot', "Dig up what she buried in the Pruitts' family plot, down the track. The army's fence is just past it.", buried);
        return step('outpostRip', "Go on down the track past the family plot, to the gap in the army's fence.", pf.rip ?? op?.frame);
      }
      // (The few seconds before Ellen's call to the outpost: the same goal, nothing to point at.)
      if (has('mothmanGlimpsed')) return step('farmHouse', "Search the Pruitts' house.");
    }
    if (op?.frame && has('outpostCall') && !has('outpostCleared')) {
      if (!op.approachStarted) return step('outpost', "Go in by the gap in the army's fence, past the Pruitts' family plot.", pf?.rip ?? frameToWorld(op.frame, 44, -33));
      // Session 19 round 3 (Aaron): the fight, the floodlights and the machine gun together, in any order.
      const extras = [];
      const jobs = [];
      if (!op.floodsOn && op.generatorAt?.()) {
        extras.push(op.generatorAt());
        jobs.push('turn the floodlights on at the generator');
      }
      if (op.turret?.state === 'dead') {
        extras.push(op.turretAt());
        jobs.push('put a battery in the machine gun');
      }
      if (!op.roundsTaken) {
        extras.push(op.points.find((x) => x.id === 'report') ?? op.roundsAt());
        jobs.push("find rounds for Earl's rifle in the comms hut");
      }
      const also = jobs.length ? ` ${jobs.join(', ').replace(/^./, (c) => c.toUpperCase())}.` : '';
      if (op.peakState === 'none') return steps('outpostFight', `Defeat the dead at the outpost.${also}`, [op.gapAt, ...extras]);
      return steps('outpostPeak', `Hold the barricade.${also}`, extras);
    }
    if (op?.frame && has('outpostCleared') && !has('crossedCordon')) {
      const pt = (id) => op.points.find((x) => x.id === id);
      // Session 19 round 3 (Aaron): explore the compound, every point of interest on the map at once, any order.
      const list = [];
      // Session 21 (Aaron: points should come off the map as they're cleared): every crate still
      // whole (an opened one goes), C-7 once Tom's been to it (its sweep may have to wait for quiet).
      if (!op.told.has('beetlesDone')) (op.crateAt ?? []).forEach((at, i) => op.crates[i] === 'whole' && list.push(at));
      if (!op.told.has('resinOpen')) list.push(op.resinDoorAt);
      if (!op.told.has('c7') && !op.told.has('c7Visited')) list.push(op.c7At);
      if (!op.searched.has('report')) list.push(pt('report'));
      if (!op.searched.has('manifest') && pt('manifest')) list.push(pt('manifest'));
      if (!op.dogfightSeen) list.push(op.ladderAt);
      if (list.filter(Boolean).length) return steps('outpostCompound', "Explore the outpost's compound: the containers, the comms hut, and the view from the watchtower.", list);
      return step('cross', 'The checkpoint is open. Go south and find the plane. Someone may be alive in it.', g.world.map.cluster.checkpoint);
    }
    // ---- the crashed plane (Session 25) ----
    const pl = g.plane;
    if (pl?.ready && has('crossedCordon') && !has('planeDone')) {
      if (!has('planeGreyDown')) return step('plane', 'Find where the plane came down, just past the checkpoint.', pl.spot('work'));
      if (!has('planeLooted')) return step('planeLoot', 'Search the creature. It dropped something.', pl.grey); // Session 33 (Aaron): until it's searched
      return step('planeFlare', "Fire the pilot's signal flare from his survival kit.", pl.spot('kit'));
    }
    // ---- Junie taken (Session 26) ----
    if (has('junieTaken') && !has('familyAccount')) {
      if (g.comms?.state === 'dead') return step('radioHome', "Your radio's smashed. Nobody could reach you all night. Get home.", L.cabin.frontDoor);
      // Session 32 (Aaron: no drive home for a chat): he's told where he wakes, over the radio, in a moment.
      return step('radioWait', "Dawn. Your radio's quiet. Raise them.");
    }
    if (watching('junieClip')) return step('junieClip', 'Watch the south path camera (D-pad down).');
    // Session 32 (Aaron: "we won't call attention to it"): the plane's power cell is no goal here. The fence box still
    // takes it. (Session 33: it's a goal once Junie's home: below.)
    if (has('junieClipSeen') && !has('junieHome')) {
      const spine = (key) => g.world.map.clearings.find((c) => c.key === key);
      const ch = g.church;
      // ---- the old church and the time capsule (Session 26) ----
      if (!has('churchVisited') || !ch?.ready) return step('findJunie', 'Find Junie. Head south.', spine('timeCapsule'));
      if (!has('plaqueRead')) return step('churchLook', 'Look round the old church. There\'s a plaque on a stone by the door.', ch.spot('plaque'));
      if (!has('capsuleDug')) {
        if (!g.combat.weapons.has('shovel')) return step('capsuleShovel', 'Something is buried in front of the plaque stone. Fetch the shovel.', st.shovelSpot());
        return step('capsuleDig', 'Dig in front of the plaque stone.', ch.spot('capsule'));
      }
      if (!has('capsuleOpened')) return step('capsuleOpen', 'Open the copper box.', ch.spot('capsule'));
      if (!has('capsuleRead')) return step('capsuleRead', 'Read the 1903 account. Hand it in at the ledger at home to read it there.', L.cabin.frontDoor);
      // ---- the stairs, the place beyond, Junie home (Session 26) ----
      if (has('junieFound')) return step('junieHome', 'Take Junie home.', L.cabin.frontDoor);
      if (g.placeBeyond?.inside) return step('beyond', 'Never follow the voice. Take the silent path.');
      if (has('stairsKnown') && !has('stairsClimbed')) return step('stairs', "Find Amos Pruitt's staircase, a half day east of the church.", spine('stairs'));
      if (has('stairsKnown')) return step('climb', 'Climb the stairs. Take the silent way, every time.', spine('stairs'));
      return step('findJunie', 'Find Junie.', spine('stairs'));
    }
    // Session 33 (Aaron: "Ellen could say she wants to upgrade the fence naturally after the reunion... we can use
    // the alien shard"): the plane's power cell has its goal again, once Junie's home. Never searched the grey
    // (an old save): back to the plane for it first.
    if (has('junieHome') && !has('planeCellFitted') && pl?.ready) {
      if (has('planeCellTaken')) return step('planeCell', "Fit the plane's alien power cell to the fence box. Ellen wants the fence stronger.", L.fenceBox);
      return step('planeCellBack', 'Go back to the crashed plane and search the creature. Ellen wants what it dropped, for the fence.', pl.grey);
    }
    // ---- the family's plan and the army's dozer (build queue item 1) ----
    const dz = g.cordonDozer;
    if (has('cellAsked') && dz?.ready && !has('dozerHome')) {
      if (!has('familyPlan')) return step('plan', 'Go inside. The family have been talking.', L.cabin.frontDoor);
      if (!has('earlMaps')) return step('earlMaps', "Fetch Earl's maps from the corkboard in his storm shelter, behind his store.", sh?.hatchAt ?? sh?.frame);
      if (!has('dozerTaken')) {
        if (!has('dozerSeen')) return step('dozerFind', "Follow the cordon east to where the army's clearing crew stopped. Their dozer has a winch.", dz.site.place);
        if (!has('dozerKey')) return step('dozerKey', "Find the dozer's keys in the crew's camp.", dz.site.spots.box);
        if (!has('dozerBattery')) return step('dozerBattery', "The dozer's battery is dead. Fit the spare from beside the generator.", g.combat.inventory.batteries > 0 ? g.dozer : dz.site.spots.battery);
        return step('dozerStart', 'Climb up on the dozer.', g.dozer);
      }
      return step('dozerHome', 'Drive the dozer home, through the checkpoint.', L.cabin.frontDoor);
    }
    // ---- the bug-zapper night (build queue item 2) ----
    const zp = g.bugZapper;
    if (has('dozerHome') && zp && !has('mothmanZapped')) {
      if (zp.state === 'idle') return zp.blocked && zp.blocked !== 'started' ? step('zapperPrep', "The dozer's home. Fill the fence at the fence box before you call the Mothman down.", L.fenceBox) : step('zapperGo', "Fire the lure flares in the yard. The family are ready.", zp.spot);
      if (zp.state === 'hooked') return step('zapperShoot', "It's on the cable. Bring it down.");
      return step('zapperHook', 'Get on the dozer and hook the Mothman when it comes in close (B at it).', g.dozer);
    }
    // ---- the Bigfoot cave (build queue item 3) ----
    const cv = g.bigfootCave;
    if (has('mothmanZapped') && cv?.ready && !has('blessingBuried')) {
      if (cv.inside) {
        if (!has('mothmanDead')) return step('caveMothman', 'Go deeper. Finish the Mothman.');
        if (!has('bigfootFreed')) return step('caveFree', 'Cut the thing in the silk free, at the back of the cave.');
        return step('caveOut', 'Go back out to the road.');
      }
      if (has('bigfootFreed')) return step('blessingBury', 'Bury the Blessing in the yard at home.', cv.burySpot);
      if (!g.roadNorth.brushCleared) return step('caveGo', "The Mothman's gone to ground at the end of the old road, north of the gas station. Take the dozer and clear the brush.", g.roadNorth.layout.brush);
      return step('caveEnter', 'Go into the cave.', cv.mouth);
    }
    // ---- the missing quad and the mega night (build queue item 4) ----
    const mg = g.megaNight;
    if (has('blessingBuried') && mg && !has('megaNightDone')) {
      if (!has('quadMissing')) return step('quadFetch', 'Bigfoot is free and the voice in the trees is gone. Fetch the quad from where you left it.', mg.ring ?? g.quad);
      if (mg.state === 'night') return step('megaNight', `Hold the station. Wave ${Math.min(mg.sent, mg.plan.length)} of ${mg.plan.length}.`);
      return step('megaHome', 'The station is under attack. Get home.', L.cabin.frontDoor);
    }
    // ---- the crashed UFO and the mothership (build queue item 5) ----
    const ms = g.mothership;
    if (has('megaNightDone') && ms?.ready && !has('shipCoreFitted')) {
      if (ms.inside) {
        // Nov 26: the tower climb (encounters/Mothership.js): the core and the quad are both at the top.
        if (!has('shipCoreTaken')) return step('shipCore', 'Climb. Whatever drives the ship is up at the top of that glass column.');
        if (!has('quadReturned')) return step('shipQuad', 'Your quad is in the workshop at the top. Ride it into the hangar and onto the beam.');
        return step('shipDown', 'The beam in the hangar, or the pad at the bottom: down.');
      }
      if (!has('shipCoreTaken')) return step(has('shipEntered') ? 'shipBack' : 'ufoGo', has('shipEntered') ? 'Go back up the beam for the core.' : 'Find the ship that came down in the south. Ellen wants what drives it for the fence.', ms.beamAt);
      return step('coreFit', "Take the ship's core home and fit it to the fence box.", L.fenceBox);
    }
    // ---- the Car Armory and Sheriff (build queue item 6) ----
    const ar = g.carArmory;
    if (has('shipCoreFitted') && ar?.ready && !has('sheriffFreed')) {
      if (!has('armorySeen')) return step('armoryGo', "Somebody is still transmitting on the Men in Black's channel, in the south past the crashed ship. Find them.", ar.site.place);
      const todo = [];
      if (!has('armoryLooted')) todo.push(ar.site.spots.crates);
      if (!has('turretFound')) todo.push(ar.site.spots.turret);
      if (!has('armoryDocs')) todo.push(ar.site.spots.docs);
      todo.push(ar.site.spots.cage);
      return steps('armoryIn', 'Search the Car Armory: its stores, its files, and whatever they are keeping in the cages at the back. Someone in there is alive, and shooting.', todo);
    }
    // ---- the ute chase and the garage (build queue item 7) ----
    const uc = g.uteChase;
    if (has('sheriffFreed') && uc?.ready && !has('sheriffHome')) {
      if (!has('uteTaken')) return step('uteGo', 'The alarms are going. Get to the truck in the motor pool: Sheriff will take its gun.', g.ute);
      if (!has('uteEscaped')) return step('uteRun', 'Drive. Get clear of the base.', ar.site.spots.gate);
      return step('uteHome', 'Sheriff is hurt. Get him home.', L.cabin.frontDoor);
    }
    if (has('sheriffHome')) return step('afterSheriff', "Sheriff's in the garage outside the gate. Bring him scrap. (The story's next stretch, the killdozer and the portal, isn't built yet.)", uc?.sheriffSpot ?? null);
    if (has('junieHome') && !has('blessingBuried')) return step('afterJunie', "Junie's home. Keep the station running, and dig up her sigils.");
    return step('free', 'Keep the station running, and dig up her sigils.');
  }

  // The campsite's nearest unsearched tent (or the clearing).
  nearestTent() {
    const cs = this.g.campsite;
    const p = this.g.player.position;
    // Plan #7: the slashed shelter (the camcorder) first, where the sweep ends: the tape before the gun.
    if (!cs.camcorderFound) {
      const tape = (cs.points ?? []).find((pt) => !cs.searched.has(pt.id) && (pt.gives ?? []).some((g) => g.item === 'camcorder'));
      if (tape) return tape;
    }
    let best = null;
    let bestD = Infinity;
    for (const pt of cs.points ?? []) {
      if (!pt.id.startsWith('tent') || cs.searched.has(pt.id)) continue;
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d < bestD) {
        best = pt;
        bestD = d;
      }
    }
    return best ?? cs.clearing;
  }
}
