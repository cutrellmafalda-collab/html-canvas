import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { analyzeExecutionGraph } from "../../src/ai/compositorAPI.js";
import { addExecutionNode } from "../../src/core/execution/executionGraph.js";
import { buildGraphFromMutationLog } from "../../src/core/execution/buildGraph.js";
import { replayBranch, replayPartial, replayToNode } from "../../src/core/execution/replay.js";

export function registerExecutionGraphTests(test, assert) {
  test("execution graph", () => {
    const mutationLog = createMutationLog();
    const graph = buildGraphFromMutationLog(mutationLog);

    assert(graph.nodes.size === mutationLog.length + 1, "linear log must create one root plus one node per mutation");
    assert(graph.rootId === "root", "graph root id mismatch");
    assert(graph.currentStatePointer === "m3", "current pointer must end at final linear mutation");
    assert(graph.nodes.get("m1").parents[0] === "root", "first mutation must point to root");
    assert(graph.nodes.get("m2").parents[0] === "m1", "second mutation must point to first mutation");
    assert(graph.nodes.get("m3").parents[0] === "m2", "third mutation must point to second mutation");

    const replayed = replayToNode(graph, "m3");
    assert(replayed.html === "<h1>Recruiting</h1>", "replay must rebuild HTML state");
    assert(replayed.layout.width === 720 && replayed.layout.height === 1280, "replay must rebuild layout state");
    assert(replayed.fusionPatches.length === 1, "replay must rebuild patch state");

    addExecutionNode(
      graph,
      {
        id: "m4",
        type: "set",
        path: "html",
        value: "<h1>Branch Variant</h1>",
        timestamp: 4,
      },
      { parents: ["m1"], timestamp: 4 },
    );

    const branchState = replayBranch(graph, "m4");
    assert(branchState.html === "<h1>Branch Variant</h1>", "branch replay must apply branch mutation");
    assert(!Object.hasOwn(branchState, "layout"), "branch replay must not include sibling branch mutations");

    const partialState = replayPartial(graph, {
      fromNodeId: "m1",
      toNodeId: "m4",
      initialState: { html: "<h1>Recruiting</h1>" },
    });
    assert(partialState.html === "<h1>Branch Variant</h1>", "partial replay must run from selected ancestor");

    const ordered = replayToNode(graph, "m3", {
      initialState: { ids: [] },
      reducer: (state, mutation) => ({ ids: [...state.ids, mutation.id] }),
    });
    assert(JSON.stringify(ordered.ids) === JSON.stringify(["m1", "m2", "m3"]), "mutation order must be stable");

    for (const mutation of mutationLog) {
      assert(graph.nodes.has(mutation.id), `graph lost mutation ${mutation.id}`);
      assert(graph.nodes.get(mutation.id).mutation.type === mutation.type, `graph changed mutation ${mutation.id}`);
    }

    const analysis = analyzeExecutionGraph(graph);
    assert(analysis.branchPoints.some((point) => point.nodeId === "m1"), "analysis must report branch points");
    assert(analysis.hotPaths.some((path) => path.mutationType === "set"), "analysis must report hot mutation paths");
    assert(Array.isArray(analysis.optimizationSuggestions), "analysis must return mock optimization suggestions");
  });
}

function createMutationLog() {
  return [
    {
      id: "m1",
      type: "set",
      path: "html",
      value: "<h1>Recruiting</h1>",
      timestamp: 1,
    },
    {
      id: "m2",
      type: "merge",
      path: "layout",
      value: { x: 0, y: 0, width: 720, height: 1280 },
      timestamp: 2,
    },
    {
      id: "m3",
      type: "append",
      path: "fusionPatches",
      value: {
        id: "patch-1",
        sourceSelector: '[data-node="headline"]',
        sourceText: "Recruiting",
        region: { x: 80, y: 120, w: 520, h: 120 },
      },
      timestamp: 3,
    },
  ];
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerExecutionGraphTests((name, fn) => fn(), assert);
    console.log("execution graph: PASS");
  } catch (error) {
    console.log("execution graph: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
