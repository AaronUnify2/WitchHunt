// Entry point: creates the Game.

import './style.css';
import { config } from './config.js';
import { Game } from './core/Game.js';
import { loadPeople, PILE_FILES } from './render/people.js';

const game = new Game(config);
// The people's bodies first (Dec 22: they're made ahead of time); if they're slow to come, the old figures stand in.
// Then the Pile's, while he plays: it's put together whenever they've come (Aaron, on a slow first load: "he was just a
// meatball... missing all the bodies": one file late, and it was built without them for good).
Promise.race([loadPeople(), new Promise((done) => setTimeout(done, 10000))]).then(() => {
  game.init(document.getElementById('app'));
  loadPeople(PILE_FILES);
});

// Handy for poking at systems from the browser console during development.
if (import.meta.env.DEV) window.game = game;
