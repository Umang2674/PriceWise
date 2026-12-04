# PriceWise — AI-Powered Multi-Platform Price Comparison

> **BTech Capstone Project** · Full-Stack · AI/ML · Data Engineering

PriceWise is a production-quality price intelligence platform that helps users compare product prices across multiple e-commerce retailers, track price history, receive smart recommendations, and set target-price alerts — all backed by a hybrid AI matching engine.

---

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Quick Start — Local Development](#quick-start--local-development)
- [Docker Compose — All Services](#docker-compose--all-services)
- [Running Tests](#running-tests)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [AI Matching Engine](#ai-matching-engine)
- [Data Transparency](#data-transparency)
- [Extending with Real Retailers](#extending-with-real-retailers)
- [Documentation](#documentation)

---

## Features

| Module | What it does |
|---|---|
| **Authentication** | Register, login, JWT HTTP-only cookies, password reset, profiles, admin roles |
| **Product Search** | Keyword search, category/brand/price filters, autocomplete, search history, pagination |
| **Price Comparison** | Side-by-side comparison across retailers; last-verified timestamp on every price |
| **AI Product Matching** | Hybrid engine: attribute extraction + TF-IDF + Sentence Transformers + cosine similarity |
| **Price History** | Stored observations graphed with Recharts (7d / 30d / 3m / 6m / 1y) |
| **Recommendations** | Rule-based weighted scorer — cheapest is not always best |
| **Wishlist & Alerts** | Save products, set target prices, receive in-app notifications (idempotent) |
| **User Dashboard** | Stats, recent searches, price drops, featured deals |
| **Admin Console** | User management, retailer health, collection jobs, match-review queue |
| **Scheduled Jobs** | Price collection (configurable cron) + alert checker every 15 min |

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Recharts, Lucide |
| **Backend** | Node.js, Express.js, TypeScript, Zod validation, JWT, bcryptjs |
| **Database** | MongoDB 7, Mongoose ODM (13 collections, full indexing) |
| **AI Service** | Python 3.12, FastAPI, Sentence Transformers, scikit-learn, pandas, NumPy |
| **Infrastructure** | Docker, Docker Compose, node-cron, mongodb-memory-server (tests) |

---

## Architecture

```
Browser ──► Next.js (3000)
                │
                ▼
          Express API (5000)
          ┌─────┼──────────────┐
          │     │              │
          ▼     ▼              ▼
        MongoDB  node-cron   FastAPI AI (8000)
        Atlas    jobs        ├── /match
                 ├── price   ├── /similarity
                 │   collect └── /recommendations
                 └── alert
                     check
```

See [docs/architecture.md](docs/architecture.md) for the full diagram.

---

## Quick Start — Local Development

### Prerequisites
- Node.js 20+
- Python 3.11+
- MongoDB (local `mongod` or Atlas cluster)

### 1 — Environment

```bash
cp .env.example .env
# Edit .env:
#   MONGODB_URI=mongodb://127.0.0.1:27017/pricewise   (local)
#   JWT_SECRET=<64-char random hex>
```

Generate a secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 2 — Backend

```bash
cd backend
npm install
npm run seed      # seeds 8 demo products + 4 simulated retailers
npm run dev       # starts on http://localhost:5000
```

### 3 — AI Service *(optional — backend falls back to local matcher if offline)*

```bash
cd ai-service
python -m venv .venv

# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

> The first run downloads `all-MiniLM-L6-v2` (~90 MB). If the model cannot load, the matching engine automatically falls back to a hashing-vector implementation and reports `embeddingBackend: hashing_fallback`.
>
> To train the review classifiers from scratch before starting the service, run `python train_review_models.py` from this directory. This downloads the attributed review/sarcasm datasets into the ignored `data/` folder and saves the trained models under `artifacts/`. These review classifiers use no pretrained weights; the existing product-name matcher above remains separate.

### 4 — Frontend

```bash
cd frontend
npm install
npm run dev       # starts on http://localhost:3000
```

Open **http://localhost:3000**, register an account, and search for *"Samsung S24 Ultra"*.

---

## Docker Compose — All Services

```bash
# From the repository root:
cp .env.example .env     # fill JWT_SECRET at minimum

cd infrastructure
docker compose up --build
```

Compose starts:
- **MongoDB 7** on `:27017` with a persistent volume
- **FastAPI AI service** on `:8000`
- **Express backend** on `:5000`
- **Next.js frontend** on `:3000`

Each service has a `healthcheck`; the backend waits for MongoDB + AI to be healthy before starting.

**Seed demo data inside Docker:**
```bash
docker compose exec backend node dist/seeds/demoCatalog.seed.js
```

**Stop everything:**
```bash
docker compose down          # keeps the MongoDB volume
docker compose down -v       # also removes the volume
```

---

## Running Tests

```bash
# Backend (Node.js — 7 test files, 29 tests)
cd backend
npm test

# AI service (Python — 2 test files, 6 tests)
cd ai-service
pytest -v
```

> Backend tests use `mongodb-memory-server` with the local MongoDB 8.0 binary — no Atlas connection required.

---

## Environment Variables

See [`.env.example`](.env.example) for every variable with inline documentation.

| Variable | Required | Description |
|---|---|---|
| `MONGODB_URI` | ✅ | MongoDB connection string |
| `JWT_SECRET` | ✅ | Min 16 chars; use 64-char hex in production |
| `FRONTEND_URL` | ✅ | CORS origin for the Next.js app |
| `AI_SERVICE_URL` | ⬜ | FastAPI endpoint (defaults to `http://localhost:8000`) |
| `ENABLE_MOCK_PROVIDER` | ⬜ | `true` = use simulated demo data (default) |
| `COLLECTION_CRON_SCHEDULE` | ⬜ | Cron for price collection (default every 6 h) |
| `NEXT_PUBLIC_API_URL` | ✅ | Build-time: backend API URL for the browser |

---

## Project Structure

```
PriceWise/
│
├── frontend/                   Next.js App Router
│   ├── app/                    11 routes
│   │   ├── page.tsx            Landing page
│   │   ├── search/             Product search + filters
│   │   ├── products/[id]/      Detail, comparison, chart, recommendations
│   │   ├── wishlist/           Saved products
│   │   ├── alerts/             Price alerts + notification history
│   │   ├── dashboard/          User dashboard
│   │   ├── admin/              Admin console
│   │   └── login|register|…    Auth pages
│   ├── components/             UI, layout, analytics, product components
│   └── services/               Typed API client wrappers
│
├── backend/                    Express.js REST API
│   ├── src/
│   │   ├── models/             12 Mongoose schemas
│   │   ├── providers/          IRetailerProvider + MockDevProvider + Registry
│   │   ├── jobs/               priceCollection + alertCheck cron jobs
│   │   ├── services/           auth, product, matching, priceHistory,
│   │   │                       recommendation, wishlist, alert, notification,
│   │   │                       dashboard, email
│   │   ├── routes/             auth, products, wishlist, alerts, notifications,
│   │   │                       dashboard, ai, admin
│   │   ├── middleware/         auth, validate, rateLimiter, errorHandler, sanitize
│   │   └── validators/         Zod schemas
│   └── tests/                  7 test files (Vitest + Supertest)
│
├── ai-service/                 FastAPI ML service
│   ├── app/
│   │   ├── preprocessing/      Text normalizer + attribute extractor
│   │   ├── matching/           Hybrid matching engine
│   │   │                       (TF-IDF + SentenceTransformers + cosine similarity)
│   │   ├── recommendations/    Rule-based offer scorer with explanations
│   │   └── main.py             /health  /match  /similarity  /recommendations
│   └── tests/                  6 tests (pytest)
│
├── infrastructure/
│   ├── docker/
│   │   ├── Dockerfile.backend  Multi-stage Node.js build
│   │   ├── Dockerfile.frontend Multi-stage Next.js standalone build
│   │   └── Dockerfile.ai       Multi-stage Python + pre-cached model
│   └── docker-compose.yml      Full stack with health checks
│
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
│
├── .env.example                Environment variable template
└── README.md
```

---

## AI Matching Engine

The matching engine uses three signals combined into a single confidence score (0–100 %):

```
confidence = 0.65 × attribute_score + 0.35 × lexical_score   (local fallback)

confidence = 0.45 × attribute_score
           + 0.25 × TF-IDF cosine
           + 0.30 × Sentence-Transformer embedding cosine     (AI service)
```

**Attribute extraction** identifies brand, RAM, storage, and model number from raw titles. If brand or storage values conflict between the canonical product and the listing, the pair is immediately rejected regardless of text similarity.

**Decision thresholds** (configurable via env):
- `≥ 88 %` → `auto` verified
- `≥ 65 %` → `review` (queued for admin verification)
- `< 65 %` → `reject`

## Review and Price Comparison

Product detail pages compare the selected product with up to five products in its category using a **small review sample** and current offer prices. PriceWise does not download full retailer review histories. When explicitly requested, the SearchApi.io integration can fetch up to 20 provider-supplied Google Product review samples; admins can also import permitted review text from a CSV, capped at 200 rows per request. Samples are deduplicated and stored without reviewer names or profile data. Review comparisons analyze at most the 20 newest samples per product variant.

CSV columns:

```csv
reviewText,rating,source,reviewDate
"Battery lasts all day and the camera is clear",5,approved-source,2026-10-15
"The screen is dim and performance is slow",2,approved-source,2026-10-16
```

The review sentiment classifier trains a TF-IDF/logistic-regression model from imported review text and star ratings when the sample is large and balanced enough; otherwise it transparently uses star ratings as a fallback. Product scores combine review quality and relative current price, and simulated prices are labeled. This is a sample-based comparison, not a claim to have analyzed every review online. Only import review data you are permitted to use.

---

## Data Transparency

PriceWise never fabricates prices or historical data.

- Every `RetailerListing` has `isSimulated`, `verificationStatus`, `dataSource`, and `lastVerifiedAt`.
- Every `PriceHistory` observation has `verificationStatus: "simulated"` when it comes from a mock provider.
- The UI displays a **"Demo Data"** badge on all simulated prices.
- Price history graphs only plot stored observations; they never interpolate or invent past prices.
- The recommendation engine never blindly picks the cheapest listing — it penalises low match confidence and simulated sources.

---

## Extending with Real Retailers

To add a live retailer integration:

1. Create `backend/src/providers/MyRetailerProvider.ts` implementing `IRetailerProvider`.
2. Set `isSimulated: false` and use the matching source type: `"official_api" | "affiliate_feed" | "permitted_scrape" | "aggregator_api"`.
3. Register it in `ProviderRegistry.ts`:
   ```ts
   providerRegistry.register(new MyRetailerProvider({ apiKey: env.MY_API_KEY }));
   ```
4. Add the credentials to `.env.example` and `.env`.

The collection job and alert checker pick up the new provider automatically on the next cron tick.

> **Policy reminder**: only integrate sources where you have explicit authorisation. Never bypass CAPTCHAs, authentication, or anti-bot protections.

SearchApi.io Google Shopping searches are enabled with `SEARCHAPI_API_KEY`. QuickCommerce API requires `QUICKCOMMERCE_API_KEY` plus an accurate approximate delivery location (`QUICKCOMMERCE_LAT` and `QUICKCOMMERCE_LON`); it stays disabled without valid coordinates. QuickCommerce searches use only the selected platform and may consume API credits.

On a product page, **Refresh live prices & ratings** queries configured live providers on demand. SearchApi.io can also fetch a capped sample (up to 20) of Google Product reviews for internal sentiment analysis; PriceWise never returns the original review text to the frontend. Provider data is preferred over demo offers in comparisons and search cards, while demo offers remain clearly labeled and can be revealed.

---

## Documentation

| Document | Description |
|---|---|
| [docs/architecture.md](docs/architecture.md) | System design, component diagram, data flow |
| [docs/database-schema.md](docs/database-schema.md) | All 13 MongoDB collections with field definitions |
| [docs/api-documentation.md](docs/api-documentation.md) | REST API reference (all endpoints, request/response shapes) |
| [docs/system-diagrams.md](docs/system-diagrams.md) | ER, use-case, matching, DFD, sequence, and module diagrams |
| [docs/capstone-milestone-2.md](docs/capstone-milestone-2.md) | Milestone 2 report/PPT preparation draft |
| `/review-demo` | Interactive walkthrough of provider review samples, classifier outputs, and comparison scoring |
