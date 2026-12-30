# 国家资源包

每国一个目录。规则、地图和 AI 通过 [registry.ts](registry.ts) 读取国家资料，棋盘和开局预览通过 [models.ts](models.ts) 选择模型与地貌。下表中的特色造型沿用现有兵种 ID 和数值。

| 国家目录 | 棋盘色与徽记 | 城市地标 | 兵人和舰船辨识点 |
| --- | --- | --- | --- |
| [帝国](imperia/) | 靛紫、殿宇 | 辽宋木构、青岛街角旅馆、汉口商埠、沪津商厦 | 金边翼帽，盔侧有金翼红珠徽 |
| [狄忒弥亚](determia/) | 钴蓝、立方体 | 暖灰混凝土、架空钟楼和锯齿形采光顶 | 铜章大檐帽，工兵护板带立方体徽，舰船有木甲板和铜箍烟囱 |
| [诺斯塔](nosta/) | 明黄、松树 | 木构会馆、陡山墙与球顶钟楼 | 毛皮帽，翼骑兵骑白马 |
| [艾达](ida/) | 绯红、火焰 | 浅色拱廊、珊瑚红圆顶与双塔 | 羽饰贝雷帽，猎兵有双飘带 |
| [铃亚](rina/) | 翡翠绿、风帆 | 层叠灯楼与观测仪环 | 双角航海帽，侦察船两侧有浮架 |

## 国家资料和归属

- 各国的 `index.ts` 维护名称、首都、配色、`modelSet`、`terrainVariant` 和图片路径。`opening` 记录开局科技、单位、星星、首都等级及历史开局资源配置。公平新局统一使用 `nationalStart`，国别物产由地图生成器在合适空格上安排。`notices` 保存开局与初次接触提示。调整造型时保留这些开局配置。
- 城市、设施徽饰和单位随当前所有者换装。城市屋面与界面使用 `color`，边界、设施和棋子的阵营色使用 `boardColor`。旧档中的五国按国家 ID 取当前模型色，自定义势力通过 `danubian` 使用帝国造型和自己的颜色。
- 地貌与中立村落随地块。新地图按最近的初始据点分配 `terrainVariant`，自定义势力采用帝国地貌。易主不改变地块变体。旧档保留原有 ID，缺少该字段时补为 `imperia`。

## 修改模型

各国的 `models.ts` 仍导出 `models` 和 `terrain` 供模型接口使用。对局中城市、新城和单位使用立体模型，地貌、物产及其余设施由 [atlas](../scene/atlas/plates.ts) 绘制，图集预览与棋盘共用原画。

| 目标 | 文件与入口 |
| --- | --- |
| 兵人 | [\_shared/pawns/](./_shared/pawns/) 缓存主体与阵营色两个网格。`sculpt.ts` 定义配色和几何，`body.ts` 装配身体，`arms.ts` 按手部位置调整肘和衣袖。 |
| 头部 | `head.ts` 组合统一脸模、`hair.ts` 发型和各国 `headwear.ts` 帽饰。`serviceHats.ts` 提供工兵头灯帽、突击步兵钢盔和军官大檐帽。`face.ts` 绘制表情。 |
| 陆军 | `land.ts` 按 `SOLE_Y` 对齐地面，组装炮兵。`equipment.ts` 定义步兵持物、握点和弹道起点。`cavalry.ts` 装配轻骑兵的马刀及翼骑兵（`knight`）的羽翼与骑枪。`infantryTank.ts` 装配近卫装甲师（`giant`）的步兵坦克和车长。 |
| 棋盘显示 | [unitMetrics.ts](../scene/unitMetrics.ts) 统一尺寸，[unitModels.tsx](../scene/unitModels.tsx) 将兵人和舰船缩至 0.9 倍。[UnitShadow.tsx](../scene/UnitShadow.tsx) 批量绘制陆地单位的贴地软阴影。 |
| 舰船 | `_shared/pawns/fleet.ts` 装配七种船型。各国 `fleet.ts` 提供旗帜 `pennant` 和甲板建筑 `deckhouse`。 |
| 城市 | 各国 `landmark.ts` 保留一至六级原款。[一、二级](./_shared/danubian/earlyLandmarks.ts)、[三、四级](./_shared/danubian/civicLandmarks.ts)、[五、六级](./_shared/danubian/bundLandmarks.ts)每级另增两种，详见[同城址主楼对照](http://127.0.0.1:5173/agent/scripts/city-atlas.html?sheet=landmarks)。[\_shared/danubian/](./_shared/danubian/) 的 `cities.ts` 组合村落、主楼、首都旗与城墙，`cityPlan.ts` 根据地图种子、城址与等级分配地块和楼型，`cityBlocks.ts` 搭建街区，`cityMasonry.ts` 提供共用构件与配色。[狄忒弥亚街楼](determia/blocks.ts)另含仓库、门楼和角楼。[districts.ts](./_shared/danubian/districts.ts) 在五级起搭建仪典广场、双塔商埠、新旧街巷、花园会馆或中央车站。[skylineLandmark.ts](./_shared/danubian/skylineLandmark.ts) 为七、八级各提供三款老纽约风格主楼，按城址种子和外观等级单独抽取。九级起沿用八级外观。 |
| 设施 | [works.ts](../scene/atlas/works.ts) 绘制工场、农场、采掘与水工设施，风叶独立旋转。[civic.ts](../scene/atlas/civic.ts) 绘制神庙和公共台座。[wonders.ts](../scene/atlas/wonders.ts) 根据所有者绘制七类任务奇观。谷仓、工厂和新城在自身 0、3、6 级换档，其他设施沿用城市 1、3、5 级三档。 |
| 新城 | [satellite.ts](./_shared/danubian/satellite.ts) 复用城市的 `streetHouse` 和国别釉色，种子与城址决定街口、主店、店屋开间和屋顶，升档沿着广场逐栋扩建。 |
| 地貌 | [terrainColors.ts](terrainColors.ts) 管理格面颜色。[land.ts](../scene/atlas/land.ts) 根据原生地区、布局和施工状态绘制树木及山脊。[goods.ts](../scene/atlas/goods.ts) 负责六种物产及采集图层。[continuity.ts](../scene/atlas/continuity.ts) 绘制同类地块的衔接细节，[JoinedScenery](../scene/JoinedScenery.tsx) 批量绘制共边。 |

## 徽记、肖像与图集

从仓库根目录运行 `npm run dev`，浏览器工具直接渲染当前模型。

- [故事兵人图集](http://127.0.0.1:5173/agent/scripts/story-figures.html) 按人物 ID 展示专属兵人和登船造型。角色配色、头部及服装见 `_shared/pawns/storyPalette.ts`、`storyHead.ts` 和 `storyCostume.ts`。[原画与输出方式](../../agent/docs/STORY_ART.md)
- [兵人图集](http://127.0.0.1:5173/agent/scripts/figure-atlas.html) 可以切换兵种。更新选国页时，选择「各国初始兵种」，点选各国兵人，将 256 × 256 的透明 PNG 保存为对应目录下的 `portrait.png`。
- [设施图集](http://127.0.0.1:5173/agent/scripts/building-atlas.html) 对照五国 19 类设施，可切换三档、远景与单色。按[棋盘识别标准](../../agent/docs/VISUAL_STYLE.md#棋盘识别标准)核对共用造型与国别细节。
- [城市图集](http://127.0.0.1:5173/agent/scripts/city-atlas.html) 并排展示五国村落与各级城市，可输入地图种子与从零开始的城址坐标，切换近远景、首都旗与城墙并保存 PNG。
- [地貌图集](http://127.0.0.1:5173/agent/scripts/terrain-atlas.html) 展示四种林地和山岭布局、六类资源、遗迹与灯塔。可切换远景模型。
- [insignia.mjs](../../agent/scripts/insignia.mjs) 保存徽记矢量原稿。运行 `node agent/scripts/insignia.mjs` 会重写五国的 192 × 192 `logo.png` 和 `public/icons/` 下的安装图标。重绘时需让 Node 能加载 `sharp`，可通过 `NODE_PATH` 指向其所在的 `node_modules`。常规构建直接使用仓库内的 PNG。

## 添加国家与验证

1. 在 [types.ts](types.ts) 扩充 `NationId`，保留已发布 ID 供读档使用。复制国家目录，更新资料、徽记和肖像，并在 `registry.ts` 的 `registered` 登记。加入故事模式还需在 [storyGeography.ts](../game/map/storyGeography.ts) 指定首都。
2. 在 `models.ts` 的 `MODEL_SETS` 和 `TERRAIN_ASSETS` 注册新入口。为兵人登记 `uniforms`、`milliners`、`ports`，为建筑补齐 `finishes`、`landmarks`、旗面、街屋和设施徽饰。新增地貌时同步配置格面、林木、山岩及施工变体。
3. 运行 `npm test`、`npm run build` 和 `npm run verify:pwa`。[回归测试](../../agent/tests/) 中的 `national-units`、`national-cities`、`national-improvements` 检查五国模型差异与棋格边界，`terrain-sculptures` 和 `faction-assets` 覆盖地貌、归属与读档。最后用[五国沙盘](http://127.0.0.1:5173/agent/scripts/board-atlas.html)和各类图集检查小尺寸下的轮廓和配色。
