// Dec 22 (Aaron: the men in black are "super reflective" under the flashlight; is the Pile?): the torch burnt their
// faces and shirts out white, and never dimmed for them as it does for the dead.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CarArmory } from '../src/encounters/CarArmory.js';
import { config } from '../src/config.js';
import { AlienRenderer } from '../src/render/AlienRenderer.js';
import { MibRenderer } from '../src/render/MibRenderer.js';
import { softTorch } from '../src/render/torchSoft.js';

const lambert = () => ({ uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader });

describe('the torch on people', () => {
  it('is held down where it lands, in the shader three.js gives us', () => {
    for (const lib of ['lambert', 'phong']) {
      const s = { fragmentShader: THREE.ShaderLib[lib].fragmentShader };
      softTorch(s);
      expect(s.fragmentShader).toContain('reflectedLight.directDiffuse *= held');
    }
  });

  it('is held down on every man in black, and on what he holds', () => {
    const r = new MibRenderer(config.mibAgents, config.people);
    r.init(new THREE.Scene(), 3);
    for (const m of [r.steel, ...r.pool.map((o) => o.material)]) {
      const s = lambert();
      m.onBeforeCompile(s);
      expect(s.fragmentShader).toContain('reflectedLight.directDiffuse *= held');
    }
  });

  it("dims for the armory's living agents, close to, as it does for the dead", () => {
    const a = Object.create(CarArmory.prototype);
    const agent = (x, alive = true) => ({ alive, look: { x, y: 2, z: 0 } });
    a.agents = [agent(3), agent(4, false), agent(40)];
    expect(a.glareCircles({ x: 0, z: 0 }, config.zombies.glareRange, [])).toEqual([]); // (nothing drawn)
    a.mibs = {};
    const out = a.glareCircles({ x: 0, z: 0 }, config.zombies.glareRange, []);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ x: 3, z: 0, base: 2 });
    expect(out[0].top).toBeGreaterThan(3);
  });

  it('is held down on the greys, and dims for one close to', () => {
    const r = new AlienRenderer(config.aliens.grey);
    r.init(new THREE.Scene(), 2);
    const s = lambert();
    r.pool[0].mesh.material.onBeforeCompile(s);
    expect(s.fragmentShader).toContain('reflectedLight.directDiffuse *= held');
    expect(r.glareCircles({ x: 0, z: 0 }, 6, [])).toEqual([]);
    const grey = (x, state = 'idle') => ({ active: true, x, y: 1, z: 0, facing: 0, state, timer: 0, walked: 0, flash: 0, stage: 0 });
    r.update([grey(2), grey(30)], 0.1);
    expect(r.glareCircles({ x: 0, z: 0 }, 6, [])).toHaveLength(1);
    r.update([grey(2, 'corpse')], 0.1);
    expect(r.glareCircles({ x: 0, z: 0 }, 6, [])).toHaveLength(0);
  });
});
