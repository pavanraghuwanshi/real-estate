import { describe, expect, it } from "vitest";
import {
  WEBSITE_FIELD_DEFAULTS,
  cleanProjectSlug,
  filterProjects,
  hasPageDetails,
  normalizePageContent,
  pageContentProblem,
  pickRelatedProjects,
  projectFacets,
  publicPageContent,
  resolveProjectCategory,
  resolveProjectStatus,
  safeUrl,
  sortProjects,
  type ListableProject,
} from "@/lib/projectContent";
import { sanitizePublicProject } from "@/services/publicPortalService";
import { resolveProjectTemplate } from "@/lib/projectTemplates";

const project = (over: Partial<ListableProject> & { configs?: any[]; locality?: string }): ListableProject => {
  const { configs, locality, ...rest } = over;
  const content = normalizePageContent({ configurations: configs, locality });
  return {
    id: "a",
    name: "Lake View",
    developerName: "Acme Builders",
    projectType: "Apartment",
    category: "Residential",
    constructionStatus: "New Launch",
    location: { city: "Nagpur" },
    featuredOnWebsite: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    content,
    ...rest,
  };
};

describe("project page content", () => {
  it("turns missing or broken data into a complete object", () => {
    for (const raw of [undefined, null, "x", [], { configurations: "no", facts: 3 }]) {
      const c = normalizePageContent(raw);
      expect(c.configurations).toEqual([]);
      expect(c.facts.landArea).toBe("");
      expect(c.construction.progress).toBeUndefined();
    }
  });

  it("drops empty rows, trims text and limits progress", () => {
    const c = normalizePageContent({
      highlights: [" Near metro ", "", "Near metro"],
      configurations: [{ name: " 2 BHK ", price: "4500000" }, { name: "" }],
      plans: [{ title: "No file" }, { imageUrl: "/api/files/abc", kind: "nope" }],
      construction: { progress: "140" },
    });
    expect(c.highlights).toEqual(["Near metro"]);
    expect(c.configurations).toHaveLength(1);
    expect(c.configurations[0]).toMatchObject({ name: "2 BHK", price: 4500000, showPrice: true });
    expect(c.plans).toEqual([{ kind: "floor", title: "", imageUrl: "/api/files/abc", pdfUrl: "", showOnWebsite: true }]);
    expect(c.construction.progress).toBe(100);
  });

  it("only keeps web links and own files", () => {
    expect(safeUrl("https://example.com/a?b=1")).toBe("https://example.com/a?b=1");
    expect(safeUrl("/api/files/123")).toBe("/api/files/123");
    for (const bad of ["javascript:alert(1)", "data:text/html,x", "//evil.com", "/\\evil.com", 'https://a.com/"onload=']) {
      expect(safeUrl(bad)).toBe("");
    }
  });

  it("rejects unsupported returns and guaranteed-return claims", () => {
    const check = (investment: object) => pageContentProblem(normalizePageContent({ investment }));
    expect(check({ returns: "8% a year" })).toMatch(/source/);
    expect(check({ returns: "8% a year", returnsBasis: "Sale deeds 2023–26" })).toBeNull();
    expect(check({ rental: "Guaranteed rental income of 9%" })).toMatch(/guaranteed-return/);
    expect(check({ highlights: ["Assured 12% returns"] })).toMatch(/guaranteed-return/);
    expect(check({ advisorView: "There are no guaranteed returns." })).toBeNull();
    expect(check({ options: "Bank guarantee accepted for booking" })).toBeNull();
  });
});

describe("what visitors receive", () => {
  const doc = {
    _id: "65f000000000000000000001",
    projectId: "PRJ-1",
    name: "Lake View",
    developerName: "Acme",
    projectType: "Warehouse",
    constructionStatus: "Under Construction",
    price: 5000000,
    location: { city: "Nagpur", address: "Plot 9, Secret Road" },
    leadOwnerId: "65f000000000000000000009",
    engagement: { view: 5 },
    pageContent: {
      configurations: [
        { name: "Unit A", price: 4000000, showPrice: false },
        { name: "Unit B", price: 6000000 },
      ],
    },
  };

  it("hides unapproved prices, the address and internal fields", () => {
    const p = sanitizePublicProject(doc);
    expect(p.content.configurations.map((c) => c.price)).toEqual([undefined, 6000000]);
    expect(p.location.address).toBe("");
    expect(p.category).toBe("Warehousing");
    const json = JSON.stringify(p);
    expect(json).not.toContain("4000000");
    expect(json).not.toContain("leadOwnerId");
    expect(json).not.toContain("engagement");
  });

  it("removes every price when set to Price on Request", () => {
    const json = JSON.stringify(
      sanitizePublicProject({ ...doc, pageContent: { ...doc.pageContent, priceOnRequest: true } }),
    );
    expect(json).not.toContain("5000000");
    expect(json).not.toContain("6000000");
  });

  it("uses the lowest approved configuration price when there is no starting price", () => {
    expect(sanitizePublicProject({ ...doc, price: undefined }).price).toBe(6000000);
  });

  it("shows the address only when switched on, and the chosen status", () => {
    const p = sanitizePublicProject({ ...doc, pageContent: { show: { address: true }, status: "Sold Out" } });
    expect(p.location.address).toBe("Plot 9, Secret Road");
    expect(p.constructionStatus).toBe("Sold Out");
  });

  it("keeps the choices saved before every field had its own tick", () => {
    expect(normalizePageContent({ showExactAddress: true }).show.address).toBe(true);
    expect(normalizePageContent({ priceOnRequest: true }).show.price).toBe(false);
    // a tick set later wins
    expect(normalizePageContent({ showExactAddress: true, show: { address: false } }).show.address).toBe(false);
  });

  it("sends nothing that is unticked, for every single field", () => {
    const full = {
      ...doc,
      developerName: "SECRET-developerName",
      projectType: "SECRET-projectType",
      constructionStatus: "SECRET-status",
      furnishing: "SECRET-furnishing",
      amenities: ["SECRET-amenities"],
      price: 7770001,
      priceNote: "SECRET-priceNote",
      carpetArea: 7770002,
      areaDescription: "SECRET-areaDescription",
      reraNumber: "SECRET-reraNumber",
      aboutUs: "SECRET-aboutUs",
      description: "SECRET-description",
      launchDate: "1999-01-01",
      possessionDate: "1999-02-02",
      verifiedAt: "1999-03-03",
      location: { city: "SECRET-city", address: "SECRET-address", googleMapsEmbedUrl: "https://maps/SECRET-map" },
      media: { brochureUrl: "/SECRET-brochure", socialMediaUrls: ["https://x.com/SECRET-social"] },
      pageContent: {
        category: "SECRET-category",
        locality: "SECRET-locality",
        highlights: ["SECRET-highlights"],
        developer: { about: "SECRET-about", logoUrl: "/SECRET-logo", credentials: ["SECRET-cred"] },
        facts: { landArea: "SECRET-land", towers: "SECRET-towers", floors: "SECRET-floors", units: "SECRET-units" },
        construction: { details: "SECRET-details", stage: "SECRET-stage", progress: 77 },
        completionNote: "SECRET-note",
        configurations: [{ name: "SECRET-config", showOnWebsite: false }],
        paymentPlans: [{ label: "SECRET-plan", showOnWebsite: false }],
        additionalCharges: [{ label: "SECRET-charge", showOnWebsite: false }],
        bookingAmount: "SECRET-booking",
        priceListUrl: "/SECRET-pricelist",
        plans: [{ imageUrl: "/SECRET-floorplan", showOnWebsite: false }],
        facilities: ["SECRET-facilities"],
        specifications: [{ label: "SECRET-spec", value: "x", showOnWebsite: false }],
        nearby: [{ name: "SECRET-nearby", showOnWebsite: false }],
        gallery: [{ url: "/SECRET-gallery", showOnWebsite: false }],
        videos: [{ url: "https://y.com/SECRET-video", showOnWebsite: false }],
        investment: {
          highlights: ["SECRET-ih"], growthFactors: ["SECRET-gf"], rental: "SECRET-rental", returns: "SECRET-returns",
          returnsBasis: "SECRET-basis", options: "SECRET-options", developerClaims: "SECRET-claims", advisorView: "SECRET-view",
        },
        legal: { reraUrl: "https://z.com/SECRET-reraurl", notes: "SECRET-legal" },
      },
    };
    const none = Object.fromEntries(Object.keys(WEBSITE_FIELD_DEFAULTS).map((k) => [k, false]));
    const all = Object.fromEntries(Object.keys(WEBSITE_FIELD_DEFAULTS).map((k) => [k, true]));
    const json = (show: object) =>
      JSON.stringify(sanitizePublicProject({ ...full, pageContent: { ...full.pageContent, show } }));

    const hidden = json(none);
    expect(hidden.match(/SECRET-\w+|777000\d|1999-\d\d|"progress"/g)).toBeNull();
    expect(hidden).toContain("Lake View"); // the name is always shown

    // and each tick alone brings its own field back
    for (const field of Object.keys(WEBSITE_FIELD_DEFAULTS)) {
      expect(json({ ...none, [field]: true }), field).not.toBe(json({ ...none }).replace(`"${field}":false`, `"${field}":true`));
    }
    expect(json(all)).toContain("SECRET-address");
  });

  it("switches the starting design to the complete one only when there are details to show", () => {
    const pick = (raw: object, siteDefault = "classic", projectChoice = "inherit") =>
      resolveProjectTemplate({ siteDefault, projectChoice, hasDetails: hasPageDetails(publicPageContent(raw)) });
    expect(pick({})).toBe("classic");
    expect(pick({ category: "Residential", tags: ["x"] })).toBe("classic");
    expect(pick({ highlights: ["Near metro"] })).toBe("complete");
    expect(pick({ highlights: ["Near metro"], show: { highlights: false } })).toBe("classic");
    expect(pick({ highlights: ["Near metro"] }, "metro")).toBe("metro");
    expect(pick({ highlights: ["Near metro"] }, "classic", "skyline")).toBe("skyline");
  });

  it("drops returns that have no source", () => {
    expect(publicPageContent({ investment: { returns: "10%" } }).investment.returns).toBe("");
  });
});

describe("categories and statuses of older projects", () => {
  it.each([
    ["Villa", "Residential"],
    ["Office Space", "Commercial"],
    ["Industrial Plot", "Industrial"],
    ["Godown", "Warehousing"],
    ["Mixed-Use", "Mixed-Use"],
  ])("%s → %s", (type, category) => expect(resolveProjectCategory("", type)).toBe(category));

  it.each([
    ["Pre-Launch", "New Launch"],
    ["under_construction", "Under Construction"],
    ["Ready to Move", "Ready to Move"],
    ["Sold", "Sold Out"],
  ])("%s → %s", (raw, status) => expect(resolveProjectStatus("", raw)).toBe(status));
});

describe("listing", () => {
  const a = project({ id: "a", configs: [{ name: "2 BHK", price: 4500000 }, { name: "3 BHK", price: 7500000 }], locality: "Manish Nagar" });
  const b = project({ id: "b", name: "Trade Park", category: "Commercial", projectType: "Office", configs: [{ name: "Office", price: 12000000 }], createdAt: "2026-02-01T00:00:00.000Z" });
  const c = project({ id: "c", name: "Green Plots", location: { city: "Pune" }, constructionStatus: "Sold Out" });
  const ids = (list: ListableProject[]) => list.map((p) => p.id);

  it("filters by every criterion", () => {
    const all = [a, b, c];
    expect(ids(filterProjects(all, {}))).toEqual(["a", "b", "c"]);
    expect(ids(filterProjects(all, { city: " nagpur " }))).toEqual(["a", "b"]);
    expect(ids(filterProjects(all, { locality: "manish nagar" }))).toEqual(["a"]);
    expect(ids(filterProjects(all, { category: "Commercial" }))).toEqual(["b"]);
    expect(ids(filterProjects(all, { projectType: "Residential" }))).toEqual(["a", "c"]);
    expect(ids(filterProjects(all, { projectType: "office, Apartment" }))).toEqual(["a", "b", "c"]);
    expect(ids(filterProjects(all, { projectType: "office,Plot" }))).toEqual(["b"]);
    expect(ids(filterProjects(all, { configuration: "3 bhk" }))).toEqual(["a"]);
    expect(ids(filterProjects(all, { status: "Sold Out" }))).toEqual(["c"]);
    expect(ids(filterProjects(all, { search: "acme trade" }))).toEqual(["b"]);
    expect(ids(filterProjects(all, { search: "(.*" }))).toEqual([]);
  });

  it("matches budgets against the whole price range", () => {
    expect(ids(filterProjects([a, b, c], { budget: "5000000-10000000" }))).toEqual(["a"]);
    expect(ids(filterProjects([a, b, c], { budget: "10000000-" }))).toEqual(["b"]);
    expect(ids(filterProjects([a, b, c], { budget: "junk" }))).toEqual(["a", "b", "c"]);
  });

  it("puts featured projects first, in their homepage order", () => {
    const f1 = { ...a, id: "f1", featuredOnWebsite: true, homepageOrder: 1 };
    const f2 = { ...b, id: "f2", featuredOnWebsite: true, homepageOrder: 2 };
    const f = { ...b, id: "f", featuredOnWebsite: true };
    expect(ids(sortProjects([a, f, b, f2, f1]))).toEqual(["f1", "f2", "f", "b", "a"]);
  });

  it("offers only existing values as filters", () => {
    const facets = projectFacets([a, b, c, { ...a, location: { city: "NAGPUR" } }]);
    expect(facets.cities).toEqual(["Nagpur", "Pune"]);
    expect(facets.configurations).toEqual(["2 BHK", "3 BHK", "Office"]);
  });

  it("suggests similar projects, never itself or sold-out ones", () => {
    const similar = { ...a, id: "s", name: "Other" };
    expect(ids(pickRelatedProjects(a, [a, b, c, similar]))).toEqual(["s", "b"]);
  });
});

describe("web address", () => {
  it("makes a clean address and keeps older underscores", () => {
    expect(cleanProjectSlug("  Lake View, Phase #2! ")).toBe("lake-view-phase-2");
    expect(cleanProjectSlug("lake_view")).toBe("lake_view");
    expect(cleanProjectSlug("///")).toBe("");
  });
});
