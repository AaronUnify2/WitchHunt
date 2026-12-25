// Placeholder HUD (DESIGN.md "HUD" layout; the final pixel-font HUD is
// Session 19): crosshair and hit marker in the centre; health (10
// segments) and the three armour bars bottom left; weapon, ammo, reload
// and first aid kits bottom right; a red edge when hurt; the death screen.
// M4: the dig prompt and its progress bar under the crosshair, and a short
// feed of what you just picked up.
// M6: the station-under-attack banner top centre, with an arrow home, and
// the stealth eye over the health bar.

const ARMOUR_TYPES = ['ballistic', 'energy', 'nature'];

import { readSeconds } from './Toast.js';

// The way to `at` from a view { x, z, yaw }: radians, 0 straight ahead, + to the right.
export function bearingFrom(view, at) {
  const dx = at.x - view.x;
  const dz = at.z - view.z;
  const ahead = dx * -Math.sin(view.yaw) + dz * -Math.cos(view.yaw);
  const right = dx * Math.cos(view.yaw) + dz * -Math.sin(view.yaw);
  return Math.atan2(right, ahead);
}

// 'empty', 'low' (this fraction of the magazine or less) or ''. A gun that holds one or two is never 'low'.
export function ammoLevel(mag, magSize, low) {
  if (mag <= 0) return 'empty';
  return magSize > 2 && mag <= Math.max(1, magSize * low) ? 'low' : '';
}

// Dec 22 (stealth): the eye, shut, half open and wide.
const EYES = `
  <svg class="hud-eye-hidden" viewBox="0 0 32 18" aria-hidden="true"><path d="M3 7 Q16 17 29 7"/><path d="M8 11.5 L6 15 M16 13 L16 17 M24 11.5 L26 15"/></svg>
  <svg class="hud-eye-wary" viewBox="0 0 32 18" aria-hidden="true"><path d="M3 9 Q16 4 29 9 Q16 16 3 9 Z"/><circle cx="16" cy="9.6" r="2.6"/></svg>
  <svg class="hud-eye-seen" viewBox="0 0 32 18" aria-hidden="true"><path d="M2 9 Q16 -5 30 9 Q16 23 2 9 Z"/><circle cx="16" cy="9" r="4.6"/></svg>`;

// Pixels from the middle to the crosshair's ticks: the hip spread (degrees) on a screen `height` px high.
export function crosshairGap(weapon, fov, height, cfg) {
  if (weapon.kind !== 'hitscan') return cfg.gap;
  const half = Math.tan((weapon.spreadDegrees * Math.PI) / 180) / Math.tan((fov * Math.PI) / 360);
  return Math.round(Math.max(cfg.gap, Math.min(cfg.maxGap, (half * height) / 2)));
}

// 'Searching…': a prompt for something he's already doing (pure).
export function underWay(prompt) {
  return prompt.endsWith('…');
}

export class Hud {
  constructor(hudConfig) {
    this.cfg = hudConfig;
  }

  init(root) {
    const segments = Array.from({ length: this.cfg.healthSegments }, () => '<span class="hud-seg"></span>').join('');
    const armour = ARMOUR_TYPES.map((t) => `<div class="hud-armour hud-armour-${t}"><span></span></div>`).join('');
    this.el = document.createElement('div');
    this.el.className = 'hud hidden';
    this.el.innerHTML = `
      <div class="hud-hurt"></div>
      <svg class="hud-hurt-from" viewBox="-100 -100 200 200"><path d="M -32 -89 A 94.6 94.6 0 0 1 32 -89"/></svg>
      <div class="hud-shield"></div>
      <div class="hud-shield-hit"></div>
      <div class="hud-crosshair"></div>
      <div class="hud-hitmarker"></div>
      <div class="hud-eye at-cross">${EYES}</div>
      <div class="hud-prompt"></div>
      <div class="hud-dig"><span></span></div>
      <div class="hud-pickups"></div>
      <div class="hud-station hidden"></div>
      <div class="hud-boss hidden"><div class="hud-boss-name">THE WITCH</div><div class="hud-boss-bar"><span></span><i class="hud-boss-shield"></i></div></div>
      <div class="hud-scramble hidden"><div class="hud-scramble-text">SCRAMBLED</div><div class="hud-scramble-bar"><span></span></div></div>
      <div class="hud-alarm hidden"><span class="hud-alarm-arrow">&#9650;</span><span class="hud-alarm-text"></span></div>
      <div class="hud-vitals">
        <div class="hud-eye">${EYES}</div>
        <div class="hud-heal">+</div>
        <div class="hud-health">${segments}</div>
        ${armour}
        <div class="hud-battery"></div>
        <div class="hud-stamina"><span></span></div>
      </div>
      <div class="hud-weapon">
        <div class="hud-weapon-name"></div>
        <div class="hud-ammo"></div>
        <div class="hud-reload"><span></span></div>
        <div class="hud-saw"><div class="hud-saw-row"><em>HEAT</em><i class="hud-saw-heat"><span></span></i></div><div class="hud-saw-row"><em>EDGE</em><i class="hud-saw-edge"><span></span></i></div></div>
        <div class="hud-kits"></div>
      </div>
      <div class="hud-death hidden">
        <h2>YOU DIED</h2>
        <p class="hud-death-reason"></p>
        <p class="hud-death-stats"></p>
        <p class="hud-death-prompt">A / Enter: start a new run</p>
      </div>
    `;
    root.appendChild(this.el);
    const q = (sel) => this.el.querySelector(sel);
    this.hurtEl = q('.hud-hurt');
    this.hurtFromEl = q('.hud-hurt-from'); // Dec 22: a red arc toward whatever hit him
    this.shieldEl = q('.hud-shield'); // Dec 22: the alien shield round him (combat/AlienShield.js)
    this.shieldHitEl = q('.hud-shield-hit');
    this.batteryEl = q('.hud-battery');
    this.staminaEl = q('.hud-stamina');
    this.staminaBarEl = q('.hud-stamina span');
    this.crosshairEl = q('.hud-crosshair');
    this.hitEl = q('.hud-hitmarker');
    this.promptEl = q('.hud-prompt');
    this.digEl = q('.hud-dig');
    this.digBarEl = q('.hud-dig span');
    this.pickupsEl = q('.hud-pickups');
    this.stationEl = q('.hud-station');
    this.alarmEl = q('.hud-alarm');
    this.bossEl = q('.hud-boss');
    this.bossBarEl = q('.hud-boss-bar span');
    this.bossNameEl = q('.hud-boss-name');
    this.bossShieldEl = q('.hud-boss-shield');
    this.scrambleEl = q('.hud-scramble');
    this.scrambleBarEl = q('.hud-scramble-bar span');
    this.alarmArrowEl = q('.hud-alarm-arrow');
    this.alarmTextEl = q('.hud-alarm-text');
    this.pickupLines = []; // { text, timer }
    this.healEl = q('.hud-heal');
    this.eyeEl = q('.hud-vitals .hud-eye'); // Dec 22 (stealth): hidden, one of them wondering, seen
    this.crossEyeEl = q('.hud-eye.at-cross');
    this.healthEl = q('.hud-health');
    this.segEls = [...this.el.querySelectorAll('.hud-seg')];
    this.armourEls = Object.fromEntries(ARMOUR_TYPES.map((t) => [t, q(`.hud-armour-${t} span`)]));
    this.weaponNameEl = q('.hud-weapon-name');
    this.ammoEl = q('.hud-ammo');
    this.reloadEl = q('.hud-reload');
    this.reloadBarEl = q('.hud-reload span');
    this.sawEl = q('.hud-saw'); // Session 28: the chainsaw's heat and edge
    this.sawHeatEl = q('.hud-saw-heat span');
    this.sawEdgeEl = q('.hud-saw-edge span');
    this.kitsEl = q('.hud-kits');
    this.deathEl = q('.hud-death');
    this.deathStatsEl = q('.hud-death-stats');
    this.deathTitleEl = q('.hud-death h2');
    this.deathReasonEl = q('.hud-death-reason');
    this.hitTimer = 0;
    this.hurtTimer = 0;
    this.hurtLevel = 1;
    this.hurtFrom = null; // { x, z, t }
    this.last = {}; // only touch the DOM when a value changes
  }

  show(visible) {
    this.el.classList.toggle('hidden', !visible);
    this.alarmEl.classList.toggle('hud-off', !visible); // (it stands in the column of messages: Game.initUi)
    document.body.classList.toggle('hud-up', visible); // Dec 22: subtitles stand clear of it
  }

  // helmet (Dec 22): it rang off a helmet: grey.
  hitMarker(killed, headshot, helmet = false) {
    this.hitTimer = this.cfg.hitMarkerSeconds * (killed ? 1.6 : 1);
    this.last.hit = 'on'; // so update() clears it when the timer runs out
    this.hitEl.className = `hud-hitmarker on${killed ? ' kill' : ''}${headshot ? ' head' : ''}${helmet ? ' helmet' : ''}`;
  }

  // Dec 22: share: the hit as a fraction of full health (how red the edges go). armoured: the armour took most of
  // it (greyer). from: { x, z }, where it came from (the arc turns to stay on it), or null.
  hurt({ share = 0.15, armoured = false, from = null } = {}) {
    const h = this.cfg.hurt;
    this.hurtTimer = this.cfg.hurtVignetteSeconds;
    this.hurtLevel = Math.min(1, h.least + share * h.perShare);
    this.set('hurtArmoured', armoured, (a) => this.hurtEl.classList.toggle('armoured', a));
    if (from) this.hurtFrom = { x: from.x, z: from.z, t: h.arcSeconds };
  }

  // Dec 22: the alien shield: its battery (in cells, only while he has it), and the shield seen
  // from inside: its lattice at the edges of the view, bright where something's just hit it.
  // s: AlienShield.view, or null.
  updateShield(s, view) {
    this.set('battery', s ? s.cells : 0, (n) => {
      this.batteryEl.innerHTML = `${'<i><span></span></i>'.repeat(n)}${n ? '<b><span></span></b>' : ''}`;
      this.batteryEls = [...this.batteryEl.querySelectorAll('i span')];
      this.xpEl = this.batteryEl.querySelector('b');
      this.last.xpAt = undefined;
      this.last.batteryAt = undefined;
    });
    if (s) {
      this.set('batteryAt', Math.round(s.charge * 100), () => this.batteryEls.forEach((el, i) => (el.style.width = `${Math.round(Math.max(0, Math.min(1, s.charge * s.cells - i)) * 100)}%`)));
      this.set('batteryLow', !s.ready, (low) => this.batteryEl.classList.toggle('low', low));
      // Part Two: experience, a line under the cells (none once there's nothing left to buy); enough of it, the lot glows.
      this.set('xpAt', s.xp === null || s.xp === undefined ? -1 : Math.round(s.xp * 100), (v) => {
        if (!this.xpEl) return;
        this.xpEl.style.display = v < 0 ? 'none' : '';
        this.xpEl.firstChild.style.width = `${Math.max(0, v)}%`;
      });
      this.set('xpBuy', Boolean(s.buy), (on) => this.batteryEl.classList.toggle('buy', on));
    }
    const flash = s?.flash ?? 0;
    const o = this.cfg.shield;
    this.set('shield', s ? ((s.up ? o.up : 0) + o.flash * flash).toFixed(2) : '0', (v) => (this.shieldEl.style.opacity = v));
    this.set('shieldHit', s?.from ? flash.toFixed(2) : '0', (v) => (this.shieldHitEl.style.opacity = v));
    if (!s?.from || flash <= 0 || !view) return;
    const b = bearingFrom(view, s.from);
    this.shieldHitEl.style.setProperty('--x', `${(50 + 46 * Math.sin(b)).toFixed(0)}%`);
    this.shieldHitEl.style.setProperty('--y', `${(50 - 46 * Math.cos(b)).toFixed(0)}%`);
  }

  updateHurtFrom(dt, view) {
    const f = this.hurtFrom;
    if (!f) return;
    f.t -= dt;
    if (f.t <= 0 || !view) {
      this.hurtFrom = null;
      this.hurtFromEl.style.opacity = 0;
      return;
    }
    this.hurtFromEl.style.opacity = Math.min(1, (f.t / this.cfg.hurt.arcSeconds) * 1.6).toFixed(2);
    this.hurtFromEl.style.transform = `rotate(${bearingFrom(view, f).toFixed(3)}rad)`;
  }

  // A line in the pickup feed, e.g. "+4 shotgun shells".
  pickup(text) {
    // Nov 15 (the toasts and cards pass, Aaron approved): as long as it takes to read (the toasts' rule), never
    // under pickupSeconds: a long line ("Earl's keys (a brass tag...)") was gone in 2.5 s like "+4 shells".
    this.pickupLines.push({ text, timer: Math.max(this.cfg.pickupSeconds, readSeconds(text, this.cfg.pickupRead)) });
    while (this.pickupLines.length > this.cfg.pickupLines) this.pickupLines.shift();
    this.renderPickups();
  }

  renderPickups() {
    this.pickupsEl.innerHTML = '';
    for (const line of this.pickupLines) {
      const div = document.createElement('div');
      div.textContent = line.text;
      this.pickupsEl.appendChild(div);
    }
  }

  updatePickups(dt) {
    if (this.pickupLines.length === 0) return;
    if (this.hold?.()) return; // Nov 15: held while a card, a paper or a cutscene is up (Game sets hold)
    for (const line of this.pickupLines) line.timer -= dt;
    const before = this.pickupLines.length;
    this.pickupLines = this.pickupLines.filter((l) => l.timer > 0);
    if (this.pickupLines.length !== before) this.renderPickups();
  }

  // title / reason: e.g. the station falling (M5) instead of dying.
  // M5: the station strip under the minimap (html, or null to hide it).
  station(html) {
    this.set('station', html, (h) => {
      this.stationEl.classList.toggle('hidden', !h);
      if (h) this.stationEl.innerHTML = h;
    });
  }

  // M6: the alarm banner. text: null to hide. angle: radians, the way home
  // relative to where you're facing (0 straight ahead, + to the right).
  alarm(text, angle = 0) {
    this.set('alarm', text, (t) => {
      this.alarmEl.classList.toggle('hidden', !t);
      if (t) this.alarmTextEl.textContent = t;
    });
    if (text) this.set('alarmAngle', Math.round(angle * 20) / 20, (a) => (this.alarmArrowEl.style.transform = `rotate(${a}rad)`));
  }

  // M7: the witch's health bar, top centre, while you're fighting her.
  // fraction: 0..1, or null to hide it.
  // Nov 16 (the grey's fight): opts { name, shield (0..1: a blue bar over the health, Halo-style) }.
  // Nov 25 (the Pile): opts.owner (default 'witch'): one fight's null doesn't hide another's bar.
  boss(fraction, opts = null) {
    const owner = opts?.owner ?? 'witch';
    if (fraction === null) {
      if (this.bossOwner && this.bossOwner !== owner) return;
      this.bossOwner = null;
    } else this.bossOwner = owner;
    const f = fraction === null ? null : Math.round(fraction * 200) / 200;
    this.set('boss', f, (v) => {
      this.bossEl.classList.toggle('hidden', v === null);
      if (v !== null) this.bossBarEl.style.width = `${v * 100}%`;
    });
    this.set('bossName', fraction === null ? null : (opts?.name ?? 'THE WITCH'), (v) => {
      if (v !== null) this.bossNameEl.textContent = v;
    });
    const sh = opts?.shield === undefined || fraction === null ? 0 : Math.round(opts.shield * 200) / 200;
    this.set('bossShield', sh, (v) => (this.bossShieldEl.style.width = `${v * 100}%`));
  }

  // Nov 16 (the grey's mind scramble ray): seconds of it left (of `of`), or null.
  scramble(left, of = 5) {
    const v = left === null || left <= 0 ? null : Math.round((left / of) * 100) / 100;
    this.set('scramble', v, (k) => {
      this.scrambleEl.classList.toggle('hidden', k === null);
      document.body.classList.toggle('scrambled', k !== null);
      if (k !== null) this.scrambleBarEl.style.width = `${k * 100}%`;
    });
  }

  showDeath(kills, title = 'YOU DIED', reason = '') {
    this.deathTitleEl.textContent = title;
    this.deathReasonEl.textContent = reason;
    this.deathStatsEl.textContent = kills > 0 ? `You stopped ${kills} of the dead` : '';
    this.deathEl.classList.remove('hidden');
  }

  hideDeath() {
    this.deathEl.classList.add('hidden');
  }

  set(key, value, apply) {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply(value);
  }

  // s: { health, armour, weapons, inventory, device, dig: { prompt, progress } }
  update(dt, s) {
    this.updatePickups(dt);
    this.hitTimer = Math.max(0, this.hitTimer - dt);
    if (this.hitTimer === 0) this.set('hit', 'off', () => (this.hitEl.className = 'hud-hitmarker'));
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    const lowPulse = s.health.value <= this.cfg.lowHealth ? 0.25 + 0.15 * Math.sin(performance.now() / 180) : 0;
    this.hurtEl.style.opacity = Math.max((this.hurtTimer / this.cfg.hurtVignetteSeconds) * this.hurtLevel, lowPulse).toFixed(2);
    this.updateHurtFrom(dt, s.view);
    this.updateShield(s.shield ?? null, s.view);
    // Dec 22: his breath, only while it's not full.
    if (s.stamina) {
      const left = Math.round(s.stamina.fraction * 100);
      this.set('stamina', left, (v) => (this.staminaBarEl.style.width = `${v}%`));
      this.set('staminaOn', left < 100 && s.view?.onFoot !== false, (on) => this.staminaEl.classList.toggle('on', on));
      this.set('staminaLow', !s.stamina.canStart, (low) => this.staminaEl.classList.toggle('low', low));
    }

    const lit = Math.ceil((s.health.value / s.health.cfg.max) * this.segEls.length);
    this.set('health', lit, (n) => this.segEls.forEach((el, i) => el.classList.toggle('on', i < n)));
    this.set('low', s.health.value <= this.cfg.lowHealth, (low) => this.healthEl.classList.toggle('low', low));
    this.set('healing', s.health.healing, (h) => this.healEl.classList.toggle('on', h));
    // M6: the stealth eye (DESIGN.md "HUD": bottom left, when hidden).
    // Dec 22: it closes while he's hidden, half opens as one stops to look, and opens wide when it's seen him.
    // Dec 25: with a hatchet in his hand it's by the crosshair instead, crouched or not (combat/stealth.js throwEye).
    const atCross = s.throwEye !== undefined;
    this.set('eye', atCross ? '' : s.eye ?? '', (e) => (this.eyeEl.dataset.eye = e));
    this.set('throwEye', s.throwEye ?? '', (e) => (this.crossEyeEl.dataset.eye = e));
    for (const t of ARMOUR_TYPES) {
      this.set(`armour-${t}`, Math.round(s.armour.fraction(t) * 100), (pct) => (this.armourEls[t].style.width = `${pct}%`));
    }

    const w = s.weapons;
    const st = w.state;
    // Dec 22 (the text audit): what he's just brought to hand, then it fades (style.css): the gun's in his hands.
    this.set('weapon', w.weapon.name, (name) => {
      this.weaponNameEl.textContent = name;
      this.weaponNameEl.classList.remove('told');
      void this.weaponNameEl.offsetWidth; // start it over
      this.weaponNameEl.classList.add('told');
    });
    // Session 20: the ammo type, when it's not the gun's own (a purple shell for alien).
    const typeDef = st.usesAmmo ? w.cfg.ammoTypes?.[st.loaded] : null;
    const chosenDef = st.usesAmmo && st.chosen !== st.loaded ? w.cfg.ammoTypes?.[st.chosen] : null;
    const typeText = typeDef ? `  \u25AE ${typeDef.name}` : '';
    const nextText = st.usesAmmo && st.chosen !== st.loaded ? `  (next: ${chosenDef?.name ?? 'normal'})` : '';
    // Session 28: the chainsaw in hand: how hot it is, how sharp the chain is.
    const saw = s.saw ?? null;
    this.set('saw', Boolean(saw), (on) => this.sawEl.classList.toggle('on', on));
    if (saw) {
      this.set('sawHeat', Math.round(saw.heat * 50), (v) => (this.sawHeatEl.style.width = `${v * 2}%`));
      this.set('sawEdge', Math.round(saw.sharp * 50), (v) => (this.sawEdgeEl.style.width = `${v * 2}%`));
      this.set('sawState', `${saw.stalled ? 'stalled' : saw.heat > 0.75 ? 'hot' : ''} ${saw.sharp <= 0.25 ? 'dull' : ''}`, (c) => (this.sawEl.dataset.state = c.trim()));
    }
    const sawText = saw ? (saw.stalled ? 'OVERHEATED' : `chain: ${saw.edge}`) : '';
    const thrown = w.weapon.kind === 'thrown' ? `${s.inventory.dynamite ?? 0} stick${(s.inventory.dynamite ?? 0) === 1 ? '' : 's'}` : ''; // Session 27: dynamite
    const flaring = w.weapon.kind === 'flare' ? `${s.inventory.flares} flare${s.inventory.flares === 1 ? '' : 's'}` : ''; // Dec 23: the flare gun
    const axes = w.weapon.kind === 'hatchet' ? `${s.inventory.hatchets} hatchet${s.inventory.hatchets === 1 ? '' : 's'}` : ''; // Dec 25
    this.set('ammo', st.usesAmmo ? `${st.mag} / ${st.reserve}${typeText}${nextText}` : thrown || flaring || axes || sawText, (text) => {
      this.ammoEl.textContent = text;
      this.ammoEl.style.color = typeDef?.hudColor ?? '';
    });
    // Dec 22: amber when there's a quarter left in the gun, red when it's empty.
    this.set('ammoLevel', st.usesAmmo ? ammoLevel(st.mag, st.cfg.magSize, this.cfg.ammoLow) : '', (l) => (this.ammoEl.dataset.level = l));
    this.set('reloading', st.reloading, (r) => this.reloadEl.classList.toggle('on', r));
    if (st.reloading) this.reloadBarEl.style.width = `${Math.round(st.reloadProgress * 100)}%`;
    const pad = s.device === 'gamepad';
    const inv = s.inventory;
    this.set('kits', `${inv.healing}|${pad}|${inv.scrap}|${inv.batteries}|${inv.charges}|${s.chargesPlaced ?? 0}|${flaring ? 0 : inv.flares}|${inv.dynamite ?? 0}`, () => {
      const battery = inv.batteries > 0 ? ` · Battery ×${inv.batteries}` : '';
      const placed = s.chargesPlaced ? ` (${s.chargesPlaced} planted)` : '';
      const charges = inv.charges > 0 || s.chargesPlaced ? ` · Charges ×${inv.charges}${placed}` : '';
      const flares = inv.flares > 0 && !flaring ? ` · Flares ×${inv.flares}` : ''; // M9.1
      const scrap = inv.scrap > 0 ? ` · Scrap ${inv.scrap}` : '';
      const healing = inv.healing > 0 ? `Healing ${inv.healing} (${pad ? 'D-pad →' : 'H'})` : ''; // Dec 22: nothing's said about what he has none of
      const dynamite = inv.dynamite > 0 ? ` · Dynamite ×${inv.dynamite}` : ''; // Session 27
      this.kitsEl.textContent = `${healing}${scrap}${battery}${flares}${charges}${dynamite}`.replace(/^ · /, '');
    });

    let prompt = '';
    if (st.usesAmmo && st.mag === 0 && !st.reloading) prompt = st.reserve > 0 ? `${pad ? 'B' : 'R'}: reload` : `Out of ammo  (${pad ? 'D-pad ↓' : 'G'}: weapons)`; // Dec 21 (Aaron's playtest): point him at the weapon cross
    if (w.choosing) prompt = `Release ${pad ? 'B' : 'R'}: load ${w.ammoName(w.choosing) ?? 'normal rounds'}`; // Session 20
    // Dec 22: hurt and carrying something for it.
    if (!prompt && s.health.value <= this.cfg.lowHealth && !s.health.healing && inv.healing > 0 && s.health.value > 0) prompt = `${pad ? 'D-pad →' : 'H'}: heal`;
    // Dec 22 (the text audit): a hold under way (its words end in …): the bar says it.
    if (s.dig?.prompt) prompt = underWay(s.dig.prompt) ? '' : s.dig.prompt;
    this.set('prompt', prompt, (text) => (this.promptEl.textContent = text));
    const dig = s.dig?.prompt ? s.dig.progress : 0;
    this.set('digging', dig > 0, (on) => this.digEl.classList.toggle('on', on));
    if (dig > 0) this.digBarEl.style.width = `${Math.round(dig * 100)}%`;
    this.set('aiming', w.aiming, (a) => this.crosshairEl.classList.toggle('aiming', a));
    // Dec 22: the crosshair opens to where the gun in hand really throws its shots.
    this.set('gap', crosshairGap(w.weapon, s.view?.fov ?? 70, this.el.clientHeight || 720, this.cfg.crosshair), (g) => this.crosshairEl.style.setProperty('--gap', `${g}px`));
  }

  dispose() {
    this.el.remove();
  }
}
