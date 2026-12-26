/**
 * Project detail page designs for the public website.
 *  - The agency picks a default in Website Management → Template Design.
 *  - Each project can override it (Projects → Edit → "Website page design").
 */

export const PROJECT_TEMPLATE_IDS = ["classic", "launchpad", "metro", "skyline", "prestige", "complete", "pdf"] as const;
export type ProjectTemplateId = (typeof PROJECT_TEMPLATE_IDS)[number];

/** Value stored on a project: a template id, or "inherit" = use the website default. */
export type ProjectTemplateChoice = ProjectTemplateId | "inherit";

export const PROJECT_TEMPLATES: Array<{
  id: ProjectTemplateId;
  name: string;
  tagline: string;
  description: string;
}> = [
  {
    id: "classic",
    name: "Classic Showcase",
    tagline: "Centered hero · story-led",
    description:
      "Full-bleed centered hero, highlights, amenities, explore cards, master plan and a contact section.",
  },
  {
    id: "launchpad",
    name: "Launchpad",
    tagline: "Dark luxury · site-visit focused",
    description:
      "Hero with the enquiry form built in, configuration & price table with 'Get price' buttons, filterable amenities, floor-plan tabs, location and a closing call-to-action.",
  },
  {
    id: "metro",
    name: "Metro Clean",
    tagline: "Light & bright · WhatsApp focused",
    description:
      "Clean light layout with feature chips, 'Get price on WhatsApp' card, photo/video gallery tabs, floor-plan tabs, amenity checklist, developer block and a callback form.",
  },
  {
    id: "skyline",
    name: "Skyline Split",
    tagline: "Gallery left · details right",
    description:
      "Large photo gallery with thumbnails stays in view while the details scroll beside it: price card, fact sheet, amenity chips, about, then location and enquiry side by side.",
  },
  {
    id: "prestige",
    name: "Prestige Editorial",
    tagline: "Magazine style · premium",
    description:
      "Tall cinematic hero with a stats ribbon, large intro text, alternating photo stories, amenities on a dark panel and a private-viewing enquiry section.",
  },
  {
    id: "complete",
    name: "Complete Project Page",
    tagline: "3D design · full information",
    description:
      "Rotating 3D hoarding hero, blueprint fact sheet, picture carousel and construction tower, with every ticked detail of the project form in order: overview, configurations and prices, plans, amenities, location, gallery, investment, legal and downloads, with enquiry actions always in view.",
  },
  {
    id: "pdf",
    name: "PDF Brochure",
    tagline: "Custom PDF theme · full brochure",
    description:
      "Uses your attached project PDF's theme colors, pages, images and extracted content to build a bespoke interactive brochure landing page.",
  },
];

export function isProjectTemplateId(value: unknown): value is ProjectTemplateId {
  return typeof value === "string" && (PROJECT_TEMPLATE_IDS as readonly string[]).includes(value);
}

export function normalizeProjectTemplateChoice(value: unknown): ProjectTemplateChoice {
  return isProjectTemplateId(value) ? value : "inherit";
}

/** preview (from the dashboard) > project override > website default > classic */
export function resolveProjectTemplate(options: {
  preview?: unknown;
  projectChoice?: unknown;
  siteDefault?: unknown;
  /** The project has details only the complete design shows. */
  hasDetails?: boolean;
}): ProjectTemplateId {
  if (isProjectTemplateId(options.preview)) return options.preview;
  // preview of "website default" ignores the project's own choice
  if (options.preview !== "inherit" && isProjectTemplateId(options.projectChoice)) {
    return options.projectChoice;
  }
  const site = isProjectTemplateId(options.siteDefault) ? options.siteDefault : "classic";
  // "classic" is only the starting value; it has no room for the detailed sections
  return site === "classic" && options.hasDetails ? "complete" : site;
}
