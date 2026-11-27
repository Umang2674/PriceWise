/**
 * IRetailerProvider — abstract contract every retailer integration must satisfy.
 *
 * Key design goals:
 * - Each provider is independently isolated: a failure in one must never
 *   crash or block another.
 * - Providers MUST NOT fabricate prices.  Simulated / demo providers must
 *   set `isSimulated: true` on every returned listing.
 * - Providers must respect platform policies (rate-limits, robots.txt,
 *   authentication requirements).  Never bypass CAPTCHAs or access controls.
 */

export interface ProviderListing {
  /** Canonical retailer code stored in the Retailer collection */
  retailerCode: string;

  /** Optional human-readable platform name (useful for multi-retailer aggregator APIs) */
  retailerName?: string;

  /** Optional base store domain URL */
  retailerDomain?: string;

  /** Raw product title from the source */
  title: string;

  /** Optional brand hint from the API */
  brand?: string;

  /** Source URL for the listing (direct deep-link preferred) */
  url: string;

  /** Current listed price in INR (paise precision allowed).  null = unavailable. */
  currentPrice: number | null;

  /** Strike-through / original price when shown by the platform */
  originalPrice?: number | null;

  /** Computed or supplied discount percentage (0–100) */
  discountPercentage?: number | null;

  /** Primary image URL */
  imageUrl?: string;

  /** Platform seller / fulfilled-by text */
  sellerName?: string;

  /** Optional seller rating (0-5) */
  sellerRating?: number;

  /** Aggregate product rating (0-5), distinct from the seller rating */
  productRating?: number;

  /** Number of customer ratings represented by productRating */
  productRatingCount?: number;

  /** Human-readable source of the aggregate product rating */
  ratingSource?: string;

  /** Small, provider-supplied sample used internally for sentiment analysis */
  reviewSamples?: Array<{
    text: string;
    rating: number;
    source: string;
    reviewedAt?: string;
  }>;

  /** Stock / shipping status text */
  availability: "in_stock" | "out_of_stock" | "unknown";

  /** Human-readable delivery estimate returned by source */
  deliveryInfo?: string;

  /** ISO timestamp when this data was fetched */
  fetchedAt: string;

  /**
   * Always true for mock / demo providers.
   * Production integrations set this false only when they obtain data from
   * an authorised source (official API, affiliate feed, permitted scrape, or aggregator API).
   */
  isSimulated: boolean;

  /** Machine-readable source type for transparency */
  dataSource:
    | "official_api"
    | "affiliate_feed"
    | "permitted_scrape"
    | "aggregator_api"
    | "mock";
}

export interface ProviderResult {
  /** true if the provider completed without throwing */
  success: boolean;

  /** Provider-level error message when success === false */
  error?: string;

  /** HTTP status code or platform-specific error code */
  errorCode?: string;

  /** Listings returned by the provider (may be empty) */
  listings: ProviderListing[];

  /** Query that was sent to the provider */
  query: string;

  /** ISO timestamp at start of fetch */
  fetchedAt: string;

  /** Milliseconds the provider took */
  durationMs: number;

  /** Number of review text samples returned, when supported */
  reviewSampleCount?: number;

  /** Non-fatal review-enrichment error when price listings succeeded */
  reviewFetchError?: string;
}

export interface ProviderSearchOptions {
  /** Fetch a small review sample when the source has a supported review endpoint. */
  includeReviews?: boolean;
}

export interface IRetailerProvider {
  /**
   * Unique retailer code — must match Retailer.code in MongoDB.
   * Example: "amazon_in_demo", "flipkart_demo"
   */
  readonly retailerCode: string;

  /**
   * Human-readable name for logs and admin UI.
   */
  readonly displayName: string;

  /**
   * Whether this provider returns simulated/demo data.
   * Real integrations set this false.
   */
  readonly isSimulated: boolean;

  /**
   * Fetch product listings for a free-text query.
   *
   * @param query  - Normalised product search string
   * @param limit  - Maximum listings to return (default 10)
   * @returns      ProviderResult — NEVER throws; errors are captured inside result.
   */
  fetchListings(
    query: string,
    limit?: number,
    options?: ProviderSearchOptions
  ): Promise<ProviderResult>;

  /**
   * Optional: provider-specific health probe.
   * Returns true when the source is reachable and responding normally.
   */
  healthCheck?(): Promise<boolean>;
}
