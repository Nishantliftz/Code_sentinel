import { User } from "./schema";
export function createUser(data: {
  name: string;
  email: string;
  passwordHash: string;
}) {
  return User.create(data);
}
export function findCredentials(email: string) {
  return User.findOne({ email }).select("+passwordHash");
}
export function findUser(id: string) {
  return User.findById(id);
}
