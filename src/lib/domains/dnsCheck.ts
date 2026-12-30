import { Resolver } from "node:dns/promises";
import { isIP } from "node:net";

/** Public addresses of our server, from SERVER_PUBLIC_IP ("203.0.113.10" or "203.0.113.10, 2001:db8::1"). */
export function serverIps(): string[] {
  return (process.env.SERVER_PUBLIC_IP || "")
    .split(",")
    .map((ip) => ip.trim().toLowerCase())
    .filter((ip) => isIP(ip) > 0);
}

/** client.com ↔ www.client.com; other subdomains have no twin. */
export function wwwTwin(hostname: string): string {
  if (hostname.startsWith("www.")) return hostname.slice(4);
  const labels = hostname.split(".");
  // client.com, client.co.in: a short second-level part before a two-letter country
  const isRoot =
    labels.length === 2 ||
    (labels.length === 3 && labels[2].length === 2 && /^(co|com|net|org|gov|edu|ac|ind|firm|gen)$/.test(labels[1]));
  return isRoot ? `www.${hostname}` : "";
}

type Lookup = (host: string, type: "A" | "AAAA") => Promise<string[]>;

const NO_RECORD = new Set(["ENODATA", "ENOTFOUND", "NOTFOUND"]);

async function publicLookup(host: string, type: "A" | "AAAA"): Promise<string[]> {
  const ask = async (servers?: string[]) => {
    const resolver = new Resolver({ timeout: 3000, tries: 2 });
    if (servers) resolver.setServers(servers);
    return type === "A" ? resolver.resolve4(host) : resolver.resolve6(host);
  };
  try {
    // public resolvers first: the server's own may still remember the old address
    return await ask(["1.1.1.1", "8.8.8.8"]);
  } catch (err) {
    if (NO_RECORD.has((err as { code?: string }).code || "")) return [];
    try {
      return await ask();
    } catch (err2) {
      if (NO_RECORD.has((err2 as { code?: string }).code || "")) return [];
      throw err2;
    }
  }
}

const compactIpv6 = (ip: string) => {
  try {
    return new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  } catch {
    return ip.toLowerCase();
  }
};

export interface DnsCheck {
  ok: boolean;
  message: string;
}

/**
 * Whether every address of the domain is our server. One stray address is
 * enough for Let's Encrypt to ask the wrong server and refuse the certificate.
 */
export async function checkDomainDns(
  hostname: string,
  ips: string[] = serverIps(),
  lookup: Lookup = publicLookup,
): Promise<DnsCheck> {
  let v4: string[];
  let v6: string[];
  try {
    [v4, v6] = await Promise.all([lookup(hostname, "A"), lookup(hostname, "AAAA")]);
  } catch {
    return { ok: false, message: "The DNS records could not be read just now. Please check again in a few minutes." };
  }
  const own4 = ips.filter((ip) => isIP(ip) === 4);
  const own6 = ips.filter((ip) => isIP(ip) === 6).map(compactIpv6);
  if (!v4.length && !v6.length) {
    return { ok: false, message: `${hostname} has no A record yet. Add one that points to ${own4[0] || ips[0]}.` };
  }
  const wrong4 = v4.filter((ip) => !own4.includes(ip));
  if (wrong4.length) {
    return {
      ok: false,
      message: `${hostname} points to ${wrong4.join(", ")} instead of ${own4[0] || ips[0]}. Change or remove that A record. On Cloudflare, also switch the orange cloud (proxy) off.`,
    };
  }
  const wrong6 = v6.filter((ip) => !own6.includes(compactIpv6(ip)));
  if (wrong6.length) {
    return { ok: false, message: `${hostname} has an AAAA record (${wrong6.join(", ")}) that is not our server. Remove that AAAA record.` };
  }
  return { ok: true, message: "" };
}
