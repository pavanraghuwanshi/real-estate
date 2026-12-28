import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb/db";
import { Project } from "@/models/Project";
import { ProjectUnit } from "@/models/ProjectUnit";
import { PublicInquiry } from "@/models/PublicInquiry";
import { User } from "@/models/User";
import { MasterOption } from "@/models/MasterOption";
import {
  PROJECT_CATEGORIES,
  cleanProjectSlug,
  normalizePageContent,
  pageContentProblem,
} from "@/lib/projectContent";
import { isProjectTemplateId } from "@/lib/projectTemplates";
import { WebsiteSetting } from "@/models/WebsiteSetting";
import type { ProjectDetailsForm, ProjectFormOptions } from "@/lib/projectDetailsForm";

/** The detailed part of the Create / Edit project form: its choices, saved values and saving. */

export class ProjectDetailsError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const day = (d?: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

async function findProject(id: string, orgAdminId: string | undefined) {
  if (!Types.ObjectId.isValid(id) || orgAdminId === "") return null;
  return Project.findOne({
    _id: new Types.ObjectId(id),
    isDeleted: { $ne: true },
    ...(orgAdminId ? { adminId: new Types.ObjectId(orgAdminId) } : {}),
  }).lean();
}

/** One configuration row per unit type, from the CRM inventory. */
async function inventoryRows(projectId: Types.ObjectId) {
  const groups = await ProjectUnit.aggregate([
    { $match: { projectId, status: { $nin: ["Cancelled", "Blocked"] } } },
    {
      $group: {
        _id: "$unitType",
        minArea: { $min: "$carpetArea" },
        maxArea: { $max: "$carpetArea" },
        price: { $min: { $cond: [{ $gt: ["$price", 0] }, "$price", null] } },
        towers: { $addToSet: "$towerName" },
        total: { $sum: 1 },
        available: { $sum: { $cond: [{ $eq: ["$status", "Available"] }, 1, 0] } },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  const n = (v: number) => Number(v || 0).toLocaleString("en-IN");
  return groups.map((g: any) => ({
    name: String(g._id || ""),
    area: g.minArea === g.maxArea ? `${n(g.minArea)} sq.ft` : `${n(g.minArea)} – ${n(g.maxArea)} sq.ft`,
    ...(g.price ? { price: g.price as number } : {}),
    towerFloor: (g.towers as string[]).filter(Boolean).sort().join(", "),
    totalUnits: String(g.total),
    availableUnits: String(g.available),
    availability:
      g.available === 0 ? "Sold Out" : g.available / g.total <= 0.2 ? "Limited Availability" : "Available",
  }));
}

/**
 * Choices for the form (team, suggestions) and, for an existing project, its
 * saved details. `adminId` is the agency when a new project is being created.
 */
export async function getProjectFormOptions(
  projectId: string | undefined,
  orgAdminId: string | undefined,
): Promise<ProjectFormOptions | null> {
  await connectToDatabase();
  const project: any = projectId ? await findProject(projectId, orgAdminId) : null;
  if (projectId && !project) return null;
  const adminId = project?.adminId ?? (orgAdminId ? new Types.ObjectId(orgAdminId) : null);

  const [staff, siblings, masters, site, inventory, enquiries] = await Promise.all([
    adminId
      ? User.find({ parentAdminId: adminId, status: "active", isDeleted: { $ne: true } })
          .select("name")
          .sort({ name: 1 })
          .lean()
      : [],
    adminId
      ? Project.find({ adminId, isDeleted: { $ne: true } })
          .select("developerName location.landmark pageContent.locality pageContent.tags pageContent.category")
          .limit(1000)
          .lean()
      : [],
    MasterOption.find({
      category: { $in: ["project_categories", "project_developers", "project_tags", "locations"] },
      isActive: true,
      isDeleted: { $ne: true },
      $or: [{ adminId: null }, ...(adminId ? [{ adminId }] : [])],
    })
      .select("category label")
      .sort({ displayOrder: 1 })
      .lean(),
    adminId ? WebsiteSetting.findOne({ adminId }).select("projectTemplate").lean() : null,
    project ? inventoryRows(project._id) : [],
    project
      ? PublicInquiry.aggregate([
          { $match: { projectId: project._id } },
          { $group: { _id: "$inquiryType", count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ])
      : [],
  ]);

  const master = (category: string) =>
    (masters as any[]).filter((m) => m.category === category).map((m) => String(m.label));
  const unique = (values: Array<string | undefined>) =>
    Array.from(new Set(values.map((v) => (v || "").trim()).filter(Boolean)));
  const others = siblings as any[];
  const siteTemplate = (site as any)?.projectTemplate;

  return {
    details: project ? toDetailsForm(project) : null,
    siteTemplate: isProjectTemplateId(siteTemplate) ? siteTemplate : "classic",
    staff: (staff as any[]).map((s) => ({ id: s._id.toString(), name: s.name })),
    suggestions: {
      categories: unique([
        ...PROJECT_CATEGORIES,
        ...master("project_categories"),
        ...others.map((p) => p.pageContent?.category),
      ]),
      developers: unique([...master("project_developers"), ...others.map((p) => p.developerName)]),
      localities: unique([
        ...master("locations"),
        ...others.map((p) => p.pageContent?.locality || p.location?.landmark),
      ]),
      tags: unique([...master("project_tags"), ...others.flatMap((p) => p.pageContent?.tags || [])]),
    },
    inventory,
    enquiries: enquiries.map((e: any) => ({ type: e._id, count: e.count })),
    engagement: project?.engagement || {},
  };
}

function toDetailsForm(project: any): ProjectDetailsForm {
  return {
    description: project.description || "",
    launchDate: day(project.launchDate),
    possessionDate: day(project.possessionDate),
    featuredOnWebsite: Boolean(project.featuredOnWebsite),
    homepageOrder: project.homepageOrder ? String(project.homepageOrder) : "",
    isArchived: Boolean(project.isArchived),
    leadOwnerId: project.leadOwnerId ? String(project.leadOwnerId) : "",
    verifiedAt: day(project.verifiedAt),
    slug: project.seo?.slug || String(project.projectId).toLowerCase(),
    metaTitle: project.seo?.metaTitle || "",
    metaDescription: project.seo?.metaDescription || "",
    content: normalizePageContent(project.pageContent),
  };
}

/** Whether another project of the agency already uses this web address (now or earlier). */
export async function isProjectSlugTaken(adminId: unknown, slug: string, exceptId?: string) {
  return Boolean(
    await Project.exists({
      adminId,
      isDeleted: { $ne: true },
      $or: [{ "seo.slug": slug }, { "seo.previousSlugs": slug }],
      ...(exceptId ? { _id: { $ne: new Types.ObjectId(exceptId) } } : {}),
    } as any),
  );
}

/** A web address no other project of the agency uses: name, name-2, name-3… */
export async function uniqueProjectSlug(adminId: unknown, wanted: string): Promise<string> {
  let slug = wanted;
  for (let n = 2; await isProjectSlugTaken(adminId, slug); n += 1) slug = `${wanted}-${n}`;
  return slug;
}

function parseDate(value: unknown, label: string): Date | null {
  if (!value) return null;
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new ProjectDetailsError(`${label} is not a valid date.`);
  return d;
}

/**
 * Checks the submitted details and returns the values to store: `fields` for
 * the project itself, `seo` for its web address and search texts.
 * `project` is the saved project, or just the agency for a new one.
 */
export async function projectDetailsChanges(
  project: { _id?: unknown; adminId: unknown; isArchived?: boolean; seo?: any },
  body: Partial<Record<keyof ProjectDetailsForm, unknown>>,
  options: { canPublish: boolean },
): Promise<{ fields: Record<string, unknown>; seo: Record<string, unknown> }> {
  const fields: Record<string, unknown> = {};
  const seo: Record<string, unknown> = {};
  const has = (key: keyof ProjectDetailsForm) => body[key] !== undefined;
  const text = (key: keyof ProjectDetailsForm, max: number) => String(body[key] ?? "").trim().slice(0, max);

  if (has("description")) fields.description = text("description", 10000);
  if (has("launchDate")) fields.launchDate = parseDate(body.launchDate, "Launch date");
  if (has("possessionDate")) fields.possessionDate = parseDate(body.possessionDate, "Possession date");
  if (has("verifiedAt")) fields.verifiedAt = parseDate(body.verifiedAt, "Last verified date");
  if (has("featuredOnWebsite")) fields.featuredOnWebsite = body.featuredOnWebsite === true;
  if (has("homepageOrder")) {
    const order = Math.round(Number(body.homepageOrder));
    fields.homepageOrder = order > 0 ? order : null;
  }

  if (has("isArchived")) {
    const archived = body.isArchived === true;
    if (archived !== Boolean(project.isArchived) && !options.canPublish) {
      throw new ProjectDetailsError("You do not have permission to archive projects.", 403);
    }
    fields.isArchived = archived;
    // archived projects are never on the website
    if (archived) fields.isPublishedOnWebsite = false;
  }

  if (has("leadOwnerId")) {
    const owner = String(body.leadOwnerId || "");
    if (!owner) fields.leadOwnerId = null;
    else {
      const valid =
        Types.ObjectId.isValid(owner) &&
        (await User.exists({
          _id: owner,
          parentAdminId: project.adminId,
          status: "active",
          isDeleted: { $ne: true },
        } as any));
      if (!valid) throw new ProjectDetailsError("The selected team member is not active in this agency.");
      fields.leadOwnerId = new Types.ObjectId(owner);
    }
  }

  const typed = has("slug") ? text("slug", 200).toLowerCase() : "";
  const current = project.seo?.slug || "";
  // empty = automatic; an unchanged older address is kept exactly as it is
  if (typed && typed !== current) {
    const slug = cleanProjectSlug(typed);
    if (!slug) throw new ProjectDetailsError("The web address needs letters or numbers.");
    if (slug !== current) {
      if (await isProjectSlugTaken(project.adminId, slug, project._id ? String(project._id) : undefined)) {
        throw new ProjectDetailsError(`Another project already uses the web address “${slug}”.`, 409);
      }
      seo.slug = slug;
      if (current) {
        seo.previousSlugs = Array.from(
          new Set([...(project.seo?.previousSlugs || []), current].filter((s) => s && s !== slug)),
        ).slice(-20);
      }
    }
  }
  if (has("metaTitle")) seo.metaTitle = text("metaTitle", 160);
  if (has("metaDescription")) seo.metaDescription = text("metaDescription", 400);

  if (has("content")) {
    const content = normalizePageContent(body.content);
    const problem = pageContentProblem(content);
    if (problem) throw new ProjectDetailsError(problem);
    fields.pageContent = content;
  }
  return { fields, seo };
}
