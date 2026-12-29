import type { RunRecord } from "@frostbite/game-sdk/run-record";

import { gameId, verifierId, verifierVersion } from "./rules/constants.ts";

// One legal run the verifier is shown with: an exhibition singles match, Freddy Frost against Brotha Bynance, won by the test bot in
// about half a minute (the inputs come packed, a letter a press, as the page records them). It earns the exhibition's win. It is a
// plain record, not one built with the SDK's recorder, so the published verifier carries only the rules.
export function sampleRun(): RunRecord {
  return {
    claims: ["exhibition-win"],
    config: { cabinet: "exhibition" },
    gameId,
    inputs: [
      { data: { f: [0, 29], k: 0, s: 0, t: 0 }, type: "x" },
      {
        data: {
          p: "0AlI2KkK1oK1oK1oK1oK1oK1oE4D1E1D1E1D1E1D1A6I3L4K2cK2cK2cK2cK2cL4K",
          t: 0,
        },
        type: "p",
      },
      { data: { t: 941 }, type: "end" },
    ],
    schemaVersion: 1,
    seed: 1,
    verifier: verifierId,
    verifierVersion,
  };
}
