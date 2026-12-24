# Fixwell demo hub

[![CI](https://github.com/fixwell-demo/hub/actions/workflows/ci.yml/badge.svg)](https://github.com/fixwell-demo/hub/actions/workflows/ci.yml)

The index of the Fixwell demo lab: one page per demonstrated skill, with the live link, how to try it, recent runs and the source.

Part of the **Fixwell demo lab** by Andrei Hurjui. Fixwell is a fictional company
and all data is made up.

## What is in here

- An index of all features, grouped by project, with a filter by text and status
- One page per skill, generated from each project's `showcase.yml`: status, live link,
  how to try it, and links to the source and tests
- One page per project, with its features and repository
- A viewer for each feature's recent runs (masked)
- **Next.js** App Router, TypeScript, static generation

## Demonstrated features

| Feature                                                                             | Status                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Next.js App Router site with static generation, rebuilt on a schedule and on demand | live: [fixwelldemo.com](https://fixwelldemo.com/skills/nextjs-app-router) |
| The same site deployed on Vercel with preview deployments                           | live: [hub-rho-orcin.vercel.app](https://hub-rho-orcin.vercel.app/)       |

`showcase.yml` lists each feature with its live address, how to try it, and where
its source and tests are.

## The `showcase.yml` contract

Each project keeps a `showcase.yml` at the root of its repository:

```yaml
project: ops-app
entries:
  - skill: supabase-rls # becomes /skills/supabase-rls
    title: Row-level security per tenant on Supabase
    status: live # planned | live
    summary: Optional longer text about what it shows.
    url: https://app.fixwelldemo.com/demo/rls
    try: Log in as the two demo companies and see that each only sees its own jobs.
    source: supabase/migrations/
    tests: supabase/tests/rls.test.sql
    runs: https://app.fixwelldemo.com/demo/runs?skill=supabase-rls # optional
```

- `skill` and `project` are slugs: lowercase letters, digits and single dashes.
- Links are `https` only; `source` and `tests` are paths inside the repository.
- A `live` entry needs `url`, `try` and `source`. In a `planned` entry a key with
  no value means "not yet".
- Unknown keys are rejected, and so are YAML anchors and aliases.
- Skill slugs are unique across the organization.
- A value that contains a colon followed by a space has to be quoted.

The JSON Schema is in [`contracts/`](contracts/), next to the one for the `runs`
endpoint; `npm run contracts:update` regenerates both. A file that does not match
fails the build with a message naming the file and the field.

## Where the data comes from

The site is built from a fixed set of files; nothing is read from GitHub while it
is running.

- By default they are the files in `fixtures/showcase/`. `npm run build`, the
  tests and pull requests use them and need no network.
- `npm run build:live` first downloads the `showcase.yml` of every public
  repository of the organization into `.showcase/`, then builds from that.
  Archived repositories, forks, repositories without the file and names that are
  not slugs are left out. `GITHUB_ORG` picks the organization and an optional
  `GITHUB_TOKEN` raises the API rate limit. The download reads both from the
  shell environment, not from `.env`, so set `GITHUB_ORG` there: the build uses
  it for the repository links. The token is used only to list the repositories
  and read their files through the GitHub API.
- `docker build --build-arg SHOWCASE_SOURCE=github .` does the same inside the
  image build, with `--build-arg GITHUB_ORG=...` for another organization. A
  token can be passed as a build secret, `--secret id=github_token,env=GITHUB_TOKEN`;
  only the download sees it. Docker caches the download step, so add
  `--no-cache` to read the files again on the same machine.
- The organization and the directory of the files are fixed when the site is
  built; setting them on the running server changes nothing.
- Source and tests links point at the default branch of each repository
  (`tree/HEAD`).

The [publish workflow](.github/workflows/publish.yml) rebuilds the image from the
organization's files and pushes it to `ghcr.io/fixwell-demo/hub`:

- on every push to `main`
- every six hours
- when started by hand
- when another repository sends a `repository_dispatch` event of type
  `showcase-changed`, which needs a token allowed to do that on this repository:

  ```sh
  gh api repos/fixwell-demo/hub/dispatches -f event_type=showcase-changed
  ```

A bad file fails the rebuild, and the previously published image stays.

The footer of every page says when the catalog was built.

## Recent runs

The page of a live skill whose entry has a `runs` address shows the last runs of
that feature. The visitor's browser fetches them from that endpoint, without
credentials; the hub does not store or proxy them.

- The endpoint has to be `https` on `fixwelldemo.com` or a subdomain of it (the
  build rejects any other host, and the content security policy blocks it).
- It has to allow the hub's origin with CORS and answer with JSON. The format is
  in [`contracts/runs.schema.json`](contracts/runs.schema.json).
- At most 50 runs are shown, and long text is shortened. Runs that do not match
  the format are skipped.
- If the request fails or nothing usable comes back, the page shows "No runs
  available." and the rest of it works as before.

## Running it locally

Requirements: Node 22 and npm. Docker is optional.

```sh
npm ci
npm run dev
```

To run all checks, install the test browser once and then run one command:

```sh
npx playwright install chromium
npm run check
```

`npm run check` runs formatting check, lint, type check, unit tests, a production
build, the browser smoke tests and a check that an invalid `showcase.yml` fails the
build.

To run it in a container, start it with `docker compose up --build` and open
http://127.0.0.1:3000.

## Deployment

The publish workflow ends with a deploy job. After the image is built from the
organization's repositories, checked and pushed (tagged with the commit SHA and
`latest`), the job sends `deploy/compose.yml` to the server over SSH with a key that
can do one thing there: deploy this project. The server checks the file against its
policy, pulls the image for that commit, waits for the health check and puts the
previous version back if it fails. The job then checks the live site.

`deploy/compose.yml` runs the image as an unprivileged user with a read-only file
system, no capabilities and a memory limit, on the reverse proxy's `edge` network,
routed by Traefik labels for `fixwelldemo.com`. The proxy adds TLS, the no-index
header and the rate limit.

The running site needs no secrets: `/opt/fixwell/hub/.env` on the server stays empty.

### Vercel

The same commit is also deployed on Vercel through its Git integration: every push
to `main` becomes a production deployment and every pull request gets a preview
deployment. `vercel.json` sets the build command to `npm run build:live`, so that
build reads the organization's repositories as well. Analytics are not enabled.

## Configuration

Settings come from environment variables. Copy `.env.example` to `.env` and fill it
in. No secret is stored in this repository.

## Licence

MIT
