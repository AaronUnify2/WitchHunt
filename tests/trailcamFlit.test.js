// Nov 24 (Aaron: "in the trail cam cutscenes ... the witch moves in that flitting way that she does in the campers'
// found footage"): every trail cam clip with her has her afterimages on before she moves, and her moves are bursts.
import { describe, it, expect } from 'vitest';
import cutscenes from '../src/data/cutscenes.json';

const clips = cutscenes.cutscenes.filter((c) => c.look === 'trailcam' && c.actors.some((a) => a.look === 'witch'));

describe('the witch flits on the trail cams (Nov 24)', () => {
  const find = (id) => clips.find((c) => c.id === id);
  it('finds the five clips', () => {
    expect(clips.map((c) => c.id).sort()).toEqual(['clip.fifthSigil', 'clip.night1', 'clip.plot', 'clip.pruittTape', 'clip.sighting']);
  });
  // Dec 22 (docs/TRAILCAM_PLAN.md): Night 1 and the plot are pictures with something changed at each click, nobody seen
  // moving; the frontier's pass-bys and Earl's tape still catch her at it.
  for (const id of ['clip.sighting', 'clip.fifthSigil', 'clip.pruittTape']) {
    it(`${id}: smeared, in bursts`, () => {
      const c = find(id);
      const smear = c.tracks.find((t) => t.do === 'smear' && t.actor === 'her');
      expect(smear).toBeDefined();
      const dashes = c.tracks.filter((t) => t.do === 'move' && t.actor === 'her' && t.seconds > 0.05);
      expect(dashes.length).toBeGreaterThanOrEqual(2);
      for (const m of dashes) {
        expect(m.at).toBeGreaterThanOrEqual(smear.at);
        expect(m.seconds).toBeLessThanOrEqual(0.3);
      }
    });
  }
  it("a trail cam has no sound of hers (the debug menu's fifth sigil aside)", () => {
    for (const id of ['clip.night1', 'clip.plot', 'clip.pruittTape', 'clip.sighting']) expect(find(id).tracks.some((t) => t.sfx === 'witchDash'), id).toBe(false);
  });
});
