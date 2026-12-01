// Dec 1 (Aaron: "the witch waiting for the player at the tunnel, then some special magic to raise the monster from the
// ground"; his picks: seen waiting from the road, a giant sigil, gone before the fight, one line from Wyatt).
import { describe, it, expect } from 'vitest';
import { Tunnel } from '../src/encounters/Tunnel.js';
import cutscenes from '../src/data/cutscenes.json';
import dialogue from '../src/data/dialogue.json';
import { config } from '../src/config.js';
import { validateCutscenes } from '../src/story/cutsceneTimeline.js';

// The tunnel's frame: the road runs along z (south is +z), the barrier at z 0, the portal's face 6 m north of it.
const rig = () => {
  const flags = new Set(['night2Done', 'tunnelCall']);
  const said = [];
  const played = [];
  const view = { placed: null, shown: false, place(x, y, z, f) { this.placed = { x, y, z, f }; this.shown = true; }, hide() { this.shown = false; }, update() {} };
  const pile = { alive: false, started: null, start(x, z, f, o) { this.started = { x, z, o }; }, stop() {}, beginFight() {} };
  const weapons = { extraTargets: [] };
  const subtitles = { busy: false, clear() {} };
  const t = new Tunnel(config, { emit() {}, on: () => () => {} });
  t.init({
    world: { map: { roadNorth: { barrier: { x: 0, z: 0 }, portal: { face: -6 } } }, ground: { heightAt: () => 2 } },
    player: { position: { x: 0, z: 200 } },
    progress: { has: (f) => flags.has(f), setFlag: (f) => flags.add(f) },
    dialogue: { play: (id) => said.push(id), pending: [], heard: new Set() },
    subtitles,
    cutscenes: { active: false, play: (id, o) => { played.push({ id, o }); return true; } },
    clock: { phase: 'day' },
    pile,
    weapons,
    makeWitch: () => view,
  });
  return { t, flags, said, played, view, weapons, subtitles };
};

describe('the witch waiting at the tunnel (Dec 1)', () => {
  it('stands on the rubble in front of the arch, her back to the road, from the call until the cutscene', () => {
    const { t, view, weapons } = rig();
    t.update(0.1, true);
    expect(view.shown).toBe(true);
    expect(view.placed.z).toBeCloseTo(-6 + config.tunnel.witch.outFromFace, 5);
    expect(view.placed.y).toBeCloseTo(2 + config.tunnel.witch.lift, 5);
    expect(view.placed.f).toBeCloseTo(Math.PI, 5); // facing north, into the tunnel
    expect(weapons.extraTargets[0].targetable).toBe(true);
  });

  it('is not there before the call, nor once the Pile has been seen', () => {
    const a = rig();
    a.flags.delete('tunnelCall');
    a.t.update(0.1, true);
    expect(a.view.shown).toBe(false);
    const b = rig();
    b.flags.add('pileSeen');
    b.t.update(0.1, true);
    expect(b.view.shown).toBe(false);
  });

  it("Wyatt sees her once he's said his piece about the rock, within lineAt of her", () => {
    const { t, said } = rig();
    t.player.position = { x: 0, z: config.tunnel.talkAt - 5 };
    t.update(0.1, true);
    expect(said).toEqual(['tunnel.seen.wyatt']);
    t.player.position = { x: 0, z: config.tunnel.witch.lineAt - 6 - 2 };
    t.update(0.1, true);
    expect(said).toEqual(['tunnel.seen.wyatt', 'tunnel.witch.wyatt']);
    t.update(0.1, true);
    expect(said.filter((s) => s === 'tunnel.witch.wyatt')).toHaveLength(1);
    expect(dialogue.lines.find((l) => l.id === 'tunnel.witch.wyatt').speaker).toBe('wyatt');
  });

  it('a shot at her brings the cutscene on from wherever Tom is; she hands over to the cutscene', () => {
    const { t, flags, played, view, weapons } = rig();
    t.player.position = { x: 0, z: 150 };
    t.update(0.1, true);
    expect(weapons.extraTargets[0].takeHit(30)).toBe(false); // can't be hurt here
    t.update(0.1, true);
    expect(flags.has('tunnelSeen')).toBe(true);
    expect(played[0].id).toBe('pile.emerge');
    expect(played[0].o.anchors.witch.z).toBeCloseTo(-6 + config.tunnel.witch.outFromFace, 5);
    expect(view.shown).toBe(false);
    expect(weapons.extraTargets[0].targetable).toBe(false);
  });
});

describe('pile.emerge: she raises it with her sigil (Dec 1)', () => {
  const c = cutscenes.cutscenes.find((x) => x.id === 'pile.emerge');
  const tr = (pred) => c.tracks.filter(pred);
  it('validates', () => {
    const lines = new Set(dialogue.lines.map((l) => l.id));
    expect(validateCutscenes([c], { looks: config.postFX.looks, lineIds: lines })).toEqual([]);
  });
  it('she turns, summons, the sigil burns in where the Pile comes up, and she is gone before the fight', () => {
    const her = c.actors.find((a) => a.id === 'her');
    expect(her.anchor).toBe('witch');
    const sigil = c.actors.find((a) => a.kind === 'sigil');
    expect(sigil.anchor).toBe('pile');
    expect(sigil.pos).toEqual([0, 0, 0]);
    const summon = tr((t) => t.do === 'pose' && t.pose === 'summon')[0];
    const burn = tr((t) => t.do === 'burn' && t.to === 1)[0];
    const burst = tr((t) => t.do === 'emit' && t.event === 'pile:burst')[0];
    const heave = tr((t) => t.do === 'emit' && t.event === 'pile:heave')[0];
    const gone = tr((t) => t.do === 'hide' && t.actor === 'her')[0];
    expect(tr((t) => t.do === 'face' && t.actor === 'her').every((t) => t.at < summon.at)).toBe(true);
    expect(burn.at).toBeGreaterThanOrEqual(summon.at);
    expect(burst.at).toBeGreaterThanOrEqual(burn.at + burn.seconds - 0.01);
    expect(heave.at).toBeGreaterThan(burst.at);
    expect(gone.at).toBeLessThan(c.duration);
    expect(tr((t) => t.do === 'burn' && t.to === 0)).toHaveLength(1); // the sigil dies under the heap
    expect(tr((t) => t.do === 'emit' && t.event === 'pile:eye')).toHaveLength(1);
  });
});
