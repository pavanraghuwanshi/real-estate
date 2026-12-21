/**
 * Editable copy for the public website home templates.
 *
 * Every line of text that the home templates render on their own (headings,
 * button labels, search options, empty states…) is listed here by key. In
 * Signature Showcase every line has default wording (shown while the line is
 * empty, "-" hides it); in the other templates a line appears only when the
 * agency writes it in Website Management → Template Text. Text is stored as a flat `{ [key]: string }` map in
 * `WebsiteSetting.templateContent`.
 *
 * Tokens: `{company}` is replaced with the agency's display name, and
 * `{platform}` / `{n}` where a field's hint says so.
 */

import { SITE_TEXT_GROUPS } from "@/lib/siteText";

export type HomeTemplateId = "default" | "template1" | "template2";

export interface TemplateTextField {
  key: string;
  label: string;
  multiline?: boolean;
  hint?: string;
  /** Page wording only: shown when the line is empty (instead of hiding it). */
  defaultText?: string;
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

/** A line with default wording (Signature Showcase): shown when the line is empty. */
const d = (
  key: string,
  label: string,
  defaultText: string,
  extra: Partial<Omit<TemplateTextField, "key" | "label" | "defaultText">> = {},
): TemplateTextField => ({
  key,
  label,
  ...extra,
  defaultText,
  hint: [`Default: ${defaultText}`, extra.hint, "Write - to hide."].filter(Boolean).join(" · "),
});

/** Page-wording groups placed among the home sections instead of after them. */
const HOME_SITE_GROUPS = ["pw_latest", "pw_projects", "pw_register"];
const siteGroup = (id: string): TemplateTextGroup => {
  const group = SITE_TEXT_GROUPS.find((g) => g.id === id);
  if (!group) throw new Error(`Unknown page wording group: ${id}`);
  return group;
};

/** Hero shared by the Editorial Blueprint template and Template Design 1. */
const HOME_HERO_GROUP: TemplateTextGroup = {
  id: "home_hero",
  title: "Hero",
  fields: [
    f("home_hero_headline", "Hero headline (used when Hero & Banners headline is empty)", {
      hint: "Shown when the headline in Hero & Banners is empty.",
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

  // Signature Showcase: groups follow the home page from top to bottom. Every
  // line has default wording: empty = default, own text replaces it, "-" hides it.
  template2: [
    {
      id: "sig_hero",
      title: "Home · Hero",
      fields: [
        d("sig_hero_headline", "Hero headline (used when Hero & Banners headline is empty)", "Unlock the door to your future home", {
          hint: "Shown when the headline in Hero & Banners is empty. The last two words are shown in bold.",
        }),
        d(
          "sig_hero_subheadline",
          "Hero subheadline (used when Hero subheadline and tagline are empty)",
          "Verified homes, plots and commercial spaces curated by {company}.",
          { multiline: true, hint: "Shown when both the Hero subheadline and the brand tagline are empty." },
        ),
      ],
    },
    {
      id: "sig_listings",
      title: "Home · Featured properties",
      description: "The first property section on the home page.",
      fields: [
        d("sig_listings_eyebrow", "Section label", "Handpicked for you"),
        d("sig_listings_title", "Section heading", "Featured Properties"),
        d("sig_listings_subtitle", "Section subtitle", "Handpicked, verified homes and investment properties."),
        d("sig_city_all", "City filter: all", "All"),
        d("sig_for_prefix", "Word before the transaction type", "For", {
          hint: "Placed before the listing's transaction type (Sale, Rent…).",
        }),
        d("sig_featured_badge", "Badge when there is no transaction type", "Featured"),
        d("sig_beds", "Bedrooms label", "Beds"),
        d("sig_baths", "Bathrooms label", "Baths"),
        d("sig_enquire", "Enquire button", "Enquire"),
        d("sig_view_all_properties", "View all button", "View all properties"),
      ],
    },
    siteGroup("pw_latest"),
    {
      id: "sig_projects",
      title: "Home · New projects",
      fields: [
        d("sig_projects_eyebrow", "Section label", "FEATURED PROJECTS"),
        d("sig_projects_title", "Section heading", "Our Projects"),
        d("sig_projects_subtitle", "Section subtitle", "Explore our handpicked residential and commercial developments."),
        d("sig_project_badge", "Card badge when the project has no status", "New Launch"),
        d("sig_rera", "RERA badge", "RERA"),
        d("sig_possession", "Possession label", "Possession"),
        d("sig_browse_projects", "Browse all button", "Explore All Projects"),
        ...siteGroup("pw_projects").fields,
      ],
    },
    {
      id: "sig_about",
      title: "Home · About",
      fields: [
        d("sig_about_eyebrow", "Section label (used when About Us label is empty)", "About {company}", {
          hint: "Shown when the label in About Us is empty.",
        }),
        d("sig_about_headline", "Section heading (used when About Us headline is empty)", "Why families choose {company}", {
          hint: "Shown when the headline in About Us is empty.",
        }),
        d("sig_about_years_label", "Years of experience label", "Years of trusted service"),
        d("sig_about_button", "About button", "Read more about us"),
      ],
    },
    {
      id: "sig_journey",
      title: "Home · Journey cards",
      fields: [
        d("sig_journey_eyebrow", "Section label", "On your journey home"),
        d("sig_journey_title", "Section heading", "Whatever you need, we're with you"),
        d(
          "sig_journey_subtitle",
          "Section subtitle",
          "Personalised guidance for every step — from the first search to handing over the keys.",
          { multiline: true },
        ),
        d("sig_journey1_title", "Card 1 title", "Buy a home"),
        d(
          "sig_journey1_desc",
          "Card 1 text",
          "Verified listings, transparent pricing and site visits arranged around your schedule.",
          { multiline: true },
        ),
        d("sig_journey1_cta", "Card 1 link", "Find homes"),
        d("sig_journey2_title", "Card 2 title", "Rent a home"),
        d("sig_journey2_desc", "Card 2 text", "Move-in ready rentals with clear agreements and quick documentation support.", {
          multiline: true,
        }),
        d("sig_journey2_cta", "Card 2 link", "Find rentals"),
        d("sig_journey3_title", "Card 3 title", "Invest smartly"),
        d("sig_journey3_desc", "Card 3 text", "New launches and high-yield commercial spaces vetted by our advisors.", {
          multiline: true,
        }),
        d("sig_journey3_cta", "Card 3 link", "See projects"),
      ],
    },
    {
      id: "sig_videos",
      title: "Home · Video showcase",
      fields: [
        d("sig_videos_eyebrow", "Section label", "Video walkthroughs"),
        d("sig_videos_heading", "Section heading", "Tour properties from anywhere"),
      ],
    },
    {
      id: "sig_news",
      title: "Home · News",
      fields: [
        d("sig_news_eyebrow", "Section label", "Market in 60 seconds"),
        d("sig_news_title", "Section heading", "Real estate news & briefings"),
        d("sig_news_channel", "Channel button", "Visit channel"),
        d("sig_news_fallback_title", "Title when a news item has none", "News video"),
        d("sig_watch_on", "Watch link", "Watch on {platform}", {
          hint: "{platform} is replaced with YouTube, Instagram, etc.",
        }),
      ],
    },
    {
      id: "sig_testimonials",
      title: "Home · Testimonials",
      fields: [
        d("sig_testimonials_eyebrow", "Section label", "Client stories"),
        d("sig_testimonials_title", "Section heading", "What our clients say"),
        d("sig_testimonials_button", "All stories button", "All stories"),
        d("sig_testimonial_fallback_name", "Name when a testimonial has none", "Client"),
      ],
    },
    {
      id: "sig_cta",
      title: "Home · Contact banner",
      fields: [
        d("sig_cta_title", "Heading (bold part)", "Ready to find the place"),
        d("sig_cta_title_light", "Heading (light part)", "you'll call home?"),
        d(
          "sig_cta_text",
          "Text",
          "Talk to an advisor at {company} — we'll shortlist options, arrange site visits and handle the paperwork.",
          { multiline: true },
        ),
        d("sig_cta_contact", "Contact button", "Contact us"),
        d("sig_cta_whatsapp", "WhatsApp button", "WhatsApp"),
      ],
    },
    siteGroup("pw_register"),
    // header, footer, About, Contact, custom pages… (with default wording)
    ...SITE_TEXT_GROUPS.filter((g) => !HOME_SITE_GROUPS.includes(g.id)),
  ],
};

const KNOWN_KEYS: Set<string> = new Set(
  Object.values(TEMPLATE_TEXT_GROUPS).flatMap((groups) =>
    groups.flatMap((group) => group.fields.map((field) => field.key)),
  ),
);

/** Default wording of lines that have one (Signature Showcase). */
const DEFAULT_TEXT: Record<string, string> = Object.fromEntries(
  Object.values(TEMPLATE_TEXT_GROUPS).flatMap((groups) =>
    groups.flatMap((group) =>
      group.fields.filter((field) => field.defaultText).map((field) => [field.key, field.defaultText as string]),
    ),
  ),
);

export type TemplateText = (key: string, vars?: Record<string, string | number>) => string;

/**
 * Returns a lookup that resolves a key to the agency's saved wording with
 * tokens filled in. An empty line falls back to its default wording (lines
 * that have one), else "" (the templates then hide it); "-" always hides.
 */
export function createTemplateText(
  settings: { templateContent?: Record<string, unknown> } | null | undefined,
  baseVars: Record<string, string | number> = {},
): TemplateText {
  const saved = (settings?.templateContent || {}) as Record<string, unknown>;
  return (key, vars) => {
    const raw = saved[key];
    const own = typeof raw === "string" ? raw.trim() : "";
    if (own === "-") return "";
    const text = own || DEFAULT_TEXT[key] || "";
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
