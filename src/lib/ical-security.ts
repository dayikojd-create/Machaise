import dns from "node:dns/promises";
import net from "node:net";
import crypto from "node:crypto";
import ical from "node-ical";
import { IncomingCalendarEvent } from "./bookings";

const MAX_ICS_BYTES = 2 * 1024 * 1024; // 2 Mo max
const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 127) return true; // 127.0.0.0/8
    if (parts[0] === 10) return true; // 10.0.0.0/8
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16
    if (parts[0] === 169 && parts[1] === 254) return true; // 169.254.0.0/16
    if (parts[0] === 0) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === "::1" || norm === "::") return true;
    if (norm.startsWith("fc") || norm.startsWith("fd")) return true; // fc00::/7
    if (norm.startsWith("fe80")) return true; // fe80::/10
    if (norm.startsWith("::ffff:")) {
      return isPrivateIp(norm.slice(7));
    }
  }
  return false;
}

export async function assertSafeHttpsUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Lien de calendrier invalide.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Le lien de calendrier doit commencer par https://.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Adresse interne non autorisée.");
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error("Adresse IP privée non autorisée.");
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error("Impossible de joindre ce serveur.");
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error("Adresse réseau privée non autorisée.");
    }
  }
  return parsed;
}

export async function fetchIcsSafely(rawUrl: string): Promise<string> {
  let currentUrl = await assertSafeHttpsUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          Accept: "text/calendar, text/plain",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) throw new Error("Redirection invalide du calendrier.");
        const nextRaw = new URL(loc, currentUrl).toString();
        currentUrl = await assertSafeHttpsUrl(nextRaw);
        continue;
      }

      if (!res.ok) {
        throw new Error(
          `Impossible de lire le calendrier (erreur ${res.status}).`
        );
      }

      const contentLen = res.headers.get("content-length");
      if (contentLen && Number(contentLen) > MAX_ICS_BYTES) {
        throw new Error("Le fichier calendrier dépasse la taille maximale.");
      }

      const buf = await res.arrayBuffer();
      if (buf.byteLength > MAX_ICS_BYTES) {
        throw new Error("Le fichier calendrier dépasse la taille maximale.");
      }

      return new TextDecoder("utf-8").decode(buf);
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Trop de redirections lors de la lecture du calendrier.");
}

export function parseIcsToMinimalEvents(
  icsText: string,
  now: Date = new Date()
): IncomingCalendarEvent[] {
  const parsed = ical.sync.parseICS(icsText);
  const windowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const results: IncomingCalendarEvent[] = [];

  for (const key of Object.keys(parsed)) {
    const item = parsed[key];
    if (!item || item.type !== "VEVENT") continue;

    const uid = String(item.uid || key);
    const title = String(item.summary || "Rendez-vous").trim();
    const status =
      String(item.status || "").toUpperCase() === "CANCELLED"
        ? ("cancelled" as const)
        : ("confirmed" as const);

    if (item.rrule && status !== "cancelled") {
      const durationMs =
        item.end && item.start
          ? new Date(item.end).getTime() - new Date(item.start).getTime()
          : 60 * 60 * 1000;
      const dates = item.rrule.between(windowStart, windowEnd, true);
      for (const occStart of dates) {
        const occEnd = new Date(occStart.getTime() + durationMs);
        results.push({
          externalUid: `${uid}__${occStart.toISOString()}`,
          title,
          startsAt: occStart.toISOString(),
          endsAt: occEnd.toISOString(),
          calendarStatus: "confirmed",
        });
      }
    } else if (item.start) {
      const start = new Date(item.start);
      const end = item.end
        ? new Date(item.end)
        : new Date(start.getTime() + 60 * 60 * 1000);
      results.push({
        externalUid: uid,
        title,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        calendarStatus: status,
      });
    }
  }

  return results.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.ICAL_ENCRYPTION_KEY || "ma-chaise-local-dev-secret-key-32b";
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const [ivHex, tagHex, encHex] = payload.split(":");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const dec = Buffer.concat([
    decipher.update(Buffer.from(encHex, "hex")),
    decipher.final(),
  ]);
  return dec.toString("utf8");
}

export function maskIcalUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return `${u.protocol}//${u.hostname}/••••••.ics`;
  } catch {
    return "https://••••••.ics";
  }
}

// Coffre serveur chiffré en mémoire (aucun lien en clair envoyé au navigateur)
const serverIcalVault = new Map<
  string,
  { encryptedUrl: string; maskedUrl: string; lastUpdatedAt: string }
>();

export function saveEncryptedIcalForSalon(salonId: string, rawUrl: string) {
  const encryptedUrl = encryptSecret(rawUrl);
  const maskedUrl = maskIcalUrl(rawUrl);
  const lastUpdatedAt = new Date().toISOString();
  serverIcalVault.set(salonId, { encryptedUrl, maskedUrl, lastUpdatedAt });
  return { maskedUrl, lastUpdatedAt };
}

export function getEncryptedIcalForSalon(salonId: string) {
  return serverIcalVault.get(salonId) ?? null;
}

export function removeEncryptedIcalForSalon(salonId: string) {
  serverIcalVault.delete(salonId);
}
