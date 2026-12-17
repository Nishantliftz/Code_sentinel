import type { owned } from "../services/projects";
import type { verify } from "../services/auth";
declare global {
  namespace Express {
    interface Locals {
      user: Awaited<ReturnType<typeof verify>>;
      project: Awaited<ReturnType<typeof owned>>;
    }
  }
}
