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

const { probeWebGLContext } = await import("./webgl.ts");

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
});

test("a working WebGL context reports available", () => {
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
});

test("getContext throws are treated as a missing WebGL context", () => {
  const canvas = {
    getContext() {
      throw new Error("WebGL is disabled");
    },
  };
  assert.equal(probeWebGLContext({ createCanvas: () => canvas }), false);
});

test("the map and graph keep SVG and canvas fallbacks when WebGL is unavailable", () => {
  const app = read("components/shell/ObservatoryApp.tsx");
  const map = read("components/spatial/MapCanvas.tsx");
  const graph = read("components/graph/SigmaCanvas.tsx");
  const webgl = read("lib/webgl.ts");
  assert.doesNotMatch(app, /3D Globe requires WebGL|webgl-notice|GlobeView/);
  assert.match(map, /probeWebGLContext/);
  assert.match(map, /SvgThreatMap/);
  assert.match(graph, /probeWebGLContext/);
  assert.match(graph, /GraphCanvas2D/);
  assert.doesNotMatch(webgl, /THREE|WebGLRenderer|canUseWebGL|3D globe/);
});
