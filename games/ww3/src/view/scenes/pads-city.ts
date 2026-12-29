import {
  CylinderGeometry,
  Group,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { clay, glow, metal } from "../clay.ts";
import {
  block,
  dome,
  door,
  light,
  part,
  post,
  sign,
  still,
  type Pad,
} from "./pads-kit.ts";

// The start pads in the built-up districts: the penthouse tower on Exchange Row (glass banded with light, a garden glowing on its roof),
// the Hype City stoop under its billboard, the Strip motel with its sign on a pole, the stairs down to the Cypherpunk Undercity under a
// glass canopy with steam rising from the grates, the Foundry's lofts in stacked shipping containers, and the Genesis Vault's bunker.

// (Its walls of glass are drawn with the shops': `shops.ts`.)
export function exchangeTower(): Pad {
  const group = new Group();
  group.add(
    door("#9fd8ff", 2.2, -0.55),
    sign("EXCHANGE TOWER", "#9fd8ff", 4.9, -0.45),
    light(1.6, "#9fe870", 0, 28.6, -4.2, 0.8),
  );
  for (const [y, hue] of [
    [4.3, "#9fd8ff"],
    [28.1, "#f2c74a"],
  ] as const) {
    const ring = part(
      new TorusGeometry(3.62, 0.09, 6, 48),
      glow(hue, 1.4),
      0,
      y,
      -4.2,
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
  }
  return still(group);
}

export function hypeStoop(): Pad {
  const group = new Group();
  group.add(
    block(6, 7, 4, "#6a3a2a", 0, 3.5, -2.6),
    door("#ff7ab0", 1.4, -0.58, 1.05),
    sign("HYPE STOOP", "#ff7ab0", 6.4, -0.55),
  );
  for (let step = 0; step < 3; step += 1)
    group.add(
      block(2.2, 0.35, 0.7, "#8a7a6a", 0, 0.18 + step * 0.35, 0.9 - step * 0.6),
    );
  for (const x of [-2, 2])
    group.add(
      part(
        new SphereGeometry(0.7, 16, 12),
        glow("#ffd27a", 0.6),
        x,
        3.4,
        -0.55,
      ),
    );
  const board = part(
    new PlaneGeometry(5.4, 2.2),
    glow("#ff7ab0", 1.1),
    0,
    8.6,
    -2.6,
  );
  group.add(
    board,
    post(0.1, 1.5, "#3a3440", -2, -2.6, 7.4),
    post(0.1, 1.5, "#3a3440", 2, -2.6, 7.4),
  );
  return {
    group,
    update(time) {
      board.visible = Math.sin(time * 2.4) > -0.8;
    },
  };
}

export function stripMotel(): Pad {
  const group = new Group();
  group.add(
    block(9, 3, 3.6, "#3a2a5a", 0, 1.5, -2.4),
    block(9.6, 0.4, 4.4, "#5a3a7a", 0, 3.1, -2.2),
    door("#ff7ab0", 1.3, -0.58),
    post(0.14, 7, "#3a3440", 5.6, 0.2),
  );
  for (const x of [-3, 3]) group.add(door("#c9b6ff", 1.1, -0.58).translateX(x));
  const neon = sign("STRIP MOTEL", "#ff7ab0", 7.4, 0.25);
  neon.position.x = 5.6;
  group.add(neon);
  return {
    group,
    update(time) {
      neon.visible = Math.floor(time * 2) % 7 !== 0;
    },
  };
}

export function undercityStairs(): Pad {
  const group = new Group();
  // The way down: a dark opening with glowing step edges, under a curved glass canopy.
  group.add(
    part(
      new PlaneGeometry(3.4, 5),
      clay("#05040a", { prints: 0 }),
      0,
      0.03,
      -2.6,
    ).rotateX(-Math.PI / 2),
    door("#3fb4e8", 3.4, -0.1),
    dome(2.6, 0.55, glow("#3fb4e8", 0.25), 0, 2.4, -2.6),
    sign("UNDERCITY STAIRS", "#3fb4e8", 4.6, -0.2),
  );
  for (let step = 0; step < 6; step += 1)
    group.add(
      part(
        new PlaneGeometry(3.2, 0.08),
        glow("#3fb4e8", 1.2 - step * 0.18),
        0,
        0.05,
        -0.6 - step * 0.75,
      ).rotateX(-Math.PI / 2),
    );
  // The roundel on its post.
  const roundel = part(
    new TorusGeometry(0.6, 0.12, 8, 28),
    glow("#ff4b6e", 1.4),
    -2.6,
    3.2,
    -0.3,
  );
  group.add(roundel, post(0.08, 2.6, "#3a3440", -2.6, -0.3));
  const steam = [0, 1, 2].map((at) => {
    const puff = part(
      new SphereGeometry(0.5, 10, 8),
      glow("#c9c4d8", 0.25),
      3 + at * 0.4,
      0.5,
      -1,
    );
    group.add(puff);
    return puff;
  });
  return {
    group,
    update(time) {
      steam.forEach((puff, at) => {
        const rise = (time * 0.6 + at / 3) % 1;
        puff.position.y = 0.3 + rise * 3.5;
        puff.scale.setScalar(0.5 + rise * 1.2);
      });
    },
  };
}

export function foundryLofts(): Pad {
  const group = new Group();
  const colours = ["#c8622a", "#2a8a8a", "#8a2a3a", "#4a6a9a", "#c8a02a"];
  let at = 0;
  for (let level = 0; level < 3; level += 1)
    for (const x of level === 2 ? [0] : [-1.6, 1.6]) {
      group.add(
        block(
          3.1,
          2.5,
          5.6,
          colours[at % colours.length] ?? "#c8622a",
          x,
          1.3 + level * 2.6,
          -3.2,
        ),
      );
      at += 1;
    }
  group.add(
    door("#ffb070", 1.3, -0.38),
    post(0.5, 11, "#3a3440", 4, -5),
    light(0.6, "#ff9a3a", 4, 11.2, -5, 2.4),
    sign("FOUNDRY LOFTS", "#ffb070", 8.4, -0.3),
  );
  return still(group);
}

export function vaultBunker(): Pad {
  const group = new Group();
  const hatch = part(
    new CylinderGeometry(1.5, 1.5, 0.35, 32),
    metal("#8a8a90"),
    0,
    1.6,
    0.1,
  );
  hatch.rotation.x = Math.PI / 2;
  const rim = part(
    new TorusGeometry(1.55, 0.14, 8, 40),
    glow("#f2c74a", 1.2),
    0,
    1.6,
    0.25,
  );
  group.add(
    dome(4.4, 0.62, clay("#4a5048", { prints: 0.16 }), 0, 0, -2.4),
    hatch,
    rim,
    sign("VAULT BUNKER", "#f2c74a", 4.2, -0.2),
  );
  const wheel = part(
    new TorusGeometry(0.6, 0.07, 6, 24),
    glow("#f2c74a", 1),
    0,
    1.6,
    0.32,
  );
  group.add(wheel);
  return {
    group,
    update(time) {
      wheel.rotation.z = Math.sin(time * 0.4) * 0.6;
    },
  };
}
