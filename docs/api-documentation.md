# PriceWise — API Documentation

Base URL (development): `http://localhost:5000/api`

Authenticated endpoints require the `pricewise_token` HTTP-only cookie set by `POST /auth/login`.  
Standard success responses return `{ success: true, message?, data }` (and paginated search returns `{ success: true, data, facets, meta }`).  
Error responses return `{ success: false, error: { code, message, details? } }`.

---

## Health — `/api`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | Backend & MongoDB readiness status |

---

## Authentication — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | — | Create account. Body: `{ name, email, password }` |
| POST | `/auth/login` | — | Login. Body: `{ email, password }`. Sets `pricewise_token` cookie. |
| POST | `/auth/logout` | — | Clears `pricewise_token` cookie. |
| GET | `/auth/me` | ✅ | Returns current authenticated user profile. |
| PATCH | `/auth/profile` | ✅ | Update name / preferences. Body: `{ name?, preferences? }` |
| POST | `/auth/change-password` | ✅ | Change password. Body: `{ currentPassword, newPassword }` |
| POST | `/auth/forgot-password` | — | Sends reset token (dev/test outbox). Body: `{ email }` |
| POST | `/auth/reset-password` | — | Complete reset. Body: `{ token, newPassword }` |

---

## Products — `/api/products`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/products?q=&category=&brand=&minPrice=&maxPrice=&sort=&page=&limit=` | ⬜ | Search & filter products |
| GET | `/products/search?q=` | ⬜ | Alias for product search |
| GET | `/products/suggestions?q=` | ⬜ | Autocomplete suggestions (max 10) |
| GET | `/products/providers-status` | ⬜ | Active live vs simulated provider summary |
| POST | `/products/live-search` | ⬜ | Trigger configured provider searches & ingest results. Set `includeReviews: true` to request up to 20 Google Product review samples for internal sentiment analysis. Body: `{ query, includeSimulated?, includeReviews? }` |
| GET | `/products/recent-searches` | ✅ | Last 10 searches for authenticated user |
| GET | `/products/:id` | ⬜ | Product details (by ObjectId or slug) + variants + comparison |
| GET | `/products/:id/comparison?variantId=` | ⬜ | Multi-platform offers for variant |
| GET | `/products/:id/price-history?range=30d&variantId=` | ⬜ | Time-series price points (`7d`, `30d`, `90d`, `180d`, `365d`) |
| GET | `/products/:id/price-summary?variantId=` | ⬜ | Min / max / avg / change % |
| GET | `/products/:id/recommendations?variantId=` | ⬜ | Best price, value, spec-to-price, historical deal + explanations |
| GET | `/products/:id/review-comparison?variantId=` | ⬜ | Compare up to five same-category alternatives using live aggregate ratings, bounded review text samples, and live-first prices. Individual review text is not returned. |

---

## Wishlist — `/api/wishlist`

All routes require authentication.

| Method | Path | Description |
|---|---|---|
| GET | `/wishlist` | List saved items |
| POST | `/wishlist` | Add item. Body: `{ variantId, notes? }` |
| DELETE | `/wishlist/:id` | Remove item |

---

## Price Alerts — `/api/alerts`

All routes require authentication.

| Method | Path | Description |
|---|---|---|
| GET | `/alerts` | List user's alerts |
| POST | `/alerts` | Create or update alert. Body: `{ variantId, targetPrice, notifyEmail? }` |
| PATCH | `/alerts/:id` | Update status/targetPrice. Body: `{ status?, targetPrice? }` |
| DELETE | `/alerts/:id` | Delete alert |

---

## Notifications — `/api/notifications`

All routes require authentication.

| Method | Path | Description |
|---|---|---|
| GET | `/notifications` | List notifications (most recent 50) |
| PATCH | `/notifications/read-all` | Mark all unread notifications as read |
| PATCH | `/notifications/:id/read` | Mark a single notification as read |

---

## Dashboard — `/api/dashboard`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/dashboard/overview` | ✅ | Counts, recent searches, price drops, featured deals |
| GET | `/dashboard/recommendations` | ✅ | Scored cross-product deal recommendations |

---

## AI Proxy — `/api/ai`

Proxies to the FastAPI AI service when online and falls back locally if unavailable.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/ai/match-products` | ⬜ | Match a variant against listings. Body: `{ variant, listings[] }` |
| POST | `/ai/similarity` | ⬜ | Pairwise title similarity. Body: `{ left, right, brand?, ram?, storage? }` |
| POST | `/ai/recommendations` | ⬜ | Score offers. Body: `{ offers[] }` |
| POST | `/ai/review-analysis` | ⬜ | Proxy a single text sample and optional rating to FastAPI review classifiers; returns prediction signals and a TF-IDF feature preview. |

---

## Admin — `/api/admin`

All routes require `role: "admin"`.

| Method | Path | Description |
|---|---|---|
| GET | `/admin/analytics` | Aggregate stats: users, products, listings, failed jobs, simulated % |
| GET | `/admin/users` | All users |
| PATCH | `/admin/users/:id` | Update `role` / `isActive` |
| GET | `/admin/products` | All products (last 100 by updatedAt) |
| POST | `/admin/products` | Manually add a product, variant, image, and platform offers |
| GET | `/admin/retailers` | All retailers with health status |
| PATCH | `/admin/retailers/:id/toggle` | Enable / disable retailer |
| GET | `/admin/providers/health` | Live health check for all registered providers |
| GET | `/admin/collection-jobs?page=&limit=` | Paginated job history |
| POST | `/admin/collection-jobs/trigger` | Manually run price collection |
| GET | `/admin/match-reviews?status=pending` | Uncertain product matches (`pending`, `all`, etc.) |
| PATCH | `/admin/match-reviews/:id` | `approve`, `reject`, or `reassign`. Body: `{ action, variantId?, notes? }` |
| POST | `/admin/reviews/import` | Import up to 200 permitted review samples for one variant. Body: `{ variantId, reviews: [{ reviewText, rating, source?, reviewedAt? }] }`; duplicate text/rating samples are skipped. |

---

## AI Service — `http://localhost:8000`

Directly callable in development; in production accessed by the Express backend.

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness check |
| POST | `/match` or `/api/ai/match-products` | Batch match listings against a variant |
| POST | `/similarity` or `/api/ai/similarity` | Pairwise similarity + signals |
| POST | `/recommendations` or `/api/ai/recommendations` | Score + rank offers |
| POST | `/review-comparison` | Combines review ratings, current prices, and bounded review samples; returns aggregate sentiment, sarcasm, and computer-generated-style signals without exposing review text |
| POST | `/review-analysis` | Analyze one review's sentiment, computer-generated-style probability, possible sarcasm, and optional rating/text mismatch |

Review text classifiers are TF-IDF/logistic-regression models trained locally from scratch. Their output is experimental and cannot verify truth or prove fraud.

### Single review analysis request
```json
{
  "text": "The package arrived quickly and the product works well.",
  "rating": 5
}
```

`rating` is optional and must be between 1 and 5. The response includes estimated sentiment, `syntheticReviewProbability`, and `sarcasmProbability`; boolean flags use a 0.65 probability threshold. These scores indicate patterns learned from the training corpora, not whether the review is factual.

### Match request body
```json
{
  "variant": {
    "id": "...",
    "name": "Samsung Galaxy S24 Ultra",
    "brand": "Samsung",
    "modelNumber": "SM-S928B",
    "attributes": { "storage": "256GB", "ram": "12GB" }
  },
  "listings": [
    { "id": "l1", "title": "Samsung S24 Ultra 12GB 256GB Titanium Gray" }
  ]
}
```

### Match response
```json
{
  "success": true,
  "data": {
    "matches": [
      {
        "listingId": "l1",
        "confidence": 87.4,
        "decision": "review",
        "embeddingBackend": "sentence-transformers",
        "signals": {
          "tfidfScore": 0.712,
          "embeddingScore": 0.831,
          "attributeScore": 0.9,
          "matchedAttrs": ["brand", "storage", "ram"],
          "mismatchedAttrs": []
        }
      }
    ]
  }
}
```
