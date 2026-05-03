import { SPRITE_METADATA_FIELDS, SPRITE_FILE_NAME_HINTS } from "../shared/constants";
import { looksLikeGifUrl, looksLikeImageUrl, normalizeAssetUrl } from "./ipfs";
import type {
  NFTItem,
  NormalizedNFTMetadata,
  ResolverStrategy,
  SpriteCompatibilityStatus,
  SpriteMappingsFile,
  CollectionMappingEntry,
} from "../shared/types";

export interface SpriteResolution {
  strategy: ResolverStrategy;
  status: SpriteCompatibilityStatus;
  spriteSheetUrl?: string;
  atlasUrl?: string;
  gifUrl?: string;
  imageUrl?: string;
  spritePackId?: string;
  localCharacterId?: string;
}

export function resolveNFTSprite(
  nft: NFTItem,
  meta: NormalizedNFTMetadata,
  mappings: SpriteMappingsFile,
  preferredIpfsGateway: string,
): SpriteResolution {
  // Spec ordering: 1. direct sprite -> 2. animated GIF -> 3. static image
  // fallback -> 4. trait-mapped -> 5. manual override -> 6. placeholder.
  // Each step short-circuits on success.

  // 1. Direct sprite metadata
  const direct = findDirectSpriteAsset(meta, preferredIpfsGateway);
  if (direct.spriteSheetUrl) {
    return {
      strategy: "direct-sprite",
      status: "sprite-detected",
      spriteSheetUrl: direct.spriteSheetUrl,
      atlasUrl: direct.atlasUrl,
    };
  }

  // 2. Animated GIF
  const gifUrl = meta.animationUrl && looksLikeGifUrl(meta.animationUrl)
    ? meta.animationUrl
    : meta.imageUrl && looksLikeGifUrl(meta.imageUrl)
    ? meta.imageUrl
    : undefined;
  if (gifUrl) {
    return { strategy: "gif", status: "gif-detected", gifUrl };
  }

  // 3. Static image fallback
  const staticImg = meta.imageUrl && looksLikeImageUrl(meta.imageUrl)
    ? meta.imageUrl
    : meta.image && looksLikeImageUrl(meta.image)
    ? meta.image
    : meta.imageUrl ?? meta.image;
  if (staticImg) {
    return {
      strategy: "static-image",
      status: "static-fallback",
      imageUrl: staticImg,
    };
  }

  // 4. Collection trait mapping
  const mapped = matchCollectionMapping(nft, meta, mappings.collectionRules);
  if (mapped) {
    return {
      strategy: "trait-mapped",
      status: "trait-mapped",
      spritePackId: mapped,
    };
  }

  // 5. Manual per-token override
  const override = mappings.manualOverrides.find(
    (m) =>
      m.chain === nft.chain &&
      m.contract.toLowerCase() === nft.contractAddress.toLowerCase() &&
      m.tokenId === nft.tokenId,
  );
  if (override && (override.spritePackId || override.localCharacterId)) {
    return {
      strategy: "manual-override",
      status: "manual-override",
      spritePackId: override.spritePackId,
      localCharacterId: override.localCharacterId,
    };
  }

  // 6. Placeholder
  return { strategy: "placeholder", status: "unknown" };
}

function findDirectSpriteAsset(
  meta: NormalizedNFTMetadata,
  gateway: string,
): { spriteSheetUrl?: string; atlasUrl?: string } {
  const raw = meta.raw ?? {};
  let spriteSheetUrl: string | undefined;
  let atlasUrl: string | undefined;

  for (const field of SPRITE_METADATA_FIELDS) {
    const v = raw[field];
    if (typeof v === "string") {
      const u = normalizeAssetUrl(v, gateway);
      if (!u) continue;
      if (field.includes("atlas") && u.endsWith(".json")) atlasUrl = u;
      else if (!spriteSheetUrl) spriteSheetUrl = u;
    } else if (v && typeof v === "object") {
      const obj = v as Record<string, unknown>;
      const sheet = typeof obj.sheet === "string" ? obj.sheet : typeof obj.url === "string" ? obj.url : undefined;
      const atlas = typeof obj.atlas === "string" ? obj.atlas : typeof obj.json === "string" ? obj.json : undefined;
      const sheetUrl = sheet ? normalizeAssetUrl(sheet, gateway) : null;
      const atlasU = atlas ? normalizeAssetUrl(atlas, gateway) : null;
      if (sheetUrl && !spriteSheetUrl) spriteSheetUrl = sheetUrl;
      if (atlasU && !atlasUrl) atlasUrl = atlasU;
    }
  }

  if (!spriteSheetUrl && meta.filesEntries) {
    for (const f of meta.filesEntries) {
      const lower = (f.name ?? f.url).toLowerCase();
      if (SPRITE_FILE_NAME_HINTS.some((h) => lower.includes(h))) {
        if (lower.endsWith(".json") && !atlasUrl) atlasUrl = f.url;
        else if (!spriteSheetUrl) spriteSheetUrl = f.url;
      }
    }
  }

  return { spriteSheetUrl, atlasUrl };
}

function matchCollectionMapping(
  nft: NFTItem,
  meta: NormalizedNFTMetadata,
  rules: CollectionMappingEntry[],
): string | null {
  const collection = rules.find(
    (r) =>
      r.chain === nft.chain &&
      r.contract.toLowerCase() === nft.contractAddress.toLowerCase(),
  );
  if (!collection) return null;
  const attrs = meta.attributes ?? [];
  for (const rule of collection.rules) {
    const match = attrs.find(
      (a) =>
        a.trait_type.toLowerCase() === rule.match.trait_type.toLowerCase() &&
        String(a.value).toLowerCase() === String(rule.match.value).toLowerCase(),
    );
    if (match) return rule.spritePack;
  }
  return null;
}

/**
 * Async variant of `resolveNFTSprite` that inserts an optional AI sprite
 * generation step. Behaviorally, this only intercepts the resolver when the
 * sync pipeline already short-circuited at the static-image step AND the
 * per-NFT `aiGenerate` opt-in is set on the matching manual-override entry.
 * (Earlier strategies — direct sprite, GIF — still win, and downstream
 * strategies like trait-mapped / manual-override are not re-evaluated since
 * the sync pipeline already returned static-image for this token.) If the
 * generator returns null (no API key, model not configured, network error,
 * unsupported response shape, etc.) the resolver falls back to the original
 * static-image resolution.
 */
export async function resolveNFTSpriteAsync(
  nft: NFTItem,
  meta: NormalizedNFTMetadata,
  mappings: SpriteMappingsFile,
  preferredIpfsGateway: string,
  aiGenerate?: (imageUrl: string) => Promise<{ spriteSheetUrl: string; atlasUrl?: string; localUrl?: string } | null>,
): Promise<SpriteResolution> {
  const sync = resolveNFTSprite(nft, meta, mappings, preferredIpfsGateway);

  // Only intercept the static-image step when the user has opted in for this token.
  if (sync.strategy !== "static-image" || !aiGenerate) return sync;

  const optedIn = mappings.manualOverrides.some(
    (m) =>
      m.aiGenerate === true &&
      m.chain === nft.chain &&
      m.contract.toLowerCase() === nft.contractAddress.toLowerCase() &&
      m.tokenId === nft.tokenId,
  );
  if (!optedIn || !sync.imageUrl) return sync;

  try {
    const result = await aiGenerate(sync.imageUrl);
    if (result?.spriteSheetUrl) {
      return {
        strategy: "ai-generated",
        status: "sprite-detected",
        spriteSheetUrl: result.localUrl ?? result.spriteSheetUrl,
        atlasUrl: result.atlasUrl,
        imageUrl: sync.imageUrl,
      };
    }
  } catch {
    /* fall through to static-image */
  }
  return sync;
}
