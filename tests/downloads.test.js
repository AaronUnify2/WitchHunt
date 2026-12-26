// The downloads, a turn at a time (Dec 25; Aaron, on slow internet), kept on the device; the film countdown; and a film that waits
// for its files however long they take.
import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import gameFiles from 'virtual:game-files';
import { Downloads } from '../src/core/downloads.js';
import { filesOf, LATER, LONG_SOUNDS, PEOPLE, RANK, ROOMS, SHELF, soundRank } from '../src/core/gameFiles.js';
import { FilmLeader, leaderAt } from '../src/ui/FilmLeader.js';
import { Cutscenes } from '../src/story/Cutscenes.js';
import { downloads } from '../src/core/downloads.js';
import * as training from '../src/render/trainingFilm.js';
import * as bigfoot from '../src/render/bigfootFilm.js';
import * as unlit from '../src/render/unlitFilm.js';

const settle = async (n = 40) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r));
};
// A line that only sends what it's told to.
function slowLine() {
  const asked = [];
  const open = new Map();
  const fetch = (url) => new Promise((ok, no) => {
    asked.push(url);
    open.set(url, { ok, no });
  });
  const send = async (url, bytes, status = 200) => {
    open.get(url).ok(new Response(bytes, { status }));
    await settle();
  };
  return { asked, fetch, send, fail: async (url) => (open.get(url).no(new Error('lost')), settle()) };
}
function shelfOf() {
  const kept = new Map();
  const full = (u) => new URL(u.url ?? u, 'http://x').href;
  const shelf = {
    match: async (u) => kept.get(full(u))?.clone(),
    put: async (u, r) => void kept.set(full(u), r),
    keys: async () => [...kept.keys()].map((url) => ({ url })),
    delete: async (r) => kept.delete(r.url),
  };
  return { kept, caches: { open: async () => shelf } };
}
const FILES = { a: [4, 'h1'], b: [4, 'h2'], c: [8, 'h3'], d: [8, 'h4'] };
const make = (more) => new Downloads({ files: FILES, caches: null, wait: () => Promise.resolve(), ...more });
const four = new Uint8Array([1, 2, 3, 4]);
const eight = new Uint8Array(8);

describe('a turn at a time', () => {
  it("doesn't start a later turn's till everything before it is in", async () => {
    const line = slowLine();
    const d = make({ fetch: line.fetch });
    d.getFile('c', 5);
    await settle();
    d.getFile('a', 0);
    d.getFile('b', 0);
    d.getFile('d', 5);
    await settle();
    expect(line.asked).toEqual(['/c?v=h3', '/a?v=h1', '/b?v=h2']); // (c had already begun)
    await line.send('/c?v=h3', eight);
    await line.send('/a?v=h1', four);
    expect(line.asked.length).toBe(3);
    await line.send('/b?v=h2', four);
    expect(line.asked[3]).toBe('/d?v=h4');
  });

  it("moves up what's wanted sooner, and puts back what isn't", async () => {
    const line = slowLine();
    const d = make({ fetch: line.fetch, atOnce: 2 });
    d.prefetch(['a'], 0);
    d.prefetch(['b'], 3);
    d.prefetch(['c', 'd'], 6);
    await settle();
    d.sooner(['d'], 1);
    d.later(['b'], 8);
    await line.send('/a?v=h1', four);
    expect(line.asked).toEqual(['/a?v=h1', '/d?v=h4']);
    await line.send('/d?v=h4', eight);
    expect(line.asked[2]).toBe('/c?v=h3');
    d.sooner(['a'], 0); // (one that's in isn't asked for again)
    expect(line.asked.filter((u) => u.startsWith('/a')).length).toBe(1);
  });

  it('counts real bytes, and holds what was fetched ahead till it is asked for', async () => {
    const line = slowLine();
    const d = make({ fetch: line.fetch });
    d.prefetch(['a', 'c'], 0);
    await settle();
    expect(d.progress(['a', 'c'])).toMatchObject({ have: 0, total: 12, failed: false });
    await line.send('/a?v=h1', four);
    expect(d.progress(['a', 'c']).share).toBeCloseTo(4 / 12);
    expect([...new Uint8Array(await d.getFile('a'))]).toEqual([1, 2, 3, 4]);
    expect(line.asked.length).toBe(2);
    expect(d.progress([]).share).toBe(1);
  });

  it('gives two who want the same file a copy each', async () => {
    const line = slowLine();
    const d = make({ fetch: line.fetch });
    const both = Promise.all([d.getFile('a'), d.getFile('a')]);
    await settle();
    await line.send('/a?v=h1', four);
    const [x, y] = await both;
    expect(x).not.toBe(y);
    expect(new Uint8Array(x)).toEqual(new Uint8Array(y));
    expect(line.asked.length).toBe(1);
  });

  it("asks again for one that's lost, and says so once it's given up", async () => {
    let tries = 0;
    const d = make({ fetch: async () => (tries++ < 2 ? new Response('', { status: 503 }) : new Response(four)), waits: [1, 1, 1] });
    expect((await d.getFile('a')).byteLength).toBe(4);
    expect(tries).toBe(3);
    const never = make({ fetch: async () => Promise.reject(new Error('lost')), waits: [1] });
    await expect(never.getFile('b')).rejects.toThrow('b: lost');
    expect(never.progress(['b']).failed).toBe(true);
  });

  it('opens what comes squeezed', async () => {
    const whole = new TextEncoder().encode('the woods '.repeat(50));
    const packed = gzipSync(whole);
    const d = new Downloads({ files: { 'x.bin': [whole.length, 'h', packed.length] }, caches: null, fetch: async (u) => (expect(u).toBe('/x.bin.pack?v=h'), new Response(packed)) });
    expect(new Uint8Array(await d.getFile('x.bin'))).toEqual(whole);
    expect(d.progress(['x.bin'])).toMatchObject({ have: packed.length, total: packed.length });
  });
});

describe('kept on the device', () => {
  it("isn't fetched again on the next visit, and only what's changed is after an update", async () => {
    const { kept, caches } = shelfOf();
    const fetch = vi.fn(async () => new Response(four));
    await make({ caches, fetch }).getFile('a');
    await make({ caches, fetch }).getFile('b');
    await make({ caches, fetch }).getFile('a');
    expect(fetch).toHaveBeenCalledTimes(2);
    const after = make({ caches, fetch, files: { ...FILES, a: [4, 'new'] } });
    await after.getFile('a');
    await after.getFile('b');
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(kept.size).toBe(3);
    expect(await after.tidy('http://x')).toBe(1);
    expect([...kept.keys()].sort()).toEqual(['http://x/a?v=new', 'http://x/b?v=h2']);
  });

  it('is put by for later without being held, and works with nowhere to keep it', async () => {
    const { kept, caches } = shelfOf();
    const fetch = vi.fn(async () => new Response(four));
    const d = make({ caches, fetch });
    d.shelve(['a'], 8);
    await settle();
    expect(kept.size).toBe(1);
    expect(d.jobs.size).toBe(0);
    await d.getFile('a');
    expect(fetch).toHaveBeenCalledTimes(1);
    const none = make({ caches: { open: () => Promise.reject(new Error('private')) }, fetch });
    expect((await none.getFile('b')).byteLength).toBe(4);
    make({ caches: null, fetch }).shelve(['a'], 8);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('the order of it', () => {
  it('has every file there is, and lists none there is not', () => {
    const all = [...filesOf({ people: PEOPLE, rooms: ROOMS }), ...LATER.flatMap((l) => filesOf({ people: l.person ? [l.person] : [], rooms: l.room ? [l.room] : [] })), ...filesOf(SHELF), ...[training, bigfoot, unlit].flatMap((f) => filesOf(f.FILES))];
    for (const f of all) {
      expect(gameFiles[f], f).toBeTruthy();
      expect(existsSync(`public/${f}`)).toBe(true);
    }
  });

  it('puts the title, the film and the everyday sounds before the long ones, in the order the story has them', () => {
    expect(soundRank('music/title.mp3')).toBe(RANK.title);
    expect(soundRank('sfx/groan_3.mp3')).toBe(RANK.sounds);
    expect(soundRank('sfx/mutantSlam_set.mp3')).toBe(RANK.sounds);
    expect(soundRank('sfx/training.mp3')).toBe(RANK.opening); // (its voice, with the film)
    const long = LONG_SOUNDS.map((n) => soundRank(`sfx/${n}.mp3`));
    expect(long[0]).toBeGreaterThan(RANK.sounds);
    expect([...long].sort((a, b) => a - b)).toEqual(long);
    expect(Math.max(...long)).toBeLessThan(RANK.shelf);
    expect(RANK.first < RANK.now && RANK.now < RANK.opening && RANK.opening < RANK.sounds).toBe(true);
  });
});

describe('the film countdown', () => {
  it('counts 8 to 2, a turn of the hand for each', () => {
    expect(leaderAt(0)).toEqual({ number: 8, turn: 0 });
    expect(leaderAt(0.5).number).toBe(5);
    expect(leaderAt(0.5).turn).toBeCloseTo(0.5);
    expect(leaderAt(1)).toEqual({ number: 2, turn: 1 });
  });

  it("stops where it is when nothing's coming, never runs back, and takes under a second to run out", () => {
    const l = new FilmLeader();
    for (let i = 0; i < 60; i++) l.update(1 / 30, 0.4);
    expect(l.shown).toBeCloseTo(0.4);
    l.update(1 / 30, 0.2);
    expect(l.shown).toBeCloseTo(0.4);
    let t = 0;
    while (!l.update(1 / 30, 1)) t += 1 / 30;
    expect(t).toBeLessThan(1);
  });
});

describe('a film whose files are slow to come', () => {
  const start = (ready, sounds = []) => {
    const cs = Object.create(Cutscenes.prototype);
    const film = { mesh: { userData: { ready, files: ['people/staff1.bin'] } } };
    const cur = { t: -1e-6, actors: new Map([['film', film]]), data: { tracks: [{ do: 'sfx', sfx: 'news1' }, { do: 'sfx', stop: 'x' }] }, freezeLeft: 0 };
    Object.assign(cs, { current: cur, cc: { leaderAfter: 0.4, longSound: 5e5 }, leader: new FilmLeader(), sfx: { waitingOn: vi.fn(() => sounds) }, stop: vi.fn() });
    return { cs, cur, film };
  };

  it('waits as long as they take with the countdown up, then runs straight in', () => {
    const { cs, cur, film } = start(false);
    expect(cs.waits(cur, 0.1)).toBe(true);
    expect(cs.leader.on).toBe(false);
    for (let i = 0; i < 3000; i++) expect(cs.waits(cur, 0.1)).toBe(true); // five minutes
    expect(cs.leader.on).toBe(true);
    expect(cs.stop).not.toHaveBeenCalled();
    film.mesh.userData.ready = true;
    let t = 0;
    while (cs.waits(cur, 1 / 30)) t += 1 / 30;
    expect(t).toBeLessThan(1);
    expect(cs.leader.on).toBe(false);
  });

  it("has no countdown at all when they're here", () => {
    const { cs, cur } = start(true);
    expect(cs.waits(cur, 0.1)).toBe(false);
    expect(cs.leader.on).toBe(false);
  });

  it('waits for a long sound of its too', () => {
    const { cs, cur } = start(true, ['audio/sfx/news1.mp3']);
    expect(cs.waits(cur, 0.1)).toBe(true);
    expect(cs.sfx.waitingOn).toHaveBeenCalledWith(['news1'], 5e5);
  });

  it("is over, and wasn't played, only if they'll never come", () => {
    const { cs, cur } = start(false);
    downloads.gone.add('people/staff1.bin');
    expect(cs.waits(cur, 0.1)).toBe(true);
    expect(cs.stop).toHaveBeenCalledWith(true);
    downloads.gone.clear();
  });
});
