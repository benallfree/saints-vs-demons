# Saints versus Demons

A retro one-on-one fighting game that runs in the web browser. Tolliver, a monk who rings the abbey bell, fights Skarn, a
horned demon. One person can play against the computer, or two people can share a keyboard.

## Play

You need Node 22 or newer.

```bash
npm install
npm start
```

The first start takes about 5 seconds longer, because it sculpts the fighters and saves them in `build/`. Then open http://localhost:5180. To use another port, run `PORT=9000 npm start`.

## Controls

| | Player 1 | Player 2 |
|---|---|---|
| Walk, jump, crouch | A D, W, S | Arrow keys |
| Light punch, heavy punch | F, G | K, L |
| Light kick, heavy kick | V, B | comma, period |
| Special move | H | semicolon |

- Hold away from your opponent to block. A crouching block stops low kicks, and a standing block stops jump attacks.
- The special move also works as down, down-forward, forward and a punch.
- A light attack that lands can go straight into the special move.
- Esc pauses. M turns the sound on or off.

In a one-player match, both sets of keys control your fighter.

## Rules

A match is best of three rounds of 60 seconds. When time runs out, the fighter with more health wins the round. A drawn
round counts for both fighters.

## Limits

There is one stage and one fighter on each side. Game controllers and touch screens don't work. Some keyboards can't
report many keys held at once, which can drop presses when two people play.

## Code

- `src/sim/` is the match: rules, moves and the computer opponent. It runs 60 steps a second and doesn't draw anything.
  Move timing, damage and hit boxes are in `src/sim/fighters.js`.
- `src/render/` draws the match with three.js. `poses.js` holds the fighters' poses.
- `src/sound.js` makes the music and sound effects.

Press 0 in the game to show the boxes: green can be hit, and red is an attack that hits. Then 9 freezes the match and 8
moves it one step.

```bash
npm test
```

All models, sounds and music are made by the code in this repository. The fighters are described in `tools/sculpt/`. After changing them, run `npm run bake` and reload the page. three.js is the only dependency (MIT license).
