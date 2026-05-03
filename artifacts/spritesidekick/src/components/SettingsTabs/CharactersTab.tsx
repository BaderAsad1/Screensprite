import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useAppState } from "../../store/AppStateProvider";
import { placeholderCharacter } from "../../sprites/CharacterResolver";

export function CharactersTab() {
  const { characters, setCharacters, settings, updateSettings, activeCharacter } = useAppState();

  return (
    <div className="grid gap-4 md:grid-cols-[2fr_1fr]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>My Characters</CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const next = placeholderCharacter(`Sidekick #${characters.length + 1}`);
              next.id = `local:${Date.now()}`;
              setCharacters([...characters, next]);
            }}
          >
            Add placeholder
          </Button>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[420px] pr-3">
            <ul className="space-y-2">
              {characters.map((c) => {
                const isActive = c.id === activeCharacter.id;
                return (
                  <li
                    key={c.id}
                    className={`flex items-center justify-between gap-3 rounded-md border p-3 ${
                      isActive ? "border-primary bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="size-10 shrink-0 rounded-md bg-gradient-to-br from-indigo-500 to-fuchsia-500" />
                      <div>
                        <div className="font-medium">{c.displayName}</div>
                        <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                          <Badge variant="secondary">{c.sourceType}</Badge>
                          <Badge variant="outline">{c.animationMode}</Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={isActive ? "default" : "outline"}
                        onClick={() => updateSettings({ activeCharacterId: c.id })}
                      >
                        {isActive ? "Active" : "Use"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          const next = characters.filter((x) => x.id !== c.id);
                          setCharacters(next);
                          if (settings.activeCharacterId === c.id) {
                            updateSettings({ activeCharacterId: next[0]?.id });
                          }
                        }}
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>About</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            Each character is a Local Sprite, NFT Sprite, NFT Static Image, NFT Mapped Sprite, or Placeholder. Pick one to make it the active sidekick.
          </p>
          <Separator />
          <p>
            Add NFTs from the <strong>NFTs</strong> tab to import collected art as walking sprites with the full resolver pipeline.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
