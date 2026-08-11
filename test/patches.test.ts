import { describe, expect, it } from "vitest";
import { applyExactReplacement, sanitizeCommitSubject, validateRelativePath } from "../src/patches.js";

describe("applyExactReplacement", () => {
  it("applies a unique tiny replacement", () => {
    expect(applyExactReplacement("one\ntwo\n", "two", "two\nthree")).toBe("one\ntwo\nthree\n");
  });

  it("rejects ambiguous search text", () => {
    expect(() => applyExactReplacement("x\nx\n", "x", "y")).toThrow(/more than once/);
  });

  it("rejects changes that add more than two lines", () => {
    expect(() => applyExactReplacement("x", "x", "x\na\nb\nc")).toThrow(/tiny-change limit/);
  });
});

describe("validateRelativePath", () => {
  it("rejects traversal and sensitive paths", () => {
    expect(() => validateRelativePath("../outside.ts")).toThrow(/Unsafe path/);
    expect(() => validateRelativePath(".env")).toThrow(/Unsafe path/);
    expect(() => validateRelativePath("src/main.ts")).not.toThrow();
  });
});

describe("sanitizeCommitSubject", () => {
  it("removes newlines and caps the subject length", () => {
    const message = sanitizeCommitSubject(`Clarify loop\n${"x".repeat(100)}`);
    expect(message).not.toContain("\n");
    expect(message.length).toBeLessThanOrEqual(72);
  });
});
