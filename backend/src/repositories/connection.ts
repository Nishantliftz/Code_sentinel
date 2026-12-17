import mongoose from "mongoose";
import { User, Analysis } from "./schema";

export async function connect(uri: string, timeout = 10000) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: timeout });
  await User.init();
}

export function disconnect() {
  return mongoose.disconnect();
}

export async function markInterruptedJobs() {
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
}
