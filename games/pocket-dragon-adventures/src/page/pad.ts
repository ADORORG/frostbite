// The thumb pad on a touch screen: wherever a thumb lands to steer, a ring appears under it with a knob that follows the drag (out to its
// rim, warming when the drag is far enough to run), and it goes when the thumb lifts. The steering itself is worked out by the controls;
// this only shows it. Drag past the ring and the ring follows the thumb. Until the first drag, the styles show it waiting as a hint.
export interface Pad {
  show(x: number, y: number): void;
  // Where the thumb is from the ring's middle (pixels, right and down), and whether that is far enough to run.
  move(x: number, y: number, fast: boolean): void;
  hide(): void;
}

// How far the knob travels from the middle, in pixels.
export const knobReach = 44;

export function createPad(pad: HTMLElement | null): Pad {
  const knob = pad?.querySelector<HTMLElement>(".thumb-knob") ?? null;
  const parent = (): DOMRect | undefined =>
    pad?.parentElement?.getBoundingClientRect();
  return {
    hide() {
      // The waiting hint stays until a thumb first steers.
      if (pad === null || pad.dataset.hint === "true") return;
      pad.hidden = true;
      if (knob !== null) knob.style.transform = "";
    },
    move(x, y, fast) {
      if (pad === null || knob === null) return;
      const far = Math.hypot(x, y);
      const k = far > knobReach ? knobReach / far : 1;
      knob.style.transform = `translate(${String(Math.round(x * k))}px, ${String(Math.round(y * k))}px)`;
      pad.dataset.fast = String(fast);
    },
    show(x, y) {
      if (pad === null) return;
      const box = parent();
      pad.style.left = `${String(Math.round(x - (box?.left ?? 0)))}px`;
      pad.style.top = `${String(Math.round(y - (box?.top ?? 0)))}px`;
      pad.dataset.fast = "false";
      // Once a thumb has steered, the waiting hint is not shown again.
      pad.dataset.hint = "false";
      if (knob !== null) knob.style.transform = "";
      pad.hidden = false;
    },
  };
}
