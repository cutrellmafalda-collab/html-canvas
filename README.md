# html-canvas

`html-canvas` is a local HTML Compositor MVP for building editable visual canvases. Each canvas combines background data, editable HTML, editable CSS, mock fusion patches, history, and render fingerprints.

Current stage: **Product Shell / HTML Compositor MVP**.

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

The local app is typically served at:

```text
http://127.0.0.1:43231/
```

## Validate

```bash
npm run check
npm run build
npm run test
npm run test:e2e
CI_MODE=true npm run test:e2e
```

`npm run test:e2e` uses the JSDOM fallback by default. `CI_MODE=true npm run test:e2e` uses Puppeteer with real Chromium rendering.

## Current Capabilities

- Workspace MVP with canvas create, switch, list, and delete.
- HTML/CSS source editing.
- Live preview synchronization.
- Inline DOM text editing by double click.
- Mock fusion patch overlays.
- Fusion patch metadata editing: show, hide, delete, rename, prompt update, and region refresh.
- `VisualWorkflow` product shell.
- `CowartRuntimeAPI` product API.
- Execution graph, replay, planner, convergence, and product API tests.
- JSDOM and Puppeteer e2e coverage.

## Current Limitations

- A real AI provider is not connected yet.
- Fusion patches are mock overlays, not generated AI images.
- `OpenAIProvider` is a future slot and intentionally throws if called.
- Workspace is currently a local MVP, not a backend project system.
- The UI is an MVP product workbench, not the final design pass.

## Key Files

- `src/main.js` - main app UI and HTML Compositor surface.
- `src/api/cowartRuntimeAPI.js` - product API.
- `src/product/visualWorkflow.js` - product workflow.
- `src/product/workspaceManager.js` - workspace manager.
- `src/product/visualDSL.js` - structured canvas DSL.
- `src/core/system/convergedRuntime.js` - converged runtime orchestration.
- `src/core/execution/` - execution graph and replay.
- `src/ai/planner.js` - deterministic mock planner.
- `src/ai/providers.js` - provider abstraction and mock provider.
