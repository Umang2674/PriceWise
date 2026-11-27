/**
 * RapidApiProductProvider — Multi-platform live search via RapidAPI Real-Time Product Search.
 *
 * Activated automatically when RAPIDAPI_KEY is configured in .env.
 */

import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";
import {
  fetchWithTimeout,
  parseInrPrice,
  parseProductRating,
  parseRatingCount,
  slugifyRetailerCode,
} from "./providerUtils.js";

interface RapidApiOffer {
  store_name?: string;
  store_domain?: string;
  price?: string;
  original_price?: string;
  offer_page_url?: string;
  shipping?: string;
  on_sale?: boolean;
}

interface RapidApiProduct {
  product_title?: string;
  product_photos?: string[];
  product_rating?: number | string;
  product_num_reviews?: number | string;
  product_page_url?: string;
  offer?: RapidApiOffer;
}

export class RapidApiProductProvider implements IRetailerProvider {
  readonly retailerCode = "rapidapi_shopping";
  readonly displayName = "RapidAPI Product Search";
  readonly isSimulated = false as const;

  private readonly apiKey: string;
  private readonly host: string;
  private readonly country: string;
  private readonly timeoutMs: number;

  constructor(opts: {
    apiKey: string;
    host?: string;
    country?: string;
    timeoutMs?: number;
  }) {
    this.apiKey = opts.apiKey;
    this.host = opts.host ?? "real-time-product-search.p.rapidapi.com";
    this.country = opts.country ?? "in";
    this.timeoutMs = opts.timeoutMs ?? 10000;
  }

  async fetchListings(query: string, limit = 12): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();

    try {
      const params = new URLSearchParams({
        q: query,
        country: this.country,
        language: "en",
        limit: String(Math.min(30, Math.max(5, limit))),
      });

      const response = await fetchWithTimeout(
        `https://${this.host}/search?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "x-rapidapi-key": this.apiKey,
            "x-rapidapi-host": this.host,
          },
        },
        this.timeoutMs
      );

      if (!response.ok) {
        return {
          success: false,
          error: `RapidAPI HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const payload = (await response.json()) as {
        data?: RapidApiProduct[] | { products?: RapidApiProduct[] };
      };
      const products = Array.isArray(payload.data)
        ? payload.data
        : payload.data?.products ?? [];

      const listings: ProviderListing[] = [];
      for (const item of products.slice(0, limit)) {
        const title = item.product_title?.trim();
        const url = item.offer?.offer_page_url || item.product_page_url;
        if (!title || !url) continue;

        const currentPrice = parseInrPrice(item.offer?.price);
        const originalPrice = parseInrPrice(item.offer?.original_price);
        const discountPercentage =
          currentPrice !== null && originalPrice && originalPrice > currentPrice
            ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
            : null;

        const storeName = item.offer?.store_name?.trim() || "Partner Store";
        listings.push({
          retailerCode: slugifyRetailerCode(storeName, "live"),
          retailerName: storeName,
          retailerDomain: item.offer?.store_domain,
          title,
          url,
          currentPrice,
          originalPrice,
          discountPercentage,
          imageUrl: item.product_photos?.[0],
          sellerName: storeName,
          productRating: parseProductRating(item.product_rating),
          productRatingCount: parseRatingCount(item.product_num_reviews),
          ratingSource:
            item.product_rating !== undefined ? "RapidAPI Product Search" : undefined,
          availability: currentPrice !== null ? "in_stock" : "unknown",
          deliveryInfo: item.offer?.shipping,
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
        errorCode: "RAPIDAPI_REQUEST_FAILED",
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
