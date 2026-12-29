import type { BufferGeometry } from "three";

// What makes the Fate Gate's symbols bulge out: a flat face (a disc or a square of light) domed so its middle stands out toward the
// viewer by its radius, so stretching it along its depth swells it out like a lens; and a spring, so a symbol pops out past where it
// settles and wobbles back.

export function domed<Shape extends BufferGeometry>(
  shape: Shape,
  radius: number,
): Shape {
  const position = shape.getAttribute("position");
  for (let at = 0; at < position.count; at += 1) {
    const out = Math.min(
      1,
      (position.getX(at) ** 2 + position.getY(at) ** 2) / radius ** 2,
    );
    position.setZ(at, radius * (1 - out) ** 2);
  }
  position.needsUpdate = true;
  return shape;
}

export interface Spring {
  readonly value: number;
  // Moves toward `target` for `dt` seconds.
  to(target: number, dt: number): number;
  // A sudden push.
  kick(speed: number): void;
}

// Underdamped: pulled toward its target, it overshoots by about a fifth and settles in half a second.
export function createSpring(stiffness = 160, damping = 11): Spring {
  let value = 0;
  let speed = 0;
  return {
    get value() {
      return value;
    },
    kick(push) {
      speed += push;
    },
    to(target, dt) {
      const step = Math.min(dt, 1 / 20);
      speed += ((target - value) * stiffness - speed * damping) * step;
      value += speed * step;
      return value;
    },
  };
}
