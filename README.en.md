# Expert mode (dsh-plugin-expert-mode)

**English** | [简体中文](./README.md)

A per-conversation "Expert mode" switch for DeepSeek Harness. When it is on, the AI works like an expert: before your confirmation it may do a bounded read-only look at project conventions and current state (default: at most 6 calls and 30 seconds), then restates the full request and waits; pure questions are answered after a read-only look. It reports progress in plain sentences while it works, stops to handle a new message that arrives mid-run, digs out needs you did not say out loud, and backs every claim with checkable evidence. Each conversation has its own switch. Reporting progress while working is global and stays on even when Expert mode is off.

![Expert button in the message box](assets/screenshot-1.png)

## What it does when on

The system prompt gains eight rules:

1. On any new request, change or addition, it may first do a bounded read-only look at project conventions and current state, then restate the goal, requirements, constraints and acceptance criteria in full, then stop and wait for confirmation. Before confirmation, edits and commands are blocked (default mode).
2. Only when your message is and is just a plain confirmation (such as "OK") may it proceed with the confirmed plan; anything else triggers a new full restatement first.
3. When the request is unclear, offer 8–12 professional terms from that field, rewrite the request in professional language, and keep answers structured, concise and easy to read.
4. No minimal fixes or patches: look at the root cause first, then give a structurally sound solution that actually solves the problem.
5. Go deeper instead of wider: point out what a top expert would do but you did not ask — first-hand material to read, concrete methods, objective evidence — and tell you how to decide, where to get information and how to check the result.
6. Evidence for every conclusion (data, sources, command output, files, reproducible steps), not just "done".
7. "Report progress while working" is a global requirement and applies even when Expert mode is off (see the section below).
8. A new message from you while it is working (not a plain confirmation) stops the current advance first, and is handled by its meaning: stop ("stop", "wait") → reply one sentence that it has stopped, and resume only after you say "continue"; change or addition → merge the previously confirmed parts and the change into a new full restatement, say which done parts are kept and which are discarded, then wait for confirmation; status question or other question → do a bounded read-only look and answer first, without editing. During stop or status, tool retries are blocked; pure questions allow read-only tools within the budget.

## Report progress while working (global, always on)

Whether Expert mode is on or off, and in any repository, the AI reports progress while working: at the start, after an important step or batch of tool calls, on a notable finding, on a failure that needs a retry, when changing direction, or while waiting for you or an external result — write one plain sentence saying what is done, what was found and what is next. Not every tool call, but never several steps in silence. Reports are ordinary assistant text, with no extra tool calls and no spam.

If the model makes 3 silent tool steps in a row (no plain-text progress in between), the next tool call is held once (at most 2 times per turn) with a reminder to report progress first; after that it re-issues the tool call and continues. Subagent sessions without a direct user message are exempt. The status line under the message box also shows the current progress sentence, step number and tools, and stays visible when Expert mode is off.

## Hard gates

While Expert mode is on:

- Before a new request or change is confirmed: the default mode allows read-only tools only (read files, list directories, search, view images), with a call and time budget (default at most 6 calls and 30 seconds from the first read-only call; once used up it must restate first). Edits and commands are always blocked. Settings can switch to "block all tools" or "do not block tools".
- Pure questions or status checks: it looks read-only (same budget) and answers directly, without editing.
- Only plain confirmations (such as "OK", "yes", "go ahead") proceed directly; other messages are reclassified.
- The status line under the message box shows "stopping to handle your new message", the read-only lookup state, or "waiting for your confirmation".

Turning Expert mode off removes the expert rules such as restating and confirming; reporting progress while working is global and stays on.

## Usage

- The "Expert" button left of the model selector toggles the mode for the current conversation.
- Command: `/expert` or `/expert on` turns it on; `/expert off` turns it off.
- Settings → Expert mode: make new conversations start with Expert mode on (by time periods), hide the input button, choose the gate before confirmation (block all tools / allow read-only lookup (recommended) / do not block tools), and set the read-only call and time limits.

## Install

- npm (recommended): add `dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add dsh-plugin-expert-mode`. A fresh release can take up to 24 hours to appear automatically; pin the version to get it now: `dsh plugin --profile <profile> add dsh-plugin-expert-mode@0.6.0`.
- From source (needs git on this machine): enter `github:Derrick-PENG/dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add github:Derrick-PENG/dsh-plugin-expert-mode`.
- Local folder: choose this directory in DSH → Plugins.
- Or link it into a profile: add `"dsh-plugin-expert-mode": "link:<dir>"` to the profile's `package.json` dependencies, then enable `id: dsh-plugin-expert-mode` in the profile's `cordis.patch.yml`.

## Configuration

Change it in Settings → Expert mode, or in the profile's `cordis.patch.yml`:

```yaml
- id: dsh-plugin-expert-mode
  config:
    showInputButton: true        # show the Expert button in the message box
    defaultOnPeriods: []         # time ranges where new conversations start with Expert mode on, [{ start, end }]; end: null means always on
    restatementGate: readonly    # gate before confirmation: strict / readonly (default) / off
    readonlyMaxCalls: 6          # max read-only calls (1–50)
    readonlyMaxSeconds: 30       # max read-only seconds from the first call (5–600)
```

## Compatibility and notes

- Runtime: DSH 0.3.x (`engines.dsh` is `^0.3.0-rc.1`).
- Fully local: no network calls, no data collection, no changes to tool permissions. It only adds rules to the system prompt and holds tool calls when the gates apply (non-confirmation turns only in Expert mode; silent progress steps always).
- Icon: `icon.svg` and `assets/icon.png`.

## License

MIT
