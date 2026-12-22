import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: the tiger dragon lights the Crossing, reads its rune stone and walks its ring of plasma, rolls
// through the gallery's first laser beam and back while it fires, then puts out all six laser runes with fire, lifts the violet egg and
// reads the west chamber's stone, burns the curtains of vines, unleashes a plasma nova in the crypt that lights all three braziers at once,
// lifts the cyan egg and reads the sanctum's stone, gathers every shard, both potions and ten of the thirteen relics (the whole Dragon
// Flute among them), burns the shrine's seal open and sends the whole banana bunch flying, unleashes a second nova in the shrine, takes
// the satchel of $DUN and the Heart Egg, runs the Fire Run (hopping the molten cracks, and calling a dragon down with the flute) ahead of
// the collapse and hatches the eggs in the incubator, without drinking a potion and in under eight minutes. It earns
// 37 of the 40 milestones (not "fire-breather", "blade-roll", "untouched"). It is a plain
// record, not one built with the SDK's recorder, so the published verifier carries only the rules and not the recorder's schema library.
// Each input is the tick, a letter for its kind (m move, r run, f fire, o roll, h hop, a act, s plasma nova, c flute call, d drink, e end)
// and its one number where it has one.
const inputs = `
0m0 42m-1 43m0 66m-1 67m3 74m2 79m3 84m2 89m3 94m2 97m-1 98m12 115m13 120m12 122m-1 123m13 128m14 133m13 138m14 143m13 148m14 149m-1
150m4 161m3 166m4 170m-1 171m0 183m1 186m-1 187m3 197m4 202m3 207m4 208m-1 209m13 220m14 225m13 230m14 231m-1 232m0 281m15 286m-1 287m14
297m15 302m-1 303m3 308m2 313m-1 314m0 329m1 334m15 335m-1 336m12 352m13 357m12 362m13 367m12 372m13 377m12 382m13 385m-1 386m3 401m2
406m3 411m2 416m3 419m-1 420m12 421m-1 421f1 441f0 442m5 453m4 458m5 464m4 469m5 474m4 479m5 484m4 489m5 494m4 499m5 504m4 509m5 513m-1
514m13 529m14 534m13 539m14 544m13 547m-1 548m4 549m-1 549f1 569f0 570m14 585m15 590m14 595m15 600m14 601m-1 601a 602m3 816m2 821m3
826m2 830m-1 831m3 836m4 841m3 846m4 848m-1 849m11 854m12 859m11 969m-1 970m0 982m15 987m0 992m15 997m0 1002m15 1007m0 1012m15 1013m-1
1015m12 1106m13 1111m-1 1113m13 1118m12 1123m-1 1124m6 1207m5 1212m6 1217m5 1222m6 1227m5 1232m6 1237m5 1238m-1 1239m15 1256m0 1258m-1
1259m13 1277m14 1281m-1 1282m11 1303m-1 1304m9 1320m10 1325m8 1326m-1 1327m7 1347m8 1348m-1 1349m5 1365m6 1370m4 1371m-1 1372m3 1392m4
1393m-1 1394m1 1411m2 1416m-1 1417m12 1494m13 1498m-1 1499m12 1539m13 1544m12 1546m-1 1556m12 1556o 1568m3 1575m-1 1576m4 1579m-1 1646m4
1646o 1654m-1 1655m4 1670m5 1675m4 1680m5 1685m4 1690m5 1694m-1 1695m12 1720m11 1725m12 1730m11 1733m-1 1734m15 1735m-1 1735f1 1760f0
1761m12 1796m11 1799m-1 1800m15 1801m-1 1801f1 1826f0 1827m13 1853m14 1858m13 1860m-1 1861m9 1866m10 1871m9 1876m10 1877m-1 1878m15
1879m-1 1879f1 1904f0 1905m12 1933m11 1938m12 1943m-1 1944m15 1945m-1 1945f1 1970f0 1971m12 1991m11 1996m12 2001m-1 2002m12 2007m13
2009m-1 2010m15 2011m-1 2011f1 2036f0 2037m12 2072m11 2075m-1 2076m15 2077m-1 2077f1 2102f0 2103m13 2126m14 2131m13 2136m14 2137m-1
2138m12 2164m11 2169m12 2174m11 2179m12 2184m11 2189m12 2194m11 2199m-1 2200m12 2221m13 2222m-1 2222a 2223m7 2412m6 2417m7 2422m-1
2423m12 2455m11 2460m12 2465m11 2470m-1 2471m0 2524m1 2529m0 2534m1 2539m0 2543m-1 2544m6 2549m5 2554m6 2559m5 2564m6 2569m-1 2569a
2570m5 2793m6 2798m5 2803m6 2808m5 2813m6 2818m5 2823m6 2828m5 2829m-1 2830m8 2866m7 2870m-1 2871m0 2904m-1 2905m5 2916m4 2921m5 2927m4
2932m5 2937m4 2942m5 2943m-1 2944m2 2960m3 2965m2 2967m-1 2968m4 3094m3 3096m-1 3097m6 3107m7 3112m6 3116m-1 3117m2 3125m1 3130m2
3135m-1 3136m4 3241m3 3243m-1 3244m5 3272m4 3277m5 3282m4 3287m5 3292m4 3297m5 3301m-1 3302m4 3307m3 3312m4 3317m3 3322m4 3327m3 3332m4
3337m3 3342m4 3347m3 3352m4 3357m3 3362m4 3367m3 3372m4 3395m5 3400m4 3405m5 3410m4 3415m5 3420m4 3425m5 3430m4 3435m5 3436m-1 3437m3
3463m4 3466m-1 3467m4 3496m5 3501m4 3506m5 3511m4 3516m5 3521m4 3526m5 3531m4 3536m5 3541m4 3546m5 3547m-1 3547s 3591m12 3763m-1 3764m3
3791m-1 3793m4 3798m-1 3799m0 3804m1 3809m0 3814m1 3819m0 3824m1 3829m0 3834m1 3839m0 3844m1 3849m0 3854m1 3859m0 3864m1 3865m-1 3866m14
3884m15 3889m-1 3891m6 3903m5 3908m6 3913m5 3918m6 3923m5 3928m6 3933m5 3938m6 3944m5 3949m6 3954m5 3959m-1 3960m0 3983m1 3984m-1 3986m1
4009m2 4014m1 4019m2 4024m1 4029m2 4033m-1 4034m8 4069m-1 4070m4 4104m5 4109m4 4114m5 4119m4 4124m5 4129m4 4134m5 4138m-1 4141m9 4293m8
4298m9 4303m8 4308m9 4313m8 4318m9 4323m8 4326m-1 4327m6 4332m5 4337m6 4339m-1 4340m15 4357m0 4362m15 4367m0 4372m15 4377m0 4382m15
4387m0 4391m-1 4392m2 4451m3 4456m2 4461m3 4466m2 4471m3 4476m2 4481m3 4486m2 4492m3 4494m-1 4495m6 4511m5 4516m6 4521m5 4526m6 4531m5
4536m6 4608m5 4612m-1 4613m1 4637m2 4640m-1 4641m3 4643m-1 4643a 4644m6 4824m5 4829m6 4834m5 4839m6 4844m5 4849m6 4854m5 4859m6 4861m-1
4862m15 4879m0 4884m15 4894m-1 4894a 4895m12 5134m11 5139m12 5144m11 5149m12 5154m11 5159m12 5164m11 5169m12 5174m11 5179m-1 5180m12
5432m13 5433m-1 5434m14 5631f1 5632f0 5632m-1 5632m14 5637m13 5642m14 5647m13 5652m14 5653f1 5657m0 5658f0 5658m-1 5658m13 5665m14
5668f1 5670m0 5671f0 5671m-1 5671m13 5676m15 5676f1 5677f0 5677m-1 5677m12 5679m-1 5680m0 5684f1 5685f0 5685m-1 5685m0 5736m15 5738m-1
5739m0 5809m-1 5809s 5852m8 5919m-1 5920m0 5971m-1 5972m13 5977m12 5982m13 5987m12 5992m13 5997m12 6002m13 6007m12 6012m13 6017m12
6022m13 6027m12 6032m13 6033m-1 6034m4 6149m3 6150m-1 6151m0 6219m1 6224m0 6226m-1 6227m15 6236m14 6241m15 6246m14 6247m-1 6248m9 6292m8
6297m9 6302m8 6307m9 6312m8 6317m9 6322m8 6327m9 6332m8 6337m9 6342m8 6347m9 6352m8 6355m-1 6356m15 6413m0 6416m-1 6416a 6417r1 6417m12
6571m11 6576m12 6581m11 6586m12 6591m11 6596m12 6601m11 6603c 6606m12 6715h 6731r0 6756m10 6766r1 6766m-1 6776m10 6784r0 6784m13 6786r1
6787r0 6788r1 6789r0 6791r1 6792r0 6793r1 6794r0 6796r1 6797r0 6798r1 6799r0 6801r1 6802r0 6802m12 6803r1 6804r0 6806r1 6807r0 6808r1
6809r0 6811r1 6812r0 6812m14 6813r1 6814r0 6816r1 6817r0 6817m10 6818r1 6818o 6830r0 6830m-1 6867m14 6867o 6879m11 6887m12 6891m-1
6966r1 6966m12 6966h 6982r0 7005m10 7027m13 7036m10 7037r1 7038r0 7040r1 7041r0 7042r1 7042m14 7043r0 7045r1 7046r0 7047r1 7048r0
7048m10 7050r1 7051r0 7051o 7063m13 7068m10 7073m-1 7082m10 7106m13 7127r1 7127m10 7128r0 7129r1 7130r0 7132r1 7133r0 7133m13 7134r1
7135r0 7137r1 7137m-1 7146m14 7147m-1 7176m13 7176h 7192r0 7192m11 7197m12 7209r1 7210r0 7212r1 7213r0 7214r1 7215r0 7217r1 7218r0
7219r1 7219o 7231r0 7231m-1 7268m12 7268o 7435m-1 7435a 7585e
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
