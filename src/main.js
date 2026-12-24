// Entry point: creates the Game.

import './style.css';
import { config } from './config.js';
import { Game } from './core/Game.js';
import { LATER, loadPeople } from './render/people.js';
import { loadRooms, ROOMS_LATER } from './render/rooms.js';

const game = new Game(config);
// The people's bodies first (Dec 22: they're made ahead of time); if they're slow to come, the old figures stand in.
// Then the Pile's, while he plays: it's put together whenever they've come (Aaron, on a slow first load: "he was just a
// meatball... missing all the bodies": one file late, and it was built without them for good). Dec 24: and the ranger
// station's rooms before the first scene, Earl's store and the farmhouse after.
Promise.race([Promise.all([loadPeople(), loadRooms()]), new Promise((done) => setTimeout(done, 10000))]).then(() => {
  game.init(document.getElementById('app'));
  loadPeople(LATER());
  loadRooms(ROOMS_LATER);
});

// Handy for poking at systems from the browser console during development.
if (import.meta.env.DEV) window.game = game;
