"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeIpcUrl = sanitizeIpcUrl;
const ALLOWED_PROTOCOLS = new Set(["https:", "data:"]);
const PRIVATE_HOSTNAMES = new Set([
    "localhost",
    "ip6-localhost",
    "ip6-loopback",
    "broadcasthost",
]);
/**
 * Returns true for IPv4 addresses inside private, loopback, link-local, or
 * other reserved ranges. Conservative — bias toward false positives.
 */
function isPrivateIPv4(ip) {
    const parts = ip.split(".");
    if (parts.length !== 4)
        return false;
    const nums = parts.map((p) => Number(p));
    if (nums.some((n) => Number.isNaN(n) || n < 0 || n > 255))
        return false;
    const [a, b] = nums;
    if (a === 10)
        return true; // 10.0.0.0/8
    if (a === 127)
        return true; // 127.0.0.0/8 loopback
    if (a === 0)
        return true; // 0.0.0.0/8
    if (a === 169 && b === 254)
        return true; // 169.254.0.0/16 link-local
    if (a === 172 && b >= 16 && b <= 31)
        return true; // 172.16.0.0/12
    if (a === 192 && b === 168)
        return true; // 192.168.0.0/16
    if (a === 192 && b === 0)
        return true; // 192.0.0.0/24 + 192.0.2.0/24
    if (a === 198 && (b === 18 || b === 19))
        return true; // benchmarking
    if (a === 100 && b >= 64 && b <= 127)
        return true; // 100.64.0.0/10 CGNAT
    if (a >= 224)
        return true; // multicast + reserved
    return false;
}
/**
 * Returns true for IPv6 addresses inside loopback, link-local, unique-local,
 * or IPv4-mapped private ranges.
 */
function isPrivateIPv6(rawIp) {
    const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "");
    if (ip === "::" || ip === "::1")
        return true;
    if (ip.startsWith("fe80:") || ip.startsWith("fe80::"))
        return true; // link-local
    if (ip.startsWith("fc") || ip.startsWith("fd"))
        return true; // ULA fc00::/7
    if (ip.startsWith("ff"))
        return true; // multicast
    // IPv4-mapped (::ffff:a.b.c.d) — extract embedded IPv4 and recheck
    const mapped = /^::ffff:([0-9.]+)$/.exec(ip);
    if (mapped)
        return isPrivateIPv4(mapped[1]);
    return false;
}
function isLikelyIp(host) {
    return /^[0-9.]+$/.test(host) || host.includes(":");
}
/** Returns a normalized URL string if safe, otherwise null. */
function sanitizeIpcUrl(input) {
    if (typeof input !== "string")
        return null;
    const url = input.trim();
    if (!url)
        return null;
    if (url.startsWith("data:")) {
        if (/^data:(image\/(png|jpe?g|webp|gif|svg\+xml))[;,]/i.test(url))
            return url;
        return null;
    }
    try {
        const parsed = new URL(url);
        if (!ALLOWED_PROTOCOLS.has(parsed.protocol))
            return null;
        const host = parsed.hostname.toLowerCase();
        if (!host)
            return null;
        if (PRIVATE_HOSTNAMES.has(host))
            return null;
        if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost"))
            return null;
        if (isLikelyIp(host)) {
            if (host.includes(":")) {
                if (isPrivateIPv6(host))
                    return null;
            }
            else if (isPrivateIPv4(host)) {
                return null;
            }
        }
        return parsed.toString();
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=urlSanitizer.js.map