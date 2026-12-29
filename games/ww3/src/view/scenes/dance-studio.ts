import {
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { court, frontAngle, fronts, frontSpan } from "../../world/town-map.ts";
import { clay, glow, metal } from "../clay.ts";
import { pick } from "../../world/pick.ts";
import { curvedWall, neonSign } from "./architecture.ts";
import { courtGroup } from "./fronts.ts";

// The Dance Studio, for real. On the Strip, a glass front you can see straight through: a light-up floor changing colour to the beat,
// a disco ball turning over it, and three dancers going at it. Inside, where the lessons happen: a sprung wooden floor with a light-up
// square in the middle, a mirror wall with a barre, speakers in the corners, coloured spots sweeping, the disco ball throwing its
// sparkles, and the sign over the mirror.

const beatColours = ["#ff7ab0", "#7ff0e0", "#f2c74a", "#c9b6ff", "#9fe870"];

// A grid of light-up tiles, `across` by `deep`, `size` metres each; their colours chase each other to the beat.
function floorTiles(
  across: number,
  deep: number,
  size: number,
): { mesh: InstancedMesh; update(time: number): void } {
  const mesh = new InstancedMesh(
    new RoundedBoxGeometry(size * 0.94, 0.06, size * 0.94, 2, 0.02),
    new MeshBasicMaterial({ color: "#ffffff" }),
    across * deep,
  );
  const place = new Matrix4();
  for (let at = 0; at < across * deep; at += 1) {
    const col = at % across;
    const row = Math.floor(at / across);
    place.makeTranslation(
      (col - (across - 1) / 2) * size,
      0.03,
      (row - (deep - 1) / 2) * size,
    );
    mesh.setMatrixAt(at, place);
  }
  const tint = new Color();
  return {
    mesh,
    update(time) {
      const beat = Math.floor(time * 2.2);
      for (let at = 0; at < across * deep; at += 1) {
        const col = at % across;
        const row = Math.floor(at / across);
        tint.set(
          pick(beatColours, (beat + col + row * 2) % beatColours.length),
        );
        tint.multiplyScalar((beat + col * row) % 3 === 0 ? 1 : 0.45);
        mesh.setColorAt(at, tint);
      }
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    },
  };
}

function discoBall(radius: number): Mesh {
  const ball = new Mesh(
    new IcosahedronGeometry(radius, 2),
    new MeshStandardMaterial({
      color: "#e8e8f0",
      flatShading: true,
      metalness: 1,
      roughness: 0.12,
    }),
  );
  return ball;
}

// The studio's front on its court: glass instead of a wall, the dance floor behind it.
export function studioFront(
  at: number,
  paint: Material,
): { group: Group; update(time: number): void } {
  const { group, place } = courtGroup(pick(fronts, at).court);
  const angle = frontAngle(at);
  const glass = new MeshBasicMaterial({
    color: "#ffb0d8",
    opacity: 0.09,
    side: DoubleSide,
    transparent: true,
  });
  group.add(curvedWall(angle, frontSpan, court.face, 6.4, glass));
  group.add(curvedWall(angle, frontSpan * 1.05, court.face + 5.5, 7, paint));
  const room = new Group();
  const tiles = floorTiles(6, 3, 1.1);
  room.add(tiles.mesh);
  const ball = discoBall(0.45);
  ball.position.set(0, 4.4, 0);
  const cord = new Mesh(
    new CylinderGeometry(0.02, 0.02, 1.6, 6),
    metal("#3a3f4a"),
  );
  cord.position.set(0, 5.4, 0);
  room.add(ball, cord);
  place(room, angle, court.face + 2.6, 0);
  // The beacon that says where the studio is from anywhere in town: a great mirror ball turning high over it, in a cone of pink light.
  const beacon = discoBall(1.6);
  place(beacon, angle, court.face + 2.6, 15);
  const beam = new Mesh(
    new ConeGeometry(4, 12, 24, 1, true),
    new MeshBasicMaterial({
      color: "#ff7ab0",
      opacity: 0.12,
      transparent: true,
      depthWrite: false,
    }),
  );
  place(beam, angle, court.face + 2.6, 8.4);
  return {
    group,
    update(time) {
      tiles.update(time);
      ball.rotation.y = time * 0.8;
      beacon.rotation.y = -time * 0.5;
    },
  };
}

// The room inside, standing on the origin: the player dances in the middle of the light-up square, facing the camera at +z.
export function createStudioRoom(): {
  group: Group;
  update(time: number): void;
} {
  const group = new Group();
  const floor = new Mesh(
    new PlaneGeometry(14, 11),
    clay("#a07a4a", { prints: 0.14 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const tiles = floorTiles(5, 5, 0.9);
  tiles.mesh.position.set(0, 0.002, -0.4);
  const mirror = new Mesh(
    new PlaneGeometry(13, 3.4),
    new MeshStandardMaterial({
      color: "#cfe0ff",
      metalness: 0.9,
      roughness: 0.08,
    }),
  );
  mirror.position.set(0, 1.9, -5.4);
  const back = new Mesh(
    new PlaneGeometry(14, 6),
    clay("#3a1f5a", { prints: 0.06 }),
  );
  back.position.set(0, 3, -5.5);
  const barre = new Mesh(new CapsuleGeometry(0.05, 12, 4, 8), metal("#d9c8a0"));
  barre.rotation.z = Math.PI / 2;
  barre.position.set(0, 1.1, -5.1);
  const sign = neonSign("DANCE STUDIO", "#ff7ab0", 5);
  sign.position.set(0, 4.3, -5.3);
  group.add(floor, tiles.mesh, back, mirror, barre, sign);
  for (const side of [-1, 1]) {
    const wall = new Mesh(
      new PlaneGeometry(11, 6),
      clay("#2a1f4a", { prints: 0.06 }),
    );
    wall.rotation.y = (-side * Math.PI) / 2;
    wall.position.set(side * 7, 3, 0);
    const stripe = new Mesh(
      new PlaneGeometry(11, 0.12),
      glow(side < 0 ? "#7ff0e0" : "#ff7ab0", 1.4),
    );
    stripe.rotation.y = wall.rotation.y;
    stripe.position.set(side * 6.98, 2.6, 0);
    const speaker = new Mesh(
      new RoundedBoxGeometry(1, 1.8, 0.9, 3, 0.15),
      clay("#18181c"),
    );
    speaker.position.set(side * 6, 0.9, -4.6);
    const cone = new Mesh(
      new CylinderGeometry(0.32, 0.32, 0.05, 20),
      glow("#c9b6ff", 0.6),
    );
    cone.rotation.x = Math.PI / 2;
    cone.position.set(side * 6, 1.2, -4.12);
    group.add(wall, stripe, speaker, cone);
  }
  const ball = discoBall(0.5);
  ball.position.set(0, 4.6, -0.6);
  group.add(ball);
  // Sparkles thrown round the walls by the ball, and three coloured spots sweeping the floor.
  const sparkles = new InstancedMesh(
    new SphereGeometry(0.05, 6, 4),
    glow("#ffffff", 2),
    60,
  );
  group.add(sparkles);
  const spots = beatColours.slice(0, 3).map((colour) => {
    const spot = new Mesh(
      new CylinderGeometry(0.9, 0.9, 0.02, 24),
      new MeshBasicMaterial({
        color: colour,
        opacity: 0.35,
        transparent: true,
      }),
    );
    spot.position.y = 0.04;
    group.add(spot);
    return spot;
  });
  const place = new Matrix4();
  return {
    group,
    update(time) {
      tiles.update(time);
      ball.rotation.y = time * 0.7;
      for (let at = 0; at < 60; at += 1) {
        const turn = at * 0.618 * Math.PI * 2 + time * 0.7;
        const height = 0.6 + ((at * 37) % 40) / 10;
        place.makeTranslation(
          Math.cos(turn) * 6.8,
          height,
          Math.sin(turn) * 5.2 - 0.4,
        );
        sparkles.setMatrixAt(at, place);
      }
      sparkles.instanceMatrix.needsUpdate = true;
      spots.forEach((spot, at) => {
        const turn = time * (0.6 + at * 0.2) + at * 2;
        spot.position.x = Math.cos(turn) * 3.4;
        spot.position.z = Math.sin(turn) * 2.6 - 0.4;
      });
    },
  };
}
