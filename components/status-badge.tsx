import type { Skill } from "@/lib/showcase/catalog";

export function StatusBadge({ status }: { status: Skill["status"] }) {
  const base =
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium";
  if (status === "planned") {
    return (
      <span className={`${base} border border-border text-muted`}>Planned</span>
    );
  }
  return (
    <span className={`${base} bg-live-surface text-live`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      Live
    </span>
  );
}
