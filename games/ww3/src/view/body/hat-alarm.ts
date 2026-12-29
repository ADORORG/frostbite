import { ball, cone, pill, tube } from "../shapes.ts";
import type { Put } from "./kit.ts";

// A twin-bell alarm clock, standing on two feet on top of the head: always five to whatever it is time for.
export function alarmOf(put: Put, colour: string): void {
  const flat: [number, number, number] = [Math.PI / 2, 0, 0];
  const brass = "#f2c74a";
  put(
    tube(),
    { colour },
    { at: [0, 1.72, 0], size: [0.86, 0.6, 0.86], turn: flat },
  );
  put(
    tube(),
    { colour: "#fff8e6", shine: 0.25 },
    { at: [0, 1.72, 0.3], size: [0.72, 0.06, 0.72], turn: flat },
  );
  for (let hour = 0; hour < 12; hour += 1) {
    const a = (hour / 12) * Math.PI * 2;
    put(
      ball(1),
      { colour: "#2a1a14" },
      {
        at: [Math.sin(a) * 0.58, 1.72 + Math.cos(a) * 0.58, 0.34],
        size: hour % 3 === 0 ? [0.075, 0.075, 0.03] : [0.045, 0.045, 0.03],
      },
    );
  }
  for (const [turn, long, wide] of [
    [0.52, 0.46, 0.05],
    [0, 0.34, 0.07],
  ] as const)
    put(
      pill(),
      { colour: "#c8202c" },
      {
        at: [
          -Math.sin(turn) * long * 0.5,
          1.72 + Math.cos(turn) * long * 0.5,
          0.36,
        ],
        size: [wide, long * 0.5, 0.03],
        turn: [0, 0, turn],
      },
    );
  put(
    ball(1),
    { colour: brass, metal: 1 },
    { at: [0, 1.72, 0.38], size: [0.08, 0.08, 0.04] },
  );
  for (const side of [-1, 1]) {
    put(
      ball(2),
      { colour: brass, metal: 1 },
      {
        at: [side * 0.5, 2.56, 0],
        size: [0.36, 0.28, 0.36],
        turn: [0, 0, side * -0.42],
      },
    );
    put(
      tube(),
      { colour: brass, metal: 1 },
      {
        at: [side * 0.42, 2.38, 0],
        size: [0.05, 0.3, 0.05],
        turn: [0, 0, side * -0.42],
      },
    );
    put(
      cone(),
      { colour: brass, metal: 1 },
      {
        at: [side * 0.5, 0.86, 0],
        size: [0.12, 0.36, 0.12],
        turn: [Math.PI, 0, side * 0.3],
      },
    );
  }
  put(
    tube(),
    { colour: "#4a4a52", metal: 0.8 },
    { at: [0, 2.7, 0], size: [0.05, 0.36, 0.05] },
  );
  put(
    ball(1),
    { colour: "#4a4a52", metal: 0.8 },
    { at: [0, 2.92, 0], size: [0.12, 0.12, 0.12] },
  );
}
