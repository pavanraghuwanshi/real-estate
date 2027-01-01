import Anthropic from "@anthropic-ai/sdk";
import { lookup } from "dns/promises";
import { isIP, BlockList } from "net";
import { getAiProvider, type AiModelOption, type AiProvider, type AiProviderId } from "@/lib/ai/providers";

/** Talks to the AI platform an agency connected, with that agency's own key. */

export interface AiConnection {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AiInput {
  system: string;
  prompt: string;
  /** Sent only to platforms that read PDFs themselves. */
  pdf?: { name: string; base64: string };
  /** JPEG pictures, each with the label the prompt refers to. */
  images?: Array<{ label: string; base64: string }>;
}

/** Message is safe to show to staff. `status` is what our own API should answer. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly status = 502,
    /** Status the AI platform answered with. */
    readonly upstream?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

const LIST_TIMEOUT = 20_000;
const GENERATE_TIMEOUT = 280_000;
const MAX_OUTPUT_TOKENS = 32_000;

/* ------------------------------------------------------------------ */
/* Custom addresses                                                    */
/* ------------------------------------------------------------------ */

const privateRanges = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) {
  privateRanges.addSubnet(net, bits, "ipv4");
}

export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 4) return privateRanges.check(ip, "ipv4");
  const v6 = ip.toLowerCase();
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return privateRanges.check(mapped[1], "ipv4");
  // public IPv6 is 2000::/3; everything else is local, link-local or special
  return !/^[23][0-9a-f]{3}:/.test(v6);
}

/** Checks the format of a custom address; returns it without a trailing slash. */
export function cleanBaseUrl(value: unknown): string {
  let url: URL;
  try {
    url = new URL(String(value ?? "").trim());
  } catch {
    throw new AiError("Enter the platform's API address, e.g. https://api.example.com/v1", 400);
  }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new AiError("The API address must start with https:// and contain only the address", 400);
  }
  return url.href.replace(/\/+$/, "").replace(/\/chat\/completions$/, "");
}

/** A custom address must not point into the server's own network. */
async function assertPublicHost(baseUrl: string) {
  const host = new URL(baseUrl).hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host }]
    : await lookup(host, { all: true }).catch(() => {
        throw new AiError("That API address could not be found. Please check it.", 400);
      });
  if (addresses.some((a) => isPrivateAddress(a.address))) {
    throw new AiError("That API address is not a public address", 400);
  }
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/** Turns a platform's answer into something the agency can act on. */
export function describeAiFailure(
  provider: AiProvider,
  status: number | undefined,
  detail: string,
  apiKey = "",
): AiError {
  const text = (apiKey ? detail.split(apiKey).join("[key]") : detail).replace(/\s+/g, " ").trim().slice(0, 240);
  const name = provider.name;
  if (status === 402 || /insufficient[_ ](quota|balance|credit)|credit balance|billing|payment required/i.test(detail)) {
    return new AiError(`Your ${name} account has no credit or billing is not set up. Add credit on ${name}, then try again.`, 402, status);
  }
  if (status === 401 || status === 403 || /api[_ ]key[_ ](not[_ ]valid|invalid)|(invalid|incorrect) api key/i.test(detail)) {
    return new AiError(`${name} did not accept this API key. Check the key, or create a new one.`, 400, status);
  }
  if (status === 404) {
    return new AiError(`${name} could not find this model or address. Choose another model in AI Integration.`, 400, status);
  }
  if (status === 413) return new AiError(`This brochure is too big for ${name}. Try a smaller PDF.`, 400, status);
  if (status === 429) {
    return new AiError(`${name} is limiting requests on your account right now. Wait a minute and try again.`, 429, status);
  }
  if (status && status >= 500) return new AiError(`${name} is not available right now. Please try again shortly.`, 502, status);
  return new AiError(`${name} could not process the request${text ? `: ${text}` : "."}`, 502, status);
}

function toAiError(provider: AiProvider, error: unknown, apiKey: string): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIUserAbortError) {
    return new AiError(`${provider.name} took too long to answer. The model may be busy: try again, or choose another model.`, 504);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AiError(`Could not reach ${provider.name}. Please try again.`);
  }
  if (error instanceof Anthropic.APIError) {
    return describeAiFailure(provider, error.status, error.message, apiKey);
  }
  const name = error instanceof Error ? error.name : "";
  if (name === "TimeoutError" || name === "AbortError") {
    return new AiError(`${provider.name} took too long to answer. The model may be busy: try again, or choose another model.`, 504);
  }
  return new AiError(`Could not reach ${provider.name}. Please try again.`);
}

/* ------------------------------------------------------------------ */
/* Requests                                                            */
/* ------------------------------------------------------------------ */

async function call(
  provider: AiProvider,
  apiKey: string,
  url: string,
  options: { body?: unknown; timeout: number },
): Promise<any> {
  const res = await fetch(url, {
    method: options.body ? "POST" : "GET",
    headers: {
      ...(provider.api === "gemini" ? { "x-goog-api-key": apiKey } : { Authorization: `Bearer ${apiKey}` }),
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    // a redirect would carry the key, or the request, somewhere unchecked
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(options.timeout),
  });
  const raw = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(raw);
  } catch {
    /* not JSON: handled below */
  }
  if (!res.ok) {
    const e = json?.error ?? json?.[0]?.error ?? json;
    const detail = [e?.code, e?.type, typeof e === "string" ? e : e?.message].filter((v) => typeof v === "string").join(" ");
    throw describeAiFailure(provider, res.status, detail, apiKey);
  }
  if (!json) throw new AiError(`${provider.name} sent an answer that could not be read. Check the API address.`);
  return json;
}

function resolve(connection: Pick<AiConnection, "provider" | "baseUrl">) {
  const provider = getAiProvider(connection.provider);
  if (!provider) throw new AiError("Choose an AI platform", 400);
  return { provider, base: provider.id === "custom" ? cleanBaseUrl(connection.baseUrl) : provider.baseUrl };
}

const NOT_CHAT =
  /embed|whisper|tts|audio|speech|transcri|realtime|image|imagen|dall-e|sora|veo|moderation|guard|rerank|ocr|live|search|instruct|codex|computer-use|robotics|aqa/i;

/** Checks the key and lists the models it can use, best first where known. */
export async function listAiModels(connection: Omit<AiConnection, "model">): Promise<AiModelOption[]> {
  const { provider, base } = resolve(connection);
  const { apiKey } = connection;
  try {
    if (provider.api === "claude") {
      const client = new Anthropic({ apiKey, authToken: null, baseURL: base, timeout: LIST_TIMEOUT, maxRetries: 1 });
      const models: AiModelOption[] = [];
      for await (const m of client.models.list({ limit: 100 })) models.push({ id: m.id, name: m.display_name });
      const first = models.findIndex((m) => m.id === "claude-opus-5-6");
      return first > 0 ? [models[first], ...models.filter((_, i) => i !== first)] : models;
    }
    if (provider.id === "custom") await assertPublicHost(base);
    if (provider.api === "gemini") {
      const json = await call(provider, apiKey, `${base}/models?pageSize=1000`, { timeout: LIST_TIMEOUT });
      return (json.models ?? [])
        .filter((m: any) => m.supportedGenerationMethods?.includes("generateContent") && /gemini/.test(m.name) && !NOT_CHAT.test(m.name))
        .map((m: any) => ({ id: String(m.name).replace(/^models\//, ""), name: m.displayName || m.name }));
    }
    // OpenRouter's model list is public, so it says nothing about the key
    if (provider.id === "openrouter") await call(provider, apiKey, `${base}/key`, { timeout: LIST_TIMEOUT });
    const json = await call(provider, apiKey, `${base}/models`, { timeout: LIST_TIMEOUT });
    const list: any[] = Array.isArray(json) ? json : (json.data ?? []);
    return list
      .filter((m) => typeof m?.id === "string")
      .filter((m) =>
        provider.id === "openrouter"
          ? m.architecture?.output_modalities?.includes("text") && m.architecture?.input_modalities?.includes("image")
          : !NOT_CHAT.test(m.id) && (provider.api !== "openai" || /^(gpt-|o\d|chatgpt)/.test(m.id)),
      )
      .sort((a, b) => (Number(b.created) || 0) - (Number(a.created) || 0))
      .map((m) => ({ id: m.id, name: m.name || m.id }));
  } catch (error) {
    throw toAiError(provider, error, apiKey);
  }
}

/** Sends one request and returns the model's text. */
export async function generateAiText(
  connection: AiConnection,
  input: AiInput,
  timeout = GENERATE_TIMEOUT,
): Promise<string> {
  const { provider, base } = resolve(connection);
  const { apiKey, model } = connection;
  const images = (input.images ?? []).slice(0, provider.maxImages);
  try {
    let text = "";
    let cutOff = false;

    if (provider.api === "claude") {
      const client = new Anthropic({ apiKey, authToken: null, baseURL: base, timeout, maxRetries: 1 });
      const content: Anthropic.ContentBlockParam[] = [];
      if (input.pdf) {
        content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: input.pdf.base64 } });
      }
      for (const image of images) {
        content.push({ type: "text", text: image.label });
        content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.base64 } });
      }
      content.push({ type: "text", text: input.prompt });
      const message = await client.messages
        .stream(
          { model, max_tokens: MAX_OUTPUT_TOKENS, system: input.system, messages: [{ role: "user", content }] },
          { signal: AbortSignal.timeout(timeout) },
        )
        .finalMessage();
      if (message.stop_reason === "refusal") throw new AiError("Claude declined to read this file. Try another file.", 422);
      cutOff = message.stop_reason === "max_tokens";
      text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    } else if (provider.api === "openai") {
      const content: unknown[] = [];
      if (input.pdf) {
        content.push({ type: "input_file", filename: input.pdf.name, file_data: `data:application/pdf;base64,${input.pdf.base64}` });
      }
      for (const image of images) {
        content.push({ type: "input_text", text: image.label });
        content.push({ type: "input_image", image_url: `data:image/jpeg;base64,${image.base64}` });
      }
      content.push({ type: "input_text", text: input.prompt });
      const json = await call(provider, apiKey, `${base}/responses`, {
        timeout,
        body: { model, instructions: input.system, input: [{ role: "user", content }], store: false },
      });
      cutOff = json.status === "incomplete";
      text = (json.output ?? [])
        .filter((o: any) => o.type === "message")
        .flatMap((o: any) => o.content ?? [])
        .map((c: any) => (c.type === "output_text" ? c.text : ""))
        .join("");
    } else if (provider.api === "gemini") {
      const parts: unknown[] = [];
      if (input.pdf) parts.push({ inlineData: { mimeType: "application/pdf", data: input.pdf.base64 } });
      for (const image of images) {
        parts.push({ text: image.label }, { inlineData: { mimeType: "image/jpeg", data: image.base64 } });
      }
      parts.push({ text: input.prompt });
      const json = await call(provider, apiKey, `${base}/models/${encodeURIComponent(model)}:generateContent`, {
        timeout,
        body: { systemInstruction: { parts: [{ text: input.system }] }, contents: [{ role: "user", parts }] },
      });
      const candidate = json.candidates?.[0];
      cutOff = candidate?.finishReason === "MAX_TOKENS";
      text = (candidate?.content?.parts ?? []).map((p: any) => (p.thought ? "" : (p.text ?? ""))).join("");
    } else {
      if (provider.id === "custom") await assertPublicHost(base);
      const content = images.length
        ? [
            ...images.flatMap((image) => [
              { type: "text", text: image.label },
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image.base64}` } },
            ]),
            { type: "text", text: input.prompt },
          ]
        : input.prompt;
      const json = await call(provider, apiKey, `${base}/chat/completions`, {
        timeout,
        body: { model, messages: [{ role: "system", content: input.system }, { role: "user", content }] },
      });
      const choice = json.choices?.[0];
      cutOff = choice?.finish_reason === "length";
      const answer = choice?.message?.content;
      text = Array.isArray(answer) ? answer.map((p: any) => p?.text ?? "").join("") : (answer ?? "");
    }

    if (cutOff) throw new AiError("The AI's answer was cut off. Try a shorter brochure or another model.");
    if (!text.trim()) throw new AiError(`${provider.name} sent an empty answer. Try again or choose another model.`);
    return text;
  } catch (error) {
    throw toAiError(provider, error, apiKey);
  }
}
