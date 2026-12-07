import * as path from "node:path";
import { promises as fs } from "node:fs";
import type { Contribution } from "./types.js";
import { runGit } from "./git.js";

const forbiddenPath = /(^|\/)(\.env|\.git|node_modules|vendor|dist|build)(\/|$)|(?:secret|credential|private[_-]?key|\.pem$|\.p12$)/i;

export function validateRelativePath(relativePath: string): void {
  if (path.isAbsolute(relativePath) || relativePath.includes("\0")) {
    throw new Error(`Unsafe path: ${relativePath}`);
  }
  const normalized = path.normalize(relativePath);
  if (normalized === ".." || normalized.startsWith(`..${path.sep}`) || forbiddenPath.test(normalized)) {
    throw new Error(`Unsafe path: ${relativePath}`);
  }
}

export function applyExactReplacement(content: string, search: string, replacement: string): string {
  const first = content.indexOf(search);
  if (first < 0) throw new Error("The exact search text was not found.");
  if (content.indexOf(search, first + search.length) >= 0) {
    throw new Error("The exact search text occurs more than once.");
  }

  const searchLines = search.split("\n").length;
  const replacementLines = replacement.split("\n").length;
  const addedLines = Math.max(0, replacementLines - searchLines);
  if (addedLines > 2 || Math.max(searchLines, replacementLines) > 8) {
    throw new Error("Contribution exceeds the tiny-change limit.");
  }
  if (search === replacement) throw new Error("Contribution does not change the file.");

  return `${content.slice(0, first)}${replacement}${content.slice(first + search.length)}`;
}

async function trackedPaths(root: string): Promise<Map<string, string>> {
  const files = await runGit(root, ["ls-files", "--stage", "-z"]);
  const tracked = new Map<string, string>();
  for (const entry of files.split("\0")) {
    if (!entry) continue;
    const tab = entry.indexOf("\t");
    if (tab < 0) throw new Error("Unexpected Git index entry.");
    const [mode, , stage] = entry.slice(0, tab).split(" ");
    if (stage === "0") tracked.set(entry.slice(tab + 1), mode ?? "");
  }
  return tracked;
}

async function editablePath(root: string, relativePath: string, tracked: Map<string, string>): Promise<string> {
  validateRelativePath(relativePath);
  if (!tracked.has(relativePath)) {
    throw new Error(`Contribution path is not tracked: ${relativePath}`);
  }
  const mode = tracked.get(relativePath);
  if (mode !== "100644" && mode !== "100755") {
    throw new Error(`Contribution path is not a regular file in Git: ${relativePath}`);
  }

  const target = path.resolve(root, relativePath);
  const stats = await fs.lstat(target);
  if (!stats.isFile()) {
    throw new Error(`Contribution path is not a regular file: ${relativePath}`);
  }

  const rootReal = await fs.realpath(root);
  const targetReal = await fs.realpath(target);
  if (targetReal !== rootReal && !targetReal.startsWith(`${rootReal}${path.sep}`)) {
    throw new Error(`Path escapes the repository: ${relativePath}`);
  }
  if (targetReal !== path.resolve(rootReal, relativePath)) {
    throw new Error(`Contribution path resolves to another path: ${relativePath}`);
  }
  return targetReal;
}

export async function applyContribution(root: string, contribution: Contribution): Promise<string> {
  const { edit } = contribution;
  const targetReal = await editablePath(root, edit.path, await trackedPaths(root));
  const original = await fs.readFile(targetReal, "utf8");
  const updated = applyExactReplacement(original, edit.search, edit.replacement);
  await fs.writeFile(targetReal, updated, "utf8");
  return edit.path;
}

export async function validateContributions(
  root: string,
  contributions: Contribution[],
): Promise<void> {
  const tracked = await trackedPaths(root);
  const simulated = new Map<string, string>();

  for (const contribution of contributions) {
    const { edit } = contribution;
    const targetReal = await editablePath(root, edit.path, tracked);
    const current = simulated.get(targetReal) ?? (await fs.readFile(targetReal, "utf8"));
    simulated.set(targetReal, applyExactReplacement(current, edit.search, edit.replacement));
  }
}

export function sanitizeCommitSubject(subject: string): string {
  const normalized = subject.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  return normalized.length <= 72 ? normalized : `${normalized.slice(0, 69)}...`;
}
