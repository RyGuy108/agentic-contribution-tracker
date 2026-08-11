import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function runGit(root: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", ["-C", root, ...args], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
  });
  return stdout.trim();
}

export async function validateGitHubRepository(root: string): Promise<string> {
  const inside = await runGit(root, ["rev-parse", "--is-inside-work-tree"]);
  if (inside !== "true") {
    throw new Error("The selected folder is not a Git worktree.");
  }

  const remote = await runGit(root, ["remote", "get-url", "origin"]);
  if (!/(?:github\.com[/:])/.test(remote)) {
    throw new Error("The origin remote is not a GitHub repository.");
  }
  return remote;
}

export async function requireCleanWorktree(root: string): Promise<void> {
  const status = await runGit(root, ["status", "--porcelain"]);
  if (status) {
    throw new Error("The repository has uncommitted changes. Commit or stash them first.");
  }

  const gitDir = await runGit(root, ["rev-parse", "--git-dir"]);
  const operations = ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD"];
  for (const operation of operations) {
    try {
      await runGit(root, ["rev-parse", "--verify", "-q", operation]);
      throw new Error(`A Git operation is in progress (${operation}).`);
    } catch (error) {
      if (error instanceof Error && error.message.includes("in progress")) {
        throw error;
      }
    }
  }

  if (!gitDir) {
    throw new Error("Unable to locate Git metadata.");
  }
}

export async function createContributionBranch(root: string): Promise<string> {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 13);
  const branch = `ai-contrib/${stamp}-tiny-fixes`;
  await runGit(root, ["switch", "-c", branch]);
  return branch;
}

export async function commitFiles(
  root: string,
  paths: string[],
  message: string,
): Promise<void> {
  await runGit(root, ["add", "--", ...paths]);
  const staged = await runGit(root, ["diff", "--cached", "--name-only"]);
  if (!staged) {
    throw new Error("The proposed contribution produced no Git changes.");
  }
  await runGit(root, ["commit", "-m", message]);
}

export async function pushBranch(root: string, branch: string): Promise<void> {
  await runGit(root, ["push", "--set-upstream", "origin", branch]);
}
