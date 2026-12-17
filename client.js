/**
 * dsh-plugin-expert-mode — client half.
 *
 * 输入框右侧的「专家」按钮、会话状态显示，以及配置页。
 */

window.__ModuleLoader__.load({
  id: 'dsh-plugin-expert-mode',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-plugin-expert-mode'
    const STYLE_ID = 'dsh-plugin-expert-mode-style'
    const CONFIG_URL = '/api/dsh-plugin-expert-mode/config'
    const WORKSPACES_URL = '/api/dsh-plugin-expert-mode/workspaces'

    const zh = {
      'chip.on': '专家模式：已开启，点击关闭',
      'chip.off': '专家模式：已关闭，点击开启',
      'chip.onPending': '专家模式：正在开启…',
      'chip.offPending': '专家模式：正在关闭…',
      'chip.label': '专家',
      'chip.label.on': '专家',
      'chip.error': '操作失败，请再试一次',

      'progress.interrupted': '已收到你的新消息，正在停下来按你说的处理',
      'progress.restatingBusy': '已收到新消息，正在调整',
      'progress.query': '专家模式：只读查看中（不改文件、不执行命令）',
      'progress.waitingConfirm': '专家模式：等你确认',
      'progress.busy': '正在干活',
      'progress.stepLabel': '第 {n} 步',
      'progress.budget.readonly': '只读查看 {used}/{max} · 剩余 {seconds} 秒',
      'progress.budget.query': '只读查询 {used}/{max} · 剩余 {seconds} 秒',
      'progress.budget.deep': '深度调研 {used}/{max} · 剩余 {seconds} 秒',
      'progress.short.busy': '正在干活',
      'progress.short.interrupted': '正在停下处理',
      'progress.short.restatingBusy': '正在调整',
      'progress.short.waitingConfirm': '等你确认',
      'progress.short.query': '只读查看中',
      'progress.short.budget.readonly': '只读 {used}/{max}',
      'progress.short.budget.query': '查询 {used}/{max}',
      'progress.short.budget.deep': '调研 {used}/{max}',
      'progress.detailLabel': '完整进度',

      'config.title': '专家模式',
      'config.intro': '按专家的方法做事：先完整复述需求等你确认，挖出你没说出口的需求，用专业语言重写，往深处做，并拿可检验的证据说话。边做边汇报是全局能力，开不开专家模式都会生效。',
      'config.help.open': '查看说明',
      'config.help.title': '关于专家模式',
      'config.help.close': '关闭',
      'config.purposeTitle': '它有什么用',
      'config.purpose.noPatch.title': '不做最小修补',
      'config.purpose.noPatch.desc': '不默认最小改动、不打补丁，先看问题本质，再给结构上能真正解决问题的方案。',
      'config.purpose.restate.title': '先复述，再动手',
      'config.purpose.restate.desc': '新会话会自动读取当前工作区的 AGENTS.md、CONTEXT.md、README.md 和根目录列表；收到新需求或改动，还可以在预算内只读补充查看，再整体复述目标和要解决的问题；复述里出现你听不懂的专业术语时，会在后面用「术语说明」要点逐条简短解释；确认前不能改文件或执行命令（默认档位），只有 AI 先真正输出复述、且之后没再调工具，你回复纯确认（如“确定”）才动手；没复述时回复“继续”“确认”不会解除门禁。只是提问或查现状时按查询预算直接只读查看并回答。',
      'config.purpose.hidden.title': '挖出没说出口的需求',
      'config.purpose.hidden.desc': '主动说出你真正想要但没说的需求，并告诉你：怎么决定、从哪拿信息、怎么检查结果。',
      'config.purpose.terms.title': '用专家的话重写需求',
      'config.purpose.terms.desc': '你表达不清时，给你 8～12 个这个领域的专业词，用专业语言重写你的需求；回答保持有结构、简洁、好懂。',
      'config.purpose.deeper.title': '往深处做',
      'config.purpose.deeper.desc': '说出顶级专家会做、但你没问的事：该看的一手材料、具体方法，和能证明结果正确的证据。',
      'config.purpose.evidence.title': '拿证据说话',
      'config.purpose.evidence.desc': '所有结论都给可检验的证据，不只说“已完成”。',
      'config.purpose.progress.title': '边干边报进度（全局生效）',
      'config.purpose.progress.desc': '不管开没开专家模式都会生效：执行时按阶段用一句话告诉你做到哪了、发现了什么、下一步做什么；若连续多步不吭声，会先被拦一下，让它先报再继续。',
      'config.purpose.interrupt.title': '中途可以叫停或改需求',
      'config.purpose.interrupt.desc': '执行中你发来不是纯确认的消息，它会先停下：叫停就停手一句话说明，之后回复“继续”才接着做；改需求就把已确认内容和变更整合成新的整体需求重新复述等你确认；问进展或只提问就先只读查看并回你一句。',
      'config.usageTitle': '怎么开启和关闭',
      'config.usage.button': '在对话输入框右侧，点「专家」按钮。',
      'config.usage.command': '也可以输入 /expert 开启，/expert off 关闭，或直接输入 /expert 后面跟需求，把需求交给 AI。',
      'config.usage.scope': '它是按对话单独开关的。一个对话开了，不影响别的对话；也不会改变你能用的功能，只是在你确认复述前拦住改文件、执行命令这类操作。关闭专家模式只撤掉复述确认这些专家规则；「边做边汇报」是全局的，关了也照常生效。',
      'config.settingsTitle': '设置',
      'config.group.general.title': '常规',
      'config.group.general.why': '控制默认是否开启专家模式、哪些工作区默认开启，以及输入框里是否显示按钮。',
      'config.group.new.title': '新需求或改动',
      'config.group.new.why': '新需求先只读了解项目，再复述给你确认；限制次数和时长，免得等太久。',
      'config.group.query.title': '纯查询',
      'config.group.query.why': '纯查询不用确认，可直接只读查看；也限时限次，避免查太久。',
      'config.group.deep.title': '深度调研',
      'config.group.deep.why': '默认关闭；你明确说“先调研一下”时才用，给更大的查看预算。',
      'config.defaultOn.title': '新对话默认开启专家模式',
      'config.defaultOn.desc': '打开后所有新对话都开启；关闭时由下面的名单决定。',
      'config.workspaces.title': '默认开启专家模式的工作区',
      'config.workspaces.desc': '总开关关闭时生效：名单里的工作区新对话自动开启。',
      'config.workspaces.disabled': '总开关已打开，名单置灰不生效；关闭后可编辑。',
      'config.workspaces.empty': '名单为空，所有工作区的新对话都默认不打开。',
      'config.workspaces.add': '添加工作区',
      'config.workspaces.remove': '移除',
      'config.workspaces.modalTitle': '选择工作区',
      'config.workspaces.modalDesc': '勾选工作区，点「保存」生效（只列 DSH 左侧栏未删除的工作区）。',
      'config.workspaces.cancel': '取消',
      'config.workspaces.save': '保存',
      'config.workspaces.close': '关闭',
      'config.workspaces.retry': '重试',
      'config.workspaces.loading': '正在读取工作区列表…',
      'config.workspaces.placeholder': '输入工作区路径，例如 G:\\项目目录',
      'config.workspaces.manualTitle': '手动填写路径',
      'config.workspaces.manualAdd': '添加路径',
      'config.workspaces.noOptions': '没有可勾选的工作区（DSH 左侧栏里还没有工作区），可以在下面手动填写路径添加。',
      'config.workspaces.loadFailed': '工作区列表暂时读不到，可以在下面手动填写路径添加。',
      'config.workspaces.invalid': '请输入工作区路径。',
      'config.workspaces.duplicate': '这个工作区已经在列表里了。',
      'config.showButton.title': '显示输入框里的「专家」按钮',
      'config.showButton.desc': '关闭后仍可用 /expert 开关。',
      'config.gate.title': '确认前门禁',
      'config.gate.why': '先确认需求再动手，避免理解偏了乱改。',
      'config.gate.field.title': '门禁档位',
      'config.gate.desc': '只读查看只包括读文件、列目录、搜索和看图；改文件和执行命令始终拦住。',
      'config.gate.strict': '禁止任何工具',
      'config.gate.strict.desc': '确认前什么工具都不能用。',
      'config.gate.readonly': '允许只读查看（推荐）',
      'config.gate.readonly.desc': '可在预算内只读查看，用完就停下复述。',
      'config.gate.off': '不拦工具',
      'config.gate.off.desc': '确认前也能调用工具，只保留复述提示。',
      'config.readonly.calls.title': '只读调用上限',
      'config.readonly.calls.desc': '范围 1～50，默认 4。',
      'config.readonly.seconds.title': '只读时长上限',
      'config.readonly.seconds.desc': '范围 5～600 秒，默认 20 秒。',
      'config.query.calls.title': '只读调用上限',
      'config.query.calls.desc': '范围 1～50，默认 15。',
      'config.query.seconds.title': '只读时长上限',
      'config.query.seconds.desc': '范围 5～600 秒，默认 120 秒。',
      'config.deep.title': '开启深度调研',
      'config.deep.desc': '仅在你明确要求调研时生效。',
      'config.deep.calls.title': '只读调用上限',
      'config.deep.calls.desc': '范围 1～50，默认 30。',
      'config.deep.seconds.title': '只读时长上限',
      'config.deep.seconds.desc': '范围 5～600 秒，默认 300 秒。',
      'config.deep.disabledHint': '需先开启深度调研，且门禁选「允许只读查看」。',
      'config.readonly.disabledHint': '门禁选「允许只读查看」时才生效。',
      'config.readonly.invalid': '请输入 1～50 的整数',
      'config.readonly.invalidSeconds': '请输入 5～600 的整数',
      'config.unit.calls': '次',
      'config.unit.seconds': '秒',
      'config.loading': '正在读取设置…',
      'config.loadFailed': '暂时读不到设置，请点下面的按钮重试。',
      'config.retry': '重试',
      'config.saving': '正在保存…',
      'config.autoSave': '改动会自动保存。',
      'config.saveFailed': '保存失败，请再试一次。',
      'config.version.label': '当前运行版本',
      'config.gate.current': '当前门禁档位',
    }

    const en = {
      'chip.on': 'Expert mode: on — click to turn off',
      'chip.off': 'Expert mode: off — click to turn on',
      'chip.onPending': 'Expert mode: turning on…',
      'chip.offPending': 'Expert mode: turning off…',
      'chip.label': 'Expert',
      'chip.label.on': 'Expert',
      'chip.error': 'Could not update Expert mode. Please try again.',

      'progress.interrupted': 'Got your new message — stopping to handle it',
      'progress.restatingBusy': 'Got a new message — adjusting',
      'progress.query': 'Expert mode: read-only lookup (no edits, no commands)',
      'progress.waitingConfirm': 'Expert mode: waiting for your confirmation',
      'progress.busy': 'Working',
      'progress.stepLabel': 'step {n}',
      'progress.budget.readonly': 'Read-only lookup {used}/{max} · {seconds}s left',
      'progress.budget.query': 'Read-only query {used}/{max} · {seconds}s left',
      'progress.budget.deep': 'Deep research {used}/{max} · {seconds}s left',
      'progress.short.busy': 'Working',
      'progress.short.interrupted': 'Stopping',
      'progress.short.restatingBusy': 'Adjusting',
      'progress.short.waitingConfirm': 'Waiting',
      'progress.short.query': 'Read-only',
      'progress.short.budget.readonly': 'Lookup {used}/{max}',
      'progress.short.budget.query': 'Query {used}/{max}',
      'progress.short.budget.deep': 'Research {used}/{max}',
      'progress.detailLabel': 'Full progress',

      'config.title': 'Expert mode',
      'config.intro': 'Acts like an expert: restates the full request and waits for your confirmation first, uncovers what you did not say, rewrites it in professional terms, goes deeper, and backs claims with evidence. Reporting progress while working is global and stays on whether Expert mode is on or off.',
      'config.help.open': 'View details',
      'config.help.title': 'About Expert mode',
      'config.help.close': 'Close',
      'config.purposeTitle': 'What it does',
      'config.purpose.noPatch.title': 'No quick patches',
      'config.purpose.noPatch.desc': 'Does not default to the smallest change or a patch. It looks at the root cause first and proposes a structurally sound fix.',
      'config.purpose.restate.title': 'Restate before acting',
      'config.purpose.restate.desc': 'A new conversation automatically reads the workspace AGENTS.md, CONTEXT.md, README.md and the top-level directory list; on any new request or change it may also do a bounded read-only look at current state, then restate the goal and the problem in full. If the restatement uses technical terms you may not understand, it adds a short "Term notes" bullet list explaining each term. A plain confirmation such as "OK" lifts the gate only after the AI has produced the restatement without another tool call; before that, edits and commands stay blocked and words like "continue" do not unlock it (in the default mode). Pure questions are answered after a read-only look under the query budget.',
      'config.purpose.hidden.title': 'Uncover unspoken needs',
      'config.purpose.hidden.desc': 'Points out what you likely want but did not say, and tells you how to decide, where to get information, and how to check the result.',
      'config.purpose.terms.title': 'Rewrite the request in expert terms',
      'config.purpose.terms.desc': 'When your request is unclear, offers 8–12 professional terms used by experts in that field and rewrites it in professional language; answers stay structured, concise, and easy to read.',
      'config.purpose.deeper.title': 'Go deeper',
      'config.purpose.deeper.desc': 'Mentions what a top expert would do but you did not ask: first-hand materials to read, concrete methods, and objective evidence that the result is correct.',
      'config.purpose.evidence.title': 'Back claims with evidence',
      'config.purpose.evidence.desc': 'Gives checkable evidence for every conclusion, not just "done".',
      'config.purpose.progress.title': 'Report progress while working (always on)',
      'config.purpose.progress.desc': 'Works whether Expert mode is on or off: during execution it reports in one sentence at each stage what is done, what was found, and what is next; if it stays silent for several steps, a tool call is held until it reports first.',
      'config.purpose.interrupt.title': 'Interrupt or change the request mid-run',
      'config.purpose.interrupt.desc': 'A new message that is not a plain confirmation stops the run first: for stop, it halts and says so, and resumes only when you say "continue"; for a change, it merges the confirmed parts with the change into a new full restatement and waits for your confirmation; for a status or other question, it looks read-only and answers first.',
      'config.usageTitle': 'Turn it on or off',
      'config.usage.button': 'Click the "Expert" button on the right side of the message box.',
      'config.usage.command': 'Or type /expert to turn it on, /expert off to turn it off, or /expert followed by your request to send it to the AI.',
      'config.usage.scope': 'It is switched per conversation. Turning it on here does not affect other conversations or the features you can use; it only holds edits and commands until you confirm the restatement. Turning Expert mode off removes only the expert rules such as restating and confirming; reporting progress while working is global and stays on.',
      'config.settingsTitle': 'Settings',
      'config.group.general.title': 'General',
      'config.group.general.why': 'Controls whether Expert mode starts on, which workspaces start on by default, and whether the message-box button is shown.',
      'config.group.new.title': 'New request or change',
      'config.group.new.why': 'A new request can look around read-only before restating for your OK; capped so you do not wait long.',
      'config.group.query.title': 'Pure query',
      'config.group.query.why': 'A pure query needs no confirmation and can look read-only right away; still capped in calls and time.',
      'config.group.deep.title': 'Deep research',
      'config.group.deep.why': 'Off by default; used only when you ask to research first, with a larger budget.',
      'config.defaultOn.title': 'On by default for new conversations',
      'config.defaultOn.desc': 'When on, all new conversations start with Expert mode on; when off, the list below decides.',
      'config.workspaces.title': 'Workspaces where new conversations start on by default',
      'config.workspaces.desc': 'Active only while the switch above is off: new conversations in listed workspaces start on.',
      'config.workspaces.disabled': 'The switch above is on, so this list is muted and inactive; turn it off to edit.',
      'config.workspaces.empty': 'The list is empty, so new conversations start off in every workspace.',
      'config.workspaces.add': 'Add workspace',
      'config.workspaces.remove': 'Remove',
      'config.workspaces.modalTitle': 'Choose workspaces',
      'config.workspaces.modalDesc': 'Check workspaces and click Save (only workspaces not deleted from the DSH sidebar are shown).',
      'config.workspaces.cancel': 'Cancel',
      'config.workspaces.save': 'Save',
      'config.workspaces.close': 'Close',
      'config.workspaces.retry': 'Retry',
      'config.workspaces.loading': 'Loading workspaces…',
      'config.workspaces.placeholder': 'Enter a workspace path, e.g. G:\\projects\\demo',
      'config.workspaces.manualTitle': 'Enter a path manually',
      'config.workspaces.manualAdd': 'Add path',
      'config.workspaces.noOptions': 'No workspaces to check (the DSH sidebar has no workspaces yet). You can enter a path below.',
      'config.workspaces.loadFailed': 'Could not load the workspace list. You can still enter a path below.',
      'config.workspaces.invalid': 'Enter a workspace path.',
      'config.workspaces.duplicate': 'This workspace is already on the list.',
      'config.showButton.title': 'Show the Expert button in the message box',
      'config.showButton.desc': 'When off, /expert still works.',
      'config.gate.title': 'Gate before confirmation',
      'config.gate.why': 'Confirms the goal before acting, so it does not edit the wrong thing.',
      'config.gate.field.title': 'Gate level',
      'config.gate.desc': 'Read-only covers reading files, listing folders, searching and viewing images; edits and commands are always blocked.',
      'config.gate.strict': 'Block all tools',
      'config.gate.strict.desc': 'No tool may run before confirmation.',
      'config.gate.readonly': 'Allow read-only lookup (recommended)',
      'config.gate.readonly.desc': 'May read only within budget, then stops to restate.',
      'config.gate.off': 'Do not block tools',
      'config.gate.off.desc': 'Tools are allowed before confirmation; only the restatement prompt remains.',
      'config.readonly.calls.title': 'Read-only call limit',
      'config.readonly.calls.desc': 'Range 1–50, default 4.',
      'config.readonly.seconds.title': 'Read-only time limit',
      'config.readonly.seconds.desc': 'Range 5–600 s, default 20 s.',
      'config.query.calls.title': 'Read-only call limit',
      'config.query.calls.desc': 'Range 1–50, default 15.',
      'config.query.seconds.title': 'Read-only time limit',
      'config.query.seconds.desc': 'Range 5–600 s, default 120 s.',
      'config.deep.title': 'Enable deep research',
      'config.deep.desc': 'Only applies when you explicitly ask to research.',
      'config.deep.calls.title': 'Read-only call limit',
      'config.deep.calls.desc': 'Range 1–50, default 30.',
      'config.deep.seconds.title': 'Read-only time limit',
      'config.deep.seconds.desc': 'Range 5–600 s, default 300 s.',
      'config.deep.disabledHint': 'Turn on Deep research and set the gate to "Allow read-only lookup" first.',
      'config.readonly.disabledHint': 'Only active when the gate allows read-only lookup.',
      'config.readonly.invalid': 'Enter an integer from 1 to 50',
      'config.readonly.invalidSeconds': 'Enter an integer from 5 to 600',
      'config.unit.calls': 'calls',
      'config.unit.seconds': 'sec',
      'config.loading': 'Loading settings…',
      'config.loadFailed': 'Could not load settings. Try again below.',
      'config.retry': 'Retry',
      'config.saving': 'Saving…',
      'config.autoSave': 'Changes are saved automatically.',
      'config.saveFailed': 'Could not save. Please try again.',
      'config.version.label': 'Running version',
      'config.gate.current': 'Current gate',
    }

    function normalizeConfigValue(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      const intOr = (input, min, max, fallback) => (Number.isInteger(input) && input >= min && input <= max ? input : fallback)
      return {
        defaultOnNewSession: value.defaultOnNewSession === true,
        defaultOnWorkspaces: Array.isArray(value.defaultOnWorkspaces)
          ? value.defaultOnWorkspaces.filter((item) => typeof item === 'string' && item.trim() !== '')
          : [],
        showInputButton: value.showInputButton !== false,
        restatementGate: value.restatementGate === 'strict' || value.restatementGate === 'off' ? value.restatementGate : 'readonly',
        readonlyMaxCalls: intOr(value.readonlyMaxCalls, 1, 50, 4),
        readonlyMaxSeconds: intOr(value.readonlyMaxSeconds, 5, 600, 20),
        queryMaxCalls: intOr(value.queryMaxCalls, 1, 50, 15),
        queryMaxSeconds: intOr(value.queryMaxSeconds, 5, 600, 120),
        deepResearch: value.deepResearch === true,
        deepResearchMaxCalls: intOr(value.deepResearchMaxCalls, 1, 50, 30),
        deepResearchMaxSeconds: intOr(value.deepResearchMaxSeconds, 5, 600, 300),
        version: typeof value.version === 'string' ? value.version : 'unknown',
      }
    }

    function cleanWorkspacePath(value) {
      let text = typeof value === 'string' ? value.trim() : ''
      if (text.length >= 2) {
        const first = text[0]
        const last = text[text.length - 1]
        if ((first === '"' && last === '"') || (first === "'" && last === "'")) text = text.slice(1, -1).trim()
      }
      if (text.length > 1 && /[\\/]$/.test(text) && !/^[a-zA-Z]:[\\/]$/.test(text)) text = text.replace(/[\\/]+$/, '')
      return text
    }

    function workspaceKey(value) {
      let text = cleanWorkspacePath(value).replace(/\\/g, '/')
      if (text === '') return ''
      const unc = text.startsWith('//')
      text = text.replace(/\/+/g, '/')
      if (unc) text = '/' + text
      if (text.length > 1 && text.endsWith('/') && !/^[a-zA-Z]:\/$/.test(text)) text = text.replace(/\/+$/, '')
      if (/^[a-zA-Z]:/.test(text)) text = text[0].toLowerCase() + text.slice(1)
      return /^[a-zA-Z]:\//.test(text) || text.startsWith('//') ? text.toLowerCase() : text
    }

    function configErrorMessage(payload, fallback) {
      if (payload !== null && typeof payload === 'object') {
        if (typeof payload.message === 'string' && payload.message.trim() !== '') return payload.message
        const error = payload.error
        if (error !== null && typeof error === 'object' && typeof error.message === 'string' && error.message.trim() !== '') {
          return error.message
        }
      }
      return fallback
    }

    const configState = {
      value: null,
      loading: false,
      error: null,
    }
    const configListeners = new Set()
    let pendingLoad = null

    function notifyConfig() {
      for (const listener of configListeners) listener()
    }

    function getSnapshot() {
      return { value: configState.value, loading: configState.loading, error: configState.error }
    }

    async function requestConfig() {
      const response = await fetch(CONFIG_URL, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
        throw new Error(configErrorMessage(payload, 'Could not load settings.'))
      }
      const value = normalizeConfigValue(payload.value)
      if (value === null) throw new Error('Settings response was not valid.')
      return value
    }

    async function requestWorkspaces() {
      const response = await fetch(WORKSPACES_URL, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
        throw new Error(configErrorMessage(payload, 'Could not load workspaces.'))
      }
      const list = payload.value !== null && typeof payload.value === 'object' && Array.isArray(payload.value.workspaces)
        ? payload.value.workspaces
        : []
      const result = []
      const seen = new Set()
      for (const item of list) {
        if (item === null || typeof item !== 'object' || typeof item.path !== 'string' || item.path.trim() === '') continue
        const path = cleanWorkspacePath(item.path)
        const key = workspaceKey(path)
        if (key === '' || seen.has(key)) continue
        seen.add(key)
        result.push({ path, name: typeof item.name === 'string' && item.name !== '' ? item.name : path })
      }
      return result
    }

    function loadConfig() {
      if (pendingLoad !== null) return pendingLoad
      if (configState.value === null) {
        configState.loading = true
        notifyConfig()
      }
      pendingLoad = (async () => {
        try {
          configState.value = await requestConfig()
          configState.error = null
        } catch (error) {
          configState.error = error instanceof Error ? error.message : String(error)
        } finally {
          configState.loading = false
          pendingLoad = null
          notifyConfig()
        }
      })()
      return pendingLoad
    }

    async function saveConfig(next) {
      const response = await fetch(CONFIG_URL, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'x-dsh-plugin-expert-mode': '1',
        },
        body: JSON.stringify({
          defaultOnNewSession: next.defaultOnNewSession === true,
          defaultOnWorkspaces: Array.isArray(next.defaultOnWorkspaces) ? next.defaultOnWorkspaces : [],
          showInputButton: next.showInputButton !== false,
          restatementGate: next.restatementGate,
          readonlyMaxCalls: next.readonlyMaxCalls,
          readonlyMaxSeconds: next.readonlyMaxSeconds,
          queryMaxCalls: next.queryMaxCalls,
          queryMaxSeconds: next.queryMaxSeconds,
          deepResearch: next.deepResearch === true,
          deepResearchMaxCalls: next.deepResearchMaxCalls,
          deepResearchMaxSeconds: next.deepResearchMaxSeconds,
        }),
      })
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
        throw new Error(configErrorMessage(payload, 'Could not save settings.'))
      }
      const value = normalizeConfigValue(payload.value)
      if (value !== null) {
        configState.value = value
        configState.error = null
        notifyConfig()
      }
      return value
    }

    function useConfig() {
      const [snapshot, setSnapshot] = React.useState(getSnapshot)
      React.useEffect(() => {
        const listener = () => setSnapshot(getSnapshot())
        configListeners.add(listener)
        const wake = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          void loadConfig()
        }
        window.addEventListener('focus', wake)
        document.addEventListener('visibilitychange', wake)
        void loadConfig()
        return () => {
          configListeners.delete(listener)
          window.removeEventListener('focus', wake)
          document.removeEventListener('visibilitychange', wake)
        }
      }, [])
      return snapshot
    }

    function readText(t, key, fallback) {
      if (typeof t === 'function') {
        const value = t(key)
        if (typeof value === 'string' && value !== '') return value
      }
      return zh[key] ?? fallback ?? key
    }

    function errorText(error) {
      if (error instanceof Error) return String(error.message || '')
      return String(error ?? '')
    }

    function ConfigIcon() {
      return h('svg', { viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
        h('path', { d: 'M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z' }),
        h('path', { d: 'm8.7 12.1 2.2 2.2 4.4-4.7' }),
      )
    }

    function ExpertSwitch(props) {
      const state = props.useProjection('expert')
      const configSnap = useConfig()
      const [running, setRunning] = React.useState(false)
      const [error, setError] = React.useState(null)
      const alive = React.useRef(true)

      React.useEffect(() => {
        alive.current = true
        return () => {
          alive.current = false
        }
      }, [])

      if (configSnap.value !== null && configSnap.value.showInputButton === false) return null

      const active = Boolean(state?.active)
      const pending = Boolean(state?.pending) || running

      const toggle = () => {
        if (pending) return
        if (error !== null) setError(null)
        setRunning(true)
        const command = active ? '/expert off' : '/expert'
        try {
          Promise.resolve(props.execute(command)).then(
            (reply) => {
              if (!alive.current) return
              setRunning(false)
              if (reply === null || typeof reply !== 'object') {
                setError(readText(props.t, 'chip.error'))
                return
              }
              if (reply.ok === false) {
                setError(errorText(reply.error))
                return
              }
              if (reply.value === undefined) {
                setError(readText(props.t, 'chip.error'))
                return
              }
              const result = reply.value.result
              if (result !== null && typeof result === 'object' && result.kind === 'error') {
                setError(errorText(result.text))
              }
            },
            (reason) => {
              if (!alive.current) return
              setRunning(false)
              setError(errorText(reason))
            },
          )
        } catch (reason) {
          setRunning(false)
          setError(errorText(reason))
        }
      }

      const title = error !== null
        ? `${readText(props.t, 'chip.error')}: ${error}`
        : pending
          ? readText(props.t, active ? 'chip.offPending' : 'chip.onPending')
          : readText(props.t, active ? 'chip.on' : 'chip.off')

      return h('button', {
        type: 'button',
        className: 'drg-chip' + (active ? ' drg-chip-on' : '') + (error !== null ? ' drg-chip-error' : ''),
        'data-dsh-expert-chip': '',
        'aria-label': title,
        title,
        'aria-pressed': active ? 'true' : 'false',
        disabled: pending,
        onClick: toggle,
      },
        h(ConfigIcon),
        h('span', { className: 'drg-chip-label' }, readText(props.t, active ? 'chip.label.on' : 'chip.label')),
        h('span', { className: 'drg-chip-dot', 'aria-hidden': 'true' }),
      )
    }

    function ConfigSwitch(props) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': props.checked ? 'true' : 'false',
        'aria-label': props.label,
        className: 'drg-switch' + (props.checked ? ' drg-switch-on' : ''),
        disabled: props.disabled,
        onClick: props.onToggle,
      }, h('span', { className: 'drg-switch-knob', 'aria-hidden': 'true' }))
    }

    function ProgressDock(props) {
      const state = props.useProjection('expert')
      const budget = state && state.budget && typeof state.budget === 'object' ? state.budget : null
      const [now, setNow] = React.useState(() => Date.now())
      const [open, setOpen] = React.useState(false)
      const [placement, setPlacement] = React.useState(null)
      const triggerRef = React.useRef(null)
      const popoverRef = React.useRef(null)
      const tooltipId = React.useId()
      React.useEffect(() => {
        if (budget === null || !state.busy) return undefined
        setNow(Date.now())
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
      }, [budget === null ? null : budget.kind, budget === null ? 0 : budget.used, budget === null ? 0 : budget.maxCalls, budget === null ? 0 : budget.maxSeconds, state ? state.busy : false])
      React.useLayoutEffect(() => {
        if (!open) {
          setPlacement(null)
          return undefined
        }
        const update = () => {
          const trigger = triggerRef.current
          const popover = popoverRef.current
          if (trigger === null || popover === null) return
          const t = trigger.getBoundingClientRect()
          const p = popover.getBoundingClientRect()
          const margin = 8
          let left = t.left
          if (left + p.width > window.innerWidth - margin) left = window.innerWidth - margin - p.width
          if (left < margin) left = margin
          let top = t.top - p.height - 8
          if (top < margin) top = t.bottom + 8
          setPlacement({ left: Math.floor(left - t.left), top: Math.floor(top - t.top) })
        }
        update()
        const observer = typeof ResizeObserver === 'function' && popoverRef.current !== null
          ? new ResizeObserver(update)
          : null
        if (observer !== null) observer.observe(popoverRef.current)
        window.addEventListener('resize', update)
        return () => {
          if (observer !== null) observer.disconnect()
          window.removeEventListener('resize', update)
        }
      }, [open])
      if (!state) return null
      const t = props.t
      const remaining = budget === null
        ? 0
        : budget.startedAt === null
          ? budget.maxSeconds
          : Math.max(0, Math.ceil((budget.startedAt + budget.maxSeconds * 1000 - now) / 1000))
      const budgetText = budget === null
        ? null
        : readText(t, 'progress.budget.' + budget.kind)
          .replace('{used}', String(budget.used))
          .replace('{max}', String(budget.maxCalls))
          .replace('{seconds}', String(remaining))
      const budgetShort = budget === null
        ? null
        : readText(t, 'progress.short.budget.' + budget.kind)
          .replace('{used}', String(budget.used))
          .replace('{max}', String(budget.maxCalls))
      let fullText = null
      let shortText = null
      if (state.interrupted && state.busy) {
        fullText = readText(t, 'progress.interrupted')
        shortText = readText(t, 'progress.short.interrupted')
      } else if (budget !== null && state.busy) {
        fullText = budgetText
        shortText = budgetShort
      } else if (state.restating && state.busy) {
        fullText = readText(t, 'progress.restatingBusy')
        shortText = readText(t, 'progress.short.restatingBusy')
      } else if (state.restating) {
        fullText = readText(t, 'progress.waitingConfirm')
        shortText = readText(t, 'progress.short.waitingConfirm')
      } else if (state.queryOnly && !state.busy) {
        fullText = readText(t, 'progress.query')
        shortText = readText(t, 'progress.short.query')
      } else if (state.busy) {
        const parts = [typeof state.progress === 'string' && state.progress !== '' ? state.progress : readText(t, 'progress.busy')]
        const stepText = typeof state.step === 'number' && state.step > 0
          ? readText(t, 'progress.stepLabel').replace('{n}', String(state.step))
          : null
        if (typeof state.step === 'number' && state.step > 0) {
          parts.push(stepText)
        }
        if (Array.isArray(state.tools) && state.tools.length > 0) {
          parts.push(state.tools.join('、'))
        }
        fullText = parts.join(' · ')
        shortText = readText(t, 'progress.short.busy') + (stepText === null ? '' : ' · ' + stepText)
      }
      if (fullText === null || fullText === '') return null
      if (shortText === null || shortText === '') shortText = fullText
      const popoverStyle = placement === null
        ? undefined
        : { left: placement.left + 'px', top: placement.top + 'px', bottom: 'auto' }
      return h('div', {
        className: 'drg-progress-wrap' + (open ? ' drg-progress-wrap-open' : ''),
        'data-dsh-expert-progress': '',
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      },
        h('button', {
          type: 'button',
          className: 'drg-progress-trigger' + (state.busy ? ' drg-progress-busy' : '') + (state.interrupted ? ' drg-progress-interrupt' : ''),
          ref: triggerRef,
          'aria-describedby': tooltipId,
          'aria-expanded': open ? 'true' : 'false',
          onKeyDown: (event) => {
            if (event.key === 'Escape') {
              setOpen(false)
              event.currentTarget.blur()
            }
          },
        },
          h('span', { className: 'drg-progress-dot', 'aria-hidden': 'true' }),
          h('span', { className: 'drg-progress-text', role: 'status', 'aria-live': 'polite' }, shortText),
        ),
        h('div', { id: tooltipId, role: 'tooltip', className: 'drg-progress-popover', ref: popoverRef, style: popoverStyle },
          h('div', { className: 'drg-progress-popover-label' }, readText(t, 'progress.detailLabel')),
          h('div', { className: 'drg-progress-popover-text' }, fullText),
        ),
      )
    }

    function ConfigSetting(props) {
      return h('div', { className: 'drg-setting' },
        h('div', { className: 'drg-setting-copy' },
          h('div', { className: 'drg-setting-title' }, props.label),
          h('p', { className: 'drg-setting-desc' }, props.description),
        ),
        h(ConfigSwitch, {
          label: props.label,
          checked: props.checked,
          disabled: props.disabled,
          onToggle: props.onToggle,
        }),
      )
    }

    function ConfigSegmented(props) {
      return h('div', { className: 'drg-seg', role: 'radiogroup', 'aria-label': props.label },
        props.options.map((option) =>
          h('button', {
            key: option.value,
            type: 'button',
            role: 'radio',
            'aria-checked': props.value === option.value ? 'true' : 'false',
            className: 'drg-seg-btn' + (props.value === option.value ? ' drg-seg-btn-on' : ''),
            disabled: props.disabled,
            title: option.desc,
            onClick: () => props.onChange(option.value),
          }, option.label),
        ),
      )
    }

    function ConfigNumberSetting(props) {
      const [draft, setDraft] = React.useState(String(props.value))
      const [invalid, setInvalid] = React.useState(false)
      React.useEffect(() => {
        setDraft(String(props.value))
        setInvalid(false)
      }, [props.value])
      const commit = () => {
        const number = Number(draft)
        if (!Number.isInteger(number) || number < props.min || number > props.max) {
          setInvalid(true)
          return
        }
        setInvalid(false)
        if (number !== props.value) props.onCommit(number)
      }
      return h('div', { className: 'drg-setting' },
        h('div', { className: 'drg-setting-copy' },
          h('div', { className: 'drg-setting-title' }, props.label),
          h('p', { className: 'drg-setting-desc' }, props.disabled ? (props.disabledHint || readText(props.t, 'config.readonly.disabledHint')) : props.description),
          invalid ? h('p', { className: 'drg-setting-invalid', role: 'alert' }, props.invalidText) : null,
        ),
        h('div', { className: 'drg-num' },
          h('input', {
            type: 'number',
            inputMode: 'numeric',
            min: props.min,
            max: props.max,
            step: 1,
            value: draft,
            disabled: props.disabled,
            'aria-label': props.ariaLabel || props.label,
            'aria-invalid': invalid ? 'true' : 'false',
            className: 'drg-num-input',
            onChange: (event) => {
              setDraft(event.target.value)
              setInvalid(false)
            },
            onBlur: commit,
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                commit()
              }
            },
          }),
          h('span', { className: 'drg-num-unit' }, props.unit),
        ),
      )
    }

    function ConfigGroup(props) {
      return h('section', { className: 'drg-card drg-settings-card' },
        h('h3', { className: 'drg-card-title' }, props.title),
        props.why ? h('p', { className: 'drg-why-card' }, props.why) : null,
        h('div', { className: 'drg-settings' }, props.children),
      )
    }

    function workspaceDisplayName(path) {
      const cleaned = cleanWorkspacePath(path)
      if (cleaned === '') return path
      const trimmed = cleaned.replace(/[\\/]+$/, '')
      const parts = trimmed.split(/[\\/]/).filter((part) => part !== '')
      if (parts.length <= 1) return trimmed || cleaned
      return parts[parts.length - 1]
    }

    function WorkspaceSetting(props) {
      const t = props.t
      const list = Array.isArray(props.list) ? props.list : []
      const disabled = props.disabled === true || props.saving === true
      const [known, setKnown] = React.useState([])
      const [knownLoading, setKnownLoading] = React.useState(true)
      const [knownError, setKnownError] = React.useState(false)
      const [open, setOpen] = React.useState(false)
      const [draft, setDraft] = React.useState([])
      const [manual, setManual] = React.useState([])
      const [manualInput, setManualInput] = React.useState('')
      const [hint, setHint] = React.useState(null)
      const alive = React.useRef(true)
      const addButtonRef = React.useRef(null)
      const closeButtonRef = React.useRef(null)

      function loadKnown() {
        setKnownLoading(true)
        setKnownError(false)
        requestWorkspaces().then(
          (items) => {
            if (!alive.current) return
            setKnown(items)
            setKnownLoading(false)
          },
          () => {
            if (!alive.current) return
            setKnownError(true)
            setKnownLoading(false)
          },
        )
      }

      React.useEffect(() => {
        alive.current = true
        loadKnown()
        return () => {
          alive.current = false
        }
      }, [])

      const options = []
      const seen = new Set()
      const knownByKey = new Map()
      const addOption = (path, name) => {
        const cleaned = cleanWorkspacePath(path)
        const key = workspaceKey(cleaned)
        if (key === '' || seen.has(key)) return
        seen.add(key)
        options.push({ path: cleaned, name: name || workspaceDisplayName(cleaned) })
      }
      known.forEach((item) => {
        addOption(item.path, item.name)
        knownByKey.set(workspaceKey(item.path), item.name)
      })
      manual.forEach((item) => addOption(item.path, item.name))

      function restoreFocus() {
        const button = addButtonRef.current
        if (button && typeof button.focus === 'function') button.focus()
      }

      function closeModal() {
        setOpen(false)
        setManual([])
        setManualInput('')
        setHint(null)
        restoreFocus()
      }

      function openModal() {
        if (disabled) return
        setDraft(list.map(workspaceKey).filter((key) => key !== ''))
        setManual([])
        setManualInput('')
        setHint(null)
        setOpen(true)
        loadKnown()
      }

      React.useEffect(() => {
        if (!open) return undefined
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            event.stopImmediatePropagation()
            event.preventDefault()
            closeModal()
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        const closeButton = closeButtonRef.current
        if (closeButton && typeof closeButton.focus === 'function') closeButton.focus()
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open])

      function toggleOption(key) {
        if (disabled) return
        setDraft((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
        if (hint !== null) setHint(null)
      }

      function addManual() {
        if (disabled) return
        const path = cleanWorkspacePath(manualInput)
        if (path === '') {
          setHint('config.workspaces.invalid')
          return
        }
        const key = workspaceKey(path)
        const existing = options.find((item) => workspaceKey(item.path) === key)
        if (existing) {
          if (!draft.includes(key)) {
            setDraft((prev) => [...prev, key])
          } else {
            setHint('config.workspaces.duplicate')
            return
          }
          setManualInput('')
          setHint(null)
          return
        }
        setManual((prev) => [...prev, { path, name: workspaceDisplayName(path) }])
        setDraft((prev) => (prev.includes(key) ? prev : [...prev, key]))
        setManualInput('')
        setHint(null)
      }

      function saveModal() {
        if (disabled || knownLoading || knownError) return
        const chosen = options
          .filter((item) => draft.includes(workspaceKey(item.path)))
          .map((item) => item.path)
        setOpen(false)
        setManual([])
        setManualInput('')
        setHint(null)
        restoreFocus()
        props.onSave(chosen)
      }

      return h('div', { className: 'drg-setting drg-setting-stack drg-workspaces' + (props.disabled ? ' is-muted' : '') },
        h('div', { className: 'drg-setting-copy' },
          h('div', { className: 'drg-setting-title' }, readText(t, 'config.workspaces.title')),
          h('p', { className: 'drg-setting-desc' }, readText(t, 'config.workspaces.desc')),
        ),
        props.disabled
          ? h('p', { className: 'drg-workspaces-note' }, readText(t, 'config.workspaces.disabled'))
          : null,
        h('div', { className: 'drg-workspaces-toolbar' },
          h('button', {
            type: 'button',
            ref: addButtonRef,
            className: 'drg-workspaces-addbtn',
            disabled,
            'aria-haspopup': 'dialog',
            'aria-expanded': open ? 'true' : 'false',
            onClick: openModal,
          }, readText(t, 'config.workspaces.add')),
        ),
        list.length === 0
          ? h('p', { className: 'drg-workspaces-empty' }, readText(t, 'config.workspaces.empty'))
          : h('div', { className: 'drg-workspaces-list' },
            list.map((item) => {
              const key = workspaceKey(item)
              const name = knownByKey.get(key) || workspaceDisplayName(item)
              return h('div', { className: 'drg-workspaces-item', key },
                h('span', { className: 'drg-workspace-name', title: name }, name),
                h('span', { className: 'drg-workspace-path-card', title: item }, item),
                h('button', {
                  type: 'button',
                  className: 'drg-workspaces-remove',
                  disabled,
                  'aria-label': readText(t, 'config.workspaces.remove') + ' ' + item,
                  onClick: () => props.onRemove(item),
                }, readText(t, 'config.workspaces.remove')),
              )
            }),
          ),
        open
          ? h('div', {
              className: 'drg-modal-backdrop',
              onClick: (event) => {
                if (event.target === event.currentTarget) closeModal()
              },
            },
            h('div', {
              className: 'drg-modal drg-workspace-modal',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'drg-workspace-dialog-title',
            },
              h('header', { className: 'drg-modal-head' },
                h('h2', { id: 'drg-workspace-dialog-title', className: 'drg-modal-title' }, readText(t, 'config.workspaces.modalTitle')),
                h('button', {
                  type: 'button',
                  ref: closeButtonRef,
                  className: 'drg-modal-close',
                  onClick: closeModal,
                }, readText(t, 'config.workspaces.close')),
              ),
              h('div', { className: 'drg-modal-body drg-workspace-modal-body' },
                h('p', { className: 'drg-workspaces-note' }, readText(t, 'config.workspaces.modalDesc')),
                knownLoading
                  ? h('p', { className: 'drg-workspaces-note' }, readText(t, 'config.workspaces.loading'))
                  : null,
                knownError
                  ? h('div', { className: 'drg-workspaces-error-row' },
                    h('span', { className: 'drg-workspaces-error' }, readText(t, 'config.workspaces.loadFailed')),
                    h('button', {
                      type: 'button',
                      className: 'drg-workspaces-btn',
                      onClick: loadKnown,
                    }, readText(t, 'config.workspaces.retry')),
                  )
                  : null,
                options.length === 0
                  ? (knownLoading ? null : h('p', { className: 'drg-workspaces-note' }, readText(t, 'config.workspaces.noOptions')))
                  : h('div', { className: 'drg-workspace-options' },
                    options.map((option) => {
                      const key = workspaceKey(option.path)
                      const checked = draft.includes(key)
                      return h('label', {
                        key,
                        className: 'drg-workspace-option' + (checked ? ' is-checked' : ''),
                      },
                        h('input', {
                          type: 'checkbox',
                          className: 'drg-workspace-check',
                          checked,
                          onChange: () => toggleOption(key),
                        }),
                        h('span', { className: 'drg-workspace-name', title: option.name }, option.name),
                        h('span', { className: 'drg-workspace-path-card', title: option.path }, option.path),
                      )
                    }),
                  ),
                h('div', { className: 'drg-workspaces-manual' },
                  h('div', { className: 'drg-workspaces-manual-title' }, readText(t, 'config.workspaces.manualTitle')),
                  h('div', { className: 'drg-workspaces-add' },
                    h('input', {
                      className: 'drg-workspaces-input',
                      type: 'text',
                      value: manualInput,
                      placeholder: readText(t, 'config.workspaces.placeholder'),
                      'aria-label': readText(t, 'config.workspaces.manualTitle'),
                      disabled,
                      onChange: (event) => {
                        setManualInput(event.target.value)
                        if (hint !== null) setHint(null)
                      },
                      onKeyDown: (event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          addManual()
                        }
                      },
                    }),
                    h('button', {
                      type: 'button',
                      className: 'drg-workspaces-btn',
                      disabled: disabled || manualInput.trim() === '',
                      onClick: addManual,
                    }, readText(t, 'config.workspaces.manualAdd')),
                  ),
                ),
                hint !== null ? h('p', { className: 'drg-workspaces-error', role: 'status' }, readText(t, hint)) : null,
              ),
              h('footer', { className: 'drg-workspace-modal-foot' },
                h('button', {
                  type: 'button',
                  className: 'drg-workspaces-btn',
                  onClick: closeModal,
                }, readText(t, 'config.workspaces.cancel')),
                h('button', {
                  type: 'button',
                  className: 'drg-workspaces-btn drg-workspaces-save',
                  disabled: disabled || knownLoading || knownError,
                  onClick: saveModal,
                }, readText(t, 'config.workspaces.save')),
              ),
            ),
          )
          : null,
      )
    }

    function ExpertConfigPage(props) {
      const t = props.t
      const snapshot = useConfig()
      const [saving, setSaving] = React.useState(false)
      const [saveError, setSaveError] = React.useState(null)
      const alive = React.useRef(true)
      const [helpOpen, setHelpOpen] = React.useState(false)
      const helpButtonRef = React.useRef(null)
      const closeButtonRef = React.useRef(null)
      const value = snapshot.value
      const error = snapshot.error

      React.useEffect(() => {
        alive.current = true
        return () => {
          alive.current = false
        }
      }, [])

      React.useEffect(() => {
        if (!helpOpen) return undefined
        const restoreFocus = () => {
          const button = helpButtonRef.current
          if (button && typeof button.focus === 'function') button.focus()
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            event.stopImmediatePropagation()
            event.preventDefault()
            setHelpOpen(false)
            restoreFocus()
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        const closeButton = closeButtonRef.current
        if (closeButton && typeof closeButton.focus === 'function') closeButton.focus()
        return () => {
          window.removeEventListener('keydown', onKeyDown, true)
        }
      }, [helpOpen])

      const closeHelp = () => {
        setHelpOpen(false)
        const button = helpButtonRef.current
        if (button && typeof button.focus === 'function') button.focus()
      }

      const update = (patch) => {
        if (saving || value === null) return
        const next = { ...value, ...patch }
        setSaving(true)
        setSaveError(null)
        Promise.resolve(saveConfig(next)).then(
          () => {
            if (!alive.current) return
            setSaving(false)
          },
          (reason) => {
            if (!alive.current) return
            setSaving(false)
            setSaveError(errorText(reason))
          },
        )
      }

      const saveWorkspaces = (paths) => {
        if (saving || value === null || value.defaultOnNewSession) return
        const next = []
        const seen = new Set()
        for (const raw of Array.isArray(paths) ? paths : []) {
          const path = cleanWorkspacePath(raw)
          const key = workspaceKey(path)
          if (key === '' || seen.has(key)) continue
          seen.add(key)
          next.push(path)
        }
        update({ defaultOnWorkspaces: next })
      }

      const removeWorkspace = (target) => {
        if (saving || value === null || value.defaultOnNewSession) return
        const list = Array.isArray(value.defaultOnWorkspaces) ? value.defaultOnWorkspaces : []
        update({ defaultOnWorkspaces: list.filter((item) => workspaceKey(item) !== workspaceKey(target)) })
      }

      const purposeItems = [
        ['config.purpose.noPatch.title', 'config.purpose.noPatch.desc'],
        ['config.purpose.restate.title', 'config.purpose.restate.desc'],
        ['config.purpose.progress.title', 'config.purpose.progress.desc'],
        ['config.purpose.interrupt.title', 'config.purpose.interrupt.desc'],
        ['config.purpose.hidden.title', 'config.purpose.hidden.desc'],
        ['config.purpose.terms.title', 'config.purpose.terms.desc'],
        ['config.purpose.deeper.title', 'config.purpose.deeper.desc'],
        ['config.purpose.evidence.title', 'config.purpose.evidence.desc'],
      ]

      const status = saving
        ? readText(t, 'config.saving')
        : saveError !== null
          ? readText(t, 'config.saveFailed')
          : readText(t, 'config.autoSave')

      return h('section', { className: 'drg-config', 'data-dsh-expert-config': '' },
        h('header', { className: 'drg-config-head' },
          h('div', { className: 'drg-config-heading' },
            h('h2', { className: 'drg-config-title' }, readText(t, 'config.title')),
            value !== null ? h('span', {
              className: 'drg-version',
              title: readText(t, 'config.version.label') + ' v' + value.version,
            }, 'v' + value.version) : null,
          ),
          h('button', {
            type: 'button',
            ref: helpButtonRef,
            className: 'drg-help-open',
            'aria-haspopup': 'dialog',
            'aria-expanded': helpOpen ? 'true' : 'false',
            onClick: () => setHelpOpen(true),
          }, readText(t, 'config.help.open')),
        ),
        value === null
          ? h('div', { className: 'drg-card' },
            h('h3', { className: 'drg-card-title' }, readText(t, 'config.settingsTitle')),
            error !== null
              ? h('div', { className: 'drg-load-error' },
                h('p', { className: 'drg-note' }, readText(t, 'config.loadFailed')),
                h('button', {
                  type: 'button',
                  className: 'drg-retry',
                  onClick: () => {
                    void loadConfig()
                  },
                }, readText(t, 'config.retry')),
              )
              : h('p', { className: 'drg-note' }, readText(t, 'config.loading')),
          )
          : h('div', { className: 'drg-settings-cards' },
            h(ConfigGroup, {
              title: readText(t, 'config.group.general.title'),
              why: readText(t, 'config.group.general.why'),
            },
              h(ConfigSetting, {
                label: readText(t, 'config.defaultOn.title'),
                description: readText(t, 'config.defaultOn.desc'),
                checked: value.defaultOnNewSession,
                disabled: saving,
                onToggle: () => update({ defaultOnNewSession: !value.defaultOnNewSession }),
              }),
              h(WorkspaceSetting, {
                t,
                list: value.defaultOnWorkspaces,
                disabled: value.defaultOnNewSession,
                saving,
                onSave: saveWorkspaces,
                onRemove: removeWorkspace,
              }),
              h(ConfigSetting, {
                label: readText(t, 'config.showButton.title'),
                description: readText(t, 'config.showButton.desc'),
                checked: value.showInputButton,
                disabled: saving,
                onToggle: () => update({ showInputButton: !value.showInputButton }),
              }),
            ),
            h(ConfigGroup, {
              title: readText(t, 'config.gate.title'),
              why: readText(t, 'config.gate.why'),
            },
              h('div', { className: 'drg-setting drg-setting-stack' },
                h('div', { className: 'drg-setting-copy' },
                  h('div', { className: 'drg-setting-title' }, readText(t, 'config.gate.field.title')),
                  h('p', { className: 'drg-setting-desc' }, readText(t, 'config.gate.desc')),
                ),
                h(ConfigSegmented, {
                  label: readText(t, 'config.gate.field.title'),
                  value: value.restatementGate,
                  disabled: saving,
                  options: [
                    { value: 'strict', label: readText(t, 'config.gate.strict'), desc: readText(t, 'config.gate.strict.desc') },
                    { value: 'readonly', label: readText(t, 'config.gate.readonly'), desc: readText(t, 'config.gate.readonly.desc') },
                    { value: 'off', label: readText(t, 'config.gate.off'), desc: readText(t, 'config.gate.off.desc') },
                  ],
                  onChange: (next) => update({ restatementGate: next }),
                }),
              ),
            ),
            h(ConfigGroup, {
              title: readText(t, 'config.group.new.title'),
              why: readText(t, 'config.group.new.why'),
            },
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.readonly.calls.title'),
                ariaLabel: readText(t, 'config.group.new.title') + ' · ' + readText(t, 'config.readonly.calls.title'),
                description: readText(t, 'config.readonly.calls.desc'),
                invalidText: readText(t, 'config.readonly.invalid'),
                value: value.readonlyMaxCalls,
                min: 1,
                max: 50,
                unit: readText(t, 'config.unit.calls'),
                disabled: saving || value.restatementGate !== 'readonly',
                onCommit: (number) => update({ readonlyMaxCalls: number }),
              }),
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.readonly.seconds.title'),
                ariaLabel: readText(t, 'config.group.new.title') + ' · ' + readText(t, 'config.readonly.seconds.title'),
                description: readText(t, 'config.readonly.seconds.desc'),
                invalidText: readText(t, 'config.readonly.invalidSeconds'),
                value: value.readonlyMaxSeconds,
                min: 5,
                max: 600,
                unit: readText(t, 'config.unit.seconds'),
                disabled: saving || value.restatementGate !== 'readonly',
                onCommit: (number) => update({ readonlyMaxSeconds: number }),
              }),
            ),
            h(ConfigGroup, {
              title: readText(t, 'config.group.query.title'),
              why: readText(t, 'config.group.query.why'),
            },
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.query.calls.title'),
                ariaLabel: readText(t, 'config.group.query.title') + ' · ' + readText(t, 'config.query.calls.title'),
                description: readText(t, 'config.query.calls.desc'),
                invalidText: readText(t, 'config.readonly.invalid'),
                value: value.queryMaxCalls,
                min: 1,
                max: 50,
                unit: readText(t, 'config.unit.calls'),
                disabled: saving,
                onCommit: (number) => update({ queryMaxCalls: number }),
              }),
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.query.seconds.title'),
                ariaLabel: readText(t, 'config.group.query.title') + ' · ' + readText(t, 'config.query.seconds.title'),
                description: readText(t, 'config.query.seconds.desc'),
                invalidText: readText(t, 'config.readonly.invalidSeconds'),
                value: value.queryMaxSeconds,
                min: 5,
                max: 600,
                unit: readText(t, 'config.unit.seconds'),
                disabled: saving,
                onCommit: (number) => update({ queryMaxSeconds: number }),
              }),
            ),
            h(ConfigGroup, {
              title: readText(t, 'config.group.deep.title'),
              why: readText(t, 'config.group.deep.why'),
            },
              h(ConfigSetting, {
                label: readText(t, 'config.deep.title'),
                description: readText(t, 'config.deep.desc'),
                checked: value.deepResearch,
                disabled: saving,
                onToggle: () => update({ deepResearch: !value.deepResearch }),
              }),
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.deep.calls.title'),
                ariaLabel: readText(t, 'config.group.deep.title') + ' · ' + readText(t, 'config.deep.calls.title'),
                description: readText(t, 'config.deep.calls.desc'),
                disabledHint: readText(t, 'config.deep.disabledHint'),
                invalidText: readText(t, 'config.readonly.invalid'),
                value: value.deepResearchMaxCalls,
                min: 1,
                max: 50,
                unit: readText(t, 'config.unit.calls'),
                disabled: saving || !value.deepResearch || value.restatementGate !== 'readonly',
                onCommit: (number) => update({ deepResearchMaxCalls: number }),
              }),
              h(ConfigNumberSetting, {
                t,
                label: readText(t, 'config.deep.seconds.title'),
                ariaLabel: readText(t, 'config.group.deep.title') + ' · ' + readText(t, 'config.deep.seconds.title'),
                description: readText(t, 'config.deep.seconds.desc'),
                disabledHint: readText(t, 'config.deep.disabledHint'),
                invalidText: readText(t, 'config.readonly.invalidSeconds'),
                value: value.deepResearchMaxSeconds,
                min: 5,
                max: 600,
                unit: readText(t, 'config.unit.seconds'),
                disabled: saving || !value.deepResearch || value.restatementGate !== 'readonly',
                onCommit: (number) => update({ deepResearchMaxSeconds: number }),
              }),
            ),
            h('div', { className: 'drg-config-foot' },
              h('div', {
                className: 'drg-config-summary',
                title: readText(t, 'config.version.label') + ' v' + value.version + ' · ' + readText(t, 'config.gate.current') + '：' + readText(t, 'config.gate.' + value.restatementGate),
              },
                h('span', null, readText(t, 'config.gate.current') + '：' + readText(t, 'config.gate.' + value.restatementGate)),
              ),
              h('div', {
                className: 'drg-config-status' + (saveError !== null ? ' drg-status-error' : ''),
                role: 'status',
                'aria-live': 'polite',
                title: saveError !== null ? saveError : undefined,
              }, status),
            ),
          ),
        helpOpen
          ? h('div', {
              className: 'drg-modal-backdrop',
              onClick: closeHelp,
            },
            h('div', {
              className: 'drg-modal',
              role: 'dialog',
              'aria-modal': 'true',
              'aria-labelledby': 'drg-help-title',
              onClick: (event) => event.stopPropagation(),
            },
              h('header', { className: 'drg-modal-head' },
                h('h2', { id: 'drg-help-title', className: 'drg-modal-title' }, readText(t, 'config.help.title')),
                h('button', {
                  type: 'button',
                  ref: closeButtonRef,
                  className: 'drg-modal-close',
                  onClick: closeHelp,
                }, readText(t, 'config.help.close')),
              ),
              h('div', { className: 'drg-modal-body' },
                h('p', { className: 'drg-config-intro' }, readText(t, 'config.intro')),
                h('section', { className: 'drg-help-section' },
                  h('h3', { className: 'drg-card-title' }, readText(t, 'config.purposeTitle')),
                  h('ul', { className: 'drg-bullets' },
                    purposeItems.map(([titleKey, descKey]) =>
                      h('li', { key: titleKey, className: 'drg-bullet' },
                        h('span', { className: 'drg-bullet-dot', 'aria-hidden': 'true' }),
                        h('span', { className: 'drg-bullet-body' },
                          h('strong', { className: 'drg-bullet-title' }, readText(t, titleKey)),
                          h('span', { className: 'drg-bullet-desc' }, readText(t, descKey)),
                        ),
                      ),
                    ),
                  ),
                ),
                h('section', { className: 'drg-help-section' },
                  h('h3', { className: 'drg-card-title' }, readText(t, 'config.usageTitle')),
                  h('ul', { className: 'drg-bullets' },
                    h('li', { className: 'drg-bullet' },
                      h('span', { className: 'drg-bullet-dot', 'aria-hidden': 'true' }),
                      h('span', { className: 'drg-bullet-body' }, readText(t, 'config.usage.button')),
                    ),
                    h('li', { className: 'drg-bullet' },
                      h('span', { className: 'drg-bullet-dot', 'aria-hidden': 'true' }),
                      h('span', { className: 'drg-bullet-body' }, readText(t, 'config.usage.command')),
                    ),
                  ),
                  h('p', { className: 'drg-note' }, readText(t, 'config.usage.scope')),
                ),
              ),
            ),
          )
          : null,
      )
    }

    function BundleConfigSeat(props) {
      if (props.view === 'summary') return null
      return h(ExpertConfigPage, props)
    }

    const CSS = `
.drg-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #667085);
  font: inherit;
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.drg-chip:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
  color: var(--dsw-alias-label-primary, #1c2733);
}
.drg-chip:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-chip:disabled {
  opacity: 0.65;
  cursor: default;
}
.drg-chip-on {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 10%, transparent);
  color: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.drg-chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.45;
}
.drg-chip-on .drg-chip-dot {
  opacity: 1;
}
.drg-chip-error {
  border-color: var(--dsw-alias-state-error-primary, #d03050);
}
.drg-progress-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-width: 0;
}
.drg-progress-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: min(220px, 100%);
  padding: 2px 10px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.24));
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: default;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}
.drg-progress-trigger:hover {
  border-color: color-mix(in srgb, var(--dsw-alias-label-secondary, #5a6c7d) 45%, transparent);
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.08));
}
.drg-progress-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-progress-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
  opacity: 0.55;
}
.drg-progress-busy .drg-progress-dot {
  opacity: 1;
  animation: drg-progress-pulse 1.2s ease-in-out infinite;
}
.drg-progress-interrupt .drg-progress-dot {
  background: var(--dsw-alias-state-warning-primary, #d97706);
}
.drg-progress-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drg-progress-popover {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  z-index: 60;
  box-sizing: border-box;
  width: max-content;
  max-width: min(360px, calc(100vw - 16px));
  padding: 10px 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.24));
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2, rgba(18, 24, 38, 0.96));
  color: var(--dsw-alias-label-primary, #1c2733);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
  font-size: 12px;
  line-height: 1.6;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition: opacity 0.12s ease, visibility 0.12s ease;
}
.drg-progress-wrap-open .drg-progress-popover {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}
.drg-progress-popover::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 100%;
  height: 10px;
}
.drg-progress-popover-label {
  margin-bottom: 2px;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 11px;
  line-height: 1.5;
}
.drg-progress-popover-text {
  font-weight: 500;
}
@keyframes drg-progress-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
@media (prefers-reduced-motion: reduce) {
  .drg-progress-busy .drg-progress-dot { animation: none; }
  .drg-progress-trigger, .drg-progress-popover { transition: none; }
}

.drg-config {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 780px;
  padding: 4px 0 16px;
  color: var(--dsw-alias-label-primary, #1c2733);
  font-size: 14px;
  line-height: 1.6;
  text-align: left;
}
.drg-config * {
  box-sizing: border-box;
}
.drg-config-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.drg-config-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
  font-weight: 600;
}
.drg-config-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}
.drg-version {
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 12px;
  line-height: 1.6;
}
.drg-config-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  padding-top: 10px;
  border-top: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.2));
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 12px;
  line-height: 1.6;
}
.drg-config-intro {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 14px;
  line-height: 1.65;
}
.drg-help-open {
  flex: 0 0 auto;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-help-open:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
.drg-help-open:focus-visible,
.drg-modal-close:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.45));
}
.drg-modal {
  display: flex;
  flex-direction: column;
  width: min(640px, 100%);
  max-height: min(80vh, 720px);
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.22));
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-2, rgba(18, 24, 38, 0.94));
  -webkit-backdrop-filter: blur(24px);
  backdrop-filter: blur(24px);
  color: var(--dsw-alias-label-primary, #1c2733);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.24);
  overflow: hidden;
}
.drg-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: 0 0 auto;
  padding: 14px 18px;
  border-bottom: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.18));
}
.drg-modal-title {
  margin: 0;
  font-size: 16px;
  line-height: 1.4;
  font-weight: 600;
}
.drg-modal-close {
  flex: 0 0 auto;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-modal-close:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
.drg-modal-body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 18px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.drg-help-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
@media (max-width: 560px) {
  .drg-modal-backdrop {
    padding: 12px;
  }
  .drg-modal {
    max-height: 86vh;
  }
  .drg-modal-body {
    padding: 14px;
  }
}
.drg-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 18px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.22));
  border-radius: 12px;
  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.06));
}
.drg-card-title {
  margin: 0;
  font-size: 15px;
  line-height: 1.45;
  font-weight: 600;
}
.drg-bullets {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.drg-bullet {
  display: grid;
  grid-template-columns: 6px minmax(0, 1fr);
  gap: 8px;
  align-items: start;
}
.drg-bullet-dot {
  width: 6px;
  height: 6px;
  margin-top: 8px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.drg-bullet-body {
  display: block;
  min-width: 0;
  font-size: 14px;
  line-height: 1.65;
}
.drg-bullet-title {
  font-weight: 600;
}
.drg-bullet-title + .drg-bullet-desc::before {
  content: "：";
}
.drg-bullet-desc {
  color: var(--dsw-alias-label-secondary, #5a6c7d);
}
.drg-note {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 13px;
  line-height: 1.65;
}
.drg-settings-cards {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.drg-settings-card {
  gap: 8px;
}
.drg-why-card {
  margin: 0;
  padding: 7px 10px 7px 9px;
  border: 1px solid rgba(240, 165, 0, 0.35);
  border-left: 3px solid #f0a500;
  border-radius: 6px;
  background: rgba(240, 165, 0, 0.14);
  color: var(--dsw-alias-label-primary, #1c2733);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
}
.drg-config-foot {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.drg-settings {
  display: flex;
  flex-direction: column;
}
.drg-setting {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
}
.drg-setting + .drg-setting {
  border-top: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.18));
}
.drg-setting-copy {
  min-width: 0;
}
.drg-setting-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
}
.drg-setting-desc {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 13px;
  line-height: 1.65;
}
.drg-switch {
  position: relative;
  flex: 0 0 auto;
  width: 42px;
  height: 24px;
  margin-top: 2px;
  padding: 0;
  border: 1px solid var(--dsw-alias-line-primary, rgba(128, 128, 128, 0.32));
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-default, rgba(128, 128, 128, 0.12));
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.drg-switch-on {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.drg-switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s ease;
}
.drg-switch-on .drg-switch-knob {
  transform: translateX(18px);
}
.drg-switch:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-switch:disabled {
  opacity: 0.55;
  cursor: default;
}
.drg-setting-stack {
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}
.drg-seg {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.drg-seg-btn {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-seg-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
.drg-seg-btn-on {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  color: var(--dsw-alias-state-business-primary, #4d6bfe);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #4d6bfe) 10%, transparent);
}
.drg-seg-btn:focus-visible,
.drg-num-input:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-seg-btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.drg-num {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  margin-top: 2px;
}
.drg-num-input {
  width: 78px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
  text-align: right;
}
.drg-num-input:disabled {
  opacity: 0.55;
}
.drg-num-unit {
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 13px;
}
.drg-setting-invalid {
  margin: 4px 0 0;
  color: var(--dsw-alias-state-error-primary, #d03050);
  font-size: 12px;
  line-height: 1.5;
}
.drg-workspaces {
  gap: 8px;
}
.drg-workspaces-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.drg-workspaces-addbtn {
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-workspaces-addbtn:hover:not(:disabled),
.drg-workspaces-btn:hover:not(:disabled),
.drg-workspaces-remove:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
.drg-workspaces-addbtn:focus-visible,
.drg-workspaces-btn:focus-visible,
.drg-workspaces-remove:focus-visible,
.drg-workspaces-input:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 2px;
}
.drg-workspaces-addbtn:disabled,
.drg-workspaces-btn:disabled,
.drg-workspaces-remove:disabled {
  opacity: 0.55;
  cursor: default;
}
.drg-workspaces-add {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.drg-workspaces-input {
  flex: 1 1 260px;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
}
.drg-workspaces-btn {
  flex: 0 0 auto;
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-workspaces-save {
  border-color: transparent;
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
  color: #fff;
}
.drg-workspaces-save:hover:not(:disabled) {
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
  opacity: 0.88;
}
.drg-workspaces-note,
.drg-workspaces-empty {
  margin: 0;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 12px;
  line-height: 1.6;
}
.drg-workspaces-error {
  margin: 0;
  color: var(--dsw-alias-state-error-primary, #d03050);
  font-size: 12px;
  line-height: 1.5;
}
.drg-workspaces-error-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.drg-workspaces-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.2));
  border-radius: 8px;
  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.04));
}
.drg-workspaces-item {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 8px;
  padding: 10px 12px;
}
.drg-workspaces-item + .drg-workspaces-item {
  border-top: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.16));
}
.drg-workspace-name {
  flex: 0 1 auto;
  min-width: 0;
  max-width: 45%;
  overflow: hidden;
  color: var(--dsw-alias-label-primary, #1c2733);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drg-workspace-path-card {
  display: inline-block;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  padding: 1px 7px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.24));
  border-radius: 6px;
  background: var(--dsw-alias-bg-module-platform, rgba(128, 128, 128, 0.06));
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 11px;
  line-height: 1.6;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drg-workspaces-item .drg-workspace-path-card {
  flex: 1 1 auto;
}
.drg-workspaces-remove {
  flex: 0 0 auto;
  margin-left: auto;
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.drg-workspaces.is-muted {
  opacity: 0.5;
}
.drg-workspace-modal {
  width: min(560px, 100%);
  max-height: min(82vh, 680px);
}
.drg-workspace-modal-body {
  gap: 12px;
}
.drg-workspace-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 300px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: 2px;
}
.drg-workspace-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.2));
  border-radius: 8px;
  cursor: pointer;
}
.drg-workspace-option:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.08));
}
.drg-workspace-option.is-checked {
  border-color: var(--dsw-alias-state-business-primary, rgba(77, 107, 254, 0.55));
  background: var(--dsw-alias-interactive-bg-selected, rgba(77, 107, 254, 0.08));
}
.drg-workspace-check {
  flex: 0 0 auto;
  margin: 0;
  accent-color: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.drg-workspace-option .drg-workspace-name {
  max-width: 40%;
}
.drg-workspace-option .drg-workspace-path-card {
  flex: 1 1 auto;
}
.drg-workspaces-manual {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.drg-workspaces-manual-title {
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
}
.drg-workspace-modal-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex: 0 0 auto;
  padding: 12px 18px;
  border-top: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.18));
}
@media (max-width: 560px) {
  .drg-workspace-modal-foot {
    padding: 12px 14px;
  }
}
.drg-config-status {
  min-height: 20px;
  padding-top: 2px;
  color: var(--dsw-alias-label-secondary, #5a6c7d);
  font-size: 13px;
  line-height: 1.5;
}
.drg-status-error {
  color: var(--dsw-alias-state-error-primary, #d03050);
}
.drg-load-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.drg-retry {
  height: 30px;
  padding: 0 12px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1c2733);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.drg-retry:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.1));
}
`

    return {
      inject: ['slots', 'locale', 'remote', 'remote.commands'],
      apply(ctx) {
        ctx.locale.register(NS, { zh, en })

        let style = document.getElementById(STYLE_ID)
        if (style === null) {
          style = document.createElement('style')
          style.id = STYLE_ID
          document.head.appendChild(style)
        }
        style.textContent = CSS

        ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
          name: 'conversation.input.right',
          id: 'dsh-plugin-expert-mode',
          order: 10,
          locale: NS,
          inject: (sessionId) => ({
            execute: (command) => ctx.remote.commands.execute(sessionId, command, []),
          }),
        }, ExpertSwitch))

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dsh-plugin-expert-mode-progress',
          order: 20,
          locale: NS,
        }, ProgressDock))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-plugin-expert-mode',
          order: 300,
          label: () => '专家模式',
          locale: NS,
        }, ExpertConfigPage))

        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-plugin-expert-mode',
          locale: NS,
        }, BundleConfigSeat))
      },
    }
  },
})
