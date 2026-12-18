import test from 'node:test'
import assert from 'node:assert/strict'

import { __test } from '../index.js'

const {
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
  progressGateReason,
  SILENT_STEPS_BEFORE_NUDGE,
  DEFAULT_TIME_LIMIT_SECONDS,
  MIN_TIME_LIMIT_SECONDS,
  MAX_TIME_LIMIT_SECONDS,
} = __test

const NOW = 1_800_000_000_000

const commandRun = (commandId, args) => ({
  type: 'command/run',
  data: { commandId, name: 'expert', args, source: { kind: 'user' } },
})
const commandDone = (commandId, kind = 'success') => ({
  type: 'command/done',
  data: { commandId, kind, text: kind === 'success' ? 'ok' : 'boom' },
})
const humanMessage = (text) => ({
  type: 'user/message',
  data: { role: 'user', content: [{ type: 'text', text }], source: { kind: 'user' } },
})
const assistantMessage = (text) => ({
  type: 'assistant/message',
  data: { message: { role: 'assistant', content: [{ type: 'text', text }] } },
})
const toolCall = (callId, name) => ({ type: 'tool/call', data: { callId, name } })
const turnStart = (turn) => ({ type: 'turn/start', data: { turn } })
const turnEnd = () => ({ type: 'turn/end', data: {} })

const makeProjection = (options = {}) => {
  const clock = { now: NOW }
  const configRef = { value: normalizeConfig(options) }
  const projection = createExpertProjection({ configRef, now: () => clock.now })
  return { projection, clock, configRef }
}

const legacyProgress = {
  turn: null, step: 0, stepText: false, stepTool: false, stepNudged: false,
  silentSteps: 0, nudges: 0, hadOutput: false, pendingTools: [], lastTool: null, lastText: null,
}

test('配置有两个开关：新对话默认开启、边做边汇报（都默认关闭），旧配置字段丢弃', () => {
  const defaults = normalizeConfig({})
  assert.deepEqual(defaults, { defaultOnNewSession: false, progressReportEnabled: false })

  const config = normalizeConfig({
    defaultOnNewSession: true,
    progressReportEnabled: true,
    defaultOnWorkspaces: ['G:\\A'],
    showInputButton: false,
    restatementGate: 'strict',
    deepResearch: false,
    readonlyMaxCalls: 999,
    progressReport: 'off',
  })
  assert.deepEqual(config, { defaultOnNewSession: true, progressReportEnabled: true })
  const pub = publicConfig(config)
  assert.equal(pub.defaultOnNewSession, true)
  assert.equal(pub.progressReportEnabled, true)
  assert.equal(typeof pub.version, 'string')
  assert.equal('defaultOnWorkspaces' in pub, false)
  assert.equal('progressReport' in pub, false)

  assert.equal(validConfigRequest({ defaultOnNewSession: true }), true)
  assert.equal(validConfigRequest({ defaultOnNewSession: true, progressReportEnabled: false }), true)
  assert.equal(validConfigRequest({ defaultOnNewSession: true, progressReportEnabled: 'yes' }), false)
  assert.equal(validConfigRequest({ defaultOnNewSession: true, defaultOnWorkspaces: ['G:\\A'] }), true)
  assert.equal(validConfigRequest({ defaultOnNewSession: 'yes' }), false)
  assert.equal(validConfigRequest({}), false)
  assert.equal(validConfigRequest(null), false)
})

test('新对话默认开关只认 defaultOnNewSession，不按工作区判断', () => {
  const off = createExpertProjection({ configRef: { value: normalizeConfig({}) }, now: () => NOW })
  assert.equal(off.init().active, false)
  assert.equal(off.init().timeLimitSeconds, DEFAULT_TIME_LIMIT_SECONDS)
  assert.equal(off.init().visualAid, false)
  assert.equal(DEFAULT_TIME_LIMIT_SECONDS, 120)

  const on = createExpertProjection({
    configRef: { value: normalizeConfig({ defaultOnNewSession: true }) },
    now: () => NOW,
  })
  assert.equal(on.init().active, true)
  assert.equal(off.wire.view(off.init()).active, false)
  assert.equal(on.wire.view(on.init()).visualAid, false)
})

test('/expert 参数解析：开关、时间上限（10~600 秒）、画图说明、其它文字当需求', () => {
  assert.deepEqual(parseCommandInput(''), { kind: 'on' })
  assert.deepEqual(parseCommandInput('on'), { kind: 'on' })
  assert.deepEqual(parseCommandInput('off'), { kind: 'off' })
  assert.deepEqual(parseCommandInput('关闭'), { kind: 'off' })
  assert.deepEqual(parseCommandInput('limit 90'), { kind: 'limit', seconds: 90 })
  assert.deepEqual(parseCommandInput('limit 2分钟'), { kind: 'limit', seconds: 120 })
  assert.deepEqual(parseCommandInput('上限 10秒'), { kind: 'limit', seconds: 10 })
  assert.deepEqual(parseCommandInput('600'), { kind: 'limit', seconds: 600 })
  assert.deepEqual(parseCommandInput('1.5分钟'), { kind: 'limit', seconds: 90 })
  assert.deepEqual(parseCommandInput('limit 9'), { kind: 'limit-invalid', raw: '9' })
  assert.deepEqual(parseCommandInput('limit 601'), { kind: 'limit-invalid', raw: '601' })
  assert.deepEqual(parseCommandInput('1000'), { kind: 'limit-invalid', raw: '1000' })
  assert.deepEqual(parseCommandInput('limit'), { kind: 'limit-invalid', raw: '' })
  assert.deepEqual(parseCommandInput('visual on'), { kind: 'visual-on' })
  assert.deepEqual(parseCommandInput('visual off'), { kind: 'visual-off' })
  assert.deepEqual(parseCommandInput('画图 关'), { kind: 'visual-off' })
  assert.deepEqual(parseCommandInput('画图'), { kind: 'visual-on' })
  assert.deepEqual(parseCommandInput('把按钮改成绿色'), { kind: 'request', text: '把按钮改成绿色' })
  assert.deepEqual(parseCommandInput('2026 年计划'), { kind: 'request', text: '2026 年计划' })

  assert.equal(parseTimeLimitToken('10秒').seconds, 10)
  assert.equal(parseTimeLimitToken('10m').seconds, 600)
  assert.equal(parseTimeLimitToken('5秒').invalid, true)
  assert.equal(parseTimeLimitToken('11分钟').invalid, true)
  assert.equal(parseTimeLimitToken('abc'), null)

  assert.equal(isValidTimeLimit(10), true)
  assert.equal(isValidTimeLimit(600), true)
  assert.equal(isValidTimeLimit(9), false)
  assert.equal(isValidTimeLimit(601), false)
  assert.equal(isValidTimeLimit(90.5), false)
  assert.equal(isValidTimeLimit(NaN), false)
  assert.equal(normalizeTimeLimit(3), MIN_TIME_LIMIT_SECONDS)
  assert.equal(normalizeTimeLimit(9999), MAX_TIME_LIMIT_SECONDS)
  assert.equal(normalizeTimeLimit(undefined), DEFAULT_TIME_LIMIT_SECONDS)
  assert.equal(formatDuration(45), '45 秒')
  assert.equal(formatDuration(120), '2 分钟')
  assert.equal(formatDuration(90), '1 分 30 秒')
})

test('开关、时间上限、画图说明通过 /expert 命令折叠：互不误改，上限不重置本轮起点', () => {
  const { projection, clock } = makeProjection()
  let state = projection.init()
  assert.equal(state.active, false)
  assert.equal(state.timeLimitSeconds, 120)
  assert.equal(state.visualAid, false)

  state = projection.apply(state, commandRun('c1', ''))
  assert.equal(projection.wire.view(state).pending, true)
  state = projection.apply(state, commandDone('c1'))
  assert.equal(state.active, true)
  assert.equal(state.running, null)

  clock.now = NOW + 5000
  state = projection.apply(state, commandRun('c2', 'limit 45'))
  state = projection.apply(state, commandDone('c2'))
  assert.equal(state.active, true)
  assert.equal(state.timeLimitSeconds, 45)
  assert.equal(state.visualAid, false)
  assert.equal(state.turnStartedAt, NOW)

  const failed = projection.apply(projection.apply(state, commandRun('c3', 'limit 999')), commandDone('c3', 'error'))
  assert.equal(failed.active, true)
  assert.equal(failed.timeLimitSeconds, 45)
  assert.equal(failed.running, null)

  // 画图说明：只改 visualAid，不改开关或上限
  state = projection.apply(state, commandRun('c4', 'visual on'))
  assert.equal(projection.wire.view(state).visualAid, false)
  assert.equal(projection.wire.view(state).pending, true)
  state = projection.apply(state, commandDone('c4'))
  assert.equal(state.visualAid, true)
  assert.equal(state.active, true)
  assert.equal(state.timeLimitSeconds, 45)
  assert.equal(projection.wire.view(state).visualAid, true)

  // 关闭后画图说明仍能独立切换，不会把模式打开
  let off = projection.apply(projection.apply(state, commandRun('c5', 'off')), commandDone('c5'))
  assert.equal(off.active, false)
  off = projection.apply(projection.apply(off, commandRun('c6', 'visual off')), commandDone('c6'))
  assert.equal(off.visualAid, false)
  assert.equal(off.active, false)

  off = projection.apply(projection.apply(off, commandRun('c7', 'limit 90')), commandDone('c7'))
  assert.equal(off.active, false)
  assert.equal(off.timeLimitSeconds, 90)

  clock.now = NOW + 20_000
  const onAgain = projection.apply(projection.apply(off, commandRun('c8', 'on')), commandDone('c8'))
  assert.equal(onAgain.active, true)
  assert.equal(onAgain.timeLimitSeconds, 90)
  assert.equal(onAgain.visualAid, false)
  assert.equal(onAgain.turnStartedAt, NOW + 20_000)
})

test('旧会话状态迁移：mode=deep/standard 迁为开启，画图默认关，缺省上限 2 分钟，旧字段忽略', () => {
  const base = {
    mode: 'deep',
    pendingRestatement: false,
    restated: false,
    running: null,
    hasHuman: true,
    interrupted: false,
    interruptKind: 'none',
    queryOnly: false,
    gateId: 2,
    readonlyBudget: { calls: 3, seconds: 5, startedAt: 1 },
    progress: legacyProgress,
  }
  const state = validateState(base)
  assert.equal(state.active, true)
  assert.equal(state.visualAid, false)
  assert.equal(state.timeLimitSeconds, DEFAULT_TIME_LIMIT_SECONDS)
  assert.equal(state.turnStartedAt, null)
  assert.equal('mode' in state, false)
  assert.equal('readonlyBudget' in state, false)

  const off = validateState({ ...base, mode: 'off' })
  assert.equal(off.active, false)
  const running = validateState({
    ...base,
    running: { commandId: 'old', wanted: 'off' },
  })
  assert.deepEqual(running.running, {
    commandId: 'old', wantedActive: false, wantedLimitSeconds: null, wantedVisualAid: null,
  })
})

test('时间上限只作用于调研分析/复述阶段：计时提醒带剩余秒数，到点只拦工具', () => {
  const { projection, clock } = makeProjection({ defaultOnNewSession: true })
  let state = projection.init()
  state = projection.apply(state, turnStart(1))
  state = projection.apply(state, humanMessage('帮我看看这个插件现在怎么工作，然后改成新的'))

  assert.equal(state.pendingRestatement, true)
  assert.equal(state.turnStartedAt, NOW)
  assert.equal(isAnalysisPhase(state), true)
  let timer = timerFor(state, NOW + 30_000)
  assert.equal(timer.limitSeconds, 120)
  assert.equal(timer.elapsedSeconds, 30)
  assert.equal(timer.remainingSeconds, 90)
  assert.equal(timer.expired, false)

  assert.equal(guardReason(state, { toolName: 'write_file', now: NOW + 30_000 }), undefined)
  assert.equal(guardReason(state, { toolName: 'run_command', now: NOW + 119_999 }), undefined)

  assert.equal(guardReason(state, { toolName: 'read_file', now: NOW + 120_000 }), TIME_UP_GATE_TEXT)
  assert.equal(guardReason(state, { toolName: 'write_file', now: NOW + 121_000 }), TIME_UP_GATE_TEXT)
  timer = timerFor(state, NOW + 125_000)
  assert.equal(timer.expired, true)
  assert.equal(timer.remainingSeconds, 0)

  const early = buildTimerNotice(timerFor(state, NOW + 1000))
  assert.match(early, /需求对齐计时/)
  assert.match(early, /剩余 119 秒/)
  assert.match(early, /自己留意/)
  const soon = buildTimerNotice(timerFor(state, NOW + 110_000))
  assert.match(soon, /剩余 10 秒/)
  assert.match(soon, /马上收尾/)
  const expired = buildTimerNotice(timerFor(state, NOW + 130_000))
  assert.match(expired, /时间已到上限/)
  assert.match(expired, /直接用文字收尾/)
  assert.match(expired, /到点不代表用户已确认/)

  const notice = makeTimerNotice(timerFor(state, NOW + 1000))
  assert.notEqual(notice.source.kind, 'user')
  assert.equal(notice.role, 'user')

  let stretched = projection.apply(state, commandRun('c1', 'limit 300'))
  stretched = projection.apply(stretched, commandDone('c1'))
  assert.equal(stretched.timeLimitSeconds, 300)
  assert.equal(timerFor(stretched, NOW + 200_000).expired, false)
  assert.equal(guardReason(stretched, { toolName: 'read_file', now: NOW + 200_000 }), undefined)

  state = projection.apply(state, assistantMessage('整体需求复述：把插件改成需求对齐模式……确认后开始。'))
  assert.equal(state.restated, true)
  assert.equal(state.pendingRestatement, true)
  const ended = projection.apply(state, turnEnd())
  assert.equal(ended.turnStartedAt, null)
  assert.equal(timerFor(ended, NOW + 999_999), null)

  let confirmed = projection.apply(ended, humanMessage('确认'))
  assert.equal(confirmed.pendingRestatement, false)
  assert.equal(confirmed.active, true)
  assert.equal(isAnalysisPhase(confirmed), false)
  assert.equal(timerFor(confirmed, NOW + 9_999_999), null)
  assert.equal(guardReason(confirmed, { toolName: 'write_file', now: NOW + 9_999_999 }), undefined)

  clock.now = NOW + 10_000_000
  let next = projection.apply(confirmed, turnStart(2))
  next = projection.apply(next, humanMessage('再把设置页的开关也改一下'))
  assert.equal(next.pendingRestatement, true)
  assert.equal(next.turnStartedAt, NOW + 10_000_000)
  assert.equal(guardReason(next, { toolName: 'read_file', now: NOW + 10_000_000 + 120_000 }), TIME_UP_GATE_TEXT)
})

test('没复述时用户说“继续”不会解除门禁；复述后夹带工具调用要重新复述', () => {
  const { projection } = makeProjection({ defaultOnNewSession: true })
  let state = projection.init()
  state = projection.apply(state, humanMessage('帮我把登录页改成蓝色'))
  const continued = projection.apply(state, humanMessage('继续'))
  assert.equal(continued.pendingRestatement, true)
  assert.equal(continued.restated, false)

  state = projection.apply(state, assistantMessage('需求复述：把登录页改成蓝色。'))
  assert.equal(state.restated, true)
  state = projection.apply(state, toolCall('t1', 'read_file'))
  assert.equal(state.restated, false)
  assert.equal(projection.apply(state, humanMessage('确认')).pendingRestatement, true)

  state = projection.apply(state, assistantMessage('整体需求复述：把登录页颜色改成蓝色，其他不动。确认后开始改。'))
  assert.equal(state.restated, true)
  const confirmed = projection.apply(state, humanMessage('确认'))
  assert.equal(confirmed.pendingRestatement, false)
})

test('纯查询：照样计时，到点给查询收尾提示；查询标记可把待复述改成只查询', () => {
  const { projection } = makeProjection({ defaultOnNewSession: true })
  let state = projection.init()
  state = projection.apply(state, humanMessage('这个插件现在支持哪些配置？'))
  assert.equal(state.queryOnly, true)
  assert.equal(state.pendingRestatement, false)
  assert.equal(isAnalysisPhase(state), true)
  assert.equal(guardReason(state, { toolName: 'read_file', now: NOW + 120_000 }), TIME_UP_QUERY_GATE_TEXT)

  let waiting = projection.init()
  waiting = projection.apply(waiting, humanMessage('帮我把按钮改成绿色'))
  assert.equal(waiting.pendingRestatement, true)
  const marked = projection.apply(waiting, assistantMessage(`${QUERY_MARK} 先确认一下：这个按钮现在是灰色。`))
  assert.equal(marked.pendingRestatement, false)
  assert.equal(marked.queryOnly, true)
  assert.equal(isAnalysisPhase(marked), true)
  assert.equal(guardReason(marked, { toolName: 'read_file', now: NOW + 120_000 }), TIME_UP_QUERY_GATE_TEXT)
})

test('叫停 / 问进展仍不让调工具且不计时；边做边汇报默认关闭、开启后才门禁和带进度', () => {
  const { projection } = makeProjection({ defaultOnNewSession: true })
  let state = projection.init()
  state = projection.apply(state, turnStart(1))
  state = projection.apply(state, assistantMessage('我先看着。'))
  state = projection.apply(state, humanMessage('停'))
  assert.equal(state.interruptKind, 'stop')
  assert.equal(isAnalysisPhase(state), false)
  assert.equal(timerFor(state, NOW + 9_999_999), null)
  assert.equal(guardReason(state, { toolName: 'read_file', now: NOW + 9_999_999 }), STOP_GATE_TEXT)

  state = projection.apply(state, humanMessage('进度怎么样了'))
  assert.equal(state.interruptKind, 'status')
  assert.equal(guardReason(state, { toolName: 'read_file', now: NOW + 9_999_999 }), STATUS_GATE_TEXT)

  const off = makeProjection()
  let s = off.projection.init()
  s = off.projection.apply(s, turnStart(1))
  s = off.projection.apply(s, humanMessage('帮我看下目录'))
  const progress = { ...s.progress, stepText: false, stepTool: true, silentSteps: SILENT_STEPS_BEFORE_NUDGE, lastText: '旧汇报' }
  const silent = { ...s, active: false, queryOnly: false, pendingRestatement: false, progress }
  // 默认关闭：不注入进度、不拦
  assert.equal(off.projection.wire.view(silent).progressReportEnabled, false)
  assert.equal(off.projection.wire.view(silent).progress, null)
  assert.equal(progressGateReason(silent), PROGRESS_GATE_TEXT)
  assert.equal(guardReason(silent, { toolName: 'read_file', now: NOW + 1 }), undefined)
  assert.equal(guardReason(silent, { toolName: 'read_file', now: NOW + 1, progressReportEnabled: true }), PROGRESS_GATE_TEXT)
  // 开启后：视图带进度文字、静默 3 步会被拦
  off.configRef.value = normalizeConfig({ progressReportEnabled: true })
  assert.equal(off.projection.wire.view(silent).progressReportEnabled, true)
  assert.equal(off.projection.wire.view(silent).progress, '旧汇报')
  const afterReport = off.projection.apply(silent, assistantMessage('我在看目录。'))
  assert.equal(guardReason(afterReport, { toolName: 'read_file', now: NOW + 1, progressReportEnabled: true }), undefined)
  const denied = { ...silent, progress: { ...silent.progress, stepNudged: false } }
  const toolResult = off.projection.apply(denied, {
    type: 'tool/result',
    data: { message: { role: 'tool', content: [{ type: 'text', text: `${PROGRESS_DENIAL_MARK}先汇报再继续` }] } },
  })
  assert.equal(toolResult.progress.nudges, 1)
  assert.equal(toolResult.progress.stepNudged, true)
  assert.equal(PROGRESS_POLICY_TEXT.includes('所有对话'), true)
})

test('提示词与守卫：不按工具类型限制，只强调调研对齐、不能直接干活、控制回复时间', () => {
  assert.equal(POLICY_TEXT.includes('需求对齐模式'), true)
  assert.equal(POLICY_TEXT.includes('专家模式'), false)
  assert.equal(POLICY_TEXT.includes('深度调研'), false)
  assert.equal(POLICY_TEXT.includes('只读时间'), false)
  assert.match(POLICY_TEXT, /不按工具类型限制/)
  assert.match(POLICY_TEXT, /只能用来做调研分析、对齐需求/)
  assert.match(POLICY_TEXT, /不允许用工具直接干活/)
  assert.match(POLICY_TEXT, /剩余/)
  assert.match(POLICY_TEXT, /10 秒到 10 分钟/)
  assert.match(POLICY_TEXT, /默认 2 分钟/)
  assert.match(POLICY_TEXT, /纯确认之后进入执行阶段，时间上限不再拦截/)
  assert.match(POLICY_TEXT, /原样、完整地再打印一遍/)
  assert.match(POLICY_TEXT, /不要再次停下等用户回复/)
  assert.equal(TIME_UP_GATE_TEXT.includes('绝不能因此开始动手干活'), true)

  assert.match(VISUAL_AID_POLICY_TEXT, /画图说明已开启/)
  assert.match(VISUAL_AID_POLICY_TEXT, /示意/)
  assert.match(VISUAL_AID_POLICY_TEXT, /示例数据/)
  assert.match(VISUAL_AID_POLICY_TEXT, /不能借机改动项目文件/)
})

test('validateView 只接受合法上限、两个新布尔和计时结构', () => {
  const base = {
    active: true, pending: false, restating: true, interrupted: false, busy: true, queryOnly: false,
    step: 1, tools: [], progress: null, timeLimitSeconds: 120, timer: null,
    visualAid: false, progressReportEnabled: false,
  }
  assert.equal(validateView(base).timeLimitSeconds, 120)
  assert.equal(validateView(base).visualAid, false)
  assert.equal(validateView(base).progressReportEnabled, false)
  assert.throws(() => validateView({ ...base, timeLimitSeconds: 9 }))
  assert.throws(() => validateView({ ...base, timeLimitSeconds: 601 }))
  assert.throws(() => validateView({ ...base, visualAid: 'yes' }))
  assert.throws(() => validateView({ ...base, progressReportEnabled: undefined }))
  const timer = { limitSeconds: 120, startedAt: NOW, remainingSeconds: 60, expired: false }
  assert.deepEqual(validateView({ ...base, timer }).timer, timer)
  assert.equal(validateView({ ...base, timer: { ...timer, limitSeconds: 5 } }).timer, null)
})
