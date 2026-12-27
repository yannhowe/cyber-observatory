export type WebGLContextLike = {
  getExtension?: (name: string) => { loseContext?: () => void } | null;
};

export type CanvasLike = {
  getContext: (type: string, attrs?: unknown) => unknown;
};

export type WebGLProbeHost = {
  createCanvas?: () => CanvasLike | null;
};

const CONTEXT_OPTIONS = { failIfMajorPerformanceCaveat: false, antialias: false };

function defaultCreateCanvas(): CanvasLike | null {
  if (typeof document === "undefined") return null;
  try {
    return document.createElement("canvas");
  } catch {
    return null;
  }
}

/** Probe a WebGL drawing context without throwing. Missing, disabled, or failed contexts return false. */
export function probeWebGLContext(host: WebGLProbeHost = {}): boolean {
  try {
    const canvas = (host.createCanvas ?? defaultCreateCanvas)();
    if (!canvas || typeof canvas.getContext !== "function") return false;
    const context = (canvas.getContext("webgl2", CONTEXT_OPTIONS) ||
      canvas.getContext("webgl", CONTEXT_OPTIONS) ||
      canvas.getContext("experimental-webgl", CONTEXT_OPTIONS)) as WebGLContextLike | null;
    if (!context) return false;
    try {
      context.getExtension?.("WEBGL_lose_context")?.loseContext?.();
    } catch {
      // Losing the probe context is optional. A missing extension is not a failure.
    }
    return true;
  } catch {
    return false;
  }
}
