import { connectDatabase, disconnectDatabase } from "../config/db.js";
import {
  IRetailer,
  PriceHistory,
  Product,
  ProductCategory,
  ProductVariant,
  Retailer,
  RetailerListing,
} from "../models/index.js";

interface SeedListingInput {
  retailerCode: string;
  externalProductId: string;
  title: string;
  url: string;
  currentPrice: number | null;
  originalPrice: number | null;
  sellerName: string;
  sellerRating: number;
  freeDelivery: boolean;
  estimatedDays: string;
  availability: "in_stock" | "out_of_stock" | "limited" | "unavailable";
  matchConfidence: number;
}

interface SeedProductInput {
  name: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  modelNumber: string;
  matchingKey: string;
  primaryImage: string;
  description: string;
  specifications: Record<string, string>;
  variants: Array<{
    skuName: string;
    attributes: { ram?: string; storage?: string; color?: string; size?: string };
    gtinOrAsin: string;
    listings: SeedListingInput[];
  }>;
}

const DEMO_RETAILERS = [
  {
    code: "amazon_in_demo",
    name: "Amazon India (Demo)",
    baseUrl: "https://example.invalid/amazon-in",
    sourceType: "mock" as const,
    reliabilityScore: 0.94,
    healthStatus: "healthy" as const,
  },
  {
    code: "flipkart_demo",
    name: "Flipkart (Demo)",
    baseUrl: "https://example.invalid/flipkart",
    sourceType: "mock" as const,
    reliabilityScore: 0.91,
    healthStatus: "healthy" as const,
  },
  {
    code: "croma_demo",
    name: "Croma (Demo)",
    baseUrl: "https://example.invalid/croma",
    sourceType: "mock" as const,
    reliabilityScore: 0.89,
    healthStatus: "healthy" as const,
  },
  {
    code: "reliance_digital_demo",
    name: "Reliance Digital (Demo)",
    baseUrl: "https://example.invalid/reliance-digital",
    sourceType: "mock" as const,
    reliabilityScore: 0.86,
    healthStatus: "degraded" as const,
  },
];

const DEMO_PRODUCTS: SeedProductInput[] = [
  {
    name: "Samsung Galaxy S24 Ultra",
    slug: "samsung-galaxy-s24-ultra",
    brand: "Samsung",
    category: "Smartphones",
    modelNumber: "SM-S928B",
    matchingKey: "samsung-galaxy-s24-ultra",
    primaryImage: "/images/products/s24-ultra.svg",
    description:
      "Flagship Titanium smartphone featuring Snapdragon 8 Gen 3, 200MP quad camera, and integrated S Pen.",
    specifications: {
      Display: "6.8-inch QHD+ Dynamic AMOLED 2X (120Hz)",
      Processor: "Snapdragon 8 Gen 3 Mobile Platform",
      Camera: "200MP + 50MP + 12MP + 10MP",
      Battery: "5000 mAh with 45W Fast Charging",
    },
    variants: [
      {
        skuName: "12GB RAM / 256GB / Titanium Gray",
        attributes: { ram: "12GB", storage: "256GB", color: "Titanium Gray" },
        gtinOrAsin: "SM-S928B-256-GRY",
        listings: [
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-S24U-256",
            title: "Samsung Galaxy S24 Ultra 5G (Titanium Gray, 256 GB) (12 GB RAM)",
            url: "https://example.invalid/flipkart/s24u-256",
            currentPrice: 98499,
            originalPrice: 129999,
            sellerName: "SuperComNet",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 97,
          },
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-S24U-256",
            title: "Samsung Galaxy S24 Ultra 256GB Titanium Gray 12GB",
            url: "https://example.invalid/amazon/s24u-256",
            currentPrice: 99999,
            originalPrice: 129999,
            sellerName: "Appario Retail",
            sellerRating: 4.8,
            freeDelivery: true,
            estimatedDays: "1 day",
            availability: "in_stock",
            matchConfidence: 96,
          },
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-S24U-256",
            title: "Samsung S24 Ultra 12GB 256GB Titanium Gray",
            url: "https://example.invalid/croma/s24u-256",
            currentPrice: 102000,
            originalPrice: 129999,
            sellerName: "Croma Official",
            sellerRating: 4.5,
            freeDelivery: true,
            estimatedDays: "3 days",
            availability: "in_stock",
            matchConfidence: 94,
          },
          {
            retailerCode: "reliance_digital_demo",
            externalProductId: "RD-S24U-256",
            title: "Samsung Galaxy S24 Ultra 256 GB",
            url: "https://example.invalid/reliance/s24u-256",
            currentPrice: null,
            originalPrice: null,
            sellerName: "Reliance Retail",
            sellerRating: 4.3,
            freeDelivery: false,
            estimatedDays: "Unavailable",
            availability: "unavailable",
            matchConfidence: 91,
          },
        ],
      },
      {
        skuName: "12GB RAM / 512GB / Titanium Black",
        attributes: { ram: "12GB", storage: "512GB", color: "Titanium Black" },
        gtinOrAsin: "SM-S928B-512-BLK",
        listings: [
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-S24U-512",
            title: "Samsung Galaxy S24 Ultra 512GB Titanium Black",
            url: "https://example.invalid/amazon/s24u-512",
            currentPrice: 112999,
            originalPrice: 139999,
            sellerName: "Appario Retail",
            sellerRating: 4.8,
            freeDelivery: true,
            estimatedDays: "1 day",
            availability: "in_stock",
            matchConfidence: 97,
          },
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-S24U-512",
            title: "Samsung Galaxy S24 Ultra 12GB 512GB Black",
            url: "https://example.invalid/croma/s24u-512",
            currentPrice: 114999,
            originalPrice: 139999,
            sellerName: "Croma Official",
            sellerRating: 4.5,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "limited",
            matchConfidence: 93,
          },
        ],
      },
    ],
  },
  {
    name: "Apple iPhone 15",
    slug: "apple-iphone-15",
    brand: "Apple",
    category: "Smartphones",
    modelNumber: "A3090",
    matchingKey: "apple-iphone-15",
    primaryImage: "/images/products/iphone-15.svg",
    description:
      "6.1-inch Super Retina XDR display smartphone powered by A16 Bionic with USB-C and 48MP main camera.",
    specifications: {
      Display: "6.1-inch Super Retina XDR OLED",
      Processor: "Apple A16 Bionic",
      Camera: "48MP Main + 12MP Ultra Wide",
      Port: "USB-C",
    },
    variants: [
      {
        skuName: "128GB / Black",
        attributes: { storage: "128GB", color: "Black" },
        gtinOrAsin: "IPH15-128-BLK",
        listings: [
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-IPH15-128",
            title: "Apple iPhone 15 (Black, 128 GB)",
            url: "https://example.invalid/flipkart/iphone15-128",
            currentPrice: 61999,
            originalPrice: 79900,
            sellerName: "NGIVR Retail",
            sellerRating: 4.7,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 98,
          },
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-IPH15-128",
            title: "Apple iPhone 15 (128 GB) - Black",
            url: "https://example.invalid/amazon/iphone15-128",
            currentPrice: 63499,
            originalPrice: 79900,
            sellerName: "Appario Retail",
            sellerRating: 4.8,
            freeDelivery: true,
            estimatedDays: "1 day",
            availability: "in_stock",
            matchConfidence: 98,
          },
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-IPH15-128",
            title: "Apple iPhone 15 128GB Black",
            url: "https://example.invalid/croma/iphone15-128",
            currentPrice: 64900,
            originalPrice: 79900,
            sellerName: "Croma Official",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 96,
          },
        ],
      },
    ],
  },
  {
    name: "Apple MacBook Air M3 13-inch",
    slug: "apple-macbook-air-m3-13",
    brand: "Apple",
    category: "Laptops",
    modelNumber: "MRXN3HN/A",
    matchingKey: "apple-macbook-air-m3-13",
    primaryImage: "/images/products/macbook-air-m3.svg",
    description:
      "Ultra-thin 13.6-inch Liquid Retina laptop powered by Apple M3 chip with up to 18 hours battery life.",
    specifications: {
      Display: "13.6-inch Liquid Retina",
      Processor: "Apple M3 8-Core CPU",
      Memory: "16GB Unified Memory",
      Storage: "512GB SSD",
    },
    variants: [
      {
        skuName: "16GB / 512GB SSD / Space Gray",
        attributes: { ram: "16GB", storage: "512GB", color: "Space Gray" },
        gtinOrAsin: "MBA-M3-16-512",
        listings: [
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-MBA-M3",
            title: "Apple MacBook Air 13-inch M3 16GB RAM 512GB SSD Space Gray",
            url: "https://example.invalid/amazon/mba-m3",
            currentPrice: 124900,
            originalPrice: 134900,
            sellerName: "Appario Retail",
            sellerRating: 4.9,
            freeDelivery: true,
            estimatedDays: "1 day",
            availability: "in_stock",
            matchConfidence: 96,
          },
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-MBA-M3",
            title: "Apple MacBook Air M3 13.6 inch 16GB/512GB Space Grey",
            url: "https://example.invalid/croma/mba-m3",
            currentPrice: 126500,
            originalPrice: 134900,
            sellerName: "Croma Official",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 95,
          },
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-MBA-M3",
            title: "Apple MacBook Air M3 (16 GB/512 GB SSD/macOS)",
            url: "https://example.invalid/flipkart/mba-m3",
            currentPrice: 123990,
            originalPrice: 134900,
            sellerName: "Treasure Haul",
            sellerRating: 4.4,
            freeDelivery: true,
            estimatedDays: "3 days",
            availability: "in_stock",
            matchConfidence: 94,
          },
        ],
      },
    ],
  },
  {
    name: "ASUS ROG Zephyrus G14",
    slug: "asus-rog-zephyrus-g14",
    brand: "ASUS",
    category: "Laptops",
    modelNumber: "GA403UV",
    matchingKey: "asus-rog-zephyrus-g14",
    primaryImage: "/images/products/rog-g14.svg",
    description:
      "14-inch 3K OLED gaming & creator ultraportable laptop with Ryzen 9 and RTX 4060 graphics.",
    specifications: {
      Display: "14-inch 3K 120Hz OLED",
      Processor: "AMD Ryzen 9 8945HS",
      Graphics: "NVIDIA GeForce RTX 4060 8GB",
      Memory: "16GB LPDDR5X",
    },
    variants: [
      {
        skuName: "16GB / 1TB SSD / Eclipse Gray",
        attributes: { ram: "16GB", storage: "1TB", color: "Eclipse Gray" },
        gtinOrAsin: "GA403UV-16-1TB",
        listings: [
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-G14",
            title: "ASUS ROG Zephyrus G14 14-inch 3K OLED Ryzen 9 16GB 1TB RTX 4060",
            url: "https://example.invalid/amazon/rog-g14",
            currentPrice: 149990,
            originalPrice: 174990,
            sellerName: "Appario Retail",
            sellerRating: 4.7,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 95,
          },
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-G14",
            title: "ASUS ROG Zephyrus G14 Ryzen 9 16GB/1TB SSD RTX 4060",
            url: "https://example.invalid/flipkart/rog-g14",
            currentPrice: 152990,
            originalPrice: 174990,
            sellerName: "RetailNet",
            sellerRating: 4.5,
            freeDelivery: true,
            estimatedDays: "3 days",
            availability: "in_stock",
            matchConfidence: 93,
          },
        ],
      },
    ],
  },
  {
    name: "Sony WH-1000XM5 Wireless Headphones",
    slug: "sony-wh-1000xm5",
    brand: "Sony",
    category: "Accessories",
    modelNumber: "WH1000XM5",
    matchingKey: "sony-wh-1000xm5",
    primaryImage: "/images/products/sony-xm5.svg",
    description:
      "Industry-leading noise canceling wireless headphones with 8 microphones and 30-hour battery life.",
    specifications: {
      Type: "Over-Ear Wireless ANC",
      Battery: "Up to 30 Hours",
      Drivers: "30mm Carbon Fiber",
      Connectivity: "Bluetooth 5.2 Multipoint",
    },
    variants: [
      {
        skuName: "Midnight Black",
        attributes: { color: "Black" },
        gtinOrAsin: "WH1000XM5-BLK",
        listings: [
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-XM5",
            title: "Sony WH-1000XM5 Wireless Active Noise Cancelling Headphones Black",
            url: "https://example.invalid/amazon/xm5",
            currentPrice: 25990,
            originalPrice: 34990,
            sellerName: "Appario Retail",
            sellerRating: 4.8,
            freeDelivery: true,
            estimatedDays: "1 day",
            availability: "in_stock",
            matchConfidence: 98,
          },
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-XM5",
            title: "Sony WH-1000XM5 Over-Ear ANC Headphones Black",
            url: "https://example.invalid/croma/xm5",
            currentPrice: 27490,
            originalPrice: 34990,
            sellerName: "Croma Official",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 95,
          },
        ],
      },
    ],
  },
  {
    name: "LG C4 55-inch 4K Smart OLED TV",
    slug: "lg-c4-55-4k-oled-tv",
    brand: "LG",
    category: "Electronics",
    modelNumber: "OLED55C4PSA",
    matchingKey: "lg-oled55c4psa",
    primaryImage: "/images/products/lg-c4-oled.svg",
    description:
      "4K evo OLED TV with Alpha 9 AI Processor Gen7, Dolby Vision, and 144Hz gaming support.",
    specifications: {
      Display: "55-inch 4K OLED evo (120Hz/144Hz)",
      Processor: "Alpha 9 AI Processor 4K Gen7",
      Audio: "40W 2.2Ch Dolby Atmos",
      OS: "webOS 24",
    },
    variants: [
      {
        skuName: "55-inch / Umber Black",
        attributes: { size: "55-inch", color: "Black" },
        gtinOrAsin: "OLED55C4PSA",
        listings: [
          {
            retailerCode: "croma_demo",
            externalProductId: "CRM-LGC4-55",
            title: "LG C4 55 inch 4K Smart OLED TV OLED55C4PSA",
            url: "https://example.invalid/croma/lg-c4-55",
            currentPrice: 129990,
            originalPrice: 184990,
            sellerName: "Croma Official",
            sellerRating: 4.7,
            freeDelivery: true,
            estimatedDays: "3 days",
            availability: "in_stock",
            matchConfidence: 96,
          },
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-LGC4-55",
            title: "LG 139 cm (55 inches) C4 4K Ultra HD Smart OLED evo TV",
            url: "https://example.invalid/amazon/lg-c4-55",
            currentPrice: 132990,
            originalPrice: 184990,
            sellerName: "DAWNTECH Electronics",
            sellerRating: 4.5,
            freeDelivery: true,
            estimatedDays: "4 days",
            availability: "in_stock",
            matchConfidence: 93,
          },
        ],
      },
    ],
  },
  {
    name: "LG 1.5 Ton 5 Star Dual Inverter Split AC",
    slug: "lg-1-5-ton-5-star-dual-inverter-ac",
    brand: "LG",
    category: "Home Appliances",
    modelNumber: "TS-Q19YNZE",
    matchingKey: "lg-ts-q19ynze",
    primaryImage: "/images/products/lg-ac.svg",
    description:
      "AI Convertible 6-in-1 Dual Inverter Split AC with Viraat Mode and HD Filter.",
    specifications: {
      Capacity: "1.5 Ton",
      EnergyRating: "5 Star BEE",
      Compressor: "Dual Inverter",
      Condenser: "100% Copper with Ocean Black Protection",
    },
    variants: [
      {
        skuName: "1.5 Ton / White",
        attributes: { size: "1.5 Ton", color: "White" },
        gtinOrAsin: "TS-Q19YNZE",
        listings: [
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-LGAC-15",
            title: "LG AI Convertible 6-in-1 1.5 Ton 5 Star Split Dual Inverter AC",
            url: "https://example.invalid/flipkart/lg-ac",
            currentPrice: 44490,
            originalPrice: 85990,
            sellerName: "OmniTechRetail",
            sellerRating: 4.5,
            freeDelivery: true,
            estimatedDays: "4 days",
            availability: "in_stock",
            matchConfidence: 95,
          },
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-LGAC-15",
            title: "LG 1.5 Ton 5 Star DUAL Inverter Split AC TS-Q19YNZE",
            url: "https://example.invalid/amazon/lg-ac",
            currentPrice: 45990,
            originalPrice: 85990,
            sellerName: "DAWNTECH Electronics",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 96,
          },
        ],
      },
    ],
  },
  {
    name: "Nike Air Zoom Pegasus 41 Running Shoes",
    slug: "nike-air-zoom-pegasus-41",
    brand: "Nike",
    category: "Fashion",
    modelNumber: "FD2722",
    matchingKey: "nike-pegasus-41",
    primaryImage: "/images/products/nike-pegasus-41.svg",
    description:
      "Responsive everyday road running shoes with dual Air Zoom units and ReactX foam midsole.",
    specifications: {
      Midsole: "ReactX Foam + Dual Air Zoom",
      Upper: "Engineered Breathable Mesh",
      UseCase: "Road Running",
    },
    variants: [
      {
        skuName: "UK 9 / Black-White",
        attributes: { size: "UK 9", color: "Black/White" },
        gtinOrAsin: "FD2722-001-UK9",
        listings: [
          {
            retailerCode: "flipkart_demo",
            externalProductId: "FK-PEG41-9",
            title: "Nike Pegasus 41 Running Shoes For Men (Black)",
            url: "https://example.invalid/flipkart/peg41",
            currentPrice: 9895,
            originalPrice: 11895,
            sellerName: "Nike India Official",
            sellerRating: 4.7,
            freeDelivery: true,
            estimatedDays: "3 days",
            availability: "in_stock",
            matchConfidence: 94,
          },
          {
            retailerCode: "amazon_in_demo",
            externalProductId: "AMZ-PEG41-9",
            title: "Nike Men's Air Zoom Pegasus 41 Road Running Shoe UK 9",
            url: "https://example.invalid/amazon/peg41",
            currentPrice: 10495,
            originalPrice: 11895,
            sellerName: "Cocoblu Retail",
            sellerRating: 4.6,
            freeDelivery: true,
            estimatedDays: "2 days",
            availability: "in_stock",
            matchConfidence: 95,
          },
        ],
      },
    ],
  },
];

export async function seedDemoCatalog(): Promise<{
  retailers: number;
  products: number;
  variants: number;
  listings: number;
}> {
  const retailerMap = new Map<string, IRetailer>();

  for (const r of DEMO_RETAILERS) {
    const doc = await Retailer.findOneAndUpdate(
      { code: r.code },
      { ...r, isEnabled: true, lastCheckedAt: new Date() },
      { upsert: true, new: true }
    );
    retailerMap.set(r.code, doc);
  }

  let productCount = 0;
  let variantCount = 0;
  let listingCount = 0;

  for (const p of DEMO_PRODUCTS) {
    const productDoc = await Product.findOneAndUpdate(
      { slug: p.slug },
      {
        name: p.name,
        slug: p.slug,
        brand: p.brand,
        category: p.category,
        modelNumber: p.modelNumber,
        matchingKey: p.matchingKey,
        primaryImage: p.primaryImage,
        description: p.description,
        specifications: p.specifications,
        status: "active",
      },
      { upsert: true, new: true }
    );
    productCount += 1;

    for (const v of p.variants) {
      const prices = v.listings
        .map((l) => l.currentPrice)
        .filter((val): val is number => val !== null);

      const variantDoc = await ProductVariant.findOneAndUpdate(
        { productId: productDoc._id, skuName: v.skuName },
        {
          productId: productDoc._id,
          skuName: v.skuName,
          attributes: v.attributes,
          gtinOrAsin: v.gtinOrAsin,
          lowestCurrentPrice: prices.length > 0 ? Math.min(...prices) : undefined,
          highestCurrentPrice: prices.length > 0 ? Math.max(...prices) : undefined,
          lastUpdatedAt: new Date(),
        },
        { upsert: true, new: true }
      );
      variantCount += 1;

      for (const l of v.listings) {
        const retailerDoc = retailerMap.get(l.retailerCode);
        if (!retailerDoc) continue;

        const discountPercent =
          l.currentPrice !== null && l.originalPrice && l.originalPrice > l.currentPrice
            ? Math.round(((l.originalPrice - l.currentPrice) / l.originalPrice) * 100)
            : 0;

        const listingDoc = await RetailerListing.findOneAndUpdate(
          { retailerId: retailerDoc._id, externalProductId: l.externalProductId },
          {
            variantId: variantDoc._id,
            retailerId: retailerDoc._id,
            externalProductId: l.externalProductId,
            title: l.title,
            url: l.url,
            imageUrl: p.primaryImage,
            currentPrice: l.currentPrice,
            originalPrice: l.originalPrice,
            discountPercent,
            currency: "INR",
            sellerName: l.sellerName,
            sellerRating: l.sellerRating,
            deliveryInfo: {
              freeDelivery: l.freeDelivery,
              estimatedDays: l.estimatedDays,
              cost: l.freeDelivery ? 0 : 99,
            },
            availability: l.availability,
            matchConfidence: l.matchConfidence,
            matchStatus: "auto_verified",
            isSimulated: true,
            lastVerifiedAt: new Date(),
          },
          { upsert: true, new: true }
        );
        listingCount += 1;

        if (l.currentPrice !== null) {
          const existingObs = await PriceHistory.countDocuments({
            listingId: listingDoc._id,
          });
          if (existingObs === 0) {
            // Seed clearly marked simulated demo history points across 30 days
            const offsets = [30, 21, 14, 7, 3, 0];
            const multipliers = [1.06, 1.04, 1.03, 1.01, 1.02, 1.0];
            const docs = offsets.map((daysAgo, idx) => ({
              variantId: variantDoc._id,
              retailerId: retailerDoc._id,
              listingId: listingDoc._id,
              price: Math.round(l.currentPrice! * multipliers[idx]),
              originalPrice: l.originalPrice,
              availability: l.availability,
              dataSource: "mock" as const,
              verificationStatus: "simulated" as const,
              recordedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
            }));
            await PriceHistory.insertMany(docs);
          }
        }
      }
    }
  }

  return {
    retailers: retailerMap.size,
    products: productCount,
    variants: variantCount,
    listings: listingCount,
  };
}

const isCliEntry = process.argv[1]?.includes("demoCatalog.seed");
if (isCliEntry) {
  connectDatabase()
    .then(async () => {
      const summary = await seedDemoCatalog();
      console.log("[SEED] Demo catalog seeded (isSimulated: true):", summary);
      await disconnectDatabase();
      process.exit(0);
    })
    .catch((err) => {
      console.error("[SEED] Failed:", err);
      process.exit(1);
    });
}
