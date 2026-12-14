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

主菜单只预载港城 WebP、入口代码和基础样式。对局、编辑器和设置在打开时载入，Service Worker 仍在后台缓存所有分包。测量首页时分别记录页面直接请求和离线安装的流量。

菜单字体 `harbour-menu.woff2` 取自随游戏发布的 Resource Han Rounded，完整字体供对局和其他页面使用。修改标题与安装文案后，可在安装了 `fonttools[woff]` 的开发环境中从项目根目录重新提取。常规构建直接使用仓库内的字体文件。

```sh
cat src/ui/Menu.tsx src/pwa/PwaControls.tsx src/pwa/register.ts src/branding.ts |
  pyftsubset src/assets/fonts/resource-han-rounded-40.woff2 --flavor=woff2 \
  --text-file=/dev/stdin --unicodes=U+0020-007E --name-IDs='*' --name-languages='*' \
  --output-file=src/assets/fonts/harbour-menu.woff2
```

安装入口会申请浏览器持久存储，获准与否由浏览器决定。存档与程序缓存分开保存。浏览器或用户清理站点数据仍可能移除离线文件和存档，重要对局可在主菜单的「对局历史」通过「导出存档」备份。

## 更新行为

支持 Service Worker 的正式版在主菜单底部和设置顶部常驻「检查更新」。点击后向站点检查新版，显示检查进度、下载进度或「已是最新版本」。首次缓存尚未完成、离线、检查中或新版就绪时按钮禁用。请求失败或超时后可重试。回到前台或恢复网络时仍自动检查。

新版本下载完成后显示「更新并重启」，不会自动重载正在进行的对局。重启前先调用存档回调，存档失败或 AI 尚在处理时不允许更新。用户确认后激活等待中的 Service Worker，再重新载入页面。

浏览器页签、iOS 主屏幕、PWA 通用图标、标题页和「关于」沿用 `设定/logo-transparent.png` 的透明四角，共用 [insignia.mjs](../scripts/insignia.mjs) 生成的图标。Android 的可裁切版在深色底上保留安全边距。图案更新时用新版文件名，避免旧图标缓存。已安装的 Chrome 应用会通过应用更新流程确认新图标。[Chrome 应用更新说明](https://developer.chrome.com/blog/improvements-to-web-app-updates)

iOS 主屏幕安装版使用不透明状态栏和深色启动底色。iPhone 和 iPad 的浏览器与安装版均把整个上下操作栏放在系统安全区以内，并在安全区边缘与栏之间额外留出 12–16 CSS 像素。布局识别 iPhone、iPad 和使用桌面 UA 的触控 iPad，安装模式通过 `navigator.standalone` 或独立显示模式识别。[Apple 状态栏配置](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariHTMLRef/Articles/MetaTags.html) · [WebKit 安全区说明](https://webkit.org/blog/7929/designing-websites-for-iphone-x/)

手机屏幕和桌面触控板的捏合手势均锁定页面缩放。棋盘与科技树处理各自的缩放，菜单仍可滚动。浏览器菜单和键盘提供的显式页面缩放保持可用。

## 实机验收流程

在发布成功的 Pages 站点按下列步骤验收。已执行的测试及环境见 [验证记录](VERIFICATION.md)。

1. 在线从 Pages 安装游戏，确认独立应用窗口和“可离线使用”。
2. 用相同种子开两局，分别推进到不同回合，记下阵营、资源及单位位置。
3. 关闭全部游戏窗口，断开测试设备的网络后，从安装图标重新启动。
4. 选择“继续游戏”，分别打开两局并核对记录值。执行移动、研究、结束回合，确认 AI Worker 正常运行。
5. 关闭后再次断网重启，核对新回合状态。逐局导出 JSON，用测试副本检查取消删除、确认删除、剩余一局直接继续及导入独立副本。
6. 在离线状态推进到胜利或失败界面，并检查控制台无资源加载错误。
7. 另测 64×64、10 个 AI 回合期间拖动和缩放，确认 UI 不被 AI 计算阻塞。

仅刷新已打开的网页不足以验证离线冷启动。只检查 manifest 或 Service Worker 注册也不足以证明能够离线完成对局。

## 实现参考

- [Vite PWA：更新提示](https://vite-pwa-org.netlify.app/guide/prompt-for-update)
- [Vite PWA：静态资源预缓存](https://vite-pwa-org.netlify.app/guide/static-assets)
- [web.dev：离线数据与持久存储](https://web.dev/learn/pwa/offline-data/)
