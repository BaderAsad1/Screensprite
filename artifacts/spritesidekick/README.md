# SpriteSidekick

A Clippy-style cross-platform desktop companion (macOS + Windows) that walks animated NFT/sprite characters across your screen. Built with Electron, Vite, TypeScript, PixiJS, React, Reown AppKit + wagmi + viem (read-only), and the Alchemy NFT API.

> **Read-only wallet only.** SpriteSidekick never asks for seed phrases, never signs transactions, and never moves funds. It only reads your public address to look up NFTs you already own.

## Replit web preview

Electron's transparent always-on-top overlay window cannot be rendered inside a Replit iframe, so this project ships with a `dev:web` mode that runs the renderer (and the entire PixiJS sprite engine) as a normal browser app for previewing in Replit:

```bash
pnpm --filter @workspace/spritesidekick run dev:web
```

The preview shows the sprite stage on the left and the full settings UI (Characters, NFTs, Appearance, Wallet, Mappings, System, About) on the right. The browser uses a mock wallet and mock NFTs covering each resolver path (direct sprite sheet, animated GIF, static-only, trait-mapped) so you can demo the full pipeline without API keys.

## Run locally as a real desktop app

The Electron build only works outside of Replit (you need a real OS window manager for the transparent overlay).

```bash
# 1. Install deps from monorepo root
pnpm install

# 2. Dev (Vite + Electron with hot reload)
pnpm --filter @workspace/spritesidekick run dev:electron

# 3. Production build
pnpm --filter @workspace/spritesidekick run build

# 4. Package installers
pnpm --filter @workspace/spritesidekick run dist        # current OS
pnpm --filter @workspace/spritesidekick run dist:mac    # dmg + zip
pnpm --filter @workspace/spritesidekick run dist:win    # nsis
```

Outputs land in `artifacts/spritesidekick/release/`.

## Architecture

```
artifacts/spritesidekick/
├── electron/
│   ├── main/           # Electron main process (CommonJS via tsc)
│   │   ├── main.ts
│   │   ├── overlayWindow.ts    # Transparent always-on-top window
│   │   ├── settingsWindow.ts   # Standard chrome window
│   │   ├── store.ts            # JSON persistence in userData
│   │   ├── assetCache.ts       # Whitelisted image download cache
│   │   ├── urlSanitizer.ts     # Strict URL allowlist for IPC
│   │   └── logger.ts
│   └── preload/
│       └── preload.ts          # contextBridge IPC surface
├── src/                # Renderer (Vite, shared by web preview + Electron)
│   ├── shared/         # Types, constants, validators (zod)
│   ├── sprites/        # PixiJS engine + character controller + physics
│   ├── nft/            # Alchemy provider, IPFS normalizer, sprite resolver
│   ├── wallet/         # Read-only wallet adapters (mock + Reown stub)
│   ├── store/          # AppStateProvider (React context)
│   ├── components/     # SpriteStage + Settings tabs
│   ├── demo/           # Mock NFTs for the web preview
│   └── App.tsx         # Picks overlay-only vs full settings UI by ?mode=
├── electron-builder.yml
└── .github/workflows/build.yml
```

### Sprite resolver pipeline

For each NFT, the resolver tries strategies in order:

1. **Direct sprite metadata** — checks `sprite`, `sprite_sheet`, `atlas`, etc. fields and `properties.files[]` entries with sprite-y filenames.
2. **Animated GIF** — uses `animation_url` or `image` if it's a `.gif`.
3. **Static image fallback** — renders the `image_url` as a non-walking companion that floats sideways.
4. **Collection trait mapping** — maps `(chain, contract, trait_type=value)` tuples from `sprite-mappings.json` to local sprite packs.
5. **Manual override** — explicit per-token mapping (set via Settings → Mappings).
6. **Placeholder** — generated procedural sprite if nothing else matches.

A pluggable `AiSpriteGenerator` interface (`src/nft/nftSpriteResolver.ts`) is reserved for a future "generate sprite from static art" flow.

### Security

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` in all renderer windows.
- Strict IPC channel allowlist in `preload.ts`.
- `urlSanitizer.ts` rejects everything outside `https:` and a small set of `data:image/*` mimes; LAN/loopback hosts are blocked.
- `assetCache.ts` enforces 8 MB asset cap and content-type allowlist before writing to disk.
- `web-contents-created` denies all child windows; external URLs only open in the user's browser via `shell.openExternal`.
- Read-only wallet — no signing surface exists in the Electron build.

### Persistence

All state lives under Electron's `userData` directory:

- `settings.json` — UI/system preferences + API keys
- `characters.json` — registered character sources
- `nft-cache.json` — last NFT fetch result
- `sprite-mappings.json` — collection rules + manual overrides
- `asset-cache/` — downloaded images (sha256-named)

Corrupted JSON files are renamed to `*.corrupt-<ts>.bak` and recreated.

### Configuration

API keys can be entered in **Settings → Wallet** (stored in `settings.json`) or, in dev, supplied via env vars:

- `VITE_REOWN_PROJECT_ID`
- `VITE_ALCHEMY_API_KEY`

No keys are ever bundled in the repo.

## CI

`.github/workflows/build.yml` runs unsigned packaging on macOS and Windows runners — no Apple/Microsoft signing secrets required. Artifacts are uploaded per-OS.

## Roadmap

- Full Reown AppKit integration in the desktop Settings window (browser preview keeps the mock).
- Solana adapter (Phantom/Backpack) and Helius DAS NFT provider — interfaces are stubbed in `src/wallet/walletAdapter.ts` and ready for implementation.
- AI-assisted sprite generation from static NFT art.

## License

MIT.
