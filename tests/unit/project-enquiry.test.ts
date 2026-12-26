import { describe, expect, it } from "vitest";
import {
  cleanInterest,
  cleanTracking,
  interestLines,
  isValidPhone,
  readVisitSource,
  trackingLines,
} from "@/lib/projectEnquiry";

describe("phone numbers", () => {
  it.each(["9876543210", "+91 98765 43210", "0712-2345678", "(0712) 2345678"])("accepts %s", (v) =>
    expect(isValidPhone(v)).toBe(true),
  );
  it.each(["", "abc", "12345", "98765432109876543", "call 9876543210", 9876543210, null])("rejects %s", (v) =>
    expect(isValidPhone(v)).toBe(false),
  );
});

describe("visit source", () => {
  it("prefers campaign tags", () => {
    expect(
      readVisitSource("https://site.in/x?utm_source=meta&utm_medium=cpc&utm_campaign=diwali", "https://facebook.com/a"),
    ).toMatchObject({ source: "meta", medium: "cpc", campaign: "diwali" });
  });
  it("recognises ad clicks, referring sites and direct visits", () => {
    expect(readVisitSource("https://site.in/?gclid=1", "")).toMatchObject({ source: "google", medium: "ads" });
    expect(readVisitSource("https://site.in/", "https://www.justdial.com/z")).toMatchObject({
      source: "www.justdial.com",
      medium: "referral",
    });
    expect(readVisitSource("https://site.in/", "https://site.in/other").source).toBe("direct");
  });
});

describe("submitted details", () => {
  it("keeps only known text fields and web page links", () => {
    expect(cleanInterest({ budget: " 50 L ", hack: "x", purpose: { $gt: "" } })).toEqual({ budget: "50 L" });
    expect(cleanInterest(null)).toBeNull();
    expect(cleanTracking({ pageUrl: "javascript:alert(1)", source: "meta" })).toEqual({ source: "meta" });
  });
  it("writes readable lines for the CRM", () => {
    expect(interestLines({ configuration: "2 BHK", purpose: "Self-use" })).toEqual([
      "Interested in: 2 BHK",
      "Purpose: Self-use",
    ]);
    expect(trackingLines({ source: "meta", medium: "cpc", campaign: "diwali" })).toEqual([
      "Source: meta / cpc",
      "Campaign: diwali",
    ]);
  });
});
