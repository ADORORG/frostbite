import { describe, expect, it } from "vitest";

import { createMatch } from "../src/rules/match/create.ts";
import { matchKind, mode, stip } from "../src/rules/match/types.ts";
import {
  answerTicks,
  battleGym,
  startBattle,
} from "../src/rules/road/battle.ts";
import {
  bowlGym,
  lipTick,
  playersLip,
  startBowl,
} from "../src/rules/road/bowl.ts";
import { climbGym } from "../src/rules/road/climb.ts";
import { startLesson, studio } from "../src/rules/road/dance.ts";
import { liftAt, startDrill } from "../src/rules/road/drills.ts";
import { breathAt, breathGym } from "../src/rules/road/flow.ts";
import { walkDrill, walkoutGym } from "../src/rules/road/walkout.ts";
import {
  drillPresses,
  matchPresses,
  type Presses,
  walkingPresses,
} from "../src/ui/presses.ts";

// What the round buttons on the screen say, in every kind of moment: each its word, and which one to press now.

const exhibitionMatch = () =>
  createMatch(
    {
      entrants: [
        { cpu: false, dances: 0, fighter: 0, level: 0, team: 0 },
        { cpu: true, fighter: 1, level: 3, team: 1 },
      ],
      kind: matchKind.singles,
      stip: stip.none,
    },
    1_234,
  );

const says = ({ buttons, stick }: Presses): string =>
  [stick, ...buttons]
    .map((one) =>
      one === null ? "-" : one.now ? one.word.toUpperCase() : one.word,
    )
    .join(" ");

describe("the buttons on the screen", () => {
  it("say what they do out walking, and light Use when there is something to use", () => {
    expect(says(walkingPresses(false, false, true))).toBe(
      "Walk Use Board Dance",
    );
    expect(says(walkingPresses(true, true, true))).toBe(
      "Walk USE Step off Dance",
    );
    expect(says(walkingPresses(true, false, false))).toBe("Walk USE - Dance");
  });

  it("say what they do in a match: standing, over somebody down, in a clinch, caught, pinned, and with a finisher or an item ready", () => {
    const match = exhibitionMatch();
    const [you, rival] = match.wrestlers;
    if (you === undefined || rival === undefined) throw new Error("no match");
    you.mode = mode.idle;
    expect(says(matchPresses(match))).toBe("Move Strike Grapple Taunt");
    you.item = 2;
    expect(says(matchPresses(match))).toContain("USE IT!");
    you.momentum = 1_000;
    expect(says(matchPresses(match))).toContain("FINISHER!");
    you.momentum = 0;
    you.item = -1;
    rival.mode = mode.down;
    [rival.x, rival.z] = [you.x + 300, you.z];
    expect(says(matchPresses(match))).toBe("Move Stomp PIN! Hold");
    you.mode = mode.tieLead;
    expect(says(matchPresses(match))).toBe("PICK A THROW Knee THROW -");
    you.momentum = 1_000;
    expect(says(matchPresses(match))).toContain("FINISHER!");
    you.mode = mode.pinned;
    expect(says(matchPresses(match))).toBe("- KICK OUT! KICK OUT! KICK OUT!");
    you.mode = mode.held;
    expect(says(matchPresses(match))).toContain("BREAK FREE!");
    you.mode = mode.holding;
    expect(says(matchPresses(match))).toContain("SQUEEZE!");
    you.mode = mode.tieHeld;
    [you.reverseFrom, you.reverseUntil] = [match.tick, match.tick + 4];
    expect(says(matchPresses(match))).toBe("- - REVERSE! -");
    you.mode = mode.down;
    you.flow = 0;
    expect(says(matchPresses(match))).toBe("- - - -");
    you.flow = 1;
    expect(says(matchPresses(match))).toBe("- - - FLOW!");
    expect(says(matchPresses({ ...match, wrestlers: [] }))).toContain("Strike");
  });

  it("say what each gym's drill wants, and when", () => {
    const lift = startDrill(0, 5);
    lift.zone = liftAt(lift.tick);
    expect(says(drillPresses(lift))).toBe("- LIFT! LIFT! LIFT!");
    const parry = startDrill(1, 5);
    [parry.cue, parry.cueAt, parry.tick] = [4, 40, 41];
    expect(says(drillPresses(parry))).toBe("HOLD - PARRY! -");
    expect(drillPresses(parry).stick?.way).toBe(4);
    parry.tick = 0;
    expect(says(drillPresses(parry))).toBe("- - Parry! -");
    const code = startDrill(2, 5);
    code.code[code.at] = 2;
    expect(says(drillPresses(code))).toBe("- - - SPECIAL");
    const lesson = startDrill(studio, 5);
    startLesson(lesson, 3);
    lesson.cue = 2 * 4 + 1;
    lesson.tick = lesson.cueAt;
    expect(says(drillPresses(lesson))).toBe("HOLD - GRAPPLE -");
    lesson.cue = 8 * 4;
    expect(says(drillPresses(lesson))).toBe("- STRIKE - -");
    lesson.cue = -1;
    expect(says(drillPresses(lesson))).toBe("- - - -");
  });

  it("say what the walkout, the climbs, the breathing, a dance battle and a game of H.O.V.E.R. want", () => {
    const walk = walkDrill(walkoutGym);
    expect(says(drillPresses(walk))).toBe("WALK FLEX POINT DANCE");
    walk.tick = 7;
    expect(says(drillPresses(walk))).toBe("WALK Flex Point Dance");
    const climb = { ...walkDrill(climbGym), at: 10 };
    expect(says(drillPresses(climb))).toBe("CLIMB - - -");
    const late = { ...climb, tick: 1_000 };
    expect(says(drillPresses(late))).toBe("CLIMB - - POWER UP!");
    expect(says(drillPresses(late, 40))).toBe("CLIMB - - Power up!");
    expect(drillPresses({ ...climb, at: 1_500 }).stick?.way).toBe(6);
    const breath = { ...walkDrill(breathGym), tick: breathAt(0) };
    expect(says(drillPresses(breath))).toContain("BREATHE");
    const battle = startBattle(0, 5);
    expect(battle.gym).toBe(battleGym);
    expect(says(drillPresses(battle))).toBe("- - - -");
    battle.tick = answerTicks[0] ?? 0;
    battle.code[0] = 8 * 4 + 1;
    expect(says(drillPresses(battle))).toBe("- - GRAPPLE -");
    const bowl = startBowl(0, 5);
    expect(bowl.gym).toBe(bowlGym);
    const mine = [0, 1, 2, 3].find(playersLip) ?? 0;
    bowl.at = mine;
    bowl.cue = -1;
    bowl.tick = lipTick(mine);
    expect(says(drillPresses(bowl))).toBe("Any way FLIP GRAB SPIN");
    bowl.at = [0, 1, 2, 3].find((at) => !playersLip(at)) ?? 0;
    expect(says(drillPresses(bowl))).toBe("- - - -");
    bowl.at = mine;
    bowl.cue = 2 * 4 + 2;
    expect(says(drillPresses(bowl))).toBe("HOLD - - SPIN");
  });
});
