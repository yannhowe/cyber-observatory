import test from "node:test";
import assert from "node:assert/strict";
import {
  FOCUSED_NODE_LIMIT,
  TOP100_NODE_LIMIT,
  sliceGraphByScope,
} from "./graph-scope.ts";

function node(id, type, occurredAt = "") {
  return { id, type, label: id, meta: occurredAt ? { occurredAt } : {} };
}

function edge(source, target) {
  return { source, target, type: "link", weight: 1 };
}

function sampleGraph() {
  const nodes = [
    node("market:SG", "market"),
    node("market:AU", "market"),
    node("sector:healthcare", "sector"),
    node("actor:UNC3886", "actor"),
  ];
  const edges = [];
  for (let index = 0; index < 80; index += 1) {
    const id = `incident:${index}`;
    nodes.push(node(id, "incident", `2026-01-${String((index % 28) + 1).padStart(2, "0")}`));
    edges.push(edge(id, index % 2 === 0 ? "market:SG" : "market:AU"));
    edges.push(edge(id, "sector:healthcare"));
    if (index < 6) edges.push(edge(id, "actor:UNC3886"));
  }
  for (let index = 80; index < 140; index += 1) {
    const id = `incident:${index}`;
    nodes.push(node(id, "incident", "2024-02-01"));
    edges.push(edge(id, "market:SG"));
  }
  return { nodes, edges };
}

test("focused graph scope keeps a readable default slice", () => {
  const graph = sampleGraph();
  const focused = sliceGraphByScope(graph, "focused");
  assert.ok(focused.nodes.length <= FOCUSED_NODE_LIMIT);
  assert.ok(focused.nodes.length < graph.nodes.length);
  assert.ok(focused.edges.length > 0);
  assert.ok(focused.nodes.some((item) => item.type === "market" || item.type === "sector" || item.type === "actor"));
  assert.equal(
    focused.edges.every((item) => focused.nodes.some((node) => node.id === item.source) && focused.nodes.some((node) => node.id === item.target)),
    true,
  );
});

test("focused scope prefers multi-category hubs over isolated dots", () => {
  const graph = sampleGraph();
  graph.nodes.push(node("organisation:hub", "organisation"));
  graph.nodes.push(node("control:network", "controlCategory"));
  graph.nodes.push(node("sector:lonely", "sector"));
  graph.edges.push(edge("organisation:hub", "sector:healthcare"));
  graph.edges.push(edge("organisation:hub", "market:SG"));
  graph.edges.push(edge("event:breach", "control:network"));
  graph.nodes.push(node("event:breach", "eventType"));
  const focused = sliceGraphByScope(graph, "focused");
  assert.ok(focused.nodes.some((item) => item.id === "organisation:hub"));
  assert.ok(focused.nodes.some((item) => item.id === "control:network"));
  assert.ok(focused.nodes.some((item) => item.id === "market:SG" || item.id === "sector:healthcare"));
  assert.equal(focused.nodes.some((item) => item.id === "sector:lonely"), false);
  assert.ok(focused.edges.length > 0);
  const degree = new Map(focused.nodes.map((item) => [item.id, 0]));
  for (const item of focused.edges) {
    degree.set(item.source, (degree.get(item.source) ?? 0) + 1);
    degree.set(item.target, (degree.get(item.target) ?? 0) + 1);
  }
  assert.equal(
    focused.nodes.every((item) => (degree.get(item.id) ?? 0) > 0),
    true,
  );
});

test("focused scope still keeps recent incident spokes when category hubs are linked", () => {
  const graph = sampleGraph();
  graph.edges.push(edge("market:SG", "sector:healthcare"));
  graph.edges[graph.edges.length - 1].weight = 12;
  graph.edges.push(edge("market:AU", "sector:healthcare"));
  graph.edges[graph.edges.length - 1].weight = 8;
  const focused = sliceGraphByScope(graph, "focused");
  assert.ok(focused.nodes.some((item) => item.type === "incident"));
  assert.ok(focused.nodes.some((item) => item.type === "market" || item.type === "sector"));
});

test("top 100 expands beyond focused and all keeps every node", () => {
  const graph = sampleGraph();
  const focused = sliceGraphByScope(graph, "focused");
  const top100 = sliceGraphByScope(graph, "top100");
  const all = sliceGraphByScope(graph, "all");
  assert.ok(top100.nodes.length <= TOP100_NODE_LIMIT);
  assert.ok(top100.nodes.length >= focused.nodes.length);
  assert.equal(all.nodes.length, graph.nodes.length);
  assert.equal(all.edges.length, graph.edges.length);
});
