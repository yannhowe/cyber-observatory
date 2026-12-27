"use client";

import { Button } from "@/components/ui/button";

export function GlobeFallback({ onSwitchToMap }: { onSwitchToMap?: () => void }) {
  return (
    <div className="spatial-fallback spatial-webgl-fallback" role="status" data-webgl-fallback="globe">
      <p>3D Globe requires WebGL.</p>
      <p className="muted">This browser could not start a WebGL context. The 2D Map, Overview charts, Graph, and Directory stay available.</p>
      {onSwitchToMap ? (
        <Button type="button" size="sm" onClick={onSwitchToMap}>
          Switch to 2D Map
        </Button>
      ) : null}
    </div>
  );
}
