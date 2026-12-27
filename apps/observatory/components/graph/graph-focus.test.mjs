import test from "node:test";
import assert from "node:assert/strict";
import { egoNetwork, mergeGraphs, neighborhoodIds } from "./graphModel.ts";

function node(id, type = "incident") {
  return { id, type, label: id, meta: {} };
}

function edge(source, target) {
  return { source, target, type: "link", weight: 1 };
}

function sampleGraph() {
  return {
    nodes: [
      node("market:JP", "market"),
      node("organisation:bandai", "organisation"),
      node("incident:one"),
      node("market:SG", "market"),
      node("incident:two"),
    ],
    edges: [
      edge("market:JP", "organisation:bandai"),
      edge("organisation:bandai", "incident:one"),
      edge("market:SG", "incident:two"),
    ],
  };
}

test("neighborhood keeps the focused node and its direct links", () => {
  const graph = sampleGraph();
  const keep = neighborhoodIds(graph, "organisation:bandai");
  assert.deepEqual([...keep].sort(), ["incident:one", "market:JP", "organisation:bandai"]);
  assert.equal(keep.has("market:SG"), false);
  assert.equal(keep.has("incident:two"), false);
});

test("merged relationship view keeps unrelated nodes so they can dim", () => {
  const graph = sampleGraph();
  const focusedSlice = {
    nodes: graph.nodes.filter((item) => item.id !== "incident:one"),
    edges: graph.edges.filter((item) => item.source !== "incident:one" && item.target !== "incident:one"),
  };
  const merged = mergeGraphs(focusedSlice, egoNetwork(graph, "organisation:bandai", 1));
  assert.ok(merged.nodes.some((item) => item.id === "incident:one"));
  assert.ok(merged.nodes.some((item) => item.id === "market:SG"));
  assert.ok(merged.edges.some((item) => item.source === "market:SG" || item.target === "market:SG"));
});
