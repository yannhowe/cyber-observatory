import { withBasePath } from "./base-path";
import type { ObservatoryData } from "./types";

async function readJson<T>(path: string): Promise<T> {
  const response = await fetch(withBasePath(path));
  if (!response.ok) {
    throw new Error(`Could not load ${path} (${response.status}). Reload to try again.`);
  }
  return response.json() as Promise<T>;
}

export async function loadObservatoryData(): Promise<ObservatoryData> {
  const [incidents, markets, graph, timeline, sources, meta] = await Promise.all([
    readJson<ObservatoryData["incidents"]>("/data/incidents.json"),
    readJson<ObservatoryData["markets"]>("/data/markets.json"),
    readJson<ObservatoryData["graph"]>("/data/graph.json"),
    readJson<ObservatoryData["timeline"]>("/data/timeline.json"),
    readJson<ObservatoryData["sources"]>("/data/sources.json"),
    readJson<ObservatoryData["meta"]>("/data/meta.json"),
  ]);
  return { incidents, markets, graph, timeline, sources, meta };
}
