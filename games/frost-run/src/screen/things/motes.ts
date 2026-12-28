import {
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  type Scene,
  Vector3,
} from "three";

import { smooth } from "../move/springs.ts";

// What is taken does not simply vanish: its light goes up in an arc and home to its lantern, leaving sparks behind it.
interface Mote {
  readonly mesh: Mesh<OctahedronGeometry, MeshBasicMaterial>;
  readonly from: Vector3;
  readonly to: Vector3;
  t: number;
  shed: number;
}

const long = 0.95;

export class Motes {
  private readonly motes: readonly Mote[];
  private next = 0;

  constructor(
    scene: Scene,
    private readonly spark: (at: Vector3, colour: string) => void,
  ) {
    const shape = new OctahedronGeometry(0.17, 0);
    this.motes = Array.from({ length: 10 }, () => {
      const mesh = new Mesh(
        shape,
        new MeshBasicMaterial({
          blending: AdditiveBlending,
          depthWrite: false,
          fog: false,
          transparent: true,
        }),
      );
      mesh.visible = false;
      scene.add(mesh);
      return { from: new Vector3(), mesh, shed: 0, t: 1, to: new Vector3() };
    });
  }

  send(
    from: Vector3,
    to: readonly [x: number, y: number, z: number],
    colour: string,
  ): void {
    const mote = this.motes[this.next % this.motes.length];
    this.next += 1;
    if (mote === undefined) return;
    mote.from.copy(from);
    mote.to.set(...to);
    mote.t = 0;
    mote.mesh.material.color.set(colour);
    mote.mesh.visible = true;
  }

  update(dt: number): void {
    for (const mote of this.motes) {
      if (!mote.mesh.visible) continue;
      mote.t += dt / long;
      const { from, mesh, to } = mote;
      mesh.position.lerpVectors(from, to, smooth(mote.t));
      mesh.position.y += Math.sin(Math.PI * Math.min(1, mote.t)) * 3.4;
      mesh.rotation.y += dt * 14;
      mesh.scale.setScalar(1.3 - mote.t * 0.5);
      mote.shed += dt;
      if (mote.shed > 0.035) {
        mote.shed = 0;
        this.spark(mesh.position, `#${mesh.material.color.getHexString()}`);
      }
      if (mote.t >= 1) mesh.visible = false;
    }
  }
}
