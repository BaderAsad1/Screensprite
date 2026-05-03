"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const CHANNELS = [
    "settings:get",
    "settings:save",
    "characters:get",
    "characters:add",
    "characters:save",
    "characters:remove",
    "characters:setActive",
    "nft:cache:get",
    "nft:cache:save",
    "nft:cache:clear",
    "settings:reset",
    "wallet:cache:get",
    "wallet:cache:save",
    "sprite:mappings:get",
    "sprite:mappings:save",
    "sprite:attach",
    "asset:download",
    "asset:clearCache",
    "overlay:toggleClickThrough",
    "overlay:show",
    "overlay:hide",
    "overlay:pause",
    "overlay:resume",
    "settings:open",
    "settings:openNftPicker",
    "logs:open",
    "app:quit",
];
const RECEIVE_CHANNELS = ["overlay:command", "settings:focus-tab"];
const api = {
    invoke: (channel, payload) => {
        if (!CHANNELS.includes(channel)) {
            return Promise.reject(new Error("Channel not allowed"));
        }
        return electron_1.ipcRenderer.invoke(channel, payload);
    },
    on: (channel, listener) => {
        if (!RECEIVE_CHANNELS.includes(channel))
            return () => undefined;
        const handler = (_e, payload) => listener(payload);
        electron_1.ipcRenderer.on(channel, handler);
        return () => electron_1.ipcRenderer.removeListener(channel, handler);
    },
};
electron_1.contextBridge.exposeInMainWorld("spritesidekick", api);
//# sourceMappingURL=preload.js.map