// A date, a time and a zone: without a zone the time would depend on the machine.
const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** The given build time, or `now` when none is given. */
export function catalogBuiltAt(value: string | undefined, now: Date): string {
  if (!value) return now.toISOString();
  if (!DATE_TIME.test(value) || Number.isNaN(Date.parse(value))) {
    throw new Error(
      `CATALOG_BUILT_AT must be an ISO 8601 date-time, got ${JSON.stringify(value.slice(0, 40))}`,
    );
  }
  return value;
}
