import { generateExecutionGraph, toExecutionGraph } from "../../ai/planner.js";
import { buildGraphFromMutationLog } from "../execution/buildGraph.js";
import { getPathToNode } from "../execution/executionGraph.js";
import { replayToNode } from "../execution/replay.js";
import { createRenderFingerprint, withRenderFingerprint } from "../../renderFingerprint.js";

export const ConvergedRuntime = {
  fromPrompt,
  fromMutationLog,
  fromExecutionGraph,
  replay,
  export: exportState,
  analyze,
};

export function fromPrompt(prompt, context = {}) {
  const plannerGraph = generateExecutionGraph(prompt, context);
  return createRuntime({
    source: "prompt",
    prompt,
    plannerGraph,
    executionGraph: toExecutionGraph(plannerGraph),
  });
}

export function fromMutationLog(log, options = {}) {
  return createRuntime({
    source: "mutationLog",
    mutationLog: cloneValue(log),
    executionGraph: buildGraphFromMutationLog(log, options),
  });
}

export function fromExecutionGraph(graph) {
  return createRuntime({
    source: "executionGraph",
    executionGraph: normalizeExecutionGraph(graph),
  });
}

export function replay(runtime, options = {}) {
  const executionGraph = runtime.executionGraph ?? normalizeExecutionGraph(runtime);
  const state = replayToNode(executionGraph, options.nodeId ?? executionGraph.currentStatePointer, {
    initialState: options.initialState ?? {},
    reducer: options.reducer,
  });

  return {
    ...runtime,
    executionGraph,
    state: normalizeDocumentState(state),
  };
}

export function exportState(runtimeOrState) {
  return withRenderFingerprint(documentFrom(runtimeOrState));
}

export function analyze(runtimeOrState) {
  const document = documentFrom(runtimeOrState);
  const graph = runtimeOrState?.executionGraph;
  const nodeCount = graph?.nodes?.size ?? 0;
  const executionDepth = graph ? Math.max(0, getPathToNode(graph, graph.currentStatePointer).length - 1) : 0;
  const patchCount = Array.isArray(document.fusionPatches) ? document.fusionPatches.length : 0;
  const htmlComplexity = htmlComplexityFor(document.html);
  const mutationCount = Math.max(0, nodeCount - 1);

  return {
    nodeCount,
    patchCount,
    htmlComplexity,
    mutationDensity: Number((mutationCount / Math.max(1, executionDepth)).toFixed(4)),
    renderFingerprint: createRenderFingerprint(document),
    executionDepth,
  };
}

function createRuntime({ source, prompt, mutationLog, plannerGraph, executionGraph, state = null }) {
  return {
    source,
    prompt,
    mutationLog,
    plannerGraph,
    executionGraph,
    state,
  };
}

function normalizeExecutionGraph(graph) {
  if (graph?.nodes instanceof Map) {
    return graph;
  }
  if (Array.isArray(graph?.nodes)) {
    return toExecutionGraph(graph);
  }
  throw new Error("ConvergedRuntime requires an execution graph.");
}

function documentFrom(runtimeOrState) {
  if (runtimeOrState?.executionGraph) {
    const runtime = runtimeOrState.state ? runtimeOrState : replay(runtimeOrState);
    return normalizeDocumentState(runtime.state);
  }
  return normalizeDocumentState(runtimeOrState ?? {});
}

function normalizeDocumentState(state = {}) {
  const cloned = cloneValue(state);
  return {
    ...cloned,
    background: cloned.background ?? {
      assetId: "background:none",
      kind: "none",
      name: "No background",
    },
    html: String(cloned.html ?? ""),
    css: String(cloned.css ?? ""),
    fusionPatches: Array.isArray(cloned.fusionPatches) ? cloned.fusionPatches : [],
    history: Array.isArray(cloned.history) ? cloned.history : [],
  };
}

function htmlComplexityFor(html = "") {
  const value = String(html);
  const tagCount = (value.match(/<[a-z][^/!?\s>]*/gi) ?? []).length;
  return {
    tagCount,
    characterCount: value.length,
    score: tagCount + Math.ceil(value.length / 120),
  };
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

export default ConvergedRuntime;
