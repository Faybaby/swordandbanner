# 攻略证据核对 · 2026-12-22

本轮对照了 Steam 美国区英文商店、Bitrot Games 在 Steam 发布的公告、SteamDB 对应的旧公告存档和仓库实机画面。没有启动游戏或读取玩家存档。以下版本代表可核验的公开记录。攻略页头的 0.4.11 表示本轮复核范围，文中的早期数值保留各自的原始出处。更新时先核对新版公告和游戏界面，再修改对应稿件或计算器数据。

## 公开版与试玩版

- [正式版 App 4574370](https://store.steampowered.com/app/4574370/Sword_Banner/) 的美国区商店接口返回 `coming_soon: true` 和 `Q1 2027`。未公布具体日期。[Demo App 5533850](https://store.steampowered.com/app/5533850/Sword_Banner_Demo/) 返回 `coming_soon: false` 和 `Dec 3, 2026`。
- [12 月 3 日发布公告](https://steamcommunity.com/games/4574370/announcements/detail/685272339021038364) 明确提到含两个非玩家阵营的沙盒岛，以及可选人类与哥布林的自定义战斗。两份商店长描述都提到五个种族。只有发布公告能直接界定该模式在 Demo 的可用阵容。
- [12 月 5 日 0.4.9](https://steamcommunity.com/games/4574370/announcements/detail/685272339021039162) 增加胜利界面分配战利品时的凝聚力显示。[12 月 8 日 0.4.10](https://steamcommunity.com/games/4574370/announcements/detail/685272339021040990) 涉及战斗速度、部署预设和驻军保存修复。
- [12 月 14 日 0.4.11](https://steamcommunity.com/games/4574370/announcements/detail/678517573151623247) 是本次查到的最新公告。日期由 Steam 新闻时间戳转为美国太平洋时间。安装版本、后续未公告的热修补丁和存档差异仍需从游戏界面确认。

## 逐页证据

正文以短答案开头。每篇稿件在 `sources` 字段列出对应资料，FAQ 单段问答同时用于检索。原始试玩公告来自 Steam News 公开接口的 App 4957080，旧版社区详情可能返回错误页，正文链接指向本次核过内容的 SteamDB 存档。查阅时可使用 [Playtest 公告数据](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=4957080&count=100&feeds=steam_community_announcements) 和 [正式游戏公告数据](https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=4574370&count=100&feeds=steam_community_announcements)。

| 攻略编号 | 已核对的出处及范围 | 保留的边界 |
| --- | --- | --- |
| 01 工资 | [0.4.0](https://steamdb.info/patchnotes/26442483/) 五档人类工资，[0.2.0](https://steamdb.info/patchnotes/24480761/) 警告与工资控制。示例取自 HUD 524 银、16 银/日 | 未发布具体工资倍率。哥布林旧工资减半不能据此推算成当前人类的一半 |
| 02 补给 | 0.2.0 士气低于 -10 时夜间逃兵，0.4.0 的食物公式，0.4.11 的谷物与伤员修正 | 每单位供应 15 人仅作旧公式估算。实际天数看 HUD |
| 03 早期收入 | Seaton 实机委托 240 银，日薪 27 银。[0.4.7](https://steamdb.info/patchnotes/27095867/) 赎金上限和 0.4.11 任务俘虏二次确认 | 0.4.0 的 250–2,000 银属于佣兵委托背景，不能套用至每一项城镇工作 |
| 04 招募 | [0.1.5](https://steamdb.info/patchnotes/24342651/) 预选与确认，[0.3.1](https://steamdb.info/patchnotes/24702163/) 招募界面升级路径，[0.4.2](https://steamdb.info/patchnotes/26959852/) 移除特产，0.4.11 招募来源提示和工人变动 | 旧截图展示了具体名单，不能承诺某镇必刷骑士。同规模村庄的示例也不同 |
| 05 攻城 | 0.4.0 攻城器械价格及工坊，0.4.2 新地图，0.4.10 部署预设，0.4.11 禁运限制 | 早期三个地名保留历史标签。新地图应在存档里核对 |
| 06 驻军 | 0.4.0 基础上限和兵营、超员顺序与围城停补，0.4.2 建造价格和每日补员，0.4.7 装备短缺，0.4.10 与 0.4.11 的丢兵修复 | 驻军人数与每日补充人数分开。城市缩小后如何处理超员没有细节。地图截图仅说明场景 |
| 07 升级 | 仓库 Units 图直接显示三条分支，0.4.2 装备提示，Steam 商店图显示弓兵有足够 XP 但缺头盔、弩、锁子甲 | 仅收录画面可辨识的分支。未推算全兵种所需物品 |
| 08 佣兵 | 0.4.0 原始 60 天和每日聘金，0.4.11 改为支付全部工资并额外给每人 5 银 | 按实际合约核对期限与发放时间。未推测不完整周期的结算方法 |
| 09 Demo | 上述商店记录与发布公告 | 正式版计划和公开 Demo 已确认功能分别列明 |
| 10 伤兵 | 0.4.0 恢复时间与 Field Surgeon 两级效果，0.4.2 草药按钮，0.4.11 伤员进食 | 组合加速倍率有待验证 |

## 待实机复核的四篇预览攻略

11–14 的 `verifiedVersion` 记录这次对照公告的目标版本，尚未完成实机复核。发布前在 Demo 0.4.11 核实下列项目，记录客户端版本、存档条件和操作结果。

| 攻略 | 已核对 | 发布前实测 |
| --- | --- | --- |
| 11 建城 | 0.4.7 开放建城，0.4.9 限制不可达地块，0.4.11 调整粮食与人口。派出 100 人、40 木、24 石、75 面包来自 [Steam 玩家原帖](https://steamcommunity.com/app/4574370/discussions/0/568179071588015108/#c568179071588039988) | 在 Factions 记录生效的建城清单，检查面包是否可替代，分别尝试平地、树林和河对岸。150 人为预留护卫的示例 |
| 12 副官 | 0.4.0 老兵及特性、0.4.2 晋升按兵种阶位解锁，旧 Units 图和 [0.4.9 操作记录](https://swordandbanner.wiki/guide/promote-lieutenant/) 显示星标 | 比较同阶老兵和新兵、已解锁和未解锁的星标，确认特性适用对象和能否叠加 |
| 13 热键 | Steam HUD 可见 F2–F5，开发者说明 X 与 F，0.4.10 与 0.4.11 更新预设。右键拖拽、R 和 C 来自 [0.4.9 二手资料](https://swordandbanner.wiki/controls-hotkeys-reference/) | 默认键位下逐行比对，分别测试普通战和攻城战预设，区分 Shift 选路与时钟变速 |
| 14 故障 | 0.4.9 特定主菜单及教程崩溃，0.4.10 桥边卡住，0.4.11 预设改名与岗位说明。[Linux 原生日志](https://steamcommunity.com/app/4574370/discussions/0/568178748713770751/)有实报 | 保留复现存档，在不同平台查实际路径。Windows 与 macOS 的日志位置按 Godot 默认值推断，Proton 未确认。新岗位说明不能证明所有占城岗位异常均已解决 |

## 截图出处与条件

仓库原有 JPG 的来源见 [IMAGE_MAP.json](../IMAGE_MAP.json)。本次按图读出 Thornholt Village、Linden Town 和 Units 面板，订正旧稿中 Linden 的拼写。这些画面无法确认拍摄版本，按历史示例展示。正式授权和实测记录独立管理，未取得新的权利证明。复用时保留游戏和原始创作者署名，发布前核对第三方视频截图和游戏素材的可用范围。

下表为本轮本地化的 Steam 商店实图，保留原始 1920 × 1080 像素并转为 WebP。版权归原权利人，原图取自 Bitrot Games 的 Steam 商店图库，仅用于对应攻略的说明和评论。Dunholme、Factions 地图及战场编组栏来自 Demo 图库。其余六张来自原站已有的外链。截图只佐证图中可见内容，未标明精确版本。

| 文件（public/images/guides/） | Steam 图库原图 | 用途 |
| --- | --- | --- |
| steam-dunholme.webp | [App 5533850 · 44a915](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5533850/44a915cde05ae83a73a9cbea51fbedecdc7d11b6/ss_44a915cde05ae83a73a9cbea51fbedecdc7d11b6.1920x1080.jpg?t=1796333257) | 村庄招募与已拥有单位的区分 |
| steam-siege.webp | [App 5533850 · d8686b](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5533850/d8686bbac73b35b08e8252cf56e3f582d4d8a6d5/ss_d8686bbac73b35b08e8252cf56e3f582d4d8a6d5.1920x1080.jpg?t=1796333257) | 攻城战场 |
| steam-settlements.webp | [App 4574370 · 67353d](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4574370/67353d7084543c75846b6af1832668c1218cb342/ss_67353d7084543c75846b6af1832668c1218cb342.1920x1080.jpg?t=1796333250) | 聚落与大地图 |
| steam-upgrade-gear.webp | [App 4574370 · 04271d](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4574370/04271da70ffe6f7566ec029e10edb545e078672e/ss_04271da70ffe6f7566ec029e10edb545e078672e.1920x1080.jpg?t=1796333250) | 升级所需装备 |
| steam-territories.webp | [App 4574370 · dc98e8](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4574370/dc98e82dae6ded56cb87f6c7cecbe30062e98ddd/ss_dc98e82dae6ded56cb87f6c7cecbe30062e98ddd.1920x1080.jpg?t=1796333250) | 阵营领地 |
| steam-battle.webp | [App 4574370 · 3fb394](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4574370/3fb394700560099b3dfb8efaca73d8d40edd62ef/ss_3fb394700560099b3dfb8efaca73d8d40edd62ef.1920x1080.jpg?t=1796333250) | 战斗示例 |
| steam-crossing.webp | [App 4574370 · ef4afa](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4574370/ef4afad3717cf11dedd5439d2ce888dfb58d9da3/ss_ef4afad3717cf11dedd5439d2ce888dfb58d9da3.1920x1080.jpg?t=1796333250) | 渡河会战 |
| steam-founding.webp | [App 5533850 · a6ef8b](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5533850/a6ef8b38b19429eecd7bc79d43c3c7512dc8049c/ss_a6ef8b38b19429eecd7bc79d43c3c7512dc8049c.1920x1080.jpg?t=1796333257) | Factions 入口、路线与地图速度 |
| steam-formations.webp | [App 5533850 · 8cb244](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5533850/8cb244697df8ddd971516e12b6fa05edc90b2194/ss_8cb244697df8ddd971516e12b6fa05edc90b2194.1920x1080.jpg?t=1796333257) | F2–F5 分类、战场编组与 X 攻击移动 |

补充当前存档实测时请沿用 [Demo 验证记录](demo-checks.md)，记录版本、操作条件和画面。
