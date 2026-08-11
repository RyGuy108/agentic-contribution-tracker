# AI Tiny Contributions

A local VS Code extension that scans a GitHub-connected repository, asks OpenAI for 5–10 tiny code improvements, creates one commit per selected improvement, and pushes the contribution branch automatically.

## What it does

1. Lets you choose an existing local repository with a GitHub `origin` remote.
2. Detects its languages, package metadata, and tests.
3. Randomly chooses a contribution count from 5 through 10 for each run.
4. Sends a bounded, secret-filtered sample of tracked text files to the OpenAI Responses API.
5. Generates that many independent edits. Each edit targets an existing file, uses an exact search-and-replace operation, adds no more than two lines, and touches at most eight lines.
6. Requires the AI to provide a specific, imperative commit subject that accurately describes each edit.
7. Selects all proposals by default; you can deselect any you do not want.
8. Creates an `ai-contrib/...` branch and one normal commit per contribution.
9. Pushes the branch to `origin` immediately after the commits succeed. There is no additional push confirmation.

The extension does not force-push, rewrite history, change remotes, modify Git identity, or commit directly to the default branch.

## Setup

Requirements:

- Node.js 20 or newer
- VS Code 1.100 or newer
- Git
- An OpenAI API key

Install dependencies and verify the extension:

```bash
npm install
npm run check
```

Open this folder in VS Code and press `F5` to launch an Extension Development Host.

## Use

In the Extension Development Host, open the Command Palette and run:

1. **AI Contributions: Set OpenAI API Key**
2. **AI Contributions: Generate, Commit & Push**

The API key is saved in VS Code SecretStorage. Alternatively, start VS Code with `OPENAI_API_KEY` in its environment.

Settings:

- `aiTinyContributions.model` — defaults to `gpt-5.6-luna`
- `aiTinyContributions.maxContextCharacters` — maximum source context sent to OpenAI

## Repository safeguards

- Requires a clean Git worktree and a GitHub `origin` remote.
- Reads only tracked, reasonably sized text files.
- Excludes common secret, credential, dependency, and build-output paths.
- Treats repository content as untrusted text in the model prompt.
- Rejects absolute paths, traversal, symlink escapes, ambiguous replacements, and changes larger than the tiny-edit limits.
- Validates every selected edit before creating the contribution branch.
- Runs Git using explicit argument arrays rather than shell commands.

## Development

```bash
npm run compile
npm test
```

The pure repository and patch validation logic is covered by Vitest tests in `test/`.
