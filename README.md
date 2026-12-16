# Expert mode (dsh-plugin-expert-mode)

**English** | [简体中文](./README.zh.md)

A per-conversation "Expert mode" switch for DeepSeek Harness. When it is on, the AI works like an expert: it restates the full request and waits for your confirmation before acting, reports progress in plain sentences while it works, stops to handle a new message that arrives mid-run, digs out needs you did not say out loud, and backs every claim with checkable evidence. Each conversation has its own switch.

![Expert button in the message box](assets/screenshot-1.png)

## What it does when on

The system prompt gains eight rules:

1. On any new request, change or addition, restate the goal, requirements, constraints and acceptance criteria in full first, then stop and wait for confirmation.
2. Only when your message is and is just a plain confirmation (such as "OK") may it proceed with the confirmed plan; anything else triggers a new full restatement first.
3. When the request is unclear, offer 8–12 professional terms from that field, rewrite the request in professional language, and keep answers structured, concise and easy to read.
4. No minimal fixes or patches: look at the root cause first, then give a structurally sound solution that actually solves the problem.
5. Go deeper instead of wider: point out what a top expert would do but you did not ask — first-hand material to read, concrete methods, objective evidence — and tell you how to decide, where to get information and how to check the result.
6. Evidence for every conclusion (data, sources, command output, files, reproducible steps), not just "done".
7. Report progress by stage while working: at the start, after an important step or batch of tool calls, on a notable finding, on a failure that needs a retry, when changing direction, or while waiting for you or an external result — write one plain sentence saying what is done, what was found and what is next. Not every tool call, but never several steps in silence. Reports are ordinary assistant text, with no extra tool calls and no spam.
8. A new message from you while it is working (not a plain confirmation) stops the current advance first, and is handled by its meaning: stop ("stop", "wait") → reply one sentence that it has stopped and wait for instructions; change or addition → merge the previously confirmed parts and the change into a new full restatement, say which done parts are kept and which are discarded, then wait for confirmation; status question → answer with one sentence of current progress first, then wait. Tool calls are blocked meanwhile; it must not switch to another tool to retry.

## Hard gates

While Expert mode is on:

- If your latest message is not a plain confirmation, tool calls are blocked until the model has restated the full request and you have confirmed.
- If the model makes 3 silent tool steps in a row (no plain-text progress in between), the next tool call is held once (at most 2 times per turn) with a reminder to report progress first; after that it re-issues the tool call and continues. Subagent sessions without a direct user message are exempt.
- A status line under the message box shows the current progress sentence, step number and tools, "stopping to handle your new message", or "waiting for your confirmation". It appears only while Expert mode is on.

Turning Expert mode off removes the rules and the gates together.

## Usage

- The "Expert" button left of the model selector toggles the mode for the current conversation.
- Command: `/expert` or `/expert on` turns it on; `/expert off` turns it off. The old `/rigor` command still works.
- Settings → Expert mode: make new conversations start with Expert mode on (by time periods), or hide the input button.

## Install

- npm (recommended): add `dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add dsh-plugin-expert-mode`. A fresh release can take up to 24 hours to appear automatically; pin the version to get it now: `dsh plugin --profile <profile> add dsh-plugin-expert-mode@0.4.0`.
- From source (needs git on this machine): enter `github:Derrick-PENG/dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add github:Derrick-PENG/dsh-plugin-expert-mode`.
- Local folder: choose this directory in DSH → Plugins.
- Or link it into a profile: add `"dsh-plugin-expert-mode": "link:<dir>"` to the profile's `package.json` dependencies, then enable `id: dsh-expert-mode` in the profile's `cordis.patch.yml`.

## Configuration

Change it in Settings → Expert mode, or in the profile's `cordis.patch.yml`:

```yaml
- id: dsh-expert-mode
  config:
    showInputButton: true        # show the Expert button in the message box
    defaultOnPeriods: []         # time ranges where new conversations start with Expert mode on, [{ start, end }]; end: null means always on
```

## Compatibility and notes

- Runtime: DSH 0.3.x (`engines.dsh` is `^0.3.0-rc.1`).
- Fully local: no network calls, no data collection, no changes to tool permissions. It only adds rules to the system prompt and holds tool calls when the gates apply.
- Icon: `icon.svg` and `assets/icon.png`.

## License

MIT
