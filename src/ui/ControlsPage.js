// The controls, for whatever's in his hands (Dec 22): a page off the pause menu and the main menu. Closes on
// B / Esc / A, or a tap. The other device's list is one press away (left / right).

const ON_FOOT = [
  // what it does, controller, keyboard and mouse
  ['Walk', 'Left stick', 'W A S D'],
  ['Look', 'Right stick', 'Mouse'],
  ['Fire, swing', 'RT', 'Left click'],
  ['Aim', 'LT', 'Right click'],
  ['Reload', 'B', 'R'],
  ['Change the ammo', 'Hold B', 'Hold R'],
  ['Next, last weapon', 'RB, LB', 'Wheel, 1 to 8'],
  ['Choose a weapon', 'D-pad down', 'G'],
  ['Use, dig, search', 'Hold X', 'Hold E'],
  ['Heal', 'D-pad right', 'H'],
  ['Flashlight', 'D-pad left', 'L'],
  ['Fire a flare', 'Y', 'F'],
  ['Sprint', 'Click left stick', 'Shift'],
  ['Crouch', 'Click right stick', 'C'],
  ['Jump', 'A', 'Space'],
  ['Map', 'D-pad up', 'M'],
  ['Watch a tape or a feed', 'D-pad down', 'V'],
  ['Pause', 'Menu', 'Esc'],
];
const RIDING = [
  ['Quad: gas', 'RT, or stick forward', 'W'],
  ['Quad: brake, reverse', 'LT, or stick back', 'S'],
  ['Quad: steer', 'Left stick', 'A D'],
  ['Quad: headlight', 'D-pad right', 'H'],
  ['Radio on, off (driving)', 'LB or RB', 'T'],
  ['Quad: get off', 'Hold X, slow', 'Hold E, slow'],
];

// [[what, button], ...] for a device.
export function controlRows(device) {
  const k = device === 'keyboardMouse' ? 2 : 1;
  return [...ON_FOOT, ...RIDING].map((r) => [r[0], r[k]]);
}

const GRACE_MS = 250;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class ControlsPage {
  constructor(onClose) {
    this.onClose = onClose;
    this.isOpen = false;
  }

  init(root) {
    if (typeof document === 'undefined' || !root) return;
    this.el = document.createElement('div');
    this.el.className = 'pause controls-page hidden';
    this.el.innerHTML = '<div class="pause-panel"><h2 class="pause-title">CONTROLS</h2><p class="pause-when"></p><div class="controls-list"></div><p class="pause-hint"></p></div>';
    root.appendChild(this.el);
    this.deviceEl = this.el.querySelector('.pause-when');
    this.listEl = this.el.querySelector('.controls-list');
    this.hintEl = this.el.querySelector('.pause-hint');
    this.onPointerUp = (e) => {
      if (!this.isOpen || now() - this.openedAt < GRACE_MS) return;
      e.preventDefault();
      e.stopPropagation();
      this.close();
    };
    this.el.addEventListener('pointerup', this.onPointerUp);
  }

  open(device = 'gamepad') {
    if (this.isOpen) return;
    this.isOpen = true;
    this.openedAt = now();
    this.device = device;
    this.showing = device;
    this.render();
    this.el?.classList.remove('hidden');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el?.classList.add('hidden');
    this.onClose?.();
  }

  render() {
    if (!this.el) return;
    this.deviceEl.textContent = this.showing === 'keyboardMouse' ? 'Keyboard and mouse' : 'Controller';
    this.listEl.innerHTML = controlRows(this.showing).map(([what, button]) => `<div class="control-row"><span>${what}</span><b>${button}</b></div>`).join('');
    this.hintEl.textContent = this.device === 'keyboardMouse' ? 'Left / right: the controller · Esc: back' : 'D-pad left / right: the keyboard · B: back';
  }

  update(input) {
    if (!this.isOpen) return false;
    if (now() - this.openedAt < GRACE_MS) return true;
    if (input.wasPressed('menuLeft') || input.wasPressed('menuRight')) {
      this.showing = this.showing === 'keyboardMouse' ? 'gamepad' : 'keyboardMouse';
      this.render();
    } else if (input.wasPressed('menuBack') || input.wasPressed('pause') || input.wasPressed('menuConfirm')) {
      input.swallowHeld?.();
      this.close();
    }
    return this.isOpen;
  }

  dispose() {
    this.el?.removeEventListener('pointerup', this.onPointerUp);
    this.el?.remove();
  }
}
