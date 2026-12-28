# Floe Run: decisions for the owners

Answered on 2026-12-03: three.js is kept (1), the bundle size is accepted (2), the game is titled **Floe Run** (3; its id stays
`frost-run`), and Pip stays as the fifth hero (4).

What this game asked the owners to decide, and what it does now. Items 1 to 4 are answered; items 5 to 7 are notes.

## 1. three.js for the rounds in 3D (decided: keep it, at Pocket Dragon's pin)

**What.** `three@0.187.0` at run time and `@types/three@0.187.0` for the tests, the same exact pins Pocket Dragon's decision record
already argues for, so the repository carries one version of it. Only `src/screen/` and `src/view.ts` import it. The rules never touch it.

**Where WebGL is missing.** `createView` fails over to `src/screen/flat.ts`, which draws the same run from above on a 2D canvas, with the
same sounds and the same orange flash. A run is the same run either way, so nothing is lost but the look, and the page tests (jsdom has no
WebGL) play on it.

**Licence.** MIT. The SDK's build drops comments from the bundle, so the notice ships as a file: `assets/third-party-notices.txt`.

## 2. The size of the bundle (decided: accepted for now)

| Bundle                                 | Minified |   Gzip |
| -------------------------------------- | -------: | -----: |
| `main.js`                              | 1,847 KB | 654 KB |
| the creatures in it (`data/cast.json`) |   657 KB | 348 KB |

The frame allows no fetch, so the seven creatures (five heroes, a penguin, a whale) ship inside the script as text, written by
`art/sculpt/build.py`; everything else is made in code. That is less than the 698 KB the owners accepted for the first version, whose
sixteen Blender models, arenas included, were 401 KB of it. The verifier is the rules only and has none of this.

**What was wanted.** Whether about 700 KB gzipped is acceptable for a 3D game: it is.

## 3. The title (decided: Floe Run; the id stays `frost-run`)

The catalogue already has **Frost Runner**, and "Frost Run" read as the same game, so the owners titled this one **Floe Run** (the
runner-up). The id stays `frost-run`, so the folder, the manifest's file, the verifier and every milestone keep their names.

## 4. Five heroes, not four (decided: keep Pip)

The brief named four heroes for the select: a neon holographic ram (Volt), a baby dragon (Nib), a spirit miner (Lumen) and an ice giant
(Hrimm). Pip, the round snow creature with a scarf from the first brief, is kept as a fifth and is the default. Each hero has a
milestone for a win, so dropping Pip would drop `win-as-pip` as well, which is safe only before the milestones are defined on the chain.

## 5. Milestones (a draft)

Twenty-three, decided by run state alone, each from one event; titles and descriptions are a draft for the owner. Each has a drawing in
`milestones/`, named for its id, so the staff page's **Define many milestones** takes the folder as it is. `test/milestone-art.unit.test.ts`
checks every drawing against the platform's sanitiser and size limit. In the game, each is struck as a medallion when it is earned
(`src/ui/badge-marks.ts` picks its emblem and metal), which flies into a gold counter in the readouts.

## 6. Sharing (a note)

The frame allows no downloads and no share sheet, so the cards' Save and Share are refused inside it, and say how to keep the picture by
hand instead. For the buttons to work, the frame would need `allow-downloads` in its sandbox and `web-share` in its permissions
(`features/games/src/ui/game-player.tsx` and `packages/game-sdk/src/frame-headers.ts`): the owners' change, not this game's.

## 7. The first screen on a phone (a note)

The platform's phone layout check allows only its three icons to be pressed on a phone's first screen. So on a touch screen the hero
select has no buttons of its own: a swipe anywhere turns the ring and a tap plays, and the card says so. The four thumb buttons are there
from the start, out of sight until a run begins, so nothing moves under a thumb when one does. Type is the system's monospace: the frame
loads no outside fonts, and bundling one would add to item 2.

## 8. The heroes' lines and the cards' boasts (a draft)

Every line is in `src/script/lines.ts` and `src/script/cards.ts`, in the game's own words, for the owner to change. A card names the
address people play at (`playAt`, now `https://signet.frostfun.app/games`), which should follow the platform when it moves.
