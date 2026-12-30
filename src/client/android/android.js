// Loaded before the shared renderer, only inside the offline Android APK.
(() => {
  const pending = new Map();
  let sequence = 0;
  window.surgeaReply = (token, ok, value) => {
    const operation = pending.get(token);
    if (!operation) return;
    pending.delete(token);
    if (ok) operation.resolve(value);
    else operation.reject(new Error("本机操作失败"));
  };
  function request(type, args = {}, body = "") {
    return new Promise((resolve, reject) => {
      const token = ++sequence;
      pending.set(token, { resolve, reject });
      try { window.SurgeaHost.post(token, type, JSON.stringify(args), body); }
      catch (error) { pending.delete(token); reject(error); }
    });
  }

  window.surgea = Object.freeze({
    platform: "android",
    store: (summary, raw) => request("store", summary, raw),
    read: (id, round = 0) => request("read", { id, round }),
    versions: id => request("versions", { id }),
    list: () => request("list"),
    remove: id => request("remove", { id }),
    choose: () => request("choose"),
    exportFile: (name, raw) => request("export", { name }, raw),
    fullscreen: () => request("fullscreen"),
    systemDark: () => window.SurgeaHost.systemDark(),
    setTheme: mode => window.SurgeaHost.setTheme(mode),
    vibrate: kind => window.SurgeaHost.haptic(kind),
  });
  window.surgeaBack = () => {
    const dialog = document.querySelector("dialog[open]");
    if (dialog) {
      if (dialog.matches(".event-notice")) dialog.querySelector(".primary")?.click();
      else if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
      return;
    }
    const editor = document.querySelector(".map-editor-back");
    if (editor) { editor.click(); return; }
    const surface = document.querySelector('[role="dialog"][aria-modal="true"]');
    if (!surface && document.querySelector(".app.is-playing")) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
      return;
    }
    if (surface) {
      surface.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      return;
    }
    window.SurgeaHost.background();
  };
})();
