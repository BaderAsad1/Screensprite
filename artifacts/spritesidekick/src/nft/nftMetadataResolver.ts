import { normalizeAssetUrl, looksLikeHtml } from "./ipfs";
import type { NormalizedNFTMetadata, NFTAttribute } from "../shared/types";

/**
 * Robust NFT metadata normalizer. Treats input as untrusted data.
 * Handles common conventions across OpenSea, ERC721, ERC1155, etc.
 */
export function normalizeNFTMetadata(
  raw: unknown,
  preferredIpfsGateway: string,
): NormalizedNFTMetadata {
  const r = (raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {});
  const get = (k: string) => (typeof r[k] === "string" ? (r[k] as string) : undefined);

  const image = normalizeAssetUrl(get("image") || get("image_url"), preferredIpfsGateway) ?? undefined;
  const imageUrl = normalizeAssetUrl(get("image_url"), preferredIpfsGateway) ?? image;
  let animationUrl = normalizeAssetUrl(get("animation_url"), preferredIpfsGateway) ?? undefined;
  // Reject HTML animation_url for safety
  if (animationUrl && looksLikeHtml(animationUrl)) {
    animationUrl = undefined;
  }

  const attributes = parseAttributes(r["attributes"]);
  const filesEntries = parseFiles(r["properties"], preferredIpfsGateway);
  const tokenUri = get("tokenUri") || get("token_uri");

  return {
    name: get("name"),
    description: get("description"),
    image,
    imageUrl,
    animationUrl,
    externalUrl: normalizeAssetUrl(get("external_url"), preferredIpfsGateway) ?? undefined,
    attributes,
    filesEntries,
    tokenUri,
    raw: r,
  };
}

function parseAttributes(input: unknown): NFTAttribute[] | undefined {
  if (!Array.isArray(input)) return undefined;
  const out: NFTAttribute[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const trait_type = typeof obj.trait_type === "string" ? obj.trait_type : undefined;
    const value = obj.value;
    if (trait_type && (typeof value === "string" || typeof value === "number")) {
      out.push({ trait_type, value });
    }
  }
  return out.length ? out : undefined;
}

function parseFiles(
  input: unknown,
  gateway: string,
): { name?: string; url: string; type?: string }[] | undefined {
  if (!input || typeof input !== "object") return undefined;
  const props = input as Record<string, unknown>;
  const files = props["files"];
  if (!Array.isArray(files)) return undefined;
  const out: { name?: string; url: string; type?: string }[] = [];
  for (const f of files) {
    if (!f) continue;
    if (typeof f === "string") {
      const u = normalizeAssetUrl(f, gateway);
      if (u) out.push({ url: u });
    } else if (typeof f === "object") {
      const obj = f as Record<string, unknown>;
      const uri = typeof obj.uri === "string" ? obj.uri : typeof obj.url === "string" ? obj.url : undefined;
      const u = normalizeAssetUrl(uri, gateway);
      if (u) {
        out.push({
          url: u,
          name: typeof obj.name === "string" ? obj.name : undefined,
          type: typeof obj.type === "string" ? obj.type : undefined,
        });
      }
    }
  }
  return out.length ? out : undefined;
}
