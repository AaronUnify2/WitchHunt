// Entry point: creates the Game.

import './style.css';
import { config } from './config.js';
import { Game } from './core/Game.js';
import { loadPeople } from './render/people.js';

const game = new Game(config);
// The people's bodies first (Dec 22: they're made ahead of time); if they're slow to come, the old figures stand in.
Promise.race([loadPeople(), new Promise((done) => setTimeout(done, 8000))]).then(() => game.init(document.getElementById('app')));

// Handy for poking at systems from the browser console during development.
if (import.meta.env.DEV) window.game = game;
