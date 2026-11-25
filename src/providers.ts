/**
 * Third-party model providers selectable on the options page.
 *
 * `openai` providers expose an OpenAI-compatible API under `baseURL`
 * (`/chat/completions`, `/models`). `anthropic` uses the official Anthropic SDK.
 * `defaultModel` is a widely used current model (checked against each provider's
 * model list in Nov 2026); users can type any other ID.
 * Every endpoint listed here allows cross-origin requests from web pages,
 * which matters because requests are sent from content scripts.
 */
export const PROVIDERS = {
  ANTHROPIC: {
    name: 'Anthropic Claude',
    protocol: 'anthropic',
    baseURL: 'https://api.anthropic.com',
    defaultModel: 'claude-opus-5-5',
    modelsURL: 'https://platform.claude.com/docs/en/about-claude/models/overview',
    keyURL: 'https://platform.claude.com/settings/keys',
  },
  GEMINI: {
    name: 'Google Gemini',
    protocol: 'openai',
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-3.8-flash',
    modelsURL: 'https://aistudio.google.com/docs/models',
    keyURL: 'https://aistudio.google.com/apikey',
  },
  DEEPSEEK: {
    name: 'DeepSeek',
    protocol: 'openai',
    baseURL: 'https://api.deepseek.com',
    defaultModel: 'deepseek-flash',
    modelsURL: 'https://api-docs.deepseek.com/quick_start/pricing',
    keyURL: 'https://platform.deepseek.com/api_keys',
  },
  OPENROUTER: {
    name: 'OpenRouter',
    protocol: 'openai',
    baseURL: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-6.2-sol',
    modelsURL: 'https://openrouter.ai/models',
    keyURL: 'https://openrouter.ai/keys',
  },
  XAI: {
    name: 'xAI Grok',
    protocol: 'openai',
    baseURL: 'https://api.x.ai/v1',
    defaultModel: 'grok-4.7',
    modelsURL: 'https://docs.x.ai/docs/models',
    keyURL: 'https://console.x.ai',
  },
  MISTRAL: {
    name: 'Mistral',
    protocol: 'openai',
    baseURL: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    modelsURL: 'https://docs.mistral.ai/getting-started/models/models_overview/',
    keyURL: 'https://console.mistral.ai/api-keys',
  },
  GROQ: {
    name: 'Groq',
    protocol: 'openai',
    baseURL: 'https://api.groq.com/openai/v1',
    defaultModel: 'openai/gpt-oss-120b',
    modelsURL: 'https://console.groq.com/docs/models',
    keyURL: 'https://console.groq.com/keys',
  },
  QWEN: {
    name: 'Qwen (DashScope)',
    protocol: 'openai',
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen3.7-plus',
    modelsURL: 'https://help.aliyun.com/zh/model-studio/models',
    keyURL: 'https://bailian.console.aliyun.com/?tab=model#/api-key',
  },
  MOONSHOT: {
    name: 'Moonshot Kimi',
    protocol: 'openai',
    baseURL: 'https://api.moonshot.cn/v1',
    defaultModel: 'kimi-k3',
    modelsURL: 'https://platform.kimi.com/docs/pricing/chat',
    keyURL: 'https://platform.moonshot.cn/console/api-keys',
  },
  SILICONFLOW: {
    name: 'SiliconFlow',
    protocol: 'openai',
    baseURL: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-V3.2',
    modelsURL: 'https://cloud.siliconflow.cn/models',
    keyURL: 'https://cloud.siliconflow.cn/account/ak',
  },
}

export const isProvider = (name: string) => Object.prototype.hasOwnProperty.call(PROVIDERS, name)

/** Model settings for the built-in OpenAI choices */
export const OPENAI_DEFAULT_MODEL = 'gpt-6.2-sol'
export const OPENAI_MODELS_URL = 'https://developers.openai.com/api/docs/models'
export const AZURE_MODELS_URL =
  'https://learn.microsoft.com/azure/ai-foundry/openai/concepts/models'
