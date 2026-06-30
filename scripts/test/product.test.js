import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MockProvider, OpenAIProvider } from "../../src/ai/providers.js";
import { createVisualWorkflow } from "../../src/product/visualWorkflow.js";

export function registerProductTests(test, assert) {
  test("product layer", () => {
    const provider = new MockProvider({ name: "test-mock" });
    const workflow = createVisualWorkflow({ provider });

    const canvas = workflow.create("Product launch");
    assert(canvas.canvasId, "prompt must create a canvas id");
    assert(canvas.state.html.includes("Product launch"), "prompt must create canvas state");
    assert(canvas.provider === "test-mock", "canvas must record provider");

    const edited = workflow.edit(canvas.canvasId, "Add launch details");
    assert(edited.state.html.includes("Add launch details"), "edit must change state");
    assert(edited.state.html !== canvas.state.html, "edit state must differ from original state");

    const refined = workflow.refine(
      {
        canvasId: canvas.canvasId,
        selector: '[data-node="planner-title"]',
        sourceText: "Product launch",
        region: { x: 10, y: 20, w: 300, h: 90 },
      },
      "neon glow title",
    );
    assert(refined.state.fusionPatches.length === 1, "refine must create patch state");

    const second = workflow.create("Second canvas");
    const switched = workflow.workspace.switch(canvas.canvasId);
    assert(switched.canvasId === canvas.canvasId, "workspace switch must select requested canvas");
    assert(workflow.workspace.list().length === 2, "workspace list must include both canvases");
    assert(workflow.workspace.delete(second.canvasId), "workspace delete must remove canvas");
    assert(workflow.workspace.list().length === 1, "workspace delete must update list");

    const exportedA = workflow.export(canvas.canvasId);
    const exportedB = workflow.export(canvas.canvasId);
    assert(exportedA.document.renderFingerprint === exportedB.document.renderFingerprint, "export must be deterministic");
    assert(exportedA.canvasId === canvas.canvasId, "DSL export must keep canvas id");
    assert(exportedA.document.fusionPatches.length === 1, "DSL export must include patch state");

    assert(provider.planPrompt("x").provider === "test-mock", "mock provider planPrompt must identify provider");
    assert(provider.planEdit(canvas, "x").provider === "test-mock", "mock provider planEdit must identify provider");

    const futureProvider = new OpenAIProvider();
    assertThrows(() => futureProvider.planPrompt("x"), "OpenAIProvider must remain a future slot");
  });
}

function assertThrows(fn, message) {
  try {
    fn();
  } catch {
    return;
  }
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerProductTests((name, fn) => fn(), assert);
    console.log("product layer: PASS");
  } catch (error) {
    console.log("product layer: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
