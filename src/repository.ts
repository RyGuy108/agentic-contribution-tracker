import * as path from "node:path";
import { promises as fs } from "node:fs";
import { runGit, validateGitHubRepository } from "./git.js";
import type { RepositoryContext, StackSummary } from "./types.js";

const languageByExtension: Record<string, string> = {
  ".c": "C",
  ".cc": "C++",
  ".cpp": "C++",
  ".cs": "C#",
  ".go": "Go",
  ".java": "Java",
  ".js": "JavaScript",
  ".jsx": "JavaScript",
  ".kt": "Kotlin",
  ".php": "PHP",
  ".py": "Python",
  ".rb": "Ruby",
  ".rs": "Rust",
  ".swift": "Swift",
  ".ts": "TypeScript",
  ".tsx": "TypeScript",
};

const packageNames = new Set([
  "package.json",
  "pyproject.toml",
  "requirements.txt",
  "pom.xml",
  "build.gradle",
  "build.gradle.kts",
  "go.mod",
  "Cargo.toml",
]);

const forbiddenName = /(^|\/)(\.env|\.git|node_modules|vendor|dist|build)(\/|$)|(?:secret|credential|private[_-]?key|\.pem$|\.p12$)/i;
const textExtension = /\.(?:c|cc|cpp|cs|go|java|js|jsx|json|kt|md|php|py|rb|rs|swift|toml|ts|tsx|txt|xml|ya?ml)$/i;

export function detectStack(files: string[]): StackSummary {
  const counts = new Map<string, number>();
  for (const file of files) {
    const language = languageByExtension[path.extname(file).toLowerCase()];
    if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
  }

  return {
    languages: [...counts.entries()]
      .map(([language, count]) => ({ language, files: count }))
      .sort((a, b) => b.files - a.files),
    packageFiles: files.filter((file) => packageNames.has(path.basename(file))),
    testFiles: files.filter((file) => /(?:^|\/)(?:test|tests)|(?:test|spec)\.[^.]+$/i.test(file)).length,
    trackedFiles: files.length,
  };
}

export function chooseContextFiles(files: string[], maximum = 18): string[] {
  const safe = files.filter(
    (file) => !forbiddenName.test(file) && (textExtension.test(file) || path.basename(file) === "README.md"),
  );
  const priority = safe.filter(
    (file) => path.basename(file).toLowerCase() === "readme.md" || packageNames.has(path.basename(file)),
  );
  const remainder = safe.filter((file) => !priority.includes(file));
  if (remainder.length === 0) return priority.slice(0, maximum);

  const slots = Math.max(0, maximum - priority.length);
  const sampled: string[] = [];
  for (let index = 0; index < slots && index < remainder.length; index += 1) {
    const position = Math.floor((index * remainder.length) / slots);
    const candidate = remainder[position];
    if (candidate) sampled.push(candidate);
  }
  return [...priority, ...sampled].slice(0, maximum);
}

async function readSafeFile(root: string, relativePath: string): Promise<string | undefined> {
  const rootReal = await fs.realpath(root);
  const target = path.resolve(root, relativePath);
  const targetReal = await fs.realpath(target);
  if (targetReal !== rootReal && !targetReal.startsWith(`${rootReal}${path.sep}`)) return undefined;

  const stats = await fs.stat(targetReal);
  if (!stats.isFile() || stats.size > 100_000) return undefined;
  const content = await fs.readFile(targetReal, "utf8");
  if (content.includes("\0")) return undefined;
  return content;
}

export async function buildRepositoryContext(
  root: string,
  maxCharacters: number,
): Promise<RepositoryContext> {
  const remote = await validateGitHubRepository(root);
  const rawFiles = await runGit(root, ["ls-files", "-z"]);
  const trackedFiles = rawFiles.split("\0").filter(Boolean);
  const selected = chooseContextFiles(trackedFiles);
  const contextFiles: Array<{ path: string; content: string }> = [];
  let used = 0;

  for (const relativePath of selected) {
    const content = await readSafeFile(root, relativePath);
    if (!content) continue;
    const remaining = maxCharacters - used;
    if (remaining <= 0) break;
    const excerpt = content.slice(0, remaining);
    contextFiles.push({ path: relativePath, content: excerpt });
    used += excerpt.length;
  }

  return {
    root,
    remote,
    stack: detectStack(trackedFiles),
    files: contextFiles,
  };
}
