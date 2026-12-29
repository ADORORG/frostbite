import { Vector3 } from "three";

// What beckons: the gold light that plays over anything the lead can use as they come near. Its edges catch it and a band of it climbs the
// thing from the floor up, again and again. Every material of this world looks in one shared list of places (matter.ts), so a chair or a
// lamp glows only where it is meant to.
export const beckonMost = 3;

const nowhere = -99;
const spots = Array.from(
  { length: beckonMost },
  () => new Vector3(0, nowhere, 0),
);
const halves = Array.from({ length: beckonMost }, () => new Vector3(1, 1, 1));
const tints = Array.from({ length: beckonMost }, () => new Vector3());

export const beckonUniforms = {
  beckonAt: { value: spots },
  beckonHalf: { value: halves },
  beckonTint: { value: tints },
};

export const beckonHead = `
uniform vec3 beckonAt[${String(beckonMost)}];
uniform vec3 beckonHalf[${String(beckonMost)}];
uniform vec3 beckonTint[${String(beckonMost)}];`;

// `much`: how much of it a stuff takes on (all of it, unless it is a picture to be read through the light).
export const beckonGlow = (much = 1): string => `
{
  float beckonRim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.4);
  for (int i = 0; i < ${String(beckonMost)}; i += 1) {
    vec3 beckonOff = (vWhere_ - beckonAt[i]) / beckonHalf[i]; beckonOff *= beckonOff; beckonOff *= beckonOff;
    float beckonIn = 1.0 - smoothstep(0.35, 1.0, beckonOff.x + beckonOff.y + beckonOff.z);
    float beckonUp = (vWhere_.y - beckonAt[i].y) / (2.0 * beckonHalf[i].y) + 0.5;
    float beckonBand = (beckonUp - fract(savageClock * 0.4 + float(i) * 0.37) * 1.7 + 0.35) * 7.0;
    totalEmissiveRadiance += beckonTint[i] * beckonIn * ${much.toFixed(2)} * (0.02 + beckonRim * 0.75 + 0.34 * exp(-beckonBand * beckonBand));
  }
}`;

export interface Beacon {
  readonly at: Vector3;
  readonly half: Vector3;
  // Its colour, by how strong it is.
  readonly tint: Vector3;
}

// Says what beckons this frame (the first `beckonMost` of it).
export function setBeacons(beacons: readonly Beacon[]): void {
  for (let i = 0; i < beckonMost; i += 1) {
    const beacon = beacons[i];
    if (beacon === undefined) {
      tints[i]?.set(0, 0, 0);
      spots[i]?.set(0, nowhere, 0);
      continue;
    }
    spots[i]?.copy(beacon.at);
    halves[i]?.copy(beacon.half);
    tints[i]?.copy(beacon.tint);
  }
}
