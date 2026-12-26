import { Box3, Group, Mesh, Vector3 } from "three";

import { type HeroId, heroIds } from "../../rules/constants.ts";
import { smooth } from "../body/profile.ts";
import { createBolts } from "../fx/bolts.ts";
import { createDial } from "../fx/dial.ts";
import { createMotes } from "../fx/motes.ts";
import { solidLight } from "../fx/solid-light.ts";
import { courses, leaving } from "../world/harp.ts";
import type { Scene } from "./films.ts";
import { films } from "./films.ts";
import { litAt, powered, putOn, worn, wovenAt } from "./jackets.ts";

// The weaving of the jackets, in light: the threads leave the harp one after another for Mama's hands, and leap from them to a jacket that is there a row at a time; it is copied
// into four that turn in the air; one by one they are cloth and gold; and each comes down on the one it was made for, with a ring of
// signs opening at their feet.
const threads = 12;
const first: HeroId = "kai";

export function createWeaving(jacket: (hero: HeroId) => Group | null): {
  readonly group: Group;
  update(scene: Scene | null): void;
} {
  const group = new Group();
  const light = solidLight("#ffc24a", "#ff8ad0", 0, 0.4);
  const made = heroIds.map((hero) => {
    const cloth = jacket(hero) ?? new Group();
    const holder = new Group();
    const woven = new Group();
    for (const part of cloth.children)
      if (part instanceof Mesh) woven.add(new Mesh(part.geometry, light));
    const box = new Box3().setFromObject(cloth);
    const middle = box.isEmpty()
      ? new Vector3(0, 1, 0)
      : box.getCenter(new Vector3());
    holder.add(cloth, woven);
    const ring = createDial(0.62, 11 + heroIds.indexOf(hero) * 7.3, [
      "#ffbf4a",
      "#ff8ad0",
    ]);
    const burst = createMotes({
      colours: ["#ffe2a0", "#ffb52e", "#ff9ad8"],
      count: 90,
      flow: "burst",
      high: 1.6,
      seed: 700 + heroIds.indexOf(hero),
      size: 0.06,
      wide: 1.1,
    });
    group.add(holder, ring.mesh, burst.points);
    return { box, burst, cloth, hero, holder, middle, ring, woven };
  });
  const lightning = createBolts(threads, { edge: "#ffc24a", wide: 0.006 });
  const strings = courses();
  const drawn = createBolts(strings.length, { edge: "#ff9ad0", wide: 0.007 });
  const dust = createMotes({
    colours: ["#ffe2a0", "#ffb52e", "#c9a0ff"],
    count: 120,
    flow: "rise",
    high: 1.5,
    seed: 6_001,
    size: 0.04,
    wide: 0.8,
  });
  dust.points.position.copy(wovenAt).setY(0.35);
  const table = createDial(0.75, 4.4, ["#ffbf4a", "#a57cff"]);
  table.mesh.position.copy(wovenAt).setY(0.45);
  group.add(lightning.mesh, drawn.mesh, dust.points, table.mesh);
  const to = new Vector3();
  const hang = new Vector3();
  return {
    group,
    update(scene) {
      group.visible = scene !== null;
      if (scene === null) return;
      const { since } = scene.film;
      const { time } = scene;
      const atLoom = since < worn;
      const row = smooth(0.4, 3.5, since);
      dust.show(atLoom ? 1 : 0);
      table.mesh.visible = atLoom;
      table.show(smooth(0, 0.8, since), 1.1);
      const grownFor = made.find(({ hero }) => hero === first);
      const low = grownFor?.box.min.y ?? 0.7;
      const high = grownFor?.box.max.y ?? 1.4;
      light.uniforms.grown.value =
        since < litAt ? low + (high - low) * 1.04 * row : 99;
      made.forEach(({ burst, cloth, hero, holder, middle, ring, woven }, k) => {
        const on = putOn(hero);
        const turned = k * (Math.PI / 2) + (since - litAt) * 0.9;
        const apart = smooth(litAt - 0.35, litAt + 0.7, since);
        const real = since > litAt + 0.75 + k * 0.28;
        holder.visible = since < on && (hero === first || since > litAt - 0.35);
        cloth.visible = real;
        woven.visible = !real || since < litAt + 1.0 + k * 0.28;
        if (atLoom) {
          hang
            .copy(wovenAt)
            .setY(1.28 + Math.sin(time * 1.6 + k) * 0.03)
            .add(
              to.set(
                Math.sin(turned) * 0.72 * apart,
                0,
                Math.cos(turned) * 0.42 * apart,
              ),
            );
          holder.rotation.y =
            Math.PI + time * 0.55 * (1 - apart * 0.5) + k * apart;
          holder.scale.setScalar(1 - 0.28 * apart);
        } else {
          // Over the head of the one it is for, then down about them.
          const place =
            films.jackets.cast?.(hero, scene)?.at ?? to.set(0, 0, 0);
          const down = smooth(on - 1.15, on, since);
          hang
            .copy(place)
            .setY(middle.y + (1 - down) * 0.95)
            .add(to.set(0, 0, (1 - down) * 0.62));
          holder.rotation.y = Math.PI + (1 - down) * 1.2;
          holder.scale.setScalar(1 + 0.02 * down);
        }
        // (It hangs by its middle.)
        const by = to
          .copy(middle)
          .multiplyScalar(holder.scale.x)
          .applyAxisAngle(up, holder.rotation.y);
        holder.position.copy(hang).sub(by);
        const after = since - on;
        const stood = Math.max(0, since - powered);
        const place = films.jackets.cast?.(hero, scene)?.at;
        ring.mesh.visible = after > -0.1 && !atLoom;
        burst.points.visible = !atLoom;
        if (place === undefined) return;
        ring.mesh.position.copy(place).setY(0.03);
        ring.mesh.rotation.z = time * 0.35;
        ring.show(
          smooth(-0.1, 0.7, after),
          0.55 +
            Math.exp(-Math.max(0, after) * 2) +
            Math.exp(-stood * 1.4) * (stood > 0 ? 1.2 : 0),
        );
        burst.points.position.copy(place).setY(0.9);
        const second = stood > 0;
        burst.show(
          after > 0 ? 1 : 0,
          Math.min(1, second ? stood / 1.9 : after / 1.4),
        );
      });
      // The threads: from each hand to a place on the row that is being woven.
      const mama = scene.characters.heerah;
      const hands = [mama.hand("L"), mama.hand("R")] as const;
      const strong = atLoom
        ? since < litAt
          ? 1
          : 1 - smooth(litAt, litAt + 1.4, since)
        : 0;
      strings.forEach((string, k) => {
        const left = leaving.after + k * leaving.each;
        drawn.set(
          k,
          string,
          hands[k % 2 === 0 ? 0 : 1],
          atLoom
            ? smooth(left - 0.2, left + 0.25, since) *
                (1 - smooth(left + 1, left + 1.7, since))
            : 0,
        );
      });
      for (let k = 0; k < threads; k += 1) {
        const from = hands[k % 2 === 0 ? 0 : 1];
        const angle = time * 2.3 + k * 1.9;
        to.set(
          wovenAt.x + Math.cos(angle) * 0.24,
          1.28 + (row - 0.5) * 0.62 + Math.sin(k * 5 + time) * 0.05,
          wovenAt.z + Math.sin(angle) * 0.16,
        );
        lightning.set(
          k,
          from,
          to,
          strong * (0.45 + 0.55 * Math.sin(time * 9 + k * 2.4) ** 2),
        );
      }
    },
  };
}
const up = new Vector3(0, 1, 0);
