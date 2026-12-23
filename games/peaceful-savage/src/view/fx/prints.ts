import {
  AdditiveBlending,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

// The prints the lead's feet leave. Once the tree has woken, each one shines gold a while, as if the colour were coming back where they
// walk; out of the pond, they are wet for a few steps. The oldest is used again.
export interface Prints {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  step(at: Vector3, yaw: number, left: boolean, kind: "gold" | "wet"): void;
  update(dt: number): void;
}

const many = 36;
const fade = { gold: 0.2, wet: 0.14 } as const;

export function createPrints(): Prints {
  const looks = new InstancedBufferAttribute(new Float32Array(many * 2), 2);
  const shape = new PlaneGeometry(0.15, 0.3).rotateX(-Math.PI / 2);
  shape.setAttribute("look", looks);
  const mesh = new InstancedMesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 vAt; varying vec2 vLook;
void main() {
  vec2 p = (vAt - 0.5) * vec2(1.0, 2.0); p.x += 0.07 * sin(vAt.y * 3.0);
  // The ball of the foot and the heel, with a rim of light round each.
  float ball = length((p - vec2(0.0, 0.34)) / vec2(0.36, 0.52)); float heel = length((p + vec2(0.0, 0.62)) / vec2(0.27, 0.27));
  float d = min(ball, heel); float inside = smoothstep(1.0, 0.72, d); float rim = smoothstep(0.22, 0.0, abs(d - 0.86));
  vec3 tint = mix(vec3(1.0, 0.42, 0.05), vec3(0.12, 0.22, 0.42), vLook.y);
  float light = (inside * 0.3 + rim * 0.5) * vLook.x * vLook.x;
  gl_FragColor = vec4(tint * light, 1.0);
  #include <colorspace_fragment>
}`,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      transparent: true,
      vertexShader: `attribute vec2 look; varying vec2 vAt; varying vec2 vLook;
void main() { vAt = uv; vLook = look; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    }),
    many,
  );
  mesh.frustumCulled = false;
  mesh.name = "prints";
  const [matrix, turn, one] = [
    new Matrix4(),
    new Quaternion(),
    new Vector3(1, 1, 1),
  ];
  const upright = new Vector3(0, 1, 0);
  for (let k = 0; k < many; k += 1)
    mesh.setMatrixAt(k, matrix.makeScale(0, 0, 0));
  let next = 0;
  return {
    mesh,
    step(at, yaw, left, kind) {
      const side = left ? 0.1 : -0.1;
      turn.setFromAxisAngle(upright, yaw + Math.PI);
      matrix.compose(
        new Vector3(
          at.x + Math.cos(yaw) * side,
          at.y + 0.022,
          at.z - Math.sin(yaw) * side,
        ),
        turn,
        one,
      );
      mesh.setMatrixAt(next, matrix);
      mesh.instanceMatrix.needsUpdate = true;
      looks.setXY(next, 1, kind === "wet" ? 1 : 0);
      looks.needsUpdate = true;
      next = (next + 1) % many;
    },
    update(dt) {
      let any = false;
      for (let k = 0; k < many; k += 1) {
        const lit = looks.getX(k);
        if (lit <= 0) continue;
        any = true;
        looks.setX(
          k,
          Math.max(0, lit - dt * (looks.getY(k) > 0 ? fade.wet : fade.gold)),
        );
      }
      mesh.visible = any;
      if (any) looks.needsUpdate = true;
    },
  };
}
