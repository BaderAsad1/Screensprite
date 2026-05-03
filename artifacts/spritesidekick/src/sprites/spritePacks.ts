import type { AnimationMode } from "../shared/types";

export interface SpritePack {
  id: string;
  displayName: string;
  animationMode: AnimationMode;
  spriteSheetPath: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
  fps?: number;
}

const PACKS: SpritePack[] = [
  {
    id: "default",
    displayName: "Default Sidekick",
    animationMode: "placeholder",
    spriteSheetPath: "",
  },
  {
    id: "cat-default",
    displayName: "Cat (Default)",
    animationMode: "placeholder",
    spriteSheetPath: "",
  },
  {
    id: "wizard-default",
    displayName: "Wizard (Default)",
    animationMode: "placeholder",
    spriteSheetPath: "",
  },
];

export function listSpritePacks(): SpritePack[] {
  return PACKS;
}
