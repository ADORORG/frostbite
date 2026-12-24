import {
  AdditiveBlending,
  Box3,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from "three";

import { promptCards } from "../../script/deck.ts";
import {
  clueFinds,
  type Find,
  isClue,
  isMade,
  isPhoto,
  isRelic,
  madeFinds,
  type PhotoFind,
  photoFinds,
  promptOf,
  relicFinds,
} from "../../script/finds.ts";
import { clueLines } from "../../script/lines.ts";
import { clock } from "../matter.ts";
import { noise } from "../palette.ts";
import { makers } from "../world/creations.ts";
import { relicAlone } from "../world/relics.ts";
import { cardWith, framedWith } from "./leaves.ts";
import { deckBack, photoBack, promptFront } from "./prints.ts";
import { buildScroll } from "./scroll.ts";

// The thing itself, for every find: made once, when it is first wanted, and fitted to a ball a metre across its middle.
export interface Subject {
  readonly glow: string;
  readonly group: Group;
  update?(since: number, time: number): void;
}

// What only the family knows: their jackets as they hang, and the photographs taken of them.
export interface Dressed {
  jacket(): Group | null;
  photo(find: PhotoFind): HTMLCanvasElement | null;
}

export interface Subjects {
  // Those built before play, so nothing waits the first time one is held up.
  all(): readonly Find[];
  of(find: Find): Subject;
  readonly relics: typeof relicFinds;
}

function fitted(thing: Group, big = 1): Group {
  const box = new Box3().setFromObject(thing);
  if (box.isEmpty()) return thing;
  const middle = box.getCenter(new Vector3());
  const size = box.getSize(new Vector3()).length();
  const holder = new Group();
  thing.position.sub(middle);
  holder.add(thing);
  holder.scale.setScalar((2.1 * big) / Math.max(0.01, size));
  const group = new Group();
  group.add(holder);
  return group;
}

// A skein of maridium: loop on loop of thread, light running along every one, tied at its waist.
function skein(): Group {
  const group = new Group();
  const random = noise(6_061);
  const thread = new ShaderMaterial({
    fragmentShader: `
varying vec2 vAt; varying vec3 vN; uniform float savageClock;
void main() {
  float run = fract(vAt.x * 3.0 - savageClock * 0.35 + vAt.y * 0.15);
  float light = pow(1.0 - run, 7.0); float twist = 0.6 + 0.4 * sin(vAt.x * 900.0 + vAt.y * 12.6);
  vec3 gold = mix(vec3(0.52, 0.22, 0.05), vec3(1.0, 0.66, 0.2), twist) * (0.35 + 0.75 * max(0.0, dot(normalize(vN), normalize(vec3(-0.4, 0.7, 0.6)))));
  gl_FragColor = vec4(gold + vec3(1.5, 1.0, 0.42) * light, 1.0);
  #include <colorspace_fragment>
}`,
    uniforms: { savageClock: clock },
    vertexShader:
      "varying vec2 vAt; varying vec3 vN; void main() { vAt = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  });
  for (let k = 0; k < 26; k += 1) {
    const loop = new Mesh(
      new TorusGeometry(0.62 + random() * 0.12, 0.011, 8, 120),
      thread,
    );
    loop.scale.set(0.62 + random() * 0.1, 1, 1);
    loop.quaternion.setFromAxisAngle(
      new Vector3(random() - 0.5, random() - 0.5, 0.2).normalize(),
      (random() - 0.5) * 0.7,
    );
    loop.position.set(
      (random() - 0.5) * 0.08,
      (random() - 0.5) * 0.06,
      (random() - 0.5) * 0.16,
    );
    group.add(loop);
  }
  for (let k = 0; k < 5; k += 1) {
    const tie = new Mesh(
      new TorusGeometry(0.16, 0.016, 8, 40),
      new MeshPhysicalMaterial({
        color: "#7a2fd0",
        emissive: "#5a1fb8",
        emissiveIntensity: 0.4,
        roughness: 0.5,
      }),
    );
    tie.rotation.x = Math.PI / 2;
    tie.position.set(0.42, -0.06 + k * 0.03, 0);
    group.add(tie);
  }
  return group;
}

// The deck: its cards squared up, the top one a little out of line, in a band of gold.
function deck(): Group {
  const group = new Group();
  const back = deckBack();
  const [first] = promptCards.keys();
  const front = promptFront(first ?? 0);
  for (let k = 0; k < 13; k += 1) {
    const one = cardWith(k === 0 ? front : null, k === 12 ? back : null);
    one.position.z = (6 - k) * 0.019;
    const off = k === 12 ? 0.16 : (((k * 7) % 5) - 2) * 0.008;
    one.rotation.z = off;
    group.add(one);
  }
  const band = new Mesh(
    new TorusGeometry(0.5, 0.012, 8, 60),
    new MeshPhysicalMaterial({
      color: "#ffc24a",
      emissive: "#a3601a",
      emissiveIntensity: 0.4,
      metalness: 0.9,
      roughness: 0.25,
    }),
  );
  band.scale.set(0.78, 0.31, 1);
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.3;
  group.add(band);
  return group;
}

// A jacket with nobody in it, hanging in the air as if somebody were.
function hanging(dressed: Dressed): Group {
  const group = new Group();
  const jacket = dressed.jacket();
  if (jacket !== null) group.add(jacket);
  const halo = new Mesh(
    new TorusGeometry(0.5, 0.004, 6, 90),
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader:
        "uniform vec3 tint; void main() { gl_FragColor = vec4(tint, 1.0); }",
      transparent: true,
      uniforms: { tint: { value: new Color("#ffb84a") } },
      vertexShader:
        "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    }),
  );
  halo.rotation.x = Math.PI / 2;
  const box = new Box3().setFromObject(group);
  if (!box.isEmpty()) halo.position.copy(box.getCenter(new Vector3()));
  group.add(halo);
  return group;
}

const glows = {
  clue: "#ffcf7a",
  deck: "#a57cff",
  hologram: "#5fe0ff",
  jacket: "#ffb03a",
  masterpiece: "#ff7ac0",
  photo: "#ffd29a",
  prompt: "#c79cff",
  release: "#8fd0ff",
  relic: "#ffc46a",
  song: "#ffb0e0",
  thread: "#ffb52e",
} as const;

export function createSubjects(dressed: Dressed): Subjects {
  const made = new Map<Find, Subject>();
  const build = (find: Find): Subject => {
    if (isRelic(find))
      return { glow: glows.relic, group: fitted(relicAlone(find)) };
    if (isClue(find)) {
      const scroll = buildScroll(clueLines[clueFinds.indexOf(find)] ?? "");
      const group = new Group();
      scroll.group.scale.setScalar(1.9);
      group.add(scroll.group);
      return { glow: glows.clue, group, update: scroll.update };
    }
    if (isMade(find)) {
      const thing = makers[find]();
      thing.show(1, 0);
      return {
        glow: glows[find],
        group: fitted(thing.group, find === "release" ? 2 : 1.45),
        update(_, time) {
          thing.show(1, time);
        },
      };
    }
    if (isPhoto(find)) {
      const picture = dressed.photo(find);
      const [wide, high] = find === "photo0" ? [1.5, 1] : [0.95, 1.2];
      const group = new Group();
      group.add(framedWith(picture, photoBack(find), wide, high));
      group.scale.setScalar(1.12);
      return { glow: glows.photo, group };
    }
    const prompt = promptOf(find);
    if (prompt !== null) {
      const card = cardWith(promptFront(prompt), deckBack());
      card.scale.setScalar(1.7);
      const group = new Group();
      group.add(card);
      return {
        glow: glows.prompt,
        group,
        // Dealt face down, and turned over as it comes up.
        update(since) {
          const left = Math.max(0, 1 - Math.max(0, since - 0.25) / 0.8);
          card.rotation.y = Math.PI * left * left * (3 - 2 * left);
        },
      };
    }
    if (find === "deck") return { glow: glows.deck, group: fitted(deck()) };
    if (find === "jacket")
      return { glow: glows.jacket, group: fitted(hanging(dressed), 1.75) };
    const thread = fitted(skein());
    thread.children[0]?.quaternion.copy(
      new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.35),
    );
    return { glow: glows.thread, group: thread };
  };
  return {
    all: () => [
      ...relicFinds,
      ...madeFinds,
      "clue0",
      "deck",
      "jacket",
      "prompt0",
      "thread",
      photoFinds[0],
    ],
    of(find) {
      const known = made.get(find) ?? build(find);
      made.set(find, known);
      return known;
    },
    relics: relicFinds,
  };
}
