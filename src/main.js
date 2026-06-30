import "./styles.css";
import { validateRenderFingerprint, withRenderFingerprint } from "./renderFingerprint.js";

const ARTBOARD_WIDTH = 720;
const ARTBOARD_HEIGHT = 1280;
const STORAGE_KEY = "html-canvas.compositor.v2";

const defaultHtml = `
<section class="poster" data-node="poster">
  <div class="eyebrow" data-node="eyebrow">2026 TALENT CALL</div>
  <h1 class="headline" data-node="headline">招聘</h1>
  <p class="subhead" data-node="subhead">加入我们</p>
  <p class="tagline" data-node="tagline">岗位热招  期待你的加入</p>
  <div class="photo-slot" data-node="photo-slot">
    <span data-node="photo-label">团队图片</span>
  </div>
  <div class="footer-band" data-node="footer-band">
    <strong data-node="footer">携手并进  共创未来</strong>
  </div>
</section>`.trim();

const defaultCss = `
.poster {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  padding: 110px 86px 88px;
  color: #f8fbff;
  font-family: Inter, "Microsoft YaHei", Arial, sans-serif;
}

.poster::before {
  content: "";
  position: absolute;
  inset: 0;
  background:
    linear-gradient(120deg, rgba(255,255,255,.12), transparent 24%),
    radial-gradient(circle at 72% 32%, rgba(34,211,238,.24), transparent 28%),
    linear-gradient(150deg, rgba(16,24,32,.92), rgba(23,48,66,.88) 52%, rgba(15,118,110,.88));
}

.poster > * {
  position: relative;
  z-index: 1;
}

.eyebrow {
  width: max-content;
  margin-bottom: 24px;
  padding: 9px 14px;
  border: 1px solid rgba(250,204,21,.7);
  color: #facc15;
  font-size: 17px;
  font-weight: 850;
  letter-spacing: .12em;
}

.headline {
  margin: 0;
  color: #ffffff;
  font-size: 124px;
  line-height: .94;
  font-weight: 950;
  text-shadow: 0 18px 34px rgba(0,0,0,.32);
}

.subhead {
  margin: 34px 0 0;
  color: #facc15;
  font-size: 58px;
  line-height: 1.08;
  font-weight: 880;
}

.tagline {
  margin: 18px 0 0;
  color: #dff7ff;
  font-size: 24px;
  line-height: 1.25;
  font-weight: 700;
}

.photo-slot {
  display: grid;
  place-items: center;
  width: 100%;
  height: 310px;
  margin-top: 68px;
  border: 1px solid rgba(255,255,255,.58);
  border-radius: 26px;
  background: linear-gradient(135deg, rgba(248,250,252,.92), rgba(199,210,254,.72) 55%, rgba(253,230,138,.9));
  color: #172033;
  font-size: 40px;
  font-weight: 900;
  box-shadow: inset 0 1px 0 rgba(255,255,255,.78), 0 22px 50px rgba(0,0,0,.18);
}

.footer-band {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 132px;
  background: linear-gradient(92deg, #facc15 0 31%, #22d3ee 31% 100%);
  color: #101820;
  font-size: 30px;
  font-weight: 900;
}`.trim();

const defaultArtboard = {
  id: "artboard-recruiting-001",
  version: 2,
  type: "cowart-html",
  name: "Recruitment HTML Compositor",
  kind: "poster",
  mode: "preview",
  width: ARTBOARD_WIDTH,
  height: ARTBOARD_HEIGHT,
  background: {
    assetId: "bg-default-gradient",
    kind: "gradient",
    name: "Default no-text atmosphere",
    value: "linear-gradient(150deg, #101820 0%, #173042 48%, #0f766e 100%)",
  },
  html: defaultHtml,
  css: defaultCss,
  fusionPatches: [],
  meta: {
    cowartHtmlVersion: 1,
    sourceKind: "poster",
    provider: "mock",
  },
  history: [
    {
      at: new Date().toISOString(),
      action: "created",
      note: "Created editable HTML compositor artboard.",
    },
  ],
};

let state = normalizeState(migrateState(loadState()) ?? createInitialState());

let backgroundInput;
let artboard;
let htmlLayer;
let selectionBox;
let workspaceList;
let sourceDirty = false;
let productWorkflowPromise;

const app = document.querySelector("#app");
app.innerHTML = `
  <div class="shell">
    <aside class="rail">
      <div class="brand">
        <span class="brand-mark">HC</span>
        <span>HTML Canvas</span>
      </div>
      <button class="cmd" data-action="new-artboard">New HTML poster</button>
      <button class="cmd" data-action="toggle-mode" id="modeButton">Mode: Preview</button>
      <label class="rail-field">
        <span>Workflow prompt</span>
        <textarea id="workflowPrompt" rows="3">Product launch</textarea>
      </label>
      <button class="cmd" data-action="workflow-create">Run prompt</button>
      <label class="rail-field">
        <span>Edit instruction</span>
        <input id="workflowInstruction" value="Add launch details" />
      </label>
      <button class="cmd" data-action="workflow-edit">Apply edit</button>
      <button class="cmd" data-action="background">Set background</button>
      <button class="cmd" data-action="fusion-placeholder">Fusion patch</button>
      <button class="cmd" data-action="export-png">Export PNG</button>
      <button class="cmd" data-action="export-json">Export JSON</button>
      <div class="workspace-panel">
        <div class="rail-title">Canvases</div>
        <div class="workspace-list" id="workspaceList"></div>
        <button class="cmd danger" data-action="delete-active-canvas">Delete canvas</button>
      </div>
      <button class="cmd subtle" data-action="reset">Reset</button>
      <input id="backgroundInput" type="file" accept="image/*" hidden />
      <div class="rail-note">
        <strong>0.2 Compositor</strong>
        <span>Background + HTML/CSS + AI patch metadata</span>
      </div>
    </aside>
    <main class="stage" id="stage">
      <div class="workspace">
        <div class="artboard-shell" id="artboardShell">
          <section class="artboard" id="artboard" aria-label="Editable HTML artboard">
            <div class="background-layer" id="backgroundLayer"></div>
            <div class="html-layer" id="htmlLayer"></div>
            <div class="fusion-layer" id="fusionLayer"></div>
            <div class="selection-box" id="selectionBox" hidden></div>
          </section>
        </div>
      </div>
    </main>
    <aside class="panel">
      <div class="tabs" role="tablist">
        <button class="tab" data-tab="inspector" type="button">Inspector</button>
        <button class="tab" data-tab="source" type="button">Source</button>
        <button class="tab" data-tab="assets" type="button">Assets</button>
      </div>
      <div class="panel-body" id="panelBody"></div>
      <div class="zoom-bar">
        <label class="field">
          <span>Zoom</span>
          <input id="zoom" type="range" min="35" max="110" value="${Math.round(state.zoom * 100)}" />
        </label>
      </div>
    </aside>
  </div>
`;

const artboardShell = document.querySelector("#artboardShell");
const backgroundLayer = document.querySelector("#backgroundLayer");
const fusionLayer = document.querySelector("#fusionLayer");
const panelBody = document.querySelector("#panelBody");
const zoomInput = document.querySelector("#zoom");
backgroundInput = document.querySelector("#backgroundInput");
artboard = document.querySelector("#artboard");
htmlLayer = document.querySelector("#htmlLayer");
selectionBox = document.querySelector("#selectionBox");
workspaceList = document.querySelector("#workspaceList");

document.querySelector(".rail").addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  if (action === "new-artboard") newArtboard();
  if (action === "toggle-mode") toggleMode();
  if (action === "workflow-create") runWorkflowCreate();
  if (action === "workflow-edit") runWorkflowEdit();
  if (action === "background") backgroundInput.click();
  if (action === "fusion-placeholder") createFusionPlaceholder();
  if (action === "export-png") exportPng();
  if (action === "export-json") exportJson();
  if (action === "delete-active-canvas") deleteWorkspaceCanvas(state.workspace.activeCanvasId);
  if (action === "reset") resetArtboard();
});

workspaceList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-workspace-action]");
  if (!button) return;
  if (button.dataset.workspaceAction === "switch") {
    switchWorkspaceCanvas(button.dataset.canvasId);
  }
});

document.querySelector(".tabs").addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]")?.dataset.tab;
  if (!tab) return;
  state.activeTab = tab;
  renderPanel();
  saveState();
});

zoomInput.addEventListener("input", () => {
  state.zoom = Number(zoomInput.value) / 100;
  renderArtboard();
  saveState();
});

backgroundInput.addEventListener("change", async () => {
  const file = backgroundInput.files?.[0];
  if (!file) return;
  const src = await readFileAsDataUrl(file);
  state.artboard.background = {
    assetId: makeId("bg"),
    kind: "image",
    name: file.name,
    value: src,
  };
  remember("background-updated", `Set background to ${file.name}.`);
  backgroundInput.value = "";
  render();
  saveState();
});

htmlLayer.addEventListener("click", (event) => {
  const target = editableElementFromEvent(event);
  if (!target) return;
  selectElement(target);
  event.stopPropagation();
});

htmlLayer.addEventListener("dblclick", (event) => {
  const target = editableElementFromEvent(event);
  if (!target) return;
  beginInlineEdit(target);
  event.preventDefault();
  event.stopPropagation();
});

render();

function render() {
  renderArtboard();
  renderPanel();
  renderWorkspaceList();
  renderModeButton();
}

function renderArtboard() {
  ensureArtboardFields(state.artboard);
  artboardShell.style.setProperty("--zoom", state.zoom);
  artboard.style.width = `${state.artboard.width}px`;
  artboard.style.height = `${state.artboard.height}px`;
  artboard.dataset.mode = state.artboard.mode;
  backgroundLayer.style.background = backgroundStyle();
  htmlLayer.innerHTML = sanitizeHtml(state.artboard.html);
  fusionLayer.innerHTML = "";
  applyCompositorCss();
  renderFusionPatches();
  applyDomSelection();
}

function renderWorkspaceList() {
  syncActiveCanvas();
  workspaceList.innerHTML = state.workspace.canvases
    .map((canvas) => {
      const active = canvas.canvasId === state.workspace.activeCanvasId;
      return `
        <button class="workspace-item ${active ? "is-active" : ""}" data-workspace-action="switch" data-canvas-id="${escapeAttr(canvas.canvasId)}">
          <strong>${escapeHtml(canvas.name || "Untitled")}</strong>
          <span>${escapeHtml(canvas.canvasId)}</span>
        </button>
      `;
    })
    .join("");
}

function renderModeButton() {
  const button = document.querySelector("#modeButton");
  if (button) {
    button.textContent = `Mode: ${state.artboard.mode === "edit" ? "Edit" : "Preview"}`;
  }
}

function renderPanel() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.tab === state.activeTab);
  });
  if (state.activeTab === "source") {
    renderSourcePanel();
  } else if (state.activeTab === "assets") {
    renderAssetsPanel();
  } else {
    renderInspectorPanel();
  }
}

function renderInspectorPanel() {
  const selected = selectedInfo();
  panelBody.innerHTML = `
    <div class="panel-section">
      <div class="panel-title">Selected DOM</div>
      ${
        selected
          ? `
            <div class="detail-grid">
              <span>Selector</span><code>${escapeHtml(selected.selector)}</code>
              <span>Tag</span><strong>${selected.tag}</strong>
              <span>Text</span><strong>${escapeHtml(selected.text || "-")}</strong>
              <span>Region</span><code>${Math.round(selected.bounds.x)}, ${Math.round(selected.bounds.y)}, ${Math.round(selected.bounds.w)} x ${Math.round(selected.bounds.h)}</code>
            </div>
            <label class="field wide">
              <span>Text content</span>
              <textarea id="selectedText">${escapeHtml(selected.text)}</textarea>
            </label>
            <div class="button-row">
              <button class="mini" data-panel-action="update-text">Update text</button>
              <button class="mini" data-panel-action="fusion-placeholder">Fusion patch</button>
            </div>
          `
          : `<div class="empty">Click any HTML element on the artboard.</div>`
      }
    </div>
    <div class="panel-section">
      <div class="panel-title">Artboard</div>
      <div class="inspector-grid">
        <label class="field"><span>Name</span><input id="artboardName" value="${escapeAttr(state.artboard.name)}" /></label>
        <label class="field"><span>Kind</span><input id="artboardKind" value="${escapeAttr(state.artboard.kind)}" /></label>
        <label class="field"><span>Width</span><input id="artboardWidth" type="number" value="${state.artboard.width}" /></label>
        <label class="field"><span>Height</span><input id="artboardHeight" type="number" value="${state.artboard.height}" /></label>
      </div>
      <div class="button-row">
        <button class="mini" data-panel-action="update-artboard">Apply size</button>
      </div>
    </div>
  `;
  panelBody.querySelector("[data-panel-action='update-text']")?.addEventListener("click", updateSelectedText);
  panelBody.querySelector("[data-panel-action='fusion-placeholder']")?.addEventListener("click", createFusionPlaceholder);
  panelBody.querySelector("[data-panel-action='update-artboard']")?.addEventListener("click", updateArtboardMeta);
}

function renderSourcePanel() {
  panelBody.innerHTML = `
    <div class="panel-section source-tools">
      <div class="panel-title">HTML Source</div>
      <textarea id="htmlSource" spellcheck="false">${escapeHtml(state.artboard.html)}</textarea>
      <div class="panel-title">CSS Source</div>
      <textarea id="cssSource" spellcheck="false">${escapeHtml(state.artboard.css)}</textarea>
      <div class="button-row">
        <button class="mini primary" data-panel-action="apply-source">Apply source</button>
        <button class="mini" data-panel-action="copy-artboard">Copy JSON</button>
      </div>
      <p class="hint">HTML is sanitized before preview. Keep scripts out; use CSS for layout and visual styling.</p>
    </div>
  `;
  const htmlSource = panelBody.querySelector("#htmlSource");
  const cssSource = panelBody.querySelector("#cssSource");
  htmlSource.addEventListener("input", () => {
    sourceDirty = true;
  });
  cssSource.addEventListener("input", () => {
    sourceDirty = true;
  });
  panelBody.querySelector("[data-panel-action='apply-source']").addEventListener("click", () => {
    state.artboard.html = htmlSource.value;
    state.artboard.css = cssSource.value;
    sourceDirty = false;
    remember("source-updated", "Updated HTML/CSS source.");
    render();
    saveState();
  });
  panelBody.querySelector("[data-panel-action='copy-artboard']").addEventListener("click", copyArtboardJson);
}

function renderAssetsPanel() {
  const patches = state.artboard.fusionPatches;
  panelBody.innerHTML = `
    <div class="panel-section">
      <div class="panel-title">Background Slot</div>
      <div class="asset-card">
        <strong>${escapeHtml(state.artboard.background.name)}</strong>
        <span>${state.artboard.background.kind}</span>
      </div>
      <div class="button-row">
        <button class="mini" data-panel-action="background">Replace background</button>
        <button class="mini" data-panel-action="clear-background">Use gradient</button>
      </div>
    </div>
    <div class="panel-section">
      <div class="panel-title">Fusion Patches</div>
      ${
        patches.length
          ? patches.map((patch) => patchRow(patch)).join("")
          : `<div class="empty">Create a placeholder from a selected DOM node.</div>`
      }
    </div>
    <div class="panel-section">
      <div class="panel-title">History</div>
      <div class="history-list">
        ${state.artboard.history.slice(-6).reverse().map((item) => `<div><strong>${escapeHtml(item.action)}</strong><span>${escapeHtml(item.note)}</span></div>`).join("")}
      </div>
    </div>
  `;
  panelBody.querySelector("[data-panel-action='background']").addEventListener("click", () => backgroundInput.click());
  panelBody.querySelector("[data-panel-action='clear-background']").addEventListener("click", () => {
    state.artboard.background = structuredClone(defaultArtboard.background);
    remember("background-reset", "Reset background to gradient slot.");
    render();
    saveState();
  });
  panelBody.querySelectorAll("[data-patch-action]").forEach((button) => {
    button.addEventListener("click", handlePatchAction);
  });
  panelBody.querySelectorAll("[data-patch-field]").forEach((field) => {
    field.addEventListener("change", handlePatchFieldChange);
  });
}

function patchRow(patch) {
  const visibleLabel = patch.visible === false ? "Show" : "Hide";
  return `
    <div class="patch-row" data-patch-id="${escapeAttr(patch.id)}">
      <label class="field">
        <span>Name</span>
        <input data-patch-field="name" value="${escapeAttr(patch.name || patch.sourceText || patch.sourceSelector)}" />
      </label>
      <label class="field">
        <span>Prompt</span>
        <textarea data-patch-field="prompt">${escapeHtml(patch.prompt)}</textarea>
      </label>
      <span>${Math.round(patch.region.x)}, ${Math.round(patch.region.y)}, ${Math.round(patch.region.w)} x ${Math.round(patch.region.h)}</span>
      <code>${escapeHtml(patch.status || "mock")}: ${escapeHtml(patchSelector(patch))}</code>
      <div class="button-row">
        <button class="mini" data-patch-action="toggle">${visibleLabel}</button>
        <button class="mini" data-patch-action="refresh-region">Refresh region</button>
        <button class="mini danger" data-patch-action="delete">Delete</button>
      </div>
    </div>
  `;
}

function applyCompositorCss() {
  let style = document.querySelector("#compositorStyle");
  if (!style) {
    style = document.createElement("style");
    style.id = "compositorStyle";
    document.head.appendChild(style);
  }
  style.textContent = scopedCss(state.artboard.css);
}

function applyDomSelection() {
  htmlLayer.querySelectorAll(".is-selected-node").forEach((node) => node.classList.remove("is-selected-node"));
  const element = selectedElement();
  if (!element) {
    selectionBox.hidden = true;
    return;
  }
  element.classList.add("is-selected-node");
  const bounds = boundsForElement(element);
  selectionBox.hidden = false;
  selectionBox.style.left = `${bounds.x}px`;
  selectionBox.style.top = `${bounds.y}px`;
  selectionBox.style.width = `${bounds.w}px`;
  selectionBox.style.height = `${bounds.h}px`;
}

function renderFusionPatches() {
  for (const patch of state.artboard.fusionPatches) {
    if (patch.visible === false) continue;
    const node = document.createElement("div");
    node.className = "fusion-patch";
    node.dataset.patchId = patch.id;
    node.style.left = `${patch.region.x}px`;
    node.style.top = `${patch.region.y}px`;
    node.style.width = `${patch.region.w}px`;
    node.style.height = `${patch.region.h}px`;
    node.innerHTML = `<span>${escapeHtml(patch.name || patch.sourceText || "mock patch")}</span>`;
    fusionLayer.appendChild(node);
  }
}

function selectedInfo() {
  const element = selectedElement();
  if (!element) return null;
  return {
    selector: state.selectedSelector,
    tag: element.tagName.toLowerCase(),
    text: element.textContent.trim(),
    bounds: boundsForElement(element),
  };
}

function selectedElement() {
  if (!state.selectedSelector) return null;
  try {
    return htmlLayer.querySelector(state.selectedSelector);
  } catch {
    return null;
  }
}

function patchById(id) {
  return state.artboard.fusionPatches.find((patch) => patch.id === id);
}

function patchSelector(patch) {
  return patch.selector || patch.sourceSelector;
}

function elementForPatch(patch) {
  const selector = patchSelector(patch);
  if (!selector) return null;
  try {
    return htmlLayer.querySelector(selector);
  } catch {
    return null;
  }
}

function roundedBounds(bounds) {
  return {
    x: Math.round(bounds.x),
    y: Math.round(bounds.y),
    w: Math.round(bounds.w),
    h: Math.round(bounds.h),
  };
}

function selectElement(element) {
  state.selectedSelector = selectorForElement(element);
  applyDomSelection();
  renderPanel();
  saveState();
}

function beginInlineEdit(element) {
  state.selectedSelector = selectorForElement(element);
  state.artboard.mode = "edit";
  element.setAttribute("contenteditable", "true");
  element.setAttribute("spellcheck", "false");
  element.classList.add("is-editing-node");
  element.focus();
  selectElementContents(element);
  element.addEventListener(
    "blur",
    () => {
      element.removeAttribute("contenteditable");
      element.removeAttribute("spellcheck");
      element.classList.remove("is-editing-node");
      state.artboard.html = cleanRuntimeHtml();
      remember("inline-edit", `Edited ${state.selectedSelector}.`);
      render();
      saveState();
    },
    { once: true },
  );
}

function updateSelectedText() {
  const element = selectedElement();
  const input = panelBody.querySelector("#selectedText");
  if (!element || !input) return;
  element.textContent = input.value;
  state.artboard.html = cleanRuntimeHtml();
  remember("text-updated", `Updated ${state.selectedSelector}.`);
  render();
  saveState();
}

function updateArtboardMeta() {
  state.artboard.name = panelBody.querySelector("#artboardName").value.trim() || "Untitled artboard";
  state.artboard.kind = panelBody.querySelector("#artboardKind").value.trim() || "poster";
  state.artboard.width = clamp(Number(panelBody.querySelector("#artboardWidth").value), 240, 2400);
  state.artboard.height = clamp(Number(panelBody.querySelector("#artboardHeight").value), 240, 3200);
  remember("artboard-updated", "Updated artboard metadata.");
  render();
  saveState();
}

function handlePatchAction(event) {
  const row = event.target.closest("[data-patch-id]");
  const patch = patchById(row?.dataset.patchId);
  if (!patch) return;

  const action = event.target.dataset.patchAction;
  if (action === "toggle") {
    patch.visible = patch.visible === false;
    remember("fusion-visibility", `${patch.visible ? "Showed" : "Hid"} ${patch.id}.`);
  }
  if (action === "delete") {
    state.artboard.fusionPatches = state.artboard.fusionPatches.filter((item) => item.id !== patch.id);
    remember("fusion-delete", `Deleted ${patch.id}.`);
  }
  if (action === "refresh-region") {
    const element = elementForPatch(patch);
    if (element) {
      patch.region = roundedBounds(boundsForElement(element));
      patch.status = "mock-refreshed";
      remember("fusion-refresh-region", `Refreshed ${patch.id}.`);
    }
  }

  render();
  saveState();
}

function handlePatchFieldChange(event) {
  const row = event.target.closest("[data-patch-id]");
  const patch = patchById(row?.dataset.patchId);
  if (!patch) return;

  const field = event.target.dataset.patchField;
  if (field === "name") patch.name = event.target.value.trim() || patch.sourceText || patch.id;
  if (field === "prompt") patch.prompt = event.target.value;
  patch.status = "mock-updated";
  remember("fusion-update", `Updated ${patch.id}.`);
  render();
  saveState();
}

function createFusionPlaceholder() {
  const info = selectedInfo();
  if (!info) return;
  const patch = {
    id: makeId("fusion"),
    type: "ai-fusion-placeholder",
    name: info.text || "Mock fusion patch",
    selector: info.selector,
    sourceSelector: info.selector,
    sourceText: info.text,
    backgroundName: state.artboard.background.name,
    region: roundedBounds(info.bounds),
    prompt: `Fuse "${info.text || info.selector}" into the background while preserving editable HTML source.`,
    visible: true,
    status: "mock",
    createdAt: new Date().toISOString(),
  };
  state.artboard.fusionPatches.push(patch);
  remember("fusion-placeholder", `Created fusion patch for ${info.selector}.`);
  state.activeTab = "assets";
  render();
  saveState();
}

async function exportPng() {
  applyDomSelection();
  selectionBox.hidden = true;
  htmlLayer.querySelectorAll(".is-selected-node, .is-editing-node").forEach((node) => {
    node.classList.remove("is-selected-node", "is-editing-node");
    node.removeAttribute("contenteditable");
    node.removeAttribute("spellcheck");
  });
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const clone = artboard.cloneNode(true);
  clone.querySelector("#selectionBox")?.remove();
  clone.querySelectorAll(".is-selected-node, .is-editing-node").forEach((node) => {
    node.classList.remove("is-selected-node", "is-editing-node");
    node.removeAttribute("contenteditable");
    node.removeAttribute("spellcheck");
  });
  const html = `
    <div xmlns="http://www.w3.org/1999/xhtml">
      <style>${exportCss()}</style>
      ${clone.outerHTML}
    </div>
  `;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${state.artboard.width}" height="${state.artboard.height}">
      <foreignObject width="100%" height="100%">${html}</foreignObject>
    </svg>
  `;
  const image = new Image();
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = svgUrl;
  });
  const canvas = document.createElement("canvas");
  canvas.width = state.artboard.width;
  canvas.height = state.artboard.height;
  canvas.getContext("2d").drawImage(image, 0, 0);
  URL.revokeObjectURL(svgUrl);
  downloadDataUrl(canvas.toDataURL("image/png"), `${slug(state.artboard.name)}-${Date.now()}.png`);
  applyDomSelection();
}

function exportJson() {
  const json = JSON.stringify(exportableArtboard(), null, 2);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  downloadDataUrl(url, `${slug(state.artboard.name)}-artboard.json`);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function copyArtboardJson() {
  await navigator.clipboard.writeText(JSON.stringify(exportableArtboard(), null, 2));
}

function exportableArtboard() {
  return withRenderFingerprint(state.artboard);
}

function newArtboard() {
  syncActiveCanvas();
  state.artboard = createArtboardFromTemplate();
  state.workspace.activeCanvasId = state.artboard.id;
  state.workspace.canvases.push(canvasRecordFromArtboard(state.artboard));
  state.selectedSelector = '[data-node="headline"]';
  render();
  saveState();
}

function toggleMode() {
  state.artboard.mode = state.artboard.mode === "edit" ? "preview" : "edit";
  remember("mode-updated", `Set mode to ${state.artboard.mode}.`);
  render();
  saveState();
}

async function runWorkflowCreate() {
  const prompt = document.querySelector("#workflowPrompt")?.value?.trim() || "Product launch";
  try {
    const workflow = await getProductWorkflow();
    const canvas = workflow.create(prompt);
    applyProductCanvas(canvas, prompt);
  } catch (error) {
    console.warn(`Product workflow create failed: ${error.message}`);
  }
}

async function runWorkflowEdit() {
  const instruction = document.querySelector("#workflowInstruction")?.value?.trim() || "Add launch details";
  try {
    const workflow = await getProductWorkflow();
    const canvas = workflow.edit(state.workspace.activeCanvasId, instruction);
    applyProductCanvas(canvas, canvas.prompt ?? state.artboard.name);
  } catch (error) {
    console.warn(`Product workflow edit failed: ${error.message}`);
  }
}

async function getProductWorkflow() {
  if (!productWorkflowPromise) {
    productWorkflowPromise = import("./product/visualWorkflow.js").then(({ createVisualWorkflow }) => createVisualWorkflow());
  }
  return productWorkflowPromise;
}

function applyProductCanvas(canvas, prompt) {
  syncActiveCanvas();
  state.artboard = artboardFromDocument(canvas.state, {
    id: canvas.canvasId,
    name: prompt || canvas.prompt || canvas.canvasId,
    provider: canvas.provider || "mock",
  });
  state.workspace.activeCanvasId = state.artboard.id;
  upsertWorkspaceCanvas(state.artboard);
  state.selectedSelector = '[data-node="headline"]';
  state.activeTab = "inspector";
  render();
  saveState();
}

function resetArtboard() {
  localStorage.removeItem(STORAGE_KEY);
  state = normalizeState(createInitialState({ zoom: state.zoom }));
  render();
  saveState();
}

function editableElementFromEvent(event) {
  const target = event.target;
  if (!(target instanceof Element)) return null;
  return target.closest("[data-node]") ?? (target === htmlLayer ? null : target);
}

function selectorForElement(element) {
  const dataNode = element.getAttribute("data-node");
  if (dataNode) return `[data-node="${cssEscape(dataNode)}"]`;
  if (element.id) return `#${cssEscape(element.id)}`;
  const className = [...element.classList].find((name) => !name.startsWith("is-"));
  if (className) return `${element.tagName.toLowerCase()}.${cssEscape(className)}`;
  return domPath(element);
}

function domPath(element) {
  const parts = [];
  let node = element;
  while (node && node !== htmlLayer) {
    const tag = node.tagName.toLowerCase();
    const siblings = [...node.parentElement.children].filter((item) => item.tagName === node.tagName);
    const index = siblings.indexOf(node) + 1;
    parts.unshift(`${tag}:nth-of-type(${index})`);
    node = node.parentElement;
  }
  return parts.join(" > ");
}

function boundsForElement(element) {
  const artboardRect = artboard.getBoundingClientRect();
  const nodeRect = element.getBoundingClientRect();
  const scale = artboardRect.width / state.artboard.width;
  return {
    x: (nodeRect.left - artboardRect.left) / scale,
    y: (nodeRect.top - artboardRect.top) / scale,
    w: nodeRect.width / scale,
    h: nodeRect.height / scale,
  };
}

function backgroundStyle() {
  const bg = state.artboard.background;
  if (bg.kind === "image") return `center / cover no-repeat url("${bg.value}")`;
  return bg.value;
}

function sanitizeHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.content.querySelectorAll("script, iframe, object, embed, link, meta, style").forEach((node) => node.remove());
  template.content.querySelectorAll("*").forEach((node) => {
    for (const attr of [...node.attributes]) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on")) node.removeAttribute(attr.name);
      if ((name === "href" || name === "src") && value.startsWith("javascript:")) node.removeAttribute(attr.name);
    }
  });
  return template.innerHTML.trim();
}

function cleanRuntimeHtml() {
  const clone = htmlLayer.cloneNode(true);
  clone.querySelectorAll("*").forEach((node) => {
    node.classList.remove("is-selected-node", "is-editing-node");
    if (node.getAttribute("class") === "") node.removeAttribute("class");
    node.removeAttribute("contenteditable");
    node.removeAttribute("spellcheck");
  });
  return sanitizeHtml(clone.innerHTML);
}

function scopedCss(css) {
  return css.replace(/(^|})(\s*[^@{}][^{}]*){/g, (match, close, selectors) => {
    const scopedSelectors = selectors
      .split(",")
      .map((selector) => `.html-layer ${selector.trim()}`)
      .join(", ");
    return `${close}${scopedSelectors}{`;
  });
}

function exportCss() {
  return `
    * { box-sizing: border-box; }
    .artboard {
      position: relative;
      overflow: hidden;
      width: ${state.artboard.width}px;
      height: ${state.artboard.height}px;
      background: #101820;
      font-family: Inter, "Microsoft YaHei", Arial, sans-serif;
    }
    .background-layer,
    .html-layer,
    .fusion-layer {
      position: absolute;
      inset: 0;
    }
    .background-layer { background: ${backgroundStyle()}; }
    .html-layer { z-index: 2; }
    .fusion-layer { z-index: 3; pointer-events: none; }
    .fusion-patch {
      position: absolute;
      display: grid;
      place-items: center;
      border: 2px dashed rgba(250,204,21,.8);
      background: rgba(16,24,32,.18);
      color: #facc15;
      font: 800 14px Inter, Arial, sans-serif;
    }
    ${scopedCss(state.artboard.css)}
  `;
}

function remember(action, note) {
  state.artboard.history.push({ at: new Date().toISOString(), action, note });
  state.artboard.history = state.artboard.history.slice(-40);
}

function createInitialState(options = {}) {
  const artboardDocument = createArtboardFromTemplate();
  return {
    zoom: options.zoom ?? 0.68,
    activeTab: "inspector",
    selectedSelector: '[data-node="headline"]',
    artboard: artboardDocument,
    workspace: {
      activeCanvasId: artboardDocument.id,
      canvases: [canvasRecordFromArtboard(artboardDocument)],
    },
  };
}

function normalizeState(value) {
  const next = value ?? createInitialState();
  ensureArtboardFields(next.artboard);
  next.workspace ??= {
    activeCanvasId: next.artboard.id,
    canvases: [canvasRecordFromArtboard(next.artboard)],
  };
  next.workspace.canvases = Array.isArray(next.workspace.canvases) ? next.workspace.canvases : [];
  if (!next.workspace.canvases.some((canvas) => canvas.canvasId === next.artboard.id)) {
    next.workspace.canvases.push(canvasRecordFromArtboard(next.artboard));
  }
  next.workspace.activeCanvasId ??= next.artboard.id;
  return next;
}

function ensureArtboardFields(artboardDocument) {
  artboardDocument.type ??= "cowart-html";
  artboardDocument.version ??= 2;
  artboardDocument.kind ??= "poster";
  artboardDocument.mode ??= "preview";
  artboardDocument.width ??= ARTBOARD_WIDTH;
  artboardDocument.height ??= ARTBOARD_HEIGHT;
  artboardDocument.background ??= structuredClone(defaultArtboard.background);
  artboardDocument.html ??= defaultHtml;
  artboardDocument.css ??= defaultCss;
  artboardDocument.fusionPatches ??= [];
  artboardDocument.history ??= [];
  artboardDocument.meta ??= structuredClone(defaultArtboard.meta);
}

function createArtboardFromTemplate() {
  const artboardDocument = structuredClone(defaultArtboard);
  artboardDocument.id = makeId("artboard");
  artboardDocument.history = [
    {
      at: new Date().toISOString(),
      action: "created",
      note: "Started from the default HTML compositor template.",
    },
  ];
  return artboardDocument;
}

function artboardFromDocument(document, options = {}) {
  const artboardDocument = {
    ...structuredClone(defaultArtboard),
    ...structuredClone(document),
    id: options.id ?? document.id ?? makeId("artboard"),
    name: options.name ?? document.name ?? "Product canvas",
    type: "cowart-html",
    mode: "preview",
    width: document.width ?? ARTBOARD_WIDTH,
    height: document.height ?? ARTBOARD_HEIGHT,
    meta: {
      ...structuredClone(defaultArtboard.meta),
      ...(document.meta ?? {}),
      provider: options.provider ?? document.meta?.provider ?? "mock",
    },
  };
  ensureArtboardFields(artboardDocument);
  artboardDocument.history = [
    ...(Array.isArray(document.history) ? document.history : []),
    {
      at: new Date().toISOString(),
      action: "workflow-import",
      note: "Loaded from product workflow.",
    },
  ].slice(-40);
  return artboardDocument;
}

function canvasRecordFromArtboard(artboardDocument) {
  return {
    canvasId: artboardDocument.id,
    name: artboardDocument.name,
    updatedAt: new Date().toISOString(),
    artboard: structuredClone(artboardDocument),
  };
}

function syncActiveCanvas() {
  if (!state.workspace) return;
  upsertWorkspaceCanvas(state.artboard);
}

function upsertWorkspaceCanvas(artboardDocument) {
  const record = canvasRecordFromArtboard(artboardDocument);
  const index = state.workspace.canvases.findIndex((canvas) => canvas.canvasId === record.canvasId);
  if (index === -1) {
    state.workspace.canvases.push(record);
  } else {
    state.workspace.canvases[index] = record;
  }
}

function switchWorkspaceCanvas(canvasId) {
  syncActiveCanvas();
  const record = state.workspace.canvases.find((canvas) => canvas.canvasId === canvasId);
  if (!record) return;
  state.workspace.activeCanvasId = canvasId;
  state.artboard = structuredClone(record.artboard);
  ensureArtboardFields(state.artboard);
  state.selectedSelector = '[data-node="headline"]';
  render();
  saveState();
}

function deleteWorkspaceCanvas(canvasId) {
  if (!canvasId) return;
  state.workspace.canvases = state.workspace.canvases.filter((canvas) => canvas.canvasId !== canvasId);
  if (state.workspace.canvases.length === 0) {
    const replacement = createArtboardFromTemplate();
    state.workspace.canvases.push(canvasRecordFromArtboard(replacement));
  }
  const nextCanvas = state.workspace.canvases[0];
  state.workspace.activeCanvasId = nextCanvas.canvasId;
  state.artboard = structuredClone(nextCanvas.artboard);
  ensureArtboardFields(state.artboard);
  state.selectedSelector = '[data-node="headline"]';
  render();
  saveState();
}

function migrateState(saved) {
  if (!saved) return null;
  if (saved.artboard?.version === 2) {
    warnOnRenderFingerprintMismatch(saved.artboard);
    return saved;
  }
  return null;
}

function warnOnRenderFingerprintMismatch(artboardDocument) {
  const result = validateRenderFingerprint(artboardDocument);
  if (result.status === "mismatch") {
    console.warn(result.warning);
  }
}

function loadState() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function saveState() {
  if (!sourceDirty) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}

function selectElementContents(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function downloadDataUrl(url, fileName) {
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  link.click();
}

function makeId(prefix) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "") || "html-canvas";
}

function cssEscape(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', "&quot;");
}
