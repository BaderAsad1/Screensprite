import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS, type AppSettings, type CharacterSource, type NFTItem, type SpriteMappingsFile } from "../shared/types";
import { settingsSchema, spriteMappingsSchema } from "../shared/validators";
import { MockWalletAdapter, PhantomBackpackSolanaAdapter, type WalletAdapter } from "../wallet/walletAdapter";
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
}

const Ctx = createContext<AppStateValue | null>(null);

function buildWalletAdapter(settings: AppSettings): WalletAdapter {
  if (settings.walletKind === "solana") {
    return new PhantomBackpackSolanaAdapter({ cluster: settings.solanaCluster });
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

  const walletRef = useRef<WalletAdapter>(buildWalletAdapter(settings));
  const detachWalletRef = useRef<(() => void) | null>(null);
  const [walletState, setWalletState] = useState<{ address: string | null }>({ address: walletRef.current.getAddress() });

  useEffect(() => {
    detachWalletRef.current = walletRef.current.onChange((s) => setWalletState({ address: s.address }));
    return () => {
      detachWalletRef.current?.();
      detachWalletRef.current = null;
    };
  }, []);

  // Swap the wallet adapter when the user changes wallet kind / Solana cluster.
  useEffect(() => {
    const desiredKind = settings.walletKind === "solana" ? "phantom-backpack-solana" : "mock";
    const current = walletRef.current;
    const isSolana = current.id === "phantom-backpack-solana";
    const wantsSolana = desiredKind === "phantom-backpack-solana";
    const clusterChanged =
      isSolana &&
      wantsSolana &&
      (current as PhantomBackpackSolanaAdapter).cluster !== settings.solanaCluster;
    if (current.id === desiredKind && !clusterChanged) return;
    detachWalletRef.current?.();
    detachWalletRef.current = null;
    void current.disconnect().catch(() => { /* ignore */ });
    walletRef.current = buildWalletAdapter(settings);
    setWalletState({ address: walletRef.current.getAddress() });
    detachWalletRef.current = walletRef.current.onChange((s) => setWalletState({ address: s.address }));
  }, [settings.walletKind, settings.solanaCluster]);

  const setSettings = useCallback((next: AppSettings) => setSettingsState(next), []);
  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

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
    wallet: walletRef.current,
    walletState,
    isElectron,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppState(): AppStateValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAppState must be used inside AppStateProvider");
  return v;
}
