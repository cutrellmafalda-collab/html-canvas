import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CowartRuntimeAPI } from "../../src/api/cowartRuntimeAPI.js";

export function registerApiTests(test, assert) {
  test("api layer", () => {
    assert(typeof CowartRuntimeAPI.runPrompt === "function", "runPrompt must be exposed");
    assert(typeof CowartRuntimeAPI.edit === "function", "edit must be exposed");
    assert(typeof CowartRuntimeAPI.export === "function", "export must be exposed");
    assert(typeof CowartRuntimeAPI.openWorkspace === "function", "openWorkspace must be exposed");

    for (const forbidden of ["createFromGraph", "createFromMutationLog", "replay"]) {
      assert(!Object.hasOwn(CowartRuntimeAPI, forbidden), `${forbidden} must not be exposed by product API`);
    }

    const canvas = CowartRuntimeAPI.runPrompt("Product launch");
    assert(canvas.state.html.includes("Product launch"), "runPrompt must create canvas state");
    assert(!Object.hasOwn(canvas, "executionGraph"), "product canvas must not expose execution graph");

    const edited = CowartRuntimeAPI.edit(canvas, "Add launch details");
    assert(edited.state.html.includes("Add launch details"), "edit must change canvas state");

    const exported = CowartRuntimeAPI.export(edited);
    assert(exported.html.includes("Add launch details"), "export must include edited state");
    assert(/^render-v1-[a-f0-9]{8}$/.test(exported.renderFingerprint), "export must include render fingerprint");

    const workspace = CowartRuntimeAPI.openWorkspace({ id: "api-workspace" });
    const stored = workspace.create(canvas);
    assert(workspace.list().length === 1, "openWorkspace must provide workspace manager");
    assert(workspace.switch(stored.canvasId).canvasId === stored.canvasId, "workspace switch must return selected canvas");
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerApiTests((name, fn) => fn(), assert);
    console.log("api layer: PASS");
  } catch (error) {
    console.log("api layer: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
