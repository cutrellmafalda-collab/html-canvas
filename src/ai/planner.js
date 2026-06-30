import { addExecutionNode, createExecutionGraph } from "../core/execution/executionGraph.js";

const ROOT_ID = "planner-root";

export function generateExecutionGraph(prompt, context = {}) {
  const intents = analyzePrompt(prompt, context);
  const nodes = [
    {
      id: ROOT_ID,
      mutation: {
        type: "root",
        target: "document",
        payload: {},
      },
      parents: [],
    },
  ];

  let parentId = ROOT_ID;
  intents.forEach((intent, index) => {
    const node = {
      id: `plan-${String(index + 1).padStart(3, "0")}-${intent.type}`,
      mutation: mutationForIntent(intent, context),
      parents: [parentId],
    };
    nodes.push(node);
    parentId = node.id;
  });

  return {
    nodes,
    rootId: ROOT_ID,
  };
}

export function toExecutionGraph(plannerGraph) {
  const root = plannerGraph.nodes.find((node) => node.id === plannerGraph.rootId);
  const graph = createExecutionGraph({
    rootId: plannerGraph.rootId,
    rootMutation: root?.mutation ?? { type: "root", target: "document", payload: {} },
    timestamp: 0,
  });

  plannerGraph.nodes
    .filter((node) => node.id !== plannerGraph.rootId)
    .forEach((node, index) => {
      addExecutionNode(graph, node.mutation, {
        id: node.id,
        parents: node.parents,
        timestamp: index + 1,
      });
    });

  return graph;
}

export function analyzePrompt(prompt, context = {}) {
  const value = String(prompt ?? "").trim();
  const intents = [];

  if (isBackgroundPrompt(value)) {
    intents.push({
      type: "background_change",
      prompt: value,
    });
  }

  const titleText = titleTextFromPrompt(value);
  if (titleText) {
    intents.push({
      type: "html_edit",
      text: titleText,
    });
  }

  if (isFusionPatchPrompt(value)) {
    intents.push({
      type: "patch_create",
      selector: context.selectedSelector ?? '[data-node="headline"]',
      sourceText: context.sourceText ?? titleText ?? "标题",
      effect: fusionEffectFromPrompt(value),
    });
  }

  return intents.length
    ? intents
    : [
        {
          type: "html_edit",
          text: value || "Untitled",
        },
      ];
}

function mutationForIntent(intent, context) {
  if (intent.type === "background_change") {
    return {
      type: "background_change",
      target: "background",
      payload: {
        assetId: "mock-bg-tech-poster",
        kind: "mock",
        name: "Mock tech poster background",
        prompt: intent.prompt,
        value: "linear-gradient(135deg, #0f172a 0%, #164e63 48%, #22d3ee 100%)",
      },
    };
  }

  if (intent.type === "html_edit") {
    const nodeId = context.titleNodeId ?? "planner-title";
    return {
      type: "html_edit",
      target: "html",
      payload: {
        operation: "append_node",
        tag: "h1",
        selector: `[data-node="${nodeId}"]`,
        text: intent.text,
        html: `<h1 data-node="${nodeId}">${escapeHtml(intent.text)}</h1>`,
      },
    };
  }

  return {
    type: "patch_create",
    target: "fusionPatches",
    payload: {
      id: `mock-patch-${slug(intent.effect)}-${slug(intent.selector)}`,
      sourceSelector: intent.selector,
      selector: intent.selector,
      sourceText: intent.sourceText,
      prompt: `Mock ${intent.effect} fusion patch for ${intent.sourceText}`,
      region: context.region ?? { x: 80, y: 120, w: 520, h: 120 },
      visible: true,
      provider: "mock",
    },
  };
}

function isBackgroundPrompt(prompt) {
  return /背景/.test(prompt) && /(生成|创建|科技感|海报)/.test(prompt);
}

function isFusionPatchPrompt(prompt) {
  return /(霓虹|发光|艺术字|融合|fusion)/i.test(prompt) && /(标题|文字|字)/.test(prompt);
}

function titleTextFromPrompt(prompt) {
  const match = prompt.match(/添加标题[：:]\s*(.+)$/);
  return match?.[1]?.trim() ?? "";
}

function fusionEffectFromPrompt(prompt) {
  if (/霓虹/.test(prompt) && /发光/.test(prompt)) return "neon-glow";
  if (/霓虹/.test(prompt)) return "neon";
  if (/发光/.test(prompt)) return "glow";
  return "fusion";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function slug(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/(^-|-$)/g, "") || "item";
}
