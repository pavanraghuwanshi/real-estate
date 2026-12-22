/**
 * Page wording for the Signature Showcase (3D Ready) template: every fixed
 * line the shared pages print on their own (header, footer, About, Contact,
 * custom-page blocks, forms…). Each line has a default (the original
 * wording) and can be changed in Website Management → Template Text
 * (Signature Showcase → "Page wording" groups). Stored in templateContent.
 *
 *  - empty  → the default wording
 *  - "-"    → the line is hidden (where hiding makes sense)
 *  - tokens → {company}, plus the ones named in a field's hint
 *
 * Other home templates always get the default wording.
 */

import type { TemplateTextGroup } from "@/lib/templateContent";
import type { SiteMenuItem } from "@/lib/siteContent";

type Def = [key: string, label: string, defaultText: string, hint?: string, multiline?: boolean];

const GROUPS: Array<{ id: string; title: string; description?: string; fields: Def[] }> = [
  {
    id: "pw_header",
    title: "Page wording · Header menu",
    description: "Standard menu (used when no custom menu is set in Header & Menu).",
    fields: [
      ["pw_nav_home", "Home", "Home"],
      ["pw_nav_buy", "Buy (dropdown)", "Buy"],
      ["pw_nav_buy_homes", "Buy → homes", "Homes for sale"],
      ["pw_nav_buy_projects", "Buy → projects", "New projects"],
      ["pw_nav_buy_commercial", "Buy → commercial", "Commercial for sale"],
      ["pw_nav_rent", "Rent (dropdown)", "Rent"],
      ["pw_nav_rent_homes", "Rent → homes", "Rental homes & villas"],
      ["pw_nav_rent_commercial", "Rent → commercial", "Commercial lease"],
      ["pw_nav_properties", "Properties", "Properties"],
      ["pw_nav_projects", "Projects", "Projects"],
      ["pw_nav_about", "About", "About"],
      ["pw_nav_reviews", "Reviews", "Reviews"],
      ["pw_m_all", "Phone menu: all properties", "All Properties"],
      ["pw_m_buy", "Phone menu: buy", "Buy Properties"],
      ["pw_m_rent", "Phone menu: rent", "Rent Properties"],
      ["pw_m_projects", "Phone menu: projects", "New Projects"],
      ["pw_m_commercial", "Phone menu: commercial", "Commercial Spaces"],
      ["pw_m_about", "Phone menu: about", "About Us"],
      ["pw_m_testimonials", "Phone menu: testimonials", "Testimonials"],
      ["pw_m_contact", "Phone menu: contact", "Contact"],
      ["pw_list_property", "List Property button", "List Property"],
      ["pw_free_badge", "“Free” badge on List Property", "Free", "Write - to hide."],
      ["pw_post_req", "Post Your Requirement button", "Post Your Requirement"],
      ["pw_contact_btn", "Contact button (computer)", "Talk to an expert"],
      ["pw_call_label", "Label above the phone number", "Call us now"],
      ["pw_contact_short", "Contact button on phones", "Contact"],
      ["pw_call_now", "Call button (when Contact page is hidden)", "Call now"],
      ["pw_m_call", "Phone menu call button", "Call {phone}", "{phone} is replaced with the office number."],
    ],
  },
  {
    id: "pw_footer",
    title: "Page wording · Footer",
    fields: [
      ["pw_f_explore", "Column heading: Explore", "Explore"],
      ["pw_f_home", "Explore → Home", "Home"],
      ["pw_f_sale", "Explore → for sale", "Properties for sale"],
      ["pw_f_rent", "Explore → lease / rent", "Property for long term lease/rent"],
      ["pw_f_projects", "Explore → projects", "New launches"],
      ["pw_f_commercial", "Explore → commercial", "Commercial spaces"],
      ["pw_f_company", "Column heading: Company", "Company"],
      ["pw_f_about", "Company → About", "About us"],
      ["pw_f_stories", "Company → stories", "Client stories"],
      ["pw_f_contact", "Company → contact", "Contact & office visit"],
      ["pw_f_visit", "Column heading: contact details", "Visit or call"],
      ["pw_f_offices", "Offices heading", "Our offices"],
      ["pw_f_locations", "Offices count", "{n} locations", "{n} is replaced with the number of offices."],
      ["pw_f_all_addresses", "View all addresses link", "View all addresses"],
      ["pw_head_office", "Head office label", "Head Office"],
      ["pw_directions", "Directions link", "Directions"],
      ["pw_rera_no", "RERA number label", "RERA No."],
      ["pw_rights", "Default copyright", "© {year} {company}. All rights reserved.", "Used when Footer Section → copyright is empty. {year} = current year."],
    ],
  },
  {
    id: "pw_about",
    title: "Page wording · About page",
    fields: [
      ["pw_about_crumb", "Breadcrumb", "About us"],
      ["pw_about_eyebrow", "Banner label (when About Us label is empty)", "About {company}"],
      ["pw_about_title", "Banner heading (when About Us headline is empty)", "The people behind {company}"],
      ["pw_about_story_label", "Story label", "Our story"],
      ["pw_about_story_title", "Story heading", "About {company}"],
      ["pw_stat_years", "Number label 1 (years)", "Years of Excellence"],
      ["pw_stat_sold", "Number label 2 (properties)", "Properties Delivered"],
      ["pw_stat_clients", "Number label 3 (clients)", "Happy Families & Investors"],
      ["pw_stat_team", "Number label 4 (team)", "Advisory Specialists"],
      ["pw_about_visit", "Office card heading", "Visit our office"],
      ["pw_about_branches", "Branch offices heading", "Branch offices"],
      ["pw_about_browse", "Office card button 1", "Browse listings"],
      ["pw_about_contact", "Office card button 2", "Contact office"],
      ["pw_about_mission", "Mission heading (when About Us is empty)", "Our mission"],
      ["pw_about_vision", "Vision heading (when About Us is empty)", "Our vision"],
      ["pw_about_why_label", "Highlights label", "Why choose us"],
      ["pw_about_why_title", "Highlights heading", "Why buyers & investors trust {company}"],
      ["pw_about_values", "Values heading (when empty)", "What we stand for"],
      ["pw_about_founder", "Founder label (when empty)", "Meet the founder"],
      ["pw_about_members", "Affiliations heading (when empty)", "Members of"],
    ],
  },
  {
    id: "pw_contact",
    title: "Page wording · Contact page",
    fields: [
      ["pw_c_crumb", "Breadcrumb", "Contact"],
      ["pw_c_eyebrow", "Banner label", "We're here to help"],
      ["pw_c_title", "Banner heading (bold part)", "Let's talk about"],
      ["pw_c_title_light", "Banner heading (light part)", "your next home"],
      ["pw_c_subtitle", "Banner text", "Reach the {company} team by phone, WhatsApp, email — or send a message below.", undefined, true],
      ["pw_c_whatsapp", "WhatsApp button", "WhatsApp"],
      ["pw_c_card_head", "Info card: head office", "Head office"],
      ["pw_c_card_address", "Info card: address", "Office address"],
      ["pw_c_card_call", "Info card: phone", "Call us"],
      ["pw_c_card_email", "Info card: email", "Email"],
      ["pw_c_card_hours", "Info card: working hours", "Working hours"],
      ["pw_c_affiliated", "Affiliations label", "Affiliated with:"],
      ["pw_c_form_label", "Form label", "Send a message"],
      ["pw_c_form_title", "Form heading", "How can we help?"],
      ["pw_c_type_general", "Enquiry type 1", "General question"],
      ["pw_c_type_requirement", "Enquiry type 2", "I'm looking for a property"],
      ["pw_c_type_visit", "Enquiry type 3", "Book an office visit"],
      ["pw_c_type_callback", "Enquiry type 4", "Request a call back"],
      ["pw_c_looking", "“I'm looking to” question (when empty)", "I'm looking to"],
      ["pw_c_name", "Field: name", "Full name"],
      ["pw_c_name_ph", "Field: name example", "e.g. Rahul Sharma"],
      ["pw_c_mobile", "Field: mobile", "Mobile"],
      ["pw_c_mobile_ph", "Field: mobile example", "10-digit mobile"],
      ["pw_c_email", "Field: email", "Email"],
      ["pw_c_email_ph", "Field: email example", "you@example.com"],
      ["pw_c_datetime", "Field: date & time", "Preferred date & time"],
      ["pw_c_message", "Field: message", "Message"],
      ["pw_c_message_ph", "Field: message example", "Tell us a little about what you need..."],
      ["pw_c_message_req_ph", "Field: message example (looking for a property)", "e.g. 3 BHK in Bengaluru, budget ₹ 1.2 Cr, ready to move"],
      ["pw_c_privacy", "Note under the form", "Your details stay private. No spam.", "Write - to hide."],
      ["pw_c_send", "Send button", "Send message"],
      ["pw_c_sending", "Send button while sending", "Sending..."],
      ["pw_c_sent_title", "After sending: heading", "Message sent!"],
      ["pw_c_sent_text", "After sending: text", "Thanks for reaching out. Someone from {company} will get back to you shortly.", undefined, true],
      ["pw_c_sent_again", "After sending: button", "Send another message"],
      ["pw_c_required", "Warning: missing name / mobile", "Please provide your name and mobile number."],
      ["pw_c_offices_label", "Offices label", "Our presence"],
      ["pw_c_offices_title", "Offices heading", "Visit us at any of our offices"],
      ["pw_c_branch", "Branch name when empty", "Branch Office"],
    ],
  },
  {
    id: "pw_latest",
    title: "Home · Latest properties (Sale / Rent)",
    description: "Tabs and buttons. The heading and how many to show are in the Latest Properties tab.",
    fields: [
      ["pw_latest_all", "Latest Properties tab: all", "All"],
      ["pw_latest_sale", "Latest Properties tab: sale", "For Sale"],
      ["pw_latest_rent", "Latest Properties tab: rent", "For Rent"],
      ["pw_latest_view_all", "Latest Properties button (All)", "View all latest properties"],
      ["pw_latest_view_sale", "Latest Properties button (Sale)", "View all properties for sale"],
      ["pw_latest_view_rent", "Latest Properties button (Rent)", "View all rentals"],
    ],
  },
  {
    id: "pw_projects",
    title: "Home · New projects (more)",
    fields: [
      ["pw_price_from", "Project price", "From {price}", "{price} is replaced with the starting price."],
      ["pw_project_type", "Project label when it has no type", "Featured Development"],
      [
        "pw_project_desc",
        "Project text when it has no description",
        "Discover {name} by {developer}{city}. Explore floor plans, amenities, and pricing details.",
        "{name}, {developer} and {city} (“ in Nagpur”) are filled in.",
        true,
      ],
    ],
  },
  {
    id: "pw_register",
    title: "Home · Free listing banner",
    description: "Heading, text and button are in the Home Extras tab.",
    fields: [
      ["pw_reg_badge", "Free listing banner: badge", "100% Free Listing", "Write - to hide."],
      ["pw_reg_point1", "Free listing banner: point 1", "Takes 2 minutes", "Write - to hide."],
      ["pw_reg_point2", "Free listing banner: point 2", "Verified buyers & tenants", "Write - to hide."],
      ["pw_reg_point3", "Free listing banner: point 3", "No hidden charges", "Write - to hide."],
      ["pw_reg_note", "Free listing banner: note under button", "Sell or rent out — residential, commercial or land", "Write - to hide."],
    ],
  },
  {
    id: "pw_pages",
    title: "Page wording · Custom pages & forms",
    fields: [
      ["pw_crumb_home", "Breadcrumb: home", "Home"],
      ["pw_card_more", "Card button (when its text is empty)", "Learn more"],
      ["pw_view_all", "Listings “View all” (when empty)", "View all"],
      ["pw_form_name", "Form field: name", "Name"],
      ["pw_form_name_ph", "Form field: name example", "Your full name"],
      ["pw_form_phone", "Form field: phone", "Phone"],
      ["pw_form_phone_ph", "Form field: phone example", "10-digit number"],
      ["pw_form_email", "Form field: email", "Email"],
      ["pw_form_email_ph", "Form field: email example", "you@mail.com"],
      ["pw_form_select", "Choice list: empty option", "Select…"],
      ["pw_form_send", "Send button (when empty)", "Send enquiry"],
      ["pw_form_sending", "Send button while sending", "Sending…"],
      ["pw_form_required", "Warning: missing name / phone", "Please enter your name and phone number."],
      ["pw_form_ok_title", "Sent: heading", "Enquiry sent"],
      ["pw_form_ok_text", "Sent: text", "Thank you! Our team will contact you shortly."],
      ["pw_form_err_title", "Not sent: heading", "Not sent"],
      ["pw_form_err_text", "Not sent: text", "Please try again."],
    ],
  },
];

export const SITE_TEXT_DEFAULTS: Record<string, string> = Object.fromEntries(
  GROUPS.flatMap((g) => g.fields.map(([key, , def]) => [key, def])),
);

/** Template Text groups (Signature Showcase only); defaults shown as examples. */
export const SITE_TEXT_GROUPS: TemplateTextGroup[] = GROUPS.map((g) => ({
  id: g.id,
  title: g.title,
  description: g.description,
  fields: g.fields.map(([key, label, def, hint, multiline]) => ({
    key,
    label,
    multiline,
    defaultText: def,
    hint: [`Default: ${def}`, hint].filter(Boolean).join(" · "),
  })),
}));

/**
 * Menu names (header): editable from Website Management → Navbar Control, so
 * they apply whichever home template is live. All other page wording is
 * Signature Showcase only.
 */
export const NAV_TEXT_KEYS: ReadonlySet<string> = new Set(
  (GROUPS.find((g) => g.id === "pw_header")?.fields || []).map(([key]) => key),
);

export type SiteText = (key: string, vars?: Record<string, string | number>) => string;

function fill(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (m, name) => (vars[name] !== undefined ? String(vars[name]) : m)).trim();
}

/**
 * Page wording lookup: the agency's text (Signature Showcase only) or the
 * default. "-" hides the line (returns "").
 */
export function getSiteText(settings: any, baseVars: Record<string, string | number> = {}): SiteText {
  const t = settings?.homeTemplate;
  const signature = !t || t === "template2";
  const all = settings?.templateContent || {};
  const company = settings?.branding?.companyName?.trim() || "";
  return (key, vars) => {
    const own = signature || NAV_TEXT_KEYS.has(key) ? all[key] : undefined;
    const raw = typeof own === "string" ? own.trim() : "";
    if (raw === "-") return "";
    const text = raw || SITE_TEXT_DEFAULTS[key] || "";
    return fill(text, { company, year: new Date().getFullYear(), ...baseVars, ...vars });
  };
}

/**
 * The standard header menu (what the Signature Showcase header shows when no
 * custom menu is saved), as editable menu rows: same order, current names and
 * Navbar Control switches. Used by the customizer's "Start from the standard
 * menu" button so the admin edits the default instead of starting empty.
 */
export function standardSiteMenu(settings: any): SiteMenuItem[] {
  const w = getSiteText(settings);
  const vis = settings?.navbarVisibility || {};
  const on = (k: string) => vis[k] !== false;
  const menu: SiteMenuItem[] = [];
  if (on("home")) menu.push({ label: w("pw_nav_home"), href: "/portal-properties", children: [] });
  if (on("buy"))
    menu.push({
      label: w("pw_nav_buy"),
      href: "",
      children: [
        { label: w("pw_nav_buy_homes"), href: "/portal-listings?transactionType=Sale" },
        { label: w("pw_nav_buy_projects"), href: "/portal-projects" },
        { label: w("pw_nav_buy_commercial"), href: "/portal-listings?category=Commercial&transactionType=Sale" },
      ],
    });
  if (on("rent"))
    menu.push({
      label: w("pw_nav_rent"),
      href: "",
      children: [
        { label: w("pw_nav_rent_homes"), href: "/portal-listings?transactionType=Rent" },
        { label: w("pw_nav_rent_commercial"), href: "/portal-listings?category=Commercial&transactionType=Lease" },
      ],
    });
  if (on("properties")) menu.push({ label: w("pw_nav_properties"), href: "/portal-listings", children: [] });
  if (on("projects")) menu.push({ label: w("pw_nav_projects"), href: "/portal-projects", children: [] });
  if (on("about")) menu.push({ label: w("pw_nav_about"), href: "/portal-about", children: [] });
  if (on("testimonials")) menu.push({ label: w("pw_nav_reviews"), href: "/portal-testimonials", children: [] });
  return menu.map((m) => ({
    ...m,
    children: m.children.filter((c) => c.label),
  })).filter((m) => m.label);
}
