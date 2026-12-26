// The three films made on the night of Dec 24 (docs/MEDIA_PLAN.md): the training film, Earl's Bigfoot tape, the Unlit Room.
// Their files, their lines (Aaron's scripts, whole), the cameras on the same clock as the people, and each run to any moment.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import * as THREE from 'three';
import { config } from './mapFixture.js';
import { addRoom, readRoom } from '../src/render/rooms.js';
import { addPerson, buildPerson, readPerson } from '../src/render/people.js';
import * as training from '../src/render/trainingFilm.js';
import * as bigfoot from '../src/render/bigfootFilm.js';
import * as unlit from '../src/render/unlitFilm.js';
import { buildBeyond, SHAPES, WORMS, POINTS, HOLE_X, HOLE_Z } from '../src/render/unlitBeyond.js';
import { HERS, LAMP, seatOf, setAt } from '../src/render/trainingCalls.js';
import { mouthAt, blinkAt } from '../src/render/filmPaint.js';
import { filmCard } from '../src/ui/filmCards.js';
import { validateCutscenes, cutsceneLength } from '../src/story/cutsceneTimeline.js';
import cutsceneData from '../src/data/cutscenes.json';
import dialogueData from '../src/data/dialogue.json';

const lines = Object.fromEntries(dialogueData.lines.map((l) => [l.id, l]));
const scene = (id) => cutsceneData.cutscenes.find((c) => c.id === id);
const read = (path) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const FILMS = [
  { id: 'opening.training', kind: 'training', files: training.FILES, build: training.buildTrainingFilm },
  { id: 'bigfoot.tape', kind: 'bigfoot', files: bigfoot.FILES, build: bigfoot.buildBigfootFilm },
  { id: 'unlit.room', kind: 'unlit', files: unlit.FILES, build: unlit.buildUnlitFilm },
];
const said = (cs) => cs.tracks.filter((e) => e.do === 'line');
const text = (cs, who) => said(cs).map((e) => lines[e.line]).filter((l) => !who || l.speaker === who).map((l) => l.text).join(' ');

beforeAll(() => {
  globalThis.document ??= { createElement: () => ({ getContext: () => null }) };
  for (const id of ['training', 'calls', 'bigfoot', 'farmhouse', 'unlit']) addRoom(id, readRoom(read(`public/rooms/${id}.bin`)), new THREE.Texture());
  for (const id of ['ellen', 'agent1', 'agent2', 'agent3', ...training.FILES.people, 'earl', 'mystery', 'lamplit']) addPerson(id, readPerson(read(`public/people/${id}.bin`)), new THREE.Texture());
});

describe.each(FILMS)('$id', ({ id, kind, files, build }) => {
  const cs = scene(id);
  const specs = cs.actors.filter((a) => a.kind === kind);

  it('is valid, on black till it is ready, and its files are small enough to fetch while he plays', () => {
    expect(validateCutscenes([cs], { looks: config.postFX.looks, lineIds: new Set(Object.keys(lines)) })).toEqual([]);
    expect(cs.startBlack).toBe(true);
    let bytes = 0;
    for (const r of files.rooms) bytes += statSync(`public/rooms/${r}.bin`).size + statSync(`public/rooms/${r}.webp`).size;
    for (const p of files.people) bytes += statSync(`public/people/${p}.bin`).size + statSync(`public/people/${p}.webp`).size;
    // (The training film's the biggest, Dec 25: two sets and ten people, 4.9 MB; the start screen's up while they come.)
    expect(bytes).toBeLessThan(5e6);
  });

  it('says every line in turn, each read and gone before the next', () => {
    const all = said(cs);
    all.forEach((e, i) => {
      const l = lines[e.line];
      expect(e.radio, e.line).toBe(false);
      expect(l.text, e.line).not.toMatch(/\[|Pause/); // (the script's stage directions aren't said)
      expect(e.at + l.text.length / 45 + l.hold, e.line).toBeLessThanOrEqual((all[i + 1]?.at ?? cutsceneLength(cs)) + 0.01);
    });
  });

  it("keeps the TV's picture up from the first moment to the last (every shot is framed for its window)", () => {
    const osd = cs.tracks.filter((e) => e.do === 'osd');
    expect(osd[0].at).toBe(0);
    // (The training film's last shot is the room it's been playing in: no window.)
    const film = osd.filter((e) => e.look !== 'breakRoom');
    expect(osd.length - film.length).toBe(id === 'opening.training' ? 1 : 0);
    for (const e of film) expect(e.osd?.tv, `at ${e.at}`).toBeTruthy();
  });

  it('runs to any moment, forward or back, and lets go of itself', () => {
    const made = specs.map((s) => build(s));
    for (const g of made) {
      expect(g.userData.ready).toBe(true);
      for (let t = 0; t < cutsceneLength(cs); t += 0.37) g.userData.film(t);
      g.userData.film(1);
      g.traverse((o) => {
        expect(o.isLight, o.name).toBeFalsy(); // no lamps of its own: a new one recompiles the world's paint
        for (const v of [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()]) expect(Number.isFinite(v)).toBe(true);
      });
    }
    made.forEach((g) => g.userData.dispose());
    // (Its own files go with it; put back for the next.)
    for (const r of files.rooms) addRoom(r, readRoom(read(`public/rooms/${r}.bin`)), new THREE.Texture());
    for (const p of files.people) addPerson(p, readPerson(read(`public/people/${p}.bin`)), new THREE.Texture());
  });
});

describe('the training film, out in the clearing', () => {
  it("lays its lawn and its dishes on the ground, however it slopes (no two games' clearings are the same)", () => {
    const g = training.buildTrainingFilm(scene('opening.training').actors.find((a) => a.part === 'outside'));
    const high = (x, z) => 0.012 * x - 0.018 * z;
    g.userData.groundAt = high;
    g.userData.film(4);
    g.updateMatrixWorld(true);
    let lawn = null;
    g.traverse((o) => o.geometry?.parameters?.widthSegments === 48 && (lawn = o));
    const p = new THREE.Vector3();
    const at = lawn.geometry.attributes.position;
    for (let i = 0; i < at.count; i += 7) {
      p.fromBufferAttribute(at, i).applyMatrix4(lawn.matrixWorld);
      expect(p.y - high(p.x, p.z)).toBeCloseTo(0.045, 4);
    }
    for (const [x, z] of training.DISHES) {
      let foot = null;
      g.traverse((o) => o.isMesh && Math.abs(o.position.x - x) + Math.abs(o.position.z - z) < 1e-6 && (foot = o));
      expect(foot.position.y).toBeCloseTo(high(x, z), 4);
    }
  });
});

describe('the training film, indoors', () => {
  const cs = scene('opening.training');
  const { cues, start } = cs.actors.find((a) => a.part === 'calls');
  const make = (part) => training.buildTrainingFilm(cs.actors.find((a) => a.part === part));

  it('cuts its camera where the film cuts', () => {
    const cuts = cs.camera.filter((k) => k.cut).map((k) => k.at);
    const starts = Object.values(training.shotStarts(cues));
    expect(starts.length).toBe(training.SHOTS.length);
    for (const at of starts.slice(1)) expect(cuts.some((c) => Math.abs(c - at - start) < 0.06), `a cut at ${at + start}`).toBe(true);
  });

  it('says what he recorded, whole (docs/TRAINING_FILM_NOTES.md)', () => {
    expect(text(cs)).toBe("Hello, and welcome to the program! You've been chosen because you're curious and can keep a secret. Now, you might be wondering: why this forest? Well, because here, the wall is thin. In phase one we built the listening array, and we heard singing! Then in phase two we found out they could hear us. So now, we take their calls. If a caller has the voice of a loved one, and knows your name... remove your headset and take a break! By working in collaboration with a team of independent reviewers, we have successfully negated the risk of outbreak. So far, only sound comes through. But tomorrow? Tomorrow, we open the door all the way.");
  });

  it('shows the call centre and the break room only in their own shots', () => {
    const g = make('calls');
    const starts = training.shotStarts(cues);
    for (const shot of training.SHOTS) {
      g.userData.film(starts[shot] + 0.05);
      expect(training.shotAt(starts[shot] + 0.05, cues), shot).toBe(shot);
      expect(g.children[0].visible, shot).toBe(['calls', 'voice', 'rest', 'night'].includes(shot)); // (the stage in it; the actor's never hidden)
    }
  });

  it("turns her lamp red when it says her name, not before; and nobody's sat at hers in the crowd", () => {
    const g = make('calls');
    let lamps = null;
    g.traverse((o) => o.isInstancedMesh && o.geometry.type === 'SphereGeometry' && (lamps = o));
    const c = new THREE.Color();
    const at = (t) => (g.userData.film(t), lamps.getColorAt(HERS, c), c.getHex());
    expect(at(cues.name - 0.1)).toBe(LAMP.green);
    expect(at(cues.name + 0.1)).toBe(LAMP.red);
    expect(seatOf(HERS)).toBe(null);
  });

  it("has nothing on the scope to speak of till he's stopped talking to it; then it answers", () => {
    const loud = (t) => Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(training.answerAt(i / 30 - 1, t, cues))));
    const most = (a, b) => Math.max(...Array.from({ length: 30 }, (_, i) => loud(a + ((b - a) * i) / 30)));
    expect(most(cues.heard, cues.heard + 1.1)).toBeLessThan(0.02);
    expect(most(cues.heard + 1.5, cues.calls - 0.3)).toBeGreaterThan(0.4);
  });

  it('passes the apple through the ring from one side to the other', () => {
    const g = make('inside');
    const apple = () => {
      let a = null;
      g.traverse((o) => o.isMesh && o.name === 'apple' && (a = o));
      return a;
    };
    g.userData.film(cues.only + 0.5);
    expect(apple()?.visible).toBe(true);
    const x0 = apple().position.x;
    g.userData.film(cues.only + 2.7);
    expect(apple().position.x - x0).toBeGreaterThan(0.25);
    g.userData.film(cues.review + 1);
    expect(apple().visible).toBe(false);
  });
});

// Dec 26 (Aaron): "there almost needs to be a little something just to split the two scenes so that you're aware that some time has passed
// and it's not part of the training video still."
describe('after the scissors: the break room at night', () => {
  const cs = scene('opening.training');
  const { cues, start } = cs.actors.find((a) => a.part === 'calls');
  const g = () => training.buildTrainingFilm(cs.actors.find((a) => a.part === 'calls'));
  const named = (root, name) => {
    let m = null;
    root.traverse((o) => o.name === name && (m = o));
    return m;
  };

  it("comes out of the film's window as the scissors shut, on the last chord, onto a set with its last picture on it", () => {
    const at = cues.snip + start;
    const osd = cs.tracks.filter((e) => e.do === 'osd' && Math.abs(e.at - at) < 0.02);
    expect(osd).toHaveLength(1);
    expect(osd[0].osd).toBe(null);
    expect(osd[0].look).toBe('breakRoom');
    const key = cs.camera.find((k) => k.cut && Math.abs(k.at - at) < 0.02);
    const { at: foot, yaw, screen } = readRoom(read('public/rooms/calls.bin')).header.cart;
    const a = (yaw * Math.PI) / 180;
    const glass = [foot[0] + Math.sin(a) * screen[2], screen[1], foot[2] + Math.cos(a) * screen[2]];
    expect(Math.hypot(key.look[0] - glass[0], key.look[1] - glass[1], -key.look[2] - glass[2])).toBeLessThan(0.08); // (z's ahead in the scene, toward us in the set)
    const from = [key.pos[0] - glass[0], -key.pos[2] - glass[2]];
    expect((from[0] * Math.sin(a) + from[1] * Math.cos(a)) / Math.hypot(...from)).toBeGreaterThan(0.99); // square on to it
  });

  it("is empty, and everybody's in it in the film", () => {
    const film = g();
    const people = () => {
      let n = 0;
      film.traverseVisible((o) => o.isSkinnedMesh && n++);
      return n;
    };
    film.userData.film(cues.rest + 0.5);
    expect(people()).toBeGreaterThan(0);
    expect(named(film, 'cart').parent.parent.visible).toBe(false);
    film.userData.film(cues.snip + 1);
    expect(people()).toBe(0);
    expect(named(film, 'cart').parent.parent.visible).toBe(true);
  });

  it('dips as the ring comes up, and is off before the cut to it', () => {
    expect(setAt(cues.snip + 0.5, cues)).toMatchObject({ tall: 1, wide: 1, hall: 0 });
    expect(setAt(cues.dip + 0.07, cues).on).toBeLessThan(0.35);
    expect(setAt(cues.out - 0.02, cues)).toMatchObject({ tall: 1 });
    expect(setAt(cues.out - 0.02, cues).on).toBeGreaterThan(0.8);
    expect(setAt(cues.out + 0.5, cues).tall).toBe(0);
    expect(setAt(cues.out + 0.5, cues).hall).toBeGreaterThan(0.3);
    expect(cues.out + 0.5).toBeLessThan(cues.black);
    const off = cs.tracks.find((e) => e.do === 'sfx' && e.sfx === 'tvOff');
    expect(off.at).toBeCloseTo(cues.out + start, 1);
    expect(cs.tracks.some((e) => e.do === 'fade' && e.to === 1 && e.at < cs.duration)).toBe(true);
  });
});

describe("Earl's tape", () => {
  const cs = scene('bigfoot.tape');
  const { cues, start } = cs.actors[0];

  it("cuts its camera where the film cuts", () => {
    const cuts = cs.camera.filter((k) => k.cut).map((k) => k.at);
    const starts = Object.values(bigfoot.shotStarts(cues)).map((t, i) => (i ? t + start : 0));
    expect(cuts.length).toBe(bigfoot.SHOTS.length);
    cuts.forEach((at, i) => expect(at).toBeCloseTo(starts[i], 1));
  });

  it("is Aaron's script, whole", () => {
    expect(text(cs, 'bigfootHost')).toBe("Bigfoot. Alien? Visitor from another dimension? Or something... even stranger? Meet Earl Pruitt. He pumps gas. He sells worms. And he says he has a very tall neighbor. So, Earl. Settle it for us. Is he an alien, or an interdimensional being? Neither? The woods. Got it. I'm sorry, children's television? Okay! And is Bigfoot dangerous, Earl? Worse things. Sure. And you've got a map! Is Bigfoot real? Earl Pruitt thinks so. Then again, Earl Pruitt thinks this is good coffee. Good night!");
    expect(text(cs, 'earl')).toBe("You boys want coffee? It's on the house. Neither, sir. He's from here. He was here before the road, and before my people, and we've been here a good while. It's like if the woods got up and walked. Now, I'm not saying there's no such thing as the other kind. There's folks on children's television who aren't wearing costumes. But they're friendly, so I won't say who. No, sir. When he's near, you're not afraid. That's how you know it's him. There's worse things than him out there, and he keeps them off us. See, a thing that's hiding moves around. He doesn't. He stays right by the end of the old road, like he's... They cut the good part. So here it is. Some nights he stands with his back to the house, looking out at the trees. Like a man on his porch who's heard something. He's not what you should be scared of. I'd be scared of whatever he's looking at.");
  });

  it('has somebody at the trees behind him, and nobody there when it cuts back; nobody says a word about it', () => {
    expect(bigfoot.shapeAt(cues.other, cues)).toBe(1);
    expect(bigfoot.shapeAt(cues.no + 1, cues)).toBe(0);
    expect(bigfoot.shotAt(cues.tv + 1, cues)).toBe('laugh');
  });

  it('is off the air before his own begins, on his own camera, and his ends on nobody speaking', () => {
    const looks = cs.tracks.filter((e) => e.look).map((e) => [e.at, e.look]);
    expect(looks).toEqual([[expect.closeTo(cues.tape + start, 1), 'earlsCamera']]);
    expect(cues.window).toBeGreaterThan(cues.looking + 2);
    expect(cues.lift).toBeGreaterThan(cues.window + 1);
    expect(cs.tracks.filter((e) => e.osd?.tv?.film).every((e) => filmCard(e.osd.tv.film))).toBe(true);
  });

  it('unrolls his map flat, no part of it stretched', () => {
    const at = {};
    for (const u of [0.24, 0.6, 1]) {
      let last = null;
      for (let s = 0; s <= 1.0001; s += 1 / 64) {
        const p = { ...bigfoot.unrolled(s, 1, u, at) };
        if (last) expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(1 / 64 + 0.002);
        if (u === 1) expect(p.y).toBeLessThan(0.004);
        last = p;
      }
    }
  });
});

describe('the Unlit Room', () => {
  const cs = scene('unlit.room');
  const { cues } = cs.actors[0];

  it("is Aaron's script, as he said it, in one long shot, over his take", () => {
    expect(text(cs)).toBe("Good evening. Tonight's question: are there beings in the dimension next to ours? Suppose they have no shape of their own. And suppose they can hear us through the wall, telling stories in the dark. A witch in the woods. A man with wings. Visitors from the stars. We thought we were inventing them. We were dressing them. Some places are thin. Not because the ground is weak, but because the stories there are strong. Told on porches, told by fires, for three hundred years. Strong enough to give a thing a shape. And a thing with a shape can walk through a door. Consider, then, a ranger. An empty road. A television set that should not be working. He believes he is watching a program. Be careful what you imagine, Ranger. It can hear you. Good night.");
    expect(cs.camera.filter((k) => k.cut).length).toBe(1);
    expect(cs.tracks.filter((e) => e.sfx === 'unlit1').map((e) => e.offset)).toEqual([0]);
    expect(cs.tracks.filter((e) => e.sfx === 'lampClick').length).toBe(2);
  });

  it('has each thing in the light as he names it, and takes it away before the next', () => {
    const p = unlit.passing(cues);
    const named = { porch: 'hear', sticks: 'witch', moth: 'wings', cowboy: 'stars', coat: 'invent', antlers: 'thin', stairs: 'ground', ranger: 'consider' };
    expect(Object.keys(p)).toEqual(Object.keys(named));
    for (const [thing, cue] of Object.entries(named)) {
      expect(p[thing].there - cues[cue], thing).toBeGreaterThan(-0.7);
      expect(p[thing].there - cues[cue], thing).toBeLessThan(2.8);
    }
    for (const [name, w] of Object.entries(p)) {
      expect(w.start, name).toBeLessThan(w.there);
      expect(w.there, name).toBeLessThan(w.go);
      expect(unlit.drift(w, w.start - 0.1)).toBe(null);
      expect(unlit.drift(w, w.go + w.last + 0.1)).toBe(null);
      expect(unlit.drift(w, w.there).at[0]).toBeCloseTo(w.at[0], 3);
    }
  });

  it("the worms take each shape as he says it, and nobody's in two at once", () => {
    const g = unlit.gathering(cues);
    const p = unlit.passing(cues);
    for (const [shape, cue] of [['witch', 'witch'], ['moth', 'wings'], ['hat', 'stars']]) {
      const w = g.find((x) => x.shape === shape);
      expect(w.by, shape).toBeLessThanOrEqual(cues[cue]); // it's a shape made of them as he says its name
      expect(w.sink[0], shape).toBeGreaterThan(cues[cue]); // and then it's the thing itself
      expect(p[w.thing].start, shape).toBeLessThan(w.by);
      expect(p[w.thing].go, shape).toBeGreaterThan(w.sink[1]);
    }
    for (let i = 0; i < WORMS; i++) {
      const mine = g.filter((w) => i >= SHAPES[w.shape].first && i < SHAPES[w.shape].first + SHAPES[w.shape].n).sort((a, b) => a.from - b.from);
      for (let k = 1; k < mine.length; k++) expect(mine[k].from).toBeGreaterThanOrEqual(mine[k - 1].back - 0.75);
    }
  });

  it('they stay on their own side of it, till they come out through it', () => {
    const own = (x) => x;
    const b = buildBeyond(unlit.gathering(cues), own);
    b.uniforms.uHole.value.set(HOLE_X, 1.1, 0.62, 0.62);
    const still = new THREE.Matrix4().setPosition(0.8, 1.5, 0.1);
    for (const t of [12, 16, 30, 31.4, 35, 41.6, 43, 45, 70, 78]) {
      b.update(t, { whereIs: () => still });
      expect(b.data.every(Number.isFinite), String(t)).toBe(true);
      if (t < 20) for (let i = 2; i < b.data.length; i += 4) expect(b.data[i]).toBeLessThan(HOLE_Z);
      // Where one's come out, it's come through the hole.
      for (let i = 0; i < WORMS; i++) {
        for (let k = 1; k < POINTS; k++) {
          const [a, c] = [(i * POINTS + k - 1) * 4, (i * POINTS + k) * 4];
          const [z0, z1] = [b.data[a + 2] - HOLE_Z, b.data[c + 2] - HOLE_Z];
          if (z0 * z1 >= 0 || b.data[a + 3] < 0.004 || b.data[c + 3] < 0.004) continue;
          const f = z0 / (z0 - z1);
          expect(Math.hypot(b.data[a] + (b.data[c] - b.data[a]) * f - HOLE_X, b.data[a + 1] + (b.data[c + 1] - b.data[a + 1]) * f - 1.1), `worm ${i} at ${t}`).toBeLessThan(0.75);
        }
      }
    }
  });

  it('a sandwich comes up out of them before "no shape of their own", and has gone under again before they listen; its pupils settle low', () => {
    expect(cues.sandwich).toBeGreaterThan(cues.open + 2);
    expect(cues.sandwich + 1.5).toBeLessThan(cues.noshape);
    expect(cues.under).toBeGreaterThan(cues.noshape + 1);
    expect(cues.under + 1.5).toBeLessThan(cues.hear);
    const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (const i of [0, 1]) {
      expect(far(unlit.pupilAt(cues.sandwich + 1.3, cues, i), unlit.pupilAt(cues.sandwich + 1.45, cues, i))).toBeGreaterThan(0.5);
      expect(far(unlit.pupilAt(cues.under - 0.75, cues, i), unlit.pupilAt(cues.under - 0.65, cues, i))).toBeLessThan(0.1);
      expect(unlit.pupilAt(cues.under - 0.7, cues, i)[1]).toBeLessThan(-0.6);
    }
  });

  it("what's in the coat goes back in through the hole, and later walks out of it and by behind the lamp", () => {
    expect(unlit.wearing(cues, cues.dress - 0.1)).toBe(null);
    expect(unlit.wearing(cues, cues.dress).at[2]).toBeGreaterThan(HOLE_Z);
    expect(unlit.wearing(cues, cues.shut - 0.1).at[2]).toBeLessThan(HOLE_Z);
    expect(unlit.wearing(cues, (cues.shut + cues.strong) / 2)).toBe(null);
    expect(unlit.wearing(cues, cues.shape).at[2]).toBeLessThan(HOLE_Z);
    expect(unlit.wearing(cues, cues.walk + 1.4).at[2]).toBeGreaterThan(HOLE_Z);
    expect(unlit.wearing(cues, cues.consider - 1).at[0]).toBeLessThan(-0.5);
    expect(unlit.wearing(cues, cues.consider + 0.2)).toBe(null);
  });

  it("something takes a shape on the set after he's said it can hear, before the good night; then he puts out the lamp", () => {
    expect(cues.tall).toBeGreaterThan(cues.hearyou);
    expect(cues.gone).toBeGreaterThan(cues.tall + 2.5);
    expect(cues.gone).toBeLessThan(cues.night);
    expect(cues.out).toBeGreaterThan(cues.night);
    expect(cues.dark).toBeLessThan(cs.duration);
  });
});

describe('the people in them', () => {
  it('stand as tall as they are said to, with lids that shut and a mouth that opens', () => {
    for (const id of ['earl', 'mystery', 'lamplit']) {
      const body = buildPerson(id, { height: config.people[id].height });
      body.geometry.computeBoundingBox();
      expect(body.geometry.boundingBox.max.y, id).toBeGreaterThan(config.people[id].height - 0.06);
      expect(body.geometry.boundingBox.max.y, id).toBeLessThan(config.people[id].height + 0.14); // (a cap; set hair)
      expect(body.lids, id).toBeTruthy();
      expect(body.mouth, id).toBeTruthy();
    }
  });

  it("only move their mouths while they're talking, and blink", () => {
    const spans = [[2, 4]];
    expect(mouthAt(1.9, spans)).toBe(0);
    expect(mouthAt(4.1, spans)).toBe(0);
    expect(Math.max(...Array.from({ length: 40 }, (_, i) => mouthAt(2 + i / 20, spans)))).toBeGreaterThan(0.6);
    const blinks = Array.from({ length: 400 }, (_, i) => blinkAt(i / 40, 1));
    expect(Math.max(...blinks)).toBeGreaterThan(0.6);
    expect(blinks.filter((b) => b > 0).length).toBeLessThan(40);
  });
});
