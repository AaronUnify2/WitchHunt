// Entry point (Dec 25: only what's needed to get going; the game itself is start.js, which comes alongside). The family and the
// station start coming at once, and if they're slow there's a film countdown to look at till the game's up.

import './style.css';
import { downloads } from './core/downloads.js';
import { filesOf, PEOPLE, RANK, ROOMS } from './core/gameFiles.js';
import { FilmLeader } from './ui/FilmLeader.js';

const first = filesOf({ people: PEOPLE, rooms: ROOMS });
downloads.prefetch(first, RANK.first);

const leader = new FilmLeader().mount(document.body);
const opened = performance.now();
let last = opened;
let up = false;
const tick = (now) => {
  if (up) return leader.hide();
  if (now - opened > 500) leader.show();
  leader.update(Math.min(0.1, (now - last) / 1000), downloads.progress(first).share);
  last = now;
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);

import('./start.js')
  .then(({ start }) => start(document.getElementById('app')))
  .then(() => (up = true));
