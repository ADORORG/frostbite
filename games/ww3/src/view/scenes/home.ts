import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
} from "three";

import { clay, glow, metal } from "../clay.ts";
import type { Tape } from "../vhs.ts";
import { roofStairs, takingsAt } from "../../world/street.ts";

// Home, by how far up the player has moved: a mattress on the floor of the gym's back room; a studio flat; a brick loft with big windows;
// a penthouse over the city lights; a base on the moon with the Earth in the window. Every one has a TV playing TAPE-369, and it gets
// bigger with every move.

export interface Home {
  readonly group: Group;
  set(tier: number): void;
}

interface Room {
  readonly floor: string;
  readonly wall: string;
  readonly window: string | null;
  readonly tv: number;
}

const rooms: readonly Room[] = [
  { floor: "#4a4a50", tv: 0.55, wall: "#5a5a60", window: null },
  { floor: "#8a5a3a", tv: 0.9, wall: "#c9b89a", window: "#1a1a3a" },
  { floor: "#6a4a3a", tv: 1.4, wall: "#8a3a2a", window: "#2a2a5a" },
  { floor: "#efe3c8", tv: 2.2, wall: "#2a2a3a", window: "#0d0a2a" },
  { floor: "#3a3f4a", tv: 2.8, wall: "#1a1a2a", window: "#02020a" },
];

function furnish(room: Group, tier: number, tape: Tape | undefined): void {
  const look = rooms[tier] ?? rooms[0];
  if (look === undefined) return;
  const floor = new Mesh(
    new PlaneGeometry(14, 10),
    clay(look.floor, { prints: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);
  const back = new Mesh(
    new PlaneGeometry(14, 6),
    clay(look.wall, { prints: 0.06 }),
  );
  back.position.set(0, 3, -4);
  room.add(back);
  if (look.window !== null) {
    const pane = new Mesh(
      new PlaneGeometry(tier >= 3 ? 9 : 3.2, tier >= 3 ? 4 : 2),
      new MeshBasicMaterial({ color: look.window, fog: false }),
    );
    pane.position.set(tier >= 3 ? 0 : 3.4, 3, -3.98);
    room.add(pane);
    for (let light = 0; light < (tier + 1) * 8; light += 1) {
      const dot = new Mesh(
        new PlaneGeometry(0.06, 0.1),
        glow(light % 3 === 0 ? "#ffd27a" : "#9fd8ff", 2),
      );
      dot.position.set(
        (tier >= 3 ? -4.2 : 2) + ((light * 0.37) % (tier >= 3 ? 8.4 : 2.8)),
        2.2 + ((light * 0.53) % 1.6),
        -3.97,
      );
      room.add(dot);
    }
  }
  if (tier === 4) {
    const earth = new Mesh(
      new SphereGeometry(0.9, 24, 16),
      glow("#3f8fe0", 1.2),
    );
    earth.position.set(2.6, 4, -3.9);
    room.add(earth);
  }
  // The bed (a mattress at first), the couch from the second home up, and the TV on the wall or a crate.
  const bed = new Mesh(
    new BoxGeometry(2, tier === 0 ? 0.22 : 0.5, 1.4),
    clay(tier === 0 ? "#c9c2b0" : "#3a1f5a", { prints: 0.05 }),
  );
  bed.position.set(-4, tier === 0 ? 0.11 : 0.25, -2.2);
  room.add(bed);
  if (tier >= 1) {
    const couch = new Mesh(
      new BoxGeometry(2.6, 0.5, 0.9),
      clay(tier >= 3 ? "#efe3c8" : "#7a3a2a", { prints: 0.05 }),
    );
    couch.position.set(0.6, 0.25, 1.4);
    room.add(couch);
    const backrest = new Mesh(new BoxGeometry(2.6, 0.6, 0.25), couch.material);
    backrest.position.set(0.6, 0.6, 1.8);
    room.add(backrest);
  }
  // The takings: a merch rack of shirts and a safe with gold glowing at its door (`fame.ts`).
  const safe = new Mesh(new BoxGeometry(0.8, 0.9, 0.7), metal("#3a3f4a"));
  safe.position.set(takingsAt[0], 0.45, takingsAt[1] - 0.9);
  const gold = new Mesh(new BoxGeometry(0.5, 0.08, 0.02), glow("#f2c74a", 1.6));
  gold.position.set(takingsAt[0], 0.6, takingsAt[1] - 0.54);
  const rack = new Mesh(new BoxGeometry(1.2, 0.05, 0.05), metal("#c8ccd4"));
  rack.position.set(takingsAt[0] - 1.1, 1.5, takingsAt[1] - 1.1);
  room.add(safe, gold, rack);
  for (let shirt = 0; shirt < 4; shirt += 1) {
    const tee = new Mesh(
      new BoxGeometry(0.24, 0.5, 0.05),
      clay(["#e0464a", "#f2c74a", "#3fb4e8", "#7a5af5"][shirt] ?? "#fff"),
    );
    tee.position.set(
      takingsAt[0] - 1.55 + shirt * 0.3,
      1.2,
      takingsAt[1] - 1.1,
    );
    room.add(tee);
  }
  if (tier >= 3) {
    // Up to the roof: a flight of lit steps along the side wall to a glowing hatch.
    for (let step = 0; step < 9; step += 1) {
      const tread = new Mesh(
        new BoxGeometry(0.9, 0.1, 0.32),
        step % 2 === 0 ? metal("#e8eaee") : glow("#7ff0e0", 0.7),
      );
      tread.position.set(
        roofStairs[0] + 0.7,
        0.17 + step * 0.33,
        roofStairs[1] + 0.4 - step * 0.3,
      );
      room.add(tread);
    }
    const hatch = new Mesh(new BoxGeometry(1, 0.08, 0.8), glow("#7ff0e0", 1.6));
    hatch.position.set(roofStairs[0] + 0.7, 3.35, roofStairs[1] - 2.5);
    room.add(hatch);
    const chandelier = new Mesh(
      new CylinderGeometry(0.5, 0.2, 0.4, 12),
      metal("#f2c74a"),
    );
    chandelier.position.set(0, 5.2, -1);
    room.add(chandelier);
  }
  const size = look.tv;
  const set = new Mesh(
    new BoxGeometry(size * 1.4, size * 1.05, tier === 0 ? 0.5 : 0.12),
    metal("#18181c"),
  );
  const tvY = tier === 0 ? 0.6 + size * 0.5 : 1.8 + size * 0.2;
  set.position.set(-0.2, tvY, -3.9 + (tier === 0 ? 0.3 : 0));
  room.add(set);
  const screen = new Mesh(
    new PlaneGeometry(size * 1.26, size * 0.92),
    new MeshBasicMaterial({
      color: "#ffffff",
      fog: false,
      map: tape?.texture ?? null,
    }),
  );
  screen.position.set(-0.2, tvY, set.position.z + (tier === 0 ? 0.26 : 0.07));
  room.add(screen);
  if (tier === 0) {
    const crate = new Mesh(
      new BoxGeometry(0.9, 0.6, 0.6),
      clay("#8a6a3a", { prints: 0.1 }),
    );
    crate.position.set(-0.2, 0.3, -3.6);
    room.add(crate);
  }
}

export function createHome(tapes: readonly Tape[]): Home {
  const group = new Group();
  let room = new Group();
  let shown = -1;
  group.add(room);
  return {
    group,
    set(tier) {
      if (tier === shown) return;
      shown = tier;
      room.traverse((object) => {
        if (object instanceof Mesh) object.geometry.dispose();
      });
      room.removeFromParent();
      room = new Group();
      furnish(room, Math.max(0, Math.min(4, tier)), tapes[0]);
      group.add(room);
    },
  };
}
