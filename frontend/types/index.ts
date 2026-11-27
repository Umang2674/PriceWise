export const PRODUCT_CATEGORIES = [
  "Smartphones",
  "Laptops",
  "Electronics",
  "Fashion",
  "Home Appliances",
  "Accessories",
  "Other",
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export type UserRole = "user" | "admin";

export interface UserPreferences {
  currency: "INR" | "USD" | string;
  categories: string[];
  emailAlerts: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  preferences: UserPreferences;
  isActive: boolean;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[] | string>;
  };
}

export interface ProductCardItem {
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
  lastUpdatedAt?: string;
}

export interface SearchProductsResponse {
  success: boolean;
  data: ProductCardItem[];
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

export interface ProductSuggestion {
  id: string;
  name: string;
  slug: string;
  brand: string;
  category: ProductCategory;
  primaryImage?: string;
}

export interface RetailerOffer {
  listingId: string;
  retailerId: string;
  retailerCode: string;
  retailerName: string;
  sourceType:
    | "official_api"
    | "affiliate_feed"
    | "permitted_scrape"
    | "aggregator_api"
    | "mock";
  retailerHealth: "healthy" | "degraded" | "unavailable";
  reliabilityScore: number;
  title: string;
  url: string;
  imageUrl?: string;
  currentPrice: number | null;
  originalPrice: number | null;
  discountPercent: number | null;
  currency: string;
  sellerName: string | null;
  sellerRating: number | null;
  productRating: number | null;
  productRatingCount: number | null;
  ratingSource: string | null;
  deliveryInfo: {
    cost?: number;
    estimatedDays?: string;
    freeDelivery: boolean;
  } | null;
  availability: "in_stock" | "out_of_stock" | "limited" | "unknown" | "unavailable";
  matchConfidence: number;
  matchStatus: "auto_verified" | "pending_review" | "admin_approved" | "rejected";
  isSimulated: boolean;
  lastVerifiedAt: string;
}

export interface ProductVariantDto {
  id: string;
  skuName: string;
  attributes?: {
    ram?: string;
    storage?: string;
    color?: string;
    size?: string;
  };
  gtinOrAsin?: string;
  lowestCurrentPrice?: number | null;
  highestCurrentPrice?: number | null;
}

export interface ProductComparisonData {
  productId: string;
  productName: string;
  variant: ProductVariantDto | null;
  offers: RetailerOffer[];
  lowestPrice: number | null;
  highestPrice: number | null;
  availableCount: number;
  unavailableCount: number;
  hasSimulatedData: boolean;
}

export interface PriceHistoryPoint {
  id: string;
  price: number;
  originalPrice: number | null;
  availability: string;
  recordedAt: string;
  dataSource: string;
  verificationStatus: string;
  retailerCode: string;
  retailerName: string;
}

export interface PriceHistoryData {
  productId: string;
  variantId: string;
  range: "7d" | "30d" | "90d" | "180d" | "365d";
  isSimulated: boolean;
  points: PriceHistoryPoint[];
}

export interface PriceSummaryData {
  observationCount: number;
  currentPrice: number | null;
  lowestPrice: number | null;
  highestPrice: number | null;
  averagePrice: number | null;
  changePercent: number | null;
  hasSimulatedObservations: boolean;
  note?: string;
}

export interface RecommendationChoice {
  listingId: string;
  retailerName: string;
  currentPrice: number;
  valueScore: number;
  isSimulated: boolean;
  matchConfidence: number;
  reasons: string[];
}

export interface RecommendationData {
  bestCurrentPrice: RecommendationChoice | null;
  bestOverallValue: RecommendationChoice | null;
  bestSpecificationValue: RecommendationChoice | null;
  bestHistoricalDeal: RecommendationChoice | null;
  explanations: string[];
  alternatives?: Array<{
    id: string;
    name: string;
    slug: string;
    brand: string;
    category: ProductCategory;
  }>;
}

export interface ProductDetailsData {
  product: {
    id: string;
    name: string;
    slug: string;
    brand: string;
    category: ProductCategory;
    modelNumber?: string;
    description?: string;
    primaryImage?: string;
    specifications: Record<string, string>;
    updatedAt: string;
  };
  variants: ProductVariantDto[];
  comparison: ProductComparisonData;
  similarProducts: Array<{
    id: string;
    name: string;
    slug: string;
    brand: string;
    category: ProductCategory;
    primaryImage?: string;
  }>;
}
