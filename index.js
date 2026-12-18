/**
 * dsh-plugin-align-first — host half.
 *
 * 需求对齐模式（原“专家模式”）：会话级开关，状态折叠自本会话的 /expert 命令事件。
 * 开启时往系统提示里加一段要求，并在每一步注入当前剩余时间；关闭时整段撤掉。
 * 工具调用不按工具类型限制：允许调研分析、对齐需求，不允许直接干活由提示词约束；
 * 硬控制只在“调研对齐阶段”的超时上——到点后拦住工具调用，让 Agent 用文字收尾。
 */

import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

export const name = 'dsh-plugin-align-first'
export const inject = ['systemPrompt', 'sessionProjections']

const PROJECTION_KEY = 'expert'
const SECTION_NAME = 'align-first:policy'
const VISUAL_AID_SECTION = 'align-first:visual-aid'
const PROGRESS_SECTION = 'align-first:progress'
const PROJECT_CONTEXT_SECTION = 'align-first:project'
const COMMAND_NAME = 'expert'
const CONFIG_PATH = '/api/dsh-plugin-align-first/config'
const WRITE_HEADER = 'x-dsh-plugin-align-first'
const MAX_BODY_BYTES = 16 * 1024

const QUERY_MARK = '【需求对齐模式·查询】'
const DEFAULT_TIME_LIMIT_SECONDS = 120
const MIN_TIME_LIMIT_SECONDS = 10
const MAX_TIME_LIMIT_SECONDS = 600
const PROJECT_FILES = ['AGENTS.md', 'CONTEXT.md', 'README.md']
const PROJECT_FILE_MAX_CHARS = 6000
const PROJECT_CONTEXT_MAX_CHARS = 14000
const PROJECT_DIR_MAX_ENTRIES = 60
const PROJECT_FILE_MAX_BYTES = 256 * 1024

const PLUGIN_VERSION = (() => {
  try {
    const parsed = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
    return typeof parsed?.version === 'string' && parsed.version !== '' ? parsed.version : 'unknown'
  } catch {
    return 'unknown'
  }
})()

const POLICY_TEXT = `需求对齐模式已开启（会话级；在用户执行 /expert off 之前一直有效）。这个模式只做一件事：先通过调研分析把需求对齐，再等用户确认。它不按工具类型限制你：插件允许调用工具、也取消了过去按工具类型和只读次数的拦截，只控制“调研分析、复述确认”这一段的思考分析时间上限。

在本模式下，一律遵守这几条：
0. 时间：每轮用户消息到达后重新计时；上限只能设在 10 秒到 10 分钟之间，默认 2 分钟，用户可以在按钮菜单里拖动滑块或手动填写。每一步开始前都会有一条「需求对齐计时」提示，写明本轮上限、已用和剩余秒数——你自己也要时刻留意还剩多少时间。时间只约束调研分析、需求复述这一阶段：在时间用完前做完必要的调研分析并完成复述；剩得不多就收尾、不要开新调研；到上限后插件会拦住所有工具调用，你必须立刻停止调研和工具调用，直接用文字给出已对齐的结论或需求复述（并说明未查完、待确认的点）。到点只是停止分析，不等于用户已确认，绝不能因此开始动手干活。
1. 收到任何新需求、需求变更或补充后，先别动手改，也先别改文件或执行会改变状态的操作。系统已自动读取当前工作区的 AGENTS.md、CONTEXT.md、README.md 和根目录列表并附在本段后面，直接参考即可，不要重复打开这些文件；缺什么再用工具查。工具允许调用、插件不按工具类型拦（审批规则照旧），但只能用来做调研分析、对齐需求：读文件、列目录、搜索、查资料、查看现状、跑只读命令、分析方案都可以；不允许用工具直接干活——不得写文件、改配置、装依赖、提交、部署、发消息、操作界面或执行任何会改变系统状态的命令。看够后用你自己的话做一次整体需求复述——把用户的目标、要解决的问题、具体要求、限制和验收标准完整说清楚（连同前文已确认的背景，不能只复述这次改的一小句）；如果复述里用了用户可能听不懂的专业术语，要加一个「术语说明」要点，用尽可能简短的分点逐条解释每个术语的含义；复述完就停下，等用户确认。
2. 只有用户本轮消息本身是且仅是明确确认（例如只回复“确定”“确认”“好”“可以”“继续”“好的，开始吧”“就按你刚才说的做”这类，且没有任何新增、修改或补充），才可以直接执行上一轮已经复述并等待确认的方案。纯确认之后、真正开始干活之前，你必须先把上一轮已经对齐的完整需求原样、完整地再打印一遍（目标、要解决的问题、具体要求、限制、验收标准、术语说明以及前文已确认的背景一项都不能少；上一版如果有遗漏就补全），然后用一句话说明开始执行，紧接着直接动手：不要再次停下等用户回复，也不要问“可以开始吗”“确认吗”。纯确认之后进入执行阶段，时间上限不再拦截，工具按正常规则使用。除此以外，任何新需求、修改或补充——包括“改为……”“挪到……”“优化一下”“顺便……”“直接改吧”“马上做”——都必须先整体复述并等确认，不得先动手。拿不准是提问还是改动时，按改动处理，先复述。
3. 用户只是提问或查项目现状（不是要你改东西）时，不用先复述：可以用工具查（同样只做调研，不允许改东西），查完直接回答；这一轮的时间上限照样算。如果系统提示还在要求你先复述而用户其实只是提问，就在回复第一行写「${QUERY_MARK}」，然后查完直接回答。
4. 如果用户表达不清，就给他 8~12 个这个领域专家会用的专业词，用专业语言重写他的需求；回答始终要有结构、简洁明了、易读易懂。
5. 不要最小改动，不要打补丁式的方案：先判断问题的本质和根因，再给出结构上合理、能真正解决问题的方案。
6. 让任务更深，而不是更大：主动挖掘用户可能想要但没说的需求，并告诉他怎么做决定、从哪里拿信息、怎么检查结果；主动说出顶级专家会做但用户没问的事——该看的一手材料、具体方法，以及能证明结果正确的客观证据。
7. 所有结论都要有实证：给用户可以检验的证据（数据、来源、命令输出、文件、可复现的步骤等），不能只说“已完成”。
8. 如果系统提示里有「边做边汇报」规则（说明用户开了这个开关），就照它做：干活时按阶段用一句纯文本报进度；没开就不用特意按阶段汇报。
9. 执行过程中如果收到用户的新消息（不是纯确认）：先停下当前推进，按新消息的意思处理——是叫停（如“停”“先别动”“等一下”），就只回一句话说明已经停下、等用户指示，不再调用工具；是改需求、补需求，或者看似提问但带着改动线索（要改、要加、要删、要调、要换），就按新需求走四步：① 逐条列出“到目前为止已经做了哪些任务”（做到哪一步、改过哪些文件、跑过哪些命令和结果、哪些还没开始）；② 把这次插入的内容合并进剩余任务，写清哪些已完成保留、哪些作废、哪些新增；③ 用合并后的整体需求重新完整复述；④ 停下等用户确认，不许继续推进原来的任务；是问进展，就先一句话报当前进度，再等用户指示，不要调用工具。这种打断轮同样只做调研分析、对齐需求，不直接干活。
10. 到上限被工具守卫拦住后，不要换别的工具重试，立刻用文字收尾；时间到了不代表用户确认了方案。

不要在回复里重复这些规则本身。`

// 纯确认既认整词，也认由确认短语拼起来的整句（如“好的，开始吧”“就按你刚才说的做”）；
// 只要还带了任何新要求、修改或补充，就仍然要先整体复述。
const PURE_CONFIRMATIONS = new Set([
  '确定', '确认', '确认无误', '确认执行', '确认开始', '确认继续', '确定开始', '确定执行', '确定继续',
  '好', '好的', '好吧', '行', '行吧', '可以', '可以执行', '可以开始', '可以继续',
  '是', '是的', '对', '对的', '没问题', '同意', '继续', '开始', '开始吧', '开始执行', '执行', '执行吧',
  '照做', '就按这个来', '按这个来', '按这个执行', '按这个做', '按你说的做', '按你说的来', '就这么办',
  'ok', 'okay', 'yes', 'y', 'go', 'goahead', 'proceed', 'continue',
])
const PURE_CONFIRMATION_FRAGMENTS = [
  '就按你刚才说的做', '按你刚才说的做', '就按你刚才说的来', '按你刚才说的来',
  '就按你刚才说的办', '按你刚才说的办', '就按刚才说的做', '按刚才说的做',
  '就按刚才说的来', '按刚才说的来', '就按你说的做', '按你说的做',
  '就按你说的来', '按你说的来', '就按你说的办', '按你说的办',
  '就按这个来', '按这个来', '就按这个做', '按这个做', '就按这个执行', '按这个执行', '就按这个办', '按这个办',
  '那就这么办', '那就按这个来', '那就按这个做', '那就按你说的做', '那就按你说的来', '那就开始吧', '那就开始',
  '就这么办', '就这样吧', '就这样', '照这个来', '照这个做', '照这个执行', '照这个办',
  '确认无误', '确认执行', '确认开始', '确认继续', '确定开始', '确定执行', '确定继续',
  '可以执行', '可以开始', '可以继续', '没问题', '好的吧', '好的', '好吧', '好嘞', '行吧',
  '开始吧', '开始执行', '开始', '继续吧', '继续', '执行吧', '执行', '动手吧', '动手',
  '干吧', '来吧', '是的', '确认', '确定', '同意', '照做', '没问题',
  'okay', 'ok', 'yes', 'proceed', 'continue', 'goahead', 'sure', 'confirm', 'confirmed', 'start', 'doit', 'letsgo', 'y', 'go',
  '好的', '行', '可以', '是', '对', '嗯嗯', '嗯', '好', '吧', '啊', '呀', '哦', '了', '就行', '就好', '都行', '全部', '都',
  '那就', '就', '按', '照',
].filter((item, index, list) => list.indexOf(item) === index).sort((a, b) => b.length - a.length)

const STOP_TEXTS = new Set([
  '停', '停下', '停止', '停一下', '停吧', '先停', '先停下', '先停一下', '先停吧', '先停止',
  '暂停', '暂停一下', '打住', '别动', '先别动', '别做了', '先别做了', '不用做了', '别继续了',
  '等下', '等一下', '等等', '等等下', '先这样', '先这样吧',
])
const STOP_PATTERN = /^(先)?(停|停下|停止|暂停|打住|别做|别动|别继续)(一下|下|吧|了)?$/
const STATUS_PATTERN = /(进度|到哪了|做到哪|做到哪了|怎么样了|怎么样|咋样了|在干嘛|在做什么|好了没|好了吗|完成了没|完成了吗|做完了吗|做完了没|进行到哪|现在什么情况)/
const QUESTION_CUE = /[?？]|吗|什么|为什么|怎么|怎样|如何|哪|哪些|哪个|哪里|是否|是不是|有没有|能不能|可不可以|多少|几个|几时|何时/
const CHANGE_CUE = /(帮我|给我|请你|麻烦你?|顺便|麻烦|改|修复|修好|修一下|实现|添加|加上|增加|删除|删掉|创建|新建|写一个|写一下|写个|执行|运行|安装|升级|更新|替换|调整|优化|重构|重启|生成|部署|提交|合并|移动|挪|配置|处理一下|做一下|搞一下)/
const QUESTION_REQUEST_CUE = /(帮我|给我|请你|麻烦你?|顺便|麻烦|能不能|可不可以|能否|能帮我|可以帮我)/
const INTERRUPT_KINDS = ['none', 'stop', 'status', 'change']

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isHumanMessage(message) {
  return isRecord(message) && isRecord(message.source) && message.source.kind === 'user'
}

function extractUserText(message) {
  if (typeof message?.content === 'string') return message.content
  if (!Array.isArray(message?.content)) return ''
  return message.content
    .filter((block) => isRecord(block) && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
}

function hasNonTextContent(message) {
  return Array.isArray(message?.content) && message.content.some((block) => !isRecord(block) || block.type !== 'text')
}

function normalizeUserText(raw) {
  return String(raw ?? '')
    .normalize('NFKC')
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .toLowerCase()
}

function isPureConfirmationText(normalized) {
  if (normalized === '' || normalized.length > 30) return false
  if (PURE_CONFIRMATIONS.has(normalized)) return true
  let remaining = normalized
  while (remaining.length > 0) {
    const hit = PURE_CONFIRMATION_FRAGMENTS.find((part) => remaining.startsWith(part))
    if (hit === undefined) return false
    remaining = remaining.slice(hit.length)
  }
  return true
}

function isPureConfirmation(message) {
  if (!isHumanMessage(message) || hasNonTextContent(message)) return false
  return isPureConfirmationText(normalizeUserText(extractUserText(message)))
}

function looksLikeQuestion(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return false
  if (!QUESTION_CUE.test(text)) return false
  if (!CHANGE_CUE.test(text)) return true
  if (QUESTION_REQUEST_CUE.test(text)) return false
  const endsWithQuestionMark = /[?？]\s*$/.test(text)
  if (endsWithQuestionMark && !/(怎么|为什么|如何|是否|是不是|有没有|哪|什么|吗)/.test(text)) return false
  return true
}

function classifyUserMessage(message, state) {
  if (!isHumanMessage(message) || hasNonTextContent(message)) return 'change'
  if (isPureConfirmation(message)) return 'pure'
  const raw = extractUserText(message)
  const compact = normalizeUserText(raw)
  const busy = state.progress.turn !== null && state.progress.hadOutput
  if (STOP_TEXTS.has(compact) || STOP_PATTERN.test(compact)) return 'stop'
  if (busy && STATUS_PATTERN.test(compact)) return 'status'
  if (looksLikeQuestion(raw)) return 'question'
  return 'change'
}

const STOP_GATE_TEXT = '需求对齐模式：用户已经叫停，现在不能调用任何工具。只用一句话说明已经停下来、等用户指示。'
const STATUS_GATE_TEXT = '需求对齐模式：用户在问进展，现在不能调用任何工具。先用一句话报当前进度，再等用户指示。'
const TIME_UP_GATE_TEXT = '需求对齐模式：本轮思考分析时间已到上限，现在起不能调用任何工具，也不要换别的工具重试。请立刻停止调研，直接用文字给出已对齐的需求复述或结论（改需求打断轮按“盘点已做—合并剩余—整体复述—等确认”四步收尾），写明未查完或待确认的点，然后停下等用户确认。到点不代表用户已确认，绝不能因此开始动手干活。'
const TIME_UP_QUERY_GATE_TEXT = '需求对齐模式：本轮思考分析时间已到上限，现在起不能调用任何工具，也不要换别的工具重试。到点也不代表用户已确认。请立刻停止调研，直接基于已看到的内容用文字回答；还没查完的地方说明清楚，请用户下一轮再继续或调大时间上限。'
const PROGRESS_DENIAL_MARK = '【进度提醒】'
const SILENT_STEPS_BEFORE_NUDGE = 3
const MAX_PROGRESS_NUDGES_PER_TURN = 2
const PROGRESS_TEXT_LIMIT = 120
const PROGRESS_GATE_TEXT = `${PROGRESS_DENIAL_MARK}你已经连续 ${SILENT_STEPS_BEFORE_NUDGE} 步只调用工具、没跟用户说进度，这次调用先被拦住了。请在这一轮里先用一句纯文本告诉用户“做到哪了、发现了什么、下一步做什么”，然后紧接着重新发起刚才想调用的工具继续干，不用等用户回复。`
const PROGRESS_POLICY_TEXT = `边做边汇报（用户已开启这个开关：所有对话都生效，需求对齐模式开没开都一样）：
干活过程中要按阶段向用户汇报，不要闷头苦干：开始动手、完成一个重要步骤或一批工具操作、有了阶段性发现、遇到失败需要重试、临时调整方向，或者要等用户/外部结果时，先用一句纯文本说清楚“做到哪了、发现了什么、下一步做什么”，再继续；不必每次工具调用都汇报，但也不能连续多步一句话不说。汇报就是普通的回复文字，不要为了汇报额外调用工具，也不要刷屏。
如果连续 ${SILENT_STEPS_BEFORE_NUDGE} 步只调用工具、不跟用户说进度，下一次工具调用会先被拦住，要求先报一句再继续。

 不要在回复里重复这些规则本身。`

const VISUAL_AID_POLICY_TEXT = `画图说明已开启：适合解释结构、流程、对比、关系或界面时，主动用示意图、流程图、对比表、HTML 小样例等辅助说明，让人一眼看懂，别只堆文字。
- 对方要的是说明、不是真实改动：图和 HTML 是辅助说明，标清“示意”/“示例数据”；没有可用的画图或渲染工具时，用文本示意图、Markdown 表格或代码块代替，不要假装已经生成或渲染。
- 需求确认前，画图或 HTML 只是用来对齐需求，不等于开始干活：不能借机改动项目文件、配置或系统状态；需要交付的文件和真实改动要等确认后再做。`

function normalizeTimeLimit(value, fallback = DEFAULT_TIME_LIMIT_SECONDS) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(MAX_TIME_LIMIT_SECONDS, Math.max(MIN_TIME_LIMIT_SECONDS, Math.round(number)))
}

function isValidTimeLimit(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= MIN_TIME_LIMIT_SECONDS && value <= MAX_TIME_LIMIT_SECONDS
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  if (total < 60) return `${total} 秒`
  const minutes = Math.floor(total / 60)
  const rest = total % 60
  return rest === 0 ? `${minutes} 分钟` : `${minutes} 分 ${rest} 秒`
}

/**
 * 解析 /expert 后面的参数：
 * - 空、on、开启 → 开启；off、关闭 → 关闭；
 * - limit 90、上限 90、90、90秒、2分钟 → 设置时间上限（10~600 秒）；
 * - visual on/off（画图 on/off）→ 开关「画图说明」；
 * - 其它 → 当作新需求文字交给 AI，同时开启模式。
 */
function parseTimeLimitToken(token) {
  const match = /^(\d+(?:\.\d+)?)\s*(秒|s|sec|secs|seconds?|分钟|分|mins?|minutes?|m)?$/i.exec(String(token ?? '').trim())
  if (match === null) return null
  let seconds = Number(match[1])
  const unit = (match[2] ?? '秒').toLowerCase()
  if (unit === 'm' || unit.startsWith('分') || unit.startsWith('min')) seconds *= 60
  seconds = Math.round(seconds)
  if (!Number.isFinite(seconds)) return null
  if (seconds < MIN_TIME_LIMIT_SECONDS || seconds > MAX_TIME_LIMIT_SECONDS) return { invalid: true }
  return { seconds }
}

function parseCommandInput(rawArgs) {
  const raw = typeof rawArgs === 'string' ? rawArgs.trim() : ''
  if (raw === '') return { kind: 'on' }
  const lower = raw.toLowerCase()
  if (lower === 'on' || raw === '开启' || raw === '打开') return { kind: 'on' }
  if (lower === 'off' || lower === 'close' || raw === '关闭' || raw === '关') return { kind: 'off' }
  const visual = /^(?:visual|draw|画图|图示)\s*(on|off|开启|打开|关闭|关)?$/i.exec(lower)
  if (visual !== null) {
    const flag = (visual[1] ?? 'on').toLowerCase()
    return flag === 'off' || flag === '关闭' || flag === '关'
      ? { kind: 'visual-off' }
      : { kind: 'visual-on' }
  }
  const prefix = /^(?:limit|上限)\s*(.*)$/i.exec(raw)
  if (prefix !== null) {
    const trailing = prefix[1].trim()
    if (trailing === '') return { kind: 'limit-invalid', raw: trailing }
    const spec = parseTimeLimitToken(trailing)
    if (spec === null || spec.invalid === true) return { kind: 'limit-invalid', raw: trailing }
    return { kind: 'limit', seconds: spec.seconds }
  }
  if (/^\d/.test(raw)) {
    const spec = parseTimeLimitToken(raw)
    if (spec !== null) {
      if (spec.invalid === true) return { kind: 'limit-invalid', raw }
      return { kind: 'limit', seconds: spec.seconds }
    }
  }
  return { kind: 'request', text: raw }
}

function isAnalysisPhase(state) {
  if (state?.active !== true) return false
  const interruptKind = state.interruptKind ?? 'none'
  if (interruptKind === 'stop' || interruptKind === 'status') return false
  return state.pendingRestatement === true || state.queryOnly === true
}

function timerFor(state, now = Date.now()) {
  if (!isAnalysisPhase(state)) return null
  const startedAt = state.turnStartedAt
  if (typeof startedAt !== 'number' || !Number.isFinite(startedAt) || startedAt <= 0) return null
  const limitSeconds = normalizeTimeLimit(state.timeLimitSeconds, DEFAULT_TIME_LIMIT_SECONDS)
  const elapsedMs = Math.max(0, now - startedAt)
  const remainingMs = Math.max(0, limitSeconds * 1000 - elapsedMs)
  return {
    limitSeconds,
    startedAt,
    elapsedMs,
    elapsedSeconds: Math.floor(elapsedMs / 1000),
    remainingMs,
    remainingSeconds: Math.max(0, Math.ceil(remainingMs / 1000)),
    expired: remainingMs <= 0,
  }
}

function buildTimerNotice(timer) {
  const limit = timer.limitSeconds
  const remaining = Math.max(0, timer.remainingSeconds)
  const elapsed = Math.max(0, timer.elapsedSeconds)
  const head = `【需求对齐计时】本轮思考分析上限 ${formatDuration(limit)}（${limit} 秒）；已用 ${formatDuration(elapsed)}，剩余 ${remaining} 秒。`
  if (timer.expired) {
    return head + '时间已到上限：现在起所有工具调用都会被拦住。请立刻停止调研和工具调用，直接用文字收尾——输出需求复述或结论（改需求打断轮按“盘点已做—合并剩余—整体复述—等确认”四步）；到点不代表用户已确认，绝不能因此开始动手干活。这条是系统计时提示，不用对用户复述它。'
  }
  if (remaining <= 15) {
    return head + '时间不多了，请自己留意剩余时间，马上收尾：不要开新的调研，尽快输出需求复述或结论。到点后工具调用会被拦住。这条是系统计时提示，不用对用户复述它。'
  }
  if (remaining <= 45) {
    return head + '请自己留意时间还剩多少，开始收缩调研范围，保证在到点前完成调研分析和需求复述。到点后工具调用会被拦住。这条是系统计时提示，不用对用户复述它。'
  }
  return head + '请自己留意剩余时间，按时完成调研分析和需求复述；到点后工具调用会被拦住，只能直接用文字给出结论或复述。这条是系统计时提示，不用对用户复述它。'
}

function makeTimerNotice(timer) {
  return deepFreeze({
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: buildTimerNotice(timer) }],
    source: { kind: 'expert-mode-timer', form: 'notice', summary: '需求对齐模式计时' },
  })
}

function progressGateReason(state, nudges) {
  const progress = state?.progress
  if (!state?.hasHuman || progress === undefined || progress.turn === null) return undefined
  const counted = typeof nudges === 'number' ? nudges : progress.nudges
  if (progress.stepText || counted >= MAX_PROGRESS_NUDGES_PER_TURN) return undefined
  if (progress.silentSteps < SILENT_STEPS_BEFORE_NUDGE) return undefined
  return PROGRESS_GATE_TEXT
}

/**
 * 工具守卫：不再按工具类型或只读次数拦截。
 * 1) 用户叫停/问进展时不让调用工具；
 * 2) 需求对齐模式的调研分析阶段到时间上限后拦住所有工具调用；
 * 3) 开了「边做边汇报」时，连续多步只调工具不汇报进度，拦住一次要求先汇报。
 */
function guardReason(state, options = {}) {
  if (state.active) {
    const interruptKind = state.interruptKind ?? 'none'
    if (interruptKind === 'stop') return STOP_GATE_TEXT
    if (interruptKind === 'status') return STATUS_GATE_TEXT
    if (isAnalysisPhase(state)) {
      const timer = timerFor(state, options.now ?? Date.now())
      if (timer !== null && timer.expired) {
        return state.queryOnly ? TIME_UP_QUERY_GATE_TEXT : TIME_UP_GATE_TEXT
      }
    }
  }
  if (options.progressReportEnabled !== true) return undefined
  const nudges = typeof options.nudges === 'number' ? options.nudges : state.progress?.nudges
  return progressGateReason(state, nudges)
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

/**
 * 兼容旧会话状态（旧版 mode: off|standard|deep、running.wanted、readonly 预算字段等）：
 * 只要旧模式不是 off 就迁移为开启；时间上限缺省为 2 分钟；其余废弃字段忽略。
 */
function validateState(value) {
  if (!isRecord(value)) throw new TypeError('expert projection: state must be an object')
  if (typeof value.pendingRestatement !== 'boolean') {
    throw new TypeError('expert projection: state must contain a boolean pendingRestatement field')
  }
  let active
  if (typeof value.active === 'boolean') active = value.active
  else if (typeof value.mode === 'string') active = value.mode !== 'off'
  else active = false
  const timeLimitSeconds = isValidTimeLimit(value.timeLimitSeconds)
    ? value.timeLimitSeconds
    : normalizeTimeLimit(value.timeLimitSeconds, DEFAULT_TIME_LIMIT_SECONDS)
  const turnStartedAt = typeof value.turnStartedAt === 'number' && Number.isFinite(value.turnStartedAt) && value.turnStartedAt > 0
    ? value.turnStartedAt
    : null
  let running = null
  if (value.running !== null && value.running !== undefined) {
    const candidate = value.running
    if (!isRecord(candidate) || typeof candidate.commandId !== 'string') {
      throw new TypeError('expert projection: running must be null or { commandId: string, wantedActive: boolean, wantedLimitSeconds: number|null, wantedVisualAid: boolean|null }')
    }
    let wantedActive
    if (typeof candidate.wantedActive === 'boolean') wantedActive = candidate.wantedActive
    else if (typeof candidate.wanted === 'boolean') wantedActive = candidate.wanted
    else if (typeof candidate.wanted === 'string') wantedActive = candidate.wanted !== 'off'
    else wantedActive = active
    const wantedLimitSeconds = isValidTimeLimit(candidate.wantedLimitSeconds) ? candidate.wantedLimitSeconds : null
    const wantedVisualAid = typeof candidate.wantedVisualAid === 'boolean' ? candidate.wantedVisualAid : null
    running = { commandId: candidate.commandId, wantedActive, wantedLimitSeconds, wantedVisualAid }
  }
  if (typeof value.hasHuman !== 'boolean' || typeof value.interrupted !== 'boolean') {
    throw new TypeError('expert projection: state must contain boolean hasHuman and interrupted fields')
  }
  const interruptKind = INTERRUPT_KINDS.includes(value.interruptKind) ? value.interruptKind : 'none'
  const gateId = typeof value.gateId === 'number' && Number.isFinite(value.gateId) && value.gateId >= 0 ? value.gateId : 0
  if (typeof value.queryOnly !== 'boolean') {
    throw new TypeError('expert projection: state must contain a boolean queryOnly field')
  }
  return {
    active,
    timeLimitSeconds,
    visualAid: value.visualAid === true,
    turnStartedAt,
    pendingRestatement: value.pendingRestatement,
    restated: value.restated === true,
    running,
    hasHuman: value.hasHuman,
    interrupted: value.interrupted,
    interruptKind,
    queryOnly: value.queryOnly,
    gateId,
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
  if (typeof value.queryOnly !== 'boolean') {
    throw new TypeError('expert projection view must contain boolean queryOnly field')
  }
  if (!isValidTimeLimit(value.timeLimitSeconds)) {
    throw new TypeError('expert projection view timeLimitSeconds must be an integer between 10 and 600')
  }
  if (typeof value.visualAid !== 'boolean' || typeof value.progressReportEnabled !== 'boolean') {
    throw new TypeError('expert projection view must contain boolean visualAid and progressReportEnabled fields')
  }
  let timer = null
  if (isRecord(value.timer)) {
    const limitSeconds = value.timer.limitSeconds
    const startedAt = value.timer.startedAt
    const remainingSeconds = value.timer.remainingSeconds
    if (
      isValidTimeLimit(limitSeconds)
      && typeof startedAt === 'number' && Number.isFinite(startedAt) && startedAt > 0
      && typeof remainingSeconds === 'number' && Number.isInteger(remainingSeconds) && remainingSeconds >= 0
      && typeof value.timer.expired === 'boolean'
    ) {
      timer = { limitSeconds, startedAt, remainingSeconds, expired: value.timer.expired }
    }
  }
  return {
    active: value.active,
    pending: value.pending,
    restating: value.restating,
    interrupted: value.interrupted,
    busy: value.busy,
    queryOnly: value.queryOnly,
    step: value.step,
    tools: [...value.tools],
    progress: value.progress,
    timeLimitSeconds: value.timeLimitSeconds,
    visualAid: value.visualAid,
    progressReportEnabled: value.progressReportEnabled,
    timer,
  }
}

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value
  Object.freeze(value)
  for (const item of Object.values(value)) deepFreeze(item)
  return value
}

function makeUserMessage(rawInput, attachments) {
  const text = typeof rawInput === 'string' ? rawInput.trim() : ''
  const parts = Array.isArray(attachments) ? [...attachments] : []
  if (text !== '') parts.push({ type: 'text', text })
  return deepFreeze({
    id: randomUUID(),
    role: 'user',
    content: parts,
    source: { kind: 'user' },
  })
}

function normalizeConfig(raw) {
  const base = isRecord(raw) ? raw : {}
  return {
    defaultOnNewSession: base.defaultOnNewSession === true,
    progressReportEnabled: base.progressReportEnabled === true,
  }
}

function publicConfig(config) {
  return {
    defaultOnNewSession: config.defaultOnNewSession === true,
    progressReportEnabled: config.progressReportEnabled === true,
    version: PLUGIN_VERSION,
  }
}

function validConfigRequest(body) {
  return isRecord(body)
    && typeof body.defaultOnNewSession === 'boolean'
    && (body.progressReportEnabled === undefined || typeof body.progressReportEnabled === 'boolean')
}

function createExpertProjection(options = {}) {
  const liveConfig = () => options.configRef?.value ?? { defaultOnNewSession: false, progressReportEnabled: false }
  const clock = () => (typeof options.now === 'function' ? options.now() : Date.now())
  return {
    key: PROJECTION_KEY,
    stateVersion: 5,
    stateSchema: { parse: validateState },
    init: () => ({
      active: liveConfig().defaultOnNewSession === true,
      timeLimitSeconds: DEFAULT_TIME_LIMIT_SECONDS,
      visualAid: false,
      turnStartedAt: null,
      pendingRestatement: false,
      restated: false,
      running: null,
      hasHuman: false,
      interrupted: false,
      interruptKind: 'none',
      queryOnly: false,
      gateId: 0,
      progress: initialProgress(),
    }),
    apply: (state, event) => {
      if (event.type === 'user/message' && isHumanMessage(event.data)) {
        const kind = classifyUserMessage(event.data, state)
        const progress = state.progress
        const busy = progress.turn !== null && progress.hadOutput
        const rawText = hasNonTextContent(event.data) ? '' : extractUserText(event.data)
        let pendingRestatement = false
        let restated = false
        let interruptKind = 'none'
        let queryOnly = false
        let interrupted = false
        if (kind === 'pure') {
          const needsRestatement = state.active === true
            && state.pendingRestatement === true
            && state.restated !== true
            && state.queryOnly !== true
            && (state.interruptKind === 'none' || state.interruptKind === 'change')
          if (needsRestatement) {
            pendingRestatement = true
            interruptKind = state.interruptKind
            interrupted = state.interrupted === true
          }
        } else if (kind === 'stop') {
          pendingRestatement = true
          interruptKind = 'stop'
          interrupted = busy
        } else if (kind === 'status') {
          pendingRestatement = state.pendingRestatement
          restated = state.restated === true
          interruptKind = 'status'
          interrupted = busy
        } else if (kind === 'question') {
          // 任务执行中途、带着改动线索的提问，按“疑似需求”处理：先停下盘点再合并复述，而不是当普通查询放行。
          if (busy && state.active && CHANGE_CUE.test(rawText)) {
            pendingRestatement = true
            interruptKind = 'change'
            interrupted = true
          } else {
            queryOnly = true
          }
        } else {
          pendingRestatement = true
          interruptKind = busy ? 'change' : 'none'
          interrupted = busy
        }
        return {
          ...state,
          turnStartedAt: clock(),
          hasHuman: true,
          pendingRestatement,
          restated,
          interruptKind,
          queryOnly,
          interrupted,
          gateId: state.gateId + 1,
        }
      }
      if (event.type === 'turn/start') {
        const turn = typeof event.data?.turn === 'number' ? event.data.turn : state.progress.turn
        return {
          ...state,
          progress: { ...initialProgress(), turn },
        }
      }
      if (event.type === 'turn/end') {
        const progress = state.progress
        const turnStartedAt = state.turnStartedAt === null && progress.turn === null && progress.pendingTools.length === 0
          ? state.turnStartedAt
          : null
        if (progress.turn === null && progress.pendingTools.length === 0 && state.turnStartedAt === null) return state
        return {
          ...state,
          turnStartedAt,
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
        if (state.active && state.pendingRestatement && line.startsWith(QUERY_MARK)) {
          return {
            ...state,
            pendingRestatement: false,
            restated: false,
            queryOnly: true,
            interruptKind: 'none',
            interrupted: false,
            progress: { ...progress, hadOutput: true, stepText: true, lastText: line },
          }
        }
        return {
          ...state,
          restated: state.active && state.pendingRestatement ? true : state.restated === true,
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
          restated: false,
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
      if (event.type === 'command/run' && event.data.name === COMMAND_NAME) {
        const parsed = parseCommandInput(event.data.args)
        const wantedActive = parsed.kind === 'off' ? false : parsed.kind === 'on' || parsed.kind === 'request' ? true : state.active
        const wantedLimitSeconds = parsed.kind === 'limit' ? parsed.seconds : null
        const wantedVisualAid = parsed.kind === 'visual-on' ? true : parsed.kind === 'visual-off' ? false : null
        return {
          ...state,
          running: { commandId: event.data.commandId, wantedActive, wantedLimitSeconds, wantedVisualAid },
        }
      }
      if (event.type === 'command/done' && state.running !== null && event.data.commandId === state.running.commandId) {
        if (event.data.kind !== 'success') return { ...state, running: null }
        const wasActive = state.active
        const nextActive = state.running.wantedActive
        const nextLimitSeconds = state.running.wantedLimitSeconds ?? state.timeLimitSeconds
        const nextVisualAid = state.running.wantedVisualAid ?? state.visualAid
        // 从关闭切到开启时，从此刻起给本轮剩余对齐时间重新计时；调上限则沿用本轮起点。
        const turnStartedAt = nextActive && !wasActive ? clock() : state.turnStartedAt
        return {
          ...state,
          active: nextActive,
          timeLimitSeconds: nextLimitSeconds,
          visualAid: nextVisualAid,
          turnStartedAt,
          running: null,
        }
      }
      return state
    },
    wire: {
      viewSchema: { parse: validateView },
      view: (state) => {
        const timer = timerFor(state, clock())
        const config = liveConfig()
        const progressReportEnabled = config.progressReportEnabled === true
        return {
          active: state.active,
          pending: state.running !== null && (
            state.running.wantedActive !== state.active
            || (state.running.wantedLimitSeconds !== null && state.running.wantedLimitSeconds !== state.timeLimitSeconds)
            || (state.running.wantedVisualAid !== null && state.running.wantedVisualAid !== state.visualAid)
          ),
          restating: state.active && state.pendingRestatement,
          interrupted: state.active && state.interrupted,
          busy: state.progress.turn !== null,
          queryOnly: state.active && state.queryOnly,
          step: state.progress.step,
          tools: state.progress.pendingTools.map((item) => item.name),
          progress: progressReportEnabled ? state.progress.lastText : null,
          timeLimitSeconds: state.timeLimitSeconds,
          visualAid: state.visualAid,
          progressReportEnabled,
          timer: timer === null
            ? null
            : {
                limitSeconds: timer.limitSeconds,
                startedAt: timer.startedAt,
                remainingSeconds: timer.remainingSeconds,
                expired: timer.expired,
              },
        }
      },
    },
  }
}

function readTextFileLimited(filePath, maxChars) {
  try {
    const stat = statSync(filePath)
    if (!stat.isFile() || stat.size > PROJECT_FILE_MAX_BYTES) return null
    const raw = readFileSync(filePath, 'utf8')
    const text = raw.trimEnd()
    if (text === '') return ''
    if (text.length <= maxChars) return text
    return `${text.slice(0, Math.max(0, maxChars - 24)).trimEnd()}\n…（已截断）`
  } catch {
    return null
  }
}

/**
 * 读取当前工作区根目录的项目约定和介绍文件（AGENTS.md / CONTEXT.md / README.md），
 * 外加一级目录条目。只做有界读取，失败就返回空串，不影响会话。
 */
function buildProjectContext(cwd) {
  const dir = typeof cwd === 'string' ? cwd.trim() : ''
  if (dir === '') return ''
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return ''
  }
  const filesByLower = new Map()
  for (const entry of entries) {
    if (!entry.isFile()) continue
    const key = entry.name.toLowerCase()
    if (!filesByLower.has(key)) filesByLower.set(key, entry.name)
  }
  const parts = []
  let remaining = PROJECT_CONTEXT_MAX_CHARS
  for (const wanted of PROJECT_FILES) {
    if (remaining <= 0) break
    const actual = filesByLower.get(wanted.toLowerCase())
    if (actual === undefined) continue
    const content = readTextFileLimited(join(dir, actual), Math.min(PROJECT_FILE_MAX_CHARS, remaining))
    if (content === null) continue
    parts.push(`--- ${actual} ---\n${content}`)
    remaining -= content.length
  }
  const visible = entries
    .filter((entry) => !entry.name.startsWith('.'))
    .map((entry) => (entry.isDirectory() ? `${entry.name}/` : entry.name))
    .sort((a, b) => a.localeCompare(b))
  if (visible.length > 0) {
    const shown = visible.slice(0, PROJECT_DIR_MAX_ENTRIES)
    const more = visible.length - shown.length
    parts.push(`--- 工作区根目录条目（共 ${visible.length} 项）---\n${shown.join('  ')}${more > 0 ? `\n…还有 ${more} 项` : ''}`)
  }
  if (parts.length === 0) return ''
  return `当前工作区（${dir}）的项目约定和介绍（需求对齐模式自动读取，只读；已附在下方，复述需求时直接参考，不必重复读取这些文件）：\n\n${parts.join('\n\n')}`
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
  await editor.edit(entry, () => {
    // 设置页只保留两个开关：新对话默认开启需求对齐模式、边做边汇报；旧版本配置项一并清掉。
    nextConfig = {
      defaultOnNewSession: wanted.defaultOnNewSession === true,
      progressReportEnabled: wanted.progressReportEnabled === true,
    }
    return nextConfig
  })
  return normalizeConfig(nextConfig)
}

function makeConfigRoute(pluginCtx, scoped, configRef) {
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
        writeJson(res, 200, { ok: true, value: publicConfig(configRef.value) })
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
      if (!validConfigRequest(body)) {
        writeJson(res, 400, { ok: false, error: { code: 'bad-request', message: '设置内容不完整。' } })
        return
      }

      try {
        const saved = await saveConfig(pluginCtx, scoped, {
          defaultOnNewSession: body.defaultOnNewSession,
          progressReportEnabled: body.progressReportEnabled === true,
        })
        configRef.value = saved
        writeJson(res, 200, { ok: true, value: publicConfig(saved) })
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
  const configRef = { value: config }
  const projection = await ctx.sessionProjections.register(createExpertProjection({ configRef }))

  let workingDirectoryService = null
  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['workingDirectory'], (scoped) => {
        workingDirectoryService = readService(scoped, 'workingDirectory') ?? scoped
      })
    }
  } catch {
    workingDirectoryService = null
  }
  const projectContextBySession = new WeakMap()
  const projectContextByCwd = new Map()
  const projectContextFor = (agent) => {
    let cwd = ''
    try {
      if (workingDirectoryService !== null && typeof workingDirectoryService.get === 'function') {
        const resolved = workingDirectoryService.get(agent.session)
        if (typeof resolved === 'string' && resolved !== '') cwd = resolved
      }
    } catch {
      cwd = ''
    }
    if (cwd === '') {
      try {
        const session = agent?.session
        const header = session?.header
        const fallback = header?.cwd ?? session?.cwd
        if (typeof fallback === 'string') cwd = fallback
      } catch {
        cwd = ''
      }
    }
    if (cwd === '') return ''
    const session = agent?.session
    if (session !== null && typeof session === 'object') {
      const cached = projectContextBySession.get(session)
      if (cached !== undefined && cached.cwd === cwd) return cached.text
      const text = buildProjectContext(cwd)
      projectContextBySession.set(session, { cwd, text })
      return text
    }
    const now = Date.now()
    const cached = projectContextByCwd.get(cwd)
    if (cached !== undefined && now - cached.at < 60_000) return cached.text
    const text = buildProjectContext(cwd)
    projectContextByCwd.set(cwd, { at: now, text })
    return text
  }

  const stateOfAgent = (agent) => {
    const state = projection.stateOf(agent.session)
    // 命令执行中先按目标开关生效，避免等待确认期间仍按旧开关拦截。
    return state.running !== null ? { ...state, active: state.running.wantedActive } : state
  }

  // 每一步开始前，把本轮剩余时间作为一条提示消息交给模型，让它自己留意还剩多少。
  if (typeof ctx.on === 'function') {
    ctx.on('agent/pre-step', async ({ agent }, next) => {
      const decision = await next()
      try {
        if (decision?.kind === 'reject' || agent === undefined) return decision
        const state = projection.stateOf(agent.session)
        if (!state.active || !isAnalysisPhase(state)) return decision
        const timer = timerFor(state, Date.now())
        if (timer === null) return decision
        const messages = Array.isArray(decision.messages) ? decision.messages : []
        return { ...decision, messages: [...messages, makeTimerNotice(timer)] }
      } catch {
        return decision
      }
    }, { prepend: true })
  }

  ctx.systemPrompt.section({
    name: SECTION_NAME,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 10,
    retirement: '需求对齐模式已关闭。之前的需求对齐模式要求不再适用。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      try {
        return stateOfAgent(context.agent).active ? POLICY_TEXT : ''
      } catch {
        return ''
      }
    },
  })

  // 「画图说明」是独立开关：开不开需求对齐模式都能用。
  ctx.systemPrompt.section({
    name: VISUAL_AID_SECTION,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 8,
    retirement: '「画图说明」已关闭。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      try {
        return stateOfAgent(context.agent).visualAid ? VISUAL_AID_POLICY_TEXT : ''
      } catch {
        return ''
      }
    },
  })

  // 「边做边汇报」按需开：用户在设置页打开后才注入。
  ctx.systemPrompt.section({
    name: PROGRESS_SECTION,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 5,
    retirement: '边做边汇报已关闭。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      return configRef.value.progressReportEnabled === true ? PROGRESS_POLICY_TEXT : ''
    },
  })

  ctx.systemPrompt.section({
    name: PROJECT_CONTEXT_SECTION,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 12,
    retirement: '需求对齐模式已关闭，工作区项目资料不再自动注入。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      try {
        if (!stateOfAgent(context.agent).active) return ''
        return projectContextFor(context.agent)
      } catch {
        return ''
      }
    },
  })

  // 硬门禁：
  // 1) 需求对齐模式：调研分析阶段到时间上限后拦住所有工具调用；用户叫停/问进展时不让调工具；
  //   不再按工具类型限制、也不再限制调用次数。
  // 2) 开了「边做边汇报」时，连续多步只调工具不汇报进度，拦住一次，要求先用一句话报进度再继续。
  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => toolCtx.tools.guard((execution) => {
      if (execution?.agent === undefined) return undefined
      try {
        return guardReason(stateOfAgent(execution.agent), {
          now: Date.now(),
          progressReportEnabled: configRef.value.progressReportEnabled === true,
        })
      } catch {
        return undefined
      }
    }))
  })

  ctx.inject(['commands'], (commandCtx) => {
    const commandDefinitions = [
      {
        definitionId: 'dsh-plugin-align-first',
        name: COMMAND_NAME,
        description: '开关需求对齐模式、设置时间上限、开关画图说明；后面直接写需求则开启并发送',
      },
    ]
    for (const command of commandDefinitions) {
      commandCtx.commands.register({
        definitionId: command.definitionId,
        name: command.name,
        description: command.description,
        input: { hint: '[on|off|limit 秒数|visual on|off|需求]', attachments: true },
        handler: ({ agent, rawInput, attachments }) => {
          const parsed = parseCommandInput(rawInput)
          if (parsed.kind === 'on') {
            return {
              kind: 'success',
              text: '需求对齐模式已开启。',
            }
          }
          if (parsed.kind === 'off') {
            return { kind: 'success', text: '需求对齐模式已关闭。' }
          }
          if (parsed.kind === 'limit') {
            return {
              kind: 'success',
              text: `时间上限已设为 ${formatDuration(parsed.seconds)}。`,
            }
          }
          if (parsed.kind === 'limit-invalid') {
            return {
              kind: 'error',
              text: '请填 10～600 秒，例如 /expert limit 120 或 /expert 2分钟。',
            }
          }
          if (parsed.kind === 'visual-on') {
            return { kind: 'success', text: '画图说明已开启。' }
          }
          if (parsed.kind === 'visual-off') {
            return { kind: 'success', text: '画图说明已关闭。' }
          }
          if (typeof agent?.steer !== 'function') {
            return { kind: 'error', text: `当前会话不能直接发送消息，请先用 /${command.name} 开启需求对齐模式，再发送需求。` }
          }
          agent.steer(makeUserMessage(rawInput, attachments))
          return { kind: 'success', text: '需求对齐模式已开启，已把你的需求交给 AI。' }
        },
      })
    }
  })

  ctx.effect(() => {
    const mount = (scoped) => {
      const webServer = readService(scoped, 'webServer')
      if (webServer === undefined || typeof webServer.register !== 'function') return undefined
      const routes = [makeConfigRoute(ctx, scoped, configRef)]
      const disposers = routes.map((route) => webServer.register(route))
      return () => {
        for (const dispose of disposers) {
          try {
            dispose?.()
          } catch {}
        }
      }
    }
    if (typeof ctx.inject === 'function') {
      return ctx.inject(['webServer'], (scoped) => mount(scoped))
    }
    try {
      return mount(ctx)
    } catch {
      return undefined
    }
  }, 'dsh-plugin-align-first: config page route')
}

export const __test = {
  isPureConfirmation,
  classifyUserMessage,
  buildProjectContext,
  progressGateReason,
  normalizeConfig,
  publicConfig,
  validConfigRequest,
  validateState,
  validateView,
  createExpertProjection,
  guardReason,
  parseCommandInput,
  parseTimeLimitToken,
  normalizeTimeLimit,
  isValidTimeLimit,
  formatDuration,
  isAnalysisPhase,
  timerFor,
  buildTimerNotice,
  makeTimerNotice,
  makeUserMessage,
  initialProgress,
  POLICY_TEXT,
  PROGRESS_POLICY_TEXT,
  VISUAL_AID_POLICY_TEXT,
  STOP_GATE_TEXT,
  STATUS_GATE_TEXT,
  TIME_UP_GATE_TEXT,
  TIME_UP_QUERY_GATE_TEXT,
  QUERY_MARK,
  PROGRESS_GATE_TEXT,
  PROGRESS_DENIAL_MARK,
  SILENT_STEPS_BEFORE_NUDGE,
  MAX_PROGRESS_NUDGES_PER_TURN,
  DEFAULT_TIME_LIMIT_SECONDS,
  MIN_TIME_LIMIT_SECONDS,
  MAX_TIME_LIMIT_SECONDS,
}
