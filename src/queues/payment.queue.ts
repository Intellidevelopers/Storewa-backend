import { Queue } from "bullmq";
import { getRedis } from "../config/redis.js";

export const paymentQueue = getRedis() ? new Queue("payments", { connection: getRedis()! }) : null;
