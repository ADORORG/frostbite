// The photo studio: takes a picture of any of the game's own models, by itself, on nothing, lit like a product shot. The pictures are then traced into flat shapes (`trace.py`).
//
//   import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
//   openStudio(THREE, RoomEnvironment, { gem: () => model(), hero: async () => (await posed("proud")).group });     // a name for each thing, and what makes it (posed as it should stand)
//
// `shoot.mjs` opens it and takes the pictures. Pose the hero with the game's own animation, stepped to the right moment: a drawing made from the real thing is always "the real one".
const { document } = globalThis;

export function openStudio(
  THREE,
  RoomEnvironment,
  things,
  { size = 720 } = {},
) {
  const canvas = Object.assign(document.createElement("canvas"), {
    height: size,
    width: size,
  });
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    canvas,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(
    new RoomEnvironment(),
    0.04,
  ).texture;
  // A warm light from the front and left, and a cold one from behind: the edge it gives is what keeps a small picture readable.
  const [warm, cool] = [
    new THREE.DirectionalLight("#ffe6c0", 3),
    new THREE.DirectionalLight("#6fd8ff", 3),
  ];
  scene.add(
    warm,
    warm.target,
    cool,
    cool.target,
    new THREE.HemisphereLight("#a8d8e0", "#4a3626", 1.1),
  );
  const kept = new Map();
  // `round` and `high`: how far round it and above it the camera stands, in degrees. `fills`: how much of the picture it fills. `hide`: a pattern for the names of parts to leave out (glows, glass:
  // whatever is seen through cannot be traced; draw it instead).
  const shoot = async (
    name,
    {
      bright = 1.3,
      fills = 0.94,
      fov = 24,
      hide = null,
      high = 12,
      rim = "#6fd8ff",
      room = 0.6,
      round = 30,
    } = {},
  ) => {
    if (!kept.has(name)) kept.set(name, await things[name]());
    const thing = kept.get(name);
    for (const one of kept.values()) scene.remove(one);
    scene.add(thing);
    thing.updateMatrixWorld(true);
    const hidden = [];
    if (hide)
      thing.traverse(
        (one) =>
          one.visible &&
          new RegExp(hide, "u").test(one.name) &&
          ((one.visible = false), hidden.push(one)),
      );
    const lens = new THREE.PerspectiveCamera(fov, 1, 0.01, 2000);
    const [a, b] = [(round * Math.PI) / 180, (high * Math.PI) / 180];
    const way = new THREE.Vector3(
      Math.sin(a) * Math.cos(b),
      Math.sin(b),
      Math.cos(a) * Math.cos(b),
    );
    const box = new THREE.Box3().setFromObject(thing, true);
    const middle = box.getCenter(new THREE.Vector3());
    let away = box.getSize(new THREE.Vector3()).length() * 2;
    const [right, up, p] = [
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ];
    // Fitted by where its own points fall in the picture, not by its box: a tail or a raised hand is never cut off, and nothing sits small in a corner.
    for (let k = 0; k < 14; k += 1) {
      lens.position.copy(middle).addScaledVector(way, away);
      lens.lookAt(middle);
      lens.updateMatrixWorld(true);
      let [x0, x1, y0, y1] = [9, -9, 9, -9];
      thing.traverseVisible((one) => {
        const at = one.geometry?.attributes.position;
        if (!at || one.isInstancedMesh) return;
        for (
          let i = 0;
          i < at.count;
          i += Math.max(1, Math.floor(at.count / 700))
        ) {
          if (one.isSkinnedMesh) one.getVertexPosition(i, p);
          else p.fromBufferAttribute(at, i);
          p.applyMatrix4(one.matrixWorld).project(lens);
          [x0, x1, y0, y1] = [
            Math.min(x0, p.x),
            Math.max(x1, p.x),
            Math.min(y0, p.y),
            Math.max(y1, p.y),
          ];
        }
      });
      const tall = Math.tan((fov * Math.PI) / 360) * away;
      right.setFromMatrixColumn(lens.matrixWorld, 0);
      up.setFromMatrixColumn(lens.matrixWorld, 1);
      middle
        .addScaledVector(right, ((x0 + x1) / 2) * tall)
        .addScaledVector(up, ((y0 + y1) / 2) * tall);
      away *= Math.max(0.3, Math.max(x1 - x0, y1 - y0) / 2 / fills);
    }
    const lit = (light, ahead, across, over) => {
      light.position
        .copy(middle)
        .addScaledVector(way, ahead)
        .addScaledVector(right, across);
      light.position.y += over;
      light.target.position.copy(middle);
    };
    lit(warm, 3, -2.4, 2.6);
    lit(cool, -3, 2.6, 1.8);
    cool.color.set(rim);
    scene.environmentIntensity = room;
    renderer.toneMappingExposure = bright;
    renderer.clear();
    renderer.render(scene, lens);
    for (const one of hidden) one.visible = true;
    // Where each eye is on the picture, as the game has it: its middle, and which way and how far its own sides reach; whether it can be seen; where it looks and how far it is shut.
    const eyes = [];
    thing.traverse((one) => {
      if (one.name !== "eye") return;
      const on = (x, y, z) => {
        const q = new THREE.Vector3(x, y, z)
          .applyMatrix4(one.matrixWorld)
          .project(lens);
        return [((q.x + 1) / 2) * size, ((1 - q.y) / 2) * size];
      };
      const middle_ = on(0, 0, 0.6),
        side = on(1, 0, 0.2),
        top = on(0, 1, 0.2),
        base = on(0, 0, 0.2);
      const out = new THREE.Vector3(0, 0, 1).transformDirection(
        one.matrixWorld,
      );
      const to = lens.position
        .clone()
        .sub(new THREE.Vector3().setFromMatrixPosition(one.matrixWorld))
        .normalize();
      const its = (thing.userData.eyes ?? []).find(
        (eye) => eye.material === one.material,
      );
      eyes.push({
        at: base,
        bulge: middle_,
        side: [side[0] - base[0], side[1] - base[1]],
        top: [top[0] - base[0], top[1] - base[1]],
        facing: out.dot(to),
        look: its ? [its.look.x, its.look.y] : [0, 0],
        shut: its?.shut.value ?? 0,
        glad: its?.glad.value ?? 0,
      });
    });
    return { eyes, picture: canvas.toDataURL("image/png") };
  };
  globalThis.studio = { names: Object.keys(things), shoot };
}
