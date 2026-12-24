# Fixwell demo hub

[![CI](https://github.com/fixwell-demo/hub/actions/workflows/ci.yml/badge.svg)](https://github.com/fixwell-demo/hub/actions/workflows/ci.yml)

The index of the Fixwell demo lab: one page per demonstrated skill, with the live link, how to try it, recent runs and the source.

Part of the **Fixwell demo lab** by Andrei Hurjui. Fixwell is a fictional company
and all data is made up.

## What is in here

- One page per skill, generated from each project's `showcase.yml`
- A viewer for each feature's recent runs (masked)
- **Next.js** App Router, TypeScript, static generation

## Demonstrated features

| Feature                                                                 | Status  |
| ----------------------------------------------------------------------- | ------- |
| Next.js App Router site with static generation and incremental rebuilds | planned |
| The same site deployed on Vercel with preview deployments               | planned |

`showcase.yml` lists each feature with its live address, how to try it, and where
its source and tests are.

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
build and the browser smoke tests.

To run it in a container, start it with `docker compose up --build` and open
http://127.0.0.1:3000.

## Configuration

Settings come from environment variables. Copy `.env.example` to `.env` and fill it
in. No secret is stored in this repository.

## Licence

MIT
