// What is written over the dragon as one of its skills grows: which, and what it can do now. Drafts for the owner.
export const grownWords = {
  sight: {
    name: "Your sight deepens",
    now: (seconds: string) => `Dragon vision lasts ${seconds} seconds`,
  },
  speed: {
    name: "You grow quicker",
    now: (hops: number, dashes: number) =>
      `${String(hops)} hops and ${String(dashes)} dashes in the air`,
  },
  wings: {
    name: "Your wings grow",
    // On a keyboard, and on a touch screen.
    now: (seconds: string) =>
      [
        `Hold Space and Shift: fly for ${seconds} seconds`,
        `Hold Hop: fly for ${seconds} seconds`,
      ] as const,
  },
} as const;
