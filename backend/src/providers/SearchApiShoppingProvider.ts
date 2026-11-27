/**
 * SearchApi.io Google Shopping integration.
 *
 * Uses a bearer token so the API key is not added to URLs or request logs.
 */

import type {
  IRetailerProvider,
  ProviderListing,
  ProviderResult,
  ProviderSearchOptions,
} from "./IRetailerProvider.js";
import {
  fetchWithTimeout,
  parseInrPrice,
  parseProductRating,
  parseRatingCount,
  slugifyRetailerCode,
} from "./providerUtils.js";

interface SearchApiShoppingResult {
  title?: string;
  seller?: string;
  source?: string;
  domain?: string;
  link?: string;
  product_link?: string;
  price?: string;
  extracted_price?: number;
  original_price?: string;
  extracted_original_price?: number;
  old_price?: string;
  extracted_old_price?: number;
  thumbnail?: string;
  image?: string;
  delivery?: string;
  rating?: number | string;
  reviews?: number | string;
  product_token?: string;
}

interface SearchApiResponse {
  error?: string | { message?: string };
  shopping_results?: SearchApiShoppingResult[];
}

interface SearchApiProductResponse {
  error?: string | { message?: string };
  product?: {
    review_results?: {
      reviews?: Array<{
        text?: string;
        rating?: number | string;
        source?: string;
        date?: string;
      }>;
    };
  };
}

const MAX_REVIEW_SAMPLES = 20;

export class SearchApiShoppingProvider implements IRetailerProvider {
  readonly retailerCode = "searchapi_shopping";
  readonly displayName = "Google Shopping Live (SearchApi.io)";
  readonly isSimulated = false as const;

  constructor(
    private readonly options: {
      apiKey: string;
      country?: string;
      language?: string;
      timeoutMs?: number;
    }
  ) {}

  async fetchListings(
    query: string,
    limit = 15,
    searchOptions?: ProviderSearchOptions
  ): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();
    const url = new URL("https://www.searchapi.io/api/v1/search");
    url.searchParams.set("engine", "google_shopping");
    url.searchParams.set("q", query);
    url.searchParams.set("gl", this.options.country ?? "in");
    url.searchParams.set("hl", this.options.language ?? "en");
    url.searchParams.set("page", "1");

    try {
      const response = await fetchWithTimeout(
        url.toString(),
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${this.options.apiKey}`,
          },
        },
        this.options.timeoutMs ?? 10000
      );
      if (!response.ok) {
        return {
          success: false,
          error: `SearchApi.io HTTP ${response.status}`,
          errorCode: `HTTP_${response.status}`,
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const payload = (await response.json()) as SearchApiResponse;
      if (payload.error) {
        const error =
          typeof payload.error === "string" ? payload.error : payload.error.message;
        return {
          success: false,
          error: error || "SearchApi.io returned an API error.",
          errorCode: "SEARCHAPI_ERROR",
          listings: [],
          query,
          fetchedAt,
          durationMs: Date.now() - start,
        };
      }

      const listings: ProviderListing[] = [];
      const shoppingResults = payload.shopping_results ?? [];
      const reviewProductToken = shoppingResults.find(
        (item) => item.product_token && item.title && (item.link || item.product_link)
      )?.product_token;
      let reviewTarget: ProviderListing | undefined;

      for (const item of shoppingResults.slice(0, limit)) {
        const title = item.title?.trim();
        const url = item.link || item.product_link;
        if (!title || !url) continue;

        let parsedUrl: URL;
        try {
          parsedUrl = new URL(url);
        } catch {
          continue;
        }

        const currentPrice =
          typeof item.extracted_price === "number"
            ? parseInrPrice(item.extracted_price)
            : parseInrPrice(item.price);
        const originalPrice =
          typeof item.extracted_original_price === "number"
            ? parseInrPrice(item.extracted_original_price)
            : typeof item.extracted_old_price === "number"
              ? parseInrPrice(item.extracted_old_price)
              : parseInrPrice(item.original_price || item.old_price);
        const retailerName = item.seller?.trim() || item.source?.trim() || "Online Store";
        const retailerDomain =
          item.domain?.trim() || parsedUrl.hostname.replace(/^www\./, "");

        const listing: ProviderListing = {
          retailerCode: slugifyRetailerCode(retailerDomain, "live"),
          retailerName,
          retailerDomain,
          title,
          url,
          currentPrice,
          originalPrice,
          discountPercentage:
            currentPrice !== null && originalPrice !== null && originalPrice > currentPrice
              ? Math.round(((originalPrice - currentPrice) / originalPrice) * 100)
              : null,
          imageUrl: item.thumbnail || item.image,
          productRating: parseProductRating(item.rating),
          productRatingCount: parseRatingCount(item.reviews),
          ratingSource: item.rating !== undefined ? "Google Shopping" : undefined,
          availability: "unknown",
          deliveryInfo: item.delivery,
          fetchedAt,
          isSimulated: false,
          dataSource: "aggregator_api",
        };
        listings.push(listing);
        if (!reviewTarget && item.product_token === reviewProductToken) {
          reviewTarget = listing;
        }
      }

      let reviewResult: Awaited<ReturnType<SearchApiShoppingProvider["fetchReviewSamples"]>> = {
        reviews: [],
      };
      if (reviewProductToken && searchOptions?.includeReviews) {
        reviewResult = await this.fetchReviewSamples(reviewProductToken);
      }
      if (reviewTarget && reviewResult.reviews.length > 0) {
        reviewTarget.reviewSamples = reviewResult.reviews;
      }

      return {
        success: true,
        listings,
        query,
        fetchedAt,
        durationMs: Date.now() - start,
        reviewSampleCount: reviewResult.reviews.length,
        reviewFetchError: reviewResult.error,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
        errorCode: "SEARCHAPI_REQUEST_FAILED",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    return Boolean(this.options.apiKey);
  }

  private async fetchReviewSamples(
    productToken: string
  ): Promise<{
    reviews: NonNullable<ProviderListing["reviewSamples"]>;
    error?: string;
  }> {
    const url = new URL("https://www.searchapi.io/api/v1/search");
    url.searchParams.set("engine", "google_product");
    url.searchParams.set("product_token", productToken);
    url.searchParams.set("gl", this.options.country ?? "in");
    url.searchParams.set("hl", this.options.language ?? "en");

    try {
      const response = await fetchWithTimeout(
        url.toString(),
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${this.options.apiKey}`,
          },
        },
        this.options.timeoutMs ?? 10000
      );
      if (!response.ok) {
        return {
          reviews: [],
          error: `Google Product review lookup HTTP ${response.status}`,
        };
      }

      const payload = (await response.json()) as SearchApiProductResponse;
      if (payload.error) {
        const error =
          typeof payload.error === "string" ? payload.error : payload.error.message;
        return { reviews: [], error: error || "Google Product returned an API error." };
      }

      const reviews = (payload.product?.review_results?.reviews ?? [])
        .slice(0, MAX_REVIEW_SAMPLES)
        .flatMap((review) => {
          const text = review.text?.trim();
          const rating = parseProductRating(review.rating);
          if (!text || text.length > 3000 || !rating || rating < 1) return [];
          const reviewedAt =
            review.date && Number.isFinite(Date.parse(review.date))
              ? new Date(review.date).toISOString()
              : undefined;
          return [
            {
              text,
              rating,
              source: review.source?.trim().slice(0, 80) || "Google Shopping",
              reviewedAt,
            },
          ];
        });
      return { reviews };
    } catch (err) {
      return {
        reviews: [],
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
