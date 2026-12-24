import { projectInfo } from "./projects";
import type { Project } from "./showcase/catalog";

export type StatusFilter = "all" | "live" | "planned";

export interface FilterState {
  query: string;
  status: StatusFilter;
}

export const MAX_QUERY_LENGTH = 100;

export function filterProjects<T extends Project>(
  projects: T[],
  { query, status }: FilterState,
): T[] {
  const terms = query
    .slice(0, MAX_QUERY_LENGTH)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0 && status === "all") return projects;

  return projects.flatMap((project) => {
    const { label } = projectInfo(project.name);
    const skills = project.skills.filter((skill) => {
      if (status !== "all" && skill.status !== status) return false;
      const fields = [skill.title, skill.slug, project.name, label].map(
        (field) => field.toLowerCase(),
      );
      return terms.every((term) =>
        fields.some((field) => field.includes(term)),
      );
    });
    return skills.length > 0 ? [{ ...project, skills }] : [];
  });
}
