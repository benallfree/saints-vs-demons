// Ties the match, the picture, the sound, the keyboard and the menus together.
import { aiInput, createAI, LEVELS } from './sim/ai.js';
import { createMatch, data, FIGHT_CALL, STEPS_PER_SECOND, stepMatch, WINS_NEEDED } from './sim/match.js';
import { Keyboard } from './keys.js';
import { Sound } from './sound.js';
import { View } from './render/view.js';

const $ = s => document.querySelector(s);
const screen = $('#screen'), menu = $('#menu'), call = $('#call'), hud = $('#hud'), debug = $('#debug');
const view = new View($('#view')), sound = new Sound(), keys = new Keyboard();

const game = {
  match: null,
  /** For each side, the computer player, or null for a person. */
  ais: [null, null],
  human: 0,
  twoPlayers: false,
  level: 'normal',
  demo: true,
  paused: false,
  frozen: false,
  stepOnce: false,
};
let seed = Date.now() % 1e9;

function begin(demo) {
  game.demo = demo;
  game.paused = false;
  game.match = createMatch();
  const ai = () => createAI(demo ? 'normal' : game.level, seed++);
  game.ais = [0, 1].map(i => (demo || (!game.twoPlayers && i !== game.human) ? ai() : null));
  view.start(game.match);
  shownCall = '';
  call.innerHTML = '';
  hud.hidden = demo;
  sound.quiet(false);
  keys.clear();
}

// Menus

const CONTROLS = `<table>
<tr><th></th><th>Player 1</th><th>Player 2</th></tr>
<tr><td>Walk, jump, crouch</td><td>A D, W, S</td><td>Arrow keys</td></tr>
<tr><td>Light and heavy punch</td><td>F, G</td><td>K, L</td></tr>
<tr><td>Light and heavy kick</td><td>V, B</td><td>, and .</td></tr>
<tr><td>Special move</td><td>H</td><td>;</td></tr></table>
<p class="hint">Hold away from your opponent to block. Crouch and block to stop low kicks. Stand and block to stop jump attacks.
The special move also works as down, down-forward, forward and a punch. Esc pauses, M turns sound on or off, 0 shows the hit boxes.</p>`;

let current = null, chosen = 0;

function open(title, items, { low = false, extra = '', back = null, start = 0 } = {}) {
  current = { items, back };
  chosen = start;
  screen.classList.remove('fighting');
  menu.className = 'open' + (low ? ' low' : '');
  menu.innerHTML = title + items.map(i => `<button tabindex="-1">${i[0]}</button>`).join('') + extra;
  menu.querySelectorAll('button').forEach((b, i) => {
    b.onmouseenter = () => mark(i);
    b.onclick = () => choose(i);
  });
  mark(start);
}
function mark(i) {
  chosen = i;
  menu.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === i));
}
function choose(i) {
  sound.unlock();
  sound.event({ type: 'choose' });
  current.items[i][1]();
}
function close() {
  current = null;
  menu.className = '';
  screen.classList.add('fighting');
}

function title() {
  if (!game.demo || !game.match) begin(true);
  open('<h1>Saints<em>versus</em><span>Demons</span></h1>', [
    ['1 player', pickFighter],
    ['2 players', () => { game.twoPlayers = true; fight(); }],
    ['Controls', controls],
  ]);
}
const controls = () => open('<h2>Controls</h2>', [['Back', title]], { extra: CONTROLS, back: title });
function pickFighter() {
  game.twoPlayers = false;
  const pick = side => () => { game.human = side; pickLevel(); };
  open('<h2>Choose your fighter</h2>', [['Tolliver, the saint', pick(0)], ['Skarn, the demon', pick(1)]], { back: title, start: game.human });
}
function pickLevel() {
  const ids = Object.keys(LEVELS);
  open('<h2>Choose the difficulty</h2>', ids.map(id => [LEVELS[id].name, () => { game.level = id; fight(); }]), { back: pickFighter, start: ids.indexOf(game.level) });
}
function fight() {
  close();
  begin(false);
}
function pause() {
  game.paused = true;
  sound.quiet(true);
  open('<h2>Paused</h2>', [['Continue', resume], ['Restart match', fight], ['Main menu', title]], { extra: CONTROLS, back: resume });
}
function resume() {
  close();
  game.paused = false;
  keys.clear();
  sound.quiet(false);
}
const over = () => open('', [['Rematch', fight], ['Main menu', title]], { low: true });

// Keys

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  sound.unlock();
  if (e.code === 'KeyM' && !e.repeat) return sound.toggle();
  if (e.code === 'Digit0' && !e.repeat) {
    view.boxes.visible = !view.boxes.visible;
    debug.hidden = !view.boxes.visible;
    game.frozen = false;
    return;
  }
  if (view.boxes.visible && e.code === 'Digit9' && !e.repeat) return void (game.frozen = !game.frozen);
  if (view.boxes.visible && e.code === 'Digit8') return void (game.frozen = game.stepOnce = true);
  if (current) {
    const move = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code];
    if (move) {
      mark((chosen + move + current.items.length) % current.items.length);
      sound.event({ type: 'menu' });
    } else if (['Enter', 'Space', 'KeyF', 'KeyK'].includes(e.code) && !e.repeat) choose(chosen);
    else if (e.code === 'Escape' && current.back) current.back();
    else return;
    return e.preventDefault();
  }
  if (e.code === 'Escape') return pause();
  if (!e.repeat && keys.down(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.up(e.code));
addEventListener('blur', () => {
  keys.clear();
  if (!game.demo && !current && !game.frozen) pause();
});

// Health bars and announcements

const sides = ['.left', '.right'].map(s => {
  const el = hud.querySelector(s);
  return { lost: el.querySelector('.lost'), health: el.querySelector('.health'), name: el.querySelector('b'), pips: el.querySelector('.pips'), combo: el.querySelector('.combo'), comboLeft: 0 };
});
let shownCall = '';

function announce(m) {
  if (game.demo) return '';
  const name = i => data(m.fighters[i]).name;
  if (m.phase === 'intro') {
    const final = m.fighters.every(f => f.wins === WINS_NEEDED - 1);
    return m.phaseT >= FIGHT_CALL ? 'Fight' : m.phaseT > 8 ? (final ? 'Final round' : `Round ${m.round}`) : '';
  }
  if (m.phase === 'roundEnd') {
    if (m.phaseT < 70) return m.endedBy === 'ko' ? 'K.O.' : 'Time up';
    if (m.roundWinner === 'draw') return 'Draw';
    return `${name(m.roundWinner)} wins` + (m.fighters[m.roundWinner].hp === data(m.fighters[m.roundWinner]).health ? '<small>Perfect</small>' : '');
  }
  if (m.phase === 'matchEnd') return m.matchWinner === 'draw' ? 'Draw match' : `${name(m.matchWinner)}<small>wins the match</small>`;
  return '';
}

function drawHud(m) {
  const text = announce(m);
  if (text !== shownCall) {
    shownCall = text;
    call.innerHTML = text;
    call.className = m.phase === 'matchEnd' || (m.phase === 'roundEnd' && m.phaseT >= 70) ? 'result' : '';
    void call.offsetWidth;
    call.classList.add('pop');
  }
  if (game.demo) return;
  const seconds = Math.ceil(m.clock / STEPS_PER_SECOND);
  $('#clock').textContent = seconds;
  $('#clock').classList.toggle('low', seconds <= 10);
  m.fighters.forEach((f, i) => {
    const s = sides[i], share = f.hp / data(f).health, label = data(f).name + (game.ais[i] ? ' (computer)' : '');
    s.health.style.transform = s.lost.style.transform = `scaleX(${share})`;
    s.health.classList.toggle('low', share < 0.25);
    if (s.name.textContent !== label) s.name.textContent = label;
    const pips = Array.from({ length: WINS_NEEDED }, (_, k) => `<u class="${k < f.wins ? 'won' : ''}"></u>`).join('');
    if (s.shownPips !== pips) s.pips.innerHTML = s.shownPips = pips;
    s.combo.classList.toggle('on', s.comboLeft > 0);
  });
}

function trackCombos(m) {
  for (const e of m.events) {
    if (e.type !== 'hit') continue;
    const victim = m.fighters[e.target], s = sides[1 - e.target];
    if (victim.combo < 2) continue;
    s.combo.textContent = `${victim.combo} hits`;
    s.comboLeft = 70;
  }
  for (const s of sides) s.comboLeft--;
}

function drawDebug(m) {
  debug.textContent = m.fighters.map(f => {
    const mv = f.state === 'attack' ? data(f).moves[f.move] : null;
    const part = !mv ? '' : f.t < mv.startup ? 'startup' : f.t < mv.startup + mv.active ? 'active' : 'recovery';
    return `${f.id.padEnd(9)} ${f.state.padEnd(8)} ${(f.move ?? '').padEnd(9)} ${part.padEnd(9)} step ${String(f.t).padStart(3)}  hp ${String(f.hp).padStart(4)}  x ${f.x.toFixed(0)}`;
  }).join('\n') + '\n0 hides this, 9 freezes, 8 moves one step';
}

// The loop

function tick() {
  const m = game.match, held = keys.take();
  // In a one-player match both sets of keys control the person's fighter.
  const person = game.twoPlayers ? held : [held[0] | held[1], held[0] | held[1]];
  const wasOver = m.phase === 'matchEnd';
  stepMatch(m, game.ais.map((ai, i) => (ai ? aiInput(ai, m, i) : person[i])));
  view.step(m);
  if (!game.demo) {
    m.events.forEach(e => sound.event(e));
    trackCombos(m);
  }
  if (m.phase === 'matchEnd' && !wasOver) {
    if (game.demo) begin(true);
  } else if (m.phase === 'matchEnd' && !game.demo && !current && m.phaseT > 50) over();
}

let last = performance.now(), owed = 0;
const STEP_MS = 1000 / STEPS_PER_SECOND;
function frame(now) {
  requestAnimationFrame(frame);
  owed = Math.min(owed + now - last, STEP_MS * 6);
  last = now;
  while (owed >= STEP_MS) {
    owed -= STEP_MS;
    if (game.paused || (game.frozen && !game.stepOnce)) continue;
    game.stepOnce = false;
    tick();
  }
  view.render(game.match);
  drawHud(game.match);
  if (!debug.hidden) drawDebug(game.match);
}

new ResizeObserver(() => view.resize(screen.clientWidth, screen.clientHeight)).observe(screen);
view.resize(screen.clientWidth, screen.clientHeight);
menu.className = 'open';
menu.innerHTML = '<h2>Loading</h2>';
try {
  await view.load(['tolliver', 'skarn']);
  title();
  last = performance.now();
  requestAnimationFrame(frame);
} catch (e) {
  menu.innerHTML = '<h2>The game did not load</h2><p class="hint"></p>';
  menu.querySelector('p').textContent = e.message;
  throw e;
}
window.game = Object.assign(game, { view, sound, tick, keys });
