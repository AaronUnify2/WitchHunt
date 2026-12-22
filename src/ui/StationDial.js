// The station a vehicle's radio is tuned to (Dec 22, Aaron: "a little thing to the top left of the screen showing the
// radio station you're listening to"): top left while he's aboard with it on (world/VehicleRadio.js), under the
// objective while that's up (ui/ObjectiveBanner.js).

export class StationDial {
  constructor(name) {
    this.name = name;
    this.shown = false;
    this.top = 0;
  }

  init(root) {
    this.el = document.createElement('div');
    this.el.className = 'station-dial hidden';
    this.el.innerHTML = '<span class="station-dial-light"></span><span class="station-dial-name"></span>';
    this.el.querySelector('.station-dial-name').textContent = this.name;
    root.appendChild(this.el);
  }

  // on: it's playing and he's aboard. above: the objective's element (the dial moves under it while it's open).
  update(on, above) {
    if (!this.el) return;
    if (on !== this.shown) {
      this.shown = on;
      this.el.classList.toggle('hidden', !on);
    }
    if (!on) return;
    const top = above?.classList.contains('open') ? above.offsetHeight + 8 : 0;
    if (top !== this.top) {
      this.top = top;
      this.el.style.transform = top ? `translateY(${top}px)` : '';
    }
  }

  dispose() {
    this.el?.remove();
  }
}
