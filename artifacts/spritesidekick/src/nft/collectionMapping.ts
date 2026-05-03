import { spriteMappingsSchema } from "../shared/validators";
import type { SpriteMappingsFile } from "../shared/types";

export const DEMO_MAPPINGS: SpriteMappingsFile = {
  collectionRules: [
    {
      chain: "ethereum",
      contract: "0x0000000000000000000000000000000000000Cat",
      name: "Demo Cats",
      rules: [
        { match: { trait_type: "Species", value: "Cat" }, spritePack: "cat-default" },
        { match: { trait_type: "Class", value: "Wizard" }, spritePack: "wizard-default" },
      ],
    },
  ],
  manualOverrides: [],
};

export function parseSpriteMappings(input: unknown): SpriteMappingsFile {
  const result = spriteMappingsSchema.safeParse(input);
  if (result.success) return result.data;
  return { collectionRules: [], manualOverrides: [] };
}

export function exportSpriteMappingsJson(file: SpriteMappingsFile): string {
  return JSON.stringify(file, null, 2);
}
