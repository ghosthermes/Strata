### Controls answer the pointer (item 810)

Raven, 22 Dec: "menu ui elements should slightly react to mouseover. if it already makes a mouseover sound, it should visually react."

- Every button that can be pressed brightens a little and casts a hard 1 px shadow while the pointer rests on it, as a plate lifted toward the light, and so do selects and fold-open headings. The title menu, the settings, the game's menu and every page of the game are covered by one rule (`page/hover.css`).
- The same answer on keyboard focus.
- Nothing moves: the answer is a filter over whatever plate or edge the control already wears. No particles and no halo: glow stays kept for heat.
- What ticks under the pointer is one list (`HOVER_SEL` in `page/20-sound.js`, also `window.strataHover`). A button that cannot be pressed no longer ticks.
- Test `tools/page/hover.js` rests the pointer on every control that ticks, across the title menu, the settings and the game's pages, and fails on any that does not change, or that shifts the layout.
