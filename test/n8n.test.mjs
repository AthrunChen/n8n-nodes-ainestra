import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  SIGNUP_URL,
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
      price_catalog_updated_at: "2026-12-26T07:46:46Z",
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

test("missing API key surfaces attributed UTM signup URL", async () => {
  await assert.rejects(
    () => runAinestraOperation({ operation: "chatCompletion", apiKey: "", params: { prompt: "hi" } }),
    (err) => err.message.includes(SIGNUP_URL)
  );
});

test("chatCompletion automatically fails over to fallbackModel on HTTP 429 or 5xx", async () => {
  const modelsCalled = [];
  const fakeFetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    modelsCalled.push(body.model);
    if (body.model === "claude-sonnet-5-6") {
      return mockResponse({ error: { message: "rate limited" } }, false, 429);
    }
    return mockResponse({
      model: body.model,
      choices: [{ message: { content: "FALLBACK_OK" } }],
      usage: { prompt_tokens: 10, completion_tokens: 2 },
    });
  };
  const res = await runAinestraOperation({
    operation: "chatCompletion",
    apiKey: "unit-test-token",
    params: { model: "claude-sonnet-5-6", fallbackModel: "glm-5.3-flash", prompt: "Ping" },
    fetchImpl: fakeFetch,
  });
  assert.deepEqual(modelsCalled, ["claude-sonnet-5-6", "glm-5.3-flash"]);
  assert.equal(res.text, "FALLBACK_OK");
  assert.equal(res.failover_used, true);
  assert.equal(res.primary_status, 429);
});

test("runAinestraOperation executes chat, image, video, music, 3D (with X-Max-Cost & Idempotency-Key), and publicCatalog", async () => {
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body });
    if (url.endsWith("/api/v1/pricing/public")) {
      return mockResponse({
        data: {
          price_catalog_updated_at: "2026-12-26T07:46:46Z",
          models: [{ name: "glm-5.3-flash", provider: "Zhipu", platform: "openai", savings_percent: 80 }],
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
    if (url.endsWith("/videos/estimate")) return mockResponse({ estimated_cost: 0.5, currency: "CNY" });
    if (url.endsWith("/videos")) return mockResponse({ id: "vid_99", status: "queued" });
    if (url.endsWith("/videos/vid_99")) return mockResponse({ id: "vid_99", status: "completed", video_url: "https://cdn.example.invalid/vid.mp4" });
    if (url.endsWith("/music/generations")) return mockResponse({ id: "mus_42", status: "queued" });
    if (url.endsWith("/music/tasks/mus_42")) return mockResponse({ id: "mus_42", status: "succeeded", audio_url: "https://cdn.example.invalid/bgm.mp3" });
    if (url.endsWith("/3d/generations")) return mockResponse({ id: "mesh_7", status: "queued" });
    if (url.endsWith("/3d/tasks/mesh_7")) return mockResponse({ id: "mesh_7", status: "succeeded", glb_url: "https://cdn.example.invalid/item.glb" });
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
  assert.equal(chat.failover_used, false);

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
    params: { prompt: "lake", maxCostUsd: 0.75, idempotencyKey: "vid-idem-1" },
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

  const musSub = await runAinestraOperation({
    operation: "musicSubmit",
    apiKey: "unit-test-token",
    params: { prompt: "cyberpunk synthwave", instrumental: true, maxCostUsd: 0.5, idempotencyKey: "mus-idem-1" },
    fetchImpl: fakeFetch,
  });
  assert.equal(musSub.id, "mus_42");
  const musCall = calls.find((c) => c.url.endsWith("/music/generations"));
  assert.equal(musCall.headers["X-Max-Cost"], "0.5");
  assert.equal(musCall.headers["Idempotency-Key"], "mus-idem-1");

  const musSt = await runAinestraOperation({
    operation: "musicStatus",
    apiKey: "unit-test-token",
    params: { taskId: "mus_42" },
    fetchImpl: fakeFetch,
  });
  assert.equal(musSt.status, "succeeded");

  const meshSub = await runAinestraOperation({
    operation: "threedSubmit",
    apiKey: "unit-test-token",
    params: { prompt: "matte titanium tumbler", maxCostUsd: 0.8, idempotencyKey: "3d-idem-1" },
    fetchImpl: fakeFetch,
  });
  assert.equal(meshSub.id, "mesh_7");
  const meshCall = calls.find((c) => c.url.endsWith("/3d/generations"));
  assert.equal(meshCall.headers["X-Max-Cost"], "0.8");
  assert.equal(meshCall.headers["Idempotency-Key"], "3d-idem-1");

  const meshSt = await runAinestraOperation({
    operation: "threedStatus",
    apiKey: "unit-test-token",
    params: { taskId: "mesh_7" },
    fetchImpl: fakeFetch,
  });
  assert.equal(meshSt.status, "succeeded");
});

test("all 7 n8n workflow templates exist, parse cleanly, and use env vars instead of hardcoded keys", () => {
  const dir = path.join(ROOT, "templates");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  assert.equal(files.length, 7);
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dir, f), "utf8");
    const wf = JSON.parse(raw);
    assert.ok(wf.name && Array.isArray(wf.nodes) && wf.nodes.length >= 3, f);
    assert.equal(raw.includes("api.ainestracloud.com"), true, f);
    assert.equal(/sk-[A-Za-z0-9]{16,}/.test(raw), false, f);
  }
});
