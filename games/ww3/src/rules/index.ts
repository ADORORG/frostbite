import { cabinet, combineCabinets } from "@frostbite/game-sdk/cabinets";

import { verifierId, verifierVersion } from "./constants.ts";
import { exhibitionRules } from "./exhibition.ts";
import { roadRules } from "./road/index.ts";

// The one verifier WW3 publishes. The platform holds one set of rules per game, so the Road and the exhibition are combined behind it
// as cabinets: a run names which it is in its settings (`cabinet`), and those rules replay it. Any change to either raises
// `verifierVersion` (and changes the digest the manifest pins).
export const ww3Rules = combineCabinets({
  cabinets: {
    exhibition: cabinet(exhibitionRules),
    road: cabinet(roadRules),
  },
  id: verifierId,
  version: verifierVersion,
});
