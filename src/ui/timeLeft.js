// The clock under the map (ui/MapUi.js), inside and out: how long till dusk or dawn.

import { timeUntilTurn } from '../world/Interiors.js';

// "dusk in 2h 48m" (pure).
export function timeLeftText(clockCfg, clock) {
  const { until, hours } = timeUntilTurn(clockCfg, clock.phase, clock.hourOfDay);
  const mins = Math.max(0, Math.round(hours * clockCfg.minutesPerHour));
  const h = Math.floor(mins / clockCfg.minutesPerHour);
  const m = mins % clockCfg.minutesPerHour;
  const left = h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
  return `${until} in ${left}`;
}
