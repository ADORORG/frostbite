import {
  CanvasTexture,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
} from "three";

import { whenBackRead } from "../../card/back.ts";
import { cardBack, cardFront } from "../../card/faces.ts";
import { cardHigh, cardWide } from "../../card/size.ts";
import { dressed } from "../treasures/looks.ts";

// A card, to hold up and turn over: stiff board with gilt edges and round corners, its front and back printed, and foil over both that runs
// through every colour as it is tipped to the light.
const [wide, high, round, thick] = [1, cardHigh / cardWide, 0.055, 0.016];

function outline(): Shape {
  const [x, y] = [wide / 2, high / 2];
  const line = new Shape();
  line.moveTo(-x + round, -y);
  line.lineTo(x - round, -y);
  line.absarc(x - round, -y + round, round, -Math.PI / 2, 0, false);
  line.lineTo(x, y - round);
  line.absarc(x - round, y - round, round, 0, Math.PI / 2, false);
  line.lineTo(-x + round, y);
  line.absarc(-x + round, y - round, round, Math.PI / 2, Math.PI, false);
  line.lineTo(-x, -y + round);
  line.absarc(-x + round, -y + round, round, Math.PI, Math.PI * 1.5, false);
  return line;
}

const foil = `
{
  vec3 toEye = normalize(vViewPosition);
  vec3 face_ = normalize(normal);
  vec2 p = vOwn.xy;
  float facing = dot(face_, toEye);
  // Little cut squares in the foil, each tipped its own way.
  vec2 cell = floor(p * 74.0);
  float own_ = fract(sin(dot(cell, vec2(41.3, 289.1))) * 45758.5);
  float band = p.x * 1.3 + p.y * 0.8 + toEye.x * 2.6 - toEye.y * 1.7 + 0.16 * own_;
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (band * 1.1 + vec3(0.0, 0.33, 0.67)));
  float sheen = pow(max(0.0, 1.0 - abs(fract(band * 0.5 + 0.5) - 0.5) * 3.2), 2.0);
  float glint = smoothstep(0.42, 0.10, length(fract(p * 74.0) - 0.5)) * step(0.95, own_) * pow(max(0.0, sin(band * 19.0 + own_ * 40.0)), 12.0);
  vec3 print_ = diffuseColor.rgb;
  float lum_ = dot(print_, vec3(0.3, 0.5, 0.2));
  totalEmissiveRadiance += print_ * 0.80 + rainbow * (0.05 + 0.34 * sheen) * (0.12 + lum_) + vec3(1.0) * glint * 0.7 * (1.0 - 0.4 * facing);
  diffuseColor.rgb *= 0.18;
}`;

function printed(from: HTMLCanvasElement): MeshStandardMaterial {
  const map = new CanvasTexture(from);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return dressed(
    new MeshStandardMaterial({ envMapIntensity: 0.7, map, roughness: 0.32 }),
    foil,
  );
}

export function cardModel(face: string): Group {
  const card = new Group();
  const line = outline();
  const board = new Mesh(
    new ExtrudeGeometry(line, {
      bevelEnabled: false,
      curveSegments: 10,
      depth: thick,
    }).translate(0, 0, -thick / 2),
    new MeshStandardMaterial({
      color: "#f0c060",
      metalness: 0.9,
      roughness: 0.28,
    }),
  );
  card.add(board);
  const sheet = new ShapeGeometry(line, 10);
  const at = sheet.getAttribute("position");
  const uv = sheet.getAttribute("uv");
  for (let k = 0; k < at.count; k += 1)
    uv.setXY(k, at.getX(k) / wide + 0.5, at.getY(k) / high + 0.5);
  const front = cardFront(face);
  const back = cardBack();
  if (front !== null) {
    const mesh = new Mesh(sheet, printed(front));
    mesh.position.z = thick / 2 + 0.0012;
    card.add(mesh);
  }
  if (back !== null) {
    const look = printed(back);
    whenBackRead(() => {
      look.map?.dispose();
      look.map = printed(cardBack() ?? back).map;
    });
    const mesh = new Mesh(sheet, look);
    mesh.position.z = -thick / 2 - 0.0012;
    mesh.rotation.y = Math.PI;
    card.add(mesh);
  }
  return card;
}
