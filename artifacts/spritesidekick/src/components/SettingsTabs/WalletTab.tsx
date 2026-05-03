import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAppState } from "../../store/AppStateProvider";
import { Badge } from "@/components/ui/badge";

export function WalletTab() {
  const { settings, updateSettings, wallet, walletState, isElectron } = useAppState();
  return (
    <div className="space-y-4">
      <Alert>
        <AlertTitle>Read-only wallet</AlertTitle>
        <AlertDescription>
          SpriteSidekick only ever reads your public wallet address. It never asks for seed phrases, never signs transactions, and never moves funds.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader><CardTitle>Connection</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <Badge variant={walletState.address ? "default" : "outline"}>
              {walletState.address ? "Connected" : "Disconnected"}
            </Badge>
            {walletState.address && (
              <code className="truncate text-xs text-muted-foreground">{walletState.address}</code>
            )}
          </div>
          <div className="flex gap-2">
            {walletState.address ? (
              <Button variant="outline" onClick={() => void wallet.disconnect()}>Disconnect</Button>
            ) : (
              <Button onClick={() => void wallet.connect()}>Connect mock wallet</Button>
            )}
          </div>
          {!isElectron && (
            <p className="text-xs text-muted-foreground">
              The web preview uses a mock wallet. Real Reown AppKit / WalletConnect lives in the desktop Settings window.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>API keys</CardTitle></CardHeader>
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
    </div>
  );
}
