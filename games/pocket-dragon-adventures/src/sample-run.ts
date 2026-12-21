import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing, reads its rune stone and walks its ring of plasma, rolls
// through the gallery's first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and
// reads the west chamber's stone, burns the curtains of vines, unleashes a plasma nova in the crypt that lights all three braziers at once,
// lifts the cyan egg and reads the sanctum's stone, gathers every shard, both potions and ten of the thirteen relics (the whole Dragon
// Flute among them), burns the shrine's seal open and sends the whole banana bunch flying, unleashes a second nova in the shrine, takes
// the satchel of $DUN and the Heart Egg, runs the Fire Run (hopping the molten cracks, and calling a dragon down with the flute) ahead of
// the collapse and hatches the eggs in the incubator, without drinking a potion and in under eight minutes. It earns
// 37 of the 40 milestones (not "fire-breather", "untouched", "healthy-escape"). It is a plain
// record, not one built with the SDK's recorder, so the published verifier carries only the rules and not the recorder's schema library.
// Each input is the tick, a letter for its kind (m move, r run, f fire, o roll, h hop, a act, s plasma nova, c flute call, d drink, e end)
// and its one number where it has one.
const inputs = `
0m0 42m-1 43m0 66m-1 67m3 74m2 79m3 84m2 89m3 94m2 97m-1 98m12 115m13 120m12 122m-1 123m13 128m14 133m13 138m14 143m13 148m14 149m-1
150m4 161m3 166m4 170m-1 171m0 183m1 186m-1 187m3 197m4 202m3 207m4 208m-1 209m13 220m14 225m13 230m14 231m-1 232m0 281m15 286m-1 287m14
297m15 302m-1 303m3 308m2 313m-1 314m0 329m1 334m15 335m-1 336m12 352m13 357m12 362m13 367m12 372m13 377m12 382m13 385m-1 386m3 401m2
406m3 411m2 416m3 419m-1 420m12 421m-1 421f1 441f0 442m5 453m4 458m5 464m4 469m5 474m4 479m5 484m4 489m5 494m4 499m5 504m4 509m5 513m-1
514m13 529m14 534m13 539m14 544m13 547m-1 548m4 549m-1 549f1 569f0 570m14 585m15 590m14 595m15 600m14 601m-1 601a 602m3 646m2 651m3
656m2 660m-1 661m3 666m4 671m3 676m4 678m-1 679m11 684m12 689m11 799m-1 800m0 812m15 817m0 822m15 827m0 832m15 837m0 842m15 843m-1
845m12 936m13 941m-1 943m13 948m12 953m-1 954m6 1037m5 1042m6 1047m5 1052m6 1057m5 1062m6 1067m5 1068m-1 1069m15 1086m0 1088m-1 1089m13
1107m14 1111m-1 1112m11 1133m-1 1134m9 1150m10 1155m8 1156m-1 1157m7 1177m8 1178m-1 1179m5 1195m6 1200m4 1201m-1 1202m3 1222m4 1223m-1
1224m1 1241m2 1246m-1 1247m12 1324m13 1328m-1 1329m12 1369m13 1374m12 1376m-1 1385m12 1385o 1397m3 1404m-1 1405m4 1408m-1 1475m4 1475o
1483m-1 1484m4 1499m5 1504m4 1509m5 1514m4 1519m5 1523m-1 1524m12 1549m11 1554m12 1559m11 1562m-1 1563m15 1564m-1 1564f1 1589f0 1590m12
1625m11 1628m-1 1629m15 1630m-1 1630f1 1655f0 1656m13 1682m14 1687m13 1689m-1 1690m9 1695m10 1700m9 1705m10 1706m-1 1707m15 1708m-1
1708f1 1733f0 1734m12 1762m11 1767m12 1772m-1 1773m15 1774m-1 1774f1 1799f0 1800m12 1820m11 1825m12 1830m-1 1831m12 1836m13 1838m-1
1839m15 1840m-1 1840f1 1865f0 1866m12 1901m11 1904m-1 1905m15 1906m-1 1906f1 1931f0 1932m13 1955m14 1960m13 1965m14 1966m-1 1967m12
1993m11 1998m12 2003m11 2008m12 2013m11 2018m12 2023m11 2028m-1 2029m12 2050m13 2051m-1 2051a 2052m7 2077m6 2082m7 2087m-1 2088m12
2120m11 2125m12 2130m11 2135m-1 2136m0 2189m1 2194m0 2199m1 2204m0 2208m-1 2209m6 2214m5 2219m6 2224m5 2229m6 2234m-1 2234a 2235m5
2240m6 2245m5 2250m6 2255m5 2260m6 2265m5 2270m6 2275m5 2276m-1 2277m8 2313m7 2317m-1 2318m0 2351m-1 2352m5 2363m4 2368m5 2374m4 2379m5
2384m4 2389m5 2390m-1 2391m2 2407m3 2412m2 2414m-1 2415m4 2541m3 2543m-1 2544m6 2554m7 2559m6 2563m-1 2564m2 2572m1 2577m2 2582m-1
2583m4 2688m3 2690m-1 2691m5 2719m4 2724m5 2729m4 2734m5 2739m4 2744m5 2748m-1 2749m4 2754m3 2759m4 2764m3 2769m4 2774m3 2779m4 2784m3
2789m4 2794m3 2799m4 2804m3 2809m4 2814m3 2819m4 2842m5 2847m4 2852m5 2857m4 2862m5 2867m4 2872m5 2877m4 2882m5 2883m-1 2884m3 2910m4
2913m-1 2914m4 2943m5 2948m4 2953m5 2958m4 2963m5 2968m4 2973m5 2978m4 2983m5 2988m4 2993m5 2994m-1 2994s 3038m12 3210m-1 3211m3 3238m-1
3240m4 3245m-1 3246m0 3251m1 3256m0 3261m1 3266m0 3271m1 3276m0 3281m1 3286m0 3291m1 3296m0 3301m1 3306m0 3311m1 3312m-1 3313m14 3331m15
3336m-1 3338m6 3350m5 3355m6 3360m5 3365m6 3370m5 3375m6 3380m5 3385m6 3391m5 3396m6 3401m5 3406m-1 3407m0 3430m1 3431m-1 3433m1 3456m2
3461m1 3466m2 3471m1 3476m2 3480m-1 3481m8 3516m-1 3517m4 3551m5 3556m4 3561m5 3566m4 3571m5 3576m4 3581m5 3585m-1 3588m9 3740m8 3745m9
3750m8 3755m9 3760m8 3765m9 3770m8 3773m-1 3774m6 3779m5 3784m6 3786m-1 3787m15 3804m0 3809m15 3814m0 3819m15 3824m0 3829m15 3834m0
3838m-1 3839m2 3898m3 3903m2 3908m3 3913m2 3918m3 3923m2 3928m3 3933m2 3939m3 3941m-1 3942m6 3958m5 3963m6 3968m5 3973m6 3978m5 3983m6
4055m5 4059m-1 4060m1 4084m2 4087m-1 4088m3 4090m-1 4090a 4091m6 4096m5 4109m6 4114m5 4119m6 4124m5 4129m6 4130m-1 4131m15 4148m0
4153m15 4163m-1 4163a 4164m12 4184m11 4189m12 4194m11 4199m12 4204m11 4209m12 4214m11 4219m12 4224m11 4229m12 4230m-1 4231m12 4484m-1
4485m14 4683m15 4683f1 4684f0 4684m-1 4684m14 4689m13 4694m14 4699m13 4701f1 4704m0 4705f0 4705m-1 4705m13 4710f1 4711f0 4711m-1 4711m14
4716m13 4720f1 4721m0 4722f0 4722m-1 4722m13 4725f1 4727m15 4728f0 4728m-1 4728m14 4729m-1 4730m0 4735m1 4735f1 4736f0 4736m-1 4736m0
4781m15 4786m0 4789m-1 4790m0 4860m-1 4860s 4903m8 4970m-1 4971m0 5022m-1 5023m13 5028m12 5033m13 5038m12 5043m13 5048m12 5053m13
5058m12 5063m13 5068m12 5073m13 5078m12 5083m13 5084m-1 5085m4 5201m-1 5202m0 5270m1 5275m0 5277m-1 5278m15 5288m14 5293m15 5298m-1
5299m9 5343m8 5348m9 5353m8 5358m9 5363m8 5368m9 5374m8 5379m9 5384m8 5389m9 5394m8 5399m9 5404m8 5407m-1 5408m15 5465m0 5467m-1 5467a
5468r1 5468m12 5625m11 5630m12 5635m11 5640m12 5645m11 5650m12 5688c 5766h 5782r0 5812m10 5815o 5827m13 5844m10 5854m-1 5866m13 5866o
5878m12 5884m13 5889m12 5919r1 5919h 5935r0 6014m10 6019m13 6022r1 6023r0 6024m10 6025r1 6026r0 6027r1 6028r0 6029m-1 6030r1 6030m14
6031r0 6031m-1 6032r1 6032m14 6033r0 6033m-1 6035r1 6041m13 6041o 6053r0 6053m11 6063m12 6080m10 6085m12 6090m-1 6109r1 6128m12 6128h
6144r0 6172m10 6179r1 6179m13 6179o 6191r0 6191m11 6196m12 6254r1 6255r0 6256r1 6257r0 6259r1 6260r0 6261r1 6262r0 6264r1 6265r0 6266r1
6268r0 6359m11 6364m12 6369m11 6374m12 6376m-1 6376a 6526e
`;

const kinds = {
  a: "act",
  c: "call",
  d: "drink",
  e: "end",
  f: "fire",
  h: "hop",
  m: "move",
  o: "roll",
  r: "run",
  s: "super",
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
      "first-plasma",
      "first-rune",
      "first-brazier",
      "light-the-way",
      "crossing-ring",
      "first-roll",
      "first-trap",
      "laser-dodger",
      "runes-dark",
      "violet-egg",
      "potion-found",
      "first-vine",
      "vine-burner",
      "crypt-lit",
      "cyan-egg",
      "rune-scholar",
      "shard-dozen",
      "both-potions",
      "plasma-trail",
      "supercharged",
      "nova-blast",
      "double-nova",
      "shrine-open",
      "heart-egg",
      "all-shards",
      "first-hop",
      "hopper",
      "blade-roll",
      "plasma-hoard",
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
