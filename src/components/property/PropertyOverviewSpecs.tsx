import React from "react";
import {
  Bath,
  BedDouble,
  Building2,
  Compass,
  Fence,
  Layers,
  Maximize2,
  Phone,
  Sofa,
} from "lucide-react";
import { shouldHideResidentialSpecsSection } from "@/lib/propertyFormHelpers";
import { getSiteText, type SiteText } from "@/lib/siteText";

interface PropertyOverviewSpecsProps {
  carpetArea?: number;
  areaUnit?: string;
  bedrooms?: number;
  bathrooms?: number;
  balconies?: number;
  furnishing?: string;
  facing?: string;
  floorNo?: number;
  totalFloors?: number;
  propertyType?: string;
  propertyCategory?: string;
  officeNumber?: string;
  /** The agency's page wording (defaults when not given). */
  text?: SiteText;
}

export function PropertyOverviewSpecs({
  carpetArea,
  areaUnit = "Sq. Ft.",
  bedrooms,
  bathrooms,
  balconies,
  furnishing,
  facing,
  floorNo,
  totalFloors,
  propertyType,
  propertyCategory,
  officeNumber,
  text,
}: PropertyOverviewSpecsProps) {
  const w = text || getSiteText(undefined);
  const hideResidentialSpecs = shouldHideResidentialSpecsSection(propertyType);

  const specs = [
    {
      key: "area",
      label: w("pw_s_area"),
      value: carpetArea ? `${carpetArea} ${areaUnit}` : null,
    },
    ...(hideResidentialSpecs
      ? []
      : [
          {
            key: "bedrooms",
            label: w("pw_s_bedrooms"),
            value:
              bedrooms !== undefined && bedrooms !== null
                ? w("pw_bhk", { n: bedrooms })
                : null,
          },
          {
            key: "bathrooms",
            label: w("pw_s_bathrooms"),
            value:
              bathrooms !== undefined && bathrooms !== null
                ? w("pw_baths", { n: bathrooms })
                : null,
          },
          {
            key: "balconies",
            label: w("pw_s_balconies"),
            value:
              balconies !== undefined && balconies !== null
                ? `${balconies}`
                : null,
          },
          { key: "furnishing", label: w("pw_s_furnishing"), value: furnishing || null },
        ]),
    { key: "facing", label: w("pw_s_facing"), value: facing ? w("pw_s_facing_value", { facing }) : null },
    {
      key: "floor",
      label: w("pw_s_floor"),
      value:
        floorNo !== undefined && totalFloors !== undefined
          ? w("pw_s_floor_of", { floor: floorNo, total: totalFloors })
          : floorNo !== undefined
            ? w("pw_s_floor_only", { floor: floorNo })
            : null,
    },
    { key: "type", label: w("pw_s_type"), value: propertyType || propertyCategory || null },
    {
      key: "office",
      label: w("pw_s_office"),
      // "-" hides the office number tile
      value: w("pw_s_office") ? officeNumber || null : null,
      href: officeNumber ? `tel:${officeNumber.replace(/\s+/g, "")}` : undefined,
    },
  ].filter((s) => Boolean(s.value));

  const iconFor: Record<string, React.ReactNode> = {
    area: <Maximize2 className="size-4" />,
    bedrooms: <BedDouble className="size-4" />,
    bathrooms: <Bath className="size-4" />,
    balconies: <Fence className="size-4" />,
    furnishing: <Sofa className="size-4" />,
    facing: <Compass className="size-4" />,
    floor: <Layers className="size-4" />,
    type: <Building2 className="size-4" />,
    office: <Phone className="size-4" />,
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {specs.map((item: any, idx) => {
        const inner = (
          <>
            <span className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-white">
              {iconFor[item.key] || <Building2 className="size-4" />}
            </span>
            <span className="mt-3 block text-[11px] font-medium text-slate-500">
              {item.label}
            </span>
            <span className="mt-0.5 block truncate text-sm sm:text-base font-semibold capitalize text-slate-900">
              {String(item.value).replace(/_/g, " ")}
            </span>
          </>
        );
        const cls =
          "group block rounded-[22px] bg-white border border-slate-200/70 p-4 transition-all hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,0.35)]";
        return item.href ? (
          <a key={idx} href={item.href} className={cls} title={`Call ${item.value}`}>
            {inner}
          </a>
        ) : (
          <div key={idx} className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}
