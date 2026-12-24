# 856: each tile's place on the sphere is worked out once

Found by the new-worlds thread's profile of the first screen (24 Dec 2026): a third of a second of
script after every world was made went on working out where each tile stands on the sphere, for
the start sheet's meridians, and the same table was worked out again for the sea's swell when the
game began. It hangs on the sheet's width and height alone, never on the world.

Now it is worked out once and kept by size (`tileSphere` in `page/18-ground.js`); the start sheet
and the sea both read it. A second world, an era change or the game's start pay nothing. The
numbers are the same ones, so nothing drawn changes.
