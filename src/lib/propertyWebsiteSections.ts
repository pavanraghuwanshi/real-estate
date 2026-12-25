export interface PropertyWebsiteSections {
  propertyIdBadge: boolean;
  price: boolean;
  salePrice: boolean;
  monthlyRent: boolean;
  ratePerSqFt: boolean;
  address: boolean;
  city: boolean;
  googleMaps: boolean;
  gallery: boolean;
  overview: boolean;
  carpetArea: boolean;
  totalArea: boolean;
  bedrooms: boolean;
  bathrooms: boolean;
  balconies: boolean;
  furnishing: boolean;
  facing: boolean;
  floor: boolean;
  areaDescription: boolean;
  aboutUs: boolean;
  amenities: boolean;
  videos: boolean;
  brochure: boolean;
  inquiryForm: boolean;
}

export const DEFAULT_PROPERTY_WEBSITE_SECTIONS: PropertyWebsiteSections = {
  propertyIdBadge: true,
  price: true,
  salePrice: true,
  monthlyRent: true,
  ratePerSqFt: true,
  address: true,
  city: true,
  googleMaps: true,
  gallery: true,
  overview: true,
  carpetArea: true,
  totalArea: true,
  bedrooms: true,
  bathrooms: true,
  balconies: true,
  furnishing: true,
  facing: true,
  floor: true,
  areaDescription: true,
  aboutUs: true,
  amenities: true,
  videos: true,
  brochure: true,
  inquiryForm: true,
};

export const PROPERTY_WEBSITE_SECTION_LIST: Array<{
  key: keyof PropertyWebsiteSections;
  label: string;
  desc: string;
}> = [
  { key: "propertyIdBadge", label: "Property ID & Transaction Badge", desc: "Top ID pill and For Sale / For Rent badge" },
  { key: "price", label: "Price & Negotiable Tag (Section)", desc: "Show or hide the entire price block" },
  { key: "salePrice", label: "Sale Price (₹)", desc: "Show asking sale price on the website" },
  { key: "monthlyRent", label: "Monthly Rent (₹)", desc: "Show monthly rent on the website" },
  { key: "ratePerSqFt", label: "Rate per Sq. Ft. (₹ / sq.ft)", desc: "Show per sq.ft. rate below price" },
  { key: "address", label: "Full Address / Locality", desc: "Street address and landmark under the property title" },
  { key: "city", label: "City", desc: "City and state on the property page & unit layout" },
  { key: "googleMaps", label: "Google Maps Embed Location", desc: "Embedded Google Map location on the property page" },
  { key: "gallery", label: "Photos & Image Gallery", desc: "Main photo slider and property images" },
  { key: "overview", label: "Overview & Specifications (Entire Section)", desc: "Show or hide the entire Overview & Specs block" },
  { key: "carpetArea", label: "Field: Carpet Area (Sq. Ft.)", desc: "Show carpet area in Overview" },
  { key: "totalArea", label: "Field: Total Area (Sq. Ft.)", desc: "Show built-up / total area on the property page" },
  { key: "bedrooms", label: "Field: Bedrooms / BHK", desc: "Show bedrooms / BHK in Overview" },
  { key: "bathrooms", label: "Field: Bathrooms", desc: "Show bathrooms in Overview" },
  { key: "balconies", label: "Field: Balconies", desc: "Show balconies in Overview" },
  { key: "furnishing", label: "Field: Furnishing", desc: "Show furnishing status in Overview" },
  { key: "facing", label: "Field: Facing", desc: "Show direction facing in Overview" },
  { key: "floor", label: "Field: Floor / Total Floors", desc: "Show floor number & total floors in Overview" },
  { key: "areaDescription", label: "Area Description", desc: "Area breakdown and space description" },
  { key: "aboutUs", label: "About Us", desc: "Property highlights and About Us section" },
  { key: "amenities", label: "Amenities", desc: "Property amenities list" },
  { key: "videos", label: "Videos & Social Media", desc: "YouTube / Instagram property walkthroughs" },
  { key: "brochure", label: "Brochure Download", desc: "Downloadable PDF / image brochure button" },
  { key: "inquiryForm", label: "Inquiry Form & Contact Buttons", desc: "Sidebar inquiry form, Call and WhatsApp buttons" },
];

export function normalizePropertyWebsiteSections(
  raw?: (Partial<PropertyWebsiteSections> & { description?: boolean; location?: boolean }) | null,
): PropertyWebsiteSections {
  const legacyDesc = raw?.description;
  const legacyLoc = raw?.location;
  return {
    propertyIdBadge: raw?.propertyIdBadge !== false,
    price: raw?.price !== false,
    salePrice: raw?.salePrice !== false,
    monthlyRent: raw?.monthlyRent !== false,
    ratePerSqFt: raw?.ratePerSqFt !== false,
    address:
      raw?.address !== undefined
        ? raw.address !== false
        : legacyLoc !== false,
    city:
      raw?.city !== undefined
        ? raw.city !== false
        : legacyLoc !== false,
    googleMaps: raw?.googleMaps !== false,
    gallery: raw?.gallery !== false,
    overview: raw?.overview !== false,
    carpetArea: raw?.carpetArea !== false,
    totalArea: raw?.totalArea !== false,
    bedrooms: raw?.bedrooms !== false,
    bathrooms: raw?.bathrooms !== false,
    balconies: raw?.balconies !== false,
    furnishing: raw?.furnishing !== false,
    facing: raw?.facing !== false,
    floor: raw?.floor !== false,
    areaDescription:
      raw?.areaDescription !== undefined
        ? raw.areaDescription !== false
        : legacyDesc !== false,
    aboutUs:
      raw?.aboutUs !== undefined
        ? raw.aboutUs !== false
        : legacyDesc !== false,
    amenities: raw?.amenities !== false,
    videos: raw?.videos !== false,
    brochure: raw?.brochure !== false,
    inquiryForm: raw?.inquiryForm !== false,
  };
}
