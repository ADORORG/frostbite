import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { checkmarks, summit, trail } from "../../rules/road/climb.ts";
import { glow, metal } from "../clay.ts";
import {
  across,
  face,
  heightAt,
  onHill,
  trailPoint,
  trailStrip,
} from "./mountain-terrain.ts";

export { mountainAt, trailPoint } from "./mountain-terrain.ts";

// Mt. WAGMI over the town: the trail up its face (`mountain-terrain.ts`), and near the top the huge WAGMI letters standing on the slope,
// facing the town, a row of lamps at their feet. The six checkmarks stand along the trail. On a climb it carries the props: the gold block
// held over the climber's head, or the three great chains hauled behind them with an iron weight on each; and the checkmarks swell as
// they are made.

const links = 9;
const unit = 1.5;
const thick = 0.95;

// The letters as strokes on a grid four wide and six tall (x right, y up).
const strokes: Readonly<Record<string, readonly (readonly number[])[]>> = {
  A: [
    [0, 0, 2, 6],
    [2, 6, 4, 0],
    [0.9, 2.4, 3.1, 2.4],
  ],
  G: [
    [4, 5.2, 3, 6],
    [3, 6, 1, 6],
    [1, 6, 0, 5],
    [0, 5, 0, 1],
    [0, 1, 1, 0],
    [1, 0, 3, 0],
    [3, 0, 4, 1],
    [4, 1, 4, 3],
    [4, 3, 2.2, 3],
  ],
  I: [
    [2, 0, 2, 6],
    [0.8, 6, 3.2, 6],
    [0.8, 0, 3.2, 0],
  ],
  M: [
    [0, 0, 0, 6],
    [0, 6, 2, 2.4],
    [2, 2.4, 4, 6],
    [4, 6, 4, 0],
  ],
  W: [
    [0, 6, 0.9, 0],
    [0.9, 0, 2, 3.8],
    [2, 3.8, 3.1, 0],
    [3.1, 0, 4, 6],
  ],
};

// One huge letter, its strokes merged into one piece, standing on its foot at the origin.
function letter(char: string): BufferGeometry | null {
  const pieces = (strokes[char] ?? []).map(
    ([x1 = 0, y1 = 0, x2 = 0, y2 = 0]) => {
      const long = Math.hypot(x2 - x1, y2 - y1) + thick;
      const piece = new BoxGeometry(long * unit, thick * unit, 0.8);
      piece.rotateZ(Math.atan2(y2 - y1, x2 - x1));
      piece.translate(
        ((x1 + x2) / 2 - 2) * unit,
        ((y1 + y2) / 2) * unit + 0.6,
        0,
      );
      return piece;
    },
  );
  return mergeGeometries(pieces);
}

function sign(group: Group): void {
  const paint = glow("#f6ead0", 0.3);
  [..."WAGMI"].forEach((char, at) => {
    const spot = onHill(14, (at - 2) * 8.6);
    const geometry = letter(char);
    const made = new Mesh(geometry ?? new BoxGeometry(1, 1, 1), paint);
    made.position.set(spot.x, spot.y - 0.6, spot.z);
    made.rotation.set(-0.14, Math.atan2(face.x, face.z), 0, "YXZ");
    const lamps = new Mesh(
      new BoxGeometry(5.6, 0.12, 0.16),
      glow("#f2c74a", 0.75),
    );
    lamps.position.copy(onHill(15.6, (at - 2) * 8.6, 0.05));
    lamps.rotation.y = made.rotation.y;
    group.add(made, lamps);
  });
}

export interface Mountain {
  readonly group: Group;
  // The props on a climb (stage 0 to 2, at along the trail, and how many checkmarks are made), or none (stage -1).
  climb(stage: number, at: number, made: number): void;
}

export function createMountain(): Mountain {
  const group = new Group();
  const { lights, strip } = trailStrip();
  group.add(strip, lights);
  sign(group);
  const marks = checkmarks.map((at) => {
    const point = trailPoint(at === trail ? trail - 1 : at, 0);
    const flag = new Mesh(
      new TorusGeometry(0.7, 0.1, 8, 24),
      glow("#7ff0e0", 1.4),
    );
    flag.position.set(
      point.x + across.x * 1.6,
      point.y + 2.6,
      point.z + across.z * 1.6,
    );
    const pole = new Mesh(
      new CylinderGeometry(0.06, 0.06, 2, 6),
      metal("#3a3f4a"),
    );
    pole.position.set(
      point.x + across.x * 1.6,
      point.y + 1,
      point.z + across.z * 1.6,
    );
    group.add(flag, pole);
    return flag;
  });
  // What a climber takes up: the gold block, and three chains of great links with an iron weight on each.
  const block = new Mesh(
    new RoundedBoxGeometry(1, 0.6, 0.6, 2, 0.08),
    metal("#f2c74a"),
  );
  const chain = new InstancedMesh(
    new TorusGeometry(0.28, 0.09, 6, 12),
    metal("#8a8a90"),
    links * 3,
  );
  const weights = [0, 1, 2].map(() => {
    const weight = new Mesh(
      new RoundedBoxGeometry(1.4, 1.4, 1.4, 2, 0.25),
      metal("#3a3a40"),
    );
    group.add(weight);
    return weight;
  });
  group.add(block, chain);
  const hideProps = (): void => {
    block.visible = false;
    chain.visible = false;
    for (const weight of weights) weight.visible = false;
  };
  hideProps();
  const link = new Object3D();
  const spin = new Matrix4();
  return {
    climb(stage, at, made) {
      hideProps();
      marks.forEach((flag, index) => {
        flag.visible = stage === 2 || stage < 0;
        flag.scale.setScalar(index < made ? 1.5 : 1);
      });
      if (stage < 0) return;
      const here = trailPoint(at, 0);
      if (stage === 0) {
        block.visible = true;
        block.position.set(here.x, here.y + 2.55, here.z);
      }
      if (stage !== 1) return;
      chain.visible = true;
      const going = at <= summit ? -1 : 1;
      weights.forEach((weight, index) => {
        const behind = trailPoint(
          Math.max(0, Math.min(trail, at + going * (14 + index * 6))),
          0,
        );
        behind.x += (index - 1) * 0.9;
        weight.visible = true;
        weight.position.set(
          behind.x,
          heightAt(behind.x, behind.z) + 0.55,
          behind.z,
        );
        const from = here.clone().add(new Vector3((index - 1) * 0.2, 1, 0));
        for (let n = 0; n < links; n += 1) {
          link.position.copy(from).lerp(weight.position, (n + 0.5) / links);
          link.lookAt(weight.position);
          link.updateMatrix();
          // Every other link turned a quarter, as a chain's links lie.
          link.matrix.multiply(
            spin.makeRotationZ(n % 2 === 0 ? 0 : Math.PI / 2),
          );
          chain.setMatrixAt(index * links + n, link.matrix);
        }
      });
      chain.instanceMatrix.needsUpdate = true;
    },
    group,
  };
}
