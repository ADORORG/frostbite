import { Group, type Material, Quaternion, Vector3 } from "three";

import { createRubble, type Piece, type Walker } from "../fx/rubble.ts";
import { glowing, painted, type Tone } from "../palette.ts";
import { keepOut } from "./loose.ts";
import { modelled } from "./modelled.ts";
import { antics, type Antic } from "./toy-antics.ts";

// The toys of the children's chest (modelled in Blender, `art/things/toys.py`). When the lid goes up they leap out one after another, bounce,
// tumble, right themselves with a hop, and each does what it does: the robot marches, the top spins until it falls over, the engine and the
// duck roll round, the bear rocks, the long-necked beast nods. Then they lie about to be kicked, until the lid is shut and they leap back in.
export interface Toys {
  readonly group: Group;
  // Answers what was heard: whether one leapt, and how hard any landed (0 to 1).
  update(
    open: boolean,
    walkers: readonly Walker[],
    time: number,
    dt: number,
  ): { readonly hard: number; readonly leapt: boolean };
}

interface Toy {
  readonly antic: Antic;
  // From its middle down to what it stands on.
  readonly foot: number;
  readonly model: string;
  // How it leaves the chest: across, up and out, in metres a second.
  readonly thrown: readonly [number, number, number];
}

const toys: readonly Toy[] = [
  {
    antic: "rock",
    foot: 0.138,
    model: "toy-bear",
    thrown: [0.25, 4.9, 1.75],
  },
  {
    antic: "spin",
    foot: 0.112,
    model: "toy-top",
    thrown: [-1.1, 4.4, 2.1],
  },
  {
    antic: "march",
    foot: 0.137,
    model: "toy-robot",
    thrown: [-0.45, 5.2, 2.5],
  },
  {
    antic: "roll",
    foot: 0.111,
    model: "toy-duck",
    thrown: [1.05, 4.6, 1.6],
  },
  {
    antic: "nod",
    foot: 0.124,
    model: "toy-longneck",
    thrown: [-1.7, 4.8, 1.45],
  },
  {
    antic: "roll",
    foot: 0.092,
    model: "toy-engine",
    thrown: [0.6, 5.1, 2.7],
  },
];

// The chest, in metres: its middle, and how far out its front is.
export const chest = { front: 7.9, x: -7.5, z: 7.6 } as const;
const inside = 0.32;
const apart = 0.17;
const pull = 9.8;
const lies = -50;
const upright = new Vector3(0, 1, 0);

type Stage = "home" | "in" | "loose" | "out" | "play";
interface Life {
  at: number;
  readonly from: Vector3;
  played: boolean;
  stage: Stage;
  readonly way: Vector3;
  yaw: number;
}

export function buildToys(tone: Tone): Toys {
  const made = (stuff: "brass" | "lacquer" | "linen" | "metal"): Material =>
    painted(tone, { color: "#ffffff", stuff, vertexColors: true });
  const [lacquer, linen] = [made("lacquer"), made("linen")];
  const stuffs = {
    brass: made("brass"),
    cloth: linen,
    cord: linen,
    felt: linen,
    glow: glowing("#ffc75a", 1.1),
    lacquer,
    steel: made("metal"),
    tin: lacquer,
    wood: lacquer,
  };
  const group = new Group();
  group.name = "toys";
  const rubble = createRubble(
    toys.map(({ foot }, k) => ({
      roll: 0.3,
      size: foot * 2,
      square: true,
      x: chest.x + k,
      y: lies,
      z: chest.z,
    })),
    { floor: () => 0, keep: keepOut },
    11,
  );
  const lives = toys.map((toy, k): Life & { toy: Toy; body: Group } => {
    const body = modelled(toy.model, stuffs, lacquer);
    body.visible = false;
    group.add(body);
    return {
      at: k * apart,
      body,
      from: new Vector3(),
      played: false,
      stage: "in",
      toy,
      way: new Vector3(),
      yaw: 0,
    };
  });
  let wasOpen = false;
  let since = 0;
  const flat = new Quaternion();

  const throwOut = (life: Life & { toy: Toy }, piece: Piece): void => {
    life.stage = "out";
    life.at = 0;
    life.played = false;
    const [across, up, out] = life.toy.thrown;
    life.from.set(chest.x + across * 0.16, inside, chest.z);
    life.way.set(across, up, out);
    piece.spin.set(out * 2.4, across, -across * 3);
    piece.speed.set(0, 0, 0);
  };
  const throwHome = (life: Life, piece: Piece): void => {
    life.stage = "home";
    life.at = 0;
    life.from.copy(piece.at);
    const long = 0.75;
    life.way.set(
      (chest.x - piece.at.x) / long,
      (inside - piece.at.y) / long + (pull * long) / 2,
      (chest.z - piece.at.z) / long,
    );
    piece.spin.set(-9, 2, 0);
  };
  // Along its leap, turning over as it goes.
  const flying = (life: Life, piece: Piece, dt: number): void => {
    const t = life.at;
    piece.at
      .copy(life.from)
      .addScaledVector(life.way, t)
      .setY(life.from.y + life.way.y * t - (pull * t * t) / 2);
    const rate = piece.spin.length();
    piece.turn
      .premultiply(
        flat.setFromAxisAngle(
          piece.spin.clone().divideScalar(rate || 1),
          rate * dt,
        ),
      )
      .normalize();
    piece.still = 9;
  };
  // Back on its feet, with a hop, facing out into the room; then what it does.
  const playing = (
    life: Life & { toy: Toy },
    piece: Piece,
    time: number,
  ): void => {
    if (piece.still < 1) {
      life.stage = "loose";
      life.played = true;
      return;
    }
    const { foot } = life.toy;
    const up = Math.min(1, life.at / 0.32);
    const act = antics[life.toy.antic](
      life.played ? 99 : life.at - 0.32,
      time,
      foot,
    );
    const heading = life.yaw + act.turn;
    piece.at
      .set(
        life.from.x + Math.sin(life.yaw) * act.on + Math.cos(life.yaw) * act.by,
        act.high + Math.sin(up * Math.PI) * 0.16,
        life.from.z + Math.cos(life.yaw) * act.on - Math.sin(life.yaw) * act.by,
      )
      .setY(Math.max(foot * 0.7, piece.at.y));
    const [x, z] = keepOut(piece.at.x, piece.at.z, foot);
    piece.at.x = x;
    piece.at.z = z;
    flat
      .setFromAxisAngle(upright, heading)
      .multiply(new Quaternion().setFromAxisAngle(act.about, act.lean));
    piece.turn.slerp(flat, up < 1 ? up * 0.5 : 1);
    piece.still = 9;
  };
  return {
    group,
    update(open, walkers, time, dt) {
      if (open !== wasOpen) since = 0;
      wasOpen = open;
      since += dt;
      let leapt = false;
      const { hard } = rubble.update(walkers, dt);
      lives.forEach((life, k) => {
        const piece = rubble.pieces[k];
        if (piece === undefined) return;
        life.at += dt;
        const now = since > 0.28 + k * apart;
        if (open && life.stage === "in" && now) {
          throwOut(life, piece);
          leapt = true;
        } else if (
          !open &&
          now &&
          (life.stage === "loose" || life.stage === "play")
        ) {
          throwHome(life, piece);
          leapt = true;
        }
        if (life.stage === "out") {
          flying(life, piece, dt);
          // Clear of the chest it is on its own.
          if (piece.at.z > chest.front + life.toy.foot + 0.03) {
            piece.speed.set(
              life.way.x,
              life.way.y - pull * life.at,
              life.way.z,
            );
            piece.still = 0;
            life.stage = "loose";
          }
        } else if (life.stage === "home") {
          flying(life, piece, dt);
          if (life.at > 0.75) {
            life.stage = "in";
            piece.at.y = lies;
          }
        } else if (life.stage === "loose" && piece.still > 0.35) {
          life.stage = "play";
          life.at = 0;
          life.from.copy(piece.at);
          life.yaw = Math.atan2(chest.x - piece.at.x, 10.6 - piece.at.z) * 0.6;
          piece.still = 9;
        } else if (life.stage === "play") playing(life, piece, time);
        life.body.visible = life.stage !== "in";
        if (!life.body.visible) return;
        life.body.position.copy(piece.at);
        life.body.quaternion.copy(piece.turn);
      });
      return { hard, leapt };
    },
  };
}
