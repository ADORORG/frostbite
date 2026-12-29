// The item at `at` in a list the caller knows is that long (a court, a front, a waypoint): a wrong index is a bug, so it throws rather
// than quietly standing in a default.
export function pick<T>(list: readonly T[], at: number): T {
  const found = list[at];
  if (found === undefined) throw new RangeError(`no item ${String(at)}`);
  return found;
}
