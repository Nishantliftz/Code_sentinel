import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { api } from "./routes";
import { errors } from "./middleware/errors";
import { ApiError, missing } from "./utils/errors";
export const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  const start = Date.now();
  res.set("Cache-Control", "no-store");
  res.on("finish", () =>
    console.log(
      req.method,
      req.route?.path ?? "-",
      res.statusCode,
      Date.now() - start + "ms",
    ),
  );
  next();
});
app.use(
  cors({
    origin(origin, done) {
      const localAlias = env.FRONTEND_URL.replace(
        /^http:\/\/localhost:/,
        "http://127.0.0.1:",
      );
      if (origin && origin !== env.FRONTEND_URL && origin !== localAlias)
        return done(new ApiError(403, "ORIGIN_DENIED", "Origin not allowed"));
      done(null, true);
    },
    allowedHeaders: ["Authorization", "Content-Type"],
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  }),
);
app.use(express.json({ limit: "7mb" }));
app.use("/api", api);
app.use((_req, _res, next) => next(missing()));
app.use(errors);
