import type { AiSpriteProvider, AiSpriteGenerationResult } from "../shared/types";

export interface AiSpriteGeneratorConfig {
  provider: AiSpriteProvider;
  apiKey?: string;
  model?: string;
}

export interface AiSpriteGenerator {
  readonly name: AiSpriteProvider;
  isAvailable(): boolean;
  generate(input: { imageUrl: string }): Promise<AiSpriteGenerationResult | null>;
}

const NOOP_GENERATOR: AiSpriteGenerator = {
  name: "none",
  isAvailable: () => false,
  async generate() {
    return null;
  },
};

/**
 * Replicate.com provider. Submits a prediction against an image-to-spritesheet
 * model and polls until completion. The model output is expected to be a URL
 * (or array of URLs) to a sprite sheet image.
 *
 * Default model is configurable; the user supplies the model slug
 * (e.g. "fofr/sdxl-sprite-sheet:<version>") in settings.
 */
class ReplicateProvider implements AiSpriteGenerator {
  readonly name: AiSpriteProvider = "replicate";
  private readonly endpoint = "https://api.replicate.com/v1/predictions";
  private readonly maxPollMs = 60_000;
  private readonly pollIntervalMs = 1_500;

  constructor(private readonly cfg: AiSpriteGeneratorConfig) {}

  isAvailable(): boolean {
    return Boolean(this.cfg.apiKey && this.cfg.model);
  }

  async generate({ imageUrl }: { imageUrl: string }): Promise<AiSpriteGenerationResult | null> {
    if (!this.isAvailable()) return null;
    const versionMatch = /:(.+)$/.exec(this.cfg.model ?? "");
    if (!versionMatch) return null;
    const version = versionMatch[1];

    const start = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        Authorization: `Token ${this.cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        version,
        input: {
          image: imageUrl,
          prompt: "8-direction walking sprite sheet, pixel art, transparent background",
        },
      }),
    });
    if (!start.ok) return null;
    const startJson = (await start.json()) as { urls?: { get?: string }; status?: string };
    const pollUrl = startJson.urls?.get;
    if (!pollUrl) return null;

    const begin = Date.now();
    while (Date.now() - begin < this.maxPollMs) {
      await new Promise((r) => setTimeout(r, this.pollIntervalMs));
      const res = await fetch(pollUrl, {
        headers: { Authorization: `Token ${this.cfg.apiKey}` },
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { status: string; output?: unknown };
      if (body.status === "succeeded") {
        const sheet = extractFirstUrl(body.output);
        if (!sheet) return null;
        return { spriteSheetUrl: sheet };
      }
      if (body.status === "failed" || body.status === "canceled") return null;
    }
    return null;
  }
}

/**
 * fal.ai provider. Submits a synchronous request to a fal.ai endpoint and
 * expects a JSON response with image URLs. The user supplies the model slug
 * (e.g. "fal-ai/sprite-sheet-generator") in settings.
 */
class FalProvider implements AiSpriteGenerator {
  readonly name: AiSpriteProvider = "fal";

  constructor(private readonly cfg: AiSpriteGeneratorConfig) {}

  isAvailable(): boolean {
    return Boolean(this.cfg.apiKey && this.cfg.model);
  }

  async generate({ imageUrl }: { imageUrl: string }): Promise<AiSpriteGenerationResult | null> {
    if (!this.isAvailable()) return null;
    const url = `https://fal.run/${this.cfg.model}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Key ${this.cfg.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        image_url: imageUrl,
        prompt: "8-direction walking sprite sheet, pixel art, transparent background",
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as unknown;
    const sheet = extractFirstUrl(body);
    if (!sheet) return null;
    return { spriteSheetUrl: sheet };
  }
}

/**
 * OpenAI image-edits provider. Uses the gpt-image-1 / dall-e edit endpoint
 * to produce a sprite sheet from a static image. Returns base64 image data
 * which the caller should write to the asset cache.
 */
class OpenAIProvider implements AiSpriteGenerator {
  readonly name: AiSpriteProvider = "openai";
  private readonly endpoint = "https://api.openai.com/v1/images/edits";

  constructor(private readonly cfg: AiSpriteGeneratorConfig) {}

  isAvailable(): boolean {
    return Boolean(this.cfg.apiKey);
  }

  async generate({ imageUrl }: { imageUrl: string }): Promise<AiSpriteGenerationResult | null> {
    if (!this.isAvailable()) return null;
    // Fetch the source image, then post as multipart/form-data to OpenAI edits.
    const src = await fetch(imageUrl);
    if (!src.ok) return null;
    const srcBuf = new Uint8Array(await src.arrayBuffer());
    const blob = new Blob([srcBuf], { type: src.headers.get("content-type") ?? "image/png" });
    const form = new FormData();
    form.append("image", blob, "source.png");
    form.append("model", this.cfg.model || "gpt-image-1");
    form.append(
      "prompt",
      "Convert this character into a 4-frame side-walking sprite sheet, pixel art, transparent background, frames laid out horizontally.",
    );
    form.append("size", "1024x256");

    const res = await fetch(this.endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.cfg.apiKey}` },
      body: form,
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { data?: { url?: string; b64_json?: string }[] };
    const first = body.data?.[0];
    if (first?.url) return { spriteSheetUrl: first.url };
    if (first?.b64_json) {
      return { spriteSheetUrl: `data:image/png;base64,${first.b64_json}` };
    }
    return null;
  }
}

function extractFirstUrl(value: unknown): string | null {
  if (typeof value === "string") return value.startsWith("http") ? value : null;
  if (Array.isArray(value)) {
    for (const v of value) {
      const u = extractFirstUrl(v);
      if (u) return u;
    }
    return null;
  }
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const k of ["sprite_sheet", "spritesheet", "sheet", "image", "url", "output"]) {
      const u = extractFirstUrl(obj[k]);
      if (u) return u;
    }
  }
  return null;
}

export function createAiSpriteGenerator(cfg: AiSpriteGeneratorConfig): AiSpriteGenerator {
  switch (cfg.provider) {
    case "replicate":
      return new ReplicateProvider(cfg);
    case "fal":
      return new FalProvider(cfg);
    case "openai":
      return new OpenAIProvider(cfg);
    case "none":
    default:
      return NOOP_GENERATOR;
  }
}
