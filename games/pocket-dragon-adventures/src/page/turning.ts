// Turning what is held up close: a drag or the arrows turn it, a scroll, a pinch or + and - bring it nearer; left alone it turns slowly by
// itself (or, for a card, does not) until it is first touched.
export interface Turner {
  // How far it has been turned, round and over, in radians, and how near it is (1 is all of it).
  readonly at: () => {
    readonly near: number;
    readonly over: number;
    readonly round: number;
  };
  readonly touched: () => boolean;
  // Something else is held up, going round `spin` radians a second.
  readonly reset: (spin: number) => void;
  // A key pressed: true if it was one of its own.
  readonly key: (event: KeyboardEvent) => boolean;
  readonly update: (dt: number) => void;
  readonly drop: () => void;
}

const nearest = 2.4;
const farthest = 0.75;
const steepest = 1.45;
const turning: Readonly<Record<string, readonly [number, number]>> = {
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  KeyS: [0, 1],
  KeyW: [0, -1],
};

export function createTurner(box: HTMLElement): Turner {
  let round = 0;
  let over = 0;
  let near = 1;
  let spin = 0;
  let touched = false;
  let pinched = 0;
  const held = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  const zoom = (by: number): void => {
    near = Math.max(farthest, Math.min(nearest, near * by));
  };
  const tip = (by: number): void => {
    over = Math.max(-steepest, Math.min(steepest, over + by));
  };
  const touch = (): void => {
    touched = true;
    spin = 0;
  };
  box.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    if (
      event.target instanceof Element &&
      event.target.closest("button, label")
    )
      return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinched = 0;
    touch();
  });
  box.addEventListener("pointermove", (event) => {
    const was = pointers.get(event.pointerId);
    if (was === undefined) return;
    const dx = event.clientX - was.x;
    const dy = event.clientY - was.y;
    was.x = event.clientX;
    was.y = event.clientY;
    if (pointers.size > 1) {
      const [a, b] = [...pointers.values()];
      if (a === undefined || b === undefined) return;
      const apart = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinched > 0) zoom(apart / pinched);
      pinched = apart;
      return;
    }
    round += dx * 0.011;
    tip(dy * 0.009);
    spin = dx * 0.4;
  });
  for (const type of ["pointerup", "pointercancel", "pointerleave"] as const)
    box.addEventListener(type, (event) => {
      pointers.delete(event.pointerId);
      pinched = 0;
    });
  box.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      zoom(Math.exp(-event.deltaY * 0.0016));
    },
    { passive: false },
  );
  window.addEventListener("keyup", (event) => held.delete(event.code), true);
  return {
    at: () => ({ near, over, round }),
    drop() {
      held.clear();
      pointers.clear();
    },
    key(event) {
      if (event.code in turning) {
        held.add(event.code);
        touch();
      } else if (event.key === "+" || event.key === "=") zoom(1.15);
      else if (event.key === "-") zoom(1 / 1.15);
      else return false;
      return true;
    },
    reset(slowly) {
      round = -0.5;
      over = 0.12;
      near = 1;
      spin = slowly;
      touched = false;
    },
    touched: () => touched,
    update(dt) {
      for (const code of held) {
        const way = turning[code];
        if (way === undefined) continue;
        round += way[0] * dt * 2.4;
        tip(way[1] * dt * 1.8);
      }
      if (pointers.size > 0) return;
      round += spin * dt;
      if (touched) spin *= Math.exp(-dt * 2.2);
    },
  };
}
