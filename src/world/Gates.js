// The cluster's gates in play (M9.1; DESIGN.md "Fixed opening cluster":
// the soft-gated path order). Each gate (world/gates.js) blocks Tom on its
// path until its story progress flag is set, then opens for good (unless
// the debug menu clears the flag). Walking into a shut one tells you why.
// The checkpoint's gate is the cordon's; this opens and shuts it too. Dec 27 (a new player found it "shut, nobody's
// answering", then simply open): once the outpost's cleared Tom raises it himself (hold X, or ride the quad up to it).

import { gateCollider, distanceToSegment } from './gates.js';
import { GateProps } from '../render/GateProps.js';
import { HoldAction } from '../player/HoldAction.js';

export class Gates {
  constructor(cfg, bus) {
    this.cfg = cfg;
    this.gc = cfg.map.gates;
    this.bus = bus;
    this.hud = { prompt: '', progress: 0 }; // (the checkpoint's)
    this.hold = new HoldAction();
    this.hold.init();
  }

  // ctx: { world, colliders, player, progress (StoryProgress), notify(text), sfx }.
  init(scene, ctx) {
    this.world = ctx.world;
    this.player = ctx.player;
    this.progress = ctx.progress;
    this.notify = ctx.notify;
    this.sfx = ctx.sfx;
    const ground = this.world.ground;
    this.list = this.world.gates.map((g) => {
      const collider = g.kind === 'checkpoint' ? this.world.cordon.gateCollider : gateCollider(g, this.gc, (x, z) => ground.heightAt(x, z));
      if (g.kind !== 'checkpoint') ctx.colliders.insert(collider);
      // The torch's glare check sees a shut gate's frame and sign (Aaron:
      // they glared up close); off once it's open and swung aside.
      const glare = g.kind === 'pipeGate' || g.kind === 'chainGate' || g.kind === 'fenceRip' ? { x: g.x, z: g.z, r: 0.05, vr: this.gc[g.kind].width / 2, top: ground.heightAt(g.x, g.z) + this.gc[g.kind].height + 0.5, noBody: true, glareOnly: true } : null;
      if (glare) ctx.colliders.insert(glare);
      return { ...g, collider, glare, open: false, told: 0 };
    });
    this.props = new GateProps(this.gc, this.cfg.landmarks);
    this.props.init(scene, this.list, ground);
    this.sync();
    this.unsubscribers = [this.bus.on('story:flag', () => this.sync())];
  }

  // Its flag's up; the checkpoint's has to be raised as well.
  isOpen(g) {
    const has = (f) => this.progress.has(f);
    return has(g.opensOn) && (g.kind !== 'checkpoint' || has('checkpointRaised') || has('crossedCordon'));
  }

  // The checkpoint's, ready to be raised: Tom at it holds X; on the quad he only has to pull up to it.
  updateRaise(dt, input) {
    const g = this.list.find((x) => x.kind === 'checkpoint');
    const p = this.player.position;
    const at = g && !g.open && this.progress.has(g.opensOn) && distanceToSegment(g.collider, p.x, p.z) < this.gc.raise.range + (this.player.riding ? 1.5 : 0);
    const X = input?.activeDevice === 'gamepad' ? 'X' : 'E';
    const done = this.hold.update(dt, at ? g.id : null, Boolean(input?.isDown?.('interact')), this.gc.raise.seconds);
    this.hud.prompt = at && !this.player.riding ? `Hold ${X}: raise the gate` : '';
    this.hud.progress = this.hold.progress;
    if (!at || !(done || this.player.riding)) return;
    this.hud.prompt = '';
    this.hud.progress = 0;
    this.sfx?.play('door', g);
    this.progress.setFlag('checkpointRaised');
    this.sync();
  }

  // Every gate open or shut as its flag says.
  sync() {
    for (const g of this.list) {
      const open = this.isOpen(g);
      if (open === g.open && g.synced) continue;
      g.open = open;
      g.synced = true;
      g.collider.off = open;
      if (g.glare) g.glare.off = open;
      if (g.kind === 'checkpoint') this.world.cordon.setCheckpointOpen(open);
      else this.props.setOpen(g.id, open);
    }
  }

  update(dt, playing, input = null) {
    if (!playing) {
      this.hud.prompt = '';
      return;
    }
    this.updateRaise(dt, input);
    const p = this.player.position;
    for (const g of this.list) {
      g.told = Math.max(0, g.told - dt);
      if (g.open || g.told > 0 || this.progress.has(g.opensOn)) continue;
      if (Math.hypot(p.x - g.x, p.z - g.z) > g.half + 10) continue;
      if (distanceToSegment(g.collider, p.x, p.z) > this.gc.bumpDistance) continue;
      g.told = this.gc.bumpCooldown;
      // Dec 22 (the text audit): one with a sign on it has said so: its chain rattles.
      if (g.rattles) this.sfx?.play('fenceHit', g);
      else this.notify(g.locked);
    }
  }

  overlayLine() {
    return `gates ${this.list.map((g) => `${g.id}:${g.open ? 'open' : 'shut'}`).join(' ')}`;
  }

  dispose() {
    for (const off of this.unsubscribers) off();
    this.props.dispose();
  }
}
