/**
 * dsh-plugin-align-first — client half.
 *
 * 输入框右侧的「需求对齐」按钮（开关 + 思考分析时间上限拖拽条/手动填写）、
 * 会话剩余时间显示，以及设置页（只保留“新对话默认开启”一个开关）。
 */

window.__ModuleLoader__.load({
  id: 'dsh-plugin-align-first',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-plugin-align-first'
    const STYLE_ID = 'dsh-plugin-align-first-style'
    const CONFIG_URL = '/api/dsh-plugin-align-first/config'
    const DEFAULT_TIME_LIMIT_SECONDS = 120
    const MIN_TIME_LIMIT_SECONDS = 10
    const MAX_TIME_LIMIT_SECONDS = 600

    const zh = {
      'time.seconds': '{n} 秒',
      'time.minutes': '{n} 分钟',
      'time.minutesSeconds': '{m} 分 {s} 秒',

      'chip.label': '需求对齐',
      'chip.off': '已关闭，点一下开启',
      'chip.on': '已开启 · 上限 {duration}，点一下调整',
      'chip.pending': '处理中…',
      'chip.error': '操作失败，再试一次',
      'chip.menu.title': '需求对齐',
      'chip.menu.toggle': '开启需求对齐模式',
      'chip.menu.enabled': '已开',
      'chip.menu.disabled': '已关',
      'chip.menu.desc': '先查清、对好需求，等你确认再动手。工具只用来调研，不能直接干活；到点停工具，让 AI 收尾。',
      'chip.menu.timeTitle': '最多想多久',
      'chip.menu.timeDesc': '每轮从你发消息开始算，10 秒～10 分钟。确认后的执行不受限。',
      'chip.menu.timeOffHint': '开启后可调时间。',
      'chip.menu.min': '10 秒',
      'chip.menu.max': '10 分钟',
      'chip.menu.unit': '秒',
      'chip.menu.manual': '直接填',
      'chip.menu.invalid': '填 10～600 的整数（秒）',
      'chip.menu.saving': '保存中…',
      'chip.menu.current': '现在：{duration}',
      'chip.menu.remaining': '本轮还剩 {time}',
      'chip.menu.expired': '时间到，收尾中',
      'chip.menu.visualTitle': '画图说明',
      'chip.menu.visualDesc': '回复时用示意图、HTML、表格帮你理解。',

      'progress.interrupted': '收到新消息，正在停下处理',
      'progress.restatingBusy': '正在按新消息调整需求',
      'progress.query': '调研中 · 剩 {time}',
      'progress.waitingConfirm': '等你确认',
      'progress.busy': '正在干活',
      'progress.stepLabel': '第 {n} 步',
      'progress.timer': '{phase} · 剩 {time}',
      'progress.phase.align': '调研对齐',
      'progress.phase.query': '查现状',
      'progress.detail.timer': '本轮还剩 {time}（上限 {duration}，已用 {elapsed}）',
      'progress.expired': '本轮时间到，正在用文字收尾（上限 {duration}）',
      'progress.short.interrupted': '正在停下处理',
      'progress.short.expired': '时间到，收尾中',
      'progress.short.restatingBusy': '正在调整需求',
      'progress.short.waitingConfirm': '等你确认',
      'progress.short.query': '查现状 · 剩 {time}',
      'progress.short.busy': '正在干活',
      'progress.detailLabel': '详情',

      'config.title': '需求对齐模式',
      'config.intro': '先调研、对齐需求，等你确认再动手。工具只能用来调研，不能直接干活；到点停工具，让 AI 用文字收尾。',
      'config.help.open': '说明',
      'config.help.title': '需求对齐模式',
      'config.help.close': '关闭',
      'config.purposeTitle': '怎么工作',
      'config.purpose.restate.title': '先说清，再确认',
      'config.purpose.restate.desc': '先调研再完整复述需求；你纯确认后，它会再完整说一遍需求，然后直接开工。',
      'config.purpose.tools.title': '工具只用来调研',
      'config.purpose.tools.desc': '不限工具种类和次数；确认前只能查资料、看现状、对需求，不能改文件或系统。',
      'config.purpose.time.title': '时间到了就收尾',
      'config.purpose.time.desc': '每轮从你发消息开始算，10 秒～10 分钟，默认 2 分钟。每一步都告诉 AI 还剩多久；到点拦住工具，让它用文字给结论。',
      'config.purpose.visual.title': '画图说明',
      'config.purpose.visual.desc': '按钮菜单里的开关。打开后用示意图、HTML、表格等辅助说明；没工具就用文本图或表格代替。',
      'config.purpose.progress.title': '边做边汇报',
      'config.purpose.progress.desc': '默认关闭。打开后，AI 干活时按阶段报一句进度；连续几步不吭声会被拦下提醒。',
      'config.purpose.interrupt.title': '中途可叫停或改需求',
      'config.purpose.interrupt.desc': '收到新消息先停下：叫停就停手；改需求就合并后重新复述等确认；问进展就报一句进度。',
      'config.usageTitle': '怎么用',
      'config.usage.button': '点输入框右边「需求对齐」：开关、时间上限、画图说明都在菜单里。',
      'config.usage.command': '也可用 /expert on|off、/expert limit 120、/expert visual on|off；/expert 后直接写需求会开启并发送。',
      'config.usage.scope': '开关、时间上限、画图说明按对话生效；边做边汇报用下面开关控制。',
      'config.settingsTitle': '设置',
      'config.defaultOn.title': '新对话默认开启需求对齐模式',
      'config.defaultOn.desc': '只影响之后新开的对话。',
      'config.defaultOn.note': '时间上限默认 2 分钟，在按钮菜单里改。',
      'config.progress.title': '边做边汇报',
      'config.progress.desc': '打开后，AI 干活时按阶段报一句进度；默认关闭。',
      'config.progress.note': '',
      'config.loading': '读取设置…',
      'config.loadFailed': '读不到设置，点下面重试。',
      'config.retry': '重试',
      'config.saving': '保存中…',
      'config.autoSave': '自动保存。',
      'config.saveFailed': '保存失败，再试一次。',
      'config.version.label': '版本',
    }

    const en = {
      'time.seconds': '{n} s',
      'time.minutes': '{n} min',
      'time.minutesSeconds': '{m} min {s} s',

      'chip.label': 'Align',
      'chip.off': 'Off · click to turn on',
      'chip.on': 'On · limit {duration} · click to adjust',
      'chip.pending': 'Working…',
      'chip.error': 'Failed. Try again.',
      'chip.menu.title': 'Requirements alignment',
      'chip.menu.toggle': 'Turn on requirements alignment mode',
      'chip.menu.enabled': 'On',
      'chip.menu.disabled': 'Off',
      'chip.menu.desc': 'Research first, align the request, wait for your OK. Tools are only for research, never for doing the work. When time is up, tools are blocked and the AI wraps up in text.',
      'chip.menu.timeTitle': 'Max thinking time',
      'chip.menu.timeDesc': 'Restarts each turn. 10 s to 10 min. Work after confirmation is not limited.',
      'chip.menu.timeOffHint': 'Turn the mode on to set time.',
      'chip.menu.min': '10 s',
      'chip.menu.max': '10 min',
      'chip.menu.unit': 's',
      'chip.menu.manual': 'Type it',
      'chip.menu.invalid': 'Enter a whole number from 10 to 600 (seconds)',
      'chip.menu.saving': 'Saving…',
      'chip.menu.current': 'Now: {duration}',
      'chip.menu.remaining': '{time} left this turn',
      'chip.menu.expired': 'Time is up; wrapping up',
      'chip.menu.visualTitle': 'Visual aid',
      'chip.menu.visualDesc': 'Use diagrams, HTML or tables to help explain.',

      'progress.interrupted': 'Got a new message; stopping to handle it',
      'progress.restatingBusy': 'Adjusting the request to your new message',
      'progress.query': 'Researching · {time} left',
      'progress.waitingConfirm': 'Waiting for your OK',
      'progress.busy': 'Working',
      'progress.stepLabel': 'step {n}',
      'progress.timer': '{phase} · {time} left',
      'progress.phase.align': 'Aligning',
      'progress.phase.query': 'Checking',
      'progress.detail.timer': '{time} left this turn (limit {duration}, used {elapsed})',
      'progress.expired': 'Time is up; wrapping up in text (limit {duration})',
      'progress.short.interrupted': 'Stopping',
      'progress.short.expired': 'Time up · wrapping',
      'progress.short.restatingBusy': 'Adjusting',
      'progress.short.waitingConfirm': 'Waiting',
      'progress.short.query': 'Checking · {time} left',
      'progress.short.busy': 'Working',
      'progress.detailLabel': 'Details',

      'config.title': 'Requirements alignment',
      'config.intro': 'Research and align the request first; act only after your OK. Tools are only for research, never for doing the work. When time is up, tools are blocked and the AI wraps up in text.',
      'config.help.open': 'Info',
      'config.help.title': 'Requirements alignment',
      'config.help.close': 'Close',
      'config.purposeTitle': 'How it works',
      'config.purpose.restate.title': 'Restate, then confirm',
      'config.purpose.restate.desc': 'It researches, then restates the full request. After your plain OK, it prints the full request again and starts work right away.',
      'config.purpose.tools.title': 'Tools only for research',
      'config.purpose.tools.desc': 'No limit on tool type or count. Before your OK it may only read, check and analyze, never change files or systems.',
      'config.purpose.time.title': 'Wrap up when time is up',
      'config.purpose.time.desc': 'Restarts each turn; 10 s to 10 min, default 2 min. The AI is told the time left at every step; when time is up, tools are blocked and it must answer in text.',
      'config.purpose.visual.title': 'Visual aid',
      'config.purpose.visual.desc': 'A switch in the button menu. When on, the AI may use diagrams, HTML or tables to help explain; without tools it uses text diagrams or tables.',
      'config.purpose.progress.title': 'Progress reports',
      'config.purpose.progress.desc': 'Off by default. When on, the AI reports one progress line per stage; several silent tool steps get one hold to report first.',
      'config.purpose.interrupt.title': 'Stop or change mid-run',
      'config.purpose.interrupt.desc': 'A new message stops the run first: stop halts it; a change is merged into a new full restatement and waits for your OK; a status question gets one progress line.',
      'config.usageTitle': 'How to use it',
      'config.usage.button': 'Click "Align" beside the message box: mode, time limit and visual aid are all in the menu.',
      'config.usage.command': 'Or type /expert on|off, /expert limit 120, /expert visual on|off; /expert plus request text turns the mode on and sends it.',
      'config.usage.scope': 'Mode, time limit and visual aid are per conversation; progress reports are controlled by the settings switch below.',
      'config.settingsTitle': 'Settings',
      'config.defaultOn.title': 'Turn on requirements alignment by default for new conversations',
      'config.defaultOn.desc': 'Only affects conversations started afterwards.',
      'config.defaultOn.note': 'Default time limit is 2 minutes; change it in the button menu.',
      'config.progress.title': 'Report progress while working',
      'config.progress.desc': 'When on, the AI reports one progress line per stage. Off by default.',
      'config.progress.note': '',
      'config.loading': 'Loading settings…',
      'config.loadFailed': 'Could not load settings. Retry below.',
      'config.retry': 'Retry',
      'config.saving': 'Saving…',
      'config.autoSave': 'Saved automatically.',
      'config.saveFailed': 'Could not save. Try again.',
      'config.version.label': 'Version',
    }

    function clampLimit(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return DEFAULT_TIME_LIMIT_SECONDS
      return Math.min(MAX_TIME_LIMIT_SECONDS, Math.max(MIN_TIME_LIMIT_SECONDS, Math.round(number)))
    }

    function validLimit(value) {
      return Number.isInteger(value) && value >= MIN_TIME_LIMIT_SECONDS && value <= MAX_TIME_LIMIT_SECONDS
    }

    function fillText(t, key, values) {
      let text = readText(t, key)
      for (const name of Object.keys(values ?? {})) {
        text = text.split('{' + name + '}').join(String(values[name]))
      }
      return text
    }

    function formatDuration(t, totalSeconds) {
      const total = Math.max(0, Math.round(Number(totalSeconds) || 0))
      if (total < 60) return fillText(t, 'time.seconds', { n: total })
      const minutes = Math.floor(total / 60)
      const seconds = total % 60
      if (seconds === 0) return fillText(t, 'time.minutes', { n: minutes })
      return fillText(t, 'time.minutesSeconds', { m: minutes, s: seconds })
    }

    function formatClock(seconds) {
      const total = Math.max(0, Math.ceil(seconds))
      const minutes = Math.floor(total / 60)
      const rest = total % 60
      return minutes + ':' + (rest < 10 ? '0' + rest : String(rest))
    }

    function normalizeConfigValue(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      return {
        defaultOnNewSession: value.defaultOnNewSession === true,
        progressReportEnabled: value.progressReportEnabled === true,
        version: typeof value.version === 'string' ? value.version : 'unknown',
      }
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
          'x-dsh-plugin-align-first': '1',
        },
        body: JSON.stringify({
          defaultOnNewSession: next.defaultOnNewSession === true,
          progressReportEnabled: next.progressReportEnabled === true,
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

    function ExpertSwitch(props) {
      const state = props.useProjection('expert')
      const [running, setRunning] = React.useState(false)
      const [error, setError] = React.useState(null)
      const [open, setOpen] = React.useState(false)
      const [draft, setDraft] = React.useState(DEFAULT_TIME_LIMIT_SECONDS)
      const [inputText, setInputText] = React.useState(String(DEFAULT_TIME_LIMIT_SECONDS))
      const [inputError, setInputError] = React.useState(null)
      const wrapRef = React.useRef(null)
      const alive = React.useRef(true)
      const active = Boolean(state?.active)
      const serverLimit = validLimit(state?.timeLimitSeconds) ? state.timeLimitSeconds : DEFAULT_TIME_LIMIT_SECONDS
      const pending = Boolean(state?.pending) || running

      React.useEffect(() => {
        alive.current = true
        return () => {
          alive.current = false
        }
      }, [])

      React.useEffect(() => {
        setDraft(serverLimit)
        setInputText(String(serverLimit))
        setInputError(null)
      }, [serverLimit])

      React.useEffect(() => {
        if (!open) return undefined
        const closeOnOutside = (event) => {
          const node = wrapRef.current
          if (node && !node.contains(event.target)) setOpen(false)
        }
        const closeOnEscape = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', closeOnOutside, true)
        document.addEventListener('keydown', closeOnEscape, true)
        return () => {
          document.removeEventListener('mousedown', closeOnOutside, true)
          document.removeEventListener('keydown', closeOnEscape, true)
        }
      }, [open])

      const runCommand = (command) => {
        if (pending) return
        if (error !== null) setError(null)
        setRunning(true)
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

      const commitLimit = (seconds) => {
        if (!validLimit(seconds)) {
          setInputError(readText(props.t, 'chip.menu.invalid'))
          return
        }
        setInputError(null)
        setDraft(seconds)
        setInputText(String(seconds))
        if (seconds === serverLimit) return
        runCommand('/expert limit ' + seconds)
      }

      const onInputChange = (event) => {
        const text = event.target.value
        setInputText(text)
        const parsed = Number(text)
        if (text.trim() !== '' && Number.isInteger(parsed) && validLimit(parsed)) {
          setInputError(null)
          setDraft(parsed)
        } else {
          setInputError(readText(props.t, 'chip.menu.invalid'))
        }
      }

      const commitInput = () => {
        const parsed = Number(String(inputText).trim())
        if (String(inputText).trim() === '' || !Number.isInteger(parsed) || !validLimit(parsed)) {
          setInputError(readText(props.t, 'chip.menu.invalid'))
          return
        }
        commitLimit(parsed)
      }

      const title = error !== null
        ? readText(props.t, 'chip.error') + ': ' + error
        : pending
          ? readText(props.t, 'chip.pending')
          : active
            ? fillText(props.t, 'chip.on', { duration: formatDuration(props.t, serverLimit) })
            : readText(props.t, 'chip.off')

      return h('div', { className: 'drg-chip-wrap', ref: wrapRef },
        h('button', {
          type: 'button',
          className: 'drg-chip' + (active ? ' drg-chip-on' : '') + (error !== null ? ' drg-chip-error' : ''),
          'data-dsh-align-chip': '',
          'aria-label': title,
          'aria-expanded': open ? 'true' : 'false',
          'aria-haspopup': 'dialog',
          title,
          'aria-pressed': active ? 'true' : 'false',
          onClick: () => setOpen((value) => !value),
        },
          h(ConfigIcon),
          h('span', { className: 'drg-chip-label' }, readText(props.t, 'chip.label')),
          h('span', { className: 'drg-chip-dot', 'aria-hidden': 'true' }),
        ),
        open
          ? h('div', { className: 'drg-chip-menu', role: 'dialog', 'aria-label': readText(props.t, 'chip.menu.title') },
              h('div', { className: 'drg-menu-head' },
                h('div', { className: 'drg-menu-title-row' },
                  h('span', { className: 'drg-menu-title' }, readText(props.t, 'chip.menu.title')),
                  h('span', { className: 'drg-menu-state' }, readText(props.t, active ? 'chip.menu.enabled' : 'chip.menu.disabled')),
                ),
                h(ConfigSwitch, {
                  label: readText(props.t, 'chip.menu.toggle'),
                  checked: active,
                  disabled: pending,
                  onToggle: () => runCommand(active ? '/expert off' : '/expert on'),
                }),
              ),
              h('p', { className: 'drg-menu-desc' }, readText(props.t, 'chip.menu.desc')),
              active
                ? h('div', { className: 'drg-menu-time' },
                    h('div', { className: 'drg-menu-time-head' },
                      h('span', { className: 'drg-menu-time-title' }, readText(props.t, 'chip.menu.timeTitle')),
                      h('span', { className: 'drg-menu-time-value' }, fillText(props.t, 'chip.menu.current', {
                        duration: formatDuration(props.t, draft),
                        seconds: draft,
                      })),
                    ),
                    h('p', { className: 'drg-menu-time-desc' }, readText(props.t, 'chip.menu.timeDesc')),
                    h('input', {
                      type: 'range',
                      className: 'drg-slider-input drg-menu-slider',
                      min: MIN_TIME_LIMIT_SECONDS,
                      max: MAX_TIME_LIMIT_SECONDS,
                      step: 1,
                      value: draft,
                      disabled: pending,
                      'aria-label': readText(props.t, 'chip.menu.timeTitle'),
                      'aria-valuetext': formatDuration(props.t, draft) + '（' + draft + ' ' + readText(props.t, 'chip.menu.unit') + '）',
                      style: { '--drg-fill': ((draft - MIN_TIME_LIMIT_SECONDS) / (MAX_TIME_LIMIT_SECONDS - MIN_TIME_LIMIT_SECONDS) * 100) + '%' },
                      onChange: (event) => {
                        const value = Number(event.target.value)
                        setDraft(value)
                        setInputText(String(value))
                        setInputError(null)
                      },
                      onPointerUp: (event) => commitLimit(Number(event.currentTarget.value)),
                      onTouchEnd: (event) => commitLimit(Number(event.currentTarget.value)),
                      onKeyUp: (event) => {
                        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown' || event.key === 'Home' || event.key === 'End' || event.key === 'PageUp' || event.key === 'PageDown') {
                          commitLimit(Number(event.currentTarget.value))
                        }
                      },
                      onBlur: (event) => commitLimit(Number(event.currentTarget.value)),
                    }),
                    h('div', { className: 'drg-slider-scale', 'aria-hidden': 'true' },
                      h('span', null, readText(props.t, 'chip.menu.min')),
                      h('span', null, readText(props.t, 'chip.menu.max')),
                    ),
                    h('div', { className: 'drg-menu-manual' },
                      h('label', { className: 'drg-menu-manual-label', htmlFor: 'drg-time-limit-input' }, readText(props.t, 'chip.menu.manual')),
                      h('div', { className: 'drg-menu-input-row' },
                        h('input', {
                          id: 'drg-time-limit-input',
                          type: 'number',
                          className: 'drg-num-input' + (inputError !== null ? ' drg-num-input-error' : ''),
                          inputMode: 'numeric',
                          min: MIN_TIME_LIMIT_SECONDS,
                          max: MAX_TIME_LIMIT_SECONDS,
                          step: 1,
                          value: inputText,
                          disabled: pending,
                          'aria-invalid': inputError !== null ? 'true' : 'false',
                          onChange: onInputChange,
                          onBlur: commitInput,
                          onKeyDown: (event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault()
                              commitInput()
                            }
                          },
                        }),
                        h('span', { className: 'drg-num-unit' }, readText(props.t, 'chip.menu.unit')),
                        h('span', { className: 'drg-menu-time-preview' }, formatDuration(props.t, clampLimit(Number(inputText)))),
                      ),
                    ),
                    inputError !== null
                      ? h('p', { className: 'drg-setting-invalid', role: 'alert' }, inputError)
                      : null,
                    pending
                      ? h('p', { className: 'drg-menu-saving', role: 'status', 'aria-live': 'polite' }, readText(props.t, 'chip.menu.saving'))
                      : null,
                  )
                : h('p', { className: 'drg-menu-off-hint' }, readText(props.t, 'chip.menu.timeOffHint')),
              h('div', { className: 'drg-menu-visual' },
                h('div', { className: 'drg-menu-visual-copy' },
                  h('span', { className: 'drg-menu-time-title' }, readText(props.t, 'chip.menu.visualTitle')),
                  h('p', { className: 'drg-menu-time-desc' }, readText(props.t, 'chip.menu.visualDesc')),
                ),
                h(ConfigSwitch, {
                  label: readText(props.t, 'chip.menu.visualTitle'),
                  checked: Boolean(state && state.visualAid),
                  disabled: pending,
                  onToggle: () => runCommand(state && state.visualAid ? '/expert visual off' : '/expert visual on'),
                }),
              ),
              error !== null
                ? h('p', { className: 'drg-setting-invalid drg-menu-error', role: 'alert' }, error)
                : null,
            )
          : null,
      )
    }

    function ProgressDock(props) {
      const state = props.useProjection('expert')
      const timer = state && state.timer && typeof state.timer === 'object' ? state.timer : null
      const [now, setNow] = React.useState(() => Date.now())
      const [open, setOpen] = React.useState(false)
      const [placement, setPlacement] = React.useState(null)
      const triggerRef = React.useRef(null)
      const popoverRef = React.useRef(null)
      const tooltipId = React.useId()
      const t = props.t

      React.useEffect(() => {
        if (timer === null || !state.busy) return undefined
        setNow(Date.now())
        const interval = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(interval)
      }, [timer === null ? null : timer.startedAt, timer === null ? 0 : timer.limitSeconds, state ? state.busy : false])

      React.useLayoutEffect(() => {
        if (!open) {
          setPlacement(null)
          return undefined
        }
        const update = () => {
          const trigger = triggerRef.current
          const popover = popoverRef.current
          if (trigger === null || popover === null) return
          const tr = trigger.getBoundingClientRect()
          const po = popover.getBoundingClientRect()
          const margin = 8
          let left = tr.left
          if (left + po.width > window.innerWidth - margin) left = window.innerWidth - margin - po.width
          if (left < margin) left = margin
          let top = tr.top - po.height - 8
          if (top < margin) top = tr.bottom + 8
          setPlacement({ left: Math.floor(left - tr.left), top: Math.floor(top - tr.top) })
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
      const limitSeconds = timer !== null && validLimit(timer.limitSeconds)
        ? timer.limitSeconds
        : (validLimit(state.timeLimitSeconds) ? state.timeLimitSeconds : DEFAULT_TIME_LIMIT_SECONDS)
      const remaining = timer === null
        ? 0
        : Math.max(0, Math.ceil((timer.startedAt + timer.limitSeconds * 1000 - now) / 1000))
      const elapsed = timer === null
        ? 0
        : Math.max(0, Math.floor((now - timer.startedAt) / 1000))
      const expired = timer !== null && (timer.expired || remaining <= 0)
      const reporting = state.progressReportEnabled === true
      let fullText = null
      let shortText = null
      let progressLine = null

      if (state.interrupted && state.busy) {
        fullText = readText(t, 'progress.interrupted')
        shortText = readText(t, 'progress.short.interrupted')
      } else if (timer !== null && state.busy) {
        if (expired) {
          fullText = fillText(t, 'progress.expired', { duration: formatDuration(t, timer.limitSeconds) })
          shortText = readText(t, 'progress.short.expired')
        } else {
          fullText = fillText(t, 'progress.detail.timer', {
            time: formatDuration(t, remaining),
            duration: formatDuration(t, timer.limitSeconds),
            elapsed: formatDuration(t, elapsed),
          })
          const phase = readText(t, state.queryOnly ? 'progress.phase.query' : 'progress.phase.align')
          shortText = fillText(t, 'progress.timer', { phase, time: formatClock(remaining) })
        }
        const parts = []
        if (typeof state.step === 'number' && state.step > 0) {
          parts.push(fillText(t, 'progress.stepLabel', { n: state.step }))
        }
        if (Array.isArray(state.tools) && state.tools.length > 0) {
          parts.push(state.tools.join('、'))
        }
        if (parts.length > 0) fullText = fullText + ' ' + parts.join(' · ')
      } else if (reporting && state.restating && state.busy) {
        fullText = readText(t, 'progress.restatingBusy')
        shortText = readText(t, 'progress.short.restatingBusy')
      } else if (reporting && state.restating) {
        fullText = fillText(t, 'progress.waitingConfirm', { duration: formatDuration(t, limitSeconds) })
        shortText = readText(t, 'progress.short.waitingConfirm')
      } else if (reporting && state.queryOnly && timer !== null && !state.busy) {
        fullText = fillText(t, 'progress.query', { time: formatDuration(t, remaining) })
        shortText = fillText(t, 'progress.short.query', { time: formatClock(remaining) })
      } else if (reporting && state.busy) {
        progressLine = typeof state.progress === 'string' && state.progress !== '' ? state.progress : readText(t, 'progress.busy')
        const parts = [progressLine]
        if (typeof state.step === 'number' && state.step > 0) {
          parts.push(fillText(t, 'progress.stepLabel', { n: state.step }))
        }
        if (Array.isArray(state.tools) && state.tools.length > 0) parts.push(state.tools.join('、'))
        fullText = parts.join(' · ')
        shortText = readText(t, 'progress.short.busy') + (typeof state.step === 'number' && state.step > 0 ? ' · ' + fillText(t, 'progress.stepLabel', { n: state.step }) : '')
      }
      if (fullText === null || fullText === '') return null
      if (shortText === null || shortText === '') shortText = fullText
      const popoverStyle = placement === null
        ? undefined
        : { left: placement.left + 'px', top: placement.top + 'px', bottom: 'auto' }
      return h('div', {
        className: 'drg-progress-wrap' + (open ? ' drg-progress-wrap-open' : ''),
        'data-dsh-align-progress': '',
        onMouseEnter: () => setOpen(true),
        onMouseLeave: () => setOpen(false),
        onFocus: () => setOpen(true),
        onBlur: () => setOpen(false),
      },
        h('button', {
          type: 'button',
          className: 'drg-progress-trigger' + (state.busy ? ' drg-progress-busy' : '') + (state.interrupted ? ' drg-progress-interrupt' : '') + (expired ? ' drg-progress-expired' : ''),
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
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            event.stopImmediatePropagation()
            event.preventDefault()
            setHelpOpen(false)
            const button = helpButtonRef.current
            if (button && typeof button.focus === 'function') button.focus()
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
        if (saving || value === null) return Promise.resolve(false)
        const next = { ...value, ...patch }
        setSaving(true)
        setSaveError(null)
        return Promise.resolve(saveConfig(next)).then(
          () => {
            if (!alive.current) return false
            setSaving(false)
            return true
          },
          (reason) => {
            if (!alive.current) return false
            setSaving(false)
            setSaveError(errorText(reason))
            return false
          },
        )
      }

      const purposeItems = [
        ['config.purpose.restate.title', 'config.purpose.restate.desc'],
        ['config.purpose.tools.title', 'config.purpose.tools.desc'],
        ['config.purpose.time.title', 'config.purpose.time.desc'],
        ['config.purpose.visual.title', 'config.purpose.visual.desc'],
        ['config.purpose.progress.title', 'config.purpose.progress.desc'],
        ['config.purpose.interrupt.title', 'config.purpose.interrupt.desc'],
      ]

      const status = saving
        ? readText(t, 'config.saving')
        : saveError !== null
          ? readText(t, 'config.saveFailed')
          : readText(t, 'config.autoSave')

      return h('section', { className: 'drg-config', 'data-dsh-align-config': '' },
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
            h('div', { className: 'drg-card drg-settings-card' },
              h('h3', { className: 'drg-card-title' }, readText(t, 'config.settingsTitle')),
              h('div', { className: 'drg-settings' },
                h(ConfigSetting, {
                  label: readText(t, 'config.defaultOn.title'),
                  description: readText(t, 'config.defaultOn.desc'),
                  checked: value.defaultOnNewSession,
                  disabled: saving,
                  onToggle: () => update({ defaultOnNewSession: !value.defaultOnNewSession }),
                }),
                h(ConfigSetting, {
                  label: readText(t, 'config.progress.title'),
                  description: readText(t, 'config.progress.desc'),
                  checked: value.progressReportEnabled,
                  disabled: saving,
                  onToggle: () => update({ progressReportEnabled: !value.progressReportEnabled }),
                }),
              ),
              h('p', { className: 'drg-note' }, readText(t, 'config.defaultOn.note')),
            ),
            h('div', { className: 'drg-config-foot' },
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
.drg-chip-wrap {
  position: relative;
  display: inline-flex;
}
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
.drg-chip:focus-visible,
.drg-switch:focus-visible,
.drg-help-open:focus-visible,
.drg-modal-close:focus-visible,
.drg-retry:focus-visible,
.drg-progress-trigger:focus-visible,
.drg-num-input:focus-visible {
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
.drg-chip-menu {
  position: absolute;
  bottom: calc(100% + 8px);
  right: 0;
  z-index: 60;
  box-sizing: border-box;
  width: min(320px, calc(100vw - 16px));
  padding: 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-label-secondary, #ffffff) 18%, transparent);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-3, #101722);
  -webkit-backdrop-filter: blur(18px) saturate(1.2);
  backdrop-filter: blur(18px) saturate(1.2);
  color: var(--dsw-alias-label-primary, #f9fafb);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
  font-size: 12px;
  line-height: 1.6;
  animation: drg-menu-up 0.16s ease-out;
}
.drg-chip-menu * {
  box-sizing: border-box;
}
@keyframes drg-menu-up {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
.drg-menu-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.drg-menu-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.drg-menu-state {
  padding: 0 6px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.35));
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 10px;
  line-height: 1.6;
}
.drg-menu-desc {
  margin: 6px 0 0;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
  line-height: 1.55;
}
.drg-menu-time {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-secondary, #ffffff) 16%, transparent);
}
.drg-menu-time-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 8px;
}
.drg-menu-time-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #f9fafb);
}
.drg-menu-time-value {
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.drg-menu-time-desc {
  margin: 3px 0 8px;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
  line-height: 1.55;
}
.drg-menu-slider {
  display: block;
  width: 100%;
}
.drg-slider-scale {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 10px;
  line-height: 1.4;
}
.drg-menu-manual {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}
.drg-menu-manual-label {
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
}
.drg-menu-input-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.drg-menu-time-preview {
  min-width: 44px;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
  text-align: right;
  white-space: nowrap;
}
.drg-num-input {
  width: 74px;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.4));
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #ffffff) 6%, transparent);
  color: var(--dsw-alias-label-primary, #f9fafb);
  font: inherit;
  font-size: 12px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.drg-num-input:disabled {
  opacity: 0.55;
}
.drg-num-input-error {
  border-color: var(--dsw-alias-state-error-primary, #d03050);
}
.drg-num-unit {
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 12px;
}
.drg-setting-invalid {
  margin: 6px 0 0;
  color: var(--dsw-alias-state-error-primary, #d03050);
  font-size: 11px;
  line-height: 1.5;
}
.drg-menu-error {
  padding-top: 6px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-secondary, #ffffff) 16%, transparent);
}
.drg-menu-off-hint,
.drg-menu-saving {
  margin: 8px 0 0;
  color: var(--dsw-alias-label-secondary, #94a3b8);
  font-size: 11px;
  line-height: 1.55;
}
.drg-slider-input {
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  margin: 6px 0 0;
  border-radius: 999px;
  background: linear-gradient(
    to right,
    var(--dsw-alias-state-business-primary, #4d6bfe) var(--drg-fill, 0%),
    var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28)) var(--drg-fill, 0%)
  );
  cursor: pointer;
  outline: none;
}
.drg-slider-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
  border: 2px solid #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.22);
  cursor: pointer;
}
.drg-slider-input::-moz-range-thumb {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
  border: 2px solid #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.22);
  cursor: pointer;
}
.drg-slider-input:focus-visible {
  outline: 2px solid var(--dsw-alias-state-business-primary, #4d6bfe);
  outline-offset: 6px;
}
.drg-slider-input:disabled {
  opacity: 0.55;
  cursor: default;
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
  max-width: min(240px, 100%);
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
.drg-progress-expired .drg-progress-dot {
  background: var(--dsw-alias-state-error-primary, #d03050);
}
.drg-progress-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.drg-progress-popover {
  position: absolute;
  left: 0;
  bottom: calc(100% + 8px);
  z-index: 60;
  box-sizing: border-box;
  width: max-content;
  max-width: min(380px, calc(100vw - 16px));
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
  .drg-progress-trigger, .drg-progress-popover, .drg-chip-menu { transition: none; animation: none; }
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
.drg-config-heading {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
}
.drg-config-title {
  margin: 0;
  font-size: 20px;
  line-height: 1.35;
  font-weight: 600;
}
.drg-version {
  padding: 1px 8px;
  border: 1px solid var(--dsw-alias-line-secondary, rgba(128, 128, 128, 0.28));
  border-radius: 999px;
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
.drg-switch:disabled {
  opacity: 0.55;
  cursor: default;
}
.drg-chip-menu .drg-switch {
  border-color: color-mix(in srgb, var(--dsw-alias-label-secondary, #ffffff) 35%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-label-primary, #ffffff) 12%, transparent);
}
.drg-chip-menu .drg-switch-on {
  border-color: var(--dsw-alias-state-business-primary, #4d6bfe);
  background: var(--dsw-alias-state-business-primary, #4d6bfe);
}
.drg-menu-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.drg-menu-visual {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-label-secondary, #ffffff) 22%, transparent);
}
.drg-menu-visual-copy {
  min-width: 0;
}
.drg-menu-visual .drg-menu-time-desc {
  margin: 2px 0 0;
}
.drg-config-foot {
  display: flex;
  flex-direction: column;
  gap: 4px;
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
@media (max-width: 560px) {
  .drg-modal-backdrop { padding: 12px; }
  .drg-modal { max-height: 86vh; }
  .drg-modal-body { padding: 14px; }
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
          id: 'dsh-plugin-align-first',
          order: 10,
          locale: NS,
          inject: (sessionId) => ({
            execute: (command) => ctx.remote.commands.execute(sessionId, command, []),
          }),
        }, ExpertSwitch))

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dsh-plugin-align-first-progress',
          order: 20,
          locale: NS,
        }, ProgressDock))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-plugin-align-first',
          order: 300,
          label: () => '需求对齐模式',
          locale: NS,
        }, ExpertConfigPage))

        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-plugin-align-first',
          locale: NS,
        }, BundleConfigSeat))
      },
    }
  },
})
