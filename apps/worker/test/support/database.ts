import {
  assetDerivatives,
  assets,
  authUsers,
  createDatabaseClient,
  createDatabasePool,
  parseDatabaseEnvironment,
  uploadIntents,
} from "@frostbite/database";
import { sql } from "drizzle-orm";

// One reading of the real clock for every timestamp of the scenario. The database enforces ordering
// between them (cleanup after expiry), and the pipeline compares them with the real time, so a fixed
// calendar date would eventually fall out of order.
export const now = new Date();

export const database = createDatabaseClient(
  createDatabasePool(parseDatabaseEnvironment(process.env)),
);

export async function clearDatabase(): Promise<void> {
  await database.delete(assetDerivatives);
  await database.delete(assets);
  await database.delete(uploadIntents);
  await database.delete(authUsers);
}

// Every job in the queue. A test that makes jobs removes them, and one that needs the queue to itself starts from nothing, so no test
// depends on which ran before it.
export async function clearJobs(): Promise<void> {
  await database.execute(sql`delete from pgboss.job`);
}
