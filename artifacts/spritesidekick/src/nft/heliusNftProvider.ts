import { HELIUS_RPC_HOSTS, type ChainId, type SolanaCluster } from "../shared/constants";
import { normalizeNFTMetadata } from "./nftMetadataResolver";
import type {
  NFTItem,
  NFTPage,
  NFTProvider,
  NormalizedNFTMetadata,
  SpriteCompatibilityStatus,
} from "../shared/types";

export class MissingHeliusKeyError extends Error {
  constructor() {
    super("Helius API key is not configured. Add it in Settings → Wallet.");
  }
}

interface HeliusOptions {
  apiKey: string;
  cluster: SolanaCluster;
  preferredIpfsGateway: string;
  fetchImpl?: typeof fetch;
}

/**
 * Helius DAS-API NFT provider for Solana. Mirrors AlchemyEvmNFTProvider so the
 * downstream resolver/character pipeline gets the same NFTItem shape regardless
 * of chain. Read-only — only `getAssetsByOwner` / `getAsset`.
 */
export class HeliusSolanaNFTProvider implements NFTProvider {
  readonly name = "helius-solana";
  private readonly apiKey: string;
  private readonly cluster: SolanaCluster;
  private readonly gateway: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: HeliusOptions) {
    this.apiKey = opts.apiKey;
    this.cluster = opts.cluster;
    this.gateway = opts.preferredIpfsGateway;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async getOwnedNFTs(params: {
    ownerAddress: string;
    chains: ChainId[];
    cursor?: string;
  }): Promise<NFTPage> {
    if (!this.apiKey) throw new MissingHeliusKeyError();
    if (params.chains.length > 0 && !params.chains.includes("solana")) {
      return { items: [] };
    }
    const page = params.cursor ? Number(params.cursor) || 1 : 1;
    const data = await this.rpc<HeliusAssetsResponse>("getAssetsByOwner", {
      ownerAddress: params.ownerAddress,
      page,
      limit: 100,
      displayOptions: { showCollectionMetadata: true, showUnverifiedCollections: true },
    });
    const items: NFTItem[] = [];
    for (const asset of data?.items ?? []) {
      items.push(this.normalizeAsset(asset, params.ownerAddress));
    }
    const hasMore = (data?.items?.length ?? 0) >= 100;
    return { items, cursor: hasMore ? String(page + 1) : undefined };
  }

  async getNFTMetadata(params: {
    chain: ChainId;
    contractAddress: string;
    tokenId: string;
  }): Promise<NormalizedNFTMetadata> {
    if (!this.apiKey) throw new MissingHeliusKeyError();
    if (params.chain !== "solana") throw new Error(`Unsupported chain: ${params.chain}`);
    // Solana NFTs are addressed by mint; use whichever the caller passed.
    const id = params.contractAddress || params.tokenId;
    const asset = await this.rpc<HeliusAsset>("getAsset", { id });
    return this.normalizeMetadata(asset);
  }

  private async rpc<T>(method: string, params: unknown): Promise<T> {
    const host = HELIUS_RPC_HOSTS[this.cluster];
    const url = `https://${host}/?api-key=${encodeURIComponent(this.apiKey)}`;
    const res = await this.fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: "spritesidekick", method, params }),
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error("Helius rejected the API key. Verify it in Settings.");
    }
    if (res.status === 429) {
      throw new Error("Helius rate limit hit. Try again in a moment.");
    }
    if (!res.ok) {
      throw new Error(`Helius ${method} failed: ${res.status}`);
    }
    const body = (await res.json()) as { result?: T; error?: { message?: string } };
    if (body.error) {
      throw new Error(`Helius ${method} error: ${body.error.message ?? "unknown"}`);
    }
    return body.result as T;
  }

  private normalizeAsset(asset: HeliusAsset, ownerAddress: string): NFTItem {
    const meta = this.normalizeMetadata(asset);
    const collectionGroup = (asset.grouping ?? []).find((g) => g.group_key === "collection");
    const collectionAddress = collectionGroup?.group_value;
    const status: SpriteCompatibilityStatus = "unknown";
    return {
      chain: "solana",
      ownerAddress,
      // For Solana the "contract" concept is the mint address (asset id).
      contractAddress: asset.id ?? "",
      tokenId: asset.id ?? "",
      tokenType: "UNKNOWN",
      collectionName:
        asset.content?.metadata?.collection?.name ??
        asset.grouping?.find((g) => g.group_key === "collection")?.collection_metadata?.name ??
        collectionAddress,
      nftName: asset.content?.metadata?.name ?? meta.name,
      imageUrl: pickImage(asset) ?? meta.imageUrl ?? meta.image,
      animationUrl: pickAnimation(asset) ?? meta.animationUrl,
      tokenUri: asset.content?.json_uri ?? meta.tokenUri,
      rawMetadata: meta,
      spriteCompatibilityStatus: status,
    };
  }

  private normalizeMetadata(asset: HeliusAsset | undefined): NormalizedNFTMetadata {
    if (!asset) return { raw: {} };
    const md = asset.content?.metadata ?? {};
    // Reconstruct an OpenSea-ish blob so the shared normalizer can handle it.
    const synthetic: Record<string, unknown> = {
      name: md.name,
      description: md.description,
      image: pickImage(asset),
      image_url: pickImage(asset),
      animation_url: pickAnimation(asset),
      external_url: asset.content?.links?.external_url,
      attributes: md.attributes,
      token_uri: asset.content?.json_uri,
      properties: asset.content?.files
        ? { files: asset.content.files.map((f) => ({ uri: f.uri, type: f.mime })) }
        : undefined,
    };
    return normalizeNFTMetadata(synthetic, this.gateway);
  }
}

function pickImage(asset: HeliusAsset | undefined): string | undefined {
  if (!asset) return undefined;
  const cdn = asset.content?.files?.find((f) => f.cdn_uri && (f.mime ?? "").startsWith("image/"));
  if (cdn?.cdn_uri) return cdn.cdn_uri;
  const file = asset.content?.files?.find((f) => (f.mime ?? "").startsWith("image/"));
  if (file?.uri) return file.uri;
  return asset.content?.links?.image;
}

function pickAnimation(asset: HeliusAsset | undefined): string | undefined {
  if (!asset) return undefined;
  const file = asset.content?.files?.find((f) => {
    const m = f.mime ?? "";
    return m.startsWith("video/") || m === "image/gif" || m.startsWith("model/");
  });
  return file?.uri ?? asset.content?.links?.animation_url;
}

interface HeliusAssetsResponse {
  total?: number;
  items?: HeliusAsset[];
}

interface HeliusAsset {
  id?: string;
  content?: {
    json_uri?: string;
    files?: { uri?: string; cdn_uri?: string; mime?: string }[];
    metadata?: {
      name?: string;
      description?: string;
      attributes?: unknown;
      collection?: { name?: string };
    };
    links?: { image?: string; animation_url?: string; external_url?: string };
  };
  grouping?: {
    group_key: string;
    group_value?: string;
    collection_metadata?: { name?: string };
  }[];
}
