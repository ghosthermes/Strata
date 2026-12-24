# 906: a projected map's unseen layers are kept from the browser's painter; the meter says where it runs

Ghosthermes' report of 23 Dec 2026 on the whole globe at 1920 by 1080: the zoom freeze is gone and
the card's own time is small, yet 152 of 185 ms a second of slow-frame time is in no timed work,
and the browser counts the page held with almost none of it in scripts or layout.

On a projected map the plane's four layers are canvases the size of the plane's box (ten million
pixels there), unseen at opacity 0 but still part of the page the browser composes. Three of them
(ground, light, movers) are now hidden from its painter outright; the map's own canvas stays,
unseen, because it takes the pointer. Nothing drawn changes: the projection reads the canvases as
before. Whether this is the untimed time cannot be measured without a graphics card; it is the
one cut found that cannot change the look.

The frame meter's report gains a line, `runs in:`, with the browser's name for itself, whether
the page stands inside a frame, and the machine's threads (Ghosthermes: "could be that its
because i'm playing it in the claude app?"), so reports from the app, a browser and the
downloaded file can be told apart.

- `page/style.css` (body.proj), `mtWhere` in `page/32-meter.js`; test `tools/page/meter.js`.
