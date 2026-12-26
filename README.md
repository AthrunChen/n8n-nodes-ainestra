# n8n-nodes-ainestra

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node 20+](https://img.shields.io/badge/Node-20%2B-339933.svg)](./package.json)

Community **n8n** node definition (10 operations) and **7 zero-install, ready-to-import n8n workflow JSON templates** for connecting n8n automations to [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra) — covering multi-model Chat with automatic **429/5xx failover** (`Claude 5.6`, `GPT-6.3`, `Gemini 4`, `DeepSeek V4.1`, `GLM 5.3`, `Kimi K3`, `Qwen 3.8 Max`), batch Image generation (`gpt-image-2.6-sunburst`/`flare`), pre-flight Video cost quoting + async polling (`seedance-2.0-mini-720p`, `kling-v3-pro`), **Async Music (`suno-v6`, `flowmusic-v1`)**, **Async 3D GLB (`tripo-h-v3.1-text-to-3d`)** with `X-Max-Cost` & `Idempotency-Key` budget guards, and zero-key daily public pricing digests.

> **Live Pricing & Cache Benchmarks**: [https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/benchmarks/](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/benchmarks/)  
> **Live Multimodal Benchmarks**: [https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/benchmarks/)  
> **Live MCP Discovery Benchmarks**: [https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/](https://athrunchen.github.io/mcp-and-agent-gateway-field-guide/benchmarks/)  
> **Official API Docs**: [docs.ainestracloud.com](https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra)

---

## 7 Ready-to-Import n8n Workflow Templates (Zero npm Install Needed)

Import any file from [`templates/`](./templates/) directly via **n8n → Workflows → Import from File** (all templates read `$env.AINESTRA_API_KEY` so no secrets ever touch workflow JSONs):

| Template | Use Case | Auth Needed |
| --- | --- | :---: |
| [`01-multi-model-chat-with-failover.json`](./templates/01-multi-model-chat-with-failover.json) | Webhook API calling `deepseek-v4-pro` with automatic fallback to `glm-5.3-flash` | `AINESTRA_API_KEY` |
| [`02-batch-blog-cover-image-generator.json`](./templates/02-batch-blog-cover-image-generator.json) | LLM prompt refiner → `gpt-image-2.6-sunburst` (`1536x1024`) editorial cover generator | `AINESTRA_API_KEY` |
| [`03-async-video-quote-and-poll-pipeline.json`](./templates/03-async-video-quote-and-poll-pipeline.json) | Pre-flight `POST /v1/videos/estimate` → async `POST /v1/videos` → timed status poll | `AINESTRA_API_KEY` |
| [`04-daily-public-pricing-digest.json`](./templates/04-daily-public-pricing-digest.json) | Daily 09:00 schedule fetching unauthenticated `/api/v1/pricing/public` + sanitized summary | None |
| [`05-prompt-eval-arena-comparison.json`](./templates/05-prompt-eval-arena-comparison.json) | Parallel 3-model arena comparing `claude-sonnet-5-6`, `gpt-6.3-astra`, and `deepseek-v4-pro` | `AINESTRA_API_KEY` |
| [`06-short-drama-storyboard-video-bgm-pipeline.json`](./templates/06-short-drama-storyboard-video-bgm-pipeline.json) | **NEW v1.1** — Short-drama pipeline: `claude-sonnet-5-6` shot script → `gpt-image-2.6-sunburst` keyframe + `seedance-2.0-mini-720p` quote → `suno-v6` BGM with `X-Max-Cost` & `Idempotency-Key` | `AINESTRA_API_KEY` |
| [`07-ecommerce-poster-to-3d-glb-pipeline.json`](./templates/07-ecommerce-poster-to-3d-glb-pipeline.json) | **NEW v1.1** — E-commerce product poster (`gpt-image-2.6-flare`) → async 3D GLB mesh (`tripo-h-v3.1-text-to-3d`) with `X-Max-Cost` & `Idempotency-Key` + status poll | `AINESTRA_API_KEY` |

---

## Quick Setup (Self-Hosted n8n)

1. Export your Ainestra Cloud key in n8n's environment (or Docker Compose `environment:`):
   ```bash
   export AINESTRA_API_KEY="your_api_key_here"
   ```
   Get an API key at [Ainestra Cloud](https://api.ainestracloud.com/home?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra).
2. Download or clone this repository and import any template from `templates/`:
   ```bash
   git clone https://github.com/AthrunChen/n8n-nodes-ainestra.git
   ```
3. Run offline unit tests and workflow schema validation anytime:
   ```bash
   cd n8n-nodes-ainestra
   npm test && npm run validate:templates
   ```

---

## 中文快速使用说明

1. 无需发布/安装第三方 npm 包：直接在自托管 n8n 中选择 **导入工作流 JSON**，载入 `templates/` 下 **7 套**即用模板即可一键运行。
2. 在 n8n 环境变量中配置 `AINESTRA_API_KEY`（模板 `04` 公开价格日报无需密钥即可运行），避免在工作流 JSON 中保存明文凭据；音乐与 3D 模板内置 `X-Max-Cost` 预算上限与 `Idempotency-Key` 幂等防重扣。
3. 模板完整覆盖多模型主备容错、批量文章配图、视频先估价再异步轮询、短剧分镜+BGM 流水线、电商海报转 3D GLB 资产与三模型前沿并行评测。

---

## Related Open-Source Ecosystem

- [comfyui-ainestra-nodes v1.1](https://github.com/AthrunChen/comfyui-ainestra-nodes) — 7 ComfyUI multimodal custom nodes (Prompt with 429 failover, Image, Video, Music, 3D) & 5 drag-and-drop workflows
- [dify-plugin-ainestra](https://marketplace.dify.ai/plugins/athrunchen/ainestra) — Official Dify Marketplace plugin & 1-click DSL templates
- [ainestra-multimodal-mcp v1.3](https://github.com/AthrunChen/ainestra-multimodal-mcp) — Official MCP Registry & multi-arch GHCR Docker server
