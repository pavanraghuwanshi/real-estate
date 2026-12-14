import { HostAwareLoader } from "@/components/ui/HostAwareLoader";

export default function PortalContactLoading() {
  return (
    <HostAwareLoader
      message="Loading Contact…"
      subMessage="Connecting to verified agency profile"
    />
  );
}
