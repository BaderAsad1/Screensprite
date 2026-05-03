import type { NFTItem } from "../shared/types";

export interface NFTCacheData {
  ownerAddress?: string;
  fetchedAt?: number;
  items: NFTItem[];
}

const CACHE_KEY = "spritesidekick:nft-cache";

export function readNFTCacheFromLocalStorage(): NFTCacheData {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { items: [] };
    const parsed = JSON.parse(raw) as NFTCacheData;
    if (!parsed || !Array.isArray(parsed.items)) return { items: [] };
    return parsed;
  } catch {
    return { items: [] };
  }
}

export function writeNFTCacheToLocalStorage(data: NFTCacheData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
}
