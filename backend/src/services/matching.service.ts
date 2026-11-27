import { env } from "../config/env.js";

export type MatchDecisionName = "auto" | "review" | "reject";

export interface MatchSignals {
  tfidfScore: number;
  embeddingScore: number;
  attributeScore: number;
  matchedAttrs: string[];
  mismatchedAttrs: string[];
}

export interface MatchDecision {
  listingId?: string;
  confidence: number;
  decision: MatchDecisionName;
  signals: MatchSignals;
  source: "ai-service" | "local-fallback";
  embeddingBackend?: string;
}

export interface VariantMatchContext {
  id?: string;
  name: string;
  brand?: string;
  skuName?: string;
  modelNumber?: string;
  attributes?: {
    ram?: string;
    storage?: string;
    color?: string;
  };
}

export interface ListingMatchInput {
  id?: string;
  title: string;
}

const BRANDS = [
  "samsung",
  "apple",
  "google",
  "oneplus",
  "xiaomi",
  "sony",
  "lg",
  "dell",
  "lenovo",
  "asus",
  "hp",
  "acer",
  "msi",
  "nike",
  "adidas",
];

function threshold(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return value <= 1 ? value * 100 : value;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/(\d+)\s*(gb|tb|mb)/g, "$1$2")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function capacityTokens(text: string): { ram: string | null; storage: string | null } {
  const lowered = text.toLowerCase();
  const pattern = /(\d+)\s*(gb|tb)/gi;
  let ram: string | null = null;
  let storage: string | null = null;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(lowered)) !== null) {
    const token = `${match[1]}${match[2].toLowerCase()}`;
    const trailing = lowered.slice(match.index + match[0].length, match.index + match[0].length + 8);
    if (/^\s*ram\b/.test(trailing)) {
      if (match[2].toLowerCase() === "gb") ram = token;
      continue;
    }
    storage = token;
  }
  return { ram, storage };
}

function compactCapacity(value?: string | null): string | null {
  if (!value) return null;
  const match = value.toLowerCase().match(/(\d+)\s*(gb|tb)/);
  return match ? `${match[1]}${match[2]}` : null;
}

function extractBrand(text: string, hint?: string): string | null {
  const normalized = normalizeText(`${hint ?? ""} ${text}`);
  return BRANDS.find((brand) => normalized.includes(brand)) ?? null;
}

function tokenOverlap(left: string, right: string): number {
  const a = new Set(normalizeText(left).split(" ").filter((token) => token.length > 1));
  const b = new Set(normalizeText(right).split(" ").filter((token) => token.length > 1));
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  return shared / new Set([...a, ...b]).size;
}

export function matchListingLocal(
  variant: VariantMatchContext,
  listing: ListingMatchInput
): MatchDecision {
  const canonical = [variant.brand, variant.name, variant.skuName, variant.modelNumber]
    .filter(Boolean)
    .join(" ");
  const listingCaps = capacityTokens(listing.title);
  const canonicalCaps = capacityTokens(canonical);
  const ram = compactCapacity(variant.attributes?.ram) ?? canonicalCaps.ram;
  const storage = compactCapacity(variant.attributes?.storage) ?? canonicalCaps.storage;
  const listingBrand = extractBrand(listing.title);
  const canonicalBrand = extractBrand(canonical, variant.brand);

  const matched: string[] = [];
  const mismatched: string[] = [];
  let hardConflict = false;
  let score = 0;
  let weight = 0;

  const compare = (field: string, left: string | null, right: string | null, fieldWeight: number) => {
    if (!left || !right) return;
    weight += fieldWeight;
    if (left === right) {
      score += fieldWeight;
      matched.push(field);
    } else {
      mismatched.push(field);
      if (field === "brand" || field === "storage" || field === "ram") hardConflict = true;
    }
  };

  compare("brand", canonicalBrand, listingBrand, 0.35);
  compare("storage", storage, listingCaps.storage, 0.35);
  compare("ram", ram, listingCaps.ram, 0.2);

  const attributeScore = weight === 0 ? 0.45 : score / weight;
  const lexical = tokenOverlap(canonical, listing.title);
  const semantic = lexical;

  let confidence: number;
  let decision: MatchDecisionName;
  if (hardConflict) {
    confidence = Math.min(24, Math.round(lexical * 40));
    decision = "reject";
  } else {
    // Weight attributes more heavily when we have resolved values (brand + storage).
    // Without attributes, fall back to purely lexical.
    const attrWeight = weight > 0 ? 0.65 : 0.0;
    const lexWeight = 1 - attrWeight;
    confidence = Math.round((attrWeight * attributeScore + lexWeight * lexical) * 100);
    const auto = threshold("MATCH_AUTO_APPROVE_THRESHOLD", 88);
    const review = threshold("MATCH_REVIEW_THRESHOLD", 65);
    if (confidence >= auto) decision = "auto";
    else if (confidence >= review) decision = "review";
    else decision = "reject";
  }

  return {
    listingId: listing.id,
    confidence,
    decision,
    source: "local-fallback",
    embeddingBackend: "token-overlap",
    signals: {
      tfidfScore: Number(lexical.toFixed(4)),
      embeddingScore: Number(semantic.toFixed(4)),
      attributeScore: Number(attributeScore.toFixed(4)),
      matchedAttrs: matched,
      mismatchedAttrs: mismatched,
    },
  };
}

export async function matchListings(
  variant: VariantMatchContext,
  listings: ListingMatchInput[]
): Promise<MatchDecision[]> {
  if (listings.length === 0) return [];
  if (env.NODE_ENV !== "test") {
    try {
      const remote = await matchWithAiService(variant, listings);
      if (remote.length === listings.length) return remote;
    } catch (err) {
      console.warn(
        "[matching] AI service unavailable, using local matcher:",
        err instanceof Error ? err.message : err
      );
    }
  }
  return listings.map((listing) => matchListingLocal(variant, listing));
}

async function matchWithAiService(
  variant: VariantMatchContext,
  listings: ListingMatchInput[]
): Promise<MatchDecision[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(`${env.AI_SERVICE_URL}/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        variant,
        listings: listings.map((listing) => ({ id: listing.id ?? listing.title, title: listing.title })),
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`AI match failed with status ${response.status}`);
    }
    const body = (await response.json()) as {
      data?: { matches?: Array<Omit<MatchDecision, "source"> & { listingId?: string }> };
    };
    const matches = body.data?.matches ?? [];
    return matches.map((match) => ({
      listingId: match.listingId,
      confidence: match.confidence,
      decision: match.decision,
      signals: match.signals,
      embeddingBackend: match.embeddingBackend,
      source: "ai-service" as const,
    }));
  } finally {
    clearTimeout(timer);
  }
}
