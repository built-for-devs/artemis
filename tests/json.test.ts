import { describe, expect, it } from "vitest";
import { extractJson } from "../src/util/json.ts";

describe("json extraction", () => {
  it("extracts JSON from noisy text", () => {
    expect(extractJson('Here: {"a": "b}"} trailing')).toEqual({ a: "b}" });
    expect(extractJson("[1,2]")).toEqual([1, 2]);
    expect(() => extractJson("no json")).toThrow();
    expect(() => extractJson('{"a": 1')).toThrow();
  });
});
