import crypto from "crypto";

export const WHATSAPP_GRAPH_API_VERSION = "v19.0";
const GRAPH_BASE = `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}`;

export function generateWhatsAppVerifyToken(): string {
  return `wa_${crypto.randomBytes(16).toString("hex")}`;
}

export type WhatsAppVerificationResult =
  | { ok: true; displayPhoneNumber: string; verifiedName: string }
  | { ok: false; error: string };

/**
 * Confirms that the access token can read the given WhatsApp Business phone
 * number, and returns the number's public details.
 */
export async function verifyWhatsAppCredentials(
  phoneNumberId: string,
  accessToken: string,
): Promise<WhatsAppVerificationResult> {
  try {
    const url = `${GRAPH_BASE}/${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error:
          data?.error?.message ||
          `WhatsApp Cloud API rejected the credentials (HTTP ${res.status})`,
      };
    }
    return {
      ok: true,
      displayPhoneNumber: data.display_phone_number || "",
      verifiedName: data.verified_name || "",
    };
  } catch (err: any) {
    return {
      ok: false,
      error:
        err?.name === "TimeoutError"
          ? "Timed out contacting the WhatsApp Cloud API"
          : "Could not reach the WhatsApp Cloud API",
    };
  }
}

/** Checks Meta's X-Hub-Signature-256 header against the raw request body. */
export function isValidWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  if (!signatureHeader) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export type WhatsAppSendResult =
  | { ok: true; messageId: string }
  | { ok: false; error: string; code?: number };

/**
 * Sends a message through the Cloud API. `payload` is the message body without
 * `messaging_product` (e.g. `{ to, type: "text", text: { body } }`).
 */
export async function sendWhatsAppMessage(
  phoneNumberId: string,
  accessToken: string,
  payload: Record<string, unknown>,
): Promise<WhatsAppSendResult> {
  try {
    const res = await fetch(`${GRAPH_BASE}/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        ...payload,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = data?.error || {};
      const detail = err.error_data?.details;
      return {
        ok: false,
        code: typeof err.code === "number" ? err.code : undefined,
        error:
          [err.message, detail].filter(Boolean).join(" — ") ||
          `WhatsApp Cloud API returned HTTP ${res.status}`,
      };
    }
    const messageId = data?.messages?.[0]?.id;
    return messageId
      ? { ok: true, messageId }
      : { ok: false, error: "WhatsApp Cloud API did not return a message id" };
  } catch (err: any) {
    return {
      ok: false,
      error:
        err?.name === "TimeoutError"
          ? "Timed out contacting the WhatsApp Cloud API"
          : "Could not reach the WhatsApp Cloud API",
    };
  }
}
