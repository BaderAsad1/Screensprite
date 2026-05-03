import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAppState } from "../../store/AppStateProvider";
import { nftToCharacterAsync } from "../../sprites/CharacterResolver";
import type { AiSpriteGenerationResult } from "../../shared/types";
import { createAiSpriteGenerator } from "../../nft/aiSpriteProviders";
import { AlchemyEvmNFTProvider, MissingAlchemyKeyError } from "../../nft/alchemyNftProvider";
import { HeliusSolanaNFTProvider, MissingHeliusKeyError } from "../../nft/heliusNftProvider";
import { evmAddressSchema, solanaAddressSchema } from "../../shared/validators";
import { MOCK_NFTS } from "../../demo/mockNfts";

const PAGE_SIZE = 24;
const COMPAT_OPTIONS = [
  "all",
  "sprite-detected",
  "gif-detected",
  "static-fallback",
  "trait-mapped",
  "manual-override",
  "unknown",
] as const;
type CompatFilter = (typeof COMPAT_OPTIONS)[number];

export function NftsTab() {
  const { nfts, setNfts, characters, setCharacters, updateSettings, settings, mappings, walletState, isElectron } = useAppState();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualAddress, setManualAddress] = useState("");
  const [nameQuery, setNameQuery] = useState("");
  const [collectionFilter, setCollectionFilter] = useState<string>("all");
  const [chainFilter, setChainFilter] = useState<string>("all");
  const [compatFilter, setCompatFilter] = useState<CompatFilter>("all");
  const [page, setPage] = useState(1);

  const collectionOptions = useMemo(() => {
    const set = new Set<string>();
    for (const n of nfts) {
      if (n.collectionName) set.add(n.collectionName);
    }
    return Array.from(set).sort();
  }, [nfts]);

  const chainOptions = useMemo(() => {
    const set = new Set<string>();
    for (const n of nfts) set.add(n.chain);
    return Array.from(set).sort();
  }, [nfts]);

  const filtered = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    return nfts.filter((n) => {
      if (collectionFilter !== "all" && n.collectionName !== collectionFilter) return false;
      if (chainFilter !== "all" && n.chain !== chainFilter) return false;
      if (compatFilter !== "all" && n.spriteCompatibilityStatus !== compatFilter) return false;
      if (q) {
        const hay = `${n.nftName ?? ""} ${n.collectionName ?? ""} ${n.tokenId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [nfts, collectionFilter, chainFilter, compatFilter, nameQuery]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = useMemo(() => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE), [filtered, safePage]);

  async function refresh(addressOverride?: string) {
    setError(null);
    const address = addressOverride ?? walletState.address ?? "";
    const isSolana = settings.walletKind === "solana";
    try {
      const validated = isSolana
        ? solanaAddressSchema.safeParse(address)
        : evmAddressSchema.safeParse(address);
      if (!validated.success) {
        if (!isElectron) {
          // Use mock data in browser preview
          setNfts(MOCK_NFTS);
          return;
        }
        throw new Error(
          isSolana
            ? "Connect Phantom/Backpack or paste a valid Solana address."
            : "Connect a wallet or paste a valid 0x… address.",
        );
      }
      setRefreshing(true);
      if (isSolana) {
        if (!settings.heliusApiKey) {
          if (!isElectron) {
            setNfts(MOCK_NFTS);
            return;
          }
          throw new MissingHeliusKeyError();
        }
        const provider = new HeliusSolanaNFTProvider({
          apiKey: settings.heliusApiKey,
          cluster: settings.solanaCluster,
          preferredIpfsGateway: settings.preferredIpfsGateway,
        });
        const page = await provider.getOwnedNFTs({
          ownerAddress: validated.data,
          chains: ["solana"],
        });
        setNfts(page.items);
      } else {
        if (!settings.alchemyApiKey) {
          if (!isElectron) {
            setNfts(MOCK_NFTS);
            return;
          }
          throw new MissingAlchemyKeyError();
        }
        const provider = new AlchemyEvmNFTProvider({
          apiKey: settings.alchemyApiKey,
          preferredIpfsGateway: settings.preferredIpfsGateway,
        });
        const page = await provider.getOwnedNFTs({
          ownerAddress: validated.data,
          chains: settings.enabledChains.filter((c) => c !== "solana"),
        });
        setNfts(page.items);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch NFTs");
    } finally {
      setRefreshing(false);
    }
  }

  async function importNft(nftIndex: number) {
    const nft = nfts[nftIndex];
    if (!nft) return;
    const bridge = (window as unknown as {
      spritesidekick?: { invoke: (channel: string, payload?: unknown) => Promise<unknown> };
    }).spritesidekick;
    const provider = settings.aiSpriteProvider ?? "none";
    const generator = createAiSpriteGenerator({
      provider,
      apiKey: settings.aiSpriteApiKey,
      model: settings.aiSpriteModel,
    });
    const aiGenerate = generator.isAvailable()
      ? async (imageUrl: string): Promise<AiSpriteGenerationResult | null> => {
          const result = await generator.generate({ imageUrl });
          if (!result?.spriteSheetUrl) return null;
          // When running in Electron, cache the generated sheet on disk via
          // the existing asset:download IPC (8 MB cap + MIME guards). In the
          // web preview the remote URL is used directly.
          if (!bridge) return result;
          try {
            const cached = (await bridge.invoke("asset:download", result.spriteSheetUrl)) as { localUrl?: string };
            return { ...result, localUrl: cached?.localUrl };
          } catch {
            return result;
          }
        }
      : undefined;
    const character = await nftToCharacterAsync({
      nft,
      meta: nft.rawMetadata ?? { name: nft.nftName, imageUrl: nft.imageUrl, raw: {} },
      mappings,
      preferredIpfsGateway: settings.preferredIpfsGateway,
      aiGenerate,
    });
    if (characters.find((c) => c.id === character.id)) {
      updateSettings({ activeCharacterId: character.id });
      return;
    }
    setCharacters([...characters, character]);
    updateSettings({ activeCharacterId: character.id });
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Wallet & Refresh</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label>Wallet address</Label>
              <Input
                placeholder={
                  walletState.address ??
                  (settings.walletKind === "solana"
                    ? "Solana address (or connect Phantom/Backpack in Wallet tab)"
                    : "0x… (or connect wallet in Wallet tab)")
                }
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                className="w-[420px] max-w-full"
              />
            </div>
            <Button onClick={() => void refresh(manualAddress || undefined)} disabled={refreshing}>
              {refreshing ? "Refreshing…" : "Refresh NFTs"}
            </Button>
            <Button variant="outline" onClick={() => setNfts(MOCK_NFTS)}>
              Load demo NFTs
            </Button>
          </div>
          {!isElectron && (
            <p className="text-xs text-muted-foreground">
              Web preview uses mock NFTs by default. The desktop app fetches real NFTs via{" "}
              {settings.walletKind === "solana" ? "Helius DAS" : "Alchemy"}.
            </p>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertTitle>Couldn't load NFTs</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Owned NFTs ({filtered.length}{filtered.length !== nfts.length ? ` / ${nfts.length}` : ""})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="grid gap-1.5">
              <Label className="text-xs">Search</Label>
              <Input
                placeholder="Name, collection, token id"
                value={nameQuery}
                onChange={(e) => { setNameQuery(e.target.value); setPage(1); }}
              />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Collection</Label>
              <select
                value={collectionFilter}
                onChange={(e) => { setCollectionFilter(e.target.value); setPage(1); }}
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="all">All collections</option>
                {collectionOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Chain</Label>
              <select
                value={chainFilter}
                onChange={(e) => { setChainFilter(e.target.value); setPage(1); }}
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="all">All chains</option>
                {chainOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs">Sprite compatibility</Label>
              <select
                value={compatFilter}
                onChange={(e) => { setCompatFilter(e.target.value as CompatFilter); setPage(1); }}
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {COMPAT_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c === "all" ? "All" : c}</option>
                ))}
              </select>
            </div>
          </div>

          {nfts.length === 0 ? (
            <div className="rounded-md border border-dashed border-white/15 bg-white/[0.02] p-6 text-center text-sm text-muted-foreground">
              No NFTs loaded yet — refresh from a wallet or load demo NFTs above.
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-md border border-dashed border-white/15 bg-white/[0.02] p-6 text-center text-sm text-muted-foreground">
              No NFTs match these filters.{" "}
              <button type="button" className="underline hover:text-foreground" onClick={() => { setNameQuery(""); setCollectionFilter("all"); setChainFilter("all"); setCompatFilter("all"); setPage(1); }}>
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <ScrollArea className="h-[420px] pr-3">
                <ul className="grid gap-2 md:grid-cols-2">
                  {pageItems.map((nft, i) => (
                    <li key={`${nft.contractAddress}:${nft.tokenId}:${i}`} className="flex items-center justify-between gap-3 rounded-md border p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {nft.imageUrl ? (
                          <img
                            src={nft.imageUrl}
                            alt=""
                            className="size-12 shrink-0 rounded-md bg-muted object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="size-12 shrink-0 rounded-md bg-muted" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-medium">{nft.nftName ?? `#${nft.tokenId}`}</div>
                          <div className="truncate text-muted-foreground text-xs">{nft.collectionName ?? nft.contractAddress}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1">
                            <Badge variant="outline">{nft.chain}</Badge>
                            <Badge variant="secondary">{nft.spriteCompatibilityStatus}</Badge>
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const realIndex = nfts.findIndex((n) => n.contractAddress === nft.contractAddress && n.tokenId === nft.tokenId && n.chain === nft.chain);
                          if (realIndex >= 0) void importNft(realIndex);
                        }}
                      >
                        Use
                      </Button>
                    </li>
                  ))}
                </ul>
              </ScrollArea>

              <div className="flex items-center justify-between gap-3 pt-1 text-xs text-muted-foreground">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
                </span>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    ← Prev
                  </Button>
                  <span className="font-mono text-xs">Page {safePage} / {pageCount}</span>
                  <Button size="sm" variant="outline" disabled={safePage >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>
                    Next →
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
