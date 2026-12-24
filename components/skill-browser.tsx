"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { SkillGrid } from "@/components/skill-card";
import {
  filterProjects,
  MAX_QUERY_LENGTH,
  type StatusFilter,
} from "@/lib/filter";
import { plural } from "@/lib/format";
import type { ProjectInfo } from "@/lib/projects";
import type { Project } from "@/lib/showcase/catalog";

const STATUSES: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "planned", label: "Planned" },
];

function countSkills(projects: Project[]): number {
  return projects.reduce((sum, project) => sum + project.skills.length, 0);
}

export function SkillBrowser({
  projects,
}: {
  projects: Array<Project & ProjectInfo>;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const input = useRef<HTMLInputElement>(null);
  const shown = filterProjects(projects, { query, status });

  function clear() {
    setQuery("");
    setStatus("all");
    // The button that had the focus goes away with the empty state.
    input.current?.focus();
  }

  return (
    <>
      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="feature-filter" className="block text-sm font-medium">
            Filter features
          </label>
          <input
            ref={input}
            id="feature-filter"
            type="search"
            maxLength={MAX_QUERY_LENGTH}
            placeholder="For example: supabase, n8n, wordpress"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-border bg-surface px-3 text-base placeholder:text-muted"
          />
        </div>
        <div
          role="group"
          aria-label="Status"
          className="flex gap-1 rounded-lg border border-border bg-surface p-1"
        >
          {STATUSES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => setStatus(value)}
              className="min-h-11 flex-1 cursor-pointer rounded-md px-4 text-sm font-medium text-muted hover:text-foreground aria-pressed:bg-accent aria-pressed:text-accent-foreground sm:flex-none"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p aria-live="polite" className="mt-3 text-sm text-muted">
        {`Showing ${countSkills(shown)} of ${plural(countSkills(projects), "feature")}`}
      </p>

      {shown.length === 0 ? (
        <div className="mt-8 rounded-xl border border-border bg-surface p-6">
          <p>No features match.</p>
          <button
            type="button"
            onClick={clear}
            className="mt-4 min-h-11 cursor-pointer rounded-lg border border-border px-4 text-sm font-medium text-accent hover:border-accent"
          >
            Clear filter
          </button>
        </div>
      ) : (
        shown.map((project) => (
          <section key={project.name} className="mt-10">
            <h2 className="text-xl font-semibold tracking-tight">
              <Link
                href={`/projects/${project.name}`}
                className="inline-flex min-h-11 items-center wrap-anywhere hover:text-accent hover:underline"
              >
                {project.label}
              </Link>
            </h2>
            {project.description && (
              <p className="mb-4 text-muted">{project.description}</p>
            )}
            <SkillGrid skills={project.skills} heading="h3" />
          </section>
        ))
      )}
    </>
  );
}
