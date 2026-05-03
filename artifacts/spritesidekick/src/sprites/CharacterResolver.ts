import type { CharacterSource, NFTItem, NormalizedNFTMetadata, SpriteMappingsFile } from "../shared/types";
import { resolveNFTSprite } from "../nft/nftSpriteResolver";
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
  const id = `nft:${opts.nft.chain}:${opts.nft.contractAddress}:${opts.nft.tokenId}`;
  const displayName = opts.nft.nftName ?? opts.meta.name ?? `${opts.nft.collectionName ?? "NFT"} #${opts.nft.tokenId}`;
  const resolve = (u?: string) => (u ? opts.resolveAsset?.(u) ?? u : undefined);

  switch (resolution.strategy) {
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
      // Fallthrough to placeholder if override target not found
      return placeholderCharacter(displayName);
    }
    default:
      return placeholderCharacter(displayName);
  }
}

export function placeholderCharacter(displayName = "Sidekick"): CharacterSource {
  return {
    id: "placeholder:default",
    sourceType: "placeholder",
    displayName,
    animationMode: "placeholder",
    scale: 1,
    animationSpeed: 1,
    walkSpeed: 60,
  };
}
