import * as vscode from "vscode";
import * as path from "node:path";
import { applyTarget, findFiveTargets } from "./comments.js";
import { commitFile, createBranch, push, validateRepository } from "./git.js";

async function chooseRepository(): Promise<string | undefined> {
  const folders = vscode.workspace.workspaceFolders ?? [];
  const items = folders.map((folder) => ({ label: path.basename(folder.uri.fsPath), description: folder.uri.fsPath, root: folder.uri.fsPath }));
  items.push({ label: "Browse…", description: "Choose another local repository", root: "" });
  const picked = await vscode.window.showQuickPick(items, { title: "Choose a GitHub-connected repository" });
  if (!picked) return undefined;
  if (picked.root) return picked.root;
  return (await vscode.window.showOpenDialog({ canSelectFiles: false, canSelectFolders: true, canSelectMany: false }))?.[0]?.fsPath;
}

async function run(): Promise<void> {
  const root = await chooseRepository();
  if (!root) return;
  await validateRepository(root);
  await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Adding five source comments", cancellable: false }, async (progress) => {
    const targets = await findFiveTargets(root);
    const branch = await createBranch(root);
    for (let index = 0; index < targets.length; index += 1) {
      const target = targets[index];
      if (!target) continue;
      progress.report({ message: `${index + 1}/5: ${target.path}` });
      await applyTarget(root, target);
      await commitFile(root, target.path);
    }
    progress.report({ message: `Pushing ${branch}…` });
    await push(root, branch);
    void vscode.window.showInformationMessage(`Pushed five comment commits to ${branch}.`);
  });
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(vscode.commands.registerCommand("simpleContributions.run", async () => {
    try { await run(); }
    catch (error) { void vscode.window.showErrorMessage(`Simple Contribution Tracker: ${error instanceof Error ? error.message : String(error)}`); }
  }));
}

export function deactivate(): void {}
