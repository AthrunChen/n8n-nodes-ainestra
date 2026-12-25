import { runAinestraOperation } from "../../lib/client.mjs";

export const AINESTRA_NODE_DESCRIPTION = {
  displayName: "Ainestra Cloud",
  name: "ainestraCloud",
  group: ["transform"],
  version: 1,
  subtitle: '={{$parameter["operation"]}}',
  description:
    "Unified Chat, Image, Async Video, and live public model pricing via Ainestra Cloud",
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
        { name: "Chat Completion", value: "chatCompletion" },
        { name: "Generate Image", value: "imageGenerate" },
        { name: "Estimate Video Cost", value: "videoEstimate" },
        { name: "Submit Async Video", value: "videoSubmit" },
        { name: "Check Video Status", value: "videoStatus" },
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
        "Flagship models: deepseek-v4-pro, claude-fable-5, claude-opus-4-8, gpt-5.6-sol, glm-5.2, kimi-k3, gpt-image-2.6, sora-2",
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
      description: "Video task ID returned by Submit Async Video.",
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
          prompt: ctx.getNodeParameter("prompt", i, ""),
          systemPrompt: ctx.getNodeParameter("systemPrompt", i, ""),
          taskId: ctx.getNodeParameter("taskId", i, ""),
        },
      });
      out.push({ json: result });
    }
    return [out];
  }
}
