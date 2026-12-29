import { ww3Rules } from "./rules/index.ts";
import { sampleRun } from "./sample-run.ts";

// What this game publishes for the platform to replay a run: its rules (the Road and the exhibition, as cabinets of one verifier), and one
// legal run that shows what they accept. The SDK's build turns this module into `verifier.js` next to the game, and the manifest pins that
// file's digest (`configs/games/ww3.ts`). Nothing else in the game is part of the verifier.
export default ww3Rules;
export const sample = sampleRun;
