import mongoose from "mongoose";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { app } from "./app";
import { env } from "./config/env";
import { Analysis, User } from "./models";
async function main() {
  let local: import("mongodb-memory-server-core").MongoMemoryServer | undefined;
  const dev =
    process.env.NODE_ENV !== "production" &&
    process.env.npm_lifecycle_event === "dev" &&
    env.MONGODB_URI === "mongodb://127.0.0.1:27017/code_sentinel";
  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: dev ? 1500 : 10000,
    });
  } catch (error) {
    if (
      !dev ||
      !(error instanceof Error) ||
      !error.message.includes("ECONNREFUSED")
    )
      throw error;
    const { MongoMemoryServer } = await import("mongodb-memory-server-core");
    const dbPath = join(homedir(), ".code-sentinel", "mongo");
    await mkdir(dbPath, { recursive: true });
    console.log("Starting local development MongoDB at", dbPath);
    local = await MongoMemoryServer.create({
      instance: {
        dbPath,
        port: 27017,
        ip: "127.0.0.1",
        storageEngine: "wiredTiger",
        portGeneration: false,
      },
    });
    await mongoose.connect(env.MONGODB_URI);
  }
  await User.init();
  await Analysis.updateMany(
    { status: { $in: ["pending", "running"] } },
    {
      status: "failed",
      error: {
        code: "INTERRUPTED",
        message: "Server restarted during analysis",
      },
    },
  );
  const server = app.listen(env.PORT, "127.0.0.1", () =>
    console.log("Code Sentinel http://localhost:" + env.PORT + "/api"),
  );
  async function close() {
    server.close();
    await mongoose.disconnect();
    await local?.stop({ doCleanup: false });
    process.exit(0);
  }
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}
main().catch((e) => {
  console.error(
    "Startup failed. Check MongoDB connection and configuration.",
    e.name,
  );
  process.exit(1);
});
