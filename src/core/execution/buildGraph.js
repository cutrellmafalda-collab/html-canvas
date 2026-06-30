import { addExecutionNode, createExecutionGraph, getPathToNode } from "./executionGraph.js";

export function buildGraphFromMutationLog(mutationLog, options = {}) {
  if (!Array.isArray(mutationLog)) {
    throw new Error("Mutation log must be an array.");
  }

  const graph = createExecutionGraph({
    rootId: options.rootId ?? "root",
    rootMutation: options.rootMutation ?? { type: "root" },
    timestamp: options.rootTimestamp ?? 0,
  });

  mutationLog.forEach((mutation, index) => {
    addExecutionNode(graph, mutation, {
      id: nodeIdForMutation(mutation, index),
      parents: [graph.currentStatePointer],
      timestamp: mutation?.timestamp ?? index + 1,
    });
  });

  verifyLinearOrder(graph, mutationLog.length);
  return graph;
}

export function mutationPathFromGraph(graph, nodeId = graph.currentStatePointer) {
  return getPathToNode(graph, nodeId)
    .slice(1)
    .map((id) => graph.nodes.get(id).mutation);
}

function nodeIdForMutation(mutation, index) {
  return mutation?.nodeId ?? mutation?.id ?? `mutation-${index + 1}`;
}

function verifyLinearOrder(graph, mutationCount) {
  const path = getPathToNode(graph, graph.currentStatePointer);
  if (path.length !== mutationCount + 1) {
    throw new Error("Execution graph lost linear mutation order.");
  }
}
