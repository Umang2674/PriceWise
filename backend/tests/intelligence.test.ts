import { describe, expect, it } from "vitest";
import { matchListingLocal } from "../src/services/matching.service.js";
import { scoreOffers } from "../src/services/recommendation.service.js";

describe("product matching", () => {
  it("accepts equivalent titles with the same storage", () => {
    const decision = matchListingLocal(
      {
        name: "Samsung Galaxy S24 Ultra",
        brand: "Samsung",
        modelNumber: "SM-S928B",
        attributes: { storage: "256GB", ram: "12GB" },
      },
      { title: "Samsung S24 Ultra 12GB RAM 256GB Titanium Gray" }
    );
    expect(decision.decision).not.toBe("reject");
    expect(decision.confidence).toBeGreaterThanOrEqual(65);
    expect(decision.signals.mismatchedAttrs).not.toContain("storage");
  });

  it("rejects a different storage variant", () => {
    const decision = matchListingLocal(
      {
        name: "Samsung Galaxy S24 Ultra",
        brand: "Samsung",
        attributes: { storage: "512GB" },
      },
      { title: "Samsung Galaxy S24 Ultra 256GB Titanium Gray" }
    );
    expect(decision.decision).toBe("reject");
    expect(decision.signals.mismatchedAttrs).toContain("storage");
  });
});

describe("recommendations", () => {
  it("does not treat the cheapest low-confidence simulated offer as the best value", () => {
    const result = scoreOffers([
      {
        listingId: "cheap",
        retailerName: "Unknown",
        currentPrice: 1000,
        discountPercent: 5,
        availability: "in_stock",
        matchStatus: "pending_review",
        matchConfidence: 40,
        sellerRating: 2,
        reliabilityScore: 0.4,
        isSimulated: true,
      },
      {
        listingId: "trusted",
        retailerName: "Croma",
        currentPrice: 1200,
        discountPercent: 20,
        availability: "in_stock",
        matchStatus: "auto_verified",
        matchConfidence: 96,
        sellerRating: 4.8,
        reliabilityScore: 0.93,
        isSimulated: false,
        historicalMin: 1300,
      },
    ]);
    expect(result.bestOverallValue?.listingId).toBe("trusted");
    expect(result.bestCurrentPrice?.listingId).toBe("trusted");
  });
});
