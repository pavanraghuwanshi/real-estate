import { describe, expect, it } from "vitest";
import { nameFromFile, readBrochureFacts, type BrochurePage } from "@/lib/brochure/readFacts";
import { measurePixels } from "@/lib/brochure/scan";
import { toProjectDraft } from "@/lib/ai/projectDraft";

const options = { amenities: ["Swimming Pool", "Gym", "24/7 Security"], furnishing: ["Unfurnished", "Semi-Furnished"] };
const page = (number: number, text: string, more: Partial<BrochurePage> = {}): BrochurePage => ({
  source: "page", number, scanned: false, photo: 0, sky: 0,
  lines: text.split("\n").map((t) => ({ text: t.trim(), size: 0.02 })).filter((l) => l.text), ...more,
});
const notes = (text: string) => page(1, text, { source: "notes" });
const read = (pages: BrochurePage[], fileName = "brochure.pdf") =>
  toProjectDraft(readBrochureFacts(pages, { ...options, fileName }), { projectType: "Residential", projectTypes: ["Residential"], constructionStatus: "New Launch", ...options }, {
    pages: pages.filter((p) => p.source === "page").length, photos: pages.filter((p) => p.source === "photo").length,
  });

describe("reading a brochure without AI", () => {
  it("reads the facts of a normal brochure", () => {
    const d = read([
      page(1, "Green Heights\nA project by Sunrise Developers\n2 & 3 BHK Apartments"),
      page(2, `MahaRERA No: P50500012345
        Site Address: Plot 12, Manish Nagar, Wardha Road, Nagpur 440015
        Starting from ₹ 75 Lakh onwards
        Booking amount ₹ 5 Lakh
        2 BHK - 950 sq ft carpet area
        3 BHK - 1,250 to 1,400 sq ft carpet area
        Possession by December 2028
        Semi furnished homes
        Swimming Pool
        Fully equipped gymnasium
        Jogging track
        Spread over 3.5 acres
        City Hospital - 2 km
        Call 98765 43210`),
    ], "Green_Heights_Brochure_final.pdf");
    expect(d.form).toMatchObject({
      name: "Green Heights", developerName: "Sunrise Developers", reraNumber: "P50500012345", city: "Nagpur",
      address: "Plot 12, Manish Nagar, Wardha Road, Nagpur 440015", price: "7500000", priceNote: "Onwards", furnishing: "Semi-Furnished",
    });
    expect(d.form.amenities).toEqual(["Swimming Pool", "Gym"]);
    const c = d.details.content;
    expect(c.facilities).toContain("Jogging Track");
    expect(c.locality).toBe("Manish Nagar");
    expect(c.completionNote).toBe("December 2028");
    expect(c.facts.landArea).toBe("3.5 acres");
    expect(c.nearby).toMatchObject([{ kind: "Hospital", name: "City Hospital", distance: "2 km" }]);
    expect(c.configurations.map((t) => [t.name, t.area, t.areaType])).toEqual([
      ["2 BHK", "950 sq ft", "Carpet area"], ["3 BHK", "1,250 to 1,400 sq ft", "Carpet area"],
    ]);
    expect(d.checks.join()).toContain("98765 43210");
  });

  it("leaves everything empty when nothing is printed", () => {
    const d = read([page(1, "Live the dream\nA better tomorrow")]);
    expect(d.form).toMatchObject({ name: "", developerName: "", reraNumber: "", city: "", address: "", price: "", furnishing: "", amenities: [] });
    expect(d.details.content.configurations).toEqual([]);
    expect(d.missing).toEqual(expect.arrayContaining(["Project name", "Price", "RERA number", "City"]));
  });

  it("does not take a price from the scanner when ₹ may be a digit", () => {
    const d = read([page(1, "275 Lakh onwards\n2 BHK 245 Lakh", { scanned: true })]);
    expect(d.form.price).toBe("");
    expect(d.details.content.configurations[0].price).toBeUndefined();
    expect(d.checks.join()).toContain("275 Lakh onwards");
    expect(read([page(1, "Rs. 75 Lakh onwards", { scanned: true })]).form.price).toBe("7500000");
  });

  it("ignores side costs, agents and the builder's other projects", () => {
    const d = read([
      page(1, "Parking charges ₹ 3 Lakh\nAgent RERA No: A50500012345"),
      page(2, `About Us\nSunrise Group\n${"Founded in 1990, we have years of experience building homes across the region. ".repeat(8)}\nA 22 acre project with swimming pool\n4 BHK villas`),
    ]);
    expect(d.form).toMatchObject({ price: "", reraNumber: "" });
    expect(d.form.amenities).toEqual([]);
    expect(d.details.content.facts.landArea).toBe("");
    expect(d.details.content.configurations).toEqual([]);
    expect(d.details.content.developer.about).toContain("Founded in 1990");
  });

  it("lets what staff typed win over the brochure", () => {
    const d = read([page(1, "Price: ₹ 60 Lakh onwards\nCity: Pune"), notes("Project: Blue Bay\nDeveloper: Om Builders\nPrice: 72 lakh\nCity: Nagpur")]);
    expect(d.form).toMatchObject({ name: "Blue Bay", developerName: "Om Builders", price: "7200000", priceNote: "", city: "Nagpur" });
  });

  it("chooses a building for the cover, rooms as features and plans as plans", () => {
    const d = read([
      page(1, "Logo", { photo: 0.1 }),
      page(2, "Fitness zone", { photo: 0.9 }),
      page(3, "", { photo: 0.8, sky: 0.5 }),
      page(4, "Banquet Hall", { photo: 0.8 }),
      page(5, "3 BHK Flat\nKitchen\nDining", { photo: 0.3 }),
      page(6, "Ground Floor", { photo: 0.3 }),
    ]);
    expect(d.pictures.map((p) => [p.number, p.use, p.title])).toEqual([
      [3, "cover", ""], [2, "feature", "Gymnasium"], [4, "feature", "Banquet Hall"], [5, "unit", "3 BHK plan"], [6, "floor", "Ground Floor plan"],
    ]);
  });

  it("takes a name from the file only when it says something", () => {
    expect(nameFromFile("Empire_Lashkaribag__final(2).pdf")).toBe("Empire Lashkaribag");
    for (const f of ["brochure-final.pdf", "IMG_2031.pdf", "document (3).pdf"]) expect(nameFromFile(f)).toBe("");
  });

  it("tells photographs from flat pages", () => {
    const pixels = (f: (i: number) => number[]) => Uint8ClampedArray.from(Array.from({ length: 1600 }, (_, i) => [...f(i), 255]).flat());
    expect(measurePixels(pixels(() => [250, 245, 235]), 40, 40)).toEqual({ photo: 0, sky: 0 });
    const noisy = measurePixels(pixels((i) => (i < 800 ? [90 + (i % 60), 140 + (i % 50), 200 + (i % 50)] : [(i * 37) % 256, (i * 91) % 256, (i * 53) % 256])), 40, 40);
    expect(noisy.photo).toBeGreaterThan(0.5);
    expect(noisy.sky).toBeGreaterThan(0.5);
  });
});
