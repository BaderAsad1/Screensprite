import type { CharacterSource, NFTItem, NormalizedNFTMetadata, SpriteMappingsFile, AiSpriteGenerationResult, NFTRef } from "../shared/types";
import { resolveNFTSprite, resolveNFTSpriteAsync, type SpriteResolution } from "../nft/nftSpriteResolver";
import { listSpritePacks } from "./spritePacks";

/**
 * Convert an NFTItem (with metadata) into a runnable CharacterSource.
 * Used by both the Electron main process (when downloading assets) and the
 * web preview (which uses remote URLs directly).
 */
export function nftToCharacter(opts: {
  nft: NFTItem;
  meta: NormalizedNFTMetadata;
  mappings: SpriteMappingsFile;
  preferredIpfsGateway: string;
  /** Returns local path/url for cached assets if available. */
  resolveAsset?: (url: string) => string;
}): CharacterSource {
  const resolution = resolveNFTSprite(opts.nft, opts.meta, opts.mappings, opts.preferredIpfsGateway);
  return resolutionToCharacter(opts.nft, opts.meta, resolution, opts.resolveAsset);
}

/**
 * Async variant of `nftToCharacter`. When `aiGenerate` is supplied and the
 * NFT has opted in (per the manual-override entry's `aiGenerate` flag), the
 * resolver attempts AI sprite generation in place of the static-image step.
 */
export async function nftToCharacterAsync(opts: {
  nft: NFTItem;
  meta: NormalizedNFTMetadata;
  mappings: SpriteMappingsFile;
  preferredIpfsGateway: string;
  resolveAsset?: (url: string) => string;
  aiGenerate?: (imageUrl: string) => Promise<AiSpriteGenerationResult | null>;
}): Promise<CharacterSource> {
  const resolution = await resolveNFTSpriteAsync(
    opts.nft,
    opts.meta,
    opts.mappings,
    opts.preferredIpfsGateway,
    opts.aiGenerate,
  );
  return resolutionToCharacter(opts.nft, opts.meta, resolution, opts.resolveAsset);
}

function resolutionToCharacter(
  nft: NFTItem,
  meta: NormalizedNFTMetadata,
  resolution: SpriteResolution,
  resolveAsset?: (url: string) => string,
): CharacterSource {
  const id = `nft:${nft.chain}:${nft.contractAddress}:${nft.tokenId}`;
  const displayName = nft.nftName ?? meta.name ?? `${nft.collectionName ?? "NFT"} #${nft.tokenId}`;
  const resolve = (u?: string) => (u ? resolveAsset?.(u) ?? u : undefined);
  const opts = { nft };

  switch (resolution.strategy) {
    case "ai-generated":
      return {
        id,
        sourceType: "nft-sprite",
        displayName,
        animationMode: "strip",
        previewImage: resolve(nft.imageUrl),
        spriteSheetPath: resolution.spriteSheetUrl ?? "",
        atlasPath: resolution.atlasUrl,
        scale: 1,
        animationSpeed: 1,
        walkSpeed: 60,
        nft: { chain: nft.chain, contractAddress: nft.contractAddress, tokenId: nft.tokenId },
      };
    case "direct-sprite":
      return {
        id,
        sourceType: "nft-sprite",
        displayName,
        animationMode: "strip",
        previewImage: resolve(opts.nft.imageUrl),
        spriteSheetPath: resolve(resolution.spriteSheetUrl) ?? "",
        atlasPath: resolve(resolution.atlasUrl),
        scale: 1,
        animationSpeed: 1,
        walkSpeed: 60,
        nft: { chain: opts.nft.chain, contractAddress: opts.nft.contractAddress, tokenId: opts.nft.tokenId },
      };
    case "trait-mapped": {
      const pack = listSpritePacks().find((p) => p.id === resolution.spritePackId);
      return {
        id,
        sourceType: "nft-mapped",
        displayName,
        animationMode: pack?.animationMode ?? "strip",
        previewImage: resolve(opts.nft.imageUrl),
        spriteSheetPath: pack?.spriteSheetPath ?? "",
        scale: 1,
        animationSpeed: 1,
        walkSpeed: 60,
        nft: { chain: opts.nft.chain, contractAddress: opts.nft.contractAddress, tokenId: opts.nft.tokenId },
        spritePackId: resolution.spritePackId ?? "",
      };
    }
    case "gif":
      return {
        id,
        sourceType: "nft-static",
        displayName,
        animationMode: "gif",
        previewImage: resolve(opts.nft.imageUrl),
        imagePath: resolve(resolution.gifUrl) ?? "",
        scale: 1,
        animationSpeed: 1,
        walkSpeed: 60,
        nft: { chain: opts.nft.chain, contractAddress: opts.nft.contractAddress, tokenId: opts.nft.tokenId },
      };
    case "static-image":
      return {
        id,
        sourceType: "nft-static",
        displayName,
        animationMode: "static",
        previewImage: resolve(opts.nft.imageUrl),
        imagePath: resolve(resolution.imageUrl) ?? "",
        scale: 1,
        animationSpeed: 1,
        walkSpeed: 60,
        nft: { chain: opts.nft.chain, contractAddress: opts.nft.contractAddress, tokenId: opts.nft.tokenId },
      };
    case "manual-override": {
      const pack = listSpritePacks().find((p) => p.id === resolution.spritePackId);
      if (pack) {
        return {
          id,
          sourceType: "nft-mapped",
          displayName,
          animationMode: pack.animationMode,
          spriteSheetPath: pack.spriteSheetPath,
          scale: 1,
          animationSpeed: 1,
          walkSpeed: 60,
          nft: { chain: opts.nft.chain, contractAddress: opts.nft.contractAddress, tokenId: opts.nft.tokenId },
          spritePackId: pack.id,
        };
      }
      // Fallthrough to placeholder if override target not found — keep the
      // NFT-derived id so unresolved NFTs don't collide on a single placeholder key.
      return placeholderForNft(displayName, id, opts.nft);
    }
    default:
      return placeholderForNft(displayName, id, opts.nft);
  }
}

function placeholderForNft(displayName: string, id: string, nft: NFTRef): CharacterSource {
  return {
    id,
    sourceType: "placeholder",
    displayName,
    animationMode: "placeholder",
    scale: 1,
    animationSpeed: 1,
    walkSpeed: 60,
    nft: { chain: nft.chain, contractAddress: nft.contractAddress, tokenId: nft.tokenId },
  };
}

export function placeholderCharacter(displayName = "Sidekick"): CharacterSource {
  // Derive a stable id from the display name so two placeholders with
  // different names don't collide on the same React key.
  const slug = displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "default";
  return {
    id: `placeholder:${slug}`,
    sourceType: "placeholder",
    displayName,
    animationMode: "placeholder",
    scale: 1,
    animationSpeed: 1,
    walkSpeed: 60,
  };
}
