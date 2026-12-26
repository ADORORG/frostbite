// Keeping up: the picture measures how long its frames take and, where a machine cannot keep up, asks less of it a step at a time: fewer
// pixels, and shadows drawn anew only every second or third frame. It goes down and never up again in a visit, so it never see-saws.
export interface Ease {
  // Draw the shadows anew once in so many frames.
  readonly shadowEvery: number;
  // How sharp, as a share of what was asked for.
  readonly sharp: number;
}

export const eases: readonly Ease[] = [
  { shadowEvery: 1, sharp: 1 },
  { shadowEvery: 2, sharp: 0.88 },
  { shadowEvery: 2, sharp: 0.76 },
  { shadowEvery: 3, sharp: 0.64 },
  { shadowEvery: 4, sharp: 0.52 },
];
// Slower than this on the whole (milliseconds a frame) is not keeping up; and how many frames are watched before saying so.
export const slowMs = 24;
export const watched = 50;
// A frame this long was not a slow frame: the page was hidden, or paused by the machine.
const away = 400;

export interface Pace {
  // Told how long the last frame took, answers how much to ask for.
  update(ms: number): Ease;
}

export function createPace(): Pace {
  let step = 0;
  let frames = 0;
  let sum = 0;
  return {
    update(ms) {
      if (ms > 0 && ms < away) {
        frames += 1;
        sum += ms;
      }
      if (frames >= watched) {
        if (sum / frames > slowMs) step = Math.min(eases.length - 1, step + 1);
        frames = 0;
        sum = 0;
      }
      return eases[step] ?? { shadowEvery: 1, sharp: 1 };
    },
  };
}

// A big screen has more pixels than any eye needs: no more of them than this are drawn. And however slow the machine, the picture is never
// coarser than this many dots to each of the page's (unless it was asked to be): lines would turn to stairs.
export const mostPixels = 2_600_000;
export const coarsest = 0.7;
export function ratioFor(
  width: number,
  height: number,
  asked: number,
  sharp: number,
): number {
  const most = Math.sqrt(mostPixels / Math.max(1, width * height));
  const full = Math.min(asked, most);
  return Math.max(Math.min(full, coarsest), full * sharp);
}
