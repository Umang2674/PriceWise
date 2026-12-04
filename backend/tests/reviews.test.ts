import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.model.js";
import { ProductReview } from "../src/models/ProductReview.model.js";
import { Product } from "../src/models/Product.model.js";
import { ProductVariant } from "../src/models/ProductVariant.model.js";
import { Retailer } from "../src/models/Retailer.model.js";
import { RetailerListing } from "../src/models/RetailerListing.model.js";
import { seedDemoCatalog } from "../src/seeds/demoCatalog.seed.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("Review sample import and comparison API", () => {
  const app = createApp();

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    await seedDemoCatalog();
  });

  afterAll(async () => {
    vi.unstubAllGlobals();
    await teardownTestDatabase();
  });

  async function adminAgent() {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Review Admin",
      email: "review-admin@example.com",
      password: "Password123",
    });
    await User.updateOne({ email: "review-admin@example.com" }, { role: "admin" });
    return agent;
  }

  it("requires an admin, imports a capped sample, and deduplicates repeated review text", async () => {
    const variant = await ProductVariant.findOne();
    expect(variant).toBeDefined();
    const payload = {
      variantId: variant!._id.toString(),
      reviews: [
        { reviewText: "Battery life is excellent", rating: 5, source: "approved sample" },
        { reviewText: "  battery life is excellent  ", rating: 5, source: "duplicate" },
      ],
    };

    const unauthenticated = await request(app).post("/api/admin/reviews/import").send(payload);
    expect(unauthenticated.status).toBe(401);

    const agent = await adminAgent();
    const imported = await agent.post("/api/admin/reviews/import").send(payload);
    expect(imported.status).toBe(201);
    expect(imported.body.data).toEqual({ imported: 1, duplicates: 1 });
    expect(await ProductReview.countDocuments({ variantId: variant!._id })).toBe(1);

    const repeated = await agent.post("/api/admin/reviews/import").send({
      variantId: variant!._id.toString(),
      reviews: [payload.reviews[0]],
    });
    expect(repeated.body.data).toEqual({ imported: 0, duplicates: 1 });
  });

  it("sends a bounded review sample and current offer prices to the AI comparison service", async () => {
    const variant = await ProductVariant.findOne();
    const product = await Product.findById(variant!.productId);
    await ProductReview.create(
      Array.from({ length: 25 }, (_, index) => ({
        variantId: variant!._id,
        reviewText: index === 0 ? "Camera is excellent" : `Review sample ${index}`,
        rating: index === 0 ? 5 : index % 5 + 1,
        source: "approved sample",
        reviewedAt: new Date(Date.UTC(2026, 0, index === 0 ? 26 : index + 1)),
        contentHash: `sample-review-hash-${index}`,
      }))
    );

    const retailer = await Retailer.create({
      code: "google_rating_test",
      name: "Google Shopping",
      baseUrl: "https://shop.example",
      sourceType: "aggregator_api",
      reliabilityScore: 0.9,
      isEnabled: true,
    });
    await RetailerListing.create({
      variantId: variant!._id,
      retailerId: retailer._id,
      externalProductId: "google-rating-test",
      title: product!.name,
      url: "https://shop.example/product",
      currentPrice: 1200,
      availability: "unknown",
      productRating: 4.6,
      productRatingCount: 1200,
      ratingSource: "Google Shopping",
      matchConfidence: 95,
      matchStatus: "auto_verified",
      isSimulated: false,
    });

    let requestBody: {
      products: Array<{
        reviews: Array<{ text: string; rating: number }>;
        ratings: Array<{ rating: number; count: number; source: string }>;
        currentPrice: number | null;
        priceIsSimulated: boolean;
      }>;
    } | null = null;
    vi.stubGlobal(
      "fetch",
      async (_url: string, init?: RequestInit) => {
        requestBody = JSON.parse(String(init?.body));
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: { products: [], bestProductId: null },
          }),
        };
      }
    );

    const response = await request(app).get(
      `/api/products/${product!.slug}/review-comparison?variantId=${variant!._id}`
    );
    expect(response.status).toBe(200);
    expect(response.body.data.bestProductId).toBeNull();
    expect(requestBody?.products[0].reviews).toHaveLength(20);
    expect(requestBody?.products[0].reviews).toContainEqual({
      text: "Camera is excellent",
      rating: 5,
    });
    expect(requestBody?.products[0].ratings).toEqual([
      { rating: 4.6, count: 1200, source: "Google Shopping" },
    ]);
    expect(requestBody?.products[0].currentPrice).toBe(1200);
    expect(requestBody?.products[0].priceIsSimulated).toBe(false);
    vi.unstubAllGlobals();
  });

  it("proxies a single-review analysis request to the AI service", async () => {
    vi.stubGlobal(
      "fetch",
      async (url: string, init?: RequestInit) => {
        expect(url).toBe("http://localhost:8000/review-analysis");
        expect(JSON.parse(String(init?.body))).toEqual({
          text: "Battery lasts all day",
          rating: 5,
        });
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              sentiment: "positive",
              sentimentConfidence: 0.91,
              tfidfFeaturePreview: {
                featureCount: 3,
                topFeatures: [{ term: "battery", weight: 0.7 }],
              },
            },
          }),
        };
      }
    );

    const response = await request(app)
      .post("/api/ai/review-analysis")
      .send({ text: "  Battery lasts all day  ", rating: 5 });

    expect(response.status).toBe(200);
    expect(response.body.data.sentiment).toBe("positive");
    expect(response.body.data.tfidfFeaturePreview.featureCount).toBe(3);
    vi.unstubAllGlobals();
  });

  it("rejects review imports larger than the per-request sample cap", async () => {
    const variant = await ProductVariant.findOne();
    const agent = await adminAgent();
    const response = await agent.post("/api/admin/reviews/import").send({
      variantId: variant!._id.toString(),
      reviews: Array.from({ length: 201 }, () => ({
        reviewText: "Good product",
        rating: 4,
      })),
    });
    expect(response.status).toBe(400);
  });
});
