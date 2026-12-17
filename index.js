/**
 * dsh-plugin-expert-mode — host half.
 *
 * 专家模式是会话级开关：状态折叠自本会话的 /expert 命令事件，
 * 不新增事件类型；开启时往系统提示里加一段要求，关闭时整段撤掉。不改工具权限、不限制计划模式。
 * 复述确认门禁分三档：strict（全部拦）/ readonly（默认，只读工具按预算放行）/ off（不拦）。
 *
 * 配置项：
 * - showInputButton：输入框里是否显示「专家」按钮；
 * - defaultOnNewSession：新对话是否一律默认开启专家模式（默认关闭）；
 * - defaultOnWorkspaces：只在新对话默认不打开时生效的默认开启工作区名单，
 *   按会话的工作区路径（忽略大小写、斜杠和末尾分隔符）匹配，只影响新对话；
 * - restatementGate：复述确认门禁档位（strict / readonly / off）；
 * - readonlyMaxCalls / readonlyMaxSeconds：改需求前只读放行的次数和秒数预算；
 * - queryMaxCalls / queryMaxSeconds：纯查询的只读次数和秒数预算；
 * - deepResearch / deepResearchMaxCalls / deepResearchMaxSeconds：深度调研开关与预算。
 * 设置页按场景分卡片（0.7.1），每张卡标题下方有彩色高亮的缩小版说明卡（0.7.4）。
 * 输入框下方的进度改为短摘要小条，悬停或键盘聚焦弹出完整进度气泡（0.7.5）。
 * /expert 后面跟需求时开启专家模式并把需求文字作为本轮用户消息交给 AI（0.7.2）。
 */

import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'

export const name = 'dsh-plugin-expert-mode'
export const inject = ['systemPrompt', 'sessionProjections']

const PROJECTION_KEY = 'expert'
const SECTION_NAME = 'expert:policy'
const COMMAND_NAME = 'expert'
const CONFIG_PATH = '/api/dsh-plugin-expert-mode/config'
const WORKSPACES_PATH = '/api/dsh-plugin-expert-mode/workspaces'
const WRITE_HEADER = 'x-dsh-plugin-expert-mode'
const MAX_BODY_BYTES = 16 * 1024
const WORKSPACE_LIST_MAX_ITEMS = 200
const WORKSPACE_PATH_MAX_CHARS = 4096

const QUERY_MARK = '【专家模式·查询】'
const GATE_MODES = ['strict', 'readonly', 'off']
const DEFAULT_GATE_MODE = 'readonly'
const DEFAULT_READONLY_MAX_CALLS = 4
const DEFAULT_READONLY_MAX_SECONDS = 20
const DEFAULT_QUERY_MAX_CALLS = 15
const DEFAULT_QUERY_MAX_SECONDS = 120
const DEFAULT_DEEP_MAX_CALLS = 30
const DEFAULT_DEEP_MAX_SECONDS = 300
const DEFAULT_DEEP_RESEARCH = false
const MAX_READONLY_CALLS = 50
const MIN_READONLY_SECONDS = 5
const MAX_READONLY_SECONDS = 600
const PROJECT_CONTEXT_SECTION = 'expert:project'
const PROJECT_FILES = ['AGENTS.md', 'CONTEXT.md', 'README.md']
const PROJECT_FILE_MAX_CHARS = 6000
const PROJECT_CONTEXT_MAX_CHARS = 14000
const PROJECT_DIR_MAX_ENTRIES = 60
const PROJECT_FILE_MAX_BYTES = 256 * 1024
const DEEP_RESEARCH_CUE = /(深度调研|充分调研|全面调研|仔细调研|深入调研|深入研究|先调研|调研一下|调研下|做(个|一次)?调研|研究一下|研究下|research|investigate|deep\s*dive|look\s+into)/i

const PLUGIN_VERSION = (() => {
  try {
    const parsed = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
    return typeof parsed?.version === 'string' && parsed.version !== '' ? parsed.version : 'unknown'
  } catch {
    return 'unknown'
  }
})()

const POLICY_TEXT = `专家模式已开启（会话级；在用户执行 /expert off 之前一直有效）。它只改变你做事和作答的方式，不扩大你可用工具的范围、也不改审批规则；只是在复述确认前会按门禁档位拦住改文件和执行命令。

在本模式下，一律遵守这九条：
1. 收到任何新需求、需求变更或补充后，先别动手改，也先别调用写类工具或执行命令。系统已经自动读取当前工作区的 AGENTS.md、CONTEXT.md、README.md 和根目录列表并附在本段后面，直接参考即可，不要重复打开这些文件；只有确实还缺别的材料时，才在预算内用只读工具（读文件、列目录、搜索、看图）快速补看相关文件，再往下走。只读查看有次数和时间上限（改需求默认最多 4 次、20 秒；纯查询 15 次、120 秒；开启深度调研且你明确要求调研时 30 次、300 秒），够用即可，不要长时间调研；额度用完会立刻被拦住——要马上停下，不要换别的工具重试。看完后用你自己的话做一次整体需求复述——把用户的目标、要解决的问题、具体要求、限制和验收标准完整说清楚（连同前文已确认的背景，不能只复述这次改的一小句）；如果复述里用了用户可能听不懂的专业术语，要加一个「术语说明」要点，用尽可能简短的分点逐条解释每个术语的含义；复述完就停下，等用户确认。没经过确认不能改文件、执行命令、创建或删除任何东西。
2. 只有用户本轮消息本身是且仅是明确确认（例如只回复“确定”“确认”“好”“可以”“继续”“好的，开始吧”“就按你刚才说的做”这类，且没有任何新增、修改或补充），才可以直接执行上一轮已经复述并等待确认的方案。除此以外，任何新需求、修改或补充——包括“改为……”“挪到……”“优化一下”“顺便……”“直接改吧”“马上做”——都必须先整体复述并等确认，不得先动手。拿不准是提问还是改动时，按改动处理，先复述。
3. 用户只是提问或查项目现状（不是要你改东西）时，不用先复述：可以先用只读工具查文件，再直接回答；这一轮仍然不允许改文件或执行命令。如果系统提示还在要求你先复述而用户其实只是提问，就在回复第一行写「${QUERY_MARK}」，然后只读查完直接回答。
4. 如果用户表达不清，就给他 8~12 个这个领域专家会用的专业词，用专业语言重写他的需求；回答始终要有结构、简洁明了、易读易懂。
5. 不要最小改动，不要打补丁式的方案：先判断问题的本质和根因，再给出结构上合理、能真正解决问题的方案。
6. 让任务更深，而不是更大：主动挖掘用户可能想要但没说的需求，并告诉他怎么做决定、从哪里拿信息、怎么检查结果；主动说出顶级专家会做但用户没问的事——该看的一手材料、具体方法，以及能证明结果正确的客观证据。
7. 所有结论都要有实证：给用户可以检验的证据（数据、来源、命令输出、文件、可复现的步骤等），不能只说“已完成”。
8. 「边做边汇报」是全局要求，不开专家模式也一样生效，这里同样遵守（具体做法见全局进度汇报那一节）。
9. 执行过程中如果收到用户的新消息（不是纯确认）：先停下当前推进，按新消息的意思处理——是叫停（如“停”“先别动”“等一下”），就只回一句话说明已经停下、等用户指示，不再调用工具；是改需求或补需求，就把之前已确认的内容和这次变更合并成更新后的整体需求，重新完整复述并停下等确认，并写清哪些已做的保留、哪些作废；是问进展，就先一句话报当前进度，再等用户指示，不要调用工具。这种时候工具会被拦住，不要换别的工具重试。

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

const READONLY_TOOL_NAMES = new Set([
  // 本机 OPS 工具
  'ops_inspect_local_file', 'ops_glob', 'ops_grep', 'read_image', 'ops_stat', 'ops_list', 'ops_ls', 'ops_cat',
  // 常见只读文件工具（兼容不同通道/宿主）
  'read', 'read_file', 'readfile', 'cat', 'view', 'view_image',
  'glob', 'grep', 'ls', 'list_dir', 'list_directory', 'list_files', 'listfiles', 'find',
])
// DSH 的工具定义目前没有只读元数据，这里用保守的名字/动词判断：
// 名字里出现写类动词一律不算只读；没有明确的只读动词也不算只读。
// 如果未来的工具定义带只读标记（readOnlyHint / readOnly / annotations.readOnlyHint），优先认标记。
const READONLY_VERB_TOKENS = new Set([
  'read', 'get', 'list', 'ls', 'search', 'query', 'inspect', 'view', 'show', 'describe', 'stat', 'diff',
  'glob', 'grep', 'find', 'cat', 'head', 'tail', 'count', 'lookup', 'fetch', 'status', 'check', 'scan',
  'peek', 'look', 'info', 'help', 'screenshot', 'ocr', 'memory', 'events', 'parse', 'discover', 'who',
  'where', 'which', 'enumerate', 'exists',
])
const MUTATION_TOOL_TOKENS = new Set([
  'write', 'edit', 'create', 'add', 'delete', 'del', 'remove', 'rm', 'update', 'set', 'put', 'post', 'patch',
  'move', 'mv', 'rename', 'copy', 'cp', 'save', 'install', 'uninstall', 'restart', 'kill', 'stop', 'start',
  'run', 'exec', 'execute', 'apply', 'commit', 'push', 'publish', 'send', 'upload', 'download', 'import',
  'export', 'make', 'build', 'generate', 'sync', 'modify', 'change', 'insert', 'replace', 'clear', 'reset',
  'merge', 'deploy', 'notify', 'ask', 'open', 'close', 'click', 'type', 'drag', 'scroll', 'tap', 'resize',
  'toggle', 'enable', 'disable', 'approve', 'submit', 'register', 'unregister', 'cancel', 'abort', 'wait',
  'hold', 'schedule', 'assign', 'mark', 'select', 'choose', 'fill', 'navigate', 'launch', 'boot', 'shutdown',
  'reload', 'refresh', 'finish', 'complete', 'archive', 'unarchive', 'shell', 'terminal', 'chmod', 'chown',
  'touch', 'mkdir', 'rmdir', 'mount', 'unmount', 'reboot', 'call', 'invoke', 'trigger', 'spawn', 'fork',
])
const INTERRUPT_KINDS = ['none', 'stop', 'status', 'change']

function toolTokens(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token !== '')
}

function isReadonlyToolName(name, definition) {
  if (definition !== null && typeof definition === 'object') {
    const hints = [
      definition.readOnlyHint,
      definition.readonly,
      definition.annotations?.readOnlyHint,
      definition.annotations?.readOnly,
    ]
    if (hints.some((hint) => hint === false)) return false
    if (hints.some((hint) => hint === true)) return true
  }
  if (typeof name !== 'string') return false
  const lower = name.trim().toLowerCase()
  if (lower === '') return false
  if (READONLY_TOOL_NAMES.has(lower)) return true
  const tokens = toolTokens(lower)
  if (tokens.length === 0) return false
  if (tokens.some((token) => MUTATION_TOOL_TOKENS.has(token))) return false
  const tail = tokens[tokens.length - 1]
  if (READONLY_TOOL_NAMES.has(tail)) return true
  return tokens.some((token) => READONLY_VERB_TOKENS.has(token))
}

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

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const RESTATE_GATE_TEXT = '专家模式：本轮用户消息包含新需求、修改或补充，还没经过整体需求复述和用户确认。现在不能调用任何工具。请先用文字完整复述用户的目标、要求、限制和验收标准，复述完就停下等用户确认。'
const READONLY_WRITE_GATE_TEXT = '专家模式：本轮用户消息包含新需求、修改或补充，还没经过整体需求复述和用户确认。现在只能做只读查看（读文件、列目录、搜索、看图），不能改文件或执行命令。先只读看完项目约定和现状，再用文字完整复述用户的目标、要求、限制和验收标准，复述完就停下等用户确认。'
const INTERRUPT_GATE_TEXT = '专家模式：用户在你执行任务的过程中发来了改动或补充，还没重新确认。现在不能改文件或执行命令。先停下当前推进，把之前已确认的内容和这次变更合并成更新后的整体需求，重新完整复述并停下等用户确认，并写清哪些已做的保留、哪些作废；复述完之前只允许在预算内做必要的只读查看。不要换别的工具重试。'
const STRICT_INTERRUPT_GATE_TEXT = '专家模式：用户在你执行任务的过程中发来了改动或补充，还没重新确认。现在不能调用任何工具。先停下当前推进，把之前已确认的内容和这次变更合并成更新后的整体需求，重新完整复述并停下等用户确认，并写清哪些已做的保留、哪些作废。不要换别的工具重试。'
const STOP_GATE_TEXT = '专家模式：用户已经叫停，现在不能调用任何工具。只用一句话说明已经停下来、等用户指示。'
const STATUS_GATE_TEXT = '专家模式：用户在问进展，现在不能调用任何工具。先用一句话报当前进度，再等用户指示。'
const QUERY_GATE_TEXT = '专家模式：用户这一轮只是提问或查项目现状，只能做只读查看（读文件、列目录、搜索、看图），不能改文件或执行命令。查完直接回答。'
const PROGRESS_DENIAL_MARK = '【专家模式·进度提醒】'
const SILENT_STEPS_BEFORE_NUDGE = 3
const MAX_PROGRESS_NUDGES_PER_TURN = 2
const PROGRESS_TEXT_LIMIT = 120
const PROGRESS_GATE_TEXT = `${PROGRESS_DENIAL_MARK}你已经连续 ${SILENT_STEPS_BEFORE_NUDGE} 步只调用工具、没跟用户说进度，这次调用先被拦住了。请在这一轮里先用一句纯文本告诉用户“做到哪了、发现了什么、下一步做什么”，然后紧接着重新发起刚才想调用的工具继续干，不用等用户回复。`
const PROGRESS_POLICY_TEXT = `边做边汇报（全局要求：任何会话、任何仓库都生效，专家模式开没开都一样）：
干活过程中要按阶段向用户汇报，不要闷头苦干：开始动手、完成一个重要步骤或一批工具操作、有了阶段性发现、遇到失败需要重试、临时调整方向，或者要等用户/外部结果时，先用一句纯文本说清楚“做到哪了、发现了什么、下一步做什么”，再继续；不必每次工具调用都汇报，但也不能连续多步一句话不说。汇报就是普通的回复文字，不要为了汇报额外调用工具，也不要刷屏。
如果连续 ${SILENT_STEPS_BEFORE_NUDGE} 步只调用工具、不跟用户说进度，下一次工具调用会先被拦住，要求先报一句再继续。

 不要在回复里重复这些规则本身。`

function readonlyBudgetExhaustedText(config, queryOnly, limits) {
  const effective = limits ?? budgetForLimits(config, queryOnly)
  const text = `最多 ${effective.calls} 次、${effective.seconds} 秒`
  if (queryOnly) {
    return `专家模式：这一轮只读查看的额度已用完（${text}）。请立刻停止调用工具，不要换别的工具重试；基于已经看到的内容直接回答。要再读文件或动手改，先完整复述需求并等用户确认。`
  }
  return `专家模式：只读查看的额度已用完（${text}），现在不能继续调用工具。请立刻停止调用工具，不要换别的工具重试；先用文字完整复述用户的目标、要求、限制和验收标准，复述完就停下等用户确认。`
}

function budgetForLimits(config, queryOnly, deepResearch = false) {
  if (queryOnly) {
    return { kind: 'query', calls: config.queryMaxCalls ?? DEFAULT_QUERY_MAX_CALLS, seconds: config.queryMaxSeconds ?? DEFAULT_QUERY_MAX_SECONDS }
  }
  if (deepResearch) {
    return { kind: 'deep', calls: config.deepResearchMaxCalls ?? DEFAULT_DEEP_MAX_CALLS, seconds: config.deepResearchMaxSeconds ?? DEFAULT_DEEP_MAX_SECONDS }
  }
  return { kind: 'readonly', calls: config.readonlyMaxCalls ?? DEFAULT_READONLY_MAX_CALLS, seconds: config.readonlyMaxSeconds ?? DEFAULT_READONLY_MAX_SECONDS }
}

/**
 * 当前会话状态下是否处于只读预算场景；不处于预算场景返回 null。
 * - 纯查询：始终允许只读，按查询预算；
 * - 改需求且门禁档位是 readonly：按改需求预算；若开了深度调研且本轮用户明确要求调研，放宽到深度调研预算；
 * - 其它（门禁 off/strict、叫停、问进展）不走只读预算。
 */
function budgetFor(state, config) {
  if (!state?.active) return null
  const interruptKind = state.interruptKind ?? 'none'
  if (interruptKind === 'stop' || interruptKind === 'status') return null
  if (state.queryOnly) return budgetForLimits(config, true, false)
  const gateMode = config.restatementGate ?? DEFAULT_GATE_MODE
  if (state.pendingRestatement && gateMode === 'readonly') {
    const deep = config.deepResearch === true && state.researchRequested === true
    return budgetForLimits(config, false, deep)
  }
  return null
}

function progressGateReason(state, nudges) {
  const progress = state.progress
  if (!state.hasHuman || progress.turn === null) return undefined
  const counted = typeof nudges === 'number' ? nudges : progress.nudges
  if (progress.stepText || counted >= MAX_PROGRESS_NUDGES_PER_TURN) return undefined
  if (progress.silentSteps < SILENT_STEPS_BEFORE_NUDGE) return undefined
  return PROGRESS_GATE_TEXT
}

const DEFAULT_GATE_CONFIG = {
  restatementGate: DEFAULT_GATE_MODE,
  readonlyMaxCalls: DEFAULT_READONLY_MAX_CALLS,
  readonlyMaxSeconds: DEFAULT_READONLY_MAX_SECONDS,
}

function guardReason(state, options = {}) {
  const config = options.config ?? DEFAULT_GATE_CONFIG
  const readonly = isReadonlyToolName(options.toolName, options.definition)
  const nudges = typeof options.nudges === 'number' ? options.nudges : state.progress.nudges
  const gateMode = config.restatementGate ?? DEFAULT_GATE_MODE
  if (state.active) {
    const interruptKind = state.interruptKind ?? 'none'
    if (interruptKind === 'stop') return STOP_GATE_TEXT
    if (interruptKind === 'status') return STATUS_GATE_TEXT
    if (state.queryOnly) {
      if (!readonly) return QUERY_GATE_TEXT
      if (options.budget === 'exceeded') return readonlyBudgetExhaustedText(config, true, budgetForLimits(config, true, false))
      return undefined
    }
    if (state.pendingRestatement && gateMode !== 'off') {
      if (gateMode === 'readonly' && readonly) {
        if (options.budget === 'exceeded') return readonlyBudgetExhaustedText(config, false, budgetFor(state, config))
        return undefined
      }
      if (interruptKind === 'change') {
        return gateMode === 'strict' ? STRICT_INTERRUPT_GATE_TEXT : INTERRUPT_GATE_TEXT
      }
      return gateMode === 'strict' ? RESTATE_GATE_TEXT : READONLY_WRITE_GATE_TEXT
    }
  }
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
  const interruptKind = INTERRUPT_KINDS.includes(value.interruptKind) ? value.interruptKind : 'none'
  const gateId = typeof value.gateId === 'number' && Number.isFinite(value.gateId) && value.gateId >= 0 ? value.gateId : 0
  if (typeof value.queryOnly !== 'boolean') {
    throw new TypeError('expert projection: state must contain a boolean queryOnly field')
  }
  const researchRequested = value.researchRequested === true
  const budgetUsed = typeof value.budgetUsed === 'number' && Number.isInteger(value.budgetUsed) && value.budgetUsed >= 0 ? value.budgetUsed : 0
  const budgetStartedAt = typeof value.budgetStartedAt === 'number' && Number.isFinite(value.budgetStartedAt) && value.budgetStartedAt > 0 ? value.budgetStartedAt : null
  return {
    active: value.active,
    pendingRestatement: value.pendingRestatement,
    restated: value.restated === true,
    running: running === null ? null : { commandId: running.commandId, wanted: running.wanted },
    hasHuman: value.hasHuman,
    interrupted: value.interrupted,
    interruptKind,
    queryOnly: value.queryOnly,
    gateId,
    researchRequested,
    budgetUsed,
    budgetStartedAt,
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
  let budget = null
  if (isRecord(value.budget)) {
    const kind = value.budget.kind
    const used = value.budget.used
    const maxCalls = value.budget.maxCalls
    const startedAt = value.budget.startedAt
    const maxSeconds = value.budget.maxSeconds
    if (
      ['readonly', 'query', 'deep'].includes(kind)
      && typeof used === 'number' && Number.isInteger(used) && used >= 0
      && typeof maxCalls === 'number' && Number.isInteger(maxCalls) && maxCalls >= 1
      && (startedAt === null || (typeof startedAt === 'number' && Number.isFinite(startedAt) && startedAt > 0))
      && typeof maxSeconds === 'number' && Number.isInteger(maxSeconds) && maxSeconds >= 1
    ) {
      budget = { kind, used, maxCalls, startedAt, maxSeconds }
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
    budget,
  }
}

function wantedFromArgs(args) {
  const arg = typeof args === 'string' ? args.trim().toLowerCase() : ''
  return arg !== 'off'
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

function stripWrappingQuotes(value) {
  let text = typeof value === 'string' ? value.trim() : ''
  if (text.length >= 2) {
    const first = text[0]
    const last = text[text.length - 1]
    if ((first === '"' && last === '"') || (first === "'" && last === "'")) text = text.slice(1, -1).trim()
  }
  return text
}

// 存给用户看的路径：去掉首尾空白和成对引号，去掉末尾分隔符（保留盘符根目录）。
function workspaceDisplayPath(value) {
  let text = stripWrappingQuotes(value)
  if (text === '') return ''
  if (text.length > 1 && /[\\/]$/.test(text) && !/^[a-zA-Z]:[\\/]$/.test(text)) text = text.replace(/[\\/]+$/, '')
  return text
}

// 比较用的规范化路径：统一斜杠方向、去掉重复和末尾斜杠、盘符小写；Windows 路径再整体小写。
function workspaceKey(value) {
  let text = stripWrappingQuotes(value).replace(/\\/g, '/')
  if (text === '') return ''
  const unc = text.startsWith('//')
  text = text.replace(/\/+/g, '/')
  if (unc) text = '/' + text
  if (text.length > 1 && text.endsWith('/') && !/^[a-zA-Z]:\/$/.test(text)) text = text.replace(/\/+$/, '')
  if (/^[a-zA-Z]:/.test(text)) text = text[0].toLowerCase() + text.slice(1)
  return /^[a-zA-Z]:\//.test(text) || text.startsWith('//') ? text.toLowerCase() : text
}

function normalizeWorkspaces(value) {
  if (!Array.isArray(value)) return []
  const result = []
  const seen = new Set()
  for (const item of value) {
    if (typeof item !== 'string') continue
    const display = workspaceDisplayPath(item)
    if (display === '' || display.includes('\0') || display.length > WORKSPACE_PATH_MAX_CHARS) continue
    const key = workspaceKey(display)
    if (key === '' || seen.has(key)) continue
    seen.add(key)
    result.push(display)
    if (result.length >= WORKSPACE_LIST_MAX_ITEMS) break
  }
  return result
}

function isWorkspaceDefaultOn(cwd, workspaces) {
  const key = workspaceKey(cwd)
  if (key === '') return false
  return normalizeWorkspaces(workspaces).some((item) => workspaceKey(item) === key)
}

function defaultOnForHeader(config, header) {
  if (config?.defaultOnNewSession === true) return true
  const cwd = typeof header?.cwd === 'string' ? header.cwd : (typeof header?.workingDirectory === 'string' ? header.workingDirectory : '')
  return isWorkspaceDefaultOn(cwd, config?.defaultOnWorkspaces)
}

function normalizeConfig(raw) {
  const base = isRecord(raw) ? raw : {}
  return {
    showInputButton: base.showInputButton !== false,
    defaultOnNewSession: base.defaultOnNewSession === true,
    defaultOnWorkspaces: normalizeWorkspaces(base.defaultOnWorkspaces),
    restatementGate: normalizeGateMode(base.restatementGate),
    readonlyMaxCalls: normalizeInteger(base.readonlyMaxCalls, DEFAULT_READONLY_MAX_CALLS, 1, MAX_READONLY_CALLS),
    readonlyMaxSeconds: normalizeInteger(base.readonlyMaxSeconds, DEFAULT_READONLY_MAX_SECONDS, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS),
    queryMaxCalls: normalizeInteger(base.queryMaxCalls, DEFAULT_QUERY_MAX_CALLS, 1, MAX_READONLY_CALLS),
    queryMaxSeconds: normalizeInteger(base.queryMaxSeconds, DEFAULT_QUERY_MAX_SECONDS, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS),
    deepResearch: base.deepResearch === true,
    deepResearchMaxCalls: normalizeInteger(base.deepResearchMaxCalls, DEFAULT_DEEP_MAX_CALLS, 1, MAX_READONLY_CALLS),
    deepResearchMaxSeconds: normalizeInteger(base.deepResearchMaxSeconds, DEFAULT_DEEP_MAX_SECONDS, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS),
  }
}

function publicConfig(config) {
  return {
    defaultOnNewSession: config.defaultOnNewSession === true,
    defaultOnWorkspaces: normalizeWorkspaces(config.defaultOnWorkspaces),
    showInputButton: config.showInputButton !== false,
    restatementGate: config.restatementGate,
    readonlyMaxCalls: config.readonlyMaxCalls,
    readonlyMaxSeconds: config.readonlyMaxSeconds,
    queryMaxCalls: config.queryMaxCalls,
    queryMaxSeconds: config.queryMaxSeconds,
    deepResearch: config.deepResearch === true,
    deepResearchMaxCalls: config.deepResearchMaxCalls,
    deepResearchMaxSeconds: config.deepResearchMaxSeconds,
    version: PLUGIN_VERSION,
  }
}

function normalizeGateMode(value) {
  return typeof value === 'string' && GATE_MODES.includes(value) ? value : DEFAULT_GATE_MODE
}

function normalizeInteger(value, fallback, min, max) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

function createExpertProjection(options = {}) {
  const liveConfig = () => options.configRef?.value ?? DEFAULT_GATE_CONFIG
  const budgetScene = (state) => budgetFor(state, liveConfig())
  return {
    key: PROJECTION_KEY,
    stateVersion: 4,
    stateSchema: { parse: validateState },
    init: (header) => ({
      active: defaultOnForHeader(liveConfig(), header),
      pendingRestatement: false,
      restated: false,
      running: null,
      hasHuman: false,
      interrupted: false,
      interruptKind: 'none',
      queryOnly: false,
      gateId: 0,
      researchRequested: false,
      budgetUsed: 0,
      budgetStartedAt: null,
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
          queryOnly = true
        } else {
          pendingRestatement = true
          interruptKind = busy ? 'change' : 'none'
          interrupted = busy
        }
        return {
          ...state,
          hasHuman: true,
          pendingRestatement,
          restated,
          interruptKind,
          queryOnly,
          interrupted,
          gateId: state.gateId + 1,
          researchRequested: (kind === 'change' || kind === 'question') && DEEP_RESEARCH_CUE.test(rawText),
          budgetUsed: 0,
          budgetStartedAt: null,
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
        let budgetUsed = state.budgetUsed ?? 0
        let budgetStartedAt = state.budgetStartedAt ?? null
        const limits = budgetScene(state)
        if (limits !== null && isReadonlyToolName(name) && budgetUsed < limits.calls) {
          budgetUsed += 1
          if (budgetStartedAt === null) budgetStartedAt = Date.now()
        }
        return {
          ...state,
          restated: false,
          budgetUsed,
          budgetStartedAt,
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
      view: (state) => {
        const limits = budgetScene(state)
        const budget = limits === null
          ? null
          : {
              kind: limits.kind,
              used: state.budgetUsed ?? 0,
              maxCalls: limits.calls,
              startedAt: state.budgetStartedAt ?? null,
              maxSeconds: limits.seconds,
            }
        return {
          active: state.active,
          pending: state.running !== null && state.running.wanted !== state.active,
          restating: state.active && state.pendingRestatement,
          interrupted: state.active && state.interrupted,
          busy: state.progress.turn !== null,
          queryOnly: state.active && state.queryOnly,
          step: state.progress.step,
          tools: state.progress.pendingTools.map((item) => item.name),
          progress: state.progress.lastText,
          budget,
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
  return `当前工作区（${dir}）的项目约定和介绍（专家模式自动读取，只读；已附在下方，复述需求时直接参考，不必重复读取这些文件）：\n\n${parts.join('\n\n')}`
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
    // 旧版本的时间段配置已经废弃，保存时顺手清掉。
    delete base.defaultOnPeriods
    const defaultOnNewSession = wanted.defaultOnNewSession === true
    // 默认打开时工作区名单不允许编辑，保留原有名单；默认不打开时才写入新名单。
    const defaultOnWorkspaces = defaultOnNewSession
      ? normalizeWorkspaces(base.defaultOnWorkspaces)
      : normalizeWorkspaces(wanted.defaultOnWorkspaces)
    nextConfig = {
      ...base,
      showInputButton: wanted.showInputButton,
      defaultOnNewSession,
      defaultOnWorkspaces,
      restatementGate: wanted.restatementGate,
      readonlyMaxCalls: wanted.readonlyMaxCalls,
      readonlyMaxSeconds: wanted.readonlyMaxSeconds,
      queryMaxCalls: wanted.queryMaxCalls,
      queryMaxSeconds: wanted.queryMaxSeconds,
      deepResearch: wanted.deepResearch,
      deepResearchMaxCalls: wanted.deepResearchMaxCalls,
      deepResearchMaxSeconds: wanted.deepResearchMaxSeconds,
    }
    return nextConfig
  })
  return normalizeConfig(nextConfig)
}

function validConfigRequest(body) {
  if (!isRecord(body)) return false
  if (typeof body.defaultOnNewSession !== 'boolean' || typeof body.showInputButton !== 'boolean') return false
  if (!Array.isArray(body.defaultOnWorkspaces) || body.defaultOnWorkspaces.length > WORKSPACE_LIST_MAX_ITEMS) return false
  if (!body.defaultOnWorkspaces.every((item) => typeof item === 'string' && item.trim() !== '' && !item.includes('\0') && item.length <= WORKSPACE_PATH_MAX_CHARS)) return false
  if (typeof body.restatementGate !== 'string' || !GATE_MODES.includes(body.restatementGate)) return false
  if (typeof body.deepResearch !== 'boolean') return false
  const validInteger = (value, min, max) => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
  if (!validInteger(body.readonlyMaxCalls, 1, MAX_READONLY_CALLS)) return false
  if (!validInteger(body.readonlyMaxSeconds, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS)) return false
  if (!validInteger(body.queryMaxCalls, 1, MAX_READONLY_CALLS)) return false
  if (!validInteger(body.queryMaxSeconds, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS)) return false
  if (!validInteger(body.deepResearchMaxCalls, 1, MAX_READONLY_CALLS)) return false
  if (!validInteger(body.deepResearchMaxSeconds, MIN_READONLY_SECONDS, MAX_READONLY_SECONDS)) return false
  return true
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
          defaultOnWorkspaces: body.defaultOnWorkspaces,
          showInputButton: body.showInputButton,
          restatementGate: normalizeGateMode(body.restatementGate),
          readonlyMaxCalls: body.readonlyMaxCalls,
          readonlyMaxSeconds: body.readonlyMaxSeconds,
          queryMaxCalls: body.queryMaxCalls,
          queryMaxSeconds: body.queryMaxSeconds,
          deepResearch: body.deepResearch,
          deepResearchMaxCalls: body.deepResearchMaxCalls,
          deepResearchMaxSeconds: body.deepResearchMaxSeconds,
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

// 只列出 DSH 工作区注册表里仍然存在的（没被删除的）工作区，名称沿用左栏的 title。
function listKnownWorkspaces(registry) {
  if (registry === undefined || registry === null || typeof registry.list !== 'function') return []
  let entities
  try {
    entities = registry.list()
  } catch {
    return []
  }
  if (!Array.isArray(entities)) return []
  const seen = new Set()
  const workspaces = []
  for (const workspace of entities) {
    if (!isRecord(workspace)) continue
    const rawPath = typeof workspace.path === 'string' ? workspace.path.trim() : ''
    if (rawPath === '') continue
    const key = workspaceKey(rawPath)
    if (key === '' || seen.has(key)) continue
    seen.add(key)
    const title = typeof workspace.title === 'string' ? workspace.title.trim() : ''
    const path = workspaceDisplayPath(rawPath)
    workspaces.push({ path, name: title || basename(path) || path })
  }
  return workspaces
}

function makeWorkspacesRoute(pluginCtx, scoped) {
  const fence = hostTrustFence(
    () => readService(scoped, 'connection') ?? readService(pluginCtx, 'connection'),
  )
  return {
    kind: 'prefix',
    path: WORKSPACES_PATH,
    handler: async (req, res) => {
      const rejection = fence(req)
      if (rejection !== undefined) {
        writeJson(res, rejection, { ok: false, error: { code: 'untrusted', message: 'request rejected by host trust fence' } })
        return
      }
      let path
      try {
        path = new URL(req.url ?? '/', 'http://dsh.internal').pathname.replace(/\/+$/, '')
      } catch {
        writeJson(res, 400, { ok: false, error: { code: 'bad-request', message: '请求地址无效。' } })
        return
      }
      if (path !== WORKSPACES_PATH && path !== '/workspaces' && path !== '') {
        writeJson(res, 404, { ok: false, error: { code: 'not-found', message: '找不到这个接口。' } })
        return
      }
      if (String(req.method ?? 'GET').toUpperCase() !== 'GET') {
        writeJson(res, 405, { ok: false, error: { code: 'method-not-allowed', message: '只支持读取工作区列表。' } })
        return
      }
      try {
        const registry = readService(pluginCtx, 'workspaceRegistry') ?? readService(scoped, 'workspaceRegistry')
        const workspaces = listKnownWorkspaces(registry)
        writeJson(res, 200, { ok: true, value: { workspaces } })
      } catch {
        writeJson(res, 200, { ok: true, value: { workspaces: [] } })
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

  const readonlyBudgets = new WeakMap()
  const fallbackBudgets = new Map()
  const budgetOf = (agent, gateId) => {
    const key = isRecord(agent.session) ? agent.session : agent
    const weak = key !== null && typeof key === 'object'
    const mapKey = weak ? key : String(agent.id ?? agent.session ?? 'unknown')
    const store = weak ? readonlyBudgets : fallbackBudgets
    let record = store.get(mapKey)
    if (record === undefined || record.gateId !== gateId) {
      record = { gateId, calls: 0, firstAt: null }
      store.set(mapKey, record)
    }
    return record
  }

  const expertStateOf = (agent) => {
    const state = projection.stateOf(agent.session)
    return {
      active: state.running !== null ? state.running.wanted : state.active,
      pendingRestatement: state.pendingRestatement,
      interrupted: state.interrupted,
      interruptKind: state.interruptKind,
      queryOnly: state.queryOnly,
      researchRequested: state.researchRequested === true,
      gateId: state.gateId,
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

  // 「边做边汇报」是全局要求：专家模式关着也照样生效，所以这一段不检查 active。
  ctx.systemPrompt.section({
    name: 'progress:policy',
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 5,
    retirement: '边做边汇报要求已随插件停用而撤下。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      return PROGRESS_POLICY_TEXT
    },
  })

  ctx.systemPrompt.section({
    name: PROJECT_CONTEXT_SECTION,
    order: ctx.systemPrompt.getSectionOrder('PLAN_POLICY') + 12,
    retirement: '专家模式已关闭，工作区项目资料不再自动注入。',
    text: (context) => {
      if (context?.agent === undefined) return ''
      try {
        if (!expertStateOf(context.agent).active) return ''
        return projectContextFor(context.agent)
      } catch {
        return ''
      }
    },
  })

  // 硬门禁：
  // 1) 专家模式开启时：新需求必须先整体复述、等来用户的纯确认，才允许调用工具；执行中被新消息打断时，提示先停手处理新消息；
  // 2) 连续多步只调工具不汇报进度时（不管专家模式开没开），拦住一次，要求先用一句话报进度再继续。
  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => toolCtx.tools.guard((execution) => {
      if (execution?.agent === undefined) return undefined
      try {
        const state = expertStateOf(execution.agent)
        const toolName = typeof execution.name === 'string' ? execution.name : execution.definition?.name
        const definition = execution.definition ?? execution
        const liveConfig = configRef.value
        const readonly = isReadonlyToolName(toolName, definition)
        const limits = budgetFor(state, liveConfig)
        const budgeted = state.active && readonly && limits !== null
        if (budgeted) {
          const record = budgetOf(execution.agent, state.gateId)
          const now = Date.now()
          const exceeded = record.calls >= limits.calls
            || (record.firstAt !== null && now - record.firstAt > limits.seconds * 1000)
          if (exceeded) {
            return guardReason(state, { config: liveConfig, toolName, definition, budget: 'exceeded' })
          }
          const reason = guardReason(state, { config: liveConfig, toolName, definition, budget: 'ok' })
          if (reason === undefined) {
            record.calls += 1
            if (record.firstAt === null) record.firstAt = now
          }
          return reason
        }
        return guardReason(state, { config: liveConfig, toolName, definition })
      } catch {
        return undefined
      }
    }))
  })

  ctx.inject(['commands'], (commandCtx) => {
    const commandDefinitions = [
      {
        definitionId: 'dsh-plugin-expert-mode',
        name: COMMAND_NAME,
        description: '开启或关闭专家模式（确认前可只读查看、先复述目标、挖掘需求、用专业词重写、往深处做、拿证据说话）',
      },
    ]
    for (const command of commandDefinitions) {
      commandCtx.commands.register({
        definitionId: command.definitionId,
        name: command.name,
        description: command.description,
        input: { hint: '[on|off|需求]', attachments: true },
        handler: ({ agent, rawInput, attachments }) => {
          const arg = typeof rawInput === 'string' ? rawInput.trim().toLowerCase() : ''
          if (arg === '' || arg === 'on') {
            return {
              kind: 'success',
              text: '专家模式已开启。新会话会自动读取当前工作区的 AGENTS.md、CONTEXT.md、README.md 和根目录列表；收到新需求或改动后，可以先在预算内只读补充查看，再整体复述并等你确认；确认前不能改文件或执行命令（改需求默认最多只读 4 次、20 秒，纯查询 15 次、120 秒，深度调研可在设置里开启并调预算）；只回复确认词才直接执行。只是提问或查现状时会直接只读查看并回答；你中途发消息可以叫停、改需求或问进展；之后会挖掘没说出口的需求、用专业语言重写、往深处做，并给可检验的证据。边做边汇报是全局要求，开不开专家模式都会照做。输入 /expert off 可关闭。',
            }
          }
          if (arg === 'off') {
            return { kind: 'success', text: '专家模式已关闭；边做边汇报仍全局生效。' }
          }
          if (typeof agent?.steer !== 'function') {
            return { kind: 'error', text: `当前会话不能直接发送消息，请先用 /${command.name} 开启专家模式，再发送需求。` }
          }
          agent.steer(makeUserMessage(rawInput, attachments))
          return { kind: 'success', text: '专家模式已开启，已把后面的文字作为新需求交给 AI。' }
        },
      })
    }
  })

  ctx.effect(() => {
    const mount = (scoped) => {
      const webServer = readService(scoped, 'webServer')
      if (webServer === undefined || typeof webServer.register !== 'function') return undefined
      const routes = [
        makeConfigRoute(ctx, scoped, configRef),
        makeWorkspacesRoute(ctx, scoped),
      ]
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
  }, 'dsh-plugin-expert-mode: config page route')
}

export const __test = {
  listKnownWorkspaces,
  isPureConfirmation,
  classifyUserMessage,
  isReadonlyToolName,
  buildProjectContext,
  budgetFor,
  budgetForLimits,
  normalizeConfig,
  publicConfig,
  validConfigRequest,
  normalizeWorkspaces,
  workspaceKey,
  isWorkspaceDefaultOn,
  defaultOnForHeader,
  validateState,
  validateView,
  createExpertProjection,
  guardReason,
  wantedFromArgs,
  makeUserMessage,
  initialProgress,
  POLICY_TEXT,
  PROGRESS_POLICY_TEXT,
  RESTATE_GATE_TEXT,
  READONLY_WRITE_GATE_TEXT,
  INTERRUPT_GATE_TEXT,
  STRICT_INTERRUPT_GATE_TEXT,
  STOP_GATE_TEXT,
  STATUS_GATE_TEXT,
  QUERY_GATE_TEXT,
  QUERY_MARK,
  PROGRESS_GATE_TEXT,
  PROGRESS_DENIAL_MARK,
  SILENT_STEPS_BEFORE_NUDGE,
  MAX_PROGRESS_NUDGES_PER_TURN,
}
