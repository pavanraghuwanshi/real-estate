import React from "react";
import Image from "next/image";

/**
 * Fills its (positioned) parent. Pictures uploaded in the CRM are resized for
 * the visitor's screen; pictures from other websites are shown as they are.
 */
export function SiteImage({
  src,
  alt,
  sizes,
  className = "object-cover",
  eager = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  /** The page's main picture: loaded first. */
  eager?: boolean;
}) {
  if (/^\/api\/files\/[\w-]+$/.test(src)) {
    return <Image src={src} alt={alt} fill sizes={sizes} preload={eager} className={className} />;
  }
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={`absolute inset-0 h-full w-full ${className}`}
    />
  );
}
