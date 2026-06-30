let workspaceCounter = 0;
let canvasCounter = 0;

export function createWorkspaceManager(options = {}) {
  return new WorkspaceManager(options);
}

export class WorkspaceManager {
  constructor(options = {}) {
    workspaceCounter += 1;
    this.id = options.id ?? `workspace-${String(workspaceCounter).padStart(3, "0")}`;
    this.name = options.name ?? "Cowart Workspace";
    this.canvases = new Map();
    this.activeCanvasId = null;
  }

  create(canvas = {}) {
    const canvasId = canvas.canvasId ?? nextCanvasId();
    const record = {
      ...canvas,
      canvasId,
      createdAt: canvas.createdAt ?? "mock-time",
      updatedAt: "mock-time",
    };
    this.canvases.set(canvasId, record);
    this.activeCanvasId = canvasId;
    return cloneValue(record);
  }

  switch(canvasId) {
    const canvas = this.canvases.get(canvasId);
    if (!canvas) {
      throw new Error(`Unknown canvas: ${canvasId}`);
    }
    this.activeCanvasId = canvasId;
    return cloneValue(canvas);
  }

  list() {
    return [...this.canvases.values()].map((canvas) => ({
      canvasId: canvas.canvasId,
      prompt: canvas.prompt ?? null,
      updatedAt: canvas.updatedAt,
    }));
  }

  delete(canvasId) {
    const deleted = this.canvases.delete(canvasId);
    if (this.activeCanvasId === canvasId) {
      this.activeCanvasId = this.canvases.keys().next().value ?? null;
    }
    return deleted;
  }

  get(canvasId = this.activeCanvasId) {
    const canvas = this.canvases.get(canvasId);
    if (!canvas) {
      throw new Error(`Unknown canvas: ${canvasId}`);
    }
    return cloneValue(canvas);
  }

  update(canvasId, canvas) {
    if (!this.canvases.has(canvasId)) {
      throw new Error(`Unknown canvas: ${canvasId}`);
    }
    const record = {
      ...canvas,
      canvasId,
      updatedAt: "mock-time",
    };
    this.canvases.set(canvasId, record);
    this.activeCanvasId = canvasId;
    return cloneValue(record);
  }
}

function nextCanvasId() {
  canvasCounter += 1;
  return `workspace-canvas-${String(canvasCounter).padStart(3, "0")}`;
}

function cloneValue(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}
