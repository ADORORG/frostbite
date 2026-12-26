import {
  AdditiveBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  type Vector3,
} from "three";

// Rings running out over the water from where a foot went in.
export interface Ripples {
  readonly group: Group;
  ring(at: Vector3, hard: number): void;
  update(dt: number): void;
}

const many = 8;
const lasts = 1.5;

export function createRipples(): Ripples {
  const group = new Group();
  group.name = "ripples";
  const shape = new RingGeometry(0.955, 1, 48).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: many }, () => {
    const mesh = new Mesh(
      shape,
      new MeshBasicMaterial({
        blending: AdditiveBlending,
        color: "#9fc8ff",
        depthWrite: false,
        transparent: true,
      }),
    );
    mesh.visible = false;
    group.add(mesh);
    return { age: lasts, hard: 0, mesh };
  });
  let next = 0;
  return {
    group,
    ring(at, hard) {
      const one = rings[next];
      next = (next + 1) % many;
      if (one === undefined) return;
      one.age = 0;
      one.hard = hard;
      one.mesh.position.copy(at);
    },
    update(dt) {
      for (const one of rings) {
        one.age += dt;
        const u = one.age / lasts;
        one.mesh.visible = u < 1;
        if (u >= 1) continue;
        const wide = 0.08 + (0.75 + one.hard * 0.7) * (1 - (1 - u) ** 2);
        one.mesh.scale.set(wide, 1, wide);
        one.mesh.material.opacity = 0.34 * (1 - u) ** 1.4;
      }
    },
  };
}
