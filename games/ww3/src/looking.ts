// Looking about: a drag over the picture (a mouse, or the thumb that is not walking) turns the camera round the player and tips it up or
// down, and so does a controller's right stick. What the page's own buttons, cards and small map are for is left to them.

export interface Looking {
  // Reads a controller's right stick for this frame.
  poll(pads: readonly (Pick<Gamepad, "axes"> | null)[]): void;
  // How far round (to the right) and up it has been turned since last asked, in radians.
  take(): readonly [number, number];
}

const own =
  "button, a, input, .pad-stick, .pad-buttons, .minimap, .counter, .card, .world, .stats";
const perPixel = 0.0062;
const perFrame = 0.045;
const dead = 0.18;

export function createLooking(surface: HTMLElement): Looking {
  let across = 0;
  let up = 0;
  let held: { id: number; x: number; y: number } | null = null;
  surface.addEventListener("pointerdown", (event) => {
    const { target } = event;
    if (held !== null || (target instanceof Element && target.closest(own)))
      return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  const move = (event: PointerEvent): void => {
    if (held?.id !== event.pointerId) return;
    across += (event.clientX - held.x) * perPixel;
    up += (held.y - event.clientY) * perPixel;
    held = { id: held.id, x: event.clientX, y: event.clientY };
  };
  const release = (event: PointerEvent): void => {
    if (held?.id === event.pointerId) held = null;
  };
  // On the window, so a drag that leaves the picture is still followed, and let go of wherever it ends.
  const page = surface.ownerDocument.defaultView;
  page?.addEventListener("pointermove", move);
  page?.addEventListener("pointerup", release);
  page?.addEventListener("pointercancel", release);
  page?.addEventListener("blur", () => {
    held = null;
  });
  return {
    poll(pads) {
      for (const pad of pads) {
        const x = pad?.axes[2] ?? 0;
        const y = pad?.axes[3] ?? 0;
        if (Math.abs(x) > dead) across += x * perFrame;
        if (Math.abs(y) > dead) up -= y * perFrame;
      }
    },
    take() {
      const turned = [across, up] as const;
      across = 0;
      up = 0;
      return turned;
    },
  };
}
