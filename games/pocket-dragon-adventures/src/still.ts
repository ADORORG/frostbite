// Whether the player's device asks for motion to be kept down: the opening's film is not made or played, and choosing a dragon starts
// the run at once.
export const keepsStill = (): boolean =>
  globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
