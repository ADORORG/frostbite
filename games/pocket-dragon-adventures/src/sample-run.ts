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
4m01m52Cm01mDQm01mBLm01m91YmA2m01c69m9YmDGm810a1m02Hm1ZmDKmE5mD5mE5m5Vm9Gm410m55m8WmD1DmC5mD5mC5mD5mC5mD5mC5mD5m1Ym25m15m5CmG5m1
5mG5m15mG5m15m5Mm9Gm416m35mA1Km95mA5m93a1m02Im35m25m35m25m01m11Am21m01mFCmE3m01m11YmG2m01m3Jm23m01m211m35m25m35m2Cm13m01mGBmF3m0
1mAWm95mA5m95mA5m95mA5m95mA5m94m01mG17m11m0a1r0mD48m98r1m02UmD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mD
Fr0mC6mD5mC3r1m014mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m01mD1m02mD1m0h1mDy1Jy0Fcr01Um0Br1mDhGr013mB9m0GmBJmE5r11r0
2r11r01r11r0mB2r11r01r11r02r1mE1r01r11r0oCm03mB5mE8mDWr1hGr01Yr1mF1r02r11r01r11r0mC2r11r01r11r0mD2r11r01r11r02r1mB1r01r11r02r11r0
mE1r11r02r11r0mD1r11r02r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r02r1mB1r01r1m016mB3m07mEhGr0mC5mD5r11r01r11r02r11r01r1mF1r0
2r1m0QmBIr0mE1r11r01r11r02r1mB1r01r11r02r1mE1r01r11r02r11r01r11r02r11r01r11r02r11r01r11r01mD1r11r01r11r02r11r01r11r02r11r01r11r0
2r11r01r11r02r11r01r11r02r11r01r11r02r11r01r11r025mE5mD5mE4m0a74mE1LmD5mE5mD5mE5mD5mE6mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD5mE5mD
5mE5mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m55mD5m5
5mD5m55mD5m55mD5m55mD5m55mDEMm1r1Yr02Om35m15m35mF5m35mFBm19m33f11f01mF5m35m13r12mF3f11f01m35mF5m35mF5m35mF5m35mFf11f03f11m35mF5m1
4f01mF5m15m35mF5m35m15m35mF5m1Mm35m1Df11f03mFLf13m35mFf0Gf1Hf06f11m3f04f11m1f0JmF4f11m13r02m3Df08mF6f1Am34f01mFYm15mF7m11f13f03m3
5m15m36mF5f11f01m15m3Sm15mF5m15mF7f11f05m35m17f1Em34f01m15m35m15m33f11f0Qm15m36m15m35mF5m35m19m35mF5m35mF2r13m35mF6f11m3f05m17mF
5m35mF5m16mFf11f07f15f06m15m3Ef17f0Km1JmF5m15mF9m35mF3f14r01m15mF4f01m15m32f1Gm1f08m3DmF5m1Im35mF5m35m15m3Dm15mF1f11f0Rf11f0Wm15m3
AmFAm15m3Hf11f0Bm1Er13mF5m15mF5m15mF3Nf11m3f0Fr0Cf11f05f11f0Km13f12m3f01f14mF7f01Xf11f04m1Bm3r1Cf11f0Ym13f12mF5f01m31f11f03mFFf1
4m15mF5m15m31f04m1Cm35mF2f11f01f11m3f02f1Bm15m35m15m3BmFf05m3Af11f02mF5m39m15m35r01m15m35m18m38m1OmF5m31f11f09m18mF3f11f01m15mF9m1
5mF7m15m36f11f0Am15mF5m35mF5m33f11f01mF2f13m3Bm11f01f13m35mF5m33f02mF1r14m35mF5m15mF5m15mF5f14f02m15m35mF5m34f11mF5m3f03f12mF3f0
2m35mF5m35mFf14f01f11f09m35m15m35mF5m31f11f03mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m35mF5m37Mr0mGUm1MmG14mFBm95m15m0f12mG
5m15mG5m25m61f04m4Om59mDCm75m55m45m35mD5m35mF5mD5m15mD5m6f15mG5mD5m71m08m61m05f0m1HmG3f12m31m0Ef0mB1Cm75m55m45m32f13m15mG5mF5mE5m9
5mG4f01m3Gm0f11r1f0m27r0Jm35m2Gm0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m2
2m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m21m0f11f0m22m0f11m71f04m1Cm0f11m75m55m45m35m15mG5mF4r1f01m85mF5m85m25mF5m85mE5mC5mE5mB5mC
5r0Ym0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f12f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f1
1f0mC1m0f11f0mC2m0f11m75m55m45m32r1f03m75m55m66r0Ym0f11f0m61m0f11f0m61m0f11f0m61f14m51m06f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f1
2f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11f0m51m0f11r1f0mDQr0Jm75m55m45m31r14mD5m25mC5mG5mC6r0XmBf11m02f0mB1m0f12f0mB1m0f11f0mB1m0
f11f0mB1m0f11f0m43Em35m45m35m45m35m43m0f1Af0m7Pm65m76m65m75m65m75m65m75m65m75m65m7f11m09f0mE3WmD5mE5mD2f13mE1m06f0m93AmGHmF5mG5mD
DmE5mD5mE5mD5mE5mD5mE5mD5mE5m5Dm65m55m65m55m65m55m65m55m61Am75m65m75mD5mE5m14Km25m15m25m15m25m15m25m15m25m12a2OmF17mG5mF5mG5mF5mG
5mF5mG5mF5mG5mF5mG5mF5mG5mF5mG5mF3a2m51Ja1mEJmF5mE5mF5mE5m12Rm22Hm35m25a2Or1m6Vm75r0m65m7Qm0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m7
1m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f11f0m71m0f12f0m71m0f11f0m71m0f11f0m71m0f11f0m75m55m45m32f12f01m84m0f11f0m81m0f12f0m8
1m0f11f0m81m0f11f0m81m0f11f0m81m0f11f0m81m0f11f0m81m0f11f0m81m0f11f0m9MmA5m95mA5m95m1VmGQm815m9Jm0f1Kf0mAJmB5m95m85m75mAAm92f13mB
1r1f04mCCr0BmBEmCAm0f11mA5mC1m04f0mC1m0f11f0mC1m0f12f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mC1m0
f11f0mC1m0f11f0mC1m0f11f0mC1m0f11f0mB1f14f0m76m6GmE2Bm0f1GmD1m03f0mCPmB5mC5mB5mC5mB5mC5mB5mC5mB5mC5mB1f14mC1m01Ef0mF5m9UmA9m0f11f0
m1Sm25m15mGKm15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG5m15mG6m14f11mG1m01Hf0m59m45m55m45m55m45m55m45m55m45m55m45m55m4
5m52Vm61Im0f11Jf0m8Km65m57m9Gm45m36m42m0f11f0mB2SmA5mB5mA5mB5mA5mB5mA5mB5mA5mB5mA5mB6mA5mB5mA5mB5mA4a7XmE3Fm0f1Bm59f0mE5m55mE5m5
5mE5m55mE5mD3m0f11Sf0m51Nm48m51Ih19m45m55m45m55m45m55m45m55m45m35m5Jm42f13m51m01Zf0m11Bm26m137m0f1Bm16m0WhQf0mB1Wm27mB5m25mB5m25mB
5m25mB10m0f11Bm27f0mB5m25mB5m25mB5m25mBEm0f1EJe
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
