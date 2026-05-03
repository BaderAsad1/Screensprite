import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAppState } from "../../store/AppStateProvider";

export function AppearanceTab() {
  const { settings, updateSettings } = useAppState();
  return (
    <Card>
      <CardHeader><CardTitle>Appearance & Motion</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label>Scale ({settings.scale.toFixed(2)}×)</Label>
          <Slider value={[settings.scale]} min={0.25} max={4} step={0.05}
            onValueChange={(v) => updateSettings({ scale: v[0] })} />
        </div>
        <div>
          <Label>Walk speed ({settings.walkSpeed} px/s)</Label>
          <Slider value={[settings.walkSpeed]} min={10} max={300} step={1}
            onValueChange={(v) => updateSettings({ walkSpeed: v[0] })} />
        </div>
        <div>
          <Label>Animation speed ({settings.animationSpeed.toFixed(2)}×)</Label>
          <Slider value={[settings.animationSpeed]} min={0.1} max={4} step={0.05}
            onValueChange={(v) => updateSettings({ animationSpeed: v[0] })} />
        </div>
        <div>
          <Label>Speech frequency ({Math.round(settings.speechFrequency * 100)}%)</Label>
          <Slider value={[settings.speechFrequency]} min={0} max={1} step={0.01}
            onValueChange={(v) => updateSettings({ speechFrequency: v[0] })} />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="paused">Paused</Label>
          <Switch id="paused" checked={settings.paused} onCheckedChange={(v) => updateSettings({ paused: v })} />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="hidden">Hidden</Label>
          <Switch id="hidden" checked={settings.hidden} onCheckedChange={(v) => updateSettings({ hidden: v })} />
        </div>
      </CardContent>
    </Card>
  );
}
