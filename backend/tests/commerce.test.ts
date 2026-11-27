import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { runAlertCheck } from "../src/jobs/alertCheck.job.js";
import { runPriceCollection } from "../src/jobs/priceCollection.job.js";
import {
  Notification,
  PriceHistory,
  Product,
  ProductVariant,
  Retailer,
  RetailerListing,
  User,
} from "../src/models/index.js";
import { clearTestDatabase, setupTestDatabase, teardownTestDatabase } from "./setup.js";

describe("collection, alerts, wishlist, and price history", () => {
  const app = createApp();

  beforeAll(async () => {
    await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  async function loginUser() {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Asha Rao",
      email: "asha@example.com",
      password: "Password123",
    });
    await agent.post("/api/auth/login").send({
      email: "asha@example.com",
      password: "Password123",
    });
    return agent;
  }

  it("stores a matched demo listing and refuses an incompatible storage variant", async () => {
    await Retailer.create({
      code: "amazon_in_demo",
      name: "Amazon India (Demo)",
      baseUrl: "https://example.invalid/amazon",
      sourceType: "mock",
      isEnabled: true,
    });
    const product = await Product.create({
      name: "Samsung Galaxy S24 Ultra",
      slug: "samsung-galaxy-s24-ultra",
      brand: "Samsung",
      category: "Smartphones",
      modelNumber: "SM-S928B",
    });
    const variant256 = await ProductVariant.create({
      productId: product._id,
      skuName: "256GB Titanium Gray",
      attributes: { storage: "256GB", ram: "12GB" },
    });
    const variant512 = await ProductVariant.create({
      productId: product._id,
      skuName: "512GB Titanium Gray",
      attributes: { storage: "512GB", ram: "12GB" },
    });

    const stats = await runPriceCollection();
    expect(stats.listingsUpserted).toBe(1);
    expect(stats.priceObservationsAdded).toBe(1);

    const matched = await RetailerListing.findOne({ variantId: variant256._id });
    expect(matched?.isSimulated).toBe(true);
    expect(matched?.currentPrice).toBeGreaterThan(0);
    expect(await RetailerListing.findOne({ variantId: variant512._id })).toBeNull();

    const second = await runPriceCollection();
    expect(second.priceObservationsAdded).toBe(0);
    expect(await PriceHistory.countDocuments({ variantId: variant256._id })).toBe(1);
  });

  it("notifies once for the same target price and blocks a zero target", async () => {
    const agent = await loginUser();
    const product = await Product.create({
      name: "Sony WH-1000XM5",
      slug: "sony-wh-1000xm5",
      brand: "Sony",
      category: "Electronics",
    });
    const variant = await ProductVariant.create({
      productId: product._id,
      skuName: "Black",
    });
    const retailer = await Retailer.create({
      code: "croma_demo",
      name: "Croma (Demo)",
      baseUrl: "https://example.invalid/croma",
      sourceType: "mock",
    });
    await RetailerListing.create({
      variantId: variant._id,
      retailerId: retailer._id,
      externalProductId: "demo-xm5",
      title: "Sony WH-1000XM5",
      url: "https://example.invalid/xm5",
      currentPrice: 900,
      availability: "in_stock",
      isSimulated: true,
      lastVerifiedAt: new Date(),
      matchConfidence: 95,
      matchStatus: "auto_verified",
    });

    const invalid = await agent.post("/api/alerts").send({ variantId: variant._id.toString(), targetPrice: 0 });
    expect(invalid.status).toBe(400);

    const created = await agent.post("/api/alerts").send({
      variantId: variant._id.toString(),
      targetPrice: 1000,
    });
    expect(created.status).toBe(201);

    const first = await runAlertCheck();
    const second = await runAlertCheck();
    expect(first.notificationsCreated).toBe(1);
    expect(second.notificationsCreated).toBe(0);
    expect(await Notification.countDocuments()).toBe(1);

    const markAll = await agent.patch("/api/notifications/read-all");
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.modifiedCount).toBe(1);

    const duplicate = await agent.post("/api/wishlist").send({ variantId: variant._id.toString() });
    expect(duplicate.status).toBe(201);
    const again = await agent.post("/api/wishlist").send({ variantId: variant._id.toString() });
    expect(again.status).toBe(409);

    const history = await agent.get(`/api/products/${product.slug}/price-history?range=30d`);
    expect(history.status).toBe(200);
    expect(history.body.data.points).toEqual([]);
    const summary = await agent.get(`/api/products/${product.slug}/price-summary`);
    expect(summary.body.data.observationCount).toBe(0);
    expect(summary.body.data.note).toMatch(/does not invent/i);
  });

  it("requires an administrator for collection status", async () => {
    const agent = await loginUser();
    const denied = await agent.get("/api/admin/analytics");
    expect(denied.status).toBe(403);
    await User.updateOne({ email: "asha@example.com" }, { role: "admin" });
    const allowed = await agent.get("/api/admin/analytics");
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.users).toBe(1);
  });
});
