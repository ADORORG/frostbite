import type { PadLike } from "../../src/page/pads.ts";

// A controller as the browser tells of it, with some of its buttons down and its stick somewhere.
export const pad = (
  down: readonly number[] = [],
  axes: readonly number[] = [0, 0],
  more: Partial<PadLike> & { readonly count?: number } = {},
): PadLike => ({
  axes,
  buttons: Array.from({ length: more.count ?? 17 }, (_, k) => ({
    pressed: down.includes(k),
    value: down.includes(k) ? 1 : 0,
  })),
  connected: true,
  id: "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)",
  mapping: "standard",
  ...more,
});
export const joystick = (
  down: readonly number[],
  axes: readonly number[],
  count = 12,
): PadLike =>
  pad(down, axes, { count, id: "Logitech Extreme 3D pro", mapping: "" });
