import { hiddenOnPhones } from "./phone-names.ts";
import { createApp, type App } from "../../src/app.ts";
import type { EffectName } from "../../src/audio.ts";
import { noStick } from "../../src/rules/constants.ts";
import type { RoadState } from "../../src/rules/road/types.ts";
import type { Session } from "../../src/session.ts";
import { createHud } from "../../src/ui/hud.ts";
import { mapScale, mapSize } from "../../src/ui/minimap.ts";
import { practiceWords, questPractice } from "../../src/ui/practice-words.ts";
import { townWords } from "../../src/ui/town-words.ts";
import { doorAt } from "../../src/world/town-map.ts";
import type { Picture } from "../../src/view/scene3.ts";

// The app in jsdom with everything around it faked: the platform starts a run on a fixed seed and keeps what is finished, the hands
// hold the stick wherever the test says, and the sound and music only write down what they were asked to play.

export interface Driven {
  readonly app: App;
  readonly ui: HTMLElement;
  readonly sounds: EffectName[];
  readonly music: (number | null)[];
  readonly finished: Session[];
  readonly roads: (RoadState | null)[];
  // The Road as it stood at the last frame.
  road: RoadState | null;
  stick: number;
  // Turns of the camera to come, one for each frame it is asked for.
  readonly turned: (readonly [number, number])[];
  paused: boolean;
  mode: string;
  time: number;
  // Moves the app on by `frames` frames of `dt` seconds.
  run(frames: number, dt?: number): void;
  buttons(): HTMLButtonElement[];
  click(label: string | RegExp): boolean;
  // From the opening to the title: a key skips the flight to the Fate Gate, and Back at the gate goes to the title.
  title(): void;
  // Holds the stick one way a frame at a time until `until` is true (then lets go); false if `frames` ran out first.
  hold(stick: number, until: () => boolean, frames?: number): boolean;
  // The use button's words while it can be used, else "".
  prompt(): string;
  // Clicks the use button if it can be used.
  use(): boolean;
}

export function driveApp(
  show: Picture | null,
  seed = 7,
  legends = false,
): Driven {
  const ui = document.createElement("div");
  document.body.replaceChildren(ui);
  const hud = createHud();
  document.body.append(hud.root);
  let rolls = 0;
  const driven: Driven = {
    app: createApp({
      bling: (fighter) => fighter % 6,
      controls: (mode) => {
        driven.mode = mode;
      },
      earned: () => undefined,
      face: () => undefined,
      finishRun: (session) => {
        driven.finished.push(session);
        return Promise.resolve();
      },
      hands: {
        lookOn: () => undefined,
        pad: () => undefined,
        poll: () => undefined,
        says: () => undefined,
        stick: () => driven.stick,
        turned: () => driven.turned.splice(0, 1)[0] ?? [0, 0],
      },
      hud,
      legends: () => legends,
      money: (road) => {
        driven.road = road;
        if (driven.roads.length < 4_000) driven.roads.push(road);
      },
      music: (fighter) => driven.music.push(fighter),
      paused: () => driven.paused,
      random: () => {
        rolls += 1;
        return (((rolls * 0.618_033_988_7) % 1) + seed / 1_000) % 1;
      },
      sfx: (name) => {
        if (driven.sounds.length < 4_000) driven.sounds.push(name);
      },
      show,
      startRun: () => Promise.resolve({ runId: "run-1", seed }),
      ui,
    }),
    buttons: () => [...ui.querySelectorAll("button")],
    click(label) {
      const found = driven
        .buttons()
        .find((button) =>
          typeof label === "string"
            ? button.textContent === label
            : label.test(button.textContent ?? ""),
        );
      found?.click();
      return found !== undefined;
    },
    finished: [],
    hold(stick, until, frames = 400) {
      for (let frame = 0; frame < frames; frame += 1) {
        if (until()) {
          driven.stick = noStick;
          return true;
        }
        driven.stick = stick;
        driven.run(1);
      }
      driven.stick = noStick;
      return until();
    },
    mode: "off",
    music: [],
    paused: false,
    road: null,
    prompt() {
      const use = ui.querySelector<HTMLButtonElement>(".explore .use");
      return use === null || use.hidden || use.disabled
        ? ""
        : (use.textContent ?? "");
    },
    roads: [],
    run(frames, dt = 1 / 5) {
      for (let frame = 0; frame < frames; frame += 1) {
        driven.time += dt;
        driven.app.frame(dt, driven.time);
      }
      const lost = hiddenOnPhones(ui);
      if (lost !== null) throw new Error(`Hidden on a phone: ${lost}`);
    },
    sounds: [],
    stick: noStick,
    time: 0,
    turned: [],
    title() {
      driven.run(1);
      driven.app.key("enter");
      driven.run(1);
      driven.app.key("back");
      driven.run(1);
    },
    ui,
    use() {
      const ready = driven.prompt() !== "";
      if (ready) ui.querySelector<HTMLButtonElement>(".explore .use")?.click();
      return ready;
    },
  };
  // Past the card that says how to begin.
  driven.app.key("enter");
  return driven;
}

export const flush = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 0));

// On a walking screen of the Road: lets go of the stick, closes a store's counter if one is open, walks (as the hint does) to the
// next gym or the shuttle, and goes in.
export function walkOn(driven: Driven): void {
  driven.stick = noStick;
  if (driven.click(townWords.done)) return;
  // A practice card at the door: the choice the quest names (or the week's training, or not now).
  if (driven.ui.querySelector(".practice-card") !== null) {
    const quest = driven.ui.querySelector(".next-quest")?.textContent ?? "";
    const wanted = (
      [
        [questPractice.runway, practiceWords.runway],
        [questPractice.danceClass, practiceWords.danceClass],
        [questPractice.battle, practiceWords.battle],
        [questPractice.game, practiceWords.game],
      ] as const
    ).find(([named]) => quest.includes(named))?.[1];
    for (const label of [wanted, practiceWords.train, practiceWords.back])
      if (label !== undefined && driven.click(new RegExp(`^${label}`))) break;
    driven.run(1);
    return;
  }
  const map = driven.ui.querySelector<HTMLElement>(".explore .minimap");
  if (map === null) return;
  const [x = 0, z = 0] = (map.dataset["at"] ?? "0,0").split(",").map(Number);
  const where = map.dataset["where"];
  // Indoors: home to bed (past the TV), or back out of a store or the station.
  if (where === "home") {
    driven.hold(2, () => driven.prompt() === townWords.tv, 30);
    driven.hold(4, () => driven.prompt() === townWords.sleep, 30);
  } else if (where !== "town") driven.hold(6, () => driven.prompt() !== "", 60);
  else {
    // In town: tap the glowing quest's door on the small map (however far off it is), and walk there.
    const quest = Number((map.dataset["lit"] ?? "0").split(",")[0]);
    const [dx, dz] = doorAt(quest);
    map.dispatchEvent(
      new MouseEvent("click", {
        clientX: mapSize / 2 + (dx - x) * mapScale,
        clientY: mapSize / 2 + (dz - z) * mapScale,
      }),
    );
    driven.hold(noStick, () => {
      const [nx = 0, nz = 0] = (map.dataset["at"] ?? "0,0")
        .split(",")
        .map(Number);
      return Math.hypot(nx - dx, nz - dz) < 1.6 && driven.prompt() !== "";
    });
  }
  driven.use();
  driven.run(1);
}
