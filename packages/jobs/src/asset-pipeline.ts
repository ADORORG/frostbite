import type { AssetPipelineActivities } from "./pipeline-activities.ts";

// A failure retrying cannot fix, such as an asset that does not exist.
export class PermanentWorkflowError extends Error {}
// A platform or configuration fault: retried with backoff, then surfaced as a failed run.
export class WorkflowFaultError extends Error {}

export type AssetPipelineResult =
  | { readonly outcome: "rejected" }
  | { readonly outcome: "processed" | "unprocessable" };

function fail(
  stage: string,
  status: "unavailable" | "provider-mismatch" | "not-ready",
): never {
  if (status === "unavailable")
    throw new PermanentWorkflowError(`Asset is unavailable during ${stage}.`);
  throw new WorkflowFaultError(`Asset is ${status} during ${stage}.`);
}

// Validation then processing. A retry runs both again, which is safe: each returns its recorded outcome once it has one. Permanent file outcomes (`rejected`,
// `unprocessable`) end the run without retry; only faults throw, so only faults are retried.
export async function runAssetPipeline(input: {
  readonly activities: AssetPipelineActivities;
  readonly assetId: string;
}): Promise<AssetPipelineResult> {
  const { activities, assetId } = input;
  const validation = await activities.validateAsset({ assetId });
  if (validation === "rejected") return { outcome: "rejected" };
  if (validation !== "validated") return fail("validation", validation);
  const processing = await activities.processAsset({ assetId });
  if (processing === "processed" || processing === "unprocessable")
    return { outcome: processing };
  return fail("processing", processing);
}
