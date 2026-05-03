import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
  Rectangle,
} from "pixi.js";
import { CharacterController, type CharacterState } from "./CharacterController";
import { bounceOffEdges, step, type PhysicsState } from "./Physics";
import { SPEECH_LINES } from "../shared/constants";
import type { CharacterSource } from "../shared/types";

export interface EngineOptions {
  hostElement: HTMLElement;
  character: CharacterSource;
  walkSpeed: number;
  scale: number;
  animationSpeed: number;
  speechFrequency: number;
  paused: boolean;
  hidden: boolean;
  onSpriteHover?: (over: boolean) => void;
  onSpriteClick?: () => void;
  /** Optional speech lines override (e.g., from settings). */
  speechLines?: string[];
}

interface FrameSet {
  textures: Texture[];
  fps: number;
}

const PLACEHOLDER_W = 48;
const PLACEHOLDER_H = 48;

/**
 * Cross-platform PixiJS sprite engine. Used by both the Electron renderer
 * and the in-browser preview. Keeps everything in one place so behavior is
 * identical between the desktop overlay and the Replit web preview.
 */
export class SpriteEngine {
  private app: Application | null = null;
  private container: Container | null = null;
  private spriteContainer: Container | null = null;
  private bubble: Container | null = null;
  private bubbleHideAt = 0;
  private controller: CharacterController;
  private physics: PhysicsState = {
    x: 200,
    y: 0,
    vx: 60,
    facing: 1,
    bounds: { left: 0, right: 800, bottom: 0 },
  };
  private frames: FrameSet | null = null;
  private frameIndex = 0;
  private frameAccum = 0;
  private currentSprite: Sprite | null = null;
  private bobPhase = 0;
  private hopPhase = 0;
  private destroyed = false;
  private resizeObserver: ResizeObserver | null = null;
  private boundPointerMove = (ev: PointerEvent) => this.onPointerMove(ev);
  private boundPointerDown = (ev: PointerEvent) => this.onPointerDown(ev);
  private boundResize = () => this.handleResize();
  private boundSay = (ev: Event) => {
    const ce = ev as CustomEvent<string>;
    if (typeof ce.detail === "string") this.showSpeechBubble(ce.detail);
  };
  // Triggered by OverlayApp when the Electron main process repositions the
  // overlay window after a display change. PixiJS's `resizeTo` rebinds to
  // the new host element size on the next tick, but we still need to
  // recompute the walk bounds so the sprite uses the new floor.
  private boundOverlayResize = () => this.handleResize();

  constructor(private opts: EngineOptions) {
    this.controller = new CharacterController({
      walkSpeed: opts.walkSpeed,
      speechFrequency: opts.speechFrequency,
      onSpeak: (line) => this.showSpeechBubble(line),
    });
    if (opts.paused) this.controller.pause();
    if (opts.hidden) this.controller.hide();
  }

  async init(): Promise<void> {
    const app = new Application();
    await app.init({
      backgroundAlpha: 0,
      resizeTo: this.opts.hostElement,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      autoDensity: true,
    });
    this.app = app;
    this.opts.hostElement.appendChild(app.canvas);
    app.canvas.style.background = "transparent";
    app.canvas.style.pointerEvents = "none";

    this.container = new Container();
    this.spriteContainer = new Container();
    this.container.addChild(this.spriteContainer);
    app.stage.addChild(this.container);

    await this.loadCharacter(this.opts.character);
    this.updateBounds();
    this.physics.x = (this.physics.bounds.left + this.physics.bounds.right) / 2;
    this.physics.y = this.physics.bounds.bottom;

    app.ticker.add((ticker) => this.update(ticker.deltaMS / 1000));

    window.addEventListener("pointermove", this.boundPointerMove);
    window.addEventListener("pointerdown", this.boundPointerDown);
    window.addEventListener("resize", this.boundResize);
    window.addEventListener("spritesidekick:say", this.boundSay as EventListener);
    window.addEventListener("spritesidekick:overlay-resize", this.boundOverlayResize);
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.opts.hostElement);
    }
  }

  destroy(): void {
    this.destroyed = true;
    window.removeEventListener("pointermove", this.boundPointerMove);
    window.removeEventListener("pointerdown", this.boundPointerDown);
    window.removeEventListener("resize", this.boundResize);
    window.removeEventListener("spritesidekick:say", this.boundSay as EventListener);
    window.removeEventListener("spritesidekick:overlay-resize", this.boundOverlayResize);
    this.resizeObserver?.disconnect();
    this.app?.destroy(true, { children: true });
    this.app = null;
  }

  setPaused(paused: boolean): void {
    if (paused) this.controller.pause();
    else this.controller.resume();
  }

  setHidden(hidden: boolean): void {
    if (this.spriteContainer) this.spriteContainer.visible = !hidden;
    if (hidden) this.controller.hide();
    else this.controller.show();
  }

  setWalkSpeed(speed: number): void {
    this.opts.walkSpeed = speed;
  }

  setScale(scale: number): void {
    this.opts.scale = scale;
    if (this.currentSprite) {
      this.currentSprite.scale.set(scale);
    }
  }

  setAnimationSpeed(speed: number): void {
    this.opts.animationSpeed = speed;
  }

  setSpeechFrequency(freq: number): void {
    this.opts.speechFrequency = freq;
  }

  resetPosition(): void {
    this.physics.x = (this.physics.bounds.left + this.physics.bounds.right) / 2;
    this.physics.y = this.physics.bounds.bottom;
  }

  say(line: string): void {
    this.showSpeechBubble(line);
  }

  async setCharacter(character: CharacterSource): Promise<void> {
    this.opts.character = character;
    if (this.currentSprite) {
      this.currentSprite.destroy();
      this.currentSprite = null;
    }
    await this.loadCharacter(character);
  }

  getState(): CharacterState {
    return this.controller.state;
  }

  private async loadCharacter(character: CharacterSource): Promise<void> {
    if (!this.spriteContainer) return;
    let frames: FrameSet | null = null;
    try {
      switch (character.animationMode) {
        case "spritesheet":
        case "strip":
          frames = await this.loadStripFrames(character);
          break;
        case "gif":
        case "static":
        case "placeholder":
        default:
          frames = await this.loadSingleFrame(character);
          break;
      }
    } catch (e) {
      console.warn("Failed to load character textures, using placeholder", e);
      frames = this.makePlaceholderFrames();
    }
    this.frames = frames ?? this.makePlaceholderFrames();
    this.frameIndex = 0;
    const sprite = new Sprite(this.frames.textures[0]);
    sprite.anchor.set(0.5, 1);
    sprite.scale.set(this.opts.scale);
    this.spriteContainer.addChild(sprite);
    this.currentSprite = sprite;
  }

  private async loadStripFrames(character: CharacterSource): Promise<FrameSet> {
    const path = character.spriteSheetPath ?? character.imagePath;
    if (!path) return this.makePlaceholderFrames();
    const tex = (await Assets.load(path)) as Texture;
    const fw = "frameWidth" in character && character.frameWidth ? character.frameWidth : tex.width;
    const fh = "frameHeight" in character && character.frameHeight ? character.frameHeight : tex.height;
    const fc = "frameCount" in character && character.frameCount ? character.frameCount : Math.max(1, Math.floor(tex.width / fw));
    const fps = "fps" in character && character.fps ? character.fps : 8;
    const textures: Texture[] = [];
    for (let i = 0; i < fc; i++) {
      const sub = new Texture({
        source: tex.source,
        frame: new Rectangle(i * fw, 0, fw, fh),
      });
      textures.push(sub);
    }
    return { textures, fps };
  }

  private async loadSingleFrame(character: CharacterSource): Promise<FrameSet> {
    const path = character.imagePath ?? character.spriteSheetPath;
    if (!path) return this.makePlaceholderFrames();
    const tex = (await Assets.load(path)) as Texture;
    return { textures: [tex], fps: 1 };
  }

  private makePlaceholderFrames(): FrameSet {
    const g = new Graphics()
      .roundRect(0, 0, PLACEHOLDER_W, PLACEHOLDER_H, 8)
      .fill({ color: 0x6366f1 })
      .roundRect(8, 12, 8, 10, 2)
      .fill({ color: 0xffffff })
      .roundRect(32, 12, 8, 10, 2)
      .fill({ color: 0xffffff })
      .roundRect(14, 30, 20, 4, 2)
      .fill({ color: 0xffffff });
    const tex = this.app!.renderer.generateTexture(g);
    g.destroy();
    return { textures: [tex], fps: 1 };
  }

  private update(dt: number): void {
    if (this.destroyed || !this.currentSprite || !this.frames) return;
    this.controller.tick(dt, this.opts.speechLines ?? SPEECH_LINES);
    this.physics.vx = this.controller.velocity() * this.physics.facing;
    let next = step(this.physics, dt);
    const half = (this.currentSprite.width || PLACEHOLDER_W) / 2;
    next = bounceOffEdges(next, half);
    this.physics = next;

    // Animate frames
    if (this.frames.textures.length > 1) {
      const fps = this.frames.fps * this.opts.animationSpeed;
      this.frameAccum += dt * fps;
      while (this.frameAccum >= 1) {
        this.frameAccum -= 1;
        this.frameIndex = (this.frameIndex + 1) % this.frames.textures.length;
        this.currentSprite.texture = this.frames.textures[this.frameIndex];
      }
    } else {
      // Static-image companion: subtle bob + fake walking already via physics.x
      this.bobPhase += dt * 4;
    }

    // Hopping vertical motion
    if (this.controller.state === "hopping") {
      this.hopPhase += dt * 6;
      const hop = Math.abs(Math.sin(this.hopPhase)) * 24;
      this.currentSprite.y = this.physics.y - hop;
    } else {
      this.currentSprite.y = this.physics.y - Math.sin(this.bobPhase) * 2;
    }
    this.currentSprite.x = this.physics.x;
    this.currentSprite.scale.x = this.opts.scale * this.physics.facing;
    this.currentSprite.scale.y = this.opts.scale;

    // Bubble auto-hide
    if (this.bubble && performance.now() > this.bubbleHideAt) {
      this.bubble.destroy();
      this.bubble = null;
    } else if (this.bubble && this.currentSprite) {
      this.bubble.x = this.currentSprite.x;
      this.bubble.y = this.currentSprite.y - this.currentSprite.height - 8;
    }
  }

  private updateBounds(): void {
    const w = this.opts.hostElement.clientWidth;
    const h = this.opts.hostElement.clientHeight;
    this.physics.bounds = { left: 32, right: w - 32, bottom: h - 12 };
  }

  private handleResize(): void {
    this.updateBounds();
    if (this.physics.x > this.physics.bounds.right) this.physics.x = this.physics.bounds.right;
    if (this.physics.x < this.physics.bounds.left) this.physics.x = this.physics.bounds.left;
    this.physics.y = this.physics.bounds.bottom;
  }

  private onPointerMove(ev: PointerEvent): void {
    if (!this.currentSprite || !this.app) return;
    const rect = this.app.canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const dx = x - this.currentSprite.x;
    const dy = y - this.currentSprite.y;
    const halfW = (this.currentSprite.width || PLACEHOLDER_W) / 2;
    const h = this.currentSprite.height || PLACEHOLDER_H;
    const over = Math.abs(dx) <= halfW && dy >= -h && dy <= 0;
    this.opts.onSpriteHover?.(over);
  }

  private onPointerDown(ev: PointerEvent): void {
    if (!this.currentSprite || !this.app) return;
    const rect = this.app.canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const dx = x - this.currentSprite.x;
    const dy = y - this.currentSprite.y;
    const halfW = (this.currentSprite.width || PLACEHOLDER_W) / 2;
    const h = this.currentSprite.height || PLACEHOLDER_H;
    const over = Math.abs(dx) <= halfW && dy >= -h && dy <= 0;
    if (over) this.opts.onSpriteClick?.();
  }

  private showSpeechBubble(line: string): void {
    if (!this.container || !this.app) return;
    if (this.bubble) {
      this.bubble.destroy();
      this.bubble = null;
    }
    const text = new Text({
      text: line,
      style: {
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 12,
        fill: 0x111827,
        wordWrap: true,
        wordWrapWidth: 180,
      },
    });
    const padX = 10;
    const padY = 6;
    const bg = new Graphics()
      .roundRect(-text.width / 2 - padX, -text.height - padY * 2, text.width + padX * 2, text.height + padY * 2, 8)
      .fill({ color: 0xffffff, alpha: 0.96 })
      .stroke({ color: 0x111827, width: 1, alpha: 0.15 });
    text.x = -text.width / 2;
    text.y = -text.height - padY;
    const c = new Container();
    c.addChild(bg);
    c.addChild(text);
    this.container.addChild(c);
    this.bubble = c;
    this.bubbleHideAt = performance.now() + 4000;
  }
}
