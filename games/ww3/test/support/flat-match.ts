import { createMatch } from "../../src/rules/match/create.ts";
import { matchKind, mode, stip } from "../../src/rules/match/types.ts";
import type { Scene3 } from "../../src/view/scene3.ts";

type MatchScene = Extract<Scene3, { kind: "match" }>;

// A match with something of everything in it to draw: three wrestlers (one hit, one down, one out), a power-up, and things in the way.
export function createExhibitionMatch(venue = 0): MatchScene {
  const match = createMatch(
    {
      entrants: [0, 5, 126].map((fighter, team) => ({
        cpu: team > 0,
        fighter,
        level: 1,
        team,
      })),
      kind: matchKind.triple,
      stip: stip.none,
    },
    7,
  );
  const [me, down, out] = match.wrestlers;
  if (me === undefined || down === undefined || out === undefined)
    throw new Error("no wrestlers");
  me.mode = mode.strike;
  me.other = 1;
  down.mode = mode.down;
  down.face = 4;
  out.mode = mode.out;
  match.items.push({ kind: 1, until: 900, x: 200, z: -4_000 });
  match.venue = venue;
  match.props.push(
    { at: 0, hits: 3, hx: 400, hz: 300, kind: 0, x: 900, z: -5_000 },
    { at: 0, hits: 0, hx: 400, hz: 300, kind: 1, x: -900, z: -3_000 },
  );
  return { blings: [0, 0, 0], dances: [0, 0, 0], kind: "match", match };
}
