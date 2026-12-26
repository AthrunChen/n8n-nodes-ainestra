export const DEFAULT_BASE_URL = "https://api.ainestracloud.com/v1";
export const PUBLIC_PRICING_PATH = "/api/v1/pricing/public";
export const SIGNUP_URL =
  "https://api.ainestracloud.com/home?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra";

export function normalizeBaseUrl(rawUrl) {
  const clean = String(rawUrl || DEFAULT_BASE_URL).trim();
  return (clean || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

export function resolveOriginRoot(baseUrl) {
  const norm = normalizeBaseUrl(baseUrl);
  return norm.endsWith("/v1") ? norm.slice(0, -3) : norm;
}

function buildOptionalGuardHeaders(params = {}) {
  const extra = {};
  if (params.idempotencyKey && String(params.idempotencyKey).trim()) {
    extra["Idempotency-Key"] = String(params.idempotencyKey).trim();
  }
  if (params.maxCostUsd !== undefined && params.maxCostUsd !== null && params.maxCostUsd !== "") {
    const n = Number(params.maxCostUsd);
    if (Number.isFinite(n) && n > 0) extra["X-Max-Cost"] = String(n);
  }
  return extra;
}

/** Strict allowlist for unauthenticated public pricing (strips all internal group labels/IDs). */
export function sanitizePublicPricing(raw) {
  const data = raw && typeof raw === "object" && raw.data ? raw.data : raw;
  if (!data || !Array.isArray(data.models)) {
    throw new Error("Invalid public pricing payload: missing models array");
  }
  const models = data.models
    .filter((m) => m && typeof m.name === "string" && m.name.trim())
    .map((m) => ({
      name: m.name.trim(),
      provider: String(m.provider || "Unknown").trim(),
      platform: String(m.platform || "openai").trim().toLowerCase(),
      source_usd_per_million: {
        input: m.source_usd_per_million?.input ?? null,
        output: m.source_usd_per_million?.output ?? null,
        cache_read: m.source_usd_per_million?.cache_read ?? null,
      },
      gateway_cny_per_million: {
        input: m.gateway_cny_per_million?.input ?? null,
        output: m.gateway_cny_per_million?.output ?? null,
        cache_read: m.gateway_cny_per_million?.cache_read ?? null,
      },
      savings_percent:
        m.savings_percent !== undefined && m.savings_percent !== null
          ? Math.round(Number(m.savings_percent) * 100) / 100
          : null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    catalog_updated_at: String(data.price_catalog_updated_at || "unknown"),
    model_count: models.length,
    models,
  };
}

export async function runAinestraOperation({
  operation,
  apiKey = "",
  baseUrl = DEFAULT_BASE_URL,
  params = {},
  fetchImpl = globalThis.fetch,
}) {
  const base = normalizeBaseUrl(baseUrl);
  const needsAuth = operation !== "publicCatalog";
  const key = String(apiKey || "").trim();
  if (needsAuth && !key) {
    throw new Error(
      `Missing Ainestra API key for operation '${operation}'. Create a unified key at ${SIGNUP_URL}`
    );
  }

  const headers = {
    Accept: "application/json",
    ...(needsAuth ? { Authorization: `Bearer ${key}`, "Content-Type": "application/json" } : {}),
  };

  if (operation === "publicCatalog") {
    const resp = await fetchImpl(`${resolveOriginRoot(base)}${PUBLIC_PRICING_PATH}`, {
      method: "GET",
      headers,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching public catalog`);
    return sanitizePublicPricing(await resp.json());
  }

  if (operation === "chatCompletion") {
    const messages = [];
    if (params.systemPrompt) messages.push({ role: "system", content: String(params.systemPrompt) });
    messages.push({ role: "user", content: String(params.prompt || "") });
    const primaryModel = String(params.model || "deepseek-v4-pro").trim();
    const fallbackModel = String(params.fallbackModel || "").trim();

    const invokeChat = (modelName) =>
      fetchImpl(`${base}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: modelName,
          messages,
          temperature: params.temperature ?? 0.3,
          max_tokens: params.maxTokens ?? 1024,
        }),
      });

    let resp = await invokeChat(primaryModel);
    let failoverUsed = false;
    let primaryStatus = resp.status;
    let usedModel = primaryModel;

    if (!resp.ok && fallbackModel && fallbackModel !== primaryModel && (resp.status === 429 || resp.status >= 500)) {
      resp = await invokeChat(fallbackModel);
      failoverUsed = true;
      usedModel = fallbackModel;
    }
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /chat/completions`);
    const json = await resp.json();
    return {
      text: json?.choices?.[0]?.message?.content ?? "",
      model: json?.model ?? usedModel,
      failover_used: failoverUsed,
      primary_status: primaryStatus,
      usage: json?.usage ?? null,
    };
  }

  if (operation === "imageGenerate") {
    const resp = await fetchImpl(`${base}/images/generations`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: params.model || "gpt-image-2.6-sunburst",
        prompt: String(params.prompt || ""),
        size: params.size || "1024x1024",
        n: 1,
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /images/generations`);
    const json = await resp.json();
    const first = json?.data?.[0] || {};
    return {
      url: first.url || "",
      has_b64_json: Boolean(first.b64_json),
      revised_prompt: first.revised_prompt || params.prompt || "",
    };
  }

  if (operation === "videoEstimate") {
    const resp = await fetchImpl(`${base}/videos/estimate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: params.model || "seedance-2.0-mini-720p",
        prompt: String(params.prompt || ""),
        duration: Number(params.duration ?? 5),
        aspect_ratio: params.aspectRatio || "16:9",
        resolution: params.resolution || "720p",
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /videos/estimate`);
    return resp.json();
  }

  if (operation === "videoSubmit") {
    const resp = await fetchImpl(`${base}/videos`, {
      method: "POST",
      headers: { ...headers, ...buildOptionalGuardHeaders(params) },
      body: JSON.stringify({
        model: params.model || "seedance-2.0-mini-720p",
        prompt: String(params.prompt || ""),
        duration: Number(params.duration ?? 5),
        aspect_ratio: params.aspectRatio || "16:9",
        resolution: params.resolution || "720p",
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /videos`);
    return resp.json();
  }

  if (operation === "videoStatus") {
    const taskId = String(params.taskId || "").trim();
    if (!taskId) throw new Error("Missing taskId for videoStatus operation");
    const resp = await fetchImpl(`${base}/videos/${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /videos/${taskId}`);
    return resp.json();
  }

  if (operation === "musicSubmit") {
    const resp = await fetchImpl(`${base}/music/generations`, {
      method: "POST",
      headers: { ...headers, ...buildOptionalGuardHeaders(params) },
      body: JSON.stringify({
        model: params.model || "suno-v6",
        prompt: String(params.prompt || ""),
        instrumental: Boolean(params.instrumental ?? false),
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /music/generations`);
    return resp.json();
  }

  if (operation === "musicStatus") {
    const taskId = String(params.taskId || "").trim();
    if (!taskId) throw new Error("Missing taskId for musicStatus operation");
    const resp = await fetchImpl(`${base}/music/tasks/${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /music/tasks/${taskId}`);
    return resp.json();
  }

  if (operation === "threedSubmit") {
    const resp = await fetchImpl(`${base}/3d/generations`, {
      method: "POST",
      headers: { ...headers, ...buildOptionalGuardHeaders(params) },
      body: JSON.stringify({
        model: params.model || "tripo-h-v3.1-text-to-3d",
        prompt: String(params.prompt || ""),
        ...(params.imageUrl ? { image_url: String(params.imageUrl).trim() } : {}),
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /3d/generations`);
    return resp.json();
  }

  if (operation === "threedStatus") {
    const taskId = String(params.taskId || "").trim();
    if (!taskId) throw new Error("Missing taskId for threedStatus operation");
    const resp = await fetchImpl(`${base}/3d/tasks/${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status} from /3d/tasks/${taskId}`);
    return resp.json();
  }

  throw new Error(`Unsupported Ainestra operation: ${operation}`);
}
