import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppStateProvider } from "./store/AppStateProvider";
import { SpriteStage } from "./components/SpriteStage";
import { OverlayApp } from "./components/OverlayApp";
import { CharactersTab } from "./components/SettingsTabs/CharactersTab";
import { NftsTab } from "./components/SettingsTabs/NftsTab";
import { AppearanceTab } from "./components/SettingsTabs/AppearanceTab";
import { WalletTab } from "./components/SettingsTabs/WalletTab";
import { MappingsTab } from "./components/SettingsTabs/MappingsTab";
import { SystemTab } from "./components/SettingsTabs/SystemTab";
import { AboutTab } from "./components/SettingsTabs/AboutTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function getMode(): "overlay" | "settings" | "landing" {
  if (typeof window === "undefined") return "landing";
  const m = new URLSearchParams(window.location.search).get("mode");
  if (m === "overlay") return "overlay";
  if (m === "settings") return "settings";
  return "landing";
}

export default function App() {
  const mode = getMode();
  if (mode === "overlay") {
    return (
      <AppStateProvider>
        <OverlayApp />
      </AppStateProvider>
    );
  }
  if (mode === "settings") {
    return (
      <AppStateProvider>
        <SettingsApp />
      </AppStateProvider>
    );
  }
  return (
    <AppStateProvider>
      <Landing />
    </AppStateProvider>
  );
}

/* ------------------------------------------------------------------ */
/* Settings-only window (Electron settings BrowserWindow)             */
/* ------------------------------------------------------------------ */

function SettingsApp() {
  // Six-tab IA per product spec: Companion, Wallet, NFT Picker,
  // Local Sprites, Sprite Mappings, Advanced.
  const [active, setActive] = useState<string>("companion");
  useEffect(() => {
    const api = (window as unknown as { spritesidekick?: { on?: (ch: string, cb: (payload: unknown) => void) => () => void } }).spritesidekick;
    const off = api?.on?.("settings:focus-tab", (tab) => {
      if (typeof tab !== "string") return;
      // Map legacy/short tab keys (used by tray "Pick NFT character") onto the
      // new six-tab IA so external openers don't break.
      const alias: Record<string, string> = {
        nfts: "nft-picker",
        characters: "companion",
        appearance: "companion",
        mappings: "sprite-mappings",
        system: "advanced",
        about: "advanced",
      };
      setActive(alias[tab] ?? tab);
    });
    return () => { off?.(); };
  }, []);
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <BackgroundFx />
      <header className="sticky top-0 z-40 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <LogoMark className="size-8" />
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight">SpriteSidekick</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Settings</div>
            </div>
          </div>
          <Badge variant="outline" className="border-white/15 bg-white/5">Read-only wallet</Badge>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-6">
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/80 to-slate-950/90 p-1.5 shadow-xl">
          <Tabs value={active} onValueChange={setActive} className="w-full">
            <TabsList className="flex h-auto w-full flex-wrap gap-1 bg-white/[0.03] p-1">
              {[
                ["companion", "Companion"],
                ["wallet", "Wallet"],
                ["nft-picker", "NFT Picker"],
                ["local-sprites", "Local Sprites"],
                ["sprite-mappings", "Sprite Mappings"],
                ["advanced", "Advanced"],
              ].map(([v, l]) => (
                <TabsTrigger key={v} value={v} className="flex-1 text-xs data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500/30 data-[state=active]:to-fuchsia-500/20 data-[state=active]:text-foreground">
                  {l}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="p-4">
              <TabsContent value="companion" className="space-y-6">
                <CharactersTab />
                <AppearanceTab />
              </TabsContent>
              <TabsContent value="wallet"><WalletTab /></TabsContent>
              <TabsContent value="nft-picker"><NftsTab /></TabsContent>
              <TabsContent value="local-sprites"><CharactersTab /></TabsContent>
              <TabsContent value="sprite-mappings"><MappingsTab /></TabsContent>
              <TabsContent value="advanced" className="space-y-6">
                <SystemTab />
                <AboutTab />
              </TabsContent>
            </div>
          </Tabs>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Landing page                                                       */
/* ------------------------------------------------------------------ */

function Landing() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <BackgroundFx />
      <Nav />
      <Hero />
      <Showcase />
      <FeatureGrid />
      <Pipeline />
      <DemoSection />
      <SecuritySection />
      <Faq />
      <CtaSection />
      <Footer />
    </div>
  );
}

function BackgroundFx() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 grid-bg opacity-60" />
      <div className="glow-orb pulse-soft" style={{ width: 520, height: 520, left: "-120px", top: "-160px", background: "radial-gradient(circle, hsl(262 95% 60% / .9), transparent 60%)" }} />
      <div className="glow-orb pulse-soft" style={{ width: 460, height: 460, right: "-120px", top: "200px", background: "radial-gradient(circle, hsl(320 90% 60% / .8), transparent 60%)", animationDelay: "1.4s" }} />
      <div className="glow-orb pulse-soft" style={{ width: 380, height: 380, left: "30%", top: "650px", background: "radial-gradient(circle, hsl(192 100% 55% / .55), transparent 60%)", animationDelay: "2.8s" }} />
      <div className="absolute inset-0 noise" />
    </div>
  );
}

function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-lg shadow-fuchsia-500/30" />
      <svg viewBox="0 0 32 32" className="relative h-full w-full text-white" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="9" y="11" width="3" height="3" fill="currentColor" />
        <rect x="20" y="11" width="3" height="3" fill="currentColor" />
        <rect x="10" y="19" width="12" height="2" fill="currentColor" />
        <rect x="9" y="20" width="2" height="2" fill="currentColor" />
        <rect x="21" y="20" width="2" height="2" fill="currentColor" />
      </svg>
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/60 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <a href="#top" className="flex items-center gap-3">
          <LogoMark className="size-9" />
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight">SpriteSidekick</div>
            <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">NFT desktop companion</div>
          </div>
        </a>
        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          <a href="#showcase" className="hover:text-foreground transition-colors">Showcase</a>
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#pipeline" className="hover:text-foreground transition-colors">How it works</a>
          <a href="#demo" className="hover:text-foreground transition-colors">Live demo</a>
          <a href="#security" className="hover:text-foreground transition-colors">Security</a>
          <a href="#faq" className="hover:text-foreground transition-colors">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
            <a href="#demo">Try it</a>
          </Button>
          <Button size="sm" className="bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/30 hover:opacity-95" asChild>
            <a href="#download">Download</a>
          </Button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section id="top" className="relative mx-auto max-w-7xl px-6 pt-16 pb-24 lg:pt-24 lg:pb-32">
      <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-muted-foreground backdrop-blur">
            <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400/60" />
            v0.1 · macOS &amp; Windows
          </div>
          <h1 className="text-balance text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.25rem]">
            Your NFTs, <span className="gradient-text">walking on your desktop.</span>
          </h1>
          <p className="mt-6 max-w-xl text-balance text-lg text-muted-foreground">
            SpriteSidekick is a Clippy-style desktop companion that turns the NFT characters you already own into animated sprites that wander across your real screen — over your editor, your browser, your wallpaper.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" className="h-12 bg-gradient-to-r from-violet-500 via-fuchsia-500 to-cyan-400 px-6 text-base font-semibold text-white glow-violet hover:opacity-95" asChild>
              <a href="#download">Download for desktop →</a>
            </Button>
            <Button size="lg" variant="outline" className="h-12 border-white/15 bg-white/5 px-6 text-base backdrop-blur hover:bg-white/10" asChild>
              <a href="#demo">See live demo</a>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <Stat label="Read-only wallet" value="0 signing surface" />
            <Stat label="Chains" value="EVM + Solana" />
            <Stat label="Resolver" value="6-step pipeline" />
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-8 -z-10 rounded-[2rem] bg-gradient-to-br from-violet-500/30 via-fuchsia-500/20 to-cyan-400/20 blur-3xl" />
          <DesktopMockup />
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="size-1 rounded-full bg-foreground/40" />
      <span className="font-medium text-foreground">{value}</span>
      <span>· {label}</span>
    </div>
  );
}

/** A faux macOS desktop window with the live PixiJS sprite walking across it. */
function DesktopMockup() {
  return (
    <div className="gradient-border float-y relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/95 shadow-2xl shadow-fuchsia-500/20">
      <div className="flex items-center gap-2 border-b border-white/5 bg-white/[0.02] px-4 py-3">
        <div className="flex gap-1.5">
          <span className="size-3 rounded-full bg-red-400/80" />
          <span className="size-3 rounded-full bg-yellow-400/80" />
          <span className="size-3 rounded-full bg-emerald-400/80" />
        </div>
        <div className="ml-2 text-[11px] font-medium tracking-wider text-muted-foreground">DESKTOP — your screen, anywhere</div>
        <div className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-emerald-400" /> overlay running
        </div>
      </div>

      {/* Faux desktop wallpaper */}
      <div className="relative h-[360px] overflow-hidden bg-[radial-gradient(ellipse_at_top_left,_hsl(262_60%_25%/.6),_transparent_60%),radial-gradient(ellipse_at_bottom_right,_hsl(320_70%_30%/.5),_transparent_60%)] sm:h-[420px]">
        {/* Faux app windows */}
        <div className="absolute left-6 top-6 w-48 rounded-lg border border-white/10 bg-slate-900/70 p-3 shadow-xl backdrop-blur">
          <div className="mb-2 flex gap-1">
            <span className="size-2 rounded-full bg-red-400/70" />
            <span className="size-2 rounded-full bg-yellow-400/70" />
            <span className="size-2 rounded-full bg-emerald-400/70" />
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 w-3/4 rounded bg-white/10" />
            <div className="h-1.5 w-full rounded bg-white/10" />
            <div className="h-1.5 w-5/6 rounded bg-white/10" />
            <div className="h-1.5 w-2/3 rounded bg-violet-400/40" />
            <div className="h-1.5 w-3/4 rounded bg-white/10" />
          </div>
        </div>

        <div className="absolute right-5 top-10 w-44 rounded-lg border border-white/10 bg-slate-900/70 p-3 shadow-xl backdrop-blur">
          <div className="mb-2 h-1.5 w-1/3 rounded bg-fuchsia-400/40" />
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="aspect-square rounded bg-white/5" style={{ background: `linear-gradient(135deg, hsl(${260 + i * 12} 80% 55% / .35), hsl(${320 + i * 8} 80% 55% / .35))` }} />
            ))}
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 w-56 -translate-x-1/2 rounded-lg border border-white/10 bg-slate-900/60 p-2.5 shadow-xl backdrop-blur">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded bg-gradient-to-br from-violet-400 to-fuchsia-400" />
            <div className="flex-1 space-y-1">
              <div className="h-1.5 w-2/3 rounded bg-white/15" />
              <div className="h-1.5 w-1/2 rounded bg-white/10" />
            </div>
          </div>
        </div>

        {/* The real walking sprite, on top of everything (the actual product) */}
        <div className="absolute inset-x-0 bottom-0 h-[200px]">
          <SpriteStage className="h-full w-full" />
        </div>

        {/* Dock */}
        <div className="absolute inset-x-0 bottom-1 mx-auto flex w-fit items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-2 py-1.5 backdrop-blur">
          {[260, 290, 320, 200, 30, 140].map((h, i) => (
            <div key={i} className="size-7 rounded-md" style={{ background: `linear-gradient(135deg, hsl(${h} 90% 65% / .9), hsl(${h + 30} 90% 55% / .9))` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Showcase() {
  const collections = [
    { name: "Pudgy Penguins", chain: "Ethereum", strategy: "Trait mapping", grad: "from-sky-400 to-cyan-500", glyph: "🐧" },
    { name: "Azuki", chain: "Ethereum", strategy: "Static image", grad: "from-rose-400 to-orange-500", glyph: "🌸" },
    { name: "DeGods", chain: "Solana", strategy: "AI sprite gen", grad: "from-violet-500 to-fuchsia-500", glyph: "👑" },
    { name: "MadLads", chain: "Solana", strategy: "Static image", grad: "from-amber-400 to-red-500", glyph: "🤘" },
    { name: "Doodles", chain: "Ethereum", strategy: "Static image", grad: "from-pink-400 to-fuchsia-500", glyph: "🎨" },
    { name: "Mfers", chain: "Ethereum", strategy: "Trait mapping", grad: "from-zinc-300 to-zinc-500", glyph: "🚬" },
    { name: "y00ts", chain: "Polygon", strategy: "Static image", grad: "from-yellow-400 to-amber-500", glyph: "✨" },
    { name: "BAYC", chain: "Ethereum", strategy: "Static image", grad: "from-emerald-400 to-teal-500", glyph: "🦍" },
  ];
  return (
    <section id="showcase" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader
        eyebrow="Universal compatibility"
        title="Works with the collections you already love"
        subtitle="From sprite-native projects to PFPs that have never animated a day in their life — the resolver handles all of them."
      />
      <div className="mt-12 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/60 to-slate-950/80 p-2">
        <div className="overflow-hidden">
          <ShowcaseTrack collections={collections} />
        </div>
      </div>
      <div className="mt-4 text-center text-xs text-muted-foreground">
        Names, glyphs &amp; gradients are illustrative — the desktop app pulls live metadata from your wallet.
      </div>
    </section>
  );
}

function ShowcaseTrack({ collections }: { collections: { name: string; chain: string; strategy: string; grad: string; glyph: string }[] }) {
  const [paused, setPaused] = useState(false);
  return (
    <div className="relative">
      <div className="flex gap-3 shimmer-track" style={{ width: "max-content", animationPlayState: paused ? "paused" : "running" }}>
        {collections.map((c) => (
          <ShowcaseCard key={`a-${c.name}`} c={c} />
        ))}
        {collections.map((c) => (
          <ShowcaseCard key={`b-${c.name}`} c={c} ariaHidden />
        ))}
      </div>
      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        className="absolute right-3 top-3 rounded-md border border-white/15 bg-black/40 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/80 backdrop-blur hover:bg-black/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        aria-label={paused ? "Resume showcase carousel" : "Pause showcase carousel"}
      >
        {paused ? "▶ Play" : "❚❚ Pause"}
      </button>
    </div>
  );
}

function ShowcaseCard({ c, ariaHidden }: { c: { name: string; chain: string; strategy: string; grad: string; glyph: string }; ariaHidden?: boolean }) {
  return (
    <div aria-hidden={ariaHidden} className="w-56 shrink-0 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className={`mb-3 flex h-28 items-center justify-center rounded-xl bg-gradient-to-br ${c.grad} text-5xl shadow-lg`}>
        <span aria-hidden>{c.glyph}</span>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold tracking-tight">{c.name}</div>
        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/70">{c.chain}</span>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">→ {c.strategy}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function FeatureGrid() {
  const features = [
    {
      title: "Walks on your real desktop",
      body: "A transparent, always-on-top Electron overlay puts your character on top of every other window — over your editor, your browser, your wallpaper.",
      glyph: "🪟",
    },
    {
      title: "Reads any NFT you own",
      body: "Connect your wallet read-only via Reown WalletConnect (EVM) or Phantom / Backpack (Solana). We fetch your collection from Alchemy or Helius DAS.",
      glyph: "🔗",
    },
    {
      title: "Smart sprite resolver",
      body: "A 6-step pipeline turns any NFT into a walking character — sprite-sheet metadata, animated GIFs, static images, trait mapping, manual overrides, or generated sprites.",
      glyph: "✨",
    },
    {
      title: "AI-generated sprites",
      body: "Have a static PFP? Opt-in to generate a multi-frame walking sprite via Replicate, fal.ai, or OpenAI image-edit. Cached locally with size + MIME guards.",
      glyph: "🎨",
    },
    {
      title: "Read-only by design",
      body: "Zero signing surface. SpriteSidekick can never touch your funds — it never asks for seed phrases, never signs transactions, and never moves a single token.",
      glyph: "🛡️",
    },
    {
      title: "Open and packaged",
      body: "Ships as signed-able .dmg + .zip on macOS and an .nsis installer on Windows. The codebase is fully open via electron-builder + GitHub Actions.",
      glyph: "📦",
    },
  ];
  return (
    <section id="features" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader eyebrow="Built for NFT collectors" title="Everything your collection deserves to do" subtitle="Beyond the JPEG. SpriteSidekick is an entire desktop runtime designed around your characters." />
      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <FeatureCard key={f.title} {...f} />
        ))}
      </div>
    </section>
  );
}

function FeatureCard({ title, body, glyph }: { title: string; body: string; glyph: string }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.02] p-6 backdrop-blur transition hover:border-white/20 hover:from-white/[0.06]">
      <div className="absolute -right-8 -top-8 size-32 rounded-full bg-gradient-to-br from-violet-500/20 to-fuchsia-500/0 opacity-0 blur-2xl transition group-hover:opacity-100" />
      <div className="mb-4 inline-flex size-11 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/20 to-fuchsia-500/10 text-xl">
        <span aria-hidden>{glyph}</span>
      </div>
      <div className="text-base font-semibold tracking-tight">{title}</div>
      <div className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</div>
    </div>
  );
}

function SectionHeader({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        <span className="bg-gradient-to-r from-violet-400 to-fuchsia-400 bg-clip-text text-transparent">{eyebrow}</span>
      </div>
      <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 text-balance text-muted-foreground">{subtitle}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Pipeline() {
  const steps = [
    { n: "1", t: "Direct sprite", d: "Detects sprite-sheet metadata fields (sprite, atlas, frames…) and uses them straight." },
    { n: "2", t: "Animated GIF", d: "Falls back to animation_url or image when it's a .gif." },
    { n: "3", t: "Static image", d: "Walks a single image as a floating companion if no animation exists." },
    { n: "4", t: "Trait mapping", d: "Maps (chain, contract, trait) tuples to local sprite packs." },
    { n: "5", t: "Manual override", d: "User-defined per-token mapping wins over automatic resolution." },
    { n: "6", t: "Placeholder", d: "Procedural generated sprite if everything else misses." },
  ];
  return (
    <section id="pipeline" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader eyebrow="The resolver" title="From any NFT to a walking sprite" subtitle="A six-step pipeline runs per NFT. Each strategy short-circuits on success." />
      <div className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {steps.map((s, i) => (
          <div key={s.n} className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500/30 to-fuchsia-500/20 font-mono text-sm font-bold text-foreground">
                {s.n}
              </div>
              <div className="text-base font-semibold tracking-tight">{s.t}</div>
              {i < steps.length - 1 && <div className="ml-auto text-xs text-muted-foreground">↓ falls through</div>}
            </div>
            <div className="mt-3 text-sm text-muted-foreground">{s.d}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function DemoSection() {
  return (
    <section id="demo" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader eyebrow="Live demo" title="The actual app, running in your browser" subtitle="The same renderer that powers the desktop overlay — driving a live PixiJS sprite engine and the full settings UI. Mock wallet + mock NFTs cover every resolver path." />

      <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.5fr]">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/80 to-slate-950/90 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/5 px-4 py-3 text-[11px] uppercase tracking-wider text-muted-foreground">
            <span>Live sprite preview</span>
            <span className="flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400/60" /> rendering</span>
          </div>
          <div className="relative h-[460px]">
            <SpriteStage className="absolute inset-0 h-full w-full" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 to-transparent" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/80 to-slate-950/90 p-1.5 shadow-xl">
          <Tabs defaultValue="characters" className="w-full">
            <TabsList className="flex h-auto w-full flex-wrap gap-1 bg-white/[0.03] p-1">
              {[
                ["characters", "Characters"],
                ["nfts", "NFTs"],
                ["appearance", "Appearance"],
                ["wallet", "Wallet"],
                ["mappings", "Mappings"],
                ["system", "System"],
                ["about", "About"],
              ].map(([v, l]) => (
                <TabsTrigger key={v} value={v} className="flex-1 text-xs data-[state=active]:bg-gradient-to-r data-[state=active]:from-violet-500/30 data-[state=active]:to-fuchsia-500/20 data-[state=active]:text-foreground">
                  {l}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="max-h-[460px] overflow-auto p-4">
              <TabsContent value="characters"><CharactersTab /></TabsContent>
              <TabsContent value="nfts"><NftsTab /></TabsContent>
              <TabsContent value="appearance"><AppearanceTab /></TabsContent>
              <TabsContent value="wallet"><WalletTab /></TabsContent>
              <TabsContent value="mappings"><MappingsTab /></TabsContent>
              <TabsContent value="system"><SystemTab /></TabsContent>
              <TabsContent value="about"><AboutTab /></TabsContent>
            </div>
          </Tabs>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-100/90">
        <span className="font-semibold text-amber-200">This is a preview.</span>{" "}
        Electron's transparent always-on-top window can't render inside a Replit iframe. The real walking-on-your-desktop experience ships as the desktop installer below.
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function SecuritySection() {
  const items = [
    { t: "Read-only wallet only", d: "No signing API in the desktop build. Period." },
    { t: "contextIsolation + sandbox", d: "Every renderer is fully isolated from Node, with no nodeIntegration." },
    { t: "IPC channel allowlist", d: "preload.ts only exposes a fixed list of channels — no arbitrary bridging." },
    { t: "SSRF-resistant fetcher", d: "URL sanitizer rejects loopback, private, link-local, and ULA IPv4 + IPv6." },
    { t: "Asset cache caps", d: "Downloads are capped at 8 MB and gated by a strict image MIME allowlist." },
    { t: "Unsigned, reproducible builds", d: "Public CI on macOS + Windows runners. No Apple/Microsoft secrets required." },
  ];
  return (
    <section id="security" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader eyebrow="Trust" title="Built so it physically can't drain your wallet" subtitle="The product never touches your funds. The architecture enforces it — there is no signing surface to compromise." />
      <div className="mt-12 grid gap-3 md:grid-cols-2">
        {items.map((it) => (
          <div key={it.t} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mt-0.5 flex size-6 items-center justify-center rounded-md bg-emerald-400/15 text-xs text-emerald-300">✓</div>
            <div>
              <div className="text-sm font-semibold">{it.t}</div>
              <div className="text-sm text-muted-foreground">{it.d}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Faq() {
  const items = [
    {
      q: "Do I have to give SpriteSidekick my seed phrase?",
      a: "Never. SpriteSidekick is read-only by design. WalletConnect/Phantom/Backpack only share your public address — there is no signing API in the desktop build.",
    },
    {
      q: "Will it slow down my computer?",
      a: "The overlay is a single transparent always-on-top window with one PixiJS canvas. CPU usage idles in the low single digits and you can pause walking from the tray at any time.",
    },
    {
      q: "Does my NFT need to be a sprite already?",
      a: "No. The 6-step resolver handles sprite sheets, GIFs, static PFPs, trait-based sprite packs, manual overrides, and AI-generated sprite sheets — in that order.",
    },
    {
      q: "Which chains and wallets are supported?",
      a: "EVM (Ethereum, Polygon, Base, Arbitrum, Optimism) via Reown WalletConnect + Alchemy NFT API, plus Solana via Phantom/Backpack + Helius DAS.",
    },
    {
      q: "Where do AI-generated sprites get stored?",
      a: "Locally, under your OS userData directory, with strict size + image-MIME guards on the cache. Nothing is uploaded back to a server you don't control.",
    },
    {
      q: "Is the source code open?",
      a: "Yes — the entire codebase, electron-builder config, and CI workflows are in the public monorepo. Builds for macOS and Windows are produced by GitHub Actions runners.",
    },
  ];
  return (
    <section id="faq" className="relative mx-auto max-w-7xl px-6 py-20">
      <SectionHeader
        eyebrow="Questions"
        title="Things you're probably wondering"
        subtitle="Short, honest answers."
      />
      <div className="mx-auto mt-12 grid max-w-4xl gap-3">
        {items.map((it) => (
          <details
            key={it.q}
            className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 open:bg-white/[0.05] open:border-white/20 transition-colors"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold tracking-tight">
              <span>{it.q}</span>
              <span className="ml-3 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-xs transition-transform group-open:rotate-45" aria-hidden>+</span>
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{it.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function CtaSection() {
  return (
    <section id="download" className="relative mx-auto max-w-7xl px-6 py-20">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-violet-600/30 via-fuchsia-600/20 to-cyan-500/20 p-10 text-center shadow-2xl shadow-fuchsia-500/30 sm:p-16">
        <div className="absolute inset-0 grid-bg opacity-30" />
        <div className="absolute -inset-1 -z-10 rounded-3xl bg-gradient-to-br from-violet-500/40 to-cyan-400/30 blur-2xl" />
        <div className="relative mx-auto max-w-2xl">
          <Badge variant="outline" className="mb-4 border-white/20 bg-white/10 text-white/90 backdrop-blur">Open source · MIT</Badge>
          <h3 className="text-balance text-4xl font-extrabold tracking-tight sm:text-5xl">
            Get <span className="gradient-text">SpriteSidekick</span> on your desktop.
          </h3>
          <p className="mt-4 text-balance text-white/80">
            Build the installer locally, or push to GitHub and let CI ship signed-able binaries for macOS and Windows.
          </p>

          <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
            <CodeCard
              label="macOS · .dmg"
              cmd="pnpm --filter @workspace/spritesidekick run dist:mac"
              tone="violet"
            />
            <CodeCard
              label="Windows · .exe"
              cmd="pnpm --filter @workspace/spritesidekick run dist:win"
              tone="cyan"
            />
          </div>

          <div className="mt-6 text-xs text-white/70">
            Or <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono">git push</code> — the workflow at <code className="font-mono">.github/workflows/spritesidekick-build.yml</code> auto-builds installers as artifacts.
          </div>
        </div>
      </div>
    </section>
  );
}

function CodeCard({ label, cmd, tone }: { label: string; cmd: string; tone: "violet" | "cyan" }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1400);
    return () => clearTimeout(t);
  }, [copied]);
  const accent = tone === "violet" ? "from-violet-500/30 to-fuchsia-500/10" : "from-cyan-400/30 to-sky-500/10";
  return (
    <div className={`relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br ${accent} p-4 backdrop-blur`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/80">{label}</span>
        <button
          type="button"
          onClick={() => { void navigator.clipboard?.writeText(cmd); setCopied(true); }}
          className="rounded-md border border-white/15 bg-black/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/80 hover:bg-black/30"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <code className="block truncate font-mono text-xs text-white/95">{cmd}</code>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Footer() {
  return (
    <footer className="relative mx-auto mt-10 max-w-7xl px-6 pb-12">
      <div className="flex flex-col items-center justify-between gap-6 border-t border-white/10 pt-8 sm:flex-row">
        <div className="flex items-center gap-3">
          <LogoMark className="size-7" />
          <div className="text-sm text-muted-foreground">
            SpriteSidekick · open source, MIT licensed.
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <a className="hover:text-foreground" href="#features">Features</a>
          <a className="hover:text-foreground" href="#pipeline">Pipeline</a>
          <a className="hover:text-foreground" href="#security">Security</a>
          <a className="hover:text-foreground" href="#download">Download</a>
        </div>
      </div>
    </footer>
  );
}
