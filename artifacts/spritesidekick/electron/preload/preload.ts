import { contextBridge, ipcRenderer } from "electron";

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
] as const;

const RECEIVE_CHANNELS = ["overlay:command", "settings:focus-tab"] as const;
type RecvChannel = (typeof RECEIVE_CHANNELS)[number];

const api = {
  invoke: (channel: (typeof CHANNELS)[number], payload?: unknown) => {
    if (!CHANNELS.includes(channel)) {
      return Promise.reject(new Error("Channel not allowed"));
    }
    return ipcRenderer.invoke(channel, payload);
  },
  on: (channel: RecvChannel, listener: (payload: unknown) => void) => {
    if (!RECEIVE_CHANNELS.includes(channel)) return () => undefined;
    const handler = (_e: unknown, payload: unknown) => listener(payload);
    ipcRenderer.on(channel, handler);
    return () => ipcRenderer.removeListener(channel, handler);
  },
};

contextBridge.exposeInMainWorld("spritesidekick", api);
