import { BrowserWindow, type Rectangle } from "electron";

export function createOverlayWindow(opts: {
  url: string;
  bounds: Rectangle;
  preloadPath: string;
  alwaysOnTop: boolean;
  showOnAllWorkspaces: boolean;
}): BrowserWindow {
  const win = new BrowserWindow({
    x: opts.bounds.x,
    y: opts.bounds.y,
    width: opts.bounds.width,
    height: opts.bounds.height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    show: true,
    alwaysOnTop: opts.alwaysOnTop,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: opts.preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !!process.env.VITE_DEV_SERVER_URL,
    },
  });

  if (opts.alwaysOnTop) win.setAlwaysOnTop(true, "screen-saver");
  if (opts.showOnAllWorkspaces && process.platform === "darwin") {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }
  // Click-through by default; sprite hover can toggle this off via IPC
  win.setIgnoreMouseEvents(true, { forward: true });

  void win.loadURL(opts.url);
  return win;
}
