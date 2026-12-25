# n8n-nodes-ainestra

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node 20+](https://img.shields.io/badge/Node-20%2B-339933.svg)](./package.json)

Community **n8n** node definition and **5 zero-install, ready-to-import n8n workflow JSON templates** for connecting n8n automations to [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra) — covering multi-model Chat with automatic failover (`Claude`, `GPT`, `DeepSeek`, `GLM`, `Kimi`), batch Image generation, pre-flight Video cost quoting + async polling, and zero-key daily public pricing digests.

> **Live Pricing & Coding Agent Handbook**: [https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/](https://athrunchen.github.io/ai-api-pricing-and-coding-agent-handbook/)  
> **Multimodal API Playbook**: [https://athrunchen.github.io/multimodal-ai-workflow-playbook/](https://athrunchen.github.io/multimodal-ai-workflow-playbook/)  
> **Official API Docs**: [docs.ainestracloud.com](https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra)

---

## 5 Ready-to-Import n8n Workflow Templates (Zero npm Install Needed)

Import any file from [`templates/`](./templates/) directly via **n8n → Workflows → Import from File** (all templates read `$env.AINESTRA_API_KEY` so no secrets ever touch workflow JSONs):

| Template | Use Case | Auth Needed |
| --- | --- | :---: |
| [`01-multi-model-chat-with-failover.json`](./templates/01-multi-model-chat-with-failover.json) | Webhook API calling `deepseek-v4-pro` with automatic fallback to `glm-5.2` | `AINESTRA_API_KEY` |
| [`02-batch-blog-cover-image-generator.json`](./templates/02-batch-blog-cover-image-generator.json) | LLM prompt refiner → `gpt-image-2.6` (`1536x1024`) editorial cover generator | `AINESTRA_API_KEY` |
| [`03-async-video-quote-and-poll-pipeline.json`](./templates/03-async-video-quote-and-poll-pipeline.json) | Pre-flight `POST /v1/videos/estimate` → async `POST /v1/videos` → timed status poll | `AINESTRA_API_KEY` |
| [`04-daily-public-pricing-digest.json`](./templates/04-daily-public-pricing-digest.json) | Daily 09:00 schedule fetching unauthenticated `/api/v1/pricing/public` + sanitized summary | None |
| [`05-prompt-eval-arena-comparison.json`](./templates/05-prompt-eval-arena-comparison.json) | Parallel 3-model arena comparing `claude-fable-5`, `gpt-5.6-sol`, and `deepseek-v4-pro` | `AINESTRA_API_KEY` |

---

## Quick Setup (Self-Hosted n8n)

1. Export your Ainestra Cloud key in n8n's environment (or Docker Compose `environment:`):
   ```bash
   export AINESTRA_API_KEY="your_api_key_here"
   ```
   Get an API key at [Ainestra Cloud](https://ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra).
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

1. 无需发布/安装第三方 npm 包：直接在自托管 n8n 中选择 **导入工作流 JSON**，载入 `templates/` 下 5 套即用模板即可使用。
2. 在 n8n 环境变量中配置 `AINESTRA_API_KEY`（模板 `04` 公开价格日报无需密钥即可运行），避免在工作流 JSON 中保存明文凭据。
3. 模板完整覆盖多模型主备容错、批量文章配图、视频先估价再异步轮询、每日公开模型报价摘要与三模型并行评测。

---

## Related Open-Source Ecosystem

- [comfyui-ainestra-nodes](https://github.com/AthrunChen/comfyui-ainestra-nodes) — ComfyUI multimodal custom nodes (Prompt, Image, Video, Public Catalog)
- [ainestra-multimodal-mcp](https://github.com/AthrunChen/ainestra-multimodal-mcp) — MCP server for Image, Video, Music & 3D generation
- [ai-api-pricing-and-coding-agent-handbook](https://github.com/AthrunChen/ai-api-pricing-and-coding-agent-handbook) — Live AI API pricing & Coding Agent troubleshooting mirror
- [multimodal-ai-workflow-playbook](https://github.com/AthrunChen/multimodal-ai-workflow-playbook) — Multimodal AI workflow & polling playbook mirror
