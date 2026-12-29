import { rocketsMost, ticksPerSecond } from "../rules/constants.ts";
import { fuelFull } from "../rules/on-road.ts";
import { inMoment } from "../rules/moments.ts";
import { roadLong, zoneAt } from "../rules/road.ts";
import type { PlayState } from "../rules/types.ts";
import { driveWords, weatherWords } from "../script/second.ts";
import { veilOf } from "../view/lair/cinema.ts";
import { element } from "./elements.ts";

// The dials of the second quest: at the wheel, the diesel in the tank, how fast the kart goes, how far it is to the Lair and what the
// weather is doing to the road; at the top of the Lair, how long the rocket has left; and the dark (or the white) that falls over the
// picture between one place and the next.
export function createGauges(): (state: PlayState) => void {
  const drive = element("drive", "div");
  const fuel = element("drive-fuel", "span");
  const speed = element("drive-speed", "strong");
  const far = element("drive-far", "span");
  const weather = element("drive-weather", "p");
  const launch = element("launch", "p");
  const veil = element("veil", "p");
  const shown = new Map<HTMLElement, string>();
  const write = (into: HTMLElement, text: string): void => {
    if (shown.get(into) === text) return;
    shown.set(into, text);
    into.textContent = text;
  };
  let veiled = "";
  return (state) => {
    const { chase, lair } = state;
    const driving = state.phase === "chase" && chase !== null;
    drive.hidden = !driving || inMoment(state);
    if (driving) {
      const percent = Math.round((chase.fuel * 100) / fuelFull);
      fuel.style.inlineSize = `${String(percent)}%`;
      drive.classList.toggle("low", percent < 26);
      drive.classList.toggle("boost", chase.boost > 0);
      write(speed, String(Math.round(chase.speed / 9)));
      write(
        far,
        `${String(Math.round((roadLong - chase.s) / 1_000))} ${driveWords.metres}`,
      );
      const kind = chase.course.weathers[zoneAt(chase.s)] ?? "dry";
      drive.dataset.weather = kind;
      write(
        weather,
        chase.fuel === 0
          ? driveWords.dry
          : kind === "dry" || kind === "clear"
            ? weatherWords[kind]
            : driveWords[kind],
      );
    }
    const top =
      state.phase === "lair" &&
      lair !== null &&
      lair.stage === 3 &&
      !lair.spilled &&
      !inMoment(state);
    launch.hidden = !top;
    if (top) {
      const left = Math.max(
        0,
        Math.ceil((lair.launchAt - state.world) / ticksPerSecond),
      );
      write(
        launch,
        `${driveWords.launch} ${String(Math.trunc(left / 60))}:${String(left % 60).padStart(2, "0")}`,
      );
      launch.classList.toggle("soon", left < 30);
      launch.dataset.left = String(rocketsMost - lair.rockets);
    }
    const { dark, white } = veilOf(state);
    const over = Math.round(Math.max(dark, white) * 50) / 50;
    const now = `${String(over)}${white > dark ? "w" : ""}`;
    if (now === veiled) return;
    veiled = now;
    veil.hidden = over === 0;
    veil.style.opacity = String(over);
    veil.classList.toggle("white", white > dark);
  };
}
