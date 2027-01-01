### Character-selection validation

Base revision: `3b201b81c2e3ccdd9214353ca2571c3e71ddf532` (public main at clone time).

- `npm ci`: successful; audit reported no vulnerabilities.
- `npm run build`: successful; original sculpted models built without modifications.
- `npm test`: **167 passed, 0 failed**. Includes simulation of all **56 ordered distinct matchups**, uniform opponent interval/boundary checks, profile coverage, single-human input routing, identity-aware victory music, and independent projectile/effect routing. Existing demo, combat, model, audio and build tests also pass.
- `node --check` on changed/new JS entry points and `git diff --check`: successful.
- GPU Chromium integration: **39 checks passed**, no page/console errors. Covered all eight selections, static historical previews, permitted rotation, reduced motion, keyboard navigation, back navigation, distinct CPU selection, Skarn as P1 with Francis/wolf on CPU side, HUD, movement, pause, restart, results, rematch, Teresa-versus-Patrick with simultaneous shots, controls, demo/exit and narrow-screen navigation.
- `abacus-gpu playtest` on the full-quality build: **9 checks passed**, no remaining FAIL. NVIDIA L4 at 1440×900, scripted movement/jump/attacks: median **59.9 FPS**, **0.0%** of measured frames over 25 ms. Uncapped GPU median **1.8 ms**, p95 **2.1 ms**, reported headroom **9.3×** the 60 Hz budget. These are this GPU run’s results, not a guarantee for every device.
- Full-quality GPU screenshots were opened and visually reviewed: all eight original bodies/equipment fit, copy is readable, selected tile is distinct; original purple/gold/vermilion art direction is preserved. Michael is smaller to retain his complete wingspan.

### Limits and scope

The local visible browser failed in the existing stage-texture shader initialization (`Stage texture`); a separate software-renderer run also timed out at startup. Therefore **local software-browser end-to-end validation did not pass**. Full-quality GPU Chromium validation did pass. Local software FPS is not representative of the user’s hardware.

The game remains keyboard-only for combat; the selection screen itself is responsive and clickable. No new mobile combat controls, assets, poses, replay system or global post-processing pipeline were introduced. Existing procedural PBR shaders, environment lighting and glow effects were preserved. The explicit `?quality=low` test tier uses half-resolution rendering without antialiasing/shadows; the default and `?quality=high` retain the original full-quality settings.

The 56 pairings were tested in simulation; browser integration focused on Skarn/Francis and Teresa/Patrick, and the general GPU playtest also exercised Skarn/Pio. Not every pairing/stage was manually played in the browser. Original character-browser and sound-test-page source was left unchanged; its existing unit/build coverage passed, but these separate pages were not interactively re-tested.

Early GPU harness runs exposed test setup mistakes (hover-dependent initial selection, CSS-transformed text assertions, and a named screenshot without an expression); these were corrected. The final integration and GPU playtest runs are green.

No remote writes, push, pull request, or public deployment were performed.
