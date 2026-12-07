import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Fog,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  type Group,
  type Scene,
} from "three";

import { colour } from "../screen/palette.ts";
import { burnShare, packedShare } from "../screen/rocket.ts";
import { middleOf } from "../screen/woods-base-tiles.ts";
import { ease, group, part, shapes } from "./parts.ts";

// DeFu's rocket leaving, in three dimensions: once its last eggs are packed in it lifts off on its flame, climbs out of the hall and
// curves away to the sun, and at the sun it burns up: the sky flashes white and fades back as sparks fly out and the sun glows on. The
// sun and the stars show only while it goes, the night deepening to space and the fog lifting as the rocket climbs.
export type Point = readonly [number, number, number];

const rocket = middleOf("R");
export const rocketFoot: Point = [rocket.x, 0, rocket.y];
export const sunAt: Point = [rocket.x + 7, 26, rocket.y - 24];
const bend: Point = [rocket.x, 14, rocket.y];
export const night = "#1a0e3d";
const space = new Color("#05021a");
const dark = new Color(night);
const flashed = new Color("#fff4d6");
export const fogNear = 13;
export const fogFar = 30;

// Where the rocket's foot is this far into its scene, which way it points, and how far along its way to the sun it is (0 still on the
// floor, 1 there): straight up at first, then bending toward the sun, faster and faster.
export interface Flight {
  readonly at: Point;
  readonly heading: Point;
  readonly way: number;
}

export function flightOf(share: number): Flight {
  const way = Math.min(
    1,
    Math.max(0, (share - packedShare) / (burnShare - packedShare)),
  );
  const t = way * way;
  const rest = 1 - t;
  const along = (axis: 0 | 1 | 2): number =>
    rest * rest * rocketFoot[axis] +
    2 * rest * t * bend[axis] +
    t * t * sunAt[axis];
  const toward = (axis: 0 | 1 | 2): number =>
    2 * rest * (bend[axis] - rocketFoot[axis]) +
    2 * t * (sunAt[axis] - bend[axis]);
  return {
    at: [along(0), along(1), along(2)],
    heading: [toward(0), toward(1), toward(2)],
    way,
  };
}

export interface Sky {
  readonly root: Group;
  readonly sparks: Points;
  readonly sparkPaint: PointsMaterial;
  readonly spin: Group;
  readonly starPaint: PointsMaterial;
  readonly sun: Group;
  // The sky's colour as it is now, worked out afresh each frame.
  readonly colour: Color;
}

// Paint that shines the same whatever the light, the fog or the camera's exposure.
const shining = (fill: string): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color: new Color(fill),
    fog: false,
    toneMapped: false,
  });

// Points spread over a ball (or the top of one) by the golden angle, each a direction of length one.
const spread = (count: number, from: number): Float32Array => {
  const places = new Float32Array(count * 3);
  for (let at = 0; at < count; at += 1) {
    const y = from + (1 - from) * ((at + 0.5) / count);
    const round = Math.sqrt(1 - y * y);
    const angle = at * 2.39996;
    places.set([Math.cos(angle) * round, y, Math.sin(angle) * round], at * 3);
  }
  return places;
};

const dots = (places: Float32Array, paint: PointsMaterial): Points => {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(places, 3));
  const made = new Points(shape, paint);
  made.frustumCulled = false;
  return made;
};

const sparkCount = 40;
const sparkWays = spread(sparkCount, -1);

// The sun as a child draws it: a gold ball in an orange rim, with a ring of rays turning slowly round it (the ring faces the camera at
// the end of the rocket's scene).
function makeSun(): { readonly spin: Group; readonly sun: Group } {
  const core = new Mesh(shapes.smoothBall, shining(colour.gold));
  core.scale.setScalar(3);
  // Only its far side is drawn, so it shows as a rim round the gold rather than hiding it.
  const rimPaint = shining(colour.fire);
  rimPaint.side = BackSide;
  const rim = new Mesh(shapes.smoothBall, rimPaint);
  rim.scale.setScalar(3.45);
  const ray = shining("#ffc23a");
  const spin = group(
    Array.from({ length: 12 }, (_, at) => {
      const pivot = group([
        part(shapes.cone, ray, { at: [0, 4.6, 0], size: [0.45, 1.3, 0.45] }),
      ]);
      pivot.rotation.z = (at / 12) * Math.PI * 2;
      return pivot;
    }),
  );
  const facing = group([spin]);
  facing.lookAt(
    rocketFoot[0] + 2 - sunAt[0],
    5.5 - sunAt[1],
    rocketFoot[2] + 9.5 - sunAt[2],
  );
  return { spin, sun: group([core, rim, facing], sunAt) };
}

export function makeSky(): Sky {
  const { spin, sun } = makeSun();
  const sparkPaint = new PointsMaterial({
    blending: AdditiveBlending,
    color: new Color(colour.fireHot),
    depthWrite: false,
    fog: false,
    size: 5,
    sizeAttenuation: false,
    transparent: true,
  });
  const sparks = dots(new Float32Array(sparkCount * 3), sparkPaint);
  const starPaint = new PointsMaterial({
    color: new Color(colour.white),
    fog: false,
    size: 2,
    sizeAttenuation: false,
    transparent: true,
  });
  const places = spread(160, 0.12).map((value) => value * 62);
  const stars = dots(places, starPaint);
  stars.position.set(rocketFoot[0], 0, rocketFoot[2]);
  sparks.position.set(...sunAt);
  const root = group([sun, sparks, stars]);
  root.visible = false;
  return {
    colour: new Color(night),
    root,
    sparks,
    sparkPaint,
    spin,
    starPaint,
    sun,
  };
}

// The sky while the rocket leaves (`share` of its scene), or the night as it always is for null. It is set after frost vision has
// tinted the night, so while the rocket goes the sky is the rocket's.
export function setSky(
  sky: Sky,
  scene: Scene,
  share: number | null,
  time: number,
): void {
  const { fog } = scene;
  sky.root.visible = share !== null;
  if (share === null) {
    if (fog instanceof Fog) {
      fog.near = fogNear;
      fog.far = fogFar;
    }
    return;
  }
  const up = ease((share - packedShare) / 0.3);
  // Burning up, the whole sky flashes a warm white that fades back to space.
  const burnt = (share - burnShare) / 0.16;
  const flash = burnt >= 0 && burnt <= 1 ? (1 - burnt) * (1 - burnt) : 0;
  sky.colour.copy(dark).lerp(space, up).lerp(flashed, flash);
  if (scene.background instanceof Color) scene.background.copy(sky.colour);
  if (fog instanceof Fog) {
    fog.color.copy(sky.colour);
    fog.near = fogNear + up * 70;
    fog.far = fogFar + up * 110;
  }
  sky.starPaint.opacity = up * (1 - flash);
  sky.sun.scale.setScalar(1 + Math.sin(time * 3) * 0.03 + flash * 0.35);
  sky.spin.rotation.z = time * 0.25;
  const out = ease((share - burnShare) / 0.3);
  sky.sparks.visible = share >= burnShare && out < 1;
  sky.sparkPaint.opacity = 1 - out;
  const places = sky.sparks.geometry.getAttribute("position");
  for (let at = 0; at < sparkCount; at += 1) {
    const reach = 3 + out * (6 + (at % 4) * 1.5);
    places.setXYZ(
      at,
      (sparkWays[at * 3] ?? 0) * reach,
      (sparkWays[at * 3 + 1] ?? 0) * reach,
      (sparkWays[at * 3 + 2] ?? 0) * reach,
    );
  }
  places.needsUpdate = true;
}
