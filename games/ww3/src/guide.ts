import type { Guide } from "@frostbite/game-sdk/guide";

// The card over the picture before the first run, drawn by the SDK as every game's is: what the game is called, what the player does and how to
// begin. The press that puts it away starts the run and the opening's music with it (a browser lets nothing sound before a press).
export const guide: Guide = {
  lines: [
    "ARROWS OR WASD: WALK AND STEER",
    "J: USE OR STRIKE. K: BOARD OR GRAPPLE",
    "L: DANCE OR SPECIAL. G: NEXT QUEST",
  ],
  start: "ENTER TO START",
  title: "WW3",
  touchLines: [
    "STICK: WALK AND STEER",
    "BUTTONS: USE, BOARD, DANCE, WRESTLE",
    "DRAG THE PICTURE: LOOK AROUND",
  ],
  touchStart: "TAP TO START",
};
