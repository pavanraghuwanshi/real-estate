import { normalizePageContent, type ProjectConfiguration, type ProjectPageContent } from "./projectContent";
import type { ProjectTemplateId } from "./projectTemplates";

/** Detailed part of the Create / Edit project form, as sent in `details`. */
export interface ProjectDetailsForm {
  description: string;
  launchDate: string;
  possessionDate: string;
  featuredOnWebsite: boolean;
  homepageOrder: string;
  isArchived: boolean;
  leadOwnerId: string;
  verifiedAt: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  /** Holds the "Show on website" ticks of every field, basic ones included. */
  content: ProjectPageContent;
}

/** What the form needs from the server (GET /api/projects/form-options). */
export interface ProjectFormOptions {
  /** Saved details; null for a new project. */
  details: ProjectDetailsForm | null;
  siteTemplate: ProjectTemplateId;
  staff: Array<{ id: string; name: string }>;
  suggestions: { categories: string[]; developers: string[]; localities: string[]; tags: string[] };
  /** Rows built from the CRM units of this project. */
  inventory: Array<Pick<ProjectConfiguration, "name" | "area" | "price" | "towerFloor" | "availability" | "totalUnits" | "availableUnits">>;
  enquiries: Array<{ type: string; count: number }>;
  engagement: Record<string, number>;
}

export function emptyProjectDetails(): ProjectDetailsForm {
  return {
    description: "",
    launchDate: "",
    possessionDate: "",
    featuredOnWebsite: false,
    homepageOrder: "",
    isArchived: false,
    leadOwnerId: "",
    verifiedAt: "",
    slug: "",
    metaTitle: "",
    metaDescription: "",
    content: normalizePageContent(null),
  };
}
