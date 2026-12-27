export type WebGLContextLike = {
  getExtension?: (name: string) => { loseContext?: () => void } | null;
};

export type CanvasLike = {
  getContext: (type: string, attrs?: unknown) => unknown;
};

export type WebGLProbeHost = {
  createCanvas?: () => CanvasLike | null;
  createRenderer?: (canvas: CanvasLike) => { dispose?: () => void } | void;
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

/** Create a WebGL renderer inside try/catch. A thrown constructor never escapes. */
export function tryCreateWebGLRenderer<T>(create: () => T): T | null {
  try {
    return create();
  } catch {
    return null;
  }
}

/**
 * Confirm WebGL is usable before mounting the 3D globe.
 * Checks for a drawing context, then tries THREE.WebGLRenderer when a factory is supplied.
 */
export function canUseWebGL(host: WebGLProbeHost = {}): boolean {
  if (!probeWebGLContext(host)) return false;
  if (!host.createRenderer) return true;
  try {
    const canvas = (host.createCanvas ?? defaultCreateCanvas)();
    if (!canvas) return false;
    const renderer = tryCreateWebGLRenderer(() => host.createRenderer?.(canvas));
    if (!renderer) return false;
    try {
      renderer.dispose?.();
    } catch {
      // Dispose is best-effort after a successful probe.
    }
    return true;
  } catch {
    return false;
  }
}
