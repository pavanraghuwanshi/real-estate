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
}: PropertyOverviewSpecsProps) {
  const hideResidentialSpecs = shouldHideResidentialSpecsSection(propertyType);

  const specs = [
    {
      label: "Carpet Area",
      value: carpetArea ? `${carpetArea} ${areaUnit}` : null,
    },
    ...(hideResidentialSpecs
      ? []
      : [
          {
            label: "Bedrooms",
            value:
              bedrooms !== undefined && bedrooms !== null
                ? `${bedrooms} BHK`
                : null,
          },
          {
            label: "Bathrooms",
            value:
              bathrooms !== undefined && bathrooms !== null
                ? `${bathrooms} Baths`
                : null,
          },
          {
            label: "Balconies",
            value:
              balconies !== undefined && balconies !== null
                ? `${balconies}`
                : null,
          },
          { label: "Furnishing", value: furnishing || null },
        ]),
    { label: "Facing", value: facing ? `${facing} Facing` : null },
    {
      label: "Floor Elevation",
      value:
        floorNo !== undefined && totalFloors !== undefined
          ? `${floorNo} of ${totalFloors} Floors`
          : floorNo !== undefined
            ? `Floor ${floorNo}`
            : null,
    },
    { label: "Typology", value: propertyType || propertyCategory || null },
    {
      label: "Office Number",
      value: officeNumber || null,
      href: officeNumber ? `tel:${officeNumber.replace(/\s+/g, "")}` : undefined,
    },
  ].filter((s) => Boolean(s.value));

  const iconFor: Record<string, React.ReactNode> = {
    "Carpet Area": <Maximize2 className="size-4" />,
    Bedrooms: <BedDouble className="size-4" />,
    Bathrooms: <Bath className="size-4" />,
    Balconies: <Fence className="size-4" />,
    Furnishing: <Sofa className="size-4" />,
    Facing: <Compass className="size-4" />,
    "Floor Elevation": <Layers className="size-4" />,
    Typology: <Building2 className="size-4" />,
    "Office Number": <Phone className="size-4" />,
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {specs.map((item: any, idx) => {
        const inner = (
          <>
            <span className="grid size-10 place-items-center rounded-full bg-slate-100 text-slate-700 transition-colors group-hover:bg-slate-900 group-hover:text-white">
              {iconFor[item.label] || <Building2 className="size-4" />}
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
