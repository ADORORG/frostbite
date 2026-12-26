import type { RelicFind } from "./finds.ts";
import type { FilmId } from "../view/films/films.ts";

// The one line at a time under a film: when it comes, in seconds, and what it says. A draft for the owner.
type Line = readonly [at: number, words: string];

export const filmLines: Readonly<Record<FilmId, readonly Line[]>> = {
  ancestors: [
    [0.3, "Heard at last, they let go."],
    [3.1, "Every one of them has a name."],
    [5.2, "And every one of them is home."],
    [9.4, "Look who came to see you."],
  ],
  family: [
    [0.3, "One. Two. Three. Four."],
    [2.7, "Nobody is missing now."],
  ],
  grow: [],
  hologram: [
    [0.2, "Kai: It's small in here. Watch."],
    [2.4, "He drew every line of it himself."],
    [5, "And he left room in it for a whale."],
    [8.2, "Kai: Told you."],
  ],
  jackets: [
    [0.2, "Six threads, and two hands that remember how."],
    [3.9, "Every sign in it is somebody."],
    [6.6, "One for each of you."],
    [10.4, "You never stood by yourself."],
  ],
  kept: [[0.3, "This one is yours to keep."]],
  snake: [
    [0.4, "The hill is moving."],
    [2.4, "It is so big."],
    [5.4, "Look closely. It is made of people."],
    [8.7, "They fell asleep sad, a long time ago."],
  ],
  sparky: [
    [0.2, "Every light in the house went out but this one."],
    [2.5, "Oh! It's somebody."],
    [5.4, "There you are, Sparky."],
  ],
  together: [[0.3, "Everybody, all at once."]],
};

// The deck, played before any of the family has been found.
export const aloneLines: readonly Line[] = [
  [0.3, "Just you, for now. Save them the next one."],
];

// What a relic did, under its own small scene, and how long the scene is.
export const relicSeconds = 8.4;
export const playLines: Readonly<Record<RelicFind, readonly Line[]>> = {
  banneker: [
    [0.3, "Every wheel, carved from wood by hand."],
    [4.5, "It struck, and a whole town knew the hour."],
  ],
  jones: [
    [0.3, "Hot road. Cold truck."],
    [2.6, "Oranges, milk and medicine, fresh all the way."],
  ],
  mccoy: [
    [0.3, "A drop at a time, while it runs."],
    [3.6, "So the train never has to stop for oil."],
  ],
  morgan: [
    [0.3, "Everybody wants to go first."],
    [2.2, "Arms up. Everybody waits."],
    [5.2, "Now go, one road at a time."],
  ],
  walker: [
    [0.3, "It began with one tin."],
    [3.4, "Then thousands of women had work of their own."],
  ],
  woods: [
    [0.3, "The train is still moving."],
    [2.2, "Its message runs ahead of it, along the wire."],
    [4.7, "The station answers, and the train knows to stop."],
  ],
};

export const filmWords = {
  skip: ["[E] Skip", "Tap to skip"],
} as const;
