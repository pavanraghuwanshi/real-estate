"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { CustomizerErrorBoundary } from "@/components/website-management/CustomizerErrorBoundary";
import { WebmasterModal } from "@/components/website-management/WebmasterModal";

interface CustomizeWebsiteClientProps {
  adminId: string;
  agencySlug: string;
}

/** Full-page host for the webmaster customizer (same editor the modal used). */
export function CustomizeWebsiteClient({ adminId, agencySlug }: CustomizeWebsiteClientProps) {
  const router = useRouter();
  const [settings, setSettings] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    fetch(`/api/website-management/settings?adminId=${encodeURIComponent(adminId)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!alive) return;
        setSettings(json?.success && json.data ? json.data : null);
        setLoaded(true);
      })
      .catch((e) => {
        console.error("Failed to load settings:", e);
        if (!alive) return;
        toast.error("Failed to fetch agency settings");
        router.push("/website-management");
      });
    return () => {
      alive = false;
    };
  }, [adminId, router]);

  const goBack = () => {
    router.push("/website-management");
    router.refresh();
  };

  if (!loaded) {
    return (
      <div className="flex h-[calc(100vh-8.5rem)] min-h-[600px] items-center justify-center rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="size-4 animate-spin" />
          <span>Loading customizer...</span>
        </div>
      </div>
    );
  }

  return (
    <CustomizerErrorBoundary onClose={goBack}>
      <WebmasterModal
        variant="page"
        isOpen
        onClose={goBack}
        adminId={adminId}
        agencySlug={agencySlug}
        initialSettings={settings}
        onSaved={() => router.refresh()}
      />
    </CustomizerErrorBoundary>
  );
}
