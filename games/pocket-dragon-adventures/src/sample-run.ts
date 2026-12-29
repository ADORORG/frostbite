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
4m01m596m01mDQm01mBLm01m91YmA2m01cC3m9YmDGm810a1m02Hm1ZmDKmE5mD5mE5m5Vm9Gm410m55m8WmD1DmC5mD5mC5mD5mC5mD5mC5mD5m1Ym25m15m5CmG5m1
5mG5m15mG5m15m5Mm9Gm416m35mA1Km95mA5m93a1m02Im35m25m35m25m01m11Am21m01mFCmE3m01m11YmG2m01m3Jm23m01m211m35m25m35m2Cm13m01mGBmF3m0
1mAWm95mA5m95mA5m95mA5m95mA5m94m01mG17m11m0a1r0mD48m98r1m02UmD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mD
Fr0mC6mD5mC3r1m014mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDy1Jy0Fcr01Jy01y01y01y01y01y01y01y01y01y01y0
1y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y0
1y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y01y0WmBBm0
2mBOmEMr1m0WmBMr01r1mE1r02r11r01r11r02r11r01r11r02r11r01r11r02r11r0mD1r11r02r11r01r1m0BmDhGr017r11r02r1mB1r01r11r02r11r0mE1r11r0
2r11r01r11r02r11r01r1mD1r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r0
1r11r02r12r028mE5mD5mE5m0a74mE1RmD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE6mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mF5m75mF5m75mF5m75mF5m75mF5m7
5mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m75mF5m7EQm1r1Yr01EmF2f1
3m15mF5m32f03mF8m15mF5m35m15m35mF5m35mF4f11f01m15m3Gf11f0Fm15m32r13m15m35mF3f11f01m35mFMf11m1f03f11f01mF3f13m15mF8f02m15mF5m3Bm1
5m35m15mF5m35mF5m35mF5m35mF5m3BmFJf11f0Cf14f010f11m1f04r01mF5m35mF5m35mF6m15m35m15m3f11f01f18mF5f01m15m34f11f06m15mFAf1Df0Rm15m3
AmF2f11f02m3BmF5m35f11f03m15m31f11f04m15m36m15mF5m15mF5m12f11f02mF2f13m1If02mFf11f04m16m3Df1Em15m31f0Bm15m312f11f07f11f0KmF5m16f1
1f06mFDm36m19mF5m15mF5m15m3Am15m31f11f05f11f01Km1FmF5m15m38f12m14f01mF19m15m35m12f11f02m34f11f018mF5m35mF5m15m36m15mF5m15mFBm35mF
4f11m1f05f15m35m15m35m11f06mF5m1Bm35mF3f12m3f05mF1f12f02m35mF5m37m1JmF5m35mF7m15mF1Am15mF5m15mF5m13f11f0Fm34r11mF1f11f03m31f11f0
4f11f0Hf18mFLf01Rm15mF5m35mF5m35m16m35m15m3BmF5m3Lm15mFAr0Lm13f11f01mF5m15m3Dm15m35mF5m35m11f11f03m32f13m15m37m15m35mF5m3Gf0If11mF
f05m3Pf11f0Bm15m35mFGm15mF5m15mF5m11f11f03mF1r1Mf11m3f05m15m38f11f0JmF5m1Cm31f11f03f16m1f05m35mFf15m34f01m18mF5m35mFBm15mF4f16f0
2m15m35mF5m35mFf15m3f04f11mF1f04m35mF5m35mF1f11f02f11m1f05mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m3
7Kr0mG1Ym1OmGKm0f11f0m6Bm7JmFEm0f1DmE5mF2f03m5WmDBm75m55m45m35m15mG5mF5mD5mC5mF4f11m61m0Jf0mG9m1Am2f11m0Jf0m95mA4f11m71f04mE5mDGmE
2f11r1f02mG7r08m75m55m45m35m25m14m0f11r1f0m33r012m0f11f0m31m0f11f0m31m0f11f0m31m0f11f0m32m0f11f0m31m0f11f0m81m0f11f0m34m0f11f0m3
1f14m41m06f0m42m0f11f0m41m0f11f0m41f14r1f0m77r0Pm65m75m62m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11f0m61m0f11m75m55m45m35m71m0
2m65r1f0mE5m25mD5mG5mDMmE1r0Xm0f11f0mE1m0f11f0mE1m0f12f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE
1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0mE1m0f11f0m4
1Jm35m45m35m45m33f12m41m07f0m717m65m75m65m75m65m76m65m71m0f1Af0mE3VmD5mE5mD2f13mE1m06f0m81Ym95m85m95m85m95mFGmG5mF5mG5mF5mG5mF5mG
5mF5mG5mF5m85m75m85m75m85m75m85m75m85m75m85m75m85m9Nm85m65m55mD5mE5m14Nm25m15m25m15m25m15m25m15m24a56m317m25m35m25m35m25m35m25m3
5m25m35m25m35m25m35m25m33a2mD1Ja1m4Jm35m45m35m45m1QhOhOhPmG2HmF5mG5a56r1m6Rm75m64r0Am7Mm0f11f0m71m0f12f0m71m0f11f0m71m0f11f0m71m0
f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11m75m55m45m31f04m88m0f12f0m81m0f11f0m81m0f11f0m8
1m0f11f0m9HmA5m95mA5m95mG5m11Jm95m813m9PmDGm86m0f11m91m01m81m01m91m01m81m01m91m01m81m01m93m04f0mA5m85m75m68mA6mBAmAf11r1f04mC5mB
5mC2r0WmB1m0f11f0mA4f11mC1m03f0mA2f13mC1m03f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0
f11f0mC1f14mB1m01f0m87mG2Jm15m5CmG5m5CmG5m81OmG3Mm91Om1TmGGm1Hm5WmG5m5FmGGm81OmG3Fm57m85m915m8EmG18m1Im5WmG10m81OmG2Tm5GmG7m56m8
1OmG3Mm8Em91Am1UmGUm15m5DmG5m5DmG5m5CmGHm81OmG13m15mG23m15m56m91Om1EmGOm1Om5WmG10m81OmGFm17mG27m15m5CmG5m57m9Wm8SmG17m1Jm5GmG1Gm8
19m9Fm1EmG1Tm5GmG6m5GmGDm81OmG3Km55m85m91Gm1LmGSm1Am5GmG5m5SmGMm85m71JmFCmGQmF1YmE5mFEmE5m71MmF8mE5mF5mE5mF16m0f17mG1m0Cf0m51Fm6
1f14m51m01Ef0m8Km7Dm0f11f0mBImC5mB5mC5mB5mC5mB5mC5mB5mC5mB5mC5mB6mC5mB5mC2HmD5mC5mD5mC5mD5mC5mD5mC5mD5mC5mD4f11mC1m01Hf0mAKmDAmC
Am1GmC5m1EmC5m1EmBImA5mB5mAf11f04m130mG5m15mG5m1f11m063f0m55m45m55m45m55m45m55m45m55m45m55m45m55m45m55m45m52Om65m8Em95m85m95m85m9
5m85m9Um76mD5m7Im15m7JmD5m7Gm15m7HmD5m7Hm15m7GmD5m7Dm15m7DmD5m7BmG5m15mG5m11CmG6mF7mAGm95mF5m9BmF5m9OmF5m915m45mA7m3Bm45m37m25m3
7m45m35m45m55m45m36m25m15mG5mB9mC5mB7mC5mB8mC5mB7mC5mBAmC5mBBm65mCMm65mCPm65mC7OmB34a7XmE3Fm0f1Bm59f0mE5m55mE5m55mE5m55mE5mD3m0f1
1Sf0m51Nm48m51Ih19m45m55m45m55m45m55m45m55m45m35m5Jm42f13m51m01Zf0m11Bm26m137m0f1Bm16m0WhQf0mB1Wm27mB5m25mB5m25mB5m25mB10m0f11Bm2
7f0mB5m25mB5m25mB5m25mBEm0f1OJe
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
