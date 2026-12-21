import type { Readiness } from "@frostbite/shared/readiness";

import { livenessPath, readinessPath } from "./config.ts";

const notFound = () => Response.json({ error: "not_found" }, { status: 404 });

// Routes the worker's endpoints. Liveness says only that the process answers. Readiness says whether the
// database and object storage answer and jobs are being taken, 200 or 503, and names nothing else.
export function createWorkerRoutes(dependencies: {
  readonly readiness: () => Promise<Readiness>;
}): (request: Request) => Promise<Response> {
  return async (request) => {
    const { pathname } = new URL(request.url);
    if (pathname === livenessPath)
      return request.method === "GET"
        ? Response.json({ status: "ok" })
        : notFound();
    if (pathname === readinessPath) {
      if (request.method !== "GET") return notFound();
      const readiness = await dependencies.readiness();
      return Response.json(readiness, {
        headers: { "cache-control": "no-store" },
        status: readiness.status === "ready" ? 200 : 503,
      });
    }
    return notFound();
  };
}
