export function canvasToVisualDSL(canvas, exportedDocument, analysis = {}) {
  return {
    version: 1,
    canvasId: canvas.canvasId,
    prompt: canvas.prompt ?? null,
    document: cloneValue(exportedDocument),
    analysis: cloneValue(analysis),
  };
}

export function visualDSLToCanvas(dsl) {
  return {
    canvasId: dsl.canvasId,
    prompt: dsl.prompt ?? null,
    state: cloneValue(dsl.document),
    analysis: cloneValue(dsl.analysis ?? {}),
  };
}

export function analyzeVisualDSL(dsl) {
  const document = dsl.document ?? {};
  return {
    canvasId: dsl.canvasId,
    patchCount: Array.isArray(document.fusionPatches) ? document.fusionPatches.length : 0,
    htmlLength: String(document.html ?? "").length,
    hasRenderFingerprint: typeof document.renderFingerprint === "string",
  };
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
