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
Fr0mC6mD5mC3r1m014mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDy1Jy0Fcr01Um0Br1mDhGr013mB9m0GmBJmE5r11r0
2r11r01r11r0mB2r11r01r11r02r1mE1r01r11r0oCm03mB5mE8mDWr1hGr01Yr1mF1r02r11r01r11r0mC2r11r01r11r0mD2r11r01r11r02r1mB1r01r11r02r11r0
mE1r11r02r11r0mD1r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r1mB1r01r1m016mB3m07mEhGr0mC5mD5r11r01r11r02r11r01r1mF1r0
2r1m0QmBIr0mE1r11r01r11r02r1mB1r01r11r02r1mE1r01r11r02r11r01r11r02r11r01r11r02r11r01r11r01mD1r11r01r11r02r11r01r11r02r11r01r11r0
2r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r025mE5mD5mE4m0a74mE1LmD5mE5mD5mE5mD5mE6mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD
5mE5mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m5
5mD5m55mD5m55mD5m55mD5m55mDEMm1r1Yr02Om35m15m35mF5m35mFBm19m33f11f01mF5m35m13r12mF3f11f01m35mF5m35mF5m35mF5m35mFf11f03f11m35mF5m1
4f01mF5m15m35mF5m35m15m35mF5m1Mm35m1Df11f03mFLf13m35mFf0Gf1Hf06f11m3f04f11m1f0JmF4f11m13r02m3Df08mF6f1Ff01m35mFSm15mF7m11f13f03m3
5m15m36mF6f11m1f05m3Sm15mF5m15mF6f11f05m35m15mF3f12m35m1Am31f04m15m35m15m3KmF5m33f11f03m15m3Dm15m35m1Cm35mF5m32r17m15m32f11f02mF
5m35mFBm15mF5m1f11f04mFGm15m3Cf1If09m1HmF5m15mFBm35mF3f14m1r05mF5m1f05m33f1Gf01mF5m15m3CmF5m1Jm35mF5m37mF5m15m39m1f11f04mFMf11f0
Xm15m39mF5m3Mm16f11f0Or17mF5m15mF36m1Em35m15m3Gf1r01f0Af11f09f14mF5m35mF4f01Fm14f11mFf0Hm19m3r15mF5m12f11f02m35f11f06m15m3LmFf1Fm3
2f03mF5m36f13m1EmF5m1Cm3f05m15m35mF3f11f01m33f11f01m13f12m3ImF5m37mFf05m3Gf11f01mF5m35r05m15m36m15m35m19m38m15m35mF5m35mF1f11f03m3
Bm18mF5m15mF8m15mF7m15mF5m3Af11f08mF5m1If11f03f18m38m15m35mF5m33f0r12m15mF5m32f11f02mFJm15mF5m35mF5m35mF2f13m35mF5m32f03m1Am35mF
5m35mF2f11f0Bm35mF5m35mF5m33f11f01m16m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m3r05mF5m35mF5m35mF5m37NmGZmF1BmGUm14m0f11f0mC2m0f1
Kf0mD3r12m55mD5m55mD5m55mD5m55mD5m55mD5m53r06m45m5Bm75m55m45m35m75m55m45m31f14m75m55m45m35mB1m0Af0m53m0f11r1f0m2Am16m25m11r04m2Dm1
5mE4m0f1BmF1m01mE1m01mF1m01mE1m01mF5m41f04m25mG5mF6m55mF1f14m51f04m25mG5mF5mE5mC5mB5mA2f13mC1r1f04r0Ym0f11f0mC1m0f11f0mC1m0f11f0mC
1f14mD1m06f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11r1f0mA1r07m75m55m4
5m32r13mB5m45mBBr0Dm75m55m45m31r14mC5m35mC5m25m55m3Dr0Cm4Lm0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0
f11f0m41m0f11f0m41m0f12f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0f11f0m41m0
f11f0m41m0f11f0m41m0f11r1f0mB5m95m75mCPr0Wm0f11f0mC1m0f11f0mC1m0f12f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0
mC1m0f12f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0
m342m0f1Af0m7Nm65m75m65m75m65m75m65m75m65m76m63f12m71m07f0mE40mD5mE4m0f1Af0mA3Dm511m65m55m65m55m65m55m65m55m65mE5mD5m14Lm25m15m2
5m15m25m15m25m15m25m14a2OmF17mG5mF5mG5mF5mG5mF5mG5mF5mG5mF5mG5mF5mG5mF5mG5mF3a2m51Ja1mEJmF5mE5mF5mE5m12Rm22Hm35m25a2Or1m6Zr0Ym0f1
2f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61f14m71m06f0m71m0f11f0m75m55m45m35m98m0f12f0m91m0f11f0m91m0f11f0m91m0f11f0m91m0f11f0
m9Em11Om96mAIm91Tm0f1Kf0m9WmAGm0f11f0mAAm0f11f0mBJmCMmB4m0f11r1f0mE7mD5mB5m85mE5m85mE8m15m85m15m75mE5m75mE5m75mE6mD5m15m95m15m95m1
Br011mC7m45m57r1mB5m95m75mCVm95m85m95mDFr0Wm0f11f0mD1m0f11f0mD1m0f12f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0mD1m0f11f0
mD1m0f11f0mD1m0f11f0mD1f14mC1m02mE1m0Bf0mC5m75m55m45m31r14mC5m35mC5m25mC5mG5mF5mD1r04mC5mBNm0f11f0mB1m0f11f0mB1m0f11f0mB1m0f11f0mB
1m0f11f0mB6mC5mB5mC5mB6mCf15mB1m01Df0mF5m912mC5m0f11f0m55m112mGKm15mG6m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG
f11m01If0m55m45m55m45m55m45m55m45m55m45m55m45m55m45m52Xm45m61Gm0f1Zf0m8Km7Am8Bm0f11f0mB1ZmA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB
5mA5mB6mA5mB5mA5mB5mA4a7XmE3Fm0f1Bm59f0mE5m55mE5m55mE5m55mE5mD3m0f11Sf0m51Nm48m51Ih19m45m55m45m55m45m55m45m55m45m35m5Jm42f13m51m0
1Zf0m11Bm26m137m0f1Bm16m0WhQf0mB1Wm27mB5m25mB5m25mB5m25mB10m0f11Bm27f0mB5m25mB5m25mB5m25mBEm0f1M1e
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
