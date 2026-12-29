// The Road's milestones as bits of its `flags`, in the order of their ids. Each is decided by the Road's own state, so a replay decides
// it the same way.
import { ninthMania } from "./manias.ts";

export const roadMilestones = [
  "golden-invite",
  "first-finisher",
  "submission-win",
  "kick-out",
  "reversal",
  "high-flyer",
  "perfect-drill",
  "all-gyms",
  "tag-champs",
  "mythic-art",
  "cold-storage",
  "rug-exposed",
  "inspection-passed",
  "enforcers-beaten",
  "gas-fee",
  "genesis-champion",
  "three-belts",
  "bet-10x",
  "back-from-zero",
  "picks-right",
  "untouchable",
  "quick-win",
  "iron-hattrick",
  "legacy-2500",
  "legacy-5000",
  "moon-shot",
  "rest-in-peace",
  "dance-master",
  "signature-moves",
  "penthouse",
  "full-drip",
  "flow-state",
] as const;
export type RoadMilestone = (typeof roadMilestones)[number];

export const flag = (id: RoadMilestone): number =>
  1 << roadMilestones.indexOf(id);

export const roadEarned = (flags: number): readonly string[] =>
  roadMilestones.filter((id) => (flags & flag(id)) !== 0);

// The exhibition's own four, which never come from the Road.
export const exhibitionMilestones = [
  "exhibition-win",
  "scramble-survivor",
  "cage-escape",
  "ladder-climb",
] as const;

// Milestones decided by the Road's state beyond its 32 flags: CAT WALK, a walkout of 500 style or more (`walkout.ts`); SHOWSTOPPER, all
// three of the Dance Studio's battle dancers beaten; BOWL BOSS, all three of the Hover Park's riders beaten at H.O.V.E.R.
// (`practice.ts`); NINTH MANIA, the main event of the ninth Genesis Mania won (`manias.ts`).
export const catWalk = "cat-walk";
export const showstopper = "showstopper";
export const bowlBoss = "bowl-boss";

export const milestoneIds: readonly string[] = [
  ...roadMilestones,
  catWalk,
  showstopper,
  bowlBoss,
  ninthMania,
  ...exhibitionMilestones,
];
