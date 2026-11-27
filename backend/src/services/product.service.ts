import mongoose, { FilterQuery, Types } from "mongoose";
import { IProduct, Product, ProductCategory } from "../models/Product.model.js";
import { IProductVariant, ProductVariant } from "../models/ProductVariant.model.js";
import { IRetailer } from "../models/Retailer.model.js";
import { RetailerListing } from "../models/RetailerListing.model.js";
import { SearchHistory } from "../models/SearchHistory.model.js";
import { ApiError } from "../utils/apiError.js";
import { appCache } from "../utils/cache.js";

export interface ProductSearchParams {
  q?: string;
  category?: ProductCategory;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sort: "relevance" | "price_asc" | "price_desc" | "newest";
  page: number;
  limit: number;
}

export interface ProductCardDto {
  id: string;
  name: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  modelNumber?: string;
  primaryImage?: string;
  defaultVariantId?: string;
  defaultSkuName?: string;
  lowestPrice: number | null;
  highestPrice: number | null;
  offerCount: number;
  isSimulatedData: boolean;
  hasLiveData: boolean;
  productRating: number | null;
  productRatingCount: number | null;
  ratingSource: string | null;
  lastUpdatedAt?: Date;
}

export interface SearchProductsResult {
  items: ProductCardDto[];
  facets: {
    categories: string[];
    brands: string[];
  };
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeSpecifications(
  specs: Map<string, string> | Record<string, string> | undefined
): Record<string, string> {
  if (!specs) return {};
  if (specs instanceof Map) {
    return Object.fromEntries(specs.entries());
  }
  return { ...specs };
}

export async function searchProducts(
  params: ProductSearchParams,
  userId?: string
): Promise<SearchProductsResult> {
  const cacheKey = `products:search:${JSON.stringify(params)}`;
  const cached = appCache.get<SearchProductsResult>(cacheKey);

  if (cached) {
    if (params.q && userId) {
      void SearchHistory.create({
        userId: new Types.ObjectId(userId),
        query: params.q,
        filters: {
          category: params.category,
          brand: params.brand,
          minPrice: params.minPrice,
          maxPrice: params.maxPrice,
        },
        resultCount: cached.meta.total,
      }).catch(() => undefined);
    }
    return cached;
  }

  const productFilter: FilterQuery<IProduct> = { status: "active" };

  if (params.category) {
    productFilter.category = params.category;
  }

  if (params.brand) {
    productFilter.brand = new RegExp(`^${escapeRegex(params.brand)}$`, "i");
  }

  if (params.q) {
    const regex = new RegExp(escapeRegex(params.q), "i");
    productFilter.$or = [
      { name: regex },
      { brand: regex },
      { modelNumber: regex },
      { description: regex },
    ];
  }

  const matchingProducts = await Product.find(productFilter).lean();

  const productIds = matchingProducts.map((p) => p._id);
  const variants = await ProductVariant.find({
    productId: { $in: productIds },
  }).lean();

  const variantIds = variants.map((v) => v._id);
  const listings = await RetailerListing.find({
    variantId: { $in: variantIds },
    matchStatus: { $ne: "rejected" },
  }).lean();

  // Group listings by variantId
  const listingsByVariant = new Map<string, typeof listings>();
  for (const listing of listings) {
    const key = listing.variantId.toString();
    const arr = listingsByVariant.get(key) ?? [];
    arr.push(listing);
    listingsByVariant.set(key, arr);
  }

  // Group variants by productId
  const variantsByProduct = new Map<string, typeof variants>();
  for (const variant of variants) {
    const key = variant.productId.toString();
    const arr = variantsByProduct.get(key) ?? [];
    arr.push(variant);
    variantsByProduct.set(key, arr);
  }

  let items: ProductCardDto[] = matchingProducts.map((product) => {
    const productVariants = variantsByProduct.get(product._id.toString()) ?? [];
    const primaryVariant = productVariants[0];

    const allListings = productVariants.flatMap(
      (variant) => listingsByVariant.get(variant._id.toString()) ?? []
    );
    const liveListings = allListings.filter((listing) => !listing.isSimulated);
    const displayedListings = liveListings.length > 0 ? liveListings : allListings;
    let lowestPrice: number | null = null;
    let highestPrice: number | null = null;
    const offerCount = displayedListings.length;
    const isSimulatedData =
      displayedListings.length > 0 && displayedListings.every((listing) => listing.isSimulated);
    const ratingListing = [...displayedListings]
      .filter(
        (listing) =>
          typeof listing.productRating === "number" &&
          typeof listing.productRatingCount === "number"
      )
      .sort((left, right) => (right.productRatingCount ?? 0) - (left.productRatingCount ?? 0))[0];
    let lastUpdatedAt: Date | undefined;

    for (const listing of displayedListings) {
      if (listing.lastVerifiedAt && (!lastUpdatedAt || listing.lastVerifiedAt > lastUpdatedAt)) {
        lastUpdatedAt = listing.lastVerifiedAt;
      }
      if (
        listing.availability !== "unavailable" &&
        listing.availability !== "out_of_stock" &&
        listing.currentPrice !== null
      ) {
        if (lowestPrice === null || listing.currentPrice < lowestPrice) {
          lowestPrice = listing.currentPrice;
        }
        if (highestPrice === null || listing.currentPrice > highestPrice) {
          highestPrice = listing.currentPrice;
        }
      }
    }

    return {
      id: product._id.toString(),
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      category: product.category,
      modelNumber: product.modelNumber,
      primaryImage: product.primaryImage,
      defaultVariantId: primaryVariant?._id.toString(),
      defaultSkuName: primaryVariant?.skuName,
      lowestPrice,
      highestPrice,
      offerCount,
      isSimulatedData,
      hasLiveData: liveListings.length > 0,
      productRating: ratingListing?.productRating ?? null,
      productRatingCount: ratingListing?.productRatingCount ?? null,
      ratingSource: ratingListing?.ratingSource ?? null,
      lastUpdatedAt: lastUpdatedAt ?? product.updatedAt,
    };
  });

  // Apply price range filters against computed lowestPrice
  if (params.minPrice !== undefined) {
    items = items.filter(
      (item) => item.lowestPrice !== null && item.lowestPrice >= params.minPrice!
    );
  }
  if (params.maxPrice !== undefined) {
    items = items.filter(
      (item) => item.lowestPrice !== null && item.lowestPrice <= params.maxPrice!
    );
  }

  // Sort results
  if (params.sort === "price_asc") {
    items.sort((a, b) => {
      if (a.lowestPrice === null) return 1;
      if (b.lowestPrice === null) return -1;
      return a.lowestPrice - b.lowestPrice;
    });
  } else if (params.sort === "price_desc") {
    items.sort((a, b) => {
      if (a.lowestPrice === null) return 1;
      if (b.lowestPrice === null) return -1;
      return b.lowestPrice - a.lowestPrice;
    });
  } else if (params.sort === "newest") {
    items.sort((a, b) => {
      const ta = a.lastUpdatedAt ? new Date(a.lastUpdatedAt).getTime() : 0;
      const tb = b.lastUpdatedAt ? new Date(b.lastUpdatedAt).getTime() : 0;
      return tb - ta;
    });
  } else if (params.q) {
    const qLower = params.q.toLowerCase();
    items.sort((a, b) => {
      const aStarts = a.name.toLowerCase().startsWith(qLower) ? 1 : 0;
      const bStarts = b.name.toLowerCase().startsWith(qLower) ? 1 : 0;
      return bStarts - aStarts;
    });
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / params.limit));
  const startIndex = (params.page - 1) * params.limit;
  const paginatedItems = items.slice(startIndex, startIndex + params.limit);

  // Facets from all active products
  const [allCategories, allBrands] = await Promise.all([
    Product.distinct("category", { status: "active" }),
    Product.distinct("brand", { status: "active" }),
  ]);

  const result: SearchProductsResult = {
    items: paginatedItems,
    facets: {
      categories: allCategories.sort(),
      brands: allBrands.sort(),
    },
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages,
    },
  };

  appCache.set(cacheKey, result);

  if (params.q) {
    await SearchHistory.create({
      ...(userId ? { userId: new Types.ObjectId(userId) } : {}),
      query: params.q,
      filters: {
        category: params.category,
        brand: params.brand,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
      },
      resultCount: total,
    });
  }

  return result;
}

export async function getSearchSuggestions(q: string, limit = 6) {
  const regex = new RegExp(escapeRegex(q), "i");
  const products = await Product.find({
    status: "active",
    $or: [{ name: regex }, { brand: regex }, { modelNumber: regex }],
  })
    .select("name slug brand category primaryImage")
    .limit(limit)
    .lean();

  return products.map((p) => ({
    id: p._id.toString(),
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    category: p.category,
    primaryImage: p.primaryImage,
  }));
}

export async function getRecentSearches(userId: string, limit = 8) {
  const history = await SearchHistory.find({
    userId: new Types.ObjectId(userId),
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  const seen = new Set<string>();
  const unique: Array<{ query: string; createdAt: Date; resultCount: number }> = [];
  for (const item of history) {
    const normalized = item.query.toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      unique.push({
        query: item.query,
        createdAt: item.createdAt,
        resultCount: item.resultCount,
      });
      if (unique.length >= limit) break;
    }
  }
  return unique;
}

async function resolveProduct(idOrSlug: string) {
  const query = mongoose.isValidObjectId(idOrSlug)
    ? { _id: new Types.ObjectId(idOrSlug), status: "active" }
    : { slug: idOrSlug.toLowerCase(), status: "active" };

  const product = await Product.findOne(query).lean();
  if (!product) {
    throw ApiError.notFound("Product not found");
  }
  return product;
}

export async function getProductComparison(idOrSlug: string, variantId?: string) {
  const product = await resolveProduct(idOrSlug);
  const variants = await ProductVariant.find({ productId: product._id })
    .sort({ lowestCurrentPrice: 1, createdAt: 1 })
    .lean();

  if (variants.length === 0) {
    return {
      productId: product._id.toString(),
      productName: product.name,
      variant: null,
      offers: [],
      lowestPrice: null,
      highestPrice: null,
      availableCount: 0,
      unavailableCount: 0,
      hasSimulatedData: false,
    };
  }

  let selectedVariant: IProductVariant | (typeof variants)[number] | undefined;
  if (variantId) {
    if (!mongoose.isValidObjectId(variantId)) {
      throw ApiError.badRequest("Invalid variantId");
    }
    selectedVariant = variants.find((v) => v._id.toString() === variantId);
    if (!selectedVariant) {
      throw ApiError.notFound("Requested product variant was not found");
    }
  } else {
    selectedVariant = variants[0];
  }

  const rawListings = await RetailerListing.find({
    variantId: selectedVariant._id,
    matchStatus: { $ne: "rejected" },
  })
    .populate<{ retailerId: IRetailer }>("retailerId")
    .lean();

  const offers = rawListings
    .map((listing) => {
      const retailer = listing.retailerId;
      return {
        listingId: listing._id.toString(),
        retailerId: retailer?._id?.toString() ?? "",
        retailerCode: retailer?.code ?? "unknown",
        retailerName: retailer?.name ?? "Unknown Retailer",
        sourceType: retailer?.sourceType ?? "mock",
        retailerHealth: retailer?.healthStatus ?? "healthy",
        reliabilityScore: retailer?.reliabilityScore ?? 0.8,
        title: listing.title,
        url: listing.url,
        imageUrl: listing.imageUrl,
        currentPrice: listing.currentPrice,
        originalPrice: listing.originalPrice ?? null,
        discountPercent: listing.discountPercent ?? null,
        currency: listing.currency,
        sellerName: listing.sellerName ?? null,
        sellerRating: listing.sellerRating ?? null,
        productRating: listing.productRating ?? null,
        productRatingCount: listing.productRatingCount ?? null,
        ratingSource: listing.ratingSource ?? null,
        deliveryInfo: listing.deliveryInfo ?? null,
        availability: listing.availability,
        matchConfidence: listing.matchConfidence,
        matchStatus: listing.matchStatus,
        isSimulated: listing.isSimulated,
        lastVerifiedAt: listing.lastVerifiedAt,
      };
    })
    .sort((a, b) => {
      const aBuyable = a.availability !== "unavailable" && a.currentPrice !== null;
      const bBuyable = b.availability !== "unavailable" && b.currentPrice !== null;
      if (aBuyable && !bBuyable) return -1;
      if (!aBuyable && bBuyable) return 1;
      if (!aBuyable && !bBuyable) return 0;
      return (a.currentPrice ?? Infinity) - (b.currentPrice ?? Infinity);
    });

  const liveOffers = offers.filter((offer) => !offer.isSimulated);
  const priceOffers = liveOffers.length > 0 ? liveOffers : offers;
  const buyablePrices = priceOffers
    .filter(
      (offer) =>
        offer.availability === "in_stock" ||
        offer.availability === "limited" ||
        offer.availability === "unknown"
    )
    .map((o) => o.currentPrice)
    .filter((p): p is number => p !== null);

  return {
    productId: product._id.toString(),
    productName: product.name,
    variant: {
      id: selectedVariant._id.toString(),
      skuName: selectedVariant.skuName,
      attributes: selectedVariant.attributes,
      gtinOrAsin: selectedVariant.gtinOrAsin,
    },
    offers,
    lowestPrice: buyablePrices.length > 0 ? Math.min(...buyablePrices) : null,
    highestPrice: buyablePrices.length > 0 ? Math.max(...buyablePrices) : null,
    availableCount: priceOffers.filter((o) => o.availability !== "unavailable").length,
    unavailableCount: priceOffers.filter((o) => o.availability === "unavailable").length,
    hasSimulatedData: offers.some((o) => o.isSimulated),
  };
}

export async function getProductDetails(idOrSlug: string, variantId?: string) {
  const product = await resolveProduct(idOrSlug);
  const variants = await ProductVariant.find({ productId: product._id })
    .sort({ lowestCurrentPrice: 1, createdAt: 1 })
    .lean();

  const comparison = await getProductComparison(
    product._id.toString(),
    variantId ?? variants[0]?._id.toString()
  );

  // Similar products in same category
  const similarProducts = await Product.find({
    _id: { $ne: product._id },
    category: product.category,
    status: "active",
  })
    .select("name slug brand category primaryImage")
    .limit(4)
    .lean();

  return {
    product: {
      id: product._id.toString(),
      name: product.name,
      slug: product.slug,
      brand: product.brand,
      category: product.category,
      modelNumber: product.modelNumber,
      description: product.description,
      primaryImage: product.primaryImage,
      specifications: serializeSpecifications(
        product.specifications as unknown as Map<string, string>
      ),
      updatedAt: product.updatedAt,
    },
    variants: variants.map((v) => ({
      id: v._id.toString(),
      skuName: v.skuName,
      attributes: v.attributes,
      gtinOrAsin: v.gtinOrAsin,
      lowestCurrentPrice: v.lowestCurrentPrice ?? null,
      highestCurrentPrice: v.highestCurrentPrice ?? null,
    })),
    comparison,
    similarProducts: similarProducts.map((sp) => ({
      id: sp._id.toString(),
      name: sp.name,
      slug: sp.slug,
      brand: sp.brand,
      category: sp.category,
      primaryImage: sp.primaryImage,
    })),
  };
}
