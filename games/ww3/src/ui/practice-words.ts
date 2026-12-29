import { roster } from "../roster/index.ts";
import { pick } from "../world/pick.ts";

// The words of practice: the Dance Studio's card (the runway, a class, a battle, or the week's training), the Hover Park's (a game of
// H.O.V.E.R. or a ride), the quests that point to them, and the heads-up panels for a battle and a game.

export const practiceWords = {
  studio: "DANCE STUDIO",
  studioPrompt: "Dance Studio: practise",
  parkPrompt: "Hover Park: H.O.V.E.R. or a ride",
  studioLine: "Practise here before you fight: walk, dance, battle",
  runway: "Walk the runway",
  danceClass: "Take a dance class",
  battle: "Dance battle",
  train: "Train here this week",
  park: "HOVER PARK",
  parkLine: "Riders set tricks at the lip; land theirs or take a letter",
  game: "Game of H.O.V.E.R.",
  ride: "Just ride the bowl",
  back: "Not now",
  first: "PRACTISE FIRST",
  firstLine: "Walk, dance class and a battle at the Dance Studio",
  allBeaten: "beaten them all",
  you: "You",
  vs: "vs",
  theirMove: "THEIR MOVE",
  yourMove: "YOUR MOVE",
  watch: "Watch the call",
  answer: "Answer move for move, on the beat",
  lip: "LIP",
  setTrick: "Set a trick at your lip: any button (hold a way for a harder one)",
  landTrick: "Land it at your lip",
  theyRide: "rides up to the lip",
  won: "WON",
  lost: "LOST",
} as const;

export const questPractice = {
  runway: "Walk the runway at the Dance Studio",
  danceClass: "Take a dance class at the Dance Studio",
  battle: "Dance battle at the Dance Studio",
  game: "Game of H.O.V.E.R. at the Hover Park",
} as const;

// The tricks: Strike a flip, Grapple a grab, Special a spin.
export const trickNames = ["Flip", "Grab", "Spin"] as const;

// The Dance Studio's three battle dancers and the Hover Park's three riders: wrestlers from the roster, the same ones every Road, never
// the player's own.
export function battlerOf(at: number, avoid: number): number {
  const index = (at * 83 + 41) % roster.length;
  return index === avoid ? (index + 1) % roster.length : index;
}
export function riderOf(at: number, avoid: number): number {
  const index = (at * 97 + 13) % roster.length;
  return index === avoid ? (index + 1) % roster.length : index;
}
export const nameOf = (fighter: number): string => pick(roster, fighter).name;
