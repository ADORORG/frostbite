import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { leads } from "../../src/rules/leads.ts";
import { eyeShape } from "../../src/screen/body/skin.ts";
import { HeroView } from "../../src/screen/hero.ts";
import { slabShape } from "../../src/screen/land/shapes.ts";
import { Figure } from "../../src/screen/move/figure.ts";
import { shaderTime, wake } from "../../src/screen/shaders.ts";
import * as shapes from "../../src/screen/things/shapes.ts";
import { openStudio } from "./studio.mjs";

// The game's own heroes and treasures, stood up to have their pictures taken for the milestones' drawings. A hero is posed by its own movement,
// stepped to the moment that says it best.
wake.value = 1;
shaderTime.value = 1.2;
const second = 1 / 30;
const still = {
  airborne: false,
  ducking: false,
  facing: 0,
  grown: false,
  hovering: false,
  lost: false,
  rolling: false,
  safe: false,
  select: false,
  shooting: false,
  stunned: false,
  won: false,
};

// The eyes are left out of the picture (traced, an eye is a smudge) and drawn again where the studio says they were.
const withEyes = (root, eyes) => {
  root.userData.eyes = eyes;
  root.traverse((part) => {
    if (part instanceof THREE.Mesh && part.geometry === eyeShape)
      part.name = "eye";
  });
  return root;
};
const hero =
  (id, act, steps, speed = 0) =>
  () => {
    const made = new HeroView(leads.find((lead) => lead.id === id));
    const place = new THREE.Vector3();
    const velocity = new THREE.Vector3(0, 0, speed);
    const calm = 8;
    made.land(0);
    for (let step = 0; step < calm + steps; step += 1) {
      const acting = step >= calm;
      place.z += speed * second;
      if (acting && act.airborne) place.y = 0.8;
      const eyesOn = new THREE.Vector3(0, 0.8, place.z + 4);
      made.update(second, {
        ...still,
        ...(acting ? act : {}),
        eyesOn,
        place: place.clone(),
        velocity,
      });
    }
    return withEyes(made.root, made.figure.eyes);
  };
const thing = (shape, matter) => () =>
  new THREE.Mesh(shape, shapes.createMatter(matter));

const shell = {
  colour: "#b98cff",
  edge: "#f0ddff",
  glow: 0.1,
  grain: "speckle",
  rough: 0.45,
};
const penguin = () => {
  const look = { edge: "#bfe6ff", fuzz: 0.1, rough: 0.7 };
  const figure = new Figure("penguin", look, "#2d3f63");
  figure.rest();
  return withEyes(figure.root, figure.eyes);
};
const whale = () => {
  const look = { edge: "#9fd4ff", fuzz: 0.05, rough: 0.35 };
  const figure = new Figure("whale", look, "#2c4f86");
  figure.rest();
  figure.turn("tail.1", -0.35);
  figure.turn("tail.2", -0.45);
  figure.both("fin", 0, 0, 0.5);
  return figure.root;
};
const slab = () => {
  const ice = new THREE.MeshStandardMaterial({
    color: "#59b9dc",
    flatShading: true,
    roughness: 0.4,
  });
  const snow = new THREE.MeshStandardMaterial({
    color: "#f2f7ff",
    roughness: 0.9,
  });
  return new THREE.Group().add(
    new THREE.Mesh(slabShape(1.6, 7, 0.4), ice),
    new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.7, 0.06, 48), snow),
  );
};
const nested = () =>
  new THREE.Group().add(
    thing(shapes.eggShape(), shell)(),
    thing(shapes.nestShape(), { colour: "#dcebff", rough: 0.9 })(),
  );
const ice = (colour, edge, more = {}) => ({
  colour,
  edge,
  rough: 0.2,
  ...more,
});

openStudio(THREE, RoomEnvironment, {
  ball: thing(
    shapes.ballShape(),
    ice("#eef6ff", "#ffffff", { grain: "crust", rough: 0.9 }),
  ),
  block: thing(shapes.blockShape(), ice("#5fb8ea", "#d8f6ff", { glow: 0.05 })),
  chunk: thing(shapes.chunkShape(), ice("#8cc3e6", "#e8f8ff", { rough: 0.6 })),
  crystal: thing(
    shapes.crystalShape(),
    ice("#00c878", "#7dffd0", { glow: 0.35 }),
  ),
  dart: thing(shapes.dartShape(), ice("#4fc4f5", "#d8f6ff", { glow: 0.2 })),
  egg: thing(shapes.eggShape(), shell),
  "hrimm-stand": hero("hrimm", { select: true }, 34),
  "hrimm-win": hero("hrimm", { won: true }, 16),
  key: thing(shapes.keyShape(), ice("#1f8dff", "#9fe0ff", { glow: 0.25 })),
  "lumen-hurt": hero("lumen", { stunned: true }, 6),
  "lumen-win": hero("lumen", { won: true }, 16),
  nested,
  "nib-duck": hero("nib", { ducking: true }, 14),
  "nib-hover": hero("nib", { airborne: true, hovering: true }, 16, 3),
  "nib-win": hero("nib", { won: true }, 16),
  penguin,
  "pip-hop": hero("pip", { airborne: true }, 7, 4),
  "pip-stand": hero("pip", { select: true }, 30),
  "pip-win": hero("pip", { won: true }, 16),
  slab,
  spike: thing(shapes.spikeShape(3), ice("#4fa9e6", "#c8f0ff", { glow: 0.1 })),
  "volt-run": hero("volt", {}, 22, 6),
  "volt-stand": hero("volt", { select: true }, 30),
  whale,
});
