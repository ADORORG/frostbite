import {
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
} from "three";

// Flat things with a front and a back: the cards of the family's deck, and their photographs in frames.
export const pictureOf = (canvas: HTMLCanvasElement | null): Texture | null => {
  if (canvas === null) return null;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

export function sheetOf(
  wide: number,
  high: number,
  paint: (pen: CanvasRenderingContext2D) => void,
): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const pen = canvas.getContext("2d");
  if (pen === null) return null;
  paint(pen);
  return canvas;
}

const rounded = (wide: number, high: number, round: number): Shape => {
  const [x, y] = [wide / 2, high / 2];
  const shape = new Shape();
  shape.moveTo(-x + round, -y);
  shape.lineTo(x - round, -y);
  shape.quadraticCurveTo(x, -y, x, -y + round);
  shape.lineTo(x, y - round);
  shape.quadraticCurveTo(x, y, x - round, y);
  shape.lineTo(-x + round, y);
  shape.quadraticCurveTo(-x, y, -x, y - round);
  shape.lineTo(-x, -y + round);
  shape.quadraticCurveTo(-x, -y, -x + round, -y);
  return shape;
};

// A face cut to a shape, its picture laid from edge to edge.
function face(wide: number, high: number, round: number): BufferGeometry {
  const made = new ShapeGeometry(rounded(wide, high, round), 10);
  const at = made.getAttribute("position");
  made.setAttribute(
    "uv",
    new Float32BufferAttribute(
      Array.from({ length: at.count }, (_, k) => [
        at.getX(k) / wide + 0.5,
        at.getY(k) / high + 0.5,
      ]).flat(),
      2,
    ),
  );
  return made;
}

// A card with gold on its edge: `front` and `back` are what is printed on it.
export function cardWith(
  front: HTMLCanvasElement | null,
  back: HTMLCanvasElement | null,
): Group {
  const group = new Group();
  const [wide, high, thick] = [0.72, 1.02, 0.014];
  const print = (picture: HTMLCanvasElement | null): MeshPhysicalMaterial =>
    new MeshPhysicalMaterial({
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
      map: pictureOf(picture),
      roughness: 0.42,
    });
  const edge = new Mesh(
    new ExtrudeGeometry(rounded(wide, high, 0.06), {
      bevelEnabled: false,
      curveSegments: 10,
      depth: thick,
    }).translate(0, 0, -thick / 2),
    new MeshStandardMaterial({
      color: "#e9b04a",
      metalness: 0.9,
      roughness: 0.28,
    }),
  );
  const one = new Mesh(face(wide * 0.985, high * 0.99, 0.056), print(front));
  one.position.z = thick / 2 + 0.0012;
  const other = new Mesh(face(wide * 0.985, high * 0.99, 0.056), print(back));
  other.rotation.y = Math.PI;
  other.position.z = -thick / 2 - 0.0012;
  group.add(edge, one, other);
  return group;
}

// A photograph in a gilt frame with a mount round it, behind glass; its back is brown paper, with what somebody wrote on it.
export function framedWith(
  picture: HTMLCanvasElement | null,
  back: HTMLCanvasElement | null,
  wide: number,
  high: number,
): Group {
  const group = new Group();
  const outline = rounded(wide + 0.17, high + 0.17, 0.05);
  outline.holes.push(rounded(wide, high, 0.02));
  const frame = new Mesh(
    new ExtrudeGeometry(outline, {
      bevelSegments: 5,
      bevelSize: 0.022,
      bevelThickness: 0.028,
      curveSegments: 10,
      depth: 0.035,
    }).translate(0, 0, -0.01),
    new MeshPhysicalMaterial({
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
      color: "#c98a3a",
      metalness: 0.85,
      roughness: 0.32,
    }),
  );
  const photo = new Mesh(
    new PlaneGeometry(wide, high),
    new MeshStandardMaterial({
      map: pictureOf(picture),
      roughness: 0.62,
    }),
  );
  const glass = new Mesh(
    new PlaneGeometry(wide, high),
    new MeshPhysicalMaterial({
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      opacity: 0.07,
      roughness: 0.04,
      transparent: true,
    }),
  );
  glass.position.z = 0.012;
  const paper = new Mesh(
    new PlaneGeometry(wide + 0.12, high + 0.12),
    new MeshStandardMaterial({
      map: pictureOf(back),
      roughness: 0.95,
      side: DoubleSide,
    }),
  );
  paper.rotation.y = Math.PI;
  paper.position.z = -0.03;
  group.add(frame, photo, glass, paper);
  return group;
}
