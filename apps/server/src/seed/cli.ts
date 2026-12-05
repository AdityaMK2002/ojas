// `node dist/seed/cli.js`  -> wipe and reseed the database.
import { connectMongo, disconnectMongo } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { runSeed } from "./seed.js";

try {
  await connectMongo();
  await runSeed();
} catch (err) {
  logger.error({ err }, "seed failed");
  process.exitCode = 1;
} finally {
  await disconnectMongo();
}
