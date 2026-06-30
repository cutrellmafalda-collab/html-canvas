import { getPathToNode, leafNodeIds } from "../core/execution/executionGraph.js";

/**
 * @typedef {Object} CompositorAPI
 * @property {(prompt: string, region?: Object) => {assetId: string, placeholderImage: string, provider: "mock"}} generateBackground
 * @property {(request: {selector: string, sourceText: string, prompt: string, region: Object}) => Object} generateFusionPatch
 * @property {(selector: string, newText: string) => {selector: string, html: string, document: Object}} updateHtmlNode
 * @property {(document?: Object) => {nodes: Array<Object>, selectableElements: Array<Object>, patchCandidates: Array<Object>}} analyzeCanvas
 * @property {(graph: Object) => {hotPaths: Array<Object>, branchPoints: Array<Object>, redundantMutations: Array<Object>, optimizationSuggestions: Array<string>, provider: "mock"}} analyzeExecutionGraph
 */

let activeDocument = {
  html: "",
  css: "",
  fusionPatches: [],
};

export function setCompositorDocument(document) {
  activeDocument = cloneDocument(document);
  return cloneDocument(activeDocument);
}

export function getCompositorDocument() {
  return cloneDocument(activeDocument);
}

export function generateBackground(prompt, region = {}) {
  return {
    assetId: deterministicId("mock-bg", { prompt, region }),
    placeholderImage: placeholderSvg(prompt, region),
    provider: "mock",
  };
}

export function generateFusionPatch({ selector, sourceText, prompt, region }) {
  return {
    id: deterministicId("mock-fusion", { selector, sourceText, prompt, region }),
    type: "mock-ai-fusion-patch",
    selector,
    sourceSelector: selector,
    sourceText: String(sourceText ?? ""),
    prompt: String(prompt ?? ""),
    region: normalizeRegion(region),
    visible: true,
    provider: "mock",
  };
}

export function updateHtmlNode(selector, newText) {
  activeDocument = {
    ...activeDocument,
    html: updateHtmlSource(activeDocument.html, selector, String(newText ?? "")),
  };
  return {
    selector,
    html: activeDocument.html,
    document: cloneDocument(activeDocument),
  };
}

export function analyzeCanvas(document = activeDocument) {
  const html = String(document?.html ?? "");
  const nodes = parseHtmlNodes(html);
  const selectableElements = nodes
    .map((node) => ({
      selector: selectorForNode(node),
      tag: node.tag,
      text: node.text,
    }))
    .filter((node) => node.selector);
  const patchCandidates = selectableElements.filter((node) => /^(h1|h2|h3|p|span|strong|button|div)$/i.test(node.tag));

  return {
    nodes,
    selectableElements,
    patchCandidates,
  };
}

export function analyzeExecutionGraph(graph) {
  const mutationCounts = new Map();
  const signatureCounts = new Map();
  const branchPoints = [];

  for (const node of graph.nodes.values()) {
    const type = mutationType(node.mutation);
    if (type !== "root") {
      mutationCounts.set(type, (mutationCounts.get(type) ?? 0) + 1);
      const signature = mutationSignature(node.mutation);
      signatureCounts.set(signature, [...(signatureCounts.get(signature) ?? []), node.id]);
    }
    if (node.children.length > 1) {
      branchPoints.push({
        nodeId: node.id,
        children: [...node.children],
      });
    }
  }

  const hotPaths = [...mutationCounts.entries()]
    .map(([type, count]) => ({ mutationType: type, count }))
    .sort((a, b) => b.count - a.count || a.mutationType.localeCompare(b.mutationType));
  const redundantMutations = [...signatureCounts.entries()]
    .filter(([, nodeIds]) => nodeIds.length > 1)
    .map(([signature, nodeIds]) => ({ signature, nodeIds }));

  return {
    hotPaths,
    branchPoints,
    redundantMutations,
    optimizationSuggestions: mockOptimizationSuggestions(graph, branchPoints, redundantMutations),
    provider: "mock",
  };
}

/** @type {CompositorAPI} */
export const compositorAPI = {
  generateBackground,
  generateFusionPatch,
  updateHtmlNode,
  analyzeCanvas,
  analyzeExecutionGraph,
};

export default compositorAPI;

function updateHtmlSource(html, selector, newText) {
  if (globalThis.DOMParser && globalThis.XMLSerializer) {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(`<body>${html}</body>`, "text/html");
    const node = parsed.body.querySelector(selector);
    if (!node) return html;
    node.textContent = newText;
    return parsed.body.innerHTML.trim();
  }

  const selectorMatch =
    selector.match(/^\[data-node=["']([^"']+)["']\]$/) ??
    selector.match(/^#([a-zA-Z0-9_-]+)$/) ??
    selector.match(/^\.([a-zA-Z0-9_-]+)$/);
  if (!selectorMatch) return html;

  const [prefix, value] = selector.startsWith("[data-node")
    ? ["data-node", selectorMatch[1]]
    : selector.startsWith("#")
      ? ["id", selectorMatch[1]]
      : ["class", selectorMatch[1]];
  const attrPattern =
    prefix === "class"
      ? `(?=[^>]*\\bclass=["'][^"']*\\b${escapeRegex(value)}\\b[^"']*["'])`
      : `(?=[^>]*\\b${prefix}=["']${escapeRegex(value)}["'])`;
  const pattern = new RegExp(`(<([a-zA-Z0-9-]+)\\b${attrPattern}[^>]*>)([\\s\\S]*?)(<\\/\\2>)`);
  return html.replace(pattern, (_match, open, _tag, _content, close) => `${open}${escapeHtml(newText)}${close}`);
}

function parseHtmlNodes(html) {
  const nodes = [];
  const tagPattern = /<([a-zA-Z0-9-]+)\b([^>]*)>/g;
  let match;
  while ((match = tagPattern.exec(html))) {
    const [source, tag, attrs] = match;
    if (source.startsWith("</")) continue;
    const node = {
      tag: tag.toLowerCase(),
      attrs: parseAttrs(attrs),
      text: textForTag(html, tag, tagPattern.lastIndex),
    };
    nodes.push(node);
  }
  return nodes;
}

function parseAttrs(attrs) {
  const parsed = {};
  const attrPattern = /([a-zA-Z0-9:-]+)(?:=["']([^"']*)["'])?/g;
  let match;
  while ((match = attrPattern.exec(attrs))) {
    parsed[match[1]] = match[2] ?? "";
  }
  return parsed;
}

function textForTag(html, tag, contentStart) {
  const close = new RegExp(`</${escapeRegex(tag)}>`, "i");
  const rest = html.slice(contentStart);
  const closeMatch = close.exec(rest);
  if (!closeMatch) return "";
  return rest
    .slice(0, closeMatch.index)
    .replace(/<[^>]+>/g, "")
    .trim();
}

function mutationType(mutation = {}) {
  return String(mutation.type ?? mutation.action ?? "unknown");
}

function mutationSignature(mutation = {}) {
  return JSON.stringify({
    type: mutationType(mutation),
    path: mutation.path ?? mutation.selector ?? mutation.sourceSelector ?? null,
    value: mutation.value ?? mutation.sourceText ?? null,
  });
}

function mockOptimizationSuggestions(graph, branchPoints, redundantMutations) {
  const suggestions = [];
  if (branchPoints.length > 0) {
    suggestions.push("Mock: review branch points before exporting final variants.");
  }
  if (redundantMutations.length > 0) {
    suggestions.push("Mock: consider squashing repeated equivalent mutations.");
  }

  const leaves = leafNodeIds(graph);
  const longestPath = leaves.reduce((longest, leafId) => {
    const path = getPathToNode(graph, leafId);
    return path.length > longest.length ? path : longest;
  }, []);
  if (longestPath.length > 4) {
    suggestions.push("Mock: long mutation paths may benefit from a checkpoint.");
  }

  return suggestions.length ? suggestions : ["Mock: execution graph looks compact."];
}

function selectorForNode(node) {
  if (node.attrs["data-node"]) return `[data-node="${cssEscape(node.attrs["data-node"])}"]`;
  if (node.attrs.id) return `#${cssEscape(node.attrs.id)}`;
  if (node.attrs.class) return `.${cssEscape(node.attrs.class.split(/\s+/)[0])}`;
  return node.tag;
}

function normalizeRegion(region = {}) {
  return {
    x: numberOrZero(region.x),
    y: numberOrZero(region.y),
    w: numberOrZero(region.w ?? region.width),
    h: numberOrZero(region.h ?? region.height),
  };
}

function numberOrZero(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

function deterministicId(prefix, value) {
  const input = JSON.stringify(value, Object.keys(flattenKeys(value)).sort());
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${prefix}-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function flattenKeys(value, keys = {}) {
  if (!value || typeof value !== "object") return keys;
  for (const key of Object.keys(value)) {
    keys[key] = true;
    flattenKeys(value[key], keys);
  }
  return keys;
}

function placeholderSvg(prompt, region) {
  const width = Math.max(1, numberOrZero(region.w ?? region.width) || 720);
  const height = Math.max(1, numberOrZero(region.h ?? region.height) || 405);
  const label = escapeHtml(String(prompt || "Mock background"));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#172033"/><text x="50%" y="50%" fill="#facc15" font-family="Arial" font-size="24" text-anchor="middle">MOCK: ${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function cloneDocument(document) {
  return JSON.parse(JSON.stringify(document ?? {}));
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
