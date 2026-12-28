import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  RingGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  CylinderGeometry,
} from "three";

import { type CardFace, cardFront, isFace } from "../../card/faces.ts";
import type { Find } from "../../script/finds.ts";
import { seeded } from "../seeded.ts";
import { aspect, type Stage } from "../stage.ts";
import { treasureClock } from "../treasures/looks.ts";
import { closeModel, lookOf } from "./subjects.ts";

// A find held up close, on a small stage of its own: it floats over a disc of dark polished stone with a ring of light in it, a warm light
// from one side, a cool one behind to draw its edge, dust hanging in the air, and the dark behind it tinted by its own glow. The page says
// how far it has been turned and how close to look; it swells into place as it is picked up, and shrinks away toward the backpack as it is
// stashed.
export interface CloseUp {
  readonly find: CardFace | Find;
  // How far it has been turned, in radians: round, and over.
  readonly round: number;
  readonly over: number;
  // How close (1 is all of it, 2.4 as near as it goes).
  readonly near: number;
  // Seconds since it was held up; and how far it has gone into the backpack (0 to 1).
  readonly since: number;
  readonly stashed: number;
}

export interface CloseStage {
  show(close: CloseUp, time: number): void;
}

const uniforms = {
  glow: { value: new Color("#ffffff") },
  middle: { value: new Vector2() },
  shape: { value: aspect },
  time: { value: 0 },
};
const behind = new ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  fragmentShader: `
varying vec2 vAt; uniform vec3 glow; uniform float time; uniform float shape; uniform vec2 middle;
float bit(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float smoke(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(bit(i), bit(i + vec2(1, 0)), f.x), mix(bit(i + vec2(0, 1)), bit(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = vec2(vAt.x * shape, vAt.y);
  float far = length(q - middle * vec2(shape, 1.0) - vec2(0.0, 0.05));
  float halo = exp(-far * far * 2.6);
  float drift = smoke(q * 2.2 + vec2(time * 0.05, -time * 0.03)) * 0.6 + smoke(q * 5.0 - time * 0.06) * 0.4;
  // Shafts of light leaning down from the upper left.
  float along = q.x * 0.82 + q.y * 0.57;
  float shaft = pow(max(smoke(vec2(along * 5.0 + 3.0, time * 0.08)), 0.0), 3.0) * smoothstep(-1.1, 1.0, q.y);
  vec3 dark = mix(vec3(0.010, 0.020, 0.024), vec3(0.022, 0.050, 0.056), vAt.y * 0.5 + 0.5);
  vec3 lit = dark + glow * halo * (0.13 + 0.12 * drift) + vec3(1.0, 0.82, 0.55) * shaft * 0.10;
  lit *= 1.0 - 0.5 * smoothstep(0.7, 1.9, length(q));
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  uniforms,
  vertexShader:
    "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
});

const motes = 90;
function dust(): Points {
  const roll = seeded(4_711);
  const at = Array.from({ length: motes }, () => [
    (roll() - 0.5) * 6,
    (roll() - 0.5) * 4,
    (roll() - 0.5) * 4,
  ]).flat();
  const made = new BufferGeometry();
  made.setAttribute("position", new Float32BufferAttribute(at, 3));
  const points = new Points(
    made,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `
varying float vLit; uniform vec3 glow;
void main() { float far = length(gl_PointCoord - 0.5) * 2.0; float soft = max(0.0, 1.0 - far);
  gl_FragColor = vec4(mix(vec3(1.0, 0.9, 0.7), glow, 0.4) * soft * soft * vLit * 0.5, 1.0); }`,
      transparent: true,
      uniforms,
      vertexShader: `
varying float vLit; uniform float time;
void main() { vec3 p = position; float own = position.x * 3.1 + position.z * 5.7;
  p.y = mod(p.y + time * 0.07 + 2.0, 4.0) - 2.0; p.x += 0.12 * sin(time * 0.4 + own);
  vLit = 0.35 + 0.65 * pow(abs(0.5 + 0.5 * sin(time * 1.3 + own)), 2.0);
  vec4 seen = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 26.0 / max(0.5, -seen.z); gl_Position = projectionMatrix * seen; }`,
    }),
  );
  points.frustumCulled = false;
  return points;
}

const ease = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};
// Past its size and back, as something set down with a bounce.
const swell = (t: number): number => {
  const u = Math.max(0, Math.min(1, t)) - 1;
  return 1 + 2.4 * u * u * u + 1.4 * u * u;
};

// (A card's two pictures are some eleven megabytes on the graphics card.)
function letGo(model: Group): void {
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const { geometry, material }: { geometry: unknown; material: unknown } =
      part;
    if (geometry instanceof BufferGeometry) geometry.dispose();
    if (!(material instanceof MeshStandardMaterial)) return;
    material.map?.dispose();
    material.dispose();
  });
}

export function createCloseUp(stage: Stage, room: Texture | null): CloseStage {
  const scene = new Scene();
  scene.environment = room;
  scene.environmentIntensity = 0.42;
  const camera = new PerspectiveCamera(34, aspect, 0.05, 30);
  const back = new Mesh(new PlaneGeometry(2, 2), behind);
  back.frustumCulled = false;
  back.renderOrder = -10;
  const warm = new DirectionalLight("#ffe2b8", 2.6);
  warm.position.set(-2.4, 3, 3.2);
  const cool = new DirectionalLight("#7ad8ff", 2.2);
  cool.position.set(2.8, 1.4, -3);
  const own = new PointLight("#ffffff", 5, 8, 1.6);
  own.position.set(0.4, -1.1, 1.3);
  const held = new Group();
  const base = new Group();
  const disc = new Mesh(
    new CylinderGeometry(1.15, 1.28, 0.16, 72),
    new MeshStandardMaterial({
      color: "#151b1d",
      metalness: 0.55,
      roughness: 0.32,
    }),
  );
  disc.position.y = -0.08;
  const light = new Mesh(
    new RingGeometry(0.93, 0.98, 96).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader:
        "uniform vec3 glow; void main() { gl_FragColor = vec4(glow * 1.7, 1.0); }",
      transparent: true,
      uniforms,
      vertexShader:
        "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  light.position.y = 0.004;
  base.add(disc, light);
  base.position.y = -1.42;
  const all = new Group();
  all.add(held, base);
  scene.add(
    back,
    all,
    warm,
    cool,
    own,
    dust(),
    new HemisphereLight("#6fb8c4", "#2a1c10", 0.7),
  );
  const models = new Map<Find, Group>();
  let shown: Group | null = null;
  // The one card there is a model of: another takes its place, and so does the same one printed afresh.
  let card: {
    readonly find: CardFace;
    readonly front: HTMLCanvasElement | null;
    readonly model: Group;
  } | null = null;
  const modelOf = (find: CardFace | Find): Group => {
    const fill = (holder: Group): Group => {
      void closeModel(find).then((made) => holder.add(made));
      return holder;
    };
    if (isFace(find)) {
      const front = cardFront(find);
      const same = card?.find === find;
      if (card !== null && same && (front === null || card.front === front))
        return card.model;
      if (card !== null) letGo(card.model);
      card = { find, front, model: fill(new Group()) };
      return card.model;
    }
    const known = models.get(find) ?? fill(new Group());
    models.set(find, known);
    return known;
  };
  return {
    show(close, time) {
      const look = lookOf(close.find);
      const model = modelOf(close.find);
      if (shown !== model) {
        if (shown !== null) held.remove(shown);
        held.add(model);
        shown = model;
      }
      uniforms.glow.value.set(look.glow);
      own.color.set(look.glow);
      uniforms.time.value = time;
      treasureClock.value = time;
      camera.aspect = stage.camera.aspect;
      uniforms.shape.value = camera.aspect;
      // Beside the words on a wide screen, over them on a tall one.
      const wide = camera.aspect >= 1.05;
      const gone = ease(close.stashed);
      camera.fov = wide ? 34 : 34 * Math.min(1.7, 1.05 / camera.aspect);
      // How far aside, and how far up, as a share of the picture.
      const aside = wide ? 0.15 : 0;
      const up = wide ? 0 : 0.14;
      const across = 1_000 * camera.aspect;
      camera.setViewOffset(
        across,
        1_000,
        aside * across,
        up * 1_000,
        across,
        1_000,
      );
      uniforms.middle.value.set(-2 * aside, 2 * up);
      camera.position.set(0, 0.3, 4.5);
      camera.lookAt(0, -0.12, 0);
      camera.updateProjectionMatrix();
      const big = swell(close.since / 0.55) * close.near * (1 - 0.92 * gone);
      held.scale.setScalar(Math.max(0.001, big));
      held.position.set(
        -2.6 * gone,
        0.05 * Math.sin(time * 1.5) - 1.5 * gone,
        0,
      );
      model.rotation.set(0, 0, 0);
      model.rotateX(close.over);
      model.rotateY(close.round);
      // Looked at closely, the disc sinks out of the way.
      base.position.y = -1.42 - 1.4 * Math.max(0, close.near - 1);
      base.scale.setScalar(ease(close.since / 0.4) * (1 - gone));
      // Gold and light burn out less when they fill the picture.
      const { renderer } = stage;
      const usual = renderer.toneMappingExposure;
      renderer.toneMappingExposure = 0.82;
      stage.render({ camera, scene });
      renderer.toneMappingExposure = usual;
    },
  };
}
