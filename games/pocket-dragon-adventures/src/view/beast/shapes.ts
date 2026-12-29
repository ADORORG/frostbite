import { pawFL, pawFR, type Stance } from "./stance.ts";

// The curves the antics are drawn with: waves, humps and arrivals over an antic's time (0 to 1), and a word to both front paws.
export const wave = (t: number, times: number): number =>
  Math.sin(t * Math.PI * 2 * times);
// A smooth hump, up and down again between `from` and `to`.
export const hump = (t: number, from: number, to: number): number => {
  const u = (t - from) / (to - from);
  return u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI) ** 2;
};
// Getting there: past the mark, back, and still, over `long` from `from`.
export const arrive = (t: number, from: number, long: number): number => {
  const u = (t - from) / long;
  return u <= 0 ? 0 : 1 - Math.exp(-4.6 * u) * Math.cos(u * 4.2);
};

export function frontPaws(
  s: Stance,
  set: (paw: Stance["paws"][number], side: number) => void,
) {
  [pawFL, pawFR].forEach((index, side) => {
    const paw = s.paws[index];
    if (paw !== undefined) set(paw, side);
  });
}
