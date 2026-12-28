import type { Guide } from "@frostbite/game-sdk/guide";

// What the first screen says before the first run: the quest, what the player does, and how to begin. It is drawn by the SDK over the idle
// screen, where the dragon waits in its beam of light.
export const guide: Guide = {
  lines: [
    "FIND THREE RARE NEON EGGS IN THE DEPTHS",
    "ARROWS WALK, SHIFT RUNS, F BREATHES FIRE",
    "SPACE HOPS, C ROLLS, E REACHES, Q DRINKS",
    "GATHER PLASMA, X UNLEASHES A NOVA",
    "TAKE THE HEART EGG, THEN RUN FOR IT",
    // (This card is only ever seen where there is no three-dimensional view.)
    "FOR 3D, TURN ON HARDWARE ACCELERATION",
  ],
  start: "ENTER TO START",
  title: "POCKET DRAGON ADVENTURES: DUNGEON QUEST",
  touchLines: [
    "FIND THREE RARE NEON EGGS IN THE DEPTHS",
    "DRAG TO WALK, FURTHER TO RUN, TAP TO REACH",
    "BUTTONS: FIRE, HOP, ROLL AND NOVA",
    "TAP THE FLASK TO DRINK A POTION",
    "TAKE THE HEART EGG, THEN RUN FOR IT",
    "THIS DEVICE PLAYS ON A MAP",
  ],
};

// How to begin, under the dragon chosen in the carousel: the key or the touch (or, with a controller, the button that hops), then what it does.
export const beginWith = {
  does: "TO START",
  held: "SPACE",
  key: "ENTER",
  touch: "TAP",
} as const;
