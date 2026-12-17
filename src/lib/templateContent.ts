/**
 * Editable copy for the public website home templates.
 *
 * Every visible line of text that the home templates render on their own
 * (headings, button labels, search options, empty states…) is listed here
 * with its default wording. Agencies override any line from
 * Website Management → Template Text; overrides are stored as a flat
 * `{ [key]: string }` map in `WebsiteSetting.templateContent`.
 *
 * Tokens: `{company}` is replaced with the agency's display name, and
 * `{platform}` / `{n}` where a field's hint says so.
 */

export type HomeTemplateId = "default" | "template1" | "template2";

export interface TemplateTextField {
  key: string;
  label: string;
  default: string;
  multiline?: boolean;
  hint?: string;
}

export interface TemplateTextGroup {
  id: string;
  title: string;
  description?: string;
  fields: TemplateTextField[];
}

export const TEMPLATE_TEXT_MAX_CHARS = 400;

const f = (
  key: string,
  label: string,
  def: string,
  extra: Partial<Omit<TemplateTextField, "key" | "label" | "default">> = {},
): TemplateTextField => ({ key, label, default: def, ...extra });

/** Search bar labels; the same shape is used by every template with its own key prefix. */
function searchBarFields(
  prefix: string,
  overrides: { lease: string; locationPlaceholder: string },
): TemplateTextField[] {
  return [
    f(`${prefix}_tab_all`, "Tab: All", "All"),
    f(`${prefix}_tab_buy`, "Tab: Buy", "Buy"),
    f(`${prefix}_tab_rent`, "Tab: Rent", "Rent"),
    f(`${prefix}_tab_lease`, "Tab: Lease", overrides.lease),
    f(`${prefix}_tab_projects`, "Tab: Projects", "Projects"),
    f(`${prefix}_search_location_label`, "Location field label", "Location"),
    f(`${prefix}_search_location_placeholder`, "Location field placeholder", overrides.locationPlaceholder),
    f(`${prefix}_search_type_label`, "Property type field label", "Property type"),
    f(`${prefix}_search_type_any`, "Property type: any", "All types"),
    f(`${prefix}_search_type_residential`, "Property type: residential", "Residential"),
    f(`${prefix}_search_type_commercial`, "Property type: commercial", "Commercial"),
    f(`${prefix}_search_type_land`, "Property type: land", "Plots / Land"),
    f(`${prefix}_search_beds_label`, "Bedrooms field label", "Bedrooms"),
    f(`${prefix}_search_beds_any`, "Bedrooms: any", "Any"),
    f(`${prefix}_search_beds_1`, "Bedrooms: 1", "1 BHK"),
    f(`${prefix}_search_beds_2`, "Bedrooms: 2", "2 BHK"),
    f(`${prefix}_search_beds_3`, "Bedrooms: 3", "3 BHK"),
    f(`${prefix}_search_beds_4`, "Bedrooms: 4 or more", "4+ BHK"),
    f(`${prefix}_search_budget_label`, "Budget field label", "Budget"),
    f(`${prefix}_search_budget_any`, "Budget: any", "Any budget"),
    f(`${prefix}_search_budget_30l`, "Budget: up to 30 lakh", "Up to ₹ 30 L"),
    f(`${prefix}_search_budget_50l`, "Budget: up to 50 lakh", "Up to ₹ 50 L"),
    f(`${prefix}_search_budget_1cr`, "Budget: up to 1 crore", "Up to ₹ 1 Cr"),
    f(`${prefix}_search_budget_2_5cr`, "Budget: up to 2.5 crore", "Up to ₹ 2.5 Cr"),
    f(`${prefix}_search_button`, "Search button", "Search"),
  ];
}

/** Hero + search bar shared by the Default template and Template Design 1. */
const HOME_HERO_GROUP: TemplateTextGroup = {
  id: "home_hero",
  title: "Hero & search bar",
  fields: [
    f("home_hero_headline", "Hero headline (fallback)", "Find a place you'll love to live", {
      hint: "Shown when the headline in Hero & Banners is empty.",
    }),
    ...searchBarFields("home", {
      lease: "Commercial lease",
      locationPlaceholder: "Locality, landmark or title",
    }),
  ],
};

export const TEMPLATE_TEXT_GROUPS: Record<HomeTemplateId, TemplateTextGroup[]> = {
  default: [
    HOME_HERO_GROUP,
    {
      id: "def_featured",
      title: "01 — Featured listing",
      fields: [
        f("def_featured_eyebrow", "Section label", "01 — Featured Listing"),
        f("def_featured_badge", "Badge when there is no transaction type", "Featured"),
        f("def_for_prefix", "Word before the transaction type", "For", {
          hint: "Shown as e.g. “For Sale”.",
        }),
        f("def_image_placeholder", "Text when the listing has no photo", "Master Layout"),
        f("def_price_label", "Price label", "Price / Rent"),
        f("def_id_label", "Property ID label", "ID:"),
        f("def_bhk_suffix", "Bedrooms suffix", "BHK"),
        f("def_enquire_button", "Enquire button", "Enquire now"),
        f("def_view_details", "View details button", "View Details"),
        f("def_side_link", "Side card link", "Inspect inventory"),
        f("def_portfolio_title", "Single-listing card title", "Verified Agency Portfolio"),
        f("def_portfolio_text", "Single-listing card text", "All listings presented directly by {company}."),
      ],
    },
    {
      id: "def_register",
      title: "02 — Property register",
      fields: [
        f("def_register_eyebrow", "Section label", "02 — Latest Verified Listings"),
        f("def_register_title", "Section heading", "Curated Property Register"),
        f("def_sort_label", "Sort label", "Sort By:"),
        f("def_sort_featured", "Sort: featured", "Featured First"),
        f("def_sort_price_asc", "Sort: price low to high", "Price: Low to High"),
        f("def_sort_price_desc", "Sort: price high to low", "Price: High to Low"),
        f("def_sort_newest", "Sort: newest", "Latest Enrolled"),
        f("def_register_empty", "Text when there are no listings", "No verified listings available yet"),
      ],
    },
    {
      id: "def_floor",
      title: "03 — Floor plans",
      fields: [
        f("def_floor_eyebrow", "Section label", "03 — Technical Verification"),
        f("def_floor_title", "Section heading", "Interactive floor plans and unit details"),
        f(
          "def_floor_text",
          "Section text",
          "Scrutinize exact carpet dimensions, room orientation, and structural line plans before reserving a physical site visit.",
          { multiline: true },
        ),
        f("def_step1_title", "Step 1 title", "Search & Filter"),
        f("def_step1_desc", "Step 1 text", "Filter by localities, carpet area thresholds, and verified RERA numbers.", { multiline: true }),
        f("def_step2_title", "Step 2 title", "Inspect Blueprint"),
        f("def_step2_desc", "Step 2 text", "Review unit elevations, aspects, and layout diagrams on the interactive viewer.", { multiline: true }),
        f("def_step3_title", "Step 3 title", "Enquire & Visit"),
        f("def_step3_desc", "Step 3 text", "Register a direct inspection request with accredited agency representatives.", { multiline: true }),
        f("def_floorplan_single", "Floor plan name (one plan)", "Layout Blueprint"),
        f("def_floorplan_numbered", "Floor plan name (several plans)", "Floor Plan {n}", {
          hint: "{n} is replaced with the plan number.",
        }),
        f("def_floorplan_room", "Floor plan title when the listing has none", "Property Blueprint"),
      ],
    },
    {
      id: "def_videos",
      title: "Video showcase",
      fields: [
        f("def_videos_eyebrow", "Section label", "Video & Social Showcase"),
        f("def_videos_heading", "Section heading", "Property Walkthroughs & Social Highlights"),
      ],
    },
  ],

  template1: [
    HOME_HERO_GROUP,
    {
      id: "t1_projects",
      title: "New projects",
      fields: [
        f("t1_projects_title", "Section heading", "New Projects"),
        f("t1_projects_subtitle", "Section subtitle", "Discover Your Dream Home With Latest Projects."),
        f("t1_projects_badge", "Card badge when the project has no type", "Project"),
        f("t1_city_all", "City filter: all", "All"),
        f("t1_read_more", "Card link", "Read More →"),
        f("t1_see_more", "See more button", "See More"),
      ],
    },
    {
      id: "t1_properties",
      title: "Listed properties",
      fields: [
        f("t1_properties_title", "Section heading", "Listed Properties"),
        f("t1_properties_subtitle", "Section subtitle", "Handpicked Verified Homes & Investment Properties."),
        f("t1_property_badge", "Card badge when the property has no type", "Property"),
      ],
    },
    {
      id: "t1_videos",
      title: "Video showcase",
      fields: [
        f("t1_videos_eyebrow", "Section label", "Video Walkthroughs From Our Site"),
        f("t1_videos_heading", "Section heading", "Property & New Projects"),
      ],
    },
    {
      id: "t1_news",
      title: "News in 60 seconds",
      fields: [
        f("t1_news_eyebrow", "Section label", "Quick Market Briefings"),
        f("t1_news_title", "Section heading", "Real Estate News in 60 Seconds"),
        f("t1_news_fallback_title", "Title when a news item has none", "Market Update"),
        f("t1_watch_on", "Watch link", "Watch on {platform}", {
          hint: "{platform} is replaced with YouTube, Instagram, etc.",
        }),
        f("t1_channel_button", "Channel button", "Visit YouTube Channel"),
      ],
    },
  ],

  template2: [
    {
      id: "sig_hero",
      title: "Hero & search bar",
      fields: [
        f("sig_hero_headline", "Hero headline (fallback)", "Unlock the door to your future home", {
          hint: "Shown when the headline in Hero & Banners is empty. The last two words are shown in bold.",
        }),
        f("sig_hero_subheadline", "Hero subheadline (fallback)", "Verified homes, plots and commercial spaces curated by {company}.", {
          multiline: true,
          hint: "Shown when both the Hero subheadline and the brand tagline are empty.",
        }),
        ...searchBarFields("sig", {
          lease: "Lease",
          locationPlaceholder: "City, locality or project",
        }),
      ],
    },
    {
      id: "sig_listings",
      title: "Latest listings",
      fields: [
        f("sig_listings_eyebrow", "Section label", "Fresh on the market"),
        f("sig_listings_title", "Section heading", "Explore our latest listings"),
        f("sig_listings_subtitle", "Section subtitle", "Handpicked, verified homes and investment properties."),
        f("sig_city_all", "City filter: all", "All"),
        f("sig_for_prefix", "Word before the transaction type", "For", { hint: "Shown as e.g. “For Sale”." }),
        f("sig_featured_badge", "Badge when there is no transaction type", "Featured"),
        f("sig_beds", "Bedrooms label", "Beds"),
        f("sig_baths", "Bathrooms label", "Baths"),
        f("sig_enquire", "Enquire button", "Enquire"),
        f("sig_view_all_properties", "View all button", "View all properties"),
      ],
    },
    {
      id: "sig_projects",
      title: "New projects",
      fields: [
        f("sig_projects_eyebrow", "Section label", "New launches"),
        f("sig_projects_title", "Section heading", "Discover new projects"),
        f("sig_projects_subtitle", "Section subtitle", "Upcoming and ready-to-move developments from trusted builders."),
        f("sig_project_badge", "Card badge when the project has no status", "Project"),
        f("sig_rera", "RERA badge", "RERA"),
        f("sig_possession", "Possession label", "Possession"),
        f("sig_browse_projects", "Browse all button", "Browse all projects"),
      ],
    },
    {
      id: "sig_about",
      title: "About",
      fields: [
        f("sig_about_eyebrow", "Section label (fallback)", "About {company}", {
          hint: "Shown when the label in About Us is empty.",
        }),
        f("sig_about_headline", "Section heading (fallback)", "Why families choose {company}", {
          hint: "Shown when the headline in About Us is empty.",
        }),
        f("sig_about_years_label", "Years of experience label", "Years of trusted service"),
        f("sig_about_button", "About button", "More about us"),
      ],
    },
    {
      id: "sig_journey",
      title: "Journey cards",
      fields: [
        f("sig_journey_eyebrow", "Section label", "On your journey home"),
        f("sig_journey_title", "Section heading", "Whatever you need, we're with you"),
        f("sig_journey_subtitle", "Section subtitle", "Personalised guidance for every step — from the first search to handing over the keys.", { multiline: true }),
        f("sig_journey1_title", "Card 1 title", "Buy a home"),
        f("sig_journey1_desc", "Card 1 text", "Verified listings, transparent pricing and site visits arranged around your schedule.", { multiline: true }),
        f("sig_journey1_cta", "Card 1 link", "Find homes"),
        f("sig_journey2_title", "Card 2 title", "Rent a home"),
        f("sig_journey2_desc", "Card 2 text", "Move-in ready rentals with clear agreements and quick documentation support.", { multiline: true }),
        f("sig_journey2_cta", "Card 2 link", "Find rentals"),
        f("sig_journey3_title", "Card 3 title", "Invest smartly"),
        f("sig_journey3_desc", "Card 3 text", "New launches and high-yield commercial spaces vetted by our advisors.", { multiline: true }),
        f("sig_journey3_cta", "Card 3 link", "See projects"),
      ],
    },
    {
      id: "sig_videos",
      title: "Video showcase",
      fields: [
        f("sig_videos_eyebrow", "Section label", "Video walkthroughs"),
        f("sig_videos_heading", "Section heading", "Tour properties from anywhere"),
      ],
    },
    {
      id: "sig_news",
      title: "News",
      fields: [
        f("sig_news_eyebrow", "Section label", "Market in 60 seconds"),
        f("sig_news_title", "Section heading", "Real estate news & briefings"),
        f("sig_news_channel", "Channel button", "Visit channel"),
        f("sig_news_fallback_title", "Title when a news item has none", "Market update"),
        f("sig_watch_on", "Watch link", "Watch on {platform}", {
          hint: "{platform} is replaced with YouTube, Instagram, etc.",
        }),
      ],
    },
    {
      id: "sig_testimonials",
      title: "Testimonials",
      fields: [
        f("sig_testimonials_eyebrow", "Section label", "Client stories"),
        f("sig_testimonials_title", "Section heading", "What our clients say"),
        f("sig_testimonials_button", "All stories button", "All stories"),
        f("sig_testimonial_fallback_name", "Name when a testimonial has none", "Happy client"),
      ],
    },
    {
      id: "sig_cta",
      title: "Contact banner",
      fields: [
        f("sig_cta_title", "Heading (bold part)", "Ready to find the place"),
        f("sig_cta_title_light", "Heading (light part)", "you'll call home?"),
        f("sig_cta_text", "Text", "Talk to an advisor at {company} — we'll shortlist options, arrange site visits and handle the paperwork.", { multiline: true }),
        f("sig_cta_contact", "Contact button", "Contact us"),
        f("sig_cta_whatsapp", "WhatsApp button", "WhatsApp"),
      ],
    },
  ],
};

const DEFAULTS: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const groups of Object.values(TEMPLATE_TEXT_GROUPS)) {
    for (const group of groups) {
      for (const field of group.fields) map[field.key] = field.default;
    }
  }
  return map;
})();

export function getTemplateTextDefault(key: string): string {
  return DEFAULTS[key] ?? "";
}

export type TemplateText = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Returns a lookup that resolves a key to the agency's saved wording, or the
 * catalog default when nothing (or only whitespace) is saved, with tokens filled in.
 */
export function createTemplateText(
  settings: { templateContent?: Record<string, unknown> } | null | undefined,
  baseVars: Record<string, string | number> = {},
): TemplateText {
  const saved = (settings?.templateContent || {}) as Record<string, unknown>;
  return (key, vars) => {
    const raw = saved[key];
    const text = typeof raw === "string" && raw.trim() ? raw.trim() : getTemplateTextDefault(key);
    const all = { ...baseVars, ...vars };
    return text.replace(/\{(\w+)\}/g, (match, name) =>
      all[name] !== undefined ? String(all[name]) : match,
    );
  };
}

/** Keeps only known keys with non-empty text that differs from the default. */
export function normalizeTemplateContent(raw: unknown): Record<string, string> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(src)) {
    if (!(key in DEFAULTS) || typeof value !== "string") continue;
    const text = value.trim().slice(0, TEMPLATE_TEXT_MAX_CHARS);
    if (text && text !== DEFAULTS[key]) out[key] = text;
  }
  return out;
}
