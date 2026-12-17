import { describeFollowsPlayerChange } from "@frostbite/test-kit/game-player-change";

import { closeGame, play, settle } from "./support/page.ts";

describeFollowsPlayerChange("Peaceful Savage", { closeGame, play, settle });
