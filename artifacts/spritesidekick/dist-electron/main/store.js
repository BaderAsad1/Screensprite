"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Store = void 0;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const logger_1 = require("./logger");
const DEFAULT_SETTINGS = {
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
/**
 * Persist app data to JSON files under userData. Each file is loaded with a
 * try/catch and a corrupted backup is moved aside before recreating the file.
 */
class Store {
    dir;
    constructor(userDataDir) {
        this.dir = userDataDir;
        node_fs_1.default.mkdirSync(this.dir, { recursive: true });
    }
    // ---------- helpers
    file(name) {
        return node_path_1.default.join(this.dir, name);
    }
    readJson(name, fallback) {
        const p = this.file(name);
        if (!node_fs_1.default.existsSync(p))
            return fallback;
        try {
            return JSON.parse(node_fs_1.default.readFileSync(p, "utf8"));
        }
        catch (e) {
            logger_1.logger.warn(`Corrupt ${name}, backing up and resetting`, e);
            try {
                node_fs_1.default.renameSync(p, `${p}.corrupt-${Date.now()}.bak`);
            }
            catch { /* ignore */ }
            return fallback;
        }
    }
    writeJsonAtomic(name, value) {
        const p = this.file(name);
        const tmp = `${p}.tmp`;
        node_fs_1.default.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
        node_fs_1.default.renameSync(tmp, p);
    }
    // ---------- settings
    getSettings() {
        return { ...DEFAULT_SETTINGS, ...this.readJson("settings.json", {}) };
    }
    saveSettings(value) {
        if (!value || typeof value !== "object")
            throw new Error("invalid settings payload");
        const next = { ...this.getSettings(), ...value };
        this.writeJsonAtomic("settings.json", next);
        return next;
    }
    // ---------- characters
    getCharacters() {
        return this.readJson("characters.json", []);
    }
    addCharacter(value) {
        if (!value || typeof value !== "object" || typeof value.id !== "string") {
            throw new Error("invalid character");
        }
        const list = this.getCharacters();
        const existing = list.findIndex((c) => c.id === value.id);
        if (existing >= 0)
            list[existing] = value;
        else
            list.push(value);
        this.writeJsonAtomic("characters.json", list);
        return list;
    }
    /** Bulk replace the characters list (used by the renderer's persistence layer). */
    saveCharacters(value) {
        if (!Array.isArray(value))
            throw new Error("invalid characters payload");
        for (const c of value) {
            if (!c || typeof c !== "object" || typeof c.id !== "string") {
                throw new Error("invalid character in list");
            }
        }
        const list = value;
        this.writeJsonAtomic("characters.json", list);
        return list;
    }
    removeCharacter(id) {
        const list = this.getCharacters().filter((c) => c.id !== id);
        this.writeJsonAtomic("characters.json", list);
        return list;
    }
    setActiveCharacter(id) {
        return this.saveSettings({ activeCharacterId: id });
    }
    // ---------- nft cache
    getNftCache() {
        return this.readJson("nft-cache.json", { items: [] });
    }
    saveNftCache(value) {
        if (!value || typeof value !== "object")
            throw new Error("invalid nft cache");
        const v = value;
        if (!Array.isArray(v.items))
            throw new Error("invalid nft items");
        this.writeJsonAtomic("nft-cache.json", v);
        return v;
    }
    clearNftCache() {
        const empty = { items: [] };
        this.writeJsonAtomic("nft-cache.json", empty);
        return empty;
    }
    /**
     * Reset every persisted JSON file under userData. Used by the Advanced
     * tab "Reset all settings" button so the desktop app actually clears
     * its on-disk state — not just localStorage. Wallet cache is also
     * wiped to avoid leaving stale last-connected metadata behind.
     */
    resetAll() {
        this.writeJsonAtomic("settings.json", DEFAULT_SETTINGS);
        this.writeJsonAtomic("characters.json", []);
        this.writeJsonAtomic("nft-cache.json", { items: [] });
        this.writeJsonAtomic("sprite-mappings.json", { collectionRules: [], manualOverrides: [] });
        this.writeJsonAtomic("wallet-cache.json", {});
        return { ok: true };
    }
    // ---------- sprite mappings
    getSpriteMappings() {
        return this.readJson("sprite-mappings.json", { collectionRules: [], manualOverrides: [] });
    }
    saveSpriteMappings(value) {
        if (!value || typeof value !== "object")
            throw new Error("invalid mappings");
        const v = value;
        if (!Array.isArray(v.collectionRules) || !Array.isArray(v.manualOverrides))
            throw new Error("invalid mappings shape");
        this.writeJsonAtomic("sprite-mappings.json", v);
        return v;
    }
    // ---------- wallet cache (last connected wallet metadata, no keys/secrets)
    getWalletCache() {
        return this.readJson("wallet-cache.json", {});
    }
    saveWalletCache(value) {
        if (value === null || value === undefined) {
            // Allow callers to clear the cache by passing null/undefined.
            this.writeJsonAtomic("wallet-cache.json", {});
            return {};
        }
        if (typeof value !== "object")
            throw new Error("invalid wallet cache");
        const v = value;
        // Strict whitelist — never persist anything that looks like a key/secret.
        const safe = {
            kind: v.kind === "evm" || v.kind === "solana" ? v.kind : null,
            address: typeof v.address === "string" && v.address.length < 256 ? v.address : null,
            chainId: typeof v.chainId === "number" && Number.isFinite(v.chainId) ? v.chainId : null,
            ensName: typeof v.ensName === "string" && v.ensName.length < 256 ? v.ensName : null,
            connectedAt: typeof v.connectedAt === "number" ? v.connectedAt : Date.now(),
        };
        this.writeJsonAtomic("wallet-cache.json", safe);
        return safe;
    }
    attachSpriteToNft(value) {
        if (!value || typeof value !== "object")
            throw new Error("invalid attach payload");
        const v = value;
        if (!v.chain || !v.contract || !v.tokenId)
            throw new Error("invalid attach payload");
        const mappings = this.getSpriteMappings();
        const overrides = mappings.manualOverrides.filter((o) => {
            const x = o;
            return !(x.chain === v.chain && x.contract?.toLowerCase() === v.contract.toLowerCase() && x.tokenId === v.tokenId);
        });
        overrides.push(v);
        const next = { collectionRules: mappings.collectionRules, manualOverrides: overrides };
        this.writeJsonAtomic("sprite-mappings.json", next);
        return next;
    }
}
exports.Store = Store;
//# sourceMappingURL=store.js.map