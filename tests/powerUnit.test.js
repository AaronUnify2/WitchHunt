import { describe, it, expect } from 'vitest';
import { addCharge, drawCharge, fitCell, isFull } from '../src/base/powerUnit.js';
import { StationState } from '../src/base/StationState.js';
import { stationLayout } from '../src/base/stationLayout.js';
import { saveStation, loadStation } from '../src/core/saveData.js';
import { makeMap, makeGround, config } from './mapFixture.js';

function station() {
  const map = makeMap(1234);
  const layout = stationLayout(map.clearings[map.homeIndex], makeGround(1234), config.station.layout);
  const s = new StationState(config.station, layout);
  s.init();
  return s;
}

describe('one power unit (Session 20)', () => {
  it('a battery is 100; the fence starts at 300', () => {
    const s = station();
    expect(s.capacity).toBe(300);
    expect(s.fitBattery()).toBe(100);
    s.fitBattery();
    s.fitBattery();
    expect(s.fitBattery()).toBe(0);
    expect(s.chargeFull).toBe(true);
  });

  it("the plane's cell raises the capacity to 1000 and puts 500 in", () => {
    const s = station();
    s.fitBattery();
    expect(s.fitPowerCell('planeCell')).toBe(500);
    expect([s.capacity, s.charge]).toEqual([1000, 600]);
    expect(fitCell({ capacity: 2000, charge: 0 }, { capacity: 1000, charge: 10 })).toBe(10); // never shrinks it
    const t = station();
    loadStation(t, JSON.parse(JSON.stringify(saveStation(s))));
    expect([t.capacity, t.charge]).toEqual([1000, 600]);
  });

  it('draws only what it has', () => {
    const u = { capacity: 1000, charge: 30 };
    expect(drawCharge(u, 40)).toBe(false);
    expect(drawCharge(u, 30)).toBe(true);
    expect(addCharge(u, 2000)).toBe(1000);
    expect(isFull(u)).toBe(true);
    expect(config.alienQuad.power.capacity).toBe(1000); // 10 batteries
  });
});

describe("the ship's core refills the fence", () => {
  const R = config.station.power.cells.shipCore.refill;

  it('nothing comes back without it', () => {
    const s = station();
    s.drain(1e6);
    expect(s.refill(600)).toBe(0);
    s.fitPowerCell('planeCell');
    s.drain(1e6);
    s.refill(600);
    expect(s.charge).toBe(0);
  });

  it('flat to full in about a day, and no further', () => {
    const s = station();
    s.fitPowerCell('shipCore');
    expect(s.capacity).toBe(3000);
    s.drain(1e6);
    const day = config.clock.phases.filter((p) => p.name !== 'night').reduce((n, p) => n + p.seconds, 0);
    for (let t = 0; t < day / 2; t++) s.refill(1);
    expect(s.charge / s.capacity).toBeCloseTo(0.5, 1);
    for (let t = 0; t < day / 2 + 1; t++) s.refill(1);
    expect(s.charge).toBeCloseTo(s.capacity);
    s.refill(600);
    expect(s.charge).toBe(s.capacity);
  });

  it("flattened by the mega night, it's up to the Mothman again well before the next dark, no batteries", () => {
    const s = station();
    s.fitPowerCell('shipCore');
    s.drain(1e6);
    const daylight = config.clock.phases.find((p) => p.name === 'day').seconds;
    for (let t = 0; t < daylight * 0.75; t++) s.refill(1);
    expect(s.charge).toBeGreaterThan(s.capacity * config.bugZapper.needCharge);
  });

  it('the night gives none of it back', () => {
    const s = station();
    s.fitPowerCell('shipCore');
    s.drain(2000);
    s.refill(360, R.night);
    expect(s.charge).toBe(1000);
  });
});
