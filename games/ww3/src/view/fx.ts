import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector3,
  type Camera,
  type Group,
} from "three";

// The cartoon bits of a big night: gold stars that burst from a hit, a ring of dust where a body lands, a huge burst of gold and purple
// for a finisher, confetti for a winner, and fountains of sparks at the stage as a wrestler comes out. One instanced mesh of little
// stars, each facing the camera, flying and fading on its own.

export interface Effects {
  // A burst of stars in the given colours (sparks off a fence, a splash of tears, the glint of a power-up), rising if `up` > 0.
  burst(
    at: Vector3,
    colours: readonly string[],
    count: number,
    up: number,
  ): void;
  // A column of flame, for the big entrances.
  flames(at: Vector3): void;
  hit(at: Vector3, big: boolean): void;
  slam(at: Vector3): void;
  confetti(): void;
  pyro(at: Vector3): void;
  update(dt: number, camera: Camera): void;
}

interface Spark {
  alive: number;
  life: number;
  readonly at: Vector3;
  readonly velocity: Vector3;
  size: number;
  spin: number;
  gravity: number;
  readonly colour: Color;
}

function starShape(): ShapeGeometry {
  const shape = new Shape();
  for (let point = 0; point < 10; point += 1) {
    const angle = (point / 10) * Math.PI * 2 + Math.PI / 2;
    const radius = point % 2 === 0 ? 1 : 0.45;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (point === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new ShapeGeometry(shape);
}

const gold = ["#ffd24a", "#fff3c0", "#ffb000"];
const party = [
  "#e0464a",
  "#f2c74a",
  "#3fb4e8",
  "#7a5af5",
  "#39c46a",
  "#ff7ab0",
];

export function createEffects(parent: Group, capacity = 320): Effects {
  const material = new MeshBasicMaterial({
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    transparent: true,
    vertexColors: false,
  });
  const mesh = new InstancedMesh(starShape(), material, capacity);
  mesh.frustumCulled = false;
  parent.add(mesh);
  const sparks: Spark[] = [];
  let seed = 7;
  const next = (): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
  const emit = (
    at: Vector3,
    count: number,
    speed: number,
    colours: readonly string[],
    size: number,
    gravity: number,
    life: number,
    up = 0,
  ): void => {
    for (let index = 0; index < count; index += 1) {
      if (sparks.length >= capacity) sparks.shift();
      const direction = new Vector3(
        next() - 0.5,
        next() - 0.5 + up,
        next() - 0.5,
      ).normalize();
      sparks.push({
        alive: 0,
        at: at.clone(),
        colour: new Color(colours[index % colours.length] ?? "#ffffff"),
        gravity,
        life: life * (0.7 + next() * 0.6),
        size: size * (0.6 + next() * 0.8),
        spin: (next() - 0.5) * 8,
        velocity: direction.multiplyScalar(speed * (0.5 + next())),
      });
    }
  };
  const dummy = new Object3D();
  const hidden = new Matrix4().makeScale(0, 0, 0);
  const facing = new Quaternion();
  const turn = new Quaternion();
  const zAxis = new Vector3(0, 0, 1);
  return {
    burst(at, colours, count, up) {
      emit(at, count, 3, colours, 0.09, 2.4, 0.7, up);
    },
    flames(at) {
      emit(at, 18, 2.2, ["#ff7a2a", "#ffd24a", "#ff3a1a"], 0.14, -4, 0.8, 6);
    },
    confetti() {
      for (let index = 0; index < 120; index += 1)
        emit(
          new Vector3((next() - 0.5) * 9, 6 + next() * 3, (next() - 0.5) * 9),
          1,
          0.6,
          party,
          0.07,
          1.2,
          4,
        );
    },
    hit(at, big) {
      emit(
        at,
        big ? 26 : 9,
        big ? 4.2 : 2.6,
        big ? [...gold, "#b48cff", "#ffffff"] : gold,
        big ? 0.16 : 0.1,
        2,
        big ? 0.9 : 0.45,
      );
    },
    pyro(at) {
      emit(at, 30, 5, ["#ffd24a", "#ff7a2a", "#fff3c0"], 0.08, 6, 1.1, 2.2);
    },
    slam(at) {
      for (let index = 0; index < 16; index += 1) {
        const angle = (index / 16) * Math.PI * 2;
        const spark: Spark = {
          alive: 0,
          at: at.clone().add(new Vector3(0, 0.05, 0)),
          colour: new Color("#f6ead2"),
          gravity: -0.4,
          life: 0.7,
          size: 0.2,
          spin: 1,
          velocity: new Vector3(
            Math.cos(angle) * 2.2,
            0.3,
            Math.sin(angle) * 2.2,
          ),
        };
        if (sparks.length >= capacity) sparks.shift();
        sparks.push(spark);
      }
    },
    update(dt, camera) {
      camera.getWorldQuaternion(facing);
      for (let index = sparks.length - 1; index >= 0; index -= 1) {
        const spark = sparks[index];
        if (spark === undefined) continue;
        spark.alive += dt;
        if (spark.alive >= spark.life) {
          sparks.splice(index, 1);
          continue;
        }
        spark.velocity.y -= spark.gravity * dt;
        spark.velocity.multiplyScalar(1 - dt * 1.4);
        spark.at.addScaledVector(spark.velocity, dt);
      }
      for (let index = 0; index < capacity; index += 1) {
        const spark = sparks[index];
        if (spark === undefined) {
          mesh.setMatrixAt(index, hidden);
          continue;
        }
        const fade = 1 - spark.alive / spark.life;
        dummy.position.copy(spark.at);
        dummy.quaternion
          .copy(facing)
          .multiply(turn.setFromAxisAngle(zAxis, spark.spin * spark.alive));
        dummy.scale.setScalar(spark.size * (0.4 + fade * 0.8));
        dummy.updateMatrix();
        mesh.setMatrixAt(index, dummy.matrix);
        mesh.setColorAt(index, spark.colour.clone().multiplyScalar(fade * 1.6));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    },
  };
}
