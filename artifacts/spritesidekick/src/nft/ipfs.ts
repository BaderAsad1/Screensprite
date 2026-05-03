import { ALLOWED_PROTOCOLS, SAFE_IMAGE_EXTS } from "../shared/constants";

const ARWEAVE_GATEWAY = "https://arweave.net";

/**
 * Normalize various URL forms (ipfs://, ar://, https://, data:) to a safe https/data URL.
 * Returns null if the protocol is unsupported / unsafe.
 */
export function normalizeAssetUrl(
  raw: string | undefined | null,
  preferredIpfsGateway: string,
): string | null {
  if (!raw) return null;
  const url = raw.trim();
  if (!url) return null;

  // data: URLs — only allow image/* and application/json
  if (url.startsWith("data:")) {
    const allowed = /^data:(image\/(png|jpe?g|webp|gif|svg\+xml)|application\/json)[;,]/i;
    if (allowed.test(url)) return url;
    return null;
  }

  // ipfs:// or ipfs:CID
  if (url.startsWith("ipfs://")) {
    let path = url.slice("ipfs://".length);
    if (path.startsWith("ipfs/")) path = path.slice("ipfs/".length);
    return `${stripTrailingSlash(preferredIpfsGateway)}/ipfs/${path}`;
  }

  // ar://
  if (url.startsWith("ar://")) {
    const id = url.slice("ar://".length);
    return `${ARWEAVE_GATEWAY}/${id}`;
  }

  // bare CID heuristic
  if (/^(Qm[1-9A-HJ-NP-Za-km-z]{44,}|baf[a-z0-9]{50,})(\/.*)?$/.test(url)) {
    return `${stripTrailingSlash(preferredIpfsGateway)}/ipfs/${url}`;
  }

  // Validate generic URL
  try {
    const parsed = new URL(url);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) return null;
    if (parsed.protocol === "ipfs:") {
      return `${stripTrailingSlash(preferredIpfsGateway)}/ipfs/${parsed.host}${parsed.pathname}`;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function stripTrailingSlash(s: string): string {
  return s.replace(/\/$/, "");
}

export function looksLikeImageUrl(url: string): boolean {
  if (url.startsWith("data:image/")) return true;
  try {
    const u = new URL(url);
    const lower = u.pathname.toLowerCase();
    for (const ext of SAFE_IMAGE_EXTS) {
      if (lower.endsWith(ext)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function looksLikeGifUrl(url: string): boolean {
  if (url.startsWith("data:image/gif")) return true;
  try {
    const u = new URL(url);
    return u.pathname.toLowerCase().endsWith(".gif");
  } catch {
    return false;
  }
}

export function looksLikeJsonUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.pathname.toLowerCase().endsWith(".json");
  } catch {
    return false;
  }
}

export function looksLikeHtml(url: string): boolean {
  try {
    const u = new URL(url);
    const p = u.pathname.toLowerCase();
    return p.endsWith(".html") || p.endsWith(".htm");
  } catch {
    return false;
  }
}
