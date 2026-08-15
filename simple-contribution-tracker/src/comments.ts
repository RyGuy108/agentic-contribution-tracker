import * as path from "node:path";
import { promises as fs } from "node:fs";
import { runGit } from "./git.js";

export const marker = "Simple contribution note:";
const prefixes: Record<string, string> = {
  ".c": "//", ".cc": "//", ".cpp": "//", ".cs": "//", ".go": "//", ".java": "//",
  ".js": "//", ".jsx": "//", ".kt": "//", ".py": "#", ".rb": "#", ".rs": "//",
  ".swift": "//", ".ts": "//", ".tsx": "//",
};

export interface Target { path: string; comment: string }

export function makeComment(file: string): string {
  const prefix = prefixes[path.extname(file).toLowerCase()];
  if (!prefix) throw new Error(`Unsupported source file: ${file}`);
  return `${prefix} ${marker} reviewed ${path.basename(file)}.`;
}

export function insertComment(content: string, comment: string): string {
  if (content.includes(marker)) throw new Error("File already contains a generated note.");
  const newline = content.includes("\r\n") ? "\r\n" : "\n";
  if (content.startsWith("#!")) {
    const split = content.indexOf(newline);
    if (split >= 0) return `${content.slice(0, split + newline.length)}${comment}${newline}${content.slice(split + newline.length)}`;
  }
  return `${comment}${newline}${content}`;
}

export async function findFiveTargets(root: string): Promise<Target[]> {
  const rootReal = await fs.realpath(root);
  const files = (await runGit(root, ["ls-files", "-z"])).split("\0").filter(Boolean).sort();
  const targets: Target[] = [];
  for (const file of files) {
    if (!prefixes[path.extname(file).toLowerCase()]) continue;
    const targetReal = await fs.realpath(path.resolve(root, file));
    if (!targetReal.startsWith(`${rootReal}${path.sep}`)) continue;
    const stats = await fs.stat(targetReal);
    if (!stats.isFile() || stats.size > 100_000) continue;
    const content = await fs.readFile(targetReal, "utf8");
    if (content.includes("\0") || content.includes(marker)) continue;
    targets.push({ path: file, comment: makeComment(file) });
    if (targets.length === 5) return targets;
  }
  throw new Error(`Only ${targets.length} eligible files remain; five are required.`);
}

export async function applyTarget(root: string, target: Target): Promise<void> {
  const file = path.resolve(root, target.path);
  const content = await fs.readFile(file, "utf8");
  await fs.writeFile(file, insertComment(content, target.comment), "utf8");
}
