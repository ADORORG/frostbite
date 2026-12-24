import type { FindWords, PhotoFind } from "./finds.ts";

// The family's photographs, on the wall of the hall: what each is of, and what is written on the back of it. A draft for the owner.
const more = "Turn it over. Something is written on the back.";
export const photoWords: Readonly<Record<PhotoFind, FindWords>> = {
  photo0: {
    does: "Everybody, on the porch, the summer the garden came up.",
    kind: "On the wall of the hall",
    look: more,
    name: "The whole family",
  },
  photo1: {
    does: "Kai, not smiling, on purpose.",
    kind: "On the wall of the hall",
    look: more,
    name: "The builder",
  },
  photo2: {
    does: "Zora with stars in her hair. They were there before the photo.",
    kind: "On the wall of the hall",
    look: more,
    name: "The maker",
  },
  photo3: {
    does: "Mama and Daddy, dancing in the kitchen when they thought nobody saw.",
    kind: "On the wall of the hall",
    look: more,
    name: "Mama and Daddy",
  },
  photo4: {
    does: "Kai and Zora, one second before the water fight.",
    kind: "On the wall of the hall",
    look: more,
    name: "Partners in everything",
  },
};

export const photoBacks: Readonly<Record<PhotoFind, readonly string[]>> = {
  photo0: ["All of us, all at once.", "Hold on to this one.", "Love, Mama"],
  photo1: ["He built the frame himself.", "I am so proud of you, son.", "Dad"],
  photo2: ["She said: draw me bigger.", "So we did.", "Love, Mama"],
  photo3: ["Zora took this one.", "Caught you!", "Z."],
  photo4: ["Nobody won.", "Everybody got wet.", "K. and Z."],
};
