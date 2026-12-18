/** Branch offices shown on the public website, in addition to the head office (`contact.address`). */
export interface OfficeBranch {
  /** Branch label, e.g. "Bhopal Branch". */
  name: string;
  /** Full postal address; line breaks are kept on the website. */
  address: string;
  phone?: string;
  /** Optional Google Maps link; when empty, directions search the address. */
  mapUrl?: string;
}

export const MAX_OFFICE_BRANCHES = 20;
export const OFFICE_BRANCH_NAME_MAX = 80;
export const OFFICE_BRANCH_ADDRESS_MAX = 400;

const text = (val: unknown, max: number) => String(val ?? "").trim().slice(0, max);

/** Cleans branch rows from a request: trims, caps lengths, drops rows without an address. */
export function normalizeOfficeBranches(raw: unknown): OfficeBranch[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((b: any) => ({
      name: text(b?.name, OFFICE_BRANCH_NAME_MAX),
      address: text(b?.address, OFFICE_BRANCH_ADDRESS_MAX),
      phone: text(b?.phone, 30),
      mapUrl: text(b?.mapUrl, 1000),
    }))
    .filter((b) => b.address)
    .slice(0, MAX_OFFICE_BRANCHES);
}

/** Branches with an address, read from saved settings, for the public pages. */
export function getOfficeBranches(settings: any): OfficeBranch[] {
  return normalizeOfficeBranches(settings?.contact?.branches);
}

/** Directions link for a branch: its own map link, else a Google Maps search of the address. */
export function officeBranchMapsLink(branch: OfficeBranch): string {
  if (branch.mapUrl && /^https?:\/\//i.test(branch.mapUrl)) return branch.mapUrl;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    branch.address.replace(/\s*\n\s*/g, ", "),
  )}`;
}
