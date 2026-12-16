/**
 * dsh-expert-mode — host half.
 *
 * 专家模式是会话级开关：状态折叠自本会话的 /expert（旧指令 /rigor 仍兼容）命令事件，
 * 不新增事件类型；开启时往系统提示里加一段要求，关闭时整段撤掉。不改工具权限、不限制计划模式。
 *
 * 配置项：
 * - showInputButton：输入框里是否显示「专家」按钮；
 * - defaultOnPeriods：新对话默认开启的时间段。开启默认时追加一段，关闭时收尾，
 *   这样只影响对应时间段内新建的对话，旧对话不会被后来的配置改动影响。
 */

export const name = 'dsh-plugin-expert-mode'
export const inject = ['systemPrompt', 'sessionProjections']

const PROJECTION_KEY = 'rigor'
const SECTION_NAME = 'rigor:policy'
const COMMAND_NAME = 'expert'
const LEGACY_COMMAND_NAME = 'rigor'
const CONFIG_PATH = '/api/dsh-expert-mode/config'
const WRITE_HEADER = 'x-dsh-expert-mode'
const MAX_BODY_BYTES = 16 * 1024

const POLICY_TEXT = `专家模式已开启（会话级；在用户执行 /expert off 之前一直有效）。它只改变你做事和作答的方式，不改变工具权限、审批规则或计划模式。

在本模式下，一律遵守这八条：
1. 收到任何新需求、需求变更或补充后，先别执行，也先别调用任何工具：先用你自己的话做一次整体需求复述——把用户的目标、要解决的问题、具体要求、限制和验收标准完整说清楚（连同前文已确认的背景，不能只复述这次改的一小句），复述完就停下，等用户确认。
2. 只有用户本轮消息本身是且仅是明确确认（例如只回复“确定”“确认”“好”“可以”“继续”，且没有任何新增、修改或补充），才可以直接执行上一轮已经复述并等待确认的方案。除此以外，任何新需求、修改或补充——包括“改为……”“挪到……”“优化一下”“顺便……”“直接改吧”“马上做”——都必须先整体复述并等确认，不得先调用工具或先动手。
3. 如果用户表达不清，就给他 8~12 个这个领域专家会用的专业词，用专业语言重写他的需求；回答始终要有结构、简洁明了、易读易懂。
4. 不要最小改动，不要打补丁式的方案：先判断问题的本质和根因，再给出结构上合理、能真正解决问题的方案。
5. 让任务更深，而不是更大：主动挖掘用户可能想要但没说的需求，并告诉他怎么做决定、从哪里拿信息、怎么检查结果；主动说出顶级专家会做但用户没问的事——该看的一手材料、具体方法，以及能证明结果正确的客观证据。
6. 所有结论都要有实证：给用户可以检验的证据（数据、来源、命令输出、文件、可复现的步骤等），不能只说“已完成”。
7. 干活过程中要按阶段向用户汇报，不要闷头苦干：开始动手、完成一个重要步骤或一批工具操作、有了阶段性发现、遇到失败需要重试、临时调整方向，或者要等用户/外部结果时，先用一句纯文本说清楚“做到哪了、发现了什么、下一步做什么”，再继续；不必每次工具调用都汇报，但也不能连续多步一句话不说。汇报就是普通的回复文字，不要为了汇报额外调用工具，也不要刷屏。
8. 执行过程中如果收到用户的新消息（不是纯确认）：先停下当前推进，按新消息的意思处理——是叫停（如“停”“先别动”“等一下”），就只回一句话说明已经停下、等用户指示；是改需求或补需求，就把之前已确认的内容和这次变更合并成更新后的整体需求，重新完整复述并停下等确认，并写清哪些已做的保留、哪些作废；是问进展，就先一句话报当前进度，再等用户指示。这种时候工具会被拦住，不要换别的工具重试。

不要在回复里重复这些规则本身。`

// 只有整条消息就是一个明确的确认词（标点和表情不算补充）才放行；
// 只要还带了任何新要求、修改或补充，就仍然要先整体复述。
const PURE_CONFIRMATIONS = new Set([
  '确定', '确认', '确认无误', '确认执行', '确认开始', '确认继续', '确定开始', '确定执行', '确定继续',
  '好', '好的', '好吧', '行', '行吧', '可以', '可以执行', '可以开始', '可以继续',
  '是', '是的', '对', '对的', '没问题', '同意', '继续', '开始', '开始吧', '开始执行', '执行', '执行吧',
  '照做', '就按这个来', '按这个来', '按这个执行', '按这个做', '按你说的做', '按你说的来', '就这么办',
  'ok', 'okay', 'yes', 'y', 'go', 'goahead', 'proceed', 'continue',
])

function isHumanMessage(message) {
  return isRecord(message) && isRecord(message.source) && message.source.kind === 'user'
}

function extractUserText(message) {
  if (typeof message.content === 'string') return message.content
  if (!Array.isArray(message.content)) return ''
  return message.content
    .filter((block) => isRecord(block) && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
}

function hasNonTextContent(message) {
  return Array.isArray(message.content) && message.content.some((block) => !isRecord(block) || block.type !== 'text')
}

function isPureConfirmation(message) {
  if (!isHumanMessage(message) || hasNonTextContent(message)) return false
  const normalized = extractUserText(message)
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .toLowerCase()
  return normalized !== '' && PURE_CONFIRMATIONS.has(normalized)
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const RESTATE_GATE_TEXT = '专家模式：本轮用户消息包含新需求、修改或补充，还没经过整体需求复述和用户确认。现在不能调用任何工具。请先用文字完整复述用户的目标、要求、限制和验收标准，复述完就停下等用户确认。'
const INTERRUPT_GATE_TEXT = '专家模式：用户在你执行任务的过程中发来了新消息（不是纯确认），现在不能调用任何工具。先停下当前推进，按用户新消息的意思处理：是叫停（例如“停”“先别动”“等一下”）就只用一句话说明已经停下来、等用户指示；是改需求或补需求，就把之前已确认的内容和这次变更合并成更新后的整体需求，重新完整复述并停下等用户确认，并写清哪些已做的保留、哪些作废；是问进展，就先一句话报当前进度，再等用户指示。不要换别的工具重试。'
const PROGRESS_DENIAL_MARK = '【专家模式·进度提醒】'
const SILENT_STEPS_BEFORE_NUDGE = 3
const MAX_PROGRESS_NUDGES_PER_TURN = 2
const PROGRESS_TEXT_LIMIT = 120
const PROGRESS_GATE_TEXT = `${PROGRESS_DENIAL_MARK}你已经连续 ${SILENT_STEPS_BEFORE_NUDGE} 步只调用工具、没跟用户说进度，这次调用先被拦住了。请在这一轮里先用一句纯文本告诉用户“做到哪了、发现了什么、下一步做什么”，然后紧接着重新发起刚才想调用的工具继续干，不用等用户回复。`

function guardReason(state) {
  if (!state.active) return undefined
  if (state.pendingRestatement) return state.interrupted ? INTERRUPT_GATE_TEXT : RESTATE_GATE_TEXT
  const progress = state.progress
  if (!state.hasHuman || progress.turn === null) return undefined
  if (progress.stepText || progress.nudges >= MAX_PROGRESS_NUDGES_PER_TURN) return undefined
  if (progress.silentSteps < SILENT_STEPS_BEFORE_NUDGE) return undefined
  return PROGRESS_GATE_TEXT
}

function initialProgress() {
  return {
    turn: null,
    step: 0,
    stepText: false,
    stepTool: false,
    stepNudged: false,
    silentSteps: 0,
    nudges: 0,
    hadOutput: false,
    pendingTools: [],
    lastTool: null,
    lastText: null,
  }
}

function progressLine(text) {
  const line = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (line === '') return null
  return line.length > PROGRESS_TEXT_LIMIT ? line.slice(0, PROGRESS_TEXT_LIMIT) + '…' : line
}

function validateProgress(value) {
  if (!isRecord(value)) throw new TypeError('expert projection: progress must be an object')
  const num = (key) => {
    const v = value[key]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
      throw new TypeError(`expert projection: progress.${key} must be a non-negative number`)
    }
    return v
  }
  const bool = (key) => {
    if (typeof value[key] !== 'boolean') throw new TypeError(`expert projection: progress.${key} must be a boolean`)
    return value[key]
  }
  const turn = value.turn
  if (turn !== null && (typeof turn !== 'number' || !Number.isInteger(turn) || turn < 0)) {
    throw new TypeError('expert projection: progress.turn must be null or a non-negative integer')
  }
  if (!Array.isArray(value.pendingTools)) throw new TypeError('expert projection: progress.pendingTools must be an array')
  const pendingTools = value.pendingTools.map((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') {
      throw new TypeError('expert projection: progress.pendingTools items must be { id: string, name: string }')
    }
    return { id: item.id, name: item.name }
  })
  const lastTool = value.lastTool
  if (lastTool !== null && typeof lastTool !== 'string') throw new TypeError('expert projection: progress.lastTool must be null or a string')
  const lastText = value.lastText
  if (lastText !== null && typeof lastText !== 'string') throw new TypeError('expert projection: progress.lastText must be null or a string')
  return {
    turn,
    step: num('step'),
    stepText: bool('stepText'),
    stepTool: bool('stepTool'),
    stepNudged: bool('stepNudged'),
    silentSteps: num('silentSteps'),
    nudges: num('nudges'),
    hadOutput: bool('hadOutput'),
    pendingTools,
    lastTool,
    lastText,
  }
}

function validateState(value) {
  if (!isRecord(value) || typeof value.active !== 'boolean') {
    throw new TypeError('expert projection: state must contain a boolean active field')
  }
  if (typeof value.pendingRestatement !== 'boolean') {
    throw new TypeError('expert projection: state must contain a boolean pendingRestatement field')
  }
  const running = value.running
  if (running !== null && !(isRecord(running) && typeof running.commandId === 'string' && typeof running.wanted === 'boolean')) {
    throw new TypeError('expert projection: running must be null or { commandId: string, wanted: boolean }')
  }
  if (typeof value.hasHuman !== 'boolean' || typeof value.interrupted !== 'boolean') {
    throw new TypeError('expert projection: state must contain boolean hasHuman and interrupted fields')
  }
  return {
    active: value.active,
    pendingRestatement: value.pendingRestatement,
    running: running === null ? null : { commandId: running.commandId, wanted: running.wanted },
    hasHuman: value.hasHuman,
    interrupted: value.interrupted,
    progress: validateProgress(value.progress),
  }
}

function validateView(value) {
  if (!isRecord(value) || typeof value.active !== 'boolean' || typeof value.pending !== 'boolean') {
    throw new TypeError('expert projection view must contain boolean active and pending fields')
  }
  if (typeof value.restating !== 'boolean' || typeof value.interrupted !== 'boolean' || typeof value.busy !== 'boolean') {
    throw new TypeError('expert projection view must contain boolean restating, interrupted and busy fields')
  }
  if (typeof value.step !== 'number' || !Array.isArray(value.tools) || !value.tools.every((name) => typeof name === 'string')) {
    throw new TypeError('expert projection view must contain numeric step and string-array tools fields')
  }
  if (value.progress !== null && typeof value.progress !== 'string') {
    throw new TypeError('expert projection view progress must be null or a string')
  }
  return {
    active: value.active,
    pending: value.pending,
    restating: value.restating,
    interrupted: value.interrupted,
    busy: value.busy,
    step: value.step,
    tools: [...value.tools],
    progress: value.progress,
  }
}

function wantedFromArgs(args) {
  const arg = typeof args === 'string' ? args.trim().toLowerCase() : ''
  if (arg === '' || arg === 'on') return true
  if (arg === 'off') return false
  return null
}

function normalizePeriods(value) {
  if (!Array.isArray(value)) return []
  const periods = []
  for (const item of value) {
    if (!isRecord(item)) continue
    const start = Number(item.start)
    const rawEnd = item.end
    const end = rawEnd === null || rawEnd === undefined ? null : Number(rawEnd)
    if (!Number.isFinite(start)) continue
    if (end !== null && (!Number.isFinite(end) || end <= start)) continue
    periods.push({ start, end })
  }
  periods.sort((a, b) => a.start - b.start)

  const merged = []
  for (const period of periods) {
    const previous = merged[merged.length - 1]
    if (previous === undefined) {
      merged.push({ ...period })
      continue
    }
    if (previous.end === null) {
      // 只允许最后一段处于开启状态；旧的未闭合段在这个新段开始时收尾。
      previous.end = period.start
      merged.push({ ...period })
      continue
    }
    if (period.end !== null && period.end <= previous.end) continue
    const start = Math.max(period.start, previous.end)
    if (period.end !== null && period.end <= start) continue
    merged.push({ start, end: period.end })
  }
  return merged
}

function isDefaultOnAt(periods, at) {
  if (!Number.isFinite(at)) return false
  return periods.some((period) => at >= period.start && (period.end === null || at < period.end))
}

function isDefaultOnNow(periods) {
  const last = periods[periods.length - 1]
  return last !== undefined && last.end === null
}

function normalizeConfig(raw) {
  const base = isRecord(raw) ? raw : {}
  return {
    showInputButton: base.showInputButton !== false,
    defaultOnPeriods: normalizePeriods(base.defaultOnPeriods),
  }
}

function publicConfig(config) {
  return {
    defaultOnNewSession: isDefaultOnNow(config.defaultOnPeriods),
    showInputButton: config.showInputButton !== false,
  }
}

function createExpertProjection(defaultOnPeriods) {
  return {
    key: PROJECTION_KEY,
    stateVersion: 3,
    stateSchema: { parse: validateState },
    init: (header) => ({
      active: isDefaultOnAt(defaultOnPeriods, header?.createdAt),
      pendingRestatement: false,
      running: null,
      hasHuman: false,
      interrupted: false,
      progress: initialProgress(),
    }),
    apply: (state, event) => {
      if (event.type === 'user/message' && isHumanMessage(event.data)) {
        const pure = isPureConfirmation(event.data)
        const progress = state.progress
        const pendingRestatement = !pure
        const interrupted = pure ? false : progress.turn !== null && progress.hadOutput
        if (pendingRestatement === state.pendingRestatement && interrupted === state.interrupted && state.hasHuman) {
          return state
        }
        return { ...state, hasHuman: true, pendingRestatement, interrupted }
      }
      if (event.type === 'turn/start') {
        const turn = typeof event.data?.turn === 'number' ? event.data.turn : state.progress.turn
        return {
          ...state,
          interrupted: false,
          progress: { ...initialProgress(), turn },
        }
      }
      if (event.type === 'turn/end') {
        const progress = state.progress
        if (progress.turn === null && progress.pendingTools.length === 0) return state
        return {
          ...state,
          progress: {
            ...progress,
            turn: null,
            stepText: false,
            stepTool: false,
            stepNudged: false,
            pendingTools: [],
            silentSteps: 0,
            hadOutput: false,
          },
        }
      }
      if (event.type === 'step/start') {
        const step = typeof event.data?.step === 'number' ? event.data.step : state.progress.step
        return {
          ...state,
          progress: {
            ...state.progress,
            step,
            stepText: false,
            stepTool: false,
            stepNudged: false,
            pendingTools: [],
          },
        }
      }
      if (event.type === 'step/end') {
        const progress = state.progress
        let silentSteps = progress.silentSteps
        if (progress.stepNudged || progress.stepText) silentSteps = 0
        else if (progress.stepTool) silentSteps = progress.silentSteps + 1
        return {
          ...state,
          progress: {
            ...progress,
            stepText: false,
            stepTool: false,
            stepNudged: false,
            pendingTools: [],
            silentSteps,
          },
        }
      }
      if (event.type === 'assistant/message') {
        const progress = state.progress
        const line = progressLine(extractUserText(event.data?.message))
        if (line === null) {
          if (progress.hadOutput) return state
          return { ...state, progress: { ...progress, hadOutput: true } }
        }
        return {
          ...state,
          progress: { ...progress, hadOutput: true, stepText: true, lastText: line },
        }
      }
      if (event.type === 'tool/call') {
        const progress = state.progress
        const data = event.data ?? {}
        const id = typeof data.callId === 'string' && data.callId !== '' ? data.callId : `call-${progress.step}-${progress.pendingTools.length}`
        const name = typeof data.name === 'string' && data.name !== '' ? data.name : 'tool'
        return {
          ...state,
          progress: {
            ...progress,
            hadOutput: true,
            stepTool: true,
            lastTool: name,
            pendingTools: [...progress.pendingTools, { id, name }],
          },
        }
      }
      if (event.type === 'tool/result') {
        const progress = state.progress
        const message = event.data?.message
        const id = isRecord(message) && typeof message.toolCallId === 'string' ? message.toolCallId : null
        let pendingTools = progress.pendingTools
        if (id !== null) {
          const filtered = progress.pendingTools.filter((item) => item.id !== id)
          if (filtered.length !== progress.pendingTools.length) pendingTools = filtered
        }
        const nudged = extractUserText(message).includes(PROGRESS_DENIAL_MARK)
        if (nudged) {
          return {
            ...state,
            progress: {
              ...progress,
              pendingTools,
              stepNudged: true,
              silentSteps: 0,
              nudges: progress.nudges + 1,
            },
          }
        }
        if (pendingTools === progress.pendingTools) return state
        return { ...state, progress: { ...progress, pendingTools } }
      }
      if (event.type === 'command/run' && (event.data.name === COMMAND_NAME || event.data.name === LEGACY_COMMAND_NAME)) {
        const wanted = wantedFromArgs(event.data.args)
        if (wanted === null) return state
        return {
          ...state,
          running: { commandId: event.data.commandId, wanted },
        }
      }
      if (event.type === 'command/done' && state.running !== null && event.data.commandId === state.running.commandId) {
        const active = event.data.kind === 'success' ? state.running.wanted : state.active
        return { ...state, active, running: null }
      }
      return state
    },
    wire: {
      viewSchema: { parse: validateView },
      view: (state) => ({
        active: state.active,
        pending: state.running !== null && state.running.wanted !== state.active,
        restating: state.pendingRestatement,
        interrupted: state.interrupted,
        busy: state.progress.turn !== null,
        step: state.progress.step,
        tools: state.progress.pendingTools.map((item) => item.name),
        progress: state.progress.lastText,
      }),
    },
  }
}

function readService(context, key) {
  if (context === undefined || context === null) return undefined
  try {
    if (typeof context.get === 'function') {
      const service = context.get(key)
      if (service !== undefined) return service
    }
  } catch {
    // fall through to property access
  }
  try {
    return context[key]
  } catch {
    return undefined
  }
}

function isLoopbackRequest(request) {
  const address = request?.socket?.remoteAddress
  if (address !== '127.0.0.1' && address !== '::1' && address !== '::ffff:127.0.0.1') return false
  const host = request?.headers?.host
  if (typeof host !== 'string') return false
  let hostUrl
  try {
    hostUrl = new URL(`http://${host}`)
  } catch {
    return false
  }
  if (hostUrl.hostname !== '127.0.0.1' && hostUrl.hostname !== 'localhost' && hostUrl.hostname !== '[::1]') return false
  if (request.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = request.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === hostUrl.host
  } catch {
    return false
  }
}

function hostTrustFence(read) {
  let missingReported = false
  return (request) => {
    const connection = read()
    if (connection === undefined || typeof connection.requestRejection !== 'function') {
      if (!missingReported) missingReported = true
      return isLoopbackRequest(request) ? undefined : 403
    }
    try {
      const rejection = connection.requestRejection(request)
      return typeof rejection === 'number' ? rejection : undefined
    } catch {
      return isLoopbackRequest(request) ? undefined : 403
    }
  }
}

function writeJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'content-length': Buffer.byteLength(payload),
  })
  res.end(payload)
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) return undefined
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return {}
  try {
    const parsed = JSON.parse(text)
    return isRecord(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

function configError(code, message) {
  const error = new Error(message)
  error.code = code
  return error
}

async function saveConfig(pluginCtx, scoped, wanted) {
  const editor = readService(scoped, 'configEditor') ?? readService(pluginCtx, 'configEditor')
  const entry = pluginCtx.fiber?.entry
  if (editor === undefined || typeof editor.edit !== 'function') {
    throw configError('config-unavailable', '当前环境没有配置编辑器，暂时不能保存。')
  }
  if (entry === undefined) {
    throw configError('config-unavailable', '找不到这个插件的配置入口，暂时不能保存。')
  }

  let nextConfig
  await editor.edit(entry, (current) => {
    const base = isRecord(current) ? { ...current } : {}
    const now = Date.now()
    // 已经结束的时间段只影响过去，保存时顺手清掉，避免配置越积越长。
    const periods = normalizePeriods(base.defaultOnPeriods).filter((period) => period.end === null || period.end > now)
    const currentlyOn = isDefaultOnNow(periods)
    if (wanted.defaultOnNewSession && !currentlyOn) {
      periods.push({ start: now, end: null })
    } else if (!wanted.defaultOnNewSession && currentlyOn) {
      const last = periods[periods.length - 1]
      periods[periods.length - 1] = { ...last, end: Math.max(now, last.start + 1) }
    }
    nextConfig = {
      ...base,
      showInputButton: wanted.showInputButton,
      defaultOnPeriods: periods,
    }
    return nextConfig
  })
  return publicConfig(normalizeConfig(nextConfig))
}

function makeConfigRoute(pluginCtx, scoped, config) {
  const fence = hostTrustFence(
    () => readService(scoped, 'connection') ?? readService(pluginCtx, 'connection'),
  )

  return {
    kind: 'prefix',
    path: CONFIG_PATH,
    handler: async (req, res) => {
      const rejection = fence(req)
      if (rejection !== undefined) {
        writeJson(res, rejection, { ok: false, error: { code: 'untrusted', message: 'request rejected by host trust fence' } })
        return
      }

      let url
      try {
        url = new URL(req.url ?? '/', 'http://dsh.internal')
      } catch {
        writeJson(res, 400, { ok: false, error: { code: 'bad-request', message: '请求地址无效。' } })
        return
      }
      const path = url.pathname.replace(/\/+$/, '')
      if (path !== CONFIG_PATH && path !== '/config' && path !== '') {
        writeJson(res, 404, { ok: false, error: { code: 'not-found', message: '找不到这个设置接口。' } })
        return
      }

      const method = String(req.method ?? 'GET').toUpperCase()
      if (method === 'GET') {
        writeJson(res, 200, { ok: true, value: publicConfig(config) })
        return
      }
      if (method !== 'POST') {
        writeJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只支持读取和保存设置。' } })
        return
      }
      if (req.headers?.[WRITE_HEADER] !== '1') {
        writeJson(res, 403, { ok: false, error: { code: 'untrusted', message: '保存请求缺少来源标记。' } })
        return
      }

      const body = await readJsonBody(req)
      if (body === undefined || typeof body.defaultOnNewSession !== 'boolean' || typeof body.showInputButton !== 'boolean') {
        writeJson(res, 400, { ok: false, error: { code: 'bad-request', message: '设置内容不完整。' } })
        return
      }

      try {
        const value = await saveConfig(pluginCtx, scoped, {
          defaultOnNewSession: body.defaultOnNewSession,
          showInputButton: body.showInputButton,
        })
        writeJson(res, 200, { ok: true, value })
      } catch (error) {
        const code = error?.code === 'config-unavailable' ? 'config-unavailable' : 'save-failed'
        writeJson(res, code === 'config-unavailable' ? 503 : 500, {
          ok: false,
          error: { code, message: error instanceof Error ? error.message : String(error) },
        })
      }
    },
  }
}

export async function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const projection = await ctx.sessionProjections.register(createExpertProjection(config.defaultOnPeriods))

  const expertStateOf = (agent) => {
    const state = projection.stateOf(agent.session)
    return {
      active: state.running !== null ? state.running.wanted : state.active,
      pendingRestatement: state.pendingRestatement,
      interrupted: state.interrupted,
      hasHuman: state.hasHuman,
      progress: state.progress,
    }
  }

  ctx.systemPrompt.section({
    name: SECTION_NAME,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 10,
    retirement: '专家模式已关闭。之前的专家模式要求不再适用。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      try {
        return expertStateOf(context.agent).active ? POLICY_TEXT : ''
      } catch {
        return ''
      }
    },
  })

  // 硬门禁：
  // 1) 新需求必须先整体复述、等来用户的纯确认，才允许调用工具；执行中被新消息打断时，提示先停手处理新消息；
  // 2) 连续多步只调工具不汇报进度时，拦住一次，要求先用一句话报进度再继续。
  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => toolCtx.tools.guard((execution) => {
      if (execution?.agent === undefined) return undefined
      try {
        return guardReason(expertStateOf(execution.agent))
      } catch {
        return undefined
      }
    }))
  })

  ctx.inject(['commands'], (commandCtx) => {
    const commandDefinitions = [
      {
        definitionId: 'dsh-expert-mode',
        name: COMMAND_NAME,
        description: '开启或关闭专家模式（先复述目标、挖掘需求、用专业词重写、往深处做、拿证据说话）',
      },
      {
        definitionId: 'dsh-expert-mode-legacy',
        name: LEGACY_COMMAND_NAME,
        description: '专家模式的旧指令别名（同 /expert）',
      },
    ]
    for (const command of commandDefinitions) {
      commandCtx.commands.register({
        definitionId: command.definitionId,
        name: command.name,
        description: command.description,
        input: { hint: '[on|off]' },
        handler: ({ rawInput }) => {
          const arg = typeof rawInput === 'string' ? rawInput.trim().toLowerCase() : ''
          if (arg === '' || arg === 'on') {
            return {
              kind: 'success',
              text: '专家模式已开启。之后收到新需求或改动，会先整体复述并等你确认（只回复确认词才直接执行）；确认前不会动手。执行中会按阶段用一句话汇报进度，你中途发消息可以叫停、改需求或问进展；之后会挖掘没说出口的需求、用专业语言重写、往深处做，并给可检验的证据。输入 /expert off 可关闭。',
            }
          }
          if (arg === 'off') {
            return { kind: 'success', text: '专家模式已关闭。' }
          }
          return { kind: 'error', text: `用法：/${command.name} 或 /${command.name} off` }
        },
      })
    }
  })

  ctx.effect(() => {
    const mount = (scoped) => {
      const webServer = readService(scoped, 'webServer')
      if (webServer === undefined || typeof webServer.register !== 'function') return undefined
      return webServer.register(makeConfigRoute(ctx, scoped, config))
    }
    if (typeof ctx.inject === 'function') {
      return ctx.inject(['webServer'], (scoped) => mount(scoped))
    }
    try {
      return mount(ctx)
    } catch {
      return undefined
    }
  }, 'dsh-expert-mode: config page route')
}

export const __test = {
  isPureConfirmation,
  validateState,
  validateView,
  createExpertProjection,
  guardReason,
  initialProgress,
  POLICY_TEXT,
  RESTATE_GATE_TEXT,
  INTERRUPT_GATE_TEXT,
  PROGRESS_GATE_TEXT,
  PROGRESS_DENIAL_MARK,
  SILENT_STEPS_BEFORE_NUDGE,
  MAX_PROGRESS_NUDGES_PER_TURN,
}
