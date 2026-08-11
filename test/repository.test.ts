import { describe, expect, it } from "vitest";
import { chooseContextFiles, detectStack } from "../src/repository.js";

describe("detectStack", () => {
  it("counts languages, tests, and package files", () => {
    const result = detectStack([
      "package.json",
      "src/main.ts",
      "src/helper.ts",
      "test/main.test.ts",
      "solver.java",
    ]);

    expect(result.languages).toEqual([
      { language: "TypeScript", files: 3 },
      { language: "Java", files: 1 },
    ]);
    expect(result.packageFiles).toEqual(["package.json"]);
    expect(result.testFiles).toBe(1);
    expect(result.trackedFiles).toBe(5);
  });
});

describe("chooseContextFiles", () => {
  it("prioritizes repository metadata and excludes secrets", () => {
    const result = chooseContextFiles(
      ["src/a.ts", ".env", "README.md", "package.json", "private-key.pem", "src/b.ts"],
      4,
    );

    expect(result.slice(0, 2)).toEqual(["README.md", "package.json"]);
    expect(result).not.toContain(".env");
    expect(result).not.toContain("private-key.pem");
  });
});
