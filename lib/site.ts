export const SITE_NAME = "Fixwell demo hub";
export const DEMO_NOTICE = "Fictional company, demo data";
export const SITE_DESCRIPTION =
  "The index of the Fixwell demo lab, with one page per demonstrated feature; Fixwell is a fictional company and all data is made up.";

// Runs endpoints are fetched by the visitor's browser, only from the lab's own domain.
export const RUNS_DOMAIN = "fixwelldemo.com";

export function isOnRunsDomain(host: string): boolean {
  return host === RUNS_DOMAIN || host.endsWith(`.${RUNS_DOMAIN}`);
}
