// The player's settings (Dec 22; ui/SettingsPanel rows in the pause menu and the main menu). Kept on this device
// (meta/MetaStore.js), so they carry over from run to run. SETTINGS is the list, in the panel's order: a heading, or
// { id, label, def, min, max, step } (a number), { id, label, def, options: [[value, name], ...] }, or
// { id, label, def } (on / off). note: a few words on what it does.

export const SETTINGS = [
  { heading: 'Looking' },
  { id: 'lookSpeed', label: 'Look speed', def: 1, min: 0.3, max: 2.5, step: 0.1 },
  { id: 'invertY', label: 'Invert up and down', def: false },
  { id: 'fov', label: 'Field of view', def: 70, min: 55, max: 95, step: 5, unit: '°' },
  { id: 'brightness', label: 'Brightness', def: 1, min: 0.7, max: 1.6, step: 0.1 },
  { heading: 'Sound' },
  { id: 'effects', label: 'Sounds', def: 1, min: 0, max: 1.5, step: 0.1 },
  { id: 'music', label: 'Music', def: 1, min: 0, max: 1.5, step: 0.1 },
  { id: 'ambience', label: 'The forest', def: 1, min: 0, max: 1.5, step: 0.1 },
  { heading: 'Screen' },
  { id: 'subtitles', label: 'Subtitle size', def: 1, options: [[0.85, 'small'], [1, 'normal'], [1.25, 'large'], [1.5, 'very large']] },
  { id: 'shake', label: 'Camera shake', def: 1, min: 0, max: 1, step: 0.25 },
  { id: 'bob', label: 'Head bob', def: 1, min: 0, max: 1.5, step: 0.25 },
  { id: 'quality', label: 'Quality', def: null, options: [['low', 'low'], ['medium', 'medium'], ['high', 'high']] },
  { heading: 'Controller' },
  { id: 'aimAssist', label: 'Aim help', def: 1, min: 0, max: 1.5, step: 0.25 },
  { id: 'rumble', label: 'Rumble', def: true },
  { heading: 'One-handed' },
  { id: 'aimToggle', label: 'Aim', def: false, options: [[false, 'hold'], [true, 'press on, press off']] },
  { id: 'tapInteract', label: 'Hold X actions', def: false, options: [[false, 'hold'], [true, 'start it, then let go']] },
  { id: 'autoSprint', label: 'Sprint by itself', def: false, note: 'after a moment walking flat out' },
  { id: 'keepFiring', label: 'Hold to keep firing', def: false, note: 'the rifle and shotguns fire again while the trigger is down' },
  { id: 'steer', label: 'Walking turns the view', def: false, note: 'one stick gets Tom about' },
];

export class Settings {
  // meta: the MetaStore. key: where it keeps them. appliers: { id: (value) => ... }.
  constructor(meta, key, appliers = {}, list = SETTINGS) {
    this.meta = meta;
    this.key = key;
    this.appliers = appliers;
    this.list = list.filter((s) => s.id);
    const kept = meta?.get(key) ?? {};
    this.values = Object.fromEntries(this.list.map((s) => [s.id, allowed(s, kept[s.id]) ? kept[s.id] : s.def]));
  }

  get(id) {
    return this.values[id];
  }

  // Set it, keep it and make it so.
  set(id, value) {
    const s = this.list.find((x) => x.id === id);
    if (!s || !allowed(s, value)) return;
    this.values[id] = value;
    this.meta?.set(this.key, Object.fromEntries(this.list.filter((x) => this.values[x.id] !== x.def).map((x) => [x.id, this.values[x.id]])));
    this.appliers[id]?.(value);
  }

  // One step up or down (options and on / off go round).
  step(id, dir) {
    const s = this.list.find((x) => x.id === id);
    if (!s) return;
    const v = this.values[id];
    if (s.step) return this.set(id, Math.round(Math.max(s.min, Math.min(s.max, v + dir * s.step)) * 100) / 100);
    if (!s.options) return this.set(id, !v);
    const k = s.options.findIndex(([value]) => value === v);
    return this.set(id, s.options[(Math.max(0, k) + dir + s.options.length) % s.options.length][0]);
  }

  // How it reads in the panel.
  text(id) {
    const s = this.list.find((x) => x.id === id);
    const v = this.values[id];
    if (s.options) return s.options.find(([value]) => value === v)?.[1] ?? '';
    if (!s.step) return v ? 'on' : 'off';
    if (s.unit) return `${v}${s.unit}`;
    return v === 0 ? 'off' : `${Math.round(v * 100)}%`;
  }

  applyAll() {
    for (const s of this.list) if (this.values[s.id] !== null) this.appliers[s.id]?.(this.values[s.id]);
  }

  // The panel's rows (demo/DemoPanel.js's).
  rows(list = SETTINGS) {
    return list.map((s) => (s.heading ? { heading: s.heading } : { id: s.id, label: s.label, value: () => this.text(s.id), adjust: (dir) => this.step(s.id, dir), note: () => s.note ?? '' }));
  }
}

function allowed(s, v) {
  if (v === undefined || v === null) return false;
  if (s.options) return s.options.some(([value]) => value === v);
  if (s.step) return Number.isFinite(v) && v >= s.min && v <= s.max;
  return typeof v === 'boolean';
}
