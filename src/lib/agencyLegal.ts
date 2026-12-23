/**
 * An agency website's own Privacy Policy and Terms & Conditions
 * (Website Management → Legal Pages). The text uses the blog's simple format
 * (see lib/blog → blogContentBlocks): empty line = new paragraph, "## " heading,
 * "- " bullet list, **bold**, [text](link).
 *
 * The text lives in its own collection (models/AgencyLegalPage); the website
 * settings only keep `legalLinks` ({ privacy, terms }) so the footer knows
 * which links to show without loading the text on every page.
 */

export const AGENCY_LEGAL_KINDS = ["privacy", "terms"] as const;
export type AgencyLegalKind = (typeof AGENCY_LEGAL_KINDS)[number];

export const AGENCY_LEGAL_META: Record<AgencyLegalKind, { title: string; path: string; slug: string }> = {
  privacy: { title: "Privacy Policy", path: "/portal-legal/privacy-policy", slug: "privacy-policy" },
  terms: { title: "Terms & Conditions", path: "/portal-legal/terms-and-conditions", slug: "terms-and-conditions" },
};

export const AGENCY_LEGAL_LIMITS = { title: 120, content: 60000 } as const;

export interface AgencyLegalPageData {
  kind: AgencyLegalKind;
  title: string;
  content: string;
  /** Show the link in the website footer (only when there is text). */
  enabled: boolean;
  updatedAt: string | null;
}

export function isAgencyLegalKind(v: unknown): v is AgencyLegalKind {
  return (AGENCY_LEGAL_KINDS as readonly string[]).includes(String(v));
}

/** "privacy-policy" → "privacy" (web address of the page). */
export function legalKindFromSlug(slug: string): AgencyLegalKind | null {
  const s = String(slug || "").toLowerCase();
  return AGENCY_LEGAL_KINDS.find((k) => AGENCY_LEGAL_META[k].slug === s) || null;
}

/** Starter text the admin can insert and then change (not legal advice). */
export function legalStarterText(
  kind: AgencyLegalKind,
  v: { company: string; email?: string; phone?: string; address?: string },
): string {
  const company = v.company || "Our company";
  const contactLines = [v.email && `- Email: ${v.email}`, v.phone && `- Phone: ${v.phone}`, v.address && `- Address: ${v.address}`]
    .filter(Boolean)
    .join("\n");
  const contact = contactLines || "- Contact us through the Contact page of this website.";
  if (kind === "privacy") {
    return `This Privacy Policy explains how ${company} collects, uses and protects the information you share with us when you use this website.

## Information we collect
- Details you give us in enquiry, callback or requirement forms, such as your name, phone number, email and property needs
- Basic technical information such as your browser, device and the pages you visit

## How we use your information
- To answer your enquiries and share property options that match your needs
- To arrange site visits, calls and follow-ups you ask for
- To improve this website and our services

## Sharing your information
We do not sell your personal information. We share it only with people who help us serve you (for example a property owner or developer for a site visit you asked for), or when the law requires it.

## Keeping your information safe
We take reasonable steps to protect your information from loss, misuse and unauthorised access.

## Your choices
You can ask us to update or delete your details, or to stop contacting you, at any time.

## Contact us
${contact}

## Changes to this policy
We may update this policy from time to time. The latest version is always on this page.`;
  }
  return `By using this website you agree to these Terms & Conditions of ${company}. Please read them carefully.

## Property information
Property details, prices, pictures and availability are shared in good faith based on information from owners and developers. They may change without notice and do not form an offer or contract. Please verify all details before making any decision.

## Use of this website
- Use this website only for lawful purposes
- Do not copy, misuse or try to disrupt any part of the website
- The information you submit in forms must be correct and your own

## Enquiries and communication
When you submit a form, you allow ${company} to contact you by phone, SMS, WhatsApp or email about your enquiry.

## No guarantee
We try to keep the website accurate and available, but we do not guarantee that it is always complete, current or free from errors.

## Limitation of liability
${company} is not responsible for any loss arising from the use of this website or from relying on the information shown on it.

## Contact us
${contact}

## Changes to these terms
We may update these terms from time to time. The latest version is always on this page.`;
}
