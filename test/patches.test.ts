import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { applyContribution, applyExactReplacement, sanitizeCommitSubject, validateContributions, validateRelativePath } from "../src/patches.js";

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

describe("validateContributions", () => {
  it("rejects an ignored file even when it exists inside the repository", async () => {
    const root = await fs.mkdtemp(path.join(tmpdir(), "tiny-contributions-"));
    try {
      execFileSync("git", ["init", "-q", root]);
      await fs.writeFile(path.join(root, ".gitignore"), "ignored.txt\n");
      await fs.writeFile(path.join(root, "tracked.txt"), "before\n");
      await fs.writeFile(path.join(root, "ignored.txt"), "before\n");
      execFileSync("git", ["-C", root, "add", "--", ".gitignore", "tracked.txt"]);

      const contribution = {
        title: "Change a file",
        reason: "Exercise the selected edit guard",
        commitSubject: "Update the selected file",
        edit: { path: "ignored.txt", search: "before", replacement: "after" },
      };
      await expect(validateContributions(root, [contribution])).rejects.toThrow(/tracked/);
      await expect(applyContribution(root, contribution)).rejects.toThrow(/tracked/);
      expect(await fs.readFile(path.join(root, "ignored.txt"), "utf8")).toBe("before\n");
      await expect(validateContributions(root, [
        { ...contribution, edit: { ...contribution.edit, path: "tracked.txt" } },
      ])).resolves.toBeUndefined();
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("rejects a tracked symlink so the edit cannot change its target instead", async () => {
    const root = await fs.mkdtemp(path.join(tmpdir(), "tiny-contributions-"));
    try {
      execFileSync("git", ["init", "-q", root]);
      await fs.writeFile(path.join(root, "target.txt"), "before\n");
      await fs.symlink("target.txt", path.join(root, "link.txt"));
      execFileSync("git", ["-C", root, "add", "--", "target.txt", "link.txt"]);

      const contribution = {
        title: "Change a file",
        reason: "Exercise the selected edit guard",
        commitSubject: "Update the selected file",
        edit: { path: "link.txt", search: "before", replacement: "after" },
      };
      await expect(validateContributions(root, [contribution])).rejects.toThrow(/regular file/);
      await expect(applyContribution(root, contribution)).rejects.toThrow(/regular file/);
      expect(await fs.readFile(path.join(root, "target.txt"), "utf8")).toBe("before\n");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("rejects a tracked path redirected through a parent symlink", async () => {
    const root = await fs.mkdtemp(path.join(tmpdir(), "tiny-contributions-"));
    try {
      execFileSync("git", ["init", "-q", root]);
      await fs.mkdir(path.join(root, "source"));
      await fs.writeFile(path.join(root, "source", "file.txt"), "before\n");
      execFileSync("git", ["-C", root, "add", "--", "source/file.txt"]);
      await fs.rename(path.join(root, "source"), path.join(root, "other"));
      await fs.symlink("other", path.join(root, "source"));

      const contribution = {
        title: "Change a file",
        reason: "Exercise the selected edit guard",
        commitSubject: "Update the selected file",
        edit: { path: "source/file.txt", search: "before", replacement: "after" },
      };
      await expect(validateContributions(root, [contribution])).rejects.toThrow(/resolves to another path/);
      await expect(applyContribution(root, contribution)).rejects.toThrow(/resolves to another path/);
      expect(await fs.readFile(path.join(root, "other", "file.txt"), "utf8")).toBe("before\n");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("rejects a Git symlink entry even if its worktree path was replaced with a file", async () => {
    const root = await fs.mkdtemp(path.join(tmpdir(), "tiny-contributions-"));
    try {
      execFileSync("git", ["init", "-q", root]);
      await fs.writeFile(path.join(root, "target.txt"), "before\n");
      await fs.symlink("target.txt", path.join(root, "link.txt"));
      execFileSync("git", ["-C", root, "add", "--", "link.txt"]);
      await fs.rm(path.join(root, "link.txt"));
      await fs.writeFile(path.join(root, "link.txt"), "before\n");

      const contribution = {
        title: "Change a file",
        reason: "Exercise the selected edit guard",
        commitSubject: "Update the selected file",
        edit: { path: "link.txt", search: "before", replacement: "after" },
      };
      await expect(validateContributions(root, [contribution])).rejects.toThrow(/regular file in Git/);
      await expect(applyContribution(root, contribution)).rejects.toThrow(/regular file in Git/);
      expect(await fs.readFile(path.join(root, "link.txt"), "utf8")).toBe("before\n");
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

describe("sanitizeCommitSubject", () => {
  it("removes newlines and caps the subject length", () => {
    const message = sanitizeCommitSubject(`Clarify loop\n${"x".repeat(100)}`);
    expect(message).not.toContain("\n");
    expect(message.length).toBeLessThanOrEqual(72);
  });
});
