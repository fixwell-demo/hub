import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ExternalLink } from "@/components/external-link";
import { SkillGrid } from "@/components/skill-card";
import { plural } from "@/lib/format";
import { projectInfo } from "@/lib/projects";
import { findProject, type Project } from "@/lib/showcase/catalog";
import { getCatalog } from "@/lib/showcase/load";
import { slugSchema } from "@/lib/showcase/schema";

// See app/skills/[slug]/page.tsx: keeps the 404 status for unknown names.
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return (await getCatalog()).projects.map(({ name }) => ({ name }));
}

async function lookUp(name: string): Promise<Project | undefined> {
  if (!slugSchema.safeParse(name).success) return undefined;
  return findProject(await getCatalog(), name);
}

export async function generateMetadata({
  params,
}: PageProps<"/projects/[name]">): Promise<Metadata> {
  const project = await lookUp((await params).name);
  return project ? { title: projectInfo(project.name).label } : {};
}

export default async function ProjectPage({
  params,
}: PageProps<"/projects/[name]">) {
  const project = await lookUp((await params).name);
  if (!project) notFound();
  const { label, description } = projectInfo(project.name);
  const live = project.skills.filter((skill) => skill.status === "live").length;

  return (
    <>
      <Breadcrumbs
        trail={[{ label: "All features", href: "/" }]}
        current={label}
      />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
        {label}
      </h1>
      <p className="mt-1 font-mono text-sm break-all text-muted">
        {project.name}
      </p>
      {description && (
        <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">
          {description}
        </p>
      )}
      <ExternalLink
        href={project.repoUrl}
        className="mt-2 inline-flex min-h-11 items-center gap-1 text-accent hover:underline"
      >
        Repository on GitHub
      </ExternalLink>
      <p className="mt-4 mb-4 text-sm font-medium">
        {`${plural(project.skills.length, "feature")}, ${live === 0 ? "none live yet" : `${live} live`}`}
      </p>
      <SkillGrid skills={project.skills} heading="h2" />
    </>
  );
}
