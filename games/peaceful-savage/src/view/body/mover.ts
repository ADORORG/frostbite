import {
  blend,
  type Gait,
  type MoveName,
  moveOf,
  newPosture,
  type Posture,
  sample,
} from "./moves.ts";

// Which recorded movement a body is in, frame by frame, and how it goes from one to the next. Underneath is getting about: standing,
// walking or running by how fast the body really goes, stepping exactly as far as it is carried so no foot slides. Over it comes whatever
// it is asked to do (a wave, a dance), eased in and out; asked for on the way somewhere, it has the arms and back, and the legs walk on.
export interface Moving {
  readonly name: MoveName;
  // How fast it plays (1 as it was recorded).
  readonly pace?: number;
}

export interface Mover {
  // What it is doing over getting about, if anything.
  doing(): MoveName | null;
  // How much it is running (0 to 1), and how much it is going at all.
  readonly pace: { going: number; run: number };
  // Lets go of everything and simply stands, for a picture; what comes back puts it all as it was.
  hold(): () => void;
  update(dt: number, speed: number, moving: Moving | null): Posture;
}

interface Layer {
  at: number;
  much: number;
  readonly name: MoveName;
  on: boolean;
}

const smooth = (value: number): number => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
// How long a movement takes to come in, and to go.
const comes = 0.3;
const goes = 0.36;
// People break from a walk into a run at the same speed for the length of their legs (these are speeds over the root of g times that).
const breaks = [0.78, 0.92] as const;

export function createMover(gait: Gait, legLength: number, seed = 0): Mover {
  const out = newPosture();
  const other = newPosture();
  const layers: Layer[] = [];
  const pace = { going: 0, run: 0 };
  let stood = seed % 7;
  let stride = 0;
  let fast = 0;
  const natural = (name: MoveName) => {
    const { seconds, stride: legs } = moveOf(name);
    return { far: legs * legLength, speed: (legs * legLength) / seconds };
  };

  // Standing, walking and running, by how fast the body goes.
  function about(dt: number, speed: number): void {
    fast += (speed - fast) * (1 - Math.exp(-14 * dt));
    const walk = natural(gait.walk);
    const run = natural(gait.run);
    const ratio = fast / Math.sqrt(9.81 * legLength);
    const running = smooth((ratio - breaks[0]) / (breaks[1] - breaks[0]));
    const going =
      smooth(fast / 0.35) * Math.min(1, 0.45 + (0.55 * fast) / walk.speed);
    // Starting off, the left foot is down and the right one leaves the ground.
    if (pace.going < 0.02 && going > 0.02) stride = 0.1;
    pace.going += (going - pace.going) * (1 - Math.exp(-12 * dt));
    pace.run += (running - pace.run) * (1 - Math.exp(-9 * dt));
    const far =
      walk.far * Math.max(0.4, pace.going) * (1 - pace.run) +
      run.far * pace.run;
    stride = (stride + Math.min(2.6, fast / far) * dt) % 1;
    stood += dt;
    sample(gait.stand, stood, out);
    if (pace.going < 0.005) return;
    blend(
      out,
      sample(gait.walk, stride * moveOf(gait.walk).seconds, other),
      pace.going,
    );
    if (pace.run < 0.005) return;
    blend(
      out,
      sample(gait.run, stride * moveOf(gait.run).seconds, other),
      pace.run,
    );
  }

  return {
    doing: () => layers.find((layer) => layer.on)?.name ?? null,
    pace,
    hold() {
      const was = { fast, layers: layers.splice(0), pace: { ...pace }, stood };
      Object.assign(pace, { going: 0, run: 0 });
      stood = seed % 7;
      fast = 0;
      return () => {
        layers.splice(0, layers.length, ...was.layers);
        Object.assign(pace, was.pace);
        ({ fast, stood } = was);
      };
    },
    update(dt, speed, moving) {
      about(dt, speed);
      const top = layers.at(-1);
      if (moving === null) for (const layer of layers) layer.on = false;
      else if (top?.name === moving.name && (top.on || top.much > 0.6))
        top.on = true;
      else {
        for (const layer of layers) layer.on = false;
        layers.push({ at: 0, much: 0, name: moving.name, on: true });
        if (layers.length > 4) layers.shift();
      }
      for (const layer of layers) {
        const move = moveOf(layer.name);
        layer.at += dt * (layer.on ? (moving?.pace ?? 1) : 1);
        // One that does not go round is let go of as it ends.
        const over = !move.loop && layer.at > move.seconds - goes;
        const covered =
          !layer.on && layers.some((above) => above.on && above.much < 1);
        const change =
          layer.on && !over ? dt / comes : covered ? 0 : -dt / goes;
        layer.much = Math.max(0, Math.min(1, layer.much + change));
        const much = smooth(layer.much);
        blend(
          out,
          sample(layer.name, layer.at, other),
          much,
          much * (1 - smooth(pace.going * 1.6)),
        );
      }
      const full = layers.reduce(
        (last, layer, k) => (layer.much >= 1 ? k : last),
        -1,
      );
      for (let k = layers.length - 1; k >= 0; k -= 1) {
        const layer = layers[k];
        if (layer !== undefined && !layer.on && (layer.much === 0 || k < full))
          layers.splice(k, 1);
      }
      return out;
    },
  };
}
