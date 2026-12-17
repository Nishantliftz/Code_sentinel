import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { ApiError } from "../utils/errors";
export const errors: ErrorRequestHandler = (e, req, res, next) => {
  if (res.headersSent) return next(e);
  let error: ApiError;
  if (e instanceof ApiError) error = e;
  else if (e instanceof ZodError)
    error = new ApiError(
      400,
      "VALIDATION_ERROR",
      (e.issues[0].path.join(".") || "Request") + " - " + e.issues[0].message,
    );
  else if (e.code === 11000 || e.name === "VersionError")
    error = new ApiError(
      409,
      "CONFLICT",
      "Record already exists or has changed",
    );
  else if (e.status === 413)
    error = new ApiError(413, "BODY_LIMIT", "Request too large");
  else if (e.status >= 400 && e.status < 500)
    error = new ApiError(e.status, "BAD_REQUEST", "Invalid request");
  else {
    console.error("Request failed", e.name);
    error = new ApiError(500, "INTERNAL_ERROR", "Internal server error");
  }
  res.status(error.status).json({
    success: false,
    error: { code: error.code, message: error.message },
  });
};
