import { CowartRuntimeAPI } from "../api/cowartRuntimeAPI.js";
import { MockProvider } from "../ai/providers.js";
import { createWorkspaceManager } from "./workspaceManager.js";
import { canvasToVisualDSL } from "./visualDSL.js";

export class VisualWorkflow {
  constructor(options = {}) {
    this.provider = options.provider ?? new MockProvider();
    this.workspace = options.workspace ?? createWorkspaceManager();
  }

  create(prompt) {
    const plan = this.provider.planPrompt(prompt);
    const canvas = CowartRuntimeAPI.runPrompt(plan.prompt, { context: plan.context });
    const stored = this.workspace.create({
      ...canvas,
      provider: plan.provider,
    });
    return stored;
  }

  edit(canvasId, instruction) {
    const canvas = this.workspace.get(canvasId);
    const plan = this.provider.planEdit(canvas, instruction);
    const updated = CowartRuntimeAPI.edit(canvas, plan.instruction, plan.options);
    return this.workspace.update(canvasId, {
      ...updated,
      canvasId,
      provider: plan.provider,
    });
  }

  refine(selection, instruction) {
    const canvasId = selection?.canvasId ?? this.workspace.activeCanvasId;
    const canvas = this.workspace.get(canvasId);
    const plan = this.provider.planRefine(selection, instruction);
    const updated = CowartRuntimeAPI.edit(canvas, plan.instruction, plan.options);
    return this.workspace.update(canvasId, {
      ...updated,
      canvasId,
      provider: plan.provider,
    });
  }

  regenerate(canvasId) {
    const canvas = this.workspace.get(canvasId);
    const plan = this.provider.planRegenerate(canvas);
    const regenerated = CowartRuntimeAPI.runPrompt(plan.prompt, {
      canvasId,
      context: plan.context,
    });
    return this.workspace.update(canvasId, {
      ...regenerated,
      canvasId,
      provider: plan.provider,
    });
  }

  export(canvasId) {
    const canvas = this.workspace.get(canvasId);
    const exported = CowartRuntimeAPI.export(canvas);
    return canvasToVisualDSL(canvas, exported, canvas.analysis);
  }
}

export function createVisualWorkflow(options = {}) {
  return new VisualWorkflow(options);
}
