# 905: the passes keep where their settings live

The light pass asked the graphics card, by name, where each of about 25 settings lives in its
program at every painting (up to 31 a second), and the projection about 30 at every frame. The
answers never change while a program stands. They are asked once and kept (`uniformsOf` in
`page/18-ground.js`, used by the light pass, the start sheet and both of the projection's
programs). Nothing drawn changes.
