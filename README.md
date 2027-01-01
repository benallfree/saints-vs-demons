# Saints versus Demons

A retro one-on-one fighting game that runs in the web browser. Choose any of eight fighters, including Skarn, and face a computer opponent selected uniformly from the other seven. This is a single-player game; saint-versus-saint matches are possible.

Play it at https://benallfree.github.io/saints-vs-demons/.

## Run it on your computer

You need Node 22 or newer.

```bash
npm install
npm run build
npm start
```

Then open http://localhost:5180. To use another port, run `PORT=9000 npm start`. The first build takes about 30 seconds, because
it sculpts the fighters. Later builds only sculpt the fighters whose files changed.

## Put it on a web host

`npm run build` puts the whole game in `dist/` as static files (about 23 MB). Upload that
folder to any web host. The game also works in a subfolder of a site. It can't be opened as a file from the disk, because
browsers don't load JavaScript modules that way.

The build adds a code to the address of each file, and the code changes when the file does. After an update, browsers then load
the changed files instead of the old copies they kept. A module has to find other files with `import.meta.resolve` for this to work.

Every push to `main` runs the tests, builds the game and publishes it on GitHub Pages (`.github/workflows/pages.yml`).

## Controls

| | Primary keys | Alternate keys |
|---|---|---|
| Walk, jump, crouch | A D, W, S | Arrow keys |
| Light punch, heavy punch | F, G | K, L |
| Light kick, heavy kick | V, B | comma, period |
| Special move | H | semicolon |

- Hold away from your opponent to block. A crouching block stops low kicks, and a standing block stops jump attacks.
- The special move also works as down, down-forward, forward and a punch.
- A light attack that lands can go straight into the special move.
- Esc pauses. M turns the sound on or off.

Both sets of keys control Player 1. Player 2 is always the computer.

### Character selection

Choose **1 player** to open eight full-body 3D character tiles. Browse with the mouse, arrow keys or WASD; the side panel shows the selected fighter’s biography, gameplay class, fighting style and actual special move. Click a tile to inspect it, then **Continue**, or press Enter to confirm. Tab reaches the tiles and Back/Continue buttons; Esc returns to the title.

Historical saints have static previews. Skarn and Michael rotate slowly; reduced-motion preferences stop all turntables. These are the existing game models, not new figure assets. Bios distinguish history, Scripture and original fiction; all combat is fantasy. Sources and qualifications are in [docs/BIOGRAPHIES.md](docs/BIOGRAPHIES.md).

Confirming a fighter draws the CPU challenger, then shows the matchup and difficulty choices. Each other fighter has a 1-in-7 chance. P1 always starts on the left and uses their home stage (Skarn uses the abbey). Rematch and Restart match retain the pairing and difficulty; choosing a fighter again draws a fresh opponent.

## Demo

In the demo the computer plays both sides. It shows one round with each of the seven saints, on that saint's stage, and then
starts again. Choose Demo on the title screen, or leave the title screen alone for 30 seconds. Any key or click returns to the
title. The demo has music and sound effects, but the browser keeps the page silent until the first key or click.

## Fighters

| Fighter | Special move |
|---|---|
| Saint Bernard of Corleone | Toll: the ring of his bell flies across the stage |
| Mother Teresa | Mercy: a slow light that heals her when it lands |
| Saint Joan of Arc | Siege Charge: she levels her banner and charges, striking with its point |
| Archangel Michael | Ascension: he flies up and forward with his sword, which stops jump attacks |
| Padre Pio | Bilocation: he vanishes and strikes from behind |
| Saint Patrick | Serpent Bane: a wave along the ground, which has to be blocked crouching |
| Saint Francis | Brother Wolf: his wolf runs at the opponent |
| Skarn the demon | Cinder Rush: he runs through shots in a cloud of fire |

Each saint has a stage of their own: the abbey for Bernard, then Calcutta, a battlefield, heaven, a chapel, Ireland and a
forest. A fight takes 3 to 5 seconds to load when it needs a new stage.


## Rules

A match is best of three rounds of 60 seconds. When time runs out, the fighter with more health wins the round. A drawn
round counts for both fighters.

## Limits

There is one demon. Game controllers and touch screens don't work. Some keyboards can't
report many keys held at once, which can drop simultaneous inputs.

## Character browser

The character browser shows one character at a time, without a stage, so that the model can be checked from every side. It has
the eight fighters and Francis's wolf. Open it in any of these ways:

- Add `?characters=` and a name to the address, such as http://localhost:5180/?characters=joan. The names are `bernard`,
  `teresa`, `joan`, `michael`, `pio`, `patrick`, `francis`, `skarn` and `wolf`.
- Click the figure in the bottom right corner of the title screen.
- Press C on the title screen or while choosing a fighter.

| Action | Mouse or trackpad | Keys |
|---|---|---|
| Turn | Drag | |
| Move the picture | Right-drag or Shift-drag | |
| Zoom | Scroll or pinch | |
| Angled, front, game side, back, far side, top, below, face | Buttons | 1 to 8 |
| Reset the view, turntable | Buttons | R, T |
| Previous and next character | Buttons or the list | [ and ] |
| Previous and next move | The list | Up and down arrows |
| Play or pause | Button | Space |
| One step back or forward | Buttons or the slider | Left and right arrows, or comma and period |
| Gray surface, wireframe, skeleton | Buttons | G, W, K |
| Turn the character to face left, as the fighter on the right does | Button | L |
| Hide the panels | | H |
| Go to the game | | Esc |

The speed buttons slow the move down to a half, a quarter or a tenth. The moves are recorded from the match rules, so each
step is the one that the game shows. Turn around shows how a fighter changes sides. The steps in which a hit stops both fighters are left out. Effects and shots aren't shown.

The address changes with what is shown. While a move is paused, the address has its step too, so a copied address opens the
same picture.

## Code

While you work on the game, run `npm run dev` instead of `npm start`. It builds into `dev/` again after every change and reloads the
page. During a match, a demo or a menu, the page waits until the title screen is back.

- `src/sim/` is the match: rules, moves and the computer opponent. It runs 60 steps a second and doesn't draw anything.
  Move timing, damage and hit boxes are in `src/sim/fighters.js`.
- `src/demo.js` chooses the rounds of the demo. It plays each round ahead of time without drawing it, to find one in which the
  saint's special move lands.
- `src/render/` draws the match with three.js. `poses.js` holds the fighters' poses, and `stages/` the stages. `turning.js` turns
  a fighter around in ten steps when it changes sides. Poses are written for a fighter who faces right. A fighter who faces left
  is the same body turned around, so a sword stays in the right hand. `facingLeft()` in `poses.js` turns its chest toward the camera.
  `effects.js` draws the fire, sparks, dust, mist and shots, with its parts in `effects/`. The fire and the mist are gas that
  the graphics card simulates (`effects/fluid.js`).
- `src/selection.js` holds selection profiles and the uniform distinct-opponent draw. `src/render/selection.js` draws the full-body tiles using the existing WebGL context; static previews are cached. Each fighter has an independent projectile/effect slot.
- `src/characters/` is the character browser. `moves.js` records the moves, `camera.js` has the views and the page address, and
  `browser.js` draws the page. `src/start.js` starts either this or the game.
- `src/sound.js` starts the music and the sound effects. It makes simple effects itself when the recordings don't load.
- `src/sfx/` is the sound effects. `choose.js` chooses the recordings for each event and how loud they are, and `player.js`
  plays them. `assets/sfx/effects.mp3` holds the recordings (1.8 MB).
- `src/music/` is the music. `score.js` holds the notes, `cue.js` chooses what to play at each point of a match, and
  `player.js` plays it. `assets/music/samples.mp3` holds the recorded instruments (3.2 MB).

Press 0 in the game to show the boxes: green can be hit, and red is an attack that hits. Then 9 freezes the match and 8
moves it one step.

```bash
npm test
```

## Music

The score is original. To change it, edit `src/music/score.js`.

To change which recordings it uses, edit `tools/music/library.mjs` and run `npm run music`. This needs ffmpeg, and it
downloads the recordings to `build/vsco2/` the first time (150 MB).

## Sound effects

To hear each effect, build and start the game and open http://localhost:5180/sounds.html. The page plays the recordings next to the
sounds the game makes without them.

To change which recordings a move uses or how loud they are, edit `src/sfx/choose.js`.

To add or replace recordings, edit `tools/sfx/library.mjs` and run `npm run sfx`. This needs ffmpeg, and it downloads the
recordings to `build/sfx/` the first time (38 MB).

## Credits

The sound effects are recordings by these authors. `assets/sfx/CREDITS.md` says which sounds are whose, and the license
texts are next to it.

- "[Oculus Audio Pack 01](https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/)" by Oculus VR, LLC,
  © 2015, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The recordings were cut, filtered and
  changed in volume.
- [Kenney](https://kenney.nl), rubberduck, Ben Burnes, pauliuw and [Versilian Studios](https://github.com/sgossner/VCSL),
  under CC0 1.0.
- National Park Service and U.S. Fish & Wildlife Service, in the public domain.

The instruments in the music are recordings from [VSCO 2: Community Edition](https://versilian-studios.com/vsco-community/)
by Versilian Studios (Sam Gossner) and Ivy Audio (Simon Dalzell). They are in the public domain under CC0 1.0. The license
text is in `assets/music/LICENSE-VSCO2.txt`.

All models are made by the code in this repository. The fighters are described in `tools/sculpt/`. three.js is the only dependency (MIT license).
