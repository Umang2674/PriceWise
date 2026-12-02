# PriceWise Capstone — Milestone 2 Draft

This is a report/PPT preparation draft based on the current repository and local verification. Replace the remaining placeholders with actual evaluation details and collected evidence; do not present unknowns as facts.

## Project basics

- **Title:** PriceWise — AI-Assisted Product Price Comparison Platform.
- **Description:** A web application that compares retailer offers, matches product variants, tracks prices, and provides explainable shopping recommendations with experimental review-analysis signals.
- **Target users:** Shoppers comparing product offers; administrators managing catalog, provider, match-review, and review-sample data.
- **Team:** Three students. Coordination includes distributing work across the team. Add student names and individual responsibilities in the submitted PPT.
- **Mentor/evaluator:** Not assigned or provided.
- **Final evaluation date:** Unknown.
- **Submission format:** PPT.

## Requirements

### Functional

1. Search and filter product catalog entries and variants.
2. Query configured providers and label provider-sourced and simulated listings transparently.
3. Match listings to product variants using attributes and text-similarity signals; reject conflicting variants and support an admin review queue for uncertain matches.
4. Compare retailer offers and view timestamped price history.
5. Recommend eligible offers with explanations based on price, discount, historical price, match score, seller rating, and retailer reliability.
6. Support accounts, wishlists, target-price alerts, and notifications.
7. Let admins manage catalog and provider operations, review collection jobs and uncertain matches, and import permitted review samples.
8. Analyze available review text for sentiment and experimental computer-generated-style and sarcasm signals.

### Non-functional

- Validate API requests and protect authenticated routes with JWT cookies; hash account passwords.
- Keep secrets in environment configuration and not in source control.
- Isolate provider failures, use request timeouts, and record source/verification timestamps.
- Minimize stored review data and return aggregate review signals rather than individual review text in comparison results.
- Keep services modular and document API and database interfaces.
- No production latency SLA, load capacity target, or scalability guarantee has been established or tested.

### Constraints and assumptions

- Live results depend on authorized provider access, valid credentials, provider quotas, and availability.
- Review text may be unavailable even when aggregate ratings are returned; review analysis uses only available or permitted samples.
- Review models estimate text patterns and cannot prove review truth or fraud. The sarcasm training set contains news headlines, not product reviews.
- Product-match confidence and offer recommendations are heuristic scores, not calibrated probabilities.
- Product matching may use a pretrained Sentence Transformer; the review classifiers were trained from scratch.
- Local development requires MongoDB and the frontend, backend, and AI service. A hosted deployment has not been configured.

## Architecture and diagrams

The current local setup is a Next.js frontend, Express/TypeScript API, MongoDB through Mongoose, and a Python FastAPI AI service. Docker Compose configuration is available, but the verified demo was run as local services. No hosted application URL is available.

See [architecture.md](./architecture.md) and [system-diagrams.md](./system-diagrams.md) for the architecture, ER, use-case, matching-flow, DFD, sequence, and simplified module/class diagrams. The ER diagram represents Mongoose references conceptually, not relational database constraints.

## API and implementation

The full route list and request/response descriptions are in [api-documentation.md](./api-documentation.md). Main modules include authentication, products/search, retailer providers, price history and recommendations, wishlist/alerts/notifications, administration, and AI matching/review analysis.

**Implemented:** Core frontend, backend, Mongoose models, product search/comparison, provider framework, price history, recommendations, account features, admin functions, and AI inference endpoints.

**Partially complete or pending validation:** Actual live listing and review coverage depends on provider responses. The review classifiers are experimental; no labeled product-pair benchmark or production load test has been completed.

## MVP demo flow

The locally running application was verified at `http://localhost:3000`; backend and AI health endpoints also returned HTTP 200 during the latest local check.

1. Search for a product and open its product page.
2. Compare offers and show provider-source versus simulated-data labels.
3. Show price history and the explained recommendation.
4. Show review comparison, emphasizing that review text may be unavailable and model flags are not proof.
5. Log in to demonstrate wishlist or target-price alerts.
6. If an admin account is available, demonstrate the review-import and match-review workflows.

Do not trigger API-credit-consuming live refreshes during a presentation unless the provider credentials and quota are confirmed.

## Validation and tests

Latest recorded checks after isolating provider configuration in the test:

| Area | Result |
|---|---|
| Backend Vitest | 40 tests passed across 8 files |
| Backend TypeScript typecheck | Passed |
| AI-service pytest | 16 tests passed |
| Frontend typecheck | Passed |
| Frontend ESLint | Passed |
| Frontend automated component/browser tests | None present |

Backend coverage includes auth and role checks, product search and comparison, provider mapping/failure isolation, review import and AI handoff, commerce features, schemas/constraints, middleware, and matching/recommendation rules. AI tests cover matching conflicts, recommendation behavior, review classifier validation and outputs, and review-comparison ranking.

The provider-status backend test was made independent of the local `.env` by isolating the registry to simulated providers in the test. The complete backend suite now passes. MongoMemoryServer reports that the installed system binary is 8.0.3 while the requested test version is 7.0.24, then uses the system binary.

## Review-model results

The review classifiers use TF-IDF word unigrams/bigrams and logistic regression, trained from scratch:

- Computer-generated-style versus original review text: **93.69% macro-F1** on held-out data.
- Sarcasm headlines: **84.84% macro-F1** on held-out data; headlines do not match the product-review domain.
- Rating-derived sentiment: **51.02% macro-F1**; accuracy is 80.49%, but the dataset is heavily positive-skewed.

These are offline dataset results, not proof of performance on live retailer reviews. See [review_model_training_report.json](../ai-service/artifacts/review_model_training_report.json).

## Initial risk register

Likelihood and severity are qualitative estimates, not measured probabilities.

| Risk | Likelihood | Severity | Mitigation |
|---|---|---|---|
| Provider outage, quota, or invalid credentials | High | High | Show provider status and source; retain transparent demo labels |
| Simulated offers mistaken for live prices | Medium–High | High | Clearly label simulated data and timestamps |
| Incorrect product/variant match | Medium | High | Check attribute conflicts and allow admin review |
| Missing review text or classifier domain mismatch | High | Medium | Report sample counts and model limitations |
| Unmeasured concurrency or production performance | Medium | Medium | Run load and provider-ingestion tests before production claims |
| Schedule/coordination risk | Unknown | Medium | Evaluation date is unknown; reserve time for evidence and rehearsal |

## Performance and matching evaluation

A small local baseline was measured with 15 sequential requests per endpoint using Python `urllib` and `time.perf_counter`:

| Endpoint | Median | Sample p95 |
|---|---:|---:|
| `GET /api/health` | 4.4 ms | 66.2 ms |
| `GET /api/products?q=Samsung&limit=5` | 5.1 ms | 77.3 ms |

These are local smoke measurements on the development setup, not a load test or production performance baseline. They exclude provider-network latency; ingestion duration was not benchmarked. Product matching has unit tests for representative matches and conflicts but has **not** been evaluated against a labeled product-pair dataset.

## Feedback, evidence, and Milestone 1 comparison

- **User/instructor feedback:** None documented or collected yet. Gather actual feedback and record participant role, task, comments, and resulting changes.
- **Screenshots/video:** No application screenshots or demo video are currently saved in the repository. Capture search, source labels, comparison, price history, recommendation explanation, wishlist/alerts, admin workflows, and test output.
- **Hosted demo:** None; the application is local.
- **Milestone 1 delta:** The Milestone 1 baseline was not provided, so a factual before/after comparison cannot yet be written.
- **Challenges reported by the team:** None provided. Outstanding project risks are missing evidence/feedback, no matching benchmark, and no production/load validation.

## Work completed and remaining

**Completed:** Core application modules, local demo setup, provider framework, MongoDB/Mongoose models, price and account features, recommendation logic, review-model training/inference integration, API documentation, system diagrams, and automated backend/AI checks.

**Remaining:**

1. Capture demo screenshots and collect real user feedback.
2. Add the actual Milestone 1 baseline and final evaluation date.
3. Build a labeled product-pair set and report matching precision/recall/F1.
4. Measure provider ingestion and run an appropriately scoped load test.
5. Rehearse the presentation and verify the demo environment before evaluation.

**Proposed relative schedule:** First gather feedback and screenshots; next finalize diagrams and compare against Milestone 1; then run the matching/performance evaluations and final regression tests; reserve the final preparation day for demo rehearsal. Convert this into calendar dates when the evaluation date is confirmed.
