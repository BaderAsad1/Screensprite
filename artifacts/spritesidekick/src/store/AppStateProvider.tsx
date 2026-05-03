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
import { isElectronBridge, persistence } from "./persistence";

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
  /** True until persisted state has been hydrated from the IPC store / localStorage. */
  hydrated: boolean;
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

function defaultCharacters(): CharacterSource[] {
  const a = placeholderCharacter("Sidekick");
  a.id = "placeholder:sidekick";
  const b = placeholderCharacter("Pixel Pal");
  b.id = "placeholder:pixel-pal";
  return [a, b];
}

function safeSettings(value: unknown): AppSettings {
  try { return settingsSchema.parse(value); } catch { return DEFAULT_SETTINGS; }
}
function safeMappings(value: unknown): SpriteMappingsFile {
  try { return spriteMappingsSchema.parse(value); } catch { return { collectionRules: [], manualOverrides: [] }; }
}
function safeNfts(value: unknown): NFTItem[] {
  if (Array.isArray(value)) return value as NFTItem[];
  if (value && typeof value === "object" && Array.isArray((value as { items?: unknown }).items)) {
    return (value as { items: NFTItem[] }).items;
  }
  return MOCK_NFTS;
}
function safeCharacters(value: unknown): CharacterSource[] {
  if (Array.isArray(value) && value.length > 0) return value as CharacterSource[];
  return defaultCharacters();
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const isElectron = useMemo(() => isElectronBridge(), []);

  const envProjectId =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_REOWN_PROJECT_ID as string | undefined) ?? ""
      : "";

  // Start with safe defaults; hydrate asynchronously from persistence layer.
  const [settings, setSettingsState] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [characters, setCharactersState] = useState<CharacterSource[]>(defaultCharacters);
  const [nfts, setNftsState] = useState<NFTItem[]>(MOCK_NFTS);
  const [mappings, setMappingsState] = useState<SpriteMappingsFile>({ collectionRules: [], manualOverrides: [] });
  const [hydrated, setHydrated] = useState(false);

  // Hydrate once on mount. Both the IPC bridge and localStorage paths return
  // promises so this is one consistent code path.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [s, c, n, m] = await Promise.all([
        persistence.readSettings<unknown>(DEFAULT_SETTINGS),
        persistence.readCharacters<unknown>([]),
        persistence.readNfts<unknown>(MOCK_NFTS),
        persistence.readMappings<unknown>({ collectionRules: [], manualOverrides: [] }),
      ]);
      if (cancelled) return;
      setSettingsState(safeSettings(s));
      setCharactersState(safeCharacters(c));
      setNftsState(safeNfts(n));
      setMappingsState(safeMappings(m));
      setHydrated(true);
    })();
    return () => { cancelled = true; };
  }, []);

  // Persist on change — but only after initial hydration so we don't overwrite
  // the persisted value with the in-memory defaults during the first render.
  useEffect(() => { if (hydrated) void persistence.writeSettings(settings); }, [hydrated, settings]);
  useEffect(() => { if (hydrated) void persistence.writeCharacters(characters); }, [hydrated, characters]);
  useEffect(() => { if (hydrated) void persistence.writeNfts({ items: nfts }); }, [hydrated, nfts]);
  useEffect(() => { if (hydrated) void persistence.writeMappings(mappings); }, [hydrated, mappings]);

  // Single point of truth for which wallet adapter to instantiate.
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // Persist a small wallet-cache snapshot whenever the connected address
  // changes. The strict whitelist in the main process drops anything other
  // than {kind, address, chainId, ensName, connectedAt}, so private keys or
  // signatures can never be persisted via this path.
  useEffect(() => {
    if (!hydrated) return;
    void persistence.writeWalletCache({
      kind: settings.walletKind === "solana" ? "solana" : "evm",
      address: walletState.address,
      connectedAt: Date.now(),
    });
  }, [hydrated, walletState.address, settings.walletKind]);

  const [nftsRefreshing, setNftsRefreshing] = useState(false);
  const [nftsRefreshError, setNftsRefreshError] = useState<string | null>(null);
  const lastFetchedAddressRef = useRef<string | null>(null);

  useEffect(() => {
    const address = walletState.address;
    if (!address) {
      lastFetchedAddressRef.current = null;
      return;
    }
    if (!isElectron) return;
    if (settings.walletKind !== "evm") return;
    if (!settings.alchemyApiKey) return;
    const validated = evmAddressSchema.safeParse(address);
    if (!validated.success) return;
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
    hydrated,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
