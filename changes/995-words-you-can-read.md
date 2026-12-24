### Words you can read, in every pack (item 995)

Every piece of text in the main windows, cards, tooltips, menus and map keys was measured against the pixels behind it, in all ten theme packs: 65,000 pieces, of which 2,774 stood under the reading floor of 4.5 to 1. Pigment, Gruvbox, Woodblock and Bookcloth were the worst. A loss on the top bar in Pigment stood at 2.5 to 1.

- A pack's pigments stay as they are in bars, marks, borders and on the map. Words wear a twin of the same hue, lifted only as far as reading asks (`wordInk` in `page/01-core.js`, the `-t` names in `page/style.css`). A pack whose ink already reads keeps it.
- A gain's words stand a step lighter than a loss's, so the two stay apart for an eye that does not part red from green.
- Buttons that are not chosen, the small notes under figures, order names, class names, law sides and chips that cannot be used yet all read now.
- Signal, the pack made for colour blindness: ruin's grey is darker, because it was one colour with the Directorate's purple to a red-green blind eye.
- After: 96 of 65,000 at the first full pass, most of them boxes caught fading in or out; the rest were fixed after it.
- A new rule that colours words uses the `-t` ink. Test `tools/page/readable.js` holds that, every pack's inks, and the pages of Pigment and Gruvbox measured on the screen (`all` measures every pack).
