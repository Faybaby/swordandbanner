# Sword & Banner 搜索工程

仅供仓库维护。发布目录限于 `dist/`。本目录不提供运行时接口，也不向玩家发送查询或跟踪数据。

- [审计结果及发布条件](reports/audits/2026-12-15.md)
- [策略](strategy.md) · [证据与指标](methodology.md) · [审批边界](policies.md)
- [知识库](knowledge/queries.json) · [页面](mapping/page-mapping.json) · [组件](mapping/component-mapping.json) · [内链](mapping/internal-links.json)
- [搜索数据分析](performance/search-console/README.md) · [GEO 观察](geo/strategy.md) · [实验](experiments/registry.json)
- [线上故障排查](reports/recommendations/hosting.md) · [研究记录](research-log.md) · [变更记录](changelog.md)

## 从项目根目录运行

使用 Node 24，执行 `npm ci`。现有构建使用 Sword mixed 配置。根目录的数据和配置需与选中的 profile 同步。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 原有验收后，在 Sword mixed 配置下自动离线检查 HTML、索引信号、路由清单和体积预算。 |
| `node seo/run.mjs ci` | 构建并检查数据漂移、知识库、实验、页面与映射。开发提交前及 PR 检查均使用这条命令。 |
| `node seo/run.mjs refresh` | 使用刚生成的 dist 刷新 26 份知识与映射、静态审计、GEO 基准、体积和离线实验。提交前审阅差异并更新变更记录，禁止用刷新掩盖意外变化。 |
| `node seo/run.mjs check` | 依据现有 dist 核验上述确定性结果及单元测试，不会请求线上地址。 |
| `node seo/tests/regression/search-surface.mjs /path/to/base/dist` | 对比两个本地版本的路由、锚点目标、标题、描述、H1、canonical、站点地图和爬虫设置，用于不应改变搜索入口的修复。 |
| `CHROME_PATH=/path/to/chrome node seo/run.mjs browser /path/to/base/dist` | 在同一浏览器中比较两份构建，检查 390×844 和 1440×900 的首屏、页面文本、元数据、工具和导航。省略基线目录时仅做单构建检查。 |
| `node seo/run.mjs live` | 使用 curl 7.84+ 向固定正式域名发出 8 个串行 GET。仅在发布后或定期抽查时使用。失败时逐条处理，不据此自动改动主站。 |
| `node seo/run.mjs gsc /private/export.json` | 在仓库外分别读取页面或查询与页面组合数据，结果写至标准输出。 |
| `node seo/run.mjs geo /private/runs.json` | 按平台、语言地区和 UTC 日期汇总有证据的人工观察。 |

新增文章时先在 `scripts/extraction/knowledge.mjs` 的 plans 中加入意图、问题、主题及实体。映射器只接受当前站点的规范路径。变动文章结构、语言、计算器或数据来源时，先核对提取逻辑和新证据，再刷新并复审。常规构建不会触发生产探测。

## 接入时机

常规构建读取已审阅的页面映射和跳转清单。变更受保护的网址前先取得批准，再审阅并更新快照。构建不会连接站长平台，也不会安装钩子、执行部署或启动定时任务。建议在本地提交前和 PR 中执行 `node seo/run.mjs ci`。发布预览使用浏览器对照检查，部署后运行 `node seo/run.mjs live`。每周复查线上响应与时效标记。回滚时将模板、构建命令与对应的审计快照一起恢复到上一版。

可选的提交前检查命令是 `sh seo/scripts/validation/pre-commit`。它会检查未暂存的文件变动，不安装钩子，也不改写暂存区。脚本使用当前锁文件已有的 parse5、sax、js-yaml、playwright-core 和 sharp，升级依赖时需重新验证可导入性。
