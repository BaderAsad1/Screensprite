"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSettingsWindow = createSettingsWindow;
const electron_1 = require("electron");
function createSettingsWindow(opts) {
    const win = new electron_1.BrowserWindow({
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
//# sourceMappingURL=settingsWindow.js.map