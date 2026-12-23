import { describe, expect, it } from "vitest";
import { validateNewRequest } from "../lib/validate";

const valid = { title: "Fix login", priority: 1, skill: "api", effortPoints: 3 };

describe("request validation", () => {
  it("accepts valid input and trims the title", () => {
    expect(validateNewRequest({ ...valid, title: "  Fix login  " })).toEqual({
      ok: true,
      value: valid,
    });
  });

  it.each([3, 120])("accepts a title of %i characters", (length) => {
    expect(validateNewRequest({ ...valid, title: "x".repeat(length) }).ok).toBe(true);
  });

  it.each([
    ["title", "ab"],
    ["title", "   a   "],
    ["title", "x".repeat(121)],
    ["priority", 4],
    ["priority", "1"],
    ["skill", "ops"],
    ["effortPoints", 0],
    ["effortPoints", 6],
    ["effortPoints", 1.5],
    ["id", "R999"],
  ])("rejects a bad %s: %j", (field, value) => {
    const result = validateNewRequest({ ...valid, [field]: value });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors)).toEqual([field]);
  });

  it.each([null, [], "text", 5])("rejects a non-object body: %j", (body) => {
    expect(validateNewRequest(body).ok).toBe(false);
  });
});
