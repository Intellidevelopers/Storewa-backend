import http from "node:http";
import { Server } from "socket.io";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

await connectDatabase();
const app = createApp();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: env.CORS_ORIGINS.split(",") } });
io.on("connection", (socket) => logger.info({ socketId: socket.id }, "Socket connected"));
app.set("io", io);
server.listen(env.PORT, () => logger.info({ port: env.PORT }, "Storewa API listening"));
