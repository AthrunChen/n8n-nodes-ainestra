export class AinestraCloudApi {
  name = "ainestraCloudApi";
  displayName = "Ainestra Cloud API";
  documentationUrl =
    "https://docs.ainestracloud.com/?utm_source=github&utm_medium=oss&utm_campaign=n8n-nodes-ainestra";

  properties = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      description: "Your unified Ainestra Cloud API key (used as Bearer token).",
    },
    {
      displayName: "Base URL",
      name: "baseUrl",
      type: "string",
      default: "https://api.ainestracloud.com/v1",
      required: true,
      description: "OpenAI-compatible base URL.",
    },
  ];

  authenticate = {
    type: "generic",
    properties: {
      headers: {
        Authorization: "={{ 'Bearer ' + $credentials.apiKey }}",
      },
    },
  };

  test = {
    request: {
      baseURL: "={{ $credentials.baseUrl }}",
      url: "/models",
      method: "GET",
    },
  };
}
