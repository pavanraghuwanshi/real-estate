import { connectToDatabase } from "@/lib/mongodb/db";
import { AdminAiSettings, type StoredAiConnection } from "@/models/AdminAiSettings";
import { decryptPassword, encryptPassword } from "@/lib/auth/crypto";
import type { AiConnectionInfo, AiProviderId } from "@/lib/ai/providers";
import type { AiConnection } from "@/services/aiClient";

/** Every platform an agency saved, and which one the AI Assistant uses. */
export interface AiConnections {
  active: StoredAiConnection | null;
  others: StoredAiConnection[];
}

/* Changes to the list; one entry per platform. */

/** Saves a platform and starts using it; the one used before stays saved. */
export function putInUse({ active, others }: AiConnections, next: StoredAiConnection): AiConnections {
  return {
    active: next,
    others: [...(active ? [active] : []), ...others].filter((c) => c.provider !== next.provider),
  };
}

/** Forgets a platform. Another one is never put in use by itself: it bills a different account. */
export function withoutProvider({ active, others }: AiConnections, provider: string): AiConnections {
  return {
    active: active?.provider === provider ? null : active,
    others: others.filter((c) => c.provider !== provider),
  };
}

const FIELDS = ["provider", "modelId", "baseUrl", "apiKeyEncrypted", "keyLast4", "verifiedAt", "lastUsedAt"] as const;

const pick = (c: Partial<StoredAiConnection>) =>
  Object.fromEntries(FIELDS.filter((f) => c[f] != null).map((f) => [f, c[f]])) as unknown as StoredAiConnection;

async function read(adminId: string): Promise<AiConnections> {
  await connectToDatabase();
  const s = await AdminAiSettings.findOne({ adminId }).select("+apiKeyEncrypted +others.apiKeyEncrypted").lean();
  return { active: s?.provider ? pick(s) : null, others: (s?.others ?? []).map(pick) };
}

async function write(adminId: string, { active, others }: AiConnections): Promise<void> {
  if (!active && !others.length) {
    await AdminAiSettings.deleteOne({ adminId });
    return;
  }
  const values: Partial<StoredAiConnection> = active ?? {};
  const unset = Object.fromEntries(FIELDS.filter((f) => values[f] == null).map((f) => [f, ""]));
  await AdminAiSettings.updateOne(
    { adminId },
    { $set: { ...values, others }, ...(Object.keys(unset).length ? { $unset: unset } : {}), $setOnInsert: { adminId } },
    { upsert: true },
  );
}

const iso = (d?: Date | null) => (d ? new Date(d).toISOString() : null);
const info = (c: StoredAiConnection): AiConnectionInfo => ({
  provider: c.provider as AiProviderId,
  model: c.modelId,
  baseUrl: c.baseUrl || "",
  keyLast4: c.keyLast4 || "",
  verifiedAt: iso(c.verifiedAt),
  lastUsedAt: iso(c.lastUsedAt),
});

/** What the browser may know: the platform in use and the other saved ones, never a key. */
export async function getAiConnectionsInfo(
  adminId: string,
): Promise<{ connection: AiConnectionInfo | null; others: AiConnectionInfo[] }> {
  const { active, others } = await read(adminId);
  return { connection: active ? info(active) : null, others: others.map(info) };
}

/** Server only: includes the decrypted key. Without a provider: the platform in use. */
export async function getAiConnection(adminId: string, provider?: string): Promise<AiConnection | null> {
  const { active, others } = await read(adminId);
  const c = provider ? [active, ...others].find((x) => x?.provider === provider) : active;
  const apiKey = c ? decryptPassword(c.apiKeyEncrypted) : "";
  return c && apiKey
    ? { provider: c.provider as AiProviderId, model: c.modelId, baseUrl: c.baseUrl || undefined, apiKey }
    : null;
}

export async function saveAiConnection(adminId: string, c: AiConnection): Promise<void> {
  const current = await read(adminId);
  await write(
    adminId,
    putInUse(current, {
      provider: c.provider,
      modelId: c.model,
      baseUrl: c.baseUrl,
      apiKeyEncrypted: encryptPassword(c.apiKey),
      keyLast4: c.apiKey.slice(-4),
      verifiedAt: new Date(),
    }),
  );
}

/** Switches to a platform saved earlier; false when it is not saved. */
export async function activateAiConnection(adminId: string, provider: string): Promise<boolean> {
  const current = await read(adminId);
  if (current.active?.provider === provider) return true;
  const saved = current.others.find((c) => c.provider === provider);
  if (!saved) return false;
  await write(adminId, putInUse(current, saved));
  return true;
}

export async function deleteAiConnection(adminId: string, provider: string): Promise<void> {
  await write(adminId, withoutProvider(await read(adminId), provider));
}

export async function markAiConnectionUsed(adminId: string): Promise<void> {
  await AdminAiSettings.updateOne({ adminId }, { $set: { lastUsedAt: new Date() } });
}
