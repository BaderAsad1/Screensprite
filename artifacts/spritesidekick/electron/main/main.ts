import { app, BrowserWindow, ipcMain, screen, shell, Tray, Menu, nativeImage } from "electron";
import path from "node:path";
import fs from "node:fs";
import { Store } from "./store";
import { sanitizeIpcUrl } from "./urlSanitizer";
import { createOverlayWindow } from "./overlayWindow";
import { createSettingsWindow } from "./settingsWindow";
import { logger } from "./logger";
import { ASSET_CACHE_DIR, downloadToCache, clearCache } from "./assetCache";

const IPC = {
  GET_SETTINGS: "settings:get",
  SAVE_SETTINGS: "settings:save",
  GET_CHARACTERS: "characters:get",
  ADD_CHARACTER: "characters:add",
  SAVE_CHARACTERS: "characters:save",
  REMOVE_CHARACTER: "characters:remove",
  SET_ACTIVE_CHARACTER: "characters:setActive",
  GET_NFT_CACHE: "nft:cache:get",
  SAVE_NFT_CACHE: "nft:cache:save",
  CLEAR_NFT_CACHE: "nft:cache:clear",
  RESET_SETTINGS: "settings:reset",
  GET_WALLET_CACHE: "wallet:cache:get",
  SAVE_WALLET_CACHE: "wallet:cache:save",
  GET_SPRITE_MAPPINGS: "sprite:mappings:get",
  SAVE_SPRITE_MAPPINGS: "sprite:mappings:save",
  ATTACH_SPRITE_TO_NFT: "sprite:attach",
  DOWNLOAD_ASSET: "asset:download",
  CLEAR_ASSET_CACHE: "asset:clearCache",
  TOGGLE_CLICK_THROUGH: "overlay:toggleClickThrough",
  OVERLAY_SHOW: "overlay:show",
  OVERLAY_HIDE: "overlay:hide",
  OVERLAY_PAUSE: "overlay:pause",
  OVERLAY_RESUME: "overlay:resume",
  OPEN_SETTINGS: "settings:open",
  OPEN_NFT_PICKER: "settings:openNftPicker",
  OPEN_LOGS: "logs:open",
  QUIT: "app:quit",
  ON_OVERLAY_COMMAND: "overlay:command",
} as const;

const isDev = !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL);
const RENDERER_DEV_URL = process.env.VITE_DEV_SERVER_URL ?? "";
// Vite renderer build outputs to dist/public/ (see vite.config.ts), so the
// packaged app must load index.html from there — not from dist/ directly.
const RENDERER_PROD_DIR = path.join(__dirname, "..", "..", "dist", "public");

let overlayWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
const store = new Store(app.getPath("userData"));

function getRendererUrl(mode: "overlay" | "settings"): string {
  if (isDev) return `${RENDERER_DEV_URL}?mode=${mode}`;
  const fileUrl = `file://${path.join(RENDERER_PROD_DIR, "index.html")}`;
  return `${fileUrl}?mode=${mode}`;
}

function safeSendOverlay(channel: string, payload: unknown) {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send(channel, payload);
  }
}

function setupIpc(): void {
  ipcMain.handle(IPC.GET_SETTINGS, () => store.getSettings());
  ipcMain.handle(IPC.SAVE_SETTINGS, (_e, value: unknown) => {
    // If activeCharacterId is being set via a generic settings save (e.g. the
    // overlay action bubble updating renderer state), make sure the tray
    // radio reflects the change too.
    const before = store.getSettings().activeCharacterId;
    const r = store.saveSettings(value);
    if (r.activeCharacterId !== before) refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.GET_CHARACTERS, () => store.getCharacters());
  ipcMain.handle(IPC.ADD_CHARACTER, (_e, value: unknown) => {
    const r = store.addCharacter(value);
    refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.SAVE_CHARACTERS, (_e, value: unknown) => {
    const r = store.saveCharacters(value);
    refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.REMOVE_CHARACTER, (_e, id: unknown) => {
    if (typeof id !== "string") throw new Error("invalid id");
    const r = store.removeCharacter(id);
    refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.SET_ACTIVE_CHARACTER, (_e, id: unknown) => {
    if (typeof id !== "string") throw new Error("invalid id");
    const r = store.setActiveCharacter(id);
    refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.GET_NFT_CACHE, () => store.getNftCache());
  ipcMain.handle(IPC.SAVE_NFT_CACHE, (_e, value: unknown) => store.saveNftCache(value));
  ipcMain.handle(IPC.CLEAR_NFT_CACHE, () => store.clearNftCache());
  ipcMain.handle(IPC.RESET_SETTINGS, () => {
    const r = store.resetAll();
    refreshTrayMenu();
    return r;
  });
  ipcMain.handle(IPC.GET_WALLET_CACHE, () => store.getWalletCache());
  ipcMain.handle(IPC.SAVE_WALLET_CACHE, (_e, value: unknown) => store.saveWalletCache(value));
  ipcMain.handle(IPC.GET_SPRITE_MAPPINGS, () => store.getSpriteMappings());
  ipcMain.handle(IPC.SAVE_SPRITE_MAPPINGS, (_e, value: unknown) => store.saveSpriteMappings(value));
  ipcMain.handle(IPC.ATTACH_SPRITE_TO_NFT, (_e, value: unknown) => store.attachSpriteToNft(value));
  ipcMain.handle(IPC.DOWNLOAD_ASSET, async (_e, rawUrl: unknown) => {
    if (typeof rawUrl !== "string") throw new Error("invalid url");
    const sanitized = sanitizeIpcUrl(rawUrl);
    if (!sanitized) throw new Error("rejected url");
    return downloadToCache(sanitized);
  });
  ipcMain.handle(IPC.CLEAR_ASSET_CACHE, () => clearCache());
  ipcMain.handle(IPC.TOGGLE_CLICK_THROUGH, (_e, enabled: unknown) => {
    overlayWindow?.setIgnoreMouseEvents(Boolean(enabled), { forward: true });
  });
  ipcMain.handle(IPC.OVERLAY_SHOW, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "show" }));
  ipcMain.handle(IPC.OVERLAY_HIDE, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "hide" }));
  ipcMain.handle(IPC.OVERLAY_PAUSE, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "pause" }));
  ipcMain.handle(IPC.OVERLAY_RESUME, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resume" }));
  ipcMain.handle(IPC.OPEN_SETTINGS, () => openSettings());
  ipcMain.handle(IPC.OPEN_NFT_PICKER, () => openSettings("nfts"));
  ipcMain.handle(IPC.OPEN_LOGS, () => shell.openPath(app.getPath("logs")));
  ipcMain.handle(IPC.QUIT, () => app.quit());
}

function buildTrayMenu(): Menu {
  const characters = store.getCharacters();
  const activeId = store.getSettings().activeCharacterId;
  const characterItems: Electron.MenuItemConstructorOptions[] = characters.length === 0
    ? [{ label: "No characters yet", enabled: false }]
    : characters.slice(0, 25).map((c) => {
        const displayName = (c as { displayName?: string }).displayName ?? c.id;
        return {
          label: String(displayName),
          type: "radio" as const,
          checked: c.id === activeId,
          click: () => {
            try {
              store.setActiveCharacter(c.id);
              safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "set-active-character", characterId: c.id });
              refreshTrayMenu();
            } catch (e) {
              logger.warn("Failed to set active character from tray", e);
            }
          },
        };
      });
  return Menu.buildFromTemplate([
    { label: "Show overlay", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "show" }) },
    { label: "Hide overlay", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "hide" }) },
    { label: "Pause walking", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "pause" }) },
    { label: "Resume walking", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resume" }) },
    { type: "separator" },
    { label: "Change character", submenu: characterItems },
    { label: "Open settings…", click: () => openSettings() },
    { label: "Pick NFT character…", click: () => openSettings("nfts") },
    { label: "Open logs", click: () => shell.openPath(app.getPath("logs")) },
    { type: "separator" },
    { label: "Quit", click: () => app.quit() },
  ]);
}

function refreshTrayMenu(): void {
  if (!tray || tray.isDestroyed()) return;
  tray.setContextMenu(buildTrayMenu());
}

function createTray(): void {
  const iconPath = path.join(__dirname, "..", "..", "build", "trayTemplate.png");
  const icon = fs.existsSync(iconPath) ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("SpriteSidekick");
  refreshTrayMenu();
}

function openSettings(initialTab?: string): BrowserWindow {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    if (initialTab) settingsWindow.webContents.send("settings:focus-tab", initialTab);
    return settingsWindow;
  }
  settingsWindow = createSettingsWindow({ url: getRendererUrl("settings"), preloadPath: path.join(__dirname, "..", "preload", "preload.js") });
  settingsWindow.on("closed", () => { settingsWindow = null; });
  if (initialTab) {
    settingsWindow.webContents.once("did-finish-load", () => {
      settingsWindow?.webContents.send("settings:focus-tab", initialTab);
    });
  }
  return settingsWindow;
}

function spawnOverlay(): void {
  const display = screen.getPrimaryDisplay();
  overlayWindow = createOverlayWindow({
    url: getRendererUrl("overlay"),
    bounds: display.workArea,
    preloadPath: path.join(__dirname, "..", "preload", "preload.js"),
    alwaysOnTop: store.getSettings().alwaysOnTop,
    showOnAllWorkspaces: store.getSettings().showOnAllWorkspaces,
  });
  overlayWindow.on("closed", () => { overlayWindow = null; });
}

/**
 * Reposition + resize the overlay to match the union of the primary display's
 * work area whenever monitors are added/removed/resized (e.g. plugging in an
 * external display or changing scaling). Without this the overlay can end up
 * stuck on a disconnected monitor or sized for the wrong work area.
 */
function repositionOverlayToPrimary(reason: string): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  try {
    const display = screen.getPrimaryDisplay();
    const { x, y, width, height } = display.workArea;
    overlayWindow.setBounds({ x, y, width, height });
    safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resize", width, height });
    logger.info(`Overlay repositioned (${reason}) → ${width}x${height}@${x},${y}`);
  } catch (e) {
    logger.warn("Failed to reposition overlay", e);
  }
}

function wireDisplayChangeHandlers(): void {
  screen.on("display-added", () => repositionOverlayToPrimary("display-added"));
  screen.on("display-removed", () => repositionOverlayToPrimary("display-removed"));
  screen.on("display-metrics-changed", () => repositionOverlayToPrimary("display-metrics-changed"));
}

app.whenReady().then(() => {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  // Ensure cache dir exists
  fs.mkdirSync(ASSET_CACHE_DIR, { recursive: true });
  setupIpc();
  spawnOverlay();
  createTray();
  wireDisplayChangeHandlers();
  logger.info("App ready");
}).catch((e) => logger.error("Failed to start", e));

app.on("window-all-closed", () => {
  // Tray keeps app alive; don't quit when last window closes.
});

app.on("web-contents-created", (_e, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    const sanitized = sanitizeIpcUrl(url);
    if (sanitized && sanitized.startsWith("https://")) {
      void shell.openExternal(sanitized);
    }
    return { action: "deny" };
  });
  contents.on("will-navigate", (event, url) => {
    const devAllowed = isDev && RENDERER_DEV_URL.length > 0 && url.startsWith(RENDERER_DEV_URL);
    const prodAllowed = url.startsWith("file://");
    if (!devAllowed && !prodAllowed) {
      event.preventDefault();
    }
  });
});
