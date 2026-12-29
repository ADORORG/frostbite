import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

// A trail of light: a ribbon hung along where something bright has just been, turned to face whoever looks, white-hot at its head and
// going over into two colours as it thins out to nothing. It is worked out from the way itself, so it lies right however slow the frames.

const parts = 96;

export interface Comet {
  readonly mesh: Mesh;
  // `was(s)`: where it was `s` seconds ago. `lasts`: how long its tail is, in seconds. `much`: how bright (0 to 1).
  update(now: {
    readonly colours: readonly string[];
    readonly eye: Vector3;
    readonly lasts: number;
    readonly much: number;
    readonly time: number;
    readonly was: (seconds: number) => Vector3;
    readonly wide: number;
  }): void;
}

export function createComet(): Comet {
  const places = new BufferAttribute(new Float32Array((parts + 1) * 6), 3);
  places.setUsage(DynamicDrawUsage);
  const along = new Float32Array((parts + 1) * 4);
  const order: number[] = [];
  for (let n = 0; n <= parts; n += 1) {
    along.set([n / parts, 0, n / parts, 1], n * 4);
    if (n < parts)
      order.push(n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 2, n * 2 + 1, n * 2 + 3);
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", places);
  shape.setAttribute("uv", new BufferAttribute(along, 2));
  shape.setIndex(order);
  const own = new Color();
  const other = new Color();
  const much = { value: 0 };
  const clock = { value: 0 };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      blending: AdditiveBlending,
      depthWrite: false,
      fragmentShader: `varying vec2 at; varying float near; uniform vec3 own; uniform vec3 other; uniform float much; uniform float clock;
        void main() {
          float across = abs(at.y - 0.5) * 2.0;
          float core = pow(max(0.0, 1.0 - across), 3.0);
          float veil = pow(max(0.0, 1.0 - across), 1.2);
          // Finer threads of light running along in it.
          float thread = 0.6 + 0.4 * sin(at.y * 34.0 + at.x * 26.0 - clock * 9.0);
          float left = pow(max(0.0, 1.0 - at.x), 1.5) * smoothstep(0.0, 0.05, at.x);
          vec3 hue = mix(own, other, smoothstep(0.15, 0.8, at.x));
          vec3 lit = hue * veil * thread * 0.7 + mix(vec3(1.0), hue, smoothstep(0.0, 0.16, at.x)) * core * 1.0;
          gl_FragColor = vec4(lit * left * much * near, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      transparent: true,
      uniforms: { clock, much, other: { value: other }, own: { value: own } },
      // What comes right up to the camera fades, so it never fills the picture.
      vertexShader: `varying vec2 at; varying float near;
        void main() { at = uv; vec4 seen = modelViewMatrix * vec4(position, 1.0); near = smoothstep(1.0, 3.6, -seen.z); gl_Position = projectionMatrix * seen; }`,
    }),
  );
  mesh.frustumCulled = false;
  const spots = Array.from({ length: parts + 1 }, () => new Vector3());
  const way = new Vector3();
  const to = new Vector3();
  return {
    mesh,
    update({ colours, eye, lasts, much: bright, time, was, wide }) {
      mesh.visible = bright > 0.002;
      if (!mesh.visible) return;
      own.set(colours[0] ?? "#9ff6ff");
      other.set(colours[1] ?? "#ff8a3a");
      much.value = bright;
      clock.value = time;
      spots.forEach((spot, n) => spot.copy(was((n / parts) * lasts)));
      spots.forEach((spot, n) => {
        const a = spots[Math.max(0, n - 1)] ?? spot;
        const b = spots[Math.min(parts, n + 1)] ?? spot;
        way.subVectors(a, b);
        to.subVectors(eye, spot);
        way.cross(to);
        const long = way.length();
        const left = 1 - n / parts;
        const half = wide * (0.25 + 0.75 * left) * Math.min(1, n / 7);
        way.multiplyScalar(long > 1e-6 ? half / long : 0);
        places.setXYZ(n * 2, spot.x - way.x, spot.y - way.y, spot.z - way.z);
        places.setXYZ(
          n * 2 + 1,
          spot.x + way.x,
          spot.y + way.y,
          spot.z + way.z,
        );
      });
      places.needsUpdate = true;
    },
  };
}
