// A number of a list, and 0 past its end.
export const num = (from: ArrayLike<number>, at: number): number =>
  from[at] ?? 0;
