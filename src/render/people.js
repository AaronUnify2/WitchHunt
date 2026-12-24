// The people made ahead of time (Dec 22; Aaron: "I'd like them to look a little bit more realistic"): a sculpted body,
// its painted picture and its skin, saved by tools/people/ into public/people/<id>.bin and .webp, and read here. One
// skinned mesh and one draw call each, on the figure kit's own skeleton (render/figureKit.js HUMAN_JOINTS' names), so
// every pose and cutscene works on them as before.
//
// loadPeople() is awaited once as the game starts. Until it's done, or without the files (the tests), whoever asks gets
// null and builds the old figure (render/familyLooks.js).
//
// They're sculpted with their arms held out from their sides: `inverses` are the bones as sculpted, so the skeleton's
// own rest (the arms hanging) and everything set on top of it bends them the right way.

import * as THREE from 'three';

export const PEOPLE = ['ellen', 'wyatt', 'junie', 'agent1', 'agent2', 'agent3'];
export const PILE_PEOPLE = ['pile1', 'pile2', 'pile3', 'pile4', 'pile5', 'pile6']; // the ones on the Pile (render/pileBodies.js)
export const LATER = () => [...CAMPERS, ...HANGED, 'grey', 'elite', ...PILE_FILES, 'prickle']; // fetched while he plays: the campers, the greys (render/greyBody.js) and their elite, the Pile's, and the prickle zombie (render/MutantRenderer.js)
export const CAMPERS = ['camperDan', 'camperJess', 'camperMarcus']; // on the camcorder's tape
export const HANGED = ['hangedA', 'hangedB', 'hangedC', 'hangedD']; // and what she made of them, and of Kyle who held it (encounters/FamilyPlot.js)
export const PILE_FILES = [...PILE_PEOPLE, 'pileheap']; // (and what they're on: render/pileParts.js)

const HEIGHT = 1.7; // metres, as sculpted
const loaded = new Map(); // id -> { header, arrays, map }
const built = new Map(); // id -> the body, shared
const waiting = new Map(); // id -> what to do when they come

// A file that doesn't come is asked for again, a little later each time: `waits`, in seconds.
export async function loadPeople(ids = PEOPLE, { base = import.meta.env?.BASE_URL ?? '/', waits = [1, 3, 8, 20, 40] } = {}) {
  await Promise.all(
    ids.map(async (id) => {
      for (let i = 0; ; i++) try {
        const [bin, map] = await Promise.all([
          fetch(`${base}people/${id}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))),
          new THREE.TextureLoader().loadAsync(`${base}people/${id}.webp`),
        ]);
        return addPerson(id, readPerson(bin), map);
      } catch (e) {
        if (i >= waits.length) return console.warn(`people: ${id} not loaded (${e?.message ?? e}); the old figure stands in`);
        await new Promise((done) => setTimeout(done, waits[i] * 1000));
      }
    }),
  );
}

export function addPerson(id, person, map = null) {
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 4;
  }
  loaded.set(id, { ...person, map });
  built.delete(id);
  waiting.get(id)?.forEach((fn) => fn());
  waiting.delete(id);
}

export const hasPerson = (id) => loaded.has(id);

// fn, now if they're here, or once they've come. For what's built once and stands still.
export function whenPerson(id, fn) {
  if (loaded.has(id)) return fn();
  if (!waiting.has(id)) waiting.set(id, []);
  waiting.get(id).push(fn);
}

// One that's only wanted for a while (a film's: render/filmFiles.js): fetched when it's first asked for, let go of after.
const coming = new Map(); // id -> its fetch under way
export function wantPerson(id, opts) {
  if (loaded.has(id)) return Promise.resolve();
  if (!coming.has(id)) coming.set(id, loadPeople([id], opts).finally(() => coming.delete(id)));
  return coming.get(id);
}

export function dropPerson(id) {
  loaded.get(id)?.map?.dispose();
  built.get(id)?.geometry.dispose();
  loaded.delete(id);
  built.delete(id);
}

// A .bin: 'WHP1', the header's length, the header (JSON), then positions (u16 x 3, across header.box), normals (i8 x 3),
// uv (u16 x 2), bones (u8 x 4), their weights (u8 x 4) and the triangles (u16), each padded to four bytes.
export function readPerson(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, false) !== 0x57485031) throw new Error('not a person');
  const size = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size)));
  let at = 8 + size;
  const take = (Type, count) => {
    const a = new Type(buffer, at, count);
    at += Math.ceil(a.byteLength / 4) * 4;
    return a;
  };
  const n = header.vertices;
  return { header, position: take(Uint16Array, n * 3), normal: take(Int8Array, n * 3), uv: take(Uint16Array, n * 2), skinIndex: take(Uint8Array, n * 4), skinWeight: take(Uint8Array, n * 4), index: take(Uint16Array, header.indices) };
}

// { geometry, joints ({ name: { i, parent, p } }, as buildFigure's), inverses ([Matrix4], in the joints' order), map },
// at this person's height (their build's their own, as sculpted); or null.
export function buildPerson(id, { height = HEIGHT } = {}) {
  const src = loaded.get(id);
  if (!src) return null;
  if (built.has(id)) return built.get(id);
  const { header, map } = src;
  const k = height / HEIGHT;
  const [lo, hi] = header.box;
  const position = new Float32Array(src.position.length);
  for (let i = 0; i < position.length; i++) {
    const a = i % 3;
    position[i] = (lo[a] + (src.position[i] / 65535) * (hi[a] - lo[a])) * k;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(src.normal, 3, true));
  geometry.setAttribute('uv', new THREE.BufferAttribute(src.uv, 2, true));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(src.skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(src.skinWeight, 4, true));
  geometry.setIndex(new THREE.BufferAttribute(src.index, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const joints = Object.fromEntries(header.joints.map(([name, parent, x, y, z], i) => [name, { i, parent, p: new THREE.Vector3(x * k, y * k, z * k) }]));
  const inverses = header.joints.map(([name]) => {
    const [x, y, z] = header.sculpted[name];
    const arm = /^(shoulder|elbow|wrist)([LR])$/.exec(name);
    const m = new THREE.Matrix4().makeRotationZ(arm ? header.armOut * (arm[2] === 'L' ? 1 : -1) : 0);
    return m.setPosition(x * k, y * k, z * k).invert();
  });
  // Their eyes' openings, for the lids to close over (tools/people/lids.py): each eye's middle, half its width, its tilt,
  // and up and down to its lids; and the lids' colour.
  const lids = header.lids ? { eyes: header.lids.map(([x, y, hw, tilt, up, low]) => [x * k, y * k, hw * k, tilt, up * k, low * k]), tone: header.lidTone } : null;
  // Dec 23: and their mouth, to talk with: its middle, half its width, and how far its corners are above the middle.
  const mouth = header.mouth ? header.mouth.map((v) => v * k) : null;
  const body = { geometry, joints, inverses, map, lids, mouth, header };
  built.set(id, body);
  return body;
}
