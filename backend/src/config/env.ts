import dotenv from "dotenv";
import { randomBytes } from "node:crypto";
import { z } from "zod";
dotenv.config({ quiet: true });
const settings = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//)
      .default("mongodb://127.0.0.1:27017/code_sentinel"),
    JWT_SECRET: z.string().optional(),
    JWT_EXPIRES_IN: z
      .string()
      .regex(/^[1-9]\d*[smhd]$/)
      .default("7d"),
    FRONTEND_URL: z.url().default("http://localhost:5173"),
    AI_API_KEY: z.string().optional(),
    AI_BASE_URL: z
      .url()
      .startsWith("https://")
      .default("https://api.openai.com/v1"),
    AI_MODEL: z.string().default("gpt-4o-mini"),
  })
  .safeParse(process.env);
if (!settings.success)
  throw Error(
    "Invalid settings: " +
      settings.error.issues.map((i) => i.path.join(".")).join(", "),
  );
const secret = settings.data.JWT_SECRET;
if (!secret || secret === "your_secret") {
  if (process.env.NODE_ENV === "production") throw Error("JWT_SECRET required");
  console.warn("Using temporary JWT key. Tokens expire on restart.");
} else if (secret.length < 32)
  throw Error("JWT_SECRET requires at least 32 characters");
export const env = {
  ...settings.data,
  JWT_SECRET:
    secret && secret !== "your_secret"
      ? secret
      : randomBytes(48).toString("hex"),
};
