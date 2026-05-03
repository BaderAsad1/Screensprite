import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppStateProvider } from "./store/AppStateProvider";
import { SpriteStage } from "./components/SpriteStage";
import { CharactersTab } from "./components/SettingsTabs/CharactersTab";
import { NftsTab } from "./components/SettingsTabs/NftsTab";
import { AppearanceTab } from "./components/SettingsTabs/AppearanceTab";
import { WalletTab } from "./components/SettingsTabs/WalletTab";
import { MappingsTab } from "./components/SettingsTabs/MappingsTab";
import { SystemTab } from "./components/SettingsTabs/SystemTab";
import { AboutTab } from "./components/SettingsTabs/AboutTab";
import { Badge } from "@/components/ui/badge";

function isOverlayMode() {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.get("mode") === "overlay";
}

export default function App() {
  if (isOverlayMode()) {
    return (
      <AppStateProvider>
        <div className="fixed inset-0 bg-transparent">
          <SpriteStage className="absolute inset-0 h-full w-full" />
        </div>
      </AppStateProvider>
    );
  }
  return (
    <AppStateProvider>
      <BrowserPreview />
    </AppStateProvider>
  );
}

function BrowserPreview() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-indigo-50 text-foreground dark:from-slate-950 dark:via-slate-900 dark:to-indigo-950">
      <header className="border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="size-9 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500" />
            <div>
              <div className="font-semibold tracking-tight">SpriteSidekick</div>
              <div className="text-muted-foreground text-xs">Dev preview only — the real product is a desktop app that walks on your screen like Clippy</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">macOS · Windows</Badge>
            <Badge variant="secondary">Read-only wallet</Badge>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-6 pt-6">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
          <div className="mb-2 font-semibold">This browser window is just a preview.</div>
          <p className="mb-2">SpriteSidekick is an Electron desktop app — it lives in your menu bar / system tray and walks an animated NFT character across your real desktop. A transparent always-on-top window can't render inside Replit's iframe, so this preview shows the sprite engine + settings UI in a normal browser instead.</p>
          <p className="mb-1"><span className="font-medium">To run the real desktop app:</span></p>
          <ol className="ml-5 list-decimal space-y-0.5">
            <li>Push this repo to GitHub — the workflow at <code>.github/workflows/spritesidekick-build.yml</code> auto-builds <code>.dmg</code> (mac) and <code>.exe</code> (win) installers.</li>
            <li>Or clone locally and run <code>pnpm install && pnpm --filter @workspace/spritesidekick run dist:mac</code> (or <code>dist:win</code>). Installers land in <code>artifacts/spritesidekick/release/</code>.</li>
            <li>Or for live dev: <code>pnpm --filter @workspace/spritesidekick run dev:electron</code>.</li>
          </ol>
        </div>
      </div>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-6 lg:grid-cols-[1fr_2fr]">
        <section className="overflow-hidden rounded-xl border bg-background shadow-sm">
          <div className="border-b bg-muted/30 px-4 py-2 text-xs text-muted-foreground">Live sprite preview</div>
          <div className="relative h-[420px]">
            <SpriteStage className="absolute inset-0 h-full w-full" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-foreground/20" />
          </div>
        </section>

        <section className="rounded-xl border bg-background p-1 shadow-sm">
          <Tabs defaultValue="characters" className="w-full">
            <TabsList className="grid w-full grid-cols-7">
              <TabsTrigger value="characters">Characters</TabsTrigger>
              <TabsTrigger value="nfts">NFTs</TabsTrigger>
              <TabsTrigger value="appearance">Appearance</TabsTrigger>
              <TabsTrigger value="wallet">Wallet</TabsTrigger>
              <TabsTrigger value="mappings">Mappings</TabsTrigger>
              <TabsTrigger value="system">System</TabsTrigger>
              <TabsTrigger value="about">About</TabsTrigger>
            </TabsList>
            <div className="p-4">
              <TabsContent value="characters"><CharactersTab /></TabsContent>
              <TabsContent value="nfts"><NftsTab /></TabsContent>
              <TabsContent value="appearance"><AppearanceTab /></TabsContent>
              <TabsContent value="wallet"><WalletTab /></TabsContent>
              <TabsContent value="mappings"><MappingsTab /></TabsContent>
              <TabsContent value="system"><SystemTab /></TabsContent>
              <TabsContent value="about"><AboutTab /></TabsContent>
            </div>
          </Tabs>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-6 pb-12 text-center text-muted-foreground text-xs">
        <p>The transparent always-on-top overlay window only renders inside Electron. Run <code>pnpm --filter @workspace/spritesidekick run dist</code> locally to package for macOS &amp; Windows.</p>
      </footer>
    </div>
  );
}
