export type CharacterState = "walking" | "idle" | "hopping" | "paused" | "hidden";

export interface ControllerOptions {
  walkSpeed: number;
  speechFrequency: number;
  onStateChange?: (state: CharacterState) => void;
  onSpeak?: (line: string) => void;
}

export class CharacterController {
  state: CharacterState = "walking";
  private idleTimer = 0;
  private nextEventIn = 0;
  private speechTimer = 0;
  private nextSpeechIn = 0;

  constructor(private opts: ControllerOptions) {
    this.scheduleNextEvent();
    this.scheduleNextSpeech();
  }

  setState(next: CharacterState): void {
    if (this.state === next) return;
    this.state = next;
    this.opts.onStateChange?.(next);
  }

  pause(): void {
    this.setState("paused");
  }

  resume(): void {
    this.setState("walking");
  }

  hide(): void {
    this.setState("hidden");
  }

  show(): void {
    this.setState("walking");
  }

  /** Returns the velocity scalar (units/sec) for the current state. */
  velocity(): number {
    if (this.state === "walking") return this.opts.walkSpeed;
    if (this.state === "hopping") return this.opts.walkSpeed * 1.4;
    return 0;
  }

  tick(dtSeconds: number, lines: string[]): void {
    if (this.state === "paused" || this.state === "hidden") return;

    this.nextEventIn -= dtSeconds;
    if (this.nextEventIn <= 0) {
      this.advanceEvent();
      this.scheduleNextEvent();
    }

    if (this.state === "idle") {
      this.idleTimer -= dtSeconds;
      if (this.idleTimer <= 0) this.setState("walking");
    }

    if (this.opts.speechFrequency > 0 && lines.length > 0) {
      this.speechTimer += dtSeconds;
      if (this.speechTimer >= this.nextSpeechIn) {
        const line = lines[Math.floor(Math.random() * lines.length)];
        this.opts.onSpeak?.(line);
        this.speechTimer = 0;
        this.scheduleNextSpeech();
      }
    }
  }

  private advanceEvent(): void {
    const roll = Math.random();
    if (roll < 0.55) {
      this.setState("walking");
    } else if (roll < 0.85) {
      this.setState("idle");
      this.idleTimer = 0.8 + Math.random() * 1.5;
    } else {
      this.setState("hopping");
      // Hop is brief; scheduled back to walking by next event tick
      setTimeout(() => {
        if (this.state === "hopping") this.setState("walking");
      }, 600);
    }
  }

  private scheduleNextEvent(): void {
    this.nextEventIn = 2 + Math.random() * 5;
  }

  private scheduleNextSpeech(): void {
    // speechFrequency 0..1 → average 60s..6s between lines
    const f = Math.max(0.001, this.opts.speechFrequency);
    this.nextSpeechIn = (5 + Math.random() * 30) / f;
  }
}
