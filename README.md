# 专家模式（dsh-plugin-expert-mode）

给 DeepSeek Harness 加一个会话级的「专家模式」开关。打开后，AI 会按专家方法干活：先复述需求、等确认，再动手；主动挖出没说出口的需求；拿能检验的证据说话。每个会话单独生效，互不影响。

![输入框里的「专家」按钮](assets/screenshot-1.png)

## 用法

- 输入框模型选择器左边的「专家」按钮：点一下开启，再点关闭，当前会话立即生效。
- 命令：`/expert` 或 `/expert on` 开启；`/expert off` 关闭。旧的 `/rigor` 指令仍然可用。
- 「设置 → 专家模式」：可以设新对话默认开启（按时间段），或隐藏输入框按钮。

## 开启后会做什么

系统提示会追加六条要求：

1. 收到新需求、修改或补充，先完整复述目标、要求、限制和验收标准，等用户确认后再执行。
2. 只有用户本条消息是且仅是纯确认（如“确定”“确认”“好”，没有任何新增或补充）才可直接执行；其它情况一律先复述。
3. 用户表达不清时，给 8~12 个领域专业词并用专业语言重写需求；回答保持有结构、简洁、易懂。
4. 不做最小改动、不打补丁，先看问题本质和根因。
5. 主动挖掘用户没说出口的需求，告诉用户怎么决定、从哪拿信息、怎么检查结果；往深处做，主动说出顶级专家会做但没问的事。
6. 所有结论都拿可检验的证据说话，不只说“已完成”。

开启期间有硬门禁：用户消息不是纯确认时，工具调用会被直接拦住，复述完并等来用户确认后才放行。关闭后整段撤掉，门禁一起失效。

## 安装

- 推荐（npm）：在 DSH「插件」里添加插件，填 `dsh-plugin-expert-mode`；或命令行 `dsh plugin --profile <你的profile> add dsh-plugin-expert-mode`（插件市场里也会按 npm 包自动关联）。新发布的版本约 24 小时内可能还不会自动被装到，想立刻用就写明确版本号：`dsh plugin --profile <你的profile> add dsh-plugin-expert-mode@0.3.0`。
- 源码方式（需要本机有 git）：在 DSH「插件」里填 `github:Derrick-PENG/dsh-expert-mode`；或命令行 `dsh plugin --profile <你的profile> add github:Derrick-PENG/dsh-expert-mode`。
- 本地目录安装：在「插件」里选择本目录。
- 也可以直接把本目录作为本地链接插件加进 profile（`<profile>/package.json` 的 dependencies 写 `"dsh-plugin-expert-mode": "link:<目录>"`），再在 profile 的 `cordis.patch.yml` 里用 `id: dsh-expert-mode` 这一行配置启用。

## 配置

在「设置 → 专家模式」里改，或直接写 profile 的 `cordis.patch.yml`：

```yaml
- id: dsh-expert-mode
  config:
    showInputButton: true        # 是否显示输入框按钮
    defaultOnPeriods: []         # 新对话默认开启的时间段，[{ start, end }]，end 为 null 表示一直开
```

## 兼容性与说明

- 运行环境：DSH 0.3.x（`package.json` 的 `engines.dsh` 为 `^0.3.0-rc.1`）。
- 纯本地运行：不联网、不收集数据、不改动工具权限；只向系统提示追加规则，并在门禁开启时拦截非确认轮次的工具调用。
- 图标：`icon.svg` 与 `assets/icon.png`。

## 许可

MIT
