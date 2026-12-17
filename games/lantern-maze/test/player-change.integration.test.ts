import { describeFollowsPlayerChange } from "@frostbite/test-kit/game-player-change";

import { closeGame, play, settle } from "./support/page.ts";

describeFollowsPlayerChange("Lantern Maze", { closeGame, play, settle });
