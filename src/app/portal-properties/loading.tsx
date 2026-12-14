import { HostAwareLoader } from "@/components/ui/HostAwareLoader";

export default function PortalPropertiesLoading() {
  return (
    <HostAwareLoader
      message="Loading Properties Portal…"
      subMessage="Fetching verified listings and project specs"
    />
  );
}
