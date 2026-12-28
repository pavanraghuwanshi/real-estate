"use client";

import React from "react";
import type { SanitizedPublicProject } from "@/services/publicPortalService";
import type { ProjectEnquiryContext } from "@/components/project/ProjectEnquiry";
import { ProjectCompleteTemplate } from "@/components/project/ProjectCompleteTemplate";
import { hasPageDetails } from "@/lib/projectContent";
import type { ProjectTemplateId } from "@/lib/projectTemplates";

type Basic =
  | "about"
  | "address"
  | "areaDescription"
  | "brochure"
  | "floorPlans"
  | "map"
  | "masterPlan"
  | "possession"
  | "priceNote"
  | "projectType"
  | "videos";

/** Ticked fields of the project form that a page design has no place for. */
const MISSING: Record<Exclude<ProjectTemplateId, "complete">, Basic[]> = {
  classic: ["about", "address", "floorPlans", "map", "possession", "priceNote"],
  launchpad: ["about", "areaDescription", "masterPlan"],
  metro: ["areaDescription", "masterPlan", "priceNote"],
  skyline: ["areaDescription", "brochure", "masterPlan"],
  prestige: ["about", "areaDescription", "brochure", "masterPlan", "priceNote", "projectType"],
  pdf: ["about", "address", "areaDescription", "floorPlans", "masterPlan", "priceNote", "videos"],
};

/**
 * "Show on website" must mean shown, whichever design the page has: adds the
 * ticked information the design itself leaves out, using the sections of the
 * Complete design. Renders nothing when the design already shows everything.
 */
export function ProjectMoreDetails({
  design,
  project,
  context,
}: {
  design: Exclude<ProjectTemplateId, "complete">;
  project: SanitizedPublicProject;
  context: ProjectEnquiryContext;
}) {
  const missing = (field: Basic) => MISSING[design].includes(field);
  const { location, media, content } = project;
  const map = missing("map") && project.showMap && Boolean(location.googleMapsEmbedUrl || (location.lat && location.lng));
  const address = missing("address") ? location.address : "";

  const rest: SanitizedPublicProject = {
    ...project,
    // already part of every design
    description: "",
    projectType: missing("projectType") ? project.projectType : "",
    amenities: [],
    reraNumber: "",
    totalUnits: 0,
    carpetArea: undefined,
    aboutUs: missing("about") ? project.aboutUs : "",
    areaDescription: missing("areaDescription") ? project.areaDescription : "",
    possessionDate: missing("possession") || content.completionNote ? project.possessionDate : undefined,
    priceNote: missing("priceNote") ? project.priceNote : "",
    showMap: map,
    location: {
      ...location,
      address,
      landmark: "",
      city: address || content.locality || map ? location.city : "",
      pincode: address ? location.pincode : undefined,
    },
    media: {
      ...media,
      coverImage: "",
      images: [],
      featureImages: [],
      socialMediaUrl: "",
      socialMediaUrls: [],
      videos: missing("videos") ? media.videos : [],
      floorPlans: missing("floorPlans") ? media.floorPlans : [],
      masterPlanUrl: missing("masterPlan") ? media.masterPlanUrl : "",
      brochureUrl: missing("brochure") ? media.brochureUrl : "",
    },
  };

  const something =
    hasPageDetails(content) ||
    content.locality ||
    rest.aboutUs ||
    rest.areaDescription ||
    rest.possessionDate ||
    rest.priceNote ||
    rest.furnishing ||
    rest.launchDate ||
    project.verifiedAt ||
    address ||
    map ||
    rest.media.brochureUrl ||
    rest.media.masterPlanUrl ||
    rest.media.floorPlans?.some((f) => f.imageUrl) ||
    rest.media.videos?.length;
  if (!something) return null;

  return (
    <div className="bg-[#f4f5f2] pt-12 text-slate-900 sm:pt-16">
      <ProjectCompleteTemplate embedded project={rest} related={[]} context={context} backHref="" />
    </div>
  );
}
