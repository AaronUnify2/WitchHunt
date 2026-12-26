// The paint and the faces of the films' sets and people (Dec 24: the Bigfoot documentary, the Unlit Room): lit by their own
// paint, so nothing's added to the world's lamps (a new lamp recompiles everything). And somebody talking, or blinking, at any
// moment of a film's own time.

import * as THREE from 'three';
import { faceShader } from './faceShader.js';
import { config } from '../config.js';

const vec = (v) => `vec3( ${v.map((x) => x.toFixed(4)).join(', ')} )`;

// map: its picture; vertexColors: a room's shade; low: the light everywhere; lamps: [{ at: which way it comes from, tone }];
// person: people.js buildPerson's, for their lids and mouth ({ shut, open } come back with it); back: the colour of a sheet's
// other side; glsl: more, after the light (diffuseColor.rgb; vFilmP: where it is in the world, fn: which way it faces); more: what
// that calls.
export function filmPaint({ map, vertexColors = false, low = [1, 1, 1], lamps = [], person = null, back = null, glsl = '', more = '', uniforms = {} }) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors, fog: false, side: back ? THREE.DoubleSide : THREE.FrontSide });
  const face = { shut: { value: 0 }, open: { value: 0 } };
  const lit = lamps.map((l) => `+ ${vec(l.tone)} * max( 0.0, ${l.wrap ? `${(1 - l.wrap).toFixed(3)} * dot( fn, ${vec(unit(l.at))} ) + ${l.wrap.toFixed(3)}` : `dot( fn, ${vec(unit(l.at))} )`} )`).join(' ');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFilmN;\nvarying vec3 vFilmP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\nvFilmN = mat3( modelMatrix ) * objectNormal;\n#else\nvFilmN = mat3( modelMatrix ) * normal;\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFilmP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFilmN;\nvarying vec3 vFilmP;\n${Object.keys(uniforms).map((k) => `uniform ${uniforms[k].type ?? 'float'} ${k};`).join('\n')}\n${more}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 fn = normalize( vFilmN );
        ${back ? `if ( ! gl_FrontFacing ) { diffuseColor.rgb = ${vec(back)}; fn = - fn; }` : ''}
        diffuseColor.rgb *= ${vec(low)} ${lit};
        ${glsl}`,
      );
    if (person?.lids) faceShader(s, { lids: person.lids, mouth: person.mouth, drop: config.family.talk.drop, shut: face.shut, open: face.open });
  };
  const key = JSON.stringify(['film', low, lamps, back, glsl, Boolean(person?.lids), Boolean(person?.mouth)]);
  m.customProgramCacheKey = () => key;
  m.userData.face = face;
  return m;
}

function unit(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}

// How far open the mouth is at time t, talking over `spans` ([[from, to], ...], in the film's time): 0..1.
export function mouthAt(t, spans, seed = 0) {
  for (const [a, b] of spans ?? []) {
    if (t < a || t > b) continue;
    const q = t + seed * 3.1;
    const wave = (u, v, at = 0) => Math.sin(q * u + at) * 0.6 + Math.sin(q * v + at * 1.7 + 1.1) * 0.4;
    return Math.min(1, (t - a) / 0.09, (b - t) / 0.12) * (0.22 + 0.78 * Math.max(0, wave(13, 21)));
  }
  return 0;
}

// Talking: 0..1, eased in and out.
export function talkingAt(t, spans, over = 0.35) {
  let k = 0;
  for (const [a, b] of spans ?? []) k = Math.max(k, Math.min(1, Math.max(0, (t - a + over) / over), Math.max(0, (b + over - t) / over)));
  return k * k * (3 - 2 * k);
}

// A blink every few seconds, no two the same way apart: 0 open .. 1 shut.
export function blinkAt(t, seed = 0, every = 3.4) {
  const n = Math.floor(t / every);
  const at = (n + 0.25 + 0.5 * fract(Math.sin((n + 1) * 91.7 + seed * 37.3) * 4375.85)) * every;
  return Math.max(0, 1 - Math.abs(t - at) / 0.085);
}
const fract = (v) => v - Math.floor(v);
