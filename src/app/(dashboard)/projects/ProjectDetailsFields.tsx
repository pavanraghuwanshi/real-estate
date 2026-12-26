"use client";

/**
 * Detailed part of the Create / Edit project form. Every field has its own
 * "Show on website" tick; the ticks are saved in `content.show`.
 */

import React from "react";
import { toast } from "sonner";
import {
  AREA_TYPES,
  AVAILABILITY_OPTIONS,
  NEARBY_KINDS,
  resolveProjectCategory,
  type GalleryKind,
  type PlanKind,
  type ProjectPageContent,
  type VideoKind,
  type WebsiteField,
} from "@/lib/projectContent";
import type { ProjectDetailsForm, ProjectFormOptions } from "@/lib/projectDetailsForm";
import { PROJECT_TEMPLATES } from "@/lib/projectTemplates";
import { inquiryTypeLabel } from "@/lib/projectEnquiry";
import {
  FileField,
  LinesField,
  MultiUpload,
  RowList,
  Section,
  Select,
  SubTitle,
  TextField,
  Toggle,
  smallButton,
  type Tick,
} from "./projectFormFields";

const PLAN_OPTIONS: Array<{ value: PlanKind; label: string }> = [
  { value: "master", label: "Master plan" },
  { value: "tower", label: "Tower plan" },
  { value: "floor", label: "Floor plan" },
  { value: "unit", label: "Unit plan" },
  { value: "site", label: "Site layout" },
  { value: "plot", label: "Plot layout" },
];
const GALLERY_OPTIONS: Array<{ value: GalleryKind; label: string }> = [
  { value: "photo", label: "Project photo" },
  { value: "render", label: "Architectural render" },
  { value: "sample", label: "Sample flat / show unit" },
  { value: "progress", label: "Construction progress" },
];
const VIDEO_OPTIONS: Array<{ value: VideoKind; label: string }> = [
  { value: "walkthrough", label: "Walkthrough video" },
  { value: "drone", label: "Drone video" },
  { value: "tour", label: "Virtual tour" },
];
const HOME_SPECS = ["Structure", "Walls & paint", "Flooring", "Kitchen", "Bathrooms", "Doors & windows", "Electrical"];
const WORK_SPECS = ["Power load", "Loading / docks", "Truck access", "Clear height", "Floor load", "Parking", "Fire safety", "Operating hours"];
const ENGAGEMENT_LABELS: Record<string, string> = {
  view: "Page views",
  brochure: "Brochure downloads",
  priceList: "Price list downloads",
  plan: "Plans opened / downloaded",
  whatsapp: "WhatsApp chats opened",
  call: "Call button taps",
};

export function ProjectDetailsFields({
  value,
  onChange,
  options,
  projectType,
  websiteTemplate,
  canPublish,
  isNew,
}: {
  value: ProjectDetailsForm;
  onChange: (update: (prev: ProjectDetailsForm) => ProjectDetailsForm) => void;
  options: ProjectFormOptions;
  projectType: string;
  websiteTemplate: string;
  canPublish: boolean;
  isNew: boolean;
}) {
  const c = value.content;
  const set = (patch: Partial<ProjectDetailsForm>) => onChange((v) => ({ ...v, ...patch }));
  const setC = (patch: Partial<ProjectPageContent>) =>
    onChange((v) => ({ ...v, content: { ...v.content, ...patch } }));
  const tick = (field: WebsiteField): Tick => ({
    checked: c.show[field],
    onChange: (checked) =>
      onChange((v) => ({ ...v, content: { ...v.content, show: { ...v.content.show, [field]: checked } } })),
  });

  const autoCategory = resolveProjectCategory("", projectType);
  const category = c.category || autoCategory;
  const isWorkspace = ["Commercial", "Industrial", "Warehousing"].includes(category);
  const grid = "grid gap-3.5 sm:grid-cols-2";

  // the website default moves to the complete design by itself once details are filled in
  const design =
    websiteTemplate !== "inherit"
      ? websiteTemplate
      : options.siteTemplate === "classic"
        ? "complete"
        : options.siteTemplate;
  const designName =
    design === "pdf" ? "PDF template" : PROJECT_TEMPLATES.find((t) => t.id === design)?.name || design;

  const addInventory = () => {
    const have = new Set(c.configurations.map((r) => r.name.trim().toLowerCase()));
    const rows = options.inventory.filter((r) => r.name && !have.has(r.name.toLowerCase()));
    if (!rows.length) {
      toast.info("Every unit type from the inventory is already listed.");
      return;
    }
    setC({
      configurations: [
        ...c.configurations.filter((r) => r.name.trim()),
        // CRM prices stay hidden until someone approves them
        ...rows.map((r) => ({ ...r, areaType: "Carpet area", showPrice: false, showOnWebsite: true })),
      ],
    });
    toast.success(`${rows.length} added. Tick “Show price” for the prices you approve.`);
  };

  const addUsualSpecs = () => {
    const have = new Set(c.specifications.map((s) => s.label.trim().toLowerCase()));
    setC({
      specifications: [
        ...c.specifications,
        ...(isWorkspace ? WORK_SPECS : HOME_SPECS)
          .filter((s) => !have.has(s.toLowerCase()))
          .map((label) => ({
            group: isWorkspace ? "Operations" : "Construction & interior",
            label,
            value: "",
            showOnWebsite: true,
          })),
      ],
    });
  };

  return (
    <div className="space-y-2.5">
      <div>
        <h4 className="text-xs font-bold text-slate-800">Project details</h4>
        <p className="text-[11px] text-slate-500">
          Fill in what applies. Only ticked fields appear on the website; empty fields never do.
        </p>
      </div>
      {design !== "complete" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          The page design “{designName}” shows only part of these details. To show all of them, choose “Complete Project
          Page” as the design.
        </p>
      )}

      <Section title="Overview, size and construction" hint="Introduction, highlights, land area, towers, possession">
        <div className={grid}>
          <TextField
            label="Project overview"
            tick={tick("description")}
            multiline={4}
            value={value.description}
            onChange={(description) => set({ description })}
          />
          <LinesField
            label="Highlights and key selling points"
            tick={tick("highlights")}
            rows={4}
            value={c.highlights}
            onChange={(highlights) => setC({ highlights })}
          />
          <Select
            label="Website category"
            tick={tick("category")}
            value={c.category}
            onChange={(v) => setC({ category: v })}
            options={[{ value: "", label: `Automatic (${autoCategory})` }, ...options.suggestions.categories]}
          />
          <TextField
            label="Search tags"
            hint="Separate with commas. Not displayed; helps visitors find the project."
            value={c.tags.join(",")}
            onChange={(v) => setC({ tags: v.split(",") })}
            placeholder="Lake view, Near metro"
          />
          {(
            [
              ["landArea", "Total land area", "e.g. 4.5 acres"],
              ["towers", "Towers / buildings", "e.g. 6 towers"],
              ["floors", "Floors", "e.g. G + 14"],
              ["units", "Units", "e.g. 320"],
            ] as const
          ).map(([key, label, placeholder]) => (
            <TextField
              key={key}
              label={label}
              tick={tick(key)}
              placeholder={placeholder}
              value={c.facts[key]}
              onChange={(v) => setC({ facts: { ...c.facts, [key]: v } })}
            />
          ))}
          <TextField
            label="Launch date"
            tick={tick("launchDate")}
            type="date"
            value={value.launchDate}
            onChange={(launchDate) => set({ launchDate })}
          />
          <TextField
            label="Possession date"
            tick={tick("possessionDate")}
            type="date"
            value={value.possessionDate}
            onChange={(possessionDate) => set({ possessionDate })}
          />
          <TextField
            label="Possession / completion note"
            tick={tick("completionNote")}
            wide
            placeholder="e.g. Phase 1 ready, phase 2 by Dec 2028"
            value={c.completionNote}
            onChange={(completionNote) => setC({ completionNote })}
          />
          <TextField
            label="Construction stage"
            tick={tick("constructionStage")}
            placeholder="e.g. 8th slab of tower B completed"
            value={c.construction.stage}
            onChange={(stage) => setC({ construction: { ...c.construction, stage } })}
          />
          <TextField
            label="Work completed (%)"
            tick={tick("constructionProgress")}
            type="number"
            min={0}
            value={c.construction.progress === undefined ? "" : String(c.construction.progress)}
            onChange={(v) =>
              setC({ construction: { ...c.construction, progress: v === "" ? undefined : Number(v) } })
            }
          />
          <TextField
            label="Development details"
            tick={tick("constructionDetails")}
            multiline={3}
            value={c.construction.details}
            onChange={(details) => setC({ construction: { ...c.construction, details } })}
          />
        </div>
      </Section>

      <Section title="Developer profile" hint="Logo, about, credentials">
        <div className={grid}>
          <FileField
            label="Developer logo"
            tick={tick("developerLogo")}
            accept="image/*"
            value={c.developer.logoUrl}
            onChange={(logoUrl) => setC({ developer: { ...c.developer, logoUrl } })}
          />
          <TextField
            label="Developer profile"
            tick={tick("developerAbout")}
            multiline={3}
            value={c.developer.about}
            onChange={(about) => setC({ developer: { ...c.developer, about } })}
          />
          <LinesField
            label="Credentials"
            tick={tick("developerCredentials")}
            rows={3}
            placeholder="25 years in real estate"
            value={c.developer.credentials}
            onChange={(credentials) => setC({ developer: { ...c.developer, credentials } })}
          />
        </div>
      </Section>

      <Section title="Configurations, prices and payment" hint="2 BHK / 3 BHK, areas, availability, charges, price list">
        <SubTitle
          action={
            options.inventory.length > 0 && (
              <button type="button" onClick={addInventory} className={smallButton}>
                Add from unit inventory
              </button>
            )
          }
        >
          Configurations
        </SubTitle>
        <RowList
          rows={c.configurations}
          onChange={(configurations) => setC({ configurations })}
          blank={{ name: "", areaType: "Carpet area", area: "", showPrice: true, towerFloor: "", availability: "Available", showOnWebsite: true }}
          addLabel="Add configuration"
          empty="No configurations yet, e.g. 2 BHK, Office, Industrial plot."
        >
          {(row, setRow) => (
            <>
              <TextField label="Configuration" placeholder="e.g. 2 BHK" value={row.name} onChange={(name) => setRow({ name })} />
              <TextField label="Area" placeholder="e.g. 850 – 920 sq.ft" value={row.area} onChange={(area) => setRow({ area })} />
              <Select label="Area type" value={row.areaType} onChange={(areaType) => setRow({ areaType })} options={[...AREA_TYPES]} />
              <Select
                label="Availability"
                value={row.availability}
                onChange={(availability) => setRow({ availability })}
                options={[...AVAILABILITY_OPTIONS]}
              />
              <TextField
                label="Price from (₹)"
                type="number"
                min={0}
                value={row.price ? String(row.price) : ""}
                onChange={(v) => setRow({ price: v ? Number(v) : undefined })}
              />
              <TextField
                label="Tower / floor"
                placeholder="e.g. Tower A, 2–14"
                value={row.towerFloor}
                onChange={(towerFloor) => setRow({ towerFloor })}
              />
              <div className="flex items-end pb-1.5">
                <Toggle label="Show price" checked={row.showPrice} onChange={(showPrice) => setRow({ showPrice })} />
              </div>
            </>
          )}
        </RowList>

        <SubTitle>Payment plans</SubTitle>
        <RowList
          rows={c.paymentPlans}
          onChange={(paymentPlans) => setC({ paymentPlans })}
          blank={{ label: "", value: "", showOnWebsite: true }}
          addLabel="Add payment plan"
          empty="No payment plans yet."
        >
          {(row, setRow) => (
            <>
              <TextField label="Plan" placeholder="e.g. 20:80 plan" value={row.label} onChange={(label) => setRow({ label })} />
              <div className="lg:col-span-3">
                <TextField label="Details" value={row.value} onChange={(v) => setRow({ value: v })} />
              </div>
            </>
          )}
        </RowList>

        <SubTitle>Additional charges</SubTitle>
        <RowList
          rows={c.additionalCharges}
          onChange={(additionalCharges) => setC({ additionalCharges })}
          blank={{ label: "", value: "", showOnWebsite: true }}
          addLabel="Add charge"
          empty="No additional charges yet."
        >
          {(row, setRow) => (
            <>
              <TextField label="Charge" placeholder="e.g. Covered parking" value={row.label} onChange={(label) => setRow({ label })} />
              <TextField label="Amount" placeholder="e.g. ₹ 4 lakh" value={row.value} onChange={(v) => setRow({ value: v })} />
            </>
          )}
        </RowList>

        <div className={grid}>
          <TextField
            label="Booking amount"
            tick={tick("bookingAmount")}
            placeholder="e.g. ₹ 2,00,000 or 10%"
            value={c.bookingAmount}
            onChange={(bookingAmount) => setC({ bookingAmount })}
          />
          <FileField
            label="Price list (PDF or picture)"
            tick={tick("priceList")}
            accept="application/pdf,image/*"
            value={c.priceListUrl}
            onChange={(priceListUrl) => setC({ priceListUrl })}
          />
        </div>
        <Toggle
          label="Prices change often"
          hint="The website asks visitors to request the latest price."
          checked={c.pricesChangeOften}
          onChange={(pricesChangeOften) => setC({ pricesChangeOften })}
        />
      </Section>

      <Section title="Plans and layouts" hint="Master, tower, floor, unit, site and plot plans">
        <RowList
          rows={c.plans}
          onChange={(plans) => setC({ plans })}
          blank={{ kind: "floor" as PlanKind, title: "", imageUrl: "", pdfUrl: "", showOnWebsite: true }}
          addLabel="Add plan"
          empty="No plans yet. Add a picture, a PDF, or both."
        >
          {(row, setRow) => (
            <>
              <Select label="Type" value={row.kind} onChange={(v) => setRow({ kind: v as PlanKind })} options={PLAN_OPTIONS} />
              <TextField label="Title" placeholder="e.g. Tower A, 2 BHK" value={row.title} onChange={(title) => setRow({ title })} />
              <FileField label="Picture" accept="image/*" value={row.imageUrl} onChange={(imageUrl) => setRow({ imageUrl })} />
              <FileField label="PDF" accept="application/pdf" value={row.pdfUrl} onChange={(pdfUrl) => setRow({ pdfUrl })} />
            </>
          )}
        </RowList>
      </Section>

      <Section title="Facilities and specifications" hint="Security, construction, power, loading, clear height, parking">
        <LinesField
          label="Security, access and other facilities"
          tick={tick("facilities")}
          rows={3}
          placeholder={"24×7 security\nAccess control at every tower"}
          value={c.facilities}
          onChange={(facilities) => setC({ facilities })}
        />
        <SubTitle
          action={
            <button type="button" onClick={addUsualSpecs} className={smallButton}>
              Add the usual rows for {category}
            </button>
          }
        >
          Specifications
        </SubTitle>
        <RowList
          rows={c.specifications}
          onChange={(specifications) => setC({ specifications })}
          blank={{ group: c.specifications[c.specifications.length - 1]?.group || "", label: "", value: "", showOnWebsite: true }}
          addLabel="Add specification"
          empty="No specifications yet."
        >
          {(row, setRow) => (
            <>
              <TextField
                label="Group"
                value={row.group}
                onChange={(group) => setRow({ group })}
                suggestions={["Construction & interior", "Structure", "Operations"]}
              />
              <TextField label="Item" placeholder="e.g. Clear height" value={row.label} onChange={(label) => setRow({ label })} />
              <div className="sm:col-span-2">
                <TextField label="Details" placeholder="e.g. 12 m" value={row.value} onChange={(v) => setRow({ value: v })} />
              </div>
            </>
          )}
        </RowList>
      </Section>

      <Section title="Locality and nearby places" hint="Schools, hospitals, station, airport, highways">
        <div className={grid}>
          <TextField
            label="Area / locality"
            tick={tick("locality")}
            hint="Shown on the card and used by the location filter."
            value={c.locality}
            onChange={(locality) => setC({ locality })}
            suggestions={options.suggestions.localities}
          />
        </div>
        <RowList
          rows={c.nearby}
          onChange={(nearby) => setC({ nearby })}
          blank={{ kind: "School", name: "", distance: "", approximate: true, showOnWebsite: true }}
          addLabel="Add place"
          empty="No nearby places yet."
        >
          {(row, setRow) => (
            <>
              <Select label="Type" value={row.kind} onChange={(kind) => setRow({ kind })} options={[...NEARBY_KINDS]} />
              <TextField label="Name" value={row.name} onChange={(name) => setRow({ name })} />
              <TextField label="Distance" placeholder="e.g. 2.5 km" value={row.distance} onChange={(distance) => setRow({ distance })} />
              <div className="flex items-end pb-1.5">
                <Toggle label="Approximate" checked={row.approximate} onChange={(approximate) => setRow({ approximate })} />
              </div>
            </>
          )}
        </RowList>
      </Section>

      <Section title="Gallery and videos" hint="Photos, renders, sample flat, progress, walkthrough, drone, virtual tour">
        <SubTitle
          action={
            <MultiUpload
              onUploaded={(urls) =>
                onChange((v) => ({
                  ...v,
                  content: {
                    ...v.content,
                    gallery: [
                      ...v.content.gallery,
                      ...urls.map((url) => ({ kind: "photo" as GalleryKind, url, caption: "", showOnWebsite: true })),
                    ],
                  },
                }))
              }
            />
          }
        >
          Pictures
        </SubTitle>
        <RowList
          rows={c.gallery}
          onChange={(gallery) => setC({ gallery })}
          blank={{ kind: "photo" as GalleryKind, url: "", caption: "", showOnWebsite: true }}
          addLabel="Add one picture"
          empty="No pictures yet."
        >
          {(row, setRow) => (
            <>
              <FileField label="Picture" accept="image/*" value={row.url} onChange={(url) => setRow({ url })} />
              <Select label="Type" value={row.kind} onChange={(v) => setRow({ kind: v as GalleryKind })} options={GALLERY_OPTIONS} />
              <div className="sm:col-span-2">
                <TextField label="Caption" value={row.caption} onChange={(caption) => setRow({ caption })} />
              </div>
            </>
          )}
        </RowList>
        <SubTitle>Videos and virtual tour</SubTitle>
        <RowList
          rows={c.videos}
          onChange={(videos) => setC({ videos })}
          blank={{ kind: "walkthrough" as VideoKind, title: "", url: "", showOnWebsite: true }}
          addLabel="Add video"
          empty="No videos yet. Paste a YouTube or virtual tour link."
        >
          {(row, setRow) => (
            <>
              <Select label="Type" value={row.kind} onChange={(v) => setRow({ kind: v as VideoKind })} options={VIDEO_OPTIONS} />
              <TextField label="Title" value={row.title} onChange={(title) => setRow({ title })} />
              <div className="sm:col-span-2">
                <TextField label="Link" placeholder="https://" value={row.url} onChange={(url) => setRow({ url })} />
              </div>
            </>
          )}
        </RowList>
      </Section>

      <Section title="Investment and legal" hint="Growth factors, rental potential, returns, RERA link, legal notes">
        <div className={grid}>
          <LinesField
            label="Investment highlights"
            tick={tick("investmentHighlights")}
            rows={3}
            value={c.investment.highlights}
            onChange={(highlights) => setC({ investment: { ...c.investment, highlights } })}
          />
          <LinesField
            label="Location growth factors"
            tick={tick("growthFactors")}
            rows={3}
            value={c.investment.growthFactors}
            onChange={(growthFactors) => setC({ investment: { ...c.investment, growthFactors } })}
          />
          {(
            [
              ["rental", "rental", "Rental / leasing potential", ""],
              ["returns", "returns", "Expected returns or appreciation", "Guaranteed-return claims cannot be saved."],
              ["returnsBasis", null, "What the returns are based on", "Source and date. Required with expected returns, and shown with them."],
              ["options", "investmentOptions", "Payment and investment options", ""],
              ["developerClaims", "developerClaims", "Information provided by the developer", "Marked on the website as the developer's own information."],
              ["advisorView", "advisorView", "Our commentary", "Marked on the website as your agency's view."],
            ] as const
          ).map(([key, field, label, hint]) => (
            <TextField
              key={key}
              label={label}
              tick={field ? tick(field) : undefined}
              hint={hint || undefined}
              multiline={2}
              value={c.investment[key]}
              onChange={(v) => setC({ investment: { ...c.investment, [key]: v } })}
            />
          ))}
          <TextField
            label="Link on the RERA website"
            tick={tick("reraUrl")}
            placeholder="https://"
            wide
            value={c.legal.reraUrl}
            onChange={(reraUrl) => setC({ legal: { ...c.legal, reraUrl } })}
          />
          <TextField
            label="Legal details"
            tick={tick("legalNotes")}
            multiline={3}
            value={c.legal.notes}
            onChange={(notes) => setC({ legal: { ...c.legal, notes } })}
          />
        </div>
      </Section>

      <Section title="Homepage, leads and search engines" hint="Featured, homepage position, lead owner, web address, archive">
        <Toggle
          label="Featured project"
          hint="Comes first on the homepage and the Projects page."
          checked={value.featuredOnWebsite}
          onChange={(featuredOnWebsite) => set({ featuredOnWebsite })}
        />
        {!isNew && (
          <Toggle
            label="Archive this project"
            hint="Takes it off the website and out of the main project list. Nothing is deleted."
            checked={value.isArchived}
            disabled={!canPublish}
            onChange={(isArchived) => set({ isArchived })}
          />
        )}
        <div className={grid}>
          <TextField
            label="Homepage position"
            type="number"
            min={1}
            hint="1 comes first. Empty = after the numbered ones."
            value={value.homepageOrder}
            onChange={(homepageOrder) => set({ homepageOrder })}
          />
          <Select
            label="Website leads go to"
            hint="New leads from this project are assigned to this team member."
            value={value.leadOwnerId}
            onChange={(leadOwnerId) => set({ leadOwnerId })}
            options={[
              { value: "", label: "Not assigned (admin decides)" },
              ...options.staff.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />
          <TextField
            label="Information last verified on"
            tick={tick("verifiedAt")}
            type="date"
            value={value.verifiedAt}
            onChange={(verifiedAt) => set({ verifiedAt })}
          />
          <TextField
            label="Web address"
            hint={`/portal-projects/${value.slug || "made from the project name"}`}
            value={value.slug}
            onChange={(slug) => set({ slug })}
          />
          <TextField
            label="Google title"
            hint={`${value.metaTitle.length} characters, about 60 fit. Empty = automatic.`}
            value={value.metaTitle}
            onChange={(metaTitle) => set({ metaTitle })}
          />
          <TextField
            label="Google description"
            hint={`${value.metaDescription.length} characters, about 155 fit. Empty = automatic.`}
            value={value.metaDescription}
            onChange={(metaDescription) => set({ metaDescription })}
          />
        </div>
        {!isNew && (
          <div className="grid gap-x-8 sm:grid-cols-2">
            {[
              options.enquiries.map((e) => [inquiryTypeLabel(e.type), e.count] as const),
              Object.entries(ENGAGEMENT_LABELS).map(([k, label]) => [label, options.engagement[k] || 0] as const),
            ].map((rows, i) => (
              <dl key={i} className="divide-y divide-slate-100 text-xs">
                {rows.length === 0 && <p className="py-1.5 text-slate-500">No enquiries for this project yet.</p>}
                {rows.map(([label, count]) => (
                  <div key={label} className="flex justify-between py-1.5">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="font-semibold tabular-nums">{count}</dd>
                  </div>
                ))}
              </dl>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
