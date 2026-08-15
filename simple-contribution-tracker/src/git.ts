import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function runGit(root: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  return stdout.trim();
}

export async function validateRepository(root: string): Promise<void> {
  if ((await runGit(root, ["rev-parse", "--is-inside-work-tree"])) !== "true") throw new Error("Not a Git worktree.");
  const remote = await runGit(root, ["remote", "get-url", "origin"]);
  if (!/(?:github\.com[/:])/.test(remote)) throw new Error("The origin remote is not on GitHub.");
  if (await runGit(root, ["status", "--porcelain"])) throw new Error("Commit or stash existing changes first.");
}

export async function createBranch(root: string): Promise<string> {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 13);
  const branch = `comment-contrib/${stamp}-five-notes`;
  await runGit(root, ["switch", "-c", branch]);
  return branch;
}

export async function commitFile(root: string, file: string): Promise<void> {
  await runGit(root, ["add", "--", file]);
  await runGit(root, ["commit", "-m", `Add source note to ${file.split("/").at(-1)}`]);
}

export async function push(root: string, branch: string): Promise<void> {
  await runGit(root, ["push", "--set-upstream", "origin", branch]);
}
