import test from 'node:test'
import assert from 'node:assert/strict'

import { __test } from '../index.js'

const {
  normalizeConfig,
  publicConfig,
  validConfigRequest,
  normalizeWorkspaces,
  workspaceKey,
  isWorkspaceDefaultOn,
  defaultOnForHeader,
  createExpertProjection,
  wantedFromArgs,
  guardReason,
  validateState,
} = __test

const baseConfig = (overrides = {}) => normalizeConfig({ ...overrides })

const validBody = (overrides = {}) => ({
  defaultOnNewSession: false,
  defaultOnWorkspaces: [],
  showInputButton: true,
  restatementGate: 'readonly',
  deepResearch: true,
  readonlyMaxCalls: 4,
  readonlyMaxSeconds: 20,
  queryMaxCalls: 15,
  queryMaxSeconds: 120,
  deepResearchMaxCalls: 30,
  deepResearchMaxSeconds: 300,
  ...overrides,
})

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

test('默认配置：默认不打开、名单为空', () => {
  const config = baseConfig()
  assert.equal(config.defaultOnNewSession, false)
  assert.deepEqual(config.defaultOnWorkspaces, [])
  assert.equal(config.showInputButton, true)
  const pub = publicConfig(config)
  assert.equal(pub.defaultOnNewSession, false)
  assert.deepEqual(pub.defaultOnWorkspaces, [])
})

test('工作区路径按 Windows 习惯匹配：忽略大小写、斜杠方向和末尾分隔符', () => {
  assert.equal(workspaceKey('G:\\Data analysis'), workspaceKey('g:/data analysis/'))
  assert.equal(isWorkspaceDefaultOn('g:/data analysis/', ['G:\\Data analysis']), true)
  assert.equal(isWorkspaceDefaultOn('G:\\other', ['G:\\Data analysis']), false)
  assert.equal(isWorkspaceDefaultOn('', ['G:\\Data analysis']), false)
  assert.deepEqual(
    normalizeWorkspaces(['G:\\A\\', '"G:\\a"', 'G:/a', '  ', 'G:\\B']),
    ['G:\\A', 'G:\\B'],
  )
})

test('defaultOnForHeader：总开关、名单、名单为空三种情况', () => {
  const off = baseConfig({ defaultOnNewSession: false, defaultOnWorkspaces: ['G:\\Data analysis'] })
  assert.equal(defaultOnForHeader(off, { cwd: 'G:\\Data analysis' }), true)
  assert.equal(defaultOnForHeader(off, { cwd: 'G:\\elsewhere' }), false)
  assert.equal(defaultOnForHeader(baseConfig(), { cwd: 'G:\\Data analysis' }), false)

  const all = baseConfig({ defaultOnNewSession: true, defaultOnWorkspaces: [] })
  assert.equal(defaultOnForHeader(all, { cwd: 'G:\\anything' }), true)
  assert.equal(defaultOnForHeader(all, {}), true)

  // 总开关打开时名单不生效也不再被读取
  assert.equal(defaultOnForHeader(baseConfig({ defaultOnNewSession: true }), { cwd: 'G:\\anything' }), true)
})

test('validConfigRequest 校验开关与名单字段', () => {
  assert.equal(validConfigRequest(validBody()), true)
  assert.equal(validConfigRequest(validBody({ defaultOnNewSession: true, defaultOnWorkspaces: ['G:\\A'] })), true)
  assert.equal(validConfigRequest(validBody({ defaultOnNewSession: 'yes' })), false)
  assert.equal(validConfigRequest(validBody({ defaultOnWorkspaces: ['G:\\A', '   '] })), false)
  assert.equal(validConfigRequest(validBody({ defaultOnWorkspaces: 'G:\\A' })), false)
  assert.equal(validConfigRequest(validBody({ defaultOnWorkspaces: ['G:\\A\0B'] })), false)
  assert.equal(validConfigRequest(validBody({ readonlyMaxCalls: 0 })), false)
})

test('名单里的工作区新对话默认开启，且可以点按钮 / 输入 /expert off 关掉并保持关闭', () => {
  const configRef = { value: baseConfig({ defaultOnNewSession: false, defaultOnWorkspaces: ['G:\\Data analysis'] }) }
  const projection = createExpertProjection({ configRef })

  const onState = projection.init({ cwd: 'G:\\Data analysis' })
  assert.equal(onState.active, true)
  assert.equal(projection.wire.view(onState).active, true)

  // 点按钮关掉：command/run → pending，command/done(success) → 关闭
  const running = projection.apply(onState, commandRun('c1', ' off'))
  assert.equal(running.active, true)
  assert.equal(projection.wire.view(running).pending, true)
  const offState = projection.apply(running, commandDone('c1', 'success'))
  assert.equal(offState.active, false)
  assert.equal(offState.running, null)
  assert.equal(projection.wire.view(offState).active, false)
  assert.equal(projection.wire.view(offState).pending, false)

  // 关掉之后再发消息也不会被重新打开
  const afterMsg = projection.apply(offState, humanMessage('帮我把这个修一下'))
  assert.equal(afterMsg.active, false)

  // 再点按钮打开：/expert（不带参数）
  assert.equal(wantedFromArgs(' off'), false)
  assert.equal(wantedFromArgs(''), true)
  const onAgain = projection.apply(
    projection.apply(offState, commandRun('c2', '')),
    commandDone('c2', 'success'),
  )
  assert.equal(onAgain.active, true)

  // 命令失败时保持原状态并清掉 running，不会卡在 pending
  const failedRun = projection.apply(onAgain, commandRun('c3', ' off'))
  const failedDone = projection.apply(failedRun, commandDone('c3', 'error'))
  assert.equal(failedDone.active, true)
  assert.equal(failedDone.running, null)
  assert.equal(projection.wire.view(failedDone).pending, false)
})

test('名单外工作区新对话默认关闭；总开关打开时所有工作区新对话默认开启', () => {
  const listed = createExpertProjection({
    configRef: { value: baseConfig({ defaultOnNewSession: false, defaultOnWorkspaces: ['G:\\Data analysis'] }) },
  })
  assert.equal(listed.init({ cwd: 'G:\\other' }).active, false)
  assert.equal(listed.init({}).active, false)

  const allOn = createExpertProjection({
    configRef: { value: baseConfig({ defaultOnNewSession: true, defaultOnWorkspaces: [] }) },
  })
  assert.equal(allOn.init({ cwd: 'G:\\other' }).active, true)

  // 配置改了不影响已有会话的初始状态（init 只在会话创建时调用）
  const liveRef = { value: baseConfig({ defaultOnNewSession: false, defaultOnWorkspaces: [] }) }
  const live = createExpertProjection({ configRef: liveRef })
  const oldState = live.init({ cwd: 'G:\\Data analysis' })
  liveRef.value = baseConfig({ defaultOnNewSession: false, defaultOnWorkspaces: ['G:\\Data analysis'] })
  assert.equal(live.wire.view(oldState).active, false)
})

const assistantMessage = (text) => ({
  type: 'assistant/message',
  data: { message: { role: 'assistant', content: [{ type: 'text', text }] } },
})

const toolCall = (callId, name) => ({
  type: 'tool/call',
  data: { callId, name },
})

const activeProjection = () => createExpertProjection({
  configRef: { value: baseConfig({ defaultOnNewSession: true, defaultOnWorkspaces: [] }) },
})

test('没复述时用户说“继续”不会解除门禁：改文件仍被拦，只读查看仍可用', () => {
  const projection = activeProjection()
  const state = projection.init({ cwd: 'anything' })
  const changed = projection.apply(state, humanMessage('帮我把登录页改成蓝色'))
  assert.equal(changed.pendingRestatement, true)
  assert.equal(changed.restated, false)

  // 还没复述，用户就发“继续”
  const continued = projection.apply(changed, humanMessage('继续'))
  assert.equal(continued.active, true)
  assert.equal(continued.pendingRestatement, true)
  assert.equal(continued.restated, false)
  assert.equal(projection.wire.view(continued).restating, true)
  assert.ok(guardReason(continued, { toolName: 'write_file', config: baseConfig() }))
  assert.equal(guardReason(continued, { toolName: 'read_file', config: baseConfig() }), undefined)
})

test('AI 真正输出复述且没再调工具后，用户确认才解除门禁', () => {
  const projection = activeProjection()
  let state = projection.init({ cwd: 'anything' })
  state = projection.apply(state, humanMessage('帮我把登录页改成蓝色'))

  // 复述期间夹带工具调用不算复述完成
  state = projection.apply(state, assistantMessage('需求复述：把登录页改成蓝色。'))
  assert.equal(state.restated, true)
  state = projection.apply(state, toolCall('c1', 'read_file'))
  assert.equal(state.restated, false)

  // 真正输出复述文本并停下
  state = projection.apply(state, assistantMessage('整体需求复述：把登录页颜色改成蓝色，其他不动。确认后开始改。'))
  assert.equal(state.restated, true)
  assert.equal(state.pendingRestatement, true)
  assert.ok(guardReason(state, { toolName: 'write_file', config: baseConfig() }))

  const confirmed = projection.apply(state, humanMessage('确认'))
  assert.equal(confirmed.pendingRestatement, false)
  assert.equal(confirmed.restated, false)
  assert.equal(guardReason(confirmed, { toolName: 'write_file', config: baseConfig() }), undefined)
})

test('确认放行后再次提新需求，用户说“继续”仍被拦', () => {
  const projection = activeProjection()
  let state = projection.init({ cwd: 'anything' })
  state = projection.apply(state, humanMessage('需求一：改登录页'))
  state = projection.apply(state, assistantMessage('需求复述：改登录页。确认后开始。'))
  state = projection.apply(state, humanMessage('确认'))
  assert.equal(state.pendingRestatement, false)

  state = projection.apply(state, humanMessage('需求二：再把按钮颜色改成绿色'))
  assert.equal(state.pendingRestatement, true)
  assert.equal(state.restated, false)
  const continued = projection.apply(state, humanMessage('继续'))
  assert.equal(continued.pendingRestatement, true)
  assert.equal(continued.restated, false)
  assert.ok(guardReason(continued, { toolName: 'write_file', config: baseConfig() }))
})

test('旧状态缺少 restated 字段时按未复述兼容', () => {
  const projection = activeProjection()
  const fresh = projection.init({ cwd: 'anything' })
  const legacy = { ...fresh }
  delete legacy.restated
  const parsed = validateState(legacy)
  assert.equal(parsed.restated, false)
  assert.equal(validateState({ ...legacy, restated: true }).restated, true)
})

test('叫停后的纯确认仍按原逻辑解除，不会卡死', () => {
  const projection = activeProjection()
  let state = projection.init({ cwd: 'anything' })
  state = projection.apply(state, humanMessage('帮我把登录页改成蓝色'))
  const stopped = projection.apply(state, humanMessage('停'))
  assert.equal(stopped.interruptKind, 'stop')
  const resumed = projection.apply(stopped, humanMessage('继续'))
  assert.equal(resumed.pendingRestatement, false)
  assert.equal(resumed.interruptKind, 'none')
})
