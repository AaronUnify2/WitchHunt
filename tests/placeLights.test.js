// Dec 22 (Aaron: "once you're inside, it's just too dark ... let's look after the player with some light here").
import { describe, it, expect } from 'vitest';
import { config } from '../src/config.js';
import dialogue from '../src/data/dialogue.json';
import { PlaceLights } from '../src/world/PlaceLights.js';

const lamp = (id, x, more = {}) => ({ id, x, y: 2, z: 0, color: 0xffffff, intensity: 10, distance: 10, decay: 1, ...more });
const cfg = { count: 2, reach: 50, fade: 0.5 };
const lit = (p) => p.lights.filter((s) => s.light.intensity > 0).map((s) => s.lamp.id).sort();

describe('the places\' lights', () => {
  it('go to the lamps nearest the camera, and only within reach', () => {
    const p = new PlaceLights(cfg);
    for (const [id, x] of [['a', 0], ['b', 10], ['c', 20], ['far', 400]]) p.add(lamp(id, x));
    p.update(null, 0, 0);
    expect(lit(p)).toEqual(['a', 'b']);
    p.update(null, 400, 0);
    p.update(null, 400, 0);
    expect(lit(p)).toEqual(['far']);
  });

  it('never jump while they are lit: one fades out before it moves', () => {
    const p = new PlaceLights(cfg);
    for (const [id, x] of [['a', 0], ['b', 10], ['c', 20], ['d', 30]]) p.add(lamp(id, x));
    p.update(null, 0, 0);
    let last = p.lights.map((s) => ({ x: s.light.position.x, k: s.light.intensity }));
    for (let i = 0; i < 90; i++) {
      p.update(1 / 60, 30, 0);
      p.lights.forEach((s, j) => {
        if (s.light.position.x !== last[j].x) expect(last[j].k).toBeLessThan(1);
        last[j] = { x: s.light.position.x, k: s.light.intensity };
      });
    }
    expect(lit(p)).toEqual(['c', 'd']);
  });

  it('go out with their switch, the number of lights in the scene never changing', () => {
    const p = new PlaceLights(cfg);
    let on = true;
    p.add(lamp('porch', 0, { on: () => on }));
    p.add(lamp('pilot', 1, { on: () => !on }));
    p.update(null, 0, 0);
    expect(lit(p)).toEqual(['porch']);
    on = false;
    for (let i = 0; i < 90; i++) p.update(1 / 60, 0, 0);
    expect(lit(p)).toEqual(['pilot']);
    expect(p.group.children.length).toBe(2);
    expect(p.lights.every((s) => s.light.visible)).toBe(true);
  });

  it("Earl's store has its power on: inside, the pumps, the back door and by the gas bottles; the words agree", () => {
    expect(config.gasStation.lamps.map((l) => l.id)).toEqual(['shopLeft', 'shopRight', 'back', 'canopy', 'backDoor', 'side']);
    const text = (id) => dialogue.lines.find((l) => l.id === id).text;
    expect(text('gas.arrive')).toMatch(/lights are on/i);
    expect(text('gas.scanner.dead')).not.toMatch(/no power/i);
  });

  it('the farmhouse is lit off the generator, and a red lamp shows by its switch while it is off', () => {
    const { lamps } = config.pruittFarm;
    expect(Object.keys(lamps)).toEqual(['porchLight', 'bulb', 'kidsWindow', 'yardLamp', 'pilot']);
    expect(lamps.kidsWindow.always).toBe(true); // Dec 24: what comes in at the children's window, power or none
    expect(lamps.pilot.off).toBe(true);
  });
});
