import { describe, expect, it } from "vitest";
import { buildDraftPrompt, parseDraftAnswer, parseRupees, pdfPageChoices, toProjectDraft } from "@/lib/ai/projectDraft";
import { publicPageContent } from "@/lib/projectContent";

const options = {
  projectTypes: ["Residential", "Commercial"],
  amenities: ["Gym", "Swimming Pool"],
  furnishing: ["Unfurnished", "Semi-Furnished"],
};
const draft = (raw: Record<string, unknown>, available = { pages: 10, photos: 0 }) => toProjectDraft(raw, options, available);

describe("AI project draft", () => {
  it("finds the JSON in an answer with extra text", () => {
    expect(parseDraftAnswer('Here it is:\n```json\n{"name":"A {x}"}\n```')).toEqual({ name: "A {x}" });
    expect(parseDraftAnswer("Sorry, I cannot read it")).toBeNull();
    expect(parseDraftAnswer('{"name": "cut o')).toBeNull();
  });

  it("reads Indian prices and refuses unclear ones", () => {
    expect(parseRupees(7500000)).toBe(7500000);
    expect(parseRupees("₹ 75 Lakh")).toBe(7500000);
    expect(parseRupees("1.2 Cr onwards")).toBe(12000000);
    expect(parseRupees("Rs. 45,00,000/-")).toBe(4500000);
    for (const v of ["75 L - 1.2 Cr", "On request", "", null, 0, -5]) expect(parseRupees(v)).toBeUndefined();
  });

  it("never invents values: an empty answer gives empty fields, all reported", () => {
    const d = draft({});
    expect(d.form).toMatchObject({ name: "", city: "", constructionStatus: "", price: "", reraNumber: "", furnishing: "" });
    expect(d.missing).toEqual(expect.arrayContaining(["Project name", "City", "Price", "RERA number", "Construction status", "Cover image"]));
  });

  it("fills the form and moves unknown amenities to other facilities", () => {
    const d = draft({
      name: "Green Heights",
      projectType: "residential",
      constructionStatus: "under construction",
      price: "85 L",
      possessionDate: "December 2027",
      amenities: ["gym", "Sky Deck"],
      nearby: [{ kind: "School", name: "DPS", distance: "2 km" }],
    });
    expect(d.form).toMatchObject({ projectType: "Residential", constructionStatus: "Under Construction", price: "8500000", pricingMode: "overall" });
    expect(d.form.amenities).toEqual(["Gym"]);
    expect(d.details.content.facilities).toEqual(["Sky Deck"]);
    expect(d.details.possessionDate).toBe("");
    expect(d.details.content.nearby[0].name).toBe("DPS");
  });

  it("keeps staff's construction status, also one from Master Settings", () => {
    const chosen = { ...options, constructionStatus: "Pre-Launch" };
    const d = toProjectDraft({ constructionStatus: "Ready to Move" }, chosen, { pages: 0, photos: 0 });
    expect(d.form.constructionStatus).toBe("Pre-Launch");
    expect(d.missing).not.toContain("Construction status");
    expect(buildDraftPrompt(chosen, { text: "", notes: "", photoCount: 0 })).toContain('use "Pre-Launch"');
  });

  it("keeps staff's project type over the AI's", () => {
    expect(toProjectDraft({ projectType: "Residential" }, { ...options, projectType: "Commercial" }, { pages: 0, photos: 0 }).form.projectType).toBe("Commercial");
  });

  it("does not publish availability and asks about unstated area types", () => {
    const d = draft({ configurations: [{ name: "2 BHK", area: "950 sq ft", price: "60 lakh" }] });
    expect(d.details.content.configurations[0].price).toBe(6000000);
    expect(publicPageContent(d.details.content).configurations[0].availability).toBe("");
    expect(d.checks.join()).toContain("carpet or built-up");
  });

  it("only uses pictures that exist, one cover, and every uploaded photo", () => {
    const d = draft(
      {
        pictures: [
          { source: "page", number: 2, use: "cover" },
          { source: "page", number: 3, use: "cover" },
          { source: "page", number: 99, use: "gallery" },
          { source: "page", number: 4, use: "floor", title: "2 BHK plan" },
          { source: "page", number: 4, use: "gallery" },
        ],
      },
      { pages: 5, photos: 1 },
    );
    expect(d.pictures.map((p) => [p.source, p.number, p.use])).toEqual([
      ["page", 2, "cover"],
      ["page", 3, "gallery"],
      ["page", 4, "floor"],
      ["photo", 1, "gallery"],
    ]);
  });

  it("lets the AI write missing texts only when staff switched it on, and never facts", () => {
    const answer = {
      description: "A calm new address in Pune.",
      growthFactors: ["Growing residential area"],
      reraNumber: "P5210001",
      price: 9000000,
      aiWritten: ["description", "growthFactors", "highlights", "reraNumber", "price", "constructor"],
    };
    const on = toProjectDraft(answer, { ...options, autoFill: true }, { pages: 1, photos: 0 });
    expect(on.details.description).toBe("A calm new address in Pune.");
    expect(on.details.content.investment.growthFactors).toEqual(["Growing residential area"]);
    expect(on.written).toEqual(["Description", "Growth factors"]);
    expect(on.form).toMatchObject({ reraNumber: "", price: "" });
    expect(on.missing).toEqual(expect.arrayContaining(["RERA number", "Price"]));

    const off = draft(answer);
    expect(off.details.description).toBe("");
    expect(off.written).toEqual([]);

    const input = { text: "", notes: "", photoCount: 0 };
    expect(buildDraftPrompt({ ...options, autoFill: true }, input)).toContain("auto content fill");
    expect(buildDraftPrompt(options, input)).not.toContain("auto content fill");
  });

  it("chooses a cover, features and website pages as staff would", () => {
    const page = (number: number, use: string, title = "") => ({ source: "page", number, use, title });
    const { pictures } = draft({
      pictures: [page(4, "cover"), page(8, "feature", "Grand Clubhouse With A Very Long Name"), page(6, "feature", "Lobby"), page(7, "feature", "Play Area"), page(9, "feature", "Terrace"), page(2, "floor", "2 BHK")],
    });
    expect(pictures.filter((p) => p.use === "feature").map((p) => p.number)).toEqual([8, 6, 7]);
    const pages = pdfPageChoices(pictures);
    expect(pages.showcasePage).toBe(4);
    expect(pages.publicPages).toEqual([2, 6, 7, 8, 9]);
    expect(pages.notes.find((n) => n.pageNumber === 8)?.title).toBe(pictures.find((p) => p.number === 8)?.title);
  });

  it("still finds a cover and features when the AI only names gallery pictures", () => {
    const { pictures, missing } = draft({
      pictures: [1, 2, 3].map((number) => ({ source: "page", number, use: "gallery", title: `View ${number}` })),
    });
    expect(pictures.map((p) => p.use)).toEqual(["cover", "feature", "feature"]);
    expect(missing).not.toContain("Cover image");
    // plans never become the cover
    expect(draft({ pictures: [{ source: "page", number: 1, use: "floor" }] }).missing).toContain("Cover image");
    expect(pdfPageChoices([])).toEqual({ publicPages: [], showcasePage: 1, notes: [] });
  });

  it("survives wrong shapes", () => {
    expect(() => draft({ amenities: "Gym", configurations: [null, 3, "x"], pictures: {}, nearby: "x", uncertain: 5, price: {} })).not.toThrow();
  });

  it("puts staff notes and brochure text in the prompt", () => {
    const p = buildDraftPrompt(options, { text: "PAGE TEXT", notes: "Price is now 80 L", photoCount: 2 });
    expect(p).toContain("PAGE TEXT");
    expect(p).toContain("Price is now 80 L");
    expect(p).toContain('"Swimming Pool"');
  });
});
