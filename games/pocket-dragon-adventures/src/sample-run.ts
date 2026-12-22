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
// Each input is the tick, a letter for its kind (m move, r run, f fire, o roll, h hop, a act, s plasma nova, c flute call, d drink, y fly, b blast, v vision, e end)
// and its one number where it has one.
const inputs = `
0m0 42m-1 43m0 66m-1 67m3 74m2 79m3 84m2 89m3 94m2 97m-1 98m12 115m13 120m12 122m-1 123m13 128m14 133m13 138m14 143m13 148m14 149m-1
150m4 161m3 166m4 170m-1 171m0 183m1 186m-1 187m3 197m4 202m3 207m4 208m-1 209m13 220m14 225m13 230m14 231m-1 232m0 281m15 286m-1 287m14
297m15 302m-1 303m3 308m2 313m-1 314m0 329m1 334m15 335m-1 336m12 352m13 357m12 362m13 367m12 372m13 377m12 382m13 385m-1 386m3 401m2
406m3 411m2 416m3 419m-1 420m12 421m-1 421f1 441f0 442m5 453m4 458m5 464m4 469m5 474m4 479m5 484m4 489m5 494m4 499m5 504m4 509m5 513m-1
514m13 529m14 534m13 539m14 544m13 547m-1 548m4 549m-1 549f1 569f0 570m14 585m15 590m14 595m15 600m14 601m-1 601a 602m3 846a 890m2 895m3
900m2 904m-1 905m3 910m4 915m3 920m4 922m-1 923m11 928m12 933m11 1043m-1 1044m0 1056m15 1061m0 1066m15 1071m0 1076m15 1081m0 1086m15
1087m-1 1089m12 1180m13 1185m-1 1187m13 1192m12 1197m-1 1198m6 1281m5 1286m6 1291m5 1296m6 1301m5 1306m6 1311m5 1312m-1 1313m15 1330m0
1332m-1 1333m13 1351m14 1355m-1 1356m11 1377m-1 1378m9 1394m10 1399m8 1400m-1 1401m7 1421m8 1422m-1 1423m5 1439m6 1444m4 1445m-1 1446m3
1466m4 1467m-1 1468m1 1485m2 1490m-1 1491m12 1568m13 1572m-1 1573m12 1613m13 1618m12 1620m-1 1630m12 1630o 1642m3 1649m-1 1650m4 1653m-1
1720m4 1720o 1728m-1 1729m4 1744m5 1749m4 1754m5 1759m4 1764m5 1768m-1 1769m12 1794m11 1799m12 1804m11 1807m-1 1808m15 1809m-1 1809f1
1834f0 1835m12 1870m11 1873m-1 1874m15 1875m-1 1875f1 1900f0 1901m13 1927m14 1932m13 1934m-1 1935m9 1940m10 1945m9 1950m10 1951m-1
1952m15 1953m-1 1953f1 1978f0 1979m12 2007m11 2012m12 2017m-1 2018m15 2019m-1 2019f1 2044f0 2045m12 2065m11 2070m12 2075m-1 2076m12
2081m13 2083m-1 2084m15 2085m-1 2085f1 2110f0 2111m12 2146m11 2149m-1 2150m15 2151m-1 2151f1 2176f0 2177m13 2200m14 2205m13 2210m14
2211m-1 2212m12 2238m11 2243m12 2248m11 2253m12 2258m11 2263m12 2268m11 2273m-1 2274m12 2295m13 2296m-1 2296a 2297m7 2729m6 2734m7
2739m-1 2740m12 2772m11 2777m12 2782m11 2787m-1 2788m0 2841m1 2846m0 2851m1 2856m0 2860m-1 2861m6 2866m5 2871m6 2876m5 2881m6 2886m-1
2886a 2887m5 3226a 3231m6 3236m5 3241m6 3246m5 3251m6 3256m5 3261m6 3266m5 3267m-1 3268m8 3304m7 3308m-1 3309m0 3342m-1 3343m5 3354m4
3359m5 3365m4 3370m5 3375m4 3380m5 3381m-1 3382m2 3398m3 3403m2 3405m-1 3406m4 3532m3 3534m-1 3535m6 3545m7 3550m6 3554m-1 3555m2 3563m1
3568m2 3573m-1 3574m4 3679m3 3681m-1 3682m5 3710m4 3715m5 3720m4 3725m5 3730m4 3735m5 3739m-1 3740m4 3745m3 3750m4 3755m3 3760m4 3765m3
3770m4 3775m3 3780m4 3785m3 3790m4 3795m3 3800m4 3805m3 3810m4 3833m5 3838m4 3843m5 3848m4 3853m5 3858m4 3863m5 3868m4 3873m5 3874m-1
3875m3 3901m4 3904m-1 3905m4 3934m5 3939m4 3944m5 3949m4 3954m5 3959m4 3964m5 3969m4 3974m5 3979m4 3984m5 3985m-1 3985s 4029m12 4201m-1
4202m3 4229m-1 4231m4 4236m-1 4237m0 4242m1 4247m0 4252m1 4257m0 4262m1 4267m0 4272m1 4277m0 4282m1 4287m0 4292m1 4297m0 4302m1 4303m-1
4304m14 4322m15 4327m-1 4329m6 4341m5 4346m6 4351m5 4356m6 4361m5 4366m6 4371m5 4376m6 4382m5 4387m6 4392m5 4397m-1 4398m0 4421m1
4422m-1 4424m1 4447m2 4452m1 4457m2 4462m1 4467m2 4471m-1 4472m8 4507m-1 4508m4 4542m5 4547m4 4552m5 4557m4 4562m5 4567m4 4572m5 4576m-1
4579m9 4731m8 4736m9 4741m8 4746m9 4751m8 4756m9 4761m8 4764m-1 4765m6 4770m5 4775m6 4777m-1 4778m15 4795m0 4800m15 4805m0 4810m15
4815m0 4820m15 4825m0 4829m-1 4830m2 4889m3 4894m2 4899m3 4904m2 4909m3 4914m2 4919m3 4924m2 4930m3 4932m-1 4933m6 4949m5 4954m6 4959m5
4964m6 4969m5 4974m6 5475a 5476m5 5480m-1 5481m1 5505m2 5508m-1 5509m3 5511m-1 5511a 5512m6 5935m5 5940m6 5945m5 5950m6 5955m5 5960m6
5965m5 5970m6 5972m-1 5973m15 5990m0 5995m15 6005m-1 6005a 6006m12 6345a 6366m11 6371m12 6374r1 6374h 6384m11 6393m-1 6394m12 6397h
6398y1 6415y0 6528m-1 6529m14 6745f1 6746f0 6746m-1 6746m14 6749f1 6750f0 6750m-1 6750m14 6757m13 6759f1 6762m15 6763f0 6763m-1 6763m14
6768f1 6769f0 6769m-1 6769m13 6773f1 6774m15 6775f0 6775m-1 6775m13 6779f1 6780f0 6780m-1 6780m14 6782f1 6785m1 6786f0 6786m-1 6786m13
6791m-1 6792m0 6832m15 6834m-1 6835m0 6885m-1 6885s 6928m8 6965m-1 6966m0 7003m-1 7004m13 7009m12 7014m13 7019m12 7024m13 7029m12
7034m13 7039m12 7044m13 7048m-1 7049m4 7133m-1 7134m0 7184m1 7188m-1 7189m15 7195m14 7200m15 7204m-1 7205m9 7237m8 7242m9 7247m8 7252m9
7257m8 7262m9 7267m8 7272m9 7277m8 7282m-1 7283m15 7325m0 7327m-1 7327a 7328r0 7328m12 7480m8 7488r1 7488m-1 7590m12 7591m-1 7592m12
7593m-1 7595m12 7596m-1 7597m12 7598m-1 7600m12 7601m-1 7602m12 7603m-1 7605m12 7606m-1 7607m12 7608m-1 7610m12 7611m-1 7612m12 7613m-1
7615m12 7616m-1 7616h 7617m12 7632r0 7632m11 7637m12 7642m11 7646r1 7646m-1 7686m12 7687m-1 7688m12 7689m-1 7691m12 7692m-1 7693m12
7694m-1 7696m12 7697m-1 7698m12 7699m-1 7701m12 7702m-1 7703m12 7704m-1 7706m12 7707m-1 7708m12 7709m-1 7711m12 7712m-1 7712h 7713m12
7713y1 7733y0 7748c 7748r0 7811m-1 7828r1 7828m12 7828h 7844r0 7882m10 7894m13 7904m10 7909m13 7919m10 7927m13 7932r1 7932m10 7933r0
7934r1 7935r0 7937r1 7937m-1 7946m10 7953r0 7953m13 7954r1 7955r0 7957r1 7958r0 7959r1 7959m10 7960r0 7962r1 7963r0 7964r1 7964m13
7965r0 7967r1 7968r0 7969r1 7969m14 7970r0 7972r1 7973r0 7974r1 7974m13 7975r0 7977r1 7978r0 7979r1 7979m12 7980r0 7982r1 7983r0 7984r1
7985r0 7987r1 7988r0 7989r1 7990r0 7992r1 7993r0 7994r1 7995r0 7996m-1 7997r1 7999m12 7999h 8015r0 8067r1 8067m14 8068r0 8069r1 8070r0
8072r1 8072m12 8073r0 8074r1 8075r0 8077r1 8077m14 8078r0 8079r1 8080r0 8082r1 8082m11 8083r0 8084r1 8085r0 8087r1 8088r0 8088m12 8089r1
8090r0 8092r1 8093r0 8094r1 8095r0 8097r1 8098r0 8099r1 8100r0 8102r1 8103r0 8104r1 8105r0 8107r1 8108r0 8109r1 8110r0 8112r1 8113r0
8114r1 8115r0 8117r1 8118r0 8119r1 8120r0 8122r1 8123r0 8124r1 8124m10 8125r0 8127r1 8128r0 8129r1 8130r0 8130m12 8132r1 8133r0 8134r1
8135r0 8137r1 8137m-1 8160m14 8162m-1 8243m12 8243h 8291r0 8291m10 8292r1 8293r0 8294r1 8295r0 8297r1 8297m13 8298r0 8299r1 8300r0
8302r1 8302m12 8303r0 8304r1 8305r0 8307r1 8308r0 8309r1 8310r0 8312r1 8313r0 8314r1 8315r0 8317r1 8318r0 8319r1 8320r0 8322r1 8323r0
8324r1 8325r0 8327r1 8328r0 8329r1 8330r0 8332r1 8333r0 8334r1 8335r0 8337r1 8338r0 8339r1 8340r0 8342r1 8343r0 8344r1 8346r0 8431m13
8436m12 8441m13 8444m-1 8444a 8594e
`;

const kinds = {
  a: "act",
  b: "blast",
  c: "call",
  d: "drink",
  e: "end",
  f: "fire",
  h: "hop",
  m: "move",
  o: "roll",
  r: "run",
  s: "super",
  v: "vision",
  y: "fly",
} as const;
const field = { b: "on", f: "on", m: "way", r: "on", y: "on" } as const;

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
