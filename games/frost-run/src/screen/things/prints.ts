import {
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PlaneGeometry,
  Quaternion,
  type Scene,
  Vector3,
} from "three";

// What the snow remembers: every foot that comes down leaves its print, and every snowball the groove it rolled. The oldest goes as the newest
// comes, and all of them fill in slowly.
const most = 420;
const upright = new Vector3(0, 1, 0);

function dint(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext("2d");
  if (pen !== null) {
    const shade = pen.createRadialGradient(32, 32, 4, 32, 32, 30);
    shade.addColorStop(0, "rgba(255,255,255,1)");
    shade.addColorStop(0.6, "rgba(255,255,255,0.75)");
    shade.addColorStop(1, "rgba(255,255,255,0)");
    pen.fillStyle = shade;
    pen.fillRect(0, 0, 64, 64);
  }
  return new CanvasTexture(canvas);
}

export class Prints {
  private readonly mesh: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly depth: InstancedBufferAttribute;
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private filling = 0;

  constructor(scene: Scene) {
    const shape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.depth = new InstancedBufferAttribute(new Float32Array(most), 1);
    shape.setAttribute("depth", this.depth);
    const material = new MeshBasicMaterial({
      color: "#2c4f9c",
      depthWrite: false,
      map: dint(),
      polygonOffset: true,
      polygonOffsetFactor: -2,
      transparent: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float depth;\nvarying float vDepth;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvDepth = depth;",
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying float vDepth;",
        )
        .replace(
          "#include <map_fragment>",
          "#include <map_fragment>\ndiffuseColor.a *= vDepth;",
        );
    };
    this.mesh = new InstancedMesh(shape, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.clear();
  }

  mark(
    x: number,
    z: number,
    yaw: number,
    wide: number,
    long: number,
    depth: number,
  ): void {
    const k = this.next % most;
    this.next += 1;
    this.matrix.compose(
      this.at.set(x, 0.012 + (k % 7) * 0.0006, z),
      this.turn.setFromAxisAngle(upright, yaw),
      this.size.set(wide, 1, long),
    );
    this.mesh.setMatrixAt(k, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.depth.setX(k, depth);
    this.depth.needsUpdate = true;
  }

  // New snow, a little at a time.
  update(dt: number): void {
    this.filling += dt;
    if (this.filling < 0.25) return;
    const less = Math.exp(-this.filling * 0.07);
    this.filling = 0;
    for (let k = 0; k < most; k += 1)
      this.depth.setX(k, this.depth.getX(k) * less);
    this.depth.needsUpdate = true;
  }

  clear(): void {
    this.size.setScalar(0);
    this.matrix.compose(this.at, this.turn, this.size);
    for (let k = 0; k < most; k += 1) this.mesh.setMatrixAt(k, this.matrix);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
