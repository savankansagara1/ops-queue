import { PRIORITIES, SKILLS, type NewRequest } from "./types";

export type Validation =
  | { ok: true; value: NewRequest }
  | { ok: false; errors: Record<string, string> };

const FIELDS = ["title", "priority", "skill", "effortPoints"];

export function validateNewRequest(input: unknown): Validation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, errors: { body: "Body must be a JSON object." } };
  }
  const body = input as Record<string, unknown>;
  const errors: Record<string, string> = {};

  for (const key of Object.keys(body)) {
    if (!FIELDS.includes(key)) errors[key] = "Unknown field.";
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 3 || title.length > 120) {
    errors.title = "Title must be 3 to 120 characters.";
  }
  if (!PRIORITIES.includes(body.priority as never)) {
    errors.priority = "Priority must be 1, 2 or 3.";
  }
  if (!SKILLS.includes(body.skill as never)) {
    errors.skill = `Skill must be one of: ${SKILLS.join(", ")}.`;
  }
  const effort = body.effortPoints;
  if (typeof effort !== "number" || !Number.isInteger(effort) || effort < 1 || effort > 5) {
    errors.effortPoints = "Effort must be a whole number from 1 to 5.";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { ...(body as unknown as NewRequest), title } };
}
