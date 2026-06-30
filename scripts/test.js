import { registerApiTests } from "./test/api.test.js";
import { registerConvergenceTests } from "./test/convergence.test.js";
import { registerExecutionGraphTests } from "./test/executionGraph.test.js";
import { registerPlannerTests } from "./test/planner.test.js";
import { registerProductTests } from "./test/product.test.js";
import { registerRenderFingerprintTests } from "./test/render.test.js";

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function createDocument() {
  return {
    background: {
      kind: "gradient",
      name: "Default no-text atmosphere",
      value: "linear-gradient(150deg, #101820 0%, #173042 48%, #0f766e 100%)",
    },
    html: '<section data-node="poster"><h1 data-node="headline">招聘</h1></section>',
    css: ".poster { width: 720px; height: 1280px; }",
    fusionPatches: [],
    history: [{ action: "created", note: "Created test document." }],
  };
}

function createFusionPatch({ id, selector, sourceText, region }) {
  return {
    id,
    selector,
    sourceText,
    region,
  };
}

function keyPaths(value, prefix = "") {
  if (Array.isArray(value)) {
    const paths = [prefix];
    if (value.length > 0) {
      paths.push(...keyPaths(value[0], `${prefix}[]`));
    }
    return paths;
  }
  if (value && typeof value === "object") {
    const paths = [prefix].filter(Boolean);
    for (const key of Object.keys(value).sort()) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      paths.push(...keyPaths(value[key], nextPrefix));
    }
    return paths;
  }
  return [prefix];
}

function sameKeyShape(a, b) {
  return JSON.stringify(keyPaths(a).sort()) === JSON.stringify(keyPaths(b).sort());
}

function sanitizeHtml(html) {
  return String(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*[^\s>]+/gi, "")
    .replace(/\s+(href|src)\s*=\s*"javascript:[^"]*"/gi, "")
    .replace(/\s+(href|src)\s*=\s*'javascript:[^']*'/gi, "")
    .replace(/\s+(href|src)\s*=\s*javascript:[^\s>]+/gi, "");
}

test("JSON schema contains required compositor keys", () => {
  const document = createDocument();
  for (const key of ["background", "html", "css", "fusionPatches", "history"]) {
    assert(Object.hasOwn(document, key), `missing key: ${key}`);
  }
});

test("fusion patch object has required shape", () => {
  const patch = createFusionPatch({
    id: "fusion-001",
    selector: '[data-node="headline"]',
    sourceText: "招聘",
    region: { x: 86, y: 176, w: 548, h: 117 },
  });

  assert(typeof patch.id === "string" && patch.id.length > 0, "id must be a non-empty string");
  assert(typeof patch.selector === "string" && patch.selector.length > 0, "selector must be a non-empty string");
  assert(typeof patch.sourceText === "string", "sourceText must be a string");
  assert(patch.region && typeof patch.region === "object", "region must be an object");
  for (const key of ["x", "y", "w", "h"]) {
    assert(Number.isFinite(patch.region[key]), `region.${key} must be finite`);
  }
});

test("export/import JSON round-trip keeps deep key shape", () => {
  const document = createDocument();
  document.fusionPatches.push(
    createFusionPatch({
      id: "fusion-001",
      selector: '[data-node="headline"]',
      sourceText: "招聘",
      region: { x: 86, y: 176, w: 548, h: 117 },
    }),
  );

  const exported = JSON.stringify(document);
  const imported = JSON.parse(exported);
  assert(sameKeyShape(document, imported), "round-trip key shape changed");
});

test("sanitizer removes script, inline events, and javascript URLs", () => {
  const dirty =
    '<section onclick="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)" onmouseover=\'alert(2)\'>Click</a></section>';
  const clean = sanitizeHtml(dirty);

  assert(!/<script/i.test(clean), "script tag was not removed");
  assert(!/onclick/i.test(clean), "onclick handler was not removed");
  assert(!/onmouseover/i.test(clean), "inline event handler was not removed");
  assert(!/javascript:/i.test(clean), "javascript: URL was not removed");
});

registerRenderFingerprintTests(test, assert);
registerExecutionGraphTests(test, assert);
registerPlannerTests(test, assert);
registerConvergenceTests(test, assert);
registerApiTests(test, assert);
registerProductTests(test, assert);

let passed = 0;
let failed = 0;

for (const { name, fn } of tests) {
  try {
    fn();
    passed += 1;
    console.log(`${name}: PASS`);
  } catch (error) {
    failed += 1;
    console.log(`${name}: FAIL`);
    console.log(`  ${error.message}`);
  }
}

console.log(`PASS: ${passed} / ${tests.length}`);
console.log(`FAIL: ${failed} / ${tests.length}`);

if (failed > 0) {
  process.exitCode = 1;
}
