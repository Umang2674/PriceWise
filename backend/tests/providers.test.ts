/**
 * providers.test.ts — Tests for the retailer provider system.
 *
 * Tests:
 *   1. MockDevProvider returns correctly structured ProviderResult
 *   2. MockDevProvider marks all listings as isSimulated: true
 *   3. MockDevProvider finds listings for known keywords
 *   4. MockDevProvider returns empty listings for unknown queries
 *   5. ProviderRegistry.fetchAll isolates errors (one provider crash ≠ others fail)
 *   6. ProviderRegistry.healthCheckAll returns health for all providers
 *   7. priceCollection.job runPriceCollection completes without throwing
 *   8. alertCheck.job runAlertCheck completes without throwing
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { MockDevProvider } from "../src/providers/MockDevProvider.js";
import { ProviderRegistry } from "../src/providers/ProviderRegistry.js";
import { QuickCommerceApiProvider } from "../src/providers/QuickCommerceApiProvider.js";
import { RapidApiProductProvider } from "../src/providers/RapidApiProductProvider.js";
import { SerpApiShoppingProvider } from "../src/providers/SerpApiShoppingProvider.js";
import { SearchApiShoppingProvider } from "../src/providers/SearchApiShoppingProvider.js";
import { FlipkartAffiliateProvider } from "../src/providers/FlipkartAffiliateProvider.js";
import { AmazonPAAPIProvider } from "../src/providers/AmazonPAAPIProvider.js";
import type { IRetailerProvider, ProviderResult } from "../src/providers/IRetailerProvider.js";

// ---------------------------------------------------------------------------
// 1-4: MockDevProvider unit tests
// ---------------------------------------------------------------------------

describe("MockDevProvider", () => {
  const provider = new MockDevProvider({
    retailerCode: "test_mock",
    displayName: "Test Mock (Demo)",
    jitterFactor: 1.0,
  });

  it("returns a valid ProviderResult structure", async () => {
    const result = await provider.fetchListings("samsung galaxy s24 ultra");

    expect(result).toMatchObject({
      success: true,
      query: "samsung galaxy s24 ultra",
      listings: expect.any(Array),
      fetchedAt: expect.any(String),
      durationMs: expect.any(Number),
    });
  });

  it("marks all listings as isSimulated: true", async () => {
    const result = await provider.fetchListings("samsung s24 ultra");
    expect(result.success).toBe(true);
    for (const listing of result.listings) {
      expect(listing.isSimulated).toBe(true);
      expect(listing.dataSource).toBe("mock");
    }
  });

  it("finds listings for known product keywords", async () => {
    const result = await provider.fetchListings("macbook air m3");
    expect(result.success).toBe(true);
    expect(result.listings.length).toBeGreaterThan(0);
    expect(result.listings[0]!.currentPrice).toBeGreaterThan(0);
    expect(result.listings[0]!.retailerCode).toBe("test_mock");
  });

  it("returns empty listings for completely unknown queries", async () => {
    const result = await provider.fetchListings("zyxwvutsrqponmlkjihg unknown product xyz");
    expect(result.success).toBe(true);
    expect(result.listings).toHaveLength(0);
  });

  it("always returns healthy from healthCheck", async () => {
    const healthy = await provider.healthCheck!();
    expect(healthy).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// 5: ProviderRegistry — error isolation
// ---------------------------------------------------------------------------

describe("ProviderRegistry", () => {
  it("isolates a crashing provider from others", async () => {
    const { providerRegistry } = await import("../src/providers/ProviderRegistry.js");

    // Add a crashing provider
    const crasher: IRetailerProvider = {
      retailerCode: "crasher_test",
      displayName: "Crasher (Test)",
      isSimulated: true,
      fetchListings: async () => {
        throw new Error("Intentional crash");
      },
    };

    providerRegistry.register(crasher);

    const results = await providerRegistry.fetchAll("iphone 15 pro");

    // Crasher should have a failed result
    const crasherResult = results.get("crasher_test");
    expect(crasherResult).toBeDefined();
    expect(crasherResult!.success).toBe(false);
    expect(crasherResult!.errorCode).toBe("PROVIDER_CRASHED");

    // Other providers should still succeed
    const amazonResult = results.get("amazon_in_demo");
    expect(amazonResult).toBeDefined();
    expect(amazonResult!.success).toBe(true);
  });

  it("healthCheckAll returns status for all providers", async () => {
    const { providerRegistry } = await import("../src/providers/ProviderRegistry.js");
    const statuses = await providerRegistry.healthCheckAll();

    expect(statuses.size).toBeGreaterThan(0);
    for (const [, healthy] of statuses) {
      expect(typeof healthy).toBe("boolean");
    }
  });
});

// ---------------------------------------------------------------------------
// 6: Live API Providers (SerpAPI, Flipkart Affiliate, Amazon PA-API)
// ---------------------------------------------------------------------------

describe("Live Retailer API Providers", () => {
  it("SearchApiShoppingProvider maps live ratings and a capped Google Product review sample", async () => {
    const mockShoppingResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        shopping_results: [
          {
            title: "Phone X",
            seller: "Store X",
            domain: "storex.example",
            product_link: "https://www.google.com/shopping/product/123",
            extracted_price: 19999,
            extracted_original_price: 24999,
            thumbnail: "https://cdn.example.com/phone.jpg",
            rating: 4.7,
            reviews: "1,250",
            product_token: "mock-product-token",
          },
        ],
      }),
    } as unknown as Response;
    const mockProductResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        product: {
          review_results: {
            reviews: [
              {
                text: "Excellent battery and clear display",
                rating: 5,
                source: "Store X",
                date: "2025-01-02",
              },
            ],
          },
        },
      }),
    } as unknown as Response;
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockShoppingResponse)
      .mockResolvedValueOnce(mockProductResponse);
    const provider = new SearchApiShoppingProvider({ apiKey: "test-searchapi-key" });
    const result = await provider.fetchListings("phone x", 5, { includeReviews: true });
    const fetchCalls = [...spy.mock.calls];
    spy.mockRestore();

    expect(fetchCalls).toHaveLength(2);
    const [requestUrl, requestInit] = fetchCalls[0]!;
    const [reviewRequestUrl, reviewRequestInit] = fetchCalls[1]!;
    expect(new URL(String(requestUrl)).searchParams.get("api_key")).toBeNull();
    expect((requestInit?.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-searchapi-key"
    );
    expect(new URL(String(reviewRequestUrl)).searchParams.get("engine")).toBe(
      "google_product"
    );
    expect(new URL(String(reviewRequestUrl)).searchParams.get("product_token")).toBe(
      "mock-product-token"
    );
    expect((reviewRequestInit?.headers as Record<string, string>).Authorization).toBe(
      "Bearer test-searchapi-key"
    );
    expect(result.success).toBe(true);
    expect(result.reviewSampleCount).toBe(1);
    expect(result.reviewFetchError).toBeUndefined();
    expect(result.listings).toMatchObject([
      {
        retailerCode: "storex_example_live",
        retailerName: "Store X",
        currentPrice: 19999,
        originalPrice: 24999,
        discountPercentage: 20,
        productRating: 4.7,
        productRatingCount: 1250,
        ratingSource: "Google Shopping",
        reviewSamples: [
          {
            text: "Excellent battery and clear display",
            rating: 5,
            source: "Store X",
            reviewedAt: "2025-01-02T00:00:00.000Z",
          },
        ],
        isSimulated: false,
        dataSource: "aggregator_api",
      },
    ]);
  });

  it("QuickCommerceApiProvider sends Zepto location and API-key headers", async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        status: "success",
        data: {
          products: [
            {
              id: "zepto-1",
              name: "Apples",
              brand: "Farm",
              available: true,
              images: ["https://cdn.example.com/apples.jpg"],
              mrp: 120,
              offer_price: 99,
              quantity: "1 kg",
              deeplink: "https://www.zepto.com/product/apples",
              platform: { name: "Zepto", sla: "10 mins" },
            },
          ],
        },
      }),
    } as unknown as Response;
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockResponse);
    const provider = new QuickCommerceApiProvider({
      apiKey: "test-quickcommerce-key",
      platform: "Zepto",
      latitude: 12.9,
      longitude: 77.66,
    });
    const result = await provider.fetchListings("apples", 5);
    const [requestUrl, requestInit] = spy.mock.calls[0]!;
    spy.mockRestore();

    const url = new URL(String(requestUrl));
    expect(url.searchParams.get("platform")).toBe("Zepto");
    expect(url.searchParams.get("lat")).toBe("12.9");
    expect(url.searchParams.get("lon")).toBe("77.66");
    expect(url.searchParams.get("api_key")).toBeNull();
    expect((requestInit?.headers as Record<string, string>)["X-API-Key"]).toBe(
      "test-quickcommerce-key"
    );
    expect(result.success).toBe(true);
    expect(result.listings).toMatchObject([
      {
        retailerCode: "zepto_live",
        currentPrice: 99,
        originalPrice: 120,
        discountPercentage: 18,
        availability: "in_stock",
        isSimulated: false,
        dataSource: "aggregator_api",
      },
    ]);
  });

  it("SerpApiShoppingProvider maps multi-platform results with isSimulated: false", async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        shopping_results: [
          {
            title: "Nike Air Zoom Pegasus 41 Running Shoes Black",
            link: "https://www.nike.com/in/pegasus-41",
            source: "Nike",
            price: "₹11,895",
            extracted_price: 11895,
            thumbnail: "https://cdn.example.com/nike-peg41.jpg",
            rating: 4.8,
            reviews: 642,
            delivery: "Free delivery",
          },
          {
            title: "Nike Pegasus 41 Mens Running Shoes",
            link: "https://www.flipkart.com/nike-pegasus-41",
            source: "Flipkart",
            extracted_price: 9895,
            extracted_old_price: 11895,
            thumbnail: "https://cdn.example.com/fk-peg41.jpg",
          },
        ],
      }),
    } as unknown as Response;

    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockResponse);
    const provider = new SerpApiShoppingProvider({ apiKey: "test-serp-key" });
    const result = await provider.fetchListings("nike shoes", 10);
    spy.mockRestore();

    expect(provider.isSimulated).toBe(false);
    expect(result.success).toBe(true);
    expect(result.listings).toHaveLength(2);
    expect(result.listings[0]!.isSimulated).toBe(false);
    expect(result.listings[0]!.retailerName).toBe("Nike");
    expect(result.listings[0]!.productRating).toBe(4.8);
    expect(result.listings[0]!.productRatingCount).toBe(642);
    expect(result.listings[0]!.dataSource).toBe("aggregator_api");
    expect(result.listings[1]!.retailerCode).toBe("flipkart_live");
    expect(result.listings[1]!.discountPercentage).toBe(17);
  });

  it("RapidApiProductProvider maps aggregate product ratings separately from seller ratings", async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          {
            product_title: "Phone X",
            product_rating: 4.4,
            product_num_reviews: 810,
            product_page_url: "https://shop.example/phone-x",
            offer: {
              store_name: "Shop",
              store_domain: "shop.example",
              price: "₹19,999",
              offer_page_url: "https://shop.example/phone-x",
            },
          },
        ],
      }),
    } as unknown as Response;
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockResponse);
    const provider = new RapidApiProductProvider({ apiKey: "test-rapid-key" });
    const result = await provider.fetchListings("phone x", 5);
    spy.mockRestore();

    expect(result.success).toBe(true);
    expect(result.listings[0]).toMatchObject({
      productRating: 4.4,
      productRatingCount: 810,
      ratingSource: "RapidAPI Product Search",
      dataSource: "aggregator_api",
    });
    expect(result.listings[0]!.sellerRating).toBeUndefined();
  });

  it("FlipkartAffiliateProvider sends affiliate headers and parses official listings", async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        products: [
          {
            productBaseInfoV1: {
              title: "Nike Pegasus 41 Running Shoes",
              productBrand: "Nike",
              productUrl: "https://www.flipkart.com/item/peg41",
              inStock: true,
              imageUrls: { "400x400": "https://img.fk.com/peg41.jpg" },
              maximumRetailPrice: { amount: 11895 },
              flipkartSpecialPrice: { amount: 9895 },
              discountPercentage: 17,
            },
          },
        ],
      }),
    } as unknown as Response;

    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockResponse);
    const provider = new FlipkartAffiliateProvider({
      affiliateId: "aff-id",
      affiliateToken: "aff-tok",
    });
    const result = await provider.fetchListings("nike shoes", 5);
    spy.mockRestore();

    expect(result.success).toBe(true);
    expect(result.listings[0]!.isSimulated).toBe(false);
    expect(result.listings[0]!.dataSource).toBe("affiliate_feed");
    expect(result.listings[0]!.currentPrice).toBe(9895);
  });

  it("AmazonPAAPIProvider signs AWS SigV4 requests and maps Amazon offers", async () => {
    const mockResponse = {
      ok: true,
      status: 200,
      json: async () => ({
        SearchResult: {
          Items: [
            {
              DetailPageURL: "https://www.amazon.in/dp/B0DEMO123",
              ItemInfo: {
                Title: { DisplayValue: "Nike Men Air Zoom Pegasus 41" },
                ByLineInfo: { Brand: { DisplayValue: "Nike" } },
              },
              Images: { Primary: { Large: { URL: "https://m.media-amazon.com/peg41.jpg" } } },
              Offers: {
                Listings: [
                  {
                    Price: { Amount: 10495, Savings: { Percentage: 12 } },
                    SavingBasis: { Amount: 11895 },
                    Availability: { Type: "Now" },
                    DeliveryInfo: { IsFreeShippingEligible: true },
                    MerchantInfo: { Name: "Cocoblu Retail" },
                  },
                ],
              },
            },
          ],
        },
      }),
    } as unknown as Response;

    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockResponse);
    const provider = new AmazonPAAPIProvider({
      accessKey: "AKIA_TEST",
      secretKey: "SECRET_TEST",
      partnerTag: "pricewise-21",
    });
    const result = await provider.fetchListings("nike shoes", 5);

    expect(spy).toHaveBeenCalledTimes(1);
    const [, init] = spy.mock.calls[0]!;
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toContain("AWS4-HMAC-SHA256");
    spy.mockRestore();

    expect(result.success).toBe(true);
    expect(result.listings[0]!.isSimulated).toBe(false);
    expect(result.listings[0]!.currentPrice).toBe(10495);
    expect(result.listings[0]!.imageUrl).toBe("https://m.media-amazon.com/peg41.jpg");
  });
});
