### Character-select art direction

This is an addition to the existing game, not a new scene or asset commission. The repository’s existing sculpted models, material shaders and poses are the reference. No figure assets or skeletal animations are added.

- Palette: ink purple #0e0d19, muted violet #35243d, warm gold #ffd667, vermilion #ff7854. Preserve deep darks with bright, legible type.
- Layout: eight full-body portraits in two rows of four, selected tile outlined in gold, biography and mechanics in a right-hand dossier, visible Back and Continue buttons. Narrow viewports scroll rather than shrink the copy into illegibility.
- Lighting: warm key above and to camera right, cool environment/fill and rear rim; contact shadows. Existing procedural PBR surfaces, normal detail and ACES tone mapping stay intact.
- Framing: entire body including halo, staff, wings, banner, feet and tail. No close-up crops. Geometry is deliberately the source game’s stylized sculpture, not photoreal portraiture.
- Motion: fixed existing pose for every model; historical humans also keep a fixed viewing angle. Only Tolliver, Skarn and Michael turn at 12 degrees/second. Reduced-motion preferences freeze all turntables.
- Resource lifecycle: one existing WebGL renderer, cached 2D portraits for static humans; no additional WebGL contexts or animation loops. Leaving the screen cancels pending preview work.
- Gameplay scope: P1 may choose any fighter; CPU occupies slot 2 and is uniformly selected from the other seven. Home stage follows P1. Rematch and Restart retain the pairing; confirming a fresh selection rolls a new opponent. Demo remains the original saint-versus-Skarn showcase.
