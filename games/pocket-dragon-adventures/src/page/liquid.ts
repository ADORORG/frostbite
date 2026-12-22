// The buttons are drops of clear glass that answer the hand: their shine slides to wherever the pointer is over them, they lean toward it,
// give under a press and spring back, and a ring runs out from where they were touched. This only tells the stylesheet (`liquid.css`) where
// the hand is; the looks are all there. One pair of ears for the whole page, so buttons made later answer too.
const drops = "button, [role='button']";

function dropAt(event: Event): HTMLElement | null {
  const { target } = event;
  if (!(target instanceof Element)) return null;
  const drop = target.closest(drops);
  return drop instanceof HTMLElement ? drop : null;
}

// Where the hand is on a drop: across and down it (0 to 1).
export function placeOn(
  drop: HTMLElement,
  x: number,
  y: number,
): { readonly across: number; readonly down: number } {
  const box = drop.getBoundingClientRect();
  const share = (at: number, from: number, size: number): number =>
    size > 0 ? Math.max(0, Math.min(1, (at - from) / size)) : 0.5;
  return {
    across: share(x, box.left, box.width),
    down: share(y, box.top, box.height),
  };
}

function lean(drop: HTMLElement, across: number, down: number): void {
  drop.style.setProperty("--at-x", `${(across * 100).toFixed(1)}%`);
  drop.style.setProperty("--at-y", `${(down * 100).toFixed(1)}%`);
  drop.style.setProperty("--lean-x", (across * 2 - 1).toFixed(3));
  drop.style.setProperty("--lean-y", (down * 2 - 1).toFixed(3));
}

function settle(drop: HTMLElement): void {
  drop.classList.remove("pressed");
  drop.style.setProperty("--lean-x", "0");
  drop.style.setProperty("--lean-y", "0");
}

function ripple(drop: HTMLElement): void {
  drop.classList.remove("rippling");
  void drop.offsetWidth;
  drop.classList.add("rippling");
}

export function attachLiquid(page: Document): void {
  let under: HTMLElement | null = null;
  const leave = (): void => {
    if (under !== null) settle(under);
    under = null;
  };
  page.addEventListener("pointermove", (event) => {
    const drop = dropAt(event);
    if (drop !== under) leave();
    under = drop;
    if (drop === null) return;
    const { across, down } = placeOn(drop, event.clientX, event.clientY);
    lean(drop, across, down);
  });
  page.addEventListener("pointerdown", (event) => {
    const drop = dropAt(event);
    if (drop === null) return;
    under = drop;
    const { across, down } = placeOn(drop, event.clientX, event.clientY);
    lean(drop, across, down);
    drop.classList.add("pressed");
    ripple(drop);
  });
  for (const kind of ["pointerup", "pointercancel", "pointerleave"] as const)
    page.addEventListener(kind, leave);
  // Pressed from the keyboard, it gives and rings from its middle.
  page.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const drop = dropAt(event);
    if (drop === null || event.repeat) return;
    lean(drop, 0.5, 0.5);
    ripple(drop);
  });
}
