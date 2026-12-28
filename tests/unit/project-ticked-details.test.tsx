import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RichText, plainText } from "@/components/portal/RichText";
import { ProjectMoreDetails } from "@/components/project/ProjectMoreDetails";
import { sanitizePublicProject } from "@/services/publicPortalService";

const doc = (extra: object = {}): any => ({
  _id: "a".repeat(24),
  projectId: "PRJ-1",
  name: "Bay Heights",
  developerName: "Dev",
  projectType: "Residential",
  constructionStatus: "Under_Construction",
  location: { city: "Mumbai" },
  amenities: ["Gym"],
  totalUnits: 10,
  media: { images: [] },
  createdAt: new Date(),
  ...extra,
});
const html = (design: any, extra?: object) =>
  renderToStaticMarkup(
    <ProjectMoreDetails design={design} project={sanitizePublicProject(doc(extra))} context={{} as any} />,
  );

describe("RichText", () => {
  it("formats pasted marks", () => {
    const out = renderToStaticMarkup(<RichText text={"# Title\n### Sub\n\n**Bold text ** rest\n- one\n- two\n---\n5 * 3"} />);
    expect(out).not.toMatch(/#|\*\*/);
    expect(out).toContain("<strong");
    expect(out.match(/<li/g)).toHaveLength(2);
    expect(out).toContain("5 * 3");
  });
  it("never outputs typed HTML", () => {
    expect(renderToStaticMarkup(<RichText text="<img src=x onerror=1>" />)).not.toContain("<img");
  });
  it("gives plain text for search engines", () => {
    expect(plainText("# A\n**b** c")).toBe("A b c");
  });
});

describe("available types", () => {
  const types = [
    {
      name: "2 BHK", kind: "Flat", area: "850", totalUnits: 40, availableUnits: "0", details: "Corner flats",
      price: 9000000, extras: [{ label: "Parking", value: "1 covered" }, { label: "Cost", value: "SECRET-extra", showOnWebsite: false }],
    },
    {
      name: "Shop", kind: "SECRET-kind", area: "SECRET-area", totalUnits: "SECRET-total", availableUnits: "SECRET-left",
      availability: "Sold Out", towerFloor: "SECRET-tower", details: "SECRET-details", price: 7654321, showPrice: false,
      show: { kind: false, area: false, totalUnits: false, availableUnits: false, availability: false, towerFloor: false, details: false },
    },
    { name: "SECRET-row", showOnWebsite: false },
  ];
  it.each(["classic", "launchpad", "metro", "skyline", "prestige", "pdf"])("shows only what is ticked in %s", (design) => {
    const out = html(design, { pageContent: { configurations: types } });
    for (const text of ["2 BHK", "Flat", "850 sq.ft", ">40<", ">0<", "Corner flats", "Parking", "1 covered", "Shop"]) {
      expect(out).toContain(text);
    }
    expect(out).not.toMatch(/SECRET|Sold Out/);
  });
  it("never sends unticked values to the browser", () => {
    expect(JSON.stringify(sanitizePublicProject(doc({ pageContent: { configurations: types } })))).not.toMatch(/SECRET|7654321|Sold Out/);
  });
  it("keeps projects saved before the new fields as they were", () => {
    const [row] = sanitizePublicProject(doc({ pageContent: { configurations: [{ name: "3 BHK", area: "1200", towerFloor: "A" }] } })).content.configurations;
    expect(row).toMatchObject({ name: "3 BHK", area: "1200", towerFloor: "A", availability: "Available", extras: [] });
  });
});

describe("ProjectMoreDetails", () => {
  it.each(["classic", "launchpad", "prestige", "pdf"])("shows a ticked About Us in %s", (design) => {
    const out = html(design, { aboutUs: "Waterfront living" });
    expect(out).toContain("Waterfront living");
    // only what was filled in: no automatic category card
    expect(out).not.toContain("Residential");
  });
  it("keeps an unticked About Us private", () => {
    expect(html("classic", { aboutUs: "Waterfront living", pageContent: { show: { aboutUs: false } } })).toBe("");
  });
  it.each(["classic", "launchpad", "metro", "skyline", "prestige", "pdf"])("shows details in %s", (design) => {
    expect(html(design, { pageContent: { highlights: ["Sea view"], facts: { towers: "4" } } })).toMatch(/Sea view/);
  });
  it.each(["classic", "launchpad", "metro", "skyline", "prestige", "pdf"])("adds nothing to a basic project in %s", (design) => {
    expect(html(design)).toBe("");
  });
  it.each(["classic", "launchpad", "metro", "skyline", "prestige", "pdf"])("shows the logo and verified date in %s", (design) => {
    const out = html(design, { verifiedAt: "2025-02-13", pageContent: { developer: { logoUrl: "/logo.png" } } });
    expect(out).toContain("/logo.png");
    expect(out).toContain("13 Feb 2025");
  });
});
