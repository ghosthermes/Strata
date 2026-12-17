- **533 The page carries its own lettering.** Raven, 17 Dec 2026: "Google fonts is fine, but it
  prolly costs us performance. so if it's easy to replace them, we should." The four families
  the page asked Google Fonts for (Cinzel, Spectral, DotGothic16, Atkinson Hyperlegible Mono;
  nine files, latin subset, 150 KB) are now inside the one file, as OpenDyslexic already was.
  The page asks no other server for a font, so the lettering is there on first paint, the same
  offline and from `file://`. The file grows from 4.04 to 4.15 MB. Licences (all SIL Open Font
  License) sit beside the files in `crates/cli/assets/fonts`. The old viewer page is unchanged.
