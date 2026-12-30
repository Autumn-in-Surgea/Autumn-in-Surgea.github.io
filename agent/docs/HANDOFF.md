# 西陆经略 / Autumn in Surgea 开发交接

当前代码版本为 **0.1**。这是离线单机的轻量回合制 4X 游戏，已经可以开局、发展城市、与 AI 对战、结算胜负、保存与读档。

## 换设备继续开发

1. 在旧设备查看 `git status --short`，用 `git add -A` 暂存源码、运行资产、锁文件、配置和 `agent/`，核对 `git diff --cached --stat` 后提交并推送。首次提交整款应用时，以完整文件清单为准。若继续已有对局，从主菜单进入「对局历史」导出存档 JSON，单独复制文件。[项目仓库](https://github.com/Autumn-in-Surgea/Autumn-in-Surgea.github.io)
2. 在新设备克隆或更新仓库到同一提交，使用 Node.js 22.12 或更新版本，运行 `npm ci` 和 `npm run dev`。Vite 开发地址固定为 `http://127.0.0.1:5173/`。如需继续旧对局，在新设备计划使用的游戏入口中打开「对局历史」，导入存档。
3. 本地开发和试玩都用 5173 端口，端口被占用时启动会报错。用 `npm test` 检查规则及生命周期回归，运行 `npm run build` 和 `npm run verify:pwa` 验证静态产物。生产版的 PWA 安装、离线启动和更新在 GitHub Pages 验收。

| 忽略项 | 用途与恢复方法 |
| --- | --- |
| `node_modules/` | 本机依赖，由 `npm ci` 按 `package-lock.json` 安装。 |
| `dist/` | 静态发布产物，由 `npm run build` 重建。 |
| `.DS_Store` | macOS Finder 生成的目录元数据。 |
| `*.tsbuildinfo` | TypeScript 增量构建缓存，下次构建可重建。 |
| `artifacts/` | 本机截图、测试存档、行动样本、旧测试工具的临时打包输出。需要保留原截图或对局时单独复制。 |

[客户端](CLIENTS.md)在 `src/client/`，与网页共用棋盘和引擎。桌面与 Android 的包只生成到 `artifacts/client/`。`artifacts/` 无需随 Git 上传。以前浏览器验收用的截图与存档样本可按需从旧设备复制。`public/` 下的标识与 PWA 图标是游戏运行资产，应随源代码提交。世界观原稿和大图在 `设定/`，Pages 工作流只上传 `dist/`。

## 已定设计

- 长局里相同用途的地形、设施和城市要能跨阵营一眼认出。城市和自然地貌约 65% 保持基础同构，约 35% 用显眼的局部造型与阵营色表达特色。地貌、18 种城外设施与 6 种物产在 [atlas](../../src/scene/atlas/plates.ts) 用等距矢量路径绘制。普通设施和物产五国共用轮廓与配色，七类任务奇观各有五种国别造型。新城（`town`）是按城址生成的立体街区，随邻接产出升档。主城（`city`）外观最高八级，发展等级继续累积。每级主楼有三款取材，见[一至六级对照](http://127.0.0.1:5173/agent/scripts/city-atlas.html?sheet=landmarks)。五级起按种子和城址分配[五种街区](http://127.0.0.1:5173/agent/scripts/city-atlas.html?sheet=study&level=8)，七、八级各有[三款近代纽约主楼](http://127.0.0.1:5173/agent/scripts/city-atlas.html?sheet=skyline)，楼型与街区单独抽取。[图集](http://127.0.0.1:5173/agent/scripts/city-atlas.html?sheet=late&nation=imperia&x=3)可追踪五座城市的升级变化。[连片预览](http://127.0.0.1:5173/agent/scripts/continuity.html)可切换五个场景和五国地貌，点按地块演示四向衔接。旧对局、撤销记录和地图草稿通过 `deserializeGame` 将 `market` 迁移为新城（`town`），将 `windmill` 迁移为谷仓（`granary`），将 `forge` 迁移为工厂（`factory`）。旧平地锯木厂移除，已取得的城市发展度保留。原伐木屋从第一笔开始作为伐木场结算，已收款次数存放在地块的 `loggingTurns`。新资产先查[棋盘识别标准](VISUAL_STYLE.md#棋盘识别标准)，用[设施图集](http://127.0.0.1:5173/agent/scripts/building-atlas.html)的单色与彩色视图核对。每次改建筑大小都要在[棋盘尺寸三档对照](http://127.0.0.1:5173/agent/scripts/building-atlas.html?compare=imperia&board=1)复核三档构件、轮廓与留白。界面和棋盘交互保持鲜明回弹。

- 故事模式新局按固定 64×64 地图生成。五国彼此相识、已探索全图。45 城全部有归属，城级为 2–4。[故事模式](STORY.md)记录首都交通、十一位人物组成的十支特殊单位、三章议案和国情。`src/game/map/storyGeography.ts` 按棋盘坐标存放地形、城址和名称。`storyStock.ts` 保存资源与遗迹，`story.ts` 应用地区风格和四角灯塔，`src/game/story/opening.ts` 配置归属、等级、道路和港口。读档保留旧地图和已探索区域，重新计算实时视野。
- [地图编辑器](../../README.md#地图编辑器)首次使用时载入五国 45 城的故事版图，另可载入六城迁址方案。恢复旧草稿优先，使用同一个 `GameScene` 渲染。城市归属、等级、迁址、辖区与地形规则在 `src/game/map/editorDraft.ts`，设施与岸线校验在 `editorBuildings.ts`。草稿单独保存到 `surgea.map-editor.v1`，支持撤销、重做和 JSON 导入导出。编辑器以全图取景，对局仍以玩家首都取景。
- 主菜单下排「工具」可打开两种编辑器。[科技树编辑器](../../README.md#科技树编辑器)从 `src/game/techDraft.ts` 复制 8 个学部、42 个节点与 42 条前置关系。初始布局与对局共用 `src/ui/techLayout.ts` 和 `TechTreeViewport`，编辑后的布局在 `src/ui/techDraftLayout.ts`。本机草稿 `surgea.tech-editor.v1` 兼容旧五类草稿，独立于对局存档。对局中点击节点查看详情，在电脑右侧或手机下方按「研究」确认。
- 自由模式用随机种子和噪声参数生成地图，允许调整地形、资源、聚落密度，以及随机、均匀或手动安排出生点。公平五国同为无科技、一级首都、一支国民步兵、可用 5 星。开局配置用 `nationalStart`，[公平地图](RULES_REFERENCE.md#开局与场景)在通用物产之外，每国最多调整首都两格内的一格空地，地形与新增物产共用该格。公平与故事共用五个国家，故事另设版图和开局配置，公平最多选四个 AI。自由模式可用五个国家之一开局，也可自定义玩家阵营名称和开局。最多十个 AI，均可分别设置名称与开局。随机地图的城市与村庄落在平地，手动出生点可从平原或森林中选取。随机地图的新局尺寸为 12×12、16×16、24×24，默认 24×24、4 个对手。
- 三种模式共用同一规则引擎。优先参考 Polytopia 普通部落公开规则，保存其轻量节奏和可预判的科技、战斗、地块、建筑语义。程序化几何模型、界面、地图和代码独立制作。科技配置见 `src/game/data/config.ts`。全部节点由 `TECHNOLOGIES` 提供，26 项生效科技由 `ACTIVE_TECHNOLOGIES` 提供。标记 `inactive` 的 16 项只记录研究和扣费。官方资料冲突、各处实现取舍和公平模式生成边界见 [规则依据](RULES_REFERENCE.md) 与 [已知差异](KNOWN_DIFFERENCES.md)。
- 间谍、游击队沿用旧档的 `cloak`、`dagger`。渗透使用行动前的占位和目标城辖区，1、3、5 级起分别召集至多 2、3、4 支。侦察船可以登陆。
- 三种模式都默认关闭快速模式。各兵种在 [UNITS](../../src/game/data/config.ts) 中独立设置训练或改装回合数 `trainingRounds` 与每回合维护费 `upkeep`。国民步兵、工兵、侦察船即时出场，炮兵和炮舰用时 3 回合，其余训练或改装用时 1 回合。[常规模式费率表](RULES_REFERENCE.md#城市与经济)列出各兵种维护费。训练与改装的维护费变化由 `getPendingUpkeep` 统一预估。即时出场的单位耗尽本回合移动和行动，延迟交付的单位到场可行动。交付前可按剩余训练比例取消退款，下单回合可改训。星星栏显示净收入和可支配余额，点开可用「超支」开关。现役部队默认预留维护费，结束回合再按出场先后扣除。新训练、改装和奖励单位的 `deployedRound` 随存档保存，出场当回合免维护费，`getDeferredUpkeep` 预告下一回合新增费用。欠费停用一回合，激活窗口过期解散。
- 世界观原文在 `设定/西陆秋色（Autumn in Surgea）· 世界观设定.md`。五国的白鹭号手记、人物信物和世界播报在 `src/game/story/dispatches.ts`。菜单和操作提示采用直接表述，减少细小的辅助文字。[世界潮汐](WORLD_TIDES.md)用于五国公平新局和故事新局。故事国情与公报只用于故事模式。首轮从温床中心出发，每 12 轮按对局种子随机换向。潮点承接上轮位置，由世界事件推动，国别修正、预报和隔潮随存档保留。事件文案作为可迭代的剧本草稿单独维护，原始世界观文档保持原样。改动优先满足可玩性、规则完整性和操作体验。
- 主菜单「继续游戏」直接进入最近一局未结束的存档，「对局历史」可查其他进度和已探索版图。快捷键和手柄参阅[操作与观景](CLIENTS.md#操作与观景)。主菜单沿用港城插画。「设置 → 声画」的界面主题默认浅色，可选深色或跟随系统。主题随本机设置保存，棋盘和国别颜色保持一致。移动沿规则层合法路径插值，攻击、受击、训练、建设和城市变化提供反馈。AI Worker 记录行动当时可见的移动路线与交火。投射物、反击和死亡按命中时刻播放；迷雾中的射手只在目标格显示来袭武器。系统偏好和游戏“减少动画”设置均可生效。详见 [界面配色与动效](VISUAL_STYLE.md)。
- 所有模式用 `Player.explored` 保存已探索地块，用 `Player.visible` 表示当前视野。单位当前视野由 `getUnitSightTiles` 合并当前位置的探雾范围和已开图地块中的满移动力可达范围，计入地形与道路，忽略单位阻挡和控制区。永久探索由 `surveyByPlayer` 等真实揭图来源增加，理想可达格只更新实时视野。采集、开发和拆除均需实时视野。已探索区的国界始终显示，各国领土同亮度。「视野」开关仅将视野外的已探索区域压暗 50%。本国城市与设有我方大使馆的外国首都各提供固定 3×3 视野。按 `rules/sight.ts` 的 `isUnitVisible` 判断他国部队，移动回放按可见区间分段。详见[视野与探索](RULES_REFERENCE.md#视野与探索)。
- 三种模式的[城市数据](RULES_REFERENCE.md#城市与经济)统一为城市发展度、人口上限和税收。发展度达到城级 + 1 时升级，溢出保留。每个发展度槽对应一个人口名额，槽内圆点表示已占用。普通部队占领聚落后立即转属。每城每回合基础税收为城级 + 1 星，另计首都、工坊、新城等收入。每座城市接通本国首都时两端各得 1 点发展度，故事开局已有连接也计入。任何模式中，敌军占路或占桥切断最后一条路线时，两端各扣回 1 点，恢复通路后补回。
- 己方城市有升级奖励时，城上方显示双箭头，结束回合入口与 `Enter` 会打开待领奖城市。按 `pendingRewardLevels` 的队首等级选择，未选项留到后续升级。每城用 `claimedRewards` 记录已领的一次性奖励，公园和近卫装甲师可重复领取。AI 通过同一规则领取，常规行动预算耗尽后仍会结清奖励。存档沿用 schema 2，旧档按开局等级与已有奖励效果补全记录。
- 「外交决议」为和平协议、大使馆、共享视野、通行权四行按钮。各决议对 AI 态度的影响参与每轮前三项排序。和约双方默认相互开放军事通行，在外交页按伙伴独立授予或收回通行权。`grantsPassage(s, from, to)` 的第一个国家是领土所有者。撤回时既有盟军可以撤离，地主仍能开发地块。视野授权与民用连接分开计算。解约后双方停火至解约方下次行动开始。AI 评估撤军、维持均势和突袭时机。六项规划偏好由离线自对弈拟合，重跑方法见 [AI 实测记录](AI_BENCHMARK.md)。
- 伐木场是唯一的木材采伐方式，焚林仍可生成农作物。道路外观按主城 1、3、5、7 级换档，允许独立拆路。公地拆路权限读取 `Tile.roadBuilder`。建筑等级在地块信息内查看。载员船名使用「木筏（炮兵）」顺序。
- 城市与驻军的升级提示分别定位。探索、占领和采集海星只在可以执行时标记在行动单位头顶，其他资源保留原有描边。伐木、改装、训练共享圆内进度弧。点击图标打开对应面板，提示只取当前可见地块，回放仅保留进度。对局界面已移除左上角事件日志与信息面板坐标。菜单、正文和地图标签使用[本地思源宋体](PWA.md#离线字体)。对局控件根据视口宽高调节，主界面采用日间港城插画，五国兵人统一布偶头身比例，详情见 [界面配色与动效](VISUAL_STYLE.md)。
- 对照原作战斗时先查兵种数值表、伤害与反击算例，以及仍需客户端回放验证的情况。[普通部族战斗核对](COMBAT_AUDIT.md)

## 代码定位

| 位置 | 维护要点 |
| --- | --- |
| `src/game/` | `types.ts` 定义状态和 Action，`data/config.ts` 管理配置，`map/` 负责种子与地图，`rules/engine.ts` 负责验证、结算和合法移动路径。规则层可独立测试。 |
| `src/game/rules/city*.ts` | `cityEconomy` 计算升级门槛、人口上限和税收，`cityRates` 提供连接增益与航程，`cityStats.getCityStats` 汇总城市数据。存档字段 `City.population` 表示发展度。详见[开发入口](STORY.md#开发入口)。 |
| `src/game/story/` | `opening.ts` 设置初始国境，`roadCuts.ts` 为三种模式判断占路和断路点。道路通行见 `rules/roadAccess.ts`，首都路网见 `rules/waterConnections.ts`，发展度增减见 `rules/engine.ts` 的 `updateConnections`。`chapters.ts` 存放剧情，`campaign.ts` 结算任务与外交影响，`heroes.ts` 定义人物和特效。图集和生成记录见[人物美术](STORY_ART.md)。 |
| `src/nations/` | 每国维护中英文名、首都、开局配置、提示、徽章、棋盘色、模型和地块变体。地块变体开图时绑定坐标并保存，新局按初始据点分配五国地貌，旧档保留地块 ID。见 [国别包说明](../../src/nations/README.md)。 |
| `src/game/ai/` 与 `src/workers/` | AI 经同一 Action 接口行动。三档均优先填补敌军即将进驻的空城，普通及困难档还会在来敌逼近或已知边境附近预防性驻守。普通档会权衡攻占城市的长期收入、行军时间与风险，并预测研究后的开发、城市升级、兵种训练和维护费。简单档偏重眼前收益。困难档复用普通档决策，只有正常产出的 AI 本国首都每回合额外收入 1 星。三档都受行动预算约束。注意维持迷雾下的知识边界、Worker 的取消与重试能力。 |
| `src/game/rules/relations.ts` 与 `src/game/ai/diplomacy.ts` | 前者保存有方向的交往记录并在整轮交接时结算态度。后者评估提议、答复、设馆和撤军，解约目标由 `src/game/ai/treatyStrategy.ts` 评估。`src/ui/DiplomacyPanel.tsx` 显示他国对玩家的态度。规则见[外交与结束对局](RULES_REFERENCE.md#外交与结束对局)。开局扩张、守城和外交的对照方法见 [AI 实测记录](AI_BENCHMARK.md)。 |
| `src/workers/visibleMove.ts` 与 `src/store/actionPlayback.ts` | 移动只记录连续可见的路径，单格也保留进出标志。镜头取目击位置。`combatEvents.ts` 按行动记录战斗与其他效果。回归见 `visibility-playback.test.ts`。 |
| `src/store/` | Zustand 驱动逐步行动。Worker 给出命令计划，主线程逐条结算，可见动作等场景确认播放完成。事件弹窗等待玩家确认，未读提示随存档保存。切换对局会取消旧计划。`save.ts` 验证 `autumn-v2` JSON 和状态引用。 |
| `src/scene/` | R3F 地图、程序化模型、裁剪和动画。场景读取每一步的前后快照，按渲染时钟播放可见动作，结束即推进。大地图的基础地块用实例化渲染，精细模型按视窗加载。海面、平地、山地的三级落差统一配置在 `terrainElevation.ts`。谷仓、工厂和新城显示自己的邻接等级，在 0、3、6 级切换图样。其他设施与道路随主城在 1、3、5 级换档。施工图层跟随行动时钟。 |
| `src/ui/`、`src/styles/` 与 `src/App.tsx` | 开局、HUD、科技面板、设置、输出反馈和输入。改动后检查桌面与窄屏布局，以及棋盘和平移、缩放是否正常。 |
| `src/pwa/` 与 `vite.config.ts` | Workbox 生成生产缓存，包含 AI Worker。安装与更新状态由前端统一管理，点击“更新并重启”时先保存。相对资源路径和 PWA 作用域支持项目子目录。 |
| `agent/docs/` | 设计取舍、规则参考、部署和验收记录。 |
| `agent/tests/` | `npm test` 执行的 Vitest 回归断言。地图提示见 `map-badges.test.ts`，升级、读档和 AI 领奖见 `city-upgrade-turn.test.ts`，战斗核对样例见 `combat-audit.test.ts`。 |
| `agent/scripts/` | `npm run verify:pwa` 检查离线资源，`npm run bench:ai` 测量 AI 性能。在开发服务器打开[五国沙盘](http://127.0.0.1:5173/agent/scripts/board-atlas.html)可切换城市与兵种，不影响存档。同目录下的 `figure-atlas.html`、`city-atlas.html` 和 `terrain-atlas.html` 逐项展示资产。 |

## 离线与发布状态

开发与 Pages 共用同一套游戏代码。开发模式使用热更新。安装版从 Pages 下载静态构建，首次缓存完成后可离线运行。存档按协议、主机和端口隔离。不同设备、浏览器资料及不同地址之间通过已导出的 JSON 搬运对局。

`src/store/matchArchive.ts` 在 IndexedDB 的 `four-shades-of-autumn.matches` 中按对局 ID 同时写入 `summaries` 和 `saves`，列表只读摘要。开局和导入都分配新 ID。玩家命令、可见行动、回合交接、事件确认、终局和退回菜单都会自动保存。PWA 更新会等待写入完成。

`localStorage` 的 `four-shades-of-autumn.save.v2` 保留最近一次同步备份，刷新时核对时间并校验进度后补写。旧版最后一局按开局设置匹配一条历史记录，未匹配到的旧记录保留「仅种子」。`four-shades-of-autumn.match-history.v1` 的十条上限只适用于开局设置记录，完整存档独立保留。IndexedDB 无法打开时尝试分局写入本地存储，保存失败时应在关闭窗口前导出。

推送到 `main` 会触发 `.github/workflows/deploy-pages.yml`，先安装依赖、跑测试、构建和校验缓存，再发布 `dist/`。目标站点为组织的根地址 `https://autumn-in-surgea.github.io/`。仓库 Pages 的发布源使用 GitHub Actions，保留手动发布入口。明细见 [部署指南](DEPLOYMENT.md) 与 [PWA 运维](PWA.md)。

规则、生产构建与离线缓存由 GitHub Pages 工作流验证。Chrome 桌面和触屏视口覆盖城市升级与晋升提示、训练中止退款、星星预算和单位特性弹窗。验收界面时，检查固定主题能否独立于系统外观，跟随系统能否在对局中实时切换，以及离线重启后能否恢复选择。规则测试覆盖快慢模式完成征服和慢速 64×64／10 AI 行动回放。以往另验证过二次点选换位、领地提示、生产版占领、断网读档推进回合及完整离线对局，系统安装及独立窗口启动由用户确认。其他记录见 [验证记录](VERIFICATION.md)，AI 调优可对比 [AI 基准](AI_BENCHMARK.md)。
