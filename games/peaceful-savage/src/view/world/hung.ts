// The looking glasses of the house, each hung on the wall beside where the rules have it: where it hangs (metres), the way it faces, how high
// its middle is, and its size.
export interface Hung {
  readonly high: number;
  readonly size: number;
  readonly turn: number;
  readonly x: number;
  readonly z: number;
}

const glass = (
  x: number,
  z: number,
  turn: number,
  high: number,
  size: number,
): Hung => ({ high, size, turn, x, z });

export const hung: Readonly<Record<string, Hung | undefined>> = {
  "hall-mirror": glass(2.86, 1.95, -Math.PI / 2, 1.3, 0.76),
  "kids-mirror": glass(-3.14, 12.6, -Math.PI / 2, 1.2, 1),
  "office-mirror": glass(7.72, 6.87, Math.PI, 1.52, 0.8),
  "parents-mirror": glass(3.14, 8.2, Math.PI / 2, 1.2, 1),
};
