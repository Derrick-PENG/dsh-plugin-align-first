# Requirements alignment (dsh-plugin-align-first)

[**简体中文**](./README.md) | English

A session-level **Requirements alignment** switch for DeepSeek Harness: the AI first researches and aligns the request with you, and starts work only after your OK. Only **on / off**.

## What it does when on

1. **Research and align first**: after a new request or change, the AI may use tools to read, search, inspect and analyze; tools serve only research and requirement alignment — no writing files, changing config, installing dependencies, committing, deploying, sending messages or running state-changing commands. There is no limit on tool type or count. Then it restates the goal, requirements, limits and acceptance criteria in plain words, adds brief term notes for jargon, and stops to wait for your OK.
2. **A time limit for thinking only**: each turn is timed from your new message; default 2 minutes, adjustable from 10 seconds to 10 minutes. Before every step the system tells the AI the limit, elapsed and remaining seconds, and the AI keeps an eye on the time itself. When time is up, all tool calls are blocked and the AI must wrap up in text. Timeout only stops analysis — it never counts as your OK.
3. **Execution only after a plain confirmation**: only when your message is purely a confirmation and the AI has already restated the request without calling another tool does execution begin. After your OK and before acting, the AI repeats the fully aligned requirements once more in full, then starts working directly without stopping again. The time limit does not block execution.
4. **Pure questions are answered directly**: the AI may research with tools and answer directly, still timed. If the system prompt still asks for a restatement, the AI prefixes its reply with `【需求对齐模式·查询】`.
5. **Interruptions**: a non-confirmation message arriving mid-execution stops the work. "Stop" gets a one-line acknowledgement and resumes only on "continue"; a new or changed requirement gets a list of work done so far, the merged remaining plan (kept / dropped / added), a full restatement, then a stop for confirmation; a progress question gets one status sentence. Interrupt turns research only and are timed too.
6. New conversations automatically read the workspace's AGENTS.md, CONTEXT.md, README.md and root listing.

## Button menu

Click the **需求对齐** button in the message box:

- **需求对齐模式**: on / off for this session.
- **思考分析时间上限** (shown when on): a slider and a manual input for 10 s–10 min, default 2 min, saved per session; shows remaining time this turn and "时间到，收尾中" at the limit.
- **画图说明** (off by default, per session): when on, the AI is asked to use diagrams, tables or small HTML examples when helpful, labelled as illustrative; without drawing tools it falls back to text diagrams, Markdown tables or code blocks. Before confirmation, visual aids are only for alignment and never a reason to change project files.

The limit starts on each new user message and covers research and restatement only; waiting and execution after your OK are not timed. The pill under the message box also shows remaining time.

## Settings

Settings → 需求对齐模式 has only two switches, saved to the profile's `cordis.patch.yml`:

- **新对话默认开启需求对齐模式** (default off): applies to new conversations in all workspaces; existing sessions keep their own state.
- **边做边汇报** (default off): when on, applies to all conversations whether or not the alignment mode is on. The AI reports progress in plain text at milestones: starting, finishing an important step or batch, a finding, a retry after failure, a direction change, or waiting on you/external results. After 3 tool-only steps it is blocked once (at most twice per turn) until it reports. Sub-agent sessions without direct user messages are exempt. A compact progress pill appears under the message box.

Old read-only time/limit, gate tiers and workspace-list settings are removed; old config fields are stripped on opening or saving.

## Usage

- Button: the **需求对齐** button left of the model selector; opens the menu above and shows on/off state and remaining time.
- Commands:
  - `/expert`, `/expert on`: enable;
  - `/expert off`: disable;
  - `/expert limit 120` or `/expert 120`: set this session's limit to 120 seconds; `/expert limit 2分钟` and `/expert limit 90秒` also work; range 10–600 seconds;
  - `/expert visual on|off`: toggle visual aids;
  - `/expert followed by a request`: enable the mode and send that text as the new request.

## Install

- npm: add `dsh-plugin-align-first` in DSH Plugins, or `dsh plugin --profile <profile> add dsh-plugin-align-first@0.10.0`.
- Source: `github:Derrick-PENG/dsh-plugin-align-first`.
- Local: pick this folder in DSH Plugins, or link it in `<profile>/package.json` and enable it in `cordis.patch.yml`.

The old repository `Derrick-PENG/dsh-plugin-expert-mode` stays at its old version and is no longer updated; new releases live in `dsh-plugin-align-first`.

## Configuration

```yaml
- id: dsh-plugin-align-first
  config:
    defaultOnNewSession: false   # start new conversations with the mode on
    progressReportEnabled: false # progress reporting while working, default off
```

The time limit and visual aids are per session and are not configured here.

## Compatibility and notes

- DSH 0.3.x (`engines.dsh` is `^0.3.0-rc.1`); reload plugins or restart DSH after updating.
- The plugin id changed from `dsh-plugin-expert-mode` to `dsh-plugin-align-first`; profiles with the old name must switch the dependency and `cordis.patch.yml` id/name to the new one. Saved per-session alignment state is kept.
- Purely local: no network calls, no data collection, no extra tool permissions.
- Icons: `icon.svg`, `assets/icon.png`. License: MIT.
