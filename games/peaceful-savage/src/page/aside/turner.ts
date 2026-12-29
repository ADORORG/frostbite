// Turning a thing that is held up: a drag, or the arrows, turns it; a scroll, a pinch, or + and - bring it nearer. Left alone it turns slowly by
// itself, until it is first touched; what is there to be read only sways, so that its front is always seen.
export type Idling = "still" | "sways" | "turns";

export interface Turner {
  readonly near: number;
  readonly over: number;
  readonly round: number;
  frame(dt: number): void;
  // A key heard: whether it was one of these.
  key(code: string, key: string): boolean;
  reset(idling: Idling): void;
}

const [farthest, nearest] = [0.75, 2.4];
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
const between = (value: number, least: number, most: number): number =>
  Math.max(least, Math.min(most, value));

export function createTurner(box: HTMLElement): Turner {
  let round = 0;
  let over = 0;
  let near = 1;
  let spin = 0;
  let touched = false;
  let swayed: number | null = null;
  let pinched = 0;
  const held = new Set<string>();
  const pointers = new Map<number, { x: number; y: number }>();
  const zoom = (by: number): void => {
    near = between(near * by, farthest, nearest);
  };
  const touch = (): void => {
    touched = true;
    swayed = null;
    spin = 0;
  };
  const tip = (by: number): void => {
    over = between(over + by, -steepest, steepest);
  };
  box.addEventListener("pointerdown", (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("button, label") !== null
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
  window.addEventListener("blur", () => {
    held.clear();
    pointers.clear();
  });
  return {
    frame(dt) {
      for (const code of held) {
        const [across, up] = turning[code] ?? [0, 0];
        round += across * dt * 2.4;
        tip(up * dt * 1.8);
      }
      if (pointers.size > 0) return;
      if (swayed !== null) {
        swayed += dt;
        round = -0.08 - 0.42 * Math.cos(swayed * 0.6);
      }
      round += spin * dt;
      if (touched) spin *= Math.exp(-dt * 2.2);
    },
    key(code, key) {
      if (code in turning) {
        held.add(code);
        touch();
      } else if (key === "+" || key === "=") zoom(1.15);
      else if (key === "-") zoom(1 / 1.15);
      else return false;
      return true;
    },
    get near() {
      return near;
    },
    get over() {
      return over;
    },
    reset(idling) {
      round = -0.5;
      over = 0.12;
      near = 1;
      spin = idling === "turns" ? 0.45 : 0;
      swayed = idling === "sways" ? 0 : null;
      touched = false;
      held.clear();
      pointers.clear();
    },
    get round() {
      return round;
    },
  };
}
