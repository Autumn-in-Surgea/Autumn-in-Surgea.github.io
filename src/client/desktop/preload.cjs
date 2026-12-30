const { contextBridge, ipcRenderer } = require("electron");
const request = channel => (...args) => ipcRenderer.invoke("surgea:" + channel, ...args);
const subscribe = (channel, cb) => {
  const handler = (_event, value) => cb(value);
  ipcRenderer.on("surgea:" + channel, handler);
  return () => ipcRenderer.removeListener("surgea:" + channel, handler);
};

contextBridge.exposeInMainWorld("surgea", {
  platform: "desktop",
  list: request("list"),
  store: request("store"),
  read: request("read"),
  versions: request("versions"),
  remove: request("remove"),
  choose: request("choose"),
  exportFile: request("exportFile"),
  fullscreen: request("fullscreen"),
  setTheme: request("theme"),
  capture: request("capture"),
  quit: request("quit"),
  showFolder: request("showFolder"),
  onNotice: cb => subscribe("notice", cb),
  onClose: cb => subscribe("closing", async () => {
    let ok = false;
    try { ok = await cb(); } finally { ipcRenderer.send("surgea:closed", ok); }
  }),
});
