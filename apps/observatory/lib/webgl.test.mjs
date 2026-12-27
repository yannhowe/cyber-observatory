import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(specifier, context, nextResolve) {
      if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        !/\\.(ts|tsx|mjs|js|json)$/.test(specifier)
      ) {
        try {
          return await nextResolve(specifier + ".ts", context);
        } catch {
          return nextResolve(specifier, context);
        }
      }
      return nextResolve(specifier, context);
    }
  `)}`,
  pathToFileURL("./"),
);

const { canUseWebGL, probeWebGLContext, tryCreateWebGLRenderer } = await import("./webgl.ts");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

test("a missing WebGL context returns false and does not throw", () => {
  const canvas = {
    getContext() {
      return null;
    },
  };
  assert.equal(probeWebGLContext({ createCanvas: () => canvas }), false);
  assert.equal(canUseWebGL({ createCanvas: () => canvas }), false);
  assert.equal(
    canUseWebGL({
      createCanvas: () => canvas,
      createRenderer() {
        throw new Error("THREE.WebGLRenderer: A WebGL context could not be created.");
      },
    }),
    false,
  );
});

test("a thrown WebGLRenderer error is caught and reported as unavailable", () => {
  const canvas = {
    getContext() {
      return { getExtension: () => null };
    },
  };
  assert.equal(
    tryCreateWebGLRenderer(() => {
      throw new Error(
        "THREE.WebGLRenderer: A WebGL context could not be created. Reason: Could not create a WebGL context, VENDOR = 0xffff, DEVICE = 0xffff, GL_VENDOR = Disabled, GL_RENDERER = Disabled, Sandboxed = yes, ErrorMessage = BindToCurrentSequence failed",
      );
    }),
    null,
  );
  assert.equal(
    canUseWebGL({
      createCanvas: () => canvas,
      createRenderer() {
        throw new Error("THREE.WebGLRenderer: A WebGL context could not be created.");
      },
    }),
    false,
  );
});

test("a working WebGL context and renderer report available", () => {
  let disposed = false;
  const canvas = {
    getContext() {
      return {
        getExtension() {
          return { loseContext() {} };
        },
      };
    },
  };
  assert.equal(probeWebGLContext({ createCanvas: () => canvas }), true);
  assert.equal(
    canUseWebGL({
      createCanvas: () => canvas,
      createRenderer() {
        return {
          dispose() {
            disposed = true;
          },
        };
      },
    }),
    true,
  );
  assert.equal(disposed, true);
});

test("getContext throws are treated as a missing WebGL context", () => {
  const canvas = {
    getContext() {
      throw new Error("WebGL is disabled");
    },
  };
  assert.equal(probeWebGLContext({ createCanvas: () => canvas }), false);
});

test("the globe checks WebGL, wraps renderer creation, and keeps an ErrorBoundary fallback", () => {
  const globe = read("components/spatial/GlobeCanvas.tsx");
  const globeView = read("components/spatial/GlobeView.tsx");
  const app = read("components/shell/ObservatoryApp.tsx");
  const map = read("components/spatial/MapCanvas.tsx");
  const graph = read("components/graph/SigmaCanvas.tsx");
  assert.match(globe, /canUseWebGL/);
  assert.match(globe, /tryCreateWebGLRenderer/);
  assert.match(globe, /new WebGLRenderer/);
  assert.match(globe, /webglcontextlost/);
  assert.match(globe, /try \{/);
  assert.match(globeView, /GlobeErrorBoundary/);
  assert.match(globeView, /GlobeFallback/);
  assert.match(globeView, /canUseWebGL/);
  assert.match(app, /spatial: "map"/);
  assert.match(app, /3D Globe requires WebGL/);
  assert.match(app, /webgl-notice/);
  assert.match(map, /probeWebGLContext|canUseWebGL|SvgThreatMap/);
  assert.match(graph, /probeWebGLContext|canUseWebGL|GraphCanvas2D/);
});
