/**
 * Persistence abstraction:
 * - In Electron, reads/writes go through the secure preload IPC bridge to the
 *   main-process JSON store under userData/.
 * - In the browser preview, falls back to localStorage so the live demo still
 *   remembers settings between page reloads.
 *
 * All callers should treat the API as async — even the localStorage backend
 * resolves asynchronously so there's only ever one code path to reason about.
 */

interface BridgeApi {
  invoke: (channel: string, payload?: unknown) => Promise<unknown>;
  on?: (channel: string, listener: (payload: unknown) => void) => () => void;
}

function getBridge(): BridgeApi | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { spritesidekick?: BridgeApi };
  return w.spritesidekick ?? null;
}

export function isElectronBridge(): boolean {
  return getBridge() !== null;
}

interface ChannelSpec {
  /** localStorage key used in the browser fallback. */
  lsKey: string;
  /** IPC channel for reads (Electron). */
  getChannel: string;
  /** IPC channel for writes (Electron). */
  saveChannel: string;
}

const SETTINGS: ChannelSpec = {
  lsKey: "spritesidekick:settings",
  getChannel: "settings:get",
  saveChannel: "settings:save",
};
const CHARACTERS: ChannelSpec = {
  lsKey: "spritesidekick:characters",
  getChannel: "characters:get",
  saveChannel: "characters:save",
};
const NFTS: ChannelSpec = {
  lsKey: "spritesidekick:nft-cache",
  getChannel: "nft:cache:get",
  saveChannel: "nft:cache:save",
};
const MAPPINGS: ChannelSpec = {
  lsKey: "spritesidekick:mappings",
  getChannel: "sprite:mappings:get",
  saveChannel: "sprite:mappings:save",
};
const WALLET: ChannelSpec = {
  lsKey: "spritesidekick:wallet-cache",
  getChannel: "wallet:cache:get",
  saveChannel: "wallet:cache:save",
};

async function readChannel<T>(spec: ChannelSpec, fallback: T): Promise<T> {
  const bridge = getBridge();
  if (bridge) {
    try {
      const result = await bridge.invoke(spec.getChannel);
      if (result === undefined || result === null) return fallback;
      return result as T;
    } catch {
      return fallback;
    }
  }
  if (typeof localStorage === "undefined") return fallback;
  const raw = localStorage.getItem(spec.lsKey);
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

async function writeChannel(spec: ChannelSpec, value: unknown): Promise<void> {
  const bridge = getBridge();
  if (bridge) {
    try { await bridge.invoke(spec.saveChannel, value); } catch { /* ignore */ }
    return;
  }
  if (typeof localStorage === "undefined") return;
  try { localStorage.setItem(spec.lsKey, JSON.stringify(value)); } catch { /* ignore */ }
}

export const persistence = {
  readSettings: <T>(fb: T) => readChannel<T>(SETTINGS, fb),
  writeSettings: (v: unknown) => writeChannel(SETTINGS, v),
  readCharacters: <T>(fb: T) => readChannel<T>(CHARACTERS, fb),
  writeCharacters: (v: unknown) => writeChannel(CHARACTERS, v),
  readNfts: <T>(fb: T) => readChannel<T>(NFTS, fb),
  writeNfts: (v: unknown) => writeChannel(NFTS, v),
  readMappings: <T>(fb: T) => readChannel<T>(MAPPINGS, fb),
  writeMappings: (v: unknown) => writeChannel(MAPPINGS, v),
  readWalletCache: <T>(fb: T) => readChannel<T>(WALLET, fb),
  writeWalletCache: (v: unknown) => writeChannel(WALLET, v),
};

export type OverlayCommand =
  | { action: "show" }
  | { action: "hide" }
  | { action: "pause" }
  | { action: "resume" }
  | { action: "set-active-character"; characterId: string }
  | { action: "resize"; width: number; height: number };

/** Subscribes to overlay tray/main-process commands; returns an unsubscribe. */
export function onOverlayCommand(handler: (cmd: OverlayCommand) => void): () => void {
  const bridge = getBridge();
  if (!bridge?.on) return () => undefined;
  return bridge.on("overlay:command", (payload) => {
    const p = payload as { action?: string; characterId?: unknown; width?: unknown; height?: unknown } | null;
    if (!p || typeof p.action !== "string") return;
    switch (p.action) {
      case "show":
      case "hide":
      case "pause":
      case "resume":
        handler({ action: p.action });
        return;
      case "set-active-character":
        if (typeof p.characterId === "string" && p.characterId.length > 0) {
          handler({ action: "set-active-character", characterId: p.characterId });
        }
        return;
      case "resize":
        if (typeof p.width === "number" && typeof p.height === "number") {
          handler({ action: "resize", width: p.width, height: p.height });
        }
        return;
    }
  });
}

/** Toggle Electron's setIgnoreMouseEvents on the overlay window. */
export async function setOverlayClickThrough(enabled: boolean): Promise<void> {
  const bridge = getBridge();
  if (!bridge) return;
  try { await bridge.invoke("overlay:toggleClickThrough", enabled); } catch { /* ignore */ }
}

/** Open settings window from the overlay (Electron only). */
export async function openSettingsWindow(tab?: "nfts"): Promise<void> {
  const bridge = getBridge();
  if (!bridge) return;
  try {
    await bridge.invoke(tab === "nfts" ? "settings:openNftPicker" : "settings:open");
  } catch { /* ignore */ }
}
