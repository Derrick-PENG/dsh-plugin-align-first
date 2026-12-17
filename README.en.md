# Expert mode (dsh-plugin-expert-mode)

**English** | [简体中文](./README.md)

A per-conversation "Expert mode" switch for DeepSeek Harness. When it is on, the AI works like an expert: a new conversation automatically reads the project's conventions and introductions (AGENTS.md, CONTEXT.md, README.md and the top-level directory list); before your confirmation it may do a bounded read-only look at current state, then restate the full request and waits (new request or change: default at most 4 calls and 20 seconds; pure query: 15 calls and 120 seconds; optional deep research: 30 calls and 300 seconds); pure questions are answered after a read-only look. It reports progress in plain sentences while it works, stops to handle a new message that arrives mid-run, digs out needs you did not say out loud, and backs every claim with checkable evidence. Each conversation has its own switch. Reporting progress while working is global and stays on even when Expert mode is off.

![Expert button in the message box](assets/screenshot-1.png)

## What it does when on

The system prompt gains eight rules:

1. A new conversation automatically reads the workspace's project conventions and introductions (AGENTS.md, CONTEXT.md, README.md and the top-level directory list); on any new request, change or addition, it only does a bounded read-only look for missing material, then restates the goal, requirements, constraints and acceptance criteria in full. If the restatement uses technical terms you may not understand, it adds a "Term notes" bullet list briefly explaining each term, then stops and waits for confirmation. Before confirmation, edits and commands are blocked (default mode).
2. Only when your message is and is just a plain confirmation (such as "OK"), AND the AI has already produced the full restatement, may it proceed with the confirmed plan. Before the restatement, words like "continue" or "OK" do not lift the gate; anything else triggers a new full restatement first.
3. When the request is unclear, offer 8–12 professional terms from that field, rewrite the request in professional language, and keep answers structured, concise and easy to read.
4. No minimal fixes or patches: look at the root cause first, then give a structurally sound solution that actually solves the problem.
5. Go deeper instead of wider: point out what a top expert would do but you did not ask — first-hand material to read, concrete methods, objective evidence — and tell you how to decide, where to get information and how to check the result.
6. Evidence for every conclusion (data, sources, command output, files, reproducible steps), not just "done".
7. "Report progress while working" is a global requirement and applies even when Expert mode is off (see the section below).
8. A new message from you while it is working (not a plain confirmation) stops the current advance first, and is handled by its meaning: stop ("stop", "wait") → reply one sentence that it has stopped, and resume only after you say "continue"; change or addition → merge the previously confirmed parts and the change into a new full restatement, say which done parts are kept and which are discarded, then wait for confirmation; status question or other question → do a bounded read-only look and answer first, without editing. During stop or status, tool retries are blocked; pure questions allow read-only tools within the budget.

## Report progress while working (global, always on)

Whether Expert mode is on or off, and in any repository, the AI reports progress while working: at the start, after an important step or batch of tool calls, on a notable finding, on a failure that needs a retry, when changing direction, or while waiting for you or an external result — write one plain sentence saying what is done, what was found and what is next. Not every tool call, but never several steps in silence. Reports are ordinary assistant text, with no extra tool calls and no spam.

If the model makes 3 silent tool steps in a row (no plain-text progress in between), the next tool call is held once (at most 2 times per turn) with a reminder to report progress first; after that it re-issues the tool call and continues. Subagent sessions without a direct user message are exempt. Under the message box there is a compact progress pill showing only a short summary (such as "Working · step 2" or "Waiting"); hover it or focus it with the keyboard to open a bubble with the full progress sentence, step number and tools. It stays visible when Expert mode is off.

## Hard gates

While Expert mode is on:

- Before a new request or change is confirmed: the default mode allows read-only tools only (read files, list directories, search, view images), with a call and time budget (new request or change: default at most 4 calls and 20 seconds from the first read-only call; once used up it must restate first). Read-only detection checks a tool's read-only hints and blocks tools whose name or description carries write, delete or execute actions. Edits and commands are always blocked. Settings can switch to "block all tools" or "do not block tools".
- Pure questions or status checks: it looks read-only and answers directly, default at most 15 calls and 120 seconds, without editing.
- Deep research (off by default in Settings): only when you explicitly ask to "research first" or "investigate thoroughly" does that round get a deeper read-only budget of 30 calls and 300 seconds.
- A plain confirmation (such as "OK", "yes", "go ahead") proceeds directly only after the AI has produced its restatement; before that, such words do not lift the gate and the restatement is still required; other messages are reclassified.
- The compact pill under the message box shows only a short summary ("Stopping", "Lookup 1/4", "Waiting", ...); hover it or focus it with the keyboard to see the full wording ("stopping to handle your new message", the read-only lookup progress with used/max calls and seconds left, or "waiting for your confirmation").

Turning Expert mode off removes the expert rules such as restating and confirming; reporting progress while working is global and stays on.

## Usage

- The "Expert" button left of the model selector toggles the mode for the current conversation.
- Command: `/expert` or `/expert on` turns it on; `/expert off` turns it off; `/expert followed by your request` turns Expert mode on and sends the rest of the text to the AI as a new request for this turn.
- Settings → Expert mode: shows the running version and current gate; settings are split into scenario cards: **General** (switch to turn Expert mode on by default for new conversations, the list of workspaces where new conversations default to Expert mode, show the input button), **Gate before confirmation** (block all tools / allow read-only lookup (recommended) / do not block tools), **New request or change** (read-only calls and time), **Pure query** (read-only calls and time), and **Deep research** (switch plus read-only calls and time). Each card has a color-highlighted compact note card under its title explaining why these settings exist in one or two short sentences. Click View details at the top right to open a dialog with What it does and How to turn it on and off. Settings changes save automatically.
- Expert mode is off by default. Turning on "Expert mode on by default for new conversations" makes every new conversation in every workspace start with it on; the whole "Workspaces where new conversations start on by default" section (title, description, button, sub-cards) is muted, cannot be edited and has no effect. When that switch is off, the workspace list is editable and effective: new conversations opened in listed workspaces start with Expert mode on, and other workspaces start with it off. Clicking Add workspace opens a dialog listing workspaces not deleted from the DSH sidebar, with the same names as the sidebar, and multi-select checkboxes (you can also add a path manually in the dialog); deleted workspaces are no longer shown and are dropped when you save; only Save writes the list, while Cancel, closing the dialog or pressing Esc changes nothing; the selected workspaces are shown as one sub-card list, with each workspace name, path and Remove button on its own row, separated by divider lines. The list only affects new conversations, never open ones; you can still toggle Expert mode at any time with the Expert button or `/expert on` / `/expert off`. If toggling the button fails, the reason shows in its tooltip and you can click it again to retry.

## Install

- npm (recommended): add `dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add dsh-plugin-expert-mode`. A fresh release can take up to 24 hours to appear automatically; pin the version to get it now: `dsh plugin --profile <profile> add dsh-plugin-expert-mode@0.7.12`.
- From source (needs git on this machine): enter `github:Derrick-PENG/dsh-plugin-expert-mode` in DSH → Plugins, or run `dsh plugin --profile <profile> add github:Derrick-PENG/dsh-plugin-expert-mode`.
- Local folder: choose this directory in DSH → Plugins.
- Or link it into a profile: add `"dsh-plugin-expert-mode": "link:<dir>"` to the profile's `package.json` dependencies, then enable `id: dsh-plugin-expert-mode` in the profile's `cordis.patch.yml`.

## Configuration

Change it in Settings → Expert mode, or in the profile's `cordis.patch.yml`:

```yaml
- id: dsh-plugin-expert-mode
  config:
    showInputButton: true        # show the Expert button in the message box
    defaultOnNewSession: false   # turn Expert mode on by default for every new conversation (default false; when true the workspace list is disabled and has no effect)
    defaultOnWorkspaces: []      # workspaces whose new conversations start with Expert mode on while defaultOnNewSession is false
    restatementGate: readonly    # gate before confirmation: strict / readonly (default) / off
    readonlyMaxCalls: 4          # max read-only calls before confirming a new request or change (1–50)
    readonlyMaxSeconds: 20       # max read-only seconds before confirming a new request or change (5–600)
    queryMaxCalls: 15            # max read-only calls for a pure query (1–50)
    queryMaxSeconds: 120         # max read-only seconds for a pure query (5–600)
    deepResearch: false          # allow deep research when explicitly requested
    deepResearchMaxCalls: 30     # max read-only calls in deep research (1–50)
    deepResearchMaxSeconds: 300  # max read-only seconds in deep research (5–600)
```

## Compatibility and notes

- Runtime: DSH 0.3.x (`engines.dsh` is `^0.3.0-rc.1`).
- After upgrading the plugin or changing its code, reload plugins or restart DSH for the change to take effect; changes made on the settings page save automatically.
- Fully local: no network calls, no data collection, no changes to tool permissions. It only adds rules to the system prompt and holds tool calls when the gates apply (non-confirmation turns only in Expert mode; silent progress steps always).
- Icon: `icon.svg` and `assets/icon.png`.

## License

MIT
