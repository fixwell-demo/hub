import { HydrationMarker } from "@/components/hydration-marker";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export default function Home() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{SITE_NAME}</h1>
      <p className="mt-4 text-lg leading-8 text-muted">{SITE_DESCRIPTION}</p>
      <HydrationMarker />
    </>
  );
}
