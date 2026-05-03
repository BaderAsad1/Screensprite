import { SUPPORTED_CHAINS, type ChainId } from "../shared/constants";
import { normalizeNFTMetadata } from "./nftMetadataResolver";
import type {
  NFTItem,
  NFTPage,
  NFTProvider,
  NormalizedNFTMetadata,
  SpriteCompatibilityStatus,
} from "../shared/types";

export class MissingAlchemyKeyError extends Error {
  constructor() {
    super("Alchemy API key is not configured. Add it in Settings → Wallet.");
  }
}

interface AlchemyOptions {
  apiKey: string;
  preferredIpfsGateway: string;
  fetchImpl?: typeof fetch;
}

export class AlchemyEvmNFTProvider implements NFTProvider {
  readonly name = "alchemy-evm";
  private readonly apiKey: string;
  private readonly gateway: string;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: AlchemyOptions) {
    this.apiKey = opts.apiKey;
    this.gateway = opts.preferredIpfsGateway;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async getOwnedNFTs(params: {
    ownerAddress: string;
    chains: ChainId[];
    cursor?: string;
  }): Promise<NFTPage> {
    if (!this.apiKey) throw new MissingAlchemyKeyError();
    const items: NFTItem[] = [];
    let cursor: string | undefined;
    for (const chain of params.chains) {
      const host = SUPPORTED_CHAINS.find((c) => c.id === chain)?.alchemyHost;
      if (!host) continue;
      const url = new URL(`https://${host}/nft/v3/${this.apiKey}/getNFTsForOwner`);
      url.searchParams.set("owner", params.ownerAddress);
      url.searchParams.set("withMetadata", "true");
      url.searchParams.set("pageSize", "50");
      if (params.cursor) url.searchParams.set("pageKey", params.cursor);
      const res = await this.fetchImpl(url.toString());
      if (res.status === 401 || res.status === 403) {
        throw new Error("Alchemy rejected the API key. Verify it in Settings.");
      }
      if (res.status === 429) {
        throw new Error("Alchemy rate limit hit. Try again in a moment.");
      }
      if (!res.ok) {
        throw new Error(`Alchemy ${chain} request failed: ${res.status}`);
      }
      const data = (await res.json()) as AlchemyOwnedResponse;
      cursor = data.pageKey ?? cursor;
      for (const nft of data.ownedNfts ?? []) {
        items.push(this.normalizeOwned(nft, chain, params.ownerAddress));
      }
    }
    return { items, cursor };
  }

  async getNFTMetadata(params: {
    chain: ChainId;
    contractAddress: string;
    tokenId: string;
  }): Promise<NormalizedNFTMetadata> {
    if (!this.apiKey) throw new MissingAlchemyKeyError();
    const host = SUPPORTED_CHAINS.find((c) => c.id === params.chain)?.alchemyHost;
    if (!host) throw new Error(`Unsupported chain: ${params.chain}`);
    const url = new URL(`https://${host}/nft/v3/${this.apiKey}/getNFTMetadata`);
    url.searchParams.set("contractAddress", params.contractAddress);
    url.searchParams.set("tokenId", params.tokenId);
    const res = await this.fetchImpl(url.toString());
    if (!res.ok) throw new Error(`Alchemy metadata failed: ${res.status}`);
    const data = (await res.json()) as AlchemyNftMetadata;
    return normalizeNFTMetadata(data.raw?.metadata ?? {}, this.gateway);
  }

  private normalizeOwned(
    nft: AlchemyNftMetadata,
    chain: ChainId,
    ownerAddress: string,
  ): NFTItem {
    const meta = normalizeNFTMetadata(nft.raw?.metadata ?? {}, this.gateway);
    const tokenType =
      nft.tokenType === "ERC721" || nft.tokenType === "ERC1155"
        ? nft.tokenType
        : "UNKNOWN";
    const status: SpriteCompatibilityStatus = "unknown";
    return {
      chain,
      ownerAddress,
      contractAddress: nft.contract?.address ?? "",
      tokenId: nft.tokenId ?? "",
      tokenType,
      collectionName: nft.contract?.name ?? nft.collection?.name,
      nftName: nft.name ?? meta.name,
      imageUrl: nft.image?.cachedUrl ?? nft.image?.originalUrl ?? meta.imageUrl ?? meta.image,
      animationUrl: meta.animationUrl,
      tokenUri: nft.tokenUri ?? meta.tokenUri,
      rawMetadata: meta,
      spriteCompatibilityStatus: status,
    };
  }
}

interface AlchemyOwnedResponse {
  ownedNfts?: AlchemyNftMetadata[];
  pageKey?: string;
}

interface AlchemyNftMetadata {
  contract?: { address?: string; name?: string };
  collection?: { name?: string };
  name?: string;
  tokenId?: string;
  tokenType?: string;
  tokenUri?: string;
  image?: { cachedUrl?: string; originalUrl?: string };
  raw?: { metadata?: unknown; tokenUri?: string };
}
