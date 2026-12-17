import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../models";
import { register, login } from "../validators";
import { env } from "../config/env";
import { ApiError } from "../utils/errors";
export const unauthorized = () =>
  new ApiError(401, "UNAUTHORIZED", "Invalid or expired credentials");
export async function authenticate(body: unknown, signup: boolean) {
  const registration = signup ? register.parse(body) : undefined;
  const { email, password } = registration ?? login.parse(body);
  const user = registration
    ? await User.create({
        name: registration.name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
      })
    : await User.findOne({ email }).select("+passwordHash");
  if (
    !user ||
    (!signup && !(await bcrypt.compare(password, user.passwordHash)))
  )
    throw unauthorized();
  const token = jwt.sign({}, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
  return { token, user: { id: user.id, name: user.name, email: user.email } };
}
export async function verify(header?: string) {
  let id;
  try {
    const token = header?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw unauthorized();
    id = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }).sub;
    if (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id))
      throw unauthorized();
  } catch {
    throw unauthorized();
  }
  const user = await User.findById(id);
  if (!user) throw unauthorized();
  return { id: user.id, email: user.email, name: user.name };
}
