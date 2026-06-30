import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { generateExecutionGraph, toExecutionGraph } from "../../src/ai/planner.js";
import { replayToNode } from "../../src/core/execution/replay.js";

export function registerPlannerTests(test, assert) {
  test("ai planner", () => {
    const backgroundGraph = generateExecutionGraph("生成科技感海报背景");
    assert(backgroundGraph.nodes.length > 1, "prompt must produce a non-empty graph");
    assert(backgroundGraph.rootId === "planner-root", "planner root id mismatch");
    assert(firstMutation(backgroundGraph).type === "background_change", "background prompt must create background_change");

    const sameA = generateExecutionGraph("生成科技感海报背景");
    const sameB = generateExecutionGraph("生成科技感海报背景");
    assert(JSON.stringify(sameA) === JSON.stringify(sameB), "same prompt and context must produce the same graph");

    const htmlGraph = generateExecutionGraph("添加标题：新品发布");
    assert(firstMutation(htmlGraph).type === "html_edit", "title prompt must create html_edit");
    assert(firstMutation(htmlGraph).payload.text === "新品发布", "title payload must keep prompt text");

    const patchGraph = generateExecutionGraph("把标题做成霓虹发光效果", {
      selectedSelector: '[data-node="planner-title"]',
      sourceText: "新品发布",
    });
    assert(firstMutation(patchGraph).type === "patch_create", "fusion prompt must create patch_create");

    const replayGraph = generateExecutionGraph("添加标题：新品发布 把标题做成霓虹发光效果", {
      selectedSelector: '[data-node="planner-title"]',
      sourceText: "新品发布",
    });
    const executionGraph = toExecutionGraph(replayGraph);
    const replayedA = replayToNode(executionGraph);
    const replayedB = replayToNode(executionGraph);

    assert(JSON.stringify(replayedA) === JSON.stringify(replayedB), "planner replay must be deterministic");
    assert(replayedA.html.includes("新品发布"), "planner replay must create HTML state");
    assert(replayedA.fusionPatches.length === 1, "planner replay must create patch state");
    assert(replayedA.fusionPatches[0].sourceSelector === '[data-node="planner-title"]', "patch replay selector mismatch");
  });
}

function firstMutation(graph) {
  return graph.nodes.find((node) => node.id !== graph.rootId)?.mutation ?? {};
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerPlannerTests((name, fn) => fn(), assert);
    console.log("ai planner: PASS");
  } catch (error) {
    console.log("ai planner: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
