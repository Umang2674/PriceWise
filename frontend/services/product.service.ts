import {
  ProductComparisonData,
  ProductDetailsData,
  ProductSuggestion,
  SearchProductsResponse,
} from "@/types";
import { apiRequest } from "./api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export interface SearchProductsQuery {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: "relevance" | "price_asc" | "price_desc" | "newest";
  page?: number;
  limit?: number;
}

export interface ProvidersStatusData {
  hasLiveProviders: boolean;
  liveProviders: Array<{ retailerCode: string; displayName: string }>;
  simulatedProviders: Array<{ retailerCode: string; displayName: string }>;
}

export interface LiveSearchResponseData {
  query: string;
  liveConfigured: boolean;
  providersQueried: Array<{
    retailerCode: string;
    displayName: string;
    success: boolean;
    count: number;
    reviewSampleCount: number;
    error?: string;
    reviewFetchError?: string;
    isSimulated: boolean;
  }>;
  discoveredProducts: number;
  offersSaved: number;
  reviewsImported: number;
  productSlugs: string[];
  message: string;
}

export const productService = {
  async search(query: SearchProductsQuery): Promise<SearchProductsResponse> {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (query.category) params.set("category", query.category);
    if (query.brand) params.set("brand", query.brand);
    if (query.minPrice) params.set("minPrice", query.minPrice);
    if (query.maxPrice) params.set("maxPrice", query.maxPrice);
    if (query.sort) params.set("sort", query.sort);
    if (query.page) params.set("page", String(query.page));
    if (query.limit) params.set("limit", String(query.limit));

    const response = await fetch(`${API_BASE_URL}/products/search?${params.toString()}`, {
      credentials: "include",
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch products (${response.status})`);
    }
    return (await response.json()) as SearchProductsResponse;
  },

  async suggestions(q: string): Promise<ProductSuggestion[]> {
    const res = await apiRequest<{ suggestions: ProductSuggestion[] }>(
      `/products/suggestions?q=${encodeURIComponent(q)}&limit=6`
    );
    return res.data.suggestions;
  },

  async recentSearches(): Promise<Array<{ query: string; createdAt: string; resultCount: number }>> {
    const res = await apiRequest<{
      searches: Array<{ query: string; createdAt: string; resultCount: number }>;
    }>("/products/recent-searches");
    return res.data.searches;
  },

  async getById(idOrSlug: string, variantId?: string): Promise<ProductDetailsData> {
    const query = variantId ? `?variantId=${encodeURIComponent(variantId)}` : "";
    const res = await apiRequest<ProductDetailsData>(
      `/products/${encodeURIComponent(idOrSlug)}${query}`
    );
    return res.data;
  },

  async getComparison(idOrSlug: string, variantId?: string): Promise<ProductComparisonData> {
    const query = variantId ? `?variantId=${encodeURIComponent(variantId)}` : "";
    const res = await apiRequest<ProductComparisonData>(
      `/products/${encodeURIComponent(idOrSlug)}/comparison${query}`
    );
    return res.data;
  },

  async providersStatus(): Promise<ProvidersStatusData> {
    const res = await apiRequest<ProvidersStatusData>("/products/providers-status");
    return res.data;
  },

  async liveSearch(
    query: string,
    includeSimulated = false,
    includeReviews = false
  ): Promise<LiveSearchResponseData> {
    const res = await apiRequest<LiveSearchResponseData>("/products/live-search", {
      method: "POST",
      body: JSON.stringify({ query, includeSimulated, includeReviews }),
    });
    return res.data;
  },
};
