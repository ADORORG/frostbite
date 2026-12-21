import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing, reads its rune stone and walks its ring of plasma, rolls
// through the gallery's first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and
// reads the west chamber's stone, burns the curtains of vines, unleashes a plasma nova in the crypt that lights all three braziers at once,
// lifts the cyan egg and reads the sanctum's stone, gathers every shard, both potions and ten of the thirteen relics (the whole Dragon
// Flute among them), unleashes a second nova in the shrine, takes the Heart Egg, runs the Fire Run (hopping the molten cracks, and
// calling a dragon down with the flute) ahead of the collapse and hatches the eggs in the
// incubator, without drinking a potion and in under eight minutes. It earns 37 of the 40 milestones (not "fire-breather", "blade-roll", "untouched"). It is a plain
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
4485m14 4522m13 4527m14 4532m13 4537m14 4542m13 4547m14 4552m13 4557m14 4562m13 4563m-1 4564m0 4619m15 4623m-1 4624m0 4694m-1 4694s
4737m8 4804m-1 4805m0 4856m-1 4857m13 4862m12 4867m13 4872m12 4877m13 4882m12 4887m13 4892m12 4897m13 4902m12 4907m13 4912m12 4917m-1
4918m4 5032m3 5034m-1 5035m12 5070m-1 5071m15 5131m-1 5131a 5132r1 5132m12 5288m11 5293m12 5298m11 5303m12 5308m11 5313m12 5337c 5337m10
5342m12 5430h 5446r0 5481r1 5482r0 5483r1 5484r0 5486r1 5487r0 5488r1 5489r0 5491r1 5492r0 5493r1 5494r0 5494m10 5496r1 5497r0 5498r1
5499r0 5501r1 5502r0 5503r1 5504r0 5506r1 5506m14 5507r0 5508r1 5509r0 5511r1 5511m-1 5519m10 5525r0 5525m13 5526r1 5527r0 5528r1 5529r0
5531r1 5531m10 5532r0 5533r1 5534r0 5536r1 5536m13 5537r0 5538r1 5539r0 5541r1 5541m14 5542r0 5543r1 5544r0 5546r1 5546m13 5547r0 5548r1
5549r0 5551r1 5551m12 5552r0 5553r1 5554r0 5556r1 5557r0 5558r1 5559r0 5561r1 5561m10 5562r0 5563r1 5563m-1 5608m10 5613m-1 5620m13
5620h 5636r0 5636m12 5646r1 5647r0 5648r1 5648m10 5649r0 5651r1 5652r0 5653r1 5653m-1 5668m10 5679r0 5679m13 5681r1 5682r0 5683r1 5684r0
5686r1 5686m10 5687r0 5688r1 5689r0 5691r1 5691m14 5692r0 5693r1 5693m-1 5698m10 5702r0 5703r1 5703m13 5704r0 5706r1 5707r0 5708r1
5708m10 5709r0 5711r1 5712r0 5713r1 5714r0 5716r1 5717r0 5718r1 5719r0 5719m-1 5721r1 5730m14 5737r0 5738r1 5739r0 5740m10 5741r1 5742r0
5743r1 5744r0 5746r1 5746m13 5747r0 5748r1 5749r0 5749o 5761m11 5769m12 5779r1 5779h 5795r0 5795m-1 5814m11 5819m12 5824m10 5831m12
5848m10 5856m13 5871m12 5883r1 5884r0 5886r1 5887r0 5888r1 5889r0 5891r1 5892r0 5893r1 5894r0 5896r1 5897r0 5898r1 5899r0 5901r1 5902r0
5903r1 5904r0 5906r1 5907r0 5908r1 5909r0 5911r1 5912r0 5913r1 5914r0 5916r1 5917r0 5918r1 5919r0 5921r1 5922r0 5923r1 5924r0 5926r1
5927r0 5928r1 5929r0 5931r1 5932r0 5933r1 5934r0 5936r1 5937r0 5938r1 5940r0 6023m13 6028m12 6033m13 6038m12 6039m-1 6039a 6189e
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
      "plasma-hoard",
      "escaped",
      "outran-it",
      "sure-footed",
      "healthy-escape",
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
