# 680 to 682: light on the map

Raven, 22 Dec 2026: Songs of Syx "has the mouse pointer cause a dynamic light", and its day and
night give "very visually interesting cheap shader lighting". We should take some of that. The
map already had a night and a lit sea; these three items make the light worth watching.

## 680 A lantern under the pointer

A soft light follows the pointer over the map. By day it lifts the ground a little and picks out
the slopes that face it; by night it pushes the dark back and warms the ground, and catches the
wave faces at sea. It is stepped and dithered like the rest of the pass. It is drawn only when the
pointer moves. View has a row to turn it off, and calm motion turns it off too.

## 681 Lamplight

The night is now laid by the light pass, so light can push it back. Each town on the dark side
stands in a pool of lamplight as wide as its houses are many; the seat's is wider and brighter by
its tools a head. Mines and fuel works keep a fire. A hungry region's pools dim as its lights
thin. Shore lamps glint on the dark water. Ruins keep none.

## 682 Slopes lit by the sun

The land takes the sun on its slopes: lit on the side that faces it, shaded behind, in fine
dithered steps. The shading turns through the day, long at dawn and dusk and almost gone at noon. Ranges
and valleys read as bodies at every zoom.

The pass now finds each block's tile itself from three small textures (the ground's material, its
slope, and the night's lamps), so moving the view sends nothing new to the graphics card. Without
WebGL the night is drawn as before.

Page only. Test: `tools/page/night.js`.
