// Dec 1 (Aaron picked from the plan): Night 1's trail cam (clip.night1) rebuilt: a hint of Earl only, the camera's
// stutter with her flits, near-silent, the soil heaving, Wyatt's line, the sigil's green on her, the infrared look.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import shelter from '../src/data/stormShelter.json';
import cluster from '../src/data/openingCluster.json';
import { Flashlight } from '../src/player/Flashlight.js';
import { FamilyPlot } from '../src/encounters/FamilyPlot.js';
import { Lore } from '../src/story/Lore.js';
import { config } from '../src/config.js';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';
import { Cutscenes } from '../src/story/Cutscenes.js';
import { WitchRenderer } from '../src/render/WitchRenderer.js';
import { hasPlaceholder } from '../src/audio/Sfx.js';
import { Rng } from '../src/core/Rng.js';

const clip = cutscenes.cutscenes.find((c) => c.id === 'clip.night1');
const tape = cutscenes.cutscenes.find((c) => c.id === 'clip.pruittTape');
const at = (pred) => clip.tracks.filter(pred);
const lines = new Set(dialogue.lines.map((l) => l.id));

const tapeAt = (pred) => tape.tracks.filter(pred);

describe('clip.night1 (Dec 1; rebuilt Dec 22, docs/TRAILCAM_PLAN.md)', () => {
  it('validates, with the new events known', () => {
    expect(validateCutscenes([clip, tape], { looks: config.postFX.looks, lineIds: lines })).toEqual([]);
  });

  it('is no longer a placeholder, and hides the world sigil while hers goes in', () => {
    expect(clip.placeholder).toBeUndefined();
    expect(clip.veilSigils).toBe(true);
  });

  it("plants where Earl's tape has her: the sigil's spot by the hatch", () => {
    for (const c of [clip, tape]) {
      const sigil = c.actors.find((a) => a.id === 'sigil');
      expect(sigil.anchor).toBe('stormShelter');
      expect([sigil.pos[0], sigil.pos[2]]).toEqual([shelter.sigil.x, shelter.sigil.z]);
    }
    const spots = [clip, tape].map((c) => {
      const kneel = c.tracks.find((t) => t.do === 'pose' && t.actor === 'her' && t.pose === 'kneel');
      return c.tracks.filter((t) => t.do === 'move' && t.actor === 'her' && t.at <= kneel.at).pop().to;
    });
    expect(spots[0]).toEqual(spots[1]);
  });

  it("films the same second as Earl's tape: his torch on her, her head round to him, by both cameras' clocks", () => {
    const hourAt = (c, at) => {
      const osd = c.tracks.filter((t) => t.do === 'osd' && t.hour !== undefined && t.at <= at).pop();
      return (osd ? osd.hour : c.hour) * 3600 + at - (osd?.at ?? 0);
    };
    const snapOf = (c) => c.tracks.find((t) => t.do === 'pose' && t.actor === 'her' && t.pose === 'stand').at;
    const torchOf = (c) => c.tracks.find((t) => t.do === 'torch' && t.toward === 'her').at;
    expect(hourAt(clip, snapOf(clip))).toBeCloseTo(hourAt(tape, snapOf(tape)), 1);
    expect(hourAt(clip, torchOf(clip))).toBeCloseTo(hourAt(tape, torchOf(tape)), 1);
    // she looks where he's stood, and that's where his torch shines from
    const stop = tapeAt((t) => t.do === 'move' && t.actor === 'earl')[0].to;
    const snap = at((t) => t.do === 'face' && t.actor === 'her' && t.at === snapOf(clip))[0];
    expect([snap.to[0], snap.to[2]]).toEqual([stop[0], stop[2]]);
    const torch = at((t) => t.do === 'torch' && t.pos)[0];
    expect([torch.pos[0], torch.pos[2]]).toEqual([stop[0], stop[2]]);
  });

  it("never names Earl on Night 1: a torch from out of the picture, Wyatt's line after she's turned", () => {
    expect(clip.actors.some((a) => a.look === 'earlPruitt')).toBe(false);
    const wyatt = at((t) => t.do === 'line' && t.line === 'day1.18b')[0];
    expect(wyatt.at).toBeGreaterThan(at((t) => t.do === 'pose' && t.pose === 'stand')[0].at);
    // where he stands is outside camera six's picture: its post in the shelter's frame (which is turned -0.4376 on the
    // map, whatever the seed), looking where the clip looks
    const cam = clip.camera[0];
    expect(cam.anchor).toBe('trailCam:6');
    const six = cluster.trailCams.find((c) => c.id === 6);
    const yaw = -0.4376121302835981;
    const right = [Math.cos(yaw), -Math.sin(yaw)];
    const ahead = [-Math.sin(yaw), -Math.cos(yaw)];
    const post = [six.dx * right[0] + six.dz * right[1], six.dx * ahead[0] + six.dz * ahead[1]];
    const out = Math.hypot(...post); // it faces the clearing's middle
    const f = [-post[0] / out, -post[1] / out];
    const bearing = (dx, dz) => (Math.atan2(dx * f[1] - dz * f[0], dx * f[0] + dz * f[1]) * 180) / Math.PI; // + right
    const looks = (Math.atan2(cam.look[0] - cam.pos[0], cam.look[2] - cam.pos[2]) * 180) / Math.PI;
    const half = (Math.atan(Math.tan((cam.fov * Math.PI) / 360) * 1.6) * 180) / Math.PI; // the tablet's 16:10
    const off = (p) => Math.abs(bearing(p[0] - post[0], p[2] - post[1]) - looks);
    const stop = tapeAt((t) => t.do === 'move' && t.actor === 'earl')[0].to;
    expect(off(stop)).toBeGreaterThan(half);
    expect(off([shelter.sigil.x, 0, shelter.sigil.z])).toBeLessThan(half);
    expect(off([shelter.hatch.x, 0, shelter.hatch.z])).toBeLessThan(half);
  });

  it('is pictures with something changed each time it clicks, and the sigil lights her from below', () => {
    const skips = at((t) => t.do === 'skip');
    const clicks = at((t) => t.do === 'sfx' && t.sfx === 'camTrigger');
    expect(skips.length).toBeGreaterThanOrEqual(4);
    for (const s of skips) expect(clicks.some((c) => Math.abs(c.at - (s.at + s.seconds)) < 0.1), `a click after ${s.at}`).toBe(true);
    expect(at((t) => t.do === 'underlight' && t.actor === 'her').length).toBeGreaterThanOrEqual(1);
  });

  it('is near-silent: the trigger and the feed, none of her sounds', () => {
    const sounds = at((t) => t.do === 'sfx' && t.sfx).map((t) => t.sfx);
    expect(new Set(sounds)).toEqual(new Set(['camTrigger', 'feedHiss']));
    expect(hasPlaceholder('camTrigger')).toBe(true);
    expect(hasPlaceholder('feedHiss')).toBe(true);
    expect(at((t) => t.do === 'sfx' && t.stop === 'feedHiss')).toHaveLength(1);
  });

  it('ends with the soil heaving by the hatch, then the camera timing out to black', () => {
    const heave = at((t) => t.do === 'move' && t.actor === 'heave');
    expect(heave.length).toBeGreaterThanOrEqual(1);
    expect(heave.every((t) => t.lift)).toBe(true);
    expect(clip.actors.find((a) => a.id === 'heave').kind).toBe('mound');
    const last = at((t) => t.do === 'fade').pop();
    expect(last.to).toBe(1);
    expect(last.at).toBeLessThan(clip.duration);
  });
});

describe("Earl's tape (Dec 22, Aaron: he walks back in dead; the family say almost nothing)", () => {
  const text = (id) => dialogue.lines.find((l) => l.id === id).text;
  it('is one camera and one night (Dec 24: no June, August or September), then three hours on; under half a minute', () => {
    expect(tape.camera).toHaveLength(1);
    const cuts = tapeAt((t) => t.do === 'osd');
    expect(cuts.map((t) => t.osd.date)).toEqual(['OCT 2003', 'OCT 2003']);
    expect(cuts[1].hour + 24 - cuts[0].hour).toBeGreaterThan(2.9);
    expect(cuts[1].hour + 24 - cuts[0].hour).toBeLessThan(3.2);
    expect(tape.duration).toBeLessThan(28);
    // She's at it before he comes, long enough to be seen; and he's stood on his hatch a good while before it stops.
    const walksIn = tapeAt((t) => t.do === 'show' && t.actor === 'earl')[0].at;
    expect(walksIn - tapeAt((t) => t.do === 'show' && t.actor === 'her')[0].at).toBeGreaterThan(0.7);
    expect(tapeAt((t) => t.do === 'fade').pop().at - tapeAt((t) => t.do === 'pose' && t.pose === 'dead')[0].at).toBeGreaterThan(3);
  });

  it('looks back the way he came before he lifts his torch at her, and runs away from the farm', () => {
    const lift = tapeAt((t) => t.do === 'pose' && t.actor === 'earl' && t.pose === 'torch')[0];
    const back = tapeAt((t) => t.do === 'face' && t.actor === 'earl' && t.to && t.at < lift.at);
    const from = tape.actors.find((a) => a.id === 'earl').pos;
    expect(back[0].to).toEqual(from);
    const [walk, run] = tapeAt((t) => t.do === 'move' && t.actor === 'earl');
    // he came from the farm's side (+x, +z in the shelter's frame) and ran the other way
    expect(from[0] - walk.to[0]).toBeGreaterThan(0);
    expect(run.to[2]).toBeLessThan(walk.to[2] - 10);
    expect(run.to[0]).toBeLessThan(walk.to[0]);
  });

  it('ends on him back at his hatch, his back to us, and nobody speaking', () => {
    const last = tapeAt((t) => t.do === 'osd').pop();
    const home = tapeAt((t) => t.do === 'move' && t.actor === 'earl').pop();
    expect([home.to[0], home.to[2]]).toEqual([shelter.hatch.x, shelter.hatch.z]);
    expect(tapeAt((t) => t.do === 'pose' && t.actor === 'earl').pop().pose).toBe('dead');
    expect(tapeAt((t) => t.do === 'line' && t.at >= last.at)).toEqual([]);
    expect(tape.shelterShut).toBe(true);
  });

  it('has a tape hum and nothing else; three short lines (81 words before)', () => {
    expect(new Set(tapeAt((t) => t.do === 'sfx' && t.sfx).map((t) => t.sfx))).toEqual(new Set(['tapeHum']));
    expect(hasPlaceholder('tapeHum')).toBe(true);
    const said = tapeAt((t) => t.do === 'line').map((t) => t.line);
    expect(said).toEqual(['tape.wyatt', 'tape.junie', 'tape.ellen']);
    expect(said.map(text).join(' ').split(/\s+/).length).toBeLessThanOrEqual(18);
    expect(dialogue.lines.find((l) => l.id === 'tape.wyatt2').cut).toBe(true);
  });
});

describe('camera seven at the family plot (Dec 24: Ellen says it; there is no film of it)', () => {
  it('has no scene of its own, and puts nothing on the monitors', () => {
    expect(cutscenes.cutscenes.some((c) => c.id === 'clip.plot')).toBe(false);
    const seven = cluster.trailCams.find((c) => c.id === 7);
    expect(seven.clip).toBeUndefined();
    const on = {};
    const lore = new Lore(null, { on: (e, f) => ((on[e] = f), () => {}), emit() {} });
    lore.init({ cutscenes: { byId: new Map() } });
    on['witch:trailCam']({ cam: { ...seven, name: 'Camera 7' }, sighting: { hour: 21, night: 2 } });
    expect(lore.clips).toEqual([]);
    on['witch:trailCam']({ cam: { id: 3, name: 'Camera 3', x: 0, z: 0, facing: 0 }, sighting: { hour: 21, night: 3 } });
    expect(lore.clips.map((c) => c.cutscene)).toEqual(['clip.sighting']);
  });
  it('draws the tree and its dead for the camera looking, wherever Tom is', () => {
    const body = { mesh: { visible: false } };
    const fp = Object.assign(Object.create(FamilyPlot.prototype), { ready: true, player: { position: { x: 0, z: 0 } }, plot: { x: 1000, z: 0, radius: 18 }, drawDistance: () => 150, pc: config.familyPlot, model: { group: { visible: false }, update() {} }, hanged: { list: [{ body, state: 'hang' }], update() {} }, placeRopes() {}, placeHearts() {}, placeDebris() {} });
    fp.update(0.1, false);
    expect(body.mesh.visible).toBe(false);
    fp.update(0.1, false, { x: 1005, z: -2 });
    expect(body.mesh.visible && fp.model.group.visible).toBe(true);
  });
});

describe('the infrared trail cam look (Dec 1; Dec 22)', () => {
  it('is grey, pale greens, green kept, no moonlight shafts, fireflies or stars, and next to nothing burned out', () => {
    const k = config.postFX.looks.trailcam;
    expect(k.saturation).toBe(0);
    expect(k.ir).toBeGreaterThan(0);
    expect(k.keep).toBeGreaterThan(0);
    expect(k.flash).toBeGreaterThan(0);
    expect(k.noShafts && k.noFireflies && k.noStars).toBe(true);
    expect(k.blow).toBeLessThan(0.1);
    // the other looks are untouched
    for (const name of ['cctv', 'camcorder', 'military', 'scope']) expect(config.postFX.looks[name].ir ?? 0, name).toBe(0);
  });

  it("lights it with Tom's torch's own two lamps, lent and handed back as they were (no light's ever added)", () => {
    const f = new Flashlight(config.flashlight, new Rng(1), { emit() {} });
    f.offset = null;
    const scene = new THREE.Scene();
    f.light = new THREE.SpotLight();
    f.spill = new THREE.SpotLight();
    f.spill.target = f.light.target;
    f.aim = new THREE.Vector3(0, 0, -1);
    scene.add(f.light, f.light.target, f.spill);
    f.setOn(false);
    const lights = () => { let n = 0; scene.traverse((o) => { if (o.isLight) n++; }); return n; };
    const before = lights();
    const ir = { from: { x: 0, y: 2, z: 3 }, to: { x: 0, y: 1, z: -7 }, intensity: 75, distance: 38, angle: 62, decay: 1.15 };
    f.lend(ir, null);
    expect(lights()).toBe(before);
    expect([f.spill.visible, f.spill.intensity, f.light.intensity, f.shining]).toEqual([true, 75, 0, false]);
    f.lend(ir, { from: { x: 5, y: 1, z: 0 }, to: { x: 0, y: 1, z: 0 }, k: 0.5 });
    expect(f.light.intensity).toBe(config.flashlight.intensity * 0.5);
    expect(f.aim.x).toBeCloseTo(-1);
    expect(f.shining).toBe(true);
    f.handBack();
    expect([f.light.visible, f.spill.visible, f.shining, f.on]).toEqual([false, false, false, false]);
    expect(f.spill.target).toBe(f.light.target);
    expect(f.spill.distance).toBe(config.flashlight.spill.distance);
    expect(f.light.intensity).toBe(config.flashlight.intensity);
  });
});

describe('skip: the picture held while time runs', () => {
  it('holds frames for its seconds, then the frame rate takes over', () => {
    const fake = { current: { skipLeft: 0.25, data: { fps: 10 } }, frameTimer: 0 };
    const hold = (dt) => Cutscenes.prototype.holdFrame.call(fake, dt);
    expect(hold(0.1)).toBe(true);
    expect(hold(0.1)).toBe(true);
    expect(hold(0.1)).toBe(true); // 0.25 used up on this one
    expect(fake.current.skipLeft).toBeLessThanOrEqual(0);
    expect(hold(0.1)).toBe(false); // back to 10 fps: a new picture
  });
});

describe("the witch's underlight", () => {
  it('is off by default and clamps what it is given', () => {
    const r = new WitchRenderer(config.witch.look, new Rng(1));
    r.init(new THREE.Scene());
    expect(r.underUniforms.uUnderAmt.value).toBe(0);
    r.setUnderlight(0x1e8a18, 3, 2, 1.4);
    expect(r.underUniforms.uUnderAmt.value).toBe(1);
    expect(r.underUniforms.uUnderGround.value).toBe(2);
    expect(r.underUniforms.uUnder.value.getHex()).toBe(0x1e8a18);
    r.dispose();
  });
});
