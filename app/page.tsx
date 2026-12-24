import { HydrationMarker } from "@/components/hydration-marker";
import { allSkills } from "@/lib/showcase/catalog";
import { getCatalog } from "@/lib/showcase/load";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export default async function Home() {
  const catalog = await getCatalog();
  const features = plural(allSkills(catalog).length, "feature");
  const projects = plural(catalog.projects.length, "project");

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{SITE_NAME}</h1>
      <p className="mt-4 text-lg leading-8 text-muted">{SITE_DESCRIPTION}</p>
      <p className="mt-2 text-muted">{`${features} across ${projects}`}</p>
      <HydrationMarker />
    </>
  );
}
