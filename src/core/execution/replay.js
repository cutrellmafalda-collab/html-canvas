import { getExecutionNode, getPathBetween, getPathToNode } from "./executionGraph.js";

export function replayToNode(graph, nodeId = graph.currentStatePointer, options = {}) {
  const path = getPathToNode(graph, nodeId).slice(1);
  return replayNodePath(graph, path, options.initialState ?? {}, options.reducer);
}

export function replayPartial(graph, { fromNodeId = graph.rootId, toNodeId = graph.currentStatePointer, initialState = {}, reducer } = {}) {
  const { replayPath } = getPathBetween(graph, fromNodeId, toNodeId);
  return replayNodePath(graph, replayPath, initialState, reducer);
}

export function replayBranch(graph, leafNodeId, options = {}) {
  return replayToNode(graph, leafNodeId, options);
}

export function replayNodePath(graph, nodeIds, initialState = {}, reducer = applyMutation) {
  return nodeIds.reduce((state, nodeId) => {
    const node = getExecutionNode(graph, nodeId);
    return reducer(state, node.mutation, node);
  }, cloneValue(initialState));
}

export function applyMutation(state, mutation = {}) {
  if (mutation.type === "replaceState") {
    return cloneValue(mutation.state ?? mutation.value ?? {});
  }

  const next = cloneValue(state);
  if (mutation.type === "background_change") {
    next.background = {
      ...(isObject(next.background) ? next.background : {}),
      ...cloneValue(mutation.payload ?? {}),
    };
    return next;
  }
  if (mutation.type === "html_edit") {
    next.html = applyHtmlEdit(String(next.html ?? ""), mutation.payload ?? {});
    return next;
  }
  if (mutation.type === "patch_create") {
    const current = Array.isArray(next.fusionPatches) ? next.fusionPatches : [];
    next.fusionPatches = [...current, cloneValue(mutation.payload ?? {})];
    return next;
  }
  if (mutation.type === "set") {
    setPath(next, mutation.path, cloneValue(mutation.value));
    return next;
  }
  if (mutation.type === "merge") {
    const current = getPath(next, mutation.path);
    setPath(next, mutation.path, { ...(isObject(current) ? current : {}), ...(mutation.value ?? {}) });
    return next;
  }
  if (mutation.type === "append") {
    const current = getPath(next, mutation.path);
    const list = Array.isArray(current) ? current : [];
    setPath(next, mutation.path, [...list, cloneValue(mutation.value)]);
    return next;
  }
  if (mutation.type === "delete") {
    deletePath(next, mutation.path);
    return next;
  }

  return next;
}

function getPath(target, path) {
  const parts = pathParts(path);
  return parts.reduce((value, part) => (value == null ? undefined : value[part]), target);
}

function setPath(target, path, value) {
  const parts = pathParts(path);
  if (parts.length === 0) return;

  let cursor = target;
  parts.slice(0, -1).forEach((part) => {
    if (!isObject(cursor[part]) && !Array.isArray(cursor[part])) {
      cursor[part] = {};
    }
    cursor = cursor[part];
  });
  cursor[parts.at(-1)] = value;
}

function deletePath(target, path) {
  const parts = pathParts(path);
  if (parts.length === 0) return;

  const parent = parts.slice(0, -1).reduce((value, part) => (value == null ? undefined : value[part]), target);
  if (parent && Object.hasOwn(parent, parts.at(-1))) {
    delete parent[parts.at(-1)];
  }
}

function applyHtmlEdit(html, payload) {
  if (payload.operation === "append_node") {
    return [html.trim(), payload.html].filter(Boolean).join("\n");
  }
  if (payload.operation === "replace") {
    return String(payload.html ?? html);
  }
  return html;
}

function pathParts(path) {
  if (Array.isArray(path)) return path;
  if (typeof path === "string" && path.length > 0) return path.split(".");
  return [];
}

function isObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
