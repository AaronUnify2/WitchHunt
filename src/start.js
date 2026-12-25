// The game, once the first of its files are here (main.js), then the rest of them in the story's order (core/gameFiles.js).

import { config } from './config.js';
import { Game } from './core/Game.js';
import { downloads } from './core/downloads.js';
import { filesOf, LATER, RANK, SHELF } from './core/gameFiles.js';
import { loadPeople } from './render/people.js';
import { loadRooms } from './render/rooms.js';

export async function start(root) {
  const game = new Game(config);
  // Handy for poking at systems from the browser console during development.
  if (import.meta.env.DEV) window.game = game;
  // The people's bodies first (Dec 22: they're made ahead of time), and the ranger station's rooms: the family's built with whatever's
  // here. (One that never comes, after every try: the old figure stands in.)
  await Promise.all([loadPeople(), loadRooms()]);
  game.init(root);
  LATER.forEach(({ person, room }, i) => {
    const rank = RANK.later + i / 100;
    if (person) loadPeople([person], { rank });
    else loadRooms([room], { rank });
  });
  downloads.shelve(filesOf(SHELF), RANK.shelf);
  downloads.tidy();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); // (its first picture's up)
}
