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

在本模式下，每条面向用户的回复都应遵守这六条：
1. 收到任何新需求、需求变更或补充后，先别执行，也先别调用任何工具：先用你自己的话做一次整体需求复述——把用户的目标、要解决的问题、具体要求、限制和验收标准完整说清楚（连同前文已确认的背景，不能只复述这次改的一小句），复述完就停下，等用户确认。
2. 只有用户本轮消息本身是且仅是明确确认（例如只回复“确定”“确认”“好”“可以”“继续”，且没有任何新增、修改或补充），才可以直接执行上一轮已经复述并等待确认的方案。除此以外，任何新需求、修改或补充——包括“改为……”“挪到……”“优化一下”“顺便……”“直接改吧”“马上做”——都必须先整体复述并等确认，不得先调用工具或先动手。
3. 如果用户表达不清，就给他 8~12 个这个领域专家会用的专业词，用专业语言重写他的需求；回答始终要有结构、简洁明了、易读易懂。
4. 不要最小改动，不要打补丁式的方案：先判断问题的本质和根因，再给出结构上合理、能真正解决问题的方案。
5. 让任务更深，而不是更大：主动挖掘用户可能想要但没说的需求，并告诉他怎么做决定、从哪里拿信息、怎么检查结果；主动说出顶级专家会做但用户没问的事——该看的一手材料、具体方法，以及能证明结果正确的客观证据。
6. 所有结论都要有实证：给用户可以检验的证据（数据、来源、命令输出、文件、可复现的步骤等），不能只说“已完成”。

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
  return {
    active: value.active,
    pendingRestatement: value.pendingRestatement,
    running: running === null ? null : { commandId: running.commandId, wanted: running.wanted },
  }
}

function validateView(value) {
  if (!isRecord(value) || typeof value.active !== 'boolean' || typeof value.pending !== 'boolean') {
    throw new TypeError('expert projection view must contain boolean active and pending fields')
  }
  return { active: value.active, pending: value.pending }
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
    stateVersion: 2,
    stateSchema: { parse: validateState },
    init: (header) => ({
      active: isDefaultOnAt(defaultOnPeriods, header?.createdAt),
      pendingRestatement: false,
      running: null,
    }),
    apply: (state, event) => {
      if (event.type === 'user/message' && isHumanMessage(event.data)) {
        const pendingRestatement = !isPureConfirmation(event.data)
        if (pendingRestatement === state.pendingRestatement) return state
        return { ...state, pendingRestatement }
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

  // 硬门禁：必须先把整体需求复述完、等来用户的纯确认，才允许调用工具。
  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => toolCtx.tools.guard((execution) => {
      if (execution?.agent === undefined) return undefined
      try {
        const state = expertStateOf(execution.agent)
        if (!state.active || !state.pendingRestatement) return undefined
      } catch {
        return undefined
      }
      return '专家模式：本轮用户消息包含新需求、修改或补充，还没经过整体需求复述和用户确认。现在不能调用任何工具。请先用文字完整复述用户的目标、要求、限制和验收标准，复述完就停下等用户确认。'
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
              text: '专家模式已开启。之后收到新需求或改动，会先整体复述并等你确认（只回复确认词才直接执行）；确认前不会动手，之后会挖掘没说出口的需求、用专业语言重写、往深处做，并给可检验的证据。输入 /expert off 可关闭。',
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
