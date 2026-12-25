// The story as a short list in the corner of the screen: what is done, what to do now and how far along it is. A draft for the owner.
export const questTitle = "Light the tree";
export const questSteps = {
  family: "Find the family",
  hill: "Go up the hill, all together",
  lamp: "Help the last lit lamp",
  loom: "Weave the jackets on Mama's harp",
  threads: "Listen to the sly snakes",
  tree: "Touch the ancestor tree",
} as const;
export type QuestStep = keyof typeof questSteps;
