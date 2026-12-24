import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ExternalLink } from "@/components/external-link";
import { RunsViewer } from "@/components/runs-viewer";
import { SkillGrid } from "@/components/skill-card";
import { StatusBadge } from "@/components/status-badge";
import { projectInfo } from "@/lib/projects";
import {
  allSkills,
  findProject,
  findSkill,
  type Project,
  type Skill,
  type SkillLink,
} from "@/lib/showcase/catalog";
import { getCatalog } from "@/lib/showcase/load";
import { slugSchema } from "@/lib/showcase/schema";

// A slug that was not prerendered is rendered in full before anything is sent, so
// that notFound() still sets the 404 status (Cache Components has no dynamicParams).
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return allSkills(await getCatalog()).map(({ slug }) => ({ slug }));
}

async function lookUp(
  slug: string,
): Promise<{ skill: Skill; project: Project } | undefined> {
  if (!slugSchema.safeParse(slug).success) return undefined;
  const catalog = await getCatalog();
  const skill = findSkill(catalog, slug);
  const project = skill && findProject(catalog, skill.project);
  return skill && project ? { skill, project } : undefined;
}

export async function generateMetadata({
  params,
}: PageProps<"/skills/[slug]">): Promise<Metadata> {
  const found = await lookUp((await params).slug);
  if (!found) return {};
  const { title, summary } = found.skill;
  return {
    title,
    description: summary
      ? Array.from(summary).slice(0, 160).join("")
      : `${title}: a feature of the Fixwell demo lab.`,
  };
}

function CodeLink({ term, link }: { term: string; link: SkillLink }) {
  return (
    <div className="sm:flex sm:items-baseline sm:gap-4">
      <dt className="shrink-0 text-muted sm:w-28">{term}</dt>
      <dd className="min-w-0">
        <ExternalLink
          href={link.href}
          className="inline-block min-h-11 py-2.5 font-mono text-sm break-all text-accent hover:underline"
        >
          {link.path}
        </ExternalLink>
      </dd>
    </div>
  );
}

function TryIt({ skill }: { skill: Skill }) {
  if (skill.status === "planned") {
    return (
      <p className="mt-8 rounded-xl border border-dashed border-border p-4 text-muted">
        Not live yet. This feature is planned; this page gets its link when a
        visitor can try it.
      </p>
    );
  }
  return (
    <section className="mt-8 rounded-xl border border-border bg-surface p-4 sm:p-6">
      <h2 className="text-xl font-semibold">Try it</h2>
      {skill.url && (
        <>
          <ExternalLink
            href={skill.url}
            className="mt-4 inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-accent px-5 font-medium text-accent-foreground hover:opacity-90"
          >
            Open the live demo
          </ExternalLink>
          <p className="mt-2 font-mono text-xs break-all text-muted">
            {new URL(skill.url).host}
          </p>
        </>
      )}
      {skill.try && (
        <>
          <h3 className="mt-6 font-medium">How to try it</h3>
          <p className="mt-1 max-w-2xl leading-7 whitespace-pre-line wrap-anywhere">
            {skill.try}
          </p>
        </>
      )}
    </section>
  );
}

export default async function SkillPage({
  params,
}: PageProps<"/skills/[slug]">) {
  const found = await lookUp((await params).slug);
  if (!found) notFound();
  const { skill, project } = found;
  const { label } = projectInfo(project.name);
  const others = project.skills.filter((other) => other.slug !== skill.slug);

  return (
    <>
      <Breadcrumbs
        trail={[
          { label: "All features", href: "/" },
          { label, href: `/projects/${project.name}` },
        ]}
        current={skill.title}
      />
      <h1 className="mt-4 mb-3 text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
        {skill.title}
      </h1>
      <StatusBadge status={skill.status} />
      {skill.summary && (
        <p className="mt-5 max-w-2xl text-lg leading-8 whitespace-pre-line text-muted wrap-anywhere">
          {skill.summary}
        </p>
      )}

      <TryIt skill={skill} />

      {(skill.source || skill.tests) && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Code</h2>
          <dl className="mt-3">
            {skill.source && <CodeLink term="Source" link={skill.source} />}
            {skill.tests && <CodeLink term="Tests" link={skill.tests} />}
            <CodeLink
              term="Repository"
              link={{
                path: project.repoUrl.replace("https://", ""),
                href: project.repoUrl,
              }}
            />
          </dl>
        </section>
      )}

      {skill.status === "live" && skill.runsUrl && (
        // Keyed, so that rows of one endpoint never show under another.
        <RunsViewer key={skill.runsUrl} runsUrl={skill.runsUrl} />
      )}

      <section className="mt-12 border-t border-border pt-8">
        <h2 className="text-xl font-semibold wrap-anywhere">{`More from ${label}`}</h2>
        {others.length > 0 && (
          <div className="mt-4">
            <SkillGrid skills={others} heading="h3" />
          </div>
        )}
        <Link
          href={`/projects/${project.name}`}
          className="mt-3 inline-flex min-h-11 items-center text-accent hover:underline"
        >
          {`Project page: ${label}`}
        </Link>
      </section>
    </>
  );
}
