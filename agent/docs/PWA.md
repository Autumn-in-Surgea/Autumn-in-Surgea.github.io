# PWA 部署和验证

本项目使用 `vite-plugin-pwa` / Workbox 生成 Service Worker。游戏规则、AI Worker、模型和音效均在本地执行；部署服务器只负责首次下载和版本更新。

## 构建与部署

```bash
npm ci
npm run build
npm run verify:pwa
```

本地打开 `http://127.0.0.1:5173/` 试玩。开发服务器的 Service Worker 关闭，从而避免缓存掩盖源码修改。发布工作流校验 `dist/` 后将其上传至 GitHub Pages。在正式 HTTPS 地址验证安装、离线能力和更新。[正式站点](https://autumn-in-surgea.github.io/) · [部署指南](DEPLOYMENT.md)

构建支持站点根目录和以 `/` 结尾的子目录。manifest 的 `id`、`scope`、`start_url` 和静态资源均使用相对路径。

服务器应给 `sw.js`、`index.html`、`manifest.webmanifest` 设置需要重新验证的缓存策略（例如 `Cache-Control: no-cache`）；带内容哈希的 `assets/` 文件可以长期缓存。更新时应先发布资源文件，最后发布页面和 Service Worker，并暂时保留旧版本带哈希的资源，以兼容仍在运行的页面。

## 安装和离线使用

1. 在线打开 GitHub Pages 站点，等待“可离线使用”。此状态表示 Service Worker 已安装，必需资源已完成预缓存。
2. 点击“安装游戏”。支持应用安装事件的浏览器会显示安装确认；其他浏览器可通过浏览器菜单安装，iOS / iPadOS 使用分享菜单的“添加到主屏幕”。
3. 安装完成后，即使没有网络，也可以重新启动、开始对局、运行 AI 和恢复本地存档，无需运行 npm 或本地服务器。

预缓存包含 HTML、JS、CSS、图标、manifest，11 张透明单人立绘及配套头像，以及单独输出的 AI Worker。`verify:pwa` 检查构建文件是否全部进入预缓存、缓存键是否冲突、Worker 是否包含、立绘比例和透明通道、图标尺寸以及子目录所需的相对路径。

主菜单预载港城 WebP 和思源宋体，加载入口代码和基础样式。对局、编辑器和设置在打开时载入，Service Worker 仍在后台缓存所有分包。测量首页时分别记录页面直接请求和离线安装的流量。

安装入口会申请浏览器持久存储，获准与否由浏览器决定。存档与程序缓存分开保存。浏览器或用户清理站点数据仍可能移除离线文件和存档，重要对局可在主菜单的「对局历史」通过「导出存档」备份。

## 离线字体

主菜单、对局、地图标签与编辑器共用 `src/assets/fonts/source-han-serif-sc.woff2`。字体来自 [Adobe 思源宋体 2.003](https://github.com/adobe-fonts/source-han-serif/releases/tag/2.003R) 的简中可变字体 [SourceHanSerifCN-VF.ttf](https://github.com/adobe-fonts/source-han-serif/blob/release/Variable/TTF/Subset/SourceHanSerifCN-VF.ttf)。子集内部名称为 `Surgea Serif SC`，网页以 `Source Han Serif SC` 引用。Workbox 预缓存字体和 [SIL OFL 1.1 许可证](../../public/licenses/source-han-serif-OFL.txt)，`verify:pwa` 同时检查首页的字体预加载链接。

常规构建直接使用仓库内的 WOFF2。[提取脚本](../scripts/subset-serif.py)保留 400–700 字重、GB 2312、拉丁字母、常用标点和源文件中的游戏用字。新增生僻字时，将上述版本的 TTF 放入 `artifacts/serif/`，核对脚本开头的 SHA-256 后，从仓库根目录运行以下命令。

```sh
python3 -m venv artifacts/serif/venv
artifacts/serif/venv/bin/python -m pip install "fonttools[woff]"
artifacts/serif/venv/bin/python agent/scripts/subset-serif.py artifacts/serif/SourceHanSerifCN-VF.ttf
npm run build
npm run verify:pwa
```

## 更新行为

支持 Service Worker 的正式版在主菜单底部和「设置 → 系统」提供「检查更新」。点击后向站点检查新版，显示检查进度、下载进度或「已是最新版本」。首次缓存尚未完成、离线、检查中或新版就绪时按钮禁用。请求失败或超时后可重试。回到前台或恢复网络时仍自动检查。

新版本下载完成后显示「更新并重启」，不会自动重载正在进行的对局。重启前先调用存档回调，存档失败或 AI 尚在处理时不允许更新。用户确认后激活等待中的 Service Worker，再重新载入页面。

浏览器页签、iOS 主屏幕、PWA 通用图标和「关于」沿用 `设定/logo-transparent.png` 的透明四角，共用 [insignia.mjs](../scripts/insignia.mjs) 生成的图标。主菜单题字旁沿用同一图标。Android 的可裁切版在深色底上保留安全边距。图案更新时用新版文件名，避免旧图标缓存。已安装的 Chrome 应用会通过应用更新流程确认新图标。[Chrome 应用更新说明](https://developer.chrome.com/blog/improvements-to-web-app-updates)

iOS 主屏幕安装版使用不透明状态栏和深色启动底色。iPhone 和 iPad 的浏览器与安装版均把整个上下操作栏放在系统安全区以内，并在安全区边缘与栏之间额外留出 12–16 CSS 像素。布局识别 iPhone、iPad 和使用桌面 UA 的触控 iPad，安装模式通过 `navigator.standalone` 或独立显示模式识别。[Apple 状态栏配置](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html) · [WebKit 安全区说明](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)

手机屏幕和桌面触控板的捏合手势均锁定页面缩放。棋盘与科技树处理各自的缩放，菜单仍可滚动。浏览器菜单和键盘提供的显式页面缩放保持可用。

iOS 棋盘拖动时拦截系统选区与原生拖放，文本输入、种子和存档代码保留复制操作。音频在页面重新可见、页面恢复、重新聚焦及触摸结束时尝试恢复。针对 [iOS 的音频中断](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state) 和 [WebKit 的音频时钟停滞](https://bugs.webkit.org/show_bug.cgi?id=263627)，前台核对音频时钟，必要时暂停再恢复。若时钟仍停滞，下次操作重建音频上下文并复用已解码的音效。

## 实机验收流程

在发布成功的 Pages 站点按下列步骤验收。已执行的测试及环境见 [验证记录](VERIFICATION.md)。

1. 在线从 Pages 安装游戏，确认独立应用窗口和“可离线使用”。
2. 用相同种子开两局，分别推进到不同回合，记下阵营、资源及单位位置。
3. 关闭全部游戏窗口，断开测试设备的网络后，从安装图标重新启动。
4. 选择“继续游戏”核对最近一局，再从“对局历史”进入另一局并核对记录值。执行移动、研究、结束回合，确认 AI Worker 正常运行。
5. 关闭后再次断网重启，核对新回合状态。逐局导出 JSON，用测试副本检查取消删除、确认删除、剩余一局直接继续及导入独立副本。
6. 在离线状态推进到胜利或失败界面，并检查控制台无资源加载错误。
7. 另测 64×64、10 个 AI 回合期间拖动和缩放，确认 UI 不被 AI 计算阻塞。
8. 在 iOS 主屏幕版锁屏、接听来电和切换应用，返回后点按棋子检查声音恢复及静音设置。长按拖动地图、双指缩放和横向滑动建筑栏，检查误选、系统拖放和菜单滚动。

仅刷新已打开的网页不足以验证离线冷启动。只检查 manifest 或 Service Worker 注册也不足以证明能够离线完成对局。

## 实现参考

- [Vite PWA：更新提示](https://vite-pwa-org.netlify.app/guide/prompt-for-update)
- [Vite PWA：静态资源预缓存](https://vite-pwa-org.netlify.app/guide/static-assets)
- [web.dev：离线数据与持久存储](https://web.dev/learn/pwa/offline-data/)
