# Strata on itch.io: the page, ready to paste

Draft for the early access page (Raven's card, 10 Dec: "Early access, full 1.0 later"). Every line passed `docs/voice-scan.py` (see `scan.sh`). Every
feature it names shipped by 0.147.0.

## Settings

| itch field | Value |
| --- | --- |
| Title | STRATA |
| Project URL | blacklotusreforged.itch.io/strata |
| Short description | Grand strategy on a Marxist engine. Rule a realm's ruling class and live with what it builds. |
| Classification | Games |
| Kind of project | HTML (the "itch" workflow pushes the `html` upload; tick "This file will be played in the browser" on it once) |
| Viewport | 1280 x 720; tick "Fullscreen button"; leave "Automatically start on page load" off |
| Release status | In development (early access; 1.0 comes when its goals are met) |
| Pricing | Donate / pay what you want: minimum $0, suggested $5 |
| Downloads | `strata-offline-<version>.html` (same game, one file, runs from disk) |
| Genre | Strategy |
| Tags | grand-strategy, simulation, economy, politics, historical, procedural-generation, sandbox, marxism, singleplayer, pixel-art |
| AI disclosure | Yes. Tag ai-generated, with code and text ticked; graphics and sound not ticked (drawn and synthesised by code, no generator) |
| Accessibility | Tick "Color-blind friendly" (the Signal pack, Okabe-Ito inks); "Configurable controls" no; "Subtitles" n/a |
| Community | Comments on |
| Revenue share to itch | 10% (default) |

## Body

**STRATA** is a grand strategy game about what sits under the map. You rule a realm as its ruling
order: the lords, capital, a Directorate, or the workers' councils. The world is simulated class by
class, down to who makes what, who takes it, who goes hungry, who is organised, and who has worked
out why.

Every lever that pushes your line up also feeds the contradictions that can overthrow you. The mills
you build hire the hands who will one day strike them. A hungry province sends its people down the
road to your rival's towns, and the poor you send to war come home with demands of their own.

### In this build (0.147.0)

- A generated world of 60 regions on a map that loops at every edge. Rock, rain, cold and the
  seasons decide where farms, mines and fuel works pay.
- Four ruling orders, each with its own line to push and its own way to fall. Orders change by
  revolution, by reform and by conquest.
- Buildings decide the jobs, the jobs decide the classes, and the classes decide the politics.
  A pit town and a clerks' town vote differently.
- Laws, congresses, the press and the churches, each owned by someone who sets its line.
- Migration, enclosure, and births and deaths counted by class.
- War on fronts with occupation. You choose who is called up, who pays and the war plan, and a lost
  war can turn into a revolution.
- Other realms play by the same rules you do.
- People counted as rows of small figures in the Isotype manner. Strikes, harvests and overturnings
  open on woodcuts cut from the event's own numbers.
- The same world as a globe, a flat map or a Mercator, ten theme packs, and OpenDyslexic one tap
  away.
- Seas, ranges, great rivers and lakes found from the ground itself, named in the tongue of the
  nearest region and lettered on the map the way an atlas does.
- Windows behind food in store, product and the treasury, showing what fills and drains each month
  with the levers beside them.
- A neighbour in arms has its own choices, to declare war or shut the border. Before a game, hover
  another realm to weigh it against your pick.
- Legends read as a chronicle, with each year set once in the margin.
- Share a world by link. The seed travels in the address, so nothing touches a server.

### Early access

Strata is whole and plays from start to finish, and more comes before 1.0. Named people and their
stories are planned for January. A save replays your choices on the engine, so a reign you start
today keeps loading through updates, though the world may run differently after a big update.

### Play

Strata is free to play here in your browser. The download is the same game as one HTML file that
runs offline. Pay what you want; $5 pays for the next update and a Steam release. Your game is kept
after every month, and Save gives you a code to paste on another machine.

Hover any underlined word for what it means. There is no tutorial.

### Privacy

Played here in the browser, Strata sends its developer a play log unless you turn that off. A card
says so before your first game and holds the switch, and the same switch is in the menu. Nothing is
sent until you answer the card.

A log holds one line of figures for each year you play, the choices you made, the save code of the
game, how long each set of instruments played, and any error the page raised. It also holds how
smoothly the game ran: frames a second and how long frames took, with the speed, the view, the size
of the window and the map, your screen's pixel ratio, and the name of your graphics card as your
browser reports it. It holds no name, no email and no account. It carries one
random number, made in your browser and sent with each log, so the developer can see that two games
came from the same browser and count who comes back. The number says nothing else about you. Turning
logs off deletes it from your browser. Logs already sent keep it until you ask for them to be
removed: rest the mouse on "send play logs" in the menu to see the number, and quote it in a comment
below. If you agreed to logs before the number or the timings were added, the card asks
again on each visit until you answer, and the new part is not sent before then. The log goes to a receiver the developer runs at Cloudflare.
Once a day, while logs are on, the game also reads back from the receiver how long each set of
instruments has been heard over every player's games, to order the sets on the Sound card. That read
sends nothing about you. The receiver sees your network address, as any website does, and does not store it. The game sets no
cookies and uses no other analytics.

The downloaded file sends nothing. Saves and settings are kept in your browser.

### How it was made

Strata was designed and directed by ghosthermes. Its code and its in-game text were written by
Claude, an AI model made by Anthropic, to that design and a written style guide. The builds were
played and sent back with corrections.

No image, sound or text generator runs while you play. Every map, figure and woodcut is drawn by the
game's code, and the sound is synthesised in your browser the same way.

### Source and contact

Source code, MIT: https://github.com/ghosthermes/Strata. Bugs and thoughts go in the comments below.

## AI statement (itch's optional field)

Code and in-game text were written by Claude (Anthropic) to my design and style guide. Maps,
figures, woodcuts and sound are drawn and synthesised by the game's own code; no image or sound
generator was used.

## Cover and screenshots

`/mnt/project-files/strata/promo/release/0.147.0/`, made by `node tools/promo/shots.js 7 160 30`.
