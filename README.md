# AI Tiny Contributions

A VS Code extension that proposes small edits to a GitHub-connected repository. It presents the proposals for selection, then commits each selected edit separately and pushes a new `ai-contrib/…` branch.

## How it works

[`repository.ts`](src/repository.ts) builds a bounded sample of tracked text files, excluding common credential and generated paths. [`ai.ts`](src/ai.ts) sends that sample to OpenAI and requests structured search-and-replace edits. [`patches.ts`](src/patches.ts) validates paths, replacement matches, and edit size before [`git.ts`](src/git.ts) creates the branch and commits. Proposals are selected by default and can be deselected before the push.

## Run locally

Use VS Code 1.100+, Node.js 20+, npm, Git, and an OpenAI API key.

```bash
npm install
npm run check
```

Open this checkout in VS Code and press F5. In the Extension Development Host, run **AI Contributions: Set OpenAI API Key**, then **AI Contributions: Generate, Commit & Push**. Use a clean test repository whose source can be sent to the API. The command pushes the new branch automatically after applying the selected edits.
