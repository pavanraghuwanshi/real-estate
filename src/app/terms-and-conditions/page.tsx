import type { Metadata } from "next";
import { LegalPageView, loadLegalPage } from "@/components/legal/LegalPageView";
import { CRM_ICONS, CRM_NAME } from "@/lib/brand";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLegalPage("terms-and-conditions");
  return { title: `${page.title} | ${CRM_NAME}`, icons: CRM_ICONS };
}

export default function TermsAndConditionsPage() {
  return <LegalPageView slug="terms-and-conditions" />;
}
