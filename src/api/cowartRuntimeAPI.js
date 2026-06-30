import { ConvergedRuntime } from "../core/system/convergedRuntime.js";
import { createWorkspaceManager } from "../product/workspaceManager.js";

const runtimeStore = new WeakMap();
let canvasCounter = 0;

export const CowartRuntimeAPI = {
  runPrompt,
  edit,
  export: exportCanvas,
  openWorkspace,
};

export function runPrompt(prompt, options = {}) {
  const runtime = ConvergedRuntime.replay(ConvergedRuntime.fromPrompt(prompt, options.context ?? {}));
  return canvasFromRuntime(runtime, {
    canvasId: options.canvasId,
    prompt,
  });
}

export function edit(canvas, instruction, options = {}) {
  const runtime = ConvergedRuntime.replay(
    ConvergedRuntime.fromMutationLog([
      {
        id: "product-edit-base",
        type: "replaceState",
        state: exportCanvas(canvas),
      },
      editMutationFor(instruction, options),
    ]),
  );

  return canvasFromRuntime(runtime, {
    canvasId: canvas?.canvasId,
    prompt: canvas?.prompt,
    lastInstruction: instruction,
  });
}

export function exportCanvas(canvas) {
  const runtime = runtimeStore.get(canvas);
  return ConvergedRuntime.export(runtime ?? canvas?.state ?? canvas);
}

export function openWorkspace(options = {}) {
  return createWorkspaceManager(options);
}

function canvasFromRuntime(runtime, meta = {}) {
  const canvas = {
    canvasId: meta.canvasId ?? nextCanvasId(),
    prompt: meta.prompt ?? null,
    lastInstruction: meta.lastInstruction ?? null,
    state: ConvergedRuntime.export(runtime),
    analysis: ConvergedRuntime.analyze(runtime),
  };
  runtimeStore.set(canvas, runtime);
  return canvas;
}

function editMutationFor(instruction, options = {}) {
  const value = String(instruction ?? "").trim() || "Edit";
  if (options.selection || /(fusion|patch|glow|neon|发光|霓虹|融合)/i.test(value)) {
    const selector = options.selection?.selector ?? options.selector ?? '[data-node="planner-title"]';
    return {
      id: "product-edit-patch",
      type: "patch_create",
      target: "fusionPatches",
      payload: {
        id: `product-patch-${slug(selector)}-${slug(value)}`,
        sourceSelector: selector,
        selector,
        sourceText: options.selection?.sourceText ?? options.sourceText ?? value,
        prompt: value,
        region: options.selection?.region ?? options.region ?? { x: 80, y: 120, w: 520, h: 120 },
        visible: true,
        provider: "mock",
      },
    };
  }

  return {
    id: "product-edit-html",
    type: "html_edit",
    target: "html",
    payload: {
      operation: "append_node",
      tag: "p",
      selector: `[data-node="product-edit-${canvasCounter + 1}"]`,
      text: value,
      html: `<p data-node="product-edit-${canvasCounter + 1}">${escapeHtml(value)}</p>`,
    },
  };
}

function nextCanvasId() {
  canvasCounter += 1;
  return `canvas-${String(canvasCounter).padStart(3, "0")}`;
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "item";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export default CowartRuntimeAPI;
