// The eyelids and the mouth of the people made ahead of time (Dec 22 and 23, out of FamilyRenderer.js for the films' people too,
// Dec 24): lids (render/people.js, or null) drawn shut over the painted eyes as far as shut.value says (0 open, 1 closed), skin
// with the lashes along its edge; mouth (or null): the jaw drops as far as open.value says (0 shut, 1 as wide as they talk:
// drop, metres), and it's dark between the lips. Put into a material's shader before it's compiled.

import * as THREE from 'three';

export function faceShader(shader, { lids = null, mouth = null, drop = 0, shut, open }) {
  if (lids) {
    shader.uniforms.uShut = shut;
    shader.uniforms.uEyeAt = { value: lids.eyes.map((e) => new THREE.Vector4(e[0], e[1], e[2], e[3])) };
    shader.uniforms.uEyeLids = { value: lids.eyes.map((e) => new THREE.Vector2(e[4], e[5])) };
    shader.uniforms.uLidTone = { value: new THREE.Vector3(...lids.tone) };
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vSculpt;\nvoid main() {\nvSculpt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec3 vSculpt;\nuniform float uShut;\nuniform vec4 uEyeAt[2];\nuniform vec2 uEyeLids[2];\nuniform vec3 uLidTone;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uShut > 0.0 && vSculpt.z > 0.03) {
          vec4 eye = vSculpt.x < 0.0 ? uEyeAt[0] : uEyeAt[1];
          vec2 lid = vSculpt.x < 0.0 ? uEyeLids[0] : uEyeLids[1];
          float along = (vSculpt.x - eye.x) / eye.z;
          float bow = 1.0 - along * along;
          float rise = vSculpt.y - eye.y - eye.w * (vSculpt.x - eye.x);
          if (bow > -0.12) {
            float top = lid.x * bow + 0.0016;
            float edge = mix(lid.x * bow, -lid.y * bow, uShut);
            float over = step(edge, rise) * step(rise, top);
            vec3 skin = uLidTone * mix(0.52, 0.74, clamp((rise - edge) / max(top - edge, 0.0005), 0.0, 1.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * skin, over);
            diffuseColor.rgb *= 1.0 - 0.8 * exp(-pow((rise - edge) / 0.0011, 2.0)) * smoothstep(-0.12, 0.1, bow);
          }
        }`,
      );
  }
  if (lids && mouth) {
    shader.uniforms.uOpen = open;
    shader.uniforms.uMouth = { value: new THREE.Vector4(...mouth) };
    shader.uniforms.uDrop = { value: drop };
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'uniform float uOpen;\nuniform vec4 uMouth;\nuniform float uDrop;\nvoid main() {').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float jaw = smoothstep(uMouth.y + 0.001, uMouth.y - 0.007, position.y) * smoothstep(uMouth.y - 0.062, uMouth.y - 0.046, position.y);
      jaw *= smoothstep(0.02, 0.055, position.z) * (1.0 - smoothstep(0.022, 0.05, abs(position.x - uMouth.x)));
      transformed.y -= uOpen * uDrop * jaw;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uOpen;\nuniform vec4 uMouth;\nvoid main() {').replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      if (uOpen > 0.01 && vSculpt.z > 0.04) {
        float across = (vSculpt.x - uMouth.x) / (uMouth.z * 0.8);
        float gap = uOpen * 0.0021 * (1.0 - across * across);
        float off = abs(vSculpt.y - uMouth.y - uMouth.w * across * across + gap * 0.5);
        diffuseColor.rgb *= 1.0 - 0.9 * (1.0 - smoothstep(gap * 0.6, gap + 0.0006, off)) * step(0.0, gap);
      }`,
    );
  }
}
