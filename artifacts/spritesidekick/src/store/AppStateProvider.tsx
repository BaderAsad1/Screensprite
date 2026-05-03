import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type AppSettings, type CharacterSource, type NFTItem, type SpriteMappingsFile } from "../shared/types";
import { settingsSchema, spriteMappingsSchema, evmAddressSchema } from "../shared/validators";
import {
  MockWalletAdapter,
  PhantomBackpackSolanaAdapter,
  ReownEvmAdapter,
  type WalletAdapter,
} from "../wallet/walletAdapter";
import { AlchemyEvmNFTProvider } from "../nft/alchemyNftProvider";
import { MOCK_NFTS } from "../demo/mockNfts";
import { placeholderCharacter } from "../sprites/CharacterResolver";

const SETTINGS_KEY = "spritesidekick:settings";
const CHARACTERS_KEY = "spritesidekick:characters";
const MAPPINGS_KEY = "spritesidekick:mappings";
const NFT_CACHE_KEY = "spritesidekick:nft-cache";

interface AppStateValue {
  settings: AppSettings;
  setSettings: (next: AppSettings) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  characters: CharacterSource[];
  setCharacters: (chars: CharacterSource[]) => void;
  activeCharacter: CharacterSource;
  nfts: NFTItem[];
  setNfts: (items: NFTItem[]) => void;
  mappings: SpriteMappingsFile;
  setMappings: (m: SpriteMappingsFile) => void;
  wallet: WalletAdapter;
  walletState: { address: string | null };
  isElectron: boolean;
  /** True when the active wallet adapter actually opens a real WalletConnect (Reown EVM) modal. */
  walletIsReal: boolean;
  /** True while the Alchemy auto-refresh is in flight after a wallet connect. */
  nftsRefreshing: boolean;
  nftsRefreshError: string | null;
}

const Ctx = createContext<AppStateValue | null>(null);

interface WalletSelection {
  kind: "solana" | "reown-evm" | "mock";
  cluster?: AppSettings["solanaCluster"];
  projectId?: string;
}

function selectWallet(opts: { settings: AppSettings; isElectron: boolean; envProjectId: string }): WalletSelection {
  if (opts.settings.walletKind === "solana") {
    return { kind: "solana", cluster: opts.settings.solanaCluster };
  }
  const projectId = opts.settings.reownProjectId || opts.envProjectId;
  if (opts.isElectron && projectId) {
    return { kind: "reown-evm", projectId };
  }
  return { kind: "mock" };
}

function buildWalletAdapter(sel: WalletSelection): WalletAdapter {
  if (sel.kind === "solana") {
    return new PhantomBackpackSolanaAdapter({ cluster: sel.cluster! });
  }
  if (sel.kind === "reown-evm") {
    return new ReownEvmAdapter({ projectId: sel.projectId! });
  }
  return new MockWalletAdapter();
}

function safeParse<T>(raw: string | null, fallback: T, parser?: (v: unknown) => T): T {
  if (!raw) return fallback;
  try {
    const v = JSON.parse(raw);
    return parser ? parser(v) : (v as T);
  } catch {
    return fallback;
  }
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const isElectron = useMemo(
    () => typeof window !== "undefined" && Boolean((window as unknown as { spritesidekick?: unknown }).spritesidekick),
    [],
  );

  const envProjectId =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined) ?? ""
      : "";

  const [settings, setSettingsState] = useState<AppSettings>(() =>
    safeParse(typeof localStorage !== "undefined" ? localStorage.getItem(SETTINGS_KEY) : null, DEFAULT_SETTINGS, (v) => settingsSchema.parse(v)),
  );

  const [characters, setCharactersState] = useState<CharacterSource[]>(() => {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(CHARACTERS_KEY) : null;
    const parsed = safeParse<CharacterSource[]>(raw, []);
    if (parsed.length > 0) return parsed;
    const a = placeholderCharacter("Sidekick");
    a.id = "placeholder:sidekick";
    const b = placeholderCharacter("Pixel Pal");
    b.id = "placeholder:pixel-pal";
    return [a, b];
  });

  const [nfts, setNftsState] = useState<NFTItem[]>(() => {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(NFT_CACHE_KEY) : null;
    const parsed = safeParse<{ items: NFTItem[] } | NFTItem[]>(raw, MOCK_NFTS);
    if (Array.isArray(parsed)) return parsed.length ? parsed : MOCK_NFTS;
    return parsed.items?.length ? parsed.items : MOCK_NFTS;
  });

  const [mappings, setMappingsState] = useState<SpriteMappingsFile>(() => {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(MAPPINGS_KEY) : null;
    return safeParse(raw, { collectionRules: [], manualOverrides: [] }, (v) => spriteMappingsSchema.parse(v));
  });

  useEffect(() => {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);
  useEffect(() => {
    try { localStorage.setItem(CHARACTERS_KEY, JSON.stringify(characters)); } catch { /* ignore */ }
  }, [characters]);
  useEffect(() => {
    try { localStorage.setItem(NFT_CACHE_KEY, JSON.stringify({ items: nfts })); } catch { /* ignore */ }
  }, [nfts]);
  useEffect(() => {
    try { localStorage.setItem(MAPPINGS_KEY, JSON.stringify(mappings)); } catch { /* ignore */ }
  }, [mappings]);

  // Single point of truth for which wallet adapter to instantiate. Solana
  // takes precedence (user picked a wallet kind); otherwise pick a real Reown
  // adapter for the desktop Settings window when a project ID is configured,
  // otherwise fall back to the mock adapter.
  const initialSelection = useMemo<WalletSelection>(
    () => selectWallet({ settings, isElectron, envProjectId }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const walletRef = useRef<WalletAdapter>(buildWalletAdapter(initialSelection));
  const walletSelectionRef = useRef<WalletSelection>(initialSelection);
  const detachWalletRef = useRef<(() => void) | null>(null);
  const [walletAdapter, setWalletAdapter] = useState<WalletAdapter>(walletRef.current);
  const [walletState, setWalletState] = useState<{ address: string | null }>({
    address: walletRef.current.getAddress(),
  });

  // Wire the initial adapter's change listener.
  useEffect(() => {
    detachWalletRef.current = walletRef.current.onChange((s) =>
      setWalletState({ address: s.address }),
    );
    return () => {
      detachWalletRef.current?.();
      detachWalletRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-create adapter when the relevant settings change (wallet kind change,
  // Solana cluster change, project ID paste, or Electron mode change).
  useEffect(() => {
    const desired = selectWallet({ settings, isElectron, envProjectId });
    const prev = walletSelectionRef.current;
    const same =
      desired.kind === prev.kind &&
      desired.cluster === prev.cluster &&
      desired.projectId === prev.projectId;
    if (same) return;

    detachWalletRef.current?.();
    detachWalletRef.current = null;
    void walletRef.current.disconnect().catch(() => undefined);
    walletRef.current.dispose?.();

    const next = buildWalletAdapter(desired);
    walletRef.current = next;
    walletSelectionRef.current = desired;
    setWalletAdapter(next);
    setWalletState({ address: next.getAddress() });
    detachWalletRef.current = next.onChange((s) => setWalletState({ address: s.address }));
  }, [
    settings.walletKind,
    settings.solanaCluster,
    settings.reownProjectId,
    isElectron,
    envProjectId,
    settings,
  ]);

  const setSettings = useCallback((next: AppSettings) => setSettingsState(next), []);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

  // Auto-refresh NFTs from Alchemy when a real EVM wallet connects in the
  // desktop app. The browser preview keeps showing mock NFTs (handled in
  // NftsTab). Solana auto-refresh is handled inside NftsTab via Helius.
  const [nftsRefreshing, setNftsRefreshing] = useState(false);
  const [nftsRefreshError, setNftsRefreshError] = useState<string | null>(null);
  const lastFetchedAddressRef = useRef<string | null>(null);

  useEffect(() => {
    const address = walletState.address;
    if (!address) {
      lastFetchedAddressRef.current = null;
      return;
    }
    if (!isElectron) return; // browser preview keeps mock NFTs
    if (settings.walletKind !== "evm") return; // Solana handled separately
    if (!settings.alchemyApiKey) return; // can't query without a key
    const validated = evmAddressSchema.safeParse(address);
    if (!validated.success) return; // mock vanity address — skip Alchemy
    if (lastFetchedAddressRef.current === address) return;
    lastFetchedAddressRef.current = address;

    let cancelled = false;
    setNftsRefreshing(true);
    setNftsRefreshError(null);
    const provider = new AlchemyEvmNFTProvider({
      apiKey: settings.alchemyApiKey,
      preferredIpfsGateway: settings.preferredIpfsGateway,
    });
    provider
      .getOwnedNFTs({ ownerAddress: validated.data, chains: settings.enabledChains })
      .then((page) => {
        if (cancelled) return;
        setNftsState(page.items);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setNftsRefreshError(e instanceof Error ? e.message : "Failed to fetch NFTs");
        // Allow retry from NftsTab "Refresh" by clearing the dedupe marker.
        lastFetchedAddressRef.current = null;
      })
      .finally(() => {
        if (!cancelled) setNftsRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    walletState.address,
    isElectron,
    settings.walletKind,
    settings.alchemyApiKey,
    settings.preferredIpfsGateway,
    settings.enabledChains,
  ]);

  const activeCharacter = useMemo(() => {
    const found = characters.find((c) => c.id === settings.activeCharacterId);
    return found ?? characters[0] ?? placeholderCharacter();
  }, [characters, settings.activeCharacterId]);

  const value: AppStateValue = {
    settings,
    setSettings,
    updateSettings,
    characters,
    setCharacters: setCharactersState,
    activeCharacter,
    nfts,
    setNfts: setNftsState,
    mappings,
    setMappings: setMappingsState,
    wallet: walletAdapter,
    walletState,
    isElectron,
    walletIsReal: walletAdapter.id === "reown-evm",
    nftsRefreshing,
    nftsRefreshError,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
