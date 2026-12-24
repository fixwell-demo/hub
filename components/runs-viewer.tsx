"use client";

import { useEffect, useState } from "react";
import { formatDuration, plural } from "@/lib/format";
import { fetchRuns, type RunsResult } from "@/lib/runs/fetch";
import type { RunRow } from "@/lib/runs/read";

// Below `sm` each run is a stacked block. The roles keep the table semantics that
// some browsers drop when the display of table elements changes.
const CELL =
  "grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 py-1 sm:table-cell sm:px-3 sm:py-3 sm:align-top";
const HEADING = "px-3 py-2 font-medium";

function Cell({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <td role="cell" className={CELL}>
      {/* The column header already names the cell for assistive technology. */}
      <span aria-hidden="true" className="text-muted sm:hidden">
        {label}
      </span>
      <div className="min-w-0 wrap-anywhere">{children}</div>
    </td>
  );
}

function RunsTable({ runs }: { runs: RunRow[] }) {
  // Only rendered after the fetch, so the visitor's locale and zone are safe here.
  const time = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <table
      role="table"
      className="mt-3 block w-full text-left text-sm sm:table sm:table-fixed sm:rounded-xl sm:bg-surface"
    >
      <caption className="sr-only">
        Recent runs of this feature, most recent first
      </caption>
      <thead
        role="rowgroup"
        className="sr-only text-muted sm:not-sr-only sm:table-header-group"
      >
        <tr role="row">
          <th role="columnheader" scope="col" className={`${HEADING} sm:w-32`}>
            Time
          </th>
          <th role="columnheader" scope="col" className={HEADING}>
            Input
          </th>
          <th role="columnheader" scope="col" className={HEADING}>
            Output
          </th>
          <th role="columnheader" scope="col" className={`${HEADING} sm:w-24`}>
            Duration
          </th>
          <th role="columnheader" scope="col" className={`${HEADING} sm:w-20`}>
            Result
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block sm:table-row-group">
        {runs.map((run, index) => (
          <tr
            // The list is replaced as a whole, and runs carry no id.
            key={index}
            role="row"
            className="mb-3 block rounded-xl border border-border bg-surface p-3 sm:table-row sm:border-x-0 sm:border-b-0"
          >
            <Cell label="Time">
              <time dateTime={run.at}>{time.format(run.atMs)}</time>
            </Cell>
            <Cell label="Input">
              <span className="font-mono text-xs">{run.input}</span>
            </Cell>
            <Cell label="Output">
              <span className="font-mono text-xs">{run.output}</span>
            </Cell>
            <Cell label="Duration">{formatDuration(run.durationMs)}</Cell>
            <Cell label="Result">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  run.result === "ok"
                    ? "bg-live-surface text-live"
                    : "bg-error-surface text-error"
                }`}
              >
                {run.result === "ok" ? "OK" : "Error"}
              </span>
            </Cell>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function RunsViewer({ runsUrl }: { runsUrl: string }) {
  const [request, setRequest] = useState(0);
  const [settled, setSettled] = useState<{
    request: number;
    result: RunsResult;
  }>();

  useEffect(() => {
    // A response to an older request, or after unmounting, is dropped.
    let current = true;
    void fetchRuns(runsUrl).then((result) => {
      if (current) setSettled({ request, result });
    });
    return () => {
      current = false;
    };
  }, [runsUrl, request]);

  const result = settled?.request === request ? settled.result : undefined;
  const loading = !result;
  let status = "Loading recent runs…";
  if (result?.status === "ok") {
    status = `Showing ${plural(result.runs.length, "run")}`;
  } else if (result) {
    status = "No runs available.";
  }

  return (
    <section aria-labelledby="recent-runs" className="mt-10">
      <h2 id="recent-runs" className="text-xl font-semibold">
        Recent runs
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Fetched by your browser from the feature&apos;s own endpoint.
        Personal-looking fields are masked at the source.
      </p>
      <p className="font-mono text-xs break-all text-muted">
        {new URL(runsUrl).host}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm">
          {status}
        </p>
        {/* aria-disabled, not disabled: the button keeps the keyboard focus. */}
        <button
          type="button"
          aria-disabled={loading}
          onClick={() => {
            if (!loading) setRequest(request + 1);
          }}
          className="min-h-11 cursor-pointer rounded-lg border border-border px-4 text-sm font-medium text-accent hover:border-accent aria-disabled:cursor-default aria-disabled:opacity-60"
        >
          Refresh
        </button>
      </div>
      {result?.status === "ok" && <RunsTable runs={result.runs} />}
    </section>
  );
}
