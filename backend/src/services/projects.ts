import { Project, Analysis } from "../models";
import { ruleId, oid } from "../validators";
import {
  architectureInput,
  architectureOutput,
  identity,
  projectInput,
  ruleInput,
  ruleOutput,
  typeLabel,
} from "./contract";
import { defaults, initialRules } from "../analysis/architecture";
import { ApiError, missing } from "../utils/errors";
export async function owned(ownerId: string, id: string) {
  const p = await Project.findOne({ _id: oid.parse(id), ownerId });
  if (!p) throw missing();
  return p;
}
type Doc = Awaited<ReturnType<typeof owned>>;
export function present(p: Doc) {
  const { rules, architecture, __v, _id, ...fields } = p.toObject();
  return {
    id: p.id,
    ...fields,
    language: p.programmingLanguage,
    architectureType: typeLabel(p.architectureType),
  };
}
export async function list(ownerId: string) {
  return (await Project.find({ ownerId }).sort({ createdAt: -1 })).map(present);
}
export async function create(ownerId: string, body: unknown) {
  const data = projectInput(body);
  return present(
    await Project.create({
      ...data,
      ownerId,
      rules: initialRules(),
      architecture: defaults(data.architectureType),
    }),
  );
}
export async function patch(p: Doc, body: unknown) {
  const data = projectInput(checkedObject(body), presentInput(p));
  if (data.architectureType !== p.architectureType)
    p.architecture = defaults(data.architectureType);
  p.set(data);
  return present(await p.save());
}
function presentInput(p: Doc) {
  const {
    name,
    description,
    repositoryUrl,
    programmingLanguage,
    architectureType,
  } = p;
  return {
    name,
    description,
    repositoryUrl,
    programmingLanguage,
    architectureType,
  };
}
function checkedObject(body: unknown) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !Object.keys(body).length
  )
    throw new ApiError(400, "INVALID_PATCH", "Expected fields to update");
  return body;
}
export async function remove(p: Doc) {
  await p.deleteOne();
  await Analysis.deleteMany({ ownerId: p.ownerId, projectId: p.id });
  return { id: p.id };
}
export function configuration(p: Doc) {
  return architectureOutput(p.architecture, p.architectureType);
}
export async function configure(p: Doc, body: unknown) {
  const { type, config } = architectureInput(body, p.architecture);
  p.architecture = config;
  if (type) p.architectureType = type;
  await p.save();
  return configuration(p);
}
export function rules(p: Doc) {
  return p.rules.map((r) => ruleOutput(p.id, r));
}
export async function addRule(p: Doc, body: unknown) {
  const data = ruleInput(p.id, body);
  if (
    p.rules.some(
      (r) => r.ruleId === data.ruleId || identity(p.id, r) === data.ruleId,
    ) ||
    data.ruleId === "ARCH"
  )
    throw new ApiError(409, "RULE_EXISTS", "Rule ID already in use");
  if (p.rules.length >= 100)
    throw new ApiError(422, "RULE_LIMIT", "Maximum 100 rules");
  p.rules.push(data);
  await p.save();
  return ruleOutput(p.id, data);
}
export async function editRule(
  p: Doc,
  id: string,
  body: unknown,
  remove = false,
) {
  ruleId.parse(id);
  const index = p.rules.findIndex(
    (r) => r.ruleId === id || identity(p.id, r) === id,
  );
  if (index < 0) throw missing();
  const old = p.rules[index];
  const data = remove ? old : ruleInput(p.id, checkedObject(body), old);
  if (
    data.ruleId !== old.ruleId &&
    (data.ruleId === "ARCH" ||
      p.rules.some(
        (r) => r.ruleId === data.ruleId || identity(p.id, r) === data.ruleId,
      ))
  )
    throw new ApiError(409, "RULE_EXISTS", "Rule ID already in use");
  if (remove) p.rules.splice(index, 1);
  else p.rules[index] = data;
  p.markModified("rules");
  await p.save();
  return ruleOutput(p.id, data);
}
