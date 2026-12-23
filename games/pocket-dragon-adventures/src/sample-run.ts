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
// 38 of the 40 milestones (not "blade-roll", "untouched"). It is a plain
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
4m01m52Cm01mDQm01mBLm01m91YmA2m01cC3m9YmDGm810a1m02Hm1ZmDKmE5mD5mE5m5Vm9Gm410m55m8WmD1DmC5mD5mC5mD5mC5mD5mC5mD5m1Ym25m15m5CmG5m1
5mG5m15mG5m15m5Mm9Gm416m35mA1Km95mA5m93a1m02Im35m25m35m25m01m11Am21m01mFCmE3m01m11YmG2m01m3Jm23m01m211m35m25m35m2Cm13m01mGBmF3m0
1mAWm95mA5m95mA5m95mA5m95mA5m94m01mG17m11m0a1r0mD48m98r1m02UmD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mD
Fr0mC6mD5mC3r1m014mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDy1Jy0Fcr01Jy01y01y01y01y01y01y01y01y01y01y0
1y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y0
1y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y0WmBBm0
2mBOmEMr1m0WmBMr01r1mE1r02r11r01r11r02r11r01r11r02r11r01r11r02r11r0mD1r11r02r11r01r1m0BmDhGr017r11r02r1mB1r01r11r02r11r0mE1r11r0
2r11r01r11r02r11r01r1mD1r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r0
1r11r02r12r028mE5mD5mE5m0a74mE1RmD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE6mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mF5m75mF5m75mF5m75mF5m75mF5m7
5mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m7EQm1r1Yr01EmF2f1
3m15mF5m32f03mF8m15mF5m35m15m35mF5m35mF4f11f01m15m3Gf11f0Fm15m32r13m15m35mF3f11f01m35mFNm13f11f01mF3f13m15mF8f02m15mF5m3Bm15m35m1
5m35m15m35mFf11f04m37m15m35mF5m35mF2f15f0Af11f01f1Gf010f11f01m15mF5m35mF8m16m35m15m31f17mF5m1f05m35f11f07m15mF8f11f04f19m1f05mFMm1
5m3BmF2f11f02m3AmF5m34f11f04m15m37m15m3r05mF7f11f01m15mF3f12m1If02mF6f11m1f05m35m15m32f1Ef0Fm15m314f11f07f11f0KmF5m16f11f06mFDm3
6m19mF5m15mF5m15m3Hf11f07f11f01Lm19mF5m15m39f11m15mF1f019m15m35mF2f11f02m35f11f01AmF5m16mF5m15m37m15mF5m36m15mFDm11f11f03mFf15m3
6m15m35m1f05m35mF5m1Ff17f0Km3r15m1DmF5m15mF5m15mF8r01Hf11m3f05mFAm18m33f11f01m12f11f02m31f11f06mF5m3f16m13f02mFQf12f021m35mF5m31f1
1f03mF5m32r1Cm15m32f11f09f11f0Fm15mFPm13f11f01mF5m15mF5m1Fm31f11f05f11f08m15m33f11f04f1Hf01mF5m3Em11r04m37m15m36m15m35m15m35mF5m3
Am15m35mF5m1BmF5m15mF4r11m15mF4f11m3f06m15mF5m15mF5m36f11f0Bm15mF5m35mF5m32f11f02mF1f14m3Dm15m35m12f08mF5m31f11f03mFJm15mF5m35mF
5m35mF2f13m35mF5m32f03m1Km35mF4f11f0Fm36m15m35mF5m35m1A9r0mGUmFFmG18m1HmGAm0f11f0m5Lm6MmEGmD5mE1f14mD5mE3m07mF1f04mD5mC5mB4r11m1
7m75mC5m75m95mD9m35mD5m55mD5m55mC7r0m4Lm55m35m25m15m44f11m61m0Jm75m55m45m31f04m71f14m91f04m79m55m35m26m68mEf11m06mD1m01mE1m01mD1m0
1mE1m01mD1m04f0m32m0f11f0m28m16m0f11r1f0m14r09m75m55m45m32r13mG4r0Dm75m55m45m32r13mF7r03mG5mFHm75m55m45m31r14mE5m15mD1r0FmE5mD5mE
Am0f12f0mE5mC5mB5mA5mG7m0f11f0mG1m0f11f0mG5mE5mD5mC2f13f0m12m0f11f0m11m0f11f0m11m0f11f0m11m0f11f0m11m0f12f0m11m0f11f0m11m0f11f0m1
1m0f11f0m11m0f11f0m11m0f11f0m11m0f11f0m11m0f11f0m11m0f11f0m11m0f12f0m11m0f11f0m11m0f11f0m11m0f11f0m11m0f11r1f0m98m75mB5m95r0Km85m9
9m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f12f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m9
1m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11m75m55m45m31f04r1mB1r04m32r13m44r01m5Vm41m0f11f0m41m0f11f0m41m0f12f0m41m0f11f0m41m0
f11f0m41m0f11f0m45m25m15mG5m55m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m5
1m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51f12r1f02mCBm15mF5mA5mCCr04mBBmA5mBFm0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB1m0f1
1f0m3Ym25m35m25m35m25m36m25m35m25m35m25m35m25m35m25m35m25m35m21f14m31m05f0m718m65m75m65m75m65m75m6f15m71m04f0mE46mD5mE2m0f11f0m8
Tm95m85m95m85m95m85m95m85m95m86m95m85m9Sm8MmDEmE5mD5mE5mD5m4Bm55m45m55m45m55mE5mF5m14Km25m15m25m15m25m15m25m15m25m11a56m317m25m3
5m25m35m25m35m25m35m25m35m25m35m25m35m25m33a2mD1Ja1m4Jm35m45m35m45m1QhOhOhPmG2HmF5mG5a56r1m6Zr0Xm0f11f0m61m0f11f0m61m0f11f0m61m0f1
1f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61f14m51m05m75m55m45m31f04m2DmA11m91JmA3f12m95mA1m01m91m01mA1m01m91m06f0m9VmAPm0f11f0
mA5m92m0f11f0mC12mD5mCDm75m55m45m35mC2m0f11r1f0mD5m25m15mD7m1GmCZm1GmB5mCXm15mF5m16mCHmF5mCDmF5mC9mF5mC9mF5mC9mF5mCYm1GmC5m75m55m4
5mC5m45mC5m45mC5m45mANmDIr0GmCIm0f12f0mC2m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1f14mD1m07f0mD1m0f11f0mD1m0f11f0mD1m0f11m75m55m4
5m31f04mD5m35mD5m25mC1m0f1Ir1f0mD5mF5r0mD9mC5mD5mCBmD1m0f11f0mD1m0f11f0mD1m0f11f0mBWmC5mB5mC4f11mB1m01Hf0mE5m9WmA5m95mD8m0f11f0m5
6m1Wm25m15mGOm15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG4m0f11Jf0m45m55m45m55m45m55m45m55m45m55m45m55m45m55m45m5
2Um61Jm0f164f0mASmBVmA5mB5m7Em15m7FmD5m7Fm15m7FmD5m7Fm15m7FmD5m7Fm15m7FmD5m7Em15m7BmF5mG5m11FmG5mF7mE5m99mA5m95mA5m95mA5mF5m9QmF
5m9OmF5m9Hm314m45m55m45m55m45m35m25mG5mC5m15mB9mC5mB5mC5mB5mC5mB5mC5mB5mCCm15mBRm15mBQm15mBAYa7XmE3Fm0f1Bm59f0mE5m55mE5m55mE5m55mE
5mD3m0f11Sf0m51Nm48m51Ih19m45m55m45m55m45m55m45m55m45m35m5Jm42f13m51m01Zf0m11Bm26m137m0f1Bm16m0WhQf0mB1Wm27mB5m25mB5m25mB5m25mB
10m0f11Bm27f0mB5m25mB5m25mB5m25mBEm0f1OJe
`;

export const sampleSeed = 5;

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
      "sure-footed",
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
