[Türkçe](README.md) · **English**

# Ghost Hotel

![Ghost Hotel](assets/img/cover.webp)

A 3D horror game for 1-4 players. Gather evidence in a dark hotel, work out who the ghost is and send it off. It is looking for you too.

## How a night goes

1. Take a tool from the lobby shelf and find the coldest room. That is where the ghost lives.
2. Collect three of the six kinds of evidence. Which three you find tells you which of the ten ghosts it is.
3. Choose the ghost in the journal and ring the bell at reception.
4. Bring the three glowing items to the circle in the ghost's room and read the prayer.

Sanity falls in the dark, and low sanity brings more hunts. When the lights flicker, hide: get in a wardrobe, hold your breath, or turn a corner and close the door. Anyone caught becomes a spirit, and a friend can bring them back after the hunt.

## What's in it

- **Ten ghosts:** each has three kinds of evidence and its own habit. One plays with doors, one hears runners, one takes the shape of your friend during a hunt.
- **Seven tools:** field meter, thermometer, UV light, spirit radio, notebook, camera and incense.
- **A new hotel every night:** the floor plan, items and ghost room change each time. Two hotel sizes, three difficulties, plus power cut and one-tool options.
- **Seven nights:** a campaign that gets harder, with five stars per night.
- **Hotel of the day:** everyone gets the same hotel and the same ghost that day.

## Who with

- Alone or with bots.
- 2 people on one device with split screen.
- Up to 4 people in online rooms. You can join while a night is under way.

## Controls

- **Keyboard:** WASD move, Shift run, E use, F tool, Q swap tool, R torch, J journal, 1-0 choose a ghost.
- **Gamepad:** left stick move, LT run, A use, RT tool, LB swap tool, B torch, Y journal.
- **Touch:** drag on the left to walk, use the buttons on the right.

Controls are shown on screen while playing. You can rebind them and change the brightness in Settings.

## For developers

No build step, only static files. On game.cayadev.com the SDK comes from the site itself. Without the SDK the game runs offline only.

To run it locally, open the folder with a local server: `npx serve .`

Tests (Node 20+): `npm test`. If the `GAMECAYADEV_PATH` environment variable points to the site repository, `cayagame.json` is also checked by the site's validator.

| File | Job |
|---|---|
| `js/map.js` | Floor plan generator, pathfinding, line of sight |
| `js/sim.js` | Tools, evidence, ghost, hunt, ritual, bots, snapshots |
| `js/world.js` | Rooms, furniture and the light map |
| `js/ghost.js` | Looks of the ten ghosts |
| `js/star.js` | Tizemi and Kovaru: model, pose, face |
| `js/view.js` | Cameras, torches, traces |
| `js/game.js` | Options, HUD, journal, seven nights, achievements |
| `js/kit/` | Shared kit: menu, network, input, sound, 3D stage |
| `tools/` | Scripts that measure floor plans and bot nights |

[Tizemi](https://github.com/CaYatur/Tizemi) and [Kovaru](https://github.com/CaYatur/Kovaru) are playable in their own outfits. Their models download only when needed.

Graphics and sounds are made in code. Used: [three.js](https://threejs.org) (MIT), [Geist](https://vercel.com/font) (SIL OFL 1.1).

## License

Code is MIT, see `LICENSE`. The characters Tizemi and Kovaru (`assets/star`) © Çağan Turgut, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The models were made lighter for this game.
