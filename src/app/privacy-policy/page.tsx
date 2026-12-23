import type { Metadata } from "next";
import { LegalPageView, loadLegalPage } from "@/components/legal/LegalPageView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadLegalPage("privacy-policy");
  return { title: page.title };
}

export default function PrivacyPolicyPage() {
  return <LegalPageView slug="privacy-policy" />;
}
