import { HostAwareLoader } from "@/components/ui/HostAwareLoader";

export default function RootLoading() {
  return (
    <HostAwareLoader
      message="Loading…"
      subMessage="Please wait while the page loads"
    />
  );
}
