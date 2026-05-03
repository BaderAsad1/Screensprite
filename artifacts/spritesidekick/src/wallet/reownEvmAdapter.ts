import type { ChainId } from "../shared/constants";
import type { WalletAdapter } from "./walletAdapter";

type Listener = (s: { address: string | null; chain: ChainId | null }) => void;

const EVM_CHAIN_ID_TO_NAME: Record<number, ChainId> = {
  1: "ethereum",
  137: "polygon",
  8453: "base",
  42161: "arbitrum",
  10: "optimism",
};

interface ReownRuntime {
  modal: {
    open: () => Promise<void>;
    close: () => void;
    subscribeState: (cb: (s: { open: boolean }) => void) => () => void;
  };
  config: unknown;
  wagmiCore: typeof import("@wagmi/core");
}

interface ReownAdapterOptions {
  projectId: string;
}

export class ReownEvmAdapter implements WalletAdapter {
  readonly id = "reown-evm";

  private projectId: string;
  private address: string | null = null;
  private chain: ChainId | null = null;
  private listeners = new Set<Listener>();
  private runtimePromise: Promise<ReownRuntime> | null = null;
  private unwatchAccount: (() => void) | null = null;

  constructor(opts: ReownAdapterOptions) {
    this.projectId = opts.projectId;
  }

  isConnected(): boolean {
    return !!this.address;
  }

  getAddress(): string | null {
    return this.address;
  }

  getChain(): ChainId | null {
    return this.chain;
  }

  onChange(cb: Listener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emit(): void {
    for (const l of this.listeners) l({ address: this.address, chain: this.chain });
  }

  private async ensureRuntime(): Promise<ReownRuntime> {
    if (this.runtimePromise) return this.runtimePromise;
    if (!this.projectId) {
      throw new Error(
        "Add a Reown / WalletConnect Project ID in Settings → Wallet to enable wallet connect.",
      );
    }
    this.runtimePromise = (async () => {
      const [appkitMod, adapterMod, networksMod, wagmiCore] = await Promise.all([
        import("@reown/appkit"),
        import("@reown/appkit-adapter-wagmi"),
        import("@reown/appkit/networks"),
        import("@wagmi/core"),
      ]);

      const { createAppKit } = appkitMod;
      const { WagmiAdapter } = adapterMod;
      const { mainnet, polygon, base, arbitrum, optimism } = networksMod as unknown as {
        mainnet: unknown;
        polygon: unknown;
        base: unknown;
        arbitrum: unknown;
        optimism: unknown;
      };
      const networks = [mainnet, polygon, base, arbitrum, optimism] as [unknown, ...unknown[]];

      const wagmiAdapter = new WagmiAdapter({
        projectId: this.projectId,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        networks: networks as any,
      });

      const metadata = {
        name: "SpriteSidekick",
        description:
          "Desktop NFT companion. Read-only wallet — never signs, never moves funds.",
        url: "https://spritesidekick.app",
        icons: ["https://avatars.githubusercontent.com/u/179229932"],
      };

      const modal = createAppKit({
        adapters: [wagmiAdapter],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        networks: networks as any,
        projectId: this.projectId,
        metadata,
        features: {
          email: false,
          socials: false,
          analytics: false,
          onramp: false,
          swaps: false,
          send: false,
        },
        enableWalletConnect: true,
      });

      // Single source of truth for connection state — keep it in sync with
      // wagmi's account regardless of who initiated the change (modal, restore,
      // or user-driven disconnect from inside the dapp's wallet).
      this.unwatchAccount = wagmiCore.watchAccount(wagmiAdapter.wagmiConfig, {
        onChange: (account) => {
          if (account.status === "connected" && account.address) {
            const evmChainId = typeof account.chainId === "number" ? account.chainId : 1;
            const next: ChainId = EVM_CHAIN_ID_TO_NAME[evmChainId] ?? "ethereum";
            const changed =
              this.address !== account.address || this.chain !== next;
            this.address = account.address;
            this.chain = next;
            if (changed) this.emit();
          } else if (account.status === "disconnected") {
            const changed = this.address !== null || this.chain !== null;
            this.address = null;
            this.chain = null;
            if (changed) this.emit();
          }
        },
      });

      return {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        modal: modal as any,
        config: wagmiAdapter.wagmiConfig,
        wagmiCore,
      };
    })();
    return this.runtimePromise;
  }

  async connect(): Promise<{ address: string; chain: ChainId }> {
    if (this.address && this.chain) {
      return { address: this.address, chain: this.chain };
    }
    const runtime = await this.ensureRuntime();
    const { modal } = runtime;

    await modal.open();

    return new Promise<{ address: string; chain: ChainId }>((resolve, reject) => {
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        cleanup();
        fn();
      };

      const timeout = setTimeout(() => {
        finish(() => reject(new Error("Wallet connection timed out.")));
      }, 5 * 60 * 1000);

      const unsubAccount = runtime.wagmiCore.watchAccount(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        runtime.config as any,
        {
          onChange: (account) => {
            if (account.status === "connected" && account.address) {
              const evmChainId =
                typeof account.chainId === "number" ? account.chainId : 1;
              const chain: ChainId =
                EVM_CHAIN_ID_TO_NAME[evmChainId] ?? "ethereum";
              try {
                modal.close();
              } catch {
                /* ignore */
              }
              finish(() => resolve({ address: account.address!, chain }));
            }
          },
        },
      );

      const unsubModal = modal.subscribeState((state) => {
        if (!state.open) {
          // Modal closed — if no address was captured shortly after, treat as cancel.
          setTimeout(() => {
            if (!this.address) {
              finish(() => reject(new Error("Wallet connection was cancelled.")));
            }
          }, 250);
        }
      });

      function cleanup() {
        clearTimeout(timeout);
        try { unsubAccount(); } catch { /* ignore */ }
        try { unsubModal(); } catch { /* ignore */ }
      }
    });
  }

  async disconnect(): Promise<void> {
    if (this.runtimePromise) {
      try {
        const runtime = await this.runtimePromise;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await runtime.wagmiCore.disconnect(runtime.config as any);
      } catch {
        /* ignore — fall through and clear local state anyway */
      }
    }
    if (this.address !== null || this.chain !== null) {
      this.address = null;
      this.chain = null;
      this.emit();
    }
  }

  /** Tear down listeners (used when the adapter is replaced, e.g. project ID changed). */
  dispose(): void {
    if (this.unwatchAccount) {
      try { this.unwatchAccount(); } catch { /* ignore */ }
      this.unwatchAccount = null;
    }
    this.listeners.clear();
  }
}
