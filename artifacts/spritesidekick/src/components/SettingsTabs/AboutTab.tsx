import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function AboutTab() {
  return (
    <Card>
      <CardHeader><CardTitle>About SpriteSidekick</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          A Clippy-style desktop companion that walks animated NFT characters across your screen.
          Cross-platform Electron app for macOS and Windows, with a transparent always-on-top overlay
          and a separate settings window.
        </p>
        <ul className="ml-5 list-disc space-y-1">
          <li>PixiJS sprite engine (works in browser preview and Electron)</li>
          <li>Reown AppKit + wagmi + viem for read-only EVM wallet</li>
          <li>Alchemy NFT API + IPFS/Arweave normalization</li>
          <li>Sprite resolver pipeline: direct → GIF → static → trait-mapped → manual override → placeholder</li>
          <li>electron-builder packaging (unsigned dmg/zip + nsis)</li>
        </ul>
        <p>
          <strong>Read-only wallet only.</strong> Never asks for seed phrases or private keys, never signs, never transfers.
        </p>
        <p className="text-xs">
          Open-source MIT. © {new Date().getFullYear()}.
        </p>
      </CardContent>
    </Card>
  );
}
