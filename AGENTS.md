# dsh-plugin-expert-mode（包名 dsh-plugin-align-first）· 项目约定

- DSH 插件，宿主端在 `index.js`，前端在 `client.js`，文案在 `locale/`、`README.md`、`README.en.md`、`package.json`。
- 改完要同步：中英文 README、`locale/zh.json`、`locale/en.json`、`package.json` 的 description 和版本号、配置页文案（`client.js`）、CHANGELOG。
- npm 包名和插件 id 是 `dsh-plugin-align-first`；GitHub 新仓库 `Derrick-PENG/dsh-plugin-align-first`。旧仓库 `dsh-plugin-expert-mode` 保留旧版本，不再更新。
- 本机 profile 以软链接方式加载本目录（`~/.dsh/profiles/desktop/node_modules/dsh-plugin-align-first`），改完插件代码后需要重载/重启 DSH 才会生效。
- 「需求对齐模式」：工具只用于调研分析，不限类型次数；每轮从用户新消息开始计时，只约束调研和复述阶段；超时拦工具；纯确认后先把完整需求再完整说一遍再直接开工，执行阶段不计时。
- 「边做边汇报」是按需开启的全局能力（设置页开关，默认关）：关闭时系统提示不注入该段、进度门禁不拦截；开启后所有会话生效，不看 `active`。
- 「画图说明」是会话级开关（默认关），在按钮菜单里切。
