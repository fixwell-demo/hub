import { SkillBrowser } from "@/components/skill-browser";
import { plural } from "@/lib/format";
import { orderProjects, projectInfo } from "@/lib/projects";
import { allSkills } from "@/lib/showcase/catalog";
import { getCatalog } from "@/lib/showcase/load";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

export default async function Home() {
  const catalog = await getCatalog();
  const skills = allSkills(catalog);
  const live = skills.filter((skill) => skill.status === "live").length;
  const projects = orderProjects(catalog.projects).map((project) => ({
    ...project,
    ...projectInfo(project.name),
  }));
  const counts = `${plural(skills.length, "feature")} across ${plural(projects.length, "project")}, ${live === 0 ? "none live yet" : `${live} live`}`;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {SITE_NAME}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">
        {SITE_DESCRIPTION}
      </p>
      <p className="mt-2 text-sm font-medium">{counts}</p>
      <SkillBrowser projects={projects} />
    </>
  );
}
