import type { FindWords, RelicFind } from "./finds.ts";

// The relics of the house, one in each room: things a Black inventor gave the world, each as it was. Every line is a fact about them; the
// words are a draft for the owner.
export const relicFacts: Readonly<Record<RelicFind, FindWords>> = {
  banneker: {
    does: "Benjamin Banneker studied a pocket watch, then carved a whole clock of wood that struck the hours for decades.",
    kind: "Relic of the hall",
    look: "Look between the plates: every wheel is cut by hand.",
    name: "Banneker's wooden clock",
  },
  jones: {
    does: "Frederick McKinley Jones built the cooler that rides on a truck, so food and medicine stay cold all the way.",
    kind: "Relic of the children's room",
    look: "Find the frost on the pipes.",
    name: "Jones's truck cooler",
  },
  mccoy: {
    does: "Elijah McCoy's cup fed oil to a steam engine while it ran, so it never had to stop to be greased.",
    kind: "Relic of the kitchen",
    look: "The glass shows how much oil is left.",
    name: "McCoy's oil cup",
  },
  morgan: {
    does: "Garrett Morgan gave the traffic signal a warning step between stop and go.",
    kind: "Relic of the meadow",
    look: "Its arms rise when everyone must wait.",
    name: "Morgan's traffic signal",
  },
  walker: {
    does: "Madam C. J. Walker made care for Black women's hair, and gave thousands of women work of their own.",
    kind: "Relic of the parents' room",
    look: "The lid still has its shine.",
    name: "Madam Walker's tin",
  },
  woods: {
    does: "Granville Woods found a way for moving trains to talk to stations, through the air between the train and the wire.",
    kind: "Relic of the office",
    look: "Press the key in your mind: short, long, short.",
    name: "Woods's railway telegraph",
  },
};
