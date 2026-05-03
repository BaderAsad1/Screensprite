import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAppState } from "../../store/AppStateProvider";
import { spriteMappingsSchema } from "../../shared/validators";
import type { AiSpriteProvider, ManualOverride, NFTItem } from "../../shared/types";

const PROVIDERS: { value: AiSpriteProvider; label: string }[] = [
  { value: "none", label: "Disabled" },
  { value: "replicate", label: "Replicate" },
  { value: "fal", label: "fal.ai" },
  { value: "openai", label: "OpenAI Image Edits" },
];

export function MappingsTab() {
  const { mappings, setMappings, settings, updateSettings, nfts } = useAppState();
  const [text, setText] = useState(() => JSON.stringify(mappings, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const aiProvider: AiSpriteProvider = settings.aiSpriteProvider ?? "none";

  function isOptedIn(nft: NFTItem): boolean {
    return mappings.manualOverrides.some(
      (m) =>
        m.aiGenerate === true &&
        m.chain === nft.chain &&
        m.contract.toLowerCase() === nft.contractAddress.toLowerCase() &&
        m.tokenId === nft.tokenId,
    );
  }

  function toggleOptIn(nft: NFTItem, enabled: boolean) {
    const idx = mappings.manualOverrides.findIndex(
      (m) =>
        m.chain === nft.chain &&
        m.contract.toLowerCase() === nft.contractAddress.toLowerCase() &&
        m.tokenId === nft.tokenId,
    );
    let nextOverrides: ManualOverride[];
    if (idx >= 0) {
      const updated: ManualOverride = { ...mappings.manualOverrides[idx], aiGenerate: enabled };
      // If the entry is now empty (no spritePack/localCharacter and not opted in), drop it.
      if (!enabled && !updated.spritePackId && !updated.localCharacterId) {
        nextOverrides = mappings.manualOverrides.filter((_, i) => i !== idx);
      } else {
        nextOverrides = mappings.manualOverrides.map((m, i) => (i === idx ? updated : m));
      }
    } else if (enabled) {
      nextOverrides = [
        ...mappings.manualOverrides,
        { chain: nft.chain, contract: nft.contractAddress, tokenId: nft.tokenId, aiGenerate: true },
      ];
    } else {
      nextOverrides = mappings.manualOverrides;
    }
    const next = { ...mappings, manualOverrides: nextOverrides };
    setMappings(next);
    setText(JSON.stringify(next, null, 2));
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>AI sprite generation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Pick a provider that turns a static NFT image into a multi-frame walking sprite sheet.
            Generated sheets are downloaded into the on-disk asset cache (8 MB cap, image MIME types only).
            Enable per NFT below — only opted-in tokens hit the AI step.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="ai-provider">Provider</Label>
              <select
                id="ai-provider"
                value={aiProvider}
                onChange={(e) => updateSettings({ aiSpriteProvider: e.target.value as AiSpriteProvider })}
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ai-key">API key</Label>
              <Input
                id="ai-key"
                type="password"
                value={settings.aiSpriteApiKey ?? ""}
                onChange={(e) => updateSettings({ aiSpriteApiKey: e.target.value })}
                placeholder="provider api key"
                disabled={aiProvider === "none"}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ai-model">Model</Label>
              <Input
                id="ai-model"
                value={settings.aiSpriteModel ?? ""}
                onChange={(e) => updateSettings({ aiSpriteModel: e.target.value })}
                placeholder={aiProvider === "openai" ? "gpt-image-1" : "owner/model:version"}
                disabled={aiProvider === "none"}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Per-NFT AI opt-in</CardTitle></CardHeader>
        <CardContent>
          {nfts.length === 0 ? (
            <p className="text-sm text-muted-foreground">Load NFTs in the NFTs tab to opt them in.</p>
          ) : (
            <ul className="grid gap-2 md:grid-cols-2">
              {nfts.map((nft, i) => (
                <li
                  key={`${nft.contractAddress}:${nft.tokenId}:${i}`}
                  className="flex items-center justify-between gap-3 rounded-md border p-3"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{nft.nftName ?? `#${nft.tokenId}`}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {nft.collectionName ?? nft.contractAddress} · {nft.chain}
                    </div>
                  </div>
                  <Switch
                    checked={isOptedIn(nft)}
                    onCheckedChange={(v) => toggleOptIn(nft, Boolean(v))}
                    aria-label="Generate sprite via AI"
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Sprite mappings JSON</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Maps NFT collections + traits to local sprite packs. Also stores manual per-token overrides
            (including the <code>aiGenerate</code> opt-in flag).
          </p>
          <Textarea
            value={text}
            onChange={(e) => { setText(e.target.value); setSaved(false); }}
            className="min-h-[320px] font-mono text-xs"
          />
          {error && (
            <Alert variant="destructive">
              <AlertTitle>Invalid JSON</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {saved && (
            <Alert>
              <AlertTitle>Saved</AlertTitle>
              <AlertDescription>Mappings updated.</AlertDescription>
            </Alert>
          )}
          <div className="flex gap-2">
            <Button onClick={() => {
              try {
                const parsed = spriteMappingsSchema.parse(JSON.parse(text));
                setMappings(parsed);
                setError(null);
                setSaved(true);
              } catch (e) {
                setError(e instanceof Error ? e.message : "Invalid mappings");
              }
            }}>Save</Button>
            <Button variant="outline" onClick={() => { setText(JSON.stringify(mappings, null, 2)); setSaved(false); setError(null); }}>Revert</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
