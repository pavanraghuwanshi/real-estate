import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory WebsiteSetting (no database).
let doc: any;
vi.mock("@/lib/mongodb/db", () => ({ connectToDatabase: vi.fn(async () => undefined) }));
vi.mock("@/models/WebsiteSetting", () => ({
  WebsiteSetting: {
    findOne: vi.fn(() => ({
      lean: async () => (doc ? structuredClone(doc) : null),
      select: () => ({ lean: async () => (doc ? structuredClone(doc) : null) }),
    })),
    updateOne: vi.fn(async (_f: any, update: any) => {
      if (update.$set) Object.assign(doc, structuredClone(update.$set));
      if (update.$pull) doc.settingsHistory = doc.settingsHistory.filter((h: any) => h.id !== update.$pull.settingsHistory.id);
    }),
  },
}));

import {
  HistoryFullError,
  publishSettingsDraft,
  restoreSettingsVersion,
  SETTINGS_HISTORY_MAX,
} from "@/services/siteDraftService";

const ADMIN = "64b7f0c2a1b2c3d4e5f60718";
const entry = (id: string) => ({ id, label: id, template: "template2", fields: { homeTemplate: "template2" } });

beforeEach(() => {
  doc = {
    homeTemplate: "template1",
    branding: { companyName: "Old" },
    liveName: "Old site",
    settingsHistory: [],
    settingsDraft: { fields: { homeTemplate: "template2", branding: { companyName: "New" } } },
  };
});

describe("website history", () => {
  it("editing the live website updates it in place: same name, no copy", async () => {
    await publishSettingsDraft(ADMIN);
    expect(doc.branding.companyName).toBe("New");
    expect(doc.homeTemplate).toBe("template2");
    expect(doc.settingsDraft).toBeNull();
    expect(doc.liveName).toBe("Old site");
    expect(doc.settingsHistory).toHaveLength(0);
  });

  it("keepCopy keeps the old live website in history as a backup", async () => {
    await publishSettingsDraft(ADMIN, { keepCopy: true });
    expect(doc.branding.companyName).toBe("New");
    expect(doc.liveName).toBe("Old site");
    expect(doc.settingsHistory).toHaveLength(1);
    expect(doc.settingsHistory[0].label).toBe("Old site (backup)");
    expect(doc.settingsHistory[0].fields.branding.companyName).toBe("Old");
    expect(doc.settingsHistory[0].fields.homeTemplate).toBe("template1");
  });

  it("a draft opened from history goes live in its place; the live website takes its spot", async () => {
    doc.settingsHistory = [entry("a"), entry("b")];
    doc.settingsDraft.baseId = "a";
    await publishSettingsDraft(ADMIN);
    expect(doc.branding.companyName).toBe("New");
    expect(doc.liveName).toBe("a");
    expect(doc.settingsHistory.map((h: any) => h.label)).toEqual(["Old site", "b"]);
  });

  it("refuses to go live when history is full, unless versions are removed", async () => {
    doc.settingsHistory = Array.from({ length: SETTINGS_HISTORY_MAX }, (_, i) => entry(`v${i}`));
    await expect(publishSettingsDraft(ADMIN, { keepCopy: true })).rejects.toBeInstanceOf(HistoryFullError);
    expect(doc.branding.companyName).toBe("Old");
    await publishSettingsDraft(ADMIN, { keepCopy: true, removeIds: ["v3"] });
    expect(doc.branding.companyName).toBe("New");
    expect(doc.settingsHistory).toHaveLength(SETTINGS_HISTORY_MAX);
    expect(doc.settingsHistory.map((h: any) => h.id)).not.toContain("v3");
  });

  it("making a version live swaps it with the live website", async () => {
    doc.settingsHistory = [{ id: "a", label: "Classic", template: "default", fields: { homeTemplate: "default", branding: { companyName: "Classic" } } }];
    await restoreSettingsVersion(ADMIN, "a");
    expect(doc.homeTemplate).toBe("default");
    expect(doc.branding.companyName).toBe("Classic");
    expect(doc.settingsHistory).toHaveLength(1);
    expect(doc.settingsHistory[0].fields.branding.companyName).toBe("Old");
    expect(doc.settingsHistory[0].label).toBe("Old site");
    expect(doc.liveName).toBe("Classic");
  });

  it("names stay unique when a website moves to history", async () => {
    doc.settingsHistory = [
      { id: "a", label: "Old site", template: "default", fields: {} },
      { id: "b", label: "Other", template: "default", fields: { branding: { companyName: "Other" } } },
    ];
    await restoreSettingsVersion(ADMIN, "b");
    expect(doc.settingsHistory.map((h: any) => h.label)).toEqual(["Old site (2)", "Old site"]);
  });
});
