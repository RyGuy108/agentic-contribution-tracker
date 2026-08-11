# AI Contribution Assistant — Technical Draft

## Goal

Build a local VS Code extension that lets the user choose a Git repository already connected to GitHub, analyzes its technology stack, proposes 5–10 small and useful contributions, and helps implement them safely with AI assistance.

The extension will optimize for genuine repository improvements—not empty commits. It creates tiny exact edits, one commit per selected contribution, and pushes the new contribution branch without a second confirmation.

## Proposed technology stack

- **Runtime:** Node.js 22 LTS
- **Language:** TypeScript with strict type checking
- **Host UI:** VS Code Extension API
- **Extension views:** VS Code Quick Pick, progress notifications, diff editor, and an optional Webview results panel
- **AI:** Official OpenAI JavaScript SDK using the Responses API
- **AI model default:** `gpt-5.6-luna` for economical repository triage and simple edits; configurable in settings
- **Structured responses:** JSON schema validated with Zod
- **Git:** Git CLI invoked with explicit arguments; no shell interpolation
- **Process execution:** `execa` for Git and test commands
- **Testing:** Vitest for unit tests and `@vscode/test-electron` for extension integration tests
- **Formatting/linting:** ESLint and Prettier
- **Secrets:** `OPENAI_API_KEY` from the environment or VS Code SecretStorage; never committed or sent to GitHub

## User workflow

1. Run **AI Contributions: Choose Repository** from the Command Palette.
2. Choose an open VS Code workspace folder or browse to another local folder.
3. Validate that the folder:
   - is a Git worktree;
   - has no unresolved merge or rebase;
   - has a GitHub remote;
   - has an acceptable working-tree state.
4. Detect the repository stack from files such as `package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, CI workflows, test configuration, and source extensions.
5. Build a bounded repository summary. Ignore secrets, `.git`, dependency folders, build output, binaries, and files excluded by `.gitignore`.
6. Randomly choose an integer from 5 through 10, then ask the AI for exactly that many ranked, small contribution proposals. Each proposal includes:
   - title and rationale;
   - affected files;
   - estimated risk;
   - validation command;
   - expected user-visible result.
   - a specific imperative commit subject describing the exact edit.
7. Let the user select proposals. The extension never assumes all proposals should be implemented.
8. Create a new branch named `ai-contrib/<date>-<topic>` after approval.
9. Implement one selected proposal at a time using structured patch output restricted to the repository.
10. Format, lint, and test. Reject changes that fail path, size, secret, or command-safety checks.
11. Validate all selected edits before creating a branch.
12. Create one normal local commit per selected contribution.
13. Push the completed contribution branch automatically. Opening a pull request can be an optional later feature.

## Architecture

### Extension commands

- `aiContrib.chooseRepository`
- `aiContrib.scanRepository`
- `aiContrib.planContributions`
- `aiContrib.implementSelected`
- `aiContrib.reviewChanges`
- `aiContrib.commitApproved`
- `aiContrib.pushBranch`

### Core modules

- `repository-selector.ts` — folder selection and GitHub remote validation
- `stack-detector.ts` — languages, frameworks, package manager, tests, lint, and build tooling
- `repository-summary.ts` — bounded, secret-aware context collection
- `ai-client.ts` — OpenAI Responses API calls and structured-output validation
- `planner.ts` — ranks 5–10 useful contribution candidates
- `patch-validator.ts` — ensures edits stay inside the repository and meet configured limits
- `git-service.ts` — status, branch, diff, commit, and push operations
- `command-policy.ts` — allowlisted project commands with user review for unknown commands
- `review-controller.ts` — diff presentation and accept/reject flow
- `audit-log.ts` — local session record without secrets or source content

## Safety and quality rules

- Never commit directly to the default branch.
- Push only from the dedicated run command, after every selected edit validates and commits successfully.
- Never rewrite Git history, force-push, delete branches, or modify remotes.
- Never execute commands proposed directly by the model.
- Only run detected package-manager scripts or a small built-in allowlist; show unknown commands for approval.
- Respect `.gitignore` and configurable exclusions.
- Do not send `.env` files, credentials, private keys, tokens, dependency trees, generated artifacts, or large/binary files to the model.
- Reject absolute paths, `..` traversal, symlink escapes, and edits outside the selected repository.
- Limit files changed and lines changed per contribution.
- Require a clean validation result or a clearly acknowledged exception before committing.
- Preserve the repository's existing Git author configuration and add no AI attribution.

## Contribution categories

The planner should prefer useful, low-risk work such as:

- focused unit tests;
- documentation corrections and examples;
- accessibility improvements;
- small bug fixes with reproduction evidence;
- type-safety and input-validation improvements;
- lint or formatting fixes when the repository already defines those tools;
- dependency-free developer-experience improvements;
- narrowly scoped refactors backed by tests.

It should avoid generated churn, empty commits, arbitrary README edits, dependency upgrades without a reason, large refactors, security-sensitive code, and repeated changes made only to inflate contribution counts.

## MVP scope

The first version supports one local repository at a time, GitHub `origin` remotes over HTTPS or SSH, common-language stack detection, AI-generated plans, prevalidated one-at-a-time patches, one commit per contribution, and an automatic branch push.

Go, Rust, Java, and multi-repository workspaces can follow after the core safety and review flow is proven.

## Open decisions before implementation

1. Decide whether a later version should optionally open a pull request after pushing.
2. Add language-specific compile/test detection after validating the core flow against the Competitive Programming Solutions repository.
