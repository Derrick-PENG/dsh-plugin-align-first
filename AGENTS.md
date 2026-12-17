# dsh-plugin-expert-mode · 项目约定

- DSH 插件，宿主端在 `index.js`，前端在 `client.js`，文案在 `locale/`、`README.md`、`README.en.md`、`package.json`。
- 改完要同步：中英文 README、`locale/zh.json`、`locale/en.json`、`package.json` 的 description 和版本号、配置页文案（`client.js`）。
- 本机 profile 以软链接方式加载本目录（`~/.dsh/profiles/desktop/node_modules/dsh-plugin-expert-mode`），改完插件代码后需要重载/重启 DSH 才会生效。
- 「边做边汇报」是全局能力：不开专家模式也生效，系统提示和进度门禁都不看 `active`；专家模式只保留复述确认和打断处理。
