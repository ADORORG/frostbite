import { hex, type Rgb } from "./paint.ts";

// How a dragon looks: its colours (in the screen's sRGB scale) and the few shapes that differ between the grown tiger dragon in
// streetwear and the hatchlings that come out of the neon eggs. Both are Pocket Dragons' tiger dragon, used with their permission.
export interface DragonLook {
  readonly kind: "tiger" | "hatchling";
  // The coat: its main orange, the darker orange of the crown and back, and the snout's lighter one.
  readonly fur: Rgb;
  readonly furDark: Rgb;
  readonly snout: Rgb;
  // The pale fur of the jowls, chin, brows and chest (cream on the tiger, a yellow-green on a hatchling).
  readonly pale: Rgb;
  readonly paleShade: Rgb;
  readonly stripe: Rgb;
  readonly iris: Rgb;
  readonly irisRim: Rgb;
  readonly horn: Rgb;
  readonly hornTip: Rgb;
  readonly ear: Rgb;
  readonly earInner: Rgb;
  readonly wing: Rgb;
  readonly wingBone: Rgb;
  readonly claw: Rgb;
  readonly nose: Rgb;
  // How shiny the skin is: 0 for soft fur, 1 for the glossy, toy-like coat a hatchling comes out of its egg with.
  readonly gloss: number;
  // The head's half-width in metres, and the eye's radius beside it.
  readonly head: number;
  readonly eye: number;
  // How far apart the eyes sit (radians either side of the nose) and how high (radians above the head's middle).
  readonly eyeSpread: number;
  readonly eyeRise: number;
  // How low the upper lids rest (0 wide open, 1 shut), and how steeply they slope toward the nose: a frown when it is high.
  readonly lid: number;
  readonly frown: number;
  // The horns' length and thickness at the root, in metres.
  readonly hornLength: number;
  readonly hornRoot: number;
  // Whether it wears the bandana, the shirt, the gold chain and the bracelets.
  readonly dressed: boolean;
}

export const tigerLook: DragonLook = {
  claw: hex("#f1e3c8"),
  dressed: true,
  ear: hex("#2b2420"),
  earInner: hex("#5c3423"),
  eye: 0.07,
  eyeRise: 0.07,
  eyeSpread: 0.37,
  frown: 0.5,
  fur: hex("#e9782a"),
  furDark: hex("#b5541a"),
  gloss: 0.1,
  head: 0.222,
  horn: hex("#e3772a"),
  hornLength: 0.13,
  hornRoot: 0.047,
  hornTip: hex("#c8611f"),
  iris: hex("#f7bd2a"),
  irisRim: hex("#c9730c"),
  kind: "tiger",
  lid: 0.33,
  nose: hex("#4a2414"),
  pale: hex("#f1dfc2"),
  paleShade: hex("#d9b98a"),
  snout: hex("#ef8233"),
  stripe: hex("#1d1410"),
  wing: hex("#3e2a1f"),
  wingBone: hex("#e07f2c"),
};

export const hatchlingLook: DragonLook = {
  claw: hex("#d8db6a"),
  dressed: false,
  ear: hex("#1c1714"),
  earInner: hex("#3a2a22"),
  eye: 0.072,
  eyeRise: 0.1,
  eyeSpread: 0.4,
  frown: 0.08,
  fur: hex("#ea4b1c"),
  furDark: hex("#c63a12"),
  gloss: 0.75,
  head: 0.215,
  horn: hex("#e8501f"),
  hornLength: 0.12,
  hornRoot: 0.036,
  hornTip: hex("#f06a2a"),
  iris: hex("#f4a21d"),
  irisRim: hex("#a4520a"),
  kind: "hatchling",
  lid: 0.08,
  nose: hex("#7a2410"),
  pale: hex("#cdd24c"),
  paleShade: hex("#a9ad2f"),
  snout: hex("#ee5a24"),
  stripe: hex("#191210"),
  wing: hex("#1c1714"),
  wingBone: hex("#2c221c"),
};
