# 站内答案搜索 V2.2

## 玩家如何使用

首页横幅与计算器之间只显示搜索输入和通过筛选的 Popular searches。标签按长度排列，窄屏自动换行。点击标签会把原查询填入搜索框。未启用脚本时，首页、攻略目录和搜索页的推荐标签仍能直接进入正文锚点。全站页头和阅读模式支持放大镜及斜线快捷键。

空搜索框聚焦时显示本设备最多八条已提交／选中查询的历史，一键清空，不写入未提交的逐键输入。输入联想同时支持经核验的标题或别名的一次字母拼写纠正。

输入后默认显示最多四个结果，按类型过滤或点 Show more 继续查看。方向键移动，Enter 访问，Esc 收起。输入框首次聚焦或输入时才请求静态索引。标题、正文、图片、Wiki、FAQ 和计算器保留在独立页面。带参数的搜索页沿用 `/search/` 的 canonical 和 `noindex, follow`。

## 每周复核推荐词

1. 先构建当前分支，确认所有文章和审核状态已更新。在项目外选择私有输出目录。使用 Google Search Console 的只读 OAuth 访问令牌时，从私密环境注入 `GSC_ACCESS_TOKEN`。接入已授权的只读连接器时，可以给 `scripts/collect-search-demand.mjs` 的 `collect(get, now)` 传入分页读取函数。两种方式均不向 Google 提交页面。
2. 执行下列命令之一。第一条读取 Search Console。第二条重放上次采集的完整快照，示例文件名须替换为本周实际文件。原始快照、复核 HTML 和明细 JSON 均留在项目外。

```bash
npm run search:refresh -- --out ../gsc-private
npm run search:refresh -- --input ../gsc-private/YYYY-MM-DD.json --out ../gsc-private
```

3. 查看 `*-review.html` 与 `*-review.json`。逐词核对真实意图、落地页和目标段落。已有答案难找时前置答案或修正内链。答案过时先改原文。独立需求缺少答案时记录内容缺口。来自其他游戏、无关或无法消歧的查询不自动展示。
4. 核对候选词后加上 `--apply` 重放同一快照。更新仅写入 `src/data/recommended-queries.json`。每个意图保留原词、短标签、别名、问题 ID、URL、锚点、顺位和数据更新日。脚本拒绝回写早于现有配置的日期。新意图需先在 `src/data/search-policy.json` 中绑定经过核实的记录和别名，再重放。正常换词无需改搜索组件。
5. 执行构建与测试，检查公开配置和差异，按站点既有发布流程交付。不要上传原始导出、访问令牌或复核表。

```bash
npm run search:refresh -- --input ../gsc-private/YYYY-MM-DD.json --out ../gsc-private --apply
npm run build
npm run search:test
node tests/search.mjs
node tests/knowledge-browser.mjs
node tests/home-layout.mjs
```

浏览器测试读取 `CHROME_PATH`。另用 `node scripts/preview.mjs` 启动构建目录，在本机 3000 端口运行主题、工具与旧版导航回归。所有测试样本在本机运行。

## 统计口径与门槛

- 以 Search Console 的 `final` Web 搜索和美国太平洋日历日为准。先查询日期维度，取最近返回数据的已结算日。1、2、7、28 日窗口各与前一个等长区间比较，明细严格对齐原查询、原落地 URL、国家和设备。缺失行保持空值。额外的逐日、逐词、逐页数据只用于核对点击分布。
- 站点总量取日期维度，单独读取美国市场。候选量取查询维度，同义词合并后按曝光加权计算排名，按合计点击除以合计曝光计算 CTR。不能把多维报表与查询总表相加。Google 隐去部分查询，站点曝光不能代表市场搜索量。
- 当前站点的可调起始门槛列在下表。热门、机会、潜力各自保留名额。先判热门，再将达到潜力门槛的零点击需求放入潜力池，最后判定机会。每个意图、问题 ID 和落点只展示一次，数量不足时留空。占位词优先取有可核实内容的游戏主题，再按配置补足三个示例，示例不计入推荐数据。

| 类别 | 近 28 日筛选条件 | 默认名额 |
| --- | --- | --- |
| 热门 | 至少 3 次点击，分布在至少 2 天，近 7 天有点击 | 3 |
| 机会 | 至少 10 次曝光，平均位置在 3 至 10 之间 | 2 |
| 潜力 | 独立需求至少 20 次曝光且没有点击 | 1 |

## 事实来源和索引

`content/*.md` 提供实证段落、表格、前置条件与 FAQ。工资和食物基准来自现有工具配置。更新资料时检查单页验证版本和出处。涉及存档截图时只说明所示例子。建城、副官、热键和崩溃排查在实机核对完成前保留提示，不参与推荐。需复核的范围由 `src/lib/knowledge-build.ts` 指定。

构建阶段从同一组记录生成 `src/data/kb/` 的五份快照及 `public/search-index.json`。问题、工具入口和 Wiki 入口共用可定位的答案 ID。实体与指南示例各自保留来源。关系指向原段落。页面附带步骤与前置条件。来源记录版本、核对日和证据状态。搜索会合并指向同一答案的问法，旧的 FAQ 锚点继续有效。构建检查推荐首条、链接、图片与步骤的真实落点，失败时应先检查原文及其 ID。新增英文词形或拼写纠错见 `src/lib/rank.ts`，排序不读取 GSC 流量。

## 站内反馈和复盘

`guide:event` 用于本地回归。当前 GA4 ID 未配置，只有本地 QA 事件；后续只有站点已配置 GA4、`gtag` 可用且明确同意时才转发，尚无正式采集数据。输入暂停 750 毫秒或点击结果后按搜索 ID 记一次 `view_search_results`，携带 `search_term`、`result_count` 和 `search_id`。疑似联系方式或网址的词会被移除。推荐点击用 `query_click`，零结果用 `zero_result`，结果点击用 `card_click` 并记录 `target_url`。目录过滤、GA4 自动采集和旧事件缺少搜索 ID 时单独排除，避免重复统计。

```bash
npm run search:feedback -- ../gsc-private/events.ndjson
```

支持本地事件 JSON 数组及 GA4 BigQuery 导出的 JSON 行。没有有效观测时输出 `pending` 与空比率。搜索成功率按有结果的搜索次数除以总搜索次数计算。结果点击率按产生过结果点击的不同搜索 ID 数除以总搜索次数计算。点击不能证明问题已解决。优先复查频繁零结果的拼写、别名与答案缺口，再对照落地页更新前后的同词同页同市场表现。
