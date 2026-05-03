import { createPublicClient, http, type PublicClient } from "viem";
import { mainnet, polygon, base, arbitrum, optimism } from "viem/chains";
import { normalizeAssetUrl } from "./ipfs";
import { normalizeNFTMetadata } from "./nftMetadataResolver";
import type { EvmChainId } from "../shared/constants";
import type { NormalizedNFTMetadata } from "../shared/types";

const ERC721_ABI = [
  {
    type: "function",
    name: "tokenURI",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
] as const;

const ERC1155_ABI = [
  {
    type: "function",
    name: "uri",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
] as const;

const CHAINS = {
  ethereum: mainnet,
  polygon,
  base,
  arbitrum,
  optimism,
} satisfies Record<EvmChainId, unknown>;

/**
 * Fallback metadata fetcher using viem and on-chain tokenURI/uri.
 * Useful when an NFT API doesn't return metadata or sprite-relevant fields.
 */
export class DirectContractMetadataProvider {
  readonly name = "viem-direct";
  private clients = new Map<EvmChainId, PublicClient>();

  constructor(private readonly gateway: string) {}

  private getClient(chain: EvmChainId): PublicClient {
    let c = this.clients.get(chain);
    if (!c) {
      c = createPublicClient({
        chain: CHAINS[chain] as never,
        transport: http(),
      });
      this.clients.set(chain, c);
    }
    return c;
  }

  async fetchMetadata(params: {
    chain: EvmChainId;
    contractAddress: string;
    tokenId: string;
    standard?: "ERC721" | "ERC1155";
  }): Promise<NormalizedNFTMetadata> {
    const client = this.getClient(params.chain);
    const tokenIdBig = BigInt(params.tokenId);
    let uri: string | null = null;
    const tryStandards: ("ERC721" | "ERC1155")[] =
      params.standard ? [params.standard] : ["ERC721", "ERC1155"];
    for (const std of tryStandards) {
      try {
        if (std === "ERC721") {
          uri = (await client.readContract({
            address: params.contractAddress as `0x${string}`,
            abi: ERC721_ABI,
            functionName: "tokenURI",
            args: [tokenIdBig],
          })) as string;
        } else {
          uri = (await client.readContract({
            address: params.contractAddress as `0x${string}`,
            abi: ERC1155_ABI,
            functionName: "uri",
            args: [tokenIdBig],
          })) as string;
          // ERC1155 may use {id} placeholder
          uri = uri.replace("{id}", tokenIdBig.toString(16).padStart(64, "0"));
        }
        if (uri) break;
      } catch {
        // try next
      }
    }
    if (!uri) throw new Error("Could not read tokenURI/uri from contract");
    const resolved = normalizeAssetUrl(uri, this.gateway);
    if (!resolved) throw new Error("Token URI uses an unsupported protocol");
    const res = await fetch(resolved);
    if (!res.ok) throw new Error(`Failed to fetch metadata: ${res.status}`);
    const json = (await res.json()) as unknown;
    return normalizeNFTMetadata(json, this.gateway);
  }
}
