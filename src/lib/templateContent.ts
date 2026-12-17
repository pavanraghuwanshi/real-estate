/**
 * Editable copy for the public website home templates.
 *
 * Every line of text that the home templates render on their own (headings,
 * button labels, search options, empty states…) is listed here by key only:
 * the templates ship NO built-in wording. A line appears on the website only
 * when the agency writes it in Website Management → Template Text; an empty
 * line is hidden. Text is stored as a flat `{ [key]: string }` map in
 * `WebsiteSetting.templateContent`.
 *
 * Tokens: `{company}` is replaced with the agency's display name, and
 * `{platform}` / `{n}` where a field's hint says so.
 */

export type HomeTemplateId = "default" | "template1" | "template2";

export interface TemplateTextField {
  key: string;
  label: string;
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
  extra: Partial<Omit<TemplateTextField, "key" | "label">> = {},
): TemplateTextField => ({ key, label, ...extra });

/** Search bar labels; the same shape is used by every template with its own key prefix. */
function searchBarFields(prefix: string): TemplateTextField[] {
  return [
    f(`${prefix}_tab_all`, "Tab: All"),
    f(`${prefix}_tab_buy`, "Tab: Buy"),
    f(`${prefix}_tab_rent`, "Tab: Rent"),
    f(`${prefix}_tab_lease`, "Tab: Lease"),
    f(`${prefix}_tab_projects`, "Tab: Projects"),
    f(`${prefix}_search_location_label`, "Location field label"),
    f(`${prefix}_search_location_placeholder`, "Location field placeholder"),
    f(`${prefix}_search_type_label`, "Property type field label"),
    f(`${prefix}_search_type_any`, "Property type: any"),
    f(`${prefix}_search_type_residential`, "Property type: residential"),
    f(`${prefix}_search_type_commercial`, "Property type: commercial"),
    f(`${prefix}_search_type_land`, "Property type: land"),
    f(`${prefix}_search_beds_label`, "Bedrooms field label"),
    f(`${prefix}_search_beds_any`, "Bedrooms: any"),
    f(`${prefix}_search_beds_1`, "Bedrooms: 1"),
    f(`${prefix}_search_beds_2`, "Bedrooms: 2"),
    f(`${prefix}_search_beds_3`, "Bedrooms: 3"),
    f(`${prefix}_search_beds_4`, "Bedrooms: 4 or more"),
    f(`${prefix}_search_budget_label`, "Budget field label"),
    f(`${prefix}_search_budget_any`, "Budget: any"),
    f(`${prefix}_search_budget_30l`, "Budget: up to 30 lakh"),
    f(`${prefix}_search_budget_50l`, "Budget: up to 50 lakh"),
    f(`${prefix}_search_budget_1cr`, "Budget: up to 1 crore"),
    f(`${prefix}_search_budget_2_5cr`, "Budget: up to 2.5 crore"),
    f(`${prefix}_search_button`, "Search button"),
  ];
}

/** Hero + search bar shared by the Default template and Template Design 1. */
const HOME_HERO_GROUP: TemplateTextGroup = {
  id: "home_hero",
  title: "Hero & search bar",
  fields: [
    f("home_hero_headline", "Hero headline (used when Hero & Banners headline is empty)", {
      hint: "Shown when the headline in Hero & Banners is empty.",
    }),
    ...searchBarFields("home"),
  ],
};

export const TEMPLATE_TEXT_GROUPS: Record<HomeTemplateId, TemplateTextGroup[]> = {
  default: [
    HOME_HERO_GROUP,
    {
      id: "def_featured",
      title: "01 — Featured listing",
      fields: [
        f("def_featured_eyebrow", "Section label"),
        f("def_featured_badge", "Badge when there is no transaction type"),
        f("def_for_prefix", "Word before the transaction type", {
          hint: "Placed before the listing's transaction type (Sale, Rent…).",
        }),
        f("def_image_placeholder", "Text when the listing has no photo"),
        f("def_price_label", "Price label"),
        f("def_id_label", "Property ID label"),
        f("def_bhk_suffix", "Bedrooms suffix"),
        f("def_enquire_button", "Enquire button"),
        f("def_view_details", "View details button"),
        f("def_side_link", "Side card link"),
        f("def_portfolio_title", "Single-listing card title"),
        f("def_portfolio_text", "Single-listing card text"),
      ],
    },
    {
      id: "def_register",
      title: "02 — Property register",
      fields: [
        f("def_register_eyebrow", "Section label"),
        f("def_register_title", "Section heading"),
        f("def_sort_label", "Sort label"),
        f("def_sort_featured", "Sort: featured"),
        f("def_sort_price_asc", "Sort: price low to high"),
        f("def_sort_price_desc", "Sort: price high to low"),
        f("def_sort_newest", "Sort: newest"),
        f("def_register_empty", "Text when there are no listings"),
      ],
    },
    {
      id: "def_floor",
      title: "03 — Floor plans",
      fields: [
        f("def_floor_eyebrow", "Section label"),
        f("def_floor_title", "Section heading"),
        f(
          "def_floor_text",
          "Section text",
          { multiline: true },
        ),
        f("def_step1_title", "Step 1 title"),
        f("def_step1_desc", "Step 1 text", { multiline: true }),
        f("def_step2_title", "Step 2 title"),
        f("def_step2_desc", "Step 2 text", { multiline: true }),
        f("def_step3_title", "Step 3 title"),
        f("def_step3_desc", "Step 3 text", { multiline: true }),
        f("def_floorplan_single", "Floor plan name (one plan)"),
        f("def_floorplan_numbered", "Floor plan name (several plans)", {
          hint: "{n} is replaced with the plan number.",
        }),
        f("def_floorplan_room", "Floor plan title when the listing has none"),
      ],
    },
    {
      id: "def_videos",
      title: "Video showcase",
      fields: [
        f("def_videos_eyebrow", "Section label"),
        f("def_videos_heading", "Section heading"),
      ],
    },
  ],

  template1: [
    HOME_HERO_GROUP,
    {
      id: "t1_projects",
      title: "New projects",
      fields: [
        f("t1_projects_title", "Section heading"),
        f("t1_projects_subtitle", "Section subtitle"),
        f("t1_projects_badge", "Card badge when the project has no type"),
        f("t1_city_all", "City filter: all"),
        f("t1_read_more", "Card link"),
        f("t1_see_more", "See more button"),
      ],
    },
    {
      id: "t1_properties",
      title: "Listed properties",
      fields: [
        f("t1_properties_title", "Section heading"),
        f("t1_properties_subtitle", "Section subtitle"),
        f("t1_property_badge", "Card badge when the property has no type"),
      ],
    },
    {
      id: "t1_videos",
      title: "Video showcase",
      fields: [
        f("t1_videos_eyebrow", "Section label"),
        f("t1_videos_heading", "Section heading"),
      ],
    },
    {
      id: "t1_news",
      title: "News in 60 seconds",
      fields: [
        f("t1_news_eyebrow", "Section label"),
        f("t1_news_title", "Section heading"),
        f("t1_news_fallback_title", "Title when a news item has none"),
        f("t1_watch_on", "Watch link", {
          hint: "{platform} is replaced with YouTube, Instagram, etc.",
        }),
        f("t1_channel_button", "Channel button"),
      ],
    },
  ],

  template2: [
    {
      id: "sig_hero",
      title: "Hero & search bar",
      fields: [
        f("sig_hero_headline", "Hero headline (used when Hero & Banners headline is empty)", {
          hint: "Shown when the headline in Hero & Banners is empty. The last two words are shown in bold.",
        }),
        f("sig_hero_subheadline", "Hero subheadline (used when Hero subheadline and tagline are empty)", {
          multiline: true,
          hint: "Shown when both the Hero subheadline and the brand tagline are empty.",
        }),
        ...searchBarFields("sig"),
      ],
    },
    {
      id: "sig_listings",
      title: "Latest listings",
      fields: [
        f("sig_listings_eyebrow", "Section label"),
        f("sig_listings_title", "Section heading"),
        f("sig_listings_subtitle", "Section subtitle"),
        f("sig_city_all", "City filter: all"),
        f("sig_for_prefix", "Word before the transaction type", { hint: "Placed before the listing's transaction type (Sale, Rent…)." }),
        f("sig_featured_badge", "Badge when there is no transaction type"),
        f("sig_beds", "Bedrooms label"),
        f("sig_baths", "Bathrooms label"),
        f("sig_enquire", "Enquire button"),
        f("sig_view_all_properties", "View all button"),
      ],
    },
    {
      id: "sig_projects",
      title: "New projects",
      fields: [
        f("sig_projects_eyebrow", "Section label"),
        f("sig_projects_title", "Section heading"),
        f("sig_projects_subtitle", "Section subtitle"),
        f("sig_project_badge", "Card badge when the project has no status"),
        f("sig_rera", "RERA badge"),
        f("sig_possession", "Possession label"),
        f("sig_browse_projects", "Browse all button"),
      ],
    },
    {
      id: "sig_about",
      title: "About",
      fields: [
        f("sig_about_eyebrow", "Section label (used when About Us label is empty)", {
          hint: "Shown when the label in About Us is empty.",
        }),
        f("sig_about_headline", "Section heading (used when About Us headline is empty)", {
          hint: "Shown when the headline in About Us is empty.",
        }),
        f("sig_about_years_label", "Years of experience label"),
        f("sig_about_button", "About button"),
      ],
    },
    {
      id: "sig_journey",
      title: "Journey cards",
      fields: [
        f("sig_journey_eyebrow", "Section label"),
        f("sig_journey_title", "Section heading"),
        f("sig_journey_subtitle", "Section subtitle", { multiline: true }),
        f("sig_journey1_title", "Card 1 title"),
        f("sig_journey1_desc", "Card 1 text", { multiline: true }),
        f("sig_journey1_cta", "Card 1 link"),
        f("sig_journey2_title", "Card 2 title"),
        f("sig_journey2_desc", "Card 2 text", { multiline: true }),
        f("sig_journey2_cta", "Card 2 link"),
        f("sig_journey3_title", "Card 3 title"),
        f("sig_journey3_desc", "Card 3 text", { multiline: true }),
        f("sig_journey3_cta", "Card 3 link"),
      ],
    },
    {
      id: "sig_videos",
      title: "Video showcase",
      fields: [
        f("sig_videos_eyebrow", "Section label"),
        f("sig_videos_heading", "Section heading"),
      ],
    },
    {
      id: "sig_news",
      title: "News",
      fields: [
        f("sig_news_eyebrow", "Section label"),
        f("sig_news_title", "Section heading"),
        f("sig_news_channel", "Channel button"),
        f("sig_news_fallback_title", "Title when a news item has none"),
        f("sig_watch_on", "Watch link", {
          hint: "{platform} is replaced with YouTube, Instagram, etc.",
        }),
      ],
    },
    {
      id: "sig_testimonials",
      title: "Testimonials",
      fields: [
        f("sig_testimonials_eyebrow", "Section label"),
        f("sig_testimonials_title", "Section heading"),
        f("sig_testimonials_button", "All stories button"),
        f("sig_testimonial_fallback_name", "Name when a testimonial has none"),
      ],
    },
    {
      id: "sig_cta",
      title: "Contact banner",
      fields: [
        f("sig_cta_title", "Heading (bold part)"),
        f("sig_cta_title_light", "Heading (light part)"),
        f("sig_cta_text", "Text", { multiline: true }),
        f("sig_cta_contact", "Contact button"),
        f("sig_cta_whatsapp", "WhatsApp button"),
      ],
    },
  ],
};

const KNOWN_KEYS: Set<string> = new Set(
  Object.values(TEMPLATE_TEXT_GROUPS).flatMap((groups) =>
    groups.flatMap((group) => group.fields.map((field) => field.key)),
  ),
);

export type TemplateText = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Returns a lookup that resolves a key to the agency's saved wording with
 * tokens filled in, or "" when the agency has not written that line (the
 * templates then hide it).
 */
export function createTemplateText(
  settings: { templateContent?: Record<string, unknown> } | null | undefined,
  baseVars: Record<string, string | number> = {},
): TemplateText {
  const saved = (settings?.templateContent || {}) as Record<string, unknown>;
  return (key, vars) => {
    const raw = saved[key];
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) return "";
    const all = { ...baseVars, ...vars };
    return text
      .replace(/\{(\w+)\}/g, (match, name) => (all[name] !== undefined ? String(all[name]) : match))
      .trim();
  };
}

/** Keeps only known keys with non-empty text. */
export function normalizeTemplateContent(raw: unknown): Record<string, string> {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(src)) {
    if (!KNOWN_KEYS.has(key) || typeof value !== "string") continue;
    const text = value.trim().slice(0, TEMPLATE_TEXT_MAX_CHARS);
    if (text) out[key] = text;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Search bar helpers (shared by every home template)                  */
/* ------------------------------------------------------------------ */

export interface SearchTab {
  /** transactionType filter value, or "Projects" for the projects page. */
  id: string;
  label: string;
}

/** Search tabs that the agency has labelled; unlabelled tabs are hidden. */
export function getSearchTabs(t: TemplateText, prefix: string): SearchTab[] {
  return [
    { id: "", label: t(`${prefix}_tab_all`) },
    { id: "Sale", label: t(`${prefix}_tab_buy`) },
    { id: "Rent", label: t(`${prefix}_tab_rent`) },
    { id: "Lease", label: t(`${prefix}_tab_lease`) },
    { id: "Projects", label: t(`${prefix}_tab_projects`) },
  ].filter((tab) => tab.label);
}

export interface SearchSelect {
  id: "category" | "bedrooms" | "budget";
  label: string;
  /** Text of the "no filter" option; may be empty (a blank option). */
  anyLabel: string;
  options: Array<{ value: string; label: string }>;
}

/**
 * Search dropdowns with the options the agency has labelled. A dropdown with
 * no labelled options is left out entirely. Option values are the filter
 * values the listings page understands.
 */
export function getSearchSelects(t: TemplateText, prefix: string): SearchSelect[] {
  const build = (
    id: SearchSelect["id"],
    key: string,
    options: Array<[value: string, key: string]>,
  ): SearchSelect => ({
    id,
    label: t(`${prefix}_search_${key}_label`),
    anyLabel: t(`${prefix}_search_${key}_any`),
    options: options
      .map(([value, optionKey]) => ({ value, label: t(`${prefix}_search_${key}_${optionKey}`) }))
      .filter((o) => o.label),
  });
  return [
    build("category", "type", [
      ["Residential", "residential"],
      ["Commercial", "commercial"],
      ["Land", "land"],
    ]),
    build("bedrooms", "beds", [
      ["1", "1"],
      ["2", "2"],
      ["3", "3"],
      ["4", "4"],
    ]),
    build("budget", "budget", [
      ["3000000", "30l"],
      ["5000000", "50l"],
      ["10000000", "1cr"],
      ["25000000", "2_5cr"],
    ]),
  ].filter((s) => s.options.length > 0);
}

/** lg grid columns for a search bar with a location field, N dropdowns and the button. */
export const SEARCH_GRID_COLUMNS = [
  "lg:grid-cols-[1fr_auto]",
  "lg:grid-cols-[1.3fr_1fr_auto]",
  "lg:grid-cols-[1.3fr_1fr_1fr_auto]",
  "lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto]",
] as const;
