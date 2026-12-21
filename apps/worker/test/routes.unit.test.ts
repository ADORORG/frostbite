import type { Readiness } from "@frostbite/shared/readiness";
import { describe, expect, it } from "vitest";

import { createWorkerRoutes } from "../src/routes.ts";

const readyAnswer = {
  checks: [{ latencyMs: 3, name: "database" as const, status: "ok" as const }],
  status: "ready" as const,
};

const routes = (
  readiness: () => Promise<Readiness> = async () => readyAnswer,
) => createWorkerRoutes({ readiness });

describe("worker routes", () => {
  it("answers liveness without asking any dependency", async () => {
    const response = await routes(async () => {
      throw new Error("asked");
    })(new Request("http://worker/health"));
    expect([response.status, await response.json()]).toEqual([
      200,
      { status: "ok" },
    ]);
  });

  it("only answers liveness to GET", async () => {
    expect(
      (await routes()(new Request("http://worker/health", { method: "POST" })))
        .status,
    ).toBe(404);
  });

  it("answers 404 for every other path", async () => {
    for (const path of ["/", "/api/v1/platform", "/api/inngest", "/healthz"]) {
      const response = await routes()(new Request(`http://worker${path}`));
      expect([path, response.status, await response.json()]).toEqual([
        path,
        404,
        { error: "not_found" },
      ]);
    }
  });

  it("answers readiness 200 with each check when everything answers, uncached", async () => {
    const handle = routes();
    const response = await handle(new Request("http://worker/ready"));
    expect([response.status, await response.json()]).toEqual([
      200,
      readyAnswer,
    ]);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("answers readiness 503 when a dependency does not answer", async () => {
    const handle = routes(async () => ({
      checks: [
        { latencyMs: 2000, name: "object-storage", status: "timed-out" },
      ],
      status: "not-ready",
    }));
    const response = await handle(new Request("http://worker/ready"));
    expect([response.status, (await response.json()).status]).toEqual([
      503,
      "not-ready",
    ]);
  });

  it("only answers readiness to GET", async () => {
    const handle = routes();
    expect(
      (await handle(new Request("http://worker/ready", { method: "POST" })))
        .status,
    ).toBe(404);
  });
});
