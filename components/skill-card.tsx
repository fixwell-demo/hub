import Link from "next/link";
import { StatusBadge } from "@/components/status-badge";
import type { Skill } from "@/lib/showcase/catalog";

type Heading = "h2" | "h3";

interface CardProps {
  skill: Skill;
  heading: Heading;
}

export function SkillCard({ skill, heading: Heading }: CardProps) {
  return (
    <article className="relative flex h-full flex-col items-start justify-between gap-4 rounded-xl border border-border bg-surface p-4 transition-colors focus-within:border-accent hover:border-accent">
      <Heading className="min-w-0 max-w-full leading-6 font-medium wrap-anywhere">
        {/* Stretched over the card: the whole card is clickable, one tab stop. */}
        <Link
          href={`/skills/${skill.slug}`}
          className="after:absolute after:inset-0 after:rounded-xl"
        >
          {skill.title}
        </Link>
      </Heading>
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <StatusBadge status={skill.status} />
        <span className="min-w-0 font-mono text-xs break-all text-muted">
          {skill.slug}
        </span>
      </div>
    </article>
  );
}

export function SkillGrid({
  skills,
  heading,
}: {
  skills: Skill[];
  heading: Heading;
}) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => (
        <li key={skill.slug} className="min-w-0">
          <SkillCard skill={skill} heading={heading} />
        </li>
      ))}
    </ul>
  );
}
