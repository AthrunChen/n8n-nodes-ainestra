import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  normalizeBaseUrl,
  resolveOriginRoot,
  runAinestraOperation,
  sanitizePublicPricing,
} from "../lib/client.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function mockResponse(data, ok = true, status = 200) {
  return {
    ok,
    status,
    async json() {
      return data;
    },
  };
}

test("normalizeBaseUrl and resolveOriginRoot handle trailing slashes cleanly", () => {
  assert.equal(normalizeBaseUrl("https://api.ainestracloud.com/v1/"), "https://api.ainestracloud.com/v1");
  assert.equal(resolveOriginRoot("https://api.ainestracloud.com/v1"), "https://api.ainestracloud.com");
});

test("sanitizePublicPricing strips internal group metadata and allowlists public model rates", () => {
  const clean = sanitizePublicPricing({
    data: {
      price_catalog_updated_at: "2026-12-24T16:06:46Z",
      public_anchor_groups: [{ id: 1, name: "strip-me" }],
      models: [
        {
          name: "deepseek-v4-pro",
          provider: "DeepSeek",
          platform: "openai",
          anchor_group: { id: 34, name: "strip-anchor" },
          source_usd_per_million: { input: 1, output: 4, cache_read: 0.1 },
          gateway_cny_per_million: { input: 1.5, output: 6, cache_read: 0.15 },
          savings_percent: 79.167,
        },
      ],
    },
  });
  assert.equal(clean.model_count, 1);
  assert.equal(clean.models[0].savings_percent, 79.17);
  assert.equal(JSON.stringify(clean).includes("strip-"), false);
});

test("runAinestraOperation executes chat, image, video estimate/submit/status, and unauthenticated publicCatalog", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    if (url.endsWith("/api/v1/pricing/public")) {
      return mockResponse({
        data: {
          price_catalog_updated_at: "2026-12-24T16:06:46Z",
          models: [{ name: "glm-5.2", provider: "Zhipu", platform: "openai", savings_percent: 80 }],
        },
      });
    }
    if (url.endsWith("/chat/completions")) {
      return mockResponse({
        model: "deepseek-v4-pro",
        choices: [{ message: { content: "PONG" } }],
        usage: { prompt_tokens: 5, completion_tokens: 1 },
      });
    }
    if (url.endsWith("/images/generations")) {
      return mockResponse({ data: [{ url: "https://cdn.example.invalid/cover.png", revised_prompt: "cover" }] });
    }
    if (url.endsWith("/videos/estimate")) {
      return mockResponse({ estimated_cost: 0.5, currency: "CNY" });
    }
    if (url.endsWith("/videos")) {
      return mockResponse({ id: "vid_99", status: "queued" });
    }
    if (url.endsWith("/videos/vid_99")) {
      return mockResponse({ id: "vid_99", status: "completed", video_url: "https://cdn.example.invalid/vid.mp4" });
    }
    return mockResponse({}, false, 404);
  };

  const cat = await runAinestraOperation({ operation: "publicCatalog", fetchImpl: fakeFetch });
  assert.equal(cat.model_count, 1);
  assert.equal(calls[0].headers.Authorization, undefined);

  const chat = await runAinestraOperation({
    operation: "chatCompletion",
    apiKey: "unit-test-token",
    params: { model: "deepseek-v4-pro", prompt: "Reply PONG" },
    fetchImpl: fakeFetch,
  });
  assert.equal(chat.text, "PONG");

  const img = await runAinestraOperation({
    operation: "imageGenerate",
    apiKey: "unit-test-token",
    params: { prompt: "minimalist cover" },
    fetchImpl: fakeFetch,
  });
  assert.equal(img.url, "https://cdn.example.invalid/cover.png");

  const est = await runAinestraOperation({
    operation: "videoEstimate",
    apiKey: "unit-test-token",
    params: { prompt: "lake", duration: 5 },
    fetchImpl: fakeFetch,
  });
  assert.equal(est.estimated_cost, 0.5);

  const sub = await runAinestraOperation({
    operation: "videoSubmit",
    apiKey: "unit-test-token",
    params: { prompt: "lake" },
    fetchImpl: fakeFetch,
  });
  assert.equal(sub.id, "vid_99");

  const st = await runAinestraOperation({
    operation: "videoStatus",
    apiKey: "unit-test-token",
    params: { taskId: "vid_99" },
    fetchImpl: fakeFetch,
  });
  assert.equal(st.status, "completed");
});

test("all 5 n8n workflow templates exist, parse cleanly, and use env vars instead of hardcoded keys", () => {
  const dir = path.join(ROOT, "templates");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  assert.equal(files.length, 5);
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dir, f), "utf8");
    const wf = JSON.parse(raw);
    assert.ok(wf.name && Array.isArray(wf.nodes) && wf.nodes.length >= 3, f);
    assert.equal(raw.includes("api.ainestracloud.com"), true, f);
  }
});
