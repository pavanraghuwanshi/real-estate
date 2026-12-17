import React from "react";
import { PageLoader } from "./PageLoader";
import { CustomDomainLoader } from "./CustomDomainLoader";

interface HostAwareLoaderProps {
  message?: string;
  subMessage?: string;
}

/**
 * Route loading UI. Both variants are rendered; CSS keyed on
 * `html[data-custom-domain]` (set by the root layout's inline host script)
 * shows the branded loader on tenant custom domains (e.g. 9pillars.com) and
 * the standard CRM PageLoader on the platform host. This works on the very
 * first server-rendered paint, before any JavaScript hydrates.
 * Shown on every page load, including pages the visitor has opened before.
 */
export function HostAwareLoader({ message, subMessage }: HostAwareLoaderProps) {
  return (
    <>
      <div className="host-loader-platform">
        <PageLoader message={message} subMessage={subMessage} />
      </div>
      <div className="host-loader-custom">
        <CustomDomainLoader />
      </div>
    </>
  );
}
