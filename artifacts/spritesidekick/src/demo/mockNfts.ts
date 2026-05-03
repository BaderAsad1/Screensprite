import type { NFTItem } from "../shared/types";

/**
 * Demo NFT data covering each resolver path so the Replit web preview
 * exercises the full pipeline without a wallet connection.
 */
export const MOCK_NFTS: NFTItem[] = [
  {
    chain: "ethereum",
    ownerAddress: "0xS1DEKICK000000000000000000000000DEADBEEF",
    contractAddress: "0x000000000000000000000000000000000000Spr1",
    tokenId: "1",
    tokenType: "ERC721",
    collectionName: "Pixel Pals",
    nftName: "Pixel Pal #001",
    imageUrl: "https://placehold.co/96x96/6366f1/ffffff/png?text=PP",
    spriteCompatibilityStatus: "sprite-detected",
    rawMetadata: {
      name: "Pixel Pal #001",
      description: "An NFT with a real sprite_sheet field.",
      imageUrl: "https://placehold.co/96x96/6366f1/ffffff/png?text=PP",
      attributes: [{ trait_type: "Species", value: "Pixel" }],
      raw: {
        name: "Pixel Pal #001",
        image: "https://placehold.co/96x96/6366f1/ffffff/png?text=PP",
        sprite_sheet: "https://placehold.co/192x48/6366f1/ffffff/png?text=PP",
      },
    },
  },
  {
    chain: "polygon",
    ownerAddress: "0xS1DEKICK000000000000000000000000DEADBEEF",
    contractAddress: "0x000000000000000000000000000000000000G1f1",
    tokenId: "42",
    tokenType: "ERC721",
    collectionName: "Loop Beasts",
    nftName: "Loop Beast #42",
    imageUrl: "https://placehold.co/96x96/16a34a/ffffff/gif?text=GIF",
    animationUrl: "https://placehold.co/96x96/16a34a/ffffff/gif?text=GIF",
    spriteCompatibilityStatus: "gif-detected",
    rawMetadata: {
      name: "Loop Beast #42",
      description: "An animated GIF NFT.",
      imageUrl: "https://placehold.co/96x96/16a34a/ffffff/gif?text=GIF",
      animationUrl: "https://placehold.co/96x96/16a34a/ffffff/gif?text=GIF",
      raw: {},
    },
  },
  {
    chain: "base",
    ownerAddress: "0xS1DEKICK000000000000000000000000DEADBEEF",
    contractAddress: "0x000000000000000000000000000000000000Stat",
    tokenId: "7",
    tokenType: "ERC721",
    collectionName: "Still Lifes",
    nftName: "Still Life #007",
    imageUrl: "https://placehold.co/96x96/ea580c/ffffff/png?text=Still",
    spriteCompatibilityStatus: "static-fallback",
    rawMetadata: {
      name: "Still Life #007",
      description: "A static-only NFT — falls back to static companion mode.",
      imageUrl: "https://placehold.co/96x96/ea580c/ffffff/png?text=Still",
      raw: {},
    },
  },
  {
    chain: "ethereum",
    ownerAddress: "0xS1DEKICK000000000000000000000000DEADBEEF",
    contractAddress: "0x0000000000000000000000000000000000000Cat",
    tokenId: "13",
    tokenType: "ERC721",
    collectionName: "Demo Cats",
    nftName: "Demo Cat #013",
    imageUrl: "https://placehold.co/96x96/db2777/ffffff/png?text=Cat",
    spriteCompatibilityStatus: "trait-mapped",
    rawMetadata: {
      name: "Demo Cat #013",
      description: "Resolved to cat-default via trait mapping.",
      imageUrl: "https://placehold.co/96x96/db2777/ffffff/png?text=Cat",
      attributes: [{ trait_type: "Species", value: "Cat" }],
      raw: {},
    },
  },
];
