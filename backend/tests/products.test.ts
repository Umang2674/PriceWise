import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { SearchHistory } from "../src/models/SearchHistory.model.js";
import { ProductReview } from "../src/models/ProductReview.model.js";
import { ProviderRegistry, providerRegistry } from "../src/providers/ProviderRegistry.js";
import { searchLiveAcrossPlatforms } from "../src/services/liveSearch.service.js";
import { seedDemoCatalog } from "../src/seeds/demoCatalog.seed.js";
import { appCache } from "../src/utils/cache.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("Product Search, Discovery & Comparison API", () => {
  const app = createApp();

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    appCache.flushAll();
    await seedDemoCatalog();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("searches products by keyword, category, brand, price range, and pagination", async () => {
    const res = await request(app).get("/api/products/search").query({
      q: "Samsung",
      category: "Smartphones",
      minPrice: 90000,
      maxPrice: 110000,
      sort: "price_asc",
      page: 1,
      limit: 5,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].slug).toBe("samsung-galaxy-s24-ultra");
    expect(res.body.data[0].lowestPrice).toBe(98499);
    expect(res.body.data[0].isSimulatedData).toBe(true);
    expect(res.body.facets.categories.length).toBeGreaterThanOrEqual(5);
    expect(res.body.meta.total).toBe(1);
  });

  it("sorts catalog by price ascending and descending", async () => {
    const ascRes = await request(app).get("/api/products").query({ sort: "price_asc", limit: 10 });
    expect(ascRes.status).toBe(200);
    const ascPrices = ascRes.body.data.map((p: { lowestPrice: number }) => p.lowestPrice);
    expect(ascPrices[0]).toBeLessThanOrEqual(ascPrices[1]);

    const descRes = await request(app).get("/api/products").query({ sort: "price_desc", limit: 10 });
    expect(descRes.status).toBe(200);
    const descPrices = descRes.body.data.map((p: { lowestPrice: number }) => p.lowestPrice);
    expect(descPrices[0]).toBeGreaterThanOrEqual(descPrices[1]);
  });

  it("returns autocomplete suggestions and persists recent searches for signed-in users", async () => {
    const sugRes = await request(app).get("/api/products/suggestions").query({ q: "MacBook" });
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.data.suggestions).toHaveLength(1);
    expect(sugRes.body.data.suggestions[0].brand).toBe("Apple");

    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Search User",
      email: "searchuser@example.com",
      password: "Password123",
    });

    await agent.get("/api/products/search").query({ q: "Galaxy" });
    await agent.get("/api/products/search").query({ q: "Sony" });

    const historyCount = await SearchHistory.countDocuments();
    expect(historyCount).toBeGreaterThanOrEqual(2);

    const recentRes = await agent.get("/api/products/recent-searches");
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.data.searches.map((s: { query: string }) => s.query)).toContain("Sony");
  });

  it("returns product details and multi-platform comparison including unavailable source state", async () => {
    const detailRes = await request(app).get("/api/products/samsung-galaxy-s24-ultra");
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.product.brand).toBe("Samsung");
    expect(detailRes.body.data.variants).toHaveLength(2);
    expect(detailRes.body.data.comparison.lowestPrice).toBe(98499);
    expect(detailRes.body.data.comparison.hasSimulatedData).toBe(true);

    const offers = detailRes.body.data.comparison.offers as Array<{
      availability: string;
      currentPrice: number | null;
      retailerName: string;
    }>;
    const unavailable = offers.find((o) => o.availability === "unavailable");
    expect(unavailable).toBeDefined();
    expect(unavailable?.currentPrice).toBeNull();

    // Test variant-specific comparison endpoint
    const secondVariantId = detailRes.body.data.variants[1].id;
    const compRes = await request(app)
      .get(`/api/products/${detailRes.body.data.product.id}/comparison`)
      .query({ variantId: secondVariantId });
    expect(compRes.status).toBe(200);
    expect(compRes.body.data.lowestPrice).toBe(112999);
  });

  it("exposes provider status and live-search endpoint transparently when no live API keys are set", async () => {
    const simulatedProviders = providerRegistry
      .getAll()
      .filter((provider) => provider.isSimulated);
    const getAllSpy = vi
      .spyOn(providerRegistry, "getAll")
      .mockReturnValue(simulatedProviders);

    try {
      const statusRes = await request(app).get("/api/products/providers-status");
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.hasLiveProviders).toBe(false);
      expect(statusRes.body.data.simulatedProviders.length).toBeGreaterThan(0);

      const liveRes = await request(app)
        .post("/api/products/live-search")
        .send({ query: "nike shoes" });
      expect(liveRes.status).toBe(200);
      expect(liveRes.body.data.liveConfigured).toBe(false);
      expect(liveRes.body.data.offersSaved).toBe(0);
    } finally {
      getAllSpy.mockRestore();
    }
  });

  it("clusters and persists live multi-platform results when a live provider is registered", async () => {
    const customRegistry = new ProviderRegistry();
    customRegistry.register({
      retailerCode: "multi_live",
      displayName: "Live Aggregator",
      isSimulated: false,
      fetchListings: async (query) => ({
        success: true,
        query,
        fetchedAt: new Date().toISOString(),
        durationMs: 12,
        listings: [
          {
            retailerCode: "nike_live",
            retailerName: "Nike Official",
            title: "Nike Vomero 17 Running Shoes",
            url: "https://www.nike.com/in/vomero-17",
            currentPrice: 13995,
            originalPrice: 14995,
            imageUrl: "https://cdn.example.com/vomero17.jpg",
            availability: "in_stock",
            fetchedAt: new Date().toISOString(),
            isSimulated: false,
            dataSource: "official_api",
            productRating: 4.7,
            productRatingCount: 580,
            ratingSource: "Google Shopping",
            reviewSamples: [
              {
                text: "Comfortable shoe with excellent cushioning.",
                rating: 5,
                source: "Review source",
              },
            ],
          },
          {
            retailerCode: "myntra_live",
            retailerName: "Myntra",
            title: "Nike Men Vomero 17 Road Running Shoes",
            url: "https://www.myntra.com/nike-vomero-17",
            currentPrice: 12595,
            originalPrice: 14995,
            imageUrl: "https://cdn.example.com/vomero17-myntra.jpg",
            availability: "in_stock",
            fetchedAt: new Date().toISOString(),
            isSimulated: false,
            dataSource: "official_api",
          },
        ],
      }),
    });

    const ingest = await searchLiveAcrossPlatforms("nike vomero", {
      registry: customRegistry,
    });
    expect(ingest.liveConfigured).toBe(true);
    expect(ingest.offersSaved).toBe(2);
    expect(ingest.reviewsImported).toBe(1);
    expect(ingest.productSlugs.length).toBeGreaterThanOrEqual(1);

    const searchRes = await request(app).get("/api/products/search").query({ q: "Vomero" });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].isSimulatedData).toBe(false);
    expect(searchRes.body.data[0].lowestPrice).toBe(12595);
    expect(searchRes.body.data[0].offerCount).toBe(2);
    expect(searchRes.body.data[0].primaryImage).toBe("https://cdn.example.com/vomero17.jpg");
    expect(searchRes.body.data[0].hasLiveData).toBe(true);
    expect(searchRes.body.data[0].productRating).toBe(4.7);
    expect(searchRes.body.data[0].productRatingCount).toBe(580);
    expect(await ProductReview.countDocuments()).toBe(1);
  });
});
