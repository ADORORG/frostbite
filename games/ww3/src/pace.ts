// How long the last frame was, in seconds, for everything that moves by it: never under nothing and never over a twentieth. A browser may
// stamp the first frame with a time from before the page had finished starting, seconds back; let through, that ran the camera's easing
// backwards to a place that is no place, and nothing was ever seen again.
export const longestFrame = 0.05;
export const frameSeconds = (now: number, last: number): number => {
  const seconds = (now - last) / 1_000;
  return seconds > 0 ? Math.min(longestFrame, seconds) : 0;
};
