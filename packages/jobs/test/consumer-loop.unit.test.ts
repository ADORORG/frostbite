import { describe, expect, it } from "vitest";

import {
  runJobConsumer,
  type ConsumerLoopDependencies,
} from "../src/consumer-loop.ts";
import type { JobConsumer } from "../src/queue.ts";

// A loop whose connection attempts follow a script; what happened is written down in order.
function harness(script: ("ok" | Error | string)[]) {
  const controller = new AbortController();
  const events: string[] = [];
  const consumer: JobConsumer = {
    consume: async () => undefined,
    start: async () => undefined,
    stop: async (graceSeconds) => void events.push(`stop:${graceSeconds}`),
  };
  let attempt = 0;
  const dependencies: ConsumerLoopDependencies = {
    connect: async () => {
      const next = script[attempt++];
      events.push("connect");
      if (next === "ok") return consumer;
      throw next;
    },
    graceSeconds: 7,
    onError: (error) => events.push(`error:${error.message}`),
    onRunning: (running) => {
      events.push(`running:${running}`);
      if (running) setImmediate(() => controller.abort());
    },
    retryDelayMs: 250,
    signal: controller.signal,
    sleep: async (delayMs) => void events.push(`sleep:${delayMs}`),
  };
  return { controller, dependencies, events };
}

describe("job consumer loop", () => {
  it("takes jobs until stopped, then gives the running ones the grace period", async () => {
    const { dependencies, events } = harness(["ok"]);
    await runJobConsumer(dependencies);
    expect(events).toEqual([
      "connect",
      "running:true",
      "running:false",
      "stop:7",
    ]);
  });

  it("reports a failed start, waits, and tries again", async () => {
    const { dependencies, events } = harness([new Error("no queue"), "ok"]);
    await runJobConsumer(dependencies);
    expect(events.slice(0, 5)).toEqual([
      "connect",
      "error:no queue",
      "sleep:250",
      "connect",
      "running:true",
    ]);
  });

  it("names a rejection that is not an Error", async () => {
    const { controller, dependencies, events } = harness(["plain"]);
    await runJobConsumer({
      ...dependencies,
      onError: (error) => {
        events.push(`error:${error.message}`);
        controller.abort();
      },
    });
    expect(events).toEqual(["connect", "error:Queue failed."]);
  });

  it("does nothing when already stopped", async () => {
    const { controller, dependencies, events } = harness(["ok"]);
    controller.abort();
    await runJobConsumer(dependencies);
    expect(events).toEqual([]);
  });

  it("stops the consumer at once when the stop arrived while it was starting", async () => {
    const { controller, dependencies, events } = harness(["ok"]);
    await runJobConsumer({
      ...dependencies,
      connect: async () => {
        const consumer = await dependencies.connect();
        controller.abort();
        return consumer;
      },
      onRunning: (running) => events.push(`running:${running}`),
    });
    expect(events).toEqual([
      "connect",
      "running:true",
      "running:false",
      "stop:7",
    ]);
  });

  it("reports a stop that fails and still ends", async () => {
    const { dependencies, events } = harness(["ok"]);
    await runJobConsumer({
      ...dependencies,
      connect: async () => ({
        ...(await dependencies.connect()),
        stop: async () => {
          throw new Error("pool closed");
        },
      }),
    });
    expect(events).toEqual([
      "connect",
      "running:true",
      "running:false",
      "error:pool closed",
    ]);
  });

  it("names a stop failure that is not an Error", async () => {
    const { dependencies, events } = harness(["ok"]);
    await runJobConsumer({
      ...dependencies,
      connect: async () => ({
        ...(await dependencies.connect()),
        stop: async () => {
          throw "plain";
        },
      }),
    });
    expect(events.at(-1)).toBe("error:Queue stop failed.");
  });
});
