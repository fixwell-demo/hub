import { RUNS_DOMAIN } from "./site";

interface Options {
  isDev: boolean;
}

interface Header {
  key: string;
  value: string;
}

export function buildCsp({ isDev }: Options): string {
  const directives = [
    "default-src 'self'",
    // Inline scripts are allowed because statically generated App Router pages carry
    // their data in inline <script> tags whose content changes with every build, so
    // they cannot be hashed, and a nonce would force every page to render per request.
    // React uses eval in development only, to rebuild server error stacks.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self'${isDev ? " 'unsafe-inline'" : ""}`,
    "img-src 'self' data:",
    "font-src 'self'",
    // The runs viewer fetches from the other projects of the lab.
    `connect-src 'self' https://${RUNS_DOMAIN} https://*.${RUNS_DOMAIN}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  return directives.join("; ");
}

export function securityHeaders({ isDev }: Options): Header[] {
  const headers: Header[] = [
    { key: "Content-Security-Policy", value: buildCsp({ isDev }) },
    { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=()",
    },
  ];
  if (!isDev) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains",
    });
  }
  return headers;
}
