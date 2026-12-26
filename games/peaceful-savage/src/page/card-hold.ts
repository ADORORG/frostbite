// A card held in the hand: it tips toward the pointer, its foil runs as it tips, and a tap turns it over. The style sheet does the moving
// (`cards.css`); this only says how far.
export interface Held {
  // The front to the player again.
  face(): void;
  // Fitted to a picture of another shape; only the card itself turns and tips.
  fit(size: readonly [number, number], turns: boolean): void;
  // Turned over.
  over(): void;
}

const most = 16;

export function holdCard(holder: HTMLElement, card: HTMLElement): Held {
  let turned = 0;
  let turns = true;
  let lean = 0;
  const set = (name: string, value: string): void => {
    card.style.setProperty(name, value);
  };
  const show = (tip: number, shine: number, foil: number): void => {
    set("--turn", `${String(turned * 180 + lean)}deg`);
    set("--tip", `${tip.toFixed(1)}deg`);
    set("--shine", `${shine.toFixed(0)}%`);
    set("--foil", foil.toFixed(2));
  };
  const still = (): void => {
    lean = 0;
    show(0, 50, 0.35);
  };
  const over = (): void => {
    if (!turns) return;
    turned += 1;
    still();
  };
  holder.addEventListener("pointermove", (event) => {
    if (!turns) return;
    const box = holder.getBoundingClientRect();
    const x = (event.clientX - box.left) / Math.max(1, box.width) - 0.5;
    const y = (event.clientY - box.top) / Math.max(1, box.height) - 0.5;
    lean = Math.round(x * most * 2);
    show(-y * most, 50 + x * 110 + y * 30, 0.45 + Math.hypot(x, y) * 0.7);
  });
  holder.addEventListener("pointerleave", still);
  card.addEventListener("click", over);
  return {
    face() {
      turned += turned % 2;
      still();
    },
    fit(size, may) {
      turns = may;
      set("--wide", String(size[0] / size[1]));
      if (!may) turned += turned % 2;
      still();
    },
    over,
  };
}
