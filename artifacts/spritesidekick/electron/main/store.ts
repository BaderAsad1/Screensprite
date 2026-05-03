import fs from "node:fs";
import path from "node:path";
import { logger } from "./logger";

interface Settings {
  reownProjectId: string;
  alchemyApiKey: string;
  enabledChains: string[];
  preferredIpfsGateway: string;
  scale: number;
  walkSpeed: number;
  animationSpeed: number;
  speechFrequency: number;
  paused: boolean;
  hidden: boolean;
  alwaysOnTop: boolean;
  showOnAllWorkspaces: boolean;
  launchAtStartup: boolean;
  debugLogs: boolean;
  activeCharacterId?: string;
}

const DEFAULT_SETTINGS: Settings = {
  reownProjectId: "",
  alchemyApiKey: "",
  enabledChains: ["ethereum", "polygon", "base", "arbitrum", "optimism"],
  preferredIpfsGateway: "https://ipfs.io",
  scale: 1,
  walkSpeed: 60,
  animationSpeed: 1,
  speechFrequency: 0.3,
  paused: false,
  hidden: false,
  alwaysOnTop: true,
  showOnAllWorkspaces: true,
  launchAtStartup: false,
  debugLogs: false,
};

interface Character { id: string; [k: string]: unknown }
interface NftCache { ownerAddress?: string; fetchedAt?: number; items: unknown[] }
interface SpriteMappings { collectionRules: unknown[]; manualOverrides: unknown[] }
interface WalletCache {
  kind?: "evm" | "solana" | null;
  address?: string | null;
  chainId?: number | null;
  ensName?: string | null;
  connectedAt?: number;
}

/**
 * Persist app data to JSON files under userData. Each file is loaded with a
 * try/catch and a corrupted backup is moved aside before recreating the file.
 */
export class Store {
  private readonly dir: string;

  constructor(userDataDir: string) {
    this.dir = userDataDir;
    fs.mkdirSync(this.dir, { recursive: true });
  }

  // ---------- helpers
  private file(name: string): string {
    return path.join(this.dir, name);
  }

  private readJson<T>(name: string, fallback: T): T {
    const p = this.file(name);
    if (!fs.existsSync(p)) return fallback;
    try {
      return JSON.parse(fs.readFileSync(p, "utf8")) as T;
    } catch (e) {
      logger.warn(`Corrupt ${name}, backing up and resetting`, e);
      try { fs.renameSync(p, `${p}.corrupt-${Date.now()}.bak`); } catch { /* ignore */ }
      return fallback;
    }
  }

  private writeJsonAtomic(name: string, value: unknown): void {
    const p = this.file(name);
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
    fs.renameSync(tmp, p);
  }

  // ---------- settings
  getSettings(): Settings {
    return { ...DEFAULT_SETTINGS, ...this.readJson("settings.json", {} as Partial<Settings>) };
  }
  saveSettings(value: unknown): Settings {
    if (!value || typeof value !== "object") throw new Error("invalid settings payload");
    const next = { ...this.getSettings(), ...(value as Partial<Settings>) };
    this.writeJsonAtomic("settings.json", next);
    return next;
  }

  // ---------- characters
  getCharacters(): Character[] {
    return this.readJson<Character[]>("characters.json", []);
  }
  addCharacter(value: unknown): Character[] {
    if (!value || typeof value !== "object" || typeof (value as Character).id !== "string") {
      throw new Error("invalid character");
    }
    const list = this.getCharacters();
    const existing = list.findIndex((c) => c.id === (value as Character).id);
    if (existing >= 0) list[existing] = value as Character;
    else list.push(value as Character);
    this.writeJsonAtomic("characters.json", list);
    return list;
  }
  /** Bulk replace the characters list (used by the renderer's persistence layer). */
  saveCharacters(value: unknown): Character[] {
    if (!Array.isArray(value)) throw new Error("invalid characters payload");
    for (const c of value) {
      if (!c || typeof c !== "object" || typeof (c as Character).id !== "string") {
        throw new Error("invalid character in list");
      }
    }
    const list = value as Character[];
    this.writeJsonAtomic("characters.json", list);
    return list;
  }
  removeCharacter(id: string): Character[] {
    const list = this.getCharacters().filter((c) => c.id !== id);
    this.writeJsonAtomic("characters.json", list);
    return list;
  }
  setActiveCharacter(id: string): Settings {
    return this.saveSettings({ activeCharacterId: id });
  }

  // ---------- nft cache
  getNftCache(): NftCache {
    return this.readJson<NftCache>("nft-cache.json", { items: [] });
  }
  saveNftCache(value: unknown): NftCache {
    if (!value || typeof value !== "object") throw new Error("invalid nft cache");
    const v = value as NftCache;
    if (!Array.isArray(v.items)) throw new Error("invalid nft items");
    this.writeJsonAtomic("nft-cache.json", v);
    return v;
  }
  clearNftCache(): NftCache {
    const empty: NftCache = { items: [] };
    this.writeJsonAtomic("nft-cache.json", empty);
    return empty;
  }
  /**
   * Reset every persisted JSON file under userData. Used by the Advanced
   * tab "Reset all settings" button so the desktop app actually clears
   * its on-disk state — not just localStorage. Wallet cache is also
   * wiped to avoid leaving stale last-connected metadata behind.
   */
  resetAll(): { ok: true } {
    this.writeJsonAtomic("settings.json", DEFAULT_SETTINGS);
    this.writeJsonAtomic("characters.json", []);
    this.writeJsonAtomic("nft-cache.json", { items: [] });
    this.writeJsonAtomic("sprite-mappings.json", { collectionRules: [], manualOverrides: [] });
    this.writeJsonAtomic("wallet-cache.json", {});
    return { ok: true };
  }

  // ---------- sprite mappings
  getSpriteMappings(): SpriteMappings {
    return this.readJson<SpriteMappings>("sprite-mappings.json", { collectionRules: [], manualOverrides: [] });
  }
  saveSpriteMappings(value: unknown): SpriteMappings {
    if (!value || typeof value !== "object") throw new Error("invalid mappings");
    const v = value as SpriteMappings;
    if (!Array.isArray(v.collectionRules) || !Array.isArray(v.manualOverrides)) throw new Error("invalid mappings shape");
    this.writeJsonAtomic("sprite-mappings.json", v);
    return v;
  }
  // ---------- wallet cache (last connected wallet metadata, no keys/secrets)
  getWalletCache(): WalletCache {
    return this.readJson<WalletCache>("wallet-cache.json", {});
  }
  saveWalletCache(value: unknown): WalletCache {
    if (value === null || value === undefined) {
      // Allow callers to clear the cache by passing null/undefined.
      this.writeJsonAtomic("wallet-cache.json", {});
      return {};
    }
    if (typeof value !== "object") throw new Error("invalid wallet cache");
    const v = value as WalletCache;
    // Strict whitelist — never persist anything that looks like a key/secret.
    const safe: WalletCache = {
      kind: v.kind === "evm" || v.kind === "solana" ? v.kind : null,
      address: typeof v.address === "string" && v.address.length < 256 ? v.address : null,
      chainId: typeof v.chainId === "number" && Number.isFinite(v.chainId) ? v.chainId : null,
      ensName: typeof v.ensName === "string" && v.ensName.length < 256 ? v.ensName : null,
      connectedAt: typeof v.connectedAt === "number" ? v.connectedAt : Date.now(),
    };
    this.writeJsonAtomic("wallet-cache.json", safe);
    return safe;
  }

  attachSpriteToNft(value: unknown): SpriteMappings {
    if (!value || typeof value !== "object") throw new Error("invalid attach payload");
    const v = value as { chain: string; contract: string; tokenId: string; spritePackId?: string; localCharacterId?: string };
    if (!v.chain || !v.contract || !v.tokenId) throw new Error("invalid attach payload");
    const mappings = this.getSpriteMappings();
    const overrides = mappings.manualOverrides.filter((o) => {
      const x = o as { chain?: string; contract?: string; tokenId?: string };
      return !(x.chain === v.chain && x.contract?.toLowerCase() === v.contract.toLowerCase() && x.tokenId === v.tokenId);
    });
    overrides.push(v);
    const next: SpriteMappings = { collectionRules: mappings.collectionRules, manualOverrides: overrides };
    this.writeJsonAtomic("sprite-mappings.json", next);
    return next;
  }
}
