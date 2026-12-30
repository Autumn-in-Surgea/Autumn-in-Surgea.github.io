# 桌面和 Android 客户端

两种客户端都从同一次 `npm run build` 得到的 `dist/` 加载完整棋盘、AI Worker、字体、图集、立绘和音效。首次启动可以离线。浏览器和 PWA 保留自己的安装、更新和 IndexedDB 存档流程。三者之间可以用 JSON 手动转移对局。当前不构建 iOS。

界面主题在「设置 → 声画」中切换，支持浅色、深色、跟随系统。桌面窗口通过 Electron 的原生主题同步。安卓读取系统夜间模式，在当前 Activity 内更新网页、状态栏和导航栏，切换时保留对局。

## 试玩与迁移

| 平台 | 启动 | 平台操作 |
| --- | --- | --- |
| Linux x64 | 解压后运行目录内的 `AutumnInSurgea` | F11 或 Alt+Enter 切换全屏，F12 保存 PNG |
| Windows x64 | 解压后运行 `AutumnInSurgea.exe` | 保留同目录下的 `resources`、语言包和运行库 |
| macOS | Apple 芯片用 `darwin-arm64`，Intel 用 `darwin-x64`，解压后打开 .app | ⌘S 手动保存，也可使用设置中的全屏按钮 |
| Android | 安装 `AutumnInSurgea-android.apk` | 设置可切换沉浸全屏、触感反馈。系统返回键先处理当前通知或面板，在棋盘上打开设置，在首页回到后台 |

桌面按 Ctrl+S 或 ⌘S 可以立即保存。在系统图片目录的「西陆经略」下找截图，在设置中打开本机存档目录。桌面和安卓都支持通过系统对话框导入、导出对局与地图草稿，科技树编辑器可导出科技草稿。对局与地图文件的大小上限均为 8 MB。

1. 在旧设备打开「对局历史」，在要带走的记录下点「导出存档」。
2. 把生成的 JSON 带到新设备，在「对局历史」里点「导入存档」。新设备为导入内容新建对局，不覆盖原有记录。
3. 想重试某一步时，展开「回到先前回合」，点击目标回合。恢复动作创建新分支，原局仍可以继续。此功能保留最近六次己方回合的首个可用快照，包含处于己方回合的当前轮。导入文件从导入时点开始积累快照。
4. 删除对局时会同时删除这局的本机快照。导出的单局 JSON 只包含该时点的进度，不带其他分支或完整回合库。换机或卸载前可分别导出需要保留的对局。

## 操作与观景

主菜单可继续最近一局未结束的游戏。另选存档请打开「对局历史」。设置分为棋盘、声画、操作和系统，在对局内的底部可手动保存、继续对局或返回主菜单。桌面版标题页右上角的退出键也走窗口关闭前保存流程。

- 在招募、改装、建设等指令上悬停或长按查看详情。长按后抬起保留预览，再点一次才下单。横排操作可以滑动或滚轮翻页。
- 在棋盘上用 N 选择下一单位，V 切换视野，Home 重置视角。T、D、B、J 分别打开科技、外交、星星收支和故事。Enter 结束回合或定位待领奖的城市。Ctrl / ⌘ + Z 撤回，Ctrl / ⌘ + S 保存。Esc 依次取消目标、取消选择、打开设置。按 ? 查看键位。
- 标准布局手柄左摇杆以屏幕的八个方向选择棋盘地块，十字键选择按钮，A 确认、B 返回、X 科技、Y 下一单位。左右肩键缩放，菜单键打开设置。命名与系统文件选择仍可使用键鼠或触屏。
- 按 H 或选择「设置 → 棋盘 → 观景」暂时收起界面。仍可平移缩放，雾区和敌军的可见性不变，无法下达行动。桌面版点「保存画面」自动隐藏操作按钮再截屏。移动鼠标或轻触可唤回按钮，按 H 或 Esc 退出。

## 从源码构建

在仓库根目录使用 Node.js 22.12+ 和 `npm ci`。桌面打包器会按固定版本下载 Electron；已有缓存时可以复用。压缩使用 `zip`，Windows 主机用 `tar.exe`。所有交付物统一落在 `artifacts/client/`，临时目录由脚本回收。

```bash
npm run test:client
npm run client:build
npm run client:build -- linux-x64 win32-x64 --zip
npm run client:build -- --all --zip
```

默认打包当前桌面平台，`--all` 生成表中四个桌面包。`--zip` 保留应用目录并另写压缩包。Linux 跨构建 macOS 时可用 `RCODESIGN` 指定 [rcodesign](https://gregoryszorc.com/docs/apple-codesign/stable/apple_codesign_rcodesign_signing.html) 的路径。macOS 本机构建采用系统签名工具。这里的[临时签名](https://developer.apple.com/documentation/security/seccodesignatureflags/adhoc)用于测试，没有签发者身份，未使用 Developer ID 或 Apple 公证。Windows 包未做商业签名。系统可能拦截未经认证的应用，公开发行前应使用发行者证书在目标系统复测。

跨平台测试时，`rcodesign verify` 对临时签名报告 CMS 内容为空。可用 `rcodesign print-signature-info` 查看 ADHOC 标记，代码页和资源摘要检查仅能验证本地内容的一致性。正式分发前应在 Mac 上用系统 `codesign --verify --deep --strict --verbose=2` 检查 .app 并执行启动测试。

Android 需要 JDK 17+、Android SDK Platform 35 或更高、Build Tools 35 或更高。把 `ANDROID_HOME` 指向 SDK 根目录，确保 `java`、`javac`、`jar` 和 `keytool` 在 PATH 中。脚本直接使用 aapt2、D8、zipalign 与 apksigner，不依赖 Gradle。最低 API 为 28，目标 API 为 35。运行要求系统 WebView 支持当前应用所用的 WebGL 2、Worker 和现代 JavaScript。

```bash
npm run client:android
adb install -r artifacts/client/AutumnInSurgea-android.apk
adb shell am start -W -n io.github.autumninsurgea.game/.GameActivity
```

打包后会验证签名与对齐。默认在 `artifacts/client/.signing/` 生成并复用本机测试密钥，不要提交或随安装包分发。更换测试密钥会影响覆盖安装，先导出对局备份。正常包未启用可调试标记，应用依据该标记设置 [WebView 调试选项](https://developer.chrome.com/docs/devtools/remote-debugging/webviews)。只有调试自己的 WebView 时再给构建命令追加 `-- --inspect`。

两个平台共用一份生产资源时可以只构建网页一次。

```bash
npm run build
npm run verify:pwa
node agent/scripts/package-client.mjs --all --zip
node agent/scripts/package-android.mjs
```

## 存档和原生接口

- [桥接接口](../../src/client/native.ts)仅在本机客户端存在。网页包没有本机接口时，使用浏览器的存档和文件选择器。客户端不注册 PWA Service Worker，更新随应用包替换。
- [桌面进程](../../src/client/desktop/main.cjs)使用自定义本地协议，在隔离的渲染进程中关闭 Node 集成。预加载脚本只开放用到的能力，主进程限制调用来源。实现参考 [Electron 安全清单](https://www.electronjs.org/docs/latest/tutorial/security) 和 [自定义协议](https://www.electronjs.org/docs/latest/api/protocol)。
- [安卓 Activity](../../src/client/android/GameActivity.java)从 APK 资产加载本地 HTTPS 地址，不申请联网和广泛存储权限。系统文件选择器负责用户指定的文档。加载方式可对照 [Android 本地网页资源说明](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content)。
- [存档队列](../../src/store/matchArchive.ts)保留每回合首次可操作状态，再合并短时间内重复写入的进度。桌面的 [vault.cjs](../../src/client/desktop/vault.cjs) 和安卓的 [Records.java](../../src/client/android/Records.java) 在同一 SQLite 事务里更新实时记录、写入首个回合快照、修剪旧回合。桌面关闭时等待队列落盘，失败时提供返回游戏的选项。备份优先通过游戏导出，避免在运行时只复制数据库主文件而漏掉日志。
- 原生客户端的读档同样经过 [存档校验](../../src/store/save.ts)。测试覆盖并发写入、重复回合、磁盘失败、坏记录、分支保留、删除与重新打开。平台验收还要检查首次断网启动、跨端文件往返、AI 行动、切后台和系统返回。
