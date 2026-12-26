import { Color, type Group, type PerspectiveCamera, Vector3 } from "three";

import type { OutfitId } from "../beast/outfit.ts";
import { ease } from "../beast/stance.ts";
import { createRunner, type Runner } from "../cast/runner.ts";
import type { DragonId } from "../dragons/catalog.ts";
import type { Glows } from "../fx/glow.ts";
import { sitFloor } from "../hero.ts";
import { atEase, createIdling, type Idling } from "../idling.ts";
import type { Lamp } from "../lights.ts";
import type { Burnt } from "../opening/burnt.ts";
import type { CastModel } from "../opening/opening.ts";
import { buildLobbySet, ringRadius } from "./set.ts";

// The carousel: the dragons sit round the dais facing out, each playing the official idles in its own order, and the ring turns to bring
// the chosen one to the front, dressed in the chosen outfit. Once chosen it gets up, turns round, runs for the portal in the middle and
// leaps in, and the portal floods the screen with light.
export interface LobbyChoice {
  readonly dragon: DragonId;
  readonly outfit: OutfitId;
}

export interface Lobby {
  readonly group: Group;
  readonly focus: Vector3;
  // Shows the carousel at `t` seconds with `choice` at the front; `chosen` is seconds since the player chose (null before). Returns the
  // glows written (from glow 0), the lens, and how bright the light from the portal is (0 to 1).
  frame(
    t: number,
    dt: number,
    camera: PerspectiveCamera,
    choice: LobbyChoice,
    chosen: number | null,
    glows: Glows,
    lamps: Lamp[],
  ): { readonly glows: number; readonly lens: number; readonly light: number };
  dispose(): void;
}

// How long from choosing until the chosen dragon is through the portal and the light fills the screen.
export const throughAt = 1.6;

// Far from the Depths and the opening, so none of them meet in a picture.
const base = new Vector3(800, 0, 0);
const castScale = 1.5;
const tau = Math.PI * 2;
const wrap = (angle: number): number =>
  ((((angle + Math.PI) % tau) + tau) % tau) - Math.PI;
const emberColour = new Color("#ff9a3c");
const flameColour = new Color("#f2701c");
const spot = new Vector3();
const out = new Vector3();

interface Seat {
  runner: Runner;
  dress: OutfitId;
  readonly idling: Idling;
}

// The top of the dais the dragons sit on.
const daisTop = 0.12;

export function createLobby(
  models: readonly CastModel[],
  burnt: Burnt,
  detail: number,
): Lobby {
  const set = buildLobbySet(burnt);
  set.group.position.copy(base);
  const seats: Seat[] = models.map((entry, i) => {
    const runner = createRunner(
      entry.model,
      entry.dragon.id,
      detail,
      castScale,
    );
    set.group.add(runner.rig.root);
    // Each starts its idles at its own point, so the ring never moves as one.
    const idling = createIdling(atEase);
    for (let k = 0; k < 20 + i * 13; k += 1) idling.update(0.1, true);
    return { dress: "bare", idling, runner };
  });
  const count = Math.max(1, seats.length);
  const portalLamp = {
    at: set.portalAt.clone().add(base),
    colour: new Color("#ff9a4a"),
    flicker: 0.8,
    power: 5,
    reach: 8,
  };
  const keyLamp = {
    at: new Vector3(0, 3.2, ringRadius + 2).add(base),
    colour: new Color("#ffe2c0"),
    flicker: 0,
    power: 14,
    reach: 9,
  };
  const focus = new Vector3();
  let turned = Number.NaN;
  // Dresses the dragon at the front in the chosen outfit, and the one that was there before back in nothing.
  const dress = (seat: Seat, outfit: OutfitId): void => {
    if (seat.dress === outfit) return;
    const model = models.find((entry) => entry.dragon.id === seat.runner.id);
    if (model === undefined) return;
    set.group.remove(seat.runner.rig.root);
    seat.runner.dispose();
    seat.runner = createRunner(
      model.model,
      model.dragon.id,
      detail,
      castScale,
      outfit,
    );
    seat.dress = outfit;
    set.group.add(seat.runner.rig.root);
  };
  return {
    dispose() {
      for (const seat of seats) seat.runner.dispose();
      set.dispose();
    },
    focus,
    frame(t, dt, camera, choice, chosen, glows, lamps) {
      const front = Math.max(
        0,
        seats.findIndex((seat) => seat.runner.id === choice.dragon),
      );
      // The ring turns the short way round to bring the chosen dragon to the front.
      const want = (-front * tau) / count;
      turned = Number.isNaN(turned)
        ? want
        : turned + wrap(want - turned) * Math.min(1, dt * 6);
      seats.forEach((seat, i) => {
        dress(seat, i === front ? choice.outfit : "bare");
        const a = (i * tau) / count + turned;
        out.set(Math.sin(a), 0, Math.cos(a));
        const at = spot.copy(out).multiplyScalar(ringRadius);
        at.y = daisTop + sitFloor * castScale;
        const held = chosen !== null && i === front;
        const sat = seat.idling.update(held ? 0 : dt, true);
        if (i !== front || chosen === null) {
          seat.runner.rig.root.visible = true;
          seat.runner.rig.root.scale.setScalar(castScale);
          seat.runner.step(at, a, dt, t, sat === null ? {} : { idle: sat });
          return;
        }
        // Chosen: up on its feet, round to face the portal, a run at it, and a leap into the light.
        const turn = ease(chosen / 0.45);
        const run = ease((chosen - 0.45) / 0.6);
        const leap = Math.max(0, Math.min(1, (chosen - 1.05) / 0.5));
        const r = ringRadius - (ringRadius - 1.2) * run - 1.2 * leap;
        at.copy(out).multiplyScalar(r);
        at.y =
          (r > ringRadius - 0.6 ? daisTop : 0) +
          sitFloor * castScale * (1 - turn) +
          1.05 * Math.sin(leap * Math.PI * 0.6);
        seat.runner.rig.root.visible = leap < 1;
        const rising = 1 - ease(chosen / 0.3);
        seat.runner.step(at, a + Math.PI * turn, dt, t, {
          ...(sat === null
            ? {}
            : { idle: { ...sat, weight: sat.weight * rising } }),
          fly: leap > 0 ? 1 : 0,
          ...(leap > 0 ? { hop: 0.35 + leap * 0.4 } : {}),
        });
        seat.runner.rig.root.scale.setScalar(
          castScale * (1 - ease((leap - 0.6) / 0.4)),
        );
      });
      // The camera, outside the ring, looking past the front dragon to the portal; it leans in a little as the chosen one runs.
      const k = chosen === null ? 0 : ease(chosen / throughAt);
      // Off to the side, so the chosen dragon stands clear of the card on the right of the screen; on a phone held upright the card is
      // along the bottom, so it looks low instead, and closer, and the dragon stands large above it.
      const upright = camera.aspect < 0.8;
      const side = upright ? 0 : 0.95 * (1 - k);
      const low = upright ? 1 - k : 0;
      camera.position
        .set(
          side + (upright ? 0.16 : 0.3) * Math.sin(t * 0.3),
          1.25 - k * 0.15 + low * 0.25,
          ringRadius + 3 - k * 0.8,
        )
        .add(base);
      camera.lookAt(
        spot
          .set(
            side * 0.8,
            0.7 + k * 0.4 - low * 1.05,
            ringRadius - 0.9 - k * 1.8 + low * 0.9,
          )
          .add(base),
      );
      focus.set(0, 0, ringRadius).add(base);
      // The fires, each leaping and guttering in its own time, and embers winding up round the portal.
      let written = 0;
      set.flames.forEach((flame, i) => {
        const leap =
          0.8 +
          0.18 * Math.sin(t * 5.1 + i * 1.9) +
          0.12 * Math.sin(t * 9.7 + i);
        const size = flame.size * leap;
        glows.set(
          written,
          spot
            .copy(flame.at)
            .setY(flame.at.y + size * 0.44)
            .add(base),
          size,
          flameColour,
          0.5,
          1,
        );
        written += 1;
      });
      for (let m = 0; m < 26; m += 1) {
        const rise = (t * 0.16 + m * 0.137) % 1;
        const a = (m / 26) * tau + t * 0.25 + rise;
        spot.set(
          Math.cos(a) * (1.1 + rise * 0.7),
          0.2 + rise * 2.9,
          Math.sin(a) * (1.1 + rise * 0.7),
        );
        const glint = 0.6 + 0.4 * Math.sin(t * 6 + m * 2.3);
        glows.set(
          written,
          spot.add(base),
          0.035 + 0.02 * glint,
          emberColour,
          1.1 * glint * (1 - rise),
          0,
        );
        written += 1;
      }
      const light =
        chosen === null ? 0 : ease((chosen - 1.15) / (throughAt - 1.15));
      set.portal.time.value = t;
      set.portal.flare.value = light;
      set.burn(t);
      burnt.clock.value = t;
      burnt.heat.value = 0.7;
      portalLamp.power = 5 + light * 10;
      lamps.push(portalLamp, keyLamp);
      return { glows: written, lens: upright ? 24 : 42, light };
    },
    group: set.group,
  };
}
