/**
 * SerpApiShoppingProvider — Multi-platform live shopping search via SerpAPI Google Shopping.
 *
 * Activated automatically when SERPAPI_API_KEY is set in .env.
 * Fetches live prices, product images, ratings, and direct store links across
 * multiple Indian & global e-commerce platforms (Amazon.in, Flipkart, Nike, Myntra,
 * Croma, Reliance Digital, Ajio, Tata CLiQ, etc.) for ANY user search query.
 */

import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";
import {
  fetchWithTimeout,
  parseInrPrice,
  parseProductRating,
  parseRatingCount,
  slugifyRetailerCode,
} from "./providerUtils.js";

interface SerpShoppingResult {
  title?: string;
  link?: string;
  product_link?: string;
  source?: string;
  price?: string;
  extracted_price?: number;
  old_price?: string;
  extracted_old_price?: number;
  thumbnail?: string;
  delivery?: string;
  rating?: number | string;
  reviews?: number | string;
}

export class SerpApiShoppingProvider implements IRetailerProvider {
  readonly retailerCode = "serpapi_shopping";
  readonly displayName = "Google Shopping Live (SerpAPI)";
  readonly isSimulated = false as const;

  private readonly apiKey: string;
  private readonly country: string;
  private readonly timeoutMs: number;

  constructor(opts: { apiKey: string; country?: string; timeoutMs?: number }) {
    this.apiKey = opts.apiKey;
    this.country = opts.country ?? "in";
    this.timeoutMs = opts.timeoutMs ?? 10000;
  }

  async fetchListings(query: string, limit = 15): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();

    try {
      const params = new URLSearchParams({
        engine: "google_shopping",
        q: query,
        gl: this.country,
        hl: "en",
        num: String(Math.min(40, Math.max(5, limit))),
        api_key: this.apiKey,
      });

      const response = await fetchWithTimeout(
        `https://serpapi.com/search.json?${params.toString()}`,
        { method: "GET", headers: { Accept: "application/json" } },
        this.timeoutMs
      );

      if (!response.ok) {
        return {
          success: false,
          error: `SerpAPI HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const payload = (await response.json()) as {
        error?: string;
        shopping_results?: SerpShoppingResult[];
      };

      if (payload.error) {
        return {
          success: false,
          error: payload.error,
          errorCode: "SERPAPI_ERROR",
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const results = (payload.shopping_results ?? []).slice(0, limit);
      const listings: ProviderListing[] = [];

      for (const item of results) {
        const title = item.title?.trim();
        const url = item.link || item.product_link;
        if (!title || !url) continue;

        const currentPrice =
          typeof item.extracted_price === "number"
            ? Math.round(item.extracted_price)
            : parseInrPrice(item.price);
        const originalPrice =
          typeof item.extracted_old_price === "number"
            ? Math.round(item.extracted_old_price)
            : parseInrPrice(item.old_price);

        const discountPercentage =
          currentPrice !== null && originalPrice && originalPrice > currentPrice
            ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
            : null;

        const platformName = item.source?.trim() || "Online Store";
        const retailerCode = slugifyRetailerCode(platformName, "live");

        listings.push({
          retailerCode,
          retailerName: platformName,
          title,
          url,
          currentPrice,
          originalPrice,
          discountPercentage,
          imageUrl: item.thumbnail,
          sellerName: platformName,
          productRating: parseProductRating(item.rating),
          productRatingCount: parseRatingCount(item.reviews),
          ratingSource: item.rating !== undefined ? "Google Shopping" : undefined,
          availability: currentPrice !== null ? "in_stock" : "unknown",
          deliveryInfo: item.delivery || undefined,
          fetchedAt,
          isSimulated: false,
          dataSource: "aggregator_api",
        });
      }

      return {
        success: true,
        listings,
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
        errorCode: "SERPAPI_REQUEST_FAILED",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    return Boolean(this.apiKey);
  }
}
