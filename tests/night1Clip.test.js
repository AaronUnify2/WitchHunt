// Dec 1 (Aaron picked from the plan): Night 1's trail cam (clip.night1) rebuilt: a hint of Earl only, the camera's
// stutter with her flits, near-silent, the soil heaving, Wyatt's line, the sigil's green on her, the infrared look.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import shelter from '../src/data/stormShelter.json';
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

describe('clip.night1 (Dec 1)', () => {
  it('validates, with the new events known', () => {
    const problems = validateCutscenes([clip], { looks: config.postFX.looks, lineIds: lines });
    expect(problems).toEqual([]);
  });

  it('is no longer a placeholder, and hides the world sigil while hers goes in', () => {
    expect(clip.placeholder).toBeUndefined();
    expect(clip.veilSigils).toBe(true);
  });

  it("plants where Earl's tape has her: the sigil's spot by the hatch", () => {
    const sigil = clip.actors.find((a) => a.id === 'sigil');
    expect(sigil.anchor).toBe('stormShelter');
    expect([sigil.pos[0], sigil.pos[2]]).toEqual([shelter.sigil.x, shelter.sigil.z]);
    const kneelAt = at((t) => t.do === 'move' && t.actor === 'her' && t.anchor === 'stormShelter')[0];
    const tapeHer = tape.actors.find((a) => a.id === 'her');
    expect([kneelAt.to[0], kneelAt.to[2]]).toEqual([tapeHer.pos[0], tapeHer.pos[2]]);
  });

  it("snaps round toward where Earl walks in on his tape, eyes gone as she turns, Wyatt's line after; Earl never in it", () => {
    const earl = tape.actors.find((a) => a.id === 'earl');
    const snap = at((t) => t.do === 'face' && t.actor === 'her' && t.anchor === 'stormShelter')[0];
    expect([snap.to[0], snap.to[2]]).toEqual([earl.pos[0], earl.pos[2]]);
    expect(at((t) => t.do === 'hide' && t.actor === 'eyes' && t.at === snap.at)).toHaveLength(1);
    const wyatt = at((t) => t.do === 'line' && t.line === 'day1.18b')[0];
    expect(wyatt.at).toBeGreaterThan(snap.at);
    expect(dialogue.lines.find((l) => l.id === 'day1.18b').speaker).toBe('wyatt');
    expect(clip.actors.some((a) => a.look === 'earlPruitt')).toBe(false);
  });

  it('stutters (skips), flits (smeared bursts), and the sigil lights her from below', () => {
    expect(at((t) => t.do === 'skip').length).toBeGreaterThanOrEqual(4);
    expect(at((t) => t.do === 'smear' && t.actor === 'her')).toHaveLength(1);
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

describe('the infrared trail cam look (Dec 1)', () => {
  it('is grey, pale greens, a lamp hot spot, green kept, no moonlight shafts', () => {
    const k = config.postFX.looks.trailcam;
    expect(k.saturation).toBe(0);
    expect(k.ir).toBeGreaterThan(0);
    expect(k.keep).toBeGreaterThan(0);
    expect(k.flash).toBeGreaterThan(0);
    expect(k.noShafts).toBe(true);
    // the other looks are untouched
    for (const name of ['cctv', 'camcorder', 'military', 'scope']) expect(config.postFX.looks[name].ir ?? 0, name).toBe(0);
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
