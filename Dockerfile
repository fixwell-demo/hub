FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base

FROM base AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

FROM base AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
# fixtures: the files in fixtures/showcase. github: those of the organization's repositories.
ARG SHOWCASE_SOURCE=fixtures
ARG GITHUB_ORG=fixwell-demo
# The optional token is mounted for this instruction only, and only the fetch
# script, which uses no dependencies, is given it.
RUN --mount=type=secret,id=github_token,required=false \
  case "$SHOWCASE_SOURCE" in \
    fixtures) ;; \
    github) GITHUB_TOKEN="$(cat /run/secrets/github_token 2>/dev/null || true)" \
      node scripts/fetch-showcase.mjs .showcase ;; \
    *) echo "SHOWCASE_SOURCE must be fixtures or github, not '$SHOWCASE_SOURCE'" >&2; exit 1 ;; \
  esac
RUN if [ "$SHOWCASE_SOURCE" = github ]; then export SHOWCASE_DIR=.showcase; fi; \
  npm run build && mkdir -p public

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --from=builder --chown=node:node /app/public ./public
# The server writes its prerender cache here.
RUN mkdir .next && chown node:node .next
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
