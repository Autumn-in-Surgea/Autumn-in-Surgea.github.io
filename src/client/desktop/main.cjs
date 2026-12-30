const { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, net, protocol, session, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { openVault, maxBytes } = require("./vault.cjs");

const home = "surgea://game/";
const title = "西陆经略";
const filters = [{ name: "西陆经略 JSON 文件", extensions: ["json"] }];
let win, vault, closing;
let readyToClose = false;
protocol.registerSchemesAsPrivileged([{
  scheme: "surgea", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
}]);

function trusted(event) {
  const frame = event.senderFrame;
  return win && !win.isDestroyed() && frame && frame === win.webContents.mainFrame && frame.url === home;
}

function handle(channel, handler) {
  ipcMain.handle("surgea:" + channel, (event, ...args) => {
    if (!trusted(event)) throw new Error("未知来源");
    return handler(...args);
  });
}

function registerFiles() {
  const dist = path.join(app.getAppPath(), "dist");
  const policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; " +
    "object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
  protocol.handle("surgea", async request => {
    try {
      const url = new URL(request.url);
      const name = decodeURIComponent(url.pathname.slice(1)) || "index.html";
      if (request.method !== "GET" || !request.url.startsWith(home) ||
          /[\\:\x00]/.test(name) || name.split("/").some(p => !p || p === "." || p === ".."))
        return new Response("", { status: 403 });
      const source = await net.fetch(pathToFileURL(path.join(dist, name)).href);
      const headers = new Headers(source.headers);
      headers.set("Content-Security-Policy", policy);
      return new Response(source.body, { status: source.status, headers });
    } catch {
      return new Response("", { status: 404 });
    }
  });
  session.defaultSession.setPermissionRequestHandler((_, __, reply) => reply(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.on("will-download", event => event.preventDefault());
}

async function capture() {
  try {
    const picture = await win.webContents.capturePage();
    if (picture.isEmpty()) throw new Error();
    const folder = path.join(app.getPath("pictures"), title);
    await fs.mkdir(folder, { recursive: true });
    const file = new Date().toISOString().replace(/[:.]/g, "-") + ".png";
    await fs.writeFile(path.join(folder, file), picture.toPNG(), { flag: "wx" });
    win.webContents.send("surgea:notice", "已截屏，保存在系统图片目录的「西陆经略」文件夹。");
    return true;
  } catch {
    win?.webContents.send("surgea:notice", "截屏保存失败，请检查图片目录的写入权限。");
    return false;
  }
}

function toggleFullscreen() {
  win.setFullScreen(!win.isFullScreen());
}

async function installBridge() {
  const folder = path.join(app.getPath("userData"), "Records");
  await fs.mkdir(folder, { recursive: true });
  vault = openVault(path.join(folder, "surgea.sqlite"));
  for (const method of ["store", "read", "versions", "list", "remove"]) handle(method, vault[method]);
  handle("fullscreen", toggleFullscreen);
  handle("theme", mode => {
    if (["light", "dark", "system"].includes(mode)) nativeTheme.themeSource = mode;
  });
  handle("capture", capture);
  handle("quit", () => win.close());
  handle("showFolder", () => shell.openPath(folder));
  handle("choose", async kind => {
    const title = kind === "map" ? "导入地图草稿" : "导入存档";
    const choice = await dialog.showOpenDialog(win, { title, filters, properties: ["openFile"] });
    if (choice.canceled) return null;
    const file = choice.filePaths[0];
    const stats = await fs.stat(file);
    if (!stats.isFile() || stats.size > maxBytes) throw new Error("存档无效或超过 8 MB");
    return fs.readFile(file, "utf8");
  });
  handle("exportFile", async (name, raw) => {
    if (typeof raw !== "string" || Buffer.byteLength(raw) > maxBytes) throw new Error("文件过大");
    const data = JSON.parse(raw);
    const kind = data?.format === "autumn-v2" ? "存档" :
      data?.format === "surgea-map-draft-v1" ? "地图草稿" :
      Array.isArray(data?.categories) && Array.isArray(data?.nodes) ? "科技树草稿" : null;
    if (!kind) throw new Error("无效文件");
    const safe = String(name).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) || "surgea";
    const save = await dialog.showSaveDialog(win, {
      title: "导出" + kind, defaultPath: path.join(app.getPath("documents"), safe + ".json"), filters,
    });
    if (save.canceled) return false;
    if (!save.filePath.toLowerCase().endsWith(".json")) throw new Error("请选择 JSON 文件");
    await fs.writeFile(save.filePath, raw, "utf8");
    return true;
  });
  ipcMain.on("surgea:closed", (event, ok) => {
    if (trusted(event) && closing) void finishClosing(ok === true);
  });
}

async function finishClosing(saved) {
  clearTimeout(closing);
  closing = undefined;
  if (!saved) {
    const { response } = await dialog.showMessageBox(win, {
      type: "warning", message: "最近的进度还没有写入磁盘。", detail: "可以返回游戏重试，或从对局历史导出备份。",
      buttons: ["返回游戏", "仍然退出"], cancelId: 0, defaultId: 0,
    });
    if (response !== 1) return;
  }
  readyToClose = true;
  win.close();
}

async function start() {
  registerFiles();
  await installBridge();
  const prefs = path.join(app.getPath("userData"), "window.json");
  let size;
  try { size = JSON.parse(await fs.readFile(prefs, "utf8")); } catch { /* first launch */ }
  Menu.setApplicationMenu(process.platform === "darwin" ? Menu.buildFromTemplate([
    { role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" },
  ]) : null);
  win = new BrowserWindow({
    title, backgroundColor: "#f8f7f0", show: false,
    width: Number.isSafeInteger(size?.width) ? size.width : 1360,
    height: Number.isSafeInteger(size?.height) ? size.height : 856,
    minWidth: 720, minHeight: 480, fullscreen: size?.fullscreen === true,
    icon: path.join(app.getAppPath(), "dist/icons/surgea-maple-app-512.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true,
      webviewTag: false, devTools: !app.isPackaged,
    },
  });
  nativeTheme.on("updated", () => win?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? "#101d22" : "#f8f7f0"));
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", event => event.preventDefault());
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown" || input.isAutoRepeat) return;
    if (input.key === "F11" || (input.alt && input.key === "Enter")) toggleFullscreen();
    else if (input.key === "F12") void capture();
    else return;
    event.preventDefault();
  });
  win.once("ready-to-show", () => win.show());
  win.on("close", event => {
    if (readyToClose) return;
    event.preventDefault();
    if (closing) return;
    const { width, height } = win.getNormalBounds();
    void fs.writeFile(prefs, JSON.stringify({ width, height, fullscreen: win.isFullScreen() })).catch(() => {});
    closing = setTimeout(() => void finishClosing(false), 6000);
    if (!win.webContents.isCrashed()) win.webContents.send("surgea:closing");
    else void finishClosing(false);
  });
  win.on("closed", () => { win = undefined; app.quit(); });
  await win.loadURL(home);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { win?.restore(); win?.focus(); });
  app.on("will-quit", () => vault?.close());
  app.whenReady().then(start).catch(error => {
    dialog.showErrorBox("无法启动西陆经略", error.message);
    app.exit(1);
  });
}
