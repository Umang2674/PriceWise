# PriceWise Database Schema (MongoDB / Mongoose)

All collections enable `{ timestamps: true }` unless noted as append-only.

For the visual ER diagram, see [system-diagrams.md](./system-diagrams.md#entity-relationship-diagram).

## Collections

1. **Users**: `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`user` | `admin`), `preferences`, `resetPasswordTokenHash`, `resetPasswordExpiresAt`, `isActive`.
2. **Products**: Canonical product family (`name`, `slug` unique, `brand`, `category`, `modelNumber`, `matchingKey` unique sparse, `description`, `primaryImage`, `specifications`, `status`). Text index on `name`, `brand`, `modelNumber`, `description`.
3. **ProductVariants**: Variant-level specs (`productId`, `skuName`, `attributes`, `gtinOrAsin`, `lowestCurrentPrice`, `highestCurrentPrice`, `lastUpdatedAt`).
4. **Retailers**: Platform registry (`code` unique, `name`, `baseUrl`, `sourceType` — official API, affiliate feed, permitted scrape, aggregator API, or mock — `reliabilityScore`, `isEnabled`, `healthStatus`, `lastCheckedAt`, `rateLimitPerMin`).
5. **RetailerListings**: Platform listing mapped to a `ProductVariant` (`variantId`, `retailerId`, `externalProductId`, `title`, `url`, `imageUrl`, `currentPrice`, `originalPrice`, `discountPercent`, `currency`, `sellerName`, `sellerRating`, `deliveryInfo`, `availability`, `matchConfidence`, `matchStatus`, `isSimulated`, `lastVerifiedAt`). Unique index on `(retailerId, externalProductId)`.
6. **PriceHistory**: Append-only price observations (`variantId`, `retailerId`, `listingId`, `price`, `originalPrice`, `availability`, `dataSource`, `verificationStatus`, `recordedAt`). Indexed by `(variantId, recordedAt)` and `(variantId, retailerId, recordedAt)`.
7. **Wishlists**: User saved variants (`userId`, `variantId`, `notes`, `addedPrice`). Unique `(userId, variantId)`.
8. **PriceAlerts**: User target-price rules (`userId`, `variantId`, `targetPrice`, `notifyEmail`, `status`, `lastTriggeredPrice`, `lastTriggeredAt`, `lastTriggeredListingId`).
9. **Notifications**: Alert/system messages (`userId`, `alertId`, `variantId`, `type`, `title`, `message`, `eventKey` unique sparse, `isRead`).
10. **SearchHistory**: User query log (`userId`, `query`, `filters`, `resultCount`).
11. **CollectionJobs**: Ingestion audit & retry records (`retailerId`, `jobType`, `queryOrTarget`, `status`, `itemsFetched`, `itemsUpdated`, `attemptCount`, `durationMs`, `errorMessage`, `startedAt`, `finishedAt`).
12. **ProductMatchReviews**: Admin verification queue for borderline AI matches (`listingId`, `candidateVariantId`, `confidenceScore`, `signalBreakdown`, `reviewStatus`, `reassignedVariantId`, `reviewedBy`, `reviewedAt`, `notes`).
13. **ProductReviews**: Small, admin-imported review samples linked to a `ProductVariant` (`variantId`, `reviewText`, `rating`, `source`, `reviewedAt`, private `contentHash`). Unique `contentHash` deduplicates normalized review text and rating per variant; `(variantId, reviewedAt)` supports newest-sample queries. Reviewer names and profile data are not stored.
