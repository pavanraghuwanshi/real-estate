"use client";

import React, { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";

interface ShareLinkButtonProps {
  /** Relative path (e.g. "/portal-properties/prop-1?agency=abc") or full URL */
  path: string;
  /** Title passed to navigator.share on mobile/supported browsers */
  title: string;
  /** Optional text label (renders icon-only when omitted) */
  label?: string;
  className?: string;
  iconClassName?: string;
  tooltip?: string;
}

export function ShareLinkButton({
  path,
  title,
  label,
  className = "",
  iconClassName = "size-4",
  tooltip = "Share link",
}: ShareLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = /^https?:\/\//i.test(path) ? path : `${origin}${path}`;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      // Fall through to clipboard copy if share sheet fails
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Share link copied!");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      title={copied ? "Copied!" : tooltip}
      aria-label={tooltip}
      className={className}
    >
      {copied ? (
        <Check className={`${iconClassName} text-emerald-600`} />
      ) : (
        <Share2 className={iconClassName} />
      )}
      {label && <span>{copied ? "Copied" : label}</span>}
    </button>
  );
}
