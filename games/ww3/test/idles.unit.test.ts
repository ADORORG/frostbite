import { describe, expect, it } from "vitest";

import { idleAt, idles, restsFor } from "../src/view/idles.ts";
import { poseOf } from "../src/view/body/poses.ts";

// The nine things a wrestler left standing gets up to.

const seen = (who: number, seconds: number): ReadonlySet<string> => {
  const poses = new Set<string>();
  for (let t = 0; t < seconds; t += 0.1) {
    const act = idleAt(who, t);
    if (act?.next !== undefined) poses.add(act.next);
  }
  return poses;
};

describe("left standing", () => {
  it("has nine things to do, each of poses that exist", () => {
    expect(idles).toHaveLength(9);
    expect(new Set(idles.map(({ name }) => name)).size).toBe(9);
    const stand = poseOf("stand");
    for (const { keys } of idles)
      for (const { pose } of keys) expect(poseOf(pose)).not.toBe(stand);
  });

  it("only stands at first, does every one of the nine in turn with rests between, and starts somewhere of their own", () => {
    expect(idleAt(0, restsFor - 0.1)).toBeNull();
    expect(idleAt(0, restsFor + 0.1)).not.toBeNull();
    const poses = seen(0, 90);
    for (const { keys } of idles)
      for (const { pose } of keys) expect(poses).toContain(pose);
    expect(idleAt(0, restsFor + 0.1)?.next).not.toBe(
      idleAt(1, restsFor + 0.1)?.next,
    );
  });

  it("goes from one pose to the next without a jump", () => {
    let last = idleAt(5, 0);
    for (let t = 0.02; t < 90; t += 0.02) {
      const now = idleAt(5, t);
      if (now !== null && last !== null && now.next !== last.next)
        expect(now.pose).toBe(last.next);
      last = now;
    }
  });
});
