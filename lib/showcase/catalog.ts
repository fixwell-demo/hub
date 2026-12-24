import { isOnRunsDomain, RUNS_DOMAIN } from "../site";
import { parseShowcase, quote, ShowcaseError } from "./parse";
import type { ShowcaseEntry, ShowcaseFile } from "./schema";

export interface SkillLink {
  path: string;
  href: string;
}

export interface Skill {
  slug: string;
  title: string;
  status: "planned" | "live";
  project: string;
  summary?: string;
  url?: string;
  try?: string;
  source?: SkillLink;
  tests?: SkillLink;
  runsUrl?: string;
}

export interface Project {
  name: string;
  repoUrl: string;
  skills: Skill[];
}

export interface Catalog {
  projects: Project[];
}

export interface ShowcaseSourceFile {
  origin: string;
  expectedProject: string;
  text: string;
}

export class CatalogError extends Error {
  constructor(errors: ShowcaseError[]) {
    super(errors.map((error) => error.message).join("\n\n"));
    this.name = "CatalogError";
  }
}

const ORG_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

function link(repoUrl: string, path: string): SkillLink {
  const segments = path.replace(/\/+$/, "").split("/").map(encodeURIComponent);
  return { path, href: `${repoUrl}/tree/main/${segments.join("/")}` };
}

function toSkill(
  entry: ShowcaseEntry,
  project: string,
  repoUrl: string,
): Skill {
  const skill: Skill = {
    slug: entry.skill,
    title: entry.title,
    status: entry.status,
    project,
  };
  if (entry.summary) skill.summary = entry.summary;
  // Normalised, so that the text shown for a link is where the browser goes.
  if (entry.url) skill.url = new URL(entry.url).href;
  if (entry.try) skill.try = entry.try;
  if (entry.source) skill.source = link(repoUrl, entry.source);
  if (entry.tests) skill.tests = link(repoUrl, entry.tests);
  if (entry.runs) skill.runsUrl = new URL(entry.runs).href;
  return skill;
}

// Problems that only show up when a file is compared with the others.
function crossFileProblems(
  { project, entries }: ShowcaseFile,
  { origin, expectedProject }: ShowcaseSourceFile,
  projects: Map<string, string>,
  slugs: Map<string, string>,
): string[] {
  const problems: string[] = [];
  if (project !== expectedProject) {
    problems.push(
      `project: is ${quote(project)} but the repository is ${quote(expectedProject)}`,
    );
  }
  const declaredIn = projects.get(project);
  if (declaredIn === undefined) projects.set(project, origin);
  else {
    problems.push(
      `project: ${quote(project)} is already declared by ${declaredIn}`,
    );
  }
  entries.forEach(({ skill, runs }, index) => {
    // `host` keeps a non-default port, which the content security policy would block.
    if (runs && !isOnRunsDomain(new URL(runs).host)) {
      problems.push(
        `entries[${index}].runs: host must be ${RUNS_DOMAIN} or a subdomain of it`,
      );
    }
    const owner = slugs.get(skill);
    if (owner === undefined) slugs.set(skill, project);
    else if (owner !== project) {
      problems.push(
        `entries[${index}].skill: ${quote(skill)} is already used by ${owner}`,
      );
    }
  });
  return problems;
}

export function buildCatalog(
  files: ShowcaseSourceFile[],
  org: string,
): Catalog {
  if (!ORG_PATTERN.test(org)) {
    throw new Error(`Invalid GitHub organization name: ${quote(org)}`);
  }
  const errors: ShowcaseError[] = [];
  const projects: Project[] = [];
  const projectOrigins = new Map<string, string>();
  const slugOwners = new Map<string, string>();

  for (const file of files) {
    let parsed: ShowcaseFile;
    try {
      parsed = parseShowcase(file.text, file.origin);
    } catch (error) {
      if (!(error instanceof ShowcaseError)) throw error;
      errors.push(error);
      continue;
    }
    const problems = crossFileProblems(
      parsed,
      file,
      projectOrigins,
      slugOwners,
    );
    if (problems.length > 0) {
      errors.push(new ShowcaseError(file.origin, problems));
      continue;
    }
    const name = parsed.project;
    const repoUrl = `https://github.com/${org}/${name}`;
    const skills = parsed.entries.map((entry) => toSkill(entry, name, repoUrl));
    projects.push({ name, repoUrl, skills });
  }

  if (errors.length > 0) throw new CatalogError(errors);
  projects.sort((a, b) => (a.name < b.name ? -1 : 1));
  return { projects };
}

export function allSkills(catalog: Catalog): Skill[] {
  return catalog.projects.flatMap((project) => project.skills);
}

export function findSkill(catalog: Catalog, slug: string): Skill | undefined {
  return allSkills(catalog).find((skill) => skill.slug === slug);
}

export function findProject(
  catalog: Catalog,
  name: string,
): Project | undefined {
  return catalog.projects.find((project) => project.name === name);
}
