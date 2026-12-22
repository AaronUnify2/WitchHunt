// Tom wakes in the comms room (Dec 18, the opening's second cutscene, opening.wake; Aaron's picks: about 20 s,
// the emergency band as subtitles over static, an alert crawl on the three CRTs, the kids asleep in the room).
// Pure helpers for story/FirstDay.js, which plays it:
//  - The scene's people are its own actors (Ellen in the desk chair, Wyatt and Junie asleep in the bunks), so
//    the station's family figures are hidden while it plays and shown again exactly as they were when it's done,
//    skipped or not (holdFamily / restoreFamily). Nothing else about them changes: their places, colliders,
//    poses and FamilyTalk are untouched.
//  - Its anchors: the cabin's middle and Ellen's chair, on the cabin's floor (cutscene anchors stand on the
//    ground unless lifted by dy).
//  - Skipped before Ellen's line (day1.01) was said, it's said after (as the tower's view does with its lines:
//    a new player must be able to skip it and miss nothing); day1.02 follows either way (Session 16).

// Hide the figures for the scene: returns what each was showing, for restoreFamily.
export function holdFamily(meshes) {
  const was = (meshes ?? []).map((m) => Boolean(m.visible));
  for (const m of meshes ?? []) m.visible = false;
  return was;
}

// Show them again as they were (was: holdFamily's answer). Safe to call twice, or with nothing held.
export function restoreFamily(meshes, was) {
  if (!was) return;
  (meshes ?? []).forEach((m, i) => {
    if (i < was.length) m.visible = was[i];
  });
}

// The scene's anchors: { comms (the cabin's middle), ellen (her chair) }, each { x, z, yaw: 0, dy } with dy
// lifting it from the ground there to the cabin's floor. cabin: the layout's; floorY: the floor's height;
// groundAt(x, z): the ground's.
export function wakeAnchors(cabin, floorY, groundAt) {
  const on = (x, z) => ({ x, z, yaw: 0, dy: floorY - groundAt(x, z) });
  const chair = cabin.chair ?? { x: cabin.desk.x, z: cabin.desk.z + 0.75 };
  return { comms: on(cabin.x, cabin.z), ellen: on(chair.x, chair.z) };
}

// The lines that play as it ends: Ellen's instruction always; her wake-up line first if it was skipped before
// she'd said it (Dec 21: the scene says it in four parts, day1.01a to d). heard: the dialogue's heard ids (a Set).
export function linesAtEnd(skipped, heard) {
  return skipped && !heard?.has('day1.01') && !heard?.has('day1.01d') ? ['day1.01', 'day1.02'] : ['day1.02'];
}

// Dec 21 (no fade as it ends): where the scene leaves them, for the station's own figures to stand in the same places:
// [Ellen in her chair, turned to Tom; Wyatt and Junie on their feet by the bunks], each { x, z, facing, pose }.
// scene: the cutscene's data (its last moves are the kids' places); tom: { x, z }.
export function openingSpots(cabin, scene, tom) {
  const chair = cabin.chair ?? { x: cabin.desk.x, z: cabin.desk.z + 0.75 };
  const toTom = (p) => Math.atan2(tom.x - p.x, tom.z - p.z);
  const kid = (id) => {
    const to = scene.tracks.filter((e) => e.do === 'move' && e.actor === id).pop().to;
    const p = { x: cabin.x + to[0], z: cabin.z - to[2] };
    return { ...p, facing: toTom(p), pose: 'stand' };
  };
  return [{ x: chair.x, z: chair.z, facing: toTom(chair), pose: 'chair' }, kid('wyatt'), kid('junie')];
}
