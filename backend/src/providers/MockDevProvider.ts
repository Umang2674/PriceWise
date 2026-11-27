/**
 * MockDevProvider — clearly-labelled development / testing provider.
 *
 * Returns deterministic simulated listings for well-known product keywords.
 * Every listing has isSimulated: true and dataSource: "mock".
 *
 * This provider MUST NEVER be presented to users as real price data.
 * The frontend displays a prominent "Demo Data" badge whenever isSimulated is true.
 */

import type { IRetailerProvider, ProviderListing, ProviderResult } from "./IRetailerProvider.js";

// ---------------------------------------------------------------------------
// Simulated catalogue — price ranges chosen to look realistic but are not
// sourced from any real platform.  Numbers are illustrative only.
// ---------------------------------------------------------------------------

interface MockEntry {
  keywords: string[];
  basePrice: number;      // INR
  originalPrice: number;  // INR
  title: (platform: string) => string;
  imageUrl: string;
  sellerName: string;
  availability: "in_stock" | "out_of_stock" | "unknown";
  deliveryInfo: string;
}

const MOCK_CATALOGUE: MockEntry[] = [
  {
    keywords: ["samsung galaxy s24 ultra", "s24 ultra", "galaxy s24 ultra"],
    basePrice: 98499,
    originalPrice: 134999,
    title: (p) => `Samsung Galaxy S24 Ultra 256GB Titanium Gray [${p} Listing — Demo]`,
    imageUrl: "/images/products/s24-ultra.svg",
    sellerName: "RetailerDirect (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: typically delivered in 2–4 days",
  },
  {
    keywords: ["iphone 15", "iphone15", "apple iphone 15"],
    basePrice: 63499,
    originalPrice: 79900,
    title: (p) => `Apple iPhone 15 128GB Black [${p} — Demo]`,
    imageUrl: "/images/products/iphone-15.svg",
    sellerName: "RetailerDirect (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: typically delivered in 1–3 days",
  },
  {
    keywords: ["macbook air m3", "macbook air", "apple macbook"],
    basePrice: 124900,
    originalPrice: 134900,
    title: (p) => `Apple MacBook Air 13-inch M3 16GB 512GB Space Gray [${p} — Demo]`,
    imageUrl: "/images/products/macbook-air-m3.svg",
    sellerName: "AppleAuthorised (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: typically delivered in 3–5 days",
  },
  {
    keywords: ["asus rog g14", "rog zephyrus g14", "asus gaming laptop"],
    basePrice: 149990,
    originalPrice: 174990,
    title: (p) => `ASUS ROG Zephyrus G14 14-inch 3K OLED Ryzen 9 16GB 1TB RTX 4060 [${p} — Demo]`,
    imageUrl: "/images/products/rog-g14.svg",
    sellerName: "ASUSOfficial (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: check platform for delivery estimate",
  },
  {
    keywords: ["sony wh-1000xm5", "sony headphones", "wh1000xm5"],
    basePrice: 25990,
    originalPrice: 34990,
    title: (p) => `Sony WH-1000XM5 Wireless Noise Cancelling Headphones [${p} — Demo]`,
    imageUrl: "/images/products/sony-xm5.svg",
    sellerName: "SonyIndia (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: typically delivered in 2–3 days",
  },
  {
    keywords: ["lg oled c4", "lg c4", "lg oled tv"],
    basePrice: 129990,
    originalPrice: 184990,
    title: (p) => `LG C4 55-inch 4K Smart OLED TV [${p} — Demo]`,
    imageUrl: "/images/products/lg-c4-oled.svg",
    sellerName: "LGRetail (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: check platform for delivery estimate",
  },
  {
    keywords: ["lg 1.5 ton", "lg ac", "dual inverter ac"],
    basePrice: 44490,
    originalPrice: 85990,
    title: (p) => `LG 1.5 Ton 5 Star Dual Inverter Split AC [${p} — Demo]`,
    imageUrl: "/images/products/lg-ac.svg",
    sellerName: "LGRetail (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: check platform for delivery estimate",
  },
  {
    keywords: ["nike air zoom pegasus", "nike pegasus", "nike running shoes"],
    basePrice: 9895,
    originalPrice: 11895,
    title: (p) => `Nike Air Zoom Pegasus 41 Running Shoes [${p} — Demo]`,
    imageUrl: "/images/products/nike-pegasus-41.svg",
    sellerName: "NikeIndia (Demo)",
    availability: "in_stock",
    deliveryInfo: "Demo: typically delivered in 2–4 days",
  },
];

// ---------------------------------------------------------------------------
// Helper: match query against catalogue keywords
// ---------------------------------------------------------------------------

function findMockEntries(query: string): MockEntry[] {
  const q = query.toLowerCase().trim();
  return MOCK_CATALOGUE.filter((entry) =>
    entry.keywords.some((kw) => q.includes(kw) || kw.includes(q.split(" ")[0]!))
  );
}

// ---------------------------------------------------------------------------
// Simulated network delay — makes dev UX realistic
// ---------------------------------------------------------------------------

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// MockDevProvider implementation
// ---------------------------------------------------------------------------

export class MockDevProvider implements IRetailerProvider {
  readonly retailerCode: string;
  readonly displayName: string;
  readonly isSimulated = true as const;

  /** Small price jitter ±3 % so different mock retailers show different prices */
  private readonly jitterFactor: number;

  constructor(opts: { retailerCode: string; displayName: string; jitterFactor?: number }) {
    this.retailerCode = opts.retailerCode;
    this.displayName = opts.displayName;
    this.jitterFactor = opts.jitterFactor ?? 1.0;
  }

  async fetchListings(query: string, limit = 10): Promise<ProviderResult> {
    const fetchedAt = new Date().toISOString();
    const start = Date.now();

    // Simulate network round-trip (50–200 ms)
    await sleep(50 + Math.random() * 150);

    try {
      const matched = findMockEntries(query).slice(0, limit);

      const listings: ProviderListing[] = matched.map((entry): ProviderListing => {
        const jitteredPrice = Math.round(entry.basePrice * this.jitterFactor);
        const disc = Math.round(((entry.originalPrice - jitteredPrice) / entry.originalPrice) * 100);

        return {
          retailerCode: this.retailerCode,
          title: entry.title(this.displayName),
          url: `https://example.com/demo/${this.retailerCode}/${entry.keywords[0]!.replace(/\s+/g, "-")}`,
          currentPrice: jitteredPrice,
          originalPrice: entry.originalPrice,
          discountPercentage: disc > 0 ? disc : null,
          imageUrl: entry.imageUrl,
          sellerName: entry.sellerName,
          availability: entry.availability,
          deliveryInfo: entry.deliveryInfo,
          fetchedAt,
          isSimulated: true,
          dataSource: "mock",
        };
      });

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
        errorCode: "MOCK_ERROR",
        listings: [],
        query,
        fetchedAt,
        durationMs: Date.now() - start,
      };
    }
  }

  async healthCheck(): Promise<boolean> {
    // Mock provider is always healthy
    return true;
  }
}
