import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAppState } from "../../store/AppStateProvider";
import { SUPPORTED_CHAINS } from "../../shared/constants";
import { Checkbox } from "@/components/ui/checkbox";

export function SystemTab() {
  const { settings, updateSettings, isElectron } = useAppState();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle>Window behavior</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Row label="Always on top" id="alwaysOnTop" checked={settings.alwaysOnTop}
            onChange={(v) => updateSettings({ alwaysOnTop: v })} />
          <Row label="Show on all workspaces / spaces" id="showOnAllWorkspaces" checked={settings.showOnAllWorkspaces}
            onChange={(v) => updateSettings({ showOnAllWorkspaces: v })} />
          <Row label="Launch at startup" id="launchAtStartup" checked={settings.launchAtStartup}
            onChange={(v) => updateSettings({ launchAtStartup: v })} />
          <Row label="Debug logs" id="debugLogs" checked={settings.debugLogs}
            onChange={(v) => updateSettings({ debugLogs: v })} />
          {!isElectron && (
            <p className="text-xs text-muted-foreground">
              These switches affect the Electron desktop overlay. They are stored in the web preview but only take effect inside the desktop app.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Networks</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-1.5">
            <Label htmlFor="ipfs">Preferred IPFS gateway</Label>
            <Input id="ipfs" value={settings.preferredIpfsGateway}
              onChange={(e) => updateSettings({ preferredIpfsGateway: e.target.value })} />
          </div>
          <div className="grid gap-2">
            <Label>Enabled chains</Label>
            <div className="flex flex-wrap gap-3">
              {SUPPORTED_CHAINS.map((c) => {
                const checked = settings.enabledChains.includes(c.id);
                return (
                  <label key={c.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                    <Checkbox checked={checked} onCheckedChange={(v) => {
                      const next = v
                        ? Array.from(new Set([...settings.enabledChains, c.id]))
                        : settings.enabledChains.filter((x) => x !== c.id);
                      updateSettings({ enabledChains: next });
                    }} />
                    {c.name}
                  </label>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Cache & diagnostics</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={async () => {
            const bridge = (window as unknown as { spritesidekick?: { invoke: (ch: string, payload?: unknown) => Promise<unknown> } }).spritesidekick;
            if (bridge) {
              // Desktop: clear the persisted JSON cache via IPC. Settings are
              // re-hydrated on next launch.
              try { await bridge.invoke("nft:cache:clear"); } catch { /* ignore */ }
            } else {
              try { localStorage.removeItem("spritesidekick:nft-cache"); } catch { /* ignore */ }
            }
            window.location.reload();
          }}>Clear NFT cache</Button>
          <Button variant="outline" onClick={async () => {
            const bridge = (window as unknown as { spritesidekick?: { invoke: (ch: string, payload?: unknown) => Promise<unknown> } }).spritesidekick;
            if (bridge) {
              // Desktop: clears the on-disk asset cache directory used by the
              // asset:download IPC (downloaded sprite sheets, etc.).
              try { await bridge.invoke("asset:clearCache"); } catch { /* ignore */ }
            }
          }}>Clear asset cache</Button>
          {isElectron && (
            <Button variant="outline" onClick={async () => {
              const bridge = (window as unknown as { spritesidekick?: { invoke: (ch: string, payload?: unknown) => Promise<unknown> } }).spritesidekick;
              try { await bridge?.invoke("logs:open"); } catch { /* ignore */ }
            }}>Open logs folder</Button>
          )}
          <Button variant="ghost" onClick={async () => {
            const bridge = (window as unknown as { spritesidekick?: { invoke: (ch: string, payload?: unknown) => Promise<unknown> } }).spritesidekick;
            if (bridge) {
              // Desktop: nuke every persisted JSON file under userData via IPC.
              try { await bridge.invoke("settings:reset"); } catch { /* ignore */ }
            } else {
              try { localStorage.clear(); } catch { /* ignore */ }
            }
            window.location.reload();
          }}>Reset all settings</Button>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, id, checked, onChange }: { label: string; id: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
