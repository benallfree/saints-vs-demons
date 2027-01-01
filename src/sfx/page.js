// The page sounds.html, which plays each event with the new and the old sounds.
import { FIGHTERS, SAINTS } from '../sim/fighters.js';
import { createMatch } from '../sim/match.js';
import { Sound } from '../sound.js';
import { SAMPLES } from './samples.js';

const $ = id => document.getElementById(id), sound = new Sound();
const MOVES = { LP: 'light punch', HP: 'heavy punch', LK: 'light kick', HK: 'heavy kick' };
let timers = [], match, fight;

function make(tag, text, parent, press) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (press) e.onclick = press;
  parent.append(e);
  return e;
}

/** Plays events at their times in seconds, all new or all old. */
async function play(events, old) {
  sound.unlock();
  await sound.effects.loaded;
  timers.forEach(clearTimeout);
  sound.effects.hush();
  const names = [];
  timers = events.map(([at, e]) => setTimeout(() => {
    if (old) return sound.simple(e);
    for (const c of sound.effects.event(e, match)) names.push(c.sound);
    $('played').textContent = `Played: ${names.join(', ')}`;
  }, at * 1000));
  if (old) $('played').textContent = 'Played the old sound.';
}

function row(name, events, parent, hadOld = true) {
  const div = make('div', '', parent);
  div.className = 'row';
  make('span', name, div);
  make('button', 'New', div, () => play(events));
  make('button', hadOld ? 'Old' : 'Silent', div, () => play(events, true)).disabled = !hadOld;
}

/** A move from its start until it lands. */
function attack(id, move, end) {
  const mv = FIGHTERS[id].moves[move], x = id === 'skarn' ? 390 : 250, other = id === 'skarn' ? 250 : 390, heavy = !!mv.heavy, time = mv.startup / 60;
  const events = [[0, { type: 'swing', x, id, move, heavy, special: move === 'special' }]];
  if (mv.shot) events.push([time, { type: 'shot', x, id }]);
  if (mv.teleport) events.push([(mv.teleport === true ? 0 : mv.teleport) / 60, { type: 'vanish', x, id }], [(mv.teleport === true ? 0 : mv.teleport) / 60, { type: 'vanish', x: other, id, back: true }]);
  const big = mv.shot ? !!mv.shot.heavy : heavy;
  if (end) events.push([time + (mv.shot ? 0.5 : 0.02), { type: end, x: other, id, move, heavy: big, target: id === 'skarn' ? 0 : 1 }]);
  return events;
}

function draw() {
  const saint = $('saint').value, rows = $('rows');
  match = createMatch({ saint });
  rows.textContent = '';
  const ko = id => () => { match.fighters[id].ko = true; };
  make('h2', 'Special moves', rows);
  for (const id of [saint, 'skarn']) for (const end of ['hit', 'block']) row(`${FIGHTERS[id].name}: ${FIGHTERS[id].specialName}, ${end === 'hit' ? 'hits' : 'blocked'}`, attack(id, 'special', end), rows);
  for (const id of [saint, 'skarn']) {
    make('h2', `${FIGHTERS[id].name}'s moves`, rows);
    for (const [key, name] of Object.entries(MOVES)) {
      row(`${name}, misses`, attack(id, `stand${key}`), rows);
      row(`${name}, hits`, attack(id, `stand${key}`, 'hit'), rows);
      row(`${name}, blocked`, attack(id, `stand${key}`, 'block'), rows);
    }
    for (const [type, name, had] of [['jump', 'jumps', false], ['land', 'lands', true], ['thud', 'falls', true]]) row(name, [[0, { type, x: id === 'skarn' ? 390 : 250, id }]], rows, had);
  }
  make('h2', 'Announcements and menus', rows);
  for (const [type, name] of [['round', 'Round begins'], ['fight', 'Fight'], ['time', 'Time runs out'], ['menu', 'Move in the menu'], ['choose', 'Choose in the menu']]) row(name, [[0, { type, x: type === 'time' ? 0 : undefined }]], rows);
  for (const winner of [0, 1]) {
    const div = make('div', '', rows), loser = 1 - winner, e = { ...attack(match.fighters[winner].id, 'standHP', 'hit')[1][1] };
    div.className = 'row';
    make('span', `Knockout by ${FIGHTERS[match.fighters[winner].id].name}`, div);
    for (const old of [false, true]) make('button', old ? 'Old' : 'New', div, async () => {
      ko(loser)();
      match.roundWinner = winner;
      await play([[0, e], [0.01, { type: 'ko', x: 0, y: 0 }], [0.8, { type: 'thud', x: e.x, id: match.fighters[loser].id }]], old);
      setTimeout(() => { match.fighters[loser].ko = false; }, 300);
    });
  }
  make('h2', 'Single recordings', rows);
  for (const [name, takes] of Object.entries(SAMPLES)) {
    const div = make('div', '', rows);
    div.className = 'sound';
    make('span', name, div);
    const list = make('div', '', div);
    list.className = 'takes';
    takes.forEach((_, take) => make('button', String(take + 1), list, async () => {
      sound.unlock();
      await sound.effects.loaded;
      sound.effects.hush();
      sound.effects.play([{ sound: name, volume: 0.6, take }]);
      $('played').textContent = `Played: ${name} ${take + 1}`;
    }));
  }
}

for (const id of SAINTS) $('saint').add(new Option(FIGHTERS[id].name, id));
$('saint').onchange = draw;
$('music').onchange = () => {
  sound.unlock();
  clearInterval(fight);
  if ($('music').checked) {
    match.phase = 'fight';
    fight = setInterval(() => sound.follow(match, false), 100);
  } else { sound.music.play(null); sound.playing = {}; }
};
draw();
window.page = { sound, play, attack, match: () => match };
