import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAppState } from "../../store/AppStateProvider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SOLANA_CLUSTERS, type WalletKind, type SolanaCluster } from "../../shared/constants";

export function WalletTab() {
  const {
    settings,
    updateSettings,
    wallet,
    walletState,
    isElectron,
    walletIsReal,
    nftsRefreshing,
    nftsRefreshError,
  } = useAppState();
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const isSolana = settings.walletKind === "solana";

  async function onConnect() {
    setConnectError(null);
    setConnecting(true);
    try {
      await wallet.connect();
    } catch (e) {
      setConnectError(e instanceof Error ? e.message : "Failed to connect wallet");
    } finally {
      setConnecting(false);
    }
  }

  async function onDisconnect() {
    setConnectError(null);
    try {
      await wallet.disconnect();
    } catch (e) {
      setConnectError(e instanceof Error ? e.message : "Failed to disconnect wallet");
    }
  }

  const connectLabel = isSolana
    ? "Connect Phantom / Backpack"
    : walletIsReal
      ? connecting
        ? "Opening WalletConnect…"
        : "Connect wallet"
      : "Connect mock wallet";

  return (
    <div className="space-y-4">
      <Alert>
        <AlertTitle>Read-only wallet</AlertTitle>
        <AlertDescription>
          SpriteSidekick only ever reads your public wallet address. It never asks for seed phrases, never signs transactions, and never moves funds.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader><CardTitle>Wallet type</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Tabs
            value={settings.walletKind}
            onValueChange={(v) => updateSettings({ walletKind: v as WalletKind })}
          >
            <TabsList>
              <TabsTrigger value="evm">EVM (Ethereum, Base, …)</TabsTrigger>
              <TabsTrigger value="solana">Solana (Phantom / Backpack)</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-xs text-muted-foreground">
            Switch wallet families to point SpriteSidekick at either EVM-style NFTs (via Alchemy) or Solana NFTs (via Helius DAS).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Connection</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Badge variant={walletState.address ? "default" : "outline"}>
              {walletState.address ? "Connected" : "Disconnected"}
            </Badge>
            {isSolana ? (
              <Badge variant="secondary">Phantom / Backpack</Badge>
            ) : walletIsReal ? (
              <Badge variant="secondary">Reown · WalletConnect</Badge>
            ) : (
              <Badge variant="outline">Mock wallet</Badge>
            )}
            {walletState.address && (
              <code className="truncate text-xs text-muted-foreground">{walletState.address}</code>
            )}
          </div>
          <div className="flex gap-2">
            {walletState.address ? (
              <Button variant="outline" onClick={() => void onDisconnect()}>Disconnect</Button>
            ) : (
              <Button onClick={() => void onConnect()} disabled={connecting && !isSolana}>
                {connectLabel}
              </Button>
            )}
          </div>

          {connectError && (
            <Alert variant="destructive">
              <AlertTitle>Couldn't connect</AlertTitle>
              <AlertDescription>{connectError}</AlertDescription>
            </Alert>
          )}

          {nftsRefreshing && (
            <p className="text-xs text-muted-foreground">Loading NFTs from Alchemy…</p>
          )}
          {nftsRefreshError && (
            <Alert variant="destructive">
              <AlertTitle>NFT auto-refresh failed</AlertTitle>
              <AlertDescription>{nftsRefreshError}</AlertDescription>
            </Alert>
          )}

          {!isElectron && !isSolana && (
            <p className="text-xs text-muted-foreground">
              The web preview uses a mock wallet. Real Reown AppKit / WalletConnect runs inside the desktop Settings window.
            </p>
          )}
          {isElectron && !isSolana && !walletIsReal && (
            <p className="text-xs text-muted-foreground">
              Paste a Reown / WalletConnect Project ID below to enable real WalletConnect. Until then the mock wallet is used.
            </p>
          )}
          {!isSolana && walletIsReal && (
            <p className="text-xs text-muted-foreground">
              Click "Connect wallet" to open the WalletConnect modal, then scan the QR with MetaMask, Rainbow, or any WalletConnect-compatible wallet (EVM only).
            </p>
          )}
          {isSolana && (
            <p className="text-xs text-muted-foreground">
              Detects an injected Phantom or Backpack provider in the browser. If none is installed, paste a Solana address manually in the NFTs tab.
            </p>
          )}
        </CardContent>
      </Card>

      {isSolana ? (
        <Card>
          <CardHeader><CardTitle>Solana / Helius</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="solanaCluster">Cluster</Label>
              <select
                id="solanaCluster"
                className="h-9 w-[200px] rounded-md border border-input bg-background px-3 text-sm"
                value={settings.solanaCluster}
                onChange={(e) =>
                  updateSettings({ solanaCluster: e.target.value as SolanaCluster })
                }
              >
                {SOLANA_CLUSTERS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="helius">Helius API key</Label>
              <Input
                id="helius"
                type="password"
                placeholder="Paste your Helius API key"
                value={settings.heliusApiKey}
                onChange={(e) => updateSettings({ heliusApiKey: e.target.value })}
                autoComplete="off"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                Used to call the Helius DAS API (<code>getAssetsByOwner</code>) for Phantom/Backpack NFTs. Stored locally only.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle>EVM API keys</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="reownProjectId">Reown / WalletConnect Project ID</Label>
              <Input
                id="reownProjectId"
                type="password"
                placeholder="Paste your Reown project ID"
                value={settings.reownProjectId}
                onChange={(e) => updateSettings({ reownProjectId: e.target.value })}
                autoComplete="off"
                spellCheck={false}
              />
              <p className="text-xs text-muted-foreground">
                Get one free at <code>cloud.reown.com</code>. Required for the desktop app to open the WalletConnect modal.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="alchemy">Alchemy API key</Label>
              <Input
                id="alchemy"
                type="password"
                placeholder="Paste your Alchemy key"
                value={settings.alchemyApiKey}
                onChange={(e) => updateSettings({ alchemyApiKey: e.target.value })}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Keys are stored locally only. In dev they may also be loaded from <code>VITE_REOWN_PROJECT_ID</code> and <code>VITE_ALCHEMY_API_KEY</code> environment variables.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
