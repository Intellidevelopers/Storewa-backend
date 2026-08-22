import { Worker } from "bullmq";
import { getRedis } from "../config/redis.js";
import { logger } from "../config/logger.js";

const redis = getRedis();
if (!redis) {
  logger.warn("Redis disabled; workers not started");
} else {
  new Worker("notifications", async (job) => logger.info({ job: job.name, data: job.data }, "Notification job"), { connection: redis });
  new Worker("payments", async (job) => logger.info({ job: job.name, data: job.data }, "Payment job"), { connection: redis });
  logger.info("Workers started");
}
