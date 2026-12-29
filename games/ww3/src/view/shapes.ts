import {
  BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// The few shapes every sculpted thing is pressed from, made once each and shared (scaled per use).

const shapes = new Map<string, BufferGeometry>();

function shared(key: string, make: () => BufferGeometry): BufferGeometry {
  const found = shapes.get(key);
  if (found !== undefined) return found;
  const made = make();
  shapes.set(key, made);
  return made;
}

export const ball = (detail = 1): BufferGeometry =>
  shared(
    `ball${String(detail)}`,
    () => new SphereGeometry(1, 10 + detail * 6, 8 + detail * 4),
  );
export const pill = (): BufferGeometry =>
  shared("pill", () => new CapsuleGeometry(1, 1, 6, 14));
export const tube = (): BufferGeometry =>
  shared("tube", () => new CylinderGeometry(1, 1, 1, 14, 1));
export const cone = (): BufferGeometry =>
  shared("cone", () => new ConeGeometry(1, 1, 14, 1));
export const box = (): BufferGeometry =>
  shared("box", () => new RoundedBoxGeometry(1, 1, 1, 3, 0.12));
export const ring = (): BufferGeometry =>
  shared("ring", () => new TorusGeometry(1, 0.22, 8, 20));
export const coil = (): BufferGeometry =>
  shared("coil", () => new TorusGeometry(1, 0.42, 5, 8));
