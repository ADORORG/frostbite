import type { Character } from "./characters.ts";
import type { Figure } from "./figure.ts";

// Running: the body springs up between the footfalls, rolls from foot to foot, turns with the stride, and the arms go the other way.
// `drive` is how much it is running, 0 to 1, and `stride` where in the stride it is.
export function goAbout(
  figure: Figure,
  character: Character,
  drive: number,
  stride: number,
  speed: number,
  airborne: boolean,
): void {
  const turn = stride * Math.PI * 2;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  if (character.quad) {
    // A gallop: the back bends and stretches, front and hind by turns.
    figure.shift("root", 0, (0.5 + 0.5 * s) * character.bounce * drive, 0);
    figure.turn("root", c * 0.13 * drive);
    figure.turn("neck", (0.18 - c * 0.2) * drive);
    figure.turn("head", c * 0.1 * drive - 0.1 * drive);
    figure.stretch("body", 1, 1 + s * 0.04 * drive);
  } else {
    const spring = Math.abs(Math.sin(turn + 0.6));
    figure.shift(
      "root",
      s * 0.018 * drive,
      spring * character.bounce * drive,
      0,
    );
    figure.turn(
      "body",
      character.lean * drive,
      s * 0.22 * drive,
      -c * character.roll * drive,
    );
    figure.stretch(
      "body",
      1 - 0.05 * spring * drive,
      1 + 0.07 * spring * drive,
    );
    figure.turn(
      "head",
      -character.lean * 0.7 * drive,
      -s * 0.16 * drive,
      c * character.roll * 0.7 * drive,
    );
    for (const [side, way] of [
      ["L", 1],
      ["R", -1],
    ] as const) {
      const swing = c * way * character.swing * drive;
      figure.turn(`arm.${side}`, swing, 0, way * 0.28 * drive);
      figure.turn(`fore.${side}`, (-character.elbow + swing * 0.5) * drive);
    }
    if (speed > 1 && !airborne)
      figure.both("wing", 0, 0.2 * drive, (-0.25 + 0.18 * s) * drive);
  }
}
