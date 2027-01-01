import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanBaseUrl, describeAiFailure, generateAiText, isPrivateAddress, listAiModels } from "@/services/aiClient";
import { AI_PROVIDERS, getAiProvider } from "@/lib/ai/providers";

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const sent = (n = 0) => {
  const [url, init] = fetchMock.mock.calls[n];
  return { url: String(url), headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : null, init };
};
const input = {
  system: "SYS",
  prompt: "PROMPT",
  pdf: { name: "b.pdf", base64: "UERG" },
  images: [{ label: "Photo 1:", base64: "SlBH" }],
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("AI client", () => {
  it("lists every platform with https links", () => {
    for (const p of AI_PROVIDERS.filter((x) => x.id !== "custom")) {
      for (const url of [p.baseUrl, p.keyUrl, p.billingUrl]) expect(url).toMatch(/^https:\/\//);
    }
  });

  it("sends PDFs to OpenAI and reads the answer", async () => {
    fetchMock.mockResolvedValue(
      json({ status: "completed", output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: "{}" }] }] }),
    );
    expect(await generateAiText({ provider: "openai", apiKey: "k1", model: "gpt-x" }, input)).toBe("{}");
    const { url, headers, body } = sent();
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(headers.get("authorization")).toBe("Bearer k1");
    expect(body.input[0].content[0]).toEqual({ type: "input_file", filename: "b.pdf", file_data: "data:application/pdf;base64,UERG" });
  });

  it("sends PDFs to Gemini with the key in a header, not the address", async () => {
    fetchMock.mockResolvedValue(json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "hm", thought: true }, { text: "{}" }] } }] }));
    expect(await generateAiText({ provider: "gemini", apiKey: "k2", model: "gemini-x" }, input)).toBe("{}");
    const { url, headers, body } = sent();
    expect(url).not.toContain("k2");
    expect(headers.get("x-goog-api-key")).toBe("k2");
    expect(body.contents[0].parts[0].inlineData.mimeType).toBe("application/pdf");
  });

  it("streams from Claude through the official SDK", async () => {
    const events = [
      { type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } },
      { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
      { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "{}" } },
      { type: "content_block_stop", index: 0 },
      { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 2 } },
      { type: "message_stop" },
    ];
    fetchMock.mockResolvedValue(
      new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } }),
    );
    expect(await generateAiText({ provider: "claude", apiKey: "k3", model: "claude-opus-5-6" }, input)).toBe("{}");
    const { url, headers, body } = sent();
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(headers.get("authorization")).toBe("Bearer k3");
    expect(body.messages[0].content[0].source.media_type).toBe("application/pdf");
  });

  it("sends pictures, not the PDF, to OpenAI-compatible platforms", async () => {
    fetchMock.mockResolvedValue(json({ choices: [{ finish_reason: "stop", message: { content: "{}" } }] }));
    await generateAiText({ provider: "groq", apiKey: "k", model: "m" }, { ...input, images: Array(9).fill(input.images[0]) });
    const { url, body, init } = sent();
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(body.messages[1].content.filter((c: any) => c.type === "image_url")).toHaveLength(5);
    expect(JSON.stringify(body)).not.toContain("application/pdf");
    expect(init.redirect).toBe("error");
  });

  it("reports cut-off and empty answers", async () => {
    const c = { provider: "groq", apiKey: "k", model: "m" } as const;
    fetchMock.mockResolvedValueOnce(json({ choices: [{ finish_reason: "length", message: { content: "{" } }] }));
    await expect(generateAiText(c, input)).rejects.toThrow(/cut off/);
    fetchMock.mockResolvedValueOnce(json({ choices: [{ finish_reason: "stop", message: { content: "" } }] }));
    await expect(generateAiText(c, input)).rejects.toThrow(/empty answer/);
  });

  it("stops waiting for a model that never answers", async () => {
    fetchMock.mockImplementation(
      (_url, init) => new Promise((_, reject) => init.signal.addEventListener("abort", () => reject(init.signal.reason))),
    );
    for (const provider of ["gemini", "claude"] as const) {
      await expect(generateAiText({ provider, apiKey: "k", model: "m" }, input, 50)).rejects.toThrow(/too long.*another model/);
    }
  });

  it("explains failures without repeating the key", () => {
    const openai = getAiProvider("openai")!;
    expect(describeAiFailure(openai, 429, "insufficient_quota").message).toMatch(/no credit/);
    expect(describeAiFailure(openai, 401, "bad").message).toMatch(/did not accept/);
    expect(describeAiFailure(getAiProvider("gemini")!, 400, "API key not valid. Please pass a valid API key.").message).toMatch(/did not accept/);
    expect(describeAiFailure(openai, 422, "key SECRET is odd", "SECRET").message).not.toContain("SECRET");
  });

  it("checks an OpenRouter key, whose model list is public", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: "No auth" } }, 401));
    await expect(listAiModels({ provider: "openrouter", apiKey: "bad" })).rejects.toThrow(/did not accept/);
    expect(sent().url).toBe("https://openrouter.ai/api/v1/key");
  });

  it("lists only chat models, newest first", async () => {
    fetchMock.mockResolvedValue(json({ data: [{ id: "gpt-a", created: 1 }, { id: "gpt-b", created: 2 }, { id: "text-embedding-3", created: 3 }, { id: "gpt-realtime", created: 4 }] }));
    expect((await listAiModels({ provider: "openai", apiKey: "k" })).map((m) => m.id)).toEqual(["gpt-b", "gpt-a"]);
  });

  it("refuses custom addresses inside the server's network", async () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:7f00:1"]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("2606:4700::1111")).toBe(false);
    for (const url of ["http://api.example.com", "https://u:p@example.com", "ftp://x", "abc"]) expect(() => cleanBaseUrl(url)).toThrow();
    expect(cleanBaseUrl("https://api.example.com/v1/chat/completions")).toBe("https://api.example.com/v1");
    for (const baseUrl of ["https://127.0.0.1/v1", "https://[::1]/v1", "https://2130706433/v1"]) {
      await expect(generateAiText({ provider: "custom", baseUrl, apiKey: "k", model: "m" }, input)).rejects.toThrow(/not a public address/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
