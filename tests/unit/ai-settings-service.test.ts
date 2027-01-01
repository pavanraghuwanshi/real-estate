import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ doc: null as any }));
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: async () => {} }));
vi.mock("@/models/AdminAiSettings", () => ({
  AdminAiSettings: {
    findOne: () => ({ select: () => ({ lean: async () => structuredClone(db.doc) }) }),
    updateOne: async (_q: any, u: any) => {
      db.doc = { ...(db.doc ?? u.$setOnInsert), ...u.$set };
      for (const k of Object.keys(u.$unset ?? {})) delete db.doc[k];
    },
    deleteOne: async () => void (db.doc = null),
  },
}));

import {
  activateAiConnection,
  deleteAiConnection,
  getAiConnection,
  getAiConnectionsInfo,
  saveAiConnection,
} from "@/services/aiSettingsService";

const save = (provider: any, apiKey: string, model = "m") => saveAiConnection("a1", { provider, apiKey, model });
const names = async () => {
  const { connection, others } = await getAiConnectionsInfo("a1");
  return [connection?.provider ?? null, others.map((o) => o.provider)];
};

describe("saved AI platforms", () => {
  beforeEach(() => void (db.doc = null));

  it("keeps every platform's key when another is added, and switches back", async () => {
    await save("gemini", "key-g");
    await save("claude", "key-c");
    expect(await names()).toEqual(["claude", ["gemini"]]);
    expect(await activateAiConnection("a1", "gemini")).toBe(true);
    expect(await names()).toEqual(["gemini", ["claude"]]);
    expect((await getAiConnection("a1"))?.apiKey).toBe("key-g");
    expect((await getAiConnection("a1", "claude"))?.apiKey).toBe("key-c");
    expect(await activateAiConnection("a1", "openai")).toBe(false);
  });

  it("edits a platform in place", async () => {
    await save("gemini", "key-1", "old");
    await save("gemini", "key-2", "new");
    expect(await names()).toEqual(["gemini", []]);
    expect(await getAiConnection("a1")).toMatchObject({ apiKey: "key-2", model: "new" });
  });

  it("reads a connection saved before others were kept", async () => {
    await save("gemini", "key-g");
    delete db.doc.others;
    expect(await names()).toEqual(["gemini", []]);
    await save("claude", "key-c");
    expect(await names()).toEqual(["claude", ["gemini"]]);
  });

  it("does not start using another account when the one in use is removed", async () => {
    await save("gemini", "key-g");
    await save("claude", "key-c");
    await deleteAiConnection("a1", "claude");
    expect(await names()).toEqual([null, ["gemini"]]);
    expect(await getAiConnection("a1")).toBeNull();
    await deleteAiConnection("a1", "gemini");
    expect(db.doc).toBeNull();
  });

  it("never exposes or stores a plain key", async () => {
    await save("gemini", "very-secret-key");
    expect(JSON.stringify([db.doc, await getAiConnectionsInfo("a1")])).not.toContain("very-secret");
  });
});
