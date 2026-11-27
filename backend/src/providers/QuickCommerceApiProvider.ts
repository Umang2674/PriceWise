/**
 * QuickCommerce API integration for a single configured platform and location.
 */

import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";
import { fetchWithTimeout, parseInrPrice, slugifyRetailerCode } from "./providerUtils.js";

interface QuickCommerceProduct {
  id?: string;
  name?: string;
  brand?: string;
  available?: boolean;
  images?: string[];
  mrp?: number | string;
  offer_price?: number | string;
  quantity?: string;
  deeplink?: string;
  platform?: { name?: string; sla?: string };
}

interface QuickCommerceResponse {
  status?: string;
  error?: string | { message?: string };
  data?: { products?: QuickCommerceProduct[] };
}

export class QuickCommerceApiProvider implements IRetailerProvider {
  readonly retailerCode: string;
  readonly displayName: string;
  readonly isSimulated = false as const;

  constructor(
    private readonly options: {
      apiKey: string;
      platform: string;
      latitude: number;
      longitude: number;
      pincode?: string;
      timeoutMs?: number;
    }
  ) {
    this.retailerCode = `quickcommerce_${slugifyRetailerCode(options.platform, "live")}`;
    this.displayName = `QuickCommerce API (${options.platform})`;
  }

  async fetchListings(query: string, limit = 15): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();
    const url = new URL("https://api.quickcommerceapi.com/v1/search");
    url.searchParams.set("q", query);
    url.searchParams.set("platform", this.options.platform);
    url.searchParams.set("lat", String(this.options.latitude));
    url.searchParams.set("lon", String(this.options.longitude));
    if (this.options.pincode) url.searchParams.set("pincode", this.options.pincode);

    try {
      const response = await fetchWithTimeout(
        url.toString(),
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "X-API-Key": this.options.apiKey,
          },
        },
        this.options.timeoutMs ?? 10000
      );
      if (!response.ok) {
        return {
          success: false,
          error: `QuickCommerce API HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const payload = (await response.json()) as QuickCommerceResponse;
      if (payload.status !== "success") {
        const error =
          typeof payload.error === "string" ? payload.error : payload.error?.message;
        return {
          success: false,
          error: error || "QuickCommerce API returned an unsuccessful response.",
          errorCode: "QUICKCOMMERCE_API_ERROR",
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const listings: ProviderListing[] = [];
      for (const item of (payload.data?.products ?? []).slice(0, limit)) {
        const title = item.name?.trim();
        const url = item.deeplink;
        if (!title || !url) continue;

        let parsedUrl: URL;
        try {
          parsedUrl = new URL(url);
        } catch {
          continue;
        }

        const currentPrice = parseInrPrice(item.offer_price ?? item.mrp);
        const originalPrice = parseInrPrice(item.mrp);
        const retailerName = item.platform?.name?.trim() || this.options.platform;
        const retailerDomain = parsedUrl.hostname.replace(/^www\./, "");

        listings.push({
          retailerCode: slugifyRetailerCode(retailerName, "live"),
          retailerName,
          retailerDomain,
          title: [title, item.quantity].filter(Boolean).join(" "),
          brand: item.brand,
          url,
          currentPrice,
          originalPrice,
          discountPercentage:
            currentPrice !== null && originalPrice !== null && originalPrice > currentPrice
              ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
              : null,
          imageUrl: item.images?.[0],
          availability:
            item.available === true
              ? "in_stock"
              : item.available === false
                ? "out_of_stock"
                : "unknown",
          deliveryInfo: item.platform?.sla,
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
        errorCode: "QUICKCOMMERCE_REQUEST_FAILED",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    return (
      Boolean(this.options.apiKey) &&
      Number.isFinite(this.options.latitude) &&
      Number.isFinite(this.options.longitude)
    );
  }
}
