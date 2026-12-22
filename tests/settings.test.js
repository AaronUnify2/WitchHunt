import { describe, it, expect } from 'vitest';
import { config } from './mapFixture.js';
import { Settings, SETTINGS } from '../src/core/settings.js';
import { MetaStore } from '../src/meta/MetaStore.js';
import { InputAssist } from '../src/core/inputAssist.js';
import { HoldAction, holds } from '../src/player/HoldAction.js';
import { controlRows } from '../src/ui/ControlsPage.js';
import { DemoPanel } from '../src/demo/DemoPanel.js';
import { UiSounds } from '../src/audio/uiSounds.js';
import { timeLeftText } from '../src/ui/InteriorHud.js';

// Dec 22: the settings, the one-handed options and the controls page.

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

describe('settings', () => {
  const meta = () => new MetaStore(config.meta, memory(), memory());

  it('start as the game was, step inside their limits, and are kept on the device', () => {
    const m = meta();
    const got = {};
    const s = new Settings(m, config.meta.settingsKey, { lookSpeed: (v) => (got.lookSpeed = v), aimToggle: (v) => (got.aimToggle = v) });
    expect(s.get('lookSpeed')).toBe(1);
    expect(s.get('fov')).toBe(config.render.fov);
    for (const id of ['aimToggle', 'tapInteract', 'autoSprint', 'keepFiring', 'steer']) expect(s.get(id)).toBe(false);
    s.step('lookSpeed', 1);
    expect(got.lookSpeed).toBe(1.1);
    for (let i = 0; i < 40; i++) s.step('lookSpeed', 1);
    expect(s.get('lookSpeed')).toBe(2.5);
    s.step('aimToggle', 1);
    expect(got.aimToggle).toBe(true);
    const again = new Settings(m, config.meta.settingsKey);
    expect(again.get('lookSpeed')).toBe(2.5);
    expect(again.get('aimToggle')).toBe(true);
    expect(again.get('subtitles')).toBe(1);
  });

  it('read plainly, and a bad kept value is ignored', () => {
    const m = meta();
    m.set('settings', { lookSpeed: 900, rumble: 'yes', subtitles: 1.25 });
    const s = new Settings(m, 'settings');
    expect(s.text('lookSpeed')).toBe('100%');
    expect(s.text('rumble')).toBe('on');
    expect(s.text('subtitles')).toBe('large');
    expect(s.text('fov')).toBe('70°');
    s.set('music', 0);
    expect(s.text('music')).toBe('off');
  });

  it('the panel steps over the headings', () => {
    const p = new DemoPanel(new Settings(meta(), 'settings').rows(), () => {}, { title: 'SETTINGS' });
    expect(p.rows[p.focus].id).toBe('lookSpeed');
    p.move(-1);
    expect(p.rows[p.focus].id).toBe(SETTINGS.at(-1).id);
    p.move(1);
    for (let i = 0; i < 4; i++) p.move(1);
    expect(p.rows[p.focus].id).toBe('effects');
  });
});

describe('the one-handed options', () => {
  const make = (on) => Object.assign(new InputAssist(config.input.assist), { live: true, ...on });
  const frame = (a, ...actions) => {
    const down = new Set(actions);
    a.apply(1 / 60, down);
    return down;
  };

  it('off, everything is as pressed', () => {
    const a = make({});
    expect([...frame(a, 'aim', 'interact')]).toEqual(['aim', 'interact']);
    expect([...frame(a)]).toEqual([]);
    const move = { x: 1, y: 0 };
    expect(a.steerMove(1, move, false)).toEqual({ move, turn: 0 });
  });

  it('aim stays on after a press, off after another, and running lowers it', () => {
    const a = make({ aimToggle: true });
    expect(frame(a, 'aim').has('aim')).toBe(true);
    expect(frame(a).has('aim')).toBe(true);
    expect(frame(a, 'aim').has('aim')).toBe(false);
    expect(frame(a).has('aim')).toBe(false);
    frame(a, 'aim');
    expect(frame(a, 'sprint').has('aim')).toBe(false);
    expect(frame(a).has('aim')).toBe(false);
    a.live = false; // on the quad: the brake is held as ever
    expect(frame(a, 'aim').has('aim')).toBe(true);
    expect(frame(a).has('aim')).toBe(false);
  });

  it('a hold once started carries on by itself, to the end and no further', () => {
    holds.filling = holds.done = false;
    const a = make({ tapInteract: true });
    const h = new HoldAction(2);
    h.init();
    const run = (pressed, key = 'dig') => h.update(1 / 60, key, frame(a, ...(pressed ? ['interact'] : [])).has('interact'), 0.5);
    for (let i = 0; i < 6; i++) run(true);
    let done = 0;
    for (let i = 0; i < 120; i++) if (run(false)) done++;
    expect(done).toBe(1); // finished, let go, and didn't start the next
    expect(a.carrying).toBe(false);
  });

  it('a second press stops it; so does walking off; a tap with nothing to fill is a tap', () => {
    holds.filling = holds.done = false;
    const a = make({ tapInteract: true });
    const h = new HoldAction(2);
    h.init();
    const run = (pressed, key = 'dig') => h.update(1 / 60, key, frame(a, ...(pressed ? ['interact'] : [])).has('interact'), 5);
    for (let i = 0; i < 6; i++) run(true);
    for (let i = 0; i < 6; i++) run(false);
    expect(a.carrying).toBe(true);
    run(true);
    expect(h.active).toBe(false);
    run(false);
    expect(a.carrying).toBe(false);
    for (let i = 0; i < 6; i++) run(true);
    run(false);
    for (let i = 0; i < 30; i++) run(false, null); // out of reach
    expect(a.carrying).toBe(false);
    expect(frame(a, 'interact').has('interact')).toBe(true);
    expect(frame(a).has('interact')).toBe(false);
  });

  it('walking sideways turns the view, and sidesteps less', () => {
    const a = make({ steer: true });
    const { move, turn } = a.steerMove(0.1, { x: 1, y: 0.5 }, false);
    expect(turn).toBeGreaterThan(0);
    expect(move.x).toBeLessThan(0.5);
    expect(move.y).toBe(0.5);
    expect(a.steerMove(0.1, { x: 1, y: 0 }, true).turn).toBeLessThan(turn);
    expect(a.steerMove(0.1, { x: -1, y: 0 }, false).turn).toBeLessThan(0);
  });
});

describe('the controls page and the clock', () => {
  it('names a button for everything on both', () => {
    for (const device of ['gamepad', 'keyboardMouse']) for (const [what, button] of controlRows(device)) expect(what && button).toBeTruthy();
    expect(Object.fromEntries(controlRows('keyboardMouse'))['Fire, swing']).toBe('Left click');
  });
  it('says how long till dusk', () => {
    expect(timeLeftText(config.clock, { phase: 'day', hourOfDay: 12 })).toMatch(/^dusk in \d+h \d\dm$/);
  });
});

describe("the menus' small sounds", () => {
  it('a press as one opens, a tick as the choice moves, a page over as it closes, and quiet otherwise', () => {
    const got = [];
    const ui = new UiSounds((n) => got.push(n));
    ui.update([], '');
    ui.update([], '');
    ui.update(['pause'], 'pause:0');
    ui.update(['pause'], 'pause:0');
    ui.update(['pause'], 'pause:1');
    ui.update(['pause', 'settings'], 'settings:0');
    ui.update(['pause'], 'pause:1');
    ui.update([], '');
    ui.update([], 'x');
    expect(got).toEqual(['uiPick', 'uiMove', 'uiPick', 'uiBack', 'uiBack']);
  });
});
