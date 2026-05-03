import { BrowserWindow } from "electron";

export function createSettingsWindow(opts: { url: string; preloadPath: string }): BrowserWindow {
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 880,
    minHeight: 600,
    title: "SpriteSidekick — Settings",
    backgroundColor: "#0b1020",
    show: true,
    webPreferences: {
      preload: opts.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !!process.env.VITE_DEV_SERVER_URL,
    },
  });
  void win.loadURL(opts.url);
  return win;
}
