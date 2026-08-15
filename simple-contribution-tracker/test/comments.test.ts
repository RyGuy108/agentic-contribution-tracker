import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { findFiveTargets, insertComment, makeComment, marker } from "../src/comments.js";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => fs.rm(directory, { recursive: true, force: true })));
});

describe("makeComment", () => {
  it("uses Java and Python comment syntax", () => {
    expect(makeComment("Main.java")).toBe(`// ${marker} reviewed Main.java.`);
    expect(makeComment("main.py")).toBe(`# ${marker} reviewed main.py.`);
  });
});

describe("insertComment", () => {
  it("adds one line", () => {
    expect(insertComment("class Main {}\n", "// note")).toBe("// note\nclass Main {}\n");
  });
  it("preserves a shebang", () => {
    expect(insertComment("#!/usr/bin/env node\nrun();\n", "// note")).toBe("#!/usr/bin/env node\n// note\nrun();\n");
  });
});

describe("findFiveTargets", () => {
  it("selects exactly five tracked source files", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "simple-contributions-"));
    temporaryDirectories.push(root);
    execFileSync("git", ["init", "--quiet", root]);

    for (let index = 1; index <= 6; index += 1) {
      await fs.writeFile(path.join(root, `solution-${index}.cpp`), "int main() { return 0; }\n");
    }
    execFileSync("git", ["-C", root, "add", "."]);

    const targets = await findFiveTargets(root);

    expect(targets).toHaveLength(5);
    expect(targets.map((target) => target.path)).toEqual([
      "solution-1.cpp",
      "solution-2.cpp",
      "solution-3.cpp",
      "solution-4.cpp",
      "solution-5.cpp",
    ]);
  });
});
