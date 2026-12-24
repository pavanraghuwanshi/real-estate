export interface PropertyWebsiteSections {
  propertyIdBadge: boolean;
  price: boolean;
  location: boolean;
  gallery: boolean;
  overview: boolean;
  carpetArea: boolean;
  bedrooms: boolean;
  bathrooms: boolean;
  balconies: boolean;
  furnishing: boolean;
  facing: boolean;
  floor: boolean;
  description: boolean;
  amenities: boolean;
  videos: boolean;
  brochure: boolean;
  inquiryForm: boolean;
}

export const DEFAULT_PROPERTY_WEBSITE_SECTIONS: PropertyWebsiteSections = {
  propertyIdBadge: true,
  price: true,
  location: true,
  gallery: true,
  overview: true,
  carpetArea: true,
  bedrooms: true,
  bathrooms: true,
  balconies: true,
  furnishing: true,
  facing: true,
  floor: true,
  description: true,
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
  { key: "price", label: "Price & Negotiable Tag", desc: "Asking price / monthly rent, per sq.ft. rate and negotiable badge" },
  { key: "location", label: "Location & Address", desc: "Landmark, city and state under the property title" },
  { key: "gallery", label: "Photos & Image Gallery", desc: "Main photo slider and property images" },
  { key: "overview", label: "Overview & Specifications (Entire Section)", desc: "Show or hide the entire Overview & Specs block" },
  { key: "carpetArea", label: "Field: Carpet Area", desc: "Show carpet area in Overview" },
  { key: "bedrooms", label: "Field: Bedrooms / BHK", desc: "Show bedrooms / BHK in Overview" },
  { key: "bathrooms", label: "Field: Bathrooms", desc: "Show bathrooms in Overview" },
  { key: "balconies", label: "Field: Balconies", desc: "Show balconies in Overview" },
  { key: "furnishing", label: "Field: Furnishing", desc: "Show furnishing status in Overview" },
  { key: "facing", label: "Field: Facing", desc: "Show direction facing in Overview" },
  { key: "floor", label: "Field: Floor / Total Floors", desc: "Show floor number & total floors in Overview" },
  { key: "description", label: "About / Area Description", desc: "Detailed property description and area notes" },
  { key: "amenities", label: "Amenities", desc: "Property amenities list" },
  { key: "videos", label: "Videos & Social Media", desc: "YouTube / Instagram property walkthroughs" },
  { key: "brochure", label: "Brochure Download", desc: "Downloadable PDF / image brochure button" },
  { key: "inquiryForm", label: "Inquiry Form & Contact Buttons", desc: "Sidebar inquiry form, Call and WhatsApp buttons" },
];

export function normalizePropertyWebsiteSections(
  raw?: Partial<PropertyWebsiteSections> | null,
): PropertyWebsiteSections {
  return {
    propertyIdBadge: raw?.propertyIdBadge !== false,
    price: raw?.price !== false,
    location: raw?.location !== false,
    gallery: raw?.gallery !== false,
    overview: raw?.overview !== false,
    carpetArea: raw?.carpetArea !== false,
    bedrooms: raw?.bedrooms !== false,
    bathrooms: raw?.bathrooms !== false,
    balconies: raw?.balconies !== false,
    furnishing: raw?.furnishing !== false,
    facing: raw?.facing !== false,
    floor: raw?.floor !== false,
    description: raw?.description !== false,
    amenities: raw?.amenities !== false,
    videos: raw?.videos !== false,
    brochure: raw?.brochure !== false,
    inquiryForm: raw?.inquiryForm !== false,
  };
}
