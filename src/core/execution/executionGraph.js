export function createExecutionGraph({ rootId = "root", rootMutation = { type: "root" }, timestamp = 0 } = {}) {
  const root = createExecutionNode({
    id: rootId,
    mutation: rootMutation,
    parents: [],
    timestamp,
  });

  return {
    nodes: new Map([[root.id, root]]),
    rootId: root.id,
    currentStatePointer: root.id,
  };
}

export function createExecutionNode({ id, mutation, parents = [], timestamp = Date.now() }) {
  if (!id) {
    throw new Error("Execution node id is required.");
  }

  return {
    id,
    mutation: cloneValue(mutation ?? { type: "unknown" }),
    parents: [...parents],
    children: [],
    timestamp,
  };
}

export function addExecutionNode(graph, mutation, options = {}) {
  assertGraph(graph);
  const parentIds = options.parents ?? options.parentIds ?? [graph.currentStatePointer];
  const id = options.id ?? mutation?.nodeId ?? mutation?.id;
  const node = createExecutionNode({
    id,
    mutation,
    parents: parentIds,
    timestamp: options.timestamp ?? mutation?.timestamp ?? Date.now(),
  });

  if (graph.nodes.has(node.id)) {
    throw new Error(`Execution node already exists: ${node.id}`);
  }

  for (const parentId of node.parents) {
    const parent = graph.nodes.get(parentId);
    if (!parent) {
      throw new Error(`Missing parent node: ${parentId}`);
    }
    parent.children.push(node.id);
  }

  graph.nodes.set(node.id, node);
  graph.currentStatePointer = node.id;
  return node;
}

export function getExecutionNode(graph, nodeId) {
  assertGraph(graph);
  const node = graph.nodes.get(nodeId);
  if (!node) {
    throw new Error(`Unknown execution node: ${nodeId}`);
  }
  return node;
}

export function getPathToNode(graph, nodeId) {
  assertGraph(graph);
  const path = [];
  const visited = new Set();
  let cursor = getExecutionNode(graph, nodeId);

  while (cursor) {
    if (visited.has(cursor.id)) {
      throw new Error(`Execution graph cycle detected at ${cursor.id}`);
    }
    visited.add(cursor.id);
    path.unshift(cursor.id);

    if (cursor.id === graph.rootId) break;
    const parentId = cursor.parents[0];
    if (!parentId) {
      throw new Error(`Node ${cursor.id} is disconnected from root.`);
    }
    cursor = getExecutionNode(graph, parentId);
  }

  if (path[0] !== graph.rootId) {
    throw new Error(`Node ${nodeId} is not connected to root ${graph.rootId}.`);
  }

  return path;
}

export function getPathBetween(graph, fromNodeId, toNodeId) {
  const fromPath = getPathToNode(graph, fromNodeId);
  const toPath = getPathToNode(graph, toNodeId);
  const fromIndex = toPath.indexOf(fromNodeId);

  if (fromIndex === -1) {
    throw new Error(`Node ${fromNodeId} is not an ancestor of ${toNodeId}.`);
  }

  return {
    ancestorPath: fromPath,
    replayPath: toPath.slice(fromIndex + 1),
  };
}

export function leafNodeIds(graph) {
  assertGraph(graph);
  return [...graph.nodes.values()].filter((node) => node.children.length === 0).map((node) => node.id);
}

export function assertGraph(graph) {
  if (!graph || !(graph.nodes instanceof Map) || !graph.rootId || !graph.currentStatePointer) {
    throw new Error("Invalid execution graph.");
  }
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
