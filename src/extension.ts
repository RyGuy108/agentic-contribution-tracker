import * as vscode from "vscode";
import * as path from "node:path";
import { randomInt } from "node:crypto";
import { createContributionPlan } from "./ai.js";
import {
  commitFiles,
  createContributionBranch,
  pushBranch,
  requireCleanWorktree,
  validateGitHubRepository,
} from "./git.js";
import { applyContribution, sanitizeCommitSubject, validateContributions } from "./patches.js";
import { buildRepositoryContext } from "./repository.js";
import type { Contribution } from "./types.js";

const apiKeySecret = "aiTinyContributions.openaiApiKey";
const repositoryState = "aiTinyContributions.repository";

interface ContributionItem extends vscode.QuickPickItem {
  contribution: Contribution;
}

export function randomContributionCount(
  randomInteger: (minimum: number, maximum: number) => number = randomInt,
): number {
  return randomInteger(5, 11);
}

async function chooseRepository(context: vscode.ExtensionContext): Promise<string | undefined> {
  const saved = context.globalState.get<string>(repositoryState);
  const workspacePaths = vscode.workspace.workspaceFolders?.map((folder) => folder.uri.fsPath) ?? [];
  const candidates = [...new Set([saved, ...workspacePaths].filter((item): item is string => Boolean(item)))];
  const items: Array<vscode.QuickPickItem & { root?: string }> = candidates.map((root) => ({
    label: path.basename(root),
    description: root,
    root,
  }));
  items.push({ label: "$(folder-opened) Browse for a repository…" });

  const picked = await vscode.window.showQuickPick(items, {
    title: "Choose a GitHub-connected repository",
    placeHolder: "Select a workspace or browse",
  });
  if (!picked) return undefined;

  let root = picked.root;
  if (!root) {
    const folders = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      title: "Choose a GitHub-connected repository",
    });
    root = folders?.[0]?.fsPath;
  }
  if (!root) return undefined;

  await validateGitHubRepository(root);
  await context.globalState.update(repositoryState, root);
  return root;
}

async function getApiKey(context: vscode.ExtensionContext): Promise<string | undefined> {
  const stored = await context.secrets.get(apiKeySecret);
  if (stored) return stored;
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;

  const entered = await vscode.window.showInputBox({
    title: "OpenAI API key",
    prompt: "Stored securely in VS Code SecretStorage and never committed",
    password: true,
    ignoreFocusOut: true,
  });
  if (!entered) return undefined;
  await context.secrets.store(apiKeySecret, entered.trim());
  return entered.trim();
}

async function runContributionFlow(context: vscode.ExtensionContext): Promise<void> {
  const root = await chooseRepository(context);
  if (!root) return;
  await requireCleanWorktree(root);

  const apiKey = await getApiKey(context);
  if (!apiKey) {
    throw new Error("An OpenAI API key is required.");
  }

  const configuration = vscode.workspace.getConfiguration("aiTinyContributions");
  const count = randomContributionCount();
  const model = configuration.get<string>("model", "gpt-5.6-luna");
  const maxContext = configuration.get<number>("maxContextCharacters", 30_000);

  const selected = await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: "AI Tiny Contributions",
      cancellable: false,
    },
    async (progress) => {
      progress.report({ message: "Scanning repository…" });
      const repository = await buildRepositoryContext(root, maxContext);
      progress.report({ message: `Planning ${count} tiny contributions with ${model}…` });
      const plan = await createContributionPlan(apiKey, model, count, repository);

      const items: ContributionItem[] = plan.contributions.map((contribution) => ({
        label: contribution.title,
        description: contribution.edit.path,
        detail: `${contribution.reason} • Commit: ${contribution.commitSubject}`,
        picked: true,
        contribution,
      }));
      const picks = await vscode.window.showQuickPick(items, {
        title: "Select tiny contributions (all selected by default)",
        canPickMany: true,
        ignoreFocusOut: true,
      });
      return picks?.map((item) => item.contribution);
    },
  );

  if (!selected?.length) return;

  await validateContributions(root, selected);

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: "Applying and pushing tiny contributions",
      cancellable: false,
    },
    async (progress) => {
      const branch = await createContributionBranch(root);
      for (let index = 0; index < selected.length; index += 1) {
        const contribution = selected[index];
        if (!contribution) continue;
        progress.report({ message: `${index + 1}/${selected.length}: ${contribution.title}` });
        const changedPath = await applyContribution(root, contribution);
        await commitFiles(root, [changedPath], sanitizeCommitSubject(contribution.commitSubject));
      }
      progress.report({ message: `Pushing ${branch}…` });
      await pushBranch(root, branch);
      void vscode.window.showInformationMessage(
        `Pushed ${selected.length} tiny contributions to ${branch}.`,
      );
    },
  );
}

function showError(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  void vscode.window.showErrorMessage(`AI Tiny Contributions: ${message}`);
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("aiTinyContributions.chooseRepository", async () => {
      try {
        const root = await chooseRepository(context);
        if (root) void vscode.window.showInformationMessage(`Selected ${root}`);
      } catch (error) {
        showError(error);
      }
    }),
    vscode.commands.registerCommand("aiTinyContributions.setApiKey", async () => {
      const key = await vscode.window.showInputBox({
        title: "OpenAI API key",
        password: true,
        ignoreFocusOut: true,
      });
      if (key) {
        await context.secrets.store(apiKeySecret, key.trim());
        void vscode.window.showInformationMessage("OpenAI API key stored in VS Code SecretStorage.");
      }
    }),
    vscode.commands.registerCommand("aiTinyContributions.clearApiKey", async () => {
      await context.secrets.delete(apiKeySecret);
      void vscode.window.showInformationMessage("Stored OpenAI API key cleared.");
    }),
    vscode.commands.registerCommand("aiTinyContributions.run", async () => {
      try {
        await runContributionFlow(context);
      } catch (error) {
        showError(error);
      }
    }),
  );
}

export function deactivate(): void {}
