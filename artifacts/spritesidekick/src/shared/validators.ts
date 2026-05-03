import { z } from "zod";

export const chainIdSchema = z.enum([
  "ethereum",
  "polygon",
  "base",
  "arbitrum",
  "optimism",
  "solana",
]);

export const walletKindSchema = z.enum(["evm", "solana"]);
export const solanaClusterSchema = z.preprocess(
  // Older settings may have persisted "testnet" before we removed it.
  (v) => (v === "testnet" ? "mainnet" : v),
  z.enum(["mainnet", "devnet"]),
);

export const settingsSchema = z.object({
  reownProjectId: z.string().default(""),
  alchemyApiKey: z.string().default(""),
  heliusApiKey: z.string().default(""),
  walletKind: walletKindSchema.default("evm"),
  solanaCluster: solanaClusterSchema.default("mainnet"),
  enabledChains: z.array(chainIdSchema).default([
    "ethereum", "polygon", "base", "arbitrum", "optimism",
  ]),
  preferredIpfsGateway: z.string().url().default("https://ipfs.io"),
  scale: z.number().min(0.25).max(4).default(1),
  walkSpeed: z.number().min(10).max(300).default(60),
  animationSpeed: z.number().min(0.1).max(4).default(1),
  speechFrequency: z.number().min(0).max(1).default(0.3),
  paused: z.boolean().default(false),
  hidden: z.boolean().default(false),
  alwaysOnTop: z.boolean().default(true),
  showOnAllWorkspaces: z.boolean().default(true),
  launchAtStartup: z.boolean().default(false),
  debugLogs: z.boolean().default(false),
  activeCharacterId: z.string().optional(),
  aiSpriteProvider: z.enum(["none", "replicate", "fal", "openai"]).optional(),
  aiSpriteApiKey: z.string().optional(),
  aiSpriteModel: z.string().optional(),
});

export const evmAddressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/, "Invalid EVM address");

export const solanaAddressSchema = z
  .string()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "Invalid Solana address");

export const collectionRuleSchema = z.object({
  match: z.object({
    trait_type: z.string(),
    value: z.union([z.string(), z.number()]),
  }),
  spritePack: z.string(),
});

export const collectionMappingEntrySchema = z.object({
  chain: chainIdSchema,
  contract: z.string(),
  name: z.string().optional(),
  rules: z.array(collectionRuleSchema),
});

export const manualOverrideSchema = z.object({
  chain: chainIdSchema,
  contract: z.string(),
  tokenId: z.string(),
  spritePackId: z.string().optional(),
  localCharacterId: z.string().optional(),
  aiGenerate: z.boolean().optional(),
});

export const spriteMappingsSchema = z.object({
  collectionRules: z.array(collectionMappingEntrySchema).default([]),
  manualOverrides: z.array(manualOverrideSchema).default([]),
});

export const characterSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  sourceType: z.enum([
    "local-sprite",
    "nft-sprite",
    "nft-static",
    "nft-mapped",
    "placeholder",
  ]),
  previewImage: z.string().optional(),
  animationMode: z.enum(["spritesheet", "strip", "gif", "static", "placeholder"]),
  spriteSheetPath: z.string().optional(),
  atlasPath: z.string().optional(),
  imagePath: z.string().optional(),
  scale: z.number().default(1),
  animationSpeed: z.number().default(1),
  walkSpeed: z.number().default(60),
  metadata: z.record(z.string(), z.unknown()).optional(),
}).passthrough();
