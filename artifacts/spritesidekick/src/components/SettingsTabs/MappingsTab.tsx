import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useAppState } from "../../store/AppStateProvider";
import { spriteMappingsSchema } from "../../shared/validators";

export function MappingsTab() {
  const { mappings, setMappings } = useAppState();
  const [text, setText] = useState(() => JSON.stringify(mappings, null, 2));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <Card>
      <CardHeader><CardTitle>Sprite mappings JSON</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Maps NFT collections + traits to local sprite packs. Also stores manual per-token overrides.
        </p>
        <Textarea value={text} onChange={(e) => { setText(e.target.value); setSaved(false); }} className="min-h-[360px] font-mono text-xs" />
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
  );
}
