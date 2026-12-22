import type { IWebsiteSeoSettings } from "@/models/WebsiteSetting";

/** Website SEO settings: defaults and cleaning (settings save and the draft). */
export const DEFAULT_SEO: IWebsiteSeoSettings = {
  metaTitle: "",
  metaDescription: "",
  keywords: "",
  ogImageUrl: "",
  faviconUrl: "",
  googleSiteVerification: "",
  robotsIndex: true,
  pages: {
    homeTitle: "",
    homeDescription: "",
    propertiesTitle: "",
    propertiesDescription: "",
    projectsTitle: "",
    projectsDescription: "",
    contactTitle: "",
    contactDescription: "",
  },
};

export function normalizeSeo(raw?: Partial<IWebsiteSeoSettings> | null): IWebsiteSeoSettings {
  return {
    metaTitle: typeof raw?.metaTitle === "string" ? raw.metaTitle.trim() : "",
    metaDescription:
      typeof raw?.metaDescription === "string" ? raw.metaDescription.trim() : "",
    keywords: typeof raw?.keywords === "string" ? raw.keywords.trim() : "",
    ogImageUrl: typeof raw?.ogImageUrl === "string" ? raw.ogImageUrl.trim() : "",
    faviconUrl: typeof raw?.faviconUrl === "string" ? raw.faviconUrl.trim() : "",
    googleSiteVerification:
      typeof raw?.googleSiteVerification === "string"
        ? raw.googleSiteVerification.trim()
        : "",
    robotsIndex: raw?.robotsIndex !== undefined ? Boolean(raw.robotsIndex) : true,
    pages: {
      homeTitle: typeof raw?.pages?.homeTitle === "string" ? raw.pages.homeTitle.trim() : "",
      homeDescription:
        typeof raw?.pages?.homeDescription === "string" ? raw.pages.homeDescription.trim() : "",
      propertiesTitle:
        typeof raw?.pages?.propertiesTitle === "string"
          ? raw.pages.propertiesTitle.trim()
          : "",
      propertiesDescription:
        typeof raw?.pages?.propertiesDescription === "string"
          ? raw.pages.propertiesDescription.trim()
          : "",
      projectsTitle:
        typeof raw?.pages?.projectsTitle === "string"
          ? raw.pages.projectsTitle.trim()
          : "",
      projectsDescription:
        typeof raw?.pages?.projectsDescription === "string"
          ? raw.pages.projectsDescription.trim()
          : "",
      contactTitle:
        typeof raw?.pages?.contactTitle === "string"
          ? raw.pages.contactTitle.trim()
          : "",
      contactDescription:
        typeof raw?.pages?.contactDescription === "string"
          ? raw.pages.contactDescription.trim()
          : "",
    },
  };
}
