import { useEffect, useRef } from "react";
import { SpriteEngine } from "../sprites/SpriteEngine";
import { useAppState } from "../store/AppStateProvider";

interface Props {
  className?: string;
}

export function SpriteStage({ className }: Props) {
  const { settings, activeCharacter } = useAppState();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SpriteEngine | null>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    const engine = new SpriteEngine({
      hostElement: hostRef.current,
      character: activeCharacter,
      walkSpeed: settings.walkSpeed,
      scale: settings.scale,
      animationSpeed: settings.animationSpeed,
      speechFrequency: settings.speechFrequency,
      paused: settings.paused,
      hidden: settings.hidden,
    });
    engineRef.current = engine;
    void engine.init();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // intentionally only mount once; use the effects below for live updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { engineRef.current?.setPaused(settings.paused); }, [settings.paused]);
  useEffect(() => { engineRef.current?.setHidden(settings.hidden); }, [settings.hidden]);
  useEffect(() => { engineRef.current?.setWalkSpeed(settings.walkSpeed); }, [settings.walkSpeed]);
  useEffect(() => { engineRef.current?.setScale(settings.scale); }, [settings.scale]);
  useEffect(() => { engineRef.current?.setAnimationSpeed(settings.animationSpeed); }, [settings.animationSpeed]);
  useEffect(() => { engineRef.current?.setSpeechFrequency(settings.speechFrequency); }, [settings.speechFrequency]);
  useEffect(() => { void engineRef.current?.setCharacter(activeCharacter); }, [activeCharacter]);

  return <div ref={hostRef} className={className} data-testid="sprite-stage" />;
}
