import { answerByNumber, overCard, titleCard } from "./app-cards.ts";
import { createExhibition, nameOf } from "./app-exhibition.ts";
import { openingAt, openingLength } from "./app-opening.ts";
import { createRunner, type AppOptions, type Shared } from "./app-live.ts";
import { fateBase, fated } from "./rules/fate.ts";
import { phase } from "./rules/road/types.ts";
import { createSession, type Cabinet } from "./session.ts";
import { el } from "./ui/dom.ts";
import { createGatePanel, type GatePanel } from "./ui/gate.ts";
import { words } from "./ui/words.ts";

// The game's screens and what moves between them: the wait for the player's first press, the opening's flight to the Fate Gate (where a
// Road begins), the menu, the select screen and fate's reveal, the exhibition's setup, the run (in `app-live.ts`), and the card after
// a run. It owns the run's session; the page (`main.ts`) joins it to the platform, the sound and the frame.

export type { AppOptions } from "./app-live.ts";

export interface App {
  key(name: string): void;
  press(button: number): void;
  frame(dt: number, time: number): void;
  // Where things stand, for what the page has round the picture.
  standing(): Standing;
}
export interface Standing {
  // Nobody has pressed anything yet: the card that says how to begin is up.
  readonly waiting: boolean;
  // Only the opening is on: the panels keep out of its way.
  readonly quiet: boolean;
  // A run is in progress; and Enter would start one.
  readonly running: boolean;
  readonly startable: boolean;
}

// How long fate's reveal plays: the gate swings open and the wrestler walks out of the light.
export const revealSeconds = 4.2;

export function createApp(options: AppOptions): App {
  const { ui, show } = options;
  let gate: GatePanel | null = null;
  let gateFor: "road" | "player" = "road";
  let hovered = 0;
  let fateFighter = 0;
  let fateAt = 0;
  let drawn = "";
  let clock = 0;
  let openedAt = -1;
  let gateSeen = false;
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
    screen: "waiting",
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
  // The Road's run, asked for as soon as the player is on the way to the gate and kept until fate has chosen. An exhibition takes its place.
  let coming: Promise<void> | null = null;
  const ready = (): Promise<void> => (coming ??= begin("road"));
  const roadGate = (): void => {
    void ready();
    gateFor = "road";
    openGate();
  };
  // The first press: the run is asked for, and the opening starts.
  const open = (): void => {
    void ready();
    shared.screen = "opening";
  };
  const exhibit = async (): Promise<void> => {
    await coming;
    coming = null;
    await begin("exhibition");
    const { fighters, kind, stip } = exhibition.setup;
    shared.session?.setup(kind, stip, fighters);
    shared.screen = "run";
  };
  const again = (): void => {
    if (shared.session?.cabinet === "road") roadGate();
    else shared.screen = "setup";
  };
  const openGate = (): void => {
    if (shared.screen === "opening") options.music(null);
    shared.screen = "gate";
    gate = createGatePanel({
      at: clock,
      onBack: () => {
        gate = null;
        shared.screen = gateFor === "road" ? "title" : "setup";
      },
      onHover: (symbol) => {
        hovered = symbol;
      },
      onPick: (symbol) => {
        options.sfx("power");
        if (gateFor === "road")
          void ready().then(() => {
            // (Asked twice while the platform was still giving out the run.)
            if (gate === null) return;
            gate = null;
            coming = null;
            fateAt = clock;
            shared.session?.choose(fateBase + symbol);
            fateFighter = shared.session?.road()?.fighter ?? 0;
            shared.screen = "fate";
          });
        else {
          gate = null;
          fateAt = clock;
          fateFighter = fated(Math.floor(options.random() * 1_000_000), symbol);
          exhibition.take(fateFighter);
          shared.screen = "fate";
        }
      },
      wayIn: !gateSeen,
    });
    gateSeen = true;
  };
  const exhibition = createExhibition(
    options,
    shared,
    () => {
      gateFor = "player";
      openGate();
    },
    () => void exhibit(),
  );
  return {
    frame(dt, time) {
      clock = time;
      shared.mode = "off";
      const road = shared.session?.road() ?? null;
      options.money(
        road?.phase === phase.select ? null : road,
        time,
        shared.screen === "run" && shared.session?.live() === true,
      );
      if (shared.screen === "run" && shared.session !== null)
        runner.frame(shared.session, dt, time);
      else if (shared.screen === "entrance") {
        if (time >= shared.entranceEnds) shared.screen = "run";
        banner(nameOf(shared.session?.match()?.wrestlers[0]?.fighter ?? 0));
      } else if (shared.screen === "waiting") {
        // Behind the card, the cave the opening is about to fly down.
        draw("waiting", () => null);
        show?.set({ kind: "opening", started: time });
      } else if (shared.screen === "opening") {
        if (openedAt < 0) openedAt = time;
        if (options.paused()) openedAt += dt;
        openingAt(time - openedAt, draw, options);
        show?.set({ kind: "opening", started: openedAt });
        if (time - openedAt >= openingLength) openGate();
      } else if (shared.screen === "gate" && gate !== null) {
        const shown = gate;
        draw("gate", () => shown.root);
        shown.frame(time);
        atGate(exhibition.browsed(), -1, shown.started());
      } else if (shared.screen === "fate") {
        banner(`${words.fate}: ${nameOf(fateFighter)}`);
        atGate(fateFighter, fateAt, fateAt);
        if (time - fateAt >= revealSeconds)
          shared.screen = gateFor === "road" ? "run" : "setup";
      } else if (shared.screen === "setup" || shared.screen === "pick")
        exhibition.frame();
      else if (shared.screen === "over")
        draw("over", () =>
          overCard(shared.session, again, () => {
            shared.screen = "title";
          }),
        );
      else {
        draw("title", () =>
          titleCard({
            exhibition: exhibition.open,
            road: roadGate,
          }),
        );
        // The title stands in the town: the arena is kept for the big show.
        show?.set({
          bling: 3,
          fighter: exhibition.browsed(),
          home: 2,
          kind: "town",
        });
      }
      show?.frame(dt * shared.pace, time, shared.acc);
      options.controls(shared.mode, shared.presses);
    },
    standing: () => ({
      quiet: shared.screen === "waiting" || shared.screen === "opening",
      running: shared.session !== null && !shared.session.ended(),
      startable: ["over", "title", "waiting"].includes(shared.screen),
      waiting: shared.screen === "waiting",
    }),
    key(name) {
      if (answerByNumber(ui, name)) return;
      if (shared.screen === "waiting") {
        if (name === "enter") open();
      } else if (shared.screen === "opening") openGate();
      else if (
        shared.screen === "run" &&
        shared.mode !== "fight" &&
        name === "enter"
      )
        runner.explorer.use();
      else if (shared.screen === "run" && name === "back")
        runner.explorer.back();
      else if (shared.screen === "run" && name === "go") runner.explorer.go();
      else if (shared.screen === "pick") exhibition.key(name);
      else if (shared.screen === "gate") gate?.key(name);
      else if (name === "enter" && shared.screen === "title") roadGate();
      else if (name === "enter" && shared.screen === "over") again();
      else if (name === "enter" && shared.screen === "entrance")
        shared.entranceEnds = clock;
      else if (name === "enter" && shared.screen === "fate")
        fateAt = clock - revealSeconds;
    },
    press(button) {
      if (shared.screen === "waiting") return open();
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
