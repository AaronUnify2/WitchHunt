// The run's save (pure; DESIGN.md "Run length and saving"; M6): what each
// system keeps, as plain JSON, and putting it back. Game collects and
// applies it; SaveStore keeps it in the browser's localStorage.
//
// One slot per run. Autosaved at each dawn; deleted when the run ends
// (death or the station falling). Stored: the seed, the clock and night,
// the player (where they stand, health, armour, kit, weapons and ammo),
// the revealed map, the station (every defence, charge, the turret),
// the sigils, the vehicles' looted flags and which encounters have been
// visited (revisits). Zombies are not saved: dawn sinks most of them, and
// placement (the map, vehicles) rebuilds from the seed.
// M7 added the witch. M8: the lines heard and milestones (Dialogue), the
// lore carried and handed in and the monitors' clips (Lore); both optional,
// so older saves still load. Prizes and the rest come later.
// Version 2 (M9.1): the opening cluster changed every seed's map, so a
// version 1 save would wake up somewhere else; it's discarded cleanly.

// Version 3 (Session 20): the healing pool, the loadout and rack, ammo
// types, the power unit's capacity, and Save and quit. Older saves are
// discarded cleanly (Aaron: fine).
// Version 4 (Session 21, M10.2): the map moved (the fixed story spine, the
// road north, the 1903 railway line, 30 clearings), so the same seed puts
// things somewhere else: an older save would wake up in the wrong place.
// Saving inside an interior saves Tom outside its entrance.
export const SAVE_VERSION = 4;

// ---- bytes <-> text (the fog of war is a byte per cell, 0 or 1) -------------

// Pack 0/1 bytes into bits, as base64.
export function packBits(bytes) {
  const out = new Uint8Array(Math.ceil(bytes.length / 8));
  for (let i = 0; i < bytes.length; i++) if (bytes[i]) out[i >> 3] |= 1 << (i & 7);
  let text = '';
  for (let i = 0; i < out.length; i++) text += String.fromCharCode(out[i]);
  return btoa(text);
}

export function unpackBits(text, length) {
  const raw = atob(text);
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) bytes[i] = (raw.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return bytes;
}

// ---- each system ---------------------------------------------------------------

export function saveClock(clock) {
  return { day: clock.day, phaseIndex: clock.phaseIndex, phaseElapsed: clock.phaseElapsed };
}

export function loadClock(clock, d) {
  clock.day = d.day;
  clock.phaseIndex = d.phaseIndex;
  clock.phaseElapsed = d.phaseElapsed;
}

// player: { position, yaw }; combat: { health, armour, inventory, weapons, kills }.
export function savePlayer(player, combat) {
  const w = combat.weapons;
  const weapons = {};
  // Session 20: the rack's and the belt's too (their magazines are kept).
  for (const id of [...w.order, ...(w.rack ?? []), ...(w.belt ?? [])]) {
    const st = w.states[id];
    weapons[id] = { mag: st.mag, reserve: st.reserve, loaded: st.loaded, chosen: st.chosen }; // Session 20: the ammo types
  }
  const inv = combat.inventory;
  return {
    x: player.position.x,
    z: player.position.z,
    yaw: player.yaw,
    health: combat.health.value,
    armour: { ...combat.armour.values },
    inventory: { kits: { ...inv.kits }, scrap: inv.scrap, batteries: inv.batteries, flares: inv.flares, ammo: { ...inv.ammo } },
    weapon: w.index,
    weapons,
    pools: w.pools ? Object.fromEntries(Object.entries(w.pools).map(([t, p]) => [t, p.rounds])) : undefined, // Session 20: every ammo pool
    carried: [...w.order], // Session 20: the loadout, in its cycle order
    rack: [...(w.rack ?? [])],
    belt: [...(w.belt ?? [])],
    kills: combat.kills,
    alienShield: combat.alienShield?.save(), // Dec 22
  };
}

// Everything but the position (Game teleports the player).
export function loadPlayer(combat, d) {
  combat.alienShield?.load(d.alienShield); // Dec 22
  combat.health.value = d.health;
  combat.health.clearHealing?.();
  Object.assign(combat.armour.values, d.armour);
  const inv = combat.inventory;
  inv.kits = { ...inv.kits, ...(d.inventory.kits ?? {}) }; // Session 20: the healing pool
  inv.scrap = d.inventory.scrap;
  inv.batteries = d.inventory.batteries;
  if (d.inventory.flares !== undefined) inv.flares = d.inventory.flares; // M9.1
  inv.ammo = { ...d.inventory.ammo };
  const w = combat.weapons;
  // Session 10b: guns picked up along the way (the hunting rifle) come back
  // too. The detonator's slot belongs to the charges, which restore it.
  // Session 20: the loadout, the rack and the belt as saved (the detonator
  // isn't in `carried`'s keeping: the charges restore it).
  if (d.carried) {
    for (const id of d.carried) if (!w.order.includes(id) && id !== 'detonator') w.setSlot(id, true);
    for (const id of [...w.order]) if (!d.carried.includes(id) && id !== 'detonator') w.setSlot(id, false);
    // Session 25 (Aaron: Tom carries every gun): a save with guns on the rack (or the shovel
    // on the belt) gives them back to him.
    w.rack = [];
    w.belt = [];
    for (const id of [...(d.rack ?? []), ...(d.belt ?? [])]) if (w.cfg[id]) w.take(id);
  } else {
    for (const id of Object.keys(d.weapons ?? {})) {
      if (!w.order.includes(id) && w.cfg[id]?.kind === 'hitscan') w.setSlot(id, true);
    }
  }
  for (const id of [...w.order, ...(w.rack ?? []), ...(w.belt ?? [])]) {
    const s = d.weapons[id];
    if (!s) continue;
    const st = w.states[id];
    st.init(s.mag, s.reserve);
    // Session 20: the ammo type in the magazine and the one chosen.
    if (s.loaded && st.typePools?.[s.loaded]) st.loaded = s.loaded;
    if (s.chosen && st.typePools?.[s.chosen]) st.chosen = s.chosen;
  }
  if (d.pools && w.pools) for (const [t, rounds] of Object.entries(d.pools)) if (w.pools[t]) w.pools[t].rounds = rounds;
  if (d.weapon >= 0 && d.weapon < w.order.length && d.weapon !== w.index) {
    if (w.select) w.select(d.weapon);
    else w.index = d.weapon;
  }
  combat.kills = d.kills ?? 0;
}

export function saveStation(state) {
  return {
    segments: state.segments.map((s) => ({
      health: s.health,
      barricade: { built: s.barricade.built, health: s.barricade.health },
      spike: { built: s.spike.built, durability: s.spike.durability },
    })),
    gate: state.gate.health,
    doors: Object.fromEntries(Object.entries(state.doors).map(([id, d]) => [id, { health: d.health, max: d.max, reinforced: d.reinforced }])),
    charge: state.charge,
    capacity: state.capacity, // Session 20: the power unit's capacity (a cell raises it)
    floods: state.floods.map((f) => f.built),
    turret: { ...state.turret },
    aidBox: { ...state.aidBox }, // Session 20
  };
}

export function loadStation(state, d) {
  d.segments.forEach((s, i) => {
    const seg = state.segments[i];
    if (!seg) return;
    seg.health = s.health;
    seg.barricade.built = s.barricade.built;
    seg.barricade.health = s.barricade.health;
    seg.spike.built = s.spike.built;
    seg.spike.durability = s.spike.durability;
  });
  state.gate.health = d.gate;
  for (const [id, door] of Object.entries(d.doors)) Object.assign(state.doors[id], door);
  if (d.capacity) state.capacity = d.capacity; // Session 20
  state.charge = d.charge;
  d.floods.forEach((built, i) => {
    if (state.floods[i]) state.floods[i].built = built;
  });
  Object.assign(state.turret, d.turret);
  if (d.aidBox) state.aidBox = { ...d.aidBox }; // Session 20
}

// Vehicles by id (their placement rebuilds from the seed).
export function saveVehicles(list) {
  return list.map((v) => ({ id: v.id, door: v.searched.door, boot: v.searched.boot, bonnet: v.bonnetUp, battery: v.hasBattery, flat: v.flat, alarm: v.alarmArmed, seen: v.seen, hurt: v.hurt ?? 0, wrecked: v.wrecked ?? false }));
}

export function loadVehicles(list, d) {
  const byId = new Map(list.map((v) => [v.id, v]));
  for (const s of d) {
    const v = byId.get(s.id);
    if (!v) continue;
    v.searched.door = s.door;
    v.searched.boot = s.boot;
    v.opened.door = s.door;
    v.opened.door2 = s.door;
    v.opened.boot = s.boot;
    v.bonnetUp = s.bonnet;
    v.hasBattery = s.battery;
    v.flat = s.flat;
    v.alarmArmed = s.alarm;
    v.seen = s.seen;
    // Session 14: damage and wrecks (older saves have none). Game redraws wrecks.
    v.hurt = s.hurt ?? 0;
    v.wrecked = s.wrecked ?? false;
  }
}

export function saveSigils(list) {
  // M9.2: hold and known (optional: older saves have neither).
  return list.map((s) => ({ x: s.x, z: s.z, y: s.y, groundId: s.groundId, clearingId: s.clearingId, raised: s.raised, hold: s.hold ?? 0, known: Boolean(s.known), firstSigil: Boolean(s.firstSigil) }));
}

export function saveRevisits(revisits) {
  return revisits.visited.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
}

export function loadRevisits(revisits, d) {
  for (const i of d) if (i < revisits.visited.length) revisits.visited[i] = true;
}

// A save is usable if it's this version and has what we need.
export function validSave(d) {
  return Boolean(d && d.version === SAVE_VERSION && d.seed !== undefined && d.clock && d.player && d.station);
}
