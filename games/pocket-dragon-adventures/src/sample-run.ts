import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing and reads its rune stone, rolls through the gallery's
// first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and reads the west chamber's
// stone, burns the three curtains of vines, lights the crypt, lifts the cyan egg and reads the sanctum's stone, gathers every shard and
// both potions, takes the Heart Egg, runs the Fire Run (rolling under a blade and hopping the molten cracks) ahead of the collapse and
// hatches the eggs in the incubator, without drinking a potion and in under eight minutes. It earns every milestone but one ("untouched":
// something in the Fire Run catches it once). It is a plain record, not one built with the SDK's recorder, so the published verifier carries only the
// rules and not the recorder's schema library. Each input is the tick, a letter for its kind (m move, r run, f fire, o roll, h hop, a act,
// d drink, e end) and its one number where it has one.
const inputs = `
0m0 42m-1 43m15 98m0 101m-1 102m3 125m2 130m3 135m2 140m3 145m2 150m-1 151m15 189m14 194m15 198m-1 199m0 257m15 258m-1 259m12 274m13
279m12 284m13 289m12 294m13 299m12 304m13 308m-1 309m3 324m2 329m3 334m2 339m3 342m-1 343m12 344m-1 344f1 364f0 365m5 378m4 383m5 388m4
393m5 398m4 403m5 408m4 413m5 418m4 423m5 428m4 433m5 436m-1 437m13 454m14 459m13 464m14 469m12 470m-1 471m4 472m-1 472f1 492f0 493m14
509m15 514m14 519m15 524m14 525m-1 525a 526m3 573m2 578m3 583m2 584m-1 585m0 606m15 611m0 616m15 621m0 626m15 628m-1 629m11 653m10
658m11 662m-1 663m4 664m-1 664f1 684f0 685m13 695m12 700m13 705m12 710m13 715m12 720m13 725m12 730m13 736m12 741m13 746m12 751m13 756m-1
757m5 772m6 777m5 782m6 787m5 790m-1 791m12 792m-1 792f1 812f0 813m10 833m9 838m10 843m9 848m10 853m9 858m10 863m9 868m-1 869m12 911m13
916m12 917m-1 920m12 920o 932m3 939m-1 940m4 944m-1 1010m4 1010o 1018m-1 1019m4 1032m5 1037m4 1042m5 1047m4 1052m5 1057m3 1058m-1
1059m12 1082m11 1087m12 1092m11 1097m13 1098m-1 1099m15 1100m-1 1100f1 1125f0 1126m12 1161m11 1163m-1 1164m15 1165m-1 1165f1 1190f0
1191m13 1219m14 1224m12 1225m-1 1226m9 1233m10 1238m9 1242m-1 1243m15 1244m-1 1244f1 1269f0 1270m12 1297m11 1302m12 1307m-1 1308m15
1309m-1 1309f1 1334f0 1335m12 1355m11 1360m12 1365m-1 1366m12 1372m13 1374m-1 1375m15 1376m-1 1376f1 1401f0 1402m12 1436m11 1440m-1
1441m15 1442m-1 1442f1 1467f0 1468m13 1489m14 1494m13 1499m14 1502m-1 1503m12 1527m11 1532m12 1537m11 1542m12 1547m11 1552m12 1557m11
1562m12 1564m-1 1565m12 1587m-1 1587a 1588m7 1614m6 1619m7 1623m-1 1624m12 1656m11 1661m12 1666m11 1671m-1 1672m0 1726m1 1731m0 1736m1
1741m0 1744m-1 1745m6 1750m5 1755m6 1760m5 1765m6 1770m-1 1770a 1771m5 1776m6 1781m5 1786m6 1791m5 1796m6 1801m5 1806m6 1811m5 1812m-1
1813m4 2125m-1 2126m5 2154m4 2159m5 2164m4 2169m5 2174m4 2179m5 2183m-1 2184m4 2189m3 2194m4 2199m3 2204m4 2209m3 2214m4 2219m3 2224m4
2229m3 2234m4 2239m3 2244m4 2249m3 2254m4 2259m3 2264m4 2269m-1 2269f1 2299f0 2300m5 2305m4 2310m5 2315m4 2320m5 2325m4 2330m5 2335m4
2340m5 2345m4 2350m-1 2351m3 2375m4 2380m-1 2381m7 2386m6 2391m7 2396m6 2401m7 2406m6 2411m7 2416m6 2421m7 2422m-1 2423m8 2424m-1 2424f1
2444f0 2445m15 2479m14 2483m-1 2484m0 2497m1 2502m0 2507m1 2512m0 2517m1 2522m0 2527m1 2532m0 2537m1 2542m0 2547m1 2551m-1 2552m5 2606m6
2611m5 2616m6 2620m-1 2621m0 2622m-1 2622f1 2642f0 2643m13 2649m12 2654m13 2659m12 2664m-1 2665m0 2690m15 2692m-1 2693m4 2714m-1 2715m0
2716m-1 2716f1 2746f0 2747m0 2782m1 2786m-1 2787m8 2822m-1 2823m4 2857m5 2862m4 2867m5 2872m4 2877m5 2882m4 2887m5 2890m-1 2891m8 2943m9
2948m8 2953m9 2958m8 2963m9 2968m8 2973m9 2978m8 2983m9 2988m8 2991m-1 2991f1 3011f0 3012m11 3041m10 3046m11 3051m10 3056m11 3061m10
3066m11 3071m10 3076m11 3077m-1 3078m8 3079m-1 3079f1 3109f0 3110m8 3146m7 3151m-1 3152m0 3178m15 3183m0 3188m15 3193m-1 3194m2 3251m3
3256m2 3261m3 3266m2 3272m3 3277m2 3282m3 3287m2 3292m3 3297m1 3298m-1 3299m4 3339m3 3342m-1 3343m4 3346m-1 3346a 3347m6 3354m5 3366m6
3371m5 3376m6 3381m5 3386m6 3387m-1 3388m15 3405m0 3410m15 3420m-1 3420a 3421m12 3441m11 3446m12 3451m11 3456m12 3461m11 3466m12 3471m11
3476m12 3481m11 3486m12 3487m-1 3488m12 3741m-1 3742m14 3779m13 3784m14 3789m13 3794m14 3799m13 3804m14 3809m13 3814m14 3819m13 3820m-1
3821m0 3875m15 3880m-1 3881m0 3934m1 3935m-1 3936m13 3941m12 3946m13 3951m12 3956m13 3961m12 3966m13 3971m12 3976m13 3981m12 3986m13
3991m12 3996m-1 3997m4 4110m3 4113m-1 4114m12 4149m-1 4150m15 4210m-1 4210a 4211r1 4211m12 4218m11 4223m12 4228m11 4233m12 4238m11
4243m12 4292o 4304r0 4307h 4331o 4375m-1 4378m12 4404m-1 4405m12 4405o 4444m-1 4447m12 4447h 4483m-1 4486m12 4519o 4545m-1 4557m12
4581m-1 4582m12 4610r1 4610h 4626r0 4650m-1 4654m12 4654o 4699m-1 4702m12 4830m11 4834m-1 4834a 4984e
`;

const kinds = {
  a: "act",
  d: "drink",
  e: "end",
  f: "fire",
  h: "hop",
  m: "move",
  o: "roll",
  r: "run",
} as const;
const field = { f: "on", m: "way", r: "on" } as const;

// The inputs, read back from the text above.
export function sampleInputs(): RunRecord["inputs"] {
  return inputs
    .trim()
    .split(/\s+/u)
    .map((word) => {
      const match = /^(\d+)([a-z])(-?\d+)?$/u.exec(word);
      const letter = match?.[2] ?? "";
      const type =
        letter in kinds ? kinds[letter as keyof typeof kinds] : "end";
      const tick = Number(match?.[1] ?? 0);
      const name = letter in field ? field[letter as keyof typeof field] : null;
      return {
        data:
          name === null ? { tick } : { [name]: Number(match?.[3] ?? 0), tick },
        type,
      };
    });
}

export const sampleSeed = 6;

export function sampleRun(): RunRecord {
  return {
    claims: [
      "first-flame",
      "first-shard",
      "first-rune",
      "light-the-way",
      "laser-dodger",
      "runes-dark",
      "violet-egg",
      "vine-burner",
      "crypt-lit",
      "cyan-egg",
      "rune-scholar",
      "shrine-open",
      "heart-egg",
      "all-shards",
      "hopper",
      "blade-roll",
      "escaped",
      "outran-it",
      "sure-footed",
      "hatched",
      "no-potion",
      "swift",
    ],
    config: {},
    gameId,
    inputs: sampleInputs(),
    schemaVersion: 1,
    seed: sampleSeed,
    verifier: verifierId,
    verifierVersion,
  };
}
