import type { Metadata } from "next";
import { LegalPageView, loadLegalPage } from "@/components/legal/LegalPageView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLegalPage("terms-and-conditions");
  return { title: page.title };
}

export default function TermsAndConditionsPage() {
  return <LegalPageView slug="terms-and-conditions" />;
}
