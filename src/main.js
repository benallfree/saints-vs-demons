// Ties the match, the picture, the sound, the keyboard and the menus together.
import { aiInput, createAI, LEVELS } from './sim/ai.js';
import { FIGHTERS, SAINTS } from './sim/fighters.js';
import { createMatch, data, FIGHT_CALL, METER_MAX, STEPS_PER_SECOND, stepMatch, WINS_NEEDED } from './sim/match.js';
import { demoMatch, demoOver, demoPlayers, demoSaint, demoSeed, IDLE_STEPS } from './demo.js';
import { Keyboard } from './keys.js';
import { TouchControls } from './touch.js';
import { Sound } from './sound.js';
import { View } from './render/view.js';
import { SelectionPreviews } from './render/selection.js';
import { matchStage, playerInputs, PROFILES, randomOpponent, ROSTER } from './selection.js';

const $ = s => document.querySelector(s);
const screen = $('#screen'), menu = $('#menu'), call = $('#call'), hud = $('#hud'), debug = $('#debug'), demoLine = $('#demo');
const view = new View($('#view')), sound = new Sound(), keys = new Keyboard();
const previews = new SelectionPreviews(view);
const touch = new TouchControls($('#touch'), keys);

const game = {
  match: null,
  /** For each side, the computer player, or null for a person. */
  ais: [null, null],
  player: 'tolliver',
  opponent: 'skarn',
  level: 'normal',
  /**
   * 'title' is the silent match behind the menus, without health bars.
   * 'demo' is a round the computer plays against itself, shown like a fight.
   * 'fight' is a match with at least one person.
   */
  mode: 'title',
  /** True while a player chooses a fighter: both stand still and the clock doesn't run. */
  preview: false,
  paused: false,
  frozen: false,
  stepOnce: false,
};
let seed = Date.now() % 1e9;

/** Starts a match in one of the modes of game.mode. A demo round also needs its saint and seed. */
function begin(mode, round = null) {
  game.mode = mode;
  game.paused = game.preview = false;
  view.closeUp = null;
  game.match = mode === 'fight'
    ? createMatch({ saint: game.player, demon: game.opponent })
    : mode === 'demo' ? demoMatch(round.saint) : createMatch({ saint: titleSaint() });
  const ai = () => createAI(mode === 'title' ? 'normal' : game.level, seed++);
  game.ais = round ? demoPlayers(round.seed) : [0, 1].map(i => (mode === 'title' || i === 1 ? ai() : null));
  view.start(game.match);
  shownCall = '';
  call.innerHTML = '';
  hud.hidden = mode === 'title';
  sound.quiet(false);
  keys.clear();
}

/** A saint for the match behind the title: any that is already loaded. */
function titleSaint() {
  const ready = SAINTS.filter(id => view.models[id] && (id !== 'francis' || view.models.wolf));
  return ready[Math.floor(Math.random() * ready.length)];
}

/** Fighter marked in the selection screen, used by the character-browser shortcut. */
let wanted = null;

// Menus

const CONTROLS = `<table>
<tr><th></th><th>Primary keys</th><th>Alternate keys</th></tr>
<tr><td>Walk, jump, crouch</td><td>A D, W, S</td><td>Arrow keys</td></tr>
<tr><td>Light and heavy punch</td><td>F, G</td><td>K, L</td></tr>
<tr><td>Light and heavy kick</td><td>V, B</td><td>, and .</td></tr>
<tr><td>Special move</td><td>H</td><td>;</td></tr></table>
<p class="hint">Hold away from your opponent to block. Crouch and block to stop low kicks. Stand and block to stop jump attacks.
Both key sets control Player 1; Player 2 is always the computer. The special move also works as down, down-forward, forward and a punch. Esc pauses, M turns sound on or off, 0 shows the hit boxes.</p>`;

let current = null, chosen = 0;
/** Steps without input on the title screen. */
let idle = 0;

function open(title, items, { low = false, extra = '', footer = '', wrap = '', back = null, start = 0, columns = 1, onMark = null, style = '', hover = true } = {}) {
  previews.close();
  current = { items, back, columns, onMark };
  idle = 0;
  wanted = null;
  chosen = start;
  screen.classList.remove('fighting');
  menu.className = `open ${low ? 'low' : ''} ${style}`;
  const buttons = items.map(i => `<button class="menu-choice" type="button">${i[0]}</button>`).join('');
  const body = columns > 1 ? `<div class="grid">${buttons}</div>` : buttons;
  menu.innerHTML = title + (wrap ? `<div class="${wrap}">${body}${extra}</div>` : body + extra) + footer;
  menu.querySelectorAll('.menu-choice').forEach((b, i) => {
    if (hover) b.onmouseenter = () => i !== chosen && mark(i);
    b.onfocus = () => i !== chosen && mark(i);
    b.onclick = () => choose(i);
  });
  mark(start);
}
function mark(i) {
  chosen = i;
  menu.querySelectorAll('.menu-choice').forEach((b, k) => {
    b.classList.toggle('on', k === i);
    if (menu.classList.contains('roster')) b.setAttribute('aria-pressed', String(k === i));
  });
  current.onMark?.(i);
}
function choose(i) {
  sound.unlock();
  sound.event({ type: 'choose' });
  current.items[i][1]();
}
function close() {
  previews.close();
  current = null;
  menu.className = '';
  screen.classList.add('fighting');
}

/** Opens the character browser with the fighter that is shown now. */
const browseCharacters = () => location.assign('?characters=' + (wanted ?? game.match.fighters[0].id));
const CHARACTERS_LINK = `<a class="characters" href="?characters" tabindex="-1" title="Look at the characters (C)" aria-label="Look at the characters">
<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.5" r="4"/><path d="M4 22v-3a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7v3z"/></svg></a>`;

function title() {
  if (game.mode !== 'title' || !game.match || game.preview) begin('title');
  open('<h1>Saints<em>versus</em><span>Demons</span></h1>', [
    ['1 player', () => pickFighter()],
    ['Demo', startDemo],
    ['Controls', controls],
  ], { extra: CHARACTERS_LINK });
  menu.querySelector('.characters').onclick = e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    browseCharacters();
  };
  current.startsDemo = true;
}
const controls = () => open('<h2>Controls</h2>', [['Back', title]], { extra: CONTROLS, back: title });
/** Eight full-body tiles; biography and actual mechanics follow the marked fighter. */
function pickFighter() {
  game.paused = game.preview = true;
  hud.hidden = true;
  call.innerHTML = '';
  const select = id => {
    game.player = id;
    game.opponent = randomOpponent(id);
    pickLevel();
  };
  const tiles = ROSTER.map((id, i) => {
    const f = FIGHTERS[id], p = PROFILES[id];
    return [`<span class="tile-number">${String(i + 1).padStart(2, '0')}</span><span class="tile-motion">${p.rotate ? '360°' : 'Static'}</span>
      <canvas data-preview="${id}" aria-hidden="true"></canvas><span class="tile-name">${f.title}</span><span class="tile-role">${p.role}</span>`, () => select(id)];
  });
  open('<header class="roster-heading"><p class="eyebrow">Saints versus Demons / Single player</p><h2>Choose your fighter</h2><p>Eight fighters. One challenger. Your opponent is chosen at random.</p></header>', tiles, {
    columns: 4, style: 'roster', back: title, start: ROSTER.indexOf(game.player),
    extra: `<aside class="fighter-detail" aria-live="polite"></aside>`,
    footer: `<footer class="roster-footer"><p><span class="preview-status" role="status">Loading full-body previews...</span><br>← ↑ ↓ → or WASD to browse · Click or Space to select · Enter to continue · Esc to return</p><button data-action="back">Back</button><button data-action="continue">Continue →</button></footer>`,
    wrap: 'roster-body', hover: false,
    onMark: i => {
      const id = wanted = ROSTER[i], f = FIGHTERS[id], p = PROFILES[id];
      menu.querySelector('.fighter-detail').innerHTML = `<p class="eyebrow">Player 1 · ${p.origin}</p><h3>${f.title}</h3><span class="class-badge">${p.role}</span>
        <p class="bio">${p.bio}</p><h4>Fighting style</h4><p>${p.style}</p><h4>Special · ${f.specialName}</h4><p>${p.special}</p>
        <div class="cpu-note"><b>CPU challenger</b><p>One of the other seven fighters, with an equal chance for each. No mirror matches.</p></div>
        <p class="fiction-note">Fantasy combat, not historical events or religious teaching. Classes describe gameplay, not holiness.</p>`;
    },
  });
  // A click inspects a tile; Continue locks it in. Keyboard Enter can confirm directly.
  menu.querySelectorAll('.menu-choice').forEach((button, i) => {
    button.setAttribute('aria-label', `${FIGHTERS[ROSTER[i]].title}, ${PROFILES[ROSTER[i]].role}`);
    button.onclick = () => mark(i);
  });
  menu.querySelector('[data-action=continue]').onclick = () => choose(chosen);
  menu.querySelector('[data-action=back]').onclick = title;
  // Space selects the highlighted fighter; Enter or Continue moves on.
  current.spaceSelects = true;
  previews.open(menu, ROSTER).catch(e => { if (previews.active) failed(e); });
}
function pickLevel() {
  const ids = Object.keys(LEVELS);
  open('<h2>Choose the difficulty</h2>', ids.map(id => [LEVELS[id].name, () => { game.level = id; fight(); }]), {
    back: pickFighter, start: ids.indexOf(game.level),
    extra: `<p class="matchup">${FIGHTERS[game.player].title}<span>versus CPU</span>${FIGHTERS[game.opponent].title}</p><p class="hint">Arena: ${matchStage(game.player)} · Esc to choose another fighter</p>`,
  });
}
async function fight() {
  loadingScreen();
  try {
    await view.load([game.player, game.opponent]);
    await drawn();
    view.stage.show(matchStage(game.player));
  } catch (e) {
    return failed(e);
  }
  close();
  begin('fight');
}
/** Building a stage stops the page for a moment, so the screen that covers it has to be drawn first. */
const drawn = () => new Promise(done => requestAnimationFrame(() => setTimeout(done)));
function loadingScreen() {
  previews.close();
  game.paused = true;
  current = { items: [] };
  menu.className = 'open';
  menu.innerHTML = '<h2>Loading</h2>';
}
function failed(e) {
  previews.close();
  current = { items: [] };
  menu.className = 'open';
  menu.innerHTML = '<h2>The game did not load</h2><p class="hint"></p>';
  menu.querySelector('p').textContent = e.message;
  console.error(e);
}

// The demo

/** The demo that is running, or null. It is set while a stage loads too, when game.mode can still be 'title'. */
let demo = null;
/** Counts the demo rounds, so that a later demo goes on with the next saint. */
let turn = 0;
/** The shortest time the card before a round stays up, so that it can be read. */
const CARD_MS = 2500;

function startDemo() {
  demo = {};
  demoLine.hidden = false;
  nextDemoRound();
}
/** Shows a card about the next saint while the fighters and the stage load, then starts the round. */
async function nextDemoRound() {
  const running = demo, id = demoSaint(turn++), f = FIGHTERS[id];
  game.paused = true;
  hud.hidden = true;
  call.innerHTML = '';
  current = { items: [] };
  menu.className = 'open card';
  menu.innerHTML = `<h2>${f.title}</h2><p class="about"><b>${f.specialName}</b>${f.about}</p>`;
  try {
    const read = new Promise(done => setTimeout(done, CARD_MS));
    await view.load([id, 'skarn']);
    await drawn();
    if (demo !== running) return;
    view.stage.show(f.stage);
    const round = { saint: id, seed: demoSeed(id, seed) };
    seed = round.seed + 2;
    await read;
    if (demo !== running) return;
    close();
    begin('demo', round);
  } catch (e) {
    if (demo !== running) return;
    endDemo();
    failed(e);
  }
}
function endDemo() {
  demo = null;
  demoLine.hidden = true;
}
function leaveDemo() {
  endDemo();
  sound.unlock();
  // The match that the demo stopped belongs to no menu, so the title always starts a new one.
  game.match = null;
  title();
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
const over = () => open('', [['Rematch', fight], ['Choose fighter', pickFighter], ['Main menu', title]], { low: true });

// Keys

addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  idle = 0;
  if (demo) {
    // The key that chose the demo may still be held down and repeat.
    if (!e.repeat) leaveDemo();
    return e.preventDefault();
  }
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
  // The title screen and the choice of fighter open the character browser with the fighter they show.
  if (e.code === 'KeyC' && !e.repeat && (current?.startsDemo || wanted)) return browseCharacters();
  if (current) {
    // Let native buttons/links handle Enter and Space when reached with Tab.
    if (['Enter', 'Space'].includes(e.code) && e.target.matches('button:not(.menu-choice), a')) return;
    const n = current.items.length, move = { ArrowUp: -current.columns, KeyW: -current.columns, ArrowDown: current.columns, KeyS: current.columns, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (move && n) {
      // Up and down keep the column and go around to the other end.
      const next = chosen + move;
      mark(Math.abs(move) > 1 ? (next >= 0 && next < n ? next : Math.min(n - 1, (chosen % move) + (move > 0 ? 0 : Math.floor((n - 1) / -move) * -move))) : (next + n) % n);
      sound.event({ type: 'menu' });
    } else if (e.code === 'Space' && current.spaceSelects && !e.repeat && n) {
      mark(chosen);
      sound.event({ type: 'choose' });
    } else if (['Enter', 'Space', 'KeyF', 'KeyK'].includes(e.code) && !e.repeat && n) choose(chosen);
    else if (e.code === 'Escape' && current.back) current.back();
    else return;
    return e.preventDefault();
  }
  if (e.code === 'Escape') return pause();
  if (!e.repeat && keys.down(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.up(e.code));
// The demo ends when the button goes down. The click that follows has no menu item under both its ends, so it chooses nothing.
addEventListener('pointerdown', () => {
  idle = 0;
  if (demo) leaveDemo();
});
addEventListener('pointermove', () => { idle = 0; });
addEventListener('blur', () => {
  keys.clear();
  if (game.mode === 'fight' && !current && !game.frozen) pause();
});

// Health bars and announcements

const sides = ['.left', '.right'].map(s => {
  const el = hud.querySelector(s);
  return { lost: el.querySelector('.lost'), health: el.querySelector('.health'), meter: el.querySelector('.meter'), meterFill: el.querySelector('.meter i'), name: el.querySelector('.tag b'), pips: el.querySelector('.pips'), combo: el.querySelector('.combo'), comboLeft: 0 };
});
let shownCall = '';

function announce(m) {
  if (game.mode === 'title') return '';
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
  if (game.mode === 'title') return;
  const seconds = Math.ceil(m.clock / STEPS_PER_SECOND);
  $('#clock').textContent = seconds;
  $('#clock').classList.toggle('low', seconds <= 10);
  m.fighters.forEach((f, i) => {
    const s = sides[i], share = f.hp / data(f).health, label = data(f).name + (game.ais[i] ? ' (computer)' : '');
    s.health.style.transform = s.lost.style.transform = `scaleX(${share})`;
    s.health.classList.toggle('low', share < 0.25);
    s.meterFill.style.transform = `scaleX(${Math.min(1, f.meter / METER_MAX)})`;
    s.meter.classList.toggle('full', f.meter >= METER_MAX);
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
  // Both layouts control P1 only; the second slot always receives AI input.
  const person = playerInputs(held);
  const wasOver = m.phase === 'matchEnd';
  if (game.preview) m.clock = 999;
  stepMatch(m, game.ais.map((ai, i) => (ai ? aiInput(ai, m, i) : person[i])));
  view.step(m);
  if (game.mode !== 'title') {
    m.events.forEach(e => sound.event(e, m));
    trackCombos(m);
  }
  if (game.mode === 'demo') {
    if (demoOver(m)) nextDemoRound();
  } else if (game.mode === 'title') {
    if (m.phase === 'matchEnd' && !wasOver) begin('title');
    if (current?.startsDemo && ++idle >= IDLE_STEPS) startDemo();
  } else if (m.phase === 'matchEnd' && !current && m.phaseT > 50) over();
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
  if (previews.active) previews.render(now);
  else if (!game.preview) view.render(game.match);
  sound.follow(game.match, game.mode === 'title');
  drawHud(game.match);
  touch.show(game.mode === 'fight' && !current && !game.paused);
  if (!debug.hidden) drawDebug(game.match);
}

$('#pause').onclick = () => { if (game.mode === 'fight' && !current) pause(); };

new ResizeObserver(() => {
  view.resize(screen.clientWidth, screen.clientHeight);
  previews.invalidate();
}).observe(screen);
view.resize(screen.clientWidth, screen.clientHeight);
loadingScreen();
try {
  // The title shows a saint chosen at random.
  await view.load([SAINTS[Math.floor(Math.random() * SAINTS.length)], 'skarn']);
  title();
  last = performance.now();
  requestAnimationFrame(frame);
} catch (e) {
  failed(e);
}
window.game = Object.assign(game, { view, sound, tick, keys, previews });
// Read-only inspection plus real menu/input actions for browser and GPU regression checks.
window.__GAME__ = {
  getState: () => ({ mode: game.mode, phase: game.match.phase, paused: game.paused, selection: previews.active, player: { x: game.match.fighters[0].x, y: game.match.fighters[0].y }, fighters: game.match.fighters.map(f => ({ id: f.id, hp: f.hp, wins: f.wins, meter: f.meter, move: f.move, state: f.state })), stage: view.stage.id }),
  applyInput: code => keys.down(code), releaseInput: code => keys.up(code),
  frameStats: () => ({ ...view.renderer.info.render, memory: { ...view.renderer.info.memory } }),
};
