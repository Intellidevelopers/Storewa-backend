import { Queue } from "bullmq";
import { getRedis } from "../config/redis.js";

export const notificationQueue = getRedis() ? new Queue("notifications", { connection: getRedis()! }) : null;
