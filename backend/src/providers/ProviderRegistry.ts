/**
 * ProviderRegistry — maps retailer codes to provider instances.
 *
 * Design decisions:
 * - Every provider is registered at startup.
 * - Callers request providers by retailerCode; unknown codes return null.
 * - fetchAll() runs all providers in parallel with per-provider error isolation.
 *   A single provider crash never affects others.
 * - Health status is checked independently and cached for 5 minutes.
 */

import { env } from "../config/env.js";
import type { IRetailerProvider, ProviderResult } from "./IRetailerProvider.js";
import { AmazonPAAPIProvider } from "./AmazonPAAPIProvider.js";
import { FlipkartAffiliateProvider } from "./FlipkartAffiliateProvider.js";
import { MockDevProvider } from "./MockDevProvider.js";
import { QuickCommerceApiProvider } from "./QuickCommerceApiProvider.js";
import { RapidApiProductProvider } from "./RapidApiProductProvider.js";
import { SearchApiShoppingProvider } from "./SearchApiShoppingProvider.js";
import { SerpApiShoppingProvider } from "./SerpApiShoppingProvider.js";

// ---------------------------------------------------------------------------
// Registry singleton
// ---------------------------------------------------------------------------

export class ProviderRegistry {
  private readonly providers = new Map<string, IRetailerProvider>();

  /** Register a provider.  Duplicate codes overwrite silently (last-wins). */
  register(provider: IRetailerProvider): void {
    this.providers.set(provider.retailerCode, provider);
  }

  /** Retrieve a specific provider by retailer code.  Returns null if unknown. */
  get(retailerCode: string): IRetailerProvider | null {
    return this.providers.get(retailerCode) ?? null;
  }

  /** All registered providers */
  getAll(): IRetailerProvider[] {
    return Array.from(this.providers.values());
  }

  /** Registered retailer codes */
  getCodes(): string[] {
    return Array.from(this.providers.keys());
  }

  /** Real (non-simulated) providers currently configured */
  getLiveProviders(): IRetailerProvider[] {
    return this.getAll().filter((p) => !p.isSimulated);
  }

  /** Summary for frontend/admin transparency */
  getStatusSummary() {
    const all = this.getAll();
    const live = all.filter((p) => !p.isSimulated);
    const simulated = all.filter((p) => p.isSimulated);
    return {
      hasLiveProviders: live.length > 0,
      liveProviders: live.map((p) => ({
        retailerCode: p.retailerCode,
        displayName: p.displayName,
      })),
      simulatedProviders: simulated.map((p) => ({
        retailerCode: p.retailerCode,
        displayName: p.displayName,
      })),
    };
  }

  /**
   * Fetch listings from ALL registered providers for the given query.
   * Each provider runs independently; errors are caught and surfaced in
   * the returned ProviderResult with success: false.
   */
  async fetchAll(query: string, limit = 10): Promise<Map<string, ProviderResult>> {
    const results = new Map<string, ProviderResult>();

    await Promise.allSettled(
      this.getAll().map(async (provider) => {
        try {
          const result = await provider.fetchListings(query, limit);
          results.set(provider.retailerCode, result);
        } catch (err) {
          // Provider crashed unexpectedly — wrap in a failed ProviderResult
          results.set(provider.retailerCode, {
            success: false,
            error: err instanceof Error ? err.message : String(err),
            errorCode: "PROVIDER_CRASHED",
            listings: [],
            query,
            fetchedAt: new Date().toISOString(),
            durationMs: 0,
          });
        }
      })
    );

    return results;
  }

  /**
   * Run health checks on all providers that implement healthCheck().
   * Returns a map of retailerCode → boolean (true = healthy).
   */
  async healthCheckAll(): Promise<Map<string, boolean>> {
    const statuses = new Map<string, boolean>();

    await Promise.allSettled(
      this.getAll().map(async (provider) => {
        if (typeof provider.healthCheck === "function") {
          try {
            statuses.set(provider.retailerCode, await provider.healthCheck());
          } catch {
            statuses.set(provider.retailerCode, false);
          }
        } else {
          statuses.set(provider.retailerCode, true); // assume healthy if no probe
        }
      })
    );

    return statuses;
  }
}

// ---------------------------------------------------------------------------
// Bootstrap — register all providers
// ---------------------------------------------------------------------------

export const providerRegistry = new ProviderRegistry();

// 1. Live multi-platform / official retailer APIs (auto-enabled via .env keys)
if (env.SERPAPI_API_KEY) {
  providerRegistry.register(
    new SerpApiShoppingProvider({
      apiKey: env.SERPAPI_API_KEY,
      timeoutMs: env.REQUEST_TIMEOUT_MS,
    })
  );
}

if (env.SEARCHAPI_API_KEY) {
  providerRegistry.register(
    new SearchApiShoppingProvider({
      apiKey: env.SEARCHAPI_API_KEY,
      country: env.SEARCHAPI_GL,
      language: env.SEARCHAPI_HL,
      timeoutMs: env.REQUEST_TIMEOUT_MS,
    })
  );
}

if (env.RAPIDAPI_KEY) {
  providerRegistry.register(
    new RapidApiProductProvider({
      apiKey: env.RAPIDAPI_KEY,
      host: env.RAPIDAPI_PRODUCT_HOST,
      timeoutMs: env.REQUEST_TIMEOUT_MS,
    })
  );
}

if (env.QUICKCOMMERCE_API_KEY) {
  const latitude = Number(env.QUICKCOMMERCE_LAT);
  const longitude = Number(env.QUICKCOMMERCE_LON);
  if (
    env.QUICKCOMMERCE_LAT &&
    env.QUICKCOMMERCE_LON &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude)
  ) {
    providerRegistry.register(
      new QuickCommerceApiProvider({
        apiKey: env.QUICKCOMMERCE_API_KEY,
        platform: env.QUICKCOMMERCE_PLATFORM,
        latitude,
        longitude,
        pincode: env.QUICKCOMMERCE_PINCODE || undefined,
        timeoutMs: env.REQUEST_TIMEOUT_MS,
      })
    );
  } else {
    console.warn(
      "[providers] QuickCommerce API key is set, but valid QUICKCOMMERCE_LAT and QUICKCOMMERCE_LON are required; provider remains disabled."
    );
  }
}

if (env.FLIPKART_AFFILIATE_ID && env.FLIPKART_AFFILIATE_TOKEN) {
  providerRegistry.register(
    new FlipkartAffiliateProvider({
      affiliateId: env.FLIPKART_AFFILIATE_ID,
      affiliateToken: env.FLIPKART_AFFILIATE_TOKEN,
      timeoutMs: env.REQUEST_TIMEOUT_MS,
    })
  );
}

if (env.AMAZON_PA_ACCESS_KEY && env.AMAZON_PA_SECRET_KEY && env.AMAZON_PARTNER_TAG) {
  providerRegistry.register(
    new AmazonPAAPIProvider({
      accessKey: env.AMAZON_PA_ACCESS_KEY,
      secretKey: env.AMAZON_PA_SECRET_KEY,
      partnerTag: env.AMAZON_PARTNER_TAG,
      host: env.AMAZON_PA_HOST,
      region: env.AMAZON_PA_REGION,
      timeoutMs: env.REQUEST_TIMEOUT_MS,
    })
  );
}

// 2. Development / demo providers (isSimulated: true, clearly labelled)
if (env.ENABLE_MOCK_PROVIDER) {
  providerRegistry.register(
    new MockDevProvider({
      retailerCode: "amazon_in_demo",
      displayName: "Amazon India (Demo)",
      jitterFactor: 1.0, // baseline price
    })
  );

  providerRegistry.register(
    new MockDevProvider({
      retailerCode: "flipkart_demo",
      displayName: "Flipkart (Demo)",
      jitterFactor: 0.985, // -1.5 % from baseline
    })
  );

  providerRegistry.register(
    new MockDevProvider({
      retailerCode: "croma_demo",
      displayName: "Croma (Demo)",
      jitterFactor: 1.025, // +2.5 % from baseline
    })
  );

  providerRegistry.register(
    new MockDevProvider({
      retailerCode: "reliance_digital_demo",
      displayName: "Reliance Digital (Demo)",
      jitterFactor: 1.015, // +1.5 % from baseline
    })
  );
}
