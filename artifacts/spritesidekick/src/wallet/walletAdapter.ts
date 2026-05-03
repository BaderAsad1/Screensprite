import type { ChainId } from "../shared/constants";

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

/** Solana adapter placeholder — interfaces only, no implementation yet. */
export interface SolanaWalletAdapter extends WalletAdapter {
  readonly cluster: "mainnet" | "devnet" | "testnet";
}

export interface HeliusDasProvider {
  getAssetsByOwner(params: { ownerAddress: string; cursor?: string }): Promise<{
    items: unknown[];
    cursor?: string;
  }>;
}
