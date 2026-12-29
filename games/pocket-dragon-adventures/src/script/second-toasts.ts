import type { SecondNews } from "../page/second-news.ts";

// The short words that pop up for what happens in the secret garden and the second quest. Drafts for the owner.
export const secondToasts: Readonly<Partial<Record<SecondNews, string>>> = {
  answer: "Right answer",
  boost: "Speed boost",
  box: "Surprise",
  can: "Diesel",
  core: "A power core goes dark",
  crash: "Crunch",
  freed: "A guard is free of the spell",
  garden: "The secret sky garden",
  gift: "A gift from the garden",
  key: "A key to the Lair",
  lamp: "The lamp glows",
  lampsOut: "The lamps go out",
  life: "One more life",
  mend: "Feeling better",
  placed: "A perfect match",
  pump: "A pump chokes and stops",
  rocketOut: "A rocket got away",
  roof: "The roof is opening",
  shield: "Shield up",
  spin: "Spin out",
  star: "Star fire: your fire burns twice as hot",
  wrong: "Wrong answer",
};
