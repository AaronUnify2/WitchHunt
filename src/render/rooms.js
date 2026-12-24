// The indoor places made ahead of time (Dec 24; Aaron: "redo these spaces a little bit more intentionally"): the ranger
// station, Earl's store, the Pruitts' farmhouse. tools/rooms/ makes each as one mesh and one picture, its shade worked
// out, in public/rooms/<id>.bin and .webp; this reads them. What's drawn on its own is a group of the file's: 'glow'
// (its lamps and bulbs), 'pane' (the windows' glass, with what's out there), and whatever the place turns or takes away.
//
// The station's is waited for as the game starts (the opening's in it); the others come while he plays. whenRoom() runs
// once a room's here; without the files (the tests) a place has its walls and nothing in them.

import * as THREE from 'three';
import { softTorch } from './torchSoft.js';

export const ROOMS = ['station'];
export const ROOMS_LATER = ['store', 'farmhouse'];
const SOFT = { knee: 0.3, top: 0.72, spread: 1.8 }; // how the torch is held down on their paint (render/torchSoft.js)

const loaded = new Map(); // id -> { header, arrays, map }
const waiting = new Map(); // id -> what to do when it comes
const coming = new Map(); // id -> its fetch under way (wantRoom)

export async function loadRooms(ids = ROOMS, { base = import.meta.env?.BASE_URL ?? '/', waits = [1, 3, 8, 20, 40] } = {}) {
  await Promise.all(
    ids.map(async (id) => {
      for (let i = 0; ; i++) try {
        const [bin, map] = await Promise.all([
          fetch(`${base}rooms/${id}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))),
          new THREE.TextureLoader().loadAsync(`${base}rooms/${id}.webp`),
        ]);
        return addRoom(id, readRoom(bin), map);
      } catch (e) {
        if (i >= waits.length) return console.warn(`rooms: ${id} not loaded (${e?.message ?? e})`);
        await new Promise((done) => setTimeout(done, waits[i] * 1000));
      }
    }),
  );
}

export function addRoom(id, room, map = null) {
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
  }
  loaded.set(id, { ...room, map });
  waiting.get(id)?.forEach((fn) => fn());
  waiting.delete(id);
}

// One that's only wanted for a while (Captain Porchlight's stage): fetched the first time it's asked for, and let go of
// after (its picture's memory with it), to be fetched again if it's wanted again.
export function wantRoom(id, opts) {
  if (loaded.has(id)) return Promise.resolve();
  if (!coming.has(id)) coming.set(id, loadRooms([id], opts).finally(() => coming.delete(id)));
  return coming.get(id);
}

export function dropRoom(id) {
  loaded.get(id)?.map?.dispose();
  loaded.delete(id);
}

export function whenRoom(id, fn) {
  if (loaded.has(id)) return fn();
  if (!waiting.has(id)) waiting.set(id, []);
  waiting.get(id).push(fn);
}

// A .bin: 'WHR1', the header's length, the header (JSON), then positions (u16 x 3, across header.box), normals (i8 x 3),
// uv (u16 x 2), colours (u8 x 3) and the triangles (u16, or u32 if there are too many), each padded to four bytes.
export function readRoom(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x57485231) throw new Error('not a room');
  const size = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
  let at = 8 + size;
  const take = (Type, count) => {
    const a = new Type(buffer, at, count);
    at += Math.ceil(a.byteLength / 4) * 4;
    return a;
  };
  const n = header.vertices;
  const packed = take(Uint16Array, n * 3);
  const [lo, hi] = header.box;
  const position = new Float32Array(packed.length);
  for (let i = 0; i < packed.length; i++) position[i] = lo[i % 3] + (packed[i] / 65535) * (hi[i % 3] - lo[i % 3]);
  return { header, position, normal: take(Int8Array, n * 3), uv: take(Uint16Array, n * 2), color: take(Uint8Array, n * 3), index: take(n > 65535 ? Uint32Array : Uint16Array, header.indices) };
}

// What's out of the windows, by the hour: their glass's picture (pale) is tinted with it. daylight: 0 (night) .. 1.
const DAY = new THREE.Color(0x9aa4a0);
const NIGHT = new THREE.Color(0x0c131d);
export function windowLight(pane, daylight) {
  pane.color.copy(NIGHT).lerp(DAY, Math.max(0, Math.min(1, daylight)) ** 1.5);
}

// { group, meshes: { room, glow, pane, ... }, material, glow, pane, header, dispose() }, in the room's own frame. pivots:
// { group: [x, y, z] }: that one turns about there (its mesh stands there); 'own': the file's own (header.pivots).
export function buildRoom(id, { pivots = {}, soft = SOFT } = {}) {
  const src = loaded.get(id);
  if (!src) return null;
  const { header, map } = src;
  const attributes = { position: [src.position, 3, false], normal: [src.normal, 3, true], uv: [src.uv, 2, true], color: [src.color, 3, true] };
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  if (soft) material.onBeforeCompile = (shader) => softTorch(shader, soft);
  material.customProgramCacheKey = () => `room${JSON.stringify(soft)}`;
  const glow = new THREE.MeshBasicMaterial({ map });
  const pane = new THREE.MeshBasicMaterial({ map, fog: false });
  const group = new THREE.Group();
  group.name = `room:${id}`;
  const meshes = {};
  for (const [name, [start, count]] of Object.entries(header.groups)) {
    // (Its own vertices only: they stand together in the file, a group after another.)
    const index = src.index.subarray(start, start + count);
    let first = Infinity;
    let last = 0;
    for (const i of index) {
      if (i < first) first = i;
      if (i > last) last = i;
    }
    const geometry = new THREE.BufferGeometry();
    for (const [key, [array, size, normalized]] of Object.entries(attributes)) geometry.setAttribute(key, new THREE.BufferAttribute(array.slice(first * size, (last + 1) * size), size, normalized));
    geometry.setIndex(new THREE.BufferAttribute(index.map((i) => i - first), 1));
    const unlit = name.startsWith('glow') || name === 'pane' || name === 'fire';
    const mesh = new THREE.Mesh(geometry, name === 'pane' ? pane : unlit ? glow : material);
    if (name === 'fire') mesh.material = new THREE.MeshBasicMaterial({ map });
    const p = (pivots === 'own' ? header.pivots : pivots)[name];
    if (p) {
      geometry.translate(-p[0], -p[1], -p[2]);
      mesh.position.set(...p);
    }
    geometry.computeBoundingSphere();
    mesh.name = name;
    mesh.castShadow = !unlit;
    mesh.receiveShadow = !unlit;
    meshes[name] = mesh;
    group.add(mesh);
  }
  return {
    group,
    meshes,
    material,
    glow,
    pane,
    header,
    dispose() {
      for (const m of Object.values(meshes)) m.geometry.dispose();
      for (const m of [material, glow, pane, meshes.fire?.material]) m?.dispose();
      group.removeFromParent();
    },
  };
}
