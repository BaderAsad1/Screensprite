import type { ChainId, SolanaCluster } from "../shared/constants";
import { SOLANA_ADDRESS_REGEX } from "../shared/constants";

/**
 * Read-only wallet abstraction. The MVP only ever reads the public address —
 * never seed phrases, private keys, signing, or transfers. Implementations
 * may use Reown AppKit + wagmi + viem inside the settings window.
 */
export interface WalletAdapter {
  readonly id: string;
  isConnected(): boolean;
  getAddress(): string | null;
  getChain(): ChainId | null;
  connect(): Promise<{ address: string; chain: ChainId }>;
  disconnect(): Promise<void>;
  onChange(cb: (state: { address: string | null; chain: ChainId | null }) => void): () => void;
}

/** A demo/mock adapter that returns a deterministic vanity address. */
export class MockWalletAdapter implements WalletAdapter {
  readonly id = "mock";
  private address: string | null = null;
  private chain: ChainId | null = null;
  private listeners = new Set<(s: { address: string | null; chain: ChainId | null }) => void>();

  isConnected() {
    return !!this.address;
  }
  getAddress() {
    return this.address;
  }
  getChain() {
    return this.chain;
  }

  async connect() {
    this.address = "0xS1DEKICK000000000000000000000000DEADBEEF";
    this.chain = "ethereum";
    this.emit();
    return { address: this.address, chain: this.chain };
  }

  async disconnect() {
    this.address = null;
    this.chain = null;
    this.emit();
  }

  onChange(cb: (s: { address: string | null; chain: ChainId | null }) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit() {
    for (const l of this.listeners) l({ address: this.address, chain: this.chain });
  }
}

/**
 * Stub for Reown AppKit + wagmi + viem. The full implementation lives only
 * in the settings window of the Electron build. Browser-preview defaults to
 * the mock adapter so Replit users can demo the flow without project IDs.
 */
export class ReownEvmAdapter implements WalletAdapter {
  readonly id = "reown-evm";
  private address: string | null = null;
  private chain: ChainId | null = null;
  private listeners = new Set<(s: { address: string | null; chain: ChainId | null }) => void>();

  constructor(_opts: { projectId: string }) {
    // The settings window initializes wagmi + Reown AppKit lazily on connect()
    // to avoid pulling the full WC stack into the overlay window.
  }

  isConnected() {
    return !!this.address;
  }
  getAddress() {
    return this.address;
  }
  getChain() {
    return this.chain;
  }

  async connect(): Promise<{ address: string; chain: ChainId }> {
    throw new Error(
      "Reown AppKit connection is only available inside the desktop Settings window. In the web preview, use the Mock wallet.",
    );
  }

  async disconnect(): Promise<void> {
    this.address = null;
    this.chain = null;
    this.emit();
  }

  onChange(cb: (s: { address: string | null; chain: ChainId | null }) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit() {
    for (const l of this.listeners) l({ address: this.address, chain: this.chain });
  }
}

/** Solana adapter interface (read-only — only ever reads the public key). */
export interface SolanaWalletAdapter extends WalletAdapter {
  readonly cluster: SolanaCluster;
}

/**
 * Phantom / Backpack adapter using the injected provider API. Both wallets
 * expose a `connect()` returning `{ publicKey }` and an `accountChanged` /
 * `disconnect` event. We never request signing — only the public address.
 *
 * In the Replit web preview the wallets are not installed, so `connect()`
 * throws and the UI falls back to manual address entry / mock data, mirroring
 * the EVM flow.
 */
export class PhantomBackpackSolanaAdapter implements SolanaWalletAdapter {
  readonly id = "phantom-backpack-solana";
  readonly cluster: SolanaCluster;
  private address: string | null = null;
  private chain: ChainId | null = null;
  private listeners = new Set<(s: { address: string | null; chain: ChainId | null }) => void>();
  private detachAccountChanged: (() => void) | null = null;
  private detachDisconnect: (() => void) | null = null;

  constructor(opts: { cluster: SolanaCluster }) {
    this.cluster = opts.cluster;
  }

  isConnected() {
    return !!this.address;
  }
  getAddress() {
    return this.address;
  }
  getChain() {
    return this.chain;
  }

  async connect(): Promise<{ address: string; chain: ChainId }> {
    const provider = detectSolanaProvider();
    if (!provider) {
      throw new Error(
        "No Solana wallet detected. Install Phantom or Backpack, or paste a Solana address manually.",
      );
    }
    const resp = await provider.connect();
    const pk = resp?.publicKey ?? provider.publicKey;
    const address = pk && typeof pk.toString === "function" ? pk.toString() : String(pk ?? "");
    if (!address || !SOLANA_ADDRESS_REGEX.test(address)) {
      throw new Error("Solana wallet returned an invalid public key.");
    }
    this.address = address;
    this.chain = "solana";
    this.attachAccountChangeHandler(provider);
    this.attachDisconnectHandler(provider);
    this.emit();
    return { address, chain: "solana" };
  }

  async disconnect(): Promise<void> {
    const provider = detectSolanaProvider();
    if (provider && typeof provider.disconnect === "function") {
      try { await provider.disconnect(); } catch { /* ignore — we're going away */ }
    }
    this.detachAccountChanged?.();
    this.detachAccountChanged = null;
    this.detachDisconnect?.();
    this.detachDisconnect = null;
    this.address = null;
    this.chain = null;
    this.emit();
  }

  onChange(cb: (s: { address: string | null; chain: ChainId | null }) => void) {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private attachAccountChangeHandler(provider: InjectedSolanaProvider) {
    if (typeof provider.on !== "function") return;
    const handler = (pk: unknown) => {
      const next = pk && typeof (pk as { toString?: () => string }).toString === "function"
        ? (pk as { toString: () => string }).toString()
        : null;
      this.address = next && SOLANA_ADDRESS_REGEX.test(next) ? next : null;
      this.chain = this.address ? "solana" : null;
      this.emit();
    };
    provider.on("accountChanged", handler);
    this.detachAccountChanged = () => {
      try { provider.off?.("accountChanged", handler); } catch { /* ignore */ }
    };
  }

  private attachDisconnectHandler(provider: InjectedSolanaProvider) {
    if (typeof provider.on !== "function") return;
    const handler = () => {
      this.detachAccountChanged?.();
      this.detachAccountChanged = null;
      this.address = null;
      this.chain = null;
      this.emit();
    };
    provider.on("disconnect", handler);
    this.detachDisconnect = () => {
      try { provider.off?.("disconnect", handler); } catch { /* ignore */ }
    };
  }

  private emit() {
    for (const l of this.listeners) l({ address: this.address, chain: this.chain });
  }
}

interface InjectedSolanaProvider {
  publicKey?: { toString(): string } | null;
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: { toString(): string } }>;
  disconnect?: () => Promise<void>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  off?: (event: string, handler: (...args: unknown[]) => void) => void;
  isPhantom?: boolean;
  isBackpack?: boolean;
}

interface SolanaWalletWindow {
  phantom?: { solana?: InjectedSolanaProvider };
  backpack?: InjectedSolanaProvider;
  solana?: InjectedSolanaProvider;
}

function detectSolanaProvider(): InjectedSolanaProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as SolanaWalletWindow;
  return w.phantom?.solana ?? w.backpack ?? w.solana ?? null;
}
