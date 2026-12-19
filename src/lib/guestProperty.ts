/**
 * Client-safe constants for the Guest Property feature
 * (public "Register your property for free" form + admin Guest Property page).
 */

export const GUEST_PROPERTY_CATEGORIES = [
  "Residential",
  "Commercial",
  "Land",
  "Special Investment",
] as const;

export const GUEST_PROPERTY_TYPES: Record<string, Array<{ value: string; label: string }>> = {
  Residential: [
    { value: "apartment", label: "Apartment / Flat" },
    { value: "independent_house", label: "Independent House" },
    { value: "villa", label: "Villa" },
    { value: "builder_floor", label: "Builder Floor" },
    { value: "penthouse", label: "Penthouse" },
    { value: "studio_apartment", label: "Studio Apartment" },
    { value: "row_house", label: "Row House" },
  ],
  Commercial: [
    { value: "commercial_office", label: "Office Space" },
    { value: "retail_shop", label: "Shop / Retail" },
    { value: "showroom", label: "Showroom" },
    { value: "warehouse", label: "Warehouse / Godown" },
    { value: "industrial_shed", label: "Industrial Shed" },
  ],
  Land: [
    { value: "residential_plot", label: "Residential Plot" },
    { value: "commercial_plot", label: "Commercial Plot" },
    { value: "agricultural_land", label: "Agricultural Land" },
    { value: "na_plot", label: "NA Plot" },
  ],
  "Special Investment": [
    { value: "pre_leased_commercial", label: "Pre-Leased Commercial" },
  ],
};

export const GUEST_AREA_UNITS = ["Sq. Ft.", "Sq. M.", "Sq. Yd.", "Acre", "Guntha", "Hectare"];

export const GUEST_FURNISHING_OPTIONS = ["Unfurnished", "Semi-Furnished", "Fully-Furnished"];

export const GUEST_FACING_OPTIONS = [
  "East",
  "West",
  "North",
  "South",
  "North-East",
  "North-West",
  "South-East",
  "South-West",
];

export const GUEST_POSSESSION_OPTIONS = ["Ready to Move", "Under Construction"];

export const GUEST_AMENITY_OPTIONS = [
  "Lift",
  "Power Backup",
  "Car Parking",
  "Security",
  "CCTV",
  "Gym",
  "Swimming Pool",
  "Garden",
  "Club House",
  "Children's Play Area",
  "Water Supply 24x7",
  "Gated Community",
];

export const GUEST_MAX_IMAGES = 10;

/** Categories where bedroom / bathroom / furnishing fields make sense. */
export function guestCategoryHasRooms(category?: string) {
  return category === "Residential";
}

export function formatGuestPropertyType(value?: string) {
  if (!value) return "";
  for (const list of Object.values(GUEST_PROPERTY_TYPES)) {
    const hit = list.find((o) => o.value === value);
    if (hit) return hit.label;
  }
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
