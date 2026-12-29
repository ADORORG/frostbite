import { Group, Mesh, MeshBasicMaterial, PlaneGeometry } from "three";

import { ease } from "../beast/stance.ts";
import { loadTreasures, wholeFlute } from "../treasures/load.ts";
import { fluteLight, fluteLook } from "../treasures/looks.ts";

// The Dragon Flute held up before the dragon's eyes while it reads what is written along it: it rises out of the dark above the words,
// rolling slowly, and its writing fills with light from the mouthpiece on as each word is read.
export interface HeldFlute {
  readonly group: Group;
  // `s` seconds into the reading (negative for none), how much of it has been read (0 to 1), and how tall the words stand (the page is 1
  // wide, its middle at 0, 0).
  show(s: number, read: number, tall: number): void;
}

// How long it lies across the page, which is 1 wide.
const across = 0.92;

export function holdFlute(): HeldFlute {
  const group = new Group();
  group.name = "held-flute";
  group.visible = false;
  const rolling = new Group();
  group.add(rolling);
  // It is right before the eyes: nothing in the room can stand in front of any of it. (This is drawn before every piece, and is not seen.)
  const front = new Mesh(
    new PlaneGeometry(0.01, 0.01),
    new MeshBasicMaterial({
      colorWrite: false,
      depthTest: false,
      depthWrite: false,
      transparent: true,
    }),
  );
  front.renderOrder = 31.5;
  front.onBeforeRender = (renderer) => renderer.clearDepth();
  group.add(front);
  void loadTreasures().then((treasures) => {
    const flute = wholeFlute(treasures);
    const look = fluteLook(true);
    flute.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.material = look;
      part.renderOrder = 32;
      part.castShadow = false;
    });
    flute.scale.setScalar(across / 1.2);
    rolling.add(flute);
  });
  return {
    group,
    show(s, read, tall) {
      group.visible = s >= 0;
      fluteLight.value = s >= 0 ? Math.min(1, read) : 0;
      if (s < 0) return;
      const up = ease((s - 0.1) / 1);
      group.position.set(0, tall / 2 + 0.1 - 0.35 * (1 - up), 0.05);
      group.scale.setScalar(0.6 + 0.4 * up);
      // Lying across, its mouthpiece to the left, turned a little toward the eye and swaying.
      group.rotation.set(
        0.1,
        0.1 * Math.sin(s * 0.5),
        0.03 * Math.sin(s * 0.8),
      );
      rolling.rotation.set(-0.35 + s * 0.42, 0, 0);
      const [flute] = rolling.children;
      if (flute !== undefined) flute.rotation.z = -Math.PI / 2;
    },
  };
}
