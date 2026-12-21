import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing, reads its rune stone and walks its ring of plasma, rolls
// through the gallery's first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and
// reads the west chamber's stone, burns the curtains of vines, unleashes a plasma nova in the crypt that lights all three braziers at once,
// lifts the cyan egg and reads the sanctum's stone, gathers every shard and both potions, unleashes a second nova in the shrine, takes the
// Heart Egg, runs the Fire Run (hopping the molten cracks) ahead of the collapse and hatches the eggs in the
// incubator, without drinking a potion and in under eight minutes. It earns 38 of the 40 milestones (not "fire-breather", "blade-roll"). It is a plain
// record, not one built with the SDK's recorder, so the published verifier carries only the rules and not the recorder's schema library.
// Each input is the tick, a letter for its kind (m move, r run, f fire, o roll, h hop, a act, s plasma nova, d drink, e end) and its one
// number where it has one.
const inputs = `
0m0 42m-1 43m15 98m0 101m-1 102m3 125m2 130m3 135m2 140m3 145m2 150m-1 151m15 189m14 194m15 198m-1 199m0 257m15 258m-1 259m12 274m13
279m12 284m13 289m12 294m13 299m12 304m13 308m-1 309m3 324m2 329m3 334m2 339m3 342m-1 343m12 344m-1 344f1 364f0 365m5 378m4 383m5 388m4
393m5 398m4 403m5 408m4 413m5 418m4 423m5 428m4 433m5 436m-1 437m13 454m14 459m13 464m14 469m12 470m-1 471m4 472m-1 472f1 492f0 493m14
509m15 514m14 519m15 524m14 525m-1 525a 526m3 573m2 578m3 583m2 584m-1 585m0 606m15 611m0 616m15 621m0 626m15 628m-1 629m11 653m10
658m11 662m-1 663m4 664m-1 664f1 684f0 685m13 695m12 700m13 705m12 710m13 715m12 720m13 725m12 730m13 736m12 741m13 746m12 751m13 756m-1
757m5 772m6 777m5 782m6 787m5 790m-1 791m12 792m-1 792f1 812f0 813m6 862m5 867m6 872m5 877m7 878m-1 879m15 898m-1 899m13 915m14 920m12
921m-1 922m11 943m-1 944m9 961m10 965m-1 966m7 985m8 988m-1 989m5 1008m6 1011m-1 1012m3 1033m-1 1034m1 1050m2 1055m0 1056m-1 1057m12
1134m13 1138m-1 1139m12 1179m13 1184m12 1186m-1 1190m12 1190o 1202m3 1209m-1 1210m4 1213m-1 1280m4 1280o 1288m-1 1289m4 1304m5 1309m4
1314m5 1319m4 1324m5 1328m-1 1329m12 1354m11 1359m12 1364m11 1367m-1 1368m15 1369m-1 1369f1 1394f0 1395m12 1431m11 1433m-1 1434m15
1435m-1 1435f1 1460f0 1461m13 1489m14 1494m-1 1495m9 1500m10 1505m9 1510m10 1512m-1 1513m15 1514m-1 1514f1 1539f0 1540m12 1569m11
1574m12 1577m-1 1578m15 1579m-1 1579f1 1604f0 1605m12 1627m11 1632m12 1635m-1 1636m12 1641m13 1644m-1 1645m15 1646m-1 1646f1 1671f0
1672m12 1706m11 1709m-1 1710m15 1711m-1 1711f1 1736f0 1737m13 1761m14 1766m13 1771m-1 1772m12 1800m11 1805m12 1810m11 1815m12 1820m11
1825m12 1830m11 1833m-1 1834m12 1856m-1 1856a 1857m7 1882m6 1887m7 1892m-1 1893m12 1924m11 1929m12 1934m11 1939m12 1940m-1 1941m0 1994m1
1999m0 2004m1 2009m0 2013m-1 2014m6 2019m5 2024m6 2029m5 2034m6 2039m5 2040m-1 2040a 2041m5 2046m6 2051m5 2056m6 2061m5 2066m6 2071m5
2076m6 2081m-1 2082m4 2394m-1 2395m5 2423m4 2428m5 2433m4 2438m5 2443m4 2448m5 2452m-1 2453m4 2458m3 2463m4 2468m3 2473m4 2478m3 2483m4
2488m3 2493m4 2498m3 2503m4 2508m3 2513m4 2518m3 2523m4 2528m3 2533m4 2538m-1 2538f1 2568f0 2569m5 2574m4 2579m5 2584m4 2589m5 2594m4
2599m5 2604m4 2609m5 2614m4 2619m-1 2620m3 2643m4 2648m2 2649m-1 2650m4 2679m5 2684m4 2689m5 2694m4 2699m5 2704m4 2709m5 2714m4 2719m5
2724m4 2729m5 2730m-1 2730s 2774m12 2876m-1 2877m3 2904m-1 2906m4 2911m-1 2912m0 2918m1 2923m0 2928m1 2933m0 2938m1 2943m0 2948m1 2953m0
2958m1 2963m0 2968m1 2973m0 2978m-1 2980m5 3001m6 3006m5 3011m6 3016m5 3021m6 3026m-1 3027m0 3047m1 3052m0 3053m-1 3054m4 3074m-1 3075m0
3076m-1 3076f1 3106f0 3107m0 3139m1 3144m0 3146m-1 3147m8 3182m-1 3183m4 3217m5 3222m4 3227m5 3232m4 3237m5 3242m4 3247m5 3250m-1 3253m9
3401m8 3406m9 3412m8 3417m9 3422m8 3427m9 3432m8 3437m9 3438m-1 3439m0 3464m15 3469m0 3474m15 3479m0 3481m-1 3482m2 3539m3 3544m2 3549m3
3554m2 3559m3 3564m2 3569m3 3574m2 3579m3 3584m2 3585m-1 3586m4 3623m3 3628m5 3629m-1 3630m4 3633m-1 3633a 3634m6 3639m5 3644m6 3649m5
3656m6 3661m5 3666m6 3671m5 3673m-1 3674m15 3689m0 3694m15 3699m0 3704m15 3706m-1 3706a 3707m12 3727m11 3732m12 3737m11 3742m12 3747m11
3752m12 3757m11 3762m12 3767m11 3772m12 3773m-1 3774m12 4027m-1 4028m14 4064m13 4069m14 4074m13 4079m14 4084m13 4089m14 4094m13 4099m14
4105m13 4106m-1 4107m0 4161m15 4166m-1 4167m0 4236m1 4237m-1 4237s 4280m8 4347m-1 4348m0 4399m-1 4400m13 4405m12 4410m13 4415m12 4420m13
4425m12 4430m13 4435m12 4440m13 4445m12 4450m13 4455m12 4460m13 4461m-1 4462m4 4578m-1 4579m12 4613m13 4614m-1 4615m15 4673m0 4676m-1
4676a 4677r1 4677m12 4831m11 4836m12 4841m11 4846m12 4851m11 4856m12 4861m11 4863m-1 4900m10 4917m13 4929m12 4957m10 4962m13 4966h
4982r0 4982m11 4987m12 4992r1 4992m10 4993r0 4994r1 4995r0 4997r1 4998r0 4998m13 4999r1 5000r0 5002r1 5002m-1 5016m10 5026r0 5026m13
5027r1 5028r0 5029r1 5030r0 5032r1 5033r0 5034r1 5035r0 5036m10 5037r1 5038r0 5039r1 5040r0 5041m13 5042r1 5043r0 5044r1 5045r0 5047r1
5048r0 5049r1 5050r0 5050m10 5052r1 5053r0 5054r1 5055r0 5056m13 5057r1 5058r0 5059r1 5059m-1 5081m14 5091m10 5096r0 5096m13 5097r1
5098r0 5099r1 5100r0 5101m12 5102r1 5103r0 5104r1 5105r0 5107r1 5108r0 5109r1 5110r0 5112r1 5113r0 5114r1 5115r0 5117r1 5118r0 5119r1
5120r0 5122r1 5123r0 5124r1 5125r0 5127r1 5127h 5143r0 5197r1 5197m10 5198r0 5199r1 5200r0 5202r1 5203r0 5203m13 5204r1 5205r0 5207r1
5208r0 5209r1 5209m10 5210r0 5212r1 5213r0 5214r1 5214m13 5215r0 5217r1 5218r0 5219r1 5220r0 5220m10 5222r1 5223r0 5224r1 5225r0 5227r1
5227m13 5228r0 5229r1 5230r0 5232r1 5232m10 5233r0 5234r1 5235r0 5237r1 5238r0 5238m13 5239r1 5240r0 5242r1 5243r0 5244r1 5245r0 5247r1
5248r0 5249r1 5249m10 5250r0 5252r1 5253r0 5254r1 5255r0 5255m13 5257r1 5258r0 5259r1 5259m-1 5281m14 5285m-1 5297m13 5297h 5313r0
5313m11 5321m10 5336m-1 5337m14 5339r1 5339m-1 5361m14 5373m10 5376r0 5377r1 5378r0 5378m11 5379r1 5380r0 5382r1 5383r0 5383m12 5384r1
5385r0 5387r1 5388r0 5389r1 5390r0 5392r1 5393r0 5394r1 5395r0 5397r1 5398r0 5399r1 5400r0 5402r1 5403r0 5404r1 5405r0 5407r1 5408r0
5409r1 5410r0 5412r1 5413r0 5414r1 5415r0 5417r1 5418r0 5419r1 5420r0 5422r1 5423r0 5424r1 5425r0 5427r1 5428r0 5429r1 5430r0 5432r1
5433r0 5434r1 5435r0 5437r1 5439r0 5525m11 5530m12 5532m-1 5532a 5682e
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
      "untouched",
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
