/**
 * AI platforms an agency can connect with its own API key. Usage is billed by
 * the platform to the agency's account, never to us. Safe for the browser.
 */

export const AI_PROVIDER_IDS = [
  "claude",
  "openai",
  "gemini",
  "openrouter",
  "grok",
  "mistral",
  "groq",
  "deepseek",
  "custom",
] as const;
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];

export interface AiProvider {
  id: AiProviderId;
  name: string;
  company: string;
  description: string;
  /** How requests are sent; "compatible" = OpenAI-style chat completions. */
  api: "claude" | "openai" | "gemini" | "compatible";
  /** Empty for "custom": the agency enters its own. */
  baseUrl: string;
  /** Where the agency creates its key, and where it adds credit. */
  keyUrl: string;
  billingUrl: string;
  /** The platform reads PDF files itself; others get the text and page pictures. */
  readsPdf: boolean;
  /** Most pictures sent in one request. */
  maxImages: number;
  keyPlaceholder: string;
}

export const AI_PROVIDERS: AiProvider[] = [
  {
    id: "claude",
    name: "Claude",
    company: "Anthropic",
    description: "Reads full PDF brochures directly, including scanned pages.",
    api: "claude",
    baseUrl: "https://api.anthropic.com",
    keyUrl: "https://platform.claude.com/settings/keys",
    billingUrl: "https://platform.claude.com/settings/billing",
    readsPdf: true,
    maxImages: 20,
    keyPlaceholder: "sk-ant-…",
  },
  {
    id: "openai",
    name: "ChatGPT (OpenAI)",
    company: "OpenAI",
    description: "Reads full PDF brochures directly, including scanned pages.",
    api: "openai",
    baseUrl: "https://api.openai.com/v1",
    keyUrl: "https://platform.openai.com/api-keys",
    billingUrl: "https://platform.openai.com/settings/organization/billing/overview",
    readsPdf: true,
    maxImages: 20,
    keyPlaceholder: "sk-…",
  },
  {
    id: "gemini",
    name: "Gemini",
    company: "Google",
    description: "Reads full PDF brochures directly, including scanned pages.",
    api: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    keyUrl: "https://aistudio.google.com/apikey",
    billingUrl: "https://ai.google.dev/gemini-api/docs/billing",
    readsPdf: true,
    maxImages: 20,
    keyPlaceholder: "AIza…",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    company: "OpenRouter",
    description: "One key and one balance for models from many companies.",
    api: "compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    keyUrl: "https://openrouter.ai/settings/keys",
    billingUrl: "https://openrouter.ai/settings/credits",
    readsPdf: false,
    maxImages: 20,
    keyPlaceholder: "sk-or-…",
  },
  {
    id: "grok",
    name: "Grok (xAI)",
    company: "xAI",
    description: "Reads the brochure's text and page pictures.",
    api: "compatible",
    baseUrl: "https://api.x.ai/v1",
    keyUrl: "https://console.x.ai",
    billingUrl: "https://console.x.ai",
    readsPdf: false,
    maxImages: 10,
    keyPlaceholder: "xai-…",
  },
  {
    id: "mistral",
    name: "Mistral",
    company: "Mistral AI",
    description: "Reads the brochure's text and, with a vision model, its first pages.",
    api: "compatible",
    baseUrl: "https://api.mistral.ai/v1",
    keyUrl: "https://console.mistral.ai/api-keys",
    billingUrl: "https://admin.mistral.ai/organization/billing",
    readsPdf: false,
    maxImages: 8,
    keyPlaceholder: "API key",
  },
  {
    id: "groq",
    name: "Groq",
    company: "Groq",
    description: "Reads the brochure's text and, with a vision model, its first pages.",
    api: "compatible",
    baseUrl: "https://api.groq.com/openai/v1",
    keyUrl: "https://console.groq.com/keys",
    billingUrl: "https://console.groq.com/settings/billing",
    readsPdf: false,
    maxImages: 5,
    keyPlaceholder: "gsk_…",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    company: "DeepSeek",
    description: "Best for brochures with selectable text, not scanned ones.",
    api: "compatible",
    baseUrl: "https://api.deepseek.com",
    keyUrl: "https://platform.deepseek.com/api_keys",
    billingUrl: "https://platform.deepseek.com/top_up",
    readsPdf: false,
    maxImages: 5,
    keyPlaceholder: "sk-…",
  },
  {
    id: "custom",
    name: "Other AI platform",
    company: "Any OpenAI-compatible service",
    description: "Enter the web address and key of any service with an OpenAI-compatible API.",
    api: "compatible",
    baseUrl: "",
    keyUrl: "",
    billingUrl: "",
    readsPdf: false,
    maxImages: 5,
    keyPlaceholder: "API key",
  },
];

export function getAiProvider(id: unknown): AiProvider | undefined {
  return AI_PROVIDERS.find((p) => p.id === id);
}

/** Saved connection as shown in the browser. The key itself never leaves the server. */
export interface AiConnectionInfo {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  keyLast4: string;
  verifiedAt: string | null;
  lastUsedAt: string | null;
}

export interface AiModelOption {
  id: string;
  name: string;
}
