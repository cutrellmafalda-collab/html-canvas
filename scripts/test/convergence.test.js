import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ConvergedRuntime } from "../../src/core/system/convergedRuntime.js";

export function registerConvergenceTests(test, assert) {
  test("convergence", () => {
    const promptRuntime = ConvergedRuntime.replay(ConvergedRuntime.fromPrompt("添加标题：新品发布"));
    const promptExport = ConvergedRuntime.export(promptRuntime);

    assert(promptRuntime.state.html.includes("新品发布"), "prompt pipeline must create state");
    assert(promptExport.html === promptRuntime.state.html, "prompt export must preserve state HTML");
    assert(/^render-v1-[a-f0-9]{8}$/.test(promptExport.renderFingerprint), "prompt export must include fingerprint");

    const mutationLog = promptRuntime.plannerGraph.nodes
      .filter((node) => node.id !== promptRuntime.plannerGraph.rootId)
      .map((node) => node.mutation);
    const logRuntime = ConvergedRuntime.replay(ConvergedRuntime.fromMutationLog(mutationLog));

    assert(logRuntime.state.html === promptRuntime.state.html, "mutation log pipeline must replay to same HTML state");
    assert(JSON.stringify(logRuntime.state.fusionPatches) === JSON.stringify(promptRuntime.state.fusionPatches), "mutation log state patches mismatch");

    const graphRuntime = ConvergedRuntime.replay(ConvergedRuntime.fromExecutionGraph(promptRuntime.executionGraph));
    assert(graphRuntime.state.html === promptRuntime.state.html, "graph pipeline must replay to same state");

    const analysis = ConvergedRuntime.analyze(promptRuntime);
    for (const key of ["nodeCount", "patchCount", "htmlComplexity", "mutationDensity", "renderFingerprint", "executionDepth"]) {
      assert(Object.hasOwn(analysis, key), `analysis missing field: ${key}`);
    }
    assert(analysis.nodeCount === promptRuntime.executionGraph.nodes.size, "analysis node count mismatch");
    assert(analysis.htmlComplexity.tagCount > 0, "analysis HTML complexity must count tags");

    const promptFingerprint = promptExport.renderFingerprint;
    const logFingerprint = ConvergedRuntime.export(logRuntime).renderFingerprint;
    const graphFingerprint = ConvergedRuntime.export(graphRuntime).renderFingerprint;

    assert(promptFingerprint === logFingerprint, "prompt and mutation log fingerprints must match");
    assert(promptFingerprint === graphFingerprint, "prompt and graph fingerprints must match");
    assert(analysis.renderFingerprint === promptFingerprint, "analysis fingerprint must match export fingerprint");
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerConvergenceTests((name, fn) => fn(), assert);
    console.log("convergence: PASS");
  } catch (error) {
    console.log("convergence: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
