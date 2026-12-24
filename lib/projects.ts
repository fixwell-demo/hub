export interface ProjectInfo {
  label: string;
  description: string;
}

// In display order.
const PROJECTS = new Map<string, ProjectInfo>([
  [
    "website",
    {
      label: "Website and shop",
      description: "WordPress website and WooCommerce shop.",
    },
  ],
  [
    "ops-app",
    {
      label: "Operations app",
      description: "Back-office app for inquiries, jobs, deposits and payouts.",
    },
  ],
  [
    "dispatch-api",
    {
      label: "Dispatch API",
      description: "Job scheduling and live technician tracking.",
    },
  ],
  [
    "automation",
    {
      label: "Automation",
      description:
        "Workflows that connect the website, the CRM, chat and mail.",
    },
  ],
  [
    "ai-desk",
    {
      label: "AI desk",
      description:
        "Inquiry triage, evaluations, document extraction and a voice receptionist.",
    },
  ],
  [
    "shopify-theme",
    {
      label: "Shopify theme",
      description: "Custom Online Store 2.0 theme.",
    },
  ],
  [
    "escrow-contracts",
    {
      label: "Escrow contracts",
      description: "Escrow smart contracts on a test network.",
    },
  ],
  [
    "infra",
    {
      label: "Infrastructure",
      description: "The server, its hardening, the reverse proxy and backups.",
    },
  ],
  [
    "hub",
    {
      label: "Demo hub",
      description: "This site: one page per demonstrated feature.",
    },
  ],
]);

const ORDER = [...PROJECTS.keys()];

export function projectInfo(name: string): ProjectInfo {
  return PROJECTS.get(name) ?? { label: name, description: "" };
}

function rank(name: string): number {
  const index = ORDER.indexOf(name);
  return index === -1 ? ORDER.length : index;
}

export function orderProjects<T extends { name: string }>(projects: T[]): T[] {
  return [...projects].sort(
    (a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, "en"),
  );
}
