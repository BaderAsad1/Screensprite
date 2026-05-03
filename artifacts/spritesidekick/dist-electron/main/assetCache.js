"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ASSET_CACHE_DIR = void 0;
exports.downloadToCache = downloadToCache;
exports.clearCache = clearCache;
const electron_1 = require("electron");
const node_path_1 = __importDefault(require("node:path"));
const node_fs_1 = __importDefault(require("node:fs"));
const node_crypto_1 = __importDefault(require("node:crypto"));
const urlSanitizer_1 = require("./urlSanitizer");
const SAFE_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"]);
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB cap per asset
exports.ASSET_CACHE_DIR = node_path_1.default.join(electron_1.app.getPath("userData"), "asset-cache");
/**
 * Download an asset to userData/asset-cache, only allowing safe image types.
 * Returns the local file:// URL or throws.
 */
async function downloadToCache(url) {
    const sanitized = (0, urlSanitizer_1.sanitizeIpcUrl)(url);
    if (!sanitized)
        throw new Error("rejected url");
    const hash = node_crypto_1.default.createHash("sha256").update(sanitized).digest("hex").slice(0, 32);
    // data: URL — write directly
    if (sanitized.startsWith("data:")) {
        const match = /^data:([^;,]+)[;,]/.exec(sanitized);
        const mime = match?.[1]?.toLowerCase();
        if (!mime || !SAFE_IMAGE_MIMES.has(mime))
            throw new Error("unsafe data url");
        const ext = mime.split("/")[1].replace("+xml", "");
        const localPath = node_path_1.default.join(exports.ASSET_CACHE_DIR, `${hash}.${ext}`);
        if (!node_fs_1.default.existsSync(localPath)) {
            const commaIdx = sanitized.indexOf(",");
            const payload = sanitized.slice(commaIdx + 1);
            const isBase64 = /;base64/.test(sanitized);
            const buf = isBase64 ? Buffer.from(payload, "base64") : Buffer.from(decodeURIComponent(payload));
            if (buf.byteLength > MAX_BYTES)
                throw new Error("asset too large");
            node_fs_1.default.writeFileSync(localPath, buf);
        }
        return { localPath, localUrl: `file://${localPath}` };
    }
    // https / ipfs gateway. Follow redirects manually so every hop is re-run
    // through sanitizeIpcUrl — otherwise an attacker-controlled NFT URL could
    // 302 to a loopback / private host and bypass SSRF protections that only
    // ran against the initial URL.
    const MAX_REDIRECTS = 5;
    let current = sanitized;
    let res = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        res = await fetch(current, { redirect: "manual" });
        const status = res.status;
        if (status >= 300 && status < 400) {
            const loc = res.headers.get("location");
            if (!loc)
                throw new Error(`redirect with no location (${status})`);
            const nextUrl = new URL(loc, current).toString();
            const nextSafe = (0, urlSanitizer_1.sanitizeIpcUrl)(nextUrl);
            if (!nextSafe || nextSafe.startsWith("data:")) {
                throw new Error("redirect rejected by sanitizer");
            }
            current = nextSafe;
            continue;
        }
        break;
    }
    if (!res)
        throw new Error("no response");
    if (!res.ok)
        throw new Error(`fetch failed: ${res.status}`);
    const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    // Strict allowlist: reject empty/unknown content-type as well as anything
    // outside the safe image MIME set. Never write `.bin` blobs to the cache.
    if (!contentType || !SAFE_IMAGE_MIMES.has(contentType)) {
        throw new Error(`unsafe content-type: ${contentType || "<missing>"}`);
    }
    const lenHeader = res.headers.get("content-length");
    if (lenHeader && Number(lenHeader) > MAX_BYTES)
        throw new Error("asset too large");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > MAX_BYTES)
        throw new Error("asset too large");
    const ext = contentType.split("/")[1].replace("+xml", "");
    const localPath = node_path_1.default.join(exports.ASSET_CACHE_DIR, `${hash}.${ext}`);
    node_fs_1.default.writeFileSync(localPath, buf);
    return { localPath, localUrl: `file://${localPath}` };
}
function clearCache() {
    if (!node_fs_1.default.existsSync(exports.ASSET_CACHE_DIR))
        return;
    for (const entry of node_fs_1.default.readdirSync(exports.ASSET_CACHE_DIR)) {
        try {
            node_fs_1.default.unlinkSync(node_path_1.default.join(exports.ASSET_CACHE_DIR, entry));
        }
        catch { /* ignore */ }
    }
}
//# sourceMappingURL=assetCache.js.map