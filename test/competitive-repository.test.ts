import { describe, expect, it } from "vitest";
import { buildRepositoryContext } from "../src/repository.js";

const repositoryPath = process.env.AI_TINY_TEST_REPO;

describe.skipIf(!repositoryPath)("Competitive Programming Solutions integration", () => {
  it("validates GitHub and detects the Java repository", async () => {
    const context = await buildRepositoryContext(repositoryPath!, 10_000);

    expect(context.remote).toContain("github.com/RyGuy108/Competitive-Programming-Solutions");
    expect(context.stack.languages[0]).toEqual({ language: "Java", files: 149 });
    expect(context.files.length).toBeGreaterThan(1);
    expect(context.files.every((file) => !file.path.includes(".git"))).toBe(true);
  });
});
