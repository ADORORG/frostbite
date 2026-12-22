import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";
import { movesType } from "./rules/moves.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing, reads its rune stone and walks its ring of plasma, rolls
// through the gallery's first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and
// reads the west chamber's stone, burns the curtains of vines, unleashes a plasma nova in the crypt that lights all three braziers at once,
// lifts the cyan egg and reads the sanctum's stone, gathers every shard, both potions and ten of the thirteen relics (the whole Dragon
// Flute among them), burns the shrine's seal open and sends the whole banana bunch flying, unleashes a second nova in the shrine, takes
// the satchel of $DUN and the Heart Egg, runs the Fire Run (hopping the molten cracks, and calling a dragon down with the flute) ahead of
// the collapse and hatches the eggs in the incubator, without drinking a potion and in under eight minutes; then it follows Defu's ship,
// drives the kart down the canyon to her Lair, frees her guards, solves her riddles, climbs its three floors and cracks the rocket. It earns
// 37 of the 40 milestones (not "blade-roll", "sure-footed", "untouched"). It is a plain
// record, not one built with the SDK's recorder, so the published verifier carries only the rules and not the recorder's schema library.
// Each line is one input of the record, its moves packed as `rules/moves.ts` packs them.
const inputs = `
m116m01m1Nm01m47m35m45m35m45m33m01mDHmE5mD2m01mE5mF5mE5mF5mE5mF1m01m5Bm45m54m01m1Cm23m01m4Am55m45m51m01mEBmF5mE5mF1m01m11DmG5m01mF
AmG5m01m45m35m01m1Fm25mG1m01mDGmE5mD5mE5mD5mE5mD5mE3m01m4Fm35m45m35m43m01mD1m0f1Kf01m6Bm55m66m55m65m55m65m55m65m55m65m55m64m01mE
FmF5mE5mF5mE3m01m51m0f1Kf01mFFmG5mF5mG5mF1m0a1m46Sa18m35m45m34m01m45m55m45m52m01mC5mD5mC32m01m1CmG5m15mG5m15mG5m15mG1m02mD2JmE5m0
2mE5mD5m01m72Bm65m75m65m75m65m75m61m01mGHm12m01mEImF4m01mCLm01mAGmB5m91m01m8Km91m01m6Gm75m51m01m4Km51m01m2Hm35m01mD25mE4m01mD14mE
5mD2m0AmDoCm47m01m53m01Vm5o8m01m5Fm65m55m65m55m64m01mDPmC5mD5mC3m01mG1m0f1Pf01mDZmC3m01mG1m0f1Pf01mEQmF5mE2m01mA5mB5mA5mB1m01mG1m0
f1Pf01mDSmC5mD5m01mG1m0f1Pf01mDKmC5mD5m01mD5mE2m01mG1m0f1Pf01mDZmC3m01mG1m0f1Pf01mENmF5mE5mF1m01mDQmC5mD5mC5mD5mC5mD5mC5m01mDLmE
1m0a1m8C0m75m85m01mDWmC5mD5mC5m01m11Hm25m15m25m14m01m75m65m75m65m75m0a1m69Fa5m75m65m75m65m75m65m75m61m01m910m84m01m1Xm01m6Bm55m6
6m55m65m55m61m01m3Gm45m32m01m53Im42m01m7Am85m74m01m38m25m35m01m52Xm42m01m6Sm55m65m55m65m55m64m01m55m45m55m45m55m45m55m45m55m45m5
5m45m55m45m5Nm65m55m65m55m65m55m65m55m61m01m4Qm53m01m5Tm65m55m65m55m65m55m65m55m65m55m61m0s18mD4Sm01m4Rm02m55m01m15m25m15m25m15m2
5m15m25m15m25m15m25m15m21m01mFImG5m02m7Cm65m75m65m75m65m75m65m76m65m75m65m01m1Nm21m02m2Nm35m25m35m25m34m01m9Zm01m5Ym65m55m65m55m6
5m55m64m03mA48m95mA5m95mA5m95mA5m93m01m75m65m72m01mGHm15mG5m15mG5m15mG5m14m01m31Nm45m35m45m35m45m35m45m36m42m01m7Gm65m75m65m75m6
5m7DXa1m64m01m2Om33m01m42m0a1m7BRm65m75m65m75m65m75m65m72m01mGHm15mGAm0a1mD9FaLmC5mD3r1hAmC9m01mD3h1y1Hy035m01mF60f11f0m0mF3f11f0
m0mF7mE2f13mG1f0m0mF5f11f0m0mE4f11mG1f0m0mE4f11f0m0mF2f13m21f0m0mE5m01m114mG2m01m11Em0s17m911m01m111m01mE5mD5mE5mD5mE5mD5mE5mD5mE
4m01m52Cm01mDQm01mBLm01m91YmA2m01c69m9YmDGm810a1m02Hm113mD10m521m8Em95m85m95m85m95mD23mC5mD5mC5m1Mm25m15m25m15m25m15m25m15m25m5Om9
Gm417m35mA21a1m02Im35m25m35m25m31m01m119m21m01mFFm01m11YmG2m01m3Lm01m213m35m25m35m2Am14m01mGCmF2m01mAVm95mA5m95mA5m95mA6m95mA5m9
4m01mG17m0a1r0mD48m98r1m02UmD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDFr0mC7mD5mC2r1m014mD1m01mD1m02mD
1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDy1Jy0Fcr01Um0Br1mDhGr02Gr11r02r11r01r11r02r11r01r11r02r11r01r11r0mB2r11r0
1r11r02r1mE1r01r11r02r1mD1r01r11r01oCm0NmB1m05mBLmEDr11r02r11r01r11r02r1mB1r01r11r02r11r0mE1r11r02r1m07mB6r0mE2r11r01r11r02r1mB1r0
1r11r02r11r0mE1r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r1mD1r02r11r01r1mB1r02r11r01r1m011mFEmCAmD1r01r11r01r11r02r11r01r1
1r02r11r01r11r02r11r01r1m01QmDhMr01r11r02r11r01r11r02r11r01r1oCr0m01CmDo49mC5mD5mC4m0a74mE2JmD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mG5m8
5mG5m85mG5m85mG5m85mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF
5m75mF5m75mF5m75mF5m75mF5m75mFEOm1r1Yr019mFCm15m36m15m35mF5m35mF5m35mF5m35mF5m39mF1f11f05m1Bm35mF5m3f11f04m15m35mFr15m35mF4f11m3
Dm13f02m36m15m3EmF4f11m1f05mF1f11f03m35mF5m15mF5m15mF5m15mF5m36f11f05f11f07mF5m35mF7f18m13f02mF7m1DmF5m1FmF2f1r01f02m35f1Dm14f02mF
Df11f014f11m1f0LmF5m15m35m12f11f02mF5m3Lm1f16mF3f02f15f011f11f016m1Lm31f12f02m15m35m15m37m15mF5m34f11f0Bf11f0Bm15mF5m36m15mF5m15mF
5m12f11f02mF2f1Km1f0Hm35m15mF5m35m15m34f11f0Om15m3Mf11f06m15m35r15m15m35mF5m35mF5m35mF5m19mF5m18mF5m3Gf11f03f11f08mF5m35f11m1f05m3
5m14r08mFr15m15mF1f14m15mF5m36m1f05mFCm15f11mFBm14f01m3Vm15m35m11f11f03m35mF5m15m36m15mF1Ff1Bm32f03mF5m15m3Bm13f11f01m36mF5m19m3
Cm15mF2Lr0Af11f0Fm15m3Ef13f0Rf11mFf06f11f0Hf11f01Cf11f05m16m39f1Mf0Wf17m11f04mF7m1AmF5m15mF5m15mF5m35mF5m1Em35mF4f11m3f03f12mF8m1
1f04m35m15m31f11f03mF5m313mF5m35m15m35m1JmF5m15mF5m14r11m35mF8m1Am38f11mF5m3Bf07f11mFf03f11f01m35mF5m35mF1f11f03m3BmF1f14m15mF3f0
Ir0Ym15mF5m15mF5m35mF5m1DmF5m35mF5m35mF5m3Hf19m15m35m11f0Hr1CmFGm15mF5m35mF5m1A5r0mGUmF9mG19m1JmGCm0f11f0mD6m0f11mE5mD5mE1m01mD1m0
6r1f0mG7m15mF5mE5m19m75m55mG5m33r0Em29m75m55m45m32f13mG1m04m11m08m21m05r1f0m27r0Em1Om0f11f0m11m0f11f0m15mF5mE5mD5m27m3f11m02f0m3
1m0f11f0m31m0f12f0m35m15mG5mF5m45m52m0f11f0m51m0f11m81f04m75m55m45m32f12m01mB5m33f05m0f11f0m31m0f11f0m31m0f11f0m31m0f11f0m31m0f1
1f0m31m0f11f0m31m0f11f0m32m0f11f0m7Km0f11f0mACm75m55m45m32f13mB1m0Jr1f0m75m82r0Tm75m55m45m35m9Lm0f11f0m91m0f11f0m91m0f11f0m91m0f1
1f0m91m0f11f0m91m0f11f0m91m0f11f0m81f14m91m02m85m91m04r1f0mE5mC5mB5mFFr0AmG5mF5mGEm0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0
mG1m0f11f0mG1m0f12f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0mG1m0f11f0
mG1m0f12f0mG1m0f11f0mG1m0f11f0mG1m0f11f0m4Dm55m45m55m46m55m45m52f13m41m06f0m71Pm65m75m65m75m63f12m71m07f0mE3ZmD5mE5m0f1Af0m45m35m4
5m35m91Xm85m95m85m95m85m95m85m9KmA5m65m55mD5mE5m14Em25m15m25m15m25m15m25m15m25m15m22a2OmGYm1Rm2Ka1mE1Ua1m1Bm25m15m25m15m25m15m25m1
5m25m15m25m15m25m15m25m15m25m15m25m15m22Ra2Or1m6Zr0Xm0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0
m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m65m45m35m22f13m61m05f0m61m0f11f0m61f14f0m21LmA1Lm96mAYm9Em0f12mA1m01m91m01mA1m0
1m91m01mA1m01m95mA1m01f0m3Bm41Bm35mB5mCImB5m95m75m66m86m98mAAm0f11f0mC5mB8m0f11f0mC5m0f11r1f0mCUr0LmB3m0f11f0mC8m0f11f0mC1m0f11f0
mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f12f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11m75m55m45m31r1f04mC5m3
5mC5m25mC5mG5mB7r0Wm0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB1f12f02mE9mF5mE12mD5m110m47m51HmDMmCRmDEm1
WmCZm41OmCNmDAmC23m1GmC6m45m519m4AmC14mDMm1WmCNmBDm31OmB5mC9mB2OmA5mB5mA6m0f14f0m2Jm3Em27m35m26m35m25mBWm0f1Hf0mD21m0f11Jf0mB5mA
5mC9mD5mCJm0f11f0m93Bm0f11Jf0mBHmC5m98m15m9Um7f11f04mA5m511m65m429m35m45m35m45m35m45m35m45m35m45m35m45m31Fm45m35m45m35m45m35m45m3
5m45m35m41f14m31m017f0m51f11f03mBRmA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB6mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA1a
7XmE3Fm0f1Bm59f0mE5m55mE5m55mE5m55mE5mD3m0f11Sf0m51Nm48m51Ih19m45m55m45m55m45m55m45m55m45m35m5Jm42f13m51m01Zf0m11Bm26m137m0f1Bm1
6m0WhQf0mB1Wm27mB5m25mB5m25mB5m25mBZm0f11Cm27f0mB5m25mB5m25mB5m25mB5m0f1EIe
`;

export const sampleSeed = 6;

export function sampleRun(): RunRecord {
  return {
    claims: [
      "first-flame",
      "first-shard",
      "first-plasma",
      "first-rune",
      "first-brazier",
      "light-the-way",
      "crossing-ring",
      "first-roll",
      "laser-dodger",
      "runes-dark",
      "violet-egg",
      "vine-burner",
      "crypt-lit",
      "cyan-egg",
      "rune-scholar",
      "shard-dozen",
      "both-potions",
      "plasma-trail",
      "nova-blast",
      "double-nova",
      "fire-breather",
      "shrine-open",
      "heart-egg",
      "all-shards",
      "hopper",
      "plasma-hoard",
      "escaped",
      "outran-it",
      "healthy-escape",
      "hatched",
      "no-potion",
      "swift",
      "sky-garden",
      "defus-lair",
      "diesel-dragon",
      "eggs-saved",
      "first-rocket",
    ],
    config: {},
    gameId,
    inputs: inputs
      .trim()
      .split("\n")
      .map((data) => ({ data, type: movesType })),
    schemaVersion: 1,
    seed: sampleSeed,
    verifier: verifierId,
    verifierVersion,
  };
}
