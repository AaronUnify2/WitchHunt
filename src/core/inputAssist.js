// The one-handed options (Dec 22), all off till they're turned on in Settings. They sit between the buttons and
// the game: everything asks Input about actions, so changing what counts as held here reaches all of it. Pure.
//  - aimToggle: the aim button turns aiming on and off instead of being held.
//  - tapInteract: once a "Hold X" has started filling, X can be let go and it carries on. X again (or walking off,
//    or a hit) stops it.
//  - steer: walking sideways turns the view, gently, and sidesteps less: one stick gets Tom about.
// (Auto-sprint is the Player's, keeping the trigger held for shot after shot the Weapons'.)

import { holds } from '../player/HoldAction.js';

export class InputAssist {
  // cfg: config.input.assist.
  constructor(cfg) {
    this.cfg = cfg;
    this.aimToggle = false;
    this.tapInteract = false;
    this.steer = false;
    this.live = false; // Tom's on his feet and in the player's hands (Game sets it each frame): else all of it's plain
    this.clear();
  }

  clear() {
    this.aimOn = false;
    this.aimHeld = false;
    this.carrying = false;
    this.interactHeld = false;
    this.idle = 0;
  }

  // down: the set of actions held this frame (changed in place).
  apply(dt, down) {
    if (!this.live) {
      this.clear();
      this.aimHeld = down.has('aim'); // held as it goes live: not a fresh press
      this.interactHeld = down.has('interact');
      return;
    }
    const aim = down.has('aim');
    if (this.aimToggle) {
      if (aim && !this.aimHeld) this.aimOn = !this.aimOn;
      if (down.has('sprint')) this.aimOn = false; // running lowers it
      if (this.aimOn) down.add('aim');
      else down.delete('aim');
    } else this.aimOn = false;
    this.aimHeld = aim;

    const use = down.has('interact');
    if (this.tapInteract) {
      if (use) {
        // A fresh press while it's carrying on stops it (and isn't itself a press of anything).
        if (this.carrying && !this.interactHeld) {
          this.carrying = false;
          this.stopped = true;
        }
        if (this.stopped) down.delete('interact');
      } else {
        this.stopped = false;
        if (this.interactHeld && holds.filling) {
          this.carrying = true;
          this.idle = 0;
        }
        if (this.carrying) {
          this.idle = holds.filling ? 0 : this.idle + dt;
          if (holds.done || this.idle > this.cfg.carrySeconds) this.carrying = false;
          else down.add('interact');
        }
      }
    } else this.carrying = false;
    this.interactHeld = use;
    holds.filling = false;
    holds.done = false;
  }

  // move: { x, y } this frame. Returns { move, turn }: the move to use, and radians to turn the view right.
  steerMove(dt, move, aiming) {
    if (!this.steer || !this.live) return { move, turn: 0 };
    const c = this.cfg.steer;
    const turn = move.x * Math.abs(move.x) * c.degreesPerSecond * (aiming ? c.aiming : 1) * (Math.PI / 180) * dt;
    return { move: { x: move.x * c.sidestep, y: move.y }, turn };
  }
}
