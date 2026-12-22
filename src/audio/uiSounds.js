// The menus', the map's and the ledger's small sounds (Dec 22, the Part One audit A4): a tick as the focus moves, a
// press as something opens, a page laid over as it closes. Watches what's open and where its focus is, once a frame,
// so no menu has to remember to ask. Pure (play is given).

export class UiSounds {
  // play(name): Sfx.play.
  constructor(play) {
    this.play = play;
    this.was = null;
  }

  // open: the ids of what's up now, in any order. focus: anything that changes as the choice does (a string).
  update(open, focus) {
    const now = { ids: open, focus };
    const was = this.was;
    this.was = now;
    if (!was) return null;
    const opened = open.some((id) => !was.ids.includes(id));
    const closed = was.ids.some((id) => !open.includes(id));
    const name = opened ? 'uiPick' : closed ? 'uiBack' : open.length && focus !== was.focus ? 'uiMove' : null;
    if (name) this.play(name);
    return name;
  }
}
