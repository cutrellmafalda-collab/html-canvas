export function createRenderFingerprint(document) {
  const payload = stableStringify(normalizeRenderInput(document));
  return `render-v1-${hashString(payload)}`;
}

export function withRenderFingerprint(document) {
  const exported = cloneDocument(document);
  exported.renderFingerprint = createRenderFingerprint(exported);
  return exported;
}

export function validateRenderFingerprint(document) {
  if (!document?.renderFingerprint) {
    return {
      ok: true,
      status: "missing",
      expected: createRenderFingerprint(document),
      actual: null,
      warning: null,
    };
  }

  const expected = createRenderFingerprint(document);
  const ok = expected === document.renderFingerprint;
  return {
    ok,
    status: ok ? "match" : "mismatch",
    expected,
    actual: document.renderFingerprint,
    warning: ok
      ? null
      : `Render fingerprint mismatch: expected ${expected}, got ${document.renderFingerprint}.`,
  };
}

function normalizeRenderInput(document = {}) {
  return {
    backgroundAssetId: backgroundAssetId(document.background),
    html: String(document.html ?? ""),
    css: String(document.css ?? ""),
    fusionPatches: normalizeFusionPatches(document.fusionPatches),
    layout: normalizeLayout(document),
  };
}

function backgroundAssetId(background = {}) {
  return String(
    background.assetId ??
      background.id ??
      background.asset ??
      background.name ??
      background.value ??
      "background:none",
  );
}

function normalizeFusionPatches(patches = []) {
  return patches
    .map((patch, index) => ({
      order: Number.isFinite(patch.order) ? patch.order : index,
      id: patch.id ?? null,
      type: patch.type ?? null,
      selector: patch.sourceSelector ?? patch.selector ?? null,
      sourceText: patch.sourceText ?? "",
      assetId: patch.assetId ?? patch.fusionPatchAssetId ?? null,
      prompt: patch.prompt ?? "",
      visible: patch.visible !== false,
      region: normalizeRegion(patch.region),
    }))
    .sort((a, b) => a.order - b.order || String(a.id).localeCompare(String(b.id)));
}

function normalizeRegion(region = {}) {
  return {
    x: normalizeNumber(region.x),
    y: normalizeNumber(region.y),
    w: normalizeNumber(region.w ?? region.width),
    h: normalizeNumber(region.h ?? region.height),
  };
}

function normalizeLayout(document = {}) {
  const layout = document.layout ?? {};
  const position = document.position ?? {};
  const size = document.size ?? {};
  return {
    x: normalizeNumber(layout.x ?? position.x ?? document.x),
    y: normalizeNumber(layout.y ?? position.y ?? document.y),
    width: normalizeNumber(layout.width ?? size.width ?? size.w ?? document.width),
    height: normalizeNumber(layout.height ?? size.height ?? size.h ?? document.height),
  };
}

function normalizeNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashString(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function cloneDocument(document) {
  return JSON.parse(JSON.stringify(document ?? {}));
}
