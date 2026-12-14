import { HostAwareLoader } from "@/components/ui/HostAwareLoader";

export default function PortalProjectsLoading() {
  return (
    <HostAwareLoader
      message="Loading Projects Portal…"
      subMessage="Fetching verified developments and master plans"
    />
  );
}
