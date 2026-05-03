import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SpriteStage } from "./SpriteStage";
import { useAppState } from "../store/AppStateProvider";
import { onOverlayCommand, openSettingsWindow, setOverlayClickThrough } from "../store/persistence";
import { SPEECH_LINES } from "../shared/constants";

/**
 * Renderer that runs in the Electron overlay BrowserWindow.
 *
 * Responsibilities:
 *  - Receive `overlay:command` from the tray (show/hide/pause/resume) and
 *    push the change into AppState so the sprite engine reacts.
 *  - When the user hovers the sprite hitbox, disable click-through so the
 *    sprite can be clicked. When the cursor leaves, re-enable click-through
 *    so the rest of the desktop is interactive again.
 *  - When the sprite is clicked, show a Clippy-style action bubble with
 *    Say something / Pause / Hide / Open settings / Pick NFT.
 */
export function OverlayApp() {
  const { settings, updateSettings, characters } = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const hoveringRef = useRef(false);

  // Subscribe to tray/menu commands once.
  useEffect(() => {
    const off = onOverlayCommand((cmd) => {
      switch (cmd.action) {
        case "show":   updateSettings({ hidden: false }); break;
        case "hide":   updateSettings({ hidden: true, paused: true }); setMenuOpen(false); break;
        case "pause":  updateSettings({ paused: true }); break;
        case "resume": updateSettings({ paused: false, hidden: false }); break;
        case "set-active-character":
          // Tray "Change character" picked a new character. Update local
          // app state so the sprite engine swaps without restart. The main
          // process has already persisted activeCharacterId; this mirrors
          // it into the renderer store.
          updateSettings({ activeCharacterId: cmd.characterId });
          setMenuOpen(false);
          break;
        case "resize":
          // Display layout changed (display-added/removed/metrics-changed).
          // The OS-level overlay window has been moved/sized to the new
          // primary work area; let the engine know so it can recompute the
          // walk bounds. SpriteStage listens for this synthetic event.
          window.dispatchEvent(new CustomEvent("spritesidekick:overlay-resize", {
            detail: { width: cmd.width, height: cmd.height },
          }));
          break;
      }
    });
    return () => { off(); };
  }, [updateSettings]);

  // Default: ignore mouse events so the entire screen is click-through.
  useEffect(() => {
    void setOverlayClickThrough(true);
  }, []);

  const handleHover = useCallback((over: boolean) => {
    hoveringRef.current = over;
    // When hovering the sprite hitbox, capture mouse so user can click. When
    // the menu is open we always want to capture so the menu items are clickable.
    void setOverlayClickThrough(!(over || menuOpen));
  }, [menuOpen]);

  const handleClick = useCallback(() => {
    // Position the menu near the cursor (kept in window coordinates by the
    // engine's pointer handler — we just open at the last known cursor pos).
    setMenuOpen((open) => !open);
  }, []);

  // Track mouse position for menu placement.
  useEffect(() => {
    const onMove = (e: MouseEvent) => setMenuPos({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", onMove);
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  // While menu is open, force capture so items are clickable.
  useEffect(() => {
    if (menuOpen) void setOverlayClickThrough(false);
    else if (!hoveringRef.current) void setOverlayClickThrough(true);
  }, [menuOpen]);

  const lines = useMemo(() => SPEECH_LINES, []);

  return (
    <div className="fixed inset-0 bg-transparent">
      <SpriteStage
        className="absolute inset-0 h-full w-full"
        onSpriteHover={handleHover}
        onSpriteClick={handleClick}
      />
      {menuOpen && (
        <ActionBubble
          x={menuPos.x}
          y={menuPos.y}
          paused={settings.paused}
          hidden={settings.hidden}
          activeCharacterId={settings.activeCharacterId}
          characters={characters.map((c) => ({
            id: c.id,
            displayName: (c as { displayName?: string }).displayName ?? c.id,
          }))}
          onChangeCharacter={(id) => {
            // Mirror the renderer-side state and notify the main process so
            // tray "Change character" radio stays in sync.
            updateSettings({ activeCharacterId: id });
            const bridge = (window as unknown as { spritesidekick?: { invoke: (ch: string, payload?: unknown) => Promise<unknown> } }).spritesidekick;
            void bridge?.invoke("characters:setActive", id).catch(() => undefined);
            setMenuOpen(false);
          }}
          onClose={() => setMenuOpen(false)}
          onSay={() => {
            const line = lines[Math.floor(Math.random() * lines.length)];
            // Re-using the engine via a custom event keeps OverlayApp free
            // of a direct engine ref; SpriteStage owns the lifecycle.
            window.dispatchEvent(new CustomEvent("spritesidekick:say", { detail: line }));
            setMenuOpen(false);
          }}
          onPause={() => { updateSettings({ paused: !settings.paused }); setMenuOpen(false); }}
          onHide={() => { updateSettings({ hidden: true, paused: true }); setMenuOpen(false); }}
          onSettings={() => { void openSettingsWindow(); setMenuOpen(false); }}
          onPickNft={() => { void openSettingsWindow("nfts"); setMenuOpen(false); }}
        />
      )}
    </div>
  );
}

interface BubbleProps {
  x: number;
  y: number;
  paused: boolean;
  hidden: boolean;
  activeCharacterId?: string;
  characters: { id: string; displayName: string }[];
  onClose: () => void;
  onSay: () => void;
  onChangeCharacter: (id: string) => void;
  onPause: () => void;
  onHide: () => void;
  onSettings: () => void;
  onPickNft: () => void;
}

function ActionBubble({
  x, y, paused, activeCharacterId, characters,
  onClose, onSay, onChangeCharacter, onPause, onHide, onSettings, onPickNft,
}: BubbleProps) {
  const [showCharSubmenu, setShowCharSubmenu] = useState(false);
  // Clamp to viewport. Submenu makes the bubble taller, so size accordingly.
  const W = 240;
  const H = showCharSubmenu ? Math.min(380, 200 + characters.length * 32) : 280;
  const left = Math.min(Math.max(8, x + 12), window.innerWidth - W - 8);
  const top = Math.min(Math.max(8, y - H - 12), window.innerHeight - H - 8);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showCharSubmenu) setShowCharSubmenu(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, showCharSubmenu]);

  return (
    <div
      className="absolute z-50 rounded-xl border border-white/10 bg-zinc-900/95 p-2 text-sm text-white shadow-2xl backdrop-blur-md"
      style={{ left, top, width: W }}
      role="menu"
      aria-label="Sprite actions"
    >
      <div className="px-2 pb-2 pt-1 text-xs font-medium uppercase tracking-wide text-white/50">
        {showCharSubmenu ? "Change character" : "Sidekick"}
      </div>
      {showCharSubmenu ? (
        <div className="max-h-[300px] overflow-y-auto">
          {characters.length === 0 ? (
            <div className="px-2 py-3 text-xs text-white/60">No characters yet — pick an NFT or add one in settings.</div>
          ) : (
            characters.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => onChangeCharacter(c.id)}
                className={`flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-white/10 ${c.id === activeCharacterId ? "bg-white/5" : ""}`}
                role="menuitemradio"
                aria-checked={c.id === activeCharacterId}
              >
                <span className="text-base leading-none">{c.id === activeCharacterId ? "●" : "○"}</span>
                <span className="flex-1 truncate">{c.displayName}</span>
              </button>
            ))
          )}
          <div className="my-1 h-px bg-white/10" />
          <BubbleItem icon="←" label="Back" onClick={() => setShowCharSubmenu(false)} muted />
        </div>
      ) : (
        <>
          <BubbleItem icon="💬" label="Say something" onClick={onSay} />
          <BubbleItem icon="🎭" label="Change character…" onClick={() => setShowCharSubmenu(true)} />
          <BubbleItem icon={paused ? "▶️" : "⏸️"} label={paused ? "Resume walking" : "Pause walking"} onClick={onPause} />
          <BubbleItem icon="🙈" label="Hide overlay" onClick={onHide} />
          <div className="my-1 h-px bg-white/10" />
          <BubbleItem icon="🖼️" label="Open NFT picker…" onClick={onPickNft} />
          <BubbleItem icon="⚙️" label="Open settings…" onClick={onSettings} />
          <BubbleItem icon="✖" label="Dismiss" onClick={onClose} muted />
        </>
      )}
    </div>
  );
}

function BubbleItem({ icon, label, onClick, muted }: { icon: string; label: string; onClick: () => void; muted?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-white/10 ${muted ? "text-white/60" : ""}`}
      role="menuitem"
    >
      <span className="text-base leading-none">{icon}</span>
      <span className="flex-1">{label}</span>
    </button>
  );
}
