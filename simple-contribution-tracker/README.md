# Simple Contribution Tracker

This separate VS Code extension is the no-AI version of the contribution tool. It always:

- selects exactly five tracked source files;
- adds one language-appropriate one-line comment to each;
- creates five separate commits;
- pushes a new `comment-contrib/...` branch;
- uses no API key, OpenAI SDK, or other AI service.

## Run it

Open this folder directly in a new VS Code window:

```text
/Users/ryanshankar/Documents/ChatGPT/General Projects/simple-contribution-tracker
```

Then run:

```bash
npm install
npm run check
```

Press `F5`. In the Extension Development Host, press `Cmd+Shift+P` and choose **Simple Contributions: Add 5 Comments & Push**.

Select the target repository, such as:

```text
/Users/ryanshankar/Documents/Competitive-Programming-Solutions
```

Git must already be authenticated with GitHub for the automatic push to succeed.
