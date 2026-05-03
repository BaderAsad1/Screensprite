import type { ChainId, SolanaCluster, WalletKind } from "./constants";

export type AnimationMode = "spritesheet" | "strip" | "gif" | "static" | "placeholder";

export type SpriteCompatibilityStatus =
  | "sprite-detected"
  | "gif-detected"
  | "static-fallback"
  | "trait-mapped"
  | "manual-override"
  | "unknown";

export type ResolverStrategy =
  | "direct-sprite"
  | "gif"
  | "static-image"
  | "ai-generated"
  | "trait-mapped"
  | "manual-override"
  | "placeholder";

export type AiSpriteProvider = "none" | "replicate" | "fal" | "openai";

export interface CharacterBase {
  id: string;
  displayName: string;
  previewImage?: string;
  animationMode: AnimationMode;
  spriteSheetPath?: string;
  atlasPath?: string;
  imagePath?: string;
  scale: number;
  animationSpeed: number;
  walkSpeed: number;
  metadata?: Record<string, unknown>;
}

export interface LocalSpriteCharacter extends CharacterBase {
  sourceType: "local-sprite";
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
  fps?: number;
  animationNames?: string[];
}

export interface NFTSpriteCharacter extends CharacterBase {
  sourceType: "nft-sprite";
  nft: NFTRef;
}

export interface NFTStaticImageCharacter extends CharacterBase {
  sourceType: "nft-static";
  nft: NFTRef;
}

export interface NFTMappedSpriteCharacter extends CharacterBase {
  sourceType: "nft-mapped";
  nft: NFTRef;
  spritePackId: string;
}

export interface PlaceholderCharacter extends CharacterBase {
  sourceType: "placeholder";
  // Optional NFT identity preserved when placeholder is used as a fallback
  // for an unresolved NFT — keeps React keys / dedupe stable.
  nft?: NFTRef;
}

export type CharacterSource =
  | LocalSpriteCharacter
  | NFTSpriteCharacter
  | NFTStaticImageCharacter
  | NFTMappedSpriteCharacter
  | PlaceholderCharacter;

export interface NFTRef {
  chain: ChainId;
  contractAddress: string;
  tokenId: string;
}

export interface NFTAttribute {
  trait_type: string;
  value: string | number;
}

export interface NormalizedNFTMetadata {
  name?: string;
  description?: string;
  image?: string;
  imageUrl?: string;
  animationUrl?: string;
  externalUrl?: string;
  attributes?: NFTAttribute[];
  filesEntries?: { name?: string; url: string; type?: string }[];
  tokenUri?: string;
  raw?: Record<string, unknown>;
}

export interface NFTItem {
  chain: ChainId;
  ownerAddress: string;
  contractAddress: string;
  tokenId: string;
  tokenType: "ERC721" | "ERC1155" | "UNKNOWN";
  collectionName?: string;
  nftName?: string;
  imageUrl?: string;
  animationUrl?: string;
  tokenUri?: string;
  rawMetadata?: NormalizedNFTMetadata;
  resolvedAssetPath?: string;
  spriteCompatibilityStatus: SpriteCompatibilityStatus;
  selectedResolverStrategy?: ResolverStrategy;
}

export interface NFTPage {
  items: NFTItem[];
  cursor?: string;
}

export interface NFTProvider {
  name: string;
  getOwnedNFTs(params: {
    ownerAddress: string;
    chains: ChainId[];
    cursor?: string;
  }): Promise<NFTPage>;
  getNFTMetadata(params: {
    chain: ChainId;
    contractAddress: string;
    tokenId: string;
  }): Promise<NormalizedNFTMetadata>;
}

export interface CollectionRule {
  match: { trait_type: string; value: string | number };
  spritePack: string;
}

export interface CollectionMappingEntry {
  chain: ChainId;
  contract: string;
  name?: string;
  rules: CollectionRule[];
}

export interface ManualOverride {
  chain: ChainId;
  contract: string;
  tokenId: string;
  spritePackId?: string;
  localCharacterId?: string;
  /** When true, the resolver pipeline tries to AI-generate a sprite sheet from the static image. */
  aiGenerate?: boolean;
}

export interface AiSpriteGenerationResult {
  spriteSheetUrl: string;
  atlasUrl?: string;
  /** Local file:// URL after caching, when generated via the desktop app. */
  localUrl?: string;
}

export interface SpriteMappingsFile {
  collectionRules: CollectionMappingEntry[];
  manualOverrides: ManualOverride[];
}

export interface AppSettings {
  reownProjectId: string;
  alchemyApiKey: string;
  heliusApiKey: string;
  walletKind: WalletKind;
  solanaCluster: SolanaCluster;
  enabledChains: ChainId[];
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
  aiSpriteProvider?: AiSpriteProvider;
  aiSpriteApiKey?: string;
  aiSpriteModel?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  reownProjectId: "",
  alchemyApiKey: "",
  heliusApiKey: "",
  walletKind: "evm",
  solanaCluster: "mainnet",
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

export interface OverlayCommand {
  action:
    | "say"
    | "change-character"
    | "pause"
    | "resume"
    | "hide"
    | "show"
    | "open-settings"
    | "open-nft-picker";
  payload?: unknown;
}
