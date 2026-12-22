import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDraftPreviewToken, readDraftPreviewToken } from "@/services/siteDraftService";

const ADMIN = "64b7f0c2a1b2c3d4e5f60718";

describe("site draft preview token", () => {
  const prev = process.env.AUTH_SECRET;
  beforeEach(() => {
    process.env.AUTH_SECRET = "test-secret";
  });
  afterEach(() => {
    process.env.AUTH_SECRET = prev;
    vi.useRealTimers();
  });

  it("accepts its own token for the same agency", () => {
    expect(readDraftPreviewToken(createDraftPreviewToken(ADMIN))).toBe(ADMIN);
  });

  it("rejects a token edited to another agency or with a bad signature", () => {
    const [, exp, sig] = createDraftPreviewToken(ADMIN).split(".");
    expect(readDraftPreviewToken(`64b7f0c2a1b2c3d4e5f60719.${exp}.${sig}`)).toBeNull();
    expect(readDraftPreviewToken(`${ADMIN}.${exp}.AAAA`)).toBeNull();
    expect(readDraftPreviewToken("")).toBeNull();
    expect(readDraftPreviewToken("garbage")).toBeNull();
  });

  it("rejects an expired token", () => {
    const token = createDraftPreviewToken(ADMIN);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 3 * 60 * 60 * 1000);
    expect(readDraftPreviewToken(token)).toBeNull();
  });
});

