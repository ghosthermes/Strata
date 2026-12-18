### A square mark and a tab icon (item 536)

- Strata has a square mark: the S of the logo as a core sample. Five layers, lightest at the top, make the letter, and the contradiction triangle sits in its upper notch in vermilion. It is drawn on a 16 by 16 grid, so the 16-pixel tab icon is the drawing itself.
- The game page carries the mark as its tab icon, inside the one file. It shows where the page is opened directly: the offline download and the GitHub Pages build. Inside the itch.io and claude.ai frames the host's own icon shows.
- `release/brand/` holds the mark from 16 to 1024 pixels, `favicon.ico` and `favicon.svg`, for store pages and avatars.
- Tool: `node tools/promo/mark.js` redraws everything; `--check` fails if a file or the page's icon line is out of step.
- The store's other shapes are in `release/brand/` too, all in the core-sample banner's look: a wide cover (21:9, 2520 by 1080), a social card (1200 by 630) and the word alone on nothing (1120 by 256), with a dark line round each letter so it reads on white and on black. `node tools/promo/banner.js store` redraws them.
