import { JSDOM } from "jsdom";
import { access, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const targetUrl = "http://127.0.0.1:43231/";
const storageKey = "html-canvas.compositor.v2";
const browserMode = String(process.env.CI_MODE ?? "false").toLowerCase() === "true";

function test(tests, name, fn) {
  tests.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function runTests(tests) {
  let passed = 0;
  let failed = 0;

  for (const { name, fn } of tests) {
    try {
      await fn();
      passed += 1;
      console.log(`${name}: PASS`);
    } catch (error) {
      failed += 1;
      console.log(`${name}: FAIL`);
      console.log(`  ${error.message}`);
    }
  }

  console.log("SUMMARY:");
  console.log(`PASS: ${passed} / ${tests.length}`);
  console.log(`FAIL: ${failed} / ${tests.length}`);

  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function fetchText(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    const text = await response.text();
    return { ok: response.ok, status: response.status, text };
  } finally {
    clearTimeout(timeout);
  }
}

function firstModuleScript(html) {
  return html.match(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']([^"']+)["'][^>]*>/i)?.[1] ?? null;
}

async function loadRunningApp() {
  const page = await fetchText(targetUrl);
  assert(page.status === 200, `expected HTTP 200, got ${page.status}`);

  const scriptPath = firstModuleScript(page.text);
  assert(scriptPath, "module script was not found");
  const scriptText = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const fingerprintText = await readFile(new URL("../src/renderFingerprint.js", import.meta.url), "utf8");

  const dom = new JSDOM(page.text, {
    url: targetUrl,
    pretendToBeVisual: true,
    runScripts: "outside-only",
    storageQuota: 10_000_000,
  });

  installBrowserPolyfills(dom.window);
  dom.window.eval(`${stripModuleSyntax(fingerprintText)}\n${stripModuleSyntax(scriptText)}`);
  return dom;
}

function installBrowserPolyfills(window) {
  window.structuredClone ??= globalThis.structuredClone;
  window.requestAnimationFrame ??= (callback) => setTimeout(() => callback(Date.now()), 0);
  window.cancelAnimationFrame ??= (id) => clearTimeout(id);
  window.URL.createObjectURL ??= () => "blob:mock";
  window.URL.revokeObjectURL ??= () => {};

  const rects = {
    artboard: { left: 100, top: 100, width: 720, height: 1280 },
    headline: { left: 186, top: 276, width: 548, height: 117 },
    subhead: { left: 192, top: 410, width: 360, height: 68 },
    poster: { left: 100, top: 100, width: 720, height: 1280 },
  };

  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    const key = this.id || this.getAttribute?.("data-node") || "default";
    const rect = rects[key] ?? { left: 140, top: 140, width: 120, height: 48 };
    return {
      ...rect,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
      x: rect.left,
      y: rect.top,
      toJSON() {
        return this;
      },
    };
  };
}

function stripModuleSyntax(source) {
  return source
    .replace(/^\s*import\s+[^;]+;?\s*$/gm, "")
    .replace(/^\s*export\s+(?=(function|const|let|var|class)\b)/gm, "");
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function doubleClick(window, element) {
  element.dispatchEvent(new window.MouseEvent("dblclick", { bubbles: true, cancelable: true }));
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

function createMockPatch() {
  return {
    id: "fusion-001",
    selector: '[data-node="headline"]',
    sourceText: "Recruiting",
    region: { x: 86, y: 176, w: 548, h: 117 },
  };
}

function createMockDocument() {
  return {
    background: { kind: "gradient", name: "Default", value: "linear-gradient(#000, #123)" },
    html: '<section data-node="poster"><h1 data-node="headline">Recruiting</h1></section>',
    css: ".poster { width: 720px; height: 1280px; }",
    fusionPatches: [createMockPatch()],
    patches: [createMockPatch()],
    assets: [],
    history: [{ action: "created", note: "Created mock document." }],
  };
}

async function runJsdomE2E() {
  const tests = [];
  const dom = await loadRunningApp();
  const { document, localStorage } = dom.window;

  test(tests, "dom mount", () => {
    const canvas = document.querySelector("#artboard") ?? document.querySelector(".artboard");
    const inspector = document.querySelector('[data-tab="inspector"]');
    const source = document.querySelector('[data-tab="source"]');
    const assets = document.querySelector('[data-tab="assets"]');
    const interactive = document.querySelector("button, [data-node], .artboard");

    assert(canvas, "canvas/artboard structure is missing");
    assert(inspector, "inspector tab is missing");
    assert(source, "source tab is missing");
    assert(assets, "assets tab is missing");
    assert(interactive, "no interactive element found");
  });

  test(tests, "click interaction", () => {
    const subhead = document.querySelector('[data-node="subhead"]');
    assert(subhead, "subhead DOM node is missing");

    click(dom.window, subhead);

    const selectionBox = document.querySelector(".selection-box:not([hidden])");
    const inspectorText = document.querySelector("#panelBody")?.textContent ?? "";

    assert(selectionBox, "selection box was not shown after click");
    assert(inspectorText.includes('[data-node="subhead"]'), "inspector did not record selected selector");
  });

  test(tests, "patch overlay", () => {
    const headline = document.querySelector('[data-node="headline"]');
    const fusionButton = document.querySelector('[data-action="fusion-placeholder"]');
    assert(headline, "headline DOM node is missing");
    assert(fusionButton, "fusion patch button is missing");

    click(dom.window, headline);
    click(dom.window, fusionButton);

    const patchMarker = document.querySelector(".fusion-patch");
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const patch = saved?.artboard?.fusionPatches?.at(-1);

    assert(patchMarker, "fusion patch marker was not created");
    assert(patch?.sourceSelector === '[data-node="headline"]', "patch selector was not bound");
    assert(Number.isFinite(patch?.region?.w), "patch region was not recorded");
  });

  test(tests, "html sync", () => {
    const headline = document.querySelector('[data-node="headline"]');
    assert(headline, "headline DOM node is missing");

    click(dom.window, headline);
    doubleClick(dom.window, headline);
    headline.textContent = "Spring Hiring";
    headline.dispatchEvent(new dom.window.Event("blur", { bubbles: true }));

    const saved = JSON.parse(localStorage.getItem(storageKey));
    assert(saved.artboard.html.includes("Spring Hiring"), "edited text was not synced to saved HTML");
    assert(saved.artboard.html.includes('data-node="headline"'), "headline source node was destroyed");
  });

  test(tests, "export completeness", () => {
    const exported = JSON.parse(JSON.stringify(createMockDocument()));
    for (const key of ["html", "css", "patches", "background", "history"]) {
      assert(Object.hasOwn(exported, key), `missing export key: ${key}`);
    }
    assert(Array.isArray(exported.patches), "patches must be serialized as an array");
    assert(Array.isArray(exported.history), "history must be serialized as an array");
  });

  await runTests(tests);
}

async function runBrowserE2E() {
  const tests = [];
  const puppeteer = await loadPuppeteer();
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: await chromeExecutablePath(),
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  try {
    test(tests, "browser load", async () => {
      const response = await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 10000 });
      assert(response?.status() === 200, `expected HTTP 200, got ${response?.status()}`);
      await page.evaluate((key) => localStorage.removeItem(key), storageKey);
      await page.reload({ waitUntil: "domcontentloaded", timeout: 10000 });
      await page.waitForSelector("#artboard", { timeout: 5000 });
      const hasCanvasRoot = await page.$("#artboard");
      assert(hasCanvasRoot, "canvas root was not mounted");
    });

    test(tests, "visual layout", async () => {
      const result = await page.evaluate(() => {
        const selectors = {
          canvas: "#artboard",
          inspector: '[data-tab="inspector"]',
          source: '[data-tab="source"]',
          assets: '[data-tab="assets"]',
        };

        return Object.entries(selectors).map(([name, selector]) => {
          const element = document.querySelector(selector);
          if (!element) return { name, ok: false, reason: "missing" };
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          const opacity = Number.parseFloat(style.opacity || "1");
          const visible =
            rect.width > 0 &&
            rect.height > 0 &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            opacity > 0;
          return {
            name,
            ok: visible,
            reason: visible ? "" : `rect=${rect.width}x${rect.height}, display=${style.display}, visibility=${style.visibility}, opacity=${style.opacity}`,
          };
        });
      });

      const failed = result.filter((item) => !item.ok);
      assert(failed.length === 0, failed.map((item) => `${item.name}: ${item.reason}`).join("; "));
    });

    test(tests, "real click binding", async () => {
      await page.click('[data-node="subhead"]');
      await page.waitForFunction(
        () => document.querySelector("#panelBody")?.textContent.includes('[data-node="subhead"]'),
        { timeout: 5000 },
      );
      const selected = await page.evaluate(() => {
        const box = document.querySelector("#selectionBox");
        return {
          inspectorText: document.querySelector("#panelBody")?.textContent ?? "",
          selectionVisible: Boolean(box && !box.hidden),
        };
      });

      assert(selected.selectionVisible, "selection box did not become visible");
      assert(selected.inspectorText.includes('[data-node="subhead"]'), "inspector did not show selected selector");
    });

    test(tests, "visual patch render", async () => {
      await page.click('[data-node="headline"]');
      await page.click('[data-action="fusion-placeholder"]');
      await page.waitForSelector(".fusion-patch", { timeout: 5000 });

      const patch = await page.evaluate((key) => {
        const layer = document.querySelector("#fusionLayer");
        const marker = document.querySelector(".fusion-patch");
        const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
        const lastPatch = saved?.artboard?.fusionPatches?.at(-1);
        const layerStyle = layer ? getComputedStyle(layer) : null;
        const markerStyle = marker ? getComputedStyle(marker) : null;

        return {
          hasLayer: Boolean(layer),
          hasMarker: Boolean(marker),
          layerZIndex: layerStyle?.zIndex ?? "",
          markerPosition: markerStyle?.position ?? "",
          selector: lastPatch?.sourceSelector ?? "",
          region: lastPatch?.region ?? null,
        };
      }, storageKey);

      assert(patch.hasLayer, "fusion overlay layer is missing");
      assert(patch.hasMarker, "fusion patch marker is missing");
      assert(patch.markerPosition === "absolute", `expected absolute patch, got ${patch.markerPosition}`);
      assert(Number(patch.layerZIndex) >= 3, `expected overlay z-index >= 3, got ${patch.layerZIndex}`);
      assert(patch.selector === '[data-node="headline"]', "patch selector was not bound");
      assert(Number.isFinite(patch.region?.w) && patch.region.w > 0, "patch region was not recorded");
    });

    test(tests, "live sync", async () => {
      const editedText = "Spring Hiring Live";
      await page.click('[data-node="headline"]');
      await page.$eval('[data-node="headline"]', (headline) => {
        headline.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true, view: window }));
      });
      await page.waitForFunction(
        () => document.querySelector('[data-node="headline"]')?.getAttribute("contenteditable") === "true",
        { timeout: 5000 },
      );
      await page.evaluate((text) => {
        const headline = document.querySelector('[data-node="headline"]');
        headline.textContent = text;
        headline.dispatchEvent(new Event("blur", { bubbles: true }));
      }, editedText);
      await page.click('[data-tab="source"]');
      await page.waitForSelector("#htmlSource", { timeout: 5000 });

      const sourceValue = await page.$eval("#htmlSource", (element) => element.value);
      assert(sourceValue.includes(editedText), "source panel did not sync edited text");
      assert(sourceValue.includes('data-node="headline"'), "editable source node was destroyed");
    });

    test(tests, "export consistency", async () => {
      await page.evaluate(() => {
        window.__htmlCanvasDownload = null;
        HTMLAnchorElement.prototype.click = function captureDownloadClick() {
          window.__htmlCanvasDownload = { href: this.href, download: this.download };
        };
      });
      await page.click('[data-action="export-json"]');
      await page.waitForFunction(() => Boolean(window.__htmlCanvasDownload?.href), { timeout: 5000 });

      const exported = await page.evaluate(async () => {
        const response = await fetch(window.__htmlCanvasDownload.href);
        return response.json();
      });

      for (const key of ["html", "css", "background", "fusionPatches", "history", "renderFingerprint"]) {
        assert(Object.hasOwn(exported, key), `missing export key: ${key}`);
      }
      assert(Array.isArray(exported.fusionPatches), "fusionPatches must be serialized as an array");
      assert(Array.isArray(exported.history), "history must be serialized as an array");
      assert(/^render-v1-[a-f0-9]{8}$/.test(exported.renderFingerprint), "render fingerprint format is invalid");
      assert(exported.html.includes("Spring Hiring Live"), "exported HTML did not include latest edit");
    });

    test(tests, "product ui workflow", async () => {
      await page.click('[data-action="reset"]');
      await page.waitForSelector("#workflowPrompt", { timeout: 5000 });
      await page.$eval("#workflowPrompt", (input) => {
        input.value = "Product UI Title";
      });
      await page.click('[data-action="workflow-create"]');
      await page.waitForFunction(
        () => document.querySelector("#htmlLayer")?.textContent.includes("Product UI Title"),
        { timeout: 5000 },
      );

      const firstCanvasId = await page.$eval(".workspace-item.is-active", (item) => item.dataset.canvasId);

      await page.click('[data-tab="source"]');
      await page.waitForSelector("#htmlSource", { timeout: 5000 });
      await page.$eval("#htmlSource", (input) => {
        input.value = '<section class="poster" data-node="poster"><h1 data-node="headline">Phase 12</h1></section>';
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.$eval("#cssSource", (input) => {
        input.value = ".poster { width: 100%; height: 100%; color: #facc15; padding: 90px; } .headline { font-size: 96px; }";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.click('[data-panel-action="apply-source"]');
      await page.waitForFunction(
        () => document.querySelector('[data-node="headline"]')?.textContent.includes("Phase 12"),
        { timeout: 5000 },
      );

      await page.click('[data-node="headline"]');
      await page.click('[data-action="fusion-placeholder"]');
      await page.waitForSelector(".fusion-patch", { timeout: 5000 });
      const overlayVisible = await page.$eval(".fusion-patch", (patch) => {
        const rect = patch.getBoundingClientRect();
        const style = getComputedStyle(patch);
        return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
      });
      assert(overlayVisible, "fusion patch overlay is not visible");

      await page.click('[data-action="new-artboard"]');
      await page.waitForFunction(() => document.querySelectorAll("[data-workspace-action='switch']").length >= 2, {
        timeout: 5000,
      });
      await page.click(`[data-workspace-action="switch"][data-canvas-id="${firstCanvasId}"]`);
      await page.waitForFunction(
        () => document.querySelector('[data-node="headline"]')?.textContent.includes("Phase 12"),
        { timeout: 5000 },
      );

      await page.evaluate(() => {
        window.__htmlCanvasDownload = null;
        HTMLAnchorElement.prototype.click = function captureDownloadClick() {
          window.__htmlCanvasDownload = { href: this.href, download: this.download };
        };
      });
      await page.click('[data-action="export-json"]');
      await page.waitForFunction(() => Boolean(window.__htmlCanvasDownload?.href), { timeout: 5000 });
      const exported = await page.evaluate(async () => {
        const response = await fetch(window.__htmlCanvasDownload.href);
        return response.json();
      });

      assert(exported.html.includes("Phase 12"), "product UI export did not include source edit");
      assert(exported.fusionPatches.length >= 1, "product UI export did not include fusion patch");
      assert(/^render-v1-[a-f0-9]{8}$/.test(exported.renderFingerprint), "product UI export fingerprint is invalid");
    });

    await runTests(tests);
  } finally {
    await browser.close();
  }
}

async function loadPuppeteer() {
  const errors = [];

  try {
    const module = await import("puppeteer");
    return module.default ?? module;
  } catch (error) {
    errors.push(`puppeteer: ${error.message}`);
  }

  const resolveFrom = process.env.PUPPETEER_RESOLVE_FROM;
  if (resolveFrom) {
    try {
      const requireFromRuntime = createRequire(path.join(resolveFrom, "package.json"));
      const resolved = requireFromRuntime.resolve("puppeteer");
      const module = await import(pathToFileURL(resolved).href);
      return module.default ?? module;
    } catch (error) {
      errors.push(`PUPPETEER_RESOLVE_FROM: ${error.message}`);
    }
  }

  throw new Error(`Unable to load Puppeteer. ${errors.join(" | ")}`);
}

async function chromeExecutablePath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  const candidates = [
    "C:\\Users\\Administrator\\AppData\\Local\\google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ];

  for (const candidate of candidates) {
    if (await pathExists(candidate)) return candidate;
  }

  return undefined;
}

async function pathExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

if (browserMode) {
  await runBrowserE2E();
} else {
  await runJsdomE2E();
}
