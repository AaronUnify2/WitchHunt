// The game's one downloader (Dec 25): people, rooms and sounds, a turn at a time (core/gameFiles.js RANK). A file only starts
// once everything with an earlier turn is in, so on a slow line what's wanted next has the line to itself.
//
//  - getFile(path, rank): its bytes. Asked for again sooner (a smaller rank), it's moved up.
//  - prefetch(paths, rank): started, and held till somebody asks.
//  - sooner(paths, rank): those still coming, moved up.
//  - shelve(paths): put by on the device only.
//  - progress(paths): { have, total, share, failed }: how much of them is here, in real bytes (ui/FilmLeader.js's hand).
//
// Kept on the device between visits (the browser's Cache), each under what's in it: `virtual:game-files` (vite.config.js) has every
// file's size and a short hash of it, so after an update only what's changed comes again. In the built game the .bin files
// come squeezed (.bin.pack), and are opened here. A file that stops coming is asked for again, a little later each time.

import gameFiles from 'virtual:game-files';
import { RANK } from './gameFiles.js';

const SHELF_NAME = 'witchhunt-files';
const WAITS = [1, 3, 8, 20, 40]; // seconds before each new try
const STALL = 25; // seconds with nothing coming before a try's given up on
const AT_ONCE = 6; // (half that for what's wanted later, so something wanted now isn't sharing with six)

export class Downloads {
  // files: path -> [bytes, hash, squeezed bytes]. fetch, caches, wait(seconds): for the tests.
  constructor({ files = {}, base = '/', keep = true, fetch: get = globalThis.fetch?.bind(globalThis), caches: shelf = globalThis.caches, wait = (s) => new Promise((done) => setTimeout(done, s * 1000)), waits = WAITS, atOnce = AT_ONCE } = {}) {
    Object.assign(this, { files, base, keep, get, shelf, wait, waits, atOnce });
    this.jobs = new Map(); // path -> what's being done about it
    this.sizes = new Map(); // path -> bytes here so far (it stays, once it's come)
    this.gone = new Set(); // paths given up on
    this.queue = [];
    this.running = new Set();
  }

  squeezed(path) {
    return Boolean(this.files[path]?.[2]) && typeof DecompressionStream === 'function';
  }

  size(path) {
    const f = this.files[path];
    return f ? (this.squeezed(path) ? f[2] : f[0]) : 0;
  }

  url(path) {
    const f = this.files[path];
    return `${this.base}${path}${this.squeezed(path) ? '.pack' : ''}${f && this.keep ? `?v=${f[1]}` : ''}`;
  }

  job(path, rank, shelve = false) {
    let job = this.jobs.get(path);
    if (job) {
      job.shelve &&= shelve;
      if (rank < job.rank) job.rank = rank; // (moved up)
      this.pump();
      return job;
    }
    job = { path, rank, shelve, n: (this.n = (this.n ?? 0) + 1) };
    job.done = new Promise((ok, no) => Object.assign(job, { ok, no }));
    job.done.catch(() => {}); // (nobody may be waiting for one that was only fetched ahead)
    this.jobs.set(path, job);
    this.gone.delete(path);
    this.sizes.set(path, 0);
    this.queue.push(job);
    this.pump();
    return job;
  }

  async getFile(path, rank = 0) {
    const job = this.job(path, rank);
    job.takers = (job.takers ?? 0) + 1;
    try {
      const buffer = await job.done;
      // (Two may want the same one: whoever isn't the last has a copy. A sound's bytes are used up by reading it.)
      return --job.takers > 0 ? buffer.slice(0) : buffer;
    } finally {
      if (!job.takers || this.gone.has(path)) this.jobs.delete(path);
    }
  }

  prefetch(paths, rank) {
    for (const p of paths) this.job(p, rank);
  }

  sooner(paths, rank) {
    for (const p of paths) if (this.jobs.has(p)) this.job(p, rank);
  }

  // Not wanted yet after all: the ones that haven't started go back.
  later(paths, rank) {
    for (const j of this.queue) if (j.rank < rank && paths.includes(j.path)) j.rank = rank;
    this.pump();
  }

  // Only worth it with somewhere to put them.
  shelve(paths, rank) {
    if (this.keep && this.shelf) for (const p of paths) if (!this.jobs.has(p) && !this.sizes.get(p)) this.job(p, rank, true);
  }

  progress(paths) {
    let have = 0;
    let total = 0;
    for (const p of paths) {
      const all = this.size(p) || 1;
      total += all;
      have += Math.min(all, this.sizes.get(p) ?? 0);
    }
    return { have, total, share: total ? have / total : 1, failed: paths.some((p) => this.gone.has(p)) };
  }

  // The next to start: the earliest turn, and only if nothing with an earlier one is still coming. (By the whole number: what's
  // for later comes in order, but doesn't wait for the one before it.)
  pump() {
    while (this.queue.length) {
      this.queue.sort((a, b) => a.rank - b.rank || a.n - b.n);
      const next = this.queue[0];
      if (this.running.size >= (next.rank >= RANK.sounds ? this.atOnce / 2 : this.atOnce)) return;
      if ([...this.running].some((j) => Math.floor(j.rank) < Math.floor(next.rank))) return;
      this.queue.shift();
      this.running.add(next);
      this.run(next).finally(() => {
        this.running.delete(next);
        this.pump();
      });
    }
  }

  async run(job) {
    const { path } = job;
    try {
      const kept = await this.kept(path);
      const packed = kept ?? (await this.fetched(job));
      this.sizes.set(path, this.size(path) || packed.byteLength);
      if (!kept) await this.put(path, packed);
      if (job.shelve) {
        this.jobs.delete(path);
        this.sizes.set(path, 0); // (on the device, not here: asked for, it's read from there)
        job.ok(null);
        return;
      }
      job.ok(this.squeezed(path) ? await unsqueeze(packed) : packed);
    } catch (e) {
      const again = this.waits[(job.tries = (job.tries ?? 0) + 1) - 1];
      if (again === undefined || job.shelve) {
        this.gone.add(path);
        this.jobs.delete(path);
        job.no(new Error(`${path}: ${e?.message ?? e}`));
        return;
      }
      console.warn(`${path}: ${e?.message ?? e}; asked for again in ${again} s`);
      // (Not in anybody's way while it waits to try again.)
      this.wait(again).then(() => {
        this.queue.push(job);
        this.pump();
      });
    }
  }

  // Off the line, counted as it comes.
  async fetched(job) {
    const stop = new AbortController();
    let last = Date.now();
    const watch = setInterval(() => Date.now() - last > STALL * 1000 && stop.abort(new Error('nothing coming')), 2000);
    try {
      const r = await this.get(this.url(job.path), { signal: stop.signal });
      if (!r.ok) throw new Error(r.status);
      const reader = r.body?.getReader?.();
      if (!reader) return await r.arrayBuffer();
      const parts = [];
      let n = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        last = Date.now();
        parts.push(value);
        n += value.byteLength;
        this.sizes.set(job.path, n);
      }
      const out = new Uint8Array(n);
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.byteLength;
      }
      return out.buffer;
    } finally {
      clearInterval(watch);
    }
  }

  // ---- kept on the device ------------------------------------------------------------------------

  // (Anything wrong with it, no room on the device or a private window: the game's as it was without.)
  open() {
    if (!this.keep || !this.shelf) return Promise.resolve(null);
    return (this.opened ??= this.shelf.open(SHELF_NAME).catch(() => null));
  }

  async kept(path) {
    if (!this.files[path]) return null;
    try {
      const r = await (await this.open())?.match(this.url(path));
      return r ? await r.arrayBuffer() : null;
    } catch {
      return null;
    }
  }

  async put(path, bytes) {
    if (!this.files[path]) return;
    try {
      await (await this.open())?.put(this.url(path), new Response(bytes.slice(0), { headers: { 'content-type': 'application/octet-stream' } }));
    } catch {
      /* no room */
    }
  }

  // What an update's replaced is thrown out.
  async tidy(origin = globalThis.location?.origin ?? 'http://x') {
    try {
      const shelf = await this.open();
      if (!shelf) return 0;
      const want = new Set(Object.keys(this.files).map((p) => new URL(this.url(p), origin).href));
      const old = (await shelf.keys()).filter((r) => !want.has(r.url));
      await Promise.all(old.map((r) => shelf.delete(r)));
      return old.length;
    } catch {
      return 0;
    }
  }
}

// (By its first two bytes: a server may have opened it on the way.)
async function unsqueeze(bytes) {
  const [a, b] = new Uint8Array(bytes, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// The game's own. (Not kept on the device from the dev server: its files change under it.)
export const downloads = new Downloads({ files: gameFiles, base: import.meta.env?.BASE_URL ?? '/', keep: Boolean(import.meta.env?.PROD) });
