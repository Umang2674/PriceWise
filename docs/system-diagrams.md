# PriceWise System Diagrams

These diagrams describe the current implementation at a high level. MongoDB references are represented as ER relationships for documentation; they are not relational foreign-key constraints.

## System architecture

The high-level component diagram is maintained in [architecture.md](./architecture.md).

## Use-case diagram

```mermaid
flowchart LR
    Shopper[Shopper]
    Admin[Administrator]
    Providers[Configured retailer and shopping providers]

    subgraph PriceWise["PriceWise system"]
        Search([Search and filter products])
        Compare([Compare product offers])
        History([View price history])
        Recommend([View recommendations])
        Account([Manage account])
        Watch([Manage wishlist and price alerts])
        Notify([View notifications])
        ProviderStatus([Check provider status])
        ReviewMatches([Review uncertain product matches])
        ManageCatalog([Manage catalog and collection jobs])
        ImportReviews([Import permitted review samples])
        AnalyzeReviews([View aggregate review-analysis signals])
    end

    Shopper --> Search
    Shopper --> Compare
    Shopper --> History
    Shopper --> Recommend
    Shopper --> Account
    Shopper --> Watch
    Shopper --> Notify
    Shopper --> ProviderStatus
    Shopper --> AnalyzeReviews

    Admin --> ManageCatalog
    Admin --> ReviewMatches
    Admin --> ImportReviews

    Providers -->|Offers, ratings, and optional review samples| Search
```

## Entity-relationship diagram

```mermaid
erDiagram
    USER {
        ObjectId _id PK
        string email
        string role
    }
    PRODUCT {
        ObjectId _id PK
        string name
        string slug
        string brand
        string category
    }
    PRODUCT_VARIANT {
        ObjectId _id PK
        ObjectId productId FK
        string skuName
        object attributes
    }
    RETAILER {
        ObjectId _id PK
        string code
        string name
    }
    RETAILER_LISTING {
        ObjectId _id PK
        ObjectId variantId FK
        ObjectId retailerId FK
        string externalProductId
        number currentPrice
        number matchConfidence
    }
    PRICE_HISTORY {
        ObjectId _id PK
        ObjectId variantId FK
        ObjectId retailerId FK
        ObjectId listingId FK
        number price
        date recordedAt
    }
    WISHLIST {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId variantId FK
    }
    PRICE_ALERT {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId variantId FK
        number targetPrice
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId userId FK
        ObjectId alertId FK
        ObjectId variantId FK
        string type
    }
    SEARCH_HISTORY {
        ObjectId _id PK
        ObjectId userId FK
        string query
    }
    COLLECTION_JOB {
        ObjectId _id PK
        ObjectId retailerId FK
        string jobType
        string status
    }
    PRODUCT_MATCH_REVIEW {
        ObjectId _id PK
        ObjectId listingId FK
        ObjectId candidateVariantId FK
        ObjectId reassignedVariantId FK
        ObjectId reviewedBy FK
        number confidenceScore
    }
    PRODUCT_REVIEW {
        ObjectId _id PK
        ObjectId variantId FK
        string reviewText
        number rating
    }

    PRODUCT ||--o{ PRODUCT_VARIANT : has
    PRODUCT_VARIANT ||--o{ RETAILER_LISTING : matched_to
    RETAILER ||--o{ RETAILER_LISTING : offers
    PRODUCT_VARIANT ||--o{ PRICE_HISTORY : records
    RETAILER ||--o{ PRICE_HISTORY : records
    RETAILER_LISTING ||--o{ PRICE_HISTORY : observed_as
    USER ||--o{ WISHLIST : owns
    PRODUCT_VARIANT ||--o{ WISHLIST : saved_in
    USER ||--o{ PRICE_ALERT : creates
    PRODUCT_VARIANT ||--o{ PRICE_ALERT : monitored_by
    USER ||--o{ NOTIFICATION : receives
    PRICE_ALERT o|--o{ NOTIFICATION : may_trigger
    PRODUCT_VARIANT o|--o{ NOTIFICATION : concerns
    USER ||--o{ SEARCH_HISTORY : creates
    RETAILER ||--o{ COLLECTION_JOB : processes
    RETAILER_LISTING ||--o{ PRODUCT_MATCH_REVIEW : reviewed_in
    PRODUCT_VARIANT ||--o{ PRODUCT_MATCH_REVIEW : candidate_for
    PRODUCT_VARIANT o|--o{ PRODUCT_MATCH_REVIEW : reassigned_to
    USER o|--o{ PRODUCT_MATCH_REVIEW : reviews
    PRODUCT_VARIANT ||--o{ PRODUCT_REVIEW : has
```

## Product matching and ingestion flow

```mermaid
flowchart TD
    Query[User search or scheduled refresh] --> Registry[Select configured providers]
    Registry --> Available{Any providers available?}
    Available -->|No| NoData[Return no-live-provider status]
    Available -->|Yes| Fetch[Fetch listings independently]
    Fetch --> Normalize[Normalize listing titles and attributes]
    Normalize --> Candidate[Compare candidate listing with product group]
    Candidate --> Conflicts{Brand or variant conflict?}
    Conflicts -->|Yes| Reject[Reject incompatible candidate]
    Conflicts -->|No| Score[Calculate attribute and text match signals]
    Score --> Decision{Match decision}
    Decision -->|Reject| NewGroup[Keep as separate product group]
    Decision -->|Review| AdminQueue[Queue uncertain match for admin review]
    Decision -->|Auto match| Group[Associate with product variant]
    Group --> Refine[Refine match with AI service when available]
    Refine --> Save[Save listing and price observation]
    Save --> Samples[Store permitted review samples when supplied]
```

The match score is a heuristic, not a calibrated probability. In the current live-search grouping code, a new cluster's first listing is initialized with a preset confidence of 95; later candidate matches are scored. Do not present every displayed score as a measured probability of correctness.

## Data-flow diagram (DFD, level 0)

```mermaid
flowchart LR
    Shopper[Shopper or administrator]
    Retailers[Configured external providers]
    System((PriceWise application))
    Database[(MongoDB)]
    AI((FastAPI AI service))

    Shopper -->|Searches, account actions, alert settings| System
    System -->|Offers, comparisons, history, alerts| Shopper
    System -->|Search requests and optional review request| Retailers
    Retailers -->|Listings, ratings, optional review samples| System
    System <-->|Products, users, offers, prices, reviews| Database
    System -->|Product-match and review-analysis requests| AI
    AI -->|Match scores and aggregate analysis| System
```

## Data-flow diagram (DFD, level 1)

```mermaid
flowchart LR
    User[Shopper or administrator]
    Provider[Configured provider APIs]
    Auth((1. Account and access))
    Catalog((2. Product search and ingestion))
    Match((3. Variant matching))
    Price((4. Price history and recommendations))
    Review((5. Review sample analysis))
    D1[(D1 Users)]
    D2[(D2 Products, variants, retailers, listings)]
    D3[(D3 Price history)]
    D4[(D4 Product review samples)]
    D5[(D5 Wishlists, alerts, notifications, jobs)]
    AI((FastAPI AI service))
    Account((6. Wishlist, alert, and admin operations))

    User -->|Credentials and profile requests| Auth
    Auth <-->|Account records| D1
    Auth -->|Session result| User

    User -->|Search query| Catalog
    Catalog -->|Provider query| Provider
    Provider -->|Offers and available rating/review data| Catalog
    Catalog -->|Candidate listings| Match
    Match <-->|Canonical product and listing data| D2
    Match -->|Accepted or reviewable matches| D2

    D2 -->|Offers and source data| Price
    Price <-->|Price observations| D3
    Price <-->|User alerts and notifications| D5
    Price -->|Comparison and recommendations| User

    D2 -->|Ratings and prices| Review
    D4 -->|Stored review samples| Review
    Review -->|Text-analysis request| AI
    AI -->|Aggregate signals and scores| Review
    Review -->|Review comparison| User

    User -->|Wishlist, alert, admin actions| Account
    Account <-->|User records| D1
    Account <-->|Catalog and job administration| D2
    Account <-->|Wishlists, alerts, notifications, jobs| D5
```

## Sequence diagram: review comparison

```mermaid
sequenceDiagram
    actor User
    participant UI as ReviewComparisonPanel
    participant API as Express product API
    participant Service as ProductReviewService
    participant DB as MongoDB
    participant AI as FastAPI review service
    participant Model as Local classifier artifact

    User->>UI: Open product review comparison
    UI->>API: GET /api/products/:id/review-comparison
    API->>Service: Build comparison payload
    Service->>DB: Read alternatives, variants, listings, stored samples
    DB-->>Service: Ratings, prices, review samples
    Service->>AI: POST /review-comparison
    AI->>Model: Load trained classifiers (cached after first load)
    Model-->>AI: Sentiment, generated-style, sarcasm predictions
    AI-->>Service: Ranked products and aggregate signals
    Service-->>API: Comparison result
    API-->>UI: JSON response
    UI-->>User: Show scores and aggregate signals with caveat
```

## Simplified class and module diagram

This view shows key service responsibilities and the provider contract; it is not an exhaustive diagram of every TypeScript class or Mongoose model.

```mermaid
classDiagram
    class ProductController {
        +listOrSearchProducts()
        +triggerLiveSearch()
        +getProductReviewComparison()
    }
    class LiveSearchService {
        +searchLiveAcrossPlatforms(query, options)
    }
    class ProductReviewService {
        +importReviewsForVariant(variantId, entries)
        +getProductReviewComparison(productId, variantId)
    }
    class ProviderRegistry {
        +register(provider)
        +getLiveProviders()
        +fetchAll(query, limit)
    }
    class IRetailerProvider {
        <<interface>>
        +fetchListings(query, limit, options)
    }
    class SearchApiShoppingProvider
    class SerpApiShoppingProvider
    class QuickCommerceApiProvider
    class MockDevProvider
    class FastAPIReviewService {
        +reviewComparison(products)
        +reviewAnalysis(text, rating)
    }
    class ProductReviewModel
    class ProductVariantModel
    class RetailerListingModel

    ProductController ..> LiveSearchService
    ProductController ..> ProductReviewService
    LiveSearchService ..> ProviderRegistry
    ProviderRegistry o-- IRetailerProvider
    SearchApiShoppingProvider ..|> IRetailerProvider
    SerpApiShoppingProvider ..|> IRetailerProvider
    QuickCommerceApiProvider ..|> IRetailerProvider
    MockDevProvider ..|> IRetailerProvider
    ProductReviewService ..> FastAPIReviewService
    ProductReviewService ..> ProductReviewModel
    ProductReviewService ..> ProductVariantModel
    ProductReviewService ..> RetailerListingModel
```
