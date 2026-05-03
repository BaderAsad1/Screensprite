export const APP_NAME = "SpriteSidekick";

export const SUPPORTED_CHAINS = [
  { id: "ethereum", name: "Ethereum", chainId: 1, alchemyHost: "eth-mainnet.g.alchemy.com" },
  { id: "polygon", name: "Polygon", chainId: 137, alchemyHost: "polygon-mainnet.g.alchemy.com" },
  { id: "base", name: "Base", chainId: 8453, alchemyHost: "base-mainnet.g.alchemy.com" },
  { id: "arbitrum", name: "Arbitrum", chainId: 42161, alchemyHost: "arb-mainnet.g.alchemy.com" },
  { id: "optimism", name: "Optimism", chainId: 10, alchemyHost: "opt-mainnet.g.alchemy.com" },
] as const;

export type EvmChainId = (typeof SUPPORTED_CHAINS)[number]["id"];
export type SolanaChainId = "solana";
export type ChainId = EvmChainId | SolanaChainId;

export const SOLANA_CLUSTERS = ["mainnet", "devnet"] as const;
export type SolanaCluster = (typeof SOLANA_CLUSTERS)[number];

// Helius does not expose a public testnet DAS endpoint, so we only ship the
// two clusters Helius actually serves and use them everywhere.
export const HELIUS_RPC_HOSTS: Record<SolanaCluster, string> = {
  mainnet: "mainnet.helius-rpc.com",
  devnet: "devnet.helius-rpc.com",
};

// Base58 (no 0/O/I/l) length 32-44 — Phantom/Backpack public keys.
export const SOLANA_ADDRESS_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export type WalletKind = "evm" | "solana";

export const DEFAULT_IPFS_GATEWAY = "https://ipfs.io";

export const SAFE_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml",
]);

export const SAFE_IMAGE_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg",
]);

export const SAFE_VIDEO_MIMES = new Set(["video/mp4", "video/webm"]);

export const ALLOWED_PROTOCOLS = new Set(["https:", "data:", "ipfs:", "ar:"]);

export const SPEECH_LINES = [
  "gm.",
  "I found my wallet.",
  "Still non-fungible.",
  "Walking the desktop chain.",
  "Right-click me for alpha.",
  "I'm not Clippy. I'm rarer.",
  "Floor's holding.",
  "Don't mind me, just vibing.",
  "Tab-switching detected.",
  "Diamond paws.",
];

export const SPRITE_METADATA_FIELDS = [
  "sprite",
  "sprite_url",
  "spriteSheet",
  "sprite_sheet",
  "spritesheet",
  "atlas",
  "atlas_json",
  "animation",
  "animations",
  "frames",
] as const;

export const SPRITE_FILE_NAME_HINTS = [
  "walk", "idle", "sprite", "spritesheet", "atlas",
];

export const IPC_CHANNELS = {
  GET_SETTINGS: "settings:get",
  SAVE_SETTINGS: "settings:save",
  GET_CHARACTERS: "characters:get",
  ADD_CHARACTER: "characters:add",
  REMOVE_CHARACTER: "characters:remove",
  SET_ACTIVE_CHARACTER: "characters:setActive",
  GET_NFT_CACHE: "nft:cache:get",
  SAVE_NFT_CACHE: "nft:cache:save",
  GET_SPRITE_MAPPINGS: "sprite:mappings:get",
  SAVE_SPRITE_MAPPINGS: "sprite:mappings:save",
  ATTACH_SPRITE_TO_NFT: "sprite:attach",
  RESOLVE_NFT: "nft:resolve",
  DOWNLOAD_ASSET: "asset:download",
  CLEAR_ASSET_CACHE: "asset:clearCache",
  TOGGLE_CLICK_THROUGH: "overlay:toggleClickThrough",
  OVERLAY_SHOW: "overlay:show",
  OVERLAY_HIDE: "overlay:hide",
  OVERLAY_PAUSE: "overlay:pause",
  OVERLAY_RESUME: "overlay:resume",
  OPEN_SETTINGS: "settings:open",
  OPEN_NFT_PICKER: "settings:openNftPicker",
  OPEN_LOGS: "logs:open",
  QUIT: "app:quit",
  ON_OVERLAY_COMMAND: "overlay:command",
} as const;
