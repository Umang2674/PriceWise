import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  CollectionJob,
  Notification,
  PriceAlert,
  PriceHistory,
  Product,
  ProductMatchReview,
  ProductReview,
  ProductVariant,
  Retailer,
  RetailerListing,
  SearchHistory,
  User,
  Wishlist,
} from "../src/models/index.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("MongoDB 13-Collection Schema & Constraints", () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it("persists linked documents across all 13 collections", async () => {
    const user = await User.create({
      name: "Aarav Sharma",
      email: "aarav@example.com",
      passwordHash: "$2a$10$hashedpasswordplaceholdervalue123456",
    });

    const product = await Product.create({
      name: "Samsung Galaxy S24 Ultra",
      slug: "samsung-galaxy-s24-ultra",
      brand: "Samsung",
      category: "Smartphones",
      modelNumber: "SM-S928B",
      matchingKey: "samsung-sm-s928b",
      specifications: { Display: "6.8 inch AMOLED", Processor: "Snapdragon 8 Gen 3" },
    });

    const variant = await ProductVariant.create({
      productId: product._id,
      skuName: "256GB / Titanium Gray",
      attributes: { ram: "12GB", storage: "256GB", color: "Titanium Gray" },
      lowestCurrentPrice: 98499,
      highestCurrentPrice: 102000,
    });

    const productReview = await ProductReview.create({
      variantId: variant._id,
      reviewText: "Battery life is excellent",
      rating: 5,
      source: "approved sample",
      contentHash: "sample-product-review",
    });

    const retailer = await Retailer.create({
      code: "mock_dev",
      name: "Mock Dev Retailer",
      baseUrl: "https://example.invalid",
      sourceType: "mock",
      reliabilityScore: 0.9,
    });

    const listing = await RetailerListing.create({
      variantId: variant._id,
      retailerId: retailer._id,
      externalProductId: "MOCK-S24U-256",
      title: "Samsung Galaxy S24 Ultra 256GB Titanium Gray",
      url: "https://example.invalid/s24u",
      currentPrice: 98499,
      originalPrice: 129999,
      discountPercent: 24,
      availability: "in_stock",
      matchConfidence: 96,
      matchStatus: "auto_verified",
      isSimulated: true,
    });

    const priceObs = await PriceHistory.create({
      variantId: variant._id,
      retailerId: retailer._id,
      listingId: listing._id,
      price: 98499,
      originalPrice: 129999,
      availability: "in_stock",
      dataSource: "mock",
      verificationStatus: "simulated",
    });

    const wishlist = await Wishlist.create({
      userId: user._id,
      variantId: variant._id,
      addedPrice: 98499,
    });

    const alert = await PriceAlert.create({
      userId: user._id,
      variantId: variant._id,
      targetPrice: 95000,
    });

    const notification = await Notification.create({
      userId: user._id,
      alertId: alert._id,
      variantId: variant._id,
      type: "target_reached",
      title: "Price drop detected",
      message: "Samsung Galaxy S24 Ultra dropped to INR 94,999",
      eventKey: `${alert._id.toString()}-${listing._id.toString()}-94999`,
    });

    const search = await SearchHistory.create({
      userId: user._id,
      query: "Samsung Galaxy S24 Ultra",
      filters: { category: "Smartphones", brand: "Samsung" },
      resultCount: 1,
    });

    const job = await CollectionJob.create({
      retailerId: retailer._id,
      jobType: "on_demand_search",
      queryOrTarget: "Samsung Galaxy S24 Ultra",
      status: "completed",
      itemsFetched: 1,
      itemsUpdated: 1,
    });

    const review = await ProductMatchReview.create({
      listingId: listing._id,
      candidateVariantId: variant._id,
      confidenceScore: 78,
      signalBreakdown: {
        tfidfScore: 0.72,
        embeddingScore: 0.81,
        attributeScore: 0.8,
        matchedAttrs: ["brand", "storage"],
        mismatchedAttrs: [],
      },
    });

    expect(priceObs.price).toBe(98499);
    expect(wishlist.variantId.toString()).toBe(variant._id.toString());
    expect(notification.isRead).toBe(false);
    expect(search.resultCount).toBe(1);
    expect(job.status).toBe("completed");
    expect(review.reviewStatus).toBe("pending");
    expect(productReview.rating).toBe(5);
  });

  it("enforces unique constraints and validation rules", async () => {
    const user = await User.create({
      name: "Test User",
      email: "unique@example.com",
      passwordHash: "hashed_pw",
    });

    await expect(
      User.create({
        name: "Duplicate",
        email: "UNIQUE@example.com",
        passwordHash: "hashed_pw",
      })
    ).rejects.toThrow();

    const product = await Product.create({
      name: "Laptop X",
      slug: "laptop-x",
      brand: "Acme",
      category: "Laptops",
    });

    const variant = await ProductVariant.create({
      productId: product._id,
      skuName: "16GB / 512GB",
    });

    await expect(
      PriceAlert.create({
        userId: user._id,
        variantId: variant._id,
        targetPrice: 0,
      })
    ).rejects.toThrow(/targetPrice must be greater than 0/);

    const retailer = await Retailer.create({
      code: "croma",
      name: "Croma",
      baseUrl: "https://www.croma.com",
      sourceType: "permitted_scrape",
    });

    await RetailerListing.create({
      variantId: variant._id,
      retailerId: retailer._id,
      externalProductId: "SKU-1",
      title: "Laptop X 16GB",
      url: "https://www.croma.com/laptop-x",
      currentPrice: null,
      availability: "unavailable",
    });

    await expect(
      RetailerListing.create({
        variantId: variant._id,
        retailerId: retailer._id,
        externalProductId: "SKU-1",
        title: "Duplicate SKU",
        url: "https://www.croma.com/laptop-x",
        currentPrice: 50000,
        availability: "in_stock",
      })
    ).rejects.toThrow();
  });
});
