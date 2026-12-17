import { Request, RequestHandler, Response } from "express";
import "../types/express";
import { verify } from "../services/auth";
import { owned } from "../services/projects";
export const protect: RequestHandler = async (req, res, next) => {
  res.locals.user = await verify(req.get("authorization"));
  next();
};
export const load: RequestHandler = async (req, res, next) => {
  res.locals.project = await owned(res.locals.user.id, String(req.params.id));
  next();
};
export function respond(
  action: (req: Request, locals: Response["locals"]) => unknown,
  status = 200,
): RequestHandler {
  return async (req, res) => {
    const data = await action(req, res.locals);
    res.status(status).json({ success: true, data });
  };
}
