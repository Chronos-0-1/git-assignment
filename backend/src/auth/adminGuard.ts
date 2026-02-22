import { API_ERROR_CODE, ApiError } from "@/lib/api-error";
import { getClientIp } from "@/lib/requestContext";

function parseAllowlist() {
  const raw = process.env.ADMIN_IP_ALLOWLIST?.trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function normalizeIp(value: string) {
  let ip = value.trim();
  if (!ip) return "";

  if (ip.startsWith("::ffff:")) {
    ip = ip.slice("::ffff:".length);
  }

  if (ip.startsWith("[") && ip.includes("]")) {
    ip = ip.slice(1, ip.indexOf("]"));
  }

  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) {
    ip = ip.split(":")[0] ?? ip;
  }

  return ip;
}

function isIpv4(ip: string) {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d+$/.test(part)) return false;
    const value = Number(part);
    return value >= 0 && value <= 255;
  });
}

function ipv4ToInt(ip: string) {
  const parts = ip.split(".").map((part) => Number(part));
  return (
    (parts[0]! << 24) |
    (parts[1]! << 16) |
    (parts[2]! << 8) |
    parts[3]!
  ) >>> 0;
}

function matchesCidr(ip: string, cidr: string) {
  if (!isIpv4(ip)) return false;
  const [baseIpRaw, prefixRaw] = cidr.split("/");
  if (!baseIpRaw || !prefixRaw) return false;
  if (!isIpv4(baseIpRaw)) return false;

  const prefix = Number(prefixRaw);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;

  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(baseIpRaw);
  const mask = prefix === 0 ? 0 : ((0xffffffff << (32 - prefix)) >>> 0);

  return (ipInt & mask) === (baseInt & mask);
}

function matchesAllowlistRule(ip: string, rule: string) {
  if (rule.includes("/")) {
    return matchesCidr(ip, rule);
  }
  return ip === normalizeIp(rule);
}

export function assertAdminIpAllowed(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith("/api/admin/")) {
    return;
  }

  const allowlist = parseAllowlist();
  if (allowlist.length === 0) {
    return;
  }

  const clientIp = normalizeIp(getClientIp(request));
  if (!clientIp) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Admin access is restricted by IP.");
  }

  const allowed = allowlist.some((rule) => matchesAllowlistRule(clientIp, rule));
  if (!allowed) {
    throw new ApiError(API_ERROR_CODE.FORBIDDEN, "Admin access is restricted by IP.");
  }
}
