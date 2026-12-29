import {
  CatmullRomCurve3,
  DataTexture,
  FloatType,
  Matrix4,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  Vector3,
} from "three";

// The great snake moves as a snake does: its head goes along a way, and every part of it follows exactly where the part before it went. So a
// way is laid out once (evenly, a quarter of a metre at a time, with which way is up at each place), and the body is wherever along it the
// head has come to. From that its spine is worked out: a row of places and turns that the shader hangs the body on.
export interface Way {
  readonly at: readonly Vector3[];
  readonly long: number;
  readonly up: readonly Vector3[];
}

export const pacing = 0.25;

// A way through places, each with the way the snake's back faces there.
export function wayOf(
  places: readonly { readonly at: Vector3; readonly up: Vector3 }[],
): Way {
  const curve = new CatmullRomCurve3(
    places.map(({ at }) => at),
    false,
    "centripetal",
  );
  const ups = new CatmullRomCurve3(
    places.map(({ up }) => up),
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = places.length * 40;
  const long = curve.getLength();
  const count = Math.max(2, Math.ceil(long / pacing) + 1);
  const at: Vector3[] = [];
  const up: Vector3[] = [];
  for (let k = 0; k < count; k += 1) {
    const t = curve.getUtoTmapping(k / (count - 1), k * (long / (count - 1)));
    at.push(curve.getPoint(t));
    up.push(ups.getPoint(t).normalize());
  }
  return { at, long, up };
}

// Where a way is `far` metres along it, and which way is up there. Beyond either end it goes straight on.
export function along(way: Way, far: number, at: Vector3, up: Vector3): void {
  const last = way.at.length - 1;
  const place = (far / way.long) * last;
  const k = Math.max(0, Math.min(last - 1, Math.floor(place)));
  const a = way.at[k];
  const b = way.at[k + 1];
  const u = way.up[k];
  const v = way.up[k + 1];
  if (a === undefined || b === undefined || u === undefined || v === undefined)
    return;
  at.copy(a)
    .addScaledVector(b, place - k)
    .addScaledVector(a, k - place);
  up.copy(u).lerp(v, Math.max(0, Math.min(1, place - k)));
}

// The spine as the shader reads it: for each of `count` places down the body, where it is and how thick it is there, and its turn.
export interface Spine {
  readonly count: number;
  readonly long: number;
  readonly texture: DataTexture;
  // Where the middle of the body is, `far` metres from its tail, as last laid.
  place(far: number, into: Vector3): Vector3;
  turn(far: number, into: Quaternion): Quaternion;
  // Lays it along: `where` says for each place (metres from the tail) where it is and which way is up, and `thick` how thick it is.
  lay(
    where: (far: number, at: Vector3, up: Vector3) => void,
    thick: (far: number) => number,
  ): void;
}

export function createSpine(long: number, count: number): Spine {
  const numbers = new Float32Array(count * 2 * 4);
  const texture = new DataTexture(numbers, count, 2, RGBAFormat, FloatType);
  texture.minFilter = NearestFilter;
  texture.magFilter = NearestFilter;
  const at = Array.from({ length: count }, () => new Vector3());
  const up = Array.from({ length: count }, () => new Vector3());
  const turns = Array.from({ length: count }, () => new Quaternion());
  const [x, y, z] = [new Vector3(), new Vector3(), new Vector3()];
  const frame = new Matrix4();
  const spot = (far: number): readonly [number, number] => {
    const p = Math.max(0, Math.min(1, far / long)) * (count - 1);
    const k = Math.min(count - 2, Math.floor(p));
    return [k, p - k];
  };
  return {
    count,
    lay(where, thick) {
      at.forEach((one, k) => {
        where((k / (count - 1)) * long, one, up[k] ?? y);
      });
      at.forEach((one, k) => {
        const before = at[Math.max(0, k - 1)] ?? one;
        const after = at[Math.min(count - 1, k + 1)] ?? one;
        z.copy(after).sub(before);
        if (z.lengthSq() < 1e-12) z.set(0, 0, 1);
        z.normalize();
        y.copy(up[k] ?? y);
        x.crossVectors(y, z);
        if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
        x.normalize();
        y.crossVectors(z, x);
        const turn = turns[k];
        if (turn === undefined) return;
        turn.setFromRotationMatrix(frame.makeBasis(x, y, z));
        // The short way from one to the next, so what lies between them is between them.
        const last = turns[k - 1];
        if (last !== undefined && turn.dot(last) < 0)
          turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
        const far = (k / (count - 1)) * long;
        numbers.set([one.x, one.y, one.z, thick(far)], k * 4);
        numbers.set([turn.x, turn.y, turn.z, turn.w], (count + k) * 4);
      });
      texture.needsUpdate = true;
    },
    long,
    place(far, into) {
      const [k, f] = spot(far);
      return into.copy(at[k] ?? into).lerp(at[k + 1] ?? into, f);
    },
    texture,
    turn(far, into) {
      const [k, f] = spot(far);
      return into.copy(turns[k] ?? into).slerp(turns[k + 1] ?? into, f);
    },
  };
}
