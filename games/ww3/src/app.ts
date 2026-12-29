import {
  answerByNumber,
  opponents,
  overCard,
  setupCard,
  titleCard,
  type Setup,
} from "./app-cards.ts";
import { openingAt, openingLength } from "./app-opening.ts";
import { createRunner, type AppOptions, type Shared } from "./app-live.ts";
import { roster, type Wrestler } from "./roster/index.ts";
import { sizes } from "./rules/exhibition.ts";
import { fateBase, fated } from "./rules/fate.ts";
import { matchKind } from "./rules/match/types.ts";
import { createSession, type Cabinet } from "./session.ts";
import { el } from "./ui/dom.ts";
import { createGatePanel, type GatePanel } from "./ui/gate.ts";
import { createPicker, type Picker } from "./ui/select.ts";
import { words } from "./ui/words.ts";

// The game's screens and what moves between them: the opening's flight to the Fate Gate (where a Road begins), the menu, the select
// screen and fate's reveal, the exhibition's setup, the run (in `app-live.ts`), and the card after a run. It owns the run's session;
// the page (`main.ts`) joins it to the platform, the sound and the frame.

export type { AppOptions } from "./app-live.ts";

export interface App {
  key(name: string): void;
  press(button: number): void;
  frame(dt: number, time: number): void;
}

// How long fate's reveal plays: the gate swings open and the wrestler walks out of the light.
export const revealSeconds = 4.2;

export function createApp(options: AppOptions): App {
  const { ui, show } = options;
  let picker: Picker | null = null;
  let gate: GatePanel | null = null;
  let pickFor: "road" | "player" = "road";
  let browsed = 0;
  let hovered = 0;
  let fateFighter = 0;
  let fateAt = 0;
  const setup: Setup = { fighters: [0, 1], kind: matchKind.singles, stip: 0 };
  let drawn = "";
  let clock = 0;
  let openedAt = -1;
  let gateSeen = false;
  const nameOf = (at: number): string => roster[at]?.name ?? "";
  const unlocked = (w: Wrestler): boolean =>
    w.fighter.tier !== "legend" || options.legends();
  const shared: Shared = {
    acc: 0,
    pace: 1,
    draw: (key, build) => {
      if (key === drawn) return;
      drawn = key;
      const made = build();
      ui.replaceChildren(...(made === null ? [] : [made]));
    },
    entranceEnds: 0,
    lessonAt: 0,
    mode: "off",
    presses: null,
    runId: null,
    screen: "opening",
    session: null,
    storeAt: 2,
  };
  const { draw } = shared;
  const banner = (text: string): void =>
    draw(`banner-${text}`, () => el("p", "banner", text));
  const runner = createRunner(options, shared);
  const atGate = (fighter: number, opened: number, started: number): void =>
    show?.set({
      bling: options.bling(fighter),
      fighter,
      hover: hovered,
      kind: "gate",
      opened,
      started,
    });
  const roadGate = (): void => {
    pickFor = "road";
    openGate();
  };
  const others = (count: number, avoid: number): number[] =>
    opponents(count, avoid, unlocked, options.random);
  const begin = async (cabinet: Cabinet): Promise<void> => {
    const started = await options.startRun(cabinet);
    shared.runId = started.runId;
    runner.start();
    shared.session = createSession({
      cabinet,
      onEarned: options.earned,
      seed: started.seed,
    });
    options.sfx("start");
  };
  const openGate = (): void => {
    if (shared.screen === "opening") options.music(null);
    shared.screen = "gate";
    picker = null;
    gate = createGatePanel({
      at: clock,
      onBack: () => {
        gate = null;
        shared.screen = pickFor === "road" ? "title" : "setup";
      },
      onHover: (symbol) => {
        hovered = symbol;
      },
      onPick: (symbol) => {
        options.sfx("power");
        gate = null;
        fateAt = clock;
        if (pickFor === "road")
          void begin("road").then(() => {
            shared.session?.choose(fateBase + symbol);
            fateFighter = shared.session?.road()?.fighter ?? 0;
            shared.screen = "fate";
          });
        else {
          fateFighter = fated(Math.floor(options.random() * 1_000_000), symbol);
          setup.fighters = [
            fateFighter,
            ...others((sizes[setup.kind]?.[0] ?? 2) - 1, fateFighter),
          ];
          shared.screen = "fate";
        }
      },
      wayIn: !gateSeen,
    });
    gateSeen = true;
  };
  const openPicker = (purpose: "road" | "player"): void => {
    pickFor = purpose;
    shared.screen = "pick";
    gate = null;
    picker = createPicker({
      bling: options.bling,
      onBack: () => {
        picker = null;
        if (purpose === "road") openGate();
        else shared.screen = "setup";
      },
      onBrowse: (index) => {
        browsed = index;
      },
      onFate: openGate,
      onPick: (index) => {
        options.sfx("pick");
        picker = null;
        if (pickFor === "road")
          void begin("road").then(() => shared.session?.choose(index));
        else
          setup.fighters = [
            index,
            ...others((sizes[setup.kind]?.[0] ?? 2) - 1, index),
          ];
        shared.screen = pickFor === "road" ? "run" : "setup";
      },
      start: pickFor === "road" ? browsed : setup.fighters[0],
      title: purpose === "road" ? words.road : words.exhibition,
      unlocked,
    });
  };
  return {
    frame(dt, time) {
      clock = time;
      shared.mode = "off";
      options.money(
        shared.session?.road() ?? null,
        time,
        shared.screen === "run" && shared.session?.live() === true,
      );
      if (shared.screen === "run" && shared.session !== null)
        runner.frame(shared.session, dt, time);
      else if (shared.screen === "entrance") {
        if (time >= shared.entranceEnds) shared.screen = "run";
        banner(nameOf(shared.session?.match()?.wrestlers[0]?.fighter ?? 0));
      } else if (shared.screen === "opening") {
        if (openedAt < 0) openedAt = time;
        openingAt(time - openedAt, draw, options);
        show?.set({ kind: "opening", started: openedAt });
        if (time - openedAt >= openingLength) openGate();
      } else if (shared.screen === "pick" && picker !== null) {
        const shown = picker;
        draw(`pick-${pickFor}`, () => shown.root);
        show?.set({
          bling: options.bling(browsed),
          fighter: browsed,
          kind: "select",
        });
      } else if (shared.screen === "gate" && gate !== null) {
        const shown = gate;
        draw("gate", () => shown.root);
        shown.frame(time);
        atGate(browsed, -1, shown.started());
      } else if (shared.screen === "fate") {
        banner(`${words.fate}: ${nameOf(fateFighter)}`);
        atGate(fateFighter, fateAt, fateAt);
        if (time - fateAt >= revealSeconds)
          shared.screen = pickFor === "road" ? "run" : "setup";
      } else if (shared.screen === "setup") {
        draw(
          `setup-${String(setup.kind)}-${String(setup.stip)}-${setup.fighters.join(",")}`,
          () =>
            setupCard(setup, {
              back: () => {
                shared.screen = "title";
              },
              change: () => openPicker("player"),
              fight: () => {
                void begin("exhibition").then(() => {
                  shared.session?.setup(setup.kind, setup.stip, setup.fighters);
                  shared.screen = "run";
                });
              },
              others,
            }),
        );
        show?.set({
          bling: options.bling(setup.fighters[0] ?? 0),
          fighter: setup.fighters[0] ?? 0,
          kind: "select",
        });
      } else if (shared.screen === "over")
        draw("over", () =>
          overCard(
            shared.session,
            () => {
              if (shared.session?.cabinet === "road") roadGate();
              else shared.screen = "setup";
            },
            () => {
              shared.screen = "title";
            },
          ),
        );
      else {
        draw("title", () =>
          titleCard({
            exhibition: () => {
              setup.fighters = [browsed, ...others(1, browsed)];
              shared.screen = "setup";
            },
            road: roadGate,
          }),
        );
        // The title stands in the town: the arena is kept for the big show.
        show?.set({ bling: 3, fighter: browsed, home: 2, kind: "town" });
      }
      show?.frame(dt * shared.pace, time, shared.acc);
      options.controls(shared.mode, shared.presses);
    },
    key(name) {
      if (answerByNumber(ui, name)) return;
      if (shared.screen === "opening") openGate();
      else if (
        shared.screen === "run" &&
        shared.mode !== "fight" &&
        name === "enter"
      )
        runner.explorer.use();
      else if (shared.screen === "run" && name === "back")
        runner.explorer.back();
      else if (shared.screen === "run" && name === "go") runner.explorer.go();
      else if (shared.screen === "pick") picker?.key(name);
      else if (shared.screen === "gate") gate?.key(name);
      else if (name === "enter" && shared.screen === "title") roadGate();
      else if (name === "enter" && shared.screen === "entrance")
        shared.entranceEnds = clock;
      else if (name === "enter" && shared.screen === "fate")
        fateAt = clock - revealSeconds;
    },
    press(button) {
      if (shared.screen === "opening") return openGate();
      if (shared.screen === "gate") return void gate?.skip();
      if (shared.screen === "run" && shared.mode === "walk") {
        if (button === 0) runner.explorer.use();
        else if (button === 1) runner.explorer.board();
        else runner.explorer.dance(clock);
        return;
      }
      if (shared.screen === "entrance") {
        shared.entranceEnds = clock;
        return;
      }
      if (shared.screen === "fate") {
        fateAt = clock - revealSeconds;
        return;
      }
      if (shared.session === null || !shared.session.live() || options.paused())
        return;
      runner.press(button);
    },
  };
}
