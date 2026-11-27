/**
 * Shared helpers for live retailer API providers.
 */

export function parseInrPrice(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

export function parseProductRating(raw: unknown): number | undefined {
  const rating =
    typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw.trim()) : NaN;
  return Number.isFinite(rating) && rating >= 0 && rating <= 5 ? rating : undefined;
}

export function parseRatingCount(raw: unknown): number | undefined {
  const count =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number(raw.replace(/,/g, "").trim())
        : NaN;
  return Number.isSafeInteger(count) && count >= 0 ? count : undefined;
}

export function slugifyRetailerCode(sourceName: string, suffix = "live"): string {
  const base = sourceName
    .toLowerCase()
    .replace(/\.com|\.in|\.co\.in/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const clean = base || "retailer";
  return clean.endsWith(`_${suffix}`) ? clean : `${clean}_${suffix}`;
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
