import { app } from "electron";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import { sanitizeIpcUrl } from "./urlSanitizer";

const SAFE_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"]);
const MAX_BYTES = 8 * 1024 * 1024; // 8 MB cap per asset

export const ASSET_CACHE_DIR = path.join(app.getPath("userData"), "asset-cache");

/**
 * Download an asset to userData/asset-cache, only allowing safe image types.
 * Returns the local file:// URL or throws.
 */
export async function downloadToCache(url: string): Promise<{ localPath: string; localUrl: string }> {
  const sanitized = sanitizeIpcUrl(url);
  if (!sanitized) throw new Error("rejected url");
  const hash = crypto.createHash("sha256").update(sanitized).digest("hex").slice(0, 32);

  // data: URL — write directly
  if (sanitized.startsWith("data:")) {
    const match = /^data:([^;,]+)[;,]/.exec(sanitized);
    const mime = match?.[1]?.toLowerCase();
    if (!mime || !SAFE_IMAGE_MIMES.has(mime)) throw new Error("unsafe data url");
    const ext = mime.split("/")[1].replace("+xml", "");
    const localPath = path.join(ASSET_CACHE_DIR, `${hash}.${ext}`);
    if (!fs.existsSync(localPath)) {
      const commaIdx = sanitized.indexOf(",");
      const payload = sanitized.slice(commaIdx + 1);
      const isBase64 = /;base64/.test(sanitized);
      const buf = isBase64 ? Buffer.from(payload, "base64") : Buffer.from(decodeURIComponent(payload));
      if (buf.byteLength > MAX_BYTES) throw new Error("asset too large");
      fs.writeFileSync(localPath, buf);
    }
    return { localPath, localUrl: `file://${localPath}` };
  }

  // https / ipfs gateway. Follow redirects manually so every hop is re-run
  // through sanitizeIpcUrl — otherwise an attacker-controlled NFT URL could
  // 302 to a loopback / private host and bypass SSRF protections that only
  // ran against the initial URL.
  const MAX_REDIRECTS = 5;
  let current = sanitized;
  let res: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    res = await fetch(current, { redirect: "manual" });
    const status = res.status;
    if (status >= 300 && status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error(`redirect with no location (${status})`);
      const nextUrl = new URL(loc, current).toString();
      const nextSafe = sanitizeIpcUrl(nextUrl);
      if (!nextSafe || nextSafe.startsWith("data:")) {
        throw new Error("redirect rejected by sanitizer");
      }
      current = nextSafe;
      continue;
    }
    break;
  }
  if (!res) throw new Error("no response");
  if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  // Strict allowlist: reject empty/unknown content-type as well as anything
  // outside the safe image MIME set. Never write `.bin` blobs to the cache.
  if (!contentType || !SAFE_IMAGE_MIMES.has(contentType)) {
    throw new Error(`unsafe content-type: ${contentType || "<missing>"}`);
  }
  const lenHeader = res.headers.get("content-length");
  if (lenHeader && Number(lenHeader) > MAX_BYTES) throw new Error("asset too large");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength > MAX_BYTES) throw new Error("asset too large");
  const ext = contentType.split("/")[1].replace("+xml", "");
  const localPath = path.join(ASSET_CACHE_DIR, `${hash}.${ext}`);
  fs.writeFileSync(localPath, buf);
  return { localPath, localUrl: `file://${localPath}` };
}

export function clearCache(): void {
  if (!fs.existsSync(ASSET_CACHE_DIR)) return;
  for (const entry of fs.readdirSync(ASSET_CACHE_DIR)) {
    try { fs.unlinkSync(path.join(ASSET_CACHE_DIR, entry)); } catch { /* ignore */ }
  }
}
