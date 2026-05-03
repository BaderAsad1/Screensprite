"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const store_1 = require("./store");
const urlSanitizer_1 = require("./urlSanitizer");
const overlayWindow_1 = require("./overlayWindow");
const settingsWindow_1 = require("./settingsWindow");
const logger_1 = require("./logger");
const assetCache_1 = require("./assetCache");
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
};
const isDev = !electron_1.app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL);
const RENDERER_DEV_URL = process.env.VITE_DEV_SERVER_URL ?? "";
// Vite renderer build outputs to dist/public/ (see vite.config.ts), so the
// packaged app must load index.html from there — not from dist/ directly.
const RENDERER_PROD_DIR = node_path_1.default.join(__dirname, "..", "..", "dist", "public");
let overlayWindow = null;
let settingsWindow = null;
let tray = null;
const store = new store_1.Store(electron_1.app.getPath("userData"));
function getRendererUrl(mode) {
    if (isDev)
        return `${RENDERER_DEV_URL}?mode=${mode}`;
    const fileUrl = `file://${node_path_1.default.join(RENDERER_PROD_DIR, "index.html")}`;
    return `${fileUrl}?mode=${mode}`;
}
function safeSendOverlay(channel, payload) {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.webContents.send(channel, payload);
    }
}
function setupIpc() {
    electron_1.ipcMain.handle(IPC.GET_SETTINGS, () => store.getSettings());
    electron_1.ipcMain.handle(IPC.SAVE_SETTINGS, (_e, value) => {
        // If activeCharacterId is being set via a generic settings save (e.g. the
        // overlay action bubble updating renderer state), make sure the tray
        // radio reflects the change too.
        const before = store.getSettings().activeCharacterId;
        const r = store.saveSettings(value);
        if (r.activeCharacterId !== before)
            refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.GET_CHARACTERS, () => store.getCharacters());
    electron_1.ipcMain.handle(IPC.ADD_CHARACTER, (_e, value) => {
        const r = store.addCharacter(value);
        refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.SAVE_CHARACTERS, (_e, value) => {
        const r = store.saveCharacters(value);
        refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.REMOVE_CHARACTER, (_e, id) => {
        if (typeof id !== "string")
            throw new Error("invalid id");
        const r = store.removeCharacter(id);
        refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.SET_ACTIVE_CHARACTER, (_e, id) => {
        if (typeof id !== "string")
            throw new Error("invalid id");
        const r = store.setActiveCharacter(id);
        refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.GET_NFT_CACHE, () => store.getNftCache());
    electron_1.ipcMain.handle(IPC.SAVE_NFT_CACHE, (_e, value) => store.saveNftCache(value));
    electron_1.ipcMain.handle(IPC.CLEAR_NFT_CACHE, () => store.clearNftCache());
    electron_1.ipcMain.handle(IPC.RESET_SETTINGS, () => {
        const r = store.resetAll();
        refreshTrayMenu();
        return r;
    });
    electron_1.ipcMain.handle(IPC.GET_WALLET_CACHE, () => store.getWalletCache());
    electron_1.ipcMain.handle(IPC.SAVE_WALLET_CACHE, (_e, value) => store.saveWalletCache(value));
    electron_1.ipcMain.handle(IPC.GET_SPRITE_MAPPINGS, () => store.getSpriteMappings());
    electron_1.ipcMain.handle(IPC.SAVE_SPRITE_MAPPINGS, (_e, value) => store.saveSpriteMappings(value));
    electron_1.ipcMain.handle(IPC.ATTACH_SPRITE_TO_NFT, (_e, value) => store.attachSpriteToNft(value));
    electron_1.ipcMain.handle(IPC.DOWNLOAD_ASSET, async (_e, rawUrl) => {
        if (typeof rawUrl !== "string")
            throw new Error("invalid url");
        const sanitized = (0, urlSanitizer_1.sanitizeIpcUrl)(rawUrl);
        if (!sanitized)
            throw new Error("rejected url");
        return (0, assetCache_1.downloadToCache)(sanitized);
    });
    electron_1.ipcMain.handle(IPC.CLEAR_ASSET_CACHE, () => (0, assetCache_1.clearCache)());
    electron_1.ipcMain.handle(IPC.TOGGLE_CLICK_THROUGH, (_e, enabled) => {
        overlayWindow?.setIgnoreMouseEvents(Boolean(enabled), { forward: true });
    });
    electron_1.ipcMain.handle(IPC.OVERLAY_SHOW, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "show" }));
    electron_1.ipcMain.handle(IPC.OVERLAY_HIDE, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "hide" }));
    electron_1.ipcMain.handle(IPC.OVERLAY_PAUSE, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "pause" }));
    electron_1.ipcMain.handle(IPC.OVERLAY_RESUME, () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resume" }));
    electron_1.ipcMain.handle(IPC.OPEN_SETTINGS, () => openSettings());
    electron_1.ipcMain.handle(IPC.OPEN_NFT_PICKER, () => openSettings("nfts"));
    electron_1.ipcMain.handle(IPC.OPEN_LOGS, () => electron_1.shell.openPath(electron_1.app.getPath("logs")));
    electron_1.ipcMain.handle(IPC.QUIT, () => electron_1.app.quit());
}
function buildTrayMenu() {
    const characters = store.getCharacters();
    const activeId = store.getSettings().activeCharacterId;
    const characterItems = characters.length === 0
        ? [{ label: "No characters yet", enabled: false }]
        : characters.slice(0, 25).map((c) => {
            const displayName = c.displayName ?? c.id;
            return {
                label: String(displayName),
                type: "radio",
                checked: c.id === activeId,
                click: () => {
                    try {
                        store.setActiveCharacter(c.id);
                        safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "set-active-character", characterId: c.id });
                        refreshTrayMenu();
                    }
                    catch (e) {
                        logger_1.logger.warn("Failed to set active character from tray", e);
                    }
                },
            };
        });
    return electron_1.Menu.buildFromTemplate([
        { label: "Show overlay", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "show" }) },
        { label: "Hide overlay", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "hide" }) },
        { label: "Pause walking", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "pause" }) },
        { label: "Resume walking", click: () => safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resume" }) },
        { type: "separator" },
        { label: "Change character", submenu: characterItems },
        { label: "Open settings…", click: () => openSettings() },
        { label: "Pick NFT character…", click: () => openSettings("nfts") },
        { label: "Open logs", click: () => electron_1.shell.openPath(electron_1.app.getPath("logs")) },
        { type: "separator" },
        { label: "Quit", click: () => electron_1.app.quit() },
    ]);
}
function refreshTrayMenu() {
    if (!tray || tray.isDestroyed())
        return;
    tray.setContextMenu(buildTrayMenu());
}
function createTray() {
    const iconPath = node_path_1.default.join(__dirname, "..", "..", "build", "trayTemplate.png");
    const icon = node_fs_1.default.existsSync(iconPath) ? electron_1.nativeImage.createFromPath(iconPath) : electron_1.nativeImage.createEmpty();
    tray = new electron_1.Tray(icon);
    tray.setToolTip("SpriteSidekick");
    refreshTrayMenu();
}
function openSettings(initialTab) {
    if (settingsWindow && !settingsWindow.isDestroyed()) {
        settingsWindow.show();
        settingsWindow.focus();
        if (initialTab)
            settingsWindow.webContents.send("settings:focus-tab", initialTab);
        return settingsWindow;
    }
    settingsWindow = (0, settingsWindow_1.createSettingsWindow)({ url: getRendererUrl("settings"), preloadPath: node_path_1.default.join(__dirname, "..", "preload", "preload.js") });
    settingsWindow.on("closed", () => { settingsWindow = null; });
    if (initialTab) {
        settingsWindow.webContents.once("did-finish-load", () => {
            settingsWindow?.webContents.send("settings:focus-tab", initialTab);
        });
    }
    return settingsWindow;
}
function spawnOverlay() {
    const display = electron_1.screen.getPrimaryDisplay();
    overlayWindow = (0, overlayWindow_1.createOverlayWindow)({
        url: getRendererUrl("overlay"),
        bounds: display.workArea,
        preloadPath: node_path_1.default.join(__dirname, "..", "preload", "preload.js"),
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
function repositionOverlayToPrimary(reason) {
    if (!overlayWindow || overlayWindow.isDestroyed())
        return;
    try {
        const display = electron_1.screen.getPrimaryDisplay();
        const { x, y, width, height } = display.workArea;
        overlayWindow.setBounds({ x, y, width, height });
        safeSendOverlay(IPC.ON_OVERLAY_COMMAND, { action: "resize", width, height });
        logger_1.logger.info(`Overlay repositioned (${reason}) → ${width}x${height}@${x},${y}`);
    }
    catch (e) {
        logger_1.logger.warn("Failed to reposition overlay", e);
    }
}
function wireDisplayChangeHandlers() {
    electron_1.screen.on("display-added", () => repositionOverlayToPrimary("display-added"));
    electron_1.screen.on("display-removed", () => repositionOverlayToPrimary("display-removed"));
    electron_1.screen.on("display-metrics-changed", () => repositionOverlayToPrimary("display-metrics-changed"));
}
electron_1.app.whenReady().then(() => {
    if (!electron_1.app.requestSingleInstanceLock()) {
        electron_1.app.quit();
        return;
    }
    // Ensure cache dir exists
    node_fs_1.default.mkdirSync(assetCache_1.ASSET_CACHE_DIR, { recursive: true });
    setupIpc();
    spawnOverlay();
    createTray();
    wireDisplayChangeHandlers();
    logger_1.logger.info("App ready");
}).catch((e) => logger_1.logger.error("Failed to start", e));
electron_1.app.on("window-all-closed", () => {
    // Tray keeps app alive; don't quit when last window closes.
});
electron_1.app.on("web-contents-created", (_e, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
        const sanitized = (0, urlSanitizer_1.sanitizeIpcUrl)(url);
        if (sanitized && sanitized.startsWith("https://")) {
            void electron_1.shell.openExternal(sanitized);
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
//# sourceMappingURL=main.js.map