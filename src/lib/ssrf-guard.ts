/**
 * SSRF guard for server-side fetches of user-supplied URLs.
 *
 * Two endpoints fetch arbitrary URLs on behalf of users:
 *   - /api/public/frame-proxy (unauthenticated)
 *   - fetchResourceContent server fn (authenticated)
 *
 * Without guarding, a caller can point either at internal hosts
 * (169.254.169.254 metadata, 127.0.0.1, RFC1918) or abuse us as an open
 * proxy. This module centralizes the defenses:
 *
 *   1. Protocol allowlist (http/https only) + no embedded credentials.
 *   2. Port allowlist (default/80/443) so internal services on odd ports
 *      (redis 6379, postgres 5432, …) can't be reached.
 *   3. Canonical IP-literal checks. The WHATWG URL parser already normalizes
 *      decimal/hex/octal IPv4 forms (e.g. 0x7f000001 → 127.0.0.1), and we
 *      additionally reject private/reserved IPv4 + IPv6 (incl. IPv4-mapped).
 *   4. Best-effort DNS resolution (Node only): catches public hostnames whose
 *      A/AAAA records point at private space (e.g. *.nip.io, DNS rebinding
 *      first hop). Unavailable on edge runtimes (Cloudflare Workers), where
 *      the platform itself refuses to route to private ranges.
 *   5. Manual redirect following that re-validates every hop, so an allowed
 *      URL can't 3xx-redirect into an internal address.
 *
 * Residual limitation: time-of-check/time-of-use DNS rebinding between the
 * lookup and the actual connection is not fully closed (that needs pinning the
 * socket to the vetted IP, which neither undici's fetch nor Workers expose
 * portably). On the default Workers target the platform blocks private egress
 * regardless; on Node this guard is defense-in-depth over that.
 */

export class SsrfBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SsrfBlockedError";
  }
}

const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);
// Empty port = protocol default (80/443). Restrict everything else.
const ALLOWED_PORTS = new Set(["", "80", "443"]);
const MAX_REDIRECTS = 5;

/** Hostnames that are never legitimate external targets. */
const BLOCKED_HOST_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /\.localhost$/i,
  /\.internal$/i,
  /\.local$/i,
  /^metadata$/i,
  /^metadata\.google\.internal$/i,
];

function ipv4Octets(host: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return null;
  const parts = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  if (parts.some((p) => p > 255)) return null;
  return parts;
}

/** Private, loopback, link-local, CGNAT, reserved and multicast IPv4. */
function isPrivateIpv4(octets: number[]): boolean {
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8 "this host"
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local (cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24 IETF
  if (a >= 224) return true; // 224/4 multicast + 240/4 reserved + 255.255.255.255
  return false;
}

/** Strip zone id / brackets and normalize an IPv6 literal for matching. */
function normalizeIpv6(host: string): string {
  let h = host;
  if (h.startsWith("[") && h.endsWith("]")) h = h.slice(1, -1);
  const pct = h.indexOf("%");
  if (pct !== -1) h = h.slice(0, pct); // drop %eth0 zone id
  return h.toLowerCase();
}

function isPrivateIpv6(raw: string): boolean {
  const h = normalizeIpv6(raw);
  if (h === "::1" || h === "::") return true; // loopback / unspecified
  if (/^fe[89ab][0-9a-f]:/.test(h)) return true; // fe80::/10 link-local
  if (/^f[cd][0-9a-f]{2}:/.test(h)) return true; // fc00::/7 unique-local

  // IPv4-mapped ::ffff:a.b.c.d — check the embedded v4.
  const dotted = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i.exec(h);
  if (dotted) {
    const oct = ipv4Octets(dotted[1]);
    return oct ? isPrivateIpv4(oct) : true;
  }
  // IPv4-mapped in hextet form ::ffff:XXXX:YYYY.
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(h);
  if (hex) {
    const hi = parseInt(hex[1], 16);
    const lo = parseInt(hex[2], 16);
    const oct = [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff];
    return isPrivateIpv4(oct);
  }
  return false;
}

/** True if the given IP string (v4 or v6) is in a blocked range. */
export function isPrivateIp(ip: string): boolean {
  const v4 = ipv4Octets(ip);
  if (v4) return isPrivateIpv4(v4);
  if (ip.includes(":")) return isPrivateIpv6(ip);
  return false;
}

/** Synchronous, DNS-free validation of a hostname / IP literal. */
function assertHostnameAllowed(hostname: string): void {
  const host = hostname.toLowerCase();
  if (!host) throw new SsrfBlockedError("Empty host.");
  if (BLOCKED_HOST_PATTERNS.some((rx) => rx.test(host))) {
    throw new SsrfBlockedError("This host is not allowed.");
  }
  // IPv6 literals arrive bracketed from URL.hostname.
  if (host.startsWith("[") || host.includes(":")) {
    if (isPrivateIpv6(host)) {
      throw new SsrfBlockedError("This address is not allowed.");
    }
    return;
  }
  const v4 = ipv4Octets(host);
  if (v4 && isPrivateIpv4(v4)) {
    throw new SsrfBlockedError("This address is not allowed.");
  }
}

/**
 * Best-effort DNS resolution + private-range check. Resolves via the OS
 * resolver (respects /etc/hosts, matches what fetch will connect to). Returns
 * silently when DNS is unavailable (edge runtime) or the host doesn't resolve —
 * in the latter case the subsequent fetch fails on its own.
 */
async function assertResolvedIpsAllowed(hostname: string): Promise<void> {
  // Skip literals — already checked synchronously.
  if (ipv4Octets(hostname) || hostname.includes(":")) return;

  let addresses: string[] | null = null;
  try {
    const dns = await import("node:dns/promises");
    const results = await dns.lookup(hostname, { all: true, verbatim: true });
    addresses = results.map((r) => r.address);
  } catch {
    // node:dns absent (Workers) or lookup failed — degrade gracefully.
    return;
  }
  for (const ip of addresses) {
    if (isPrivateIp(ip)) {
      throw new SsrfBlockedError("This host resolves to a private address.");
    }
  }
}

/**
 * Parse + fully validate a user-supplied URL. Throws SsrfBlockedError on any
 * violation. Returns the parsed URL on success.
 */
export async function assertUrlAllowed(raw: string | URL): Promise<URL> {
  let parsed: URL;
  try {
    parsed = typeof raw === "string" ? new URL(raw) : raw;
  } catch {
    throw new SsrfBlockedError("Invalid URL.");
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SsrfBlockedError("Only http(s) URLs can be loaded.");
  }
  if (parsed.username || parsed.password) {
    throw new SsrfBlockedError("URLs with embedded credentials are not allowed.");
  }
  if (!ALLOWED_PORTS.has(parsed.port)) {
    throw new SsrfBlockedError("This port is not allowed.");
  }
  assertHostnameAllowed(parsed.hostname);
  await assertResolvedIpsAllowed(parsed.hostname);
  return parsed;
}

export type SafeFetchResult = { response: Response; finalUrl: string };

/**
 * Fetch that validates the target and manually follows redirects, re-checking
 * every hop against assertUrlAllowed. Prevents an allowed URL from redirecting
 * into an internal address. Caller owns the returned (un-consumed) body.
 */
export async function safeFetch(rawUrl: string, init: RequestInit = {}): Promise<SafeFetchResult> {
  let currentUrl = (await assertUrlAllowed(rawUrl)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(currentUrl, { ...init, redirect: "manual" });

    const isRedirect = response.status >= 300 && response.status < 400;
    const location = response.headers.get("location");
    if (!isRedirect || !location) {
      return { response, finalUrl: currentUrl };
    }

    // Resolve relative Location against the current URL, then re-validate.
    let nextUrl: URL;
    try {
      nextUrl = new URL(location, currentUrl);
    } catch {
      throw new SsrfBlockedError("Redirect to an invalid URL.");
    }
    await assertUrlAllowed(nextUrl);
    // Free the redirect response body before following.
    try {
      await response.body?.cancel();
    } catch {
      /* ignore */
    }
    currentUrl = nextUrl.toString();
  }

  throw new SsrfBlockedError("Too many redirects.");
}
