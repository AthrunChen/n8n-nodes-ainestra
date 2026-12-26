import { runAinestraOperation } from "../../lib/client.mjs";

export const AINESTRA_NODE_DESCRIPTION = {
  displayName: "Ainestra Cloud",
  name: "ainestraCloud",
  group: ["transform"],
  version: 1,
  subtitle: '={{$parameter["operation"]}}',
  description:
    "Unified Chat (with 429/5xx failover), Image, Async Video, Async Music, Async 3D, and live public model pricing via Ainestra Cloud",
  defaults: {
    name: "Ainestra Cloud",
  },
  inputs: ["main"],
  outputs: ["main"],
  credentials: [
    {
      name: "ainestraCloudApi",
      required: false,
    },
  ],
  properties: [
    {
      displayName: "Operation",
      name: "operation",
      type: "options",
      noDataExpression: true,
      options: [
        { name: "Chat Completion (with Failover)", value: "chatCompletion" },
        { name: "Generate Image", value: "imageGenerate" },
        { name: "Estimate Video Cost", value: "videoEstimate" },
        { name: "Submit Async Video", value: "videoSubmit" },
        { name: "Check Video Status", value: "videoStatus" },
        { name: "Submit Async Music (Suno/FlowMusic/MiniMax)", value: "musicSubmit" },
        { name: "Check Music Status", value: "musicStatus" },
        { name: "Submit Async 3D (Tripo/HiTem3D/Trellis)", value: "threedSubmit" },
        { name: "Check 3D Status", value: "threedStatus" },
        { name: "List Public Pricing (No Auth)", value: "publicCatalog" },
      ],
      default: "chatCompletion",
    },
    {
      displayName: "Model",
      name: "model",
      type: "string",
      default: "deepseek-v4-pro",
      description:
        "2026-12 Frontier models: claude-opus-5-6, claude-sonnet-5-6, gpt-6.3-astra, gpt-6.2-sol, gemini-4-carbon, gemini-3.8-flash, deepseek-v4-pro, deepseek-v4.1-flash, glm-5.3-flash, kimi-k3, qwen-3.8-max, minimax-m3, gpt-image-2.6-sunburst, gpt-image-2.6-flare, seedance-2.0-mini-720p, kling-v3-pro, suno-v6, flowmusic-v1, tripo-h-v3.1-text-to-3d, tripo-p-p2",
    },
    {
      displayName: "Fallback Model (On 429/5xx)",
      name: "fallbackModel",
      type: "string",
      default: "",
      description: "Optional chat failover model (e.g. glm-5.3-flash or deepseek-v4.1-flash) triggered automatically on HTTP 429 or 5xx.",
    },
    {
      displayName: "Prompt",
      name: "prompt",
      type: "string",
      typeOptions: { rows: 4 },
      default: "",
    },
    {
      displayName: "System Prompt",
      name: "systemPrompt",
      type: "string",
      default: "",
    },
    {
      displayName: "Task ID",
      name: "taskId",
      type: "string",
      default: "",
      description: "Async task ID returned by Submit Async Video / Music / 3D.",
    },
    {
      displayName: "Max Cost Guard (USD)",
      name: "maxCostUsd",
      type: "string",
      default: "",
      description: "Optional X-Max-Cost USD ceiling for async media generation.",
    },
    {
      displayName: "Idempotency Key",
      name: "idempotencyKey",
      type: "string",
      default: "",
      description: "Optional Idempotency-Key to prevent duplicate async media charges on retry.",
    },
  ],
};

export class AinestraCloud {
  description = AINESTRA_NODE_DESCRIPTION;

  async execute(thisArg) {
    const ctx = thisArg || this;
    const items = ctx.getInputData();
    const creds = (await ctx.getCredentials("ainestraCloudApi").catch(() => ({}))) || {};
    const out = [];

    for (let i = 0; i < items.length; i++) {
      const operation = ctx.getNodeParameter("operation", i);
      const result = await runAinestraOperation({
        operation,
        apiKey: creds.apiKey,
        baseUrl: creds.baseUrl,
        params: {
          model: ctx.getNodeParameter("model", i, "deepseek-v4-pro"),
          fallbackModel: ctx.getNodeParameter("fallbackModel", i, ""),
          prompt: ctx.getNodeParameter("prompt", i, ""),
          systemPrompt: ctx.getNodeParameter("systemPrompt", i, ""),
          taskId: ctx.getNodeParameter("taskId", i, ""),
          maxCostUsd: ctx.getNodeParameter("maxCostUsd", i, ""),
          idempotencyKey: ctx.getNodeParameter("idempotencyKey", i, ""),
        },
      });
      out.push({ json: result });
    }
    return [out];
  }
}
