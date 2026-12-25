// The files a film's made of (Dec 24: the training film, the Unlit Room, the Bigfoot documentary): its rooms (rooms.js) and
// its people (people.js), fetched when it's wanted, let go of after, and fetched again if it's shown again.

import * as THREE from 'three';
import { wantRoom, whenRoom, dropRoom, hasRoom } from './rooms.js';
import { wantPerson, whenPerson, dropPerson, hasPerson } from './people.js';
import { downloads } from '../core/downloads.js';
import { filesOf, RANK } from '../core/gameFiles.js';

// files: { rooms: [ids], people: [ids], borrowed: [ids] }. (People the game always has, as Ellen, needn't be in it. borrowed:
// the game's own rooms, as the farmhouse: waited for, never let go of.)
// rank: their turn in the downloads (core/gameFiles.js).
export function wantFilm({ rooms = [], people = [], borrowed = [] }, rank = RANK.now) {
  return Promise.all([...rooms, ...borrowed].map((id) => wantRoom(id, { rank })).concat(people.map((id) => wantPerson(id, { rank }))));
}

// All of them: in, and read.
export const filmHere = ({ rooms = [], people = [], borrowed = [] }) => [...rooms, ...borrowed].every(hasRoom) && people.every(hasPerson);

// How much of them's here (ui/FilmLeader.js): { share, failed }.
export const filmProgress = (files) => downloads.progress(filesOf(files));

// fn, once they're all here: now, if they are.
export function whenFilm({ rooms = [], people = [], borrowed = [] }, fn) {
  let left = rooms.length + borrowed.length + people.length;
  const one = () => !--left && fn();
  if (!left) return fn();
  for (const id of [...rooms, ...borrowed]) whenRoom(id, one);
  for (const id of people) whenPerson(id, one);
}

export function dropFilm({ rooms = [], people = [] }) {
  rooms.forEach(dropRoom);
  people.forEach(dropPerson);
}

// A film, as a cutscene's actor (story/Cutscenes.js): an empty group, not `ready`, till its files are here; then make(stage)
// fills a group in it and gives back { film(t), dispose() }. The cutscene holds its clock on black till then. (The stage may be
// hidden between a film's shots; the actor itself mustn't be, or it's never asked for its next.)
export function filmGroup(files, make) {
  const group = new THREE.Group();
  const u = group.userData;
  let made = null;
  let gone = false;
  u.ready = false;
  u.files = filesOf(files); // (what the countdown before it counts: story/Cutscenes.js)
  u.dispose = () => {
    gone = true;
    made?.dispose();
    dropFilm(files);
  };
  whenFilm(files, () => {
    if (gone) return;
    const stage = new THREE.Group();
    group.add(stage);
    made = make(stage);
    u.film = made.film;
    u.ready = true;
  });
  wantFilm(files);
  return group;
}

// A film that's on a set out in the world (Earl's tape, the Unlit Room): its files fetched as Tom comes near, let go of if he
// goes off again without watching it. near(d): each frame; d: how far he is from it (Infinity: it's not on).
// ready: it could be played now.
export function filmNear(files, { from, till }) {
  let wanted = false;
  let ready = false;
  return {
    get wanted() {
      return wanted;
    },
    get ready() {
      return ready;
    },
    near(d) {
      if (!wanted && d < from) {
        wanted = true;
        wantFilm(files, RANK.near).then(() => (ready = wanted && filmHere(files)));
      } else if (wanted && d > till) {
        wanted = ready = false;
        wantFilm(files, RANK.near).then(() => wanted || dropFilm(files)); // (once they've all come: one still on its way can't be let go of)
      }
    },
  };
}
