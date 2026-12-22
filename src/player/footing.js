// What's under Tom's feet (Dec 22: his footsteps): 'wood' (a cabin's floor, a
// tower's boards), 'road' (the old asphalt), 'grass' (brush off the pathways)
// or 'dirt' (a pathway, a clearing, a cave).
//
// player: { position, platform, undergrowth, ground }. ctx: { layout (the
// station's, for its cabin and garage), roads (world/road.js lines, with
// `half`: metres from the middle that are still asphalt) }.

import { zoneOf } from '../base/stationLayout.js';
import { roadDistance } from '../world/road.js';

const EARTH_ROOMS = new Set(['bigfootCave', 'mineshaft', 'placeBeyond']); // rooms with no floor laid

export function surfaceAt(player, ctx = {}) {
  const pl = player.platform;
  if (pl) return EARTH_ROOMS.has(pl.room) ? 'dirt' : 'wood';
  const { x, z } = player.position;
  if (ctx.layout && zoneOf(ctx.layout, x, z) >= 2) return 'wood';
  for (const r of ctx.roads ?? []) if (roadDistance(r.line, x, z).distance < r.half) return 'road';
  if (player.undergrowth > 0.35) return 'grass';
  return (player.ground?.dirtAt?.(x, z) ?? 1) > 0.3 ? 'dirt' : 'grass';
}
