# PriceWise System Architecture

## 1. Overview
PriceWise is an AI-powered multi-platform price comparison and smart shopping platform designed as a modular 4-tier architecture:

1. **Frontend (`frontend/`)**: Next.js (App Router, React, TypeScript), Tailwind CSS, shadcn/ui, Recharts, Lucide React.
2. **Backend API & Orchestrator (`backend/`)**: Node.js, Express.js, TypeScript, Zod validation, JWT HTTP-only cookie authentication, provider-based data collection, and cron-based alert workers.
3. **AI/ML Service (`ai-service/`)**: Python 3.13, FastAPI, Scikit-learn, Pandas, NumPy, and Sentence Transformers for hybrid product matching, review sentiment classification, and explainable recommendations.
4. **Database**: MongoDB via Mongoose ODM across 13 indexed collections. Local development can use a local MongoDB or Docker Compose; deployment target is selected through `MONGODB_URI`.

## 2. Architecture Diagram

```mermaid
flowchart TB
    User["End User / Admin (Browser)"]
    FE["Next.js Frontend (App Router, Tailwind, shadcn/ui, Recharts)"]
    API["Express.js REST API (TS, Zod, JWT Cookies, Rate Limiter)"]
    Cache["Response Cache (Hot Queries & Summaries)"]
    Jobs["Background Scheduler (Price Refresh, Alerts, Retries)"]
    Providers["Retailer Provider Layer (Amazon / Flipkart / Croma / Reliance / MockDev)"]
    AI["FastAPI AI/ML Service (SentenceTransformers, TF-IDF, Scikit-learn)"]
    DB[("MongoDB (13 Mongoose Collections)")]
    Ext["Authorized Retailer APIs / Feeds / Playwright"]

    User <-->|"HTTPS + HttpOnly JWT Cookie"| FE
    FE <-->|"REST JSON"| API
    API <--> Cache
    API <-->|"Mongoose ODM"| DB
    API <-->|"Internal HTTP (Match / Recommend)"| AI
    API -->|"On-demand fetch"| Providers
    Jobs -->|"Scheduled sync & alert check"| Providers
    Jobs <-->|"Read/Write observations & alerts"| DB
    Jobs -->|"Batch matching"| AI
    Providers <-->|"Rate-limited & policy-compliant"| Ext
```

## 3. Core Architectural Principles
- **Strict Data Transparency**: Every listing and price observation carries `dataSource`, `verificationStatus`, `isSimulated`, and `lastVerifiedAt`. Unavailable sources report `unavailable` status rather than fabricated values.
- **Provider Isolation**: Each retailer implements a common `IRetailerProvider` contract. A single retailer timeout or failure does not break search or comparison.
- **Aggregated Shopping Providers**: SearchApi.io Google Shopping and a location-specific QuickCommerce platform are registered only when configured. Their results are marked `aggregator_api` and are never labeled simulated.
- **Hybrid AI Product Matching**: Combines deterministic attribute checks (brand, model number, RAM, storage) with TF-IDF lexical similarity and Sentence Transformer semantic cosine similarity. Uncertain matches are queued into `ProductMatchReviews` for admin verification.
- **Explainable Recommendations**: Weighted scoring across price, historical discount, seller reliability, delivery cost, stock state, and match confidence with transparent factor explanations.
- **Review Sample Analysis**: Admin-imported, deduplicated CSV samples train a cross-validated TF-IDF sentiment model when enough rating-labeled reviews are available; small samples use a rating-based fallback and are combined with current product prices.
