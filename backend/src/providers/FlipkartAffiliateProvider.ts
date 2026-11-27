/**
 * FlipkartAffiliateProvider — Official Flipkart Affiliate Product Search API v1.0.
 *
 * Activated automatically when FLIPKART_AFFILIATE_ID & FLIPKART_AFFILIATE_TOKEN
 * are configured in .env.
 */

import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";
import { fetchWithTimeout, parseInrPrice } from "./providerUtils.js";

interface FlipkartProductEntry {
  productBaseInfoV1?: {
    title?: string;
    productBrand?: string;
    productUrl?: string;
    inStock?: boolean;
    imageUrls?: Record<string, string>;
    maximumRetailPrice?: { amount?: number; currency?: string };
    flipkartSellingPrice?: { amount?: number; currency?: string };
    flipkartSpecialPrice?: { amount?: number; currency?: string };
    discountPercentage?: number;
  };
  productShippingInfoV1?: {
    shippingCharges?: { amount?: number };
    estimatedDeliveryTime?: string;
    sellerName?: string;
    sellerAverageRating?: number;
  };
}

export class FlipkartAffiliateProvider implements IRetailerProvider {
  readonly retailerCode = "flipkart_live";
  readonly displayName = "Flipkart (Official Affiliate API)";
  readonly isSimulated = false as const;

  private readonly affiliateId: string;
  private readonly affiliateToken: string;
  private readonly timeoutMs: number;

  constructor(opts: { affiliateId: string; affiliateToken: string; timeoutMs?: number }) {
    this.affiliateId = opts.affiliateId;
    this.affiliateToken = opts.affiliateToken;
    this.timeoutMs = opts.timeoutMs ?? 10000;
  }

  async fetchListings(query: string, limit = 10): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();

    try {
      const params = new URLSearchParams({
        query,
        resultCount: String(Math.min(20, Math.max(1, limit))),
      });

      const response = await fetchWithTimeout(
        `https://affiliate-api.flipkart.net/affiliate/1.0/search.json?${params.toString()}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            "Fk-Affiliate-Id": this.affiliateId,
            "Fk-Affiliate-Token": this.affiliateToken,
          },
        },
        this.timeoutMs
      );

      if (!response.ok) {
        return {
          success: false,
          error: `Flipkart Affiliate API HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const payload = (await response.json()) as { products?: FlipkartProductEntry[] };
      const listings: ProviderListing[] = [];

      for (const entry of (payload.products ?? []).slice(0, limit)) {
        const base = entry.productBaseInfoV1;
        if (!base?.title || !base.productUrl) continue;

        const currentPrice = parseInrPrice(
          base.flipkartSpecialPrice?.amount ?? base.flipkartSellingPrice?.amount
        );
        const originalPrice = parseInrPrice(base.maximumRetailPrice?.amount);
        const imageUrls = base.imageUrls ?? {};
        const imageUrl =
          imageUrls["400x400"] ?? imageUrls["800x800"] ?? Object.values(imageUrls)[0];

        const shipping = entry.productShippingInfoV1;
        const deliveryInfo = shipping?.shippingCharges?.amount === 0
          ? `Free delivery${shipping.estimatedDeliveryTime ? ` (${shipping.estimatedDeliveryTime})` : ""}`
          : shipping?.estimatedDeliveryTime;

        listings.push({
          retailerCode: this.retailerCode,
          retailerName: "Flipkart",
          retailerDomain: "https://www.flipkart.com",
          title: base.title,
          brand: base.productBrand,
          url: base.productUrl,
          currentPrice,
          originalPrice,
          discountPercentage: base.discountPercentage ?? null,
          imageUrl,
          sellerName: shipping?.sellerName || "Flipkart Seller",
          sellerRating: shipping?.sellerAverageRating,
          availability: base.inStock === false ? "out_of_stock" : "in_stock",
          deliveryInfo,
          fetchedAt,
          isSimulated: false,
          dataSource: "affiliate_feed",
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
        errorCode: "FLIPKART_API_FAILED",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    return Boolean(this.affiliateId && this.affiliateToken);
  }
}
