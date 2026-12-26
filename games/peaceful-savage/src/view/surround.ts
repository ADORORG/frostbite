import {
  BackSide,
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from "three";

// What shines on everything from all round, and shows in whatever is polished: the night (deep violet overhead, teal along the edge of
// the world, warm from the lit ground), a cold window of moonlight high on one side, and the long warm lights of home on the other. It is
// drawn once, as the stage is made, and kept as one small soft picture.
export function surroundOf(renderer: WebGLRenderer): Texture | null {
  const scene = new Scene();
  scene.add(
    new Mesh(
      new SphereGeometry(20, 24, 16),
      new ShaderMaterial({
        fragmentShader: `varying vec3 vWay;
void main() {
  float up = normalize(vWay).y;
  vec3 sky = mix(vec3(0.16, 0.30, 0.42), vec3(0.17, 0.13, 0.42), smoothstep(0.0, 0.6, up));
  vec3 ground = mix(vec3(0.30, 0.20, 0.16), vec3(0.12, 0.09, 0.10), smoothstep(0.0, -0.7, up));
  gl_FragColor = vec4(up > 0.0 ? sky : ground, 1.0);
}`,
        side: BackSide,
        vertexShader: `varying vec3 vWay;
void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      }),
    ),
  );
  const lamp = (
    colour: string,
    much: number,
    size: readonly [number, number, number],
    at: readonly [number, number, number],
  ): void => {
    const material = new MeshBasicMaterial({ color: colour });
    material.color.multiplyScalar(much);
    const mesh = new Mesh(new BoxGeometry(...size), material);
    mesh.position.set(...at);
    scene.add(mesh);
  };
  lamp("#c4d2ff", 9, [5, 0.4, 3], [-6, 9, -7]);
  lamp("#ffc98a", 7, [0.4, 1.6, 8], [10, 2.6, 2]);
  lamp("#ffb469", 6, [7, 1, 0.4], [-2, 1.6, 11]);
  lamp("#ffdcae", 5, [3, 0.3, 3], [2, 8, 5]);
  try {
    const maker = new PMREMGenerator(renderer);
    const made = maker.fromScene(scene, 0.035).texture;
    maker.dispose();
    return made;
  } catch {
    // Where it cannot be made, things are lit by the lamps alone.
    return null;
  }
}
