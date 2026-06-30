import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRenderFingerprint, validateRenderFingerprint, withRenderFingerprint } from "../../src/renderFingerprint.js";

export function registerRenderFingerprintTests(test, assert) {
  test("render fingerprint", () => {
    const document = createDocument();
    const sameDocument = JSON.parse(JSON.stringify(document));

    assert(
      createRenderFingerprint(document) === createRenderFingerprint(sameDocument),
      "identical documents must produce the same fingerprint",
    );

    assert(
      createRenderFingerprint(document) !== createRenderFingerprint({ ...document, html: `${document.html}<p>new</p>` }),
      "modified HTML must change the fingerprint",
    );

    assert(
      createRenderFingerprint(document) !== createRenderFingerprint({ ...document, css: `${document.css}\n.poster { color: red; }` }),
      "modified CSS must change the fingerprint",
    );

    const patchA = createPatch("fusion-a", '[data-node="headline"]');
    const patchB = createPatch("fusion-b", '[data-node="subhead"]');
    const ordered = { ...document, fusionPatches: [patchA, patchB] };
    const reordered = { ...document, fusionPatches: [patchB, patchA] };

    assert(
      createRenderFingerprint(ordered) !== createRenderFingerprint(reordered),
      "patch order changes must change the fingerprint",
    );

    const exported = withRenderFingerprint(document);
    const tampered = { ...exported, html: `${exported.html}<p>tampered</p>` };
    assert(validateRenderFingerprint(tampered).status === "mismatch", "tampered imports must report fingerprint mismatch");
  });
}

function createDocument() {
  return {
    background: {
      assetId: "bg-default-gradient",
      kind: "gradient",
      name: "Default no-text atmosphere",
    },
    html: '<section data-node="poster"><h1 data-node="headline">Recruiting</h1></section>',
    css: ".poster { width: 720px; height: 1280px; }",
    width: 720,
    height: 1280,
    position: { x: 0, y: 0 },
    fusionPatches: [createPatch("fusion-001", '[data-node="headline"]')],
    history: [{ action: "created" }],
  };
}

function createPatch(id, selector) {
  return {
    id,
    sourceSelector: selector,
    sourceText: selector,
    prompt: `Mock patch for ${selector}`,
    region: { x: 86, y: 176, w: 548, h: 117 },
    visible: true,
  };
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fileURLToPath(pathToFileURL(resolve(process.argv[1])))) {
  try {
    registerRenderFingerprintTests((name, fn) => fn(), assert);
    console.log("render fingerprint: PASS");
  } catch (error) {
    console.log("render fingerprint: FAIL");
    console.log(`  ${error.message}`);
    process.exitCode = 1;
  }
}
