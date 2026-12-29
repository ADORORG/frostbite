import {
  BufferGeometry,
  Color,
  Group,
  Mesh,
  type PerspectiveCamera,
  ShaderMaterial,
  Vector3,
} from "three";

import { ease } from "../beast/stance.ts";
import { type Particles, sprays } from "../fx/particles.ts";
import { beats } from "./blinky.ts";
import { burstAt } from "./charge.ts";
import type { Burnt } from "./burnt.ts";
import { crackShape, hits } from "./crack-shape.ts";
import { boulderAt, great } from "./hazards.ts";
import type { Painter } from "./painter.ts";
import { titleStory } from "./story.ts";

// What the great boulder does to the screen. Two red-hot pieces of it come straight out of the picture and hit the glass: it cracks where
// they hit, the cracks racing out, orange at first and cooling to white; the pieces stick for a moment, sizzling, then drop away smoking.
// The cracks stay until Blinky licks the screen, which mends it.
const vertexShader = `
attribute vec3 kind;
uniform vec2 middle;
uniform float aspect;
varying vec3 vKind;
void main() {
  vKind = kind;
  gl_Position = vec4((middle.x + position.x) / aspect, middle.y + position.y, 0.0, 1.0);
}`;
const fragmentShader = `
varying vec3 vKind;
uniform float grown;
uniform float heat;
uniform float left;
void main() {
  if (vKind.x > grown) discard;
  float tip = 1.0 - smoothstep(grown * 0.8, grown, vKind.x);
  float near = exp(-vKind.x * 4.5);
  vec3 hot = vec3(1.0, 0.42, 0.08);
  if (vKind.z > 0.0) {
    // A sliver: hardly there, a few of them bright.
    float bright = smoothstep(0.55, 1.15, vKind.z);
    gl_FragColor = vec4(mix(vec3(0.75, 0.86, 1.0), hot, heat * near), (0.015 + 0.13 * bright * bright) * (0.35 + near) * left * tip);
    return;
  }
  // A crack: a bright edge, a dark one beside it.
  float across = vKind.y;
  float light = smoothstep(-1.0, 0.1, across) * (1.0 - smoothstep(0.5, 1.0, across));
  float dark = (1.0 - smoothstep(-0.9, -0.1, across)) * smoothstep(-1.0, -0.8, across);
  vec3 colour = mix(vec3(0.93, 0.97, 1.0), hot * 1.5, heat * min(1.0, near * 2.4));
  float alpha = max(light * 0.92, dark * 0.5);
  gl_FragColor = vec4(colour * step(dark, light), alpha * left * (0.55 + 0.45 * tip));
}`;

const steam = new Color("#8f8a86");
const glow = new Color("#ff6a1a");
const place = new Vector3();
const push = new Vector3();
// How far in front of the camera the glass is (metres).
const paneAt = 0.7;

export interface Cracks {
  readonly group: Group;
  update(
    story: number,
    camera: PerspectiveCamera,
    // Its lens now (degrees), which it is given only once the picture is drawn.
    lens: number,
    base: Vector3,
    painter: Painter,
    fire: Particles,
  ): void;
}

export function createCracks(burnt: Burnt): Cracks {
  const group = new Group();
  const from = great === undefined ? new Vector3() : boulderAt(great, burstAt);
  const made = hits.map((hit, k) => {
    const uniforms = {
      aspect: { value: 1 },
      grown: { value: 0 },
      heat: { value: 1 },
      left: { value: 1 },
      middle: { value: [hit.x, hit.y] },
    };
    const pane = new Mesh(
      crackShape(hit),
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        fragmentShader,
        side: 2,
        transparent: true,
        uniforms,
        vertexShader,
      }),
    );
    pane.frustumCulled = false;
    pane.renderOrder = 59;
    const shard = burnt.shards[(k * 3 + 1) % Math.max(1, burnt.shards.length)];
    // Red hot right through, and cooling.
    const hot = burnt.rock.clone();
    hot.emissive = new Color("#ff7a26");
    hot.color = new Color("#ff6a3a");
    const piece = new Mesh(shard?.geometry ?? new BufferGeometry(), hot);
    piece.geometry.computeBoundingSphere();
    const own = piece.geometry.boundingSphere?.radius ?? 1;
    piece.frustumCulled = false;
    pane.visible = false;
    piece.visible = false;
    group.add(pane, piece);
    return { hit, hot, own: Math.max(0.01, own), pane, piece, uniforms };
  });
  // From when he starts to lick to when he is done, it mends.
  const mends = titleStory + beats.lick[0];
  const mended = titleStory + beats.lick[1];
  return {
    group,
    update(story, camera, lens, base, painter, fire) {
      const half = Math.tan((lens * Math.PI) / 360) * paneAt;
      for (const { hit, hot, own, pane, piece, uniforms } of made) {
        const since = story - hit.story;
        // On a picture taller than it is wide it hits nearer the middle.
        const squeeze = Math.min(1, camera.aspect / 1.25);
        const [x, y] = [hit.x * squeeze, hit.y];
        pane.visible = since >= 0 && story < mended;
        uniforms.middle.value = [x, y];
        uniforms.aspect.value = camera.aspect;
        uniforms.grown.value = hit.reach * (0.3 + 0.8 * ease(since / 0.12));
        uniforms.heat.value = Math.exp(-Math.max(0, since) * 1.5);
        uniforms.left.value =
          1 - ease((story - mends - 0.25) / (mended - mends - 0.3));
        const off = since - hit.holds;
        piece.visible = story > burstAt && off < 0.75;
        if (!piece.visible) continue;
        // Where it is as the camera sees it: on the glass, then falling away down it.
        place.set(
          x * half + 0.12 * Math.max(0, off) * Math.sign(x),
          y * half -
            (since > 0 ? 0.008 * Math.min(since, hit.holds) * 4 : 0) -
            1.9 * Math.max(0, off) * Math.max(0, off),
          -paneAt - 0.04 - 0.3 * Math.max(0, off),
        );
        camera.localToWorld(place).sub(base);
        const u = Math.min(1, (story - burstAt) / (hit.story - burstAt));
        piece.position.lerpVectors(from, place, u);
        piece.scale.setScalar(((hit.size * half) / own) * (1 + 2.5 * (1 - u)));
        // It tumbles, but not while it is stuck.
        const spin = Math.min(0, since) * 13 + Math.max(0, off) * 9;
        piece.rotation.set(hit.seed + spin, spin * 0.8, spin * 0.5);
        const size = hit.size * half;
        hot.emissiveIntensity = 5 * Math.exp(-Math.max(0, since) * 1.3);
        painter.put(piece.position, size * 4.6, glow, 0.5, 0);
        if (since < 0) continue;
        // Sizzling: it spits, and steam curls up off it.
        for (let k = 0; k < 5; k += 1) {
          const rise = (story * 2.6 + k * 0.2) % 1;
          push.set(
            x * half + size * 0.7 * Math.sin(k * 2.4 + rise * 4),
            y * half + size * (0.5 + 3.2 * rise),
            -paneAt - 0.02,
          );
          if (off < 0.1)
            painter.put(
              camera.localToWorld(push).sub(base),
              size * (0.8 + 2.4 * rise),
              steam,
              0.16 * (1 - rise),
              0,
            );
        }
        push.set(Math.sin(story * 71) * 0.7, 0.5, Math.cos(story * 53) * 0.7);
        fire.emit(
          place.copy(piece.position).add(base),
          push,
          sprays.spit,
          0.03,
        );
      }
    },
  };
}
